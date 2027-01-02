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
const x6 = __XenTs_roomRegistryAndWorlds.TOP_NAV_ROOMS;
function Vx(/** @type {import('../../ts/runtime/roomRegistryAndWorlds').RoomId} */ e) {
  return __XenTs_roomRegistryAndWorlds.getRoomMeta(e);
}
function Jre(e) {
  return __XenTs_roomRegistryAndWorlds.getRoomFirstRunConfig(e);
}
function Zre(/** @type {string} */ e) {
  return __XenTs_roomRegistryAndWorlds.requireRoomFirstRunConfig(e);
}
function eae(/** @type {string} */ e, t) {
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
function tae(/** @type {string} */ e, t) {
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
  backLabel: c = "Back"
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
/* TS-MOD-44a: World v1 export, notes & favourites storage codecs delegated to src/ts/runtime/worldV1Storage.ts */
const {
  formatWorldSummary: rae,
  WORLD_EXPORT_VERSION: aae,
  buildWorldExportV1: JF,
  worldsMatch: M6,
  WORLD_NOTES_STORAGE_KEY: w6,
  parseWorldNotesJson: oae,
  stringifyWorldNotes: iae,
  getWorldNoteKey: R6,
  readWorldNoteFromMap: __xenReadWorldNoteFromMap,
  updateWorldNoteInMap: __xenUpdateWorldNoteInMap,
  WORLD_FAVORITES_STORAGE_KEY: ZF,
  parseWorldFavoritesJson: yae,
  stringifyWorldFavorites: Sae,
  isWorldFavorited: g4,
  addWorldFavorite: vae,
  removeWorldFavorite: Aae
} = __XenTs_worldV1Storage;
function C6() {
  if (typeof window > "u") return {};
  const e = window.localStorage.getItem(w6);
  return oae(e);
}
function m4(/** @type {import('../../ts/runtime/worldV1Storage').WorldNotesMap} */ e) {
  typeof window > "u" || window.localStorage.setItem(w6, iae(e));
}
function sae(e) {
  return __xenReadWorldNoteFromMap(C6(), e);
}
function lae(e, /** @type {string} */ t) {
  if (!e || typeof window > "u") return;
  m4(__xenUpdateWorldNoteInMap(C6(), e, t));
}
const cae = __XenTs_roomRegistryAndWorlds.CURATED_HARMONIC_WORLD_DEFS,
  p4 = __XenTs_roomRegistryAndWorlds.CURATED_HARMONIC_WORLDS,
  uae = __XenTs_roomRegistryAndWorlds.HARMONIC_WORLD_JOURNEYS;
function dae(e) {
  return __XenTs_roomRegistryAndWorlds.recommendRoomsForWorld(e);
}
function mae(e, t) {
  return __XenTs_roomRegistryAndWorlds.recommendWorldsForRoom(e, t);
}
function k6(e) {
  return __XenTs_roomRegistryAndWorlds.expandWorldIdAliases(e);
}
function pae(/** @type {import('../../ts/runtime/roomRegistryAndWorlds').HarmonicWorldJourney} */ e, t) {
  return __XenTs_roomRegistryAndWorlds.findJourneyStepForWorld(e, t);
}
function hae(e) {
  return __XenTs_roomRegistryAndWorlds.findJourneysContainingWorld(e);
}
function fae(e) {
  return dae(e);
}
function gae(e, t) {
  return mae(e, t);
}
const bae = ZF;
function h4() {
  if (typeof window > "u") return [];
  const e = window.localStorage.getItem(ZF);
  return yae(e);
}
function f4(/** @type {import('../../ts/runtime/worldV1Storage').WorldExportV1[]} */ e) {
  typeof window > "u" || window.localStorage.setItem(ZF, Sae(e));
}
function xae(/** @type {string} */ e, t) {
  const n = P.useRef(t);
  (P.useEffect(() => {
    n.current = t;
  }, [t]),
    P.useEffect(() => {
      if (typeof window > "u") return;
      const r = (/** @type {StorageEvent} */ a) => {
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
    [f, b] = P.useState(/** @type {string | null} */ (null)),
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
const wae = (e) => __XenTs_roomRegistryAndWorlds.formatQuantizationSummary(e),
  Rae = ({
    title: e = "Harmonic Context",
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
  P6 = __XenTs_roomRegistryAndWorlds.COMMONS_AGENT_KEYS;
function kae() {
  return __XenTs_roomRegistryAndWorlds.buildCommonsKeyDownMap();
}
const b4 = __XenTs_roomRegistryAndWorlds.COMMONS_KEYDOWN_MAP;
function Pae(/** @type {string} */ e) {
  return __XenTs_roomRegistryAndWorlds.lookupCommonsKeyAction(e);
}
function Iae(e) {
  return __XenTs_roomRegistryAndWorlds.projectClientPointerToCanvas(e);
}
function Eae(/** @type {Xen.MouseInput} */ e) {
  const /** @type {HTMLCanvasElement} */ t = e.currentTarget,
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
const Fae = __XenTs_roomRegistryAndWorlds.COMMONS_CANVAS_WIDTH,
  Tae = __XenTs_roomRegistryAndWorlds.COMMONS_CANVAS_HEIGHT;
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
const Bae = __XenTs_roomRegistryAndWorlds.GRID_TUNING_LABELS;
function Dae(e) {
  return __XenTs_roomRegistryAndWorlds.formatGridTuningLabel(e);
}
function Nae(e, /** @type {string} */ t) {
  return __XenTs_roomRegistryAndWorlds.resolveCommonsHarmonicLabels(e, t);
}
const Oae = __XenTs_roomRegistryAndWorlds.COMMONS_JI_RATIOS,
  C1 = __XenTs_roomRegistryAndWorlds.distance2D;
function _ae(e) {
  return __XenTs_roomRegistryAndWorlds.buildCommonsRatioPalette(e);
}
function zae(/** @type {string} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return __XenTs_roomRegistryAndWorlds.createCommonsAgents(e, t, n);
}
function jae(/** @type {import('../../ts/runtime/roomRegistryAndWorlds').CommonsFieldState} */ e, t, n, r, a) {
  return __XenTs_roomRegistryAndWorlds.stepCommonsFieldSimulation(e, t, n, r, a);
}
function Gae(/** @type {CanvasRenderingContext2D} */ e, /** @type {import('../../ts/runtime/roomRegistryAndWorlds').CommonsFieldState} */ t, /** @type {number} */ n, /** @type {number} */ r) {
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
  return __XenTs_roomRegistryAndWorlds.createInitialCommonsFieldState(Jc, Zc);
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
  const p = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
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
    /** The two-voice drone of the game; all null until the first sound.
     * @type {Xen.Ref<{ ctx: BaseAudioContext | null; droneA: OscillatorNode | null; droneB: OscillatorNode | null; droneFilter: BiquadFilterNode | null; droneGain: GainNode | null }>} */
    B = P.useRef(/** @type {any} */ ({ ctx: null, droneA: null, droneB: null, droneFilter: null, droneGain: null }));
  P.useEffect(() => {
    ((L.current.agents = zae(x, Jc, Zc)), (L.current.queuedHits = []));
  }, [x]);
  const O = P.useCallback((/** @type {BaseAudioContext} */ U) => {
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
      (/** @type {Xen.KeyInput} */ U) => {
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
              "Integrity: ",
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
                children: ["Pulse strength: ", (k * 100).toFixed(0), "%"]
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
