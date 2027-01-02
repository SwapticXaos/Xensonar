/* SPECTRAL-LAYERS-01: Non-destructive multi-layer compositing engine for Wave Editor Spectral Paint.
   Pure logic with zero DOM dependencies: runs identically in browser and Node unit tests.
   Each layer owns an isolated set of spectral edit fields (gain, dy, dx, add, grain, fx:*, dn:*, etc.),
   plus visibility, solo, lock, opacity (0..1), blendMode (normal|add|max), and non-destructive
   time/pitch offsets (offsetCols, offsetRows). */
(function(/** @type {any} */ root){'use strict';

const ROWS=512;
const LAYER_PALETTE=Object.freeze([
 {hex:'#38bdf8',rgb:[56,189,248],name:'Cyan'},
 {hex:'#f472b6',rgb:[244,114,182],name:'Rose'},
 {hex:'#fbbf24',rgb:[251,191,36],name:'Amber'},
 {hex:'#34d399',rgb:[52,211,153],name:'Emerald'},
 {hex:'#a78bfa',rgb:[167,139,250],name:'Violet'},
 {hex:'#fb923c',rgb:[251,146,60],name:'Orange'},
 {hex:'#2dd4bf',rgb:[45,212,191],name:'Teal'},
 {hex:'#f87171',rgb:[248,113,113],name:'Coral'},
]);
const BLEND_MODES=Object.freeze([
 ['normal','Normal','Standard spectral stack: gains multiply, warps add, masks screen-blend'],
 ['add','Add','Additive stack: boosts, energy, and masks sum together'],
 ['max','Max','Envelope peak: strongest edit per time-frequency cell wins'],
]);
const LIFT_SLOTS=Object.freeze([
 ['lx','ly','lg'],
 ['lx1','ly1','lg1'],
 ['lx2','ly2','lg2'],
 ['lx3','ly3','lg3'],
]);
const LIFT_FIELD_SET=new Set(LIFT_SLOTS.flat());
const BIPOLAR_CLAMPED=new Set(['blur','gate','dodge','phase','width']);
const UNIPOLAR_MASKS=new Set(['smear','freeze','pin','lv']);
const DEFAULT_FIELD_DEFAULTS=Object.freeze({
 gain:1,dy:0,dx:0,lx:0,ly:0,lg:0,lx1:0,ly1:0,lg1:0,lx2:0,ly2:0,lg2:0,lx3:0,ly3:0,lg3:0,
 lv:0,pin:0,add:0,grain:0.5,blur:0,gate:0,smear:0,dodge:0,phase:0,width:0,freeze:0,
});

/** @param {number} x @param {number} a @param {number} b */ const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const fieldDef=(defs,/** @type {string} */ name)=>defs&&Object.prototype.hasOwnProperty.call(defs,name)?defs[name]:(DEFAULT_FIELD_DEFAULTS[name]||0);

function paletteEntry(/** @type {number} */ index){
 const i=((index|0)%LAYER_PALETTE.length+LAYER_PALETTE.length)%LAYER_PALETTE.length;
 return LAYER_PALETTE[i];
}

function hexToRgb(hex){
 const hit=LAYER_PALETTE.find(p=>p.hex===hex);
 if(hit)return hit.rgb;
 const m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex||''));
 return m?[parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)]:[56,189,248];
}

function createEmptyFields(frames,C,rows=ROWS){
 const n=frames*rows;
 /** @type {import('../ts/wave/wave').SpectralPaintLayerFields} */
 const fields={gain:[],dy:[],dx:[]};
 for(let c=0;c<C;c++){
  const g=new Float32Array(n);g.fill(1);
  fields.gain.push(g);
  fields.dy.push(new Float32Array(n));
  fields.dx.push(new Float32Array(n));
 }
 return fields;
}

function ensureLayerFields(layer,names,frames,C,defs=DEFAULT_FIELD_DEFAULTS,rows=ROWS){
 if(!layer||!layer.fields||!names?.length)return;
 const n=frames*rows;
 for(const name of names){
  if(!layer.fields[name]){
   const d=fieldDef(defs,name);
   layer.fields[name]=Array.from({length:C},()=>{const f=new Float32Array(n);if(d)f.fill(d);return f});
  }
 }
}

function cloneFields(fields){
 const out={};
 if(!fields)return out;
 for(const [name,arr] of Object.entries(fields)){
  out[name]=arr.map(f=>f.slice());
 }
 return out;
}

function createLayer({id,name,color,colorIndex=0,frames,C,fields=null,visible=true,solo=false,locked=false,opacity=1,blendMode='normal',offsetCols=0,offsetRows=0,strokeCount=0,rows=ROWS}){
 const pal=paletteEntry(colorIndex);
 return {
  id:String(id||'ly_1'),
  name:String(name||'Layer 1'),
  color:color||pal.hex,
  visible:visible!==false,
  solo:!!solo,
  locked:!!locked,
  opacity:clamp(Number.isFinite(opacity)?opacity:1,0,1),
  blendMode:BLEND_MODES.some(b=>b[0]===blendMode)?blendMode:'normal',
  offsetCols:Math.round(Number(offsetCols)||0),
  offsetRows:Math.round(Number(offsetRows)||0),
  fields:fields||createEmptyFields(frames,C,rows),
  rev:1,
  strokeCount:Math.max(0,Math.round(Number(strokeCount)||0)),
 };
}

