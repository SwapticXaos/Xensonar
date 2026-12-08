/* A/B scenes for the native graph (NATIVE-GRAPH-01). Each scene builds a graph with the plain Web Audio API; the
   harness renders it in Chromium's OfflineAudioContext and, through the shim's record transport, in xg_render. */
(function (root) {
  function noise(ctx, seconds, channels = 1, seed = 1) {
    const len = Math.round(seconds * ctx.sampleRate), b = ctx.createBuffer(channels, len, ctx.sampleRate);
    let s = seed >>> 0;
    for (let c = 0; c < channels; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
    }
    return b;
  }
  function chirp(ctx, seconds, channels = 1) {
    const len = Math.round(seconds * ctx.sampleRate), b = ctx.createBuffer(channels, len, ctx.sampleRate);
    for (let c = 0; c < channels; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; d[i] = 0.6 * Math.sin(2 * Math.PI * (110 + 900 * t + c * 37) * t); }
    }
    return b;
  }
  const out = (ctx, n) => { n.connect(ctx.destination); return n; };
  const src = (ctx, b, when = 0) => { const s = ctx.createBufferSource(); s.buffer = b; s.start(when); return s; };

  const scenes = [
    ['osc-sine-k', (ctx) => { const o = ctx.createOscillator(); o.frequency.value = 440; out(ctx, o); o.start(0); }],
    ['osc-shapes-k', (ctx) => {
      ['square', 'sawtooth', 'triangle'].forEach((t, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = t; o.frequency.value = 110 * (i + 1.37); g.gain.value = 0.3; o.connect(g); out(ctx, g); o.start(0.01 * i); });
    }],
    ['osc-freq-automation', (ctx) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(80, 0); o.frequency.exponentialRampToValueAtTime(5000, 0.4); o.frequency.linearRampToValueAtTime(300, 0.7);
      o.frequency.setTargetAtTime(1200, 0.75, 0.05);
      out(ctx, o); o.start(0);
    }],
    ['osc-detune-a', (ctx) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 330;
      o.detune.setValueAtTime(0, 0); o.detune.linearRampToValueAtTime(1200, 0.5); o.detune.linearRampToValueAtTime(-700, 0.9);
      out(ctx, o); o.start(0);
    }],
    ['osc-periodicwave', (ctx) => {
      const re = new Float32Array([0, 0.2, 0.5, 0, 0.1, 0.3]), im = new Float32Array([0, 1, 0, 0.4, 0, 0.25]);
      const w1 = ctx.createPeriodicWave(re, im), w2 = ctx.createPeriodicWave(re, im, { disableNormalization: true });
      const a = ctx.createOscillator(), b = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0.3;
      a.setPeriodicWave(w1); b.setPeriodicWave(w2); a.frequency.value = 220; b.frequency.value = 277;
      a.connect(ctx.destination); b.connect(g); out(ctx, g); a.start(0); b.start(0);
    }],
    ['osc-start-stop-fractional', (ctx) => {
      for (let i = 0; i < 6; i++) { const o = ctx.createOscillator(); o.frequency.value = 500 + i * 70; out(ctx, o); o.start(0.0123 + i * 0.07131); o.stop(0.05 + i * 0.0913); }
    }],
    ['gain-automation', (ctx) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 200; o.connect(g); out(ctx, g);
      const p = g.gain;
      p.setValueAtTime(0, 0); p.linearRampToValueAtTime(1, 0.1); p.exponentialRampToValueAtTime(0.01, 0.3);
      p.setTargetAtTime(0.8, 0.35, 0.03); p.setValueCurveAtTime(new Float32Array([0.8, 0.1, 0.6, 0.2, 0.9]), 0.5, 0.2);
      p.setValueAtTime(0.5, 0.75); p.linearRampToValueAtTime(0, 0.95); p.cancelAndHoldAtTime(0.85);
      o.start(0);
    }],
    ['gain-value-setter', (ctx) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); out(ctx, g); g.gain.value = 0.25; o.start(0);
    }],
    ['biquad-types', (ctx) => {
      const n = noise(ctx, 1, 1, 7);
      const types = ['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass'];
      types.forEach((t, i) => {
        const s = src(ctx, n), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = t; f.frequency.value = 300 + 500 * i; f.Q.value = 0.7 + i * 1.3; f.gain.value = -12 + i * 3;
        g.gain.value = 0.12; s.connect(f); f.connect(g); out(ctx, g);
      });
    }],
    ['biquad-automation-a', (ctx) => {
      const s = src(ctx, noise(ctx, 1, 2, 3)), f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 8;
      f.frequency.setValueAtTime(100, 0); f.frequency.exponentialRampToValueAtTime(8000, 0.8);
      f.detune.setValueAtTime(0, 0.2); f.detune.linearRampToValueAtTime(-600, 0.6);
      s.connect(f); out(ctx, f);
    }],
    ['biquad-lfo-param', (ctx) => {
      const s = src(ctx, noise(ctx, 1, 1, 9)), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 4;
      lfo.frequency.value = 3; depth.gain.value = 900; lfo.connect(depth); depth.connect(f.frequency); lfo.start(0);
      s.connect(f); out(ctx, f);
    }],
    ['delay-k', (ctx) => {
      const s = src(ctx, chirp(ctx, 0.3)), d = ctx.createDelay(2); d.delayTime.value = 0.1234567; s.connect(d); out(ctx, d); s.connect(ctx.destination);
    }],
    ['delay-a-modulated', (ctx) => {
      const s = src(ctx, chirp(ctx, 1, 2)), d = ctx.createDelay(0.1), lfo = ctx.createOscillator(), depth = ctx.createGain();
      d.delayTime.value = 0.02; lfo.frequency.value = 2.5; depth.gain.value = 0.005; lfo.connect(depth); depth.connect(d.delayTime); lfo.start(0);
      s.connect(d); out(ctx, d);
    }, -70],
    // ^ relaxed gate: the LFO's sine differs from Chromium's in the last ulp now and then; the delay turns that into a
    //   different float read position, so this scene sits near -77 dB. The ramp-driven delay-a-ramp below is bit exact.
    ['delay-feedback-cycle', (ctx) => {
      const s = src(ctx, chirp(ctx, 0.05)), d = ctx.createDelay(1), fb = ctx.createGain();
      d.delayTime.value = 0.0731; fb.gain.value = 0.6; s.connect(d); d.connect(fb); fb.connect(d); out(ctx, d);
    }],
    ['panner', (ctx) => {
      const m = ctx.createOscillator(), p1 = ctx.createStereoPanner(); m.frequency.value = 300;
      p1.pan.setValueAtTime(-1, 0); p1.pan.linearRampToValueAtTime(1, 0.9); m.connect(p1); out(ctx, p1); m.start(0);
      const s = src(ctx, chirp(ctx, 1, 2)), p2 = ctx.createStereoPanner(), g = ctx.createGain(); p2.pan.value = -0.4; g.gain.value = 0.5;
      s.connect(p2); p2.connect(g); out(ctx, g);
    }],
    ['waveshaper', (ctx) => {
      const curve = new Float32Array(1025); for (let i = 0; i < curve.length; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(3 * x); }
      ['none', '2x', '4x'].forEach((ov, i) => {
        const o = ctx.createOscillator(), w = ctx.createWaveShaper(), g = ctx.createGain();
        o.frequency.value = 220 + 333 * i; w.curve = curve; w.oversample = ov; g.gain.value = 0.3;
        o.connect(w); w.connect(g); out(ctx, g); o.start(0);
      });
    }],
    ['compressor', (ctx) => {
      const s = src(ctx, chirp(ctx, 1, 2)), g = ctx.createGain(), c = ctx.createDynamicsCompressor();
      g.gain.setValueAtTime(0.2, 0); g.gain.linearRampToValueAtTime(3, 0.5); g.gain.setValueAtTime(0.1, 0.7);
      c.threshold.value = -30; c.ratio.value = 8; c.attack.value = 0.01; c.release.value = 0.2;
      s.connect(g); g.connect(c); out(ctx, c);
    }],
    ['splitter-merger', (ctx) => {
      const s = src(ctx, chirp(ctx, 1, 2)), sp = ctx.createChannelSplitter(2), m = ctx.createChannelMerger(2), g = ctx.createGain();
      g.gain.value = 0.5; s.connect(sp); sp.connect(m, 0, 1); sp.connect(g, 1); g.connect(m, 0, 0); out(ctx, m);
    }],
    ['buffersource-paths', (ctx) => {
      const b = chirp(ctx, 0.5, 2);
      const a = ctx.createBufferSource(); a.buffer = b; a.connect(ctx.destination); a.start(0.01);
      const r = ctx.createBufferSource(); r.buffer = b; r.playbackRate.value = 0.73; r.connect(ctx.destination); r.start(0.1, 0.05, 0.3);
      const l = ctx.createBufferSource(); l.buffer = b; l.loop = true; l.loopStart = 0.1; l.loopEnd = 0.2; l.detune.value = 300; l.connect(ctx.destination); l.start(0.2); l.stop(0.9);
    }],
    ['buffersource-grain-rates', (ctx) => {
      const b = noise(ctx, 0.3, 1, 11);
      for (let i = 0; i < 8; i++) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.5 + i * 0.37; g.gain.value = 0.2; s.connect(g); out(ctx, g); s.start(0.05 * i + 0.00037, 0.01 * i, 0.08); }
    }],
    ['convolver', (ctx) => {
      const ir = ctx.createBuffer(2, 9000, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let s = 5 + c; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = ((s / 4294967296) * 2 - 1) * Math.exp(-i / 1500); } }
      const s = src(ctx, chirp(ctx, 0.4, 1)), cv = ctx.createConvolver(); cv.buffer = ir; s.connect(cv); out(ctx, cv);
      const s2 = src(ctx, chirp(ctx, 0.2, 2), 0.3), cv2 = ctx.createConvolver(); cv2.normalize = false;
      const ir2 = ctx.createBuffer(1, 300, ctx.sampleRate); ir2.getChannelData(0).forEach((_, i, a) => { a[i] = Math.cos(i * 0.3) * Math.exp(-i / 60) * 0.2; });
      cv2.buffer = ir2; s2.connect(cv2); out(ctx, cv2);
    }],
    ['convolver-stereo-ir', (ctx) => {
      const ir = ctx.createBuffer(2, 9000, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let s = 5 + c; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = ((s / 4294967296) * 2 - 1) * Math.exp(-i / 1500); } }
      const s = src(ctx, chirp(ctx, 0.4, 1)), cv = ctx.createConvolver(); cv.buffer = ir; s.connect(cv); out(ctx, cv);
    }],
    ['convolver-mono-ir-raw', (ctx) => {
      const s2 = src(ctx, chirp(ctx, 0.2, 2), 0.3), cv2 = ctx.createConvolver(); cv2.normalize = false;
      const ir2 = ctx.createBuffer(1, 300, ctx.sampleRate); ir2.getChannelData(0).forEach((_, i, a) => { a[i] = Math.cos(i * 0.3) * Math.exp(-i / 60) * 0.2; });
      cv2.buffer = ir2; s2.connect(cv2); out(ctx, cv2);
    }],
    ['delay-a-ramp', (ctx) => {
      const s = src(ctx, chirp(ctx, 1, 2)), d = ctx.createDelay(0.1);
      d.delayTime.setValueAtTime(0.001, 0); d.delayTime.linearRampToValueAtTime(0.09, 0.9);
      s.connect(d); out(ctx, d);
    }],
    ['constant-mod', (ctx) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), c = ctx.createConstantSource(), lfo = ctx.createOscillator(), d = ctx.createGain();
      g.gain.value = 0; c.offset.value = 0.5; lfo.frequency.value = 5; d.gain.value = 0.4;
      c.connect(g.gain); lfo.connect(d); d.connect(g.gain); o.connect(g); out(ctx, g); o.start(0); c.start(0.1); lfo.start(0);
    }],
    ['channel-mixing', (ctx) => {
      const s = src(ctx, chirp(ctx, 1, 2)), g = ctx.createGain(); g.channelCount = 1; g.channelCountMode = 'explicit'; s.connect(g); out(ctx, g);
      const t = src(ctx, noise(ctx, 1, 1, 4)), h = ctx.createGain(); h.gain.value = 0.1; h.channelInterpretation = 'discrete'; h.channelCount = 2; h.channelCountMode = 'explicit'; t.connect(h); out(ctx, h);
    }],
    ['analyser-pass', (ctx) => {
      const o = ctx.createOscillator(), a = ctx.createAnalyser(); o.connect(a); out(ctx, a); o.start(0);
    }],
    // ---- AudioWorklets (native: JavaScriptCore in xg_render)
    ['worklet-gain-arate', async (ctx) => {
      await ctx.audioWorklet.addModule(mod(`class G extends AudioWorkletProcessor{static get parameterDescriptors(){return [{name:'gain',defaultValue:.5,minValue:0,maxValue:2,automationRate:'a-rate'}]}
        process(inputs,outputs,p){const x=inputs[0],y=outputs[0],g=p.gain;for(let c=0;c<y.length;c++){const a=x[c]||x[0],b=y[c];if(!a)continue;
          for(let i=0;i<b.length;i++)b[i]=a[i]*(g.length>1?g[i]:g[0])}return true}}registerProcessor('ab-gain',G)`));
      const s = src(ctx, chirp(ctx, 1, 2)), w = new AudioWorkletNode(ctx, 'ab-gain');
      w.parameters.get('gain').setValueAtTime(0.2, 0.1); w.parameters.get('gain').linearRampToValueAtTime(1.5, 0.6);
      s.connect(w); out(ctx, w);
    }],
    ['worklet-synth-krate-time', async (ctx) => {
      await ctx.audioWorklet.addModule(mod(`class S extends AudioWorkletProcessor{static get parameterDescriptors(){return [{name:'freq',defaultValue:220,minValue:20,maxValue:4000,automationRate:'k-rate'}]}
        constructor(o){super();this.ph=0;this.mul=o.processorOptions.mul;this.table=o.processorOptions.table}
        process(i,outputs,p){const o=outputs[0],f=p.freq[0];for(let k=0;k<o[0].length;k++){this.ph+=f/sampleRate;const v=Math.sin(2*Math.PI*this.ph)*this.mul*this.table[(currentFrame+k)%4];o[0][k]=v;o[1][k]=v*0.5}
          return currentTime<0.75}}registerProcessor('ab-synth',S)`));
      const w = new AudioWorkletNode(ctx, 'ab-synth', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
        parameterData: { freq: 330 }, processorOptions: { mul: 0.4, table: new Float32Array([1, 0.9, 0.8, 0.95]) } });
      w.parameters.get('freq').setValueAtTime(550, 0.3);
      out(ctx, w);
    }],
    ['worklet-dynamic-channels', async (ctx) => {
      await ctx.audioWorklet.addModule(mod(`class P extends AudioWorkletProcessor{process(inputs,outputs){const x=inputs[0],y=outputs[0];
        for(let c=0;c<y.length;c++){if(x[c])y[c].set(x[c]);else y[c].fill(x.length?0:0.1)}return true}}registerProcessor('ab-pass',P)`));
      const s = src(ctx, chirp(ctx, 0.5, 2)), w = new AudioWorkletNode(ctx, 'ab-pass'), g = ctx.createGain();
      g.gain.value = 0.5; s.connect(w); w.connect(g); out(ctx, g);
      const lone = new AudioWorkletNode(ctx, 'ab-pass'), g2 = ctx.createGain(); g2.gain.value = 0.3; lone.connect(g2); out(ctx, g2);
    }],
    ['worklet-wasm-module-option', async (ctx) => {
      // f(x) = x * 0.5 as WebAssembly; the compiled module travels in processorOptions (Entrophon's path)
      const bytes = new Uint8Array([0,97,115,109,1,0,0,0, 1,6,1,96,1,125,1,125, 3,2,1,0, 7,5,1,1,102,0,0, 10,12,1,10,0,32,0,67,0,0,0,63,148,11]);
      const module = await WebAssembly.compile(bytes);
      await ctx.audioWorklet.addModule(mod(`class Wm extends AudioWorkletProcessor{constructor(o){super();this.f=new WebAssembly.Instance(o.processorOptions.module).exports.f}
        process(inputs,outputs){const x=inputs[0],y=outputs[0];for(let c=0;c<y.length;c++){if(!x[c])continue;for(let i=0;i<128;i++)y[c][i]=this.f(x[c][i])}return true}}registerProcessor('ab-wasm',Wm)`));
      const s = src(ctx, chirp(ctx, 1, 2)), w = new AudioWorkletNode(ctx, 'ab-wasm', { processorOptions: { module } });
      s.connect(w); out(ctx, w);
    }],
  ];
  function mod(code) { return URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); }
  root.__abScenes = scenes;
})(typeof window !== 'undefined' ? window : globalThis);
