export function particleContext(sampleRate=48000) {
  const nodes=[],listeners=new Map();
  function node(kind) {
    const n={kind,connections:[],automation:[],starts:[],stops:[],disconnected:false,
      connect(target,...indices){this.connections.push({target,indices});return target;},disconnect(){this.disconnected=true;},
      start(...a){this.starts.push(a);},stop(...a){this.stops.push(a);}};
    for(const key of ['gain','frequency','detune','Q','playbackRate']) {
      n[key]={value:key==='gain'||key==='Q'||key==='playbackRate'?1:0};
      for(const method of ['cancelScheduledValues','setValueAtTime','setTargetAtTime','linearRampToValueAtTime','exponentialRampToValueAtTime'])
        n[key][method]=(...a)=>{n.automation.push([key,method,...a]);};
    }
    nodes.push(n);return n;
  }
  const ctx={currentTime:0,sampleRate,nodes,state:'running',
    createGain:()=>node('gain'),createOscillator:()=>node('oscillator'),createBiquadFilter:()=>node('filter'),createBufferSource:()=>node('source'),
    addEventListener:(type,fn)=>{const a=listeners.get(type)??[];a.push(fn);listeners.set(type,a);},
    removeEventListener:(type,fn)=>{listeners.set(type,(listeners.get(type)??[]).filter(x=>x!==fn));},
    setState(state){ctx.state=state;for(const fn of [...listeners.get('statechange')??[]])fn();},
  };
  return ctx;
}
export function graphSignature(ctx) {
  return ctx.nodes.map(n=>({kind:n.kind,type:n.type,frequency:n.frequency.value,Q:n.Q.value,
    connections:n.connections.map(c=>[ctx.nodes.indexOf(c.target),c.indices]),automation:n.automation,starts:n.starts,stops:n.stops}));
}