function duplicateLayer(layer,opts={}){
 const pal=paletteEntry(opts.colorIndex??0);
 return {
  id:String(opts.id||layer.id+'_copy'),
  name:String(opts.name||(layer.name+' copy')),
  color:opts.color||pal.hex,
  visible:layer.visible!==false,
  solo:false,
  locked:false,
  opacity:layer.opacity,
  blendMode:layer.blendMode,
  offsetCols:layer.offsetCols||0,
  offsetRows:layer.offsetRows||0,
  fields:cloneFields(layer.fields),
  rev:1,
  strokeCount:layer.strokeCount||0,
 };
}

function isFieldNonDefault(arr,/** @type {number} */ def){
 if(!arr)return false;
 for(let c=0;c<arr.length;c++){
  const f=arr[c];
  for(let i=0;i<f.length;i++)if(f[i]!==def)return true;
 }
 return false;
}

function isLayerDirty(layer,defs=DEFAULT_FIELD_DEFAULTS){
 if(!layer?.fields)return false;
 for(const [name,arr] of Object.entries(layer.fields)){
  if(isFieldNonDefault(arr,fieldDef(defs,name)))return true;
 }
 return false;
}

function summarizeLayer(layer,defs=DEFAULT_FIELD_DEFAULTS){
 if(!layer?.fields)return {dirty:false,kinds:['Empty'],cells:0};
 const kinds=[];
 let cells=0;
 const F=layer.fields;
 const scanCount=(/** @type {string} */ name,pred)=>{
  const arr=F[name];if(!arr)return 0;
  let cnt=0;
  for(let c=0;c<arr.length;c++){const f=arr[c];for(let i=0;i<f.length;i++)if(pred(f[i]))cnt++}
  return cnt;
 };
 let hasDn=false,hasFx=false,hasLift=false;
 for(const name of Object.keys(F)){
  const def=fieldDef(defs,name);
  if(name.startsWith('dn:')){const c=scanCount(name,v=>v>1e-4);if(c){hasDn=true;cells+=c}}
  else if(name.startsWith('fx:')){const c=scanCount(name,v=>v>1e-4);if(c){hasFx=true;cells+=c}}
  else if(LIFT_FIELD_SET.has(name)||name==='lv'){const c=scanCount(name,v=>v!==def);if(c){hasLift=true;cells+=c}}
 }
 if(hasDn)kinds.push('DNA');
 if(hasFx)kinds.push('FX');
 if(hasLift)kinds.push('Lift');
 const dyC=scanCount('dy',v=>Math.abs(v)>1e-5),dxC=scanCount('dx',v=>Math.abs(v)>1e-5);
 if(dyC||dxC){kinds.push('Morph');cells+=dyC+dxC}
 const addC=scanCount('add',v=>v>1e-4);
 if(addC){kinds.push('Paint');cells+=addC}
 let cutC=0,boostC=0;
 if(F.gain){
  for(let c=0;c<F.gain.length;c++){const g=F.gain[c];for(let i=0;i<g.length;i++){const v=g[i];if(v<0.999)cutC++;else if(v>1.001)boostC++}}
 }
 if(cutC){kinds.push('Cut');cells+=cutC}
 if(boostC){kinds.push('Boost');cells+=boostC}
 for(const [name,label] of [['blur','Blur'],['dodge','Dodge'],['smear','Smear'],['gate','Gate'],['phase','Phase'],['width','Width'],['freeze','Freeze'],['pin','Pin']]){
  const c=scanCount(name,v=>v!==0);
  if(c){kinds.push(label);cells+=c}
 }
 if(!kinds.length)return {dirty:false,kinds:['Empty'],cells:0};
 return {dirty:true,kinds,cells};
}

/** Ordered list of layers contributing to audio & visuals right now.
    If any layer is soloed, ONLY soloed layers contribute (ignoring muted state of non-soloed layers). */
function effectiveLayers(layers){
 if(!Array.isArray(layers)||!layers.length)return [];
 const anySolo=layers.some(l=>l&&l.solo);
 return layers.filter(l=>{
  if(!l)return false;
  if(anySolo)return !!l.solo&&l.opacity>1e-4;
  return l.visible!==false&&l.opacity>1e-4;
 });
}

function hasAnySolo(layers){
 return Array.isArray(layers)&&layers.some(l=>l&&l.solo);
}

function layersSignature(layers){
 if(!Array.isArray(layers)||!layers.length)return '';
 return layers.map(l=>`${l.id}:${l.visible?1:0}:${l.solo?1:0}:${Math.round(l.opacity*1000)}:${l.blendMode}:${l.offsetCols|0}:${l.offsetRows|0}:${l.rev|0}`).join(';');
}

function isUnipolarMask(/** @type {string} */ name){
 return UNIPOLAR_MASKS.has(name)||name.startsWith('fx:')||name.startsWith('dn:');
}

/** Composite an ordered stack of spectral layers (bottom → top) into one fields object compatible
    with __XenSpectralPaintCore.render().
    Fast-path: 1 active layer at opacity=1, no offset, blendMode!=='add' → returns its fields directly (0 copy). */
