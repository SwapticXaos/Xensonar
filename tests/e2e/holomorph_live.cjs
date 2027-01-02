'use strict';
// Holomorph (real app): chosen in the menus of Wave Starter, Keyboard and Particles, glissando with the mouse that lands on the grid, held keys, particles,
// changed in the sound window while it sounds, saved as an own sound, kept over a reload. Usage: node tests/e2e/holomorph_live.cjs dist/XenSonar_PROBE.html [screenshot folder]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),shots=process.argv[3];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--autoplay-policy=no-user-gesture-required']});
 const p=await(await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:shots?2:1})).newPage(),errors=[];
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||/Holomorph/.test(m.text()))errors.push(m.text())});
 await p.addInitScript(()=>{const S=window.__ho={msgs:[],taps:[]},O=window.AudioWorkletNode,connect=AudioNode.prototype.connect;
  window.AudioWorkletNode=class extends O{constructor(c,n,o){super(c,n,o);if(n!=='xen-holomorph-v1')return;const lane=S.taps.length,a=c.createAnalyser();a.fftSize=16384;connect.call(this,a);S.taps.push(a);
   const post=this.port.postMessage.bind(this.port);this.port.postMessage=m=>{S.msgs.push({node:lane,at:performance.now(),...m});post(m)}}};
  S.level=()=>S.taps.map(a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))})});
 const E=code=>p.evaluate(c=>window.__xenProbe.draw.evalInBundle(c),code),status=()=>E('JSON.stringify(__XenHolomorph.status())').then(JSON.parse);
 const chunks=()=>p.evaluate(()=>window.__XenLazyLoader.status().chunks),msgs=t=>p.evaluate(t=>window.__ho.msgs.filter(m=>m.t===t),t),clear=()=>p.evaluate(()=>{window.__ho.msgs.length=0});
 const levels=()=>p.evaluate(()=>window.__ho.level());
 const until=async(what,f,ms=8000)=>{const end=Date.now()+ms;for(;;){const x=await f();if(x)return x;if(Date.now()>end)assert.fail('timeout: '+what);await p.waitForTimeout(50)}};
 const power=async()=>{await p.getByRole('button',{name:'Power'}).first().click();await p.waitForTimeout(1200)};
 const pick=async(lane,sound)=>{await p.getByRole('button',{name:lane+' sound',exact:true}).first().click();await p.getByLabel(lane+' sound search').fill(sound);await p.locator('.xen-preset-popover').getByRole('option',{name:sound,exact:true}).first().click();await p.waitForTimeout(150)};
 const shot=name=>shots?p.screenshot({path:path.join(shots,name+'.png')}):null;
 const grid=()=>E('(()=>{const g=__XenHolomorph.load(),p=__NodalBallGrid.params();return JSON.stringify({land:[110,123,151,187,222,301,333.3,447].map(f=>[f,g.host.land("wave",f)])})})()').then(JSON.parse);
 await p.goto('file://'+html);await p.waitForTimeout(2500);await power();
 assert.equal((await chunks()).holomorph,false,'nothing is loaded before one of the sounds is chosen');
 for(const [lane,sound] of [['Particles','Mandel Kalimba'],['Wave Starter','Glass Orbit'],['Keyboard','Julia Choir']])await pick(lane,sound);
 await until('three engines',async()=>(await status())?.ready.length===3);
 assert.equal((await chunks())['sound-panel'],false,'the sound window is loaded with the first Edit');
 await E(`__xenProbe.bridge.patch({thunderModeEnabled:false,thunderKeyboardEnabled:false,quantizeOn:false})`);
 await p.waitForTimeout(600);await clear();let clicks=0; // waves that run over the particles
 await until('particles sound',async()=>{await p.mouse.click(420+30*(clicks++%12),420);await p.waitForTimeout(400);return (await msgs('on')).filter(m=>m.lite===1&&m.gate>0).length>2},20000);
 await shot('holo_field');
 await p.getByRole('checkbox',{name:'Particles enabled'}).click();await p.waitForTimeout(2500);

 // keyboard: held as long as the key
 await clear();await p.keyboard.down('KeyA');
 const key=await until('key note',async()=>(await msgs('on'))[0]);assert.equal(key.gate,undefined);assert.equal(key.kin.length,7);
 await p.waitForTimeout(900);let l=await levels();assert.ok(Math.max(...l)>.02,'audible: '+l);
 await p.keyboard.up('KeyA');await until('key release',async()=>(await msgs('off')).some(m=>m.id===key.id));

 // mouse: free while the hand moves, exactly on a grid tone at rest
 const field=await p.evaluateHandle(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent&&!c.closest('.xsp')).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]);
 const box=await field.boundingBox(),at=(x,y)=>[box.x+box.width*x,box.y+box.height*y];
 const off=async hz=>Math.abs(1200*Math.log2(hz/(await E(`__XenHolomorph.load().holoNearest(__XenHolomorph.load().grid(),${hz})`))));
 // (Snap off; with Snap a held note goes in direct steps from grid tone to grid tone)
 await E(`__xenProbe.bridge.patch({quantizeOn:false,lockCursorToGrid:false})`);await p.waitForTimeout(100);await clear();
 await p.mouse.move(...at(.3,.5));await p.mouse.down();
 const note=await until('mouse note',async()=>(await msgs('on'))[0]);assert.ok(await off(note.hz)<.01,'the note begins on a grid tone: '+note.hz);
 for(let i=1;i<=50;i++){await p.mouse.move(...at(.3+.005*i,.5-.0053*i));await p.waitForTimeout(30)}
 const glide=(await msgs('bend')).filter(m=>m.id===note.id);assert.ok(glide.length>5,'glissando: '+glide.length);
 const free=[];for(const m of glide)free.push(await off(m.hz));assert.ok(free.filter(c=>c>3).length>free.length/3,'between the grid tones while moving: '+free.map(c=>c.toFixed(1)));
 await p.waitForTimeout(500);const rest=(await msgs('bend')).filter(m=>m.id===note.id).pop();
 assert.ok(await off(rest.hz)<.01,'at rest exactly on a grid tone: '+rest.hz);assert.ok(Math.abs(Math.log2(rest.hz/note.hz))>.05);
 await p.mouse.up();await until('mouse release',async()=>(await msgs('off')).some(m=>m.id===note.id));

 // the sound window
 await p.getByRole('button',{name:'Keyboard sound editor'}).click();
 const panel=p.getByRole('region',{name:'Sound editor'});await panel.waitFor();
 assert.match(await panel.locator('header').innerText(),/Holomorph[\s\S]*Keyboard/);
 await p.waitForTimeout(300);await shot('holo_panel');
 await clear();await p.keyboard.down('KeyA');await until('note',async()=>(await msgs('on'))[0]);
 const depth=panel.getByRole('slider',{name:'Depth'});await depth.focus();await p.keyboard.press('PageUp');
 await until('heard at once',async()=>(await msgs('all')).length>0);
 assert.equal(await panel.getByRole('status').innerText(),'Changed');assert.equal(await panel.getByRole('button',{name:'Save',exact:true}).isDisabled(),true,'a factory sound stays as it is');
 await p.keyboard.up('KeyA');
 await panel.getByRole('button',{name:'Undo'}).click();assert.equal(await panel.getByRole('status').innerText(),'Factory sound');
 await panel.getByRole('button',{name:'Mutate'}).click();assert.equal(await panel.getByRole('status').innerText(),'Changed');
 await panel.getByRole('button',{name:'Save as…'}).click();await p.keyboard.type('Quiet Storm');await p.keyboard.press('Enter');
 await until('own sound chosen',async()=>/^holomorph:user:/.test((await status()).sounds.keyboard));
 assert.equal(await panel.getByRole('status').innerText(),'Saved');assert.match(await p.getByRole('button',{name:'Keyboard sound',exact:true}).first().innerText(),/Quiet Storm/);
 await shot('holo_own');
 await p.keyboard.press('Escape');
 await p.reload();await p.waitForTimeout(2500);await power();
 await until('own sound after reload',async()=>/^holomorph:user:/.test((await status())?.sounds.keyboard??''),15000);
 await p.getByRole('button',{name:'Keyboard sound editor'}).click();await panel.waitFor();
 assert.equal(await panel.locator('select').first().evaluate(s=>s.selectedOptions[0].textContent),'Quiet Storm');
 // The shared interval editor and Undo stay bound to the selected sound, even across a file import.
 const kinA=panel.getByRole('textbox',{name:'Kin A, typed'});
 await kinA.fill('7/4');await kinA.press('Enter');
 assert.equal(await kinA.inputValue(),'7/4');
 assert.equal(await panel.getByRole('button',{name:'Undo'}).isEnabled(),true);
 const choosing=p.waitForEvent('filechooser');
 await panel.getByRole('button',{name:'Import',exact:true}).click();
 await (await choosing).setFiles({name:'second.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
  format:'xensonar.holomorph',version:1,user:[{id:'user:second',name:'Second',params:{kinA:1.25}}]
 }))});
 await until('import selected',async()=>await kinA.inputValue()==='5/4');
 assert.equal(await panel.getByRole('button',{name:'Undo'}).isDisabled(),true);
 // another family in the same lane: the window goes along or closes
 await pick('Keyboard','Stretched World');await panel.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 console.log('holomorph_live: ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
