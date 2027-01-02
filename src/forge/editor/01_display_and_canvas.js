/** Repairs the visible part of the width of a saved view.
 * @param {any} view As it was saved. @returns {import('../../ts/forge/forgeStateReducers').ForgeViewportState} */
function __forgeRestoreViewport(view={}){const valid=Number.isFinite(view.spanX)&&view.spanX>0&&view.spanX<=1;return {...view,autoFitX:valid?view.spanX>=.999999:true,spanX:valid?view.spanX:1,startX:valid?Math.max(0,Math.min(1-view.spanX,view.startX||0)):0}}

// Display-only, data-resolution raster cache. Audio/Carrier fields are never resampled in place.
let __forgeDisplayRasterCache = new WeakMap();
// Forget only cached pixels/canvases, not the underlying carrier drawing.
function __f449ReleaseForgeDisplayCache(){
 __forgeDisplayRasterCache=new WeakMap();
 __forgeDonorDisplayCache=new WeakMap();
}
function __forgeDisplayCanvas(/** @type {number} */ width,/** @type {number} */ height){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;return canvas;
}
// Only brush paths with proven extents register a rectangle. Missing revisions
// (undo, project changes, unbounded tools) force consumers to rebuild.
const __forgeBrushDisplayRegions = new WeakMap();
const __forgeDisplayHistoryLength = 64;
function __forgeRememberBrushDisplayRegion(/** @type {Xen.SpectralGrid} */ grid, /** @type {number} */ version, dirty){
  let history=__forgeBrushDisplayRegions.get(grid);
  if(!history){
    history=new Map();
    __forgeBrushDisplayRegions.set(grid,history);
  }
  if(history.size>=__forgeDisplayHistoryLength)history.delete(history.keys().next().value);
  const x0=dirty.x0??dirty.x-dirty.radius,x1=dirty.x1??dirty.x+dirty.radius;
  const y0=dirty.y0??dirty.y-dirty.radius,y1=dirty.y1??dirty.y+dirty.radius;
  // Exclusive right and bottom edges. Ceiling includes rounded spray samples.
  if([x0,x1,y0,y1].every(Number.isFinite)){
    history.set(version,{left:Math.floor(x0),top:Math.floor(y0),right:Math.ceil(x1)+1,bottom:Math.ceil(y1)+1});
  }
}
function __forgeBrushDisplayRegion(/** @type {Xen.SpectralGrid} */ grid, from, /** @type {number} */ to){
  if(!Number.isInteger(from)||!Number.isInteger(to)||to<=from||to-from>__forgeDisplayHistoryLength)return null;
  const history=__forgeBrushDisplayRegions.get(grid);
  if(!history)return null;
  let left=grid.width,top=grid.height,right=0,bottom=0;
  for(let version=from+1;version<=to;version++){
    const region=history.get(version);
    if(!region)return null;
    left=Math.min(left,region.left);top=Math.min(top,region.top);
    right=Math.max(right,region.right);bottom=Math.max(bottom,region.bottom);
  }
  const cap=(/** @type {number} */ value,/** @type {number} */ limit)=>Math.max(0,Math.min(limit,value));
  return {left:cap(left,grid.width),top:cap(top,grid.height),right:cap(right,grid.width),bottom:cap(bottom,grid.height)};
}
function __forgeOverviewRaster(/** @type {CanvasRenderingContext2D} */ ctx,cache,/** @type {Xen.SpectralGrid} */ grid,/** @type {number} */ version,lut,grains,/** @type {number} */ width,/** @type {number} */ height){
  const sameInputs=cache&&cache.grid===grid&&cache.lut===lut&&cache.grains===grains&&cache.width===width&&cache.height===height;
  if(sameInputs&&cache.version===version)return cache;
  const region=sameInputs?__forgeBrushDisplayRegion(grid,cache.version,version):null;
  const image=region?cache.pixels:ctx.createImageData(width,height);
  const sx=grid.width/width,sy=grid.height/height;
  // Include neighboring pixels whose pooling rectangles overlap the edit.
  const left=region?Math.max(0,Math.floor(region.left/sx)-1):0;
  const top=region?Math.max(0,Math.floor(region.top/sy)-1):0;
  const right=region?Math.min(width,Math.ceil(region.right/sx)+1):width;
  const bottom=region?Math.min(height,Math.ceil(region.bottom/sy)+1):height;
  const rgba=image.data;
  for(let y=top;y<bottom;y++){
    const firstY=Math.floor(y*sy),endY=Math.min(grid.height,Math.ceil((y+1)*sy));
    for(let x=left;x<right;x++){
      const firstX=Math.floor(x*sx),endX=Math.min(grid.width,Math.ceil((x+1)*sx));
      let level=0,grain=0;
      for(let gy=firstY;gy<endY;gy++)for(let gx=firstX;gx<endX;gx++){
        const sample=grid.get(gx,gy);
        if(sample>level){level=sample;if(grains)grain=grid.getGrain(gx,gy);}
      }
      const color=Math.round(Math.max(0,Math.min(1,level))*255)*3;
      const pixel=(y*width+x)*4;
      if(grains&&level>.01){
        const [r,g,b]=kB(grain);
        rgba[pixel]=Math.round(lut[color]*.64+r*.36);
        rgba[pixel+1]=Math.round(lut[color+1]*.64+g*.36);
        rgba[pixel+2]=Math.round(lut[color+2]*.64+b*.36);
      }else{
        rgba[pixel]=lut[color];rgba[pixel+1]=lut[color+1];rgba[pixel+2]=lut[color+2];
      }
      rgba[pixel+3]=255;
    }
  }
  const canvas=cache?.canvas??__forgeDisplayCanvas(width,height);
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const /** @type {CanvasRenderingContext2D} */ raster=canvas.getContext('2d');
  if(region)raster?.putImageData(image,0,0,left,top,right-left,bottom-top);
  else raster?.putImageData(image,0,0);
  return {grid,version,lut,grains,width,height,pixels:image,canvas:raster?canvas:null};
}

