/* CLASSIC-SOUNDS-01 · how Classic builds a sound, as values that can be changed, and own Classic sounds.

   A Classic sound is a short additive recipe:
     tones    up to six partials: ratio to the played note, beat in Hz, level, start, length, waveform, low-pass (cutoff, resonance)
     strike   the body that is hit at the start: a few voices and noise in a band, over in a moment
   Built-in sounds keep their tables and their code; the recipe is read out of them, so the window shows exactly what is heard.
   Particles may move a sound over the field (bright, hard): `move` holds how far each value goes, relative to the value itself.

   Sound ids: a built-in sound keeps its id in the Live Room ("glass_ping"); in the store it is "wave:glass_ping" or "particle:glass_ping",
   because the two are different sounds. Own sounds are "classic:user:<id>" on every lane. */
const __XenClassicSounds = (() => {
  /** @typedef {import('../ts/live/classicSound').ClassicRecipe} Recipe */
  /** @typedef {import('../ts/live/classicSound').ClassicTone} Tone */
  /** @typedef {import('../ts/live/classicSound').ClassicStrike} Strike */
  /** @typedef {import('../ts/live/classicSound').Move} Move */
  const PREFIX = 'classic:', MAX_TONES = 6, NONE = /** @type {Move} */ ([0, 0]);
  const WAVES = ['sine', 'triangle', 'square', 'sawtooth'];
  const num = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
  const unit = (/** @type {number} */ v) => (v > 0 ? (v < 1 ? v : 1) : 0);
  const neat = (/** @type {number} */ v) => +v.toPrecision(6);
  const moved = (/** @type {number} */ v, /** @type {Move | undefined} */ m, /** @type {number} */ b, /** @type {number} */ h) => (m ? v * (1 + m[0] * b + m[1] * h) : v);
  /** What a sound without own moves does on the field of the particles. */
  const PLAIN = { level: /** @type {Move} */ ([0.2, 0.1]), length: /** @type {Move} */ ([0.4, -0.2]), q: /** @type {Move} */ ([0.2, 0.6]), cutoff: /** @type {Move} */ ([0.9, 0.2]) };

  function cleanMoves(/** @type {any} */ m, /** @type {string[]} */ keys) {
    if (!m || typeof m !== 'object') return undefined;
    const /** @type {Record<string, Move>} */ out = {};
    for (const k of keys) if (Array.isArray(m[k])) { const mv = /** @type {Move} */ ([neat(num(m[k][0], -4, 12, 0)), neat(num(m[k][1], -4, 12, 0))]); if (mv[0] || mv[1]) out[k] = mv; }
    return out;
  }
  /** @returns {Recipe} */
  function clean(/** @type {any} */ input) {
    const tones = (Array.isArray(input?.tones) ? input.tones : []).slice(0, MAX_TONES).map((/** @type {any} */ t) => {
      const /** @type {Tone} */ out = {
        ratio: neat(num(t?.ratio, 0.125, 16, 1)), beat: neat(num(t?.beat, -20, 20, 0)), level: neat(num(t?.level, 0, 1.5, 0.3)), delay: neat(num(t?.delay, 0, 0.2, 0)), length: neat(num(t?.length, 0.035, 4, 0.3)),
        wave: WAVES.includes(t?.wave) ? t.wave : 'sine', q: neat(num(t?.q, 0.3, 8, 1)), cutoff: neat(num(t?.cutoff, 120, 12000, 2000)), weight: neat(num(t?.weight, 0.05, 1, 0.3))
      };
      const move = cleanMoves(t?.move, ['ratio', 'beat', 'level', 'length', 'q', 'cutoff']);
      if (move) out.move = move;
      if (WAVES.includes(t?.turn?.wave)) out.turn = { wave: t.turn.wave, axis: t.turn.axis === 'hard' ? 'hard' : 'bright', above: num(t.turn.above, 0, 1, 0.6) };
      return out;
    });
    if (!tones.length) tones.push({ ratio: 1, beat: 0, level: 0.8, delay: 0, length: 0.3, wave: 'triangle', q: 1, cutoff: 2000, weight: 1 });
    tones[0].weight = 1; // the first tone carries the sound: it is never left out to save voices
    const s = input?.strike ?? {}, /** @type {Strike} */ strike = {
      level: neat(num(s.level, 0, 2, 0.9)), length: neat(num(s.length, 0.03, 1.2, 0.2)), attack: neat(num(s.attack, 0.0005, 0.08, 0.002)), q: neat(num(s.q, 0.3, 12, 3)),
      low: neat(num(s.low, 20, 2000, 120)), high: neat(num(s.high, 300, 12000, 3000)), noise: neat(num(s.noise, 0, 0.5, 0)), noiseHard: neat(num(s.noiseHard, 0, 0.5, 0)),
      voices: (Array.isArray(s.voices) && s.voices.length ? s.voices : [{}]).slice(0, 4).map((/** @type {any} */ v) => ({
        type: WAVES.includes(v?.type) ? v.type : 'triangle', ratio: neat(num(v?.ratio, 0.125, 16, 1)), gain: neat(num(v?.gain, 0, 1.5, 0.7)), detune: neat(num(v?.detune, -100, 100, 0)), delay: neat(num(v?.delay, 0, 0.2, 0)), brighter: neat(num(v?.brighter, -4, 4, 0))
      }))
    };
    const move = cleanMoves(s.move, ['length', 'attack', 'q', 'low', 'high']);
    if (move) strike.move = move;
    return { tones, strike };
  }

  // ---- built-in sounds, read out of the tables and the code that plays them ----
  const strikeOf = (/** @type {any} */ p) => ({ level: p.bodyGain, length: p.duration, attack: p.attack, q: p.q, low: p.highpassHz, high: p.lowpassHz, noise: p.noiseGain,
    voices: p.voices.map((/** @type {any} */ v) => ({ type: v.type, ratio: v.ratio, gain: v.gain, detune: v.detuneCents ?? 0, delay: v.delay ?? 0 })) });
  function readWave(/** @type {string} */ id) {
    return clean({ tones: fL.presets[id].map((/** @type {any} */ t) => ({ ratio: t.freqMul, level: t.gainMul, delay: t.delay, length: t.duration, wave: t.waveform, q: t.resonance, cutoff: t.cutoffHz, weight: t.prominence })), strike: strikeOf(CH(id)) });
  }
  function readParticle(/** @type {string} */ id) {
    const at = (/** @type {number} */ b, /** @type {number} */ h, freq = 220) => __XenTs_particleTonePlanner.resolveParticleSynthTonePlan({ preset: id, freq, offset: 0, volume: 1, axes: { brightness: b, attackHardness: h }, sampleRoute: false, random: () => 0.5 }).mainTones;
    const zero = at(0, 0), bright = at(1, 0), hard = at(0, 1), high = at(0, 0, 440), highBright = at(1, 0, 440), highHard = at(0, 1, 440);
    const slope = (/** @type {number} */ v, /** @type {number} */ b, /** @type {number} */ h) => (Math.abs(v) > 1e-9 ? [b / v - 1, h / v - 1] : NONE);
    /** Some tones get a sharper waveform past a point of the field. */
    const turnOf = (/** @type {number} */ i) => {
      for (const axis of /** @type {const} */ (['bright', 'hard'])) {
        const waves = Array.from({ length: 101 }, (_, k) => (axis === 'bright' ? at(k / 100, 0) : at(0, k / 100))[i].type), last = waves.lastIndexOf(waves[0]);
        if (last < 100) return { wave: waves[100], axis, above: last / 100 };
      }
      return undefined;
    };
    const tones = zero.map((t, i) => {
      const ratio = (high[i].freq - t.freq) / 220, rb = (highBright[i].freq - bright[i].freq) / 220, rh = (highHard[i].freq - hard[i].freq) / 220;
      const beat = t.freq - 220 * ratio, far = Math.abs(beat) > 1e-6;
      return { ratio, beat: far ? beat : 0, level: t.volume, delay: t.offset, length: t.dur, wave: t.type, q: t.q, cutoff: t.cutoff, weight: t.prominence, turn: turnOf(i),
        move: { ratio: slope(ratio, rb, rh), beat: far ? slope(beat, bright[i].freq - 220 * rb, hard[i].freq - 220 * rh) : NONE, level: slope(t.volume, bright[i].volume, hard[i].volume), length: slope(t.dur, bright[i].dur, hard[i].dur), q: slope(t.q, bright[i].q, hard[i].q), cutoff: slope(t.cutoff, bright[i].cutoff, hard[i].cutoff) } };
    });
    const s0 = kH(id, { brightness: 0, attackHardness: 0 }), sb = kH(id, { brightness: 1, attackHardness: 0 }), sh = kH(id, { brightness: 0, attackHardness: 1 });
    const strike = { ...strikeOf(s0), noiseHard: sh.noiseGain - s0.noiseGain, move: { length: slope(s0.duration, sb.duration, sh.duration), attack: slope(s0.attack, sb.attack, sh.attack), q: slope(s0.q, sb.q, sh.q), low: slope(s0.highpassHz, sb.highpassHz, sh.highpassHz), high: slope(s0.lowpassHz, sb.lowpassHz, sh.lowpassHz) } };
    strike.voices.forEach((/** @type {any} */ v, /** @type {number} */ i) => { v.brighter = sb.voices[i].ratio - v.ratio; });
    return clean({ tones, strike });
  }
  let /** @type {import('../ts/live/soundPanel').PanelSound[] | null} */ builtIn = null;
  /** Worked out when it is first needed: the window is opened, or a stored change is read. */
  function factory() {
    return (builtIn ??= [
      ...bS.map((p) => ({ id: 'wave:' + p.value, name: p.label, params: readWave(p.value) })),
      ...gS.map((p) => ({ id: 'particle:' + p.value, name: p.label, params: readParticle(p.value) }))
    ]);
  }
  const store = __xenSoundStore({ storage: 'xensonar.classic.sounds.v1', format: 'xensonar.classic', label: 'Classic', prefix: PREFIX, factory, clean });

  // ---- what the notes read: ready-made values behind one Map lookup, renewed when a sound changes ----
  /** @typedef {{ voices: any[]; strike: any; count: { voices: number; units: number }; recipe: Recipe; plain: boolean }} Ready */
  let /** @type {Map<string, Ready>} */ waves = new Map(), /** @type {Map<string, Ready>} */ hits = new Map(), /** @type {Set<string>} */ known = new Set(), /** @type {Map<string, Recipe>} */ seen = new Map();
  let /** @type {import('../ts/live/synthRegistry').SynthEntry[]} */ menu = [];
  /** @returns {Ready} */
  function ready(/** @type {Recipe} */ r) {
    const s = r.strike;
    return {
      recipe: r, plain: !r.tones.some((t) => t.move), count: { voices: r.tones.length, units: r.tones.length * 2 },
      voices: r.tones.map((t) => ({ freqMul: t.ratio, beatHz: t.beat, delay: t.delay, duration: t.length, waveform: t.wave, gainMul: t.level, resonance: t.q, cutoffHz: t.cutoff, prominence: t.weight })),
      strike: { id: 'classic-own', duration: s.length, attack: s.attack, q: s.q, highpassHz: s.low, lowpassHz: s.high, noiseGain: s.noise, bodyGain: s.level, voices: s.voices.map((v) => ({ type: v.type, ratio: v.ratio, gain: v.gain, detuneCents: v.detune, delay: v.delay })) }
    };
  }
  function renew() {
    const nextWaves = new Map(), nextHits = new Map(), nextSeen = new Map(), list = store.list();
    for (const s of list) {
      const own = s.id.startsWith('user:');
      if (!own && !store.isEdited(s.id)) continue;
      const recipe = store.params(s.id), key = own ? PREFIX + s.id : s.id.slice(s.id.indexOf(':') + 1), into = s.id.startsWith('particle:') ? nextHits : nextWaves, before = into === nextHits ? hits.get(key) : waves.get(key);
      const made = before && seen.get(s.id) === recipe ? before : ready(recipe);
      into.set(key, made); nextSeen.set(s.id, recipe);
      if (own) nextHits.set(key, made);
    }
    waves = nextWaves; hits = nextHits; seen = nextSeen;
    const mine = list.filter((s) => s.id.startsWith('user:'));
    known = new Set(mine.map((s) => PREFIX + s.id));
    menu = mine.map((s) => ({ value: PREFIX + s.id, label: s.name, hint: 'Classic · own sound', originLabel: 'Classic' }));
  }
  let /** @type {string | null} */ stored = null;
  try { stored = localStorage.getItem('xensonar.classic.sounds.v1'); } catch {}
  if (stored) renew();
  store.subscribe((listed) => { renew(); if (listed) __XenSynthRegistry.changed(); });

  return Object.freeze({
    PREFIX, MAX_TONES, store, clean,
    entries: () => menu,
    has: (/** @type {any} */ id) => known.has(id),
    /** Own or changed sound of Wave Starter and Keyboard; undefined = play the built-in one. */
    wave: (/** @type {string} */ id) => waves.get(id),
    /** The same voices with the beat in Hz worked into the ratio, for a core that knows ratios only. */
    voicesAt: (/** @type {any[]} */ voices, /** @type {number} */ hz) => (hz > 0 && voices.some((v) => v.beatHz) ? voices.map((v) => ({ ...v, freqMul: v.freqMul + (v.beatHz ?? 0) / hz })) : voices),
    particleTones(/** @type {string} */ id, /** @type {number} */ freq, /** @type {number} */ offset, /** @type {number} */ volume, /** @type {{ brightness: number; attackHardness: number }} */ axes) {
      const own = hits.get(id);
      if (!own) return null;
      const b = unit(axes.brightness), h = unit(axes.attackHardness);
      return own.recipe.tones.map((t) => {
        const m = own.plain ? PLAIN : t.move ?? {};
        return { freq: freq * moved(t.ratio, 'ratio' in m ? m.ratio : undefined, b, h) + moved(t.beat, 'beat' in m ? m.beat : undefined, b, h), offset: offset + t.delay, dur: Math.max(0.02, moved(t.length, m.length, b, h)), type: t.turn && (t.turn.axis === 'hard' ? h : b) > t.turn.above ? t.turn.wave : t.wave,
          volume: volume * Math.max(0, moved(t.level, m.level, b, h)), q: Math.max(0.3, moved(t.q, m.q, b, h)), cutoff: Math.max(120, Math.min(12000, moved(t.cutoff, m.cutoff, b, h))), prominence: t.weight };
      });
    },
    particleStrike(/** @type {string} */ id, /** @type {{ brightness: number; attackHardness: number }} */ axes) {
      const own = hits.get(id);
      if (!own) return null;
      const s = own.recipe.strike, m = s.move ?? {}, b = unit(axes.brightness), h = unit(axes.attackHardness);
      return { id: 'classic-own', duration: Math.max(0.03, moved(s.length, m.length, b, h)), attack: Math.max(0.0005, moved(s.attack, m.attack, b, h)), q: Math.max(0.3, moved(s.q, m.q, b, h)), highpassHz: moved(s.low, m.low, b, h), lowpassHz: moved(s.high, m.high, b, h),
        noiseGain: s.noise + h * s.noiseHard, bodyGain: s.level, voices: s.voices.map((v) => ({ type: v.type, ratio: v.ratio + b * v.brighter, gain: v.gain, detuneCents: v.detune, delay: v.delay })) };
    },
    /** Sound of a lane as a song keeps it; `null` for every other text. */
    songSound(/** @type {string} */ lane, /** @type {string} */ text) {
      const s = store.find(known.has(text) ? text : (lane === 'particle' ? 'particle:' : 'wave:') + text);
      return s && { id: PREFIX + s.id, name: s.name, params: store.params(s.id) };
    },
    /** Id in the store for a sound of a lane; null = no Classic sound. */
    storeId(/** @type {string} */ lane, /** @type {any} */ soundId) {
      if (known.has(soundId)) return soundId;
      if (lane === 'particle') { const s = particleSound(soundId); return s.kind === 'preset' ? PREFIX + 'particle:' + s.presetId : null; }
      const s = $w(soundId);
      return s.kind === 'preset' && !s.entrophonPreset ? PREFIX + 'wave:' + s.presetId : null;
    }
  });
})();
