'use strict';
/* Values that look alive but reach no control and no effect (analysis tool, never part of index.html, deletes nothing).
 *
 *   node tools/slim/zombie_props.cjs [--json file]
 *
 * dead_code.cjs keeps a value alive as soon as reachable code mentions it. In the React shell many values are only handed on:
 * state -> bundle object -> props -> destructured parameter that nobody uses. This tool follows property names to that end.
 * A property name is live when some code reads it for more than handing it on. A binding is live when live code uses it.
 * Names are matched across the whole page, so equal names hide each other: the list is incomplete, never a proof.
 * Names that also occur as text (persisted field lists, tests) or that are never read by name (DOM props, records) stay live.
 * Every hit is a candidate. Check persistence and side effects by hand before deleting.
 */
const fs=require('fs');const acorn=require('acorn'),eslintScope=require('eslint-scope');
const {out,blocks,fileAt}=require('./page.cjs').load();
const HOOK=/(^|\.)(useRef|useState|useMemo|useCallback)$/;
const nodes=new Map(),live=[],info=new Map(),handed=new Set(),read=new Map(),textual=new Set(),globals=new Map(),free=[];
const edge=(from,to)=>{if(!nodes.has(from))nodes.set(from,new Set());nodes.get(from).add(to)};
const use=(sinks,target)=>{for(const s of sinks)s===null?live.push(target):edge(s,target)};
const keyOf=p=>p.computed?null:p.key.type==='Identifier'?p.key.name:p.key.type==='Literal'?String(p.key.value):null;
const callee=n=>n.type==='Identifier'?n.name:n.type==='MemberExpression'&&!n.computed?callee(n.object)+'.'+n.property.name:'';
let uid=0;
for(const b of blocks){
 if(b.kind==='data')continue;const code=out.slice(b.start,b.end);let ast;
 try{ast=acorn.parse(code,{ecmaVersion:'latest',sourceType:b.kind==='module'?'module':'script',ranges:true,allowReturnOutsideFunction:true})}catch{continue}
 const up=new Map();(function link(n,p){up.set(n,p);for(const k in n){const v=n[k];if(k==='range'||!v||typeof v!=='object')continue;for(const c of Array.isArray(v)?v:[v])if(c&&typeof c.type==='string')link(c,n)}})(ast,null);
 const sm=eslintScope.analyze(ast,{ecmaVersion:2022,sourceType:b.kind==='module'?'module':'script',ignoreEval:true});
 const idOf=new Map(),bind=v=>{if(!idOf.has(v)){const id='b'+uid++;idOf.set(v,id);const d=v.identifiers[0];info.set(id,{name:v.name,at:d?b.start+d.start:null})}return idOf.get(v)};
 const varAt=new Map();for(const s of sm.scopes)for(const v of s.variables){for(const d of v.identifiers)varAt.set(d,v);if(b.kind==='module'&&s.type==='module'||s.type==='global')globals.set(v.name,bind(v))}
 const patternIds=p=>p.type==='Identifier'?[p]:p.type==='ObjectPattern'?p.properties.flatMap(q=>patternIds(q.type==='RestElement'?q.argument:q.value)):p.type==='ArrayPattern'?p.elements.flatMap(e=>e?patternIds(e):[]):p.type==='AssignmentPattern'?patternIds(p.left):p.type==='RestElement'?patternIds(p.argument):[];
 /* who needs the value at this place: property names, bindings, or null for a real use */
 function sinks(n){
  for(let c=n,p=up.get(n);p;c=p,p=up.get(p)){
   if(p.type==='Property'&&p.value===c&&up.get(p).type==='ObjectExpression'){const k=keyOf(p);return[k===null?null:'k'+k]}
   if(p.type==='Property'&&up.get(p).type==='ObjectPattern')continue;
   if(p.type==='VariableDeclarator'&&p.init===c)return pure(p.init)?patternIds(p.id).map(i=>varAt.get(i)?bind(varAt.get(i)):null):[null];
   if(p.type==='FunctionDeclaration'&&p.id&&varAt.get(p.id))return[bind(varAt.get(p.id))];
   if((p.type==='ArrowFunctionExpression'||p.type==='FunctionExpression')&&c!==p.body&&p.params.includes(c))continue;
   if(/^(ConditionalExpression|LogicalExpression|ArrayExpression|SpreadElement|TemplateLiteral|BinaryExpression|UnaryExpression|ArrowFunctionExpression|FunctionExpression|BlockStatement|ReturnStatement|ExpressionStatement|SequenceExpression|IfStatement|VariableDeclaration|ObjectPattern|AssignmentPattern|MemberExpression|ChainExpression|ObjectExpression|CallExpression|NewExpression|VariableDeclarator|AssignmentExpression|UpdateExpression|AwaitExpression|ForStatement|ForOfStatement|ForInStatement|WhileStatement|TryStatement|CatchClause|SwitchStatement|SwitchCase|ThrowStatement|DoWhileStatement|ClassBody|ClassDeclaration|MethodDefinition|PropertyDefinition|TaggedTemplateExpression|LabeledStatement|YieldExpression|ClassExpression|StaticBlock|ParenthesizedExpression|Property|TemplateElement|RestElement|ArrayPattern)$/.test(p.type))continue;
   return[null];
  }
  return[null];
 }
 /* evaluating it does nothing by itself: literals, functions, hooks, objects of those */
 function pure(n){
  if(!n)return true;if(/^(Literal|Identifier|ArrowFunctionExpression|FunctionExpression|TemplateLiteral)$/.test(n.type))return true;
  if(n.type==='MemberExpression'||n.type==='ChainExpression')return true;
  if(n.type==='ObjectExpression')return n.properties.every(p=>p.type==='SpreadElement'||pure(p.value));
  if(n.type==='ArrayExpression')return n.elements.every(e=>!e||e.type==='SpreadElement'||pure(e));
  if(n.type==='LogicalExpression'||n.type==='BinaryExpression')return pure(n.left)&&pure(n.right);
  if(n.type==='UnaryExpression')return pure(n.argument);
  if(n.type==='ConditionalExpression')return pure(n.test)&&pure(n.consequent)&&pure(n.alternate);
  if(n.type==='CallExpression')return HOOK.test(callee(n.callee));
  return false;
 }
 for(const s of sm.scopes)for(const r of s.references){
  const id=r.identifier;if(r.init&&r.isWrite()&&!r.isRead())continue;
  const v=r.resolved;const p=up.get(id);
  if(r.isWrite()&&!r.isRead())continue;
  if(v)use(sinks(id),bind(v));else free.push([sinks(id),id.name]);
 }
 for(const n of up.keys()){
  if(n.type==='MemberExpression'){
   const w=up.get(n),assigned=w.type==='AssignmentExpression'&&w.left===n;
   if(n.computed){if(n.property.type==='Literal'&&typeof n.property.value==='string')textual.add(n.property.value)}
   else if(!assigned)use(sinks(n),'k'+n.property.name),read.set(n.property.name,(read.get(n.property.name)||0)+1);
   else textual.add(n.property.name);
  }else if(n.type==='Property'&&up.get(n).type==='ObjectPattern'){
   const k=keyOf(n);if(k===null)continue;read.set(k,(read.get(k)||0)+1);
   for(const i of patternIds(n.value)){const v=varAt.get(i);v?edge(bind(v),'k'+k):live.push('k'+k)}
   if(n.value.type!=='Identifier'&&!patternIds(n.value).length)live.push('k'+k);
  }else if(n.type==='Property'&&up.get(n).type==='ObjectExpression'){const k=keyOf(n);if(k!==null){handed.add(k);if(!info.has('k'+k))info.set('k'+k,{name:k,at:b.start+n.start})}}
  else if(n.type==='Literal'&&typeof n.value==='string'&&n.value.length<60&&!(up.get(n).type==='Property'&&up.get(n).key===n))textual.add(n.value);
 }
}
for(const [s,name] of free)if(globals.has(name))use(s,globals.get(name));
for(const k of handed)if(!read.has(k)||textual.has(k))live.push('k'+k);
const seen=new Set(live),q=[...seen];while(q.length)for(const t of nodes.get(q.pop())||[])if(!seen.has(t)){seen.add(t);q.push(t)}
const lineOf=(()=>{const c=new Map();return at=>{const p=fileAt(at);if(!p.file)return'template';let s=p.start;const key=p.file;return key+':'+(out.slice(s,at).split('\n').length)}})();
const keys=[...handed].filter(k=>read.has(k)&&!seen.has('k'+k)).sort();
const dead=[...info].filter(([id])=>id[0]==='b'&&!seen.has(id)).map(([id,i])=>({name:i.name,at:i.at===null?'':lineOf(i.at)}));
const result={keys:keys.map(k=>({key:k,reads:read.get(k),first:lineOf(info.get('k'+k).at)})),bindings:dead};
const j=process.argv.indexOf('--json');if(j>0)fs.writeFileSync(process.argv[j+1],JSON.stringify(result,null,1));
console.log('handed-on property names without a reader:',keys.length,'of',handed.size,'| bindings only they keep:',dead.length);
if(j<0)for(const r of result.keys)console.log(String(r.reads).padStart(4),r.key.padEnd(44),r.first);
