'use strict';
// The sounds behind the "Edit" window, without a browser: own sounds and unsaved changes in the shared store, sounds with revisions, typed intervals,
// and the gate that lets synths with an engine of their own into the particle echo.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function shop(stored){
 const disk=new Map(stored?[['k',stored]]:[]),timers=[],on={};let full=false;
 const box={localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(full)throw new Error('QuotaExceeded');disk.set(k,String(v))}},setTimeout:f=>timers.push(f),clearTimeout:i=>{timers[i-1]=null},addEventListener:(n,f)=>{on[n]=f},crypto:{randomUUID:()=>'id-'+(++box.n)},n:0};
 box.window=box;vm.createContext(box);vm.runInContext(require('./helpers/direct_synth_adapter.cjs').SONG_SOUNDS+read('src/mix/01c_sound_panel.js')+';globalThis.make=__xenSoundStore;globalThis.panel=__XenSoundPanel',box);
 const spec={storage:'k',format:'f',label:'Test',prefix:'t:',factory:()=>[{id:'factory:One',name:'One',params:{a:1}}],clean:q=>({a:Number.isFinite(q?.a)?Math.max(0,Math.min(10,q.a)):0})};
 return {store:box.make(spec),disk,on,box,later:()=>{for(const f of timers.splice(0))f?.()},fill:v=>{full=v}};
}
test('a change is heard at once, is kept apart from the sound, and goes to the disk a moment later',()=>{
 const s=shop(),heard=[];s.store.subscribe(l=>heard.push(l));
 assert.equal(s.store.edit('t:factory:One',{a:3}),true);assert.deepEqual(heard,[false]);
 assert.equal(s.store.params('factory:One').a,3);assert.equal(s.store.find('t:factory:One').params.a,1);assert.ok(s.store.isEdited('t:factory:One'));
 assert.equal(s.disk.has('k'),false);s.later();assert.equal(JSON.parse(s.disk.get('k')).edits['factory:One'].a,3);
 assert.equal(s.store.commit('t:factory:One'),false,'a factory sound is never written over');
 s.store.edit('t:factory:One',{a:1});assert.equal(s.store.isEdited('t:factory:One'),false,'back at the saved value = not changed');
 assert.equal(s.store.edit('t:nothing',{a:1}),false);
});
test('own sounds: saved as, changed, saved, removed; names stay different; a reload finds them',()=>{
 const s=shop();s.store.edit('t:factory:One',{a:7});
 const id=s.store.saveAs('t:factory:One','  Mine ');assert.match(id,/^t:user:/);assert.equal(s.store.params(id).a,7);assert.equal(s.store.isEdited('t:factory:One'),false,'the changes moved into the new sound');
 assert.equal(s.store.find(s.store.saveAs(id,'Mine')).name,'Mine 2');
 s.store.edit(id,{a:8});assert.equal(s.store.commit(id),true);assert.equal(s.store.find(id).params.a,8);
 const again=shop(s.disk.get('k'));assert.deepEqual(plain(again.store.own().map(q=>[q.name,q.params.a])),[['Mine',8],['Mine 2',7]]);
 assert.equal(s.store.remove(id),true);assert.equal(s.store.find(id),null);assert.equal(s.store.remove('t:factory:One'),false);
});
test('a full disk: nothing is lost in memory, and it is said',()=>{
 const s=shop(),id=s.store.saveAs('t:factory:One','A');s.fill(true);
 assert.equal(s.store.saveAs(id,'B'),null);assert.equal(s.store.own().length,1);
 s.store.edit(id,{a:5});s.later();assert.equal(s.store.edit(id,{a:6}),false,'told with the next change');assert.equal(s.store.params(id).a,6);
});
test('files: what comes out goes in again once; damaged files and values do no harm',()=>{
 const s=shop(),id=s.store.saveAs('t:factory:One','A'),text=s.store.exportText(id),other=shop();
 const [got]=other.store.importText(text);assert.equal(other.store.find(got).name,'A');assert.deepEqual(plain(other.store.importText(text)),[got]);assert.equal(other.store.own().length,1);
 assert.throws(()=>other.store.importText('{"format":"x"}'),/no Test sound/);assert.throws(()=>other.store.importText('nonsense'),{name:'SyntaxError'});
 for(const bad of ['nonsense','null','{"format":"f","user":5}','{"format":"f","user":[null,{"id":"<b>","name":7,"params":{"a":"x"}}],"edits":{"zz":{"a":1}}}']){const b=shop(bad).store;assert.ok(b.list().length>=1);for(const q of b.list())assert.ok(Number.isFinite(b.params(q.id).a))}
});
test('a sound that gets a new id takes the other lanes along',()=>{
 const {panel}=shop().box,got=[];for(const lane of ['wave','keyboard','particle'])panel.laneChanged(lane,lane==='particle'?'x':'s@1',id=>got.push(lane+' '+id));
 panel.follow('s@1','s@2');assert.deepEqual(got,['wave s@2','keyboard s@2']);panel.follow('s@1','s@3');assert.equal(got.length,2);
});

