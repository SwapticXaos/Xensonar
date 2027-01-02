function MIe() {
  const e = P.useRef(null),
    t = P.useRef(null),
    n = P.useRef(-1),
    r = P.useRef(-1),
    a = P.useRef(367127),
    o = P.useRef(null),
    i = P.useRef(-1),
    s = P.useRef({ id: "", clip: null }),
    l = P.useRef({ clipId: "", barIndex: -1, rootHz: 49 });
  return P.useMemo(
    () => ({
      rhythmForgeDrumPatternRef: e,
      rhythmForgeBassPatternRef: t,
      rhythmForgeDrumBarIndexRef: n,
      rhythmForgeBassBarIndexRef: r,
      rhythmForgeSeedRef: a,
      psyBassPatternRef: o,
      psyBassBarIndexRef: i,
      bassClipPlaybackCacheRef: s,
      bassClipBarRootRef: l
    }),
    []
  );
}
const J9 = 1,
  wIe = Object.freeze({
    dusty_tape: Object.freeze({
      kickPitchStart: 128,
      kickPitchEnd: 38,
      kickDecay: 0.18,
      kickDrive: 1.7,
      kickOsc: "sine",
      kickClickHz: 1580,
      snareToneHz: 180,
      snareNoiseHz: 2400,
      snareOsc: "triangle",
      hatHz: 7600,
      hatDecay: 0.075,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 1,
      hatNoiseMix: 1,
      noiseColor: 0.85,
      clapBursts: 3,
      clapSpacing: 0.012,
      percRatio: 1.33,
      percOsc: "sine",
      percDecay: 0.1
    }),
    membrane_box: Object.freeze({
      kickPitchStart: 112,
      kickPitchEnd: 30,
      kickDecay: 0.22,
      kickDrive: 1.4,
      kickOsc: "sine",
      kickClickHz: 1440,
      snareToneHz: 208,
      snareNoiseHz: 2100,
      snareOsc: "sine",
      hatHz: 6900,
      hatDecay: 0.09,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.86,
      hatNoiseMix: 1.04,
      noiseColor: 0.72,
      clapBursts: 3,
      clapSpacing: 0.013,
      percRatio: 1.18,
      percOsc: "sine",
      percDecay: 0.11
    }),
    glass_metal: Object.freeze({
      kickPitchStart: 142,
      kickPitchEnd: 48,
      kickDecay: 0.14,
      kickDrive: 2.1,
      kickOsc: "triangle",
      kickClickHz: 1920,
      snareToneHz: 250,
      snareNoiseHz: 3600,
      snareOsc: "triangle",
      hatHz: 9800,
      hatDecay: 0.055,
      hatOscA: "triangle",
      hatOscB: "triangle",
      hatMetalMix: 1.18,
      hatNoiseMix: 0.86,
      noiseColor: 1,
      clapBursts: 3,
      clapSpacing: 0.011,
      percRatio: 1.72,
      percOsc: "triangle",
      percDecay: 0.085
    }),
    asphalt_punch: Object.freeze({
      kickPitchStart: 154,
      kickPitchEnd: 41,
      kickDecay: 0.16,
      kickDrive: 2.45,
      kickOsc: "sine",
      kickClickHz: 1980,
      snareToneHz: 196,
      snareNoiseHz: 2820,
      snareOsc: "triangle",
      hatHz: 8400,
      hatDecay: 0.06,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.2,
      hatNoiseMix: 0.82,
      noiseColor: 0.78,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 1.26,
      percOsc: "triangle",
      percDecay: 0.08
    }),
    velvet_breaks: Object.freeze({
      kickPitchStart: 102,
      kickPitchEnd: 28,
      kickDecay: 0.24,
      kickDrive: 1.18,
      kickOsc: "sine",
      kickClickHz: 1260,
      snareToneHz: 164,
      snareNoiseHz: 1820,
      snareOsc: "sine",
      hatHz: 6e3,
      hatDecay: 0.11,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.52,
      hatNoiseMix: 1.08,
      noiseColor: 0.6,
      clapBursts: 3,
      clapSpacing: 0.014,
      percRatio: 1.08,
      percOsc: "sine",
      percDecay: 0.14
    }),
    neon_arc: Object.freeze({
      kickPitchStart: 136,
      kickPitchEnd: 52,
      kickDecay: 0.13,
      kickDrive: 1.95,
      kickOsc: "triangle",
      kickClickHz: 2380,
      snareToneHz: 282,
      snareNoiseHz: 4220,
      snareOsc: "square",
      hatHz: 11e3,
      hatDecay: 0.05,
      hatOscA: "sawtooth",
      hatOscB: "triangle",
      hatMetalMix: 1.42,
      hatNoiseMix: 0.74,
      noiseColor: 1.05,
      clapBursts: 5,
      clapSpacing: 0.007,
      percRatio: 1.88,
      percOsc: "triangle",
      percDecay: 0.068
    }),
    bronze_static: Object.freeze({
      kickPitchStart: 118,
      kickPitchEnd: 34,
      kickDecay: 0.21,
      kickDrive: 1.62,
      kickOsc: "triangle",
      kickClickHz: 1710,
      snareToneHz: 228,
      snareNoiseHz: 3040,
      snareOsc: "triangle",
      hatHz: 8800,
      hatDecay: 0.08,
      hatOscA: "triangle",
      hatOscB: "square",
      hatMetalMix: 1.26,
      hatNoiseMix: 0.92,
      noiseColor: 0.92,
      clapBursts: 4,
      clapSpacing: 0.011,
      percRatio: 1.62,
      percOsc: "triangle",
      percDecay: 0.11
    }),
    resin_tom: Object.freeze({
      kickPitchStart: 96,
      kickPitchEnd: 26,
      kickDecay: 0.26,
      kickDrive: 1.34,
      kickOsc: "sine",
      kickClickHz: 1180,
      snareToneHz: 146,
      snareNoiseHz: 1620,
      snareOsc: "sine",
      hatHz: 5200,
      hatDecay: 0.12,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.4,
      hatNoiseMix: 1.16,
      noiseColor: 0.56,
      clapBursts: 2,
      clapSpacing: 0.016,
      percRatio: 0.94,
      percOsc: "sine",
      percDecay: 0.16
    }),
    paper_spark: Object.freeze({
      kickPitchStart: 126,
      kickPitchEnd: 44,
      kickDecay: 0.15,
      kickDrive: 1.52,
      kickOsc: "triangle",
      kickClickHz: 2120,
      snareToneHz: 214,
      snareNoiseHz: 3380,
      snareOsc: "square",
      hatHz: 9700,
      hatDecay: 0.045,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.98,
      hatNoiseMix: 1.22,
      noiseColor: 1,
      clapBursts: 4,
      clapSpacing: 0.008,
      percRatio: 1.44,
      percOsc: "triangle",
      percDecay: 0.072
    }),
    analog_pressure: Object.freeze({
      kickPitchStart: 118,
      kickPitchEnd: 31,
      kickDecay: 0.3,
      kickDrive: 1.95,
      kickOsc: "sine",
      kickClickHz: 1020,
      snareToneHz: 156,
      snareNoiseHz: 2050,
      snareOsc: "triangle",
      hatHz: 5400,
      hatDecay: 0.115,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.42,
      hatNoiseMix: 0.84,
      noiseColor: 0.62,
      clapBursts: 2,
      clapSpacing: 0.018,
      percRatio: 1.02,
      percOsc: "sine",
      percDecay: 0.18
    }),
    electro_snap: Object.freeze({
      kickPitchStart: 165,
      kickPitchEnd: 53,
      kickDecay: 0.115,
      kickDrive: 2.18,
      kickOsc: "triangle",
      kickClickHz: 2740,
      snareToneHz: 264,
      snareNoiseHz: 4450,
      snareOsc: "square",
      hatHz: 10800,
      hatDecay: 0.039,
      hatOscA: "sawtooth",
      hatOscB: "square",
      hatMetalMix: 1.24,
      hatNoiseMix: 0.94,
      noiseColor: 1.1,
      clapBursts: 5,
      clapSpacing: 0.006,
      percRatio: 1.92,
      percOsc: "triangle",
      percDecay: 0.054
    }),
    metal_ritual: Object.freeze({
      kickPitchStart: 146,
      kickPitchEnd: 43,
      kickDecay: 0.23,
      kickDrive: 2.07,
      kickOsc: "triangle",
      kickClickHz: 1630,
      snareToneHz: 265,
      snareNoiseHz: 3560,
      snareOsc: "triangle",
      hatHz: 10200,
      hatDecay: 0.1,
      hatOscA: "sawtooth",
      hatOscB: "triangle",
      hatMetalMix: 1.32,
      hatNoiseMix: 0.85,
      noiseColor: 0.92,
      clapBursts: 3,
      clapSpacing: 0.017,
      percRatio: 1.7,
      percOsc: "triangle",
      percDecay: 0.32
    }),
    wood_skin: Object.freeze({
      kickPitchStart: 106,
      kickPitchEnd: 34,
      kickDecay: 0.29,
      kickDrive: 1.3,
      kickOsc: "sine",
      kickClickHz: 1090,
      snareToneHz: 187,
      snareNoiseHz: 1650,
      snareOsc: "sine",
      hatHz: 4750,
      hatDecay: 0.09,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.34,
      hatNoiseMix: 0.92,
      noiseColor: 0.62,
      clapBursts: 2,
      clapSpacing: 0.021,
      percRatio: 1.22,
      percOsc: "sine",
      percDecay: 0.22
    }),
    dust_circuit: Object.freeze({
      kickPitchStart: 178,
      kickPitchEnd: 51,
      kickDecay: 0.12,
      kickDrive: 2.65,
      kickOsc: "square",
      kickClickHz: 2910,
      snareToneHz: 243,
      snareNoiseHz: 4100,
      snareOsc: "square",
      hatHz: 11050,
      hatDecay: 0.051,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.22,
      hatNoiseMix: 0.94,
      noiseColor: 1.13,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 2.12,
      percOsc: "square",
      percDecay: 0.095
    }),
    tonal_percussion: Object.freeze({
      kickPitchStart: 130,
      kickPitchEnd: 49,
      kickDecay: 0.25,
      kickDrive: 1.57,
      kickOsc: "sine",
      kickClickHz: 1210,
      snareToneHz: 262,
      snareNoiseHz: 2600,
      snareOsc: "triangle",
      hatHz: 7700,
      hatDecay: 0.12,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.7,
      hatNoiseMix: 0.76,
      noiseColor: 0.73,
      clapBursts: 2,
      clapSpacing: 0.024,
      percRatio: 1.48,
      percOsc: "triangle",
      percDecay: 0.29
    }),
    "909_reactor": Object.freeze({
      kickPitchStart: 215,
      kickPitchEnd: 47,
      kickDecay: 0.29,
      kickDrive: 2.38,
      kickOsc: "sine",
      kickClickHz: 2300,
      snareToneHz: 191,
      snareNoiseHz: 3220,
      snareOsc: "triangle",
      hatHz: 10100,
      hatDecay: 0.105,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.27,
      hatNoiseMix: 0.97,
      noiseColor: 1.07,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 1.42,
      percOsc: "triangle",
      percDecay: 0.09
    }),
    "808_sub_chamber": Object.freeze({
      kickPitchStart: 132,
      kickPitchEnd: 42,
      kickDecay: 0.78,
      kickDrive: 1.13,
      kickOsc: "sine",
      kickClickHz: 1020,
      snareToneHz: 165,
      snareNoiseHz: 1820,
      snareOsc: "sine",
      hatHz: 6760,
      hatDecay: 0.092,
      hatOscA: "triangle",
      hatOscB: "square",
      hatMetalMix: 0.67,
      hatNoiseMix: 1.03,
      noiseColor: 0.7,
      clapBursts: 3,
      clapSpacing: 0.013,
      percRatio: 1.12,
      percOsc: "sine",
      percDecay: 0.19
    }),
    "606_acid_circuit": Object.freeze({
      kickPitchStart: 205,
      kickPitchEnd: 57,
      kickDecay: 0.19,
      kickDrive: 1.42,
      kickOsc: "sine",
      kickClickHz: 2820,
      snareToneHz: 221,
      snareNoiseHz: 3820,
      snareOsc: "triangle",
      hatHz: 11100,
      hatDecay: 0.047,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 1.1,
      hatNoiseMix: 0.85,
      noiseColor: 1.14,
      clapBursts: 3,
      clapSpacing: 0.008,
      percRatio: 1.71,
      percOsc: "triangle",
      percDecay: 0.072
    })
  });