function compositeLayers(layers,frames,C,defs=DEFAULT_FIELD_DEFAULTS,opts={}){
 const rows=opts.rows||ROWS,n=frames*rows;
 const eff=effectiveLayers(layers);
 if(!eff.length){
  return createEmptyFields(frames,C,rows);
 }
 if(eff.length===1){
  const only=eff[0];
  if(only.opacity>=0.9999&&!only.offsetCols&&!only.offsetRows&&only.blendMode!=='add'){
   return only.fields;
  }
 }

 const out=createEmptyFields(frames,C,rows);
 const ensureOut=(/** @type {string} */ name)=>{
  if(!out[name]){
   const d=fieldDef(defs,name);
   out[name]=Array.from({length:C},()=>{const f=new Float32Array(n);if(d)f.fill(d);return f});
  }
  return out[name];
 };

 // Track weighted grain accumulation across layers that paint energy (`add`).
 let /** @type {Float32Array[] | null} */ grainNum=null,/** @type {Float32Array[] | null} */ grainDen=null;
 // Track next free output Space-Lift slot (0..3) so multiple layers using Space-Lift don't collide.
 let nextLiftSlot=0;
 const liftPlan=[];

 for(let li=0;li<eff.length;li++){
  const layer=eff[li],F=layer.fields;
  if(!F)continue;
  const alpha=clamp(layer.opacity,0,1);
  if(alpha<=1e-4)continue;
  const mode=layer.blendMode||'normal';
  const offC=layer.offsetCols|0,offR=layer.offsetRows|0;
  const shifted=offC!==0||offR!==0;
  const cStart=shifted?Math.max(0,offC):0;
  const cEnd=shifted?Math.min(frames-1,frames-1+offC):frames-1;
  const rStart=shifted?Math.max(0,offR):0;
  const rEnd=shifted?Math.min(rows-1,rows-1+offR):rows-1;
  if(cStart>cEnd||rStart>rEnd)continue;

  // 1) Gain (multiplicative in normal mode, additive delta in add, strongest deviation in max)
  if(F.gain&&isFieldNonDefault(F.gain,1)){
   const dstArr=out.gain;
   for(let ch=0;ch<C;ch++){
    const src=F.gain[ch],dst=dstArr[ch];if(!src)continue;
    if(!shifted){
     if(mode==='add'){
      for(let i=0;i<n;i++){const g=src[i];if(g===1)continue;dst[i]=clamp(dst[i]+alpha*(g-1),0,16)}
     }else if(mode==='max'){
      for(let i=0;i<n;i++){const g=src[i];if(g===1)continue;const ge=1+alpha*(g-1);dst[i]=Math.abs(ge-1)>Math.abs(dst[i]-1)?ge:dst[i]}
     }else{
      for(let i=0;i<n;i++){const g=src[i];if(g===1)continue;dst[i]=clamp(dst[i]*(1+alpha*(g-1)),0,16)}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const sc=c-offC,doff=c*rows,soff=sc*rows;
      for(let r=rStart;r<=rEnd;r++){
       const g=src[soff+(r-offR)];if(g===1)continue;
       const di=doff+r,ge=1+alpha*(g-1);
       if(mode==='add')dst[di]=clamp(dst[di]+alpha*(g-1),0,16);
       else if(mode==='max')dst[di]=Math.abs(ge-1)>Math.abs(dst[di]-1)?ge:dst[di];
       else dst[di]=clamp(dst[di]*ge,0,16);
      }
     }
    }
   }
  }

  // 2) Displacement fields: dy, dx
  for(const name of ['dy','dx']){
   if(!F[name]||!isFieldNonDefault(F[name],0))continue;
   const dstArr=out[name];
   for(let ch=0;ch<C;ch++){
    const src=F[name][ch],dst=dstArr[ch];if(!src)continue;
    if(!shifted){
     if(mode==='max'){
      for(let i=0;i<n;i++){const v=src[i];if(!v)continue;const ve=v*alpha;if(Math.abs(ve)>Math.abs(dst[i]))dst[i]=ve}
     }else{
      for(let i=0;i<n;i++){const v=src[i];if(!v)continue;dst[i]+=v*alpha}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const v=src[soff+(r-offR)];if(!v)continue;
       const di=doff+r,ve=v*alpha;
       if(mode==='max'){if(Math.abs(ve)>Math.abs(dst[di]))dst[di]=ve}
       else dst[di]+=ve;
      }
     }
    }
   }
  }

  // 3) Painted energy (`add`) + weighted `grain`
  if(F.add&&isFieldNonDefault(F.add,0)){
   const dstAdd=ensureOut('add');
   if(!grainNum){
    grainNum=Array.from({length:C},()=>new Float32Array(n));
    grainDen=Array.from({length:C},()=>new Float32Array(n));
   }
   const srcGrain=F.grain;
   for(let ch=0;ch<C;ch++){
    const src=F.add[ch],dst=dstAdd[ch],sg=srcGrain?.[ch],gn=grainNum[ch],gd=/** @type {Float32Array[]} */ (grainDen)[ch];
    if(!src)continue;
    if(!shifted){
     for(let i=0;i<n;i++){
      const v=src[i];if(!(v>0))continue;
      const ve=v*alpha,gr=sg?sg[i]:0.5;
      if(mode==='max'){
       if(ve>dst[i]){dst[i]=ve;gn[i]=ve*gr;gd[i]=ve}
      }else{
       dst[i]=Math.min(4,dst[i]+ve);
       gn[i]+=ve*gr;gd[i]+=ve;
      }
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const si=soff+(r-offR),v=src[si];if(!(v>0))continue;
       const di=doff+r,ve=v*alpha,gr=sg?sg[si]:0.5;
       if(mode==='max'){
        if(ve>dst[di]){dst[di]=ve;gn[di]=ve*gr;gd[di]=ve}
       }else{
        dst[di]=Math.min(4,dst[di]+ve);
        gn[di]+=ve*gr;gd[di]+=ve;
       }
      }
     }
    }
   }
  }

  // 4) Space-Lift crossing slots: remap onto free output slots 0..3 when possible, else least-overlapping slot
  for(let si=0;si<LIFT_SLOTS.length;si++){
   const [lxN,lyN,lgN]=LIFT_SLOTS[si];
   if(!F[lgN]||!isFieldNonDefault(F[lgN],0))continue;
   let /** @type {number} */ slotIdx;
   if(nextLiftSlot<LIFT_SLOTS.length){
    slotIdx=nextLiftSlot++;
   }else{
    let bestSlot=0,bestOverlap=Infinity;
    const src0=F[lgN][0];
    const step=Math.max(1,Math.floor(n/2048));
    for(let ci=0;ci<LIFT_SLOTS.length;ci++){
     const candLg=out[LIFT_SLOTS[ci][2]]?.[0];
     if(!candLg){bestSlot=ci;break}
     let ov=0;
     if(!shifted){
      for(let i=0;i<n;i+=step)if(src0[i]>1e-4&&candLg[i]>1e-4)ov+=Math.min(src0[i],candLg[i]);
     }else{
      for(let c=cStart;c<=cEnd;c+=Math.max(1,Math.floor((cEnd-cStart+1)/32))){
       const doff=c*rows,soff=(c-offC)*rows;
       for(let r=rStart;r<=rEnd;r+=Math.max(1,Math.floor((rEnd-rStart+1)/32))){
        const sv=src0[soff+(r-offR)],dv=candLg[doff+r];
        if(sv>1e-4&&dv>1e-4)ov+=Math.min(sv,dv);
       }
      }
     }
     if(ov<bestOverlap){bestOverlap=ov;bestSlot=ci;if(ov===0)break}
    }
    slotIdx=bestSlot;
   }
   liftPlan.push({li,si,slotIdx});
   const [olx,oly,olg]=LIFT_SLOTS[slotIdx];
   const dstLx=ensureOut(olx),dstLy=ensureOut(oly),dstLg=ensureOut(olg);
   for(let ch=0;ch<C;ch++){
    const slg=F[lgN][ch],slx=F[lxN]?.[ch],sly=F[lyN]?.[ch];
    const dlg=dstLg[ch],dlx=dstLx[ch],dly=dstLy[ch];
    if(!slg)continue;
    if(!shifted){
     for(let i=0;i<n;i++){
      const w=slg[i];if(!(w>0))continue;
      const we=clamp(w*alpha,0,1);
      if(we>=dlg[i]){
       dlg[i]=we;
       dlx[i]=slx?slx[i]*alpha:0;
       dly[i]=sly?sly[i]*alpha:0;
      }
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const si2=soff+(r-offR),w=slg[si2];if(!(w>0))continue;
       const di=doff+r,we=clamp(w*alpha,0,1);
       if(we>=dlg[di]){
        dlg[di]=we;
        dlx[di]=slx?slx[si2]*alpha:0;
        dly[di]=sly?sly[si2]*alpha:0;
       }
      }
     }
    }
   }
  }

  // 5) Remaining optional fields: bipolar effects, unipolar masks, fx:*, dn:*
  for(const [name,arr] of Object.entries(F)){
   if(name==='gain'||name==='dy'||name==='dx'||name==='add'||name==='grain'||LIFT_FIELD_SET.has(name))continue;
   const def=fieldDef(defs,name);
   if(!isFieldNonDefault(arr,def))continue;
   const dstArr=ensureOut(name);
   const bipolar=BIPOLAR_CLAMPED.has(name);
   const unipolar=isUnipolarMask(name);
   for(let ch=0;ch<C;ch++){
    const src=arr[ch],dst=dstArr[ch];if(!src)continue;
    if(!shifted){
     if(bipolar){
      if(mode==='max'){
       for(let i=0;i<n;i++){const v=src[i];if(!v)continue;const ve=v*alpha;if(Math.abs(ve)>Math.abs(dst[i]))dst[i]=clamp(ve,-1,1)}
      }else{
       for(let i=0;i<n;i++){const v=src[i];if(!v)continue;dst[i]=clamp(dst[i]+v*alpha,-1,1)}
      }
     }else if(unipolar){
      if(mode==='add'){
       for(let i=0;i<n;i++){const v=src[i];if(!(v>0))continue;dst[i]=Math.min(1,dst[i]+v*alpha)}
      }else if(mode==='max'){
       for(let i=0;i<n;i++){const v=src[i];if(!(v>0))continue;const ve=Math.min(1,v*alpha);if(ve>dst[i])dst[i]=ve}
      }else{
       for(let i=0;i<n;i++){const v=src[i];if(!(v>0))continue;const ve=Math.min(1,v*alpha);dst[i]=1-(1-dst[i])*(1-ve)}
      }
     }else{
      for(let i=0;i<n;i++){const v=src[i];if(v===def)continue;dst[i]+=v*alpha}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const v=src[soff+(r-offR)];
       if(v===def)continue;
       const di=doff+r;
       if(bipolar){
        const ve=v*alpha;
        if(mode==='max'){if(Math.abs(ve)>Math.abs(dst[di]))dst[di]=clamp(ve,-1,1)}
        else dst[di]=clamp(dst[di]+ve,-1,1);
       }else if(unipolar){
        if(!(v>0))continue;
        const ve=Math.min(1,v*alpha);
        if(mode==='add')dst[di]=Math.min(1,dst[di]+ve);
        else if(mode==='max'){if(ve>dst[di])dst[di]=ve}
        else dst[di]=1-(1-dst[di])*(1-ve);
       }else{
        dst[di]+=v*alpha;
       }
      }
     }
    }
   }
  }
 }

 if(grainNum&&grainDen){
  const dstGrain=ensureOut('grain');
  for(let ch=0;ch<C;ch++){
   const gn=grainNum[ch],gd=grainDen[ch],dg=dstGrain[ch];
   for(let i=0;i<n;i++)if(gd[i]>1e-7)dg[i]=clamp(gn[i]/gd[i],0,1);
  }
 }

 Object.defineProperty(out,'__liftPlan',{value:liftPlan,enumerable:false,configurable:true,writable:true});
 return out;
}

