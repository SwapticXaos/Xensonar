/* HOLOMORPH-01 · the sound in the "Edit" window: regulators from the one parameter table, the disk in which the tone moves,
   and sounds that grow out of other sounds. */
const __holoPanel = (() => {
  const SIZE = 132, TAU = Math.PI * 2, GOLD = 0.6180339887;
  let /** @type {HTMLCanvasElement | null} */ plate = null, /** @type {CanvasRenderingContext2D | null} */ plateG = null, /** @type {ImageData | null} */ image = null, drawnAt = -1, drawnFor = null;
  /** The poles of each step as they are now: radius, angle of a, angle of b. */
  function poles(/** @type {any} */ p, /** @type {number} */ t) {
    const out = [];
    for (let j = 0; j < 4 && p.depth - j > 0; j++) {
      const r = Math.min(0.93, 0.93 * (1 - (1 - p.pull) * (1 - p.pull * 0.35))) * Math.min(1, p.depth - j);
      const psi = TAU * ((j & 1 ? -1 : 1) * Math.min(p.flow, 0.6) * Math.pow(GOLD, j) * t + j * 0.381966), open = Math.PI * p.aperture;
      out.push([r * Math.cos(psi), r * Math.sin(psi), r * Math.cos(psi + open), r * Math.sin(psi + open)]);
    }
    return out;
  }
  /** Colour = angle, light = distance: the disk folded into itself as often as Depth says. The bright circle is the tone. */
  function disk(/** @type {any} */ p, /** @type {number} */ t) {
    if (!plate) { plate = document.createElement('canvas'); plate.width = plate.height = SIZE; plateG = plate.getContext('2d'); }
    if (!plateG) return;
    const img = (image ??= plateG.createImageData(SIZE, SIZE)), d = img.data, steps = poles(p, t);
    for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i += 4) {
      const u0 = (x - SIZE / 2 + 0.5) / (SIZE / 2) * 1.32, v0 = -(y - SIZE / 2 + 0.5) / (SIZE / 2) * 1.32;
      let u = u0, v = v0;
      for (const [ax, ay, bx, by] of steps) {
        // z · (z−a)(1−b̄z) / ((1−āz)(z−b))
        const ar = u - ax, ai = v - ay, br = 1 - bx * u - by * v, bi = by * u - bx * v, cr = 1 - ax * u - ay * v, ci = ay * u - ax * v, dr = u - bx, di = v - by;
        const nr = ar * br - ai * bi, ni = ar * bi + ai * br, mr = cr * dr - ci * di, mi = cr * di + ci * dr, q = 1 / (mr * mr + mi * mi + 1e-9);
        const wr = (nr * mr + ni * mi) * q, wi = (ni * mr - nr * mi) * q;
        const zr = u * wr - v * wi; v = u * wi + v * wr; u = zr;
      }
      const r2 = u * u + v * v, a = Math.atan2(v, u), l = Math.log2(r2 + 1e-12) * 0.5, band = 0.5 + 0.5 * Math.cos(TAU * l), inside = u0 * u0 + v0 * v0 < 1;
      const light = (inside ? 0.62 : 0.2) * (0.35 + 0.65 * band) / (1 + 0.12 * l * l);
      d[i] = 255 * light * (0.62 + 0.38 * Math.cos(a)); d[i + 1] = 255 * light * (0.5 + 0.42 * Math.cos(a - 2.1)); d[i + 2] = 255 * light * (0.78 + 0.22 * Math.cos(a - 4.0)); d[i + 3] = 255;
    }
    plateG.putImageData(img, 0, 0);
  }
  /** The tone itself: one turn around the circle. */
  function wave(/** @type {any} */ p, /** @type {number} */ t, /** @type {number} */ theta) {
    let x = Math.cos(theta), y = Math.sin(theta);
    const x0 = x;
    for (const [ax, ay, bx, by] of poles(p, t)) {
      const dx = x - ax, dy = y - ay, ex = x - bx, ey = y - by, wr = dx * ex + dy * ey, wi = dy * ex - dx * ey, n = 1 / (wr * wr + wi * wi), cr = (wr * wr - wi * wi) * n, ci = 2 * wr * wi * n;
      const nx = x * cr - y * ci; y = x * ci + y * cr; x = nx;
    }
    return x * (1 - p.anchor * 0.6) + x0 * p.anchor;
  }
  function family(/** @type {any} */ p) {
    const grid = holoGrid(), near = grid ? holoNearest(grid, grid.base / 2) : 220;
    return holoKin(grid, near, holoParams(p));
  }
  const cents = (/** @type {number} */ r) => 1200 * Math.log2(r);
  /** @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {any} p @param {number} t */
  function draw(g, w, h, p, t) {
    if (p === drawnFor && t - drawnAt < 0.045 && t >= drawnAt) return;
    drawnFor = p; drawnAt = t;
    g.clearRect(0, 0, w, h);
    disk(p, t);
    const s = h, cx = s / 2, R = s / 2 / 1.32;
    if (plate) { g.imageSmoothingEnabled = true; g.drawImage(plate, 0, 0, s, s); }
    g.strokeStyle = '#fff'; g.globalAlpha = 0.85; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, h / 2, R, 0, TAU); g.stroke();
    const at = TAU * t * 0.25; g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + R * Math.cos(at), h / 2 - R * Math.sin(at), 3, 0, TAU); g.fill();
    // one turn as a curve
    const left = s + 10, width = w - left - 8, mid = h * 0.32, amp = h * 0.22;
    g.strokeStyle = '#8fe6d2'; g.lineWidth = 1.4; g.beginPath();
    for (let i = 0; i <= 150; i++) { const y = mid - amp * wave(p, t, TAU * i / 150); if (i) g.lineTo(left + width * i / 150, y); else g.moveTo(left, y); }
    g.stroke();
    // the family on the open tones of the tuning
    const grid = holoGrid(), kin = family(p), base = grid ? holoNearest(grid, grid.base / 2) : 220, lo = -0.6, hi = Math.max(2.1, ...kin.map((k) => Math.log2(k))) + 0.1, X = (/** @type {number} */ o) => left + width * (o - lo) / (hi - lo), y0 = h - 16;
    g.fillStyle = '#5b5470';
    if (grid) for (const f of grid.tones) { const o = Math.log2(f / base); if (o >= lo && o <= hi) g.fillRect(X(o), y0 - 5, 1, 10); }
    kin.forEach((k, i) => { const gen = i === 0 ? 0 : i < 3 ? 1 : 2; g.globalAlpha = gen === 0 ? 1 : Math.min(1, 0.15 + p.bloom * (gen === 1 ? 1 : 0.8)); g.fillStyle = ['#fff', '#8fe6d2', '#c9a6ff'][gen]; g.beginPath(); g.arc(X(Math.log2(k)), y0 - 11 - gen * 7, 4 - gen, 0, TAU); g.fill(); });
    g.globalAlpha = 1;
  }

  const control = (/** @type {Xen.HolomorphParam} */ p) => ({ key: p[1], label: p[2], hint: p[9], min: p[3], max: p[4], curve: p[6], show: (/** @type {number} */ v) => holoFormat(p, v) });
  const bond = (/** @type {any} */ p) => {
    const k = family(p), named = (/** @type {number} */ i) => k[i].toFixed(3) + ' (' + Math.round(cents(k[i])) + ' ct)';
    return 'Sounding now: A = ' + named(1) + ', B = ' + named(2) + '.';
  };
  /** Small steps in regulator positions, never outside their range. */
  function mutate(/** @type {any} */ p, amount = 0.09) {
    for (const q of HOLO_PARAMS) if (['orbit', 'kin', 'env', 'motion', 'space'].includes(q[8]) && Math.random() < 0.45) {
      const bell = Math.random() + Math.random() + Math.random() - 1.5;
      p[q[1]] = holoFromUnit(q, holoToUnit(q, p[q[1]]) + bell * 2 * amount);
    }
    return p;
  }
  function breed(/** @type {any} */ p) {
    const all = __holoLibrary.list(), other = all[Math.floor(Math.random() * all.length)].params;
    for (const q of HOLO_PARAMS) if (q[8] !== 'hidden' && q[1] !== 'level') { const mix = Math.random() < 0.5 ? Math.random() * 0.25 : 0.5 + Math.random() * 0.3; p[q[1]] = holoFromUnit(q, holoToUnit(q, p[q[1]]) * (1 - mix) + holoToUnit(q, other[q[1]]) * mix); }
    return mutate(p, 0.03);
  }
  const S = __holoLibrary;
  /** @type {import('../ts/live/soundPanel').PanelModel} */
  const model = {
    title: 'Holomorph', accent: '#8fe6d2', fallback: __XenHolomorph.DEFAULT_ID,
    about: 'A tone is a point that runs around a circle. Poles bend its path, again and again, without moving the pitch. Its relatives stand on tones of your tuning.',
    sounds: () => S.list().map((s) => ({ id: S.prefix + s.id, name: s.name })), status: (id) => (S.isFromSong(id) ? 'From the song' : ''),
    name: (id) => S.find(id)?.name ?? null, isOwn: S.isOwn, isEdited: S.isEdited, params: S.params, saved: (id) => S.find(id)?.params,
    edit: S.edit, commit: S.commit, saveAs: S.saveAs, remove: S.remove, exportText: S.exportText, importText: S.importText,
    problem: (id) => S.problem(id),
    conflict: (id) => S.conflict(id) ?? S.conflicts()[0] ?? null,
    saveConflictAsCopy: S.saveConflictAsCopy, discardConflict: S.discardConflict,
    sections: () => HOLO_GROUPS.map(([id, title, note]) => ({ title: title[0] + title.slice(1).toLowerCase(), note, closed: id !== 'orbit' && id !== 'kin', controls: HOLO_PARAMS.filter((p) => p[8] === id).map(control), live: id === 'kin' ? bond : undefined })),
    actions: [
      { label: 'Mutate', hint: 'A small random step in many regulators. Undo takes it back.', run: (p) => mutate(p) },
      { label: 'Breed', hint: 'A child of this sound and another one of the library. Undo takes it back.', run: breed }
    ],
    picture: { height: 150, moving: true, label: 'The folded disk, one turn of the tone, and its relatives on the tones of the tuning', draw }
  };
  return model;
})();
