
/* GOLDEN-FX-01: Golden-Move-Animationen (↓ Insert, Insert ↓, Mix Paste) über der Loop-Mask-Wellenform.
   Rein visuell: ein Schnappschuss der Wellenform VOR dem Move wird zerschnitten und animiert; die echte, schon
   geänderte Wellenform liegt darunter und wird am Ende eingeblendet. Fasst kein PCM an, nimmt keine Pointer-Events.
   Insert:  Block hebt ab (Karte, goldener Rand) · an der Einfügestelle reißt ein goldener Spalt auf · der Rest wird
            weggeschoben · der Block springt im Bogen hinein, schlägt ein (Funken, Schockwelle) · die Nähte verschweißen.
   Mix:     Block hebt ab, die Quelle bleibt als Stille zurück · der Block glüht auf dem Flug orange auf · über dem Ziel
            heizt der „Ofen“ vor · der Block senkt sich flimmernd hinein und wird additiv eingebacken · Glut steigt, kühlt ab. */
(function(root){'use strict';
if(root.__XenWaveGoldenFx)return;
const /** @param {number} x @param {number} a @param {number} b */ clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),seg=(/** @type {number} */ t,/** @type {number} */ a,/** @type {number} */ b)=>clamp((t-a)/(b-a),0,1),lerp=(/** @type {number} */ a,/** @type {number} */ b,/** @type {number} */ t)=>a+(b-a)*t;
const easeOut=(/** @type {number} */ t)=>1-Math.pow(1-t,3),easeInOut=(/** @type {number} */ t)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeBack=(/** @type {number} */ t)=>{const c=1.9,c3=c+1;return 1+c3*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
const bell=(/** @type {number} */ t)=>Math.sin(Math.PI*clamp(t,0,1));
const MAX_W=8192;
let active=null;
const reducedMotion=()=>{try{return !!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches}catch{return false}};
const makeCanvas=(/** @type {number} */ w,/** @type {number} */ h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};

function capture(canvas){
 if(typeof document==='undefined'||!canvas?.width||!canvas.height)return null;/* also with reduced motion: the Spectrum view's drag ghost is cut from this picture; only play() honours reduced motion */
 const c=makeCanvas(canvas.width,canvas.height);
 try{/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).drawImage(canvas,0,0)}catch{return null}
 return c;
}
// draws the slice [sx,sx+sw)×[sy,sy+sh) of img at (dx,dy), clipped to the image (no negative source rects)
function blit(/** @type {CanvasRenderingContext2D} */ ctx,img,sx,/** @type {number} */ sy,/** @type {number} */ sw,/** @type {number} */ sh,/** @type {number} */ dx,/** @type {number} */ dy,dw=sw,dh=sh){
 const x0=Math.max(0,sx),x1=Math.min(img.width,sx+sw);if(x1-x0<1||sh<1||sw<=0)return;
 const kx=dw/sw;ctx.drawImage(img,x0,sy,x1-x0,sh,dx+(x0-sx)*kx,dy,(x1-x0)*kx,dh);
}
// the source block as its own canvas (full width w; parts outside the view stay transparent)
function extract(img,x,/** @type {number} */ y,/** @type {number} */ w,/** @type {number} */ h){
 const c=makeCanvas(Math.ceil(w),h);blit(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')),img,x,y,w,h,0,0);return c;
}
// Background colour + a keyed copy: only the waveform strokes survive, recoloured by a palette (glow / molten metal).
function analyse(/** @type {HTMLCanvasElement} */ chunk,palette){
 let bg=[7,6,15],/** @type {HTMLCanvasElement | null} */ keyed=null;
 try{
  const g=/** @type {CanvasRenderingContext2D} */ (chunk.getContext('2d')),data=g.getImageData(0,0,chunk.width,chunk.height),px=data.data,hist=new Uint32Array(256);
  const step=Math.max(1,Math.floor(px.length/4/60000));
  for(let i=0;i<px.length;i+=4*step){if(px[i+3]<200)continue;hist[(px[i]*.3+px[i+1]*.59+px[i+2]*.11)|0]++}
  let total=0;for(const v of hist)total+=v;
  let acc=0,bgL=0,maxL=0;for(let l=0;l<256;l++){acc+=hist[l];if(acc<total*.35)bgL=l;if(hist[l])maxL=l}
  let r=0,gg=0,b=0,n=0;
  for(let i=0;i<px.length;i+=4*step){if(px[i+3]<200)continue;const l=px[i]*.3+px[i+1]*.59+px[i+2]*.11;if(l<=bgL+2){r+=px[i];gg+=px[i+1];b+=px[i+2];n++}}
  if(n)bg=[r/n,gg/n,b/n];
  const span=Math.max(8,maxL-bgL),out=g.createImageData(chunk.width,chunk.height),o=out.data;
  for(let i=0;i<px.length;i+=4){
   const l=px[i]*.3+px[i+1]*.59+px[i+2]*.11,a=clamp((l-bgL-3)/span*1.6,0,1);
   if(a<=0||px[i+3]<10)continue;
   const [cr,cg,cb]=palette(a);o[i]=cr;o[i+1]=cg;o[i+2]=cb;o[i+3]=a*255;
  }
  keyed=makeCanvas(chunk.width,chunk.height);const kc=keyed.getContext('2d');if(kc)kc.putImageData(out,0,0);
 }catch{
  keyed=makeCanvas(chunk.width,chunk.height);const k=keyed.getContext('2d');if(k){k.drawImage(chunk,0,0);k.globalCompositeOperation='color';k.fillStyle=`rgb(${palette(1).join(',')})`;k.fillRect(0,0,keyed.width,keyed.height);}
 }
 return {bg,keyed};
}
const goldPalette=a=>[255,lerp(196,246,a)|0,lerp(60,190,a)|0];
const hotPalette=a=>[255,lerp(92,214,a*a)|0,lerp(18,120,a*a*a)|0];
const rgba=(/** @type {number[]} */ c,/** @type {number} */ a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;

function particles(){
 const list=[];
 return {
  add(p){if(list.length<520)list.push({drag:.94,g:0,...p,max:p.life})},
  step(/** @type {number} */ dt){for(let i=list.length-1;i>=0;i--){const p=list[i];p.life-=dt;if(p.life<=0){list.splice(i,1);continue}const d=Math.pow(p.drag,dt*60);p.vx*=d;p.vy=p.vy*d+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt}},
  draw(/** @type {CanvasRenderingContext2D} */ ctx,k){
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
   for(const p of list){
    const a=clamp(p.life/p.max,0,1);ctx.globalAlpha=a;
    if(p.streak){ctx.strokeStyle=p.color;ctx.lineWidth=p.size*k;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.028,p.y-p.vy*.028);ctx.stroke()}
    else{ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*k*(.35+.65*a),0,Math.PI*2);ctx.fill()}
   }
   ctx.restore();
  }
 };
}
function glowLine(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ x,/** @type {number} */ y,/** @type {number} */ h,/** @type {string} */ color,/** @type {number} */ width,/** @type {number} */ blur,/** @type {number} */ alpha){
 if(alpha<=.01)return;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=color;ctx.lineCap='butt';
 const outer=Math.max(width*2,blur*.9),mid=Math.max(width*1.4,blur*.38);
 ctx.globalAlpha=alpha*.14;ctx.lineWidth=outer;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+h);ctx.stroke();
 ctx.globalAlpha=alpha*.32;ctx.lineWidth=mid;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+h);ctx.stroke();
 ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+h);ctx.stroke();
 ctx.restore();
}
function cardShadow(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ cx,/** @type {number} */ cy,/** @type {number} */ w,/** @type {number} */ h,/** @type {number} */ alpha,k){
 if(alpha<=.01)return;
 const oy=6*k,pad1=12*k,pad2=5*k;
 ctx.save();ctx.fillStyle='rgba(0,0,0,.9)';
 ctx.globalAlpha=alpha*.18;ctx.fillRect(cx-w/2-pad1,cy-h/2+oy-pad1,w+pad1*2,h+pad1*2);
 ctx.globalAlpha=alpha*.34;ctx.fillRect(cx-w/2-pad2,cy-h/2+oy-pad2,w+pad2*2,h+pad2*2);
 ctx.globalAlpha=alpha*.68;ctx.fillRect(cx-w/2,cy-h/2+oy,w,h);
 ctx.restore();
}
// a canvas drawn as a floating card around (cx,cy); `wobble` shifts row strips sideways (heat shimmer)
function drawCard(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {HTMLCanvasElement} */ src,/** @type {number} */ cx,/** @type {number} */ cy,/** @type {number} */ w,/** @type {number} */ h,/** @type {number} */ sx,/** @type {number} */ sy,/** @type {number} */ alpha,wobble=0,phase=0,k=1){
 if(alpha<=.005)return;
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(cx,cy);ctx.scale(sx,sy);
 if(wobble>.05){
  const rows=Math.max(1,Math.round(2*k)),sh=src.height/h;
  for(let y=0;y<h;y+=rows){const off=Math.sin(y*.11/k+phase)*wobble+Math.sin(y*.037/k-phase*.6)*wobble*.5;ctx.drawImage(src,0,y*sh,src.width,rows*sh,-w/2+off,-h/2+y,w,rows)}
 }else ctx.drawImage(src,-w/2,-h/2,w,h);
 ctx.restore();
}
function cardRim(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ cx,/** @type {number} */ cy,/** @type {number} */ w,/** @type {number} */ h,/** @type {number} */ sx,/** @type {number} */ sy,/** @type {string} */ color,/** @type {number} */ alpha,k){
 if(alpha<=.01)return;
 const rx=cx-w*sx/2,ry=cy-h*sy/2,rw=w*sx,rh=h*sy;
 ctx.save();ctx.strokeStyle=color;
 ctx.globalAlpha=alpha*.18;ctx.lineWidth=8*k;ctx.strokeRect(rx,ry,rw,rh);
 ctx.globalAlpha=alpha*.38;ctx.lineWidth=3.6*k;ctx.strokeRect(rx,ry,rw,rh);
 ctx.globalAlpha=alpha;ctx.lineWidth=1.6*k;ctx.strokeRect(rx,ry,rw,rh);
 ctx.restore();
}