/** Structural signature of the layer stack excluding per-layer `rev` (changes only when topology,
    visibility, blend, opacity, offsets, or allocated field keys change). */
function layersStructureSignature(layers){
 if(!Array.isArray(layers)||!layers.length)return '';
 return layers.map(l=>`${l.id}:${l.visible?1:0}:${l.solo?1:0}:${Math.round(l.opacity*1000)}:${l.blendMode}:${l.offsetCols|0}:${l.offsetRows|0}:${l.fields?Object.keys(l.fields).sort().join(','):''}`).join(';');
}

/** Incremental in-place column recomposition over [c0..c1] into an existing `dst` from compositeLayers().
    Returns true if updated in-place, or false if a new field / unmapped lift slot requires a full compositeLayers(). */
function compositeLayersColumns(layers,frames,C,defs=DEFAULT_FIELD_DEFAULTS,opts={}){
 const dst=opts.dst;
 if(!dst||!Array.isArray(dst.__liftPlan))return false;
 const rows=opts.rows||ROWS;
 const c0=Math.max(0,(opts.c0|0)),c1=Math.min(frames-1,(opts.c1|0));
 if(c0>c1)return true;
 const eff=effectiveLayers(layers);
 if(!eff.length)return false;
 if(eff.length===1){
  const only=eff[0];
  if(only.opacity>=0.9999&&!only.offsetCols&&!only.offsetRows&&only.blendMode!=='add')return dst===only.fields;
 }
 const liftMap=new Map();
 for(const item of dst.__liftPlan)liftMap.set(item.li+':'+item.si,item.slotIdx);
 const i0=c0*rows,i1=(c1+1)*rows,spanLen=i1-i0;
 // Pre-flight check: if any active layer wrote into a field or lift slot not yet allocated in dst,
 // bail out cleanly so caller runs a one-time full compositeLayers() that allocates/maps it.
 for(let li=0;li<eff.length;li++){
  const layer=eff[li],F=layer.fields;if(!F)continue;
  const offC=layer.offsetCols|0,offR=layer.offsetRows|0;
  const lc0=Math.max(c0,offC),lc1=Math.min(c1,frames-1+offC);
  const rStart=Math.max(0,offR),rEnd=Math.min(rows-1,rows-1+offR);
  if(lc0>lc1||rStart>rEnd)continue;
  for(let si=0;si<LIFT_SLOTS.length;si++){
   const lgArr=F[LIFT_SLOTS[si][2]];
   if(!lgArr||liftMap.has(li+':'+si))continue;
   for(let ch=0;ch<C;ch++){
    const a=lgArr[ch];if(!a)continue;
    for(let c=lc0;c<=lc1;c++){
     const soff=(c-offC)*rows;
     for(let r=rStart;r<=rEnd;r++)if(a[soff+(r-offR)]!==0)return false;
    }
   }
  }
  for(const [name,arr] of Object.entries(F)){
   if(name==='gain'||name==='dy'||name==='dx'||name==='grain'||LIFT_FIELD_SET.has(name)||dst[name])continue;
   const def=fieldDef(defs,name);
   for(let ch=0;ch<C;ch++){
    const a=arr[ch];if(!a)continue;
    for(let c=lc0;c<=lc1;c++){
     const soff=(c-offC)*rows;
     for(let r=rStart;r<=rEnd;r++)if(a[soff+(r-offR)]!==def)return false;
    }
   }
  }
 }
 // Reset ONLY columns [c0..c1] in dst back to defaults.
 for(const [name,arr] of Object.entries(dst)){
  const def=fieldDef(defs,name);
  for(let ch=0;ch<C;ch++)if(arr[ch])arr[ch].fill(def,i0,i1);
 }
 let /** @type {Float32Array[] | null} */ grainNum=null,/** @type {Float32Array[] | null} */ grainDen=null;
 for(let li=0;li<eff.length;li++){
  const layer=eff[li],F=layer.fields;if(!F)continue;
  const alpha=clamp(layer.opacity,0,1);if(alpha<=1e-4)continue;
  const mode=layer.blendMode||'normal';
  const offC=layer.offsetCols|0,offR=layer.offsetRows|0;
  const shifted=offC!==0||offR!==0;
  const cStart=shifted?Math.max(c0,offC):c0;
  const cEnd=shifted?Math.min(c1,frames-1+offC):c1;
  const rStart=shifted?Math.max(0,offR):0;
  const rEnd=shifted?Math.min(rows-1,rows-1+offR):rows-1;
  if(cStart>cEnd||rStart>rEnd)continue;

  // 1) Gain
  if(F.gain&&dst.gain){
   for(let ch=0;ch<C;ch++){
    const src=F.gain[ch],dArr=dst.gain[ch];if(!src||!dArr)continue;
    if(!shifted){
     if(mode==='add'){
      for(let i=i0;i<i1;i++){const g=src[i];if(g===1)continue;dArr[i]=clamp(dArr[i]+alpha*(g-1),0,16)}
     }else if(mode==='max'){
      for(let i=i0;i<i1;i++){const g=src[i];if(g===1)continue;const ge=1+alpha*(g-1);dArr[i]=Math.abs(ge-1)>Math.abs(dArr[i]-1)?ge:dArr[i]}
     }else{
      for(let i=i0;i<i1;i++){const g=src[i];if(g===1)continue;dArr[i]=clamp(dArr[i]*(1+alpha*(g-1)),0,16)}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const g=src[soff+(r-offR)];if(g===1)continue;
       const di=doff+r,ge=1+alpha*(g-1);
       if(mode==='add')dArr[di]=clamp(dArr[di]+alpha*(g-1),0,16);
       else if(mode==='max')dArr[di]=Math.abs(ge-1)>Math.abs(dArr[di]-1)?ge:dArr[di];
       else dArr[di]=clamp(dArr[di]*ge,0,16);
      }
     }
    }
   }
  }
  // 2) Displacement: dy, dx
  for(const name of ['dy','dx']){
   if(!F[name]||!dst[name])continue;
   for(let ch=0;ch<C;ch++){
    const src=F[name][ch],dArr=dst[name][ch];if(!src||!dArr)continue;
    if(!shifted){
     if(mode==='max'){
      for(let i=i0;i<i1;i++){const v=src[i];if(!v)continue;const ve=v*alpha;if(Math.abs(ve)>Math.abs(dArr[i]))dArr[i]=ve}
     }else{
      for(let i=i0;i<i1;i++){const v=src[i];if(!v)continue;dArr[i]+=v*alpha}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const v=src[soff+(r-offR)];if(!v)continue;
       const di=doff+r,ve=v*alpha;
       if(mode==='max'){if(Math.abs(ve)>Math.abs(dArr[di]))dArr[di]=ve}
       else dArr[di]+=ve;
      }
     }
    }
   }
  }
  // 3) Painted energy (`add`) + weighted `grain`
  if(F.add&&dst.add){
   if(!grainNum){
    grainNum=Array.from({length:C},()=>new Float32Array(spanLen));
    grainDen=Array.from({length:C},()=>new Float32Array(spanLen));
   }
   const srcGrain=F.grain;
   for(let ch=0;ch<C;ch++){
    const src=F.add[ch],dArr=dst.add[ch],sg=srcGrain?.[ch],gn=grainNum[ch],gd=/** @type {Float32Array[]} */ (grainDen)[ch];
    if(!src||!dArr)continue;
    if(!shifted){
     for(let i=i0;i<i1;i++){
      const v=src[i];if(!(v>0))continue;
      const gi=i-i0,ve=v*alpha,gr=sg?sg[i]:0.5;
      if(mode==='max'){if(ve>dArr[i]){dArr[i]=ve;gn[gi]=ve*gr;gd[gi]=ve}}
      else{dArr[i]=Math.min(4,dArr[i]+ve);gn[gi]+=ve*gr;gd[gi]+=ve}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const si=soff+(r-offR),v=src[si];if(!(v>0))continue;
       const di=doff+r,gi=di-i0,ve=v*alpha,gr=sg?sg[si]:0.5;
       if(mode==='max'){if(ve>dArr[di]){dArr[di]=ve;gn[gi]=ve*gr;gd[gi]=ve}}
       else{dArr[di]=Math.min(4,dArr[di]+ve);gn[gi]+=ve*gr;gd[gi]+=ve}
      }
     }
    }
   }
  }
  // 4) Space-Lift crossing slots via recorded liftPlan
  for(let si=0;si<LIFT_SLOTS.length;si++){
   const slotIdx=liftMap.get(li+':'+si);
   if(slotIdx===undefined)continue;
   const [lxN,lyN,lgN]=LIFT_SLOTS[si];
   if(!F[lgN])continue;
   const [olx,oly,olg]=LIFT_SLOTS[slotIdx];
   const dstLx=dst[olx],dstLy=dst[oly],dstLg=dst[olg];
   if(!dstLx||!dstLy||!dstLg)return false;
   for(let ch=0;ch<C;ch++){
    const slg=F[lgN][ch],slx=F[lxN]?.[ch],sly=F[lyN]?.[ch];
    const dlg=dstLg[ch],dlx=dstLx[ch],dly=dstLy[ch];
    if(!slg)continue;
    if(!shifted){
     for(let i=i0;i<i1;i++){
      const w=slg[i];if(!(w>0))continue;
      const we=clamp(w*alpha,0,1);
      if(we>=dlg[i]){dlg[i]=we;dlx[i]=slx?slx[i]*alpha:0;dly[i]=sly?sly[i]*alpha:0}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const si2=soff+(r-offR),w=slg[si2];if(!(w>0))continue;
       const di=doff+r,we=clamp(w*alpha,0,1);
       if(we>=dlg[di]){dlg[di]=we;dlx[di]=slx?slx[si2]*alpha:0;dly[di]=sly?sly[si2]*alpha:0}
      }
     }
    }
   }
  }
  // 5) Remaining optional fields
  for(const [name,arr] of Object.entries(F)){
   if(name==='gain'||name==='dy'||name==='dx'||name==='add'||name==='grain'||LIFT_FIELD_SET.has(name))continue;
   const dstArr=dst[name];if(!dstArr)continue;
   const def=fieldDef(defs,name),bipolar=BIPOLAR_CLAMPED.has(name),unipolar=isUnipolarMask(name);
   for(let ch=0;ch<C;ch++){
    const src=arr[ch],dArr=dstArr[ch];if(!src||!dArr)continue;
    if(!shifted){
     if(bipolar){
      if(mode==='max'){
       for(let i=i0;i<i1;i++){const v=src[i];if(!v)continue;const ve=v*alpha;if(Math.abs(ve)>Math.abs(dArr[i]))dArr[i]=clamp(ve,-1,1)}
      }else{
       for(let i=i0;i<i1;i++){const v=src[i];if(!v)continue;dArr[i]=clamp(dArr[i]+v*alpha,-1,1)}
      }
     }else if(unipolar){
      if(mode==='add'){
       for(let i=i0;i<i1;i++){const v=src[i];if(!(v>0))continue;dArr[i]=Math.min(1,dArr[i]+v*alpha)}
      }else if(mode==='max'){
       for(let i=i0;i<i1;i++){const v=src[i];if(!(v>0))continue;const ve=Math.min(1,v*alpha);if(ve>dArr[i])dArr[i]=ve}
      }else{
       for(let i=i0;i<i1;i++){const v=src[i];if(!(v>0))continue;const ve=Math.min(1,v*alpha);dArr[i]=1-(1-dArr[i])*(1-ve)}
      }
     }else{
      for(let i=i0;i<i1;i++){const v=src[i];if(v===def)continue;dArr[i]+=v*alpha}
     }
    }else{
     for(let c=cStart;c<=cEnd;c++){
      const doff=c*rows,soff=(c-offC)*rows;
      for(let r=rStart;r<=rEnd;r++){
       const v=src[soff+(r-offR)];if(v===def)continue;
       const di=doff+r;
       if(bipolar){
        const ve=v*alpha;
        if(mode==='max'){if(Math.abs(ve)>Math.abs(dArr[di]))dArr[di]=clamp(ve,-1,1)}
        else dArr[di]=clamp(dArr[di]+ve,-1,1);
       }else if(unipolar){
        if(!(v>0))continue;
        const ve=Math.min(1,v*alpha);
        if(mode==='add')dArr[di]=Math.min(1,dArr[di]+ve);
        else if(mode==='max'){if(ve>dArr[di])dArr[di]=ve}
        else dArr[di]=1-(1-dArr[di])*(1-ve);
       }else{
        dArr[di]+=v*alpha;
       }
      }
     }
    }
   }
  }
 }
 if(grainNum&&grainDen&&dst.grain){
  for(let ch=0;ch<C;ch++){
   const gn=grainNum[ch],gd=grainDen[ch],dg=dst.grain[ch];
   if(!dg)continue;
   for(let k=0;k<spanLen;k++)if(gd[k]>1e-7)dg[i0+k]=clamp(gn[k]/gd[k],0,1);
  }
 }
 return true;
}

