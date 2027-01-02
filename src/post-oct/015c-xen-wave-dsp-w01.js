/* XenSonar Wave Editor W01: deterministic offline DSP. No live-audio hooks. */
(function installWaveDSP(/** @type {any} */ global) {
  "use strict";
  function makeRegistry() {
    const p = (/** @type {string} */ label, /** @type {string} */ unit, /** @type {number} */ min, /** @type {number} */ max, /** @type {number} */ value, /** @type {(number | null)=} */ neutral, /** @type {boolean=} */ log) => ({
      type: "number",
      label,
      unit,
      min,
      max,
      default: value,
      neutral: neutral === undefined ? null : neutral,
      log: !!log,
      scale: log ? "log" : "linear",
      automateAllowed: true,
      smoothingMs: 5
    });
    const frequency = () => p("Frequency", "Hz", 20, 20000, 1000, null, true);
    const q = () => p("Resonance Q", "", 0.1, 30, 0.70710678118);
    const wet = (/** @type {number} */ value) => p("Wet Mix", "", 0, 1, value, 0);
    const rate = () => p("LFO Rate", "Hz", 0.01, 20, 0.5, null, true);
    const slope = () =>
      Object.assign(p("Slope", "", 0, 3, 0, 0), {
        automateAllowed: false,
        step: 1,
        options: ["12 dB/oct", "24 dB/oct", "36 dB/oct", "48 dB/oct"]
      });
    const effect = (/** @type {string} */ label, /** @type {string} */ category, params, /** @type {string} */ description) => ({
      label,
      category,
      params,
      description,
      version: 1,
      available: true
    });
    return {
      gain: effect(
        "Gain",
        "Gain & Dynamics",
        { gainDb: p("Gain", "dB", -96, 36, 0, 0) },
        "Level automation in dB; 0 dB is bit-identical."
      ),
      fadeIn: effect(
        "Fade In",
        "Gain & Dynamics",
        { curve: p("Curve Exponent", "", 0.1, 8, 1) },
        "Selection from zero up to the original level."
      ),
      fadeOut: effect(
        "Fade Out",
        "Gain & Dynamics",
        { curve: p("Curve Exponent", "", 0.1, 8, 1) },
        "Selection from the original level down to zero."
      ),
      lowpass: effect(
        "Low-Pass Filter",
        "Filter & EQ",
        { frequency: frequency(), q: q(), slope: slope() },
        "RBJ low-pass with selectable slope (12/24/36/48 dB/oct, Butterworth-cascaded)."
      ),
      highpass: effect(
        "High-Pass Filter",
        "Filter & EQ",
        { frequency: frequency(), q: q(), slope: slope() },
        "RBJ high-pass with selectable slope (12/24/36/48 dB/oct, Butterworth-cascaded)."
      ),
      bandpass: effect(
        "Band-Pass Filter",
        "Filter & EQ",
        { frequency: frequency(), q: q() },
        "Band-pass with constant peak level."
      ),
      notch: effect(
        "Notch Filter",
        "Filter & EQ",
        { frequency: frequency(), q: q() },
        "Two-pole band-stop."
      ),
      peaking: effect(
        "Parametric EQ",
        "Filter & EQ",
        { frequency: frequency(), q: q(), gainDb: p("Band Gain", "dB", -36, 36, 0, 0) },
        "Parametric bell band; 0 dB is bit-identical."
      ),
      lowshelf: effect(
        "Low Shelf",
        "Filter & EQ",
        { frequency: frequency(), q: q(), gainDb: p("Band Gain", "dB", -36, 36, 0, 0) },
        "Low shelf; Q controls the transition."
      ),
      highshelf: effect(
        "High Shelf",
        "Filter & EQ",
        { frequency: frequency(), q: q(), gainDb: p("Band Gain", "dB", -36, 36, 0, 0) },
        "High shelf; Q controls the transition."
      ),
      compressor: effect(
        "Compressor",
        "Gain & Dynamics",
        {
          thresholdDb: p("Threshold", "dB", -72, 0, -18),
          ratio: p("Ratio", ":1", 1, 30, 4, 1),
          kneeDb: p("Knee", "dB", 0, 24, 6),
          attackMs: p("Attack", "ms", 0.1, 200, 10, null, true),
          releaseMs: p("Release", "ms", 5, 3000, 150, null, true),
          makeupDb: p("Makeup Gain", "dB", -24, 24, 0, 0),
          sidechainHpHz: Object.assign(p("Sidechain HPF", "Hz", 20, 500, 20, 20, true), {
            automateAllowed: false
          }),
          rmsBlend: p("Peak ↔ RMS", "", 0, 1, 0, 0),
          wet: wet(1)
        },
        "Stereo-linked peak/RMS compressor with soft knee, sidechain high-pass and parallel mix."
      ),
      limiter: effect(
        "Lookahead-Limiter",
        "Gain & Dynamics",
        {
          ceilingDb: p("Ceiling", "dB", -24, 0, -1),
          releaseMs: p("Release", "ms", 5, 2000, 80, null, true),
          lookaheadMs: Object.assign(p("Lookahead", "ms", 0, 20, 3), { automateAllowed: false }),
          truePeak: Object.assign(p("True Peak (4×)", "", 0, 1, 1), {
            automateAllowed: false,
            step: 1,
            options: ["Sample Peak", "True Peak (4×)"]
          })
        },
        "Stereo-linked lookahead limiter with a soft attack ramp and 4× true-peak detection without time shift."
      ),
      gate: effect(
        "Gate / Expander",
        "Gain & Dynamics",
        {
          thresholdDb: p("Threshold", "dB", -96, -3, -45),
          hysteresisDb: p("Hysteresis", "dB", 0, 24, 4, 0),
          holdMs: p("Hold", "ms", 0, 1000, 25, 0),
          rangeDb: p("Range / Floor", "dB", -96, -6, -96),
          ratio: p("Expansion Ratio", ":1", 1, 20, 4, 1),
          attackMs: p("Attack", "ms", 0.1, 200, 2, null, true),
          releaseMs: p("Release", "ms", 5, 3000, 120, null, true),
          sidechainHpHz: Object.assign(p("Sidechain HPF", "Hz", 20, 500, 20, 20, true), {
            automateAllowed: false
          })
        },
        "Stereo-linked gate/expander with hold, hysteresis, range floor and sidechain high-pass."
      ),
      delay: effect(
        "Delay / Echo",
        "Delay & Space",
        {
          delayMs: p("Delay Time", "ms", 1, 2000, 250, null, true),
          feedback: p("Feedback", "", -0.95, 0.95, 0.35),
          pingPong: p("Ping-Pong", "", 0, 1, 0, 0),
          toneHz: p("Feedback High-Cut", "Hz", 500, 20000, 12000, null, true),
          lowCutHz: p("Feedback Low-Cut", "Hz", 20, 1000, 60, null, true),
          stereoSpread: p("Stereo Offset", "", -0.5, 0.5, 0, 0),
          wet: wet(0.3)
        },
        "Cubically interpolated stereo/ping-pong delay with feedback filter and explicit tail handling."
      ),
      reverb: effect(
        "Reverb",
        "Delay & Space",
        {
          roomSize: p("Room Size", "", 0, 1, 0.65),
          damping: p("High-Frequency Damping", "", 0, 0.95, 0.45),
          preDelayMs: Object.assign(p("Pre-Delay", "ms", 0, 250, 12, 0), {
            automateAllowed: false
          }),
          lowCutHz: Object.assign(p("Low-Cut", "Hz", 20, 600, 80, null, true), {
            automateAllowed: false
          }),
          modulation: p("Modulation", "", 0, 1, 0.25, 0),
          width: p("Stereo Width", "", 0, 1.5, 1, 1),
          wet: wet(0.25)
        },
        "8-line modulated Hadamard FDN reverb with input diffusion, pre-delay, low cut and stereo width."
      ),
      phaser: effect(
        "Phaser",
        "Modulation",
        {
          stages: Object.assign(p("Stages", "", 0, 4, 2), {
            automateAllowed: false,
            step: 1,
            options: ["2 stages", "4 stages", "6 stages", "8 stages", "12 stages"]
          }),
          centerHz: p("Center Freq", "Hz", 80, 4000, 700, null, true),
          rateHz: rate(),
          depth: p("Modulation Depth", "", 0, 1, 0.65),
          feedback: p("Feedback", "", -0.9, 0.9, 0.25),
          stereoPhase: p("Stereo Phase", "°", 0, 180, 90, 0),
          wet: wet(0.5)
        },
        "Selectable 2–12 all-pass stages with center frequency, stereo phase offset and gentle feedback saturation."
      ),
      flanger: effect(
        "Flanger",
        "Modulation",
        {
          rateHz: rate(),
          depthMs: p("Modulation Depth", "ms", 0, 8, 2),
          delayMs: p("Base Delay", "ms", 0.2, 15, 3),
          feedback: p("Feedback", "", -0.9, 0.9, 0.4),
          wet: wet(0.5)
        },
        "Cubically interpolated modulated delay with stereo LFO offset and feedback high-pass."
      ),
      chorus: effect(
        "Chorus",
        "Modulation",
        {
          rateHz: rate(),
          depthMs: p("Modulation Depth", "ms", 0, 15, 5),
          delayMs: p("Base Delay", "ms", 5, 40, 18),
          feedback: p("Feedback", "", -0.7, 0.7, 0.1),
          wet: wet(0.35)
        },
        "Four phase-shifted, cubically interpolated voices per channel with soft stereo width."
      ),
      tremolo: effect(
        "Tremolo",
        "Modulation",
        {
          rateHz: rate(),
          depth: p("Modulation Depth", "", 0, 1, 0.5, 0),
          shape: p("LFO Shape (Sine ↔ Tri ↔ Chop)", "", 0, 1, 0, 0),
          stereoPhase: p("Stereo Phase", "°", 0, 180, 0, 0)
        },
        "Amplitude modulation with a continuous LFO shape (sine ↔ triangle ↔ chop) and stereo phase offset."
      ),
      pan: effect(
        "Stereo-Balance",
        "Stereo & Channels",
        { pan: p("Balance", "", -1, 1, 0, 0) },
        "The center is unchanged; left/right attenuates the opposite channel. Mono stays mono."
      ),
      width: effect(
        "Stereo Width",
        "Stereo & Channels",
        { width: p("Stereo Width", "", 0, 3, 1, 1) },
        "Mid stays constant, side is scaled; 1 is bit-identical. Mono stays mono."
      ),
      distortion: effect(
        "Saturation / Distortion",
        "Gain & Dynamics",
        {
          mode: Object.assign(p("Character", "", 0, 2, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Soft (Clean)", "Tape (Warm)", "Tube (Asymmetric)"]
          }),
          driveDb: p("Drive", "dB", 0, 36, 0, 0),
          tone: p("Tone", "", 0, 1, 0.8),
          wet: wet(0.5)
        },
        "4× windowed-sinc oversampled saturation with soft, tape and tube character, tone filter and DC blocker."
      ),
      overdrive: effect(
        "Overdrive · Soft Diode",
        "Distortion & Amp",
        {
          driveDb: p("Drive", "dB", 0, 40, 14, 0),
          tone: p("Tone", "", 0, 1, 0.5),
          outputDb: p("Output", "dB", -24, 12, 0, 0),
          wet: wet(1)
        },
        "Frequency-shaped asymmetric soft clip: warm, touch-sensitive, 4× oversampling plus FIR filtering on the way back."
      ),
      hardDistortion: effect(
        "Distortion · Hard Clip",
        "Distortion & Amp",
        {
          driveDb: p("Drive", "dB", 0, 42, 19, 0),
          tone: p("Tone", "", 0, 1, 0.6),
          outputDb: p("Output", "dB", -24, 12, -3, 0),
          wet: wet(1)
        },
        "Asymmetric hard clipping with a dense overtone structure, pre/post filter and 8× anti-aliasing."
      ),
      fuzz: effect(
        "Fuzz · Dynamic Bias",
        "Distortion & Amp",
        {
          driveDb: p("Drive", "dB", 0, 42, 24, 0),
          tone: p("Tone", "", 0, 1, 0.65),
          gate: p("Gate", "", 0, 1, 0.16, 0),
          outputDb: p("Output", "dB", -24, 12, -3, 0),
          wet: wet(1)
        },
        "Dynamic operating point, high-gain clipping and an adjustable gate: rough transistor fuzz character."
      ),
      ampCrunch: effect(
        "Amp Crunch · Cascaded",
        "Distortion & Amp",
        {
          driveDb: p("Drive", "dB", 0, 42, 16, 0),
          tone: p("Tone", "", 0, 1, 0.5),
          bias: p("Bias", "", -1, 1, 0.22, 0),
          outputDb: p("Output", "dB", -24, 12, -1, 0),
          wet: wet(1)
        },
        "Cascaded asymmetric saturation stages, input high-pass and output tone filter, with 4× anti-aliasing."
      ),
      /* FX-PALETTE-01 (from the Live Room's Collective Memory and Schwarmdeuter, rebuilt as offline DSP; see docs/REVIEW_LIVE_FX_2026-11-25.md) */
      tuningResonator: effect(
        "Tuning Resonator · Harmonic Memory",
        "Resonance & Material",
        {
          memorySec: p("Memory (ring time)", "s", 0.05, 12, 1.6, null, true),
          set: Object.assign(p("Pitch set", "", 0, 5, 2), {
            automateAllowed: false,
            step: 1,
            options: [
              "Harmonics",
              "JI 5-limit",
              "JI 7-limit",
              "EDO",
              "Bohlen–Pierce",
              "Live Room grid"
            ]
          }),
          edo: Object.assign(p("EDO steps (set 3)", "", 5, 72, 31), {
            automateAllowed: false,
            step: 1
          }),
          rootHz: Object.assign(p("Root (0 = from the audio)", "Hz", 0, 2000, 0, null, false), {
            automateAllowed: false
          }),
          lowHz: Object.assign(p("Lowest resonance", "Hz", 30, 2000, 60, null, true), {
            automateAllowed: false
          }),
          highHz: Object.assign(p("Highest resonance", "Hz", 400, 16000, 5000, null, true), {
            automateAllowed: false
          }),
          excite: p("Excite (saturation)", "", 0, 1, 0.2),
          spreadCents: Object.assign(p("Stereo detune", "ct", 0, 40, 7), {
            automateAllowed: false
          }),
          wet: wet(0.45)
        },
        'A bank of resonators on a pitch set: the harmonics or a just / EDO / Bohlen–Pierce scale over a root that is found in the audio itself ("harmonic memory") or typed. Memory = how long each tone rings. The resonance is level-matched to the input; Excite drives it.'
      ),
      materialResonator: effect(
        "Material Resonator · Swarm Materials",
        "Resonance & Material",
        {
          material: Object.assign(p("Material", "", 0, 5, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Glass", "Metal", "Resin", "Fungus", "Dust", "Plasma"]
          }),
          crystal: p("Crystal (resonance)", "", 0, 1, 0.5),
          fracture: p("Fracture (cracks on attacks)", "", 0, 1, 0.5),
          weave: p("Weave (stereo braid echo)", "", 0, 1, 0.4),
          undercurrent: p("Undercurrent (low bed)", "", 0, 1, 0.5),
          follow: p("Follow the audio", "", 0, 1, 0.7),
          wet: wet(0.55)
        },
        "Four material voices from the Swarm Interpreter – resonance (resin), cracks (fracture), a crossed stereo echo (braid) and a low undercurrent – shaped by six material profiles and steered by the loudness, attacks and brightness of the audio itself."
      ),
      wavefolder: effect(
        "Wavefolder · Spiral Fold",
        "Distortion & Amp",
        {
          driveDb: p("Fold drive", "dB", 0, 36, 12, 0),
          shape: p("Shape sine ↔ triangle", "", 0, 1, 0.3),
          symmetry: p("Symmetry (even harmonics)", "", -1, 1, 0, 0),
          tone: p("Tone", "", 0, 1, 0.75),
          wet: wet(1)
        },
        "4× windowed-sinc oversampled wavefolder with post tone filter and DC blocker: instead of clipping, the wave folds back with a bell-like, metallic sound."
      ),
      /* WAVE-REPAIR-01: restoration, enhancement and character effects (DSP in 015c-xen-wave-repair-w01.js, same worker) */
      declick: effect(
        "De-Click / De-Crackle",
        "Restoration & Repair",
        {
          sensitivity: Object.assign(p("Sensitivity", "", 0, 1, 0.5), { automateAllowed: false }),
          maxClickMs: Object.assign(p("Longest click", "ms", 0.1, 15, 2.5, null, true), {
            automateAllowed: false
          }),
          output: Object.assign(p("Output (listen)", "", 0, 1, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Repaired", "Clicks only"]
          })
        },
        'Finds clicks, pops and vinyl crackle as outliers of a linear-prediction model and rebuilds the damaged samples from both sides (AR interpolation). Higher sensitivity finds quieter clicks; very sharp drum attacks may count as clicks at the top end. Output "Clicks only" plays what would be taken out.'
      ),
      declip: effect(
        "De-Clip",
        "Restoration & Repair",
        {
          clipLevel: Object.assign(p("Clip level (0 = auto)", "", 0, 1, 0), {
            automateAllowed: false
          }),
          outputDb: Object.assign(p("Output gain", "dB", -24, 0, -3, 0), { automateAllowed: false })
        },
        "Rebuilds flattened (clipped) peaks: every run of samples stuck at the clip level is redrawn as the arc the waveform had, from the slopes and a prediction model on both sides. The rebuilt peaks rise above the old ceiling, so the output is lowered (default −3 dB)."
      ),
      denoise: effect(
        "Noise Reduction · Spectral",
        "Restoration & Repair",
        {
          reductionDb: p("Reduction", "dB", 0, 48, 12, 0),
          sensitivityDb: p("Threshold over noise", "dB", -12, 24, 4),
          smoothing: Object.assign(p("Smoothing (less musical noise)", "", 0, 1, 0.5), {
            automateAllowed: false
          }),
          profile: Object.assign(p("Noise profile", "", 0, 1, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Auto", "Learned"]
          }),
          output: Object.assign(p("Output (listen)", "", 0, 1, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Clean", "Noise only"]
          })
        },
        'Hiss, hum beds, room and fan noise: a spectral Wiener filter (decision-directed, with smoothing against "musical noise") lowers every frequency where the audio is not clearly above the noise profile. Best: select a pure-noise moment, press "Learn Noise Profile", choose Noise profile "Learned". Reduction = how far noise may be pulled down.'
      ),
      dehum: effect(
        "De-Hum · 50/60 Hz",
        "Restoration & Repair",
        {
          baseHz: Object.assign(p("Hum frequency (0 = auto)", "Hz", 0, 400, 0), {
            automateAllowed: false
          }),
          harmonics: Object.assign(p("Harmonics", "", 1, 40, 10), {
            automateAllowed: false,
            step: 1
          }),
          widthHz: Object.assign(p("Notch width", "Hz", 0.3, 20, 2, null, true), {
            automateAllowed: false
          }),
          wet: wet(1)
        },
        "Mains hum and buzz: narrow notches on the hum fundamental and its harmonics. Auto finds 50 or 60 Hz (and the exact drift) in the audio itself."
      ),
      deess: effect(
        "De-Esser",
        "Restoration & Repair",
        {
          frequency: p("Sibilance freq", "Hz", 2000, 12000, 5500, null, true),
          bandwidthQ: p("Detector focus (Q)", "", 0.5, 8, 1.0),
          thresholdDb: p("Threshold", "dB", -60, 0, -30),
          rangeDb: p("Max reduction", "dB", 0, 24, 8, 0),
          lookaheadMs: Object.assign(p("Lookahead", "ms", 0, 10, 2, 0), { automateAllowed: false }),
          output: Object.assign(p("Output (listen)", "", 0, 2, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["De-Essed", "Listen Sibilance", "Listen Removed"]
          })
        },
        'Tames sharp S, Sh and T sounds: focused bandpass detector with zero-latency lookahead and dynamic high-shelf reduction (stereo linked). Output "Listen Sibilance" auditions the detector band; "Listen Removed" auditions the delta.'
      ),
      exciter: effect(
        "Harmonic Exciter",
        "Enhance & Shape",
        {
          frequency: p("Excite from", "Hz", 800, 16000, 3000, null, true),
          driveDb: p("Drive", "dB", 0, 30, 12),
          even: p("Character odd ↔ even", "", 0, 1, 0.4),
          amount: p("Amount", "", 0, 1, 0.3, 0),
          output: Object.assign(p("Output (listen)", "", 0, 1, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Mixed", "Wet only (harmonics)"]
          })
        },
        'Adds fresh high overtones (air, presence, clarity) with 4× windowed-sinc oversampling to suppress aliasing; "Wet only" auditions the generated harmonics alone.'
      ),
      bassEnhancer: effect(
        "Bass Enhancer · Psychoacoustic",
        "Enhance & Shape",
        {
          frequency: Object.assign(p("Bass below", "Hz", 30, 250, 90, null, true), {
            automateAllowed: false
          }),
          character: p("Harmonic 2nd ↔ 3rd", "", 0, 1, 0.4),
          amount: p("Amount", "", 0, 1, 0.35, 0),
          output: Object.assign(p("Output (listen)", "", 0, 1, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Mixed", "Wet only (harmonics)"]
          })
        },
        'Makes low bass audible on small speakers: 4×-oversampled 2nd and 3rd harmonics of the bass (level-following); "Wet only" auditions the generated harmonics alone.'
      ),
      transientShaper: effect(
        "Transient Shaper",
        "Enhance & Shape",
        {
          attackDb: p("Attack", "dB", -24, 24, 6, 0),
          sustainDb: p("Sustain", "dB", -24, 24, 0, 0),
          attackMs: p("Attack window", "ms", 2, 100, 18, null, true),
          releaseMs: p("Sustain release", "ms", 40, 1000, 320, null, true),
          detectorHpHz: Object.assign(p("Detector HPF", "Hz", 20, 1000, 20, 20, true), {
            automateAllowed: false
          })
        },
        "Punch or softness independent of level with adjustable detector windows and a sidechain highpass to stop subbass from false-triggering attacks. Stereo linked."
      ),
      multibandCompressor: effect(
        "Multiband Compressor · 3 bands",
        "Enhance & Shape",
        {
          lowFreq: Object.assign(p("Low / mid split", "Hz", 40, 1000, 200, null, true), {
            automateAllowed: false
          }),
          highFreq: Object.assign(p("Mid / high split", "Hz", 1000, 16000, 3500, null, true), {
            automateAllowed: false
          }),
          lowThresholdDb: p("Low threshold", "dB", -60, 0, -20),
          lowRatio: p("Low ratio", ":1", 1, 20, 3, 1),
          lowAttackMs: p("Low attack", "ms", 0.1, 200, 15, null, true),
          lowReleaseMs: p("Low release", "ms", 5, 2000, 180, null, true),
          lowGainDb: p("Low gain", "dB", -24, 24, 0, 0),
          lowBypass: Object.assign(p("Low bypass", "", 0, 1, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Active", "Bypass"]
          }),
          midThresholdDb: p("Mid threshold", "dB", -60, 0, -20),
          midRatio: p("Mid ratio", ":1", 1, 20, 3, 1),
          midAttackMs: p("Mid attack", "ms", 0.1, 200, 10, null, true),
          midReleaseMs: p("Mid release", "ms", 5, 2000, 150, null, true),
          midGainDb: p("Mid gain", "dB", -24, 24, 0, 0),
          midBypass: Object.assign(p("Mid bypass", "", 0, 1, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Active", "Bypass"]
          }),
          highThresholdDb: p("High threshold", "dB", -60, 0, -20),
          highRatio: p("High ratio", ":1", 1, 20, 3, 1),
          highAttackMs: p("High attack", "ms", 0.1, 200, 5, null, true),
          highReleaseMs: p("High release", "ms", 5, 2000, 100, null, true),
          highGainDb: p("High gain", "dB", -24, 24, 0, 0),
          highBypass: Object.assign(p("High bypass", "", 0, 1, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["Active", "Bypass"]
          }),
          soloBand: Object.assign(p("Band solo", "", 0, 3, 0, 0), {
            automateAllowed: false,
            step: 1,
            options: ["All bands", "Solo Low", "Solo Mid", "Solo High"]
          }),
          wet: wet(1)
        },
        "Mastering-style 3-band dynamics: Linkwitz–Riley 24 dB/oct crossovers (flat sum), independent Ratio/Attack/Release/Gain/Bypass per band, band solo and phase-aligned parallel mix."
      ),
      bitcrusher: effect(
        "Bitcrusher · Lo-Fi",
        "Character & Modulation",
        {
          bits: p("Bit depth", "bit", 1, 24, 8),
          rateHz: p("Sample rate", "Hz", 200, 48000, 11025, null, true),
          wet: wet(1)
        },
        "Lower bit depth (quantisation grit) and lower sample rate (aliasing, sample-and-hold) for lo-fi and 8-bit colours."
      ),
      ringMod: effect(
        "Ring Modulator",
        "Character & Modulation",
        { frequencyHz: p("Carrier", "Hz", 1, 5000, 220, null, true), wet: wet(0.5) },
        "Multiplies the audio with a sine: sum and difference tones, bell-like and metallic, inharmonic."
      ),
      freqShift: effect(
        "Frequency Shifter",
        "Character & Modulation",
        { shiftHz: p("Shift", "Hz", -2000, 2000, 40, 0), wet: wet(1) },
        "Moves every partial by the same number of Hz (not a pitch shift): small shifts give slow phasing and beating, large shifts make harmonic sounds inharmonic. Hilbert-transform single-sideband."
      ),
      vibrato: effect(
        "Vibrato",
        "Character & Modulation",
        {
          rateHz: p("Rate", "Hz", 0.1, 14, 5.5, null, true),
          depthCents: p("Depth", "ct", 0, 200, 25, 0)
        },
        "Periodic pitch wobble (100 % wet modulated delay, centred, no time shift)."
      ),
      autoPan: effect(
        "Auto-Pan",
        "Stereo & Channels",
        {
          rateHz: rate(),
          depth: p("Depth", "", 0, 1, 0.7, 0),
          shape: p("LFO Shape (Sine ↔ Tri ↔ Chop)", "", 0, 1, 0, 0)
        },
        "Moves the sound between left and right with a continuous LFO shape (Sine ↔ Triangle ↔ Chop, equal power). Stereo only."
      ),
      channelUtility: effect(
        "Channel Utility",
        "Stereo & Channels",
        {
          mode: Object.assign(p("Operation", "", 0, 8, 0), {
            automateAllowed: false,
            step: 1,
            options: [
              "Mono sum (L+R)/2",
              "Swap L ↔ R",
              "Side only (L−R)/2",
              "Invert polarity L",
              "Invert polarity R",
              "Left to both",
              "Right to both",
              "Encode L/R → M/S",
              "Decode M/S → L/R"
            ]
          })
        },
        "Channel operations on the selection: mono sum, swap, side only, polarity per channel, one channel to both, Mid/Side encode and decode (edit M/S with the other effects, then decode). Stereo only."
      ),
      /* FX-NET-01: devices of other rooms as Wave Editor effects (engine 'graph': rendered offline through their own Web Audio / AudioWorklet code) */
      psyLabFx: Object.assign(
        effect(
          "Psy Lab FX · patch chain",
          "Room Devices",
          {
            patch: Object.assign(p("Psy Lab patch", "", 0, 127, 0), {
              automateAllowed: false,
              step: 1,
              optionsFrom: "psylabPatches"
            }),
            crystalOn: Object.assign(p("Crystal pitches", "", 0, 1, 0), {
              automateAllowed: false,
              step: 1,
              options: ["Live Room grid", "Fixed 220 Hz"]
            }),
            wet: wet(1)
          },
          "The effect chain of a Psy Lab patch on this audio: filter, crystal resonators, frequency shifter, spiral echo, space cloud, chaos and drive – the same engine as the Psy Lab room (your own patches included)."
        ),
        { engine: "graph" }
      ),
      spiralFx: Object.assign(
        effect(
          "Spiral · Multitrack bus",
          "Room Devices",
          {
            drive: Object.assign(p("Fold", "", 0, 1, 0.42), { automateAllowed: false }),
            color: Object.assign(p("Color", "", 0, 1, 0.55), { automateAllowed: false }),
            motion: Object.assign(p("Motion", "", 0, 1, 0.58), { automateAllowed: false }),
            feedback: Object.assign(p("Regen", "", 0, 0.9, 0.34), { automateAllowed: false }),
            wet: wet(0.4)
          },
          "The Psychedelic Spiral send bus of the Multitrack on this audio: wavefolder, circling phasers, crossed stereo echo."
        ),
        { engine: "graph" }
      ),
      masterStripFx: Object.assign(
        effect(
          "Master Strip · Glue Tape Air Limit",
          "Room Devices",
          {
            glue: Object.assign(p("Glue", "", 0, 1, 0.35), { automateAllowed: false }),
            tape: Object.assign(p("Tape", "", 0, 1, 0), { automateAllowed: false }),
            air: Object.assign(p("Air", "dB", -6, 9, 0), { automateAllowed: false }),
            ceil: Object.assign(p("Limit ceiling", "dB", -12, -0.1, -1), {
              automateAllowed: false
            }),
            wet: wet(1)
          },
          "The master strip of the Multitrack on this audio: bus compressor, tape saturation, air shelf and a soft limiter that never passes the ceiling."
        ),
        { engine: "graph" }
      ),
      vstPlugin: Object.assign(
        effect(
          "VST3 / LV2 / AU Plug-in",
          "VST3 / LV2 / AU Plug-ins",
          {
            wet: wet(1),
            outputDb: p("Output", "dB", -24, 12, 0, 0),
            tailSec: Object.assign(p("Tail (0 = Auto)", "s", 0, 30, 0, 0), {
              automateAllowed: false,
              step: 0.1
            })
          },
          "Native desktop VST3, LV2 or AudioUnit effect rendered offline with latency compensation, tail capture, and automatable Wet Mix and Output Gain."
        ),
        { engine: "graph", desktopOnly: true }
      )
    };
  }

  /* This function is serialized into the Blob worker. It deliberately closes over nothing. */
  function workerEngine(registry) {
    "use strict";
    const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
    const db = (/** @type {number} */ value) => Math.pow(10, value / 20);
    const TAU = Math.PI * 2;
    const MAX_TAIL_SECONDS = globalThis.__xenDesktopHiRes ? 60 : 20;
    let sampleRate = 48000;
    const repair =
      globalThis.__XenWaveRepairDSP && typeof globalThis.__XenWaveRepairDSP.factory === "function"
        ? globalThis.__XenWaveRepairDSP.factory()
        : null;
    function fail(/** @type {string} */ message) {
      throw new Error(message);
    }
    function selectedIndices(node, count) {
      if (node.channels === "L") return [0];
      if (node.channels === "R") {
        if (count < 2) fail("This mono source has no right channel.");
        return [1];
      }
      return Array.from({ length: count }, (_, i) => i);
    }
    function prepare(node) {
      const spec = registry[node.type];
      if (!spec) fail("Unknown effect: " + node.type);
      const params = {},
        automation = {};
      let rawParams = node.params || {},
        rawAuto = node.automation || {};
      if (node.type === "multibandCompressor") {
        /** Old name and the three band values it stands for. @type {[legacy: string, targets: string[]][]} */
        const aliases = [
          ["ratio", ["lowRatio", "midRatio", "highRatio"]],
          ["attackMs", ["lowAttackMs", "midAttackMs", "highAttackMs"]],
          ["releaseMs", ["lowReleaseMs", "midReleaseMs", "highReleaseMs"]]
        ];
        if (aliases.some(([k]) => rawParams[k] !== undefined)) {
          rawParams = Object.assign({}, rawParams);
          for (const [legacy, targets] of aliases) {
            if (rawParams[legacy] !== undefined) {
              for (const t of targets)
                if (rawParams[t] === undefined) rawParams[t] = rawParams[legacy];
              delete rawParams[legacy];
            }
          }
        }
        if (aliases.some(([k]) => rawAuto[k] !== undefined)) {
          rawAuto = Object.assign({}, rawAuto);
          for (const [legacy, targets] of aliases) {
            if (rawAuto[legacy] !== undefined) {
              for (const t of targets) if (rawAuto[t] === undefined) rawAuto[t] = rawAuto[legacy];
              delete rawAuto[legacy];
            }
          }
        }
      }
      Object.keys(rawParams).forEach((k) => {
        if (!spec.params[k]) fail("Unknown parameter: " + node.type + "." + k);
      });
      Object.keys(rawAuto).forEach((k) => {
        if (!spec.params[k]) fail("Unknown automation lane: " + node.type + "." + k);
      });
      for (const key of Object.keys(spec.params)) {
        const desc = spec.params[key],
          raw = rawParams[key];
        if (raw !== undefined && !Number.isFinite(raw)) fail("Non-finite effect parameter: " + key);
        params[key] = clamp(raw === undefined ? desc.default : raw, desc.min, desc.max);
        const lane = rawAuto[key];
        if (!lane) continue;
        if (!desc.automateAllowed && lane.points && lane.points.length)
          fail("Parameter is fixed for each render: " + key);
        if (!Array.isArray(lane.points)) fail("Automation needs points: " + key);
        if (lane.interpolation && !["linear", "hold"].includes(lane.interpolation))
          fail("Unknown automation interpolation.");
        const sorted = lane.points
          .map((point) => {
            if (
              !Number.isSafeInteger(point.frame) ||
              point.frame < 0 ||
              !Number.isFinite(point.value)
            )
              fail("Invalid automation point: " + key);
            return { frame: point.frame, value: clamp(point.value, desc.min, desc.max) };
          })
          .sort((a, b) => a.frame - b.frame);
        const points = [];
        for (const point of sorted) {
          if (points.length && points[points.length - 1].frame === point.frame)
            points[points.length - 1] = point;
          else points.push(point);
        }
        if (points.length)
          automation[key] = { points, interpolation: lane.interpolation || "linear" };
      }
      return Object.assign({}, node, { params, automation });
    }
    function isConstant(node, /** @type {string} */ key, /** @type {number} */ value) {
      const lane = node.automation[key];
      return lane ? lane.points.every((p) => p.value === value) : node.params[key] === value;
    }
    function neutral(node, count) {
      if (node.enabled === false || node.bypass === true) return true;
      switch (node.type) {
        case "gain":
          return isConstant(node, "gainDb", 0);
        case "peaking":
        case "lowshelf":
        case "highshelf":
          return isConstant(node, "gainDb", 0);
        case "compressor":
          return (
            isConstant(node, "wet", 0) ||
            (isConstant(node, "ratio", 1) && isConstant(node, "makeupDb", 0))
          );
        case "gate":
          return isConstant(node, "ratio", 1);
        case "delay":
        case "reverb":
        case "phaser":
        case "flanger":
        case "chorus":
        case "tuningResonator":
        case "materialResonator":
          return isConstant(node, "wet", 0);
        case "tremolo":
          return isConstant(node, "depth", 0);
        case "pan":
          return count < 2 || isConstant(node, "pan", 0);
        case "width":
          return count < 2 || isConstant(node, "width", 1);
        case "distortion":
        case "overdrive":
        case "hardDistortion":
        case "fuzz":
        case "ampCrunch":
          return isConstant(node, "driveDb", 0) || isConstant(node, "wet", 0);
        case "wavefolder":
          return isConstant(node, "wet", 0);
        default:
          return repair && repair.has(node.type) ? repair.neutral(node, count, isConstant) : false;
      }
    }
    function evaluators(node, /** @type {number} */ start) {
      const result = {};
      for (const key of Object.keys(registry[node.type].params)) {
        const lane = node.automation[key],
          desc = registry[node.type].params[key];
        if (!lane) {
          const value = node.params[key];
          result[key] = () => value;
          continue;
        }
        const points = lane.points;
        let index = 0,
          lastFrame = start,
          smooth;
        const alpha = 1 - Math.exp(-1 / ((sampleRate * desc.smoothingMs) / 1000));
        result[key] = (frame) => {
          if (frame < lastFrame) index = 0;
          while (index + 1 < points.length && points[index + 1].frame <= frame) index++;
          const a = points[index],
            b = points[index + 1];
          let value;
          if (frame <= points[0].frame) value = points[0].value;
          else if (!b || lane.interpolation === "hold") value = a.value;
          else {
            const t = clamp((frame - a.frame) / (b.frame - a.frame), 0, 1);
            value =
              desc.log && a.value > 0 && b.value > 0
                ? Math.exp(Math.log(a.value) + (Math.log(b.value) - Math.log(a.value)) * t)
                : a.value + (b.value - a.value) * t;
          }
          if (lane.interpolation === "hold" && smooth !== undefined)
            smooth += (value - smooth) * (1 - Math.pow(1 - alpha, Math.max(1, frame - lastFrame)));
          else smooth = value;
          lastFrame = frame;
          return smooth;
        };
      }
      return result;
    }
    function bounds(node, /** @type {string} */ key) {
      const lane = node.automation[key];
      return lane
        ? lane.points.reduce(
            (b, p) => [Math.min(b[0], p.value), Math.max(b[1], p.value)],
            [Infinity, -Infinity]
          )
        : [node.params[key], node.params[key]];
    }
    function tailFrames(node) {
      let seconds = 0;
      if (node.type === "delay" || node.type === "flanger" || node.type === "chorus") {
        const feedback = Math.max(...bounds(node, "feedback").map(Math.abs));
        const repeats =
          feedback > 0 ? Math.max(1, Math.ceil(Math.log(0.00001) / Math.log(feedback))) : 1;
        const spreadMax =
          node.type === "delay" ? 1 + Math.max(...bounds(node, "stereoSpread").map(Math.abs)) : 1;
        const maxMs =
          bounds(node, "delayMs")[1] * spreadMax +
          (node.type === "delay" ? 0 : bounds(node, "depthMs")[1]);
        seconds = (maxMs / 1000) * (repeats + 1);
      } else if (node.type === "reverb")
        seconds = bounds(node, "preDelayMs")[1] / 1000 + 1.2 + 9.5 * bounds(node, "roomSize")[1];
      else if (node.type === "tuningResonator")
        seconds = Math.min(12, bounds(node, "memorySec")[1] * 1.2);
      else if (node.type === "materialResonator") seconds = 2.5;
      // Phaser is a selection-bounded phase effect, not an echo/reverb.
      // Its internal all-pass feedback is processed within selection only.
      return Math.ceil(Math.min(MAX_TAIL_SECONDS, seconds) * sampleRate);
    }
    function biquad(/** @type {string} */ type, /** @type {number} */ frequency, /** @type {number} */ q, /** @type {number} */ gain) {
      const w = (TAU * clamp(frequency, 5, sampleRate * 0.49)) / sampleRate,
        c = Math.cos(w),
        s = Math.sin(w),
        alpha = s / (2 * q),
        A = Math.pow(10, gain / 40);
      let /** @type {number} */ b0, /** @type {number} */ b1, /** @type {number} */ b2, /** @type {number} */ a0, /** @type {number} */ a1, /** @type {number} */ a2;
      if (type === "lowpass") {
        b0 = (1 - c) / 2;
        b1 = 1 - c;
        b2 = b0;
        a0 = 1 + alpha;
        a1 = -2 * c;
        a2 = 1 - alpha;
      } else if (type === "highpass") {
        b0 = (1 + c) / 2;
        b1 = -(1 + c);
        b2 = b0;
        a0 = 1 + alpha;
        a1 = -2 * c;
        a2 = 1 - alpha;
      } else if (type === "bandpass") {
        b0 = alpha;
        b1 = 0;
        b2 = -alpha;
        a0 = 1 + alpha;
        a1 = -2 * c;
        a2 = 1 - alpha;
      } else if (type === "notch") {
        b0 = 1;
        b1 = -2 * c;
        b2 = 1;
        a0 = 1 + alpha;
        a1 = -2 * c;
        a2 = 1 - alpha;
      } else if (type === "peaking") {
        b0 = 1 + alpha * A;
        b1 = -2 * c;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * c;
        a2 = 1 - alpha / A;
      } else {
        const z = 2 * Math.sqrt(A) * alpha;
        if (type === "lowshelf") {
          b0 = A * (A + 1 - (A - 1) * c + z);
          b1 = 2 * A * (A - 1 - (A + 1) * c);
          b2 = A * (A + 1 - (A - 1) * c - z);
          a0 = A + 1 + (A - 1) * c + z;
          a1 = -2 * (A - 1 + (A + 1) * c);
          a2 = A + 1 + (A - 1) * c - z;
        } else {
          b0 = A * (A + 1 + (A - 1) * c + z);
          b1 = -2 * A * (A - 1 + (A + 1) * c);
          b2 = A * (A + 1 + (A - 1) * c - z);
          a0 = A + 1 - (A - 1) * c + z;
          a1 = 2 * (A - 1 - (A + 1) * c);
          a2 = A + 1 - (A - 1) * c - z;
        }
      }
      return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
    }
    const BUTTER_Q = [
      [Math.SQRT1_2],
      [0.541196100146197, 1.3065629648763766],
      [0.5176380902050415, Math.SQRT1_2, 1.9318516525781366],
      [0.5097955791041592, 0.6013448869350453, 0.8999762231364156, 2.562915447741506]
    ];
    function filterStageCount(node) {
      if (node.type !== "lowpass" && node.type !== "highpass") return 1;
      return Math.round(clamp(node.params.slope ?? 0, 0, 3)) + 1;
    }
    function stageCoeffs(node, freq, userQ, gain, /** @type {number} */ stages) {
      if (stages <= 1) return [biquad(node.type, freq, userQ, gain)];
      const qs = BUTTER_Q[stages - 1],
        qScale = userQ / Math.SQRT1_2,
        out = new Array(stages);
      for (let s = 0; s < stages; s++) {
        const sq = s === stages - 1 ? clamp(qs[s] * qScale, 0.1, 30) : qs[s];
        out[s] = biquad(node.type, freq, sq, gain);
      }
      return out;
    }
    // State belongs to each processed channel; a warm-up pass may seed it
    // from untouched *preceding* audio. The warm-up audio is never committed.
    function processFilter(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start, initialStates) {
      const stages = filterStageCount(node);
      const states = initialStates || Array.from({ length: stages }, () => data.map(() => [0, 0]));
      const n = data[0].length;
      let coeffs = stageCoeffs(
        node,
        ev.frequency(start),
        ev.q(start),
        ev.gainDb ? ev.gainDb(start) : 0,
        stages
      );
      const isStatic =
        !node.automation?.frequency && !node.automation?.q && !node.automation?.gainDb;
      if (isStatic) {
        if (stages === 1) {
          const co = coeffs[0],
            b0 = co[0],
            b1 = co[1],
            b2 = co[2],
            a1 = co[3],
            a2 = co[4];
          for (let c = 0; c < data.length; c++) {
            const ch = data[c],
              st = states[0][c];
            let z0 = st[0],
              z1 = st[1];
            for (let i = 0; i < n; i++) {
              const x = ch[i],
                y = b0 * x + z0;
              z0 = b1 * x - a1 * y + z1;
              z1 = b2 * x - a2 * y;
              ch[i] = y;
            }
            st[0] = z0;
            st[1] = z1;
          }
        } else {
          for (let c = 0; c < data.length; c++) {
            const ch = data[c];
            for (let i = 0; i < n; i++) {
              let x = ch[i];
              for (let s = 0; s < stages; s++) {
                const co = coeffs[s],
                  st = states[s][c],
                  y = co[0] * x + st[0];
                st[0] = co[1] * x - co[3] * y + st[1];
                st[1] = co[2] * x - co[4] * y;
                x = y;
              }
              ch[i] = x;
            }
          }
        }
        return states;
      }
      for (let i = 0; i < n;) {
        const count = Math.min(16, n - i),
          at = start + i + count;
        const targets = stageCoeffs(
          node,
          ev.frequency(at),
          ev.q(at),
          ev.gainDb ? ev.gainDb(at) : 0,
          stages
        );
        const steps = targets.map((t, s) => t.map((v, k) => (v - coeffs[s][k]) / count));
        for (let j = 0; j < count; j++, i++) {
          for (let c = 0; c < data.length; c++) {
            let x = data[c][i];
            for (let s = 0; s < stages; s++) {
              const co = coeffs[s],
                st = states[s][c],
                y = co[0] * x + st[0];
              st[0] = co[1] * x - co[3] * y + st[1];
              st[1] = co[2] * x - co[4] * y;
              x = y;
            }
            data[c][i] = x;
          }
          for (let s = 0; s < stages; s++) for (let k = 0; k < 5; k++) coeffs[s][k] += steps[s][k];
        }
      }
      return states;
    }
    // The render buffer normally starts exactly at the purple range boundary.
    // Warm-up the seven stateful Biquads using a bounded preceding input window
    // (with absolute-frame automation) so they do not start at a false zero.
    function processSelectionFilter(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start, /** @type {number[]} */ indices, channels, serialContext) {
      const length = data[0].length;
      const stages = filterStageCount(node);
      const minFreq = Math.max(20, Math.min(...bounds(node, "frequency")));
      const maxQ = Math.max(0.1, Math.max(...bounds(node, "q")));
      // High-Q resonances retain state far longer than a simple lowpass.
      // About five pole-decay time constants, capped at two seconds.
      const warmSeconds = Math.max(0.05, Math.min(2, (5 * maxQ * stages) / (Math.PI * minFreq)));
      const warmFrames =
        serialContext && !serialContext.first
          ? 0
          : Math.min(start, Math.ceil(sampleRate * warmSeconds));
      let initialStates;
      if (warmFrames > 0) {
        const preStart = start - warmFrames;
        const previous = indices.map(
          (c) => new Float32Array(channels[c].subarray(preStart, start))
        );
        initialStates = processFilter(previous, node, evaluators(node, preStart), preStart);
      }
      processFilter(data, node, ev, start, initialStates);
      // The input signal outside the purple range is immutable. Smooth only
      // the selected edge samples, crossfading *dry to wet*, never from zero.
      // Document edges have no neighboring sample and need no seam taper.
      if (length < 4) {
        // A 1–3 frame selection cannot fit a click-safe filter transition.
        // Preserve the selected samples rather than introducing an impulse.
        for (let c = 0; c < indices.length; c++)
          data[c].set(
            serialContext
              ? serialContext.input[indices[c]].subarray(0, length)
              : channels[indices[c]].subarray(start, start + length)
          );
        return;
      }
      const transition = Math.max(
        2,
        Math.min(Math.round(sampleRate * 0.003), Math.floor(length / 2))
      );
      const blendAt = (/** @type {number} */ i, /** @type {number} */ x) => {
        const wet = 0.5 - 0.5 * Math.cos(Math.PI * x);
        for (let c = 0; c < indices.length; c++) {
          const dry = serialContext
              ? serialContext.input[indices[c]][i]
              : channels[indices[c]][start + i],
            processed = data[c][i];
          data[c][i] = dry + (processed - dry) * wet;
        }
      };
      // Process only the two short transition windows. No extra O(song length)
      // pass over the filtered selection is necessary.
      if (start > 0) for (let i = 0; i < transition; i++) blendAt(i, i / transition);
      if (
        start + length < channels[0].length &&
        (!serialContext || length === serialContext.selectionLength)
      )
        for (let i = 0; i < transition; i++) {
          const at = length - 1 - i;
          blendAt(at, i / transition);
        }
    }
    function dynamics(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      const n = data[0].length;
      if (node.type === "limiter") {
        const look = Math.max(0, Math.round((bounds(node, "lookaheadMs")[1] * sampleRate) / 1000));
        const useTruePeak = Math.round(node.params.truePeak ?? 1) === 1;
        const reqGain = new Float64Array(n),
          minGain = new Float64Array(n),
          queue = new Int32Array(n);
        for (let i = 0; i < n; i++) {
          let peak = 0;
          for (let c = 0; c < data.length; c++) {
            const ch = data[c],
              s1 = ch[i];
            const a1 = Math.abs(s1);
            if (a1 > peak) peak = a1;
            if (useTruePeak && i > 0 && i + 2 < n) {
              // 4x Catmull-Rom inter-sample peak estimation (phases 0.25, 0.5, 0.75)
              const s0 = ch[i - 1],
                s2 = ch[i + 1],
                s3 = ch[i + 2];
              const c0 = s1,
                c1 = 0.5 * (s2 - s0),
                c2 = s0 - 2.5 * s1 + 2 * s2 - 0.5 * s3,
                c3 = 1.5 * (s1 - s2) + 0.5 * (s3 - s0);
              const p25 = Math.abs(c0 + 0.25 * (c1 + 0.25 * (c2 + 0.25 * c3)));
              const p50 = Math.abs(c0 + 0.5 * (c1 + 0.5 * (c2 + 0.5 * c3)));
              const p75 = Math.abs(c0 + 0.75 * (c1 + 0.75 * (c2 + 0.75 * c3)));
              if (p25 > peak) peak = p25;
              if (p50 > peak) peak = p50;
              if (p75 > peak) peak = p75;
            }
          }
          const ceiling = db(ev.ceilingDb(start + i));
          reqGain[i] = Math.min(1, ceiling / Math.max(peak, 1e-30));
        }
        // Monotonic deque: minGain[i] = min(reqGain[i .. i + look])
        let head = 0,
          tail = 0;
        for (let i = n - 1; i >= 0; i--) {
          while (tail > head && queue[head] > i + look) head++;
          while (tail > head && reqGain[queue[tail - 1]] >= reqGain[i]) tail--;
          queue[tail++] = i;
          minGain[i] = reqGain[queue[head]];
        }
        // Smooth attack ramp across the lookahead window: moving average of minGain over
        // [i - look .. i] mathematically guarantees smoothGain[i] <= reqGain[i] with zero step clicks.
        const winLen = look + 1;
        let winSum = winLen,
          gain = 1;
        for (let i = 0; i < n; i++) {
          if (i > 0 && (i & 65535) === 0) {
            // Re-anchor running moving-average sum periodically to prevent float64 cancellation drift
            let s = 0;
            const lo = i - winLen + 1;
            for (let k = lo; k <= i; k++) s += k >= 0 ? minGain[k] : 1;
            winSum = s;
          } else {
            const leaving = i - winLen >= 0 ? minGain[i - winLen] : 1;
            winSum += minGain[i] - leaving;
          }
          const target = Math.max(0, Math.min(1, winSum / winLen));
          const release = Math.exp(-1 / ((sampleRate * ev.releaseMs(start + i)) / 1000));
          gain = target < gain ? target : target + (gain - target) * release;
          if (gain > reqGain[i]) gain = reqGain[i];
          for (let c = 0; c < data.length; c++) data[c][i] *= gain;
        }
        return;
      }
      const isComp = node.type === "compressor",
        isGate = node.type === "gate";
      const scHz = isComp || isGate ? node.params.sidechainHpHz || 20 : 20;
      const useScHp = (isComp || isGate) && scHz > 20.5;
      const scCoeff = /** @type {number[]} */ (useScHp ? biquad("highpass", scHz, Math.SQRT1_2, 0) : null);
      const scState = /** @type {number[][]} */ (useScHp ? data.map(() => [0, 0]) : null);
      const rmsAlpha = 1 - Math.exp(-1 / (sampleRate * 0.015));
      let gain = 1,
        envelope = 0,
        rmsSq = 0,
        gateOpen = false,
        holdRemaining = 0;
      let lastAttMs = -1,
        lastRelMs = -1,
        lastDetRelMs = -1,
        attCoeff = 0,
        relCoeff = 0,
        detRelCoeff = 0;
      for (let i = 0; i < n; i++) {
        const frame = start + i,
          threshold = ev.thresholdDb(frame),
          ratio = ev.ratio(frame);
        let peak = 0,
          sq = 0;
        for (let c = 0; c < data.length; c++) {
          let s = data[c][i];
          if (useScHp) {
            const st = scState[c],
              y = scCoeff[0] * s + st[0];
            st[0] = scCoeff[1] * s - scCoeff[3] * y + st[1];
            st[1] = scCoeff[2] * s - scCoeff[4] * y;
            s = y;
          }
          const a = Math.abs(s);
          if (a > peak) peak = a;
          sq += s * s;
        }
        sq /= data.length;
        const attMs = ev.attackMs(frame),
          relMs = ev.releaseMs(frame);
        if (attMs !== lastAttMs) {
          lastAttMs = attMs;
          attCoeff = Math.exp(-1 / ((sampleRate * attMs) / 1000));
        }
        if (relMs !== lastRelMs) {
          lastRelMs = relMs;
          relCoeff = Math.exp(-1 / ((sampleRate * relMs) / 1000));
        }
        const detMs = Math.max(10, relMs);
        if (detMs !== lastDetRelMs) {
          lastDetRelMs = detMs;
          detRelCoeff = Math.exp(-1 / ((sampleRate * detMs) / 1000));
        }
        // A peak follower avoids opening/closing repeatedly at every waveform zero crossing.
        envelope = Math.max(peak, envelope * detRelCoeff);
        rmsSq += (sq - rmsSq) * rmsAlpha;
        const blend = isComp ? ev.rmsBlend(frame) : 0;
        const detLevel =
          blend > 0
            ? envelope * (1 - blend) + Math.sqrt(Math.max(rmsSq, 0)) * 1.41421356237 * blend
            : envelope;
        const level = 20 * Math.log10(Math.max(detLevel, 1e-20)),
          over = level - threshold;
        let reduction = 0;
        if (isGate) {
          const hyst = ev.hysteresisDb(frame),
            floorDb = ev.rangeDb(frame),
            holdSamples = Math.round((ev.holdMs(frame) * sampleRate) / 1000);
          const closeThresh = threshold - hyst;
          if (level >= threshold) {
            gateOpen = true;
            holdRemaining = holdSamples;
          } else if (gateOpen) {
            if (level >= closeThresh) holdRemaining = holdSamples;
            else if (holdRemaining > 0) holdRemaining--;
            else gateOpen = false;
          }
          if (!gateOpen) {
            const under = Math.min(0, level - closeThresh);
            reduction = Math.max(floorDb, under * (ratio - 1));
          }
        } else {
          const knee = ev.kneeDb(frame),
            slope = 1 / ratio - 1;
          if (knee > 0 && Math.abs(over) < knee / 2)
            reduction = (slope * Math.pow(over + knee / 2, 2)) / (2 * knee);
          else if (over >= knee / 2) reduction = slope * over;
        }
        const target = db(reduction);
        const opening = isGate ? target > gain : target < gain;
        const coeff = opening ? attCoeff : relCoeff;
        gain = target + (gain - target) * coeff;
        const makeup = isComp ? db(ev.makeupDb(frame)) : 1;
        const wet = isComp ? ev.wet(frame) : 1;
        const compMul = gain * makeup;
        for (let c = 0; c < data.length; c++) {
          const dry = data[c][i];
          data[c][i] = wet >= 1 ? dry * compMul : dry * (1 - wet) + dry * compMul * wet;
        }
      }
    }
    function cubicRead(/** @type {Float64Array} */ buffer, /** @type {number} */ position) {
      const n = buffer.length;
      position = ((position % n) + n) % n;
      const i1 = Math.floor(position),
        t = position - i1;
      const i0 = (i1 - 1 + n) % n,
        i2 = (i1 + 1) % n,
        i3 = (i1 + 2) % n;
      const y0 = buffer[i0],
        y1 = buffer[i1],
        y2 = buffer[i2],
        y3 = buffer[i3];
      const c1 = 0.5 * (y2 - y0);
      const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
      const c3 = 1.5 * (y1 - y2) + 0.5 * (y3 - y0);
      return y1 + t * (c1 + t * (c2 + t * c3));
    }
    function delay(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      const n = data[0].length,
        mod = node.type !== "delay",
        chorus = node.type === "chorus",
        flanger = node.type === "flanger",
        C = data.length;
      const spreadMax = mod ? 1 : 1 + Math.max(...bounds(node, "stereoSpread").map(Math.abs));
      const maxMs = bounds(node, "delayMs")[1] * spreadMax + (mod ? bounds(node, "depthMs")[1] : 0);
      const bufLen = Math.ceil((maxMs * sampleRate) / 1000) + 8;
      const buffers = Array.from(
        { length: Math.max(C, mod ? C : 2) },
        () => new Float64Array(bufLen)
      );
      const lpState = new Float64Array(2),
        hpPrevX = new Float64Array(2),
        hpPrevY = new Float64Array(2);
      const modHpCoeff = Math.exp((-TAU * (flanger ? 90 : 120)) / sampleRate);
      let p0 = 0,
        p1 = 1.5707963267948966,
        p2 = 3.141592653589793,
        p3 = 4.71238898038469;
      let lastTone = -1,
        lastLow = -1,
        toneA = 0,
        lowA = 0;
      // C1-continuous soft-knee saturation above 1.0 toward ceiling 1.5 (zero step clicks)
      const softLimit = (/** @type {number} */ w) => {
        const a = Math.abs(w);
        return a <= 1.0 ? w : (w < 0 ? -1 : 1) * (1.0 + 0.5 * Math.tanh((a - 1.0) * 2.0));
      };
      for (let i = 0; i < n; i++) {
        const frame = start + i,
          base = (ev.delayMs(frame) * sampleRate) / 1000,
          depth = mod ? (ev.depthMs(frame) * sampleRate) / 1000 : 0,
          feedback = ev.feedback(frame),
          wet = ev.wet(frame);
        const cursor = i % bufLen;
        if (!mod) {
          const pp = ev.pingPong(frame),
            spread = ev.stereoSpread(frame);
          const thz = clamp(ev.toneHz(frame), 200, sampleRate * 0.47);
          if (Math.abs(thz - lastTone) > 1e-4) {
            lastTone = thz;
            toneA = 1 - Math.exp((-TAU * thz) / sampleRate);
          }
          const lhz = clamp(ev.lowCutHz(frame), 10, sampleRate * 0.45);
          if (Math.abs(lhz - lastLow) > 1e-4) {
            lastLow = lhz;
            lowA = Math.exp((-TAU * lhz) / sampleRate);
          }
          const timeL = Math.max(1, base * (1 - spread)),
            timeR = Math.max(1, base * (1 + spread));
          const inL = data[0][i],
            inR = C > 1 ? data[1][i] : inL;
          const yL = cubicRead(buffers[0], cursor - timeL);
          const yR = cubicRead(buffers[1], cursor - timeR);
          // Feedback tone shaping (LP + HP) prevents harsh buildup or sub-bass mud
          lpState[0] += toneA * (yL - lpState[0]);
          lpState[1] += toneA * (yR - lpState[1]);
          const hpL = lowA * (hpPrevY[0] + lpState[0] - hpPrevX[0]);
          hpPrevX[0] = lpState[0];
          hpPrevY[0] = hpL;
          const hpR = lowA * (hpPrevY[1] + lpState[1] - hpPrevX[1]);
          hpPrevX[1] = lpState[1];
          hpPrevY[1] = hpR;
          // Ping-pong blends parallel feedback (pp=0) with crossed L<->R bounce (pp=1)
          const fbL = hpL * (1 - pp) + hpR * pp;
          const fbR = hpR * (1 - pp) + hpL * pp;
          const sendL = pp > 0 ? inL * (1 - pp * 0.5) + inR * pp * 0.5 : inL;
          const sendR = pp > 0 ? inR * (1 - pp) : inR;
          const wL = softLimit(sendL + feedback * fbL),
            wR = softLimit(sendR + feedback * fbR);
          buffers[0][cursor] = wL;
          buffers[1][cursor] = wR;
          if (C > 1) {
            data[0][i] = inL * (1 - wet) + yL * wet;
            data[1][i] = inR * (1 - wet) + yR * wet;
          } else {
            data[0][i] = inL * (1 - wet) + 0.5 * (yL + yR) * wet;
          }
        } else {
          for (let c = 0; c < C; c++) {
            const ring = buffers[c],
              x = data[c][i],
              offset = c * 1.04719755;
            let y = 0;
            if (chorus) {
              // 4 quadrature cubic-interpolated voices with independent wrapped phases (click-free across cycles)
              const t0 = Math.max(1, base + depth * Math.sin(p0 + offset));
              const t1 = Math.max(1, base + depth * Math.sin(p1 + offset));
              const t2 = Math.max(1, base + depth * Math.sin(p2 + offset));
              const t3 = Math.max(1, base + depth * Math.sin(p3 + offset));
              y =
                0.25 *
                (cubicRead(ring, cursor - t0) +
                  cubicRead(ring, cursor - t1) +
                  cubicRead(ring, cursor - t2) +
                  cubicRead(ring, cursor - t3));
            } else {
              const time = Math.max(1, base + depth * Math.sin(p0 + offset));
              y = cubicRead(ring, cursor - time);
            }
            const fbHp = modHpCoeff * (hpPrevY[c] + y - hpPrevX[c]);
            hpPrevX[c] = y;
            hpPrevY[c] = fbHp;
            ring[cursor] = x + feedback * fbHp;
            data[c][i] = x * (1 - wet) + y * wet;
          }
          const dp = (TAU * ev.rateHz(frame)) / sampleRate;
          p0 = (p0 + dp) % TAU;
          if (chorus) {
            p1 = (p1 + dp * 1.11) % TAU;
            p2 = (p2 + dp * 0.89) % TAU;
            p3 = (p3 + dp * 1.23) % TAU;
          }
        }
      }
    }
    function reverb(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      // 8-line modulated Hadamard FDN Hall: pre-delay -> input low-cut -> 2x input allpass diffusion
      // -> 8 mutually-prime modulated delay lines mixed by orthogonal 8x8 Walsh-Hadamard matrix -> stereo tap & width.
      const n = data[0].length,
        C = data.length,
        scale = sampleRate / 44100;
      const preSamples = Math.max(
        0,
        Math.round(((node.params.preDelayMs || 0) * sampleRate) / 1000)
      );
      const preBufs =
        preSamples > 0
          ? [new Float64Array(preSamples + 1), new Float64Array(preSamples + 1)]
          : null;
      let prePos = 0;
      const lowCutHz = clamp(node.params.lowCutHz || 80, 20, 600);
      const hpCoeff = Math.exp((-TAU * lowCutHz) / sampleRate);
      const hpX = [0, 0],
        hpY = [0, 0];
      // Two cascaded input diffuser allpasses per channel (prime lengths)
      const diffLens = [
        [Math.max(4, Math.round(142 * scale)), Math.max(4, Math.round(379 * scale))],
        [Math.max(4, Math.round(163 * scale)), Math.max(4, Math.round(419 * scale))]
      ];
      const diffs = diffLens.map((pair) =>
        pair.map((len) => ({ ring: new Float64Array(len), pos: 0 }))
      );
      // 8 mutually-prime FDN delay lines (~25 ms to ~72 ms at 44.1 kHz)
      const fdnBase = [1117, 1327, 1559, 1811, 2089, 2411, 2777, 3187];
      const modDepthMax = Math.max(2, Math.round(6 * scale));
      const lines = fdnBase.map((base, idx) => {
        const len = Math.max(16, Math.round(base * scale));
        return {
          len,
          cap: len + modDepthMax + 4,
          ring: new Float64Array(len + modDepthMax + 4),
          pos: 0,
          lp: 0,
          rate: 0.37 + idx * 0.13,
          phase: idx * 0.78539816
        };
      });
      const y = new Float64Array(8),
        m = new Float64Array(8),
        gains = new Float64Array(8);
      const HAD = 0.35355339059327373; // 1 / sqrt(8)
      const inScale = 0.35355339059327373;
      const invSr = 1 / sampleRate;
      let lastRoom = -1;
      for (let i = 0; i < n; i++) {
        const frame = start + i;
        const room = clamp(ev.roomSize(frame), 0, 1);
        const damp = clamp(ev.damping(frame), 0, 0.95);
        const modAmt = clamp(ev.modulation(frame), 0, 1) * modDepthMax;
        const width = clamp(ev.width(frame), 0, 1.5);
        const wet = clamp(ev.wet(frame), 0, 1);
        if (Math.abs(room - lastRoom) > 1e-6) {
          lastRoom = room;
          // RT60 from 0.28 s (room=0) to 13.5 s (room=1)
          const rt60 = 0.28 * Math.pow(48.2, room);
          for (let k = 0; k < 8; k++)
            gains[k] = Math.min(0.996, Math.pow(10, (-3 * (lines[k].len * invSr)) / rt60));
        }
        const dryL = data[0][i],
          dryR = C > 1 ? data[1][i] : dryL;
        let inL = dryL,
          inR = dryR;
        if (preBufs) {
          const pL = preBufs[0][prePos],
            pR = preBufs[1][prePos];
          preBufs[0][prePos] = inL;
          preBufs[1][prePos] = inR;
          prePos = (prePos + 1) % preBufs[0].length;
          inL = pL;
          inR = pR;
        }
        // Input low-cut HPF on wet feed
        const hL = hpCoeff * (hpY[0] + inL - hpX[0]);
        hpX[0] = inL;
        hpY[0] = hL;
        const hR = hpCoeff * (hpY[1] + inR - hpX[1]);
        hpX[1] = inR;
        hpY[1] = hR;
        // Input diffusion (2 allpasses per channel, g = 0.58)
        let dL = hL,
          dR = hR;
        for (let a = 0; a < 2; a++) {
          const ap0 = diffs[0][a],
            del0 = ap0.ring[ap0.pos],
            out0 = del0 - 0.58 * dL;
          ap0.ring[ap0.pos] = dL + 0.58 * out0;
          ap0.pos = (ap0.pos + 1) % ap0.ring.length;
          dL = out0;
          const ap1 = diffs[1][a],
            del1 = ap1.ring[ap1.pos],
            out1 = del1 - 0.58 * dR;
          ap1.ring[ap1.pos] = dR + 0.58 * out1;
          ap1.pos = (ap1.pos + 1) % ap1.ring.length;
          dR = out1;
        }
        // Read modulated, damped outputs from all 8 FDN lines
        for (let k = 0; k < 8; k++) {
          const ln = lines[k];
          let /** @type {number} */ rd;
          if (modAmt > 0.01 && (k & 1) === 0) {
            ln.phase = (ln.phase + TAU * ln.rate * invSr) % TAU;
            const dly = ln.len + modAmt * Math.sin(ln.phase);
            let p = ln.pos - dly;
            while (p < 0) p += ln.cap;
            const a = Math.floor(p) % ln.cap,
              b = (a + 1) % ln.cap,
              frac = p - Math.floor(p);
            rd = ln.ring[a] * (1 - frac) + ln.ring[b] * frac;
          } else {
            let p = ln.pos - ln.len;
            if (p < 0) p += ln.cap;
            rd = ln.ring[p];
          }
          // One-pole lowpass damping inside feedback loop
          ln.lp = rd * (1 - damp) + ln.lp * damp;
          y[k] = ln.lp;
        }
        // Fast 8x8 Walsh-Hadamard orthogonal mixing butterfly
        const a0 = y[0] + y[1],
          a1 = y[0] - y[1],
          a2 = y[2] + y[3],
          a3 = y[2] - y[3];
        const a4 = y[4] + y[5],
          a5 = y[4] - y[5],
          a6 = y[6] + y[7],
          a7 = y[6] - y[7];
        const b0 = a0 + a2,
          b1 = a1 + a3,
          b2 = a0 - a2,
          b3 = a1 - a3;
        const b4 = a4 + a6,
          b5 = a5 + a7,
          b6 = a4 - a6,
          b7 = a5 - a7;
        m[0] = (b0 + b4) * HAD;
        m[1] = (b1 + b5) * HAD;
        m[2] = (b2 + b6) * HAD;
        m[3] = (b3 + b7) * HAD;
        m[4] = (b0 - b4) * HAD;
        m[5] = (b1 - b5) * HAD;
        m[6] = (b2 - b6) * HAD;
        m[7] = (b3 - b7) * HAD;
        // Write back with RT60-calibrated per-line decay gain + stereo diffused feed
        for (let k = 0; k < 8; k++) {
          const ln = lines[k];
          const feed = ((k & 1) === 0 ? dL : dR) * inScale * (k & 2 ? -1 : 1);
          ln.ring[ln.pos] = feed + m[k] * gains[k];
          ln.pos = (ln.pos + 1) % ln.cap;
        }
        // Decorrelated stereo tap + Mid/Side width control
        const rawL =
          0.45 * ((y[0] + y[2] + y[4] + y[6]) * 0.5 - 0.25 * (y[1] - y[3] + y[5] - y[7]));
        const rawR =
          0.45 * ((y[1] + y[3] + y[5] + y[7]) * 0.5 + 0.25 * (y[0] - y[2] + y[4] - y[6]));
        const mid = 0.5 * (rawL + rawR),
          side = 0.5 * (rawL - rawR) * width;
        const wetL = mid + side,
          wetR = mid - side;
        if (C > 1) {
          data[0][i] = dryL * (1 - wet) + wetL * wet;
          data[1][i] = dryR * (1 - wet) + wetR * wet;
        } else {
          data[0][i] = dryL * (1 - wet) + mid * wet;
        }
      }
    }
    const PHASER_STAGES = [2, 4, 6, 8, 12];
    function phaser(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      const stages = PHASER_STAGES[Math.round(clamp(node.params.stages ?? 2, 0, 4))] || 6;
      const spread = new Float64Array(stages);
      for (let st = 0; st < stages; st++) spread[st] = Math.pow(1.42, st - (stages - 1) * 0.5);
      const state = data.map(() => ({
        x: new Float64Array(stages),
        y: new Float64Array(stages),
        a: new Float64Array(stages),
        feedback: 0
      }));
      const n = data[0].length,
        C = data.length,
        BLOCK = 8,
        invSr = 1 / sampleRate;
      let phase = 0;
      for (let i = 0; i < n; i += BLOCK) {
        const end = Math.min(n, i + BLOCK),
          frame0 = start + i;
        const center = ev.centerHz(frame0),
          depth = ev.depth(frame0),
          stereoRad = (ev.stereoPhase(frame0) * Math.PI) / 180;
        for (let c = 0; c < C; c++) {
          const s = state[c],
            sweep = Math.pow(4.5, depth * Math.sin(phase + c * stereoRad));
          for (let st = 0; st < stages; st++) {
            const freq = clamp(center * spread[st] * sweep, 25, sampleRate * 0.45);
            const t = Math.tan(Math.PI * freq * invSr);
            s.a[st] = (t - 1) / (t + 1);
          }
        }
        for (let j = i; j < end; j++) {
          const frame = start + j,
            feedback = ev.feedback(frame),
            wet = ev.wet(frame);
          for (let c = 0; c < C; c++) {
            const s = state[c],
              dry = data[c][j],
              a = s.a,
              sx = s.x,
              sy = s.y;
            // Soft feedback saturation keeps high-resonance phaser sweeps musical and bounded
            let x = dry + Math.tanh(feedback * s.feedback * 1.15) / 1.15;
            for (let st = 0; st < stages; st++) {
              const ak = a[st],
                y = ak * x + sx[st] - ak * sy[st];
              sx[st] = x;
              sy[st] = y;
              x = y;
            }
            s.feedback = x;
            data[c][j] = dry * (1 - wet) + x * wet;
          }
          phase = (phase + TAU * ev.rateHz(frame) * invSr) % TAU;
        }
      }
    }
    // W13 offline nonlinear pedals: prefilter -> nonlinear stage -> postfilter.
    // 4x/8x oversampling and matched 65/129-tap windowed-sinc FIR are kept
    // entirely in the existing Worker. This is alias REDUCTION, not an assertion
    // of alias-free clipping or an exact analog circuit emulation.
    const distortionFIR = (/** @type {number} */ factor) => {
      const count = factor === 8 ? 129 : 65,
        center = (count - 1) / 2,
        cutoff = 0.42 / factor,
        taps = new Float64Array(count);
      let total = 0;
      for (let i = 0; i < count; i++) {
        const x = i - center;
        const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
        const window =
          0.42 +
          0.5 * Math.cos((Math.PI * x) / center) +
          0.08 * Math.cos((2 * Math.PI * x) / center);
        taps[i] = sinc * window;
        total += taps[i];
      }
      for (let i = 0; i < count; i++) taps[i] /= total;
      return taps;
    };
    const distortionFIR4 = distortionFIR(4),
      distortionFIR8 = distortionFIR(8);
    function buildSincPhases(/** @type {number} */ factor) {
      /** @type {any[]} */
      const phases = [null];
      for (let q = 1; q < factor; q++) {
        const weights = new Float64Array(25),
          t = q / factor;
        let sum = 0;
        for (let j = -12; j <= 12; j++) {
          const d = t - j,
            window =
              0.42 +
              0.5 * Math.cos((Math.PI * d) / 12.5) +
              0.08 * Math.cos((2 * Math.PI * d) / 12.5);
          const w = Math.abs(d) < 1e-9 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d);
          weights[j + 12] = w * window;
          sum += weights[j + 12];
        }
        for (let j = 0; j < 25; j++) weights[j] /= sum;
        phases[q] = weights;
      }
      return phases;
    }
    const sincPhases4 = buildSincPhases(4),
      sincPhases8 = buildSincPhases(8);
    function processGuitarDistortion(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      const factor = node.type === "hardDistortion" || node.type === "fuzz" ? 8 : 4;
      const taps = factor === 8 ? distortionFIR8 : distortionFIR4;
      const phases = factor === 8 ? sincPhases8 : sincPhases4;
      const rate = sampleRate * factor,
        delay = (taps.length - 1) / 2,
        F = taps.length;
      for (const channel of data) {
        const length = channel.length,
          ring = new Float64Array(F);
        // The sinc input interpolation looks 12 frames into the past, while
        // the aligned decimator writes only 8 original frames behind. Keep
        // an O(1) circular archive of overwritten original input samples so
        // later interpolation never reads processed output as dry input.
        const originalArchive = new Float64Array(32);
        let lastWritten = -1;
        let hp = 0,
          previousIn = 0,
          post = 0,
          post2 = 0,
          dc = 0,
          envelope = 0,
          sag = 0;
        // The 32-highrate-frame FIR delay is compensated before writing to
        // the project frame. The input lookahead is safe: outIdx always trails
        // the samples used by the interpolator by at least 8 original frames.
        const raw = (/** @type {number} */ idx) =>
          idx < 0 || idx >= length
            ? 0
            : idx <= lastWritten
              ? originalArchive[idx % 32]
              : channel[idx];
        const hpHz =
          node.type === "overdrive"
            ? 155
            : node.type === "fuzz"
              ? 35
              : node.type === "ampCrunch"
                ? 95
                : 85;
        const hpCoeff = Math.exp((-2 * Math.PI * hpHz) / rate),
          dcAlpha = 1 - Math.exp((-2 * Math.PI * 12) / rate);
        const base =
          node.type === "overdrive"
            ? 1900
            : node.type === "hardDistortion"
              ? 2400
              : node.type === "fuzz"
                ? 2600
                : 1600;
        const bandwidth =
          node.type === "fuzz" ? 10300 : node.type === "hardDistortion" ? 10200 : 8200;
        let cachedFrame = -1,
          drive = 1,
          lpAlpha = 1,
          gate = 0,
          biasParameter = 0;
        for (let high = 0; high < length * factor + delay; high++) {
          const i = Math.floor(high / factor),
            phase = high % factor,
            frame = start + Math.min(i, length - 1);
          let /** @type {number} */ sample;
          if (phase === 0) sample = raw(i);
          else {
            sample = 0;
            const weights = phases[phase];
            for (let j = -12; j <= 12; j++) sample += raw(i + j) * weights[j + 12];
          }
          if (frame !== cachedFrame) {
            cachedFrame = frame;
            drive = db(ev.driveDb(frame));
            const tone = ev.tone(frame);
            const fc = clamp(
              base + Math.pow(tone, 1.15) * bandwidth,
              250,
              Math.min(15500, sampleRate * 0.47)
            );
            lpAlpha = 1 - Math.exp((-2 * Math.PI * fc) / rate);
            if (node.type === "fuzz") gate = ev.gate(frame);
            if (node.type === "ampCrunch") biasParameter = ev.bias(frame);
          }
          hp = hpCoeff * (hp + sample - previousIn);
          previousIn = sample;
          let shaped = 0;
          if (node.type === "overdrive") {
            const g = 1.65 * drive,
              b = 0.075;
            shaped = (Math.tanh(hp * g + b) - Math.tanh(b)) / Math.max(0.4, Math.tanh(g));
          } else if (node.type === "hardDistortion") {
            const v = hp * drive * 3.1;
            shaped = clamp(v, -0.66, 0.54) * 1.55;
          } else if (node.type === "fuzz") {
            const speed = Math.abs(hp) > envelope ? 0.00042 : 0.00006;
            envelope += (Math.abs(hp) - envelope) * speed;
            const bias = clamp((envelope - 0.12) * 0.47, -0.09, 0.17),
              g = 5.2 * drive;
            const u = clamp((hp * g + bias) * 1.3, -1, 1);
            const zero = clamp(bias * 1.3, -1, 1);
            shaped =
              Math.sign(u) * Math.pow(Math.abs(u), 0.76) -
              Math.sign(zero) * Math.pow(Math.abs(zero), 0.76);
            const threshold = gate * 0.05;
            const gateMultiplier =
              threshold > 0
                ? clamp((Math.abs(hp) - threshold) / Math.max(1e-6, threshold * 2), 0, 1)
                : 1;
            shaped *= gateMultiplier;
          } else {
            // ampCrunch: two dynamically coupled asymmetric gain stages
            const bias = biasParameter * 0.16,
              g = drive * 0.36;
            sag += (Math.abs(hp) - sag) * 0.00018;
            const compression = 1 / (1 + 1.5 * sag);
            const stage1 = Math.tanh(hp * g * compression + bias) - Math.tanh(bias);
            shaped = Math.tanh(stage1 * 1.34 - bias * 0.7) + Math.tanh(bias * 0.7);
          }
          post += lpAlpha * (shaped - post);
          if (node.type === "ampCrunch" || node.type === "hardDistortion") {
            post2 += lpAlpha * (post - post2);
          } else post2 = post;
          // Preserve the original signal's DC-free silence and counteract
          // asymmetric clipping bias, without coupling stereo channel states.
          dc += (post2 - dc) * dcAlpha;
          const processed = post2 - dc;
          ring[high % F] = processed;
          if (high < delay || (high - delay) % factor !== 0) continue;
          const index = (high - delay) / factor;
          if (index >= length) break;
          let filtered = 0;
          for (let k = 0; k < F; k++) filtered += taps[k] * ring[(high - k + F * 2) % F];
          const wet = ev.wet(start + index),
            outputGain = db(ev.outputDb(start + index)),
            dry = channel[index];
          originalArchive[index % 32] = dry;
          lastWritten = index;
          // Aligned in-place overwrite; original lookbehind is now protected.
          channel[index] = wet <= 0 ? dry : dry * (1 - wet) + filtered * outputGain * wet;
        }
      }
    }
    /* FX-PALETTE-01 · Tuning Resonator / Harmonic Memory (from Collective Memory): resonators on a pitch set over a root that is found in the
       audio itself (harmonic-sum on an averaged spectrum) or typed. Offline: the "memory" is the whole selection, not a guess per second. */
    function fftMag(/** @type {Float64Array} */ re) {
      return globalThis.__XenFFT.fftMag(re);
    }
    function detectRootHz(/** @type {Float32Array[]} */ data, /** @type {number} */ length) {
      const N = 8192;
      if (length < N / 2) return 110;
      const frames = Math.max(1, Math.min(48, Math.floor(length / N))),
        hop = frames > 1 ? Math.floor((length - N) / (frames - 1)) : 0,
        avg = new Float64Array(N / 2);
      for (let f = 0; f < frames; f++) {
        const re = new Float64Array(N),
          at = f * hop;
        for (let i = 0; i < N && at + i < length; i++) {
          let x = 0;
          for (const ch of data) x += ch[at + i];
          re[i] = (x / data.length) * (0.5 - 0.5 * Math.cos((TAU * i) / (N - 1)));
        }
        const m = fftMag(re);
        for (let k = 0; k < avg.length; k++) avg[k] += m[k];
      }
      const bin = sampleRate / N,
        /** @param {number} hz */ at = (hz) => {
          const k = hz / bin,
            a = Math.floor(k);
          return a + 1 < avg.length ? avg[a] * (1 - (k - a)) + avg[a + 1] * (k - a) : 0;
        };
      let best = 110,
        score = -1;
      for (let f0 = 40; f0 <= 500; f0 *= Math.pow(2, 1 / 48)) {
        let sc = 0;
        for (let h = 1; h <= 6; h++) sc += at(f0 * h) / h;
        if (sc > score) {
          score = sc;
          best = f0;
        }
      }
      return score > 0 ? best : 110;
    }
    function pitchSet(/** @type {number} */ set, root, edo, low, /** @type {number} */ high) {
      const out = [],
        add = (/** @type {number} */ f) => {
          if (f >= low && f <= high && f < sampleRate * 0.45) out.push(f);
        };
      const lists = [
        null,
        [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8],
        [1, 8 / 7, 7 / 6, 5 / 4, 4 / 3, 7 / 5, 3 / 2, 8 / 5, 7 / 4]
      ];
      if (set === 0) {
        for (let k = 1; root * k <= high && k <= 256; k++) add(root * k);
      } else if (set === 3 || set === 4) {
        const period = set === 4 ? 3 : 2,
          steps = set === 4 ? 13 : Math.max(5, Math.round(edo));
        for (let k = -200; k <= 400; k++) {
          const f = root * Math.pow(period, k / steps);
          if (f > high) break;
          add(f);
        }
      } else {
        for (let o = -8; o <= 10; o++) for (const r of /** @type {number[]} */ (lists[set])) add(root * r * Math.pow(2, o));
      }
      out.sort((a, b) => a - b);
      const MAX = 96;
      if (out.length <= MAX) return out;
      const step = out.length / MAX,
        thin = [];
      for (let i = 0; i < MAX; i++) thin.push(out[Math.floor(i * step)]);
      return thin;
    }
    /* FX-NET-03: set 5 = the open degrees of the Live Room grid (sent with the node as gridHz by the main thread); thinned like the other sets */
    function gridSet(hz, low, /** @type {number} */ high) {
      const out = (Array.isArray(hz) ? hz : [])
        .filter((f) => Number.isFinite(f) && f >= low && f <= high && f < sampleRate * 0.45)
        .sort((a, b) => a - b);
      const MAX = 96;
      if (out.length <= MAX) return out;
      const step = out.length / MAX,
        thin = [];
      for (let i = 0; i < MAX; i++) thin.push(out[Math.floor(i * step)]);
      return thin;
    }
    function tuningResonator(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start, /** @type {number} */ length) {
      const set = Math.round(clamp(node.params.set, 0, 5)),
        root = node.params.rootHz > 0 ? node.params.rootHz : detectRootHz(data, length),
        high = Math.max(node.params.lowHz * 1.01, node.params.highHz);
      const freqs =
          set === 5
            ? gridSet(node.gridHz, node.params.lowHz, high)
            : pitchSet(set, root, node.params.edo, node.params.lowHz, high),
        K = freqs.length;
      if (!K) return { root, count: 0 };
      const n = data[0].length,
        B = 64,
        spread = node.params.spreadCents;
      for (let c = 0; c < data.length; c++) {
        const x = data[c],
          res = new Float64Array(n),
          det = data.length > 1 ? Math.pow(2, ((c === 0 ? -1 : 1) * spread) / 2400) : 1;
        const st = new Float64Array(K * 4),
          co = new Float64Array(K * 5),
          gain = new Float64Array(K);
        for (let k = 0; k < K; k++)
          gain[k] = (1 / Math.sqrt(K)) * Math.pow(freqs[k] / Math.max(30, freqs[0]), -0.25);
        let lastMem = -1;
        for (let b0 = 0; b0 < n; b0 += B) {
          const mem = ev.memorySec(start + b0);
          if (Math.abs(mem - lastMem) > 1e-6) {
            lastMem = mem;
            for (let k = 0; k < K; k++) {
              const f = freqs[k] * det,
                q = clamp(f * mem * 0.4548, 0.5, 3000),
                cf = biquad("bandpass", f, q, 0);
              for (let j = 0; j < 5; j++) co[k * 5 + j] = cf[j];
            }
          }
          const e = Math.min(n, b0 + B);
          for (let i = b0; i < e; i++) {
            const xi = x[i];
            let sum = 0;
            for (let k = 0; k < K; k++) {
              const o = k * 4,
                q = k * 5,
                y =
                  co[q] * xi +
                  co[q + 1] * st[o] +
                  co[q + 2] * st[o + 1] -
                  co[q + 3] * st[o + 2] -
                  co[q + 4] * st[o + 3];
              st[o + 1] = st[o];
              st[o] = xi;
              st[o + 3] = st[o + 2];
              st[o + 2] = y;
              sum += y * gain[k];
            }
            res[i] = sum;
          }
        }
        /* level match: the resonance gets the RMS of the input over the selection (at most +30 dB), then Excite drives it */
        let ex = 0,
          er = 0;
        for (let i = 0; i < Math.min(n, length); i++) {
          ex += x[i] * x[i];
          er += res[i] * res[i];
        }
        const norm = er > 1e-20 ? Math.min(31.6, Math.sqrt(ex / er)) : 0;
        for (let i = 0; i < n; i++) {
          const frame = start + i,
            dr = 1 + ev.excite(frame) * 11,
            w = ev.wet(frame),
            r = res[i] * norm,
            y = dr > 1.0001 ? Math.tanh(r * dr) / Math.tanh(dr) : r;
          x[i] = x[i] * (1 - w) + y * w;
        }
      }
      return { root, count: K };
    }
    /* FX-PALETTE-01 · Material Resonator (from the Schwarmdeuter): resin resonance, fracture cracks, crossed stereo braid echo, low undercurrent;
       six material profiles; steered by the audio's own loudness (pressure), attacks (fracture) and brightness instead of particle states. */
    const MATERIALS = [
      { q: 16, spread: 1.45, shimmer: 1.55, bright: 1.18, fb: 0.34, stereo: 0.92, under: 0.24 },
      { q: 12, spread: 1.7, shimmer: 1.85, bright: 1.08, fb: 0.42, stereo: 0.84, under: 0.28 },
      { q: 10, spread: 1.18, shimmer: 1.06, bright: 0.92, fb: 0.3, stereo: 0.68, under: 0.44 },
      { q: 8, spread: 1.24, shimmer: 0.92, bright: 0.88, fb: 0.38, stereo: 0.78, under: 0.6 },
      { q: 6, spread: 1.1, shimmer: 0.74, bright: 0.78, fb: 0.22, stereo: 0.56, under: 0.18 },
      { q: 14, spread: 1.86, shimmer: 2.15, bright: 1.32, fb: 0.48, stereo: 1, under: 0.38 }
    ];
    function materialResonator(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start, /** @type {number} */ length) {
      const M = MATERIALS[Math.round(clamp(node.params.material, 0, 5))],
        n = data[0].length,
        B = 128,
        blocks = Math.ceil(n / B),
        C = data.length;
      /* analysis: per block RMS (pressure), its rise (fracture) and zero-crossing brightness, on the mono sum; normalised over the selection */
      const rms = new Float64Array(blocks),
        zc = new Float64Array(blocks);
      let peak = 1e-9;
      for (let b = 0; b < blocks; b++) {
        let s2 = 0,
          z = 0,
          prev = 0;
        const e = Math.min(n, (b + 1) * B);
        for (let i = b * B; i < e; i++) {
          let v = 0;
          for (const ch of data) v += ch[i];
          v /= C;
          s2 += v * v;
          if (v >= 0 !== prev >= 0) z++;
          prev = v;
        }
        rms[b] = Math.sqrt(s2 / Math.max(1, e - b * B));
        zc[b] = z / Math.max(1, e - b * B);
        if (rms[b] > peak) peak = rms[b];
      }
      const states = data.map(() => ({
        h: new Float64Array(16),
        rH: new Float64Array(4),
        rL: new Float64Array(4),
        u: new Float64Array(4)
      }));
      const dl = [
          Math.round(0.11 * sampleRate * (1 + (1 - M.stereo) * 0.2)),
          Math.round(0.16 * sampleRate)
        ],
        ring = [new Float64Array(dl[1] + 2), new Float64Array(dl[1] + 2)],
        tone = [0, 0];
      let pos = 0;
      const mult = [1, 1.5, 2.05, 2.8];
      let pS = 0.5,
        fS = 0,
        cS = 1000,
        prevR = 0;
      const run = (/** @type {number[]} */ co, /** @type {Float64Array} */ s, /** @type {number} */ o, /** @type {number} */ x) => {
        const y = co[0] * x + co[1] * s[o] + co[2] * s[o + 1] - co[3] * s[o + 2] - co[4] * s[o + 3];
        s[o + 1] = s[o];
        s[o] = x;
        s[o + 3] = s[o + 2];
        s[o + 2] = y;
        return y;
      };
      const wetIn = new Float64Array(C);
      for (let b = 0; b < blocks; b++) {
        const frame = start + b * B,
          fol = ev.follow(frame),
          amount = ev.wet(frame),
          crystal = ev.crystal(frame),
          fr = ev.fracture(frame),
          weave = ev.weave(frame),
          uc = ev.undercurrent(frame);
        const p = rms[b] / peak,
          rise = Math.max(0, rms[b] - prevR) / Math.max(1e-6, rms[b]);
        prevR = rms[b];
        const cent = clamp(zc[b] * sampleRate * 0.5, 90, 3800);
        pS += (0.5 * (1 - fol) + p * fol - pS) * 0.3;
        fS += (0.3 * (1 - fol) + Math.min(1, rise * 3) * fol - fS) * 0.45;
        cS += (1000 * (1 - fol) + cent * fol - cS) * 0.2;
        const centroid = clamp(cS * M.bright, 90, 3800),
          hq = M.q + crystal * 9,
          hv = (crystal * 0.6 + 0.25) * (0.4 + pS * 0.35);
        const hco = mult.map((m, k) =>
          biquad(
            "bandpass",
            clamp(centroid * m * (1 + (k - 1.5) * 0.04 * M.spread), 80, 8000),
            hq,
            0
          )
        );
        const fw = fS * fS * (3 - 2 * fS),
          riss = fr * (fw * 0.74 + pS * 0.18),
          rhp = biquad("highpass", 180 + fw * 3200 + pS * 700, 0.7, 0),
          rlp = biquad("lowpass", 2200 + (1 - fS) * 3200, 0.7, 0),
          rdrive = 1 + riss * 7 * M.shimmer;
        const fb = Math.min(0.82, M.fb * (0.5 + weave * 0.45)),
          toneA = Math.exp((-TAU * (1200 + centroid * 0.7)) / sampleRate),
          ulp = biquad("lowpass", 120 + pS * 580, 0.7, 0),
          ug = uc * M.under * (0.3 + pS * 0.5) * 2,
          makeup = 0.88 + amount * 0.18;
        const e = Math.min(n, (b + 1) * B);
        for (let i = b * B; i < e; i++) {
          for (let c = 0; c < C; c++) {
            const x = data[c][i],
              s = states[c];
            let h = 0;
            for (let k = 0; k < 4; k++)
              h += run(hco[k], s.h, k * 4, x) * (k === 0 ? 0.9 : k === 1 ? 1 : 0.72 - k * 0.08);
            const r = run(rlp, s.rL, 0, Math.tanh(run(rhp, s.rH, 0, x) * rdrive)) * riss,
              u = run(ulp, s.u, 0, x) * ug;
            wetIn[c] = h * hv * 3 + r + u;
          }
          /* braid: two delay lines, crossed feedback (L <- R, R <- L) through a one-pole tone filter */
          const rd = (/** @type {number} */ k) => ring[k][(pos - dl[k] + ring[k].length) % ring[k].length],
            yL = rd(0),
            yR = rd(1);
          tone[0] = yR + (tone[0] - yR) * toneA;
          tone[1] = yL + (tone[1] - yL) * toneA;
          const inL = data[0][i],
            inR = C > 1 ? data[1][i] : inL;
          ring[0][pos] = inL * weave * 0.6 + tone[0] * fb;
          ring[1][pos] = inR * weave * 0.6 + tone[1] * fb;
          pos = (pos + 1) % ring[0].length;
          for (let c = 0; c < C; c++) {
            const br = C > 1 ? (c === 0 ? yL : yR) : (yL + yR) * 0.5;
            data[c][i] =
              data[c][i] * (1 - amount * 0.34) + amount * 0.92 * makeup * (wetIn[c] + br);
          }
        }
      }
      return { material: Math.round(node.params.material) };
    }
    /* Continuous LFO wave: shape 0 = pure Sine, 0.5 = Triangle, 1 = soft anti-click Chop/Square. Returns [-1, 1]. */
    function lfoWave(/** @type {number} */ phase, shape) {
      const s = Math.sin(phase);
      if (shape <= 1e-6) return s;
      const u = (((phase / TAU) % 1) + 1) % 1;
      const tri = u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4;
      if (shape <= 0.5) {
        const t = shape * 2;
        return s + (tri - s) * t;
      }
      const sq = Math.tanh(s * 14) / Math.tanh(14);
      const t = (shape - 0.5) * 2;
      return tri + (sq - tri) * t;
    }
    /* FX-PALETTE-01 · Wavefolder (4x polyphase windowed-sinc oversampling + 65-tap FIR decimation + post-tone + DC blocker) */
    function wavefolder(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      const factor = 4,
        taps = distortionFIR4,
        phases = sincPhases4,
        rate = sampleRate * factor,
        delay = (taps.length - 1) / 2,
        F = taps.length;
      const dcAlpha = 1 - Math.exp((-TAU * 10) / rate);
      const fold = (/** @type {number} */ x, /** @type {number} */ shape) => {
        const sn = Math.sin(x * Math.PI * 0.5);
        let t = (((x + 1) % 4) + 4) % 4;
        t = t < 2 ? t - 1 : 3 - t;
        return sn * (1 - shape) + t * shape;
      };
      for (const channel of data) {
        const length = channel.length,
          ring = new Float64Array(F),
          originalArchive = new Float64Array(32);
        let lastWritten = -1,
          post = 0,
          dc = 0,
          cachedFrame = -1,
          drive = 1,
          shape = 0.3,
          bias = 0,
          biasZero = 0,
          lpAlpha = 1;
        const raw = (/** @type {number} */ idx) =>
          idx < 0 || idx >= length
            ? 0
            : idx <= lastWritten
              ? originalArchive[idx % 32]
              : channel[idx];
        for (let high = 0; high < length * factor + delay; high++) {
          const i = Math.floor(high / factor),
            phase = high % factor,
            frame = start + Math.min(i, length - 1);
          let /** @type {number} */ sample;
          if (phase === 0) sample = raw(i);
          else {
            sample = 0;
            const weights = phases[phase];
            for (let j = -12; j <= 12; j++) sample += raw(i + j) * weights[j + 12];
          }
          if (frame !== cachedFrame) {
            cachedFrame = frame;
            drive = db(ev.driveDb(frame));
            shape = ev.shape(frame);
            bias = ev.symmetry(frame) * 0.5;
            biasZero = fold(bias, shape);
            const tone = ev.tone(frame),
              fc = clamp(900 * Math.pow(21, tone), 900, Math.min(18500, sampleRate * 0.47));
            lpAlpha = tone >= 0.995 ? 1 : 1 - Math.exp((-TAU * fc) / rate);
          }
          const folded = fold(sample * drive + bias, shape) - biasZero;
          post += lpAlpha * (folded - post);
          dc += (post - dc) * dcAlpha;
          ring[high % F] = post - dc;
          if (high < delay || (high - delay) % factor !== 0) continue;
          const index = (high - delay) / factor;
          if (index >= length) break;
          let filtered = 0;
          for (let k = 0; k < F; k++) filtered += taps[k] * ring[(high - k + F * 2) % F];
          const w = ev.wet(start + index),
            dry = channel[index];
          originalArchive[index % 32] = dry;
          lastWritten = index;
          channel[index] = w <= 0 ? dry : dry * (1 - w) + filtered * w;
        }
      }
    }
    /* Upgraded Saturation (4x polyphase windowed-sinc oversampling + Soft / Tape / Tube character + post-tone + DC blocker) */
    function processSaturation(/** @type {Float32Array[]} */ data, node, ev, /** @type {number} */ start) {
      const mode = Math.round(clamp(node.params.mode ?? 0, 0, 2));
      const factor = 4,
        taps = distortionFIR4,
        phases = sincPhases4,
        rate = sampleRate * factor,
        delay = (taps.length - 1) / 2,
        F = taps.length;
      const dcAlpha = 1 - Math.exp((-TAU * 10) / rate);
      for (const channel of data) {
        const length = channel.length,
          ring = new Float64Array(F),
          originalArchive = new Float64Array(32);
        let lastWritten = -1,
          post = 0,
          dc = 0,
          tapeMem = 0,
          cachedFrame = -1,
          drive = 1,
          normal = 1,
          amount = 0,
          lpAlpha = 1;
        const raw = (/** @type {number} */ idx) =>
          idx < 0 || idx >= length
            ? 0
            : idx <= lastWritten
              ? originalArchive[idx % 32]
              : channel[idx];
        for (let high = 0; high < length * factor + delay; high++) {
          const i = Math.floor(high / factor),
            phase = high % factor,
            frame = start + Math.min(i, length - 1);
          let /** @type {number} */ sample;
          if (phase === 0) sample = raw(i);
          else {
            sample = 0;
            const weights = phases[phase];
            for (let j = -12; j <= 12; j++) sample += raw(i + j) * weights[j + 12];
          }
          if (frame !== cachedFrame) {
            cachedFrame = frame;
            drive = db(ev.driveDb(frame));
            normal = Math.max(1e-6, Math.tanh(drive));
            amount = 1 - 1 / drive;
            const tone = ev.tone(frame),
              fc = clamp(1200 * Math.pow(16, tone), 1200, Math.min(18500, sampleRate * 0.47));
            lpAlpha = tone >= 0.995 ? 1 : 1 - Math.exp((-TAU * fc) / rate);
          }
          let /** @type {number} */ shaped;
          if (amount <= 1e-6) {
            shaped = sample;
          } else if (mode === 1) {
            // Tape (Warm): gentle hysteresis memory + soft-knee algebraic saturation
            const pre = sample * drive + 0.12 * tapeMem;
            const sat = pre / Math.pow(1 + Math.pow(Math.abs(pre), 1.6), 0.625);
            tapeMem = tapeMem * 0.85 + sat * 0.15;
            const ref = drive / Math.pow(1 + Math.pow(drive, 1.6), 0.625);
            shaped = sample + (sat / Math.max(0.25, ref) - sample) * amount;
          } else if (mode === 2) {
            // Tube (Asymmetric triode): warm 2nd harmonic asymmetry
            const b = 0.18 * amount;
            const sat = (Math.tanh(sample * drive + b) - Math.tanh(b)) / normal;
            shaped = sample + (sat - sample) * amount;
          } else {
            // Soft (Clean): symmetric tanh saturation
            shaped = sample + (Math.tanh(sample * drive) / normal - sample) * amount;
          }
          post += lpAlpha * (shaped - post);
          dc += (post - dc) * dcAlpha;
          ring[high % F] = mode === 2 ? post - dc : post;
          if (high < delay || (high - delay) % factor !== 0) continue;
          const index = (high - delay) / factor;
          if (index >= length) break;
          let filtered = 0;
          for (let k = 0; k < F; k++) filtered += taps[k] * ring[(high - k + F * 2) % F];
          const wet = ev.wet(start + index),
            dry = channel[index];
          originalArchive[index % 32] = dry;
          lastWritten = index;
          channel[index] = wet <= 0 ? dry : dry * (1 - wet) + filtered * wet;
        }
      }
    }
    function processSimple(
      /** @type {Float32Array[]} */ data,
      node,
      ev,
      /** @type {number} */ start,
      /** @type {number} */ originalLength,
      /** @type {number[]} */ channelIndices,
      allChannels,
      channelOrigin = 0
    ) {
      let phase = 0;
      for (let i = 0; i < data[0].length; i++) {
        const frame = start + i;
        if (node.type === "gain") {
          const gain = db(ev.gainDb(frame));
          for (const channel of data) channel[i] *= gain;
        } else if (node.type === "fadeIn" || node.type === "fadeOut") {
          const t = originalLength <= 1 ? 1 : i / (originalLength - 1);
          const gain = Math.pow(node.type === "fadeIn" ? t : 1 - t, ev.curve(frame));
          for (const channel of data) channel[i] *= gain;
        } else if (node.type === "tremolo") {
          const depth = ev.depth(frame),
            shape = ev.shape(frame),
            stereoRad = (ev.stereoPhase(frame) * Math.PI) / 180;
          for (let c = 0; c < data.length; c++) {
            const lfo = lfoWave(phase + c * stereoRad - Math.PI * 0.5, shape);
            const gain = 1 - depth * (0.5 - 0.5 * lfo);
            data[c][i] *= gain;
          }
          phase = (phase + (TAU * ev.rateHz(frame)) / sampleRate) % TAU;
        } else if (node.type === "pan") {
          const pan = ev.pan(frame);
          for (let c = 0; c < data.length; c++) {
            const index = channelIndices[c];
            data[c][i] *=
              index === 0 && pan > 0
                ? Math.cos((pan * Math.PI) / 2)
                : index === 1 && pan < 0
                  ? Math.cos((pan * Math.PI) / 2)
                  : 1;
          }
        } else if (node.type === "width") {
          const left = allChannels[0][frame - channelOrigin],
            right = allChannels[1][frame - channelOrigin],
            mid = (left + right) * 0.5,
            side = (left - right) * 0.5 * ev.width(frame);
          for (let c = 0; c < data.length; c++)
            data[c][i] = channelIndices[c] === 0 ? mid + side : mid - side;
        }
      }
    }
    /* Click-safe dry<->wet raised-cosine edge blend for partial mid-file selections (never touches full-file renders or neutral bypasses). */
    const EDGE_BLEND_TYPES = new Set([
      "compressor",
      "gate",
      "phaser",
      "tremolo",
      "distortion",
      "overdrive",
      "hardDistortion",
      "fuzz",
      "ampCrunch",
      "wavefolder",
      "deess",
      "exciter",
      "bassEnhancer",
      "transientShaper",
      "multibandCompressor",
      "bitcrusher",
      "ringMod",
      "freqShift",
      "vibrato",
      "autoPan"
    ]);
    function blendSelectionEdges(/** @type {Float32Array[]} */ data, drySource, /** @type {number} */ start, /** @type {number} */ selectionLength, totalFrames, /** @type {number} */ tail) {
      if (selectionLength < 8) return;
      const leftSeam = start > 0,
        rightSeam = tail === 0 && start + selectionLength < totalFrames;
      if (!leftSeam && !rightSeam) return;
      const edge = Math.max(
        2,
        Math.min(Math.round(sampleRate * 0.0025), Math.floor(selectionLength / 2))
      );
      if (leftSeam) {
        for (let i = 0; i < edge; i++) {
          const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / edge);
          for (let c = 0; c < data.length; c++) {
            const d = drySource[c][i];
            data[c][i] = d + (data[c][i] - d) * w;
          }
        }
      }
      if (rightSeam) {
        for (let i = 0; i < edge; i++) {
          const at = selectionLength - 1 - i,
            w = 0.5 - 0.5 * Math.cos((Math.PI * i) / edge);
          for (let c = 0; c < data.length; c++) {
            const d = drySource[c][at];
            data[c][at] = d + (data[c][at] - d) * w;
          }
        }
      }
    }
    function metrics(channels) {
      return channels.map((channel) => {
        let peak = 0,
          sum = 0,
          clippedCount = 0;
        for (let i = 0; i < channel.length; i++) {
          const value = channel[i];
          if (!Number.isFinite(value))
            fail("The DSP produced non-finite samples; the result is discarded.");
          peak = Math.max(peak, Math.abs(value));
          sum += value * value;
          if (Math.abs(value) > 1) clippedCount++;
        }
        return { peak, rms: channel.length ? Math.sqrt(sum / channel.length) : 0, clippedCount };
      });
    }
    // W27/P4: serial wet processing is deliberately enabled only for nodes
    // sharing one explicit source range. Distinct targets retain W26 semantics.
    // The purple selection is always the source; it is never expanded.
    function serialWetRange(job) {
      if (job.tailMode === "truncate" || job.nodes.length < 2) return null;
      const active = job.nodes.filter((node) => node.enabled !== false && node.bypass !== true);
      if (active.length < 2) return null;
      const source = active[0].targetRange || job.range;
      if (
        !source ||
        !Number.isSafeInteger(source.start) ||
        !Number.isSafeInteger(source.end) ||
        source.start < 0 ||
        source.end <= source.start ||
        source.end > job.channels[0].length
      )
        return null;
      for (const node of active) {
        const range = node.targetRange || job.range;
        if (!range || range.start !== source.start || range.end !== source.end) return null;
      }
      // Only routes which can generate a tail need the separate wet lane.
      if (
        !active.some((node) =>
          ["delay", "reverb", "flanger", "chorus", "tuningResonator", "materialResonator"].includes(
            node.type
          )
        )
      )
        return null;
      return source;
    }
    function executeSerialWet(job, onProgress, source) {
      sampleRate = job.sampleRate;
      const original = job.channels,
        originalFrames = original[0].length;
      const start = source.start,
        selectionLength = source.end - start;
      let wet = original.map((ch) => new Float32Array(ch.subarray(start, source.end)));
      let wetFrames = selectionLength,
        processedStages = 0;
      const reports = [];
      onProgress(0);
      for (let index = 0; index < job.nodes.length; index++) {
        const raw = job.nodes[index];
        if (raw.enabled === false || raw.bypass === true) {
          reports.push({ id: raw.id, type: raw.type, bypassed: true });
          onProgress((index + 1) / job.nodes.length);
          continue;
        }
        const node = prepare(raw),
          indices = selectedIndices(node, original.length);
        if (neutral(node, original.length)) {
          reports.push({ id: node.id, type: node.type, neutral: true });
          onProgress((index + 1) / job.nodes.length);
          continue;
        }
        const tail = tailFrames(node),
          size = wetFrames + tail;
        // Bound the entire serial working set, not merely one node's scratch.
        const scratchBytes =
          (size + wetFrames) * original.length * 4 + (node.type === "limiter" ? wetFrames * 20 : 0);
        if (
          !Number.isSafeInteger(size) ||
          scratchBytes > 512 * 1024 * 1024 ||
          start + size > 268435456
        )
          fail(
            "The serial effect chain exceeds the W01 working memory limit (512 MiB of temporary DSP data). Please edit a smaller range."
          );
        const data = indices.map((c) => {
          const result = new Float32Array(size);
          result.set(wet[c].subarray(0, wetFrames));
          return result;
        });
        const needEdge =
          EDGE_BLEND_TYPES.has(node.type) &&
          (start > 0 || (tail === 0 && start + wetFrames < originalFrames));
        const dryCopy = needEdge ? indices.map((c) => wet[c].subarray(0, wetFrames)) : null;
        const ev = evaluators(node, start);
        if (
          ["lowpass", "highpass", "bandpass", "notch", "peaking", "lowshelf", "highshelf"].includes(
            node.type
          )
        )
          processSelectionFilter(data, node, ev, start, indices, original, {
            input: wet,
            first: processedStages === 0,
            selectionLength
          });
        else if (["compressor", "limiter", "gate"].includes(node.type))
          dynamics(data, node, ev, start);
        else if (["delay", "flanger", "chorus"].includes(node.type)) delay(data, node, ev, start);
        else if (node.type === "reverb") reverb(data, node, ev, start);
        else if (node.type === "phaser") phaser(data, node, ev, start);
        else if (node.type === "wavefolder") wavefolder(data, node, ev, start);
        else if (node.type === "distortion") processSaturation(data, node, ev, start);
        else if (node.type === "tuningResonator")
          node.__detail = tuningResonator(data, node, ev, start, selectionLength);
        else if (node.type === "materialResonator")
          node.__detail = materialResonator(data, node, ev, start, selectionLength);
        else if (["overdrive", "hardDistortion", "fuzz", "ampCrunch"].includes(node.type))
          processGuitarDistortion(data, node, ev, start);
        else if (repair && repair.has(node.type)) {
          const lane = wet,
            frames = wetFrames;
          node.__detail = repair.process(node.type, data, node, ev, start, {
            sampleRate,
            indices,
            selectionLength: Math.min(selectionLength, data[0].length),
            hasAfter: source.end < originalFrames,
            read: (c, f) => {
              const i = f - start;
              if (i >= 0 && i < frames) return lane[c][i];
              return f >= 0 && f < originalFrames ? original[c][f] : 0;
            },
            dry: (c, f) => {
              const i = f - start;
              if (i >= 0 && i < frames) return lane[c][i];
              return f >= 0 && f < originalFrames ? original[c][f] : 0;
            }
          });
        } else processSimple(data, node, ev, start, wetFrames, indices, wet, start);
        if (dryCopy) blendSelectionEdges(data, dryCopy, start, wetFrames, originalFrames, tail);
        if (tail) {
          const fade = Math.min(tail, Math.ceil(sampleRate * 0.02));
          for (const channel of data)
            for (let i = 0; i < fade; i++)
              channel[size - fade + i] *= (fade - 1 - i) / Math.max(1, fade - 1);
        }
        const selected = new Map(indices.map((c, i) => [c, data[i]]));
        wet = wet.map((channel, c) => {
          if (selected.has(c)) return selected.get(c);
          if (size === wetFrames) return channel;
          const expanded = new Float32Array(size);
          expanded.set(channel);
          return expanded;
        });
        wetFrames = size;
        processedStages++;
        reports.push({
          id: node.id,
          type: node.type,
          start,
          end: source.end,
          wetFrames,
          tailFrames: tail,
          tailCapped: tail >= MAX_TAIL_SECONDS * sampleRate,
          ...(node.__detail ? { detail: node.__detail } : {})
        });
        onProgress((index + 1) / job.nodes.length);
      }
      // Only now mix the processed wet lane back with *original* outside dry.
      // This prevents downstream nonlinear processors touching unrelated audio.
      const outputFrames =
        job.tailMode === "extend" ? Math.max(originalFrames, start + wetFrames) : originalFrames;
      const channels = original.map((sourceChannel, c) => {
        const output =
          outputFrames > originalFrames ? new Float32Array(outputFrames) : sourceChannel;
        if (output !== sourceChannel) output.set(sourceChannel);
        const copied = Math.min(selectionLength, outputFrames - start);
        if (copied > 0) output.set(wet[c].subarray(0, copied), start);
        const available = Math.max(0, Math.min(wetFrames, outputFrames - start));
        for (let i = selectionLength; i < available; i++) output[start + i] += wet[c][i];
        return output;
      });
      const channelMetrics = metrics(channels);
      onProgress(1);
      return {
        jobId: job.jobId,
        documentId: job.documentId,
        revision: job.revision,
        sampleRate,
        channels,
        frames: channels[0].length,
        metrics: {
          channels: channelMetrics,
          peak: Math.max(...channelMetrics.map((c) => c.peak)),
          clippedCount: channelMetrics.reduce((s, c) => s + c.clippedCount, 0),
          originalFrames,
          tailMode: job.tailMode,
          effects: reports
        }
      };
    }
    function execute(job, onProgress) {
      const serialRange = serialWetRange(job);
      if (serialRange) return executeSerialWet(job, onProgress, serialRange);
      sampleRate = job.sampleRate;
      let channels = job.channels;
      const originalFrames = channels[0].length,
        originalRange = job.range;
      const reports = [];
      onProgress(0);
      for (let index = 0; index < job.nodes.length; index++) {
        const raw = job.nodes[index];
        if (raw.enabled === false || raw.bypass === true) {
          reports.push({ id: raw.id, type: raw.type, bypassed: true });
          onProgress((index + 1) / Math.max(1, job.nodes.length));
          continue;
        }
        const node = prepare(raw),
          indices = selectedIndices(node, channels.length);
        if (neutral(node, channels.length)) {
          reports.push({ id: node.id, type: node.type, neutral: true });
          onProgress((index + 1) / Math.max(1, job.nodes.length));
          continue;
        }
        const range = node.targetRange || originalRange;
        const start = clamp(range.start, 0, channels[0].length),
          end = clamp(range.end, start, channels[0].length),
          length = end - start;
        if (!length) {
          onProgress((index + 1) / Math.max(1, job.nodes.length));
          continue;
        }
        const tail = job.tailMode === "truncate" ? 0 : tailFrames(node),
          size = length + tail;
        const scratchBytes =
          size * indices.length * 4 + (node.type === "limiter" ? length * 20 : 0);
        if (scratchBytes > 512 * 1024 * 1024)
          fail(
            "The effect selection exceeds the W01 working memory limit (512 MiB of temporary DSP data). Please edit a smaller range."
          );
        const data = indices.map((c) => {
          const result = new Float32Array(size);
          result.set(channels[c].subarray(start, end));
          return result;
        });
        const needEdge =
          EDGE_BLEND_TYPES.has(node.type) &&
          (start > 0 || (tail === 0 && end < channels[0].length));
        const dryCopy = needEdge ? indices.map((c) => channels[c].subarray(start, end)) : null;
        const ev = evaluators(node, start);
        if (
          ["lowpass", "highpass", "bandpass", "notch", "peaking", "lowshelf", "highshelf"].includes(
            node.type
          )
        )
          processSelectionFilter(data, node, ev, start, indices, channels);
        else if (["compressor", "limiter", "gate"].includes(node.type))
          dynamics(data, node, ev, start);
        else if (["delay", "flanger", "chorus"].includes(node.type)) delay(data, node, ev, start);
        else if (node.type === "reverb") reverb(data, node, ev, start);
        else if (node.type === "phaser") phaser(data, node, ev, start);
        else if (node.type === "wavefolder") wavefolder(data, node, ev, start);
        else if (node.type === "distortion") processSaturation(data, node, ev, start);
        else if (node.type === "tuningResonator")
          node.__detail = tuningResonator(data, node, ev, start, length);
        else if (node.type === "materialResonator")
          node.__detail = materialResonator(data, node, ev, start, length);
        else if (["overdrive", "hardDistortion", "fuzz", "ampCrunch"].includes(node.type))
          processGuitarDistortion(data, node, ev, start);
        else if (repair && repair.has(node.type)) {
          const all = channels,
            read = (c, f) => (f >= 0 && f < all[0].length && all[c] ? all[c][f] : 0);
          node.__detail = repair.process(node.type, data, node, ev, start, {
            sampleRate,
            indices,
            selectionLength: length,
            hasAfter: end < all[0].length,
            read,
            dry: read
          });
        } else processSimple(data, node, ev, start, length, indices, channels);
        if (dryCopy) blendSelectionEdges(data, dryCopy, start, length, channels[0].length, tail);
        if (tail) {
          const fade = Math.min(tail, Math.ceil(sampleRate * 0.02));
          for (const channel of data)
            for (let i = 0; i < fade; i++)
              channel[size - fade + i] *= (fade - 1 - i) / Math.max(1, fade - 1);
        }
        const resultFrames =
          job.tailMode === "extend"
            ? Math.max(channels[0].length, start + size)
            : channels[0].length;
        if (resultFrames > channels[0].length)
          channels = channels.map((channel) => {
            const expanded = new Float32Array(resultFrames);
            expanded.set(channel);
            return expanded;
          });
        for (let c = 0; c < indices.length; c++) {
          const target = channels[indices[c]],
            processed = data[c];
          target.set(processed.subarray(0, length), start);
          for (let i = length; i < size && start + i < target.length; i++)
            target[start + i] += processed[i];
        }
        reports.push({
          id: node.id,
          type: node.type,
          start,
          end,
          tailFrames: tail,
          tailCapped: tail >= MAX_TAIL_SECONDS * sampleRate,
          ...(node.__detail ? { detail: node.__detail } : {})
        });
        onProgress((index + 1) / Math.max(1, job.nodes.length));
      }
      const channelMetrics = metrics(channels);
      onProgress(1);
      return {
        jobId: job.jobId,
        documentId: job.documentId,
        revision: job.revision,
        sampleRate,
        channels,
        frames: channels[0].length,
        metrics: {
          channels: channelMetrics,
          peak: Math.max(...channelMetrics.map((c) => c.peak)),
          clippedCount: channelMetrics.reduce((s, c) => s + c.clippedCount, 0),
          originalFrames,
          tailMode: job.tailMode,
          effects: reports
        }
      };
    }
    return { execute };
  }

  const registry = makeRegistry();
  function deepFreeze(value) {
    Object.freeze(value);
    Object.values(value).forEach((item) => {
      if (item && typeof item === "object" && !Object.isFrozen(item)) deepFreeze(item);
    });
    return value;
  }
  deepFreeze(registry);
  const jobs = new Map();
  let workerURL = null,
    serial = 0;
  function abortError(message) {
    const error = new Error(message || "Render cancelled.");
    error.name = "AbortError";
    return error;
  }
  function validateRange(range, frames) {
    if (
      !range ||
      !Number.isSafeInteger(range.start) ||
      !Number.isSafeInteger(range.end) ||
      range.start < 0 ||
      range.end < range.start ||
      range.end > frames
    )
      throw new RangeError("Invalid frame range.");
  }
  /* FX-NET-01 · graph effects: devices of other rooms (Psy Lab worklet, Multitrack Web Audio buses) rendered offline on the main thread with the SAME
     selection / tail / write-back rules as the worker effects (selection replaced, tail overlaid or extending the document, 20 ms tail fade). */
  const lazyRoom = (/** @type {string} */ name) => {
    try {
      return typeof __xenLoadDeferred === "function" ? __xenLoadDeferred(name) : null;
    } catch {
      return null;
    }
  };
  const OfflineCtx = () => global.OfflineAudioContext || global.webkitOfflineAudioContext;
  async function renderNodeGraph(chs, sr, build) {
    const Off = OfflineCtx();
    if (!Off) throw new Error("This browser has no OfflineAudioContext.");
    const n = chs[0].length,
      /** @type {OfflineAudioContext} */ ctx = new Off(2, n, sr),
      buf = ctx.createBuffer(2, n, sr);
    buf.copyToChannel(chs[0], 0);
    buf.copyToChannel(chs[1] || chs[0], 1);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    await build(ctx, src, ctx.destination);
    src.start(0);
    const /** @type {AudioBuffer} */ out = await ctx.startRendering();
    return chs.map((_, c) => new Float32Array(out.getChannelData(chs.length === 1 ? 0 : c)));
  }
  const GRAPH = Object.freeze({
    psyLabFx: {
      tail: () => 8,
      options: {
        patch: () => {
          const m = lazyRoom("psylab");
          return m?.fxPatches ? m.fxPatches().map((x) => x.name) : [];
        }
      },
      async run(chs, sr, v) {
        const m = lazyRoom("psylab");
        if (!m?.fxRender) throw new Error("The Psy Lab engine is not available.");
        const list = m.fxPatches(),
          pat = list[Math.round(v.patch)] || list[0];
        return m.fxRender({
          channels: chs,
          sampleRate: sr,
          params: pat.params,
          res: Math.round(v.crystalOn) === 0 && m.gridRes ? m.gridRes() : [220],
          mix: v.wet
        });
      }
    },
    spiralFx: {
      tail: (v) =>
        0.31 *
          (v.feedback > 0 ? Math.min(40, Math.ceil(Math.log(0.001) / Math.log(v.feedback))) : 1) +
        0.5,
      run(chs, sr, v) {
        const m = lazyRoom("multitrack")?.NodeFx;
        if (!m) throw new Error("The Multitrack devices are not available.");
        return renderNodeGraph(chs, sr, (/** @type {BaseAudioContext} */ ctx, src, dest) => {
          const dry = ctx.createGain(),
            wet = ctx.createGain();
          dry.gain.value = 1 - v.wet;
          wet.gain.value = v.wet;
          src.connect(dry);
          dry.connect(dest);
          const bus = m.buildSpiralBus(ctx, v, wet);
          src.connect(bus.input);
          wet.connect(dest);
        });
      }
    },
    masterStripFx: {
      tail: () => 0.05,
      run(chs, sr, v) {
        const m = lazyRoom("multitrack")?.NodeFx;
        if (!m) throw new Error("The Multitrack devices are not available.");
        return renderNodeGraph(chs, sr, (ctx, src, dest) => {
          const st = m.buildMasterStrip(ctx, { ...v, on: true });
          src.connect(st.input);
          st.output.connect(dest);
        });
      }
    },
    vstPlugin: {
      customTail: true,
      tail: (v) => (v.tailSec > 0 ? v.tailSec : 4),
      async run(chs, sr, v, node, ctx) {
        const wp = global.__XenDesktop?.wavePlugin;
        if (!wp?.renderOffline)
          throw new Error("VST3 / LV2 / AU plug-ins are available in the XenSonar Desktop app.");
        if (!node?.pluginId) return chs.map((c) => new Float32Array(c));
        const tailSec = ctx?.tailMode === "truncate" ? 0 : v.tailSec > 0 ? v.tailSec : -1;
        const res = await wp.renderOffline({
          pluginId: node.pluginId,
          stageKey: node.vstStageKey || "",
          stateB64: node.vstStateB64 || "",
          channels: chs,
          sampleRate: sr,
          tailSec,
          signal: ctx?.signal
        });
        return res.channels;
      }
    }
  });
  function graphOptions(type, key) {
    const g = GRAPH[type];
    if (g?.options?.[key])
      try {
        return g.options[key]();
      } catch {
        return [];
      }
    const d = registry[type]?.params?.[key];
    return d?.options || null;
  }
  /* FX-NET-04: the Mix of a room device follows its automation lane: the device renders fully wet, the Wave Editor mixes per sample (one place for all devices) */
  function laneEval(node, /** @type {string} */ key, def) {
    const lane = node.automation?.[key],
      d = registry[node.type]?.params?.[key],
      lo = d?.min ?? 0,
      hi = d?.max ?? 1,
      c = (x) => Math.max(lo, Math.min(hi, x));
    const pts = Array.isArray(lane?.points)
      ? lane.points
          .filter((q) => Number.isFinite(q?.frame) && Number.isFinite(q?.value))
          .slice()
          .sort((a, b) => a.frame - b.frame)
      : [];
    if (!pts.length) return null;
    const hold = lane.interpolation === "hold";
    let k = 0;
    return (/** @type {number} */ f) => {
      if (f <= pts[0].frame) return c(pts[0].value);
      if (k > 0 && pts[k].frame > f) k = 0;
      while (k + 1 < pts.length && pts[k + 1].frame <= f) k++;
      const a = pts[k],
        b = pts[k + 1];
      if (!b || hold) return c(a.value);
      return c(a.value + ((b.value - a.value) * (f - a.frame)) / Math.max(1, b.frame - a.frame));
    };
  }
  function graphParams(node) {
    const spec = registry[node.type],
      v = {};
    for (const k of Object.keys(spec.params)) {
      const d = spec.params[k],
        raw = node.params?.[k];
      v[k] = Math.max(d.min, Math.min(d.max, Number.isFinite(raw) ? raw : d.default));
    }
    return v;
  }
  async function runGraphNode(channels, node, request, options) {
    const g = GRAPH[node.type],
      v = graphParams(node),
      frames = channels[0].length,
      range = node.targetRange || request.range,
      start = Math.max(0, Math.min(range.start, frames)),
      end = Math.max(start, Math.min(range.end, frames)),
      length = end - start;
    const wetAt = laneEval(node, "wet");
    if (
      !length ||
      node.enabled === false ||
      node.bypass === true ||
      (!wetAt && v.wet !== undefined && v.wet <= 0) ||
      (node.type === "vstPlugin" && !node.pluginId)
    )
      return { channels, report: { id: node.id, type: node.type, neutral: true } };
    const idx =
      channels.length === 2 && node.channels === "L"
        ? [0]
        : channels.length === 2 && node.channels === "R"
          ? [1]
          : channels.map((_, i) => i);
    const maxTailSec = global.__XenDesktop?.isDesktop ? 60 : 20;
    const mode = request.tailMode || "truncate";
    let tail = 0,
      size = length,
      out;
    if (g.customTail) {
      const drySlice = idx.map((c) => channels[c].subarray(start, end));
      const full = await g.run(drySlice, request.sampleRate, { ...v, wet: 1 }, node, {
        tailMode: mode,
        maxTailSec,
        signal: options?.signal
      });
      const outDbAt = laneEval(node, "outputDb"),
        constGain = Math.pow(10, (v.outputDb || 0) / 20);
      size =
        mode === "truncate"
          ? length
          : Math.max(
              length,
              Math.min(
                length + Math.ceil(maxTailSec * request.sampleRate),
                full[0]?.length || length
              )
            );
      tail = Math.max(0, size - length);
      out = idx.map((_, k) => {
        const dry = drySlice[k],
          wetCh = full[k] || full[0],
          y = new Float32Array(size);
        for (let i = 0; i < size; i++) {
          const w = wetAt ? wetAt(start + i) : (v.wet ?? 1),
            og = outDbAt ? Math.pow(10, outDbAt(start + i) / 20) : constGain,
            dVal = i < length ? dry[i] : 0,
            wVal = wetCh && i < wetCh.length && Number.isFinite(wetCh[i]) ? wetCh[i] * og : 0;
          y[i] = dVal * (1 - w) + wVal * w;
        }
        return y;
      });
    } else {
      tail =
        mode === "truncate" ? 0 : Math.ceil(Math.min(maxTailSec, g.tail(v)) * request.sampleRate);
      size = length + tail;
      const input = idx.map((c) => {
        const a = new Float32Array(size);
        a.set(channels[c].subarray(start, end));
        return a;
      });
      const full = await g.run(input, request.sampleRate, { ...v, wet: 1 }, node, {
        tailMode: mode,
        maxTailSec,
        signal: options?.signal
      });
      out = full.map((ch, k) => {
        const x = input[k],
          y = new Float32Array(size);
        for (let i = 0; i < size; i++) {
          const w = wetAt ? wetAt(start + i) : (v.wet ?? 1);
          y[i] = x[i] * (1 - w) + ch[i] * w;
        }
        return y;
      });
    }
    if (tail) {
      const fade = Math.min(tail, Math.ceil(request.sampleRate * 0.02));
      for (const ch of out)
        for (let i = 0; i < fade; i++)
          ch[size - fade + i] *= (fade - 1 - i) / Math.max(1, fade - 1);
    }
    const resultFrames = mode === "extend" ? Math.max(frames, start + size) : frames;
    let next = channels.map((c) => {
      const a = new Float32Array(resultFrames);
      a.set(c);
      return a;
    });
    for (let k = 0; k < idx.length; k++) {
      const t = next[idx[k]],
        o = out[k];
      for (let i = 0; i < length; i++) t[start + i] = Number.isFinite(o[i]) ? o[i] : 0;
      for (let i = length; i < size && start + i < t.length; i++)
        if (Number.isFinite(o[i])) t[start + i] += o[i];
    }
    return {
      channels: next,
      report: {
        id: node.id,
        type: node.type,
        start,
        end,
        tailFrames: tail,
        engine: node.type === "vstPlugin" ? "native-vst" : "graph"
      }
    };
  }
  /* the public render: worker nodes in runs, graph nodes in between; a final worker pass (also with no nodes) measures peaks and clips as before */
  /* FX-NET-03: a Tuning Resonator on the Live Room grid gets the grid's open degrees (Hz) with its node; the worker never reads the grid itself */
  const withGrid = (node) =>
    node?.type === "tuningResonator" && Math.round(Number(node.params?.set)) === 5
      ? { ...node, gridHz: lazyRoom("psylab")?.gridHz?.() || [] }
      : node;
  async function renderStaged(request, options) {
    options = options || {};
    if (Array.isArray(request?.nodes) && request.nodes.some((n) => n?.type === "tuningResonator"))
      request = { ...request, nodes: request.nodes.map(withGrid) };
    const nodes = Array.isArray(request?.nodes) ? request.nodes : [];
    if (!nodes.some((n) => registry[n?.type]?.engine === "graph"))
      return renderWorker(request, options);
    let channels = request.channels.map((c) => new Float32Array(c)),
      run = [];
    const effects = [],
      base = request.jobId === undefined ? "w01-g" + ++serial : request.jobId;
    let step = 0;
    const flush = async (/** @type {boolean} */ last) => {
      if (!run.length && !last) return;
      const r = await renderWorker(
        { ...request, jobId: base + "-" + step++, channels, nodes: run },
        options
      );
      run = [];
      channels = r.channels;
      effects.push(...(r.metrics?.effects || []));
      return r;
    };
    for (const node of nodes) {
      if (registry[node?.type]?.engine !== "graph") {
        run.push(node);
        continue;
      }
      await flush(false);
      if (options.signal?.aborted) throw abortError();
      const g = await runGraphNode(channels, node, request, options);
      channels = g.channels;
      effects.push(g.report);
      try {
        options.onProgress?.({
          jobId: base,
          documentId: request.documentId,
          revision: request.revision,
          progress: Math.min(0.95, effects.length / nodes.length)
        });
      } catch {}
    }
    const r = await flush(true);
    r.metrics = { ...r.metrics, effects };
    r.jobId = base;
    return r;
  }
  function renderWorker(request, options) {
    options = options || {};
    return new Promise((resolve, reject) => {
      let job;
      try {
        if (!request || typeof request !== "object") throw new TypeError("Render job is missing.");
        if (
          !Number.isFinite(request.sampleRate) ||
          request.sampleRate < 8000 ||
          request.sampleRate > 384000
        )
          throw new RangeError("Sample rate outside 8000–384000 Hz.");
        if (
          !Array.isArray(request.channels) ||
          request.channels.length < 1 ||
          request.channels.length > 2
        )
          throw new TypeError("W01 needs one or two PCM channels.");
        const frames = request.channels[0].length;
        request.channels.forEach((channel) => {
          if (!(channel instanceof Float32Array) || channel.length !== frames)
            throw new TypeError("PCM channels must be Float32Arrays of equal length.");
        });
        const maxPcmMiB = global.__XenDesktop?.isDesktop ? 1024 : 512;
        if (frames * request.channels.length * 4 > maxPcmMiB * 1024 * 1024)
          throw new RangeError(
            "The project exceeds the W01 render limit of " + maxPcmMiB + " MiB PCM."
          );
        validateRange(request.range, frames);
        if (!Array.isArray(request.nodes)) throw new TypeError("The effect chain must be an array.");
        if (!["truncate", "overlay", "extend"].includes(request.tailMode || "truncate"))
          throw new TypeError("Unknown tail mode.");
        request.nodes.forEach((node) => {
          if (!node || typeof node !== "object") throw new TypeError("Invalid effect node.");
          if (node.targetRange) validateRange(node.targetRange, frames);
          if (node.channels !== undefined && !["all", "L", "R"].includes(node.channels))
            throw new TypeError("Invalid channel selection.");
        });
        if (options.signal && options.signal.aborted) throw abortError();
        if (
          typeof Worker === "undefined" ||
          typeof Blob === "undefined" ||
          !global.URL ||
          !global.URL.createObjectURL
        )
          throw new Error(
            "This browser does not support local blob workers. The DSP is not available in the audio hot path."
          );
        job = {
          jobId: request.jobId === undefined ? "w01-" + ++serial : request.jobId,
          documentId: request.documentId,
          revision: request.revision,
          sampleRate: request.sampleRate,
          range: { start: request.range.start, end: request.range.end },
          tailMode: request.tailMode || "truncate",
          nodes: request.nodes.map((node) => JSON.parse(JSON.stringify(node))),
          channels: request.channels.map((channel) => new Float32Array(channel))
        };
      } catch (error) {
        reject(error);
        return;
      }
      if (jobs.has(job.jobId)) jobs.get(job.jobId).cancel("Replaced by a render job with the same name.");
      if (!workerURL) {
        const desktopPrelude = global.__XenDesktop?.isDesktop
          ? "globalThis.__xenDesktopHiRes=true;\n"
          : "";
        const fftPrelude =
          desktopPrelude +
          (typeof global.__XenFFT?.workerSource === "function"
            ? global.__XenFFT.workerSource() + "\n"
            : "") +
          (typeof global.__XenWaveRepairDSP?.workerSource === "function"
            ? global.__XenWaveRepairDSP.workerSource() + "\n"
            : "");
        const source =
          "'use strict';" +
          fftPrelude +
          "const registry=(" +
          makeRegistry.toString() +
          ")();const engine=(" +
          workerEngine.toString() +
          ")(registry);self.onmessage=function(event){try{const result=engine.execute(event.data,function(progress){self.postMessage({kind:'progress',progress:progress});});self.postMessage({kind:'result',result:result},result.channels.map(function(c){return c.buffer;}));}catch(error){self.postMessage({kind:'error',name:error.name,message:error.message,stack:error.stack});}};";
        workerURL = global.URL.createObjectURL(
          new Blob([source], { type: "application/javascript" })
        );
        global.__XenWorker?.trackUrl?.(workerURL);
      }
      let /** @type {Worker} */ worker;
      try {
        worker = new Worker(workerURL);
      } catch (error) {
        reject(error);
        return;
      }
      let settled = false;
      function cleanup() {
        worker.terminate();
        jobs.delete(job.jobId);
        if (options.signal) options.signal.removeEventListener("abort", onAbort);
      }
      function finish(/** @type {Error | null} */ error, result) {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve(result);
      }
      function onAbort() {
        finish(abortError());
      }
      jobs.set(job.jobId, {
        documentId: job.documentId,
        revision: job.revision,
        cancel: (message) => finish(abortError(message))
      });
      if (options.signal) options.signal.addEventListener("abort", onAbort, { once: true });
      worker.onmessage = (event) => {
        if (settled) return;
        const message = event.data;
        if (message.kind === "progress") {
          if (options.onProgress) {
            try {
              options.onProgress({
                jobId: job.jobId,
                documentId: job.documentId,
                revision: job.revision,
                progress: message.progress
              });
            } catch (error) {
              /* Observer errors do not corrupt PCM work. */
            }
          }
        } else if (message.kind === "error") {
          const error = new Error(message.message);
          error.name = message.name || "Error";
          finish(error);
        } else if (message.kind === "result") finish(null, message.result);
      };
      worker.onerror = (event) =>
        finish(new Error(event.message || "The DSP worker could not be run."));
      try {
        worker.postMessage(
          job,
          job.channels.map((channel) => channel.buffer)
        );
      } catch (error) {
        finish(error);
      }
    });
  }
  function cancel(jobId) {
    const job = jobs.get(jobId);
    if (job) {
      job.cancel();
      return true;
    }
    return false;
  }
  function cancelDocument(documentId) {
    for (const job of Array.from(jobs.values())) if (job.documentId === documentId) job.cancel();
  }
  function dispose() {
    for (const job of Array.from(jobs.values())) job.cancel();
    if (workerURL) {
      if (typeof global.__XenWorker?.revokeUrl === "function")
        global.__XenWorker.revokeUrl(workerURL);
      else global.URL.revokeObjectURL(workerURL);
      workerURL = null;
    }
  }
  global.__XenWaveDSPW01 = Object.freeze({
    version: "W01.1",
    registry,
    getRegistry: () => registry,
    render: renderStaged,
    graphOptions,
    cancel,
    cancelDocument,
    dispose,
    capabilities: Object.freeze({
      worker: true,
      stereo: true,
      automation: true,
      tailModes: ["truncate", "overlay", "extend"],
      pitchShift: false,
      timeStretch: false,
      /* the effect CHAIN has neither; the editor's Pitch / Time edit (MTW-03) uses the shared offline pitch engine */ noiseReduction:
        !!global.__XenWaveRepairDSP,
      declip: !!global.__XenWaveRepairDSP,
      declick: !!global.__XenWaveRepairDSP,
      dehum: !!global.__XenWaveRepairDSP,
      vstPlugin: !!global.__XenDesktop?.wavePlugin
    }),
    repair: global.__XenWaveRepairDSP || null
  });
})(typeof window !== "undefined" ? window : globalThis);
globalThis.__XenWaveDSPW01;
