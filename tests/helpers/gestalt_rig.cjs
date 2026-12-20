'use strict';
// AIR-COHERENCE-01 rig: builds the Klanggestalt worker script exactly as src/forge/revised/02_gestalt.js does for its Worker
// (same factories, same order) and renders a captured real worker request (carrier plan, donor model, recipe) in Node.
// `gestaltSource` lets a test render the same request with the parent revision of 02_gestalt.js for a PCM before/after.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
let acorn=null;
try{acorn=require('../../tools/slim/node_modules/acorn');}catch{try{acorn=require('acorn');}catch{}}
require('../../src/audio/00_dsp_primitives.js');
function findFunctionEnd(source,at){
  if(acorn)return acorn.parseExpressionAt(source,at,{ecmaVersion:'latest'}).end;
  let i=source.indexOf('{',at),depth=0,inStr=0,inTpl=0,inLine=false,inBlock=false,esc=false;
  if(i<0)throw Error('Malformed function body at '+at);
  for(;i<source.length;i++){
    const ch=source[i],nx=source[i+1];
    if(inLine){if(ch==='\n')inLine=false;continue;}
    if(inBlock){if(ch==='*'&&nx==='/'){inBlock=false;i++;}continue;}
    if(inStr){if(esc){esc=false;continue;}if(ch==='\\'){esc=true;continue;}if(ch===inStr)inStr=0;continue;}
    if(inTpl){if(esc){esc=false;continue;}if(ch==='\\'){esc=true;continue;}if(ch==='`')inTpl=0;continue;}
    if(ch==='/'&&nx==='/'){inLine=true;i++;continue;}
    if(ch==='/'&&nx==='*'){inBlock=true;i++;continue;}
    if(ch==="'"||ch==='"'){inStr=ch;continue;}
    if(ch==='`'){inTpl=1;continue;}
    if(ch==='{')depth++;
    else if(ch==='}'){if(--depth===0)return i+1;}
  }
  throw Error('Unterminated function body at '+at);
}
// Function source by AST (or lexer-aware fallback) from its declaration onward.
const extract=(source,name)=>{const at=source.indexOf('function '+name+'(');if(at<0)throw Error('Missing production function '+name);
  return source.slice(at,findFunctionEnd(source,at));};
const src=p=>fs.readFileSync(path.join(__dirname,'..','..',p),'utf8');
function engine(gestaltSource=src('src/forge/revised/02_gestalt.js')){
  const f=(file,name)=>extract(file.startsWith('src/')?src(file):file,name);
  const code=[f('src/forge/dsp/01_material_tools.js','__forgeMaterialToolsFactory'),f('src/forge/dsp/02_gestalt_tools.js','__forgeGestaltToolsFactory'),
    'const __F35641Field=('+f('src/forge/dsp/04_donor_field.js','__f347DonorFieldFactory')+')();',
    f('src/01_app_runtime.js','__f35636ArticulationFactory'),'const __F35636Articulation=__f35636ArticulationFactory();',
    'const __F356Material=('+f('src/forge/revised/01_material.js','__f347MaterialFactory')+')();',
    'const __F356Gestalt=('+extract(gestaltSource,'__f347GestaltFactory')+')();','return __F356Gestalt;'].join('\n');
  return new Function('setTimeout',code)((fn)=>setImmediate(fn));
}
// Typed arrays travel as {__t:'Float32Array',b64:...} inside gzip JSON.
const revive=v=>Array.isArray(v)?v.map(revive):v&&typeof v==='object'?(v.__t?new globalThis[v.__t](new Uint8Array(Buffer.from(v.b64,'base64')).buffer):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,revive(x)]))):v;
const load=file=>revive(JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString()));
async function render(job,gestalt=engine()){return gestalt.render(job.plan,job.model,job.sampleRate,job.durationSec,{workbench:job.config});}
module.exports={engine,load,render,src};