function insertScene(o,env){
 const {img,W,H,X,k}=env;
 const ly0=Math.round(o.laneFrom.top*H),lh=Math.max(4,Math.round((o.laneFrom.bottom-o.laneFrom.top)*H));
 const s0=X(o.sourceStartSec),s1=X(o.sourceEndSec),w=s1-s0,n=o.sourceEndSec-o.sourceStartSec,at=o.destinationSec;
 const before=at<o.sourceStartSec,crack=X(at),L=before?crack:crack-w;
 const bx0=before?crack:s1,bx1=before?s0:crack,shift=before?w:-w;
 const zone0=Math.min(s0,bx0),zone1=Math.max(s1,bx1);
 const chunk=extract(img,s0,ly0,w,lh),{bg,keyed}=analyse(chunk,goldPalette);
 const voidCol=bg.map(v=>v*.45),gold='#fcd34d',parts=particles();
 let cracked=false,impacted=false,lastEmit=0;
 const seamSparks=(x,/** @type {number} */ count,/** @type {number} */ dir)=>{for(let i=0;i<count;i++){const a=(dir>0?0:Math.PI)+(Math.random()-.5)*2.2-.4;const v=(140+Math.random()*420)*k;parts.add({x,y:ly0+Math.random()*lh,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80*k,g:900*k,drag:.93,life:.3+Math.random()*.45,size:1+Math.random()*1.4,color:Math.random()<.3?'#fffbeb':Math.random()<.5?'#fde047':'#f59e0b',streak:true})}};
 return {duration:1350,fadeFrom:.84,draw(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ t,/** @type {number} */ dt,/** @type {number} */ now){
  ctx.drawImage(img,0,0);
  // the moving zone becomes a void, then the pieces are laid back on top
  ctx.fillStyle=rgba(voidCol,1);ctx.fillRect(zone0,ly0,zone1-zone0,lh);
  const pushT=easeInOut(seg(t,.2,.62)),push=shift*pushT;
  // ghost outline of the lifted source while it is still uncovered
  const ghostA=.55*easeOut(seg(t,0,.12))*(1-seg(t,.25,.5));
  if(ghostA>.01){ctx.save();ctx.globalAlpha=ghostA;ctx.setLineDash([5*k,4*k]);ctx.strokeStyle=gold;ctx.lineWidth=1.2*k;ctx.strokeRect(s0+.5,ly0+1.5*k,w-1,lh-3*k);ctx.restore()}
  blit(ctx,img,bx0,ly0,bx1-bx0,lh,bx0+push,ly0);
  // leading edge of the pushed rest: a bright bow-wave while it slides
  const slide=bell(seg(t,.2,.62));
  if(Math.abs(shift)>0&&bx1>bx0){
   const edge=before?bx0+push:bx1+push;
   glowLine(ctx,edge,ly0,lh,gold,2.4*k,16*k,.85*slide);
   if(slide>.2&&now-lastEmit>16){lastEmit=now;for(let i=0;i<3;i++)parts.add({x:edge,y:ly0+Math.random()*lh,vx:(before?1:-1)*(60+Math.random()*160)*k,vy:(Math.random()-.5)*90*k,life:.25+Math.random()*.3,size:1+Math.random(),color:'#fde68a',drag:.9})}
  }
  // the split: a golden crack tears open at the insertion point, the gap glows inside
  const crackT=easeOut(seg(t,.06,.2));
  if(t>=.08&&!cracked){cracked=true;seamSparks(crack,26,before?1:-1);seamSparks(crack,14,before?-1:1)}
  const gapA=Math.min(crack,crack+push),gapB=Math.max(crack,crack+push),gapOpen=1-seg(t,.66,.76);
  if(gapB-gapA>1&&gapOpen>0){
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=gapOpen;
   const gw=Math.min(28*k,(gapB-gapA)/2),g1=ctx.createLinearGradient(gapA,0,gapA+gw,0),g2=ctx.createLinearGradient(gapB,0,gapB-gw,0);
   for(const g of [g1,g2]){g.addColorStop(0,'rgba(253,224,71,.55)');g.addColorStop(1,'rgba(253,224,71,0)')}
   ctx.fillStyle=g1;ctx.fillRect(gapA,ly0,gw,lh);ctx.fillStyle=g2;ctx.fillRect(gapB-gw,ly0,gw,lh);ctx.restore();
  }
  if(crackT>0)glowLine(ctx,crack,ly0,lh*crackT,'#fffbeb',2*k,18*k,(1-seg(t,.62,.74))*(.6+.4*Math.sin(now*.05)));
  // the card: lift → arc flight → slam into the gap
  const lift=easeOut(seg(t,0,.18)),fly=easeInOut(seg(t,.18,.62)),land=seg(t,.62,.76),imp=bell(seg(t,.72,.84));
  const scale=t<.62?1-.2*lift:.8+.2*easeBack(land);
  const cx=lerp(s0,L,fly)+w/2,cy=ly0+lh/2-bell(seg(t,.18,.62))*lh*.13;
  const sx=scale*(1+.05*imp),sy=scale*(1-.09*imp);
  cardShadow(ctx,cx,cy+lh*.06*(1-scale)*5,w*scale,lh*scale,.55*lift*(1-land),k);
  drawCard(ctx,chunk,cx,cy,w,lh,sx,sy,1);
  drawCard(ctx,keyed,cx,cy,w,lh,sx,sy,.45*lift*(1-seg(t,.8,.96))+.7*imp);
  cardRim(ctx,cx,cy,w,lh,sx,sy,gold,lift*(1-seg(t,.7,.82)),k);
  // impact: sparks fly out of both seams, a shock-front runs outward through the rest
  if(t>=.72&&!impacted){impacted=true;seamSparks(L,30,-1);seamSparks(L+w,30,1)}
  const shock=seg(t,.72,.98);
  if(shock>0&&shock<1){
   const r=easeOut(shock)*Math.max(60*k,Math.min(w,W*.25)),a=(1-shock)*.8;
   glowLine(ctx,L-r,ly0,lh,'#fde68a',3*k,20*k,a);glowLine(ctx,L+w+r,ly0,lh,'#fde68a',3*k,20*k,a);
  }
  // fusion: the seams glow and a weld-light sweeps once through the inserted block
  const weld=bell(seg(t,.72,1));
  glowLine(ctx,L,ly0,lh,'#fbbf24',2*k,14*k,weld);glowLine(ctx,L+w,ly0,lh,'#fbbf24',2*k,14*k,weld);
  const sweep=seg(t,.76,.97);
  if(sweep>0&&sweep<1){
   const x=L+w*easeInOut(sweep),bw=Math.max(10*k,Math.min(40*k,w*.2));
   ctx.save();ctx.beginPath();ctx.rect(L,ly0,w,lh);ctx.clip();ctx.globalCompositeOperation='lighter';
   const g=ctx.createLinearGradient(x-bw,0,x+bw,0);g.addColorStop(0,'rgba(255,251,235,0)');g.addColorStop(.5,`rgba(255,251,235,${.5*bell(sweep)})`);g.addColorStop(1,'rgba(255,251,235,0)');
   ctx.fillStyle=g;ctx.fillRect(x-bw,ly0,bw*2,lh);ctx.globalAlpha=.6*bell(sweep);ctx.drawImage(keyed,L,ly0,w,lh);ctx.restore();
  }
  parts.step(dt);parts.draw(ctx,k);
 }};
}