function __forgeMergeRect(a,b){
  if(!a)return b?{left:b.left,top:b.top,right:b.right,bottom:b.bottom}:null;
  if(!b)return a;
  return {left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)};
}
function __forgeDisplayLayers(args){
  const data=args.spectralData,width=data.width,height=data.height;
  const usesLens=args.variant==='forge3'&&args.forge3Lens!=='hear';
  const keys=[data,args.colorLut,args.showGrain,args.variant,args.forge3Lens,width,height];
  if(usesLens)keys.push(args.forge3Field,args.activeVisibilityMask,args.traceVisibilityMask,args.showTraceLayer);
  let layer=__forgeDisplayRasterCache.get(args.canvas);
  const sameInputs=layer&&keys.length===layer.keys.length&&keys.every((key,i)=>Object.is(key,layer.keys[i]));
  const version=args.renderVersion;
  if(!sameInputs||!Number.isFinite(version)||version!==layer.version){
    const region=sameInputs&&!usesLens?__forgeBrushDisplayRegion(data,layer.version,version):null;
    const raster=layer?.raster??__forgeDisplayCanvas(width,height);
    if(raster.width!==width)raster.width=width;if(raster.height!==height)raster.height=height;
    const rgbaSize=width*height*4;
    const rgba=(layer?.rgba&&layer.rgba.length===rgbaSize)?layer.rgba:new Uint8ClampedArray(rgbaSize);
    __F33NativeFrame({...args,canvas:raster,viewPort:{offsetX:0,offsetY:0,zoomX:1,zoomY:1}},region,rgba);
    const sameMaskDims=!!(layer?.protection&&layer?.columnMask&&layer.protection.width===width&&layer.protection.height===height);
    const keepMask=!!(region&&sameMaskDims&&!layer.protectionFullRebuild);
    layer={
      keys,version,raster,rgba,
      protection:sameMaskDims?layer.protection:null,
      protectionImage:sameMaskDims?layer.protectionImage:null,
      columnMask:sameMaskDims?layer.columnMask:null,
      columnImage:sameMaskDims?layer.columnImage:null,
      activeCounts:sameMaskDims?layer.activeCounts:null,
      activeCells:sameMaskDims?layer.activeCells:null,
      protectionDirty:keepMask?__forgeMergeRect(layer.protectionDirty,region):null,
      protectionFullRebuild:sameMaskDims&&!keepMask,
    };
    __forgeDisplayRasterCache.set(args.canvas,layer);
  }
  return layer;
}
function __forgeDisplayDraw(/** @type {CanvasRenderingContext2D} */ ctx,raster,args){
  const {offsetX,offsetY,zoomX,zoomY}=args.viewPort;
  if(!(zoomX>0&&zoomY>0))return;
  const unit=zoomX===1&&zoomY===1&&Number.isInteger(offsetX)&&Number.isInteger(offsetY);
  ctx.save();ctx.imageSmoothingEnabled=!unit;
  ctx.drawImage(raster,offsetX,offsetY,args.canvas.width/zoomX,args.canvas.height/zoomY,0,0,args.canvas.width,args.canvas.height);ctx.restore();
}

/* xen-lazy:lab */

