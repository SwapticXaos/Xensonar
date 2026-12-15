'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const html=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 let ok=true;
 try{
 for(let i=1;i<=2;i++){
  const ctx=await b.newContext({viewport:{width:1600,height:1000}}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.exposeFunction('__rflMovePointer',(x,y)=>p.mouse.move(x,y));
   await p.goto('file://'+html);await p.waitForTimeout(5000);
   const code=fs.readFileSync('native/desktop/tests/selftest_rfl_native_timing.js','utf8');
   await p.evaluate(code=>{void eval('(async()=>{'+code+'})()')},code);
   await p.waitForFunction(()=>window.__rflTimingResult,null,{timeout:150000});
   const r=await p.evaluate(()=>window.__rflTimingResult);
   r.pageErrors=errors;
   fs.writeFileSync(path.join(out,'chromium-'+i+'.json'),JSON.stringify(r,null,2));
   if(!r.pass||r.mode!=='chromium'||errors.length)ok=false;
   console.log(JSON.stringify({trial:i,mode:r.mode,pass:r.pass,errors,fatal:r.fatal}));
  }finally{await ctx.close()}
 }
 }finally{await b.close()}
 process.exitCode=ok?0:1;
})().catch(e=>{console.error(e);process.exitCode=1});
