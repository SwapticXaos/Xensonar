/* Shared field semantics. Uses the same resolvers as the Melodic sample/block editor. */
/**
 * The drawn curves of a note as 128 values each; null = nothing drawn.
 * @param {{ volumeEnvelope?: any, pitchEnvelope?: any }} articulation
 * @param {any} [localField] of the note, one or several
 * @param {boolean} [zeroVolumeFloor]
 * @param {any[]} [instrumentFields]
 * @returns {import('../ts/nodal/preparation').SampledContours}
 */
function resolveNodalArticulationFields(articulation, localField = null, zeroVolumeFloor = true, instrumentFields = []) {
  // Nodal amplitude reaches silence at the lower edge. Other backends can
  // retain the established +/-95% field through the explicit third argument.
  const volumeGain = zeroVolumeFloor ? value => {const x=pn(value);return x<0 ? 1+x : IF(x);} : IF;
  // Shared block/instrument fields have one normalized snapshot; each target
  // still uses its own interpreter, bypass checks and backend gain contract.
  const volumeEnvelope = articulation.volumeEnvelope ? Zr(articulation.volumeEnvelope) : null;
  const sharedFields = [...instrumentFields, ...[localField].flat()].filter(Boolean).map(f => Zr(f));
  const pitchEnvelope = articulation.pitchEnvelope ? Zr(articulation.pitchEnvelope) : null;
  const active = (/** @type {import('../ts/runtime/localFieldCurves').LocalFieldState | null} */ envelope, /** @type {import('../ts/runtime/localFieldCurves').LocalFieldInterpreterKind} */ target) => [envelope, ...sharedFields].filter(Boolean)
    .map(f => $p(f, target)).filter(f => f.enabled && !f.bypassed);
  const volume = active(volumeEnvelope, 'dynamic-fade');
  const pitch = active(pitchEnvelope, 'pitch-elastic');
  const count = 128;
  const volumeInputs = volume.map(field => ({field, curve: gc(field, count).resolved}));
  const volumeCurve = volume.length ? Array.from({length: count}, (_, i) => volumeInputs.reduce((gain, source) => gain * volumeGain(u6(source.field, i / (count - 1), source.curve)), 1)) : null;
  const pitchCurve = pitch.length ? Array.from(B$(pitch, count)) : null;
  return {volumeCurve, pitchCurve};
}
function nodalComposerSourceFields(/** @type {Xen.LoopComposer} */ composer) {
  const additional={...entrophonComposerSourceFields(composer),...__mlCustomSourceFields(composer)};
  if (!composer.nodalInstruments) return additional;
  const entries = Object.entries(composer.nodalInstruments);
  if (entries.length > 48) throw new Error('Too many Nodal instrument sources');
  const /** @type {import('../ts/nodal/melodicNotes').NodalInstrumentBank} */ bank = Object.create(null);
  for (const [key, instrument] of entries) {
    if (!key.startsWith('nodal:') || key.length > 220) throw new Error('Invalid Nodal source ID');
    bank[key] = __XenNodalModel.normalize(instrument);
  }
  return {...additional,nodalInstruments: bank};
}
/** Of the app, of the song, or of the library: in this order.
 * @returns {Xen.NodalInstrument | null} */
function nodalFindInstrument(/** @type {unknown} */ preset, /** @type {Pick<Xen.LoopComposer, 'nodalInstruments'> | null} */ composer = null) {
  if (typeof preset !== 'string' || !preset.startsWith('nodal:')) return null;
  if (preset===__XenNodalFactoryTroodleKey) return __XenNodalBuiltinTroodle;
  const factory = typeof __xenNodalFactoryInstrument === 'function' ? __xenNodalFactoryInstrument(preset) : null; if (factory) return factory;
  const embedded = composer?.nodalInstruments?.[preset];
  if (embedded) return __XenNodalModel.normalize(embedded);
  try { const entry = __XenNodalLibrary.list().find(e => 'nodal:' + e.id + '@' + e.revision === preset); return entry?.instrument ?? null; }
  catch { return null; }
}
function nodalLibraryEntryLabel(/** @type {import('../ts/nodal/library').LibraryEntry} */ entry, /** @type {import('../ts/nodal/library').LibraryEntry[]} */ entries) {
  const name = entry.instrument.name;
  const same = entries.filter(e => e.instrument.name === name);
  const index = same.findIndex(e => e.id === entry.id) + 1;
  return name + ' · ' + entry.instrument.nodes.length + ' nodes' + (same.length > 1 ? ' · ' + index + '/' + same.length : '');
}

/* xen-lazy:canonical */

/**
 * @param {import('../ts/nodal/melodicNotes').MelodicPlayRequest} request
 * @param {Map<string, any>} sources by preset; the ones of other engines are in here too
 */
function nodalLoadMelodicSources(request, sources) {
  for (const track of request.composer.tracks) {
    const presets = request.composer.notes.filter(n => n.trackId === track.id).map(n => yW(track, n));
    for (const preset of presets) if (typeof preset === 'string' && preset.startsWith('nodal:') && !sources.has(preset)) {
      const instrument = nodalFindInstrument(preset, request.composer);
      if (!instrument) throw new Error('Nodal instrument missing: ' + preset);
      sources.set(preset, {kind: 'nodal', instrument, plan: __XenNodalModel.compile(instrument)});
    }
  }
  return sources;
}
function nodalHasMelodicNotes(/** @type {import('../ts/nodal/melodicNotes').MelodicPlayRequest} */ request) {
  if (request.drumPreviewOnly) return false;
  return request.composer.notes.some(note => {
    const track = request.composer.tracks.find(t => t.id === note.trackId);
    return track && (request.noteId ? note.id === request.noteId : request.trackIds.includes(track.id)) && yW(track, note)?.startsWith('nodal:');
  });
}
/* The composition owns all enabled audible Nodal notes, independent of the currently selected note. */