/** Merge an upper layer into a lower layer (both treated as visible regardless of global solo),
    returning a normalized layer (opacity=1, normal blend, zero offset) with combined fields. */
function mergeTwoLayers(lower,upper,frames,C,defs=DEFAULT_FIELD_DEFAULTS,rows=ROWS){
 const pair=[
  {...lower,visible:true,solo:false},
  {...upper,visible:true,solo:false},
 ];
 const mergedFields=compositeLayers(pair,frames,C,defs,{rows});
 // Ensure mergedFields owns fresh arrays (not aliased to lower/upper)
 const owned=mergedFields===lower.fields||mergedFields===upper.fields?cloneFields(mergedFields):mergedFields;
 return {
  ...lower,
  visible:lower.visible||upper.visible,
  solo:lower.solo||upper.solo,
  locked:false,
  opacity:1,
  blendMode:'normal',
  offsetCols:0,
  offsetRows:0,
  fields:owned,
  rev:(lower.rev||1)+1,
  strokeCount:(lower.strokeCount||0)+(upper.strokeCount||0),
 };
}

/** Flatten all currently effective layers into one normalized layer. */
function flattenEffectiveLayers(layers,frames,C,defs=DEFAULT_FIELD_DEFAULTS,opts={}){
 const rows=opts.rows||ROWS;
 const eff=effectiveLayers(layers);
 const comp=compositeLayers(layers,frames,C,defs,{rows});
 const owned=eff.some(l=>l.fields===comp)?cloneFields(comp):comp;
 const totalStrokes=eff.reduce((a,l)=>a+(l.strokeCount||0),0);
 return createLayer({
  id:opts.id||'ly_flat_1',
  name:opts.name||'Merged Spectral',
  color:opts.color||eff[0]?.color||LAYER_PALETTE[0].hex,
  frames,C,rows,
  fields:owned,
  strokeCount:totalStrokes,
 });
}