/** @param {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} style @returns {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */
function RIe(style) {
  return __XenTs_drumBodyCompiler.normalizeDrumStyle(style);
}
const __XEN_DRUM_BODY_NOTES = __XenTs_drumBodyCompiler.DRUM_BODY_NOTES;
const CIe = (/** @type {string} */ voice, /** @type {string} */ kit, /** @type {number} */ level, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ style) =>
    __XenTs_drumBodyCompiler.buildDrumPcmBodyKey(J9, voice, kit, level, style),
  vk = (/** @type {number} */ peakGain, /** @type {number} */ attackSec, /** @type {number} */ targetTimeConstantSec) =>
    __XenTs_drumBodyCompiler.createDrumEnvelope(peakGain, attackSec, targetTimeConstantSec),
  kIe = (/** @type {string} */ voice, /** @type {string} */ kit, /** @type {number} */ level, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ style) =>
    __XenTs_drumBodyCompiler.buildDrumRecipeBase(J9, voice, kit, level, style);
/** From voice, kit and style to the numbers of the synthesis. null = too quiet to be heard.
 * @param {import('../ts/live/drumBodies').DrumRecipeRequest} req @returns {import('../ts/live/drumBodies').DrumRecipe | null} */
function PIe(req) {
  return __XenTs_drumBodyCompiler.compileDrumRecipe(
    req,
    /** @type {Record<string, import('../ts/live/drumBodies').DrumKitCharacter>} */ (wIe),
    J9,
    __xenExtraRecipe
  );
}
/** Seconds until the last source of a recipe stops. @param {import('../ts/live/drumBodies').DrumRecipe} recipe @returns {number} */
function Z9(recipe) {
  return __XenTs_drumBodyCompiler.getDrumRecipeStopSec(recipe);
}
const LL = __XenTs_drumBodyCompiler.DRUM_PCM_COMPILER_VERSION,
  DIe = __XenTs_drumBodyCompiler.DEFAULT_TAIL_MARGIN_SEC,
  Ak = (/** @type {number} */ driveAmount) => __XenTs_drumBodyCompiler.buildDriveCurve(driveAmount),
  xk = (
    /** @type {GainNode} */ gainNode,
    /** @type {number} */ startSec,
    /** @type {import('../ts/live/drumBodies').DrumEnvelope} */ env
  ) => {
    gainNode.gain.cancelScheduledValues(startSec);
    gainNode.gain.setValueAtTime(env.initialGain, startSec);
    gainNode.gain.linearRampToValueAtTime(env.peakGain, startSec + env.attackSec);
    gainNode.gain.setTargetAtTime(env.targetGain, startSec + env.attackSec, env.targetTimeConstantSec);
  },
  OIe = (
    /** @type {number} */ channels,
    /** @type {number} */ frames,
    /** @type {number} */ sampleRate,
    /** @type {import('../ts/live/drumBodies').OfflineContextFactory | undefined} */ factory
  ) => {
    if (factory) return factory(channels, frames, sampleRate);
    const Ctor = globalThis.OfflineAudioContext;
    if (typeof Ctor !== "function")
      throw new Error(
        "OfflineAudioContext unavailable: Drum PCM compilation must run in a WebAudio-capable host"
      );
    return new Ctor(channels, frames, sampleRate);
  },
  _Ie = (/** @type {BaseAudioContext} */ ctx, /** @type {Float32Array} */ samples) => {
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    const copy = new Float32Array(samples.length);
    copy.set(samples);
    buffer.copyToChannel(copy, 0, 0);
    return buffer;
  },
  Gn = /** @template {AudioNode} N @param {AudioNode} src @param {N} dst @returns {N} */ (src, dst) => (
    src.connect(dst),
    dst
  );
