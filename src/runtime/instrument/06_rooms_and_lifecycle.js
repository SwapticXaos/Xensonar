/**
 * App Shell — Room Lazy-Loading, Routing & Global Audio Lifecycle Hooks
 *
 * Part of js-010-main-bundle. Coordinates room switching, lazy chunk boundaries,
 * visibility/blur audio safety suspension, and shared studio context setup.
 */

/* Rooms, Navigation Shell & Lifecycle Helpers
 * Formatted from single-line minified source in Wave 4 (zero semantic changes;
 * preserves all lexical identifiers and runtime contracts).
 */
const x6 = [
  {
    id: "MAIN",
    label: "I. THE INSTRUMENT",
    activeClass: "bg-white text-black",
    intentLabel: "Welcome \xB7 Enable audio"
  },
  {
    id: "NEXUS",
    label: "II. THE NEXUS",
    activeClass: "bg-white text-black",
    intentLabel: "Welcome \xB7 Enable audio"
  },
  {
    id: "TOPOLOGY",
    label: "III. TOPOLOGICAL MANIFOLD",
    activeClass: "bg-white text-black",
    intentLabel: "Explore topology field",
    pointerHint:
      "Wander the cursor to hear the pitch landscape; activate Mycelium to start motion and follow how the field responds.",
    firstRunHint:
      "Move cursor to drive pitch \xB7 Activate Mycelium to start \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_topology_hint_seen"
  },
  {
    id: "GAME",
    label: "IV. IRRLICHT ARENA",
    activeClass: "bg-amber-200 text-black",
    intentLabel: "Projectile game loop",
    pointerHint:
      "Move the cursor to read the battlefield and HUD first; then add keyboard movement and shots when you want the full arena loop.",
    firstRunHint: "A/D or arrows to move, Space to shoot \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_arena_hint_seen"
  },
  {
    id: "RESONANCE",
    label: "V. XENSONAR SYNTH",
    activeClass: "bg-purple-300 text-black",
    intentLabel: "Synth + agents + groove",
    pointerHint:
      "Move the cursor over the synth canvas to hear the microtonal grid; right-click sets the grid root note (snaps like left-click, or right-click any left-edge triangle incl. muted); click the Echo icon in the status bar to toggle echo; Wave and Groove panels for texture.",
    firstRunHint:
      "Move mouse to change pitch \xB7 Right-click sets grid root \xB7 Click Echo icon in status bar to toggle echo \xB7 Shell bar shows Interval (when grid on) + Root pills \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_resonance_hint_seen"
  },
  {
    id: "COMMONS",
    label: "VI. RESONANCE COMMONS",
    activeClass: "bg-emerald-300 text-black",
    intentLabel: "JI/EDO practice space",
    pointerHint:
      "Glide the cursor through the shared field to stir agents; watch pulses and wisps react; no keyboard needed to explore the mood.",
    firstRunHint:
      "\u2190 \u2192 \u2191 \u2193 move, Space/Click fire pulse \xB7 A\u2013L toggle agents \xB7 See legend (?)",
    firstRunStorageKey: "xensonar_commons_hint_seen"
  },
  {
    id: "L3LAB",
    label: "VII. L3 WORKSPACE",
    activeClass: "bg-blue-300 text-black",
    intentLabel: "L3 combat practice",
    pointerHint:
      "Aim with the mouse and fire sector waves; experiment with different angles and timings to feel the spatial rhythm.",
    firstRunHint: "Y/X/C/V sector waves, mouse or arrows to aim \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_l3_hint_seen"
  },
  {
    id: "PLATFORMER",
    label: "VIII. JUMP RUN JAM",
    activeClass: "bg-cyan-300 text-black",
    intentLabel: "Jump + Run soundtrack",
    pointerHint:
      "Start the route, then watch and listen: treat it as a living soundtrack and HUD even if you only poke with the mouse.",
    firstRunHint: "Left/Right or A/D to move, Space to jump \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_platformer_hint_seen"
  },
  {
    id: "HEXEVO",
    label: "IX. HEX EVO",
    activeClass: "bg-fuchsia-300 text-black",
    intentLabel: "Pantoffeltier \u2192 Melodic Loop",
    pointerHint:
      "Play Hex Evo until a paramecium becomes controllable. Then send it to Melodic Loop with the in-game button: mPRG projects DNA, movement, and action ecology as note blocks.",
    firstRunHint:
      "Hex Evo in the mPRG host \xB7 create a creature first, then \u2018Send paramecium to Melodic Loop\u2019",
    firstRunStorageKey: "xensonar_hex_evo_hint_seen"
  },
  {
    id: "SANDBOX",
    label: "X. SANDBOX",
    activeClass: "bg-neutral-400 text-black",
    intentLabel: "Minimal click-to-play",
    pointerHint:
      "Click anywhere on the canvas to hear single tones; drag slowly to trace how pitch flows across the space.",
    firstRunHint: "Click canvas to play tone \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_sandbox_hint_seen"
  },
  {
    id: "TUNINGLAB",
    label: "XI. TUNING LAB",
    activeClass: "bg-teal-300 text-black",
    intentLabel: "Cursor-driven pitch",
    pointerHint:
      "Move the cursor vertically to sweep pitch; click or Space to play. Toggle JI grid (G or button) to snap to just-intonation ratios.",
    firstRunHint:
      "Move cursor for pitch, click or Space to play; G toggles JI grid \xB7 See legend (?) for keys",
    firstRunStorageKey: "xensonar_tuninglab_hint_seen"
  },
  {
    id: "WORLDLAB",
    label: "XII. WORLD LAB",
    activeClass: "bg-indigo-300 text-black",
    intentLabel: "Inspect harmonic worlds",
    pointerHint:
      "Inspect the active harmonic world: see tuning, groove, tags, and raw export JSON for sharing or future editing.",
    firstRunHint:
      "Use World Lab to understand the current harmonic world\u2019s structure and export JSON you can save or tweak.",
    firstRunStorageKey: "xensonar_worldlab_hint_seen"
  },
  {
    id: "WORLDGALLERY",
    label: "XIII. WORLD GALLERY",
    activeClass: "bg-fuchsia-300 text-black",
    intentLabel: "Browse harmonic worlds",
    pointerHint:
      "Browse named harmonic worlds; click a world to load it into the synth, then follow the World Journey strip into other rooms.",
    firstRunHint:
      "Scroll the gallery, pick a world, then jump into Resonance or other rooms via the journey strip. See legend (?) for keys.",
    firstRunStorageKey: "xensonar_worldgallery_hint_seen"
  }
];
function Vx(e) {
  const t = x6.find((n) => n.id === e);
  if (!t) throw new Error(`[XENSONAR] Missing roomRegistry entry for "${e}".`);
  return t;
}
function Jre(e) {
  const t = Vx(e);
  return !t.firstRunHint || !t.firstRunStorageKey
    ? null
    : { hint: t.firstRunHint, storageKey: t.firstRunStorageKey };
}
function Zre(e) {
  const t = Jre(e);
  if (!t) throw new Error(`[XENSONAR] Missing first-run room discoverability config for "${e}".`);
  return t;
}
function eae(e, t) {
  const { timeoutMs: n = 8e3, dismissOnGlobalInput: r = false, firstRunDismissRef: a } = t ?? {},
    [o, i] = P.useState(() => typeof localStorage < "u" && !localStorage.getItem(e)),
    s = P.useCallback(() => {
      i(false);
      try {
        localStorage.setItem(e, "1");
      } catch {}
    }, [e]);
  return (
    P.useEffect(() => {
      if (!o) return;
      const l = window.setTimeout(s, n);
      return () => clearTimeout(l);
    }, [o, s, n]),
    P.useEffect(() => {
      if (!o || !r) {
        a && (a.current = null);
        return;
      }
      if (a)
        return (
          (a.current = s),
          () => {
            a.current = null;
          }
        );
      const l = () => s();
      return (
        window.addEventListener("keydown", l),
        window.addEventListener("pointerdown", l),
        () => {
          (window.removeEventListener("keydown", l), window.removeEventListener("pointerdown", l));
        }
      );
    }, [o, s, r, a]),
    { showFirstRunHint: o, dismissHint: s }
  );
}
function tae(e, t) {
  const { hint: n, storageKey: r } = Zre(e),
    { showFirstRunHint: a, dismissHint: o } = eae(r, t);
  return { firstRunHint: n, showFirstRunHint: a, dismissHint: o };
}
function nae({
  title: e,
  description: t,
  onBack: n,
  primaryAction: r,
  children: a,
  sectionClassName: o = "border border-neutral-800 bg-neutral-950 p-5 mt-4",
  backButtonClassName:
    i = "px-3 py-2 border border-neutral-700 text-neutral-300 hover:bg-neutral-800",
  titleClassName: s = "text-2xl text-violet-100",
  descriptionClassName: l = "text-sm text-neutral-400",
  backLabel: c = "Zurueck"
}) {
  return u.jsxs("section", {
    className: o,
    children: [
      u.jsxs("div", {
        className: "flex flex-wrap items-center justify-between gap-3 mb-4",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("h2", { className: s, children: e }),
              u.jsx("p", { className: l, children: t })
            ]
          }),
          u.jsxs("div", {
            className: "flex gap-2",
            children: [
              u.jsx("button", { type: "button", onClick: n, className: i, children: c }),
              r
            ]
          })
        ]
      }),
      a
    ]
  });
}
function d4({ children: e, className: t }) {
  return u.jsx("div", {
    className: `text-xs text-neutral-400 border border-neutral-800 bg-black/40 rounded px-3 py-2 ${t ?? ""}`,
    children: e
  });
}
function rae(e) {
  const t = [];
  return (
    Number.isFinite(e.baseFreq) && t.push(`${e.baseFreq.toFixed(2)} Hz`),
    e.gridTuning && t.push(e.gridTuning.toUpperCase()),
    e.quantizeOn ? t.push(`1/${e.quantizeSubdivision} groove`) : t.push("Free time"),
    e.profile?.intensity && t.push(`Intensity: ${e.profile.intensity}`),
    t.join(" \xB7 ")
  );
}
const aae = 1;
function JF(e) {
  return {
    version: aae,
    id: e.id,
    label: e.label,
    description: e.description,
    baseFreq: e.baseFreq,
    gridTuning: e.gridTuning,
    quantizeOn: e.quantizeOn,
    quantizeBpm: e.quantizeBpm,
    quantizeSubdivision: e.quantizeSubdivision,
    tags: [...e.tags],
    profile: { ...e.profile },
    mood: e.mood ?? void 0,
    exportedAt: /* @__PURE__ */ new Date().toISOString()
  };
}
function M6(e, t) {
  return e.id != null && e.id !== "" && t.id != null && t.id !== ""
    ? e.id === t.id
    : !(
        e.gridTuning !== t.gridTuning ||
        Math.abs(e.baseFreq - t.baseFreq) > 0.01 ||
        e.quantizeOn !== t.quantizeOn ||
        e.quantizeSubdivision !== t.quantizeSubdivision ||
        Math.abs(e.quantizeBpm - t.quantizeBpm) > 0.5
      );
}
const w6 = "xensonar.worldNotes.v1";
function oae(e) {
  if (!e) return {};
  try {
    const t = JSON.parse(e);
    return !t || typeof t != "object" ? {} : t;
  } catch {
    return {};
  }
}
function iae(e) {
  try {
    return JSON.stringify(e);
  } catch {
    return "{}";
  }
}
function R6(e) {
  return e.id
    ? `id:${e.id}`
    : e.label
      ? `label:${e.label}`
      : `grid:${e.gridTuning}:${e.baseFreq.toFixed(4)}`;
}
function C6() {
  if (typeof window > "u") return {};
  const e = window.localStorage.getItem(w6);
  return oae(e);
}
function m4(e) {
  typeof window > "u" || window.localStorage.setItem(w6, iae(e));
}
function sae(e) {
  if (!e) return "";
  const t = R6(e);
  return C6()[t] ?? "";
}
function lae(e, t) {
  if (!e || typeof window > "u") return;
  const n = R6(e),
    r = C6();
  if (!t.trim()) {
    const { [n]: o, ...i } = r;
    m4(i);
    return;
  }
  const a = { ...r, [n]: t };
  m4(a);
}
const cae = [
    {
      id: "ji-commons-practice-space",
      label: "JI \xB7 Commons Practice Space",
      description:
        "Just Intonation practice orbit tuned for Commons and Arena: warm pad grid with gentle chimes on a steady 1/16 groove.",
      baseFreq: 220,
      gridTuning: "ji",
      quantizeOn: true,
      quantizeBpm: 92,
      quantizeSubdivision: "16",
      tags: ["Just Intonation", "Commons", "Practice", "Groove"],
      profile: { intensity: "balanced" },
      mood: "Practice"
    },
    {
      id: "ji-commons-wash-orbit",
      label: "JI \xB7 Commons Wash Orbit",
      description:
        "Just Intonation wash orbit for Commons: warm pad chords and slow chimes on a 1/16 wash grid for shared-field listening.",
      baseFreq: 220,
      gridTuning: "ji",
      quantizeOn: true,
      quantizeBpm: 76,
      quantizeSubdivision: "16",
      tags: ["Just Intonation", "Commons", "Wash", "Practice"],
      profile: { intensity: "balanced" },
      mood: "Warm"
    },
    {
      id: "ji-warm-constellation",
      label: "JI \xB7 Warm Constellation",
      description: "Just Intonation drone with balanced groove and constellation-friendly density.",
      baseFreq: 220,
      gridTuning: "ji",
      quantizeOn: true,
      quantizeBpm: 96,
      quantizeSubdivision: "16",
      tags: ["Just Intonation", "Groove", "Constellation"],
      profile: { intensity: "balanced" },
      mood: "Warm"
    },
    {
      id: "bp-wash-orbit",
      label: "BP \xB7 Wash Orbit",
      description: "Non-octave Bohlen\u2013Pierce wash with dense rhythmic texture.",
      baseFreq: 330,
      gridTuning: "bp",
      quantizeOn: true,
      quantizeBpm: 120,
      quantizeSubdivision: "64",
      tags: ["Bohlen\u2013Pierce", "Non-octave", "Wash"],
      profile: { intensity: "dense" },
      mood: "Ethereal"
    },
    {
      id: "bp-glass-halo",
      label: "BP \xB7 Glass Halo",
      description:
        "Introductory Bohlen\u2013Pierce glass halo world: a clear 1/32 grid with gentle motion for hearing the non-octave colours before stepping into denser motion worlds.",
      baseFreq: 330,
      gridTuning: "bp",
      quantizeOn: true,
      quantizeBpm: 84,
      quantizeSubdivision: "32",
      tags: ["Bohlen\u2013Pierce", "Intro", "Glass", "Practice"],
      profile: { intensity: "light" },
      mood: "Ethereal"
    },
    {
      id: "bp-lantern-run",
      label: "BP \xB7 Lantern Run",
      description:
        "Non-octave Bohlen\u2013Pierce lantern pulses tuned for motion: a clear 1/16 grid that pairs naturally with Arena and Jump Run rooms.",
      baseFreq: 330,
      gridTuning: "bp",
      quantizeOn: true,
      quantizeBpm: 102,
      quantizeSubdivision: "16",
      tags: ["Bohlen\u2013Pierce", "Arena", "Platformer", "Practice"],
      profile: { intensity: "balanced" },
      mood: "Rhythmic"
    },
    {
      id: "19edo-light-lattice",
      label: "19-EDO \xB7 Light Lattice",
      description: "Light-touch 19-EDO lattice with free-time feel for exploratory play.",
      baseFreq: 261.63,
      gridTuning: "19edo",
      quantizeOn: false,
      quantizeBpm: 110,
      quantizeSubdivision: "32",
      tags: ["19-EDO", "Microtonal", "Free-time"],
      profile: { intensity: "light" },
      mood: "Exploratory"
    },
    {
      id: "19edo-training-orbit",
      label: "19-EDO \xB7 Training Orbit",
      description:
        "19-EDO motion-training world at mid register: a clear 1/32 human grid tuned for precise, repeatable ladder practice that bridges the 12-EDO reference and 19-EDO drift orbits.",
      baseFreq: 220,
      gridTuning: "19edo",
      quantizeOn: true,
      quantizeBpm: 100,
      quantizeSubdivision: "32",
      tags: ["19-EDO", "Ladder", "Training", "Arena", "Platformer"],
      profile: { intensity: "balanced" },
      mood: "Training"
    },
    {
      id: "22edo-arena-pulsefield",
      label: "22-EDO \xB7 Arena Pulsefield",
      description:
        "22-EDO copper pulses on a steady 1/16 grid; tuned as a clear rhythmic practice orbit that still reveals quarter-tone colour.",
      baseFreq: 220,
      gridTuning: "22edo",
      quantizeOn: true,
      quantizeBpm: 104,
      quantizeSubdivision: "16",
      tags: ["22-EDO", "Arena", "Practice", "Pulse"],
      profile: { intensity: "balanced" },
      mood: "Rhythmic"
    },
    {
      id: "22edo-training-bridge",
      label: "22-EDO \xB7 Training Bridge",
      description:
        "22-EDO training bridge at mid register: a clear 1/32 human grid that makes it easy to hear and repeat quarter-tone steps when coming from the 12-EDO reference orbit.",
      baseFreq: 220,
      gridTuning: "22edo",
      quantizeOn: true,
      quantizeBpm: 96,
      quantizeSubdivision: "32",
      tags: ["22-EDO", "Ladder", "Training"],
      profile: { intensity: "balanced" },
      mood: "Training"
    },
    {
      id: "22edo-commons-wash-ladder",
      label: "22-EDO \xB7 Commons Wash Ladder",
      description:
        "22-EDO commons wash world: copper bell chords and shimmer particles over a 1/16 wash grid tuned for shared-field quarter-tone practice and gentle motion.",
      baseFreq: 220,
      gridTuning: "22edo",
      quantizeOn: true,
      quantizeBpm: 84,
      quantizeSubdivision: "16",
      tags: ["22-EDO", "Commons", "Wash", "Practice"],
      profile: { intensity: "balanced" },
      mood: "Warm"
    },
    {
      id: "31edo-training-orbit",
      label: "31-EDO \xB7 Training Orbit",
      description:
        "31-EDO motion-training world: a clear 1/32 human grid at mid register tuned for precise, repeatable ladder practice in Arena and Platformer.",
      baseFreq: 220,
      gridTuning: "31edo",
      quantizeOn: true,
      quantizeBpm: 104,
      quantizeSubdivision: "32",
      tags: ["31-EDO", "Arena", "Platformer", "Practice"],
      profile: { intensity: "balanced" },
      mood: "Training"
    },
    {
      id: "17edo-training-ladder",
      label: "17-EDO \xB7 Training Ladder",
      description:
        "17-EDO ladder-training world at mid register: a clear 1/32 human grid tuned for precise, repeatable microtonal step practice that bridges familiar 12-EDO and Just Intonation colours.",
      baseFreq: 220,
      gridTuning: "17edo",
      quantizeOn: true,
      quantizeBpm: 96,
      quantizeSubdivision: "32",
      tags: ["17-EDO", "Ladder", "Training"],
      profile: { intensity: "balanced" },
      mood: "Training"
    },
    {
      id: "tuninglab-reference-orbit",
      label: "Tuning Lab \xB7 Reference Orbit",
      description:
        "Neutral reference world for tuning experiments: steady 12-EDO grid at concert A with gentle wash for comparing JI, EDOs, and BP scenes.",
      baseFreq: 440,
      gridTuning: "12edo",
      quantizeOn: true,
      quantizeBpm: 96,
      quantizeSubdivision: "16",
      tags: ["Tuning Lab", "Reference", "12-EDO"],
      profile: { intensity: "balanced" },
      mood: "Neutral"
    },
    {
      id: "ji-interval-ear-orbit",
      label: "JI \xB7 Interval Ear Orbit",
      description:
        "Ear-training Just Intonation world: calm wash grid with minimal motion so pure intervals and small tuning bends stay in focus.",
      baseFreq: 220,
      gridTuning: "ji",
      quantizeOn: true,
      quantizeBpm: 72,
      quantizeSubdivision: "16",
      tags: ["Just Intonation", "Ear training", "Intervals", "Practice"],
      profile: { intensity: "light" },
      mood: "Training"
    }
  ],
  p4 = cae.map((e) => JF(e)),
  uae = [
    {
      id: "reference-ji-19edo",
      label: "Reference \u2192 JI \u2192 19-EDO",
      description:
        "Start from a neutral 12-EDO reference orbit, then step into a warm JI constellation and a light 19-EDO lattice to hear how tuning bends the same grid.",
      worldIds: ["tuninglab-reference-orbit", "ji-warm-constellation", "19edo-light-lattice"]
    },
    {
      id: "ji-practice-motion",
      label: "JI Practice \u2192 Motion Rooms",
      description:
        "Start in a steady Just Intonation practice space, then carry that same harmonic world into motion rooms for Arena/Platformer practice and shared-field play.",
      worldIds: ["ji-commons-practice-space", "22edo-arena-pulsefield", "bp-lantern-run"]
    },
    {
      id: "reference-to-bp",
      label: "Reference \u2192 BP",
      description:
        "Begin in the 12-EDO reference orbit, then jump into a dense Bohlen\u2013Pierce wash orbit to compare octave-based and non-octave harmonic worlds.",
      worldIds: ["tuninglab-reference-orbit", "bp-wash-orbit"]
    },
    {
      id: "arena-commons-platformer",
      label: "Arena \u2192 Commons \u2192 Platformer",
      description:
        "Walk a rhythmic path: start in a 22-EDO arena pulsefield, cool down in a shared JI commons wash, then listen to the same world drive the Jump Run soundtrack.",
      worldIds: ["22edo-arena-pulsefield", "ji-warm-constellation", "tuninglab-reference-orbit"]
    },
    {
      id: "reference-bp-intro",
      label: "Reference \u2192 BP Intro",
      description:
        "Start in the neutral 12-EDO reference orbit, then move into a gentle Bohlen\u2013Pierce glass halo before stepping into the BP lantern run motion world.",
      worldIds: ["tuninglab-reference-orbit", "bp-glass-halo", "bp-lantern-run"],
      kind: "training"
    },
    {
      id: "bp-motion-training",
      label: "BP Motion Training",
      description:
        "Train motion in the non-octave Bohlen\u2013Pierce world: start with a clear 1/16 BP Lantern Run orbit, then move into a denser BP Wash Orbit for flowing, high-density practice.",
      worldIds: ["bp-lantern-run", "bp-wash-orbit"],
      kind: "training"
    },
    {
      id: "reference-31edo-training",
      label: "Reference \u2192 31-EDO Training",
      description:
        "Start in the neutral 12-EDO reference orbit, then step into a 31-EDO training world tuned for precise ladder practice that carries into Arena and Platformer.",
      worldIds: ["tuninglab-reference-orbit", "31edo-training-orbit"],
      kind: "training"
    },
    {
      id: "reference-22edo-bridge",
      label: "Reference \u2192 22-EDO Bridge",
      description:
        "Begin in the neutral 12-EDO reference orbit, then move into a 22-EDO training bridge world before stepping into the 22-EDO arena pulsefield for motion practice.",
      worldIds: [
        "tuninglab-reference-orbit",
        "22edo-training-bridge",
        "22edo-commons-wash-ladder",
        "22edo-arena-pulsefield"
      ],
      kind: "training"
    },
    {
      id: "reference-17edo-ladder",
      label: "Reference \u2192 17-EDO Ladder",
      description:
        "Start in the neutral 12-EDO reference orbit, then move into a 17-EDO training ladder world to feel microtonal steps between familiar semitones before carrying the same shapes into motion rooms.",
      worldIds: ["tuninglab-reference-orbit", "17edo-training-ladder"],
      kind: "training"
    },
    {
      id: "reference-19edo-training",
      label: "Reference \u2192 19-EDO Training",
      description:
        "Start in the neutral 12-EDO reference orbit, then move into a 19-EDO training orbit tuned for microtonal ladder practice before exploring freer 19-EDO drift worlds.",
      worldIds: ["tuninglab-reference-orbit", "19edo-training-orbit", "19edo-light-lattice"],
      kind: "training"
    }
  ];
