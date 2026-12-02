'use strict';
// Unit tests for Stamp right-click clear-to-capture and Soft-edge feathering (SpectralPaint).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');

function createHarness(){
 const listeners=new Map();
 const fakeCanvas={
  dataset:{},
  addEventListener(type,fn){listeners.set(type,fn)},
  removeEventListener(type){listeners.delete(type)},
  getBoundingClientRect(){return {left:0,top:0,width:800,height:400}}
 };
 const ctx={
  window:null,
  document:{createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})},
  performance:{now:()=>1000},
  setTimeout:()=>{},clearTimeout:()=>{},setInterval:()=>{},clearInterval:()=>{},
  requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{},
  console,Math,Float32Array,Float64Array,Int32Array,Uint8Array,Uint32Array,Uint8ClampedArray,Map,Set,Promise,Object,Array,Number,String,Error,RegExp,JSON,
  __XenWaveUIW01:{viewMode:()=>'spectral'}
 };
 ctx.window=ctx;ctx.globalThis=ctx;
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','post-oct','015d-xen-wave-spaint-core-w01.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','post-oct','015d-xen-wave-spaint-w01.js'),'utf8'),ctx);
 let menuClosed=0,lastStatus='';
 const editor={
  overlay:{},activeWorkspace:'project',keysOn:false,
  doc:{sampleRate:48000,frames:48000*4,channels:[new Float32Array(48000*4)],viewport:{start:0,end:48000*4}},
  options:{detailCanvas:fakeCanvas},
  closeMenu(){menuClosed++},
  setStatus(s){lastStatus=s}
 };
 const paint=ctx.__XenSpectralPaint.create(editor);
 return {paint,editor,getMenuClosed:()=>menuClosed,getLastStatus:()=>lastStatus};
}

test('Stamp right-click clears stamp, enters selecting mode, and suppresses Edit menu',()=>{
 const {paint,getMenuClosed}=createHarness();
 paint.tool='stamp';
 paint.stamp={id:'preset-1',name:'Test Stamp',width:10,height:10,data:new Float32Array(100).fill(1)};
 paint.stampPhase='stamping';
 paint.stampSelect={value:'preset-1',selectedIndex:2};
 let prevented=false,stopped=false;
 const handled=paint.contextMenu({preventDefault(){prevented=true},stopPropagation(){stopped=true}});
 assert.equal(handled,true);
 assert.equal(prevented,true);
 assert.equal(stopped,true);
 assert.equal(paint.stamp,null);
 assert.equal(paint.stampPhase,'selecting');
 assert.equal(paint.stampSelect.selectedIndex,-1);
 assert.equal(getMenuClosed(),1);
});

test('Right-click in Select mode passes through to Wave Editor context menu',()=>{
 const {paint}=createHarness();
 paint.tool='select';
 let prevented=false;
 const handled=paint.contextMenu({preventDefault(){prevented=true},stopPropagation(){}});
 assert.equal(handled,false);
 assert.equal(prevented,false);
});

test('Right-click during active capture cancels capture without opening Edit menu',()=>{
 const {paint}=createHarness();
 paint.tool='donor';
 paint.capture={x0:10,y0:10,x1:90,y1:90,lane:0,alt:false};
 let prevented=false;
 const handled=paint.contextMenu({preventDefault(){prevented=true},stopPropagation(){}});
 assert.equal(handled,true);
 assert.equal(prevented,true);
 assert.equal(paint.capture,null);
});

test('stampEdge smoothstep feathering: hard at 0%, feathered at 50% and 100%',()=>{
 const {paint}=createHarness();
 paint.stampSoft=0;
 assert.equal(paint.stampEdge(0,0),1);
 assert.equal(paint.stampEdge(0.5,0.5),1);
 assert.equal(paint.stampEdge(1,1),1);

 paint.stampSoft=0.5;
 assert.equal(paint.stampEdge(0.5,0.5),1,'centre is full strength');
 assert.equal(paint.stampEdge(0.25,0.5),1,'inner core border is full strength');
 assert.equal(paint.stampEdge(0.75,0.5),1,'symmetric right core border');
 assert.equal(paint.stampEdge(0,0.5),0,'outer border is 0');
 assert.equal(paint.stampEdge(1,0.5),0,'right outer border is 0');
 assert.ok(Math.abs(paint.stampEdge(0.125,0.5)-0.5)<1e-6,'midpoint of feather band is 0.5');
 assert.ok(Math.abs(paint.stampEdge(0.125,0.125)-0.25)<1e-6,'corner feather multiplies cleanly');

 // strictly monotonic across the left feather band
 let prev=-1;
 for(let i=0;i<=20;i++){
  const v=paint.stampEdge(i/80,0.5);
  assert.ok(v>=prev,'monotonic rise: '+v+' >= '+prev);
  prev=v;
 }

 paint.stampSoft=1;
 assert.equal(paint.stampEdge(0.5,0.5),1,'full soft keeps peak at centre');
 assert.ok(Math.abs(paint.stampEdge(0.25,0.5)-0.5)<1e-6,'half-way to edge is 0.5');
 assert.equal(paint.stampEdge(0,0.5),0);
});

test('stampSample applies soft edges to uniform stamp while preserving full core',()=>{
 const {paint}=createHarness();
 const W=40,H=40;
 paint.stamp={id:'u',name:'Uniform',width:W,height:H,data:new Float32Array(W*H).fill(1),grainData:new Float32Array(W*H).fill(0.85),uPerRow:1/511,natU:0.5};
 paint.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};
 const pl={cos:1,sin:0};

 paint.stampSoft=0;
 assert.ok(Math.abs(paint.stampSample(0,0,pl)-1)<1e-6);
 assert.ok(Math.abs(paint.stampSample(-W/2+1,0,pl)-1)<1e-6,'hard edge is 1 near border');

 paint.stampSoft=0.5;
 const center=paint.stampSample(0,0,pl);
 const nearEdge=paint.stampSample(-W/2+1,0,pl);
 const midFeather=paint.stampSample(-W/2+W*0.125,0,pl);
 assert.ok(Math.abs(center-1)<1e-6,'core stays 1');
 assert.ok(nearEdge>0&&nearEdge<0.15,'near border smoothly attenuated: '+nearEdge);
 assert.ok(Math.abs(midFeather-0.5)<0.05,'mid feather band ~0.5: '+midFeather);
 assert.ok(nearEdge<midFeather&&midFeather<center,'monotonic taper from edge to core');
});