// Protect the original energy/grain/lens image, including faint tool texture.
function __forgeDisplayCarrierLayers(args){
  const layer=__forgeDisplayLayers(args);
  if(layer.protection&&layer.columnMask&&!layer.protectionDirty&&!layer.protectionFullRebuild)return layer;
  const data=args.spectralData,width=data.width,height=data.height;
  // A non-zero cell does not necessarily have a visible colour.  In F3.21
  // all non-zero cells were 100% protected, so the dark fringe of soft paint
  // punched black holes through the donor spectrogram.  Protect the actual
  // DISPLAYED carrier contrast instead of treating float nonzero as opacity.
  // This mask is visual only: neither PCM nor spectral/grain/trace data change.
  const rasterCtx=layer.rgba?null:layer.raster?.getContext?.('2d');
  const displayed=layer.rgba||(rasterCtx?rasterCtx.getImageData(0,0,width,height).data:null);
  if(!displayed)return;
  const bgR=args.colorLut[0],bgG=args.colorLut[1],bgB=args.colorLut[2];
  const traces=args.variant==='forge3'&&args.forge3Lens!=='hear'&&args.showTraceLayer?args.traceVisibilityMask:null;
  const dirty=!layer.protectionFullRebuild&&layer.protection&&layer.columnMask&&layer.protectionImage&&layer.columnImage&&layer.activeCounts&&layer.activeCells?layer.protectionDirty:null;
  if(dirty){
    const left=Math.max(0,dirty.left),top=Math.max(0,dirty.top),right=Math.min(width,dirty.right),bottom=Math.min(height,dirty.bottom);
    if(right>left&&bottom>top){
      const pixels=layer.protectionImage.data,counts=layer.activeCounts,cells=layer.activeCells,colPx=layer.columnImage.data;
      const rawData=data.data;
      for(let y=top;y<bottom;y++){
        const rowOff=y*width;
        for(let x=left;x<right;x++){
          const at=rowOff+x,raw=rawData[at],painted=Number.isFinite(raw)&&raw>0?1:0;
          if(cells[at]!==painted){cells[at]=painted;counts[x]+=painted?1:-1;}
          const pos=at*4;
          if(!painted&&!((traces?.[at]??0)>.02)){
            pixels[pos]=0;pixels[pos+1]=0;pixels[pos+2]=0;pixels[pos+3]=0;
            continue;
          }
          const dR=Math.abs(displayed[pos]-bgR),dG=Math.abs(displayed[pos+1]-bgG),dB=Math.abs(displayed[pos+2]-bgB);
          const contrast=dR>dG?(dR>dB?dR:dB):(dG>dB?dG:dB);
          const t=Math.max(0,Math.min(1,(contrast-8)/32));
          const protectionAlpha=Math.round(255*(t*t*(3-2*t)));
          if(!protectionAlpha){
            pixels[pos]=0;pixels[pos+1]=0;pixels[pos+2]=0;pixels[pos+3]=0;
          }else{
            pixels[pos]=255;pixels[pos+1]=255;pixels[pos+2]=255;pixels[pos+3]=protectionAlpha;
          }
        }
      }
      layer.protection.getContext('2d')?.putImageData(layer.protectionImage,0,0,left,top,right-left,bottom-top);
      for(let x=left;x<right;x++){const cPos=x*4;colPx[cPos]=255;colPx[cPos+1]=255;colPx[cPos+2]=255;colPx[cPos+3]=counts[x]>0?255:0;}
      layer.columnMask.getContext('2d')?.putImageData(layer.columnImage,0,0,left,0,right-left,1);
    }
    layer.protectionDirty=null;
    return layer;
  }
  const reuse=!!(layer.protection&&layer.protectionImage&&layer.columnMask&&layer.columnImage&&layer.activeCounts&&layer.activeCells&&layer.protection.width===width&&layer.protection.height===height);
  const protection=reuse?layer.protection:__forgeDisplayCanvas(width,height),/** @type {CanvasRenderingContext2D} */ ctx=protection.getContext('2d');
  const image=reuse?layer.protectionImage:ctx.createImageData(width,height),pixels=image.data;
  const counts=reuse?layer.activeCounts:new Uint16Array(width),cells=reuse?layer.activeCells:new Uint8Array(width*height),rawData=data.data;
  if(reuse){pixels.fill(0);counts.fill(0);cells.fill(0);}
  for(let y=0;y<height;y++){
    const rowOff=y*width;
    for(let x=0;x<width;x++){
      const at=rowOff+x,raw=rawData[at],painted=Number.isFinite(raw)&&raw>0;
      if(painted){counts[x]++;cells[at]=1;} // Preserve the original time-column support.
      if(!painted&&!((traces?.[at]??0)>.02))continue;
      const pos=at*4;
      const dR=Math.abs(displayed[pos]-bgR),dG=Math.abs(displayed[pos+1]-bgG),dB=Math.abs(displayed[pos+2]-bgB);
      const contrast=dR>dG?(dR>dB?dR:dB):(dG>dB?dG:dB);
      // Up to eight RGB levels above background: transparent to the donor.
      // At 40 levels or more: preserve the original carrier pixel exactly.
      const t=Math.max(0,Math.min(1,(contrast-8)/32));
      const protectionAlpha=Math.round(255*(t*t*(3-2*t)));
      if(!protectionAlpha)continue;
      pixels[pos]=255;pixels[pos+1]=255;pixels[pos+2]=255;pixels[pos+3]=protectionAlpha;
    }
  }
  ctx.putImageData(image,0,0);
  const columnMask=reuse?layer.columnMask:__forgeDisplayCanvas(width,1),/** @type {CanvasRenderingContext2D} */ mc=columnMask.getContext('2d'),mi=reuse?layer.columnImage:mc.createImageData(width,1);
  for(let x=0;x<width;x++){mi.data[x*4]=255;mi.data[x*4+1]=255;mi.data[x*4+2]=255;mi.data[x*4+3]=counts[x]>0?255:0;}mc.putImageData(mi,0,0);
  layer.protection=protection;layer.protectionImage=image;layer.columnMask=columnMask;layer.columnImage=mi;
  layer.activeCounts=counts;layer.activeCells=cells;layer.protectionDirty=null;layer.protectionFullRebuild=false;return layer;
}
let __forgeDonorDisplayCache=new WeakMap();


