'use strict';
// Sound menu (real app): families start closed, open one by one, stay as they were left (other menus, reload), and search looks into closed ones.
// Usage: node tests/e2e/preset_menu_families.cjs dist/XenSonar_PROBE.html [screenshot folder]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),shots=process.argv[3];
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await(await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:shots?2:1})).newPage(),errors=[];
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
 const start=async()=>{await p.goto('file://'+html);await p.getByRole('button',{name:'Wave Starter sound',exact:true}).first().waitFor();await p.waitForTimeout(1500)};
 const menu=p.locator('.xen-preset-popover'),open=async lane=>{await p.getByRole('button',{name:lane+' sound',exact:true}).first().click();await menu.waitFor()},close=async()=>{await p.keyboard.press('Escape');await menu.waitFor({state:'detached'})};
 const title=name=>menu.locator(`button[data-family="${name}"]`),state=()=>menu.locator('button[data-family]').evaluateAll(x=>Object.fromEntries(x.map(e=>[e.dataset.family,e.getAttribute('aria-expanded')==='true'])));
 const shot=async name=>{if(shots)await p.screenshot({path:path.join(shots,name+'.png')})};
 await start();await open('Wave Starter');
 let s=await state();const names=Object.keys(s).filter(n=>n!=='Latest');
 for(const n of ['Classic','Nodal','Schwebwerk','Psy Lab'])assert.ok(names.includes(n),'family '+n+' in '+names);
 assert.ok(names.every(n=>!s[n]),'every family starts closed: '+JSON.stringify(s));
 const seen=await menu.locator('button[data-family]').evaluateAll(x=>{const r=document.querySelector('.xen-preset-pop-list').getBoundingClientRect();return x.every(e=>e.getBoundingClientRect().bottom<=r.bottom+1)});assert.ok(seen,'all families are in view at once');
 await shot('families_closed');
 // open one, the others stay closed; its sounds are visible without scrolling
 await title('Schwebwerk').click();s=await state();assert.deepEqual(names.filter(n=>s[n]),['Schwebwerk']);
 await menu.getByRole('group',{name:'Schwebwerk'}).getByRole('option',{name:'Afterimage',exact:true}).waitFor();
 await p.waitForTimeout(100);const room=await title('Schwebwerk').evaluate(e=>document.querySelector('.xen-preset-pop-list').getBoundingClientRect().bottom-e.getBoundingClientRect().bottom);assert.ok(room>=75,'the opened sounds are in view: '+room);
 await shot('families_open');
 // choose, open another menu: the same family stands open, a closed one names the chosen sound
 await menu.getByRole('group',{name:'Schwebwerk'}).getByRole('option',{name:'Afterimage',exact:true}).click();await menu.waitFor({state:'detached'});
 await open('Keyboard');assert.equal((await state()).Schwebwerk,true,'shared by all sound menus');await close();
 await open('Wave Starter');await title('Schwebwerk').click();assert.match(await title('Schwebwerk').innerText(),/Afterimage/,'a closed family names the sound in use');
 // search finds sounds in closed families and leaves the menu as it was
 await p.getByLabel('Wave Starter sound search').fill('Barber');await menu.getByRole('option',{name:'Barber Spiral'}).first().waitFor();assert.equal(await menu.locator('button[data-family]').count(),0);
 await p.getByLabel('Wave Starter sound search').fill('');s=await state();assert.ok(names.every(n=>!s[n]));
 // keys: down to a family, Enter opens it, down again reaches its first sound
 await title('Psy Lab').focus();await p.keyboard.press('Enter');assert.equal((await state())['Psy Lab'],true);await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('role')),'option');
 await close();
 // both small buttons beside the search: everything open, everything closed (the list of recent sounds too), and nothing to do while searching
 await open('Wave Starter');const all=n=>menu.getByRole('button',{name:n+' all families',exact:true}),values=async()=>Object.values(await state());
 await all('Open').click();assert.ok((await values()).every(Boolean),'all open');assert.ok(await all('Open').isDisabled());await shot('families_all_open');
 await all('Close').click();assert.ok(!(await values()).some(Boolean),'all closed');assert.ok(await all('Close').isDisabled());assert.equal(await menu.getByRole('option').count(),0);await shot('families_all_closed');
 await p.getByLabel('Wave Starter sound search').fill('Barber');assert.ok(await all('Open').isDisabled()&&await all('Close').isDisabled());await p.getByLabel('Wave Starter sound search').fill('');
 await title('Psy Lab').click();await close();
 // kept over a reload
 await start();await open('Particles');s=await state();assert.deepEqual(names.filter(n=>s[n]),['Psy Lab'],'the menu comes back as it was left: '+JSON.stringify(s));await close();
 // a menu that opens upwards hangs on its button whatever its height
 await p.setViewportSize({width:1440,height:900});const btn=p.getByRole('button',{name:'Particles sound',exact:true}).first();
 await btn.evaluate(e=>{e.scrollIntoView({block:'end'})});const at=await btn.boundingBox();await p.setViewportSize({width:1440,height:Math.max(200,Math.round(at.y+at.height+60))});
 await open('Particles');const [m,k]=[await menu.boundingBox(),await btn.boundingBox()];
 assert.ok(Math.min(Math.abs(m.y+m.height+4-k.y),Math.abs(k.y+k.height+4-m.y))<3,'the menu touches its button: '+JSON.stringify([m,k]));
 assert.deepEqual(errors,[]);console.log('PASS: families closed at first, opened one by one, remembered, searched');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
