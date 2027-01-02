'use strict';
// A song made in profile A, with own and changed sounds of Holomorph, Aetherloom, Psy Lab and Classic, is opened in profile B
// that knows none of them. Every lane must play the same values there, the library of B must stay as it was, and the song must
// survive a reload. Measured are the values that reach the engines, not the sound.
// Usage: node tests/e2e/song_sounds_two_profiles.cjs [dist/XenSonar_PROBE.html]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const html = 'file://' + require('node:path').resolve(process.argv[2] || 'dist/XenSonar_PROBE.html'), KEY = 'xensonar.meta-sessions.v2';

(async () => {
  const browser = await chromium.launch(), errors = [];
  const open = async () => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(html);
    await ready(page);
    return page;
  };
  const ready = async (p) => { await p.waitForFunction(() => window.__xenProbe?.bridge.available(), null, { timeout: 30000 }); await p.waitForTimeout(1500); };
  const inside = (p, code) => p.evaluate((c) => JSON.parse(window.__xenProbe.draw.evalInBundle('JSON.stringify((()=>{' + c + '})())') ?? 'null'), code);
  const heard = (p, ids) => inside(p, `return ${JSON.stringify(ids)}.map(([lane,id])=>__XenSynthRegistry.resolve(id).songSound(lane,id)?.params??null)`);
  const libraries = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /sounds\.v1|psylab/.test(k)).sort()));
  const pick = async (p, lane, name) => {
    await p.getByRole('button', { name: lane + ' sound', exact: true }).first().click();
    await p.getByLabel(lane + ' sound search').fill(name);
    await p.locator('.xen-preset-popover').getByRole('option', { name }).first().click();
    await p.waitForTimeout(500);
  };
  const save = async (p, name) => { assert.equal(await p.evaluate((n) => __xenProbe.meta.saveFromQuickAsNew(n, false), name), true, 'save ' + name); };
  const activate = async (p, name) => {
    assert.equal(await p.evaluate((n) => __xenProbe.meta.activateSaved(__xenProbe.meta.snapshot().saved.find((r) => r.name === n).id), name), true, 'open ' + name);
    await p.waitForTimeout(700);
  };

  try {
    const A = await open(), B = await open();
    // ---- own sounds in A, all changed, one of them not saved in its library ----
    const made = await inside(A, `
      const holo=__xenLoadDeferred?__xenLoadChunk('holomorph').library:null;
      const own=holo.saveAs('holomorph:factory:Julia Choir','Travel Holo');const h={...holo.params(own)};const hk=Object.keys(h).find(k=>typeof h[k]==='number'&&h[k]>0.2&&h[k]<0.8);h[hk]=h[hk]/2;holo.edit(own,h);
      const loom=__xenLoadChunk('schwebwerk').sounds,first=loom.all()[0].id,l=loom.saveAs(first,'Travel Loom'),lid=typeof l==='string'?l:l.id;
      const host=__xenLoadDeferred('psylab').LiveHost,from=host.entries()[0].value,pp=host.find(from).params.slice();pp[2]=(host.PARAMS[2][3]+host.PARAMS[2][4])/3;const psy=host.savePatch(from,'Travel Psy',pp);
      __XenSynthRegistry.changed();
      const classic=__XenClassicSounds.store,c=classic.list()[0];
      return {holo:own,loom:loom.canonicalId(lid),psy,classic:c.id,className:c.name};`);
    await A.waitForTimeout(600);
    await pick(A, 'Wave Starter', 'Travel Holo'); await pick(A, 'Keyboard', 'Travel Loom'); await pick(A, 'Particles', 'Travel Psy');
    await save(A, 'Travel 1');
    const sounds = (p, name) => p.evaluate((n) => __xenProbe.meta.snapshot().saved.find((r) => r.name === n).songPerformance.sources.definitions.synths?.sounds ?? {}, name);
    const packed = await sounds(A, 'Travel 1');
    for (const id of [made.holo, made.loom, made.psy]) assert.ok(packed[id], id + ' is part of the song: ' + Object.keys(packed));
    const lanes = [['wave', made.holo], ['keyboard', made.loom], ['particle', made.psy]], inA = await heard(A, lanes);
    assert.ok(inA.every(Boolean));
    console.log('song sounds:', Object.keys(packed).length, 'sounds,', JSON.stringify(packed).length, 'characters');

    // ---- the song travels, nothing else ----
    const before = await libraries(B);
    assert.deepEqual(await heard(B, lanes), [null, null, null], 'B knows none of them');
    const archive = await A.evaluate((k) => localStorage.getItem(k), KEY);
    await B.evaluate(([k, v]) => { addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); localStorage.setItem(k, v); }, [KEY, archive]);
    await B.reload(); await ready(B);
    await activate(B, 'Travel 1');
    assert.deepEqual(await heard(B, lanes), inA, 'every lane has the same values in B');
    assert.equal(await libraries(B), before, 'the library of B is untouched');
    await B.getByRole('button', { name: 'Wave Starter sound', exact: true }).first().click();
    await B.getByLabel('Wave Starter sound search').fill('Travel');
    const listed = (await B.locator('.xen-preset-popover').getByRole('option').allInnerTexts()).map((t) => /Travel \w+( · Song)?/.exec(t)?.[0]);
    assert.deepEqual([...new Set(listed)].sort(), ['Travel Holo · Song', 'Travel Loom · Song', 'Travel Psy · Song'], 'the menu names all three as sounds of the song');
    console.log('menu:', listed.join(', '));
    await B.keyboard.press('Escape');

    // ---- an edit in B stays with the song and survives a reload, still without touching the library ----
    await inside(B, `const s=__xenLoadChunk('holomorph').library,id=${JSON.stringify(made.holo)},q={...s.params(id)};const k=Object.keys(q).find(k=>typeof q[k]==='number'&&q[k]>0.2&&q[k]<0.8);q[k]=q[k]*0.9;s.edit(id,q);return 1`);
    const edited = await heard(B, lanes);
    assert.notDeepEqual(edited[0], inA[0]);
    await B.waitForTimeout(2200); await B.reload(); await ready(B);
    assert.deepEqual(await heard(B, lanes), edited, 'after a reload the song still has its sounds');
    assert.equal(await libraries(B), before);

    // ---- a song from B without these sounds: they are gone again ----
    await pick(B, 'Wave Starter', 'Glass Orbit'); await pick(B, 'Keyboard', made.className); await pick(B, 'Particles', made.className);
    await save(B, 'Local');
    assert.ok(!(made.holo in await sounds(B, 'Local')));
    await activate(B, 'Local');
    assert.deepEqual(await heard(B, lanes), [null, null, null]);

    // ---- same id on both sides: the song plays its version, the library keeps its own, and a later library edit survives a reload ----
    const glass = [['wave', 'holomorph:factory:Glass Orbit']], classic = (await sounds(B, 'Local')), atSave = await heard(B, glass);
    assert.ok(Object.keys(classic).some((id) => id.startsWith('classic:')), 'Classic sounds travel too: ' + Object.keys(classic));
    await inside(B, `const s=__xenLoadChunk('holomorph').library,id='holomorph:factory:Glass Orbit',q={...s.params(id)};const k=Object.keys(q).find(k=>typeof q[k]==='number'&&q[k]>0.2&&q[k]<0.8);q[k]=q[k]*0.7;s.edit(id,q);return 1`);
    const later = await heard(B, glass);
    await B.waitForTimeout(2200); await B.reload(); await ready(B);
    assert.deepEqual(await heard(B, glass), later, 'the working copy does not bring the old version back');
    await activate(B, 'Local');
    assert.deepEqual(await heard(B, glass), atSave, 'the saved song plays what was saved');
    await activate(B, 'Travel 1');
    assert.deepEqual(await heard(B, glass), later, 'the library still has the later edit');
    // ---- every untouched factory sound that comes back from a song counts as the same sound ----
    const different = await inside(A, `
      const holo=__xenLoadChunk('holomorph').library,loom=__xenLoadChunk('schwebwerk').sounds,host=__xenLoadDeferred('psylab').LiveHost,classic=__XenClassicSounds.store;
      const ids=[...holo.list().map(s=>[holo,'holomorph:'+s.id]),...loom.all().map(s=>[loom,loom.canonicalId(s.id)]),...host.entries().map(e=>[host,e.value]),...classic.list().map(s=>[classic,'classic:'+s.id])];
      const paramsOf=(s,id)=>s===loom?loom.current(id).params:s===host?host.find(id).params:s.params(id);
      const sounds=Object.fromEntries(ids.map(([s,id])=>[id,{name:'x',params:paramsOf(s,id)}]));
      __XenTs_songSounds.songSounds.install(JSON.parse(JSON.stringify({version:1,sounds})));
      return {count:ids.length,wrong:ids.filter(([s,id])=>s.isFromSong(id)).map(([,id])=>id)};`);
    assert.ok(different.count > 60, 'all four families: ' + different.count);
    assert.deepEqual(different.wrong, []);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS song sounds: two profiles, three lanes, four families, reload, local sounds unchanged');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