/* xen-lazy:lab */


// Display controls share the existing persisted palette/grain settings.

/* xen-lazy:lab */


// F3.56.10: display-only bridge for the F3.52+ / F3.56 Sound Material pipeline.
// Uses its already computed PCM spectrogram, not a second FFT and never changes synthesis.

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/* Navigator one-shot selection lives outside the undoable musical project.
   Selection is a draft, never a second playback or sample library owner. */
const __ForgeNavigatorSample=(()=>{
 const listeners=new Set();let /** @type {Readonly<import('../../ts/forge/forgeState').NavigatorSampleState>} */ state=Object.freeze({selection:null,busy:false,message:''});
 const snapshot=()=>state,subscribe=fn=>(listeners.add(fn),()=>listeners.delete(fn));
 function update(patch){state=Object.freeze({...state,...patch});for(const fn of listeners)fn()}
 function select(/** @type {number} */ a,/** @type {number} */ b){__f333StopNavigatorPreview();const source=pe.getState(),start=Math.max(0,Math.min(1,Math.min(a,b))),end=Math.max(0,Math.min(1,Math.max(a,b)));
  if(!Number.isFinite(start)||!Number.isFinite(end)||end-start<.003)return clear();
  update({selection:{start,end,source:source.sourceAsset,revision:source.renderVersion,route:__f333Route(source)},barsDraft:null,message:''});
 }
 function clear(){__f333StopNavigatorPreview();if(state.selection||state.message)update({selection:null,message:''})}
 function current(){const s=state.selection,p=pe.getState();return !!s&&s.revision===p.renderVersion&&s.source===p.sourceAsset&&s.route===__f333Route(p)?s:null}
 return {snapshot,subscribe,select,clear,current,update};
})();
/* Navigator selection metadata belongs to the selection draft, never to the Carrier.
   An untouched suggestion is marked uncertain; users can override it explicitly. */
function __f333NavigatorEstimateBars(/** @type {import('../../ts/forge/forgeState').NavigatorSelection} */ selection,/** @type {number} */ sourceBars){
 if(!selection)return null;
 const source=__xenAudioMaterialBars(sourceBars);
 return __xenAudioMaterialBars((selection.end-selection.start)*source);
}
function __f333NavigatorBars(/** @type {number} */ sourceBars){
 const selected=__ForgeNavigatorSample.current();if(!selected)return null;
 const draft=__ForgeNavigatorSample.snapshot().barsDraft;
 return Number.isFinite(draft)&&draft>=1/64&&draft<=16?draft:__f333NavigatorEstimateBars(selected,sourceBars);
}
/* P7.3: purple sample-region handles are NOT the cyan Navigator viewport handles.
   Hit-testing is read-only and does not allocate any audio object. */

/* xen-lazy:lab */


/* xen-lazy:lab */

/* P7.5: the SAME Navigator sample edges in the magnified Forge painting area.
   No secondary selection state, no filled area and no audio/RAF work. */

/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */
const H5e=.2,V5e=5,YO=72,JO=180,W5e=.0011,U5e=10;
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
// Horizontal viewport must never expose time beyond the four-bar data domain.
// Preserve genuine zoom-in and clamp pan; only insufficient zoom is raised
// to the minimum that fills the newly measured canvas.

/* xen-lazy:lab */

// Also guard viewport state restored *after* the ResizeObserver first fires.

/* xen-lazy:lab */


/* xen-lazy:lab */

// Clamp the gesture to the *visible* painting area before converting to spectral cells.
// For end coordinates the far edge is exclusive, allowing copyRegion(0,0,width,height).

/* xen-lazy:lab */



/* xen-lazy:lab */