const shared=()=>{const box={};vm.createContext(box);vm.runInContext(read('src/soundpanel/03_shared.js')+';globalThis.out={T:panelText,panelLibrary}',box);return box.out};
test('intervals can be typed as a fraction, a number, cents, or steps of an equal division',()=>{
 const {T}=shared(),cents=t=>1200*Math.log2(T.readRatio(t));
 for(const [t,c] of [['3/2',701.955],['7:4',968.826],['1.5',701.955],['1,5',701.955],['×1.5',701.955],['702 ct',702],['-31.77c',-31.77],['7\\12',700],['11 \\ 19',694.737]])assert.ok(Math.abs(cents(t)-c)<.001,t+' = '+cents(t));
 for(const t of ['','abc','3/','1.2.3','--2','5 apples'])assert.ok(Number.isNaN(T.readRatio(t)),t);
 assert.equal(T.ratio(1.5),'3/2');assert.equal(T.ratio(2),'×2');assert.equal(T.ratio(11/8),'11/8');assert.equal(T.ratio(2**(7/12)),'×1.4983');
});
test('sounds with revisions: a change is heard, saving gives a new id, what is changed stays out of the library until then',()=>{
 const {panelLibrary}=shared(),heard=[];let entries=[{id:'a',revision:1,instrument:{name:'A',v:1}}];
 const library={list:()=>entries,save(instrument,o){if(o.id){const e=entries.find(x=>x.id===o.id);assert.equal(o.expectedRevision,e.revision);const n={id:e.id,revision:e.revision+1,instrument};entries=[n];return n}const n={id:'b',revision:1,instrument};entries=[...entries,n];return n},remove(id){entries=entries.filter(e=>e.id!==id);return true}};
 const find=id=>entries.find(e=>'x:'+e.id+'@'+e.revision===id)?.instrument??(id==='x:factory:z'?{name:'Z',v:9}:null);
 const L=panelLibrary({prefix:'x:',label:'X',library,find,kept:new Map(),apply:(id,i)=>heard.push([id,i&&i.v])});
 L.change('x:a@1',{name:'A',v:2});assert.deepEqual(plain(heard),[['x:a@1',2]]);assert.equal(entries[0].instrument.v,1);assert.equal(L.now('x:a@1').v,2);assert.equal(L.status('x:a@1'),'Changed, not saved');
 assert.equal(L.commit('x:a@1'),'x:a@2');assert.equal(entries[0].instrument.v,2);assert.equal(L.isEdited('x:a@1'),false);
 L.change('x:factory:z',{name:'Z',v:10});assert.equal(L.commit('x:factory:z'),false);assert.equal(L.saveAs('x:factory:z',' New '),'x:b@1');assert.deepEqual(plain(entries[1].instrument),{name:'New',v:10});assert.equal(L.now('x:factory:z').v,9);
 L.change('x:b@1',{name:'New',v:11});L.change('x:b@1',{name:'New',v:10});assert.equal(L.isEdited('x:b@1'),false,'back at the saved values');
 assert.equal(L.remove('x:b@1'),true);assert.equal(entries.length,1);
});
test('particle echo: one gate per context, each output once, open only with Echo on, and it follows a new delay',()=>{
 const s=read('src/audio/03b_live_loop_recorder_bridge.js'),i=s.indexOf('const __XenParticleEcho='),j=s.indexOf('\n})();',i)+6;
 const echo=new Function(s.slice(i,j)+';return __XenParticleEcho')(),made=[],ctx={currentTime:0,createGain(){const g={gain:{value:0,setTargetAtTime(v){this.value=v}},out:[],connect(n){this.out.push(n)},disconnect(n){this.out=this.out.filter(x=>x!==n)}};made.push(g);return g}};
 const out={to:[],connect(n){this.to.push(n)}},d1={},d2={};
 echo.sync(ctx,d1,true);assert.equal(made.length,0,'nothing is built before a synth needs it');
 echo.feed(ctx,out);echo.feed(ctx,out);assert.equal(out.to.length,1);assert.equal(made.length,1);
 echo.sync(ctx,d1,false);assert.deepEqual([made[0].gain.value,made[0].out.length],[0,1]);echo.sync(ctx,d1,true);assert.equal(made[0].gain.value,1);
 echo.sync(ctx,d2,true);assert.deepEqual(made[0].out,[d2]);echo.sync(ctx,null,false);assert.deepEqual([made[0].out.length,made[0].gain.value],[0,0]);
 echo.feed({},out);assert.match(s,/if\(family&&kind==='particle'\)__XenParticleEcho\.feed\(ctx,node\)/,'taken behind the EQ');
});