/** Builds the synth of a recipe, starting at second 0.
 * @param {BaseAudioContext} ctx @param {AudioNode} destination @param {import('../ts/live/drumBodies').DrumRecipe} recipe @param {Float32Array | null} noiseTable noise of the machine */
function zIe(ctx, destination, recipe, noiseTable) {
  if (recipe.kind === "extended") {
    __xenRenderExtended(ctx, destination, 0, recipe.xenSpec);
    return;
  }
  const createNoiseSource = () => {
    if (!noiseTable) throw new Error(`Recipe ${recipe.pcmBodyKey} requires machine-shared noise data`);
    const src = ctx.createBufferSource();
    src.buffer = _Ie(ctx, noiseTable);
    return src;
  };
  if (recipe.kind === "kick") {
    const osc = ctx.createOscillator(),
      bodyGain = ctx.createGain(),
      clickNoise = createNoiseSource(),
      clickHp = ctx.createBiquadFilter(),
      clickGain = ctx.createGain(),
      sumGain = ctx.createGain(),
      shaper = ctx.createWaveShaper(),
      lowpass = ctx.createBiquadFilter();
    osc.type = recipe.bodyOsc.wave;
    Gn(osc, bodyGain);
    Gn(bodyGain, sumGain);
    Gn(clickNoise, clickHp);
    Gn(clickHp, clickGain);
    Gn(clickGain, sumGain);
    Gn(sumGain, shaper);
    Gn(shaper, lowpass);
    Gn(lowpass, destination);
    shaper.curve = Ak(recipe.driveAmount);
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(recipe.lowpass.startHz, 0);
    lowpass.frequency.exponentialRampToValueAtTime(recipe.lowpass.endHz, recipe.lowpass.sweepSec);
    osc.frequency.setValueAtTime(recipe.bodyOsc.frequencyStartHz, 0);
    osc.frequency.exponentialRampToValueAtTime(recipe.bodyOsc.frequencyEndHz, recipe.bodyOsc.decaySec);
    bodyGain.gain.setValueAtTime(recipe.bodyOsc.gainStart, 0);
    bodyGain.gain.exponentialRampToValueAtTime(recipe.bodyOsc.gainEnd, recipe.bodyOsc.decaySec);
    clickHp.type = "highpass";
    clickHp.frequency.setValueAtTime(recipe.click.highpassHz, 0);
    clickGain.gain.setValueAtTime(recipe.click.gainStart, 0);
    clickGain.gain.exponentialRampToValueAtTime(recipe.click.gainEnd, recipe.click.decaySec);
    osc.start(0);
    osc.stop(recipe.bodyOsc.stopSec);
    clickNoise.start(0);
    clickNoise.stop(recipe.click.stopSec);
    return;
  }
  if (recipe.kind === "snare") {
    const osc = ctx.createOscillator(),
      bodyGain = ctx.createGain(),
      noiseSrc = createNoiseSource(),
      noiseBp = ctx.createBiquadFilter(),
      noiseHp = ctx.createBiquadFilter(),
      noiseGain = ctx.createGain(),
      shaper = ctx.createWaveShaper(),
      outGain = ctx.createGain();
    osc.type = recipe.bodyOsc.wave;
    Gn(osc, bodyGain);
    Gn(bodyGain, shaper);
    Gn(noiseSrc, noiseBp);
    Gn(noiseBp, noiseHp);
    Gn(noiseHp, noiseGain);
    Gn(noiseGain, shaper);
    Gn(shaper, outGain);
    Gn(outGain, destination);
    shaper.curve = Ak(recipe.driveAmount);
    osc.frequency.setValueAtTime(recipe.bodyOsc.frequencyStartHz, 0);
    osc.frequency.exponentialRampToValueAtTime(
      recipe.bodyOsc.frequencyEndHz,
      recipe.bodyOsc.frequencyDecaySec
    );
    bodyGain.gain.setValueAtTime(recipe.bodyOsc.gainStart, 0);
    bodyGain.gain.exponentialRampToValueAtTime(recipe.bodyOsc.gainEnd, recipe.bodyOsc.gainDecaySec);
    noiseBp.type = "bandpass";
    noiseBp.frequency.setValueAtTime(recipe.noise.bandpassHz, 0);
    noiseBp.Q.setValueAtTime(recipe.noise.bandpassQ, 0);
    noiseHp.type = "highpass";
    noiseHp.frequency.setValueAtTime(recipe.noise.highpassHz, 0);
    noiseGain.gain.setValueAtTime(recipe.noise.gainStart, 0);
    noiseGain.gain.exponentialRampToValueAtTime(recipe.noise.gainEnd, recipe.noise.gainDecaySec);
    outGain.gain.setValueAtTime(recipe.outputGain.start, 0);
    outGain.gain.exponentialRampToValueAtTime(recipe.outputGain.end, recipe.outputGain.decaySec);
    osc.start(0);
    osc.stop(recipe.bodyOsc.stopSec);
    noiseSrc.start(0);
    noiseSrc.stop(recipe.noise.stopSec);
    return;
  }
  if (recipe.kind === "hat") {
    const noiseSrc = createNoiseSource(),
      hp = ctx.createBiquadFilter(),
      bp = ctx.createBiquadFilter(),
      lp = ctx.createBiquadFilter(),
      oscA = ctx.createOscillator(),
      oscB = ctx.createOscillator(),
      metalGain = ctx.createGain(),
      noiseGain = ctx.createGain(),
      sumGain = ctx.createGain(),
      shaper = ctx.createWaveShaper(),
      outGain = ctx.createGain();
    Gn(noiseSrc, hp);
    Gn(hp, bp);
    Gn(bp, lp);
    Gn(lp, noiseGain);
    Gn(noiseGain, sumGain);
    oscA.type = recipe.metallic.waveA;
    oscB.type = recipe.metallic.waveB;
    Gn(oscA, metalGain);
    Gn(oscB, metalGain);
    Gn(metalGain, sumGain);
    Gn(sumGain, shaper);
    Gn(shaper, outGain);
    Gn(outGain, destination);
    hp.type = "highpass";
    hp.frequency.setValueAtTime(recipe.filters.highpassHz, 0);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(recipe.filters.bandpassHz, 0);
    bp.Q.setValueAtTime(recipe.filters.bandpassQ, 0);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(recipe.filters.lowpassHz, 0);
    lp.Q.setValueAtTime(recipe.filters.lowpassQ, 0);
    noiseGain.gain.setValueAtTime(recipe.noiseGain, 0);
    oscA.frequency.setValueAtTime(recipe.metallic.frequencyAHz, 0);
    oscB.frequency.setValueAtTime(recipe.metallic.frequencyBHz, 0);
    xk(metalGain, 0, recipe.metallic.envelope);
    shaper.curve = Ak(recipe.driveAmount);
    if (recipe.liveOutputEnvelope) outGain.gain.setValueAtTime(1, 0);
    else xk(outGain, 0, recipe.outputEnvelope);
    noiseSrc.start(0);
    noiseSrc.stop(recipe.sourceStopSec);
    oscA.start(0);
    oscB.start(0);
    oscA.stop(recipe.sourceStopSec);
    oscB.stop(recipe.sourceStopSec);
    return;
  }
  if (recipe.kind === "clap") {
    for (const burst of recipe.bursts) {
      const noiseSrc = createNoiseSource(),
        hp = ctx.createBiquadFilter(),
        burstGain = ctx.createGain();
      Gn(noiseSrc, hp);
      Gn(hp, burstGain);
      Gn(burstGain, destination);
      hp.type = "highpass";
      hp.frequency.setValueAtTime(burst.highpassHz, burst.offsetSec);
      xk(burstGain, burst.offsetSec, burst.envelope);
      noiseSrc.start(burst.offsetSec);
      noiseSrc.stop(burst.sourceStopSec);
    }
    return;
  }
  const osc = ctx.createOscillator(),
    bp = ctx.createBiquadFilter(),
    outGain = ctx.createGain();
  osc.type = recipe.oscillator.wave;
  Gn(osc, bp);
  Gn(bp, outGain);
  Gn(outGain, destination);
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(recipe.bandpass.frequencyHz, 0);
  bp.Q.setValueAtTime(recipe.bandpass.q, 0);
  osc.frequency.setValueAtTime(recipe.oscillator.frequencyStartHz, 0);
  osc.frequency.exponentialRampToValueAtTime(
    recipe.oscillator.frequencyEndHz,
    recipe.oscillator.sweepSec
  );
  outGain.gain.setValueAtTime(recipe.gain.start, 0);
  outGain.gain.exponentialRampToValueAtTime(recipe.gain.end, recipe.gain.decaySec);
  osc.start(0);
  osc.stop(recipe.oscillator.stopSec);
}
/** @param {Float32Array | null | undefined} noiseTable */
function BL(noiseTable) {
  return __XenTs_drumBodyCompiler.formatNoiseTableIdentity(noiseTable);
}
/** @param {import('../ts/live/drumBodies').DrumRecipe} recipe @param {number} sampleRate @param {Float32Array | undefined} noiseTable */
function DL(recipe, sampleRate, noiseTable) {
  return __XenTs_drumBodyCompiler.buildDrumPcmCacheKey(recipe, sampleRate, noiseTable, LL);
}
/** @param {import('../ts/live/drumBodies').DrumRecipe} recipe @param {number} [tailMarginSec] */
function GIe(recipe, tailMarginSec = DIe) {
  return __XenTs_drumBodyCompiler.getDrumRecipeRenderDurationSec(recipe, tailMarginSec);
}
const HIe = (/** @type {Float32Array} */ samples, /** @type {number} */ sourceStopFrame) =>
  __XenTs_drumBodyCompiler.measureCompiledBodyMetrics(samples, sourceStopFrame);