function dae(e) {
  const t = new Set(e.tags.map((o) => o.toLowerCase())),
    n = [];
  (n.push("RESONANCE"),
    (t.has("commons") ||
      t.has("practice") ||
      t.has("training") ||
      t.has("just intonation") ||
      e.gridTuning === "ji") &&
      n.push("COMMONS"),
    (t.has("combat") || t.has("l3") || e.profile?.intensity === "dense") && n.push("L3LAB"),
    (t.has("arena") || t.has("game") || t.has("groove")) && n.push("GAME"),
    (t.has("platformer") || t.has("jump run")) && n.push("PLATFORMER"),
    e.gridTuning !== "12edo" && n.push("TOPOLOGY"));
  const r = /* @__PURE__ */ new Set(),
    a = [];
  for (const o of n) r.has(o) || (r.add(o), a.push(o));
  return a;
}
function mae(e, t) {
  const n = t?.limit ?? 4,
    a = p4
      .map((o) => {
        const i = new Set(o.tags.map((c) => c.toLowerCase())),
          s = (o.mood ?? "").toLowerCase();
        let l = 0;
        return (
          e === "RESONANCE" &&
            ((l += 1), (i.has("groove") || i.has("wash") || i.has("tight")) && (l += 1)),
          e === "COMMONS" &&
            ((i.has("commons") ||
              i.has("practice") ||
              i.has("training") ||
              i.has("just intonation")) &&
              (l += 3),
            o.gridTuning === "ji" && (l += 1)),
          e === "GAME" &&
            ((i.has("arena") || i.has("pulse") || i.has("groove")) && (l += 3),
            (i.has("platformer") || i.has("practice")) && (l += 1)),
          e === "PLATFORMER" &&
            ((i.has("platformer") || i.has("jump run")) && (l += 3),
            (i.has("arena") || i.has("practice")) && (l += 1)),
          e === "TOPOLOGY" &&
            (o.gridTuning !== "12edo" && (l += 2),
            (i.has("microtonal") || i.has("starscape")) && (l += 1)),
          e === "TUNINGLAB" &&
            ((i.has("tuning lab") || s.includes("neutral")) && (l += 3),
            (i.has("ladder") || i.has("training")) && (l += 2),
            i.has("reference") && (l += 2)),
          e === "L3LAB" &&
            ((i.has("l3") || i.has("combat")) && (l += 3),
            o.profile.intensity === "dense" && (l += 1)),
          e === "SANDBOX" &&
            ((s.includes("neutral") || i.has("reference")) && (l += 2),
            (o.profile.intensity === "light" || o.profile.intensity === "balanced") && (l += 1)),
          (e === "WORLDLAB" || e === "WORLDGALLERY") &&
            (o.label && o.description && (l += 2), o.tags.length > 0 && (l += 1)),
          { world: o, score: l }
        );
      })
      .filter((o) => o.score > 0)
      .sort((o, i) => i.score - o.score)
      .slice(0, n)
      .map((o) => o.world);
  return a.length > 0 ? a : p4.slice(0, n);
}
function k6(e) {
  const t = /* @__PURE__ */ new Set();
  (t.add(e), e.includes("_") && t.add(e.replace(/_/g, "-")));
  const n = /^edo(\d+)_(.+)$/.exec(e);
  if (n) {
    const [, r, a] = n,
      o = a.replace(/_/g, "-");
    t.add(`${r}edo-${o}`);
  }
  return Array.from(t);
}
function pae(e, t) {
  if (!t) return null;
  const n = e.worldIds;
  if (n.length === 0) return null;
  const r = k6(t);
  let a = -1;
  for (let o = 0; o < n.length; o += 1)
    if (r.includes(n[o])) {
      a = o;
      break;
    }
  return a === -1 ? null : { index: a, total: n.length };
}
function hae(e) {
  if (!e) return [];
  const t = k6(e);
  return uae.filter((n) => n.worldIds.some((r) => t.includes(r)));
}
function fae(e) {
  return dae(e);
}
function gae(e, t) {
  return mae(e, t);
}
const ZF = "xensonar.worldFavorites.v1",
  bae = ZF;