test('Nodal panel debounces per sound and reports errors only for the current recipe',async()=>{
 const timers=new Map(),calls=[],jobs=[],panelModels={};let ticket=0;
 const box={panelModels,__XenNodalModel:{normalize:p=>p},__XenNodalLibrary:{},__NodalOrgans:new Proxy({},{get:()=>({color:''})}),
  __XenNodalFactoryTroodleKey:'nodal:factory:troodle',__xenSoundWindow:{refresh(){}},
  __XenNodalSurfaces:{saved:()=>({nodes:[],name:'original'}),draft:(id,p)=>{calls.push([id,p?.name]);return new Promise((resolve,reject)=>jobs.push({resolve,reject}))}},
  setTimeout:(f,ms,id)=>{const token=++ticket;timers.set(token,()=>f(id));return token},clearTimeout:token=>timers.delete(token)};
 box.window=box;vm.createContext(box);vm.runInContext(read('src/soundpanel/03_shared.js')+'\n'+read('src/soundpanel/07_nodal.js'),box);
 const fire=()=>{for(const [token,run] of timers){timers.delete(token);run()}};
 const p=panelModels.nodal('wave'),q=panelModels.nodal('keyboard'),a='nodal:a@1',b='nodal:b@1';
 p.edit(a,{name:'A1',nodes:[]});q.edit(b,{name:'B',nodes:[]});p.edit(a,{name:'A2',nodes:[]});fire();
 assert.deepEqual(calls,[[b,'B'],[a,'A2']]);
 p.edit(a,null);jobs[0].reject(Error('[nodal] B failed'));jobs[1].reject(Error('obsolete'));await Promise.resolve();
 assert.equal(p.problem(a),'');assert.equal(q.problem(b),'B failed');
 q.edit(b,null);fire();assert.deepEqual(calls.slice(2),[[a,undefined],[b,undefined]]);
 jobs[2].resolve(true);jobs[3].resolve(true);await Promise.resolve();assert.equal(q.problem(b),'');
});

test('Nodal drafts prepare independently, supersede only the same sound, and cannot outlive disposal',async()=>{
 const src=read('src/nodal/12_surface_runtime.js'),ctx={state:'running',currentTime:5,sampleRate:48000};
 const box={performance:{now:()=>100},__XenNodalFactoryTroodleKey:'nodal:factory:troodle',__XenNodalHoldPCM:{stopAll(){}}};
 vm.createContext(box);vm.runInContext(src.slice(src.indexOf('function createNodalSurfaceRuntime(')),box);
 const library={list:()=>['a','b'].map(id=>({id,revision:1,instrument:{name:id}}))};
 const player={snapshot:()=>({disposed:false}),pin:()=>true,dispose(){},prepare:i=>{i.started?.();return i.pending}};
 const surface=box.createNodalSurfaceRuntime({library,live:{createPlayer:async()=>player},model:{normalize:i=>i}});
 const config={getContext:()=>ctx,getOutput:()=>({}),ensureReady:async()=>{}};
 surface.configure(config);
 const a='nodal:a@1',b='nodal:b@1',wave=()=>surface.recipeForLane('wave').instrument.name;
 await surface.select('wave',a);await surface.select('keyboard',b);
 const pending=async(name)=>{
  const job=Promise.withResolvers(),started=Promise.withResolvers();
  const result=surface.draft(a,{name,pending:job.promise,started:started.resolve});
  await started.promise;return {...job,result};
 };
 const first=await pending('A1');
 assert.equal(await surface.draft(b,{name:'B1'}),true);
 assert.equal(surface.recipeForLane('keyboard').instrument.name,'B1');assert.equal(wave(),'a');
 first.resolve();assert.equal(await first.result,true);assert.equal(wave(),'A1');
 const stale=await pending('A2');
 assert.equal(await surface.draft(a,{name:'A3'}),true);stale.reject(Error('obsolete'));
 assert.equal(await stale.result,false);assert.equal(wave(),'A3');
 const late=await pending('A4');surface.dispose();surface.configure(config);
 late.resolve();assert.equal(await late.result,false);await surface.select('wave',a);assert.equal(wave(),'A3');
 assert.equal(await surface.draft(a,null),true);assert.equal(wave(),'a');
});

