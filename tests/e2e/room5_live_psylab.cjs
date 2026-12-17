'use strict';
// ROOM5-10 (real app): Psy Lab sounds in the Live Room. Rubric between Entrophon and Samples, found by the preset search, plays on the Wave Starter
// (left click / Enter: one note with a short gate) and on the Keyboard (held until the key is released), Thunder supports Psy Lab since MOD-SYNTH-01; direct mode is tested with Hold explicitly off,
// nothing is loaded before a Psy Lab sound is chosen. Usage: node tests/e2e/room5_live_psylab.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1440,height:1000}});const p=await ctx.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript({path:path.join(__dirname,'../helpers/audio_frame_capture.js')});
  await p.addInitScript(()=>{const S=window.__ps={msgs:[],nodes:0,meter:null,captures:[]};
    const oc=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d){const r=oc.apply(this,arguments);try{if(d instanceof AudioDestinationNode&&d.context instanceof AudioContext){if(!S.meter||S.meter.context!==d.context){S.meter=d.context.createAnalyser();S.meter.fftSize=2048;S.masterCapture=null}oc.call(this,S.meter)}}catch(e){}return r};
    const O=window.AudioWorkletNode;window.AudioWorkletNode=class extends O{constructor(c,n,o){super(c,n,o);if(n==='xen-psylab-v1'){S.nodes++;S.captures.push(__xenFrameCapture(this));try{const an=c.createAnalyser();an.fftSize=2048;super.connect(an);(S.psy=S.psy||[]).push(an)}catch(e){}const pm=this.port.postMessage.bind(this.port);this.port.postMessage=(m,t)=>{if(m&&(m.t==='on'||m.t==='off'||m.t==='alloff'||m.t==='dispose'||m.t==='bend'))S.msgs.push({t:m.t,id:m.id,hz:m.hz,at:performance.now()});return pm(m,t)}}}};
    S.psyLevel=()=>{let m=0;for(const an of S.psy||[]){const a=new Float32Array(an.fftSize);an.getFloatTimeDomainData(a);for(const v of a)m=Math.max(m,Math.abs(v))}return m};
    S.level=()=>{if(!S.meter)return 0;const a=new Float32Array(S.meter.fftSize);S.meter.getFloatTimeDomainData(a);let m=0;for(const v of a)m=Math.max(m,Math.abs(v));return m}});
