// FORGE-ENTRY-SETTLE-01: static regression guards on the built index.html.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('node:vm');
const html=fs.readFileSync(require('fs').existsSync(__dirname+'/../dist/XenSonar_PLAIN.html')?__dirname+'/../dist/XenSonar_PLAIN.html':__dirname+'/../index.html','utf8') /* MIN-01: source text = uncompacted build */;
test('automatic Forge preview waits for an entry settle window',()=>{
  assert.match(html,/const\s+__FORGE_ENTRY_SETTLE_MS\s*=\s*2500;/);
  assert.ok(html.includes('s6e(__forgeVisible)'));
  assert.match(html,/__settle\s*>\s*0\s*\}/);
});
test('Forge preview remains queued during a held stroke and settles after the last edit',()=>{
  const source=fs.readFileSync('src/forge/editor/07_composition_and_preview_ui.js','utf8');
  const hooks=source.slice(source.indexOf('function i6e('),source.indexOf('async function l6e('));
  const observers=new Map();
  let now=0, revision=0, onEdit, cleanup;
  const quiet=vm.runInNewContext(hooks+'\ns6e().getQuietWindowState',{
    performance:{now:()=>now},
    window:{
      addEventListener:(name,fn)=>observers.set(name,fn),
      removeEventListener:name=>observers.delete(name),
    },
    pe:{getState:()=>({renderVersion:revision}),subscribe:fn=>{onEdit=fn;return()=>{onEdit=null}}},
    P:{useRef:current=>({current}),useEffect:fn=>{cleanup=fn()},useCallback:fn=>fn},
  });
  assert.equal(quiet('basis-hearing').blocked,true);
  now=3000;
  observers.get('pointerdown')({pointerId:1});
  now=4000;
  assert.equal(quiet('basis-hearing').blocked,true);
  observers.get('pointercancel')({pointerId:1});
  observers.get('mousemove')({buttons:1});
  now=5000;
  assert.equal(quiet('basis-hearing').pointerDown,true);
  observers.get('mouseup')({buttons:0});
  now=5400;
  revision++;
  onEdit();
  now=5919;
  assert.equal(quiet('basis-hearing').blocked,true);
  now=5920;
  assert.equal(quiet('basis-hearing').blocked,false);
  observers.get('pointerdown')({pointerId:1,pointerType:'mouse'});
  observers.get('mousedown')({buttons:1});
  observers.get('pointermove')({pointerId:1,pointerType:'mouse',buttons:0});
  assert.equal(quiet('basis-hearing').pointerDown,false);
  cleanup();
  assert.equal(observers.size,0);
  assert.equal(onEdit,null);
});
test('lab chunk is entered after a paint, not synchronously in the click',()=>{
  assert.match(html,/z4\s*=\s*P\.lazy\(\(\)\s*=>\s*new Promise\(\(?__r\)?\s*=>\s*window\.requestAnimationFrame\(\(\)\s*=>\s*window\.setTimeout\(__r,\s*80\)\)\)/);
});
test('Clear Workbench keeps the stamp, Reset Main Path does not',()=>{
  assert.match(html,/stampData:\s*keepStamp\s*\?\s*e\.stampData\s*:\s*null/);
  assert.match(html,/e\(\(?n\)?\s*=>\s*\(?reset\s*\?\s*RDe\(n\)\s*:\s*wDe\(n,\s*(?:!0|true)\)\)?\)/);
});
test('listening modes carry the new names; stable ids are unchanged',()=>{
  for(const n of ['Gahjer','Holgriot','Ingor'])assert.match(html,new RegExp(`label:\\s*['"]${n}['"]`),n);
  assert.ok(!/label:\s*['"](Gaia|Hildegard|Isolde)['"]/.test(html));
  for(const id of ["gaia-terrain-carrier","hildegard-mirror-carrier","isolde-spiral-carrier"])assert.ok(html.includes(id),id);
});
test('ML-NOTECLIP-01: copy/paste reuses the pending-group drag',()=>{
  for(const k of ['const __mlNoteClip=','data-ml-noteclip','pendingPitchAnchor=true','__mlNoteClip.hover'])assert.ok(html.includes(k),k);
});
