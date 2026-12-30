const fs=require('fs'),es=require('esbuild'),ts=require('typescript');
const read=f=>fs.readFileSync(f,'utf8'), files=JSON.parse(read('now/source-manifest.json')).sources.flatMap(x=>x.files).filter(p=>p.endsWith('.js')).concat(fs.readdirSync('now/src/ts',{recursive:true}).filter(x=>x.endsWith('.ts')&&!x.endsWith('.d.ts')).map(x=>'src/ts/'+x));
const q=JSON.parse(read('F.json')),d=JSON.parse(read('diff.json')),control=require('./ctrl.json');
let dest=fs.openSync('tokens.jsonl','w');
const ac=require('acorn');
function tokens(code){
 const t=[];
 for(const a of ac.tokenizer(code,{ecmaVersion:'latest',sourceType:'module'})){
 let v=a.type.label;
 if(['string','regexp','template','invalidTemplate'].includes(v))v='~';
 else if(v==='num')v=String(a.value);
 else if(v==='name'||a.type.keyword&&['.','?.'].includes(t.at(-1))){
 v=a.value;
 if(t.at(-1)==='.'||t.at(-1)==='?.'||/^\s*:/.test(code.slice(a.end,a.end+6))&&['{',','].includes(t.at(-1)))v='@'+v;
 else if(!/^(Math|Number|String|Object|Array|Map|Set|Float32Array|Float64Array|Uint8Array|Date|performance|window|document|globalThis|Infinity|NaN|undefined|Boolean|Promise|Error|RegExp)$/.test(v))v='_'
 }else if(a.value!==undefined&&typeof a.value==='string')v=a.value;
 if(!['export',';'].includes(v))t.push(v)
 }return t
}
for(const [root,paths] of [['now',files],['hist',[...q,...Object.keys(d),...Object.keys(control)]]]){
 for(let p of paths){
 let code=read(root+'/'+p),tokensets=[];
 for(let m of (root==='hist'?[true,false]:[false,true])){
 try{
 let src=!m&&p.endsWith('.js')?code:es.transformSync(code,{loader:p.endsWith('x')?'tsx':p.endsWith('ts')?'ts':'js',minifySyntax:m,target:'esnext',jsx:'automatic',legalComments:'none',logLevel:'silent'}).code;
 tokensets.push(tokens(src))
 }catch(e){if(!m)throw e}
 }
 fs.writeSync(dest,JSON.stringify([root,p,tokensets])+'\n')
 }
 console.log(root,paths.length)
}