// Startdefaults (since 182e933): a fresh browser starts with the Psy Lab sound Barber Spiral on the Wave Starter, so its chunk loads at boot
  // by design (ROOM5-10: a chosen Psy Lab sound is warmed as soon as audio runs). The COLD contract is tested for a user who chose another
  // sound: pick an Entrophon sound in the menu, 12 EDO with all steps (as before the start defaults), reload.
  await p.goto('file://'+html);await p.waitForTimeout(3500);
  assert.equal(await p.evaluate(()=>window.__XenRoomChunks.status().psylab),true,'fresh browser: the Psy Lab start sound loads its chunk at boot');
  await p.getByRole('button',{name:'Wave Starter sound'}).first().click();await p.waitForTimeout(300);await p.getByLabel('Wave Starter sound search').fill('Glass Harp');await p.waitForTimeout(300);
  await p.getByRole('option',{name:'Glass Harp'}).first().click();await p.waitForTimeout(800);
  await p.evaluate(()=>__xenProbe.bridge.patch({gridTuning:'12edo',gridMode:'chromatic',manualGridMutedSteps:[]}));await p.waitForTimeout(2500);await p.reload();await p.waitForTimeout(3500);
  await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
  const E=code=>p.evaluate(c=>window.__xenProbe.draw.evalInBundle(c),code);
  const prm=async()=>JSON.parse(await E('JSON.stringify((q=>({w:q.waveStarterHoldSoundPreset,k:q.keyboardHoldSoundPreset,e:q.thunderModeEnabled,ke:q.thunderKeyboardEnabled}))(__NodalBallGrid.params()))'));
  const msgs=()=>p.evaluate(()=>window.__ps.msgs.slice());const clear=()=>p.evaluate(()=>{window.__ps.msgs.length=0});
  assert.equal(await p.evaluate(()=>window.__XenRoomChunks.status().psylab),false,'chunk not loaded at boot');
  // ---- rubric order and search ----
  const pick=async(lane,query,label)=>{await p.getByRole('button',{name:lane+' sound'}).first().click();await p.waitForTimeout(300);
   const groups=await p.evaluate(()=>[...document.querySelectorAll('[role=listbox] [role=group] > :first-child,[role=listbox] [role=presentation]')].map(e=>e.textContent.trim()));
   await p.getByLabel(lane+' sound search').fill(query);await p.waitForTimeout(250);const box=await p.evaluate(()=>document.querySelector('[role=listbox]').innerText);assert(/Psy Lab/.test(box),'the search result is listed under the Psy Lab rubric: '+box);await p.getByRole('option',{name:label}).first().click();await p.waitForTimeout(500);return groups};
  assert.equal(await p.evaluate(()=>window.__XenRoomChunks.status().psylab),false,'opening menus does not load the chunk');
  await p.getByRole('button',{name:'Wave Starter sound'}).first().click();await p.waitForTimeout(300);
  const order=await p.evaluate(()=>{const t=document.body.innerText;const i=t.indexOf('Entrophon'),j=t.indexOf('Psy Lab',i),k=t.indexOf('Samples',j);return[i,j,k]});assert(order[0]>=0&&order[1]>order[0]&&(order[2]<0||order[2]>order[1]),'Psy Lab rubric sits below Entrophon and above Samples: '+order);
  await p.keyboard.press('Escape');await p.waitForTimeout(200);
  await pick('Wave Starter','Liquid','Liquid Bell');
  let s=await prm();assert.equal(s.w,'psylab:factory:Liquid Bell','Wave Starter sound is a Psy Lab patch');
  await p.waitForTimeout(800);assert.equal(await p.evaluate(()=>window.__XenRoomChunks.status().psylab),true,'chunk loaded when the sound is chosen');
  // MOD-SYNTH-01: Psy Lab supports Thunder. Verify the switch is usable, then select direct mode for the following single-note assertions.
  const tabE=p.getByRole('tab',{name:/Enter-Hold Pattern/}),tabK=p.getByRole('tab',{name:/Keyboard-Hold Pattern/});const sw=p.locator('button.xen-thunder-lane-switch');
  await tabE.click();await p.waitForTimeout(200);assert.equal((await sw.innerText()).trim(),'ON (E)');assert.notEqual(await sw.getAttribute('aria-disabled'),'true');
  await sw.click();await p.waitForTimeout(250);assert.equal((await sw.innerText()).trim(),'OFF (E)');s=await prm();assert.equal(s.e,false,'the Wave Starter switch really disables Hold');
  // ---- left click = Wave Starter note with a short gate ----
  const h=await p.evaluateHandle(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]);await h.evaluate(c=>c.scrollIntoView({block:'center'}));await p.waitForTimeout(300);const bx=await h.boundingBox();
  // Start collecting before the gesture and read every sample, even if the
  // main thread misses the audio quantum containing the attack.
  await p.evaluate(async()=>{
    __ps.masterCapture=await __xenFrameCapture(__ps.meter);
    __ps.clickCaptures=await Promise.all(__ps.captures);
    await Promise.all([__ps.masterCapture,...__ps.clickCaptures].map(tap=>tap.start()));
    __ps.msgs.length=0;
  });
  await p.mouse.click(bx.x+bx.width*.5,bx.y+bx.height*.5);
  await p.waitForTimeout(350);
  let m=await msgs();const wOn=m.find(x=>x.t==='on'&&x.hz>20);assert(wOn&&typeof wOn.id==='number','left click plays a Psy Lab note (numeric voice id): '+JSON.stringify(m));
  const levels=await p.evaluate(async()=>{
    const [master,...engines]=await Promise.all([__ps.masterCapture,...__ps.clickCaptures].map(tap=>tap.stop()));
    const peak=({chunks})=>{
      let value=0;
      for(const {samples} of chunks)for(const sample of samples)value=Math.max(value,Math.abs(sample));
      return value;
    };
    return {clickMaster:peak(master),clickPsy:Math.max(0,...engines.map(peak))};
  });
  assert(levels.clickMaster>.003&&levels.clickPsy>.003,'click audible at both the Psy Lab engine and master: '+JSON.stringify(levels));
  console.log('Psy Lab click peak:',levels);
  await p.waitForTimeout(900);m=await msgs();assert(m.some(x=>x.t==='off'&&x.id===wOn.id),'the gate closes after the click (same voice id)');
  // ---- Enter: one note (no Hold pulses even when held) ----
  await clear();await p.keyboard.down('Enter');await p.waitForTimeout(1500);await p.keyboard.up('Enter');await p.waitForTimeout(300);
  m=await msgs();assert.equal(m.filter(x=>x.t==='on').length,1,'Enter-Hold off: one note per press, no repeating pulses: '+JSON.stringify(m.filter(x=>x.t==='on').length));
  // ---- ROOM5-12 glissando, Wave Starter: left mouse held = note held, pitch follows the cursor (drag); release ends it ----
  await h.evaluate(c=>c.scrollIntoView({block:'center'}));await p.waitForTimeout(300);const g0=await h.boundingBox();
  await p.mouse.move(g0.x+g0.width*.5,g0.y+g0.height*.62);await p.waitForTimeout(200);await clear();
  await p.mouse.down();await p.waitForTimeout(900);
  m=await msgs();const mOn=m.filter(x=>x.t==='on');assert.equal(mOn.length,1,'one note for the held mouse button');assert(!m.some(x=>x.t==='off'),'no gate while the button is held (longer than the 600 ms click gate)');
  const hz0=mOn[0].hz;await clear();
  for(let k=1;k<=8;k++){await p.mouse.move(g0.x+g0.width*.5,g0.y+g0.height*(.62-.04*k));await p.waitForTimeout(40)}await p.waitForTimeout(250);
  m=await msgs();const bends=m.filter(x=>x.t==='bend'&&x.id===mOn[0].id);assert(bends.length>=3,'dragging bends the held note ('+bends.length+' bend messages)');
  assert(bends[bends.length-1].hz>hz0*1.2,'dragging UP raises the pitch: '+hz0+' → '+bends[bends.length-1].hz);
  for(let i=1;i<bends.length;i++)assert(bends[i].hz>=bends[i-1].hz*.999,'a glide: monotone while dragging up');
  // dragging back DOWN lowers it again (a real glissando in both directions)
  await clear();for(let k=1;k<=8;k++){await p.mouse.move(g0.x+g0.width*.5,g0.y+g0.height*(.30+.04*k));await p.waitForTimeout(40)}await p.waitForTimeout(300);
  m=await msgs();const dn=m.filter(x=>x.t==='bend'&&x.id===mOn[0].id);assert(dn.length>=3&&dn[dn.length-1].hz<bends[bends.length-1].hz*.85,'dragging DOWN lowers the pitch: '+bends[bends.length-1].hz+' → '+dn[dn.length-1]?.hz);
  await clear();await p.mouse.up();await p.waitForTimeout(250);m=await msgs();assert(m.some(x=>x.t==='off'&&x.id===mOn[0].id),'releasing the button ends the note');
  await clear();await p.mouse.move(g0.x+g0.width*.4,g0.y+g0.height*.5);await p.waitForTimeout(300);assert(!(await msgs()).some(x=>x.t==='bend'),'after the release nothing follows the cursor any more');
  // ---- Keyboard lane: held until keyup ----
  await pick('Keyboard','Escher','Escher Staircase');s=await prm();assert.equal(s.k,'psylab:factory:Escher Staircase');await p.waitForTimeout(600);
  await tabK.click();await p.waitForTimeout(200);assert.equal((await sw.innerText()).trim(),'ON (K)');assert.notEqual(await sw.getAttribute('aria-disabled'),'true');await sw.click();await p.waitForTimeout(250);assert.equal((await sw.innerText()).trim(),'OFF (K)');assert.equal((await prm()).ke,false);
  await clear();await p.keyboard.down('KeyA');await p.waitForTimeout(900);
  m=await msgs();const on=m.filter(x=>x.t==='on');assert.equal(on.length,1,'one keyboard note for the held key');assert(!m.some(x=>x.t==='off'&&x.id===on[0].id),'no release while the key is held');
  await p.keyboard.down('KeyS');await p.waitForTimeout(300);const sOn=(await msgs()).filter(x=>x.t==='on')[1];assert(sOn&&sOn.id!==on[0].id);await p.keyboard.up('KeyA');await p.waitForTimeout(250);m=await msgs();assert(m.some(x=>x.t==='off'&&x.id===on[0].id),'keyup releases that key');assert(!m.some(x=>x.t==='off'&&x.id===sOn.id),'the other key keeps sounding');
  await p.keyboard.up('KeyS');await p.waitForTimeout(250);m=await msgs();assert(m.some(x=>x.t==='off'&&x.id===sOn.id));
  assert.notEqual(on[0].hz,sOn.hz,'different keys, different pitches');
  // ---- ROOM5-12 glissando, Keyboard: Up / Down arrow = pitch wheel for the held keyboard notes; resets when all keys are up ----
  await clear();await p.keyboard.down('KeyA');await p.waitForTimeout(500);const kA=(await msgs()).find(x=>x.t==='on');await clear();
  await p.keyboard.down('ArrowUp');await p.waitForTimeout(500);await p.keyboard.up('ArrowUp');await p.waitForTimeout(200);
  m=await msgs();const kb2=m.filter(x=>x.t==='bend'&&x.id===kA.id);assert(kb2.length>=1&&kb2[kb2.length-1].hz>kA.hz*1.03,'arrow up glides the held keyboard note up: '+kA.hz+' → '+(kb2[kb2.length-1]?.hz));
  await clear();await p.waitForTimeout(300);assert(!(await msgs()).some(x=>x.t==='bend'),'the pitch holds where the glide stopped (no drift without an arrow key)');
  await p.keyboard.up('KeyA');await p.waitForTimeout(300);await clear();await p.keyboard.down('KeyA');await p.waitForTimeout(400);m=await msgs();const kA2=m.find(x=>x.t==='on');
  assert(Math.abs(kA2.hz/kA.hz-1)<.001&&!m.some(x=>x.t==='bend'),'a new note after all keys were up starts at its key pitch again (wheel reset)');await p.keyboard.up('KeyA');await p.waitForTimeout(300);
  // ---- ROOM5-11: the note really ENDS (PCM at the engine output), and Power off silences at once ----
  const lvl=()=>p.evaluate(()=>window.__ps.psyLevel());
  await pick('Keyboard','Crystal','Crystal Cave');await p.waitForTimeout(800);
  await p.keyboard.down('KeyD');await p.waitForTimeout(700);const held=await lvl();assert(held>.01,'held keyboard note audible at the engine output: '+held);
  await p.keyboard.up('KeyD');await p.waitForTimeout(4000);const after=await lvl();assert(after<held*.08,'released note fades out (release + delay tail): held '+held+' → '+after);
  await p.keyboard.down('KeyF');await p.keyboard.down('KeyG');await p.waitForTimeout(700);const two=await lvl();assert(two>.01,'two held notes audible: '+two);
  await clear();await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(150);
  assert(await p.evaluate(()=>window.__ps.msgs.some(x=>x.t==='alloff')),'Power off sends all-off at once (the output gain fades in ~40 ms)');assert.equal(await E('JSON.stringify(__XenPsyLab.host(false).status().lanes)'),'[]','Power off disposes the Psy Lab engines');
  await p.waitForTimeout(600);const off=await lvl();assert(off<.002,'Power off: no Psy Lab sound or tail (keys still held): '+off);/* the Psy Lab engine output is checked above at 0.75 s; the whole master (other Live Room voices fade on their own Power-off ramps, slower under CPU load) must reach silence too */
  let offMaster=1;for(let k=0;k<25&&offMaster>=.002;k++){offMaster=await p.evaluate(()=>window.__ps.level());if(offMaster>=.002)await p.waitForTimeout(100)}assert(offMaster<.002,'Power off: the master output becomes silent: '+offMaster);
  await p.keyboard.up('KeyF');await p.keyboard.up('KeyG');await p.waitForTimeout(300);
  await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
  await p.keyboard.down('KeyA');await p.waitForTimeout(700);assert(await lvl()>.01,'after Power on the keyboard plays Psy Lab again');await p.keyboard.up('KeyA');await p.waitForTimeout(300);
  // ---- leaving Psy Lab gives the engine back and Thunder works again ----
  await p.getByRole('button',{name:'Keyboard sound'}).first().click();await p.waitForTimeout(300);await p.getByLabel('Keyboard sound search').fill('Pure');await p.waitForTimeout(250);await p.getByRole('option',{name:/Pure Sine/}).first().click();await p.waitForTimeout(500);
  s=await prm();assert(!String(s.k).startsWith('psylab:'));assert.notEqual((await sw.getAttribute('aria-disabled')),'true','Keyboard Hold switch is usable again');
  assert(await p.evaluate(()=>window.__ps.msgs.some(x=>x.t==='dispose')),'the keyboard engine was disposed when the lane left Psy Lab');
  // ---- reload: the choice is kept, nothing is loaded before Power, the first click after Power plays ----
  await p.waitForTimeout(1500);await p.reload();await p.waitForTimeout(3500);
  assert.equal(await p.evaluate(()=>window.__XenRoomChunks.status().psylab),false,'after a reload the chunk stays cold until audio runs');
  await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
  s=await prm();assert.equal(s.w,'psylab:factory:Liquid Bell','Wave Starter keeps its Psy Lab sound over a reload');
  assert.equal(await p.evaluate(()=>window.__XenRoomChunks.status().psylab),true,'restored sound: engine prepared once audio runs');
  const h2=await p.evaluateHandle(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]);await h2.evaluate(c=>c.scrollIntoView({block:'center'}));await p.waitForTimeout(300);const b2=await h2.boundingBox();
  await clear();await p.mouse.click(b2.x+b2.width*.5,b2.y+b2.height*.5);await p.waitForTimeout(300);m=await msgs();assert(m.some(x=>x.t==='on'&&x.hz>20),'plays after the reload');
  // a note-on never reads storage (HOT path)
  await p.evaluate(()=>{window.__ls=0;const g=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==='xensonar.psylab.instruments.v1')window.__ls++;return g.apply(this,arguments)}});
  await p.waitForTimeout(1200);await p.evaluate(()=>{window.__ls=0});for(let i=0;i<4;i++){await p.mouse.click(b2.x+b2.width*(.3+.1*i),b2.y+b2.height*.5);await p.waitForTimeout(120)}
  assert.equal(await p.evaluate(()=>window.__ls),0,'no storage read per note');
  assert.deepEqual(errors,[]);console.log('PASS ROOM5-10 Psy Lab in the Live Room (rubric, search, Wave Starter, Keyboard, explicit Hold-off, master PCM, release and reload)');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