function yae(e) {
  if (!e) return [];
  try {
    const t = JSON.parse(e);
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
}
function Sae(e) {
  try {
    return JSON.stringify(e);
  } catch {
    return "[]";
  }
}
function h4() {
  if (typeof window > "u") return [];
  const e = window.localStorage.getItem(ZF);
  return yae(e);
}
function f4(e) {
  typeof window > "u" || window.localStorage.setItem(ZF, Sae(e));
}
function g4(e, t) {
  return e.some((n) => M6(n, t));
}
function vae(e, t) {
  const n = JF(t);
  return e.some((a) =>
    a.id && n.id && a.id === n.id
      ? true
      : a.gridTuning === n.gridTuning &&
        Math.abs(a.baseFreq - n.baseFreq) < 1e-4 &&
        a.quantizeOn === n.quantizeOn &&
        a.quantizeSubdivision === n.quantizeSubdivision &&
        Math.abs(a.quantizeBpm - n.quantizeBpm) < 1e-4
  )
    ? e
    : [n, ...e].slice(0, 24);
}
function Aae(e, t) {
  return t.exportedAt ? e.filter((n) => n.exportedAt !== t.exportedAt) : e;
}
function xae(e, t) {
  const n = P.useRef(t);
  (P.useEffect(() => {
    n.current = t;
  }, [t]),
    P.useEffect(() => {
      if (typeof window > "u") return;
      const r = (a) => {
        a.key === e && n.current();
      };
      return (
        window.addEventListener("storage", r),
        () => window.removeEventListener("storage", r)
      );
    }, [e]));
}
function Mae({ world: e, children: t, className: n = "", onSelectRoom: r }) {
  if (!e || !e.label) return null;
  const a = rae(e),
    o = e.tags.length > 0,
    [i, s] = P.useState(""),
    [l, c] = P.useState(false),
    [d, p] = P.useState([]),
    [f, b] = P.useState(null),
    g = P.useMemo(() => fae(e), [e]),
    y = P.useMemo(() => hae(e.id ?? null), [e]),
    x = y[0] ?? null,
    A = x != null ? pae(x, e.id ?? null) : null,
    M = P.useMemo(() => g4(d, e), [d, e]);
  (P.useEffect(() => {
    s(sae(e));
  }, [e]),
    P.useEffect(() => {
      p(h4());
    }, []),
    xae(bae, () => p(h4())));
  const v = () => {
      p((R) => {
        if (g4(R, e)) {
          const E = R.find((L) => L.id === (e.id ?? null));
          if (!E) return R;
          const F = Aae(R, E);
          return (f4(F), F);
        }
        const I = vae(R, e);
        return (f4(I), I);
      });
    },
    w = async () => {
      try {
        const R = JF(e),
          k = JSON.stringify(R);
        typeof navigator < "u" && navigator.clipboard?.writeText
          ? (await navigator.clipboard.writeText(k), b("Copied JSON"))
          : b("Clipboard unavailable");
      } catch {
        b("Copy failed");
      } finally {
        window.setTimeout(() => b(null), 1600);
      }
    };
  return u.jsxs("div", {
    className: `mb-3 border border-neutral-800 bg-black/40 p-3 text-xs text-neutral-300 ${n}`,
    children: [
      u.jsx("div", {
        className: "text-[10px] uppercase tracking-widest text-neutral-500 mb-1",
        children: "Active World"
      }),
      u.jsxs("div", {
        className: "flex flex-wrap items-center gap-1.5 mb-0.5",
        children: [
          u.jsx("span", { className: "text-neutral-100 font-semibold", children: e.label }),
          e.mood &&
            u.jsx("span", {
              className:
                "rounded border border-neutral-700 px-1.5 py-0.5 text-[9px] bg-neutral-900/60 text-neutral-300",
              children: e.mood
            }),
          f && u.jsx("span", { className: "ml-auto text-[9px] text-emerald-300", children: f }),
          u.jsxs("div", {
            className: "ml-auto flex items-center gap-1",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: w,
                className:
                  "rounded border border-neutral-700 bg-neutral-900/80 px-1.5 py-0.5 text-[9px] text-neutral-300 transition-colors hover:border-sky-400 hover:text-sky-100",
                title: "Copy this world's JSON export to the clipboard",
                children: "Copy JSON"
              }),
              u.jsx("button", {
                type: "button",
                onClick: v,
                className:
                  "rounded border border-neutral-700 bg-neutral-900/80 px-1.5 py-0.5 text-[9px] text-neutral-300 transition-colors hover:border-amber-400 hover:text-amber-100",
                title: M
                  ? "Remove this world from your favorites"
                  : "Add this world to your favorites",
                children: M ? "\u2605 Favorite" : "\u2606 Favorite"
              })
            ]
          })
        ]
      }),
      e.description &&
        u.jsx("div", { className: "text-neutral-300 mb-1", children: e.description }),
      a && u.jsx("div", { className: "text-[10px] text-neutral-400 mb-1", children: a }),
      o &&
        u.jsx("div", {
          className: "flex flex-wrap gap-1 mb-1",
          children: e.tags.map((R) =>
            u.jsx(
              "span",
              {
                className:
                  "px-1.5 py-0.5 border border-neutral-700 text-[9px] rounded-sm bg-neutral-900/60 text-neutral-200",
                children: R
              },
              R
            )
          )
        }),
      y.length > 0 &&
        u.jsxs("div", {
          className: "mt-1 text-[10px] text-neutral-400 flex flex-wrap items-center gap-1",
          children: [
            u.jsx("span", {
              className: "uppercase tracking-widest text-neutral-500 mr-1",
              children: "Journeys:"
            }),
            u.jsx("span", { children: y.map((R) => R.label).join(" \xB7 ") }),
            x &&
              A &&
              u.jsxs("span", {
                className:
                  "rounded border border-emerald-500/60 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] text-emerald-100",
                children: ["Step ", A.index + 1, " of ", A.total]
              })
          ]
        }),
      a && !o && u.jsx("div", { className: "text-[10px] text-neutral-400 mb-1", children: a }),
      (i || l) &&
        u.jsxs("div", {
          className: "mt-1",
          children: [
            i &&
              !l &&
              u.jsx("div", {
                className: "mb-1 text-[10px] text-neutral-400 italic whitespace-pre-line",
                children: i
              }),
            l &&
              u.jsx("textarea", {
                value: i,
                onChange: (R) => {
                  const k = R.target.value;
                  (s(k), lae(e, k));
                },
                rows: 2,
                className:
                  "w-full min-h-[40px] resize-y rounded-sm border border-neutral-800 bg-black/60 px-1.5 py-1 text-[10px] text-neutral-200 focus:border-neutral-500 focus:outline-none",
                placeholder: "Jot down ideas or setlist notes for this world\u2026"
              }),
            u.jsx("button", {
              type: "button",
              onClick: () => c((R) => !R),
              className:
                "mt-1 rounded border border-neutral-700 bg-neutral-900/80 px-1.5 py-0.5 text-[9px] text-neutral-300 transition-colors hover:border-neutral-500 hover:bg-neutral-800",
              children: l ? "Done" : i ? "Edit world note" : "Add world note"
            })
          ]
        }),
      g.length > 0 &&
        u.jsxs("div", {
          className: "mt-1 text-[10px] text-neutral-400",
          children: [
            u.jsx("span", {
              className: "uppercase tracking-widest text-neutral-500 mr-1",
              children: "Recommended for:"
            }),
            r
              ? u.jsx("div", {
                  className: "mt-0.5 flex flex-wrap gap-1",
                  children: g.map((R) => {
                    const k = Vx(R);
                    return u.jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => r(R),
                        className:
                          "rounded border border-neutral-700 bg-neutral-900/70 px-1.5 py-0.5 text-[9px] text-neutral-200 transition-colors hover:border-emerald-400 hover:text-emerald-50",
                        children: k.label
                      },
                      R
                    );
                  })
                })
              : u.jsx("span", { children: g.map((R) => Vx(R).label).join(" \xB7 ") })
          ]
        }),
      t && u.jsx("div", { className: "mt-1 text-neutral-400", children: t })
    ]
  });
}
const wae = (e) =>
    e.quantizeOn
      ? `Quantisierung: ${Math.round(e.quantizeBpm)} BPM \xB7 1/${e.quantizeSubdivision}`
      : "Quantisierung: frei",
  Rae = ({
    title: e = "Harmonischer Kontext",
    modeLabel: t,
    slice: n,
    rootHz: r,
    tuningLabel: a,
    intensity: o,
    className: i = ""
  }) => {
    const s = wae(n),
      l = [];
    if ((t && l.push(t), r !== void 0 || a)) {
      const c = [];
      (r !== void 0 && Number.isFinite(r) && c.push(`Root: ${r.toFixed(2)} Hz`),
        a && c.push(a),
        c.length > 0 && l.push(c.join(" \xB7 ")));
    }
    return (
      l.push(s),
      o && l.push(`Intensity: ${o}`),
      u.jsxs("div", {
        className: `text-xs border border-neutral-800 bg-black/40 p-3 ${i}`,
        children: [
          u.jsx("div", { className: "text-neutral-400 mb-1", children: e }),
          u.jsx("div", {
            className: "text-neutral-100 space-y-0.5",
            children: l.map((c, d) => u.jsx("div", { children: c }, d))
          })
        ]
      })
    );
  },
  Cae = ({
    world: e,
    slice: t,
    rootHz: n,
    tuningLabel: r,
    modeLabel: a,
    worldHintChildren: o,
    onSelectRoom: i,
    className: s = ""
  }) => {
    const l = e?.profile?.intensity;
    return u.jsxs("div", {
      className: `space-y-2 ${s}`,
      children: [
        e && u.jsx(Mae, { world: e, onSelectRoom: i, children: o }),
        u.jsx(Rae, { modeLabel: a, slice: t, rootHz: n, tuningLabel: r, intensity: l })
      ]
    });
  },
  P6 = ["a", "s", "d", "f", "g", "h", "j", "k", "l"];
