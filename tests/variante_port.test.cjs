'use strict';
// The migrated Xenpolar room evaluates with its manifest dependencies and exports a cold room.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('chunk evaluates against a React stand-in and exports the room; nothing runs at evaluation',()=>{
 const calls=[];const P=new Proxy({},{get:(_,k)=>(...a)=>{calls.push(String(k));return {}}});
 const out=vm.runInNewContext(require('./helpers/load_section.cjs').readSection('js-020d-xen-room-xenpolar'),{P,console,window:{},document:{},navigator:{},requestAnimationFrame:()=>0,__xenMultitrackBridge:{current:null}});
 assert.equal(typeof out.XenpolarRoom,'function');assert.deepEqual(calls.filter(c=>c!=='memo'),[],'only React.memo is touched at evaluation (cold chunk)');
});
test('wiring: manifest section, template script element, loader kind, lazy room for XENPOLAR',()=>{
 assert.ok(read('source-manifest.json').includes('"js-020d-xen-room-xenpolar"'));
 assert.ok(read('src/index.template.html').includes('id="xen-room-xenpolar"'));
 const disp=read('src/startup/00_room_and_function_dispatch.js');
 assert.ok(disp.includes('xen-room-')&&disp.includes('xenpolar:false'));
 assert.ok(/e\s*===\s*"XENPOLAR"\s*&&\s*u\.jsx\(P\.Suspense/.test(read('src/myzel/01_effect_mapping.js')),'XENPOLAR renders the lazy room, not the archive placeholder');
});