/** Renders the body of a recipe.
 * @param {import('../ts/live/drumBodies').DrumRecipe} recipe @param {import('../ts/live/drumBodies').BodyRenderOptions} options @returns {Promise<import('../ts/live/drumBodies').CompiledBody>} */
async function VIe(recipe, options) {
  const sampleRate = Math.max(8e3, Math.round(options.sampleRate)),
    needsNoise = recipe.exactPcmCacheRequiresNoiseTableIdentity,
    noiseTable = needsNoise ? (options.noiseTable ?? null) : null;
  if (needsNoise && (!noiseTable || noiseTable.length < sampleRate))
    throw new Error(
      `Recipe ${recipe.pcmBodyKey} requires an explicit shared noise table with at least one second of PCM`
    );
  const renderDurationSec = GIe(recipe, options.tailMarginSec),
    frameCount = Math.max(1, Math.ceil(renderDurationSec * sampleRate)),
    offlineCtx = OIe(1, frameCount, sampleRate, options.offlineContextFactory);
  zIe(offlineCtx, offlineCtx.destination, recipe, noiseTable);
  const /** @type {AudioBuffer} */ rendered = await offlineCtx.startRendering(),
    samples = new Float32Array(rendered.getChannelData(0)),
    sourceStopFrame = Math.min(samples.length, Math.ceil(Z9(recipe) * sampleRate)),
    metrics = HIe(samples, sourceStopFrame),
    noiseTableIdentity = needsNoise ? BL(noiseTable ?? undefined) : "not-required";
  return Object.freeze({
    compilerVersion: LL,
    bodyKey: recipe.pcmBodyKey,
    cacheKey: DL(recipe, sampleRate, noiseTable ?? undefined),
    sampleRate,
    noiseTableIdentity,
    sourceStopFrame,
    frameLength: samples.length,
    renderedDurationSec: samples.length / sampleRate,
    samples,
    ...metrics,
    bodyChannelLayout: "mono-pre-pan",
    panOwnedHere: false,
    chokeOwnedHere: false,
    clockOwnedHere: false,
    productOwnerChanged: false
  });
}
function tEe() {
  const [metronomePulse, setMetronomePulse] = P.useState(0),
    metronomeTimeoutsRef = P.useRef([]),
    scheduleStableRhythmMetronomePulse = P.useCallback((/** @type {import('../ts/live/rhythmScheduler').StepPlan} */ event, /** @type {number} */ nowSec) => {
      /* LIVEPATH-02: metronomePulse is passed on but read by no component; each pulse re-rendered the whole app once per beat with no visible change (verified by DOM mutation diff). Kept as API, no timer, no state. */ return;
      if (event.step16 % 4 !== 0) return;
      const delayMs = Math.max(0, (event.timeSec - nowSec) * 1e3),
        timeoutId = window.setTimeout(() => {
          setMetronomePulse((count) => count + 1);
        }, delayMs);
      metronomeTimeoutsRef.current.push(timeoutId);
    }, []),
    clearStableRhythmMetronomeTimeouts = P.useCallback(() => {
      metronomeTimeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
      metronomeTimeoutsRef.current = [];
    }, []);
  return P.useMemo(
    () => ({
      metronomePulse,
      metronomeTimeoutsRef,
      scheduleStableRhythmMetronomePulse,
      clearStableRhythmMetronomeTimeouts
    }),
    [clearStableRhythmMetronomeTimeouts, metronomePulse, scheduleStableRhythmMetronomePulse]
  );
}
function nEe(options) {
  const wave = H9({
    refs: options.refs,
    waveRadius: options.params.waveRadius,
    waveDecay: options.params.waveDecay,
    baseWaveMaxRadius: options.baseWaveMaxRadius,
    clampValue: options.clampValue
  });
  options.markWaveLaunch();
  const freqHz = options.freqFromY(wave.cursorY);
  const shouldPlayAudio = options.resolvePlayAudio
    ? options.resolvePlayAudio({ cursorY: wave.cursorY, freq: freqHz })
    : options.playAudio !== false;
  if (shouldPlayAudio) {
    options.playWaveStartSound(freqHz, false, { waveLaunchX: wave.cursorX });
  }
  return wave;
}
const /** The live graph before anything sounds.
   * @type {(field: { gameWidth: number; gameHeight: number }) => Xen.LiveGraph} */
  rEe = ({ gameWidth, gameHeight }) => ({
    cursorX: gameWidth / 2,
    cursorY: gameHeight / 2,
    wobble: 0,
    wobblePhase: 0,
    osc: null,
    oscB: null,
    filter: null,
    gain: null,
    gainB: null,
    lfo: null,
    lfoGain: null,
    delayNode: null,
    delayFeedback: null,
    droneGroupBus: null,
    droneRhythmGain: null,
    droneVolumeBus: null,
    droneDriveRefs: null,
    flangerDelay: null,
    flangerFeedback: null,
    flangerLfo: null,
    flangerLfoGain: null,
    flangerWet: null,
    myceliumFormantFilter: null,
    myceliumFormantGain: null,
    myzelCarrierOsc: null,
    myzelSubOsc: null,
    myzelCarrierGain: null,
    myzelSubGain: null,
    myzelBodyGain: null,
    myzelMasterGain: null,
    myzelPan: null,
    myzelDriveGain: null,
    myzelDriveShaper: null,
    myzelColorPostGain: null,
    myzelAirSend: null,
    myzelAirWetGain: null,
    myzelAirDelay: null,
    myzelAirFeedback: null,
    myzelAirHighpass: null,
    myzelLowpass: null,
    myzelFormantFilters: [],
    myzelFormantGains: [],
    myzelOvertoneOscs: [],
    myzelOvertoneGains: [],
    myzelConstellationFilter: null,
    myzelConstellationOscs: [],
    myzelConstellationGains: [],
    room3BodyNoiseSource: null,
    room3BodyNoiseGain: null,
    room3BodyPulseOsc: null,
    room3BodyPulseGain: null,
    room3BodyExciterGain: null,
    room3BodyPreDriveGain: null,
    room3BodyPreDriveShaper: null,
    room3BodyToneBus: null,
    room3BodyHighpass: null,
    room3BodyLowpass: null,
    room3BodyPostDriveShaper: null,
    room3BodyMaster: null,
    room3BodyModeFilters: [],
    room3BodyModeGains: [],
    overtoneMaster: null,
    manualJiMaster: null,
    manualJiOscs: {},
    manualJiGains: {},
    jiOscs: {},
    jiGains: {},
    ripples: [],
    impactRipples: [],
    agents: [],
    sectorPulses: [],
    directedPulses: [],
    nextAbsoluteStep: null,
    noiseBuffer: null,
    _semanticDevice: null,
    _topologicalResonator: null
  }),
  /** Place of the cursor for the drawing.
   * @type {(graph: Xen.Ref<Xen.LiveGraph>) => import('../ts/live/liveState').LiveCursor} */
  dO = (graphRef) => ({
    cursorX: graphRef.current.cursorX,
    cursorY: graphRef.current.cursorY,
    wobble: graphRef.current.wobble,
    wobblePhase: graphRef.current.wobblePhase
  }),
  aEe = (/** @type {Xen.Ref<Xen.LiveGraph>} */ graphRef, nextCursorY) => {
    graphRef.current.cursorY = nextCursorY;
    return nextCursorY;
  },
  oEe = (/** @type {Xen.Ref<Xen.LiveGraph>} */ graphRef) => {
    graphRef.current.ripples = [];
    graphRef.current.sectorPulses = [];
    graphRef.current.directedPulses = [];
    graphRef.current.impactRipples = [];
    graphRef.current.nextAbsoluteStep = null;
  };