function kae() {
  const e = {
    ArrowLeft: { type: "cursor", dir: "left" },
    ArrowRight: { type: "cursor", dir: "right" },
    ArrowUp: { type: "cursor", dir: "up" },
    ArrowDown: { type: "cursor", dir: "down" },
    " ": { type: "action" }
  };
  return (
    P6.forEach((t, n) => {
      e[t] = { type: "agentToggle", index: n };
    }),
    e
  );
}
const b4 = kae();
function Pae(e) {
  return b4[e] ?? b4[e.toLowerCase()];
}
function Iae({
  clientX: e,
  clientY: t,
  rectLeft: n,
  rectTop: r,
  rectWidth: a,
  rectHeight: o,
  canvasWidth: i,
  canvasHeight: s
}) {
  const l = Math.max(1, a),
    c = Math.max(1, o),
    d = Math.max(1, i),
    p = Math.max(1, s),
    f = ((e - n) / l) * d,
    b = ((t - r) / c) * p;
  return { x: clampNum(f, 0, d), y: clampNum(b, 0, p) };
}
function Eae(e) {
  const t = e.currentTarget,
    n = t.getBoundingClientRect();
  return Iae({
    clientX: e.clientX,
    clientY: e.clientY,
    rectLeft: n.left,
    rectTop: n.top,
    rectWidth: n.width,
    rectHeight: n.height,
    canvasWidth: t.width,
    canvasHeight: t.height
  });
}
const Fae = 1100,
  Tae = 560;