function mixScene(o,env){
 const {img,W,H,X,k}=env;
 const lyF=Math.round(o.laneFrom.top*H),lhF=Math.max(4,Math.round((o.laneFrom.bottom-o.laneFrom.top)*H));
 const lyT=Math.round(o.laneTo.top*H),lhT=Math.max(4,Math.round((o.laneTo.bottom-o.laneTo.top)*H));
 const s0=X(o.sourceStartSec),s1=X(o.sourceEndSec),w=s1-s0,L=X(o.destinationSec);
 const chunk=extract(img,s0,lyF,w,lhF),{bg,keyed:hot}=analyse(chunk,hotPalette);
 const voidCol=bg.map(v=>v*.6),parts=particles();
 const centres=(o.stereo?[.25,.75]:[.5]).filter(c=>c>o.laneFrom.top&&c<o.laneFrom.bottom).map(c=>Math.round(c*H)+.5);
 let flashed=false,lastEmit=0;
 const ember=(/** @type {number} */ x,/** @type {number} */ y,up=1)=>parts.add({x,y,vx:(Math.random()-.5)*50*k,vy:-(40+Math.random()*150)*k*up,g:-30*k,drag:.97,life:.5+Math.random()*.7,size:.9+Math.random()*1.8,color:Math.random()<.25?'#fff7d6':Math.random()<.55?'#ffb347':'#ff6a1a'});
 return {duration:1650,fadeFrom:.86,draw(/** @type {CanvasRenderingContext2D} */ ctx,t,dt,now){
  ctx.drawImage(img,0,0);
  // the source lane is cut to silence: void + flat zero line
  const hole=easeOut(seg(t,0,.14));
  ctx.save();ctx.globalAlpha=hole;ctx.fillStyle=rgba(voidCol,1);ctx.fillRect(s0,lyF,w,lhF);
  ctx.strokeStyle='rgba(148,163,184,.45)';ctx.lineWidth=1;for(const y of centres){ctx.beginPath();ctx.moveTo(s0,y);ctx.lineTo(s1,y);ctx.stroke()}ctx.restore();
  // the oven: the destination pre-heats below the hovering block
  const heat=easeInOut(seg(t,.3,.58))*(1-seg(t,.86,1));
  if(heat>.01){
   ctx.save();ctx.globalCompositeOperation='lighter';
   const g=ctx.createLinearGradient(0,lyT+lhT,0,lyT);g.addColorStop(0,`rgba(255,106,26,${.42*heat})`);g.addColorStop(.55,`rgba(255,140,40,${.12*heat})`);g.addColorStop(1,'rgba(255,140,40,0)');
   ctx.fillStyle=g;ctx.fillRect(L,lyT,w,lhT);
   const rimA=heat*(.55+.25*Math.sin(now*.018));ctx.strokeStyle='#ff6a1a';ctx.globalAlpha=rimA*.22;ctx.lineWidth=8*k;ctx.strokeRect(L+.5,lyT+1,w-1,lhT-2);
   ctx.strokeStyle='#ff8a2a';ctx.globalAlpha=rimA;ctx.lineWidth=1.6*k;ctx.strokeRect(L+.5,lyT+1,w-1,lhT-2);
   ctx.restore();
  }
  // the block: lift → glowing flight → hover → sinks in and melts (additive = mixed)
  const lift=easeOut(seg(t,0,.16)),fly=easeInOut(seg(t,.14,.5)),hover=bell(seg(t,.48,.6)),bake=easeInOut(seg(t,.56,.84));
  const glow=easeOut(seg(t,.12,.52)),cool=seg(t,.84,1);
  const scale=lerp(1-.18*lift,1,bake);
  const lh=lerp(lhF,lhT,fly),hScale=lh/lhF;
  const cyF=lyF+lhF/2,cyT=lyT+lhT/2;
  const cx=lerp(s0,L,fly)+w/2;
  const cy=lerp(cyF,cyT,fly)-bell(seg(t,.14,.5))*Math.min(lhF,lhT)*.16-(1-bake)*lhT*.07*glow+Math.sin(now*.012)*1.5*k*hover;
  const sx=scale,sy=scale*hScale;
  cardShadow(ctx,cx,cy+lhT*.05,w*scale,lhF*sy,.5*lift*(1-bake),k);
  drawCard(ctx,chunk,cx,cy,w,lhF,sx,sy,1-bake);
  drawCard(ctx,hot,cx,cy,w,lhF,sx,sy,glow*(1-bake)*.9,(1-bake)*2.2*k*glow,now*.012,k);
  cardRim(ctx,cx,cy,w,lhF,sx,sy,'#ff9a3c',lift*(1-bake)*.9,k);
  // baked in: the molten copy is laid ADDITIVELY over the destination, shimmers, then cools down
  const melt=bake*(1-cool*.85);
  if(melt>.01){
   ctx.save();ctx.globalCompositeOperation='lighter';
   drawCard(ctx,hot,cx,cy,w,lhF,sx,sy,melt,(1-cool)*3.2*k*(1-.5*bake),now*.016,k);
   ctx.restore();
  }
  if(t>=.84&&!flashed){flashed=true;for(let i=0;i<40;i++)ember(L+Math.random()*w,lyT+lhT*(.2+Math.random()*.8),1.6)}
  const flash=bell(seg(t,.8,.92));
  if(flash>.01){ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=`rgba(255,214,150,${.28*flash})`;ctx.fillRect(L,lyT,w,lhT);ctx.restore()}
  // embers: a trail during the flight, rising glow while it bakes
  if(now-lastEmit>16){
   lastEmit=now;
   if(glow>.2&&bake<.9)for(let i=0;i<2;i++)ember(cx+(Math.random()-.5)*w*scale,cy+lhF*sy*.45,.6);
   if(bake>.05&&cool<.8){const r=Math.round(2+4*bake);for(let i=0;i<r;i++)ember(L+Math.random()*w,lyT+lhT*(.3+Math.random()*.7))}
  }
  parts.step(dt);parts.draw(ctx,k);
 }};
}

