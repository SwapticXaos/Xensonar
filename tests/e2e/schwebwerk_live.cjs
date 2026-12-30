'use strict';
// Schwebwerk (real app): chosen in the menus of Wave Starter, Keyboard and Particles, played by mouse and keys, changed in the editor while it sounds,
// saved as an own sound, kept over a reload. Usage: node tests/e2e/schwebwerk_live.cjs dist/XenSonar_PROBE.html [screenshot folder]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),shots=process.argv[3];
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await(await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:shots?2:1})).newPage(),errors=[];
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const S=window.__sw={msgs:[],views:[],taps:[]},O=window.AudioWorkletNode,connect=AudioNode.prototype.connect;
  window.AudioWorkletNode=class extends O{constructor(c,n,o){super(c,n,o);if(n!=='xen-schwebwerk-v1')return;S.node=this;S.taps=[0,1,2].map(h=>{const a=c.createAnalyser();a.fftSize=8192;connect.call(this,a,h);return a});
   const post=this.port.postMessage.bind(this.port);this.port.postMessage=m=>{S.msgs.push(m);if(m.t==='ground')S.ground=m.lines.length;post(m)};this.port.addEventListener('message',e=>S.views=e.data)}};
  S.level=()=>S.taps.map(a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))})});
 const E=code=>p.evaluate(c=>window.__xenProbe.draw.evalInBundle(c),code),status=()=>E('JSON.stringify(__XenSchwebwerk.loaded()?.host.status()??null)').then(JSON.parse);
 const chunk=()=>p.evaluate(()=>window.__XenLazyLoader.status().chunks.schwebwerk),msgs=t=>p.evaluate(t=>window.__sw.msgs.filter(m=>m.t===t),t),clear=()=>p.evaluate(()=>{window.__sw.msgs.length=0});
 const until=async(what,f,ms=6000)=>{const end=Date.now()+ms;for(;;){const x=await f();if(x)return x;if(Date.now()>end)assert.fail('timeout: '+what);await p.waitForTimeout(50)}};
 const power=async()=>{await p.getByRole('button',{name:'Power'}).first().click();await p.waitForTimeout(1200)};
 const pick=async(lane,sound)=>{await p.getByRole('button',{name:lane+' sound',exact:true}).first().click();await p.getByLabel(lane+' sound search').fill(sound);await p.locator('.xen-preset-popover').getByRole('option',{name:sound,exact:true}).first().click();await p.waitForTimeout(150)};
 await p.goto('file://'+html);await p.waitForTimeout(2500);await power();
 assert.equal(await chunk(),false,'nothing is loaded before one of the sounds is chosen');
 assert.equal(await p.getByRole('button',{name:'Keyboard sound editor'}).count(),0,'no editor button for other synths');
 for(const lane of ['Particles','Wave Starter','Keyboard'])await pick(lane,'Stretched World');
 await until('node',async()=>(await status())?.node);
 assert.deepEqual((await status()).chosen,Array(3).fill('schwebwerk:factory:Stretched World'),'one node serves all three hands');
 // particles off for quiet conditions, Hold off for held keys
 await E(`__xenProbe.bridge.patch({thunderModeEnabled:false,thunderKeyboardEnabled:false})`);
 await until('particles sound',async()=>(await msgs('on')).some(m=>m.hand===2));
 await p.getByRole('checkbox',{name:'Particles enabled'}).click();await p.waitForTimeout(4500);

 // editor: opens beside the playfield, playing goes on
 await p.getByRole('button',{name:'Keyboard sound editor'}).click();
 const panel=p.getByRole('region',{name:'Schwebwerk sound editor'});await panel.waitFor();
 if(shots)await p.screenshot({path:path.join(shots,'editor_idle.png')});
 await clear();await p.keyboard.down('KeyA');
 const on=(await until('key note',async()=>(await msgs('on'))[0]));assert.equal(on.hand,1);assert.equal(on.gate,0,'held as long as the key');
 const octave=()=>p.evaluate(()=>{const v=window.__sw.views,c=v.find(x=>x.company),m=v.find(x=>!x.company);return c&&m?1200*Math.log2(c.home/m.home)+c.cents:0});
 await until('in the running app the second voice rests at the stretched octave (1284 cents)',async()=>Math.abs(await octave()-1284.5)<2);
 let level=await p.evaluate(()=>window.__sw.level());assert.ok(level[1]>.01&&level[0]<1e-4,'sound on the Keyboard output only: '+level);
 // mouse joins: held pointer note, glide, hears the key
 const field=await p.evaluateHandle(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent&&!c.closest('.xsw')).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]);
 const box=await field.boundingBox(),at=(x,y)=>[box.x+box.width*x,box.y+box.height*y];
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
 // a slider changes the sounding note
 await clear();const sl=await p.getByLabel('Stretch',{exact:true}).boundingBox();await p.mouse.move(sl.x+sl.width*.5,sl.y+sl.height/2);await p.mouse.down();await p.mouse.move(sl.x+sl.width*.75,sl.y+sl.height/2,{steps:8});await p.mouse.up();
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
 // leaving the synth on every hand gives the node back
 for(const lane of ['Particles','Wave Starter','Keyboard'])await pick(lane,'Liquid Bell');
 await until('node gone',async()=>!(await status()).node);
 assert.deepEqual(errors,[],'page errors');await b.close();console.log('PASS Schwebwerk in the Live Room (three hands, editor, own sounds, Hold, reload)');
})().catch(e=>{console.error(e);process.exit(1)});