function sharedShop(initial, specOverride){
 const disk=new Map(initial?[['k',initial]]:[]);let full=false,uuid=0;
 const stats={gets:0,sets:0};
 const makeTab=(customSpec)=>{
  const timers=new Map(),listeners={storage:[],pagehide:[]};let tid=0;
  const box={
   localStorage:{
    getItem:k=>{stats.gets++;return disk.has(k)?disk.get(k):null},
    setItem:(k,v)=>{stats.sets++;if(full)throw Object.assign(new Error('QuotaExceededError'),{name:'QuotaExceededError'});disk.set(k,String(v))}
   },
   setTimeout:f=>{const id=++tid;timers.set(id,f);return id},
   clearTimeout:id=>{timers.delete(id)},
   addEventListener:(n,f)=>{(listeners[n]||(listeners[n]=[])).push(f)},
   crypto:{randomUUID:()=>'n01-'+(++uuid)}
  };
  box.window=box;vm.createContext(box);
  vm.runInContext(require('./helpers/direct_synth_adapter.cjs').SONG_SOUNDS+read('src/mix/01c_sound_panel.js')+';globalThis.make=__xenSoundStore',box);
  const spec=customSpec||specOverride||{
   storage:'k',format:'f',label:'Test',prefix:'t:',
   factory:()=>[{id:'factory:One',name:'One',params:{a:1}},{id:'factory:Two',name:'Two',params:{a:5}}],
   clean:q=>({a:Number.isFinite(q?.a)?Math.max(0,Math.min(10,q.a)):0})
  };
  return {
   store:box.make(spec),timers,box,
   flushTimers:()=>{for(const [id,f] of [...timers.entries()]){timers.delete(id);f()}},
   emitStorage:(key='k')=>{for(const f of listeners.storage)f({key,newValue:disk.get(key)??null})},
   emitPagehide:()=>{for(const f of listeners.pagehide)f({})}
  };
 };
 return {disk,stats,makeTab,fill:v=>{full=v}};
}

test('N01: concurrent edit and saveAs keep both the new sound and level 2 (with and without sync reader, plus pagehide)',()=>{
 for(const mode of ['no-sync-reader','sync-reader','pagehide-before-timer']){
  const env=sharedShop(),tabA=env.makeTab(),tabB=env.makeTab();
  if(mode!=='no-sync-reader'){
   tabA.store.subscribe(()=>{tabA.store.list();tabA.store.params('t:factory:One')});
  }
  tabA.store.list();
  assert.equal(tabA.store.edit('t:factory:One',{a:2}),true);
  assert.equal(tabA.store.hasPending('t:factory:One'),true,'queued timer is not yet confirmed storage');
  const savedId=tabB.store.saveAs('t:factory:One','New');
  assert.match(savedId,/^t:user:/);
  if(mode!=='no-sync-reader')tabA.emitStorage('k');
  assert.equal(tabA.store.params('t:factory:One').a,2,mode+': local edit survives before persist');
  if(mode==='pagehide-before-timer'){
   tabA.emitPagehide();
   assert.equal(tabA.timers.size,0,'pagehide cancels pending debounce timer');
  }else{
   tabA.flushTimers();
  }
  assert.equal(tabA.store.hasPending(),false,mode+': persisted after flush');
  const reopened=env.makeTab().store;
  assert.ok(reopened.own().some(s=>s.name==='New'),mode+': newly saved sound exists after reopen');
  assert.equal(reopened.params('t:factory:One').a,2,mode+': level 2 exists after reopen');
  const raw=JSON.parse(env.disk.get('k'));
  assert.equal(raw.version,1,'V1 storage schema preserved without silent migration');
 }
});