function iEe(/** @type {Xen.Props<'nexusParamsRef' | 'updateNParams'>} */ { nexusParamsRef, updateNParams }) {
  return {
    setDronePreset: (presetId) => {
      const overtones = nexusParamsRef.current.droneJIOvertonesByPreset[presetId] ?? Ud();
      updateNParams({
        dronePreset: presetId,
        droneJIOvertones: { ...overtones },
        ...__xenDronePresetStart(presetId)
      });
    },
    setDroneOvertone: (overtoneKey, level) => {
      const presetId = nexusParamsRef.current.dronePreset;
      const byPreset = nexusParamsRef.current.droneJIOvertonesByPreset;
      const nextOvertones = { ...(byPreset[presetId] ?? Ud()), [overtoneKey]: level };
      updateNParams({
        droneJIOvertones: nextOvertones,
        droneJIOvertonesByPreset: { ...byPreset, [presetId]: nextOvertones }
      });
    },
    setWaveOvertone: (overtoneKey, level) => {
      updateNParams({
        waveOvertones: { ...nexusParamsRef.current.waveOvertones, [overtoneKey]: level }
      });
    },
    applyWaveOvertonePreset: (presetId) => {
      const preset = mH.find((entry) => entry.value === presetId);
      if (preset) {
        updateNParams({
          waveOvertonesEnabled: presetId === "empty" ? nexusParamsRef.current.waveOvertonesEnabled : true,
          waveOvertones: { ...preset.mix },
          waveOvertoneGlobalLevel: preset.globalLevel
        });
      }
    }
  };
}
function sEe(/** @type {number} */ step, currentMutes) {
  return __XenTs_drumBodyCompiler.toggleGridMutedStep(step, currentMutes);
}
function __xenGridOffsetValue(value) {
  return __XenTs_drumBodyCompiler.clampGridOffsetValue(value);
}
function __xenGridShiftCents(/** @type {string} */ tuning, /** @type {number[]} */ offsets) {
  return __XenTs_drumBodyCompiler.computeGridShiftCents(Zd(tuning), offsets);
}
function __xenShiftGridOffsets(/** @type {string} */ tuning, /** @type {number[]} */ offsets, /** @type {number} */ targetCents) {
  return __XenTs_drumBodyCompiler.shiftGridOffsetsToTargetCents(Zd(tuning), offsets, targetCents);
}
function lEe(/** @type {number} */ stepCount, offsets, /** @type {number} */ stepIndex, offsetValue) {
  return __XenTs_drumBodyCompiler.updateGridStepOffset(stepCount, offsets, stepIndex, offsetValue);
}
function cEe(gridTuning, /** @type {number[]} */ mutedSteps, updateNParams) {
  updateNParams({ manualGridMutedSteps: WSe(gridTuning, mutedSteps) });
}
function uEe(/** @type {Xen.Props<'updateNParams'>} */ options) {
  const { params, step, updateNParams, commitResonanceCursorY, currentCursorY } = options;
  const wrappedStep = CW(params.gridTuning, step);
  const currentMutes = params.manualGridMutedSteps ?? [];
  const nextMutes = sEe(wrappedStep, currentMutes);
  cEe(params.gridTuning, nextMutes, updateNParams);
  if (params.lockCursorToGrid) {
    commitResonanceCursorY(currentCursorY, { syncHud: false });
  }
}
function dEe(/** @type {Xen.Props<'updateNParams'>} */ options) {
  const {
    params,
    step,
    offsetValue,
    updateNParams,
    commitResonanceCursorY,
    currentCursorY
  } = options;
  const stepCount = Zd(params.gridTuning);
  const wrappedStep = CW(params.gridTuning, step);
  const nextOffsets = lEe(stepCount, params.manualGridStepOffsets, wrappedStep, offsetValue);
  updateNParams({ manualGridStepOffsets: nextOffsets });
  if (params.lockCursorToGrid) {
    commitResonanceCursorY(currentCursorY, { syncHud: false });
  }
}
function mEe(/** @type {Xen.Props<'updateNParams'>} */ options) {
  const {
    params,
    nextTuning,
    updateNParams,
    keyboardWindowOffsetRef,
    commitResonanceCursorY,
    setKeyboardWindowStamp,
    currentCursorY
  } = options;
  const {
    newGridStates,
    resolvedGridMode,
    nextMutes,
    nextOffsets
  } = qSe(
    {
      gridTuning: params.gridTuning,
      gridMode: params.gridMode,
      gridBase: params.gridBase,
      rememberGrid: params.rememberGrid,
      gridStates: params.gridStates,
      manualGridMutedSteps: params.manualGridMutedSteps ?? [],
      manualGridStepOffsets: params.manualGridStepOffsets ?? []
    },
    nextTuning
  );
  updateNParams({
    gridTuning: nextTuning,
    gridMode: resolvedGridMode,
    gridStates: newGridStates,
    manualGridMutedSteps: nextMutes,
    manualGridStepOffsets: nextOffsets
  });
  keyboardWindowOffsetRef.current = 0;
  if (params.lockCursorToGrid) {
    commitResonanceCursorY(currentCursorY, { syncHud: false, refreshKeyboardWindow: true });
  } else {
    setKeyboardWindowStamp((stamp) => stamp + 1);
  }
}
function pEe(/** @type {Pick<Xen.LiveParams, 'gridTuning' | 'gridBase' | 'manualGridMutedSteps' | 'manualGridStepOffsets'>} */ gridParams) {
  return $Se({
    gridTuning: gridParams.gridTuning,
    gridBase: gridParams.gridBase,
    manualGridMutedSteps: gridParams.manualGridMutedSteps ?? [],
    manualGridStepOffsets: gridParams.manualGridStepOffsets ?? []
  });
}
function hEe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs' | 'updateNParams'>} */ {
  nexusParamsRef,
  nexusRefs,
  updateNParams,
  commitResonanceCursorY,
  keyboardWindowOffsetRef,
  setKeyboardWindowStamp
}) {
  return {
    shiftGridOffsets: (/** @type {number} */ cents) => {
      const params = nexusParamsRef.current;
      updateNParams({
        manualGridStepOffsets: __xenShiftGridOffsets(params.gridTuning, params.manualGridStepOffsets, cents)
      });
      if (params.lockCursorToGrid) {
        commitResonanceCursorY(nexusRefs.current.cursorY, { syncHud: false });
      }
    },
    toggleManualGridStepMute: (/** @type {number} */ step) => {
      uEe({
        params: nexusParamsRef.current,
        step,
        updateNParams,
        commitResonanceCursorY,
        currentCursorY: nexusRefs.current.cursorY
      });
    },
    setManualGridStepOffset: (/** @type {number} */ step, /** @type {number} */ offsetValue) => {
      dEe({
        params: nexusParamsRef.current,
        step,
        offsetValue,
        updateNParams,
        commitResonanceCursorY,
        currentCursorY: nexusRefs.current.cursorY
      });
    },
    changeGridTuning: (/** @type {string} */ nextTuning) => {
      mEe({
        params: nexusParamsRef.current,
        nextTuning,
        updateNParams,
        keyboardWindowOffsetRef,
        commitResonanceCursorY,
        setKeyboardWindowStamp,
        currentCursorY: nexusRefs.current.cursorY
      });
    },
    getVisibleGridLines: () =>
      __xenGridMuted(nexusParamsRef.current)
        ? __xenEmptyGrid
        : pEe({
            gridTuning: nexusParamsRef.current.gridTuning,
            gridBase: nexusParamsRef.current.gridBase,
            manualGridMutedSteps: nexusParamsRef.current.manualGridMutedSteps,
            manualGridStepOffsets: nexusParamsRef.current.manualGridStepOffsets
          })
  };
}
function fEe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs' | 'updateNParams'>} */ {
  particleSystem,
  audioCtx,
  audioCtxRef,
  nexusParamsRef,
  nexusRefs,
  updateNParams,
  playNexusAgentTone
}) {
  const activeParticleNodes = lw(particleSystem);
  const pingAgent = (agentIndex) => {
    const agent = nexusRefs.current.agents[agentIndex];
    const ctx = audioCtxRef.current ?? audioCtx;
    if (!agent || !ctx) return;
    const params = nexusParamsRef.current;
    const baseFreqHz = Qa(nexusRefs.current.cursorY);
    const pitch = particlePitch(baseFreqHz, agent.ratio);
    playNexusAgentTone(
      pitch.playbackFreq,
      params.particleVolume * (params.agentVolumes[agentIndex] ?? 1) * 0.72,
      params.echoOn && nexusRefs.current.delayNode ? nexusRefs.current.delayNode : undefined,
      undefined,
      undefined,
      { x: agent.x, y: agent.y },
      "particle",
      baseFreqHz,
      { agentIndex }
    );
  };
  return {
    activeParticleNodes,
    toggleNexusAgent: (agentIndex, options) => {
      const nextEnabled = [...nexusParamsRef.current.agentEnabled];
      const wasEnabled = !!nextEnabled[agentIndex];
      nextEnabled[agentIndex] = !nextEnabled[agentIndex];
      const agent = nexusRefs.current.agents[agentIndex];
      if (agent) {
        agent.lastHit = nextEnabled[agentIndex] ? 0 : Number.POSITIVE_INFINITY;
        agent.lastHitAudioTimeSec = undefined;
      }
      updateNParams({ agentEnabled: nextEnabled });
      if (options?.pingOnEnable && !wasEnabled && nextEnabled[agentIndex]) {
        pingAgent(agentIndex);
      }
    },
    setAllNexusAgents: (enabled) => {
      const next = nexusParamsRef.current.agentEnabled.map(() => !!enabled);
      nexusRefs.current.agents.forEach((/** @type {Xen.LiveAgent} */ agent, index) => {
        if (index >= next.length) return;
        agent.lastHit = next[index] ? 0 : Number.POSITIVE_INFINITY;
        agent.lastHitAudioTimeSec = undefined;
      });
      updateNParams({ agentEnabled: next });
    },
    setNexusAgentVolume: (agentIndex, volume) => {
      const nextVolumes = [...nexusParamsRef.current.agentVolumes];
      nextVolumes[agentIndex] = volume;
      updateNParams({ agentVolumes: nextVolumes });
    }
  };
}
function gEe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs' | 'updateNParams'>} */ {
  nexusParamsRef,
  nexusRefs,
  updateNParams,
  commitResonanceCursorY
}) {
  const setParticleSystem = (/** @type {string} */ nextSystem) => {
    const { nodes, nexusPatch } = ike(nextSystem, nexusParamsRef.current.churchMode);
    const centerX = vr * 0.5;
    const centerY = ir * 0.5;
    nexusRefs.current.agents = nodes.map((node, index) => ({
      x: centerX + Math.cos((Math.PI * 2 * index) / nodes.length) * (120 + Math.random() * 90),
      y: centerY + Math.sin((Math.PI * 2 * index) / nodes.length) * (120 + Math.random() * 90),
      vx: (Math.random() - 0.5) * 50,
      vy: (Math.random() - 0.5) * 50,
      ratio: node.ratio,
      label: node.label,
      phase: Math.random() * Math.PI * 2,
      lastHit: 0,
      lastHitAudioTimeSec: 0,
      lastHitGain: 1,
      lastHitX: centerX,
      lastHitY: centerY,
      history: []
    }));
    const currentParams = nexusParamsRef.current;
    updateNParams({
      ...nexusPatch,
      quantizeOn: currentParams.quantizeOn,
      quantizeBpm: currentParams.quantizeBpm
    });
  };
  return {
    setParticleSystem,
    cycleParticleSystem: (direction = 1) => {
      const systems = ["ji", "12edo", "bp"];
      const currentSystem = nexusParamsRef.current.particleSystem;
      const nextIndex = (systems.indexOf(currentSystem) + direction + systems.length) % systems.length;
      setParticleSystem(systems[nextIndex]);
    },
    setChurchMode: (churchMode) => {
      const { nextEnabled, nexusPatch } = ske(nexusParamsRef.current.particleSystem, churchMode);
      nexusRefs.current.agents.forEach((/** @type {Xen.LiveAgent} */ agent, index) => {
        if (index >= nextEnabled.length) return;
        agent.lastHit = nextEnabled[index] ? 0 : Number.POSITIVE_INFINITY;
        agent.lastHitAudioTimeSec = undefined;
      });
      updateNParams(nexusPatch);
    },
    setGridMode: (/** @type {string} */ gridMode) => {
      const { nexusPatch } = lke(nexusParamsRef.current.gridTuning, gridMode);
      updateNParams(nexusPatch);
      if (nexusParamsRef.current.lockCursorToGrid) {
        commitResonanceCursorY(nexusRefs.current.cursorY, { syncHud: false });
      }
    }
  };
}
const bEe = new WeakMap(),
  yEe = new WeakMap();