function Lae({ room: e, onImportWorld: t, harmonicWorld: n, limit: r = 5, className: a = "" }) {
  const o = P.useMemo(() => gae(e, { limit: r }), [e, r]),
    s = Vx(e)?.label ?? e;
  return !t || o.length === 0
    ? null
    : u.jsxs("div", {
        className: `flex flex-col gap-1.5 ${a}`,
        children: [
          u.jsxs("span", {
            className: "text-[9px] text-neutral-500 uppercase tracking-widest",
            children: ["Recommended for ", s]
          }),
          u.jsx("div", {
            className: "flex flex-wrap gap-1.5 items-center",
            children: o.map((l) => {
              const c = !!n && M6(l, n),
                d = l.label ?? l.id ?? "World";
              return u.jsxs(
                "button",
                {
                  type: "button",
                  onClick: () => t(l),
                  title: l.description ?? void 0,
                  className: `px-2.5 py-1 border text-[10px] transition-colors ${c ? "border-amber-400 text-amber-200 bg-amber-500/20 cursor-default" : "border-neutral-600 text-neutral-300 hover:border-neutral-500 hover:bg-neutral-800/80"}`,
                  children: [
                    u.jsx("span", {
                      className: "truncate max-w-[140px] inline-block align-middle",
                      children: d
                    }),
                    !c &&
                      u.jsx("span", {
                        className: "ml-1.5 text-neutral-500 font-medium",
                        children: "Load"
                      })
                  ]
                },
                l.id ?? l.exportedAt ?? d
              );
            })
          })
        ]
      });
}
const Bae = {
  ji: "Just Intonation",
  bp: "Bohlen\u2013Pierce",
  "12edo": "12-EDO",
  "17edo": "17-EDO",
  "19edo": "19-EDO",
  "22edo": "22-EDO",
  "31edo": "31-EDO"
};
function Dae(e) {
  if (e) return Bae[e] ?? e.toUpperCase();
}
function Nae(e, t) {
  if (!e)
    return t ? { modeLabel: t === "ji" ? "Just Intonation" : "12 EDO", tuningLabel: void 0 } : {};
  const n = Dae(e.gridTuning);
  return { modeLabel: e.label ?? n, tuningLabel: n };
}
const Oae = [1, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 5 / 3, 15 / 8],
  C1 = (e, t, n, r) => Math.hypot(e - n, t - r);
