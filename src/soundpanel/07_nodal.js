/* SOUND-PANEL-01 · a Nodal instrument in the "Edit" window: material, excitation and every node. Nodes are added, removed and moved on
   the field of the Nodal Room. A change is worked out first; the lane changes over when it is ready. */
const nodalKept = new Map();
const /** @type {Map<string, number>} */ nodalTimers = new Map(), /** @type {Map<string, string>} */ nodalProblems = new Map();
panelModels.nodal = (lane) => {
  const T = panelText, R = panelRange, surfaces = __XenNodalSurfaces;
  const send = (/** @type {string} */ id) => {
    nodalTimers.delete(id);
    const recipe = nodalKept.get(id);
    surfaces.draft(id, recipe ?? null).then((applied) => {
      if (applied && recipe === nodalKept.get(id) && nodalProblems.delete(id)) __xenSoundWindow.refresh();
    }, (error) => {
      if (recipe !== nodalKept.get(id)) return;
      nodalProblems.set(id, String(error?.message ?? error).replace(/^\[nodal\] /, ''));
      __xenSoundWindow.refresh();
    });
  };
  const library = panelLibrary({
    prefix: 'nodal:', label: 'Nodal', library: __XenNodalLibrary, kept: nodalKept,
    find: surfaces.saved,
    apply(id) {
      const timer = nodalTimers.get(id);
      if (timer !== undefined) clearTimeout(timer);
      nodalTimers.set(id, window.setTimeout(send, 90, id));
    }
  });
  const ROLES = /** @type {readonly (readonly [string, string])[]} */ ([['sub', 'Sub'], ['resonator', 'Resonator'], ['formant', 'Formant'], ['fold', 'Fold'], ['drive', 'Drive'], ['tilt', 'Tilt']]);
  const COLOURS = /** @type {Record<string, string>} */ (Object.fromEntries(ROLES.map(([id]) => [id, /** @type {any} */ (__NodalOrgans)[id].color])));
  const signed = T.signed, pct = T.percent;
  function draw(/** @type {CanvasRenderingContext2D} */ g, /** @type {number} */ w, /** @type {number} */ h, /** @type {Xen.NodalInstrument} */ p) {
    const X = (/** @type {number} */ x) => 18 + (w - 36) * x, Y = (/** @type {number} */ y) => 12 + (h - 24) * y;
    g.clearRect(0, 0, w, h);
    const on = p.nodes.filter((n) => !n.muted);
    on.forEach((a, i) => { for (const b of on.slice(i + 1)) {
      const over = 1 - Math.hypot(a.x - b.x, a.y - b.y) / (a.radius + b.radius);
      if (over <= 0 || p.blockedEdges.some((e) => (e[0] === a.id && e[1] === b.id) || (e[0] === b.id && e[1] === a.id))) continue;
      g.globalAlpha = 0.25 + 0.6 * Math.min(1, over); g.strokeStyle = '#78d9d0'; g.lineWidth = 0.8 + 3 * over * Math.min(1, p.coupling / 0.15); g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.stroke();
    } });
    g.font = '10px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    p.nodes.forEach((n, i) => { g.globalAlpha = n.muted ? 0.3 : 1; g.fillStyle = COLOURS[n.role]; g.beginPath(); g.arc(X(n.x), Y(n.y), 6 + 4 * Math.min(1.5, n.strength), 0, Math.PI * 2); g.fill(); g.fillStyle = '#0c0a12'; g.fillText(String(i + 1), X(n.x), Y(n.y) + 0.5); });
    g.globalAlpha = 1;
  }
  return {
    title: 'Nodal', accent: '#78d9d0', fallback: __XenNodalFactoryTroodleKey,
    about: 'Nodes vibrate like parts of one body. Where they are close they are coupled and pass their vibration on.',
    sounds: () => panelSounds(lane, 'nodal'),
    name: (id) => library.now(id)?.name ?? null, isOwn: library.isOwn, isEdited: library.isEdited, status: library.status, problem: (id) => nodalProblems.get(id) ?? '',
    params: library.now, saved: (id) => surfaces.saved(id),
    edit: (id, params) => library.change(id, params ? __XenNodalModel.normalize({ ...params, nodes: params.nodes.map((/** @type {any} */ n) => (n.ratioText ? { ...n, ratioText: String(n.ratio) } : n)) }) : null),
    commit: library.commit, saveAs: library.saveAs, remove: library.remove,
    picture: { height: 128, moving: false, label: 'The nodes on their field, left dark and right bright. Lines are couplings.', draw },
    sections: (/** @type {Xen.NodalInstrument} */ p) => [
      ...(p.material ? [{ title: 'Material', controls: [
        { key: 'material.wave', label: 'Waveform', options: /** @type {const} */ ([['sine', 'Sine'], ['triangle', 'Triangle'], ['saw', 'Saw'], ['hollow', 'Hollow'], ['pulse', 'Pulse']]), hint: 'What sets the body in motion.' },
        R('material.richness', 'Richness', 0, 1, 'lin', pct, 'How many overtones that wave has.'), R('material.body', 'Body', 0, 1, 'lin', pct, 'Share of the resonating body.'),
        R('material.stretch', 'Stretch', -1, 1, 'lin', signed, 'Moves the modes of the body together or apart: 0 is harmonic.'), R('material.balance', 'Balance', 0, 1, 'lin', pct, 'Low or high modes.'),
        R('material.damping', 'Damping', 0, 1, 'lin', pct, 'How fast high modes die away.'), R('material.natural', 'Ring on', 0, 1, 'lin', pct, 'How much the body rings by itself after the note.'),
        R('material.width', 'Width', 0, 1, 'lin', pct, 'Stereo width.')] },
      { title: 'Shape', closed: true, controls: [
        R('material.tone', 'Tone', -1, 1, 'lin', signed, 'Darker or brighter.'), R('material.resonance', 'Resonance', 0, 1, 'lin', pct, 'Stresses one region of the sound.'), R('material.envMod', 'Opening', 0, 1, 'lin', pct, 'The tone moves with the level.'),
        R('material.drive', 'Drive', 0, 1, 'lin', pct, 'Saturation.'), R('material.motion', 'Motion', 0, 1, 'lin', pct, 'Slow inner movement.'), R('material.space', 'Space', 0, 1, 'lin', pct, 'Room around the sound.'),
        R('material.follow', 'Follow pitch', 0, 1, 'lin', pct, 'At 100 % the body moves with the note; below that it keeps part of its own size.')] }] : []),
      { title: 'Excitation and coupling', controls: [
        { key: 'excitation.kind', label: 'Excited by', options: /** @type {const} */ ([['impulse', 'Strike'], ['tone', 'Tone'], ['breath', 'Breath']]), hint: 'A hit, a steady tone or air.' },
        R('excitation.level', 'Strength', 0, 1, 'lin', pct, 'How strongly the body is excited.'), R('coupling', 'Coupling', 0, 0.2, 'lin', (v) => pct(v / 0.2), 'How much vibration neighbours pass on.')] },
      { title: 'Envelope', controls: [
        R('articulation.attackSec', 'Attack', 0.001, 2, 'exp', T.time, 'Time to full level.'), R('articulation.releaseSec', 'Release', 0.01, 3, 'exp', T.time, 'Time to silence after the note.'), R('articulation.durationSec', 'Length', 0.02, 30, 'exp', T.time, 'Length of a short note.')] },
      ...p.nodes.map((n, i) => { const at = 'nodes.' + i + '.'; return { title: 'Node ' + (i + 1) + ' · ' + n.label, closed: i > 0, controls: [
        panelRatio(at + 'ratio', 'Interval', 0.03125, 32, 'Pitch of this node to the played note.'), R(at + 'cents', 'Fine', -2400, 2400, 'cube', T.cents, 'Added to the interval.'),
        { key: at + 'role', label: 'Kind', options: ROLES, hint: 'What this node does with the vibration.' },
        R(at + 'pickup', 'Heard', 0, 1, 'lin', pct, 'How much of this node is heard directly.'), R(at + 'excitation', 'Excited', 0, 1, 'lin', pct, 'How much excitation goes into this node.'), R(at + 'strength', 'Strength', 0, 2, 'lin', pct, 'Weight of this node in the network.'),
        R(at + 'x', 'Brightness', 0, 1, 'lin', pct, 'Place from left to right.'), R(at + 'y', 'Ringing', 0, 1, 'lin', pct, 'Place from top to bottom.'), R(at + 'radius', 'Reach', 0.015, 1, 'lin', pct, 'Two nodes are coupled where their reaches overlap.'),
        { key: at + 'muted', label: 'Sounding', options: /** @type {const} */ ([[false, 'On'], [true, 'Off']]), hint: 'Switches this node off.' }] }; })
    ]
  };
};
