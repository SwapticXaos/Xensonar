/* SOUND-PANEL-01 · Classic in the "Edit" window: the recipe of a sound, partial by partial, and the place where new Classic sounds are built.
   The data and the way from it to the note: src/audio/05c_classic_sounds.js. */
/** @typedef {import('../ts/live/classicSound').ClassicRecipe} ClassicRecipe */
panelModels.classic = (lane) => {
  const classic = __XenClassicSounds, store = classic.store, T = panelText, R = panelRange;
  const key = (/** @type {string} */ id) => classic.storeId(lane, id) ?? '';
  const WAVES = /** @type {const} */ ([['sine', 'Sine'], ['triangle', 'Triangle'], ['square', 'Square'], ['sawtooth', 'Saw']]);
  const COLOURS = /** @type {Record<string, string>} */ ({ sine: '#8fd8ff', triangle: '#8fe6b8', square: '#ffd27a', sawtooth: '#ff9a8f' });
  const A3 = 220, LOW = 55, HIGH = 14000;
  const hit = (/** @type {number} */ r) => (Math.abs(1200 * Math.log2(r)) < 0.05 ? 'the played note' : (r > 1 ? '+' : '') + (1200 * Math.log2(r)).toFixed(1) + ' ct');

  function draw(/** @type {CanvasRenderingContext2D} */ g, /** @type {number} */ w, /** @type {number} */ h, /** @type {ClassicRecipe} */ p) {
    const end = Math.max(0.2, p.strike.length, ...p.tones.map((t) => t.delay + t.length)) * 1.04, left = 34, X = (/** @type {number} */ t) => left + (w - left - 8) * t / end;
    const Y = (/** @type {number} */ f) => h - 15 - (h - 22) * Math.log(Math.max(LOW, Math.min(HIGH, f)) / LOW) / Math.log(HIGH / LOW);
    g.clearRect(0, 0, w, h); g.font = '10px system-ui,sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const f of [100, 1000, 10000]) { g.fillStyle = '#1e1a2a'; g.fillRect(left, Y(f), w - left - 8, 1); g.fillStyle = '#8b849b'; g.fillText(f < 1000 ? f + '' : f / 1000 + ' k', left - 5, Y(f)); }
    // the strike: its band, for as long as it sounds
    const s = p.strike, glow = g.createLinearGradient(X(0), 0, X(s.length), 0);
    glow.addColorStop(0, '#ffb86b'); glow.addColorStop(1, '#ffb86b00');
    g.globalAlpha = Math.min(0.5, 0.08 + s.level * 0.22); g.fillStyle = glow; g.fillRect(X(0), Y(s.high), X(s.length) - X(0), Math.max(2, Y(s.low) - Y(s.high)));
    // every partial: thick = loud, its end = silence; dashed = its low-pass
    p.tones.forEach((t, i) => {
      const y = Y(A3 * t.ratio + t.beat), from = X(t.delay), to = X(t.delay + t.length), thick = Math.max(0.6, Math.min(9, t.level * 8));
      g.globalAlpha = 0.95; g.fillStyle = COLOURS[t.wave]; g.beginPath(); g.moveTo(from, y - thick / 2);
      for (let k = 1; k <= 24; k++) g.lineTo(from + (to - from) * k / 24, y - thick / 2 * (1 - k / 24) ** 1.6);
      for (let k = 24; k >= 0; k--) g.lineTo(from + (to - from) * k / 24, y + thick / 2 * (1 - k / 24) ** 1.6);
      g.fill();
      g.globalAlpha = 0.45; g.strokeStyle = COLOURS[t.wave]; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(from, Y(t.cutoff)); g.lineTo(to, Y(t.cutoff)); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 1; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(String(i + 1), from + 3, y - 8);
    });
    g.textBaseline = 'alphabetic'; g.fillStyle = '#8b849b'; g.textAlign = 'left'; g.fillText('0', X(0), h - 3); g.textAlign = 'right'; g.fillText(T.time(end), w - 8, h - 3);
  }
  function sections(/** @type {ClassicRecipe} */ p) {
    const out = p.tones.map((t, i) => {
      const at = 'tones.' + i + '.';
      return {
        title: 'Partial ' + (i + 1) + (i ? '' : ' · carries the sound'), closed: i > 1,
        controls: [
          panelRatio(at + 'ratio', 'Interval', 0.125, 16, 'Pitch of this partial above or below the played note.'),
          R(at + 'beat', 'Beating', -20, 20, 'cube', T.hz, 'Shifts the partial by a fixed number of hertz: it beats at the same speed on every note.'),
          R(at + 'level', 'Level', 0, 1.5, 'lin', T.percent, 'How loud this partial is.'),
          R(at + 'length', 'Length', 0.035, 4, 'exp', T.time, 'Time until this partial has died away.'),
          R(at + 'delay', 'Start', 0, 0.2, 'cube', T.time, 'How long after the note this partial comes in.'),
          { key: at + 'wave', label: 'Waveform', options: WAVES, hint: 'Sine is pure; triangle, square and saw bring more and more overtones of their own.' },
          ...(t.turn && lane === 'particle' ? [{ key: at + 'turn.wave', label: t.turn.axis === 'bright' ? 'When bright' : 'When hard', options: WAVES, hint: 'Waveform in the ' + t.turn.axis + ' part of the field, above ' + T.percent(t.turn.above) + '.' }] : []),
          R(at + 'cutoff', 'Low-pass', 120, 12000, 'exp', T.hz, 'Takes away everything above this frequency.'),
          R(at + 'q', 'Resonance', 0.3, 8, 'exp', T.plain, 'Stresses the tones right at the low-pass.'),
          ...(i ? [R(at + 'weight', 'Importance', 0.05, 1, 'lin', T.percent, 'Partials of little importance are left out first when very many notes sound at once.')] : [])
        ],
        live: (/** @type {ClassicRecipe} */ now) => { const tone = now.tones[i]; return tone ? 'Interval: ' + hit(tone.ratio) + (tone.beat ? ', ' + T.hz(tone.beat) + ' off' : '') + '.' : ''; }
      };
    });
    const strike = {
      title: 'Strike', note: 'The short knock at the beginning: a few voices and noise inside a band. It makes a sound wooden, metallic or soft.',
      controls: [
        R('strike.level', 'Level', 0, 2, 'lin', T.percent, 'How loud the knock is.'), R('strike.length', 'Length', 0.03, 1.2, 'exp', T.time, 'Time until the knock has died away.'),
        R('strike.attack', 'Attack', 0.0005, 0.08, 'exp', T.time, 'Short is hard, long is soft.'), R('strike.noise', 'Noise', 0, 0.5, 'lin', T.percent, 'Breath and scratch in the knock.'),
        R('strike.low', 'Band from', 20, 2000, 'exp', T.hz, 'Lower end of the band.'), R('strike.high', 'Band to', 300, 12000, 'exp', T.hz, 'Upper end of the band.'),
        R('strike.q', 'Ring', 0.3, 12, 'exp', T.plain, 'How clearly the band rings.')
      ]
    };
    const voices = {
      title: 'Strike voices', closed: true,
      controls: p.strike.voices.flatMap((v, i) => [
        { key: 'strike.voices.' + i + '.type', label: 'Voice ' + (i + 1), options: WAVES, hint: 'Waveform of this voice.' },
        panelRatio('strike.voices.' + i + '.ratio', 'Interval', 0.125, 16, 'Pitch of this voice to the played note.'),
        R('strike.voices.' + i + '.gain', 'Level', 0, 1.5, 'lin', T.percent, 'How loud this voice is.')
      ])
    };
    return [...out, strike, voices];
  }
  /** Every partial on the open tone of the grid that is closest to it; the first one stays on the played note. */
  function toTuning(/** @type {ClassicRecipe} */ p) {
    const holo = __XenHolomorph.load(), grid = holo.grid();
    if (!grid) return null;
    const near = holo.holoNearest(grid, grid.base);
    for (const t of p.tones.slice(1)) t.ratio = holo.holoNearest(grid, near * t.ratio) / near;
    return p;
  }
  return {
    title: 'Classic', accent: '#8fd8ff', fallback: 'glass_ping',
    about: 'Classic adds up single partials. Each has its own interval, level, length, waveform and low-pass; a short strike opens the sound.' + (lane === 'particle' ? ' The field makes it brighter and harder from place to place; these are the values in the middle.' : ''),
    sounds: () => panelSounds(lane, 'classic'),
    name: (id) => store.find(key(id))?.name ?? null, isOwn: (id) => store.isOwn(key(id)), isEdited: (id) => store.isEdited(key(id)),
    params: (id) => store.params(key(id)), saved: (id) => store.find(key(id))?.params,
    edit: (id, params) => store.edit(key(id), params), commit: (id) => store.commit(key(id)), saveAs: (id, name) => store.saveAs(key(id), name), remove: (id) => store.remove(key(id)),
    exportText: (id) => store.exportText(key(id)), importText: store.importText,
    status: (id) => (store.isFromSong(key(id)) ? 'From the song' : ''), problem: (id) => store.problem(key(id)),
    conflict: (id) => store.conflict(key(id)) ?? store.conflicts()[0] ?? null,
    saveConflictAsCopy: (id, name) => store.saveConflictAsCopy(id.startsWith(store.prefix) ? id : key(id), name),
    discardConflict: (id) => store.discardConflict(id.startsWith(store.prefix) ? id : key(id)),
    sections,
    picture: { height: 148, moving: false, label: 'The partials of a note on A3, 220 Hz: height is pitch, thickness is level, the end of a line is silence. Dashed: low-pass. Orange: the strike.', draw },
    actions: [
      { label: 'Add partial', hint: 'One more partial, a fifth above the last one. Up to ' + classic.MAX_TONES + '.', run(p) { const last = p.tones[p.tones.length - 1]; if (p.tones.length >= classic.MAX_TONES) return null; const { move: _, ...tone } = last; p.tones.push({ ...tone, ratio: Math.min(16, last.ratio * 1.5), beat: 0, level: Math.max(0.05, last.level * 0.6), weight: 0.4 }); return p; } },
      { label: 'Remove last', hint: 'Takes the last partial away.', run(p) { if (p.tones.length < 2) return null; p.tones.pop(); return p; } },
      { label: 'Only the first', hint: 'Keeps one partial: a clean start for a new sound.', run(p) { if (p.tones.length < 2) return null; p.tones.length = 1; return p; } },
      { label: 'To the tuning', hint: 'Moves the partials to the nearest open tones of the tuning that is set now.', run: toTuning }
    ]
  };
};
