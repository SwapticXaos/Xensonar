import {rate,type Stereo} from './score';
import {knots,trim,mixdown,preset,type Curves,type Listen} from './mix';
import type {Stems} from './separate';
import {wav} from '../experiment';
declare const ANALYSIS:string;
const el=(s:string)=>document.getElementById(s)!;
const button=(s:string)=>el(s) as HTMLButtonElement;
const input=(s:string)=>el(s) as HTMLInputElement;
const text=(id:string,v:string)=>el(id).textContent=v;
const art=(id:string)=>el(id) as HTMLCanvasElement;
const modes: [Listen,string,string][]=[['a','Original A','01 · Basis'],['b','Original B','02 · Variante'],['null','A − B','03 · Differenz'],['left','Auslassung','04 · Nur A'],['right','Antwort','05 · Nur B'],['duo','Duett','06 · A + B'],['score','Regie','07 · Mix']];
const keys=['a','b','floor'] as const;
const colors=['#ffa582','#76e3c9','#c5afff'];
const workerURL=URL.createObjectURL(new Blob([ANALYSIS],{type:'text/javascript'}));
let stems:Stems|undefined,mode:Listen='score',curves=preset('arc'),audio:Stereo|undefined;
let ac:AudioContext|undefined,voice:{src:AudioBufferSourceNode,gain:GainNode}|undefined;
let pos=0,origin=0,frame=0,duration=0,busy=false,operation=0,worker:Worker|undefined;
const history:Curves[]=[];
const envelopes:Float32Array[]=[];
const context=()=>ac??=new AudioContext();
function position(){
 if(!voice)return pos;
 const now=ac!.currentTime-origin;
 return input('loop').checked?now%duration:Math.min(now,duration);
}
function silence(){
 cancelAnimationFrame(frame);
 if(voice){
  const {src,gain}=voice,now=ac!.currentTime;
  src.onended=null;gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(0,now,.004);src.stop(now+.026);voice=undefined;
 }
 text('play','Abspielen');
}
function begin(){
 if(!audio||busy)return;
 const ctx=context(),buf=ctx.createBuffer(2,audio[0].length,rate);
 buf.getChannelData(0).set(audio[0]);buf.getChannelData(1).set(audio[1]);
 const start=position();
 silence();
 const src=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime;
 src.buffer=buf;src.connect(gain).connect(ctx.destination);src.loop=input('loop').checked;
 gain.gain.value=0;gain.gain.linearRampToValueAtTime(1,now+.012);
 origin=now-start;voice={src,gain};src.start(now,start);
 src.onended=()=>{if(voice?.src===src){voice=undefined;pos=0;cancelAnimationFrame(frame);text('play','Abspielen');draw()}};
 text('play','Pause');animate();
}
function animate(){draw();if(voice)frame=requestAnimationFrame(animate)}
button('play').onclick=async()=>{
 if(voice){pos=position();silence();draw();return}
 try{await context().resume();begin()}catch{text('status','Wiedergabe blockiert')}
};
function seek(t:number){
 const resume=!!voice;silence();pos=Math.min(duration-.001,Math.max(0,t));if(resume)begin();else draw();
}
button('rewind').onclick=()=>{if(stems)seek(0)};
input('loop').onchange=()=>{if(voice)voice.src.loop=input('loop').checked};
function labels(){
 for(const [id] of modes)button('mode-'+id).setAttribute('aria-pressed',String(mode===id));
 for(const [id,key] of [['soloA','left'],['soloB','right'],['soloBase','baseB']])button(id).setAttribute('aria-pressed',String(mode===key));
 button('undo').disabled=!history.length||busy;
}
function choose(next:Listen){
 if(!stems||busy)return;
 mode=next;
 const {result,gain}=trim(mixdown(stems,mode,curves),input('level').checked);
 audio=result;
 text('status',(modes.find(([k])=>k===mode)?.[1]??'Bett')+' · '+(20*Math.log10(gain)).toFixed(1)+' dB');
 labels();if(voice)begin();else draw();
}
for(const [id,title,sub] of modes){
 const b=document.createElement('button');b.id='mode-'+id;
 b.innerHTML='<small>'+sub+'</small>'+title;b.onclick=()=>choose(id);el('modes').appendChild(b);
}
button('soloA').onclick=()=>choose(mode==='left'?'score':'left');
button('soloB').onclick=()=>choose(mode==='right'?'score':'right');
button('soloBase').onclick=()=>choose(mode==='baseB'?'score':'baseB');
input('level').onchange=()=>choose(mode);
window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
 if(e.code==='Space'){e.preventDefault();button('play').click()}
 if(/^[1-7]$/.test(e.key))choose(modes[Number(e.key)-1][0]);
});
button('save').onclick=()=>{
 if(!audio)return;
 const link=document.createElement('a');link.download='Wechselspiel-'+mode+'.wav';
 link.href=URL.createObjectURL(new Blob([wav({sr:rate,l:audio[0],r:audio[1]})],{type:'audio/wav'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
};
function envelope(x:Stereo){
 const n=x[0].length,row=new Float32Array(1200);
 for(let i=0;i<n;i++){
   const j=Math.floor(i*row.length/n);row[j]=Math.max(row[j],Math.abs(x[0][i]),Math.abs(x[1][i]));
 }
 const peak=Math.max(1e-8,...row);return row.map(v=>Math.sqrt(v/peak));
}
function surface(id:string){
 const cv=art(id),w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
 const c=cv.getContext('2d')!;c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);return {c,w,h};
}
function draw(){
 if(!stems)return;
 const t=position();text('time',t.toFixed(2)+' / '+duration.toFixed(2)+' s');
 const tick=duration>12?2:1;
 for(const [i,key] of [...keys,'timeline' as const].entries()){
   const {c,w,h}=surface(key),cursor=w*t/duration;
   for(let j=0;j<duration;j+=tick){
     const x=j*w/duration;c.fillStyle='#28313e';c.fillRect(x,0,1,h);
     if(key==='timeline'&&(tick*w/duration>38||!(j%(tick*2)))){c.fillStyle='#b4c7cf';c.font='12px monospace';c.fillText(j+'s',x+5,26)}
   }
   if(key!=='timeline'){
     const e=envelopes[i],line=curves[key],color=colors[i];
     c.fillStyle=color+'60';
     for(let x=0;x<w;x+=2){
       const amp=.45*h*e[Math.floor(x*e.length/w)];c.fillRect(x,h/2-amp,1.35,Math.max(1,2*amp));
     }
     c.beginPath();for(let j=0;j<knots;j++)c.lineTo(w*j/(knots-1),h-5-(h-10)*line[j]);
     c.strokeStyle=color;c.lineWidth=2;c.stroke();c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=color+'0f';c.fill();
   }
   c.fillStyle='#fff9e6';c.fillRect(cursor,0,1.6,h);
 }
}
art('timeline').onpointerdown=e=>{if(stems&&!busy)seek(e.offsetX/art('timeline').clientWidth*duration)};
window.addEventListener('resize',draw);
function remember(){
 history.push({a:curves.a.slice(),b:curves.b.slice(),floor:curves.floor.slice()});
 if(history.length>36)history.shift();
}
button('undo').onclick=()=>{if(history.length){curves=history.pop()!;choose('score')}};
el('shape').onchange=()=>{remember();curves=preset(input('shape').value as 'arc'|'duet'|'solo');choose('score')};
for(const key of keys){
 const cv=art(key);
 let prev=-1,y=0;
 function paint(e:PointerEvent){
   const j=Math.max(0,Math.min(knots-1,Math.round((knots-1)*e.offsetX/cv.clientWidth)));
   const v=Math.max(0,Math.min(1,1-(e.offsetY-5)/(cv.clientHeight-10)));
   if(prev>=0&&prev!==j)for(let k=Math.min(prev,j);k<=Math.max(j,prev);k++)curves[key][k]=y+(v-y)*(k-prev)/(j-prev);
   curves[key][j]=v;prev=j;y=v;draw();
 }
 cv.onpointerdown=e=>{if(!stems||busy||!e.isPrimary)return;remember();cv.setPointerCapture(e.pointerId);paint(e)};
 cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId))paint(e)};
 cv.onlostpointercapture=()=>{if(prev>=0){prev=-1;input('shape').value='';choose('score')}};
}
const demoLabel='DEMO  /  31 EDO · 5/4 · 6 Takte';
function loading(value:boolean){
 busy=value;
 for(const id of ['play','save','rewind','soloA','soloB','soloBase','shape','level','follow','load',...modes.map(m=>'mode-'+m[0])])
    button(id).disabled=value||!stems;
 labels();
}
function fail(message:string){
 worker?.terminate();loading(false);text('status',message);text('error',message);
}
function analyse(name:string,a?:Stereo,b?:Stereo,reset=true){
 const token=++operation;
 worker?.terminate();silence();loading(true);text('status','Vergleiche Spektren …');text('error','');
 try{
 const w=worker=new Worker(workerURL);
 w.onmessage=({data}:{data:Stems})=>{
   if(token!==operation)return;
   w.terminate();stems=data;duration=stems.a[0].length/rate;
   if(reset){curves=preset('arc');input('shape').value='arc';history.length=0;pos=0;mode='score'}
   envelopes.splice(0,3,envelope(data.left),envelope(data.right),envelope(mixdown(data,'baseB',curves)));
   text('source',name);
   const max=Math.max(...data.offsets.map(v=>Math.abs(v)));
   text('timing',input('follow').checked?'Größte Zeitabweichung · '+Math.round(1000*max)+' ms':'Vergleich an gleichen Zeitpunkten');
   loading(false);choose(mode);
 };
 w.onerror=()=>{if(token===operation)fail('Analyse fehlgeschlagen')};
 w.postMessage({a,b,follow:input('follow').checked,threshold:1.15});
 }catch{fail('Der Browser blockiert die Analyse.')}
}
button('demo').onclick=()=>analyse(demoLabel);
input('follow').onchange=()=>{if(stems)analyse(el('source').textContent!,stems.a,stems.b,false)};
button('choose').onclick=()=>{el('files').hidden=!el('files').hidden;button('choose').setAttribute('aria-expanded',String(!el('files').hidden))};
input('fileB').onchange=()=>{if(input('fileB').files?.length)input('startB').value='0'};
async function decode(file:File){
 if(file.size>64*1024*1024)throw Error('Datei größer als 64 MB');
 return new OfflineAudioContext(2,1,rate).decodeAudioData(await file.arrayBuffer());
}
function cut(x:AudioBuffer,sec:number,n:number):Stereo{
 const i=Math.round(sec*rate);
 if(!Number.isFinite(i)||i<0||i+n>x.length)throw Error('Ausschnitt liegt außerhalb der Datei');
 return [x.getChannelData(0).slice(i,i+n),x.getChannelData(Math.min(1,x.numberOfChannels-1)).slice(i,i+n)];
}
button('load').onclick=async()=>{
 const a=input('fileA').files?.[0],b=input('fileB').files?.[0];
 const n=Math.round(input('seconds').valueAsNumber*rate);
 if(!a||!(n>=rate&&n<=rate*24)){text('error','Wähle Datei A und 1 bis 24 Sekunden.');return}
 const token=++operation;silence();loading(true);text('status','Lese Audio …');
 try{
  const x=await decode(a),y=b?await decode(b):x;
  if(token!==operation)return;
  analyse(a.name+' / '+(b?.name??a.name),cut(x,input('startA').valueAsNumber,n),cut(y,input('startB').valueAsNumber,n));
 }catch(e){if(token===operation)fail(e instanceof Error?e.message:'Lesefehler')}
};
analyse(demoLabel);