test('N01: same-ID concurrent edit goes visibly into conflict, preserves remote, and offers save-as-copy',()=>{
 const env=sharedShop(),tabA=env.makeTab(),tabB=env.makeTab();
 tabA.store.list();tabB.store.list();
 tabA.store.edit('t:factory:One',{a:2});
 tabB.store.edit('t:factory:One',{a:6});tabB.flushTimers();
 tabA.emitStorage('k');
 assert.equal(tabA.store.params('t:factory:One').a,6,'remote value preserved');
 const conflict=tabA.store.conflict('t:factory:One');
 assert.ok(conflict,'conflict recorded');
 assert.equal(conflict.reason,'modified');
 assert.equal(conflict.draft.a,2);
 assert.equal(conflict.remote.a,6);
 assert.match(tabA.store.problem('t:factory:One'),/Changed in another tab/);
 // Firing any stale timer does not overwrite the remote value.
 tabA.flushTimers();
 assert.equal(env.makeTab().store.params('t:factory:One').a,6);
 // User saves the conflicted draft as a copy.
 const copyId=tabA.store.saveConflictAsCopy('t:factory:One','One draft');
 assert.match(copyId,/^t:user:/);
 assert.equal(tabA.store.conflict('t:factory:One'),null);
 assert.equal(tabA.store.problem('t:factory:One'),'');
 const reopened=env.makeTab().store;
 assert.equal(reopened.params('t:factory:One').a,6,'remote edit still intact');
 assert.equal(reopened.find(copyId).params.a,2,'draft preserved in new copy');
});

test('N01: remote deletion during local edit never resurrects the entry and keeps local draft as conflict',()=>{
 const env=sharedShop(),tabA=env.makeTab(),tabB=env.makeTab();
 const ownId=tabA.store.saveAs('t:factory:One','Pad');
 assert.ok(ownId);
 tabB.store.list();
 // Tab A starts editing Pad (timer still pending), Tab B deletes Pad.
 tabA.store.edit(ownId,{a:9});
 assert.equal(tabB.store.remove(ownId),true);
 // Tab A flushes via stale timer without prior storage event.
 tabA.flushTimers();
 const reopened=env.makeTab().store;
 assert.equal(reopened.find(ownId),null,'deleted own sound is never resurrected by stale timer');
 const c=tabA.store.conflict(ownId);
 assert.ok(c,'deleted-while-edited conflict exposed');
 assert.equal(c.reason,'deleted');
 assert.equal(c.draft.a,9);
 assert.match(tabA.store.problem(ownId),/Deleted in another tab/);
 const rescued=tabA.store.saveConflictAsCopy(ownId);
 assert.match(rescued,/^t:user:/);
 assert.equal(env.makeTab().store.find(rescued).params.a,9);
});

