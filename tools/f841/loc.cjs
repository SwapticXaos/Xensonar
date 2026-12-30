const fs=require('fs'),es=require('esbuild'),ts=require('typescript');
const read=f=>fs.readFileSync(f,'utf8'), files=JSON.parse(read('now/source-manifest.json')).sources.flatMap(x=>x.files).filter(p=>p.endsWith('.js')).concat(fs.readdirSync('now/src/ts',{recursive:true}).filter(x=>x.endsWith('.ts')&&!x.endsWith('.d.ts')).map(x=>'src/ts/'+x));
const ac=require('acorn');
function tokens(code,lines){
 const t=[];
 for(const a of ac.tokenizer(code,{locations:true,ecmaVersion:'latest',sourceType:'module'})){
 let v=a.type.label;
 if(['string','regexp','template','invalidTemplate'].includes(v))v='~';
 else if(v==='num')v=String(a.value);
 else if(v==='name'||a.type.keyword&&['.','?.'].includes(t.at(-1))){
 v=a.value;
 if(t.at(-1)==='.'||t.at(-1)==='?.'||/^\s*:/.test(code.slice(a.end,a.end+6))&&['{',','].includes(t.at(-1)))v='@'+v;
 else if(!/^(Math|Number|String|Object|Array|Map|Set|Float32Array|Float64Array|Uint8Array|Date|performance|window|document|globalThis|Infinity|NaN|undefined|Boolean|Promise|Error|RegExp)$/.test(v))v='_'
 }else if(a.value!==undefined&&typeof a.value==='string')v=a.value;
 if(!['export',';'].includes(v)){t.push(v);lines.push(a.loc.start.line)}
 }return t
}

const fd=fs.openSync('loc.jsonl','w')
for(const p of files){let lines=[];try{const vs=tokens(read('now/'+p),lines);fs.writeSync(fd,JSON.stringify([p,vs,lines])+'\n')}catch{}}
