'use strict';
// TS-MOD-01: compile one TypeScript module from src/ts/** for the ordered concat build.
// Output: `var __XenTs_<basename>=(()=>{...})();` exposing the module's exports.
// Uses pinned esbuild when available in tools/slim/node_modules/esbuild; falls back cleanly to Node 22's
// built-in module.stripTypeScriptTypes so offline/fresh environments can always build index.html directly.
// Usage:
//   node tools/ts_module.cjs <file.ts>                (stdout: JavaScript)
//   node tools/ts_module.cjs --batch <f1.ts> <f2.ts>  (stdout: JSON map { file: JavaScript })
const path=require('node:path'),fs=require('node:fs');
let esbuild=null;
try{esbuild=require(path.join(__dirname,'slim/node_modules/esbuild'))}catch{try{esbuild=require('esbuild')}catch{}}

function compileOne(file){
 const name='__XenTs_'+path.basename(file,'.ts').replace(/[^A-Za-z0-9_]/g,'_');
 const src=fs.readFileSync(file,'utf8');
 if(esbuild){
  const out=esbuild.transformSync(src,{loader:'ts',format:'iife',globalName:name,target:'es2020',sourcefile:file,legalComments:'none',minify:true});
  return out.code;
 }
 const mod=require('node:module');
 if(typeof mod.stripTypeScriptTypes!=='function')throw Error('Neither esbuild nor Node >=22 stripTypeScriptTypes is available.');
 const stripped=mod.stripTypeScriptTypes(src,{mode:'transform'});
 const exportsList=[];
 const body=stripped.replace(/^export\s+(?=(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)|class\s+([A-Za-z_$][\w$]*))/gm,(_,fn,vr,cl)=>{
  const id=fn||vr||cl;if(id&&!exportsList.includes(id))exportsList.push(id);return '';
 });
 const ret='return {'+exportsList.map(id=>id+':'+id).join(',')+'};';
 return 'var '+name+'=(()=>{\n'+body+'\n'+ret+'\n})();\n';
}

if(require.main===module){
 if(process.argv[2]==='--batch'){
  const files=process.argv.slice(3);
  const result=Object.create(null);
  for(const f of files){
   try{result[f]=compileOne(f)}catch(err){
    const msg=err&&err.message?err.message:String(err);
    throw Error('TS module compile failed for '+f+': '+msg);
   }
  }
  process.stdout.write(JSON.stringify(result));
 }else{
  process.stdout.write(compileOne(process.argv[2]));
 }
}
module.exports={compileOne,compileTsFile:compileOne};