test('N01: explicit reset and all write paths (commit, saveAs, remove, importText) merge independent IDs',()=>{
 const env=sharedShop(),tabA=env.makeTab(),tabB=env.makeTab();
 const u1=tabA.store.saveAs('t:factory:One','U1');
 const u2=tabA.store.saveAs('t:factory:Two','U2');
 tabB.store.list();
 // Persist an edit on factory:One, then Tab A explicitly resets it while Tab B adds U3.
 tabA.store.edit('t:factory:One',{a:4});tabA.flushTimers();
 tabB.store.list();
 tabA.store.edit('t:factory:One',null);
 assert.equal(tabA.store.isEdited('t:factory:One'),false);
 const u3=tabB.store.saveAs('t:factory:Two','U3');
 tabA.flushTimers();
 let check=env.makeTab().store;
 assert.equal(check.isEdited('t:factory:One'),false,'explicit reset persisted');
 assert.ok(check.find(u3),'U3 preserved across reset flush');
 // Commit on U1 while Tab B independently edits factory:Two.
 tabA.store.edit(u1,{a:7});
 tabB.store.edit('t:factory:Two',{a:8});tabB.flushTimers();
 assert.equal(tabA.store.commit(u1),true);
 check=env.makeTab().store;
 assert.equal(check.find(u1).params.a,7);
 assert.equal(check.params('t:factory:Two').a,8,'commit preserved Tab B edit on independent ID');
 // Remove U2 while Tab A has a pending edit on factory:One and Tab B imports a sound.
 const exported=tabB.store.exportText(u1);
 tabA.store.edit('t:factory:One',{a:3});
 assert.equal(tabB.store.remove(u2),true);
 tabA.flushTimers();
 const imported=tabB.store.importText(exported.replace('"U1"','"Imported"'));
 assert.equal(imported.length,1);
 check=env.makeTab().store;
 assert.equal(check.find(u2),null,'removal preserved');
 assert.equal(check.params('t:factory:One').a,3,'independent edit preserved across remove/import');
 assert.ok(check.own().some(s=>s.name==='Imported'),'import preserved');
});

test('N01: quota failure keeps draft in memory, reports problem, avoids notification loops and per-drag storage I/O',()=>{
 const env=sharedShop(),tab=env.makeTab();
 let calls=0;
 tab.store.subscribe(()=>{
  calls++;
  assert.ok(calls<50,'no notification loop');
  tab.store.list();
  tab.store.params('t:factory:One');
 });
 tab.store.list();
 const getsBefore=env.stats.gets,setsBefore=env.stats.sets;
 for(let i=1;i<=25;i++)assert.equal(tab.store.edit('t:factory:One',{a:1+i*0.1}),true);
 assert.equal(env.stats.gets-getsBefore,0,'zero extra storage reads per slider drag');
 assert.equal(env.stats.sets-setsBefore,0,'zero extra storage writes per slider drag');
 assert.equal(tab.store.hasPending('t:factory:One'),true);
 // Quota error on flush keeps draft in memory and reports visible problem.
 env.fill(true);
 assert.equal(tab.store.flush(),false);
 assert.equal(tab.store.hasPending('t:factory:One'),true,'failed persist keeps pending draft');
 assert.equal(tab.store.params('t:factory:One').a,3.5);
 assert.match(tab.store.problem('t:factory:One'),/refused to store/);
 assert.equal(tab.store.edit('t:factory:One',{a:4}),false,'reports unstored state on next edit');
 // Quota clears: flush persists draft and clears problem.
 env.fill(false);
 assert.equal(tab.store.flush(),true);
 assert.equal(tab.store.hasPending(),false);
 assert.equal(tab.store.problem('t:factory:One'),'');
 assert.equal(env.makeTab().store.params('t:factory:One').a,4);
 // Re-emitting identical storage event does not cause a notification loop.
 const beforeNoise=calls;
 tab.emitStorage('k');
 assert.equal(calls,beforeNoise,'identical storage snapshot does not trigger redundant notification');
});