/** Widen all layers' field buffers when the session window grows by offCols frames on the left. */
function growLayers(layers,newFrames,offCols,C,defs=DEFAULT_FIELD_DEFAULTS,rows=ROWS){
 const n=newFrames*rows;
 const move=(arr,def)=>arr.map(old=>{
  const f=new Float32Array(n);
  if(def)f.fill(def);
  const srcLen=Math.min(old.length,Math.max(0,n-offCols*rows));
  if(srcLen>0&&offCols>=0)f.set(old.subarray(0,srcLen),offCols*rows);
  return f;
 });
 for(const layer of layers){
  if(!layer?.fields)continue;
  for(const name of Object.keys(layer.fields)){
   layer.fields[name]=move(layer.fields[name],fieldDef(defs,name));
  }
  layer.rev=(layer.rev||0)+1;
 }
}

/** Reorder layer from index `from` to `to` (returns a new array). */
function reorderLayers(layers,from,to){
 if(!Array.isArray(layers)||from<0||to<0||from>=layers.length||to>=layers.length||from===to)return layers;
 const next=layers.slice();
 const [item]=next.splice(from,1);
 next.splice(to,0,item);
 return next;
}

/** Sparse column-based snapshot for low-RAM non-destructive persistence across Apply / Reopen.
    Only columns containing at least one non-default value are stored! */