function o7(generationMap, /** @type {Xen.Ref<Xen.LiveParams>} */ ownerRef) {
  const generation = (generationMap.get(ownerRef) ?? 0) + 1;
  generationMap.set(ownerRef, generation);
  return { generation, isCurrent: () => generationMap.get(ownerRef) === generation };
}
async function SEe(options) {
  const token = o7(bEe, options.waveSoundRuntimeRef),
    context = await options.initAudio();
  if (!context || !token.isCurrent()) return;
  __XenP36SamplePreviewOwner.stop(context);
  if (options.selectionId?.startsWith("nodal:")) {
    // Preview owns a note, NOT the live lane's instrument selection.
    try {
      await __XenNodalSurfaces.preview(
        "wave",
        options.selectionId,
        {
          frequency: 220,
          gain: Math.max(options.waveSoundRuntimeRef.current.volume, 0.22),
          isCurrent: token.isCurrent
        },
        context
      );
    } catch (error) {
      console.warn("Nodal wave preview unavailable", error);
    }
    return;
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(options.selectionId)
  ) {
    __XenSynthRegistry.warm("wave", options.selectionId);
  } else {
    const source = $w(options.selectionId);
    if (source.kind === "sample" && (!(await bw(source.sampleId, context)) || !token.isCurrent()))
      return;
  }
  // Wave preview provides a one-shot override. Never temporarily edit live
  // preset, enabled flag, overtone parameters, or ongoing arp queues.
  options.playWaveStartSound(220, false, {
    waveStarterPresetOverride: options.selectionId,
    waveStarterPreview: true,
    waveStarterPreviewDurationSec: options.previewDurationSec
  });
}
async function vEe(/** @type {Xen.Props<'nexusParamsRef'>} */ options) {
  const token = o7(yEe, options.nexusParamsRef),
    context = await options.initAudio();
  if (!context || !token.isCurrent()) return;
  __XenP36SamplePreviewOwner.stop(context);
  if (options.selectionId?.startsWith("nodal:")) {
    try {
      await __XenNodalSurfaces.preview(
        "particle",
        options.selectionId,
        { frequency: 330, gain: 0.16, isCurrent: token.isCurrent },
        context
      );
    } catch (error) {
      console.warn("Nodal particle preview unavailable", error);
    }
    return;
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(options.selectionId)
  ) {
    __XenSynthRegistry.warm("particle", options.selectionId);
  } else {
    const source = particleSound(options.selectionId);
    if (source.kind === "sample" && (!(await bw(source.sampleId, context)) || !token.isCurrent()))
      return;
  }
  const gain = Math.min(
    0.24,
    Math.max(0.08, Math.max(options.nexusParamsRef.current.particleVolume, 0.12))
  );
  options.playNexusAgentTone(
    330,
    gain,
    undefined,
    undefined,
    options.selectionId,
    { x: options.gameWidth * 0.5, y: options.gameHeight * 0.45 },
    "preview",
    undefined,
    { previewDurationSec: options.previewDurationSec }
  );
}
function AEe(/** @type {Xen.Props<'nexusParamsRef'>} */ {
  initAudio,
  waveSoundRuntimeRef,
  nexusParamsRef,
  waveOvertoneArpQueueRef,
  playWaveStartSound,
  playNexusAgentTone,
  gameWidth,
  gameHeight
}) {
  return {
    previewWavePresetSelection: async (selectionId, opts) =>
      SEe({
        initAudio,
        waveSoundRuntimeRef,
        nexusParamsRef,
        waveOvertoneArpQueueRef,
        playWaveStartSound,
        selectionId,
        previewDurationSec: opts?.lengthSec
      }),
    previewParticlePresetSelectionAction: async (selectionId, opts) =>
      vEe({
        initAudio,
        nexusParamsRef,
        playNexusAgentTone,
        selectionId,
        gameWidth,
        gameHeight,
        previewDurationSec: opts?.lengthSec
      })
  };
}
function xEe({
  ensureAudioReady,
  residentAddFrequencyHz,
  customResidentSoundPreset,
  customResidentElasticPitch,
  installationFieldConfigRef,
  playNexusAgentTone
}) {
  return {
    previewPendingCustomResident: async () => {
      if (!(await ensureAudioReady())) return;
      const spec = Tj(customResidentSoundPreset, { elasticPitch: customResidentElasticPitch });
      playNexusAgentTone(
        residentAddFrequencyHz * spec.collision.freqMul,
        jP(installationFieldConfigRef.current, 0.16, spec.collision.ampMul),
        undefined,
        undefined,
        spec.collision.preset,
        undefined,
        "resident"
      );
    }
  };
}
const MEe = [],
  wk = () => {
    const e = Gd(750);
    return O0(e).pressureBias;
  },
  wEe = () => fY(Gd(750));