test('N01: cross-family verification with Holomorph (04_library.js) and Classic store specs + legacy V1 blob',()=>{
 const disk=new Map();
 // Pre-seed legacy V1 format for Holomorph.
 disk.set('xensonar.holomorph.sounds.v1',JSON.stringify({
  format:'xensonar.holomorph',version:1,
  user:[{id:'user:legacy-1',name:'Legacy Glass',params:{level:0.4}}],
  edits:{}
 }));
 let uid=0;
 function loadHoloTab(){
  const timers=new Map(),listeners={storage:[],pagehide:[]};let tid=0,refreshes=0;
  const box={
   localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,String(v))},
   setTimeout:f=>{const id=++tid;timers.set(id,f);return id},
   clearTimeout:id=>{timers.delete(id)},
   addEventListener:(n,f)=>{(listeners[n]||(listeners[n]=[])).push(f)},
   crypto:{randomUUID:()=>'holo-'+(++uid)},
   HOLO_PARAMS:[[0,'level','Level',0,1,0.5,'lin','','orbit',''],[1,'depth','Depth',0,4,1,'lin','','orbit','']],
   HOLO_FACTORY:[['Mandel Kalimba','factory',{level:0.5,depth:1}]],
   holoParams:q=>[Number.isFinite(q?.level)?q.level:0.5,Number.isFinite(q?.depth)?q.depth:1],
   __holoHost:{refresh(){refreshes++;box.__holoLibrary.params('holomorph:factory:Mandel Kalimba')}},
   __XenHolomorph:{refresh(){refreshes++}}
  };
  box.window=box;vm.createContext(box);
  vm.runInContext(require('./helpers/direct_synth_adapter.cjs').SONG_SOUNDS+read('src/mix/01c_sound_panel.js')+'\n'+read('src/holomorph/04_library.js')+';globalThis.__holoLibrary=__holoLibrary;',box);
  return {
   lib:box.__holoLibrary,refreshes:()=>refreshes,
   flushTimers:()=>{for(const [id,f] of [...timers.entries()]){timers.delete(id);f()}},
   emitStorage:()=>{for(const f of listeners.storage)f({key:'xensonar.holomorph.sounds.v1'})}
  };
 }
 const hA=loadHoloTab(),hB=loadHoloTab();
 assert.equal(hA.lib.find('holomorph:user:legacy-1').name,'Legacy Glass','reads legacy V1 Holomorph sound');
 hA.lib.edit('holomorph:factory:Mandel Kalimba',{level:0.85,depth:2});
 const savedHolo=hB.lib.saveAs('holomorph:factory:Mandel Kalimba','Tab B Holo');
 assert.match(savedHolo,/^holomorph:user:/);
 hA.emitStorage();
 assert.equal(hA.lib.params('holomorph:factory:Mandel Kalimba').level,0.85,'__holoHost.refresh() sync reader did not wipe draft');
 hA.flushTimers();
 const hReopen=loadHoloTab().lib;
 assert.ok(hReopen.find(savedHolo),'Tab B Holomorph sound kept');
 assert.ok(hReopen.find('holomorph:user:legacy-1'),'Legacy V1 Holomorph sound kept');
 assert.equal(hReopen.params('holomorph:factory:Mandel Kalimba').level,0.85,'Tab A Holomorph edit kept');

 // Classic family store spec (xensonar.classic.sounds.v1) with synchronous renew()-style reader.
 const classicSpec={
  storage:'xensonar.classic.sounds.v1',format:'xensonar.classic',label:'Classic',prefix:'classic:',
  factory:()=>[{id:'wave:glass_ping',name:'Glass Ping',params:{level:1}}],
  clean:q=>({level:Number.isFinite(q?.level)?q.level:1})
 };
 const cEnv=sharedShop(null,classicSpec),cA=cEnv.makeTab(),cB=cEnv.makeTab();
 cA.store.subscribe(()=>{for(const s of cA.store.list())if(cA.store.isEdited(s.id))cA.store.params(s.id)});
 cA.store.edit('classic:wave:glass_ping',{level:2});
 const savedClassic=cB.store.saveAs('classic:wave:glass_ping','Classic B');
 cA.emitStorage('xensonar.classic.sounds.v1');
 cA.flushTimers();
 const cReopen=cEnv.makeTab().store;
 assert.ok(cReopen.find(savedClassic),'Classic Tab B sound kept');
 assert.equal(cReopen.params('classic:wave:glass_ping').level,2,'Classic Tab A edit kept');
});


test('Save As keeps a newer remote edit when the storage event has not arrived yet',()=>{
 const s=shop();
 s.store.edit('factory:One',{a:2});s.later();
 const disk=JSON.parse(s.disk.get('k'));
 disk.edits['factory:One']={a:5};
 s.disk.set('k',JSON.stringify(disk));
 const id=s.store.saveAs('factory:One','Local');
 const reopened=shop(s.disk.get('k')).store;
 assert.equal(reopened.params(id).a,2);
 assert.equal(reopened.params('factory:One').a,5);
});

test('a pending flush cannot overwrite damaged or unsupported libraries',()=>{
 for(const data of ['{broken', '{"format":"f","version":2,"user":[]}', '{"format":"f","user":5}']){
  const s=shop();
  s.store.edit('factory:One',{a:4});
  s.disk.set('k',data);s.later();
  assert.equal(s.disk.get('k'),data);
  assert.equal(s.store.params('factory:One').a,4);
  assert.equal(s.store.saveAs('factory:One','New'),null);
  assert.equal(s.disk.get('k'),data);
 }
});
