'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(process.env.XEN_CLOCK_SOURCE || path.join(__dirname,'../src/startup/02_runtime_hygiene.js'),'utf8');
const bridge = fs.readFileSync(path.join(__dirname,'../native/desktop/Resources/desktop_bridge.js'),'utf8');
const clockCode = source.slice(source.indexOf('const __xenVisualClock='),source.indexOf('const __xenFocusArbitrator='));
const adapter = bridge.slice(bridge.indexOf("  if (window.__xenDesktopRuntime === 'electron')"),bridge.indexOf('  /* Dark form controls'));

function setup(hz, opts = {}) {
  let ms=5000, time=2, stampTime=ms, stampSample=time;
  const quantum=.15093, outputLead=.426;
  const window={__xenDesktopRuntime:'electron',devicePixelRatio:1,addEventListener(){}};
  const sandbox=vm.createContext({window,document:{addEventListener(){}},performance:{now:()=>ms}});
  vm.runInContext(clockCode+'\nwindow.__XenVisualClock=__xenVisualClock;',sandbox);
  const base=window.__XenVisualClock;
  assert.equal(typeof base.stepAudible,'function','requires the AI Studio shared-clock source');
  vm.runInContext(adapter,sandbox);
  const clock=window.__XenVisualClock;
  const ctx={state:'running',sampleRate:48000,baseLatency:quantum,outputLatency:outputLead,
    __xenSkipDesktopTap:opts.direct!==false,__xenNative:!!opts.native,
    get currentTime(){return 2+Math.floor((time-2+outputLead)/quantum)*quantum;},
    getOutputTimestamp(){return {contextTime:stampSample,performanceTime:stampTime};}};
  if(opts.noTimestamp) delete ctx.getOutputTimestamp;
  let start=ctx.currentTime+.055, st=clock.create(ctx,start), original=base.create(ctx,start);
  return {
    next(advancing=true){
      ms+=1000/hz;
      if(advancing){time+=1/hz;if(ms-stampTime>=quantum*1000){stampTime=ms;stampSample=time;}}
      return {value:clock.stepAudible(st,ctx,start,ms),expected:Math.max(0,time-start),
        base:opts.compare?base.stepAudible(original,ctx,start,ms):null};
    },
    seek(){start=ctx.currentTime+.1;clock.invalidateAnchor(st,ctx,start);}
  };
}

test('new stepAudible retains direct Electron output-timestamp alignment at observed Snap latency',()=>{
  for(const hz of [60,120,144]){
    const p=setup(hz);let previous=0,maxError=0,maxStep=0,minStep=Infinity,frames=0;
    for(let i=0;i<3*hz;i++){
      const {value,expected}=p.next();
      if(expected>.2){frames++;maxError=Math.max(maxError,Math.abs(value-expected));maxStep=Math.max(maxStep,value-previous);minStep=Math.min(minStep,value-previous);}
      previous=value;
    }
    console.log(JSON.stringify({hz,frames,maxError,maxStep,minStep}));
    assert.ok(frames>hz);
    assert.ok(maxError<.035,'audible phase error '+maxError+' at '+hz+' Hz');
    assert.ok(minStep>0 && maxStep<1/hz+.012,'motion continuity at '+hz+' Hz');
    p.seek();
    assert.equal(p.next().value,0,'seek starts at zero');
  }
});
test('native, live and missing timestamp API continue using the shared audible method',()=>{
  for(const opts of [{native:true},{direct:false},{noTimestamp:true}]){
    const p=setup(60,{...opts,compare:true});
    for(let i=0;i<120;i++){const f=p.next();assert.equal(f.value,f.base);}
  }
});