function packLayerStack(session,defs=DEFAULT_FIELD_DEFAULTS,rows=ROWS){
 if(!session||!Array.isArray(session.layers))return null;
 const frames=session.lay?.frames||0,C=session.C||1;
 const packedLayers=session.layers.map(l=>{
  const sparseFields={};
  for(const [name,arr] of Object.entries(l.fields||{})){
   const def=fieldDef(defs,name);
   const cols=[];
   for(let c=0;c<frames;c++){
    const o=c*rows;
    let dirty=false;
    for(let ch=0;ch<C&&!dirty;ch++){
     const f=arr[ch];if(!f)continue;
     for(let r=0;r<rows;r++)if(f[o+r]!==def){dirty=true;break}
    }
    if(dirty){
     cols.push([c,arr.slice(0,C).map(f=>f.slice(o,o+rows))]);
    }
   }
   if(cols.length)sparseFields[name]=cols;
  }
  return {
   id:l.id,name:l.name,color:l.color,visible:l.visible,solo:l.solo,locked:l.locked,
   opacity:l.opacity,blendMode:l.blendMode,offsetCols:l.offsetCols|0,offsetRows:l.offsetRows|0,
   strokeCount:l.strokeCount|0,rev:l.rev|0,sparseFields,
  };
 });
 return {
  version:1,
  a:session.a,b:session.b,sr:session.sr,C,frames,rows,
  activeLayerId:session.activeLayerId,
  donorAnchor:session.donorAnchor?{...session.donorAnchor}:null,
  layers:packedLayers,
 };
}

