import {
  deriveMyzelPostFxIntent, SOURCE_KEYS, FOCUS_LABELS,
  type MyzelPostFxIntent, type MyzelPostFxParams,
  type MyzelPostFxSourceKey as MyzelScopedSourceKey, type MyzelPostFxTelemetry,
} from './myzelPostFxIntent';
export { deriveMyzelPostFxIntent } from './myzelPostFxIntent';
export type { MyzelPostFxSourceKey, MyzelPostFxTelemetry } from './myzelPostFxIntent';

export type MyzelPostFxRouter = {
  inputs: Record<MyzelScopedSourceKey, GainNode>;
  merge: GainNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  color: BiquadFilterNode;
  shaper: WaveShaperNode;
  delay: DelayNode;
  feedback: GainNode;
  wet: GainNode;
  output: GainNode;
  telemetry: MyzelPostFxTelemetry;
};

const routerContexts = new WeakMap<MyzelPostFxRouter, AudioContext>();

const createSoftCurve = (amount = 0.5) => {
  const n = 2048;
  const curve = new Float32Array(n);
  const drive = 1 + amount * 10;
  for (let i = 0; i < n; i += 1) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
};

export const createMyzelPostFxRouter = (ctx: AudioContext, destination: AudioNode): MyzelPostFxRouter => {
  const merge = ctx.createGain();
  const highpass = ctx.createBiquadFilter();
  const lowpass = ctx.createBiquadFilter();
  const color = ctx.createBiquadFilter();
  const shaper = ctx.createWaveShaper();
  const delay = ctx.createDelay(0.6);
  const feedback = ctx.createGain();
  const wet = ctx.createGain();
  const output = ctx.createGain();

  highpass.type = "highpass";
  highpass.frequency.value = 90;
  lowpass.type = "lowpass";
  lowpass.frequency.value = 4200;
  color.type = "peaking";
  color.frequency.value = 1700;
  color.Q.value = 0.82;
  color.gain.value = 0;
  shaper.curve = createSoftCurve(0.2);
  shaper.oversample = "4x";
  delay.delayTime.value = 0.12;
  feedback.gain.value = 0.18;
  wet.gain.value = 0;
  output.gain.value = 0.4;

  merge.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(color);
  color.connect(shaper);
  shaper.connect(wet);
  shaper.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(output);
  output.connect(destination);

  const inputs = SOURCE_KEYS.reduce<Record<MyzelScopedSourceKey, GainNode>>((acc, key) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(merge);
    acc[key] = gain;
    return acc;
  }, {} as Record<MyzelScopedSourceKey, GainNode>);

  const router: MyzelPostFxRouter = {
    inputs,
    merge,
    highpass,
    lowpass,
    color,
    shaper,
    delay,
    feedback,
    wet,
    output,
    telemetry: {
      focusLabel: FOCUS_LABELS.master,
      totalSend: 0,
      weights: { particles: 0, drone: 0, waves: 0, myzel: 0, forge: 0 },
      colorHz: color.frequency.value,
      spaceMs: delay.delayTime.value * 1000,
    },
  };
  routerContexts.set(router, ctx);
  return router;
};

const TARGET_KEYS = [
  'particlesSend', 'droneSend', 'wavesSend', 'myzelSend', 'forgeSend',
  'highpassHz', 'lowpassHz', 'colorHz', 'colorGain', 'delaySec',
  'feedbackGain', 'wetGain', 'outputGain',
] as const;

type AppliedState = {
  context: AudioContext | undefined;
  params: AudioParam[];
  targets: Float64Array;
  curveAmount: number;
  lastTime: number;
  fullWrites: boolean;
};
// Private renderer-owned state cannot alias mutable public telemetry/intent.
const appliedStates = new WeakMap<MyzelPostFxRouter, AppliedState>();

const applyMyzelPostFxIntent = (router: MyzelPostFxRouter, intent: MyzelPostFxIntent, now: number): MyzelPostFxTelemetry => {
  let state = appliedStates.get(router);
  if (!state) {
    state = {
      context: routerContexts.get(router),
      params: [...SOURCE_KEYS.map(key => router.inputs[key].gain),
        router.highpass.frequency, router.lowpass.frequency, router.color.frequency,
        router.color.gain, router.delay.delayTime, router.feedback.gain,
        router.wet.gain, router.output.gain],
      targets: new Float64Array(TARGET_KEYS.length).fill(NaN),
      curveAmount: NaN, lastTime: -Infinity, fullWrites: false,
    };
    appliedStates.set(router, state);
  }
  // Never omit future events: a later rewind cannot recreate a skipped event.
  // Current-time control can use deltas. Future/nonmonotonic calls or unknown
  // ownership permanently retain R6 full writes, without another event queue.
  if (!state.context || now > state.context.currentTime || now < state.lastTime) state.fullWrites = true;
  const fullWrites = state.fullWrites || !Number.isFinite(now) || now < 0;
  try {
    for (let i = 0; i < TARGET_KEYS.length; i++) {
      const value = intent[TARGET_KEYS[i]];
      if (fullWrites || value !== state.targets[i]) {
        state.params[i].setTargetAtTime(value, now, i < 5 ? 0.08 : 0.12);
        state.targets[i] = value; // Only a successful write is applied.
      }
    }
    if (intent.curveAmount !== state.curveAmount) {
      router.shaper.curve = createSoftCurve(intent.curveAmount);
      state.curveAmount = intent.curveAmount;
    }
    state.lastTime = now;
  } catch (error) {
    // A partially applied intent is retryable using the original full-write
    // behavior, including parameters already written before the failure.
    state.fullWrites = true;
    throw error;
  }
  router.telemetry = intent.telemetry;
  return intent.telemetry;
};

const parkedRouters = new WeakSet<MyzelPostFxRouter>();
export const parkMyzelPostFxRouter = (router: MyzelPostFxRouter, now: number): MyzelPostFxTelemetry => {
  if (parkedRouters.has(router)) return router.telemetry;
  for (const key of SOURCE_KEYS) router.inputs[key].gain.setTargetAtTime(0, now, 0.08);
  const state = appliedStates.get(router);
  if (state) {
    state.targets.fill(0, 0, SOURCE_KEYS.length);
    if (!state.context || now > state.context.currentTime || now < state.lastTime) state.fullWrites = true;
    state.lastTime = now;
  }
  router.telemetry = { ...router.telemetry, totalSend: 0,
    weights: { particles: 0, drone: 0, waves: 0, myzel: 0, forge: 0 } };
  parkedRouters.add(router);
  return router.telemetry;
};

export const updateMyzelPostFxRouter = (router: MyzelPostFxRouter, params: MyzelPostFxParams, now: number): MyzelPostFxTelemetry => {
  parkedRouters.delete(router);
  return applyMyzelPostFxIntent(router, deriveMyzelPostFxIntent(params), now);
};
