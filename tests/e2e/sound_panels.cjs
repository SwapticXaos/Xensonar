'use strict';
// The "Edit" window for every family (real app): what is changed in it is heard, and kept. Classic: an own sound is built and played on all lanes.
// Entrophon, Nodal, Psy Lab, samples: a change reaches the notes, "Save as…" makes an own sound, a saved change moves every lane to the new revision.
// Particle Echo: the sustained synths go into the echo of the particles, and only when it is on.
// Usage: node tests/e2e/sound_panels.cjs dist/XenSonar_PROBE.html [classic|library|samples|echo] [screenshot folder]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),only=process.argv[3]||'',shots=process.argv[4];
const TITLES={wave:'Wave Starter',keyboard:'Keyboard',particle:'Particles'};
async function start(b){
 const errors=[],p=await(await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:shots?2:1})).newPage();
 // the gate into the particle echo: the one gain that is closed when it is connected to a delay
 await p.addInitScript(()=>{const S=window.__echo={taps:[]},connect=AudioNode.prototype.connect;AudioNode.prototype.connect=function(to,...rest){
  if(to instanceof DelayNode&&this instanceof GainNode&&this.gain.value===0){const a=this.context.createAnalyser();a.fftSize=8192;connect.call(this,a);S.taps.push(a)}return connect.call(this,to,...rest)}});
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const t={p,errors,E:c=>p.evaluate(c=>window.__xenProbe.draw.evalInBundle(c),c),panel:p.getByRole('region',{name:'Sound editor'}),
  J:async c=>JSON.parse(await t.E('JSON.stringify('+c+')')??'null'),
  until:async(what,f,ms=9000)=>{const end=Date.now()+ms;for(;;){const x=await f();if(x)return x;if(Date.now()>end)assert.fail('timeout: '+what);await p.waitForTimeout(50)}},
  power:async()=>{await p.getByRole('button',{name:'Power'}).first().click();await p.waitForTimeout(1200)},
  pick:async(lane,sound)=>{const n=TITLES[lane];await p.getByRole('button',{name:n+' sound',exact:true}).first().click();await p.getByLabel(n+' sound search').fill(sound);await p.locator('.xen-preset-popover').getByRole('option',{name:sound}).first().click();await p.waitForTimeout(150)},
  edit:async lane=>{await p.getByRole('button',{name:TITLES[lane]+' sound editor'}).click();await t.panel.waitFor()},
  press:name=>t.panel.getByRole('button',{name,exact:true}).click(),status:()=>t.panel.getByRole('status').innerText(),
  type:async(label,text,n=0)=>{const f=t.panel.getByRole('textbox',{name:label+', typed'}).nth(n);await f.fill(text);await f.press('Enter')},
  slide:async(label,key='PageUp',n=0)=>{await t.panel.getByRole('slider',{name:label,exact:true}).nth(n).press(key)},
  saveAs:async name=>{await t.press('Save as…');await p.keyboard.type(name);await p.keyboard.press('Enter');await p.waitForTimeout(250)},
  selected:lane=>p.getByRole('button',{name:TITLES[lane]+' sound',exact:true}).first().innerText(),
  shot:name=>shots?t.panel.screenshot({path:path.join(shots,name+'.png')}):null};
 await p.goto('file://'+html);await p.waitForTimeout(2500);await t.power();
 await t.E(`__xenProbe.bridge.patch({thunderModeEnabled:false,thunderKeyboardEnabled:false,quantizeOn:false})`);
 return t;
}
const parts={
 async classic(b){
  const t=await start(b),{p}=t;
  await t.pick('keyboard','Bell Tone');await t.edit('keyboard');
  assert.equal(await t.status(),'Factory sound');assert.equal(await t.panel.getByText(/^Partial \d/).count(),2);
  // the recipe shown is the recipe played
  assert.deepEqual(await t.J(`__XenClassicSounds.store.params('wave:bell_tone').tones.map(t=>[t.ratio,t.delay,t.length,t.wave,t.level,t.q,t.cutoff])`),await t.J(`gL('bell_tone',{}).map(t=>[t.freqMul,t.delay,t.duration,t.waveform,t.gainMul,t.resonance,t.cutoffHz])`));
  const wrong=await t.J(`(()=>{const c=__XenClassicSounds,bad=[],near=(a,b)=>Math.abs(a-b)<=1e-4*Math.max(1,Math.abs(a),Math.abs(b));
   for(const o of gS){const id=c.store.saveAs('particle:'+o.value,'copy');
    for(const axes of [{brightness:0,attackHardness:0},{brightness:.6,attackHardness:.3},{brightness:.2,attackHardness:.9},{brightness:1,attackHardness:1}])for(const freq of [110,523.25]){
     const was=__XenTs_particleTonePlanner.resolveParticleSynthTonePlan({preset:o.value,freq,offset:.01,volume:.5,axes,sampleRoute:false,random:()=>.5}).mainTones,now=c.particleTones(id,freq,.01,.5,axes);
     if(was.length!==now.length||was.some((t,i)=>['freq','offset','dur','volume','q','cutoff'].some(k=>!near(t[k],now[i][k])&&!(k==='cutoff'&&(t[k]>12000||t[k]<120)))||t.type!==now[i].type))bad.push([o.value,axes.brightness,freq,was,now]);
     const s=kH(o.value,axes),n=c.particleStrike(id,axes);if(!['duration','attack','q','highpassHz','lowpassHz','noiseGain','bodyGain'].every(k=>near(s[k],n[k])))bad.push([o.value+' strike',axes.brightness,s,n])}
    c.store.remove(id)}return bad.slice(0,2)})()`);
  assert.deepEqual(wrong,[],'the recipe of every built-in particle sound gives the tones of the built-in code: '+JSON.stringify(wrong));
  await t.type('Interval','7\\12',1);assert.equal(await t.status(),'Changed');
  const fifth=await t.J(`gL('bell_tone',{}).map(t=>t.freqMul)`);assert.ok(Math.abs(1200*Math.log2(fifth[1])-700)<.01,'typed in steps of 12 equal: '+fifth);
  await t.type('Interval','nonsense',1);assert.deepEqual(await t.J(`gL('bell_tone',{}).map(t=>t.freqMul)`),fifth,'what is not understood changes nothing');
  await t.press('Undo');assert.equal(await t.status(),'Factory sound');assert.equal((await t.J(`gL('bell_tone',{}).map(t=>t.freqMul)`))[1],2);
  await t.press('Add partial');await t.press('Add partial');assert.equal(await t.panel.getByText(/^Partial \d/).count(),4);
  await t.press('To the tuning');
  const off=await t.J(`(()=>{const h=__XenHolomorph.load(),g=h.grid(),n=h.holoNearest(g,g.base);return gL('bell_tone',{}).map(t=>1200*Math.log2(n*t.freqMul/h.holoNearest(g,n*t.freqMul)))})()`);
  assert.ok(off.every(c=>Math.abs(c)<.02),'every partial is a tone of the grid: '+off);
  await t.shot('classic_changed');await t.saveAs('Moon Gong');
  assert.equal(await t.status(),'Saved');assert.match(await t.selected('keyboard'),/Moon Gong/);
  assert.equal((await t.J(`gL('bell_tone',{})`)).length,2,'the factory sound is as it was');
  // the same own sound everywhere; its notes carry the four partials
  await t.pick('particle','Moon Gong');await t.pick('wave','Moon Gong');
  const id=await t.J(`__XenClassicSounds.entries()[0].value`);assert.match(id,/^classic:user:/);
  assert.equal((await t.J(`gL(${JSON.stringify(id)},{})`)).length,4);assert.equal((await t.J(`__XenClassicSounds.particleTones(${JSON.stringify(id)},220,0,1,{brightness:0,attackHardness:0})`)).length,4);
  await t.press('Close the sound editor');
  await p.reload();await p.waitForTimeout(2500);await t.power();
  for(const lane of Object.keys(TITLES))assert.match(await t.selected(lane),/Moon Gong/,lane);
  await t.edit('keyboard');await t.press('Delete');await t.press('Sure?');
  for(const lane of Object.keys(TITLES))assert.doesNotMatch(await t.selected(lane),/Moon Gong/,'no lane is left with a sound that is gone: '+lane);
  assert.deepEqual(t.errors,[]);
 },
 async library(b){
  const t=await start(b),{p}=t;
  // Psy Lab
  await t.pick('keyboard','Liquid Bell');await t.edit('keyboard');await p.keyboard.down('KeyA');await p.waitForTimeout(500);
  const psy=`__xenLoadDeferred('psylab').LiveHost`;
  await t.type('B ratio','3/2');assert.equal(await t.status(),'Changed, not saved');assert.equal((await t.J(`${psy}.find('psylab:factory:Liquid Bell').params`))[0],1.5);
  await p.keyboard.up('KeyA');await t.saveAs('Fifth Bell');assert.equal(await t.status(),'Saved');
  assert.equal((await t.J(`${psy}.find('psylab:factory:Liquid Bell').params`))[0]===1.5,false,'the factory patch is as it was');
  await t.type('C ratio','7/4');await t.press('Save');assert.equal(await t.status(),'Saved');
  assert.deepEqual((await t.J(`JSON.parse(localStorage.getItem('xensonar.psylab.instruments.v1')).user.map(q=>[q.name,q.params[0],q.params[1]])`)),[['Fifth Bell',1.5,1.75]]);
  await t.shot('psylab');
  // Entrophon: the one kept set, and the library
  await t.pick('keyboard','Current Sound');await t.slide('Fold');assert.ok((await t.J(`Ew('wave').foldAmount`))>.5);await t.press('Reset');assert.equal(await t.J(`Ew('wave').foldAmount`),.48);
  await t.pick('keyboard','Choir Cloud');const cloud='entrophon:factory:chorwolke@1';
  const before=await t.J(`entrophonLiveDefinition('${cloud}').config.release`);await t.slide('Release');assert.ok((await t.J(`entrophonLiveDefinition('${cloud}').config.release`))>before);
  await t.saveAs('My Cloud');assert.equal(await t.status(),'Saved');assert.equal(await t.J(`entrophonLiveDefinition('${cloud}').config.release`),before);
  await t.pick('wave','My Cloud');await t.slide('Drive');await t.press('Save');
  assert.match(await t.selected('keyboard'),/My Cloud/);assert.match(await t.selected('wave'),/My Cloud/);
  const lanes=await t.J(`(()=>{const q=__xenProbe.bridge.params();return [q.keyboardHoldSoundPreset,q.waveSoundPreset]})()`).catch(()=>null);
  if(lanes)for(const id of lanes)if(id)assert.match(id,/@2$/,'both lanes play the new revision: '+lanes);
  // Nodal: worked out first, then the lane changes over
  await t.pick('keyboard','troodle');const troodle='nodal:factory:troodle',now=()=>t.J(`(()=>{const r=__XenNodalSurfaces.recipeForLane('keyboard'),s=__XenNodalSurfaces.selectionStatus('keyboard');return {body:r?.instrument.material?.body,ratio:r?.instrument.nodes[0].ratio,phase:s.phase,error:s.error}})()`);
  await t.until('nodal ready',async()=>(await now()).phase==='ready',15000);const body=(await now()).body;
  await t.slide('Body');await t.until('the lane plays the change',async()=>{const s=await now();return s.body!==body&&s.phase==='ready'});
  await t.type('Interval','5/4');await t.until('node',async()=>{const s=await now();return s.ratio===1.25&&s.phase==='ready'});
  for(let i=0;i<40;i++)await t.slide('Damping',i%2?'PageUp':'ArrowRight');await p.waitForTimeout(600);assert.equal((await now()).phase,'ready');
  await t.shot('nodal');await t.saveAs('Glass Root');await t.until('own instrument',async()=>{const s=await now();return s.phase==='ready'&&s.ratio===1.25});assert.equal(await t.status(),'Saved');
  assert.equal(await t.J(`__XenNodalSurfaces.saved('${troodle}').material.body`),body);
  assert.deepEqual(t.errors,[]);
 },
 async samples(b){
  const t=await start(b),{p}=t;
  // one second of a 220 Hz tone that fades, as a recording in the Sample Database
  await t.E(`(async()=>{const n=44100,v=new DataView(new ArrayBuffer(44+n*2)),w=(o,x)=>[...x].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,n,true);v.setUint32(28,n*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,2e4*(1-i/n)*Math.sin(2*Math.PI*220*i/n),true);await Ij(new Blob([v.buffer],{type:'audio/wav'}),{name:'Panel Tone'});return 1})()`);
  await p.reload();await p.waitForTimeout(2500);await t.power();
  await t.pick('keyboard','Panel Tone');await t.edit('keyboard');
  const get=()=>t.J(`__XenLiveSampleProfiles.get('keyboard')`),others=()=>t.J(`['waveStarter','particle'].map(r=>__XenLiveSampleProfiles.get(r).pitchMode)`);
  const before=await others();assert.equal((await get()).pitchMode,'legacy');assert.equal(await t.panel.getByRole('slider',{name:'Speed',exact:true}).count(),0);
  await t.until('outline drawn',()=>t.panel.locator('canvas').first().evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;return n>200}));
  const choose=(label,value)=>t.panel.getByRole('button',{name:value,exact:true}).or(t.panel.getByRole('radio',{name:value,exact:true})).first().click();
  await choose('Mode','Tape');assert.equal((await get()).pitchMode,'vb-tape');
  await t.type('Speed','3/2');assert.ok(Math.abs((await get()).speedPitchAnchor-1.5)<1e-9);
  await choose('Length','Limited');await t.slide('Up to');assert.ok((await get()).maxAudibleSec>0);
  assert.deepEqual(await others(),before,'the other lanes keep their values');
  await t.shot('sample');await t.press('Reset');assert.equal((await get()).pitchMode,'legacy');
  assert.deepEqual(t.errors,[]);
 },
 async echo(b){
  const t=await start(b),{p}=t;
  const button=p.getByRole('button',{name:/echo/i}).first();assert.match(await button.getAttribute('title')??'',/particles/i);
  const level=async(echo)=>{await t.E(`__xenProbe.bridge.patch({echoOn:${echo}})`);await p.waitForTimeout(400);await p.mouse.click(500,420);await p.waitForTimeout(250);await p.mouse.click(620,300); // waves that run over the particles
   return p.evaluate(async()=>{let max=0;const x=new Float32Array(8192),end=performance.now()+2500;while(performance.now()<end){for(const a of window.__echo.taps){a.getFloatTimeDomainData(x);for(const v of x)max=Math.max(max,Math.abs(v))}await new Promise(r=>setTimeout(r,40))}return max})};
  for(const [sound,family] of [['Mandel Kalimba','Holomorph'],['Afterimage','Ätherloom'],['Liquid Bell','Psy Lab']]){
   await t.pick('particle',sound);await t.until('the gate of the echo',()=>p.evaluate(()=>window.__echo.taps.length>0));await p.waitForTimeout(500);
   const off=await level(false),on=await level(true);
   assert.ok(on>.003,family+' reaches the echo: '+on);assert.ok(off<on/50,family+' only with Echo on: '+off+' / '+on);
   console.log('echo',family,'on',on.toFixed(4),'off',off.toFixed(5));
  }
  assert.deepEqual(t.errors,[]);
 }
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--autoplay-policy=no-user-gesture-required']});
 for(const [name,run] of Object.entries(parts))if(!only||only===name){await run(b);console.log('sound_panels '+name+': ok')}
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