function stop(){
 if(!active)return;
 const a=active;active=null;
 if(a.raf)root.cancelAnimationFrame?.(a.raf);
 a.el.remove();
}
function play(o){
 stop();
 const /** @type {HTMLCanvasElement} */ canvas=o?.canvas,img=o?.snapshot,view=o?.view;
 if(typeof document==='undefined'||!canvas||!img||reducedMotion())return false;
 if(img.width!==canvas.width||img.height!==canvas.height||!(view?.durationSec>0))return false;
 const parent=canvas.parentElement,c=canvas.getBoundingClientRect(),p=/** @type {DOMRect} */ (parent?.getBoundingClientRect());
 if(!parent||!c.width||!c.height)return false;
 const W=canvas.width,H=canvas.height,X=sec=>(sec-view.startSec)/view.durationSec*W;
 const s0=X(o.sourceStartSec),s1=X(o.sourceEndSec),w=s1-s0;
 if(!(w>=2)||w>MAX_W||s1<0||s0>W)return false;
 const env={img,W,H,X,k:W/c.width};
 let scene;
 try{scene=o.mode==='mix'?mixScene(o,env):insertScene(o,env)}catch(error){console.warn('[Golden FX] scene failed:',error);return false}
 parent.classList.add('xwe-playhead-owner');
 const el=makeCanvas(W,H);el.className='xwe-golden-fx';el.setAttribute('aria-hidden','true');el.dataset.mode=o.mode==='mix'?'mix':'insert';
 Object.assign(el.style,{left:(c.left-p.left+parent.scrollLeft)+'px',top:(c.top-p.top+parent.scrollTop)+'px',width:c.width+'px',height:c.height+'px'});
 parent.append(el);
 const ctx=/** @type {CanvasRenderingContext2D} */ (el.getContext('2d')),t0=root.performance?.now?.()??Date.now();let last=t0;
 const me={el,raf:0};active=me;
 const frame=(/** @type {number} */ now)=>{
  if(active!==me)return;
  const t=(now-t0)/scene.duration,dt=clamp((now-last)/1000,0,.05);last=now;
  if(t>=1||!el.isConnected){stop();return}
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,W,H);
  try{scene.draw(ctx,clamp(t,0,1),dt,now)}catch(error){console.warn('[Golden FX] frame failed:',error);stop();return}
  el.style.opacity=String(1-easeInOut(seg(t,scene.fadeFrom,1)));
  me.raf=root.requestAnimationFrame(frame);
 };
 // first frame synchronously: the already-changed waveform below must never flash before the animation
 frame(t0);
 return true;
}
root.__XenWaveGoldenFx=Object.freeze({capture,play,stop,isPlaying:()=>!!active});
})(typeof window!=='undefined'?window:globalThis);
