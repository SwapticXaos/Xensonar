'use strict';
// Schwebwerk (real app): chosen in the menus of Wave Starter, Keyboard and Particles, played by mouse and keys, changed in the editor while it sounds,
// saved as an own sound, kept over a reload. Usage: node tests/e2e/schwebwerk_live.cjs dist/XenSonar_PROBE.html [screenshot folder]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),shots=process.argv[3];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--autoplay-policy=no-user-gesture-required']}),p=await(await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:shots?2:1})).newPage(),errors=[];
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const S=window.__sw={msgs:[],views:[],taps:[]},O=window.AudioWorkletNode,connect=AudioNode.prototype.connect;
  window.AudioWorkletNode=class extends O{constructor(c,n,o){super(c,n,o);if(n!=='xen-schwebwerk-v1')return;S.node=this;S.taps=[0,1,2].map(h=>{const a=c.createAnalyser();a.fftSize=8192;connect.call(this,a,h);return a});
   const post=this.port.postMessage.bind(this.port);this.port.postMessage=m=>{S.msgs.push(m);if(m.t==='ground')S.ground=m.lines.length;post(m)};this.port.addEventListener('message',e=>{if(Array.isArray(e.data))S.views=e.data;else if(e.data instanceof Float32Array)S.worn=Math.max(...e.data)})}};
  S.level=()=>S.taps.map(a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))})});
 const E=code=>p.evaluate(c=>window.__xenProbe.draw.evalInBundle(c),code),status=()=>E('JSON.stringify(__XenSchwebwerk.loaded()?.host.status()??null)').then(JSON.parse);
 const chunk=()=>p.evaluate(()=>window.__XenLazyLoader.status().chunks.schwebwerk),msgs=t=>p.evaluate(t=>window.__sw.msgs.filter(m=>m.t===t),t),clear=()=>p.evaluate(()=>{window.__sw.msgs.length=0});
 const until=async(what,f,ms=6000)=>{const end=Date.now()+ms;for(;;){const x=await f();if(x)return x;if(Date.now()>end)assert.fail('timeout: '+what);await p.waitForTimeout(50)}};
 const power=async()=>{await p.getByRole('button',{name:'Power'}).first().click();await p.waitForTimeout(1200)};
 const pick=async(lane,sound)=>{await p.getByRole('button',{name:lane+' sound',exact:true}).first().click();await p.getByLabel(lane+' sound search').fill(sound);await p.locator('.xen-preset-popover').getByRole('option',{name:sound,exact:true}).first().click();await p.waitForTimeout(150)};
 if(process.env.CHROMIUM){
  await p.route('http://localhost/study',r=>r.fulfill({contentType:'text/html',path:html}));
  await p.goto('http://localhost/study');
 }else await p.goto('file://'+html);
 await p.waitForTimeout(2500);await power();
 assert.equal(await chunk(),false,'nothing is loaded before one of the sounds is chosen');
 assert.equal(await p.getByRole('button',{name:'Keyboard sound editor'}).count(),1,'every synth has an Edit button (SOUND-PANEL-01)');
 for(const lane of ['Particles','Wave Starter','Keyboard'])await pick(lane,'Stretched World');
 await until('node',async()=>(await status())?.node);
 assert.deepEqual((await status()).chosen,Array(3).fill('schwebwerk:factory:Stretched World'),'one node serves all three hands');
 // particles off for quiet conditions, Hold off for held keys
 await E(`__xenProbe.bridge.patch({thunderModeEnabled:false,thunderKeyboardEnabled:false})`);
 await until('particles sound',async()=>(await msgs('on')).some(m=>m.hand===2));
 const field=await p.evaluateHandle(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent&&!c.closest('.xsw')).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]);
 const box=await field.boundingBox(),at=(x,y)=>[box.x+box.width*x,box.y+box.height*y];
 const particleVolume=p.getByRole('slider',{name:'Particles volume',exact:true});
 const initialParticleVolume=await particleVolume.inputValue();
 await particleVolume.fill('0');
 await until('Particle Volume reaches worklet at zero',async()=>(await msgs('set')).some(m=>m.hand===2&&m.params.audible===0));
 await until('Particle output settles to silence',async()=>(await p.evaluate(()=>window.__sw.level()))[2]===0);
 for(const quantizeOn of [false,true]){
  await E(`__xenProbe.bridge.patch({quantizeOn:${quantizeOn}})`);
  await clear();
  let lastWave=0;
  await until(`Particles still trigger at Volume 0 with Quantize ${quantizeOn}`,async()=>{
   if((await msgs('on')).some(m=>m.hand===2&&m.vel>0.04))return true;
   if(Date.now()-lastWave>900){await p.mouse.click(...at(.5,.5));lastWave=Date.now()}
   return false;
  },10000);
  assert.equal((await p.evaluate(()=>window.__sw.level()))[2],0,'Particle output is silent');
 }
 await E(`__xenProbe.bridge.patch({quantizeOn:false})`);
 await particleVolume.fill(initialParticleVolume);
 await p.getByRole('checkbox',{name:'Particles enabled'}).click();await p.waitForTimeout(4500);

 // editor: opens beside the playfield, playing goes on
 await p.getByRole('button',{name:'Keyboard sound editor'}).click();
 const panel=p.getByRole('region',{name:'Aetherloom sound editor'});await panel.waitFor();
 if(shots)await p.screenshot({path:path.join(shots,'editor_idle.png')});
 await clear();await p.keyboard.down('KeyA');
 const on=(await until('key note',async()=>(await msgs('on'))[0]));assert.equal(on.hand,1);assert.equal(on.gate,0,'held as long as the key');
 const octave=()=>p.evaluate(()=>{const v=window.__sw.views,c=v.find(x=>x.company),m=v.find(x=>!x.company);return c&&m?1200*Math.log2(c.home/m.home)+c.cents:0});
 await until('in the running app the second voice rests at the stretched octave (1284 cents)',async()=>Math.abs(await octave()-1284.5)<2);
 let level=await p.evaluate(()=>window.__sw.level());assert.ok(level[1]>.01&&level[0]<1e-4,'sound on the Keyboard output only: '+level);
 const keyboardVolume=p.getByRole('slider',{name:'Keyboard volume',exact:true});
 const initialKeyboardVolume=await keyboardVolume.inputValue();
 await clear();
 await keyboardVolume.fill('0');
 await until('held Keyboard at zero Volume',async()=>(await p.evaluate(()=>window.__sw.level()))[1]===0);
 await keyboardVolume.fill(initialKeyboardVolume);
 await until('held Keyboard audible again',async()=>(await p.evaluate(()=>window.__sw.level()))[1]>.01);
 assert.ok(!(await msgs('off')).some(x=>x.id===on.id),'Volume does not release the held key');
 assert.ok(!(await msgs('on')).some(x=>x.hand===1),'restoring Volume does not retrigger the key');
 // mouse joins: held pointer note, glide, hears the key
 await clear();await p.mouse.move(...at(.3,.45));await p.mouse.down();const m=await until('mouse note',async()=>(await msgs('on')).find(x=>x.hand===0));
 await p.waitForTimeout(500);level=await p.evaluate(()=>window.__sw.level());assert.ok(level[0]>.01,'the pointer note sounds on its own output: '+level);
 if(shots)await p.screenshot({path:path.join(shots,'editor_playing.png')});
 for(let i=1;i<=6;i++){await p.mouse.move(...at(.3+.05*i,.45-.03*i));await p.waitForTimeout(40)}
 await until('glide',async()=>(await msgs('bend')).some(x=>x.id===m.id&&x.hz>m.hz*1.1));
 await p.mouse.up();await until('release',async()=>(await msgs('off')).some(x=>x.id===m.id));
 // X position: with the timbre gradient on, the pointer asks for more beating to the right
 await E(`__xenProbe.bridge.patch({waveTimbreGradientEnabled:true,waveTimbreGradientX:'psy_rise'})`);await p.waitForTimeout(300);await clear();
 await p.mouse.move(...at(.1,.5));await p.mouse.down();await p.waitForTimeout(200);await p.mouse.move(...at(.8,.5),{steps:6});await p.waitForTimeout(200);await p.mouse.up();
 const xs=(await msgs('motion')).filter(x=>x.hand===0).map(x=>x.x);assert.ok(Math.min(...xs)<.2&&Math.max(...xs)>.7,'X moves the beating: '+xs);
 // Timbre Gradient: the two ends reach the audio thread as two colours, for the mouse and for a held key, and they sound different
 await E(`__xenProbe.bridge.patch({waveTimbreGradientEnabled:true,waveTimbreGradientX:'wire_to_psy'})`);await p.waitForTimeout(200);await clear();
 await p.mouse.move(...at(.04,.5));await p.mouse.down();await p.waitForTimeout(250);let tint=(await msgs('tint')).filter(x=>x.hand===0).at(-1);assert.ok(tint.wire>.9&&tint.shine<.1,'left is wire: '+JSON.stringify(tint));
 const spectrum=h=>p.evaluate(h=>{const a=window.__sw.taps[h],x=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(x);return [...x]},h);
 const far=(a,b)=>{const top=Math.max(...a),near=a.map((v,i)=>v>top-40?Math.abs(v-b[i]):0).filter(Boolean);return near.reduce((s,v)=>s+v,0)/near.length};
 await clear();for(let i=1;i<=12;i++){await p.mouse.move(...at(.04+.92*i/12,.5));await p.waitForTimeout(50)}await p.waitForTimeout(250);tint=(await msgs('tint')).filter(x=>x.hand===0).at(-1);assert.ok(tint.shine>.9&&tint.wire<.1,'the held mouse note arrives at shine: '+JSON.stringify(tint));await p.mouse.up();
 const keyTints=(await msgs('tint')).filter(x=>x.hand===1);const way=keyTints.map(x=>x.shine);assert.ok(way.at(-1)>.9,'the held key arrives at shine too: '+way);assert.ok(way.filter(x=>x>.1&&x<.9).length>=4&&way.every((x,i)=>!i||x>=way[i-1]),'and passes through the colours between, never jumping back: '+way);
 await p.waitForTimeout(1500);const right=await spectrum(1);await p.mouse.move(...at(.04,.5));await p.waitForTimeout(700);const left=await spectrum(1);assert.ok(far(left,right)>4,'the key sounds different at both ends: '+far(left,right).toFixed(1)+' dB');
 await E(`__xenProbe.bridge.patch({waveTimbreGradientEnabled:false})`);await p.waitForTimeout(200);tint=(await msgs('tint')).filter(x=>x.hand===1).at(-1);assert.ok(tint.wire===0&&tint.shine===0,'switched off, the held key gets its own colour back');
 await E(`__xenProbe.bridge.patch({waveTimbreGradientEnabled:true,waveTimbreGradientX:'psy_rise'})`);
 // a slider changes the sounding note
 await clear();await p.getByLabel('Stretch',{exact:true}).scrollIntoViewIfNeeded();const sl=await p.getByLabel('Stretch',{exact:true}).boundingBox();await p.mouse.move(sl.x+sl.width*.5,sl.y+sl.height/2);await p.mouse.down();await p.mouse.move(sl.x+sl.width*.75,sl.y+sl.height/2,{steps:8});await p.mouse.up();
 await p.waitForTimeout(150);const set=(await until('set',async()=>(await msgs('set')).at(-1)));assert.ok(set.params.spectrum[1]>2.1);assert.ok(!(await msgs('off')).some(x=>x.id===on.id),'the held key goes on while the slider moves');
 await p.keyboard.up('KeyA');await until('key off',async()=>(await msgs('off')).some(x=>x.id===on.id));
 // Gahjer: the landscape knows the grid, its picture appears, playing with several voices works
 assert.ok((await p.evaluate(()=>window.__sw.ground))>5,'the lines of the grid reached the audio thread');
 assert.equal(await panel.locator('canvas.land').isVisible(),false,'no landscape for a sound without terrain');
 await panel.getByLabel('Sound',{exact:true}).selectOption({label:'Gahjer World'});await panel.locator('canvas.land').waitFor();
 for(const k of ['KeyA','KeyD','KeyG','KeyF']){await p.keyboard.down(k);await p.waitForTimeout(260);await p.keyboard.up(k)}
 await p.keyboard.down('KeyS');await p.mouse.move(...at(.35,.35));await p.mouse.down();for(let i=1;i<=10;i++){await p.mouse.move(...at(.35+.01*i,.35-.012*i));await p.waitForTimeout(40)}await p.waitForTimeout(300);
 assert.ok(await p.evaluate(()=>{const c=document.querySelector('.xsw canvas.land'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>120)n++;return n>300}),'the landscape shows traces and orbits');
 level=await p.evaluate(()=>window.__sw.level());assert.ok(level[0]>.01&&level[1]>.01,'both hands sound with Gahjer: '+level);
 if(shots)await p.screenshot({path:path.join(shots,'editor_gahjer.png')});
 await p.mouse.up();await p.keyboard.up('KeyS');
 // letters typed into the name do not play
 await panel.getByRole('button',{name:'Save as…'}).click();await clear();await p.getByLabel('Name of the new sound').fill('');await p.keyboard.type('asdf');
 assert.equal((await msgs('on')).length,0,'typing a name plays nothing');await p.keyboard.press('Enter');await p.waitForTimeout(300);
 const own=(await status()).chosen[1];assert.match(own,/^schwebwerk:user:/,'the lane plays the own sound');
 await pick('Wave Starter','asdf');assert.equal((await status()).chosen[0],own,'the own sound is in the menu of the other hands');
 await panel.getByLabel('Reach').focus();await p.keyboard.press('Escape');await until('editor closed',async()=>!(await panel.count()));
 // Hold pattern: pulses strike the same voice
 await E(`__xenProbe.bridge.patch({thunderKeyboardEnabled:true})`);await p.waitForTimeout(200);await clear();await p.keyboard.down('KeyD');await p.waitForTimeout(1500);await p.keyboard.up('KeyD');
 const pulses=(await msgs('on')).filter(x=>x.hand===1);const ids=new Map();for(const x of pulses){const k=x.hz.toFixed(2);ids.set(k,(ids.get(k)||new Set()).add(x.id))}
 assert.ok(pulses.length>=3&&pulses[0].gate>0&&[...ids.values()].every(x=>x.size===1)&&new Set([...ids.values()].map(x=>[...x][0])).size===ids.size,'Hold: every pitch of the pattern has its own voice and strikes it again: '+JSON.stringify(pulses.map(x=>[x.id,x.gate])));
 // power off, reload
 await p.keyboard.down('KeyF');await p.waitForTimeout(200);await p.getByRole('button',{name:'Power'}).first().click();await p.waitForTimeout(400);assert.equal((await status()).node,false,'power off removes the node');await p.keyboard.up('KeyF');
 await p.waitForTimeout(1200);await p.reload();await p.waitForTimeout(2500);assert.equal(await chunk(),false,'after a reload nothing is loaded until audio runs');await power();
 await until('restored',async()=>(await status())?.chosen?.[1]===own);
 // A silent hand can play a held note's harmonics on the same live worklet.
 await E(`__xenProbe.bridge.patch({thunderModeEnabled:false,thunderKeyboardEnabled:false})`);
 await pick('Wave Starter','Harmonic Bow');
 await p.getByRole('button',{name:'Wave Starter sound editor'}).click();await panel.waitFor();
 await panel.getByLabel('Level',{exact:true}).fill('0');
 await until('Harmonic Bow exciter only',async()=>(await msgs('set')).some(m=>m.hand===0&&m.params.level===0&&m.params.bow===false));
 await panel.getByLabel('Reach').focus();await p.keyboard.press('Escape');
 await until('Wave Starter editor closed',async()=>!(await panel.count()));
 await pick('Keyboard','Chromaflux');
 await p.getByRole('button',{name:'Keyboard sound editor'}).click();await panel.waitFor();
 await panel.getByRole('button',{name:'Others',exact:true}).click();
 await panel.locator('#xsw-imprint').fill('0');
 await until('Carve',async()=>(await msgs('set')).some(m=>m.hand===1&&m.params.imprint===-1&&m.params.listen==='other'));
 await panel.locator('#xsw-imprint').fill('1000');
 await p.keyboard.down('KeyA');
 const held=await until('held note',async()=>p.evaluate(()=>window.__sw.views.find(v=>v.hand===1&&v.contacts)));
 await clear();await p.mouse.move(...at(.3,.45));await p.mouse.down();
 const bow=await until('silent bow',async()=>(await msgs('on')).find(x=>x.hand===0));
 await p.evaluate(({id,hz})=>window.__sw.node.port.postMessage({t:'bend',id,hz}),{id:bow.id,hz:held.home*3});
 await until('third partial',async()=>p.evaluate(()=>window.__sw.views.some(v=>v.hand===1&&v.contacts?.[2]>.2&&v.cents===0)));
 level=await p.evaluate(()=>window.__sw.level());
 assert.ok(level[1]>.01&&level[0]===0,'bow sends control only: '+level);
 if(shots)await panel.screenshot({path:path.join(shots,'wechsellicht.png')});
 await p.mouse.up();await p.keyboard.up('KeyA');
 await panel.getByLabel('Reach').focus();await p.keyboard.press('Escape');
 // Afterimage: a contact that lasted leaves its opposite on the note that is still held.
 await pick('Keyboard','Afterimage');await p.getByRole('button',{name:'Keyboard sound editor'}).click();await panel.waitFor();
 await p.keyboard.down('KeyA');
 const kept=await until('held note',async()=>p.evaluate(()=>window.__sw.views.find(v=>v.hand===1&&v.levels&&v.level>.5)));
 await clear();await p.mouse.move(...at(.3,.45));await p.mouse.down();
 const line=await until('silent bow again',async()=>(await msgs('on')).find(x=>x.hand===0));
 await p.evaluate(({id,hz})=>window.__sw.node.port.postMessage({t:'bend',id,hz}),{id:line.id,hz:kept.home*3});
 const third=()=>p.evaluate(()=>window.__sw.views.find(v=>v.hand===1&&v.levels)?.levels[2]);
 await until('carved',async()=>await third()<.8);await p.waitForTimeout(1300);
 await p.mouse.up();await until('the gap sings',async()=>await third()>1.25);
 if(shots)await panel.screenshot({path:path.join(shots,'afterimage.png')});
 await p.keyboard.up('KeyA');
 // Long memory: the voice held longest stays, and the editor shows the pitches that wore in.
 await panel.getByLabel('Sound',{exact:true}).selectOption({label:'Gahjer Memory'});
 assert.equal(await panel.getByRole('button',{name:'Longest held',exact:true}).getAttribute('aria-pressed'),'true');
 for(const k of ['KeyA','KeyD','KeyA','KeyD','KeyA']){await p.keyboard.down(k);await p.waitForTimeout(450);await p.keyboard.up(k)}
 await until('worn pitches',async()=>p.evaluate(()=>window.__sw.worn>.2));
 if(shots)await panel.screenshot({path:path.join(shots,'memory.png')});
 await panel.getByRole('button',{name:'Lowest note',exact:true}).click();
 await until('lowest note stays',async()=>(await msgs('set')).some(m=>m.hand===1&&m.params.stays==='lowest'));
 await panel.getByRole('button',{name:'Reset',exact:true}).click();
 await panel.getByLabel('Reach').focus();await p.keyboard.press('Escape');
 // Both external instruments stay in their own lanes. The worklet sees the actual samples.
 await pick('Wave Starter','Chromaflux');await pick('Keyboard','Liquid Bell');await pick('Particles','Liquid Bell');
 await p.getByRole('button',{name:'Wave Starter sound editor'}).click();await panel.waitFor();
 await E(`__xenProbe.bridge.patch({waveTimbreGradientEnabled:true,waveTimbreGradientX:'psy_rise'})`);
 const enable=p.getByRole('checkbox',{name:'Particles enabled'});
 if(!await enable.isChecked())await enable.click();
 await clear();await p.mouse.move(...at(.15,.55));await p.mouse.down();
 const room=()=>p.evaluate(()=>window.__sw.views.find(v=>v.room)?.room);
 await until('Wave Starter listens',async()=> (await room())?.imprint>.4);
 await p.keyboard.down('KeyA');
 await until('other keyboard audio',async()=> (await room())?.keys>.0001);
 await p.keyboard.up('KeyA');
 await until('spatial mask',async()=>p.evaluate(()=>window.__sw.msgs.some(m=>m.t==='field'&&m.weights.some(x=>x>0))));
 await until('other particle audio',async()=> (await room())?.particles>.00001,12000);
 await p.mouse.move(...at(.82,.55),{steps:8});
 await until('gradient reverses imprint',async()=> (await room())?.imprint<-.4);
 if(shots)await panel.screenshot({path:path.join(shots,'wave-room.png')});
 await p.mouse.up();
 await panel.getByLabel('Reach').focus();await p.keyboard.press('Escape');
 // leaving the synth on every hand gives the node back
 for(const lane of ['Particles','Wave Starter','Keyboard'])await pick(lane,'Liquid Bell');
 await until('node gone',async()=>!(await status()).node);
 assert.deepEqual(errors,[],'page errors');await b.close();console.log('PASS Schwebwerk in the Live Room (three hands, editor, own sounds, Hold, reload)');
})().catch(e=>{console.error(e);process.exit(1)});