function _ae(e) {
  return e === "edo12"
    ? Array.from({ length: 9 }, (t, n) => ({
        ratio: Math.pow(2, n / 12),
        label: n === 0 ? "Root" : `${n}`
      }))
    : Oae.map((t, n) => ({
        ratio: t,
        label: n === 0 ? "Root" : `${t.toFixed(3).replace(".", "/")}`
      }));
}
function zae(e, t, n) {
  const r = _ae(e);
  return r.map((a, o) => {
    const i = (Math.PI * 2 * o) / r.length,
      s = 120 + (o % 3) * 42;
    return {
      x: t * 0.5 + Math.cos(i) * s,
      y: n * 0.46 + Math.sin(i) * s * 0.82,
      vx: (Math.random() - 0.5) * 24,
      vy: (Math.random() - 0.5) * 24,
      ratio: a.ratio,
      label: a.label,
      glow: 0,
      enabled: true
    };
  });
}
function jae(e, t, n, r, a) {
  const { bpm: o, grooveOn: i, pulsePower: s, width: l, height: c } = r,
    d = l,
    p = c;
  e.t += t;
  const f = 60 / o / 4;
  if (i && n - e.clockAt > f * 1e3) {
    e.clockAt = n;
    const A = e.queuedHits.splice(0, 4);
    if (A.length && a) {
      const M = 90 + (1 - e.cursorY / p) * 190;
      A.forEach((v, w) => a(M * v, 0.09, 0.12 + w * 0.02));
    }
  }
  const b = {
      x: d * (0.5 + Math.sin(e.t * 0.37) * 0.22),
      y: p * (0.42 + Math.cos(e.t * 0.51) * 0.16)
    },
    g = {
      x: d * (0.5 + Math.cos(e.t * 0.21 + 1.1) * 0.2),
      y: p * (0.44 + Math.sin(e.t * 0.48) * 0.14)
    },
    y = { x: b.x - e.wispX, y: b.y - e.wispY },
    x = { x: g.x - e.wispX, y: g.y - e.wispY };
  if (
    ((e.wispVx += (y.x * 0.3 + x.x * 0.22) * t),
    (e.wispVy += (y.y * 0.3 + x.y * 0.22) * t),
    (e.wispVx += Math.sin(e.t * 3.1) * t * 68),
    (e.wispVy += Math.cos(e.t * 2.7) * t * 61),
    (e.wispVx *= 0.985),
    (e.wispVy *= 0.985),
    (e.wispX = clampNum(e.wispX + e.wispVx * t, 30, d - 30)),
    (e.wispY = clampNum(e.wispY + e.wispVy * t, 30, p - 30)),
    e.agents.forEach((A, M) => {
      const v = (Math.PI * 2 * M) / Math.max(1, e.agents.length) + e.t * 0.12,
        w = d * 0.5 + Math.cos(v) * (180 + (M % 2) * 40),
        R = p * 0.46 + Math.sin(v) * (110 + (M % 3) * 16);
      ((A.vx += (w - A.x) * t * 0.52), (A.vy += (R - A.y) * t * 0.52));
      const k = C1(A.x, A.y, e.wispX, e.wispY) + 1e-3;
      ((A.vx += ((e.wispX - A.x) / k) * t * 9),
        (A.vy += ((e.wispY - A.y) / k) * t * 9),
        (A.vx += (Math.random() - 0.5) * t * 7),
        (A.vy += (Math.random() - 0.5) * t * 7),
        (A.vx *= 0.984),
        (A.vy *= 0.984),
        (A.x = clampNum(A.x + A.vx, 14, d - 14)),
        (A.y = clampNum(A.y + A.vy, 14, p - 14)),
        (A.glow = Math.max(0, A.glow - t * 1.4)));
    }),
    n - e.boltAt > clampNum(1100 - e.score * 8, 440, 1200))
  ) {
    e.boltAt = n;
    const A = e.cursorX - e.wispX,
      M = e.cursorY - e.wispY,
      v = Math.hypot(A, M) + 1e-3;
    (e.bolts.push({ x: e.wispX, y: e.wispY, vx: (A / v) * 205, vy: (M / v) * 205, life: 1.9 }),
      a && a(160 + Math.random() * 40, 0.05, 0.07));
  }
  return (
    (e.bolts = e.bolts.filter(
      (A) => (
        (A.x += A.vx * t),
        (A.y += A.vy * t),
        (A.life -= t),
        C1(A.x, A.y, e.cursorX, e.cursorY) < 18
          ? ((e.integrity = Math.max(0, e.integrity - 7)),
            a && a(84 + Math.random() * 18, 0.09, 0.14),
            false)
          : A.life > 0
      )
    )),
    e.pulses.forEach((A) => {
      ((A.r += t * 250 * s), (A.life -= t * 0.78));
    }),
    (e.pulses = e.pulses.filter((A) => A.life > 0)),
    e.pulses.forEach((A) => {
      (Math.abs(C1(A.x, A.y, e.wispX, e.wispY) - A.r) < 12 &&
        ((e.score += 1),
        (e.wispVx += (Math.random() - 0.5) * 150),
        (e.wispVy += (Math.random() - 0.5) * 150),
        !i && a && a(220 * (3 / 2), 0.12, 0.15)),
        e.agents.forEach((M) => {
          if (!(Math.abs(C1(M.x, M.y, A.x, A.y) - A.r) < 8) || !M.enabled) return;
          M.glow = 1;
          const w = Math.atan2(M.y - A.y, M.x - A.x);
          if (((M.vx += Math.cos(w) * 0.8), (M.vy += Math.sin(w) * 0.8), i))
            (e.queuedHits.push(M.ratio),
              e.queuedHits.length > 20 && e.queuedHits.splice(0, e.queuedHits.length - 20));
          else if (a) {
            const R = 100 + (1 - e.cursorY / p) * 180;
            a(R * M.ratio, 0.09, 0.12);
          }
        }));
    }),
    {
      score: e.score,
      integrity: Math.round(e.integrity),
      queued: e.queuedHits.length,
      state:
        e.integrity > 50
          ? e.queuedHits.length > 8
            ? "Verdichtete Resonanz"
            : "Resonance Open"
          : "Feld unter Druck"
    }
  );
}
function Gae(e, t, n, r) {
  ((e.fillStyle = "#060711"), e.fillRect(0, 0, n, r));
  for (let a = 0; a < 18; a += 1) {
    const o = t.t * 0.06 + a * 0.43,
      i = 140 + a * 26,
      s = 100 + a * 20;
    ((e.strokeStyle = `rgba(108, 92, 255, ${0.018 + a * 26e-4})`),
      e.beginPath(),
      e.ellipse(n * 0.5, r * 0.45, i, s, o, 0, Math.PI * 2),
      e.stroke());
  }
  (t.pulses.forEach((a) => {
    ((e.strokeStyle = `rgba(246, 114, 255, ${a.life * 0.65})`),
      (e.lineWidth = 1.8),
      e.beginPath(),
      e.arc(a.x, a.y, a.r, 0, Math.PI * 2),
      e.stroke());
  }),
    t.bolts.forEach((a) => {
      ((e.fillStyle = "rgba(122, 156, 255, 0.92)"),
        e.beginPath(),
        e.arc(a.x, a.y, 4.2, 0, Math.PI * 2),
        e.fill());
    }),
    t.agents.forEach((a, o) => {
      ((e.fillStyle = a.enabled
        ? `rgba(255, 155, 242, ${0.24 + a.glow * 0.75})`
        : `rgba(122, 122, 146, ${0.12 + a.glow * 0.3})`),
        e.beginPath(),
        e.arc(a.x, a.y, 7 + a.glow * 2, 0, Math.PI * 2),
        e.fill(),
        a.enabled &&
          ((e.fillStyle = "rgba(210,210,235,0.7)"),
          (e.font = "10px IBM Plex Mono"),
          e.fillText(P6[o] ?? "", a.x + 8, a.y - 8)));
    }),
    (e.fillStyle = "rgba(90, 255, 230, 0.96)"),
    e.beginPath(),
    e.arc(t.wispX, t.wispY, 13, 0, Math.PI * 2),
    e.fill(),
    (e.strokeStyle = "rgba(250,250,255,0.84)"),
    (e.lineWidth = 1.6),
    e.beginPath(),
    e.arc(t.cursorX, t.cursorY, 11, 0, Math.PI * 2),
    e.stroke(),
    e.beginPath(),
    e.moveTo(t.cursorX - 16, t.cursorY),
    e.lineTo(t.cursorX + 16, t.cursorY),
    e.moveTo(t.cursorX, t.cursorY - 16),
    e.lineTo(t.cursorX, t.cursorY + 16),
    e.stroke());
}
const Jc = Fae,
  Zc = Tae;
