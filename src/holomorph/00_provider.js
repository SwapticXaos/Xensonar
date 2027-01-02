/* HOLOMORPH-01 · the part of the Holomorph synthesizer that is always there: names for the sound menus, the notes of
   Wave Starter, Keyboard and Particles, and the glissando that lands. The synthesizer itself (src/holomorph/01…, chunk
   "holomorph") is loaded when one of its sounds is chosen or restored, never when a menu is drawn.
   tests/holomorph.test.cjs keeps the names equal to the factory sounds of the chunk. */
const __XenHolomorph = (() => {
  const PREFIX = 'holomorph:', STORE = 'xensonar.holomorph.sounds.v1', DEFAULT_ID = PREFIX + 'factory:Glass Orbit';
  const FACTORY = [
    ['Glass Orbit', 'struck glass that keeps turning'], ['Julia Choir', 'voices that open and close like a mouth'],
    ['Abyss Flute', 'a flute with a second flute below the floor'], ['Mandel Kalimba', 'small tongues, very deep wood'],
    ['Undertow', 'bass that pulls a darker bass along'], ['Tritave Lantern', 'light in thirds of a tritave'],
    ['Moire Strings', 'many bows beating in golden proportions'], ['Ouroboros', 'its echo climbs the tuning and never arrives'],
    ['Fern', 'every branch grows a smaller branch'], ['Seventh Sun', 'warm septimal light'],
    ['Silk Reed', 'one reed, folded three times'], ['Nacre', 'colours change with the angle'],
    ['Quasar Pluck', 'four folds collapse into a pure tone'], ['Hyperbolic Organ', 'pipes on the edge of the disk'],
    ['Event Horizon', 'a drone whose room sinks without end'], ['Eleventh Petal', 'an undecimal flower opening']
  ];
  /** The pointer counts as resting when it has moved by less than 6 cents for this long. */
  const REST_MS = 110, REST_OCT = 6 / 1200, MIN_STEP = 0.02 / 1200;
  const isId = (/** @type {any} */ id) => typeof id === 'string' && id.startsWith(PREFIX);

  // ---- the lazy chunk ----
  let /** @type {import('../ts/holomorph/holomorph').HolomorphChunk | null} */ chunk = null;
  function load() {
    if (!chunk) chunk = __xenLoadChunk('holomorph');
    return /** @type {import('../ts/holomorph/holomorph').HolomorphChunk} */ (chunk);
  }
  const loaded = () => chunk?.host ?? null;

  // ---- sound menus: they are drawn often, storage is read once per second at most ----
  let /** @type {string | null} */ raw = null, readAt = -1e9, /** @type {import('../ts/live/synthRegistry').SynthEntry[]} */ cache = [];
  const entry = (/** @type {string} */ id, /** @type {string} */ name, /** @type {string} */ hint) => ({ value: PREFIX + id, label: name, hint: 'Holomorph · ' + hint, originLabel: 'Holomorph' });
  function entries() {
    const now = Date.now();
    if (cache.length && now - readAt < 1000) return cache;
    readAt = now;
    let /** @type {string | null} */ text = null;
    try { text = localStorage.getItem(STORE); } catch {}
    if (cache.length && text === raw) return cache;
    raw = text;
    cache = FACTORY.map(([name, hint]) => entry('factory:' + name, name, hint));
    try {
      const data = text ? JSON.parse(text) : null;
      if (data?.format === 'xensonar.holomorph' && Array.isArray(data.user))
        for (const q of data.user.slice(0, 500)) if (typeof q?.id === 'string' && q.id.startsWith('user:') && typeof q.name === 'string') cache.push(entry(q.id, q.name.slice(0, 60), 'saved'));
    } catch {}
    return cache;
  }

  // ---- held notes follow the pointer or the arrow keys: one frame loop, only while such a note sounds ----
  let /** @type {import('../ts/live/synthRegistry').SynthCursor | null} */ cursor = null;
  let raf = 0, wheel = 1, prevHz = 0, arrowAt = -1e9, lastTick = 0, octPos = 0, exprLast = 1, sustaining = false, serial = 0;
  const /** @type {Map<string, import('../ts/holomorph/holomorph').HolomorphFollower>} */ followers = new Map();
  /** Notes that ended while the sustain key was held; they sound until it is released. */
  const /** @type {Set<string>} */ deferred = new Set();
  const /** @type {Map<string, () => void>} */ pointerCleanups = new Map();
  const keyOf = (/** @type {string} */ lane, /** @type {string} */ keyId) => lane + ':' + keyId;
  const part = (/** @type {string} */ key) => /** @type {[string, string]} */ ([key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]);
  const octaveKey = () => (cursor?.octave?.() === true ? Math.log2(__xenHoldF()) : 0);
  function expression() {
    const e = cursor?.expression?.();
    return typeof e === 'number' && Number.isFinite(e) ? Math.max(0.12, Math.min(2, 1 + e * 2.35)) : 1;
  }
  // Lane gain is independent of gesture strength, including held notes and effect tails.
  function syncGain(/** @type {string} */ lane, now = false) {
    const v = cursor?.laneVolume?.(lane);
    const scale = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) / (lane === 'particle' ? 0.165 : 0.3) : 1;
    loaded()?.gain(lane, scale * (lane === 'keyboard' ? exprLast : 1), now);
  }
  function syncVolumes() {
    if (!loaded()) return;
    syncGain('wave'); syncGain('keyboard'); syncGain('particle');
  }
  function gradient() {
    const g = cursor?.grad?.();
    return g ? __XenPsyLab.law(g.tOn, g.tMode, g.x / Math.max(1, g.width)) : null;
  }
  function tick() {
    raf = 0;
    const host = loaded();
    if (!followers.size || !cursor || !host) { prevHz = 0; return; }
    const now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - lastTick) / 1000 || 0.016));
    lastTick = now;
    const hz = cursor.hz?.() ?? 0, arrows = cursor.arrows?.(), focus = cursor.focusHz?.() ?? 0, snap = cursor.snap?.() === true;
    // the arrow keys are a pitch wheel for held keys; they count until the cursor has settled
    if (hz > 0 && prevHz > 0 && (arrows?.up || arrows?.down || now - arrowAt < 900)) wheel = Math.max(0.25, Math.min(4, wheel * hz / prevHz));
    if (hz > 0) prevHz = hz;
    const up = octaveKey();
    octPos += (up - octPos) * (1 - Math.exp(-dt / 0.04));
    if (Math.abs(up - octPos) < 0.002) octPos = up;
    const level = expression();
    if (Math.abs(level - exprLast) > 0.003) { exprLast = level; syncGain('keyboard'); }
    const x = gradient();
    for (const f of followers.values()) {
      let /** @type {number} */ target;
      if (f.mode === 'cursor') {
        if (!(focus > 0)) continue;
        target = focus;
        if (!snap) {
          // Free glissando that lands: while the hand moves the pitch is the pointer, at rest it is the nearest open grid tone.
          const at = Math.log2(focus);
          if (Math.abs(at - f.rest) > REST_OCT) { f.rest = at; f.restAt = now; }
          if (now - f.restAt > REST_MS) target = host.land(f.lane, focus);
        }
      } else target = f.base * wheel * ((cursor.laneOct?.(f.lane) ?? 1) / (f.oct0 || 1));
      target *= Math.pow(2, octPos);
      if (target > 0 && Math.abs(Math.log2(target / f.last)) > MIN_STEP) { f.last = target; host.bend(f.lane, f.keyId, target, !snap); }
      if (x !== null && Math.abs(x - f.macro) > 0.004) { f.macro = x; host.macro(f.lane, x); }
    }
    raf = requestAnimationFrame(tick);
  }
  function follow(/** @type {string} */ lane, /** @type {string} */ keyId, /** @type {number} */ base, /** @type {number} */ sounding, /** @type {'cursor' | 'wheel'} */ mode) {
    if (!followers.size) { prevHz = cursor?.hz?.() ?? 0; arrowAt = -1e9; lastTick = performance.now(); }
    followers.set(keyOf(lane, keyId), { lane, keyId, base, oct0: cursor?.laneOct?.(lane) ?? 1, mode, last: sounding, rest: Math.log2(cursor?.focusHz?.() || base), restAt: -1e9, macro: -1 });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function unfollow(/** @type {string} */ key) { followers.delete(key); if (!followers.size) wheel = 1; }
  function unpoint(/** @type {string} */ key) { const end = pointerCleanups.get(key); if (end) { pointerCleanups.delete(key); end(); } }

  // ---- notes ----
  function trigger(/** @type {import('../ts/live/synthRegistry').DirectTrigger} */ req) {
    const rawLane = req.lane || 'wave';
    const lane = rawLane === 'klaviatur' ? 'keyboard' : rawLane === 'wellenstart' ? 'wave' : rawLane;
    const hz = Number(req.hz);
    if (!(hz > 0) || !Number.isFinite(hz)) return false;
    const host = load().host, particle = lane === 'particle', preview = req.isPreview === true;
    const hasGate = Number.isFinite(req.gateMs) && /** @type {number} */ (req.gateMs) > 0;
    const gated = preview || particle || req.isHoldPulse === true || hasGate;
    const keyId = req.keyId || (preview ? 'prev' : 'n' + ++serial % 64), key = keyOf(lane, keyId);
    const hasLaneGain = !!cursor?.laneVolume;
    const velocity = hasLaneGain && typeof req.rawVelocity === 'number' && Number.isFinite(req.rawVelocity)
      ? Math.max(0, Math.min(1.2, req.rawVelocity)) : req.velocity ?? 0.8;
    if (!hasLaneGain && velocity <= 0) return false;
    unpoint(key); deferred.delete(key); unfollow(key);
    if (lane === 'keyboard') exprLast = preview ? 1 : expression();
    const start = (/** @type {number} */ pitch, /** @type {import('../ts/holomorph/holomorph').HolomorphNoteOptions | undefined} */ options = undefined) => {
      const ok = host.start(lane, keyId, req.id, pitch, velocity, req.macro, options);
      syncGain(lane, true);
      return ok;
    };
    if (!followers.size) octPos = octaveKey();
    const raised = particle || preview ? hz : hz * Math.pow(2, octPos);
    if (gated) {
      const beat = Number(req.holdIntervalMs) || 0;
      const gateMs = hasGate ? /** @type {number} */ (req.gateMs) : preview ? 520 : particle ? 220 : Math.max(40, Math.min((beat || 240) * 0.72, 420));
      // pulses may ring into the next one, never pile up; swarms stay light
      const cap = particle ? 1.4 : req.isHoldPulse ? Math.max(0.25, Math.min(2.5, (beat || 400) / 500)) : undefined;
      return start(raised, { gateMs, cap, lite: particle, when: req.when, impact: req.impact });
    }
    if (lane === 'keyboard') {
      if (!start(raised)) return false;
      follow(lane, keyId, hz, raised, 'wheel');
      return true;
    }
    if (!req.pointer) return start(raised, { gateMs: 600, when: req.when, impact: req.impact });
    // the mouse: without Snap the note begins on the grid tone under the pointer and glides from there
    const begin = cursor?.snap?.() === true ? hz : host.land(lane, hz, req.id), sounding = begin * Math.pow(2, octPos);
    if (!start(sounding)) return false;
    follow(lane, keyId, begin, sounding, 'cursor');
    // a button that loses the focus also sends "blur" through the window; only the window itself counts
    const end = (/** @type {Event} */ e) => { if (e.type === 'blur' && e.target !== window) return; unpoint(key); stop(lane, keyId, false); };
    const ends = ['mouseup', 'pointerup', 'pointercancel', 'touchend', 'blur'];
    pointerCleanups.set(key, () => { for (const name of ends) window.removeEventListener(name, end, true); });
    for (const name of ends) window.addEventListener(name, end, true);
    return true;
  }
  function stop(/** @type {string} */ lane, /** @type {string} */ keyId, /** @type {boolean | undefined} */ fast) {
    const key = keyOf(lane, keyId), host = loaded();
    unpoint(key); unfollow(key);
    if (!fast && sustaining && lane !== 'particle' && host?.has(lane, keyId)) { deferred.add(key); return; }
    deferred.delete(key);
    host?.stop(lane, keyId, fast);
  }
  function clear(/** @type {string | undefined} */ lane, /** @type {boolean} */ keepDeferred) {
    const mine = (/** @type {string} */ key) => !lane || key.startsWith(lane + ':');
    for (const key of [...pointerCleanups.keys()]) if (mine(key)) unpoint(key);
    for (const key of [...followers.keys()]) if (mine(key)) unfollow(key);
    if (!keepDeferred) for (const key of [...deferred]) if (mine(key)) deferred.delete(key);
  }
  function sustain(/** @type {any} */ on) {
    if (!!on === sustaining) return;
    sustaining = !!on;
    if (sustaining) return;
    const host = loaded();
    for (const key of deferred) { const [lane, keyId] = part(key); host?.stop(lane, keyId, false); }
    deferred.clear();
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('blur', () => sustain(false));
    // another window of the app changed the library
    window.addEventListener('storage', (event) => { if (event.key === STORE || event.key === null) { readAt = -1e9; __XenSynthRegistry.changed(); } });
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) sustain(false); });

  /** @type {import('../ts/live/synthRegistry').SynthProviderSpec} */
  const provider = {
    id: 'holomorph', label: 'Holomorph', order: 35, prefix: PREFIX, builtin: true, directDispatch: true,
    capabilities: { envelope: 'sustained', pitchMode: 'hz', targets: ['wave', 'keyboard', 'particle'], supportsHoldPattern: true, supportsGlide: true, supportsPan: false, maxParticleVoices: 8, gainMode: 'lane-gain', supportsScheduledWhen: true },
    entries,
    warm(lane, id) {
      if (!isId(id)) return false;
      const ok = load().host.prepare(lane, id);
      syncGain(lane, true);
      return ok;
    },
    syncVolumes,
    trigger,
    bend: (lane, keyId, hz) => loaded()?.bend(lane, keyId, hz),
    macro: (lane, value) => loaded()?.macro(lane, value),
    sustain,
    stop: (lane, keyId, options) => stop(lane, keyId, options?.fast === true),
    allOff(lane) {
      const host = loaded();
      if (sustaining && lane !== 'particle' && host) { for (const key of host.keys(lane)) deferred.add(key); clear(lane, true); return; }
      clear(lane, false);
      host?.allOff(lane);
    },
    drop(lane) { clear(lane, false); loaded()?.drop(lane); },
    panic() { sustaining = false; clear(undefined, false); loaded()?.panic(); },
    bindCursor(api) { cursor = api; },
    arrowKey() { arrowAt = performance.now(); },
    edit: (lane, id, choose) => __XenSoundPanel.toggle(lane, id, choose)
  };
  if (typeof __XenSynthRegistry !== 'undefined') __XenSynthRegistry.register(provider);

  return Object.freeze({
    PREFIX, DEFAULT_ID, FACTORY, isId, entries, sustain, isSustaining: () => sustaining,
    /** The library changed: menus draw themselves again. */
    refresh() { readAt = -1e9; if (typeof __XenSynthRegistry !== 'undefined') __XenSynthRegistry.changed(); },
    load,
    status: () => loaded()?.status() ?? null
  });
})();
