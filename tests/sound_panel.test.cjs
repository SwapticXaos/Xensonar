'use strict';
// The sounds behind the "Edit" window, without a browser: own sounds and unsaved changes in the shared store, sounds with revisions, typed intervals,
// and the gate that lets synths with an engine of their own into the particle echo.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function shop(stored){
 const disk=new Map(stored?[['k',stored]]:[]),timers=[],on={};let full=false;
 const box={localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(full)throw new Error('QuotaExceeded');disk.set(k,String(v))}},setTimeout:f=>timers.push(f),clearTimeout:i=>{timers[i-1]=null},addEventListener:(n,f)=>{on[n]=f},crypto:{randomUUID:()=>'id-'+(++box.n)},n:0};
 box.window=box;vm.createContext(box);vm.runInContext(read('src/mix/01c_sound_panel.js')+';globalThis.make=__xenSoundStore;globalThis.panel=__XenSoundPanel',box);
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