function Hae() {
  return {
    cursorX: Jc * 0.5,
    cursorY: Zc * 0.76,
    wispX: Jc * 0.5,
    wispY: Zc * 0.24,
    wispVx: 90,
    wispVy: 20,
    t: 0,
    score: 0,
    integrity: 100,
    pulses: [],
    bolts: [],
    agents: [],
    pulseAt: 0,
    boltAt: 0,
    clockAt: 0,
    queuedHits: []
  };
}
function Vae({
  room: e,
  onBack: t,
  onSelectRoom: n,
  onInputEvent: r,
  keymapRegistryRef: a,
  audioCtx: o,
  onEnableAudio: i,
  globalHarmonicContext: s,
  harmonicWorld: l,
  onImportWorld: c,
  firstRunDismissRef: d
}) {
  const p = P.useRef(null),
    { firstRunHint: f, showFirstRunHint: b } = tae("COMMONS", {
      dismissOnGlobalInput: true,
      firstRunDismissRef: d
    }),
    [g, y] = P.useState(false),
    [x, A] = P.useState("ji"),
    [M, v] = P.useState(true),
    [w, R] = P.useState(96),
    [k, I] = P.useState(1),
    [E, F] = P.useState({ score: 0, integrity: 100, queued: 0, state: "Resonance Open" }),
    L = P.useRef(Hae()),
    B = P.useRef({ ctx: null, droneA: null, droneB: null, droneFilter: null, droneGain: null });
  P.useEffect(() => {
    ((L.current.agents = zae(x, Jc, Zc)), (L.current.queuedHits = []));
  }, [x]);
  const O = P.useCallback((U) => {
    if (B.current.ctx) return;
    const H = U.createOscillator(),
      q = U.createOscillator(),
      K = U.createBiquadFilter(),
      Y = U.createGain();
    ((H.type = "triangle"),
      (q.type = "sine"),
      (K.type = "lowpass"),
      (K.frequency.value = 1200),
      (Y.gain.value = 0.06),
      H.connect(K),
      q.connect(K),
      K.connect(Y),
      Y.connect(U.destination),
      H.start(),
      q.start(),
      (B.current = { ctx: U, droneA: H, droneB: q, droneFilter: K, droneGain: Y }));
  }, []);
  P.useEffect(() => {
    g && o?.state === "running" && !B.current.ctx && O(o);
  }, [g, o, O]);
  const T = P.useCallback((U, H = 0.1, q = 0.14) => {
      const K = B.current.ctx;
      if (!K) return;
      const Y = K.createOscillator(),
        J = K.createOscillator(),
        Z = K.createGain(),
        te = K.createBiquadFilter();
      ((Y.type = "triangle"),
        (J.type = "sine"),
        (te.type = "bandpass"),
        te.frequency.setValueAtTime(U * 1.8, K.currentTime),
        te.Q.setValueAtTime(2.8, K.currentTime),
        Z.gain.setValueAtTime(1e-4, K.currentTime),
        Z.gain.exponentialRampToValueAtTime(H, K.currentTime + 0.01),
        Z.gain.exponentialRampToValueAtTime(1e-4, K.currentTime + q),
        Y.frequency.setValueAtTime(U, K.currentTime),
        J.frequency.setValueAtTime(U * 2.01, K.currentTime),
        Y.connect(te),
        J.connect(te),
        te.connect(Z),
        Z.connect(K.destination),
        Y.start(),
        J.start(),
        Y.stop(K.currentTime + q + 0.03),
        J.stop(K.currentTime + q + 0.03));
    }, []),
    _ = P.useCallback(() => {
      const U = L.current,
        H = performance.now();
      H - U.pulseAt < 80 ||
        ((U.pulseAt = H), U.pulses.push({ x: U.cursorX, y: U.cursorY, r: 8, life: 1 }));
    }, []),
    G = P.useCallback(
      (U) => {
        const H = L.current,
          q = Pae(U.key);
        if (q)
          switch (q.type) {
            case "cursor":
              (q.dir === "left" && (H.cursorX = clampNum(H.cursorX - 18, 10, Jc - 10)),
                q.dir === "right" && (H.cursorX = clampNum(H.cursorX + 18, 10, Jc - 10)),
                q.dir === "up" && (H.cursorY = clampNum(H.cursorY - 18, 10, Zc - 10)),
                q.dir === "down" && (H.cursorY = clampNum(H.cursorY + 18, 10, Zc - 10)));
              break;
            case "action":
              (U.preventDefault(), _());
              break;
            case "agentToggle":
              H.agents[q.index] && (H.agents[q.index].enabled = !H.agents[q.index].enabled);
              break;
          }
      },
      [_]
    ),
    j = { onKeyDown: G },
    N = P.useCallback(
      (U, H) => {
        const q = L.current,
          K = H ?? performance.now(),
          Y = jae(q, U, K, { bpm: w, grooveOn: M, pulsePower: k, width: Jc, height: Zc }, T),
          J = B.current;
        if (J.ctx && J.droneA && J.droneB && J.droneFilter && J.droneGain) {
          const te = 58 + (1 - q.cursorY / Zc) * 280,
            X = clampNum(q.queuedHits.length / 12, 0, 1);
          (J.droneA.frequency.setTargetAtTime(te, J.ctx.currentTime, 0.04),
            J.droneB.frequency.setTargetAtTime(te * (1.5 + X * 0.2), J.ctx.currentTime, 0.04),
            J.droneFilter.frequency.setTargetAtTime(
              450 + (q.cursorX / Jc) * 2300,
              J.ctx.currentTime,
              0.06
            ),
            J.droneGain.gain.setTargetAtTime(
              0.03 + (q.integrity / 100) * 0.05,
              J.ctx.currentTime,
              0.08
            ));
        }
        F(Y);
      },
      [w, M, k, T]
    ),
    W = P.useCallback((U) => {
      Gae(U, L.current, Jc, Zc);
    }, []);
  Yre({
    room: e,
    roomId: "COMMONS",
    canvasRef: p,
    active: g,
    update: N,
    draw: W,
    inputHandlers: { onKeyDown: G },
    inputOptions: r ? { onInputEvent: r, useRouter: !!a } : { useRouter: !!a },
    registerRaf: true,
    lifecycle: {
      onUnmount: () => {
        const U = B.current;
        (U.droneA?.stop(),
          U.droneB?.stop(),
          U.droneGain?.disconnect(),
          (B.current = {
            ctx: null,
            droneA: null,
            droneB: null,
            droneFilter: null,
            droneGain: null
          }));
      }
    },
    keymapRegistryRef: a,
    keymapHandlers: j
  });
  const V = Nae(l, x);
  return u.jsxs(nae, {
    title: "VI. Resonance Commons",
    description:
      "Topology + Arena + Instrument as one cooperative field: real-time interaction, rhythmic release, learnable harmony.",
    onBack: t,
    primaryAction: u.jsx("button", {
      type: "button",
      onClick: async () => {
        (!g && !o && (await i?.()), y((U) => !U));
      },
      className: "px-4 py-2 border border-violet-500 text-violet-100 hover:bg-violet-900/30",
      children: g ? "Pause" : "Start"
    }),
    children: [
      b &&
        f &&
        u.jsx(d4, {
          className: "mb-3 text-neutral-300 border-violet-700/70 bg-violet-950/40",
          children: f
        }),
      u.jsx(Cae, {
        world: l,
        slice: { quantizeOn: M, quantizeBpm: w, quantizeSubdivision: "16" },
        rootHz: s?.baseFreq,
        tuningLabel: V.tuningLabel,
        modeLabel: V.modeLabel ?? (x === "ji" ? "Just Intonation" : "12 EDO"),
        className: "mb-3",
        onSelectRoom: n,
        worldHintChildren: u.jsx(u.Fragment, {
          children:
            "This Commons surface mirrors the currently active world: use pulse waves and agents to explore the same harmonic field in a different way."
        })
      }),
      u.jsx(Lae, { room: e, onImportWorld: c, harmonicWorld: l, limit: 5, className: "mb-3" }),
      u.jsxs(d4, {
        className: "mb-3",
        children: [
          u.jsx("span", {
            className: "font-semibold text-neutral-200 mr-1",
            children: "Quick start:"
          }),
          "Move the cursor or use the arrow keys to explore the field; fire with",
          " ",
          u.jsx("span", { className: "text-neutral-200", children: "Space or click" }),
          " pulse waves, and toggle agents with",
          " ",
          u.jsx("span", { className: "text-neutral-200", children: "A\u2013L" }),
          " on or off. Use the Groove switch and tempo to shape the density of resonance impulses."
        ]
      }),
      u.jsxs("div", {
        className: "grid grid-cols-1 md:grid-cols-4 gap-3 mb-3 text-xs",
        children: [
          u.jsxs("div", {
            className: "border border-neutral-800 bg-black/40 p-2",
            children: ["Score: ", u.jsx("span", { className: "text-pink-300", children: E.score })]
          }),
          u.jsxs("div", {
            className: "border border-neutral-800 bg-black/40 p-2",
            children: [
              "Integritaet: ",
              u.jsxs("span", { className: "text-cyan-300", children: [E.integrity, "%"] })
            ]
          }),
          u.jsxs("div", {
            className: "border border-neutral-800 bg-black/40 p-2",
            children: [
              "Queue: ",
              u.jsx("span", { className: "text-violet-300", children: E.queued })
            ]
          }),
          u.jsxs("div", {
            className: "border border-neutral-800 bg-black/40 p-2",
            children: [
              "Status: ",
              u.jsx("span", { className: "text-emerald-300", children: E.state })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className:
          "grid grid-cols-1 md:grid-cols-4 gap-3 mb-3 text-xs border border-neutral-800 p-3 bg-black/30",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "block text-neutral-400 mb-1",
                children: "Harmonic System"
              }),
              u.jsxs("select", {
                value: x,
                onChange: (U) => A(U.target.value),
                className: "w-full bg-neutral-950 border border-neutral-700 p-1 text-neutral-300",
                children: [
                  u.jsx("option", { value: "ji", children: "Just Intonation" }),
                  u.jsx("option", { value: "edo12", children: "12 EDO" })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "block text-neutral-400 mb-1",
                children: "Rhythm Governance"
              }),
              u.jsxs("label", {
                className: "flex items-center gap-2 text-neutral-300",
                children: [
                  u.jsx("input", {
                    type: "checkbox",
                    checked: M,
                    onChange: (U) => v(U.target.checked)
                  }),
                  "Flush queue on 16th notes"
                ]
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsxs("label", {
                className: "block text-neutral-400 mb-1",
                children: ["Tempo: ", w, " BPM"]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "60",
                max: "170",
                step: "1",
                value: w,
                onChange: (U) => R(parseInt(U.target.value, 10)),
                className: "w-full"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsxs("label", {
                className: "block text-neutral-400 mb-1",
                children: ["Pulse-Staerke: ", (k * 100).toFixed(0), "%"]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0.6",
                max: "1.8",
                step: "0.01",
                value: k,
                onChange: (U) => I(parseFloat(U.target.value)),
                className: "w-full"
              })
            ]
          })
        ]
      }),
      u.jsx("canvas", {
        ref: p,
        width: Jc,
        height: Zc,
        className: "w-full border border-neutral-800 bg-black cursor-crosshair touch-none",
        onPointerMove: (U) => {
          const { x: H, y: q } = Eae(U);
          ((L.current.cursorX = H), (L.current.cursorY = q));
        },
        onPointerDown: _
      }),
      u.jsxs("div", {
        className: "mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-neutral-400",
        children: [
          u.jsx("p", {
            children:
              "Mouse or arrow keys move the focus. Click/Space fires pulses. The will-o'-the-wisp attacks while you activate harmonic fields."
          }),
          u.jsxs("p", {
            children: [
              "Agents can be muted with",
              u.jsx("span", { className: "text-neutral-200", children: "A S D F G H J K L" }),
              " . This turns the arena into a playable counterpoint instrument."
            ]
          })
        ]
      })
    ]
  });
}
function Wae({ onBack: e }) {
  return u.jsx(Vae, { room: "COMMONS", onBack: e });
}
