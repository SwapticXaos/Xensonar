const {oracle}=require('./oracle.cjs');
const fs=require('node:fs'),path=require('node:path');
const {score,split,rate,rms,blank,wav,mixdown,trim,preset}=require('./node.cjs');
function sdr(x,y){
 let dot=0,X=0,Y=0;
 for(let c=0;c<2;c++)for(let i=0;i<x[c].length;i++){
  dot+=x[c][i]*y[c][i];X+=x[c][i]**2;Y+=y[c][i]**2;
 }
 const r=dot**2/(X*Y);return 10*Math.log10(r/(1-r));
}
function combine(a,b,k){return a.map((ch,c)=>ch.map((x,i)=>x+k*b[c][i]))}
function read(file){
 const buf=fs.readFileSync(file),data=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4);
 return blank(data.length/2).map((ch,c)=>ch.map((_,i)=>data[2*i+c]));
}
function write(file,x){fs.writeFileSync(file,wav({l:x[0],r:x[1],sr:rate}))}
module.exports={sdr,combine};
if(require.main===module){
 const dir=process.argv[2]||'build';fs.mkdirSync(dir,{recursive:true});
 const rows=['case,side,dry,subtract,oracle_eq,static,follow,follow_rms'];
 function run(name,{a,b,left,right}){
   const rigid=split(a,b,false),flex=split(a,b,true);
   const one=(side,x,y,target)=>rows.push([name,side,sdr(x,target),sdr(combine(x,y,-1),target),sdr(oracle(x,target),target),sdr(rigid[side],target),sdr(flex[side],target),rms(flex[side])].join(','));
   one('left',a,b,left);one('right',b,a,right);
   if(name==='demo'){
    const s={a,b,...flex},curve=preset('arc');
    const render=id=>trim(mixdown(s,id,curve),true).result;
    const ids=['a','b','null','duo','score'];
    const n=a[0].length, stride=n+Math.round(.4*rate), medley=blank(stride*ids.length-Math.round(.4*rate));
    ids.forEach((id,j)=>{const x=render(id);for(let c=0;c<2;c++)medley[c].set(x[c],j*stride);});
    write(path.join(dir,'Wechselspiel-Vergleich.wav'),medley);
    write(path.join(dir,'Wechselspiel.wav'),render('score'));
   }
 }
 run('demo',score());
 for(const [seed,d] of [[637,0],[286,0.6],[875,1.8]])run('drift'+d,score(seed,d));
 if(process.argv[3]&&process.argv[4]){
  const a=read(process.argv[3]),b=read(process.argv[4]);
  const s=score(47);
  const target=(x,ref)=>x.map(ch=>ch.slice(0,a[0].length).map(v=>v*.48*rmsValue(ref)/rmsValue(x)));
  const values=new Map();
  function rmsValue(x){if(!values.has(x))values.set(x,rms(x));return values.get(x)}
  const left=target(s.left,a),right=target(s.right,b);
  run('recording+injection',{a:combine(a,left,1),b:combine(b,right,1),left,right});
  // Control with no injected notes. Unknown musical differences can remain.
  const actual=split(a,b);
  console.log('real residual fraction',rms(actual.left)/rms(a),rms(actual.right)/rms(b));
 }
 console.log(rows.join('\n'));fs.writeFileSync(path.join(dir,'dialogue.csv'),rows.join('\n')+'\n');
}