function unpackLayerStack(packed,defs=DEFAULT_FIELD_DEFAULTS){
 if(!packed||!Array.isArray(packed.layers))return null;
 const {frames,C,rows=ROWS}=packed;
 const layers=packed.layers.map(pl=>{
  const fields=createEmptyFields(frames,C,rows);
  for(const [name,cols] of Object.entries(pl.sparseFields||{})){
   if(!fields[name]){
    const def=fieldDef(defs,name);
    fields[name]=Array.from({length:C},()=>{const f=new Float32Array(frames*rows);if(def)f.fill(def);return f});
   }
   for(const [c,chSlices] of cols){
    if(c<0||c>=frames)continue;
    const o=c*rows;
    for(let ch=0;ch<Math.min(C,chSlices.length);ch++)fields[name][ch].set(chSlices[ch],o);
   }
  }
  return {
   id:pl.id,name:pl.name,color:pl.color,visible:pl.visible!==false,solo:!!pl.solo,locked:!!pl.locked,
   opacity:clamp(Number.isFinite(pl.opacity)?pl.opacity:1,0,1),
   blendMode:BLEND_MODES.some(b=>b[0]===pl.blendMode)?pl.blendMode:'normal',
   offsetCols:pl.offsetCols|0,offsetRows:pl.offsetRows|0,
   fields,rev:pl.rev||1,strokeCount:pl.strokeCount|0,
  };
 });
 return {
  a:packed.a,b:packed.b,sr:packed.sr,C,frames,rows,
  activeLayerId:packed.activeLayerId||layers[0]?.id||null,
  donorAnchor:packed.donorAnchor?{...packed.donorAnchor}:null,
  layers,
 };
}

const API={
 ROWS,
 LAYER_PALETTE,
 BLEND_MODES,
 paletteEntry,
 hexToRgb,
 createEmptyFields,
 ensureLayerFields,
 cloneFields,
 createLayer,
 duplicateLayer,
 isFieldNonDefault,
 isLayerDirty,
 summarizeLayer,
 effectiveLayers,
 hasAnySolo,
 layersSignature,
 layersStructureSignature,
 compositeLayers,
 compositeLayersColumns,
 mergeTwoLayers,
 flattenEffectiveLayers,
 growLayers,
 reorderLayers,
 packLayerStack,
 unpackLayerStack,
};

root.__XenSpectralLayers=API;
if(typeof module==='object'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:self);
