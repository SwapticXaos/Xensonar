/* SOUND-PANEL-01 · Entrophon in the "Edit" window. "Current Sound" is the one set that Entrophon keeps for Wave Starter and Keyboard, or for
   Particles; it stores every change itself. Saved sounds are revisions in the Entrophon library. */
const entrophonKept = new Map();
panelModels.entrophon = (lane) => {
  const T = panelText, R = panelRange, surface = lane === 'particle' ? 'particle' : 'wave', CURRENT = 'entrophon';
  const shelf = panelLibrary({ prefix: 'entrophon:', label: 'Entrophon', library: __XenEntrophonLibrary, find: (id) => entrophonFindInstrument(id, null), apply: entrophonDraft, kept: entrophonKept });
  const isCurrent = (/** @type {string} */ id) => id === CURRENT;
  const edited = (/** @type {string} */ id) => (isCurrent(id) ? JSON.stringify(Ew(surface)) !== JSON.stringify(zA(surface, {})) : shelf.isEdited(id));
  const names = (/** @type {readonly any[]} */ list) => list.map((x) => /** @type {const} */ ([x.id, x.label]));
  return {
    title: 'Entrophon', accent: '#c4a5ff', fallback: CURRENT,
    about: 'Up to six slightly detuned oscillators are folded and driven, run through a filter with its own envelope, and get added colour tones.',
    sounds: () => panelSounds(lane, 'entrophon'),
    name: (id) => (isCurrent(id) ? 'Current Sound' : shelf.now(id)?.name ?? null), isOwn: (id) => !isCurrent(id) && shelf.isOwn(id), isEdited: edited,
    status: (id) => (isCurrent(id) ? (edited(id) ? 'Changed' : 'Standard') : shelf.status(id)),
    params: (id) => (isCurrent(id) ? Ew(surface) : shelf.now(id)?.config ?? null), saved: (id) => (isCurrent(id) ? zA(surface, {}) : entrophonFindInstrument(id, null)?.config),
    edit(id, config) {
      if (isCurrent(id)) { if (config) dG(surface, config); else Uie(surface); return true; }
      return shelf.change(id, config ? normalizeEntrophonInstrument({ ...shelf.now(id), config }) : null);
    },
    commit: shelf.commit,
    saveAs: (id, name) => { if (!isCurrent(id)) return shelf.saveAs(id, name); const e = __XenEntrophonLibrary.save(captureEntrophonInstrument(name.trim() || 'Own sound', surface), { asVariant: true }); return 'entrophon:' + e.id + '@' + e.revision; },
    remove: shelf.remove,
    picture: {
      height: 74, moving: false, label: 'Level over time in violet, filter sweep in green.',
      draw(g, w, h, p) { g.clearRect(0, 0, w, h); panelEnvelope(g, w, h, '#c4a5ff', p); g.globalAlpha = 0.25 + Math.min(1, p.filterEnvAmount) * 0.6; panelEnvelope(g, w, h, '#8fe6b8', { attack: p.attack, decay: p.filterDecay, sustain: 0, release: p.release }); g.globalAlpha = 1; }
    },
    sections: (_, id) => [
      { title: 'Tone', note: isCurrent(id) ? (surface === 'wave' ? 'Current Sound is one sound for Wave Starter and Keyboard.' : 'Current Sound of the particles.') + ' Every change is kept at once.' : undefined, controls: [
        { key: 'waveform', label: 'Waveform', options: [['sine', 'Sine'], ['triangle', 'Triangle'], ['square', 'Square'], ['sawtooth', 'Saw']], hint: 'Shape of every oscillator.' },
        R('unison', 'Oscillators', 1, 6, 'lin', (v) => String(Math.round(v)), 'How many oscillators play one note.', 1), R('detune', 'Detune', 0, 80, 'cube', T.cents, 'Distance between neighbouring oscillators.'),
        R('unisonSpread', 'Irregular', 0, 1, 'lin', T.percent, 'Uneven distances, so the beating never repeats.'), R('foldAmount', 'Fold', 0, 1.5, 'lin', T.percent, 'Folds the wave back at its peaks: glassy overtones.'),
        R('distortion', 'Drive', 0, 1, 'lin', T.percent, 'Warm to rough saturation.')] },
      { title: 'Colour tones', controls: [
        { key: 'colorSet', label: 'Set', options: names(sG).map(([v, text]) => [v, v === 'default' ? 'Standard' : text]), hint: 'Which extra tones are added to the note.' }, R('colorAmount', 'Amount', 0, 1.5, 'lin', T.percent, 'How loud the extra tones are.')] },
      { title: 'Filter', controls: [
        { key: 'filterType', label: 'Type', options: [['lowpass', 'Low'], ['bandpass', 'Band'], ['highpass', 'High'], ['notch', 'Notch']], hint: 'What the filter lets through.' },
        R('filterFreqBase', 'Frequency', 40, 18000, 'exp', T.hz, 'Where the filter works.'), R('filterResonance', 'Resonance', 0.1, 26, 'exp', T.plain, 'Stresses the tones at the filter frequency.'),
        R('filterEnvAmount', 'Sweep', 0, 1.5, 'lin', T.percent, 'How far the filter opens at the start of a note.'), R('filterDecay', 'Sweep time', 0.005, 3, 'exp', T.time, 'How long that takes.'),
        R('filterKeytrack', 'Follow pitch', 0, 1, 'lin', T.percent, 'High notes open the filter further.')] },
      { title: 'Envelope', controls: [
        R('attack', 'Attack', 0.0005, 0.5, 'exp', T.time, 'Time to full level.'), R('decay', 'Decay', 0.005, 2, 'exp', T.time, 'Time down to the held level.'),
        R('sustain', 'Held level', 0, 1, 'lin', T.percent, 'Level while the note is held.'), R('release', 'Release', 0.005, 4, 'exp', T.time, 'Time to silence after the note.')] },
      { title: 'Pitch sweep', closed: true, controls: [
        R('pitchBend', 'From', -24, 24, 'cube', (v) => (v > 0 ? '+' : '') + v.toFixed(2) + ' st', 'The note starts this far off and slides into its pitch.'), R('pitchBendTime', 'Time', 0.002, 4, 'exp', T.time, 'How long the slide takes.')] },
      { title: 'Space and level', controls: [
        R('delayAmount', 'Delay', 0, 1, 'lin', T.percent, 'Repeats.'), R('reverbAmount', 'Reverb', 0, 1, 'lin', T.percent, 'Room around the sound.'), R('volume', 'Level', 0, 2, 'lin', T.percent, 'Loudness of this sound.')] },
      // saved sounds always play the exact pitch of the note, so only Current Sound has a pull of its own
      ...(isCurrent(id) ? [{ title: 'Own tuning', closed: true, note: 'At 0 % the note keeps exactly the pitch of the Live Room.', controls: [
        R('tuningStrength', 'Pull', 0, 1, 'lin', T.percent, 'Draws every note towards this tuning.'), { key: 'tuningId', label: 'Tuning', options: names(Vie), hint: 'The tuning notes are drawn to.' }, R('rootFreq', 'Root', 20, 1200, 'exp', T.hz, 'Where this tuning starts.')] }] : [])
    ]
  };
};