/* xen-lazy:canonical */

/* RFL-ML-DIRECT-01: Root Follow now plays Nodal notes directly (src/audio/rfl/03_nodal_direct.js). A composed WAV is used only
   for loops with sounds the direct path cannot synthesize (saved Entrophon, custom instruments). */

/* xen-lazy:canonical */

/**
 * @param {Xen.LoopComposer} composer
 * @param {Xen.ComposerNote} note
 * @param {Pick<import('../ts/nodal/melodicNotes').MelodicSource, 'kind' | 'instrument'>} source
 * @param {number} stepSec
 */
function nodalMelodicNoteTiming(composer, note, source, stepSec) {
  const durationSec = Math.max(Number.isFinite(note.carrierRelativeSemitones) ? .001 : .04, Math.min(30, F$(composer, note) * stepSec));
  /* ML-DRAG-CLICK-03: a note edge shorter than ~3 ms (attack) / 6 ms (release) is a step to the ear = a tick. Floors apply to every note, also the 1-ms edge-fade minimum. */
  const attackSec = Number.isFinite(note.edgeFadeInMs) ? Math.max(.001, Math.min(2, /** @type {number} */ (note.edgeFadeInMs) / 1000)) : Math.min(2, Math.max(source.instrument.articulation.attackSec, d9e(note) * stepSec)),
    releaseSec = Number.isFinite(note.edgeFadeOutMs) ? Math.max(.001, Math.min(3, /** @type {number} */ (note.edgeFadeOutMs) / 1000)) : Math.min(3, Math.max(source.instrument.articulation.releaseSec, T$(note) * stepSec));
  return {durationSec, attackSec: Math.max(.003, attackSec), releaseSec: Math.max(.006, releaseSec)};
}
/**
 * How a note of the composer is played, live or rendered.
 * @param {Xen.LoopComposer} composer
 * @param {Xen.ComposerNote} note
 * @param {Xen.ComposerTrack} track
 * @param {import('../ts/nodal/melodicNotes').MelodicSource} source
 * @param {number} stepSec
 */
function nodalMelodicNoteOptions(composer, note, track, source, stepSec) {
  const curves = note.localField == null && !note.instrumentFields?.length && source.plan?.articulation
    ? {volumeCurve: source.plan.articulation.volumeCurve, pitchCurve: source.plan.articulation.pitchCurve}
    : resolveNodalArticulationFields(source.instrument.articulation, note.localField ?? null, true, note.instrumentFields ?? []);
  return {frequency: m9e(composer, note, source), velocity: Math.max(0, Math.min(1, note.velocity ?? .8)),
    gain: Math.max(0, Math.min(1, track.volume ?? .8)) * .7 * Math.max(1, Math.min(1.2, note.velocity ?? .8)),
    ...nodalMelodicNoteTiming(composer, note, source, stepSec), ...curves};
}
/** How long the last notes ring on after the end of the loop. */
function nodalRenderTailSeconds(/** @type {import('../ts/nodal/melodicNotes').MelodicPlayRequest} */ request) {
  const composer = request.composer, stepSec = lD(request) / iD(composer), nominal = E$(request);
  let end = nominal;
  for (const note of composer.notes) {
    if (request.noteId ? note.id !== request.noteId : !request.trackIds.includes(note.trackId)) continue;
    const track = composer.tracks.find(t => t.id === note.trackId);
    if (!track?.enabled || composer.pitchSteps[uD(composer, note)]?.muted) continue;
    const instrument = nodalFindInstrument(yW(track, note), composer); if (!instrument) continue;
    const options = nodalMelodicNoteTiming(composer, note, {kind: 'nodal', instrument}, stepSec);
    end = Math.max(end, Ax(composer, note) * stepSec + options.durationSec + Math.max(options.releaseSec, instrument.schemaVersion === 2 ? instrument.material.natural * 1.8 : 0) + .01);
  }
  return end - nominal;
}
/**
 * Renders one note and places it in an offline (or live) context.
 * @param {AudioContext} ctx
 * @param {GainNode} destination
 * @param {Xen.LoopComposer} composer
 * @param {Xen.ComposerNote} note
 * @param {Xen.ComposerTrack} track
 * @param {number} start seconds of the context at which the loop begins
 * @param {number} stepSec
 * @param {import('../ts/nodal/melodicNotes').MelodicSource} source
 * @param {((node: AudioNode) => void) | null} [register] told every node, so that it can be stopped
 */
function nodalScheduleOffline(ctx, destination, composer, note, track, start, stepSec, source, register) {
  const options = nodalMelodicNoteOptions(composer, note, track, source, stepSec);
  const result = __XenNodalDSP.render(source.plan, options, ctx.sampleRate);
  // Keep intentional instrument width. A width-zero instrument uses the same
  // mono source in both the cached stem and a panned export, avoiding a second
  // L/R summation (and a level jump) at the stereo panner.
  const stereo = !!result.left && source.instrument?.material?.width > 0;
  const buffer = ctx.createBuffer(stereo ? 2 : 1, result.pcm.length, ctx.sampleRate); buffer.copyToChannel(stereo ? result.left : result.pcm, 0); if(stereo && result.right) buffer.copyToChannel(result.right, 1);
  const player = ctx.createBufferSource(), pan = ctx.__mlMonoRender ? null : ctx.createStereoPanner(); player.buffer = buffer;
  if(pan){pan.pan.value = Math.max(-1, Math.min(1, track.pan ?? 0)); player.connect(pan); pan.connect(destination);}else player.connect(destination);
  player.start(start + Ax(composer, note) * stepSec); register?.(player); if(pan)register?.(pan);
}