// The rhythm owner suspends its scratchpad autosave while a session suggestion
// borrows its selectors. Saved Drum/Bass libraries are never captured or undone.
let __f351PreviewActive = false;
function __f351BeginPreview() {
  if (__f351PreviewActive) throw Error("A rhythm preview is already active.");
  const copy = (value) => (value == null ? null : JSON.parse(JSON.stringify(value))),
    machine = __mlSharedDrumMachine;
  const before = {
    bass: copy(__f351BassDraft),
    edit: copy(machine.liveEdit),
    past: machine.historyPast.map(copy),
    future: machine.historyFuture.map(copy)
  };
  __f351PreviewActive = true;
  return {
    restore() {
      __f351BassDraft = copy(before.bass);
      kce();
      machine.setLiveEdit(copy(before.edit), true, false);
      machine.historyPast = before.past.map(copy);
      machine.historyFuture = before.future.map(copy);
      machine.editGesture = null;
    },
    finish() {
      __f351PreviewActive = false;
      __f351SaveDraft("bass", __f351BassDraft);
      __f351SaveDraft(
        "drum",
        machine.liveEdit && machine.snapshot
          ? { source: __f351DrumSource(machine.snapshot), edit: copy(machine.liveEdit) }
          : null
      );
      const params = __XenMainRoomSessionBridge.capture().nParamsUI;
      __f350PersistRhythm(/** @type {Xen.LiveParams} */ (params));
      K2e(/** @type {Xen.LiveParams} */ (params));
    }
  };
}

/* BOUNCE-FIX-01: offline bass renders (Bounce, Multitrack, stems) pass their own bassDestination and have no live final mix bus.
   Tech-debt wave 1 made ensureFinalMixBus unconditional ("Bounce failed: e.ensureFinalMixBus is not a function"). */
function __xenBassPrimaryBus(e, ctx) {
  return typeof e.ensureFinalMixBus === "function" ? e.ensureFinalMixBus(ctx) : null;
}
