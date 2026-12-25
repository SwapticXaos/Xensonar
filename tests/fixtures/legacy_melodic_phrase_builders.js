// Frozen: src/app/forge/02_boot_and_workspace_tools.js before TS-MOD-29 (note factory, chords, bass patterns, composition motifs). Do not edit.
function Fi(e, t) {
  return QS(e, {
    id: crypto.randomUUID(),
    trackId: t.trackId,
    channelIndex: Math.max(0, Math.min(Ra(e) - 1, t.channelIndex)),
    octaveOffset: om(),
    startUnit: t.startUnit,
    durationUnits: t.durationUnits,
    fadeInUnits: t.fadeInUnits ?? 0,
    fadeOutUnits: t.fadeOutUnits ?? 0,
    velocity: t.velocity ?? 0.72
  });
}

function w7(e, t) {
  const n = Math.max(0, Math.round(t.strumUnits ?? 0)),
    r = Math.max(0, Math.min(0.3, t.velocitySlope ?? 0.08)),
    a = Xa(e);
  return QL(t.voicing)
    .map((o, i) => {
      const s = Math.min(Ra(e) - 1, t.rootChannelIndex + o);
      if (s < 0) return null;
      const l = Math.min(a - 0.125, t.startUnit + i * n);
      return Fi(e, {
        trackId: t.trackId,
        channelIndex: s,
        startUnit: l,
        durationUnits: t.durationUnits,
        octaveOffset: t.octaveOffset,
        fadeInUnits: i === 0 ? 0 : 1,
        fadeOutUnits: 1,
        velocity: qL(t.velocity - i * r)
      });
    })
    .filter((o) => !!o);
}
function UL(e, t) {
  const n = Xa(t),
    r = [],
    a = (c, d, p, f, b = -1, g = 0.88) => {
      d >= n ||
        r.push(
          Fi(t, {
            trackId: c,
            channelIndex: p,
            startUnit: d,
            durationUnits: nl(Math.min(f, n - d)),
            velocity: g,
            fadeOutUnits: 1
          })
        );
    },
    o = 0,
    i = Math.min(6, Ra(t) - 1),
    s = Math.min(3, Ra(t) - 1),
    l = Math.min(9, Ra(t) - 1);
  if (e === "forge_braided") {
    for (let c = 0; c < t.bars; c++) {
      const d = c * t.stepsPerBar;
      (a("bass", d + 0, o, 3),
        a("bass", d + 4, i, 2, -1, 0.8),
        a("bass", d + 8, s, 3, -1, 0.78),
        a("bass", d + 12, l, 2, -1, 0.76));
    }
    return r;
  }
  if (e === "forge_rooted" || e === "offbeat") {
    for (let c = 0; c < t.bars; c++) {
      const d = c * t.stepsPerBar;
      (a("bass", d + 0, o, 2),
        a("bass", d + 4, o, 2),
        a("bass", d + 8, i, 2, -1, 0.82),
        a("bass", d + 12, o, 2));
    }
    return r;
  }
  if (e === "walking") {
    for (let c = 0; c < n; c += 2) {
      const d = [o, s, i, l][Math.floor(c / 2) % 4] ?? o;
      a("bass", c, d, 2, -1, 0.74);
    }
    return r;
  }
  if (e === "arpeggio") {
    for (let c = 0; c < n; c += 1) {
      const d = [o, s, i, l][c % 4] ?? o;
      a("bass", c, d, 1, 0, 0.66);
    }
    return r;
  }
  for (let c = 0; c < t.bars; c++) {
    const d = c * t.stepsPerBar;
    (a("bass", d + 0, o, 2),
      a("bass", d + 3, o, 1, -1, 0.8),
      a("bass", d + 6, i, 1, -1, 0.76),
      a("bass", d + 8, o, 2),
      a("bass", d + 12, s, 2, -1, 0.7));
  }
  return r;
}
function _Ee(e, t, n) {
  const r = Math.max(0, Ra(e) - 1),
    a = (s) => Math.max(0, Math.min(r, Math.round(r * s))),
    o = {
      jazz: {
        bass: [0.7, 0.76, 0.81, 0.85, 0.89, 0.93, 0.97],
        companion: [0.42, 0.48, 0.54, 0.6, 0.66, 0.72, 0.78],
        aux: [0.26, 0.32, 0.38, 0.44, 0.5, 0.56, 0.62],
        texture: [0.08, 0.14, 0.2, 0.26, 0.32, 0.38, 0.44]
      },
      classical: {
        bass: [0.62, 0.68, 0.73, 0.78, 0.83, 0.88, 0.93],
        companion: [0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7],
        aux: [0.2, 0.26, 0.32, 0.38, 0.44, 0.5, 0.56],
        texture: [0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46]
      },
      oriental: {
        bass: [0.66, 0.72, 0.77, 0.82, 0.87, 0.92, 0.97],
        companion: [0.4, 0.45, 0.5, 0.56, 0.62, 0.68, 0.74],
        aux: [0.24, 0.29, 0.34, 0.4, 0.46, 0.52, 0.58],
        texture: [0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48]
      }
    };
  return (o[n][t] ?? o[n].companion).map(a);
}
function zEe(e) {
  return 0;
}
const mO = {
  jazz: {
    patternA: [
      [
        [0, 0, 0.24, 0.98],
        [0.36, 2, 0.12, 0.84],
        [0.62, 4, 0.16, 0.88]
      ],
      [
        [0, 1, 0.22, 0.96],
        [0.34, 3, 0.12, 0.84],
        [0.62, 5, 0.16, 0.88]
      ],
      [
        [0, 2, 0.22, 0.96],
        [0.32, 4, 0.12, 0.84],
        [0.58, 6, 0.16, 0.9],
        [0.84, 4, 0.08, 0.76]
      ],
      [
        [0, 1, 0.24, 0.98],
        [0.38, 3, 0.12, 0.84],
        [0.66, 0, 0.18, 0.82]
      ]
    ],
    patternB: [
      [
        [0, 0, 0.18, 0.94],
        [0.22, 1, 0.08, 0.78],
        [0.44, 3, 0.14, 0.88],
        [0.72, 2, 0.1, 0.8]
      ],
      [
        [0, 1, 0.18, 0.94],
        [0.22, 2, 0.08, 0.78],
        [0.44, 4, 0.14, 0.88],
        [0.72, 3, 0.1, 0.8]
      ],
      [
        [0, 2, 0.18, 0.94],
        [0.2, 3, 0.08, 0.78],
        [0.42, 5, 0.14, 0.88],
        [0.7, 4, 0.1, 0.8]
      ],
      [
        [0, 1, 0.18, 0.94],
        [0.24, 3, 0.08, 0.78],
        [0.5, 2, 0.12, 0.84],
        [0.76, 0, 0.14, 0.82]
      ]
    ],
    patternC: [
      [
        [0, 4, 0.16, 0.9],
        [0.26, 5, 0.12, 0.84],
        [0.56, 3, 0.18, 0.88]
      ],
      [
        [0, 5, 0.16, 0.9],
        [0.26, 6, 0.12, 0.84],
        [0.56, 4, 0.18, 0.88]
      ],
      [
        [0, 6, 0.16, 0.9],
        [0.28, 4, 0.12, 0.84],
        [0.58, 2, 0.18, 0.88]
      ],
      [
        [0, 4, 0.16, 0.9],
        [0.28, 2, 0.12, 0.84],
        [0.6, 0, 0.2, 0.9]
      ]
    ]
  },
  classical: {
    patternA: [
      [
        [0, 0, 0.2, 0.94],
        [0.3, 2, 0.16, 0.88],
        [0.62, 4, 0.18, 0.9]
      ],
      [
        [0, 1, 0.2, 0.94],
        [0.3, 3, 0.16, 0.88],
        [0.62, 5, 0.18, 0.9]
      ],
      [
        [0, 2, 0.2, 0.94],
        [0.3, 4, 0.16, 0.88],
        [0.62, 6, 0.18, 0.9]
      ],
      [
        [0, 1, 0.2, 0.94],
        [0.32, 3, 0.16, 0.88],
        [0.66, 0, 0.2, 0.9]
      ]
    ],
    patternB: [
      [
        [0, 0, 0.16, 0.92],
        [0.2, 2, 0.1, 0.84],
        [0.42, 4, 0.14, 0.88],
        [0.7, 2, 0.12, 0.82]
      ],
      [
        [0, 1, 0.16, 0.92],
        [0.2, 3, 0.1, 0.84],
        [0.42, 5, 0.14, 0.88],
        [0.7, 3, 0.12, 0.82]
      ],
      [
        [0, 2, 0.16, 0.92],
        [0.2, 4, 0.1, 0.84],
        [0.42, 6, 0.14, 0.88],
        [0.7, 4, 0.12, 0.82]
      ],
      [
        [0, 1, 0.16, 0.92],
        [0.22, 3, 0.1, 0.84],
        [0.48, 2, 0.14, 0.86],
        [0.74, 0, 0.12, 0.82]
      ]
    ],
    patternC: [
      [
        [0, 4, 0.16, 0.9],
        [0.24, 3, 0.12, 0.84],
        [0.5, 2, 0.14, 0.86],
        [0.78, 0, 0.18, 0.92]
      ],
      [
        [0, 5, 0.16, 0.9],
        [0.24, 4, 0.12, 0.84],
        [0.5, 3, 0.14, 0.86],
        [0.78, 1, 0.18, 0.92]
      ],
      [
        [0, 6, 0.16, 0.9],
        [0.24, 5, 0.12, 0.84],
        [0.5, 4, 0.14, 0.86],
        [0.78, 2, 0.18, 0.92]
      ],
      [
        [0, 4, 0.16, 0.9],
        [0.26, 2, 0.12, 0.84],
        [0.54, 1, 0.14, 0.86],
        [0.8, 0, 0.2, 0.94]
      ]
    ]
  },
  oriental: {
    patternA: [
      [
        [0, 0, 0.22, 1],
        [0.16, 1, 0.06, 0.78],
        [0.24, 2, 0.1, 0.82],
        [0.42, 3, 0.14, 0.88],
        [0.68, 2, 0.1, 0.82],
        [0.84, 0, 0.1, 0.76]
      ],
      [
        [0, 1, 0.2, 0.96],
        [0.14, 2, 0.06, 0.8],
        [0.24, 3, 0.1, 0.84],
        [0.44, 4, 0.14, 0.9],
        [0.7, 3, 0.1, 0.82],
        [0.86, 1, 0.08, 0.76]
      ],
      [
        [0, 2, 0.18, 0.94],
        [0.13, 3, 0.06, 0.8],
        [0.22, 4, 0.1, 0.84],
        [0.4, 5, 0.14, 0.9],
        [0.66, 4, 0.1, 0.82],
        [0.84, 2, 0.08, 0.76]
      ],
      [
        [0, 1, 0.2, 0.96],
        [0.18, 2, 0.06, 0.8],
        [0.3, 3, 0.1, 0.84],
        [0.5, 4, 0.14, 0.9],
        [0.74, 2, 0.1, 0.82],
        [0.88, 0, 0.08, 0.76]
      ]
    ],
    patternB: [
      [
        [0, 0, 0.16, 0.96],
        [0.12, 1, 0.06, 0.78],
        [0.2, 2, 0.1, 0.84],
        [0.36, 1, 0.08, 0.8],
        [0.5, 3, 0.14, 0.9],
        [0.72, 4, 0.12, 0.84],
        [0.88, 2, 0.08, 0.76]
      ],
      [
        [0, 1, 0.16, 0.96],
        [0.12, 2, 0.06, 0.78],
        [0.2, 3, 0.1, 0.84],
        [0.36, 2, 0.08, 0.8],
        [0.5, 4, 0.14, 0.9],
        [0.72, 5, 0.12, 0.84],
        [0.88, 3, 0.08, 0.76]
      ],
      [
        [0, 2, 0.16, 0.96],
        [0.12, 3, 0.06, 0.78],
        [0.2, 4, 0.1, 0.84],
        [0.36, 3, 0.08, 0.8],
        [0.5, 5, 0.14, 0.9],
        [0.72, 6, 0.12, 0.84],
        [0.88, 4, 0.08, 0.76]
      ],
      [
        [0, 1, 0.16, 0.96],
        [0.12, 2, 0.06, 0.78],
        [0.2, 3, 0.1, 0.84],
        [0.38, 4, 0.12, 0.86],
        [0.6, 2, 0.12, 0.82],
        [0.84, 0, 0.1, 0.76]
      ]
    ],
    patternC: [
      [
        [0, 3, 0.16, 0.94],
        [0.14, 2, 0.08, 0.82],
        [0.26, 1, 0.08, 0.78],
        [0.4, 0, 0.16, 0.86],
        [0.62, 2, 0.12, 0.84],
        [0.82, 0, 0.12, 0.8]
      ],
      [
        [0, 4, 0.16, 0.94],
        [0.14, 3, 0.08, 0.82],
        [0.26, 2, 0.08, 0.78],
        [0.4, 1, 0.16, 0.86],
        [0.62, 3, 0.12, 0.84],
        [0.82, 1, 0.12, 0.8]
      ],
      [
        [0, 5, 0.16, 0.94],
        [0.14, 4, 0.08, 0.82],
        [0.26, 3, 0.08, 0.78],
        [0.4, 2, 0.16, 0.86],
        [0.62, 4, 0.12, 0.84],
        [0.82, 2, 0.12, 0.8]
      ],
      [
        [0, 3, 0.16, 0.94],
        [0.16, 2, 0.08, 0.82],
        [0.3, 1, 0.1, 0.78],
        [0.5, 0, 0.18, 0.9],
        [0.78, 0, 0.12, 0.82]
      ]
    ]
  }
};
function jEe(e, t, n) {
  const r = mO[e]?.[t] ?? mO.jazz.patternA;
  return r[n % r.length] ?? r[0] ?? [];
}
function my(e, t) {
  return Math.max(0, Math.min(6, e + t));
}
function pO(e, t, n, r, a, o) {
  (e(t, n, Math.max(0.9, r * 0.34), a, o * 0.74),
    e(t + r * 0.03, my(n, 2), Math.max(0.75, r * 0.28), a, o * 0.58));
}
function lR(e, t, n) {
  if (__xenHasBuiltinCompositionScore(n.compositionPresetId))
    return __xenBuildBuiltinCompositionNotes(n.compositionPresetId, e, t, n);
  const r = Xa(n),
    a = Math.max(1, n.stepsPerBar),
    o = n.compositionPresetId ?? "jazz",
    i = _Ee(n, e, o),
    s = zEe(),
    l = e === "bass" ? 0.8 : e === "texture" ? 0.44 : e === "aux" ? 0.54 : 0.62,
    c = [],
    d = (p, f, b, g = s, y = l) => {
      p >= r ||
        c.push(
          Fi(n, {
            trackId: e,
            channelIndex: i[Math.max(0, Math.min(i.length - 1, Math.round(f)))] ?? i[0] ?? 0,
            startUnit: p,
            durationUnits: nl(Math.min(b, r - p)),
            velocity: y,
            fadeInUnits: Math.min(1.2, Math.max(0.06, b * 0.1)),
            fadeOutUnits: Math.min(2.5, Math.max(0.18, b * 0.2))
          })
        );
    };
  for (let p = 0; p < n.bars; p += 1) {
    const f = p * a,
      b = jEe(o, t, p);
    if (e === "bass") {
      (b.forEach(([x, A, M, v = 1], w) => {
        if (!(w === 0 || w === b.length - 1 || w % 2 === 0)) return;
        const R = f + a * x,
          k = Math.max(0.5, a * M * (w === 0 ? 1.6 : 1.22)),
          I = Math.max(0, Math.min(6, A - (o === "jazz" ? 1 : 0)));
        d(R, I, k, s, l * v * (w === 0 ? 1.06 : 0.96));
      }),
        t === "patternB" &&
          d(f + a * 0.5, my(b[0]?.[1] ?? 0, 1), Math.max(0.35, a * 0.12), s, l * 0.84));
      continue;
    }
    if (e === "companion") {
      b.forEach(([x, A, M, v = 1], w) => {
        const R = f + a * x,
          k = Math.max(0.28, a * M * 0.95),
          I = o === "classical" && t === "patternB" && w % 3 === 0 ? 1 : 0;
        d(R, my(A, I), k, s, l * v);
      });
      continue;
    }
    if (e === "aux") {
      b.forEach(([x, A, M, v = 1], w) => {
        if (w % 2 === 0 && t !== "patternC") return;
        const R = f + a * (x + 0.035),
          k = Math.max(0.18, a * M * 0.55),
          I = o === "oriental" ? (w % 3 === 0 ? -1 : 1) : w % 2 === 0 ? 1 : -1;
        (d(R, my(A, I), k, s, l * v * 0.92),
          (t === "patternC" || o === "oriental") &&
            d(R + a * 0.035, A, Math.max(0.12, k * 0.66), s, l * v * 0.74));
      });
      continue;
    }
    const g = b[0]?.[1] ?? 0;
    pO(d, f + a * 0.02, g, a, s, l);
    const y = b[b.length - 1]?.[1] ?? g;
    (pO(d, f + a * 0.56, y, a, s, l * 0.95),
      t === "patternC" && d(f + a * 0.32, my(g, 1), Math.max(0.5, a * 0.2), s, l * 0.52));
  }
  return c.sort((p, f) => cn(n, p) - cn(n, f));
}
