/* SOUND-PANEL-01 · a sample in the "Edit" window. The recording itself stays as it is; the values say how this lane plays samples,
   the same ones as in the Sample Database, and they belong to the session. */
/** Outline of the sample that was opened last. @type {{ id: string; peaks: Float32Array | null; seconds: number }} */
let samplePicture = { id: '', peaks: null, seconds: 0 };
async function loadSamplePicture(/** @type {string} */ id) {
  samplePicture = { id, peaks: null, seconds: 0 };
  try {
    const record = await __xenSampleReadRecord(id);
    if (!record?.blob || samplePicture.id !== id) return;
    const buffer = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await record.blob.arrayBuffer()), data = buffer.getChannelData(0), n = 280, peaks = new Float32Array(n);
    for (let i = 0; i < data.length; i++) { const k = Math.min(n - 1, Math.floor(i * n / data.length)), v = Math.abs(data[i]); if (v > peaks[k]) peaks[k] = v; }
    if (samplePicture.id !== id) return;
    samplePicture = { id, peaks, seconds: buffer.duration };
    __xenSoundWindow.refresh();
  } catch {}
}
panelModels.sample = (lane) => {
  const T = panelText, R = panelRange, role = lane === 'wave' ? 'waveStarter' : lane, profiles = __XenLiveSampleProfiles;
  const where = /** @type {Record<string, string>} */ ({ wave: 'Wave Starter', keyboard: 'Keyboard', particle: 'Particles' })[lane] ?? lane;
  const OFF = { pitchMode: 'legacy', speedPitchAnchor: 1, maxAudibleSec: null, tailEdgeHardness: 50 };
  const read = () => { const v = profiles.get(role); return { mode: v.pitchMode, anchor: v.speedPitchAnchor, limited: v.maxAudibleSec !== null, seconds: v.maxAudibleSec ?? 1, tail: v.tailEdgeHardness }; };
  const nameOf = (/** @type {string} */ id) => panelSounds(lane, 'sample').find((s) => s.id === id)?.name ?? 'Sample';
  return {
    title: 'Sample', accent: '#9fe08a', fallback: 'glass_ping',
    about: 'A recording, played faster or slower to reach each note. These values apply to all samples on ' + where + ' and are kept with the session.',
    sounds: () => panelSounds(lane, 'sample'), name: nameOf, isOwn: () => false, isEdited: () => read().mode !== 'legacy', status: () => 'For ' + where,
    params: read, saved: () => ({ mode: 'legacy', anchor: 1, limited: false, seconds: 1, tail: 50 }),
    edit(_, p) { profiles.set(role, p ? { pitchMode: p.mode, speedPitchAnchor: p.anchor, maxAudibleSec: p.limited ? p.seconds : null, tailEdgeHardness: p.tail } : OFF); return true; },
    sections: (p, id) => {
      if (samplePicture.id !== id.slice(7)) void loadSamplePicture(id.slice(7));
      return [
        { title: 'Playback', note: p.mode === 'legacy' ? 'Original: a short hit as Xensonar has always played it.' : p.mode === 'granular' ? 'Granular: every note is equally long, only its pitch changes.' : 'Tape: higher notes are faster and shorter, like a tape.',
          controls: [{ key: 'mode', label: 'Mode', rebuild: true, options: /** @type {const} */ ([['legacy', 'Original'], ['granular', 'Granular'], ['vb-tape', 'Tape']]), hint: 'How the recording follows the pitch of a note.' }] },
        ...(p.mode === 'legacy' ? [] : [{ title: 'Sound', controls: [
          { ...R('anchor', 'Speed', 0.25, 4, 'exp', T.ratio, 'Speed and pitch of the recording on its own note.'), read: T.readRatio, readHint: T.ratioHint },
          { key: 'limited', label: 'Length', rebuild: true, options: /** @type {const} */ ([[false, 'Whole'], [true, 'Limited']]), hint: 'Play the whole recording or only its beginning.' },
          ...(p.limited ? [R('seconds', 'Up to', 0.05, 5, 'exp', T.time, 'How much of the recording is used.')] : []),
          R('tail', 'End', 0, 100, 'lin', (v) => (v < 34 ? 'soft ' : v > 66 ? 'hard ' : 'middle ') + Math.round(v), 'How softly a note ends, from 50 ms to 1 ms.', 1)] }])
      ];
    },
    picture: {
      height: 84, moving: false, label: 'Outline of the recording. The bright part is used.',
      draw(g, w, h, p) {
        g.clearRect(0, 0, w, h);
        const { peaks, seconds } = samplePicture, used = peaks && p.mode !== 'legacy' && p.limited ? Math.min(1, p.seconds / seconds) : 1;
        if (!peaks) return;
        for (let i = 0; i < peaks.length; i++) { const x = 8 + (w - 16) * i / peaks.length, y = Math.max(0.5, peaks[i] * (h - 30) / 2); g.globalAlpha = i / peaks.length <= used ? 1 : 0.25; g.fillStyle = '#9fe08a'; g.fillRect(x, (h - 14) / 2 - y, Math.max(1, (w - 16) / peaks.length - 0.4), y * 2); }
        g.globalAlpha = 1; g.fillStyle = '#a59fb3'; g.font = '10px system-ui,sans-serif'; g.textAlign = 'right'; g.fillText(T.time(seconds), w - 8, h - 4);
      }
    }
  };
};
