'use strict';
/* Where are the parts of the page bound to each other? Reads the page like tools/slim does and writes nothing.
 *   node tools/bindings/graph.cjs [--json file]
 *  - scopes: how many files share one lexical scope (they can use each other's names without any interface)
 *  - areas: references from one area to names declared in another area of the same scope
 *  - shared state: module-level variables that a file other than their owner assigns to
 *  - mixed owners: outermost functions that use React hooks or the DOM and also build Web Audio nodes themselves
 * Property accesses (window.x, bundle.y) are not counted, so the numbers are a lower bound. */
const R='../slim/node_modules/';const fs=require('fs'),acorn=require(R+'acorn'),walk=require(R+'acorn-walk'),es=require(R+'eslint-scope');
const {out,blocks,fileAt}=require('../slim/page.cjs').load();
const area=f=>{const p=(f||'template').replace(/^src\//,'').split('/');if(p.length===1)return 'root';
 return p[0]==='runtime'&&p[1]==='instrument'?'runtime/instrument':p[0]==='app'?'app/'+(p.length>2?p[1]:''):p[0]};
const AUDIO=/^(createGain|createOscillator|createBufferSource|createBiquadFilter|createDynamicsCompressor|createDelay|createConvolver|createStereoPanner|createAnalyser|createWaveShaper|createMediaStreamDestination|createChannelMerger|createChannelSplitter)$/;
const HOOK=/^use[A-Z]/;
const res={scopes:[],areas:{},state:[],mixed:[]};
for(const b of blocks){if(b.kind==='other')continue;const src=out.slice(b.start,b.end);let ast;
 const mod=b.kind==='module';
 try{ast=acorn.parse(src,{ecmaVersion:2024,sourceType:mod?'module':'script',ranges:true,allowReturnOutsideFunction:true})}catch{try{ast=acorn.parse('('+src+')',{ecmaVersion:2024,ranges:true});}catch{continue}}
 const at=n=>fileAt(b.start+n.range[0]).file;
 const sm=es.analyze(ast,{ecmaVersion:2022,sourceType:mod?'module':'script',ignoreEval:true/* __xenEvalInModule would hide every module name */});
 /* scope that holds names of more than one file: the module scope, or the body of a room's outer function */
 const files=new Set();walk.simple(ast,{Statement(n){files.add(at(n))}});files.delete(null);
 if(files.size>1)res.scopes.push({id:b.id||b.kind,files:files.size,chars:src.length});
 for(const sc of sm.scopes)for(const v of sc.variables){const d=v.defs[0];if(!d)continue;const own=at(d.name);
  const foreign=v.references.filter(r=>at(r.identifier)!==own);if(!foreign.length)continue;
  for(const r of foreign){const k=area(at(r.identifier))+' > '+area(own);if(area(at(r.identifier))!==area(own))res.areas[k]=(res.areas[k]||0)+1}
  const w=foreign.filter(r=>r.isWrite());if(w.length)res.state.push({name:v.name,owner:own,writers:[...new Set(w.map(r=>at(r.identifier)))]})}
 const seen=[];walk.fullAncestor(ast,(n,_s,anc)=>{if(n.type!=='CallExpression'&&n.type!=='NewExpression')return;const c=n.callee,name=c.type==='MemberExpression'?c.property.name:c.name;if(!name)return;
  const kind=AUDIO.test(name)||name==='AudioWorkletNode'?'audio':HOOK.test(name)?'hook':null;if(!kind)return;
  const fns=anc.filter(a=>/Function/.test(a.type)&&a.range[1]-a.range[0]<src.length*.5);const hit=fns[0];if(!hit)return;
  let e=seen.find(x=>x.f===hit);if(!e)seen.push(e={f:hit,audio:0,hook:0,p:anc});e[kind]++});
 for(const e of seen)if(e.audio&&e.hook){const i=e.p.indexOf(e.f),par=e.p[i-1];res.mixed.push({name:e.f.id?.name||par?.id?.name||par?.key?.name||par?.left?.property?.name||'(anonymous)',file:at(e.f),audioNodes:e.audio,hooks:e.hook,chars:e.f.range[1]-e.f.range[0]})}
}
res.scopes.sort((a,b)=>b.files-a.files);res.mixed.sort((a,b)=>b.audioNodes-a.audioNodes);
const i=process.argv.indexOf('--json');if(i>0)fs.writeFileSync(process.argv[i+1],JSON.stringify(res,null,1));
console.log('shared scopes');for(const s of res.scopes.slice(0,8))console.log(' ',String(s.files).padStart(4),'files',String(Math.round(s.chars/1024)).padStart(6),'KB ',s.id);
console.log('references between areas');for(const [k,n] of Object.entries(res.areas).sort((a,b)=>b[1]-a[1]).slice(0,24))console.log(' ',String(n).padStart(5),k);
console.log('module variables written by another file:',res.state.length);for(const s of res.state.slice(0,30))console.log('  '+s.name,s.owner,'<-',s.writers.join(', '));
console.log('functions that own React hooks and Web Audio nodes:',res.mixed.length);for(const m of res.mixed.slice(0,30))console.log(' ',String(m.audioNodes).padStart(3),'nodes',String(m.hooks).padStart(3),'hooks ',m.name,m.file);
