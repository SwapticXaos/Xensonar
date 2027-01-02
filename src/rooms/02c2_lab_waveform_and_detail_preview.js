/** Buttons that show "running" and, for `e` ms, "done". `runActionWithFeedback(name, action)`; success = a truthy answer. */
function uGe(e = cGe) {
  const t = P.useRef(/** @type {Record<string, number>} timer per action */ ({})),
    [n, r] = P.useState(/** @type {Record<string, boolean>} running */ ({})),
    [a, o] = P.useState(/** @type {Record<string, boolean>} just succeeded */ ({}));
  P.useEffect(
    () => () => {
      (Object.values(t.current).forEach((l) => window.clearTimeout(l)), (t.current = {}));
    },
    []
  );
  const i = P.useCallback(
      (/** @type {string} */ l) => {
        (t.current[l] && window.clearTimeout(t.current[l]),
          o((c) => ({ ...c, [l]: !0 })),
          (t.current[l] = window.setTimeout(() => {
            (o((c) => ({ ...c, [l]: !1 })), delete t.current[l]);
          }, e)));
      },
      [e]
    ),
    s = P.useCallback(
      async (/** @type {string} */ l, /** @type {() => any} */ c) => {
        r((d) => ({ ...d, [l]: !0 }));
        try {
          const d = await c();
          return (d && i(l), d);
        } finally {
          r((d) => ({ ...d, [l]: !1 }));
        }
      },
      [i]
    );
  return { pendingMap: n, successMap: a, flashSuccess: i, runActionWithFeedback: s };
}
function o$(/** @type {HTMLElement} */ e) {
  if (e.getAttribute("data-spectralforge-scroll-root") === "true") return "spectral-root";
  const t = e.getAttribute("data-xensonar-scroll-island");
  return t
    ? "scroll-island:" + t
    : e.getAttribute("data-wheel-allow-scroll") === "true"
      ? "wheel-allow-scroll"
      : null;
}
function pGe(/** @type {HTMLElement} */ e) {
  const t = o$(e),
    n = e.id ? "#" + e.id : "",
    r =
      typeof e.className == "string" && e.className.trim()
        ? "." + e.className.trim().split(/\s+/).slice(0, 3).join(".")
        : "";
  return e.tagName.toLowerCase() + n + r + (t ? "[" + t + "]" : "");
}
function hGe(/** @type {string} */ e, /** @type {HTMLElement} */ t) {
  const n = window.getComputedStyle(t),
    r = t.getBoundingClientRect(),
    a = t.scrollHeight > t.clientHeight + 2;
  return {
    label: e,
    tag: pGe(t),
    marker: o$(t),
    overflowY: n.overflowY,
    scrollTop: t.scrollTop,
    scrollHeight: t.scrollHeight,
    clientHeight: t.clientHeight,
    canScroll: a,
    rectTop: Number.isFinite(r.top) ? Math.round(r.top) : null,
    rectBottom: Number.isFinite(r.bottom) ? Math.round(r.bottom) : null
  };
}
function i$() {
  const e = window.__xensonarSpectralForgeEntryScrollDiag;
  if (e?.version === "3.2.91.5.20" && Array.isArray(e.events)) return e;
  const t = { version: "3.2.91.5.20", lastOutcome: null, events: [], latestByToken: {} };
  return ((window.__xensonarSpectralForgeEntryScrollDiag = t), t);
}
function Eo(/** @type {{ phase: string; ts?: number; token?: string; [detail: string]: any }} */ e) {
  try {
    const t = i$(),
      n = { ts: e.ts ?? Math.round(performance.now()), ...e };
    (t.events.push(n),
      t.events.length > q_ && t.events.splice(0, t.events.length - q_),
      n.token && (t.latestByToken[n.token] = n));
  } catch {}
}
function Q_(/** @type {HTMLElement} */ e) {
  const n = window.getComputedStyle(e).overflowY;
  return (n === "auto" || n === "scroll" || n === "overlay") && e.scrollHeight > e.clientHeight + 2;
}
/**
 * The element that scrolls `e`; `t` = the root of the Forge, if there is one.
 * @param {HTMLElement} e
 * @param {HTMLElement | null} t
 * @returns {import('../ts/forge/labState').Scroller}
 */
function fGe(e, t) {
  if (t && Q_(t)) return { element: t, kind: "spectral-root" };
  let n = e.parentElement;
  for (; n && n !== document.body && n !== document.documentElement;) {
    if (Q_(n)) return { element: n, kind: n === t ? "spectral-root" : "scrollable-parent" };
    n = n.parentElement;
  }
  return t ? { element: t, kind: "spectral-root" } : { element: null, kind: "window" };
}
function Zk(/** @type {import('../ts/forge/labState').Scroller} */ e) {
  return e.element?.scrollTop ?? document.scrollingElement?.scrollTop ?? window.scrollY;
}
function eP(/** @type {import('../ts/forge/labState').Scroller} */ e) {
  return e.element ? window.getComputedStyle(e.element).overflowY : "window";
}
function gGe(/** @type {DOMRect} */ e, /** @type {import('../ts/forge/labState').Scroller} */ t) {
  const n = t.element?.getBoundingClientRect() ?? null;
  return n ? e.top - n.top : e.top;
}
/** Visible share of `e`, 0…1. */
function s$(/** @type {HTMLElement} */ e, /** @type {import('../ts/forge/labState').Scroller} */ t) {
  const n = e.getBoundingClientRect(),
    r = t.element?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight },
    a = Math.max(n.top, r.top),
    o = Math.min(n.bottom, r.bottom),
    i = Math.max(0, o - a);
  return Math.max(0, Math.min(1, i / Math.max(1, n.height)));
}
function bGe(/** @type {HTMLElement} */ e, /** @type {import('../ts/forge/labState').Scroller} */ t, /** @type {number} px below the top edge */ n) {
  const r = e.getBoundingClientRect(),
    a = s$(e, t);
  if (!t.element)
    return a > 0.64 && r.top >= n - 2 && r.top <= Math.max(n + 90, window.innerHeight * 0.35);
  const o = t.element.getBoundingClientRect(),
    i = r.top - o.top;
  return a > 0.64 && i >= n - 2 && i <= Math.max(n + 90, o.height * 0.35);
}
function yGe(e = {}) {
  try {
    const t = document.documentElement,
      n = document.body,
      r = window.getComputedStyle(t),
      a = window.getComputedStyle(n),
      o = new Set(),
      i = [],
      s = (/** @type {string} */ c, /** @type {HTMLElement} */ d) => {
        !d || o.has(d) || (o.add(d), i.push(hGe(c, d)));
      };
    (s("html", t),
      s("body", n),
      document.querySelectorAll(mGe).forEach((c, d) => {
        s("candidate:" + d, c);
      }));
    const l = {
      version: "3.2.91.5.20",
      ts: Math.round(performance.now()),
      reason: e.reason ?? "manual",
      token: e.token ?? "manual",
      document: {
        windowScrollY: Math.round(window.scrollY),
        documentScrollHeight: document.scrollingElement?.scrollHeight ?? t.scrollHeight,
        documentClientHeight: document.scrollingElement?.clientHeight ?? t.clientHeight,
        htmlOverflowY: r.overflowY,
        bodyOverflowY: a.overflowY,
        bodySpectralForgeActive: n.getAttribute("data-xensonar-spectralforge-active") === "true",
        documentCanScroll:
          (document.scrollingElement?.scrollHeight ?? t.scrollHeight) >
          (document.scrollingElement?.clientHeight ?? t.clientHeight) + 2
      },
      counts: {
        spectralRoots: document.querySelectorAll(qE).length,
        materialIntakeTargets: document.querySelectorAll('[data-material-intake-gateway="true"]')
          .length,
        cutUploadTargets: document.querySelectorAll('[data-cut-upload-entry-target="true"]').length
      },
      selectedScroller: e.selectedScroller
        ? { kind: e.selectedScroller.kind, tag: bx(e.selectedScroller) }
        : null,
      candidates: i
    };
    return ((window.__xensonarScrollLayerDiag = l), l);
  } catch {
    return null;
  }
}
function U_(e) {
  try {
    const t = i$();
    t.lastOutcome = e;
  } catch {}
}
function SGe(e = {}) {
  const t = e.reason ?? "manual",
    n = e.token ?? "manual",
    r = e.behavior ?? "auto",
    a = e.viewportOffsetPx ?? 8,
    /** @type {HTMLElement} */ o = document.querySelector(dGe),
    /** @type {HTMLElement} */ i = document.querySelector(qE);
  if (!o) {
    const M = {
      ok: !1,
      reason: t,
      token: n,
      targetFound: !1,
      rootFound: !!i,
      scrollerKind: i ? "spectral-root" : "none",
      targetTopInWindow: null,
      targetTopInScroller: null,
      scrollerScrollTop: i?.scrollTop ?? null,
      scrollTopBefore: i?.scrollTop ?? null,
      scrollTopAfter: i?.scrollTop ?? null,
      targetTopInWindowBefore: null,
      targetTopInWindowAfter: null,
      targetTopInScrollerBefore: null,
      targetTopInScrollerAfter: null,
      visibleRatio: null,
      scrollerTag: i ? "div[data-spectralforge-scroll-root]" : null,
      scrollerOverflowY: i ? window.getComputedStyle(i).overflowY : null,
      scrollerScrollHeight: i?.scrollHeight ?? null,
      scrollerClientHeight: i?.clientHeight ?? null
    };
    return (
      U_(M),
      Eo({
        phase: "target-missing",
        reason: t,
        target: wp,
        token: n,
        ok: !1,
        attempt: e.attempt,
        targetFound: !1,
        rootFound: !!i,
        scrollerKind: M.scrollerKind,
        scrollerTag: M.scrollerTag,
        scrollerOverflowY: M.scrollerOverflowY,
        scrollerScrollHeight: M.scrollerScrollHeight,
        scrollerClientHeight: M.scrollerClientHeight,
        note: "scroll helper could not find the material intake gateway target"
      }),
      M
    );
  }
  const s = o.closest(qE) ?? i,
    l = fGe(o, s),
    c = yGe({ reason: t, token: n, selectedScroller: l });
  if (c) {
    const M = c.candidates.filter((v) => v.canScroll).length;
    Eo({
      phase: "scroll-layer-snapshot",
      reason: t,
      target: wp,
      token: n,
      attempt: e.attempt,
      rootFound: !!s,
      scrollerKind: l.kind,
      scrollerTag: bx(l),
      scrollerOverflowY: eP(l),
      note:
        "scroll-layer snapshot: documentCanScroll=" +
        c.document.documentCanScroll +
        ", bodySpectralForgeActive=" +
        c.document.bodySpectralForgeActive +
        ", scrollableCandidates=" +
        M +
        ", spectralRoots=" +
        c.counts.spectralRoots
    });
  }
  const d = o.getBoundingClientRect(),
    p = gGe(d, l),
    f = Zk(l);
  if (
    (Eo({
      phase: "target-found",
      reason: t,
      target: wp,
      token: n,
      attempt: e.attempt,
      targetFound: !0,
      rootFound: !!s,
      scrollerKind: l.kind,
      scrollerTag: bx(l),
      scrollerOverflowY: eP(l),
      scrollerScrollHeight:
        l.element?.scrollHeight ?? document.scrollingElement?.scrollHeight ?? null,
      scrollerClientHeight:
        l.element?.clientHeight ?? document.scrollingElement?.clientHeight ?? null,
      scrollTopBefore: f,
      targetTopInWindowBefore: d.top,
      targetTopInScrollerBefore: p
    }),
    l.element)
  ) {
    const M = l.element.getBoundingClientRect(),
      v = l.element.scrollTop + d.top - M.top - a;
    l.element.scrollTo({ top: Math.max(0, v), behavior: r });
  } else window.scrollTo({ top: Math.max(0, window.scrollY + d.top - a), behavior: r });
  const b = o.getBoundingClientRect();
  (b.top < a || b.top > window.innerHeight * 0.72) &&
    window.scrollTo({ top: Math.max(0, window.scrollY + b.top - a), behavior: r });
  const g = o.getBoundingClientRect(),
    y = l.element?.getBoundingClientRect() ?? null,
    x = s$(o, l),
    A = {
      ok: bGe(o, l, a),
      reason: t,
      token: n,
      targetFound: !0,
      rootFound: !!s,
      scrollerKind: l.kind,
      targetTopInWindow: g.top,
      targetTopInScroller: y ? g.top - y.top : g.top,
      scrollerScrollTop: Zk(l),
      scrollTopBefore: f,
      scrollTopAfter: Zk(l),
      targetTopInWindowBefore: d.top,
      targetTopInWindowAfter: g.top,
      targetTopInScrollerBefore: p,
      targetTopInScrollerAfter: y ? g.top - y.top : g.top,
      visibleRatio: x,
      scrollerTag: bx(l),
      scrollerOverflowY: eP(l),
      scrollerScrollHeight:
        l.element?.scrollHeight ?? document.scrollingElement?.scrollHeight ?? null,
      scrollerClientHeight:
        l.element?.clientHeight ?? document.scrollingElement?.clientHeight ?? null
    };
  return (
    U_(A),
    Eo({
      phase: "scroll-attempt",
      reason: t,
      target: wp,
      token: n,
      ok: A.ok,
      attempt: e.attempt,
      targetFound: A.targetFound,
      rootFound: A.rootFound,
      scrollerKind: A.scrollerKind,
      scrollerTag: A.scrollerTag,
      scrollerOverflowY: A.scrollerOverflowY,
      scrollerScrollHeight: A.scrollerScrollHeight,
      scrollerClientHeight: A.scrollerClientHeight,
      scrollTopBefore: A.scrollTopBefore,
      scrollTopAfter: A.scrollTopAfter,
      targetTopInWindowBefore: A.targetTopInWindowBefore,
      targetTopInWindowAfter: A.targetTopInWindowAfter,
      targetTopInScrollerBefore: A.targetTopInScrollerBefore,
      targetTopInScrollerAfter: A.targetTopInScrollerAfter,
      visibleRatio: A.visibleRatio
    }),
    A.ok &&
      Eo({
        phase: "scroll-applied",
        reason: t,
        target: wp,
        token: n,
        ok: !0,
        attempt: e.attempt,
        visibleRatio: x,
        scrollTopAfter: A.scrollTopAfter,
        targetTopInWindowAfter: A.targetTopInWindowAfter,
        targetTopInScrollerAfter: A.targetTopInScrollerAfter
      }),
    A
  );
}
/**
 * Takes over a file or a wish from another room: loads the file, then scrolls to Import Audio. Because the page still
 * grows while it is being built, the scrolling is repeated a few times (animation frames `p`, timers `f`).
 * @param {object} props
 * @param {boolean} props.sourceReady
 * @param {Xen.Ref<HTMLDivElement | null>} props.intakeGatewayRef
 * @param {File | null | undefined} props.externalLoadFile
 * @param {string | null} [props.externalLoadOrigin]
 * @param {import('../ts/forge/labState').EntryScrollIntent | null} [props.entryScrollIntent]
 * @param {((...args: any[]) => void) | null | undefined} props.onExternalLoadConsumed
 * @param {((token: string) => void) | null | undefined} props.onEntryScrollIntentConsumed
 * @param {import('../ts/forge/materialIntake').MaterialIntake['loadSourceFromFile']} props.loadSourceFromFile
 * @param {(name: string, action: () => any) => Promise<any>} props.runActionWithFeedback
 */
function xGe({
  sourceReady: e,
  intakeGatewayRef: t,
  externalLoadFile: n,
  externalLoadOrigin: r = null,
  entryScrollIntent: a = /** @type {Record<string, any> | null} */ /** @type {any} */ ((null)),
  onExternalLoadConsumed: o,
  onEntryScrollIntentConsumed: i,
  loadSourceFromFile: s,
  runActionWithFeedback: l
}) {
  const c = P.useRef(""),
    d = P.useRef(/** @type {import('../ts/forge/labState').EntryScrollIntent | null} */ (null)),
    p = P.useRef(/** @type {number[]} */ ([])),
    f = P.useRef(/** @type {number[]} */ ([])),
    b = P.useRef(0),
    g = P.useRef(e),
    y = P.useRef(s),
    x = P.useRef(l),
    A = P.useRef(o),
    M = P.useRef(i);
  P.useEffect(() => {
    ((g.current = e), (y.current = s), (x.current = l), (A.current = o), (M.current = i));
  }, [s, i, o, l, e]);
  const v = P.useCallback((/** @type {boolean} */ I) => {
      const E = p.current.length > 0 || f.current.length > 0;
      (p.current.forEach((F) => window.cancelAnimationFrame(F)),
        (p.current = []),
        f.current.forEach((F) => window.clearTimeout(F)),
        (f.current = []),
        I &&
          E &&
          Eo({
            phase: "cleanup",
            token: d.current?.token,
            reason: d.current?.reason,
            target: d.current?.target,
            note: "cleared scheduled entry-scroll convergence passes"
          }));
    }, []),
    w = P.useCallback(() => {
      v(!0);
    }, [v]),
    R = P.useCallback(
      (I = "auto") => {
        const E = /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (d.current);
        if (!dy(E)) return !1;
        const F = b.current + 1;
        b.current = F;
        const L = t.current;
        L &&
          (L.scrollIntoView({ block: "start", inline: "nearest", behavior: I }),
          window.scrollY > tP && window.scrollBy({ top: -tP, left: 0, behavior: "auto" }));
        const B = SGe({
          reason: E.reason,
          token: E.token,
          behavior: I,
          viewportOffsetPx: tP,
          attempt: F
        });
        return B.ok
          ? (Eo({
              phase: "intent-consumed",
              reason: E.reason,
              target: E.target,
              token: E.token,
              ok: !0,
              attempt: F,
              visibleRatio: B.visibleRatio,
              scrollTopAfter: B.scrollTopAfter,
              targetTopInWindowAfter: B.targetTopInWindowAfter,
              targetTopInScrollerAfter: B.targetTopInScrollerAfter
            }),
            (d.current = null),
            w(),
            M.current?.(E.token),
            !0)
          : (Eo({
              phase: "intent-still-pending",
              reason: E.reason,
              target: E.target,
              token: E.token,
              ok: !1,
              attempt: F,
              visibleRatio: B.visibleRatio,
              scrollTopAfter: B.scrollTopAfter,
              targetTopInWindowAfter: B.targetTopInWindowAfter,
              targetTopInScrollerAfter: B.targetTopInScrollerAfter,
              note: "scroll pass did not yet place the gateway visibly near the top"
            }),
            !1);
      },
      [w, t]
    ),
    k = P.useCallback(() => {
      if (!dy(d.current)) return;
      const I = /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (d.current);
      (Eo({
        phase: "intent-scheduled",
        reason: I.reason,
        target: I.target,
        token: I.token,
        sourceReady: g.current,
        note: "starting RAF/timer convergence for material-intake gateway entry"
      }),
        w());
      const E = (/** @type {number} */ F) => {
        const L = window.requestAnimationFrame(() => {
          ((p.current = p.current.filter((B) => B !== L)), !R("auto") && F > 0 && E(F - 1));
        });
        p.current.push(L);
      };
      (E(AGe),
        (f.current = vGe.map((F) =>
          window.setTimeout(() => {
            const L = F >= 1320 ? "smooth" : "auto";
            R(L);
          }, F)
        )));
    }, [w, R]);
  (P.useEffect(
    () => () => {
      v(!1);
    },
    [v]
  ),
    P.useEffect(() => {
      if (!n) {
        c.current = "";
        return;
      }
      const I = `${n.name}:${n.size}:${n.lastModified}:${r ?? "manual"}`;
      if (c.current === I) return;
      c.current = I;
      let E = !1;
      return (
        dy(a) &&
          ((d.current = a),
          Eo({
            phase: "intent-pending",
            reason: /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (a).reason,
            target: /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (a).target,
            token: /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (a).token,
            fileSignature: I,
            note: "external file load attached a scroll intent before decoding"
          })),
        Eo({
          phase: "load-started",
          reason: a?.reason,
          target: a?.target,
          token: a?.token,
          fileSignature: I,
          sourceReady: g.current
        }),
        x
          .current("load", async () => {
            const F = await y.current(n);
            return (
              Eo({
                phase: "load-finished",
                reason: a?.reason,
                target: a?.target,
                token: a?.token,
                ok: F,
                fileSignature: I,
                sourceReady: F
              }),
              F && !E && k(),
              E ? !1 : F
            );
          })
          .finally(() => {
            E ||
              (Eo({
                phase: "external-load-consumed",
                reason: a?.reason,
                target: a?.target,
                token: a?.token,
                fileSignature: I,
                note: "file/origin cleanup acknowledged separately from entry-scroll intent consumption"
              }),
              A.current?.());
          }),
        () => {
          ((E = !0),
            Eo({
              phase: "load-cancelled",
              reason: a?.reason,
              target: a?.target,
              token: a?.token,
              fileSignature: I
            }));
        }
      );
    }, [a, n, r, k]),
    P.useEffect(() => {
      dy(a) &&
        (Eo({
          phase: "intent-seen",
          reason: /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (a).reason,
          target: /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (a).target,
          token: /** @type {import('../ts/forge/labState').EntryScrollIntent} */ (a).token,
          sourceReady: g.current,
          note: "MaterialIntakePanel observed a valid material-intake entry scroll intent"
        }),
        (d.current = a),
        k());
    }, [a, k, e]));
}
function Jb(/** @type {number} */ e) {
  return Math.max(0, Math.min(1, e));
}
/** Seconds `e` of `t` as pixels of `n`. */
function pA(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return t <= 0 ? 0 : (e / t) * n;
}
function K_(/** @type {CanvasRenderingContext2D} */ e, /** @type {ArrayLike<number>} loudness per column */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {string} */ a, rawGain = 1) {
  const o = r * 0.5;
  ((e.strokeStyle = a), (e.lineWidth = 1), e.beginPath());
  for (let i = 0; i < n; i += 1) {
    const s = Math.min(t.length - 1, Math.floor((i / Math.max(1, n - 1)) * t.length)),
      l = Math.min(1, Math.max(0, (t[s] ?? 0) * rawGain)),
      c = o - l * (r * 0.42),
      d = o + l * (r * 0.42);
    (e.moveTo(i + 0.5, c), e.lineTo(i + 0.5, d));
  }
  e.stroke();
}
/** Loudness of a stretch, one value per pixel column (`r` of them). */
function MGe(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ n, /** @type {number} */ r) {
  const a = new Float32Array(r);
  if (e.length === 0 || t <= 0) return a;
  const o = Math.max(0, Math.floor(n.startSec * t)),
    i = Math.min(e.length, Math.max(o + 1, Math.floor(pc(n) * t))),
    s = Math.max(1, i - o);
  for (let l = 0; l < r; l += 1) {
    const c = o + Math.floor((l / r) * s),
      d = Math.min(i, o + Math.max(1, Math.floor(((l + 1) / r) * s)));
    let p = 0;
    for (let f = c; f < d; f += 1) {
      const b = Math.abs(e[f] ?? 0);
      b > p && (p = b);
    }
    a[l] = p;
  }
  return a;
}
/* __xenTaktPreview hoisted to src/rooms/02_lab_meter_and_parts.js for shared scope */
/** A reading of the Taktometer analysis, drawn before it is applied. `r` = visible window, `a` = mask, `i` = playhead in seconds. */
function __xenDrawTaktPreview(/** @type {CanvasRenderingContext2D} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ r, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ a, /** @type {number | null} */ i, /** @type {import('../ts/wave/songParts').TaktPreview} */ pv) {
  const l = Math.max(1e-4, r.durationSec),
    X = (/** @type {number} */ s) => ((s - r.startSec) / l) * t,
    N = Math.max(1, Math.round(pv.segments)),
    S = Math.max(1, Math.round(pv.segmentsPerBar)),
    seg = a.durationSec / N,
    groups = new Set(pv.groups || [0]);
  const playing = i != null && i >= a.startSec && i <= a.startSec + a.durationSec,
    cur = playing ? Math.min(N - 1, Math.floor((i - a.startSec) / seg)) : -1;
  // segments: a soft band each, alternating per bar; the one under the playhead glows
  for (let k = 0; k < N; k++) {
    const x0 = X(a.startSec + k * seg),
      x1 = X(a.startSec + (k + 1) * seg);
    if (x1 < 0 || x0 > t) continue;
    const bar = Math.floor(k / S);
    e.fillStyle =
      k === cur
        ? "rgba(56,189,248,0.55)"
        : bar % 2
          ? "rgba(56,189,248,0.07)"
          : "rgba(56,189,248,0.13)";
    e.fillRect(x0, 1, Math.max(1, x1 - x0), n - 2);
    if (k === cur) {
      e.fillStyle = "rgba(125,211,252,0.22)";
      e.fillRect(Math.max(0, x0 - 2), 0, Math.max(1, x1 - x0 + 4), n);
      e.fillStyle = "rgba(186,230,253,0.35)";
      e.fillRect(x0, 1, Math.max(1, x1 - x0), n - 2);
    }
  }
  for (let k = 0; k <= N; k++) {
    const x = X(a.startSec + k * seg);
    if (x < -2 || x > t + 2) continue;
    const inBar = k % S,
      isBar = inBar === 0 || k === N,
      isGroup = !isBar && groups.has(inBar);
    if (isBar) {
      const since = playing ? i - (a.startSec + k * seg) : -1,
        flash = since >= 0 && since < 0.18 ? 1 - since / 0.18 : 0;
      if (flash > 0) {
        e.strokeStyle = "rgba(253,224,71," + 0.32 * flash + ")";
        e.lineWidth = 6 + 8 * flash;
        e.beginPath();
        e.moveTo(x + 0.5, 0);
        e.lineTo(x + 0.5, n);
        e.stroke();
      }
      e.strokeStyle =
        k === 0 ? "rgba(250,204,21,0.98)" : "rgba(251,191,36," + (0.78 + 0.22 * flash) + ")";
      e.lineWidth = 2 + 2 * flash;
      e.beginPath();
      e.moveTo(x + 0.5, 0);
      e.lineTo(x + 0.5, n);
      e.stroke();
      if (k < N) {
        e.fillStyle = "rgba(253,230,138,0.95)";
        e.font = "bold 11px sans-serif";
        e.fillText(String(k / S + 1), Math.min(t - 12, x + 4), 11);
      }
    } else {
      e.strokeStyle = isGroup ? "rgba(248,250,252,0.7)" : "rgba(248,250,252,0.32)";
      e.lineWidth = isGroup ? 1.4 : 1;
      e.beginPath();
      e.moveTo(x + 0.5, isGroup ? n * 0.25 : n * 0.5);
      e.lineTo(x + 0.5, n);
      e.stroke();
    }
  }
  if (pv.label) {
    e.font = "bold 10px sans-serif";
    const txt = "Preview " + pv.label,
      w = e.measureText(txt).width;
    e.fillStyle = "rgba(2,6,23,0.75)";
    e.fillRect(t - w - 12, 1, w + 10, 13);
    e.fillStyle = "rgba(253,230,138,0.98)";
    e.fillText(txt, t - w - 7, 11);
  }
}
/** Draws the Taktometer. `r` = visible window, `a` = mask, `i` = playhead in seconds, `golden` = the Golden Move is armed. */
function wGe(/** @type {CanvasRenderingContext2D} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ r, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ a, /** @type {Xen.MaterialExport | null | undefined} */ o, /** @type {number | null} */ i, /** @type {import('../ts/wave/songParts').TaktPreview | null} */ pv, golden = false) {
  (e.clearRect(0, 0, t, n),
    (e.fillStyle = "#020617"),
    e.fillRect(0, 0, t, n),
    (e.strokeStyle = "rgba(148,163,184,0.28)"),
    e.beginPath(),
    e.moveTo(0, n - 0.5),
    e.lineTo(t, n - 0.5),
    e.stroke());
  const s = Ty(a, r);
  if (!s) return;
  const l = Math.max(1e-4, r.durationSec),
    c = (s.startSec - r.startSec) / l,
    d = s.durationSec / l,
    p = c * t,
    f = Math.max(2, d * t);
  ((e.fillStyle = golden ? "rgba(246, 196, 83, 0.18)" : "rgba(34, 211, 238, 0.09)"),
    e.fillRect(p, 0, f, n),
    (e.strokeStyle = golden ? "#f6c453" : "rgba(34, 211, 238, 0.92)"),
    (e.lineWidth = golden ? 2 : 1.4),
    e.strokeRect(p + 0.5, 0.5, Math.max(1, f - 1), n - 1));
  const hw = f >= 16 ? 6 : Math.max(2, Math.min(4, f / 3)),
    hCol = golden ? "rgba(246, 196, 83, 0.92)" : "rgba(34, 211, 238, 0.88)";
  e.fillStyle = hCol;
  e.fillRect(p, 0, hw, n);
  e.fillRect(p + f - hw, 0, hw, n);
  if (f >= 16) {
    e.fillStyle = "rgba(2, 6, 23, 0.82)";
    for (const gx of [p + 2, p + f - hw + 2]) {
      e.fillRect(gx, 3, 1, n - 6);
      e.fillRect(gx + 2, 3, 1, n - 6);
    }
  }
  const b = __xenAudioMaterialBars(o?.bars ?? 1),
    g = Array.isArray(o?.guideMarkers) ? o.guideMarkers : [],
    y = a.startSec,
    x = Math.max(1e-4, a.durationSec),
    barSec = x / b;
  if (/** @type {number} */ (pv?.segments) > 0) {
    __xenDrawTaktPreview(e, t, n, r, a, i, /** @type {import('../ts/wave/songParts').TaktPreview} */ (pv));
    return;
  }
  for (let M = 0; M <= Math.floor(b); M += 1) {
    const v = y + M * barSec;
    if (v < r.startSec || v > r.startSec + r.durationSec) continue;
    const R = ((v - r.startSec) / l) * t;
    ((e.strokeStyle = M === 0 ? "rgba(250, 204, 21, 0.95)" : "rgba(168, 85, 247, 0.82)"),
      (e.lineWidth = M === 0 ? 2 : 1.5),
      e.beginPath(),
      e.moveTo(R + 0.5, 0),
      e.lineTo(R + 0.5, n),
      e.stroke(),
      M < b &&
        ((e.fillStyle = M === 0 ? "rgba(250, 204, 21, 0.95)" : "rgba(168, 85, 247, 0.88)"),
        (e.font = "11px sans-serif"),
        e.fillText(String(M + 1), Math.min(t - 12, R + (M === 0 ? 8 : 4)), 11)));
  }
  for (let M = 0; M < Math.ceil(b); M += 1) {
    const v = y + M * barSec,
      w = barSec;
    for (const R of g) {
      const k = v + R * w;
      if (k < r.startSec || k > r.startSec + r.durationSec) continue;
      const E = ((k - r.startSec) / l) * t;
      ((e.strokeStyle = "rgba(248,250,252,0.42)"),
        (e.lineWidth = 1),
        e.beginPath(),
        e.moveTo(E + 0.5, n * 0.34),
        e.lineTo(E + 0.5, n),
        e.stroke());
    }
  }
  ((e.fillStyle = "rgba(148,163,184,0.82)"), (e.font = "10px sans-serif"));
  const A = o?.bpm ? `${Math.round(o.bpm)} BPM` : "BPM unset";
  if (i != null && i >= a.startSec && i <= pc(a)) {
    const v = ((i - r.startSec) / l) * t;
    ((e.strokeStyle = "rgba(34, 197, 94, 0.98)"),
      (e.lineWidth = 2),
      e.beginPath(),
      e.moveTo(v + 0.5, 0),
      e.lineTo(v + 0.5, n),
      e.stroke());
  }
  n >= 28 && e.fillText(`Taktometer · Start = 1 · ${b} bars · ${A}`, 8, n - 7);
}
/* GRAB-EDGE-01: the NEAREST edge wins (a narrow mask: before, the start always did). One hit test for the import view AND the open Wave Editor (option maskHit). */
/**
 * @param {number} e seconds under the pointer
 * @param {import('../ts/wave/editorAndPaint').SecondsRange} t
 * @param {number} n seconds per pixel
 * @returns {import('../ts/wave/songParts').MaskGesture['mode']}
 */
function hA(e, t, n) {
  const r = Math.max(n * 8, t.durationSec * 0.025, 0.015),
    a = t.startSec,
    o = pc(t),
    da = Math.abs(e - a),
    db = Math.abs(e - o);
  return Math.min(da, db) <= r
    ? db < da || (db === da && e >= o)
      ? "resize-end"
      : "resize-start"
    : e >= a && e <= o
      ? "move"
      : "new";
}
/**
 * The window while it is being drawn or moved.
 * @param {number} e seconds under the pointer
 * @param {import('../ts/wave/songParts').WindowGesture} t
 * @param {number} n length of the recording
 * @param {number} r shortest window
 * @returns {import('../ts/wave/editorAndPaint').SecondsRange}
 */
function $_(e, t, n, r) {
  let a = t.startSec,
    o = t.durationSec;
  if (t.mode === "move") a = t.startSec + (e - t.anchorTime);
  else if (t.mode === "resize-start") {
    const l = t.startSec + t.durationSec;
    ((a = Math.min(e, l - r)), (o = l - a));
  } else
    t.mode === "resize-end"
      ? (o = Math.max(t.startSec + r, e) - t.startSec)
      : ((a = Math.min(t.anchorTime, e)), (o = Math.abs(e - t.anchorTime)));
  const i = Math.max(r, Math.min(n, o));
  return { startSec: Math.max(0, Math.min(n - i, a)), durationSec: i };
}
// P10 — lower purple Term Mask only: a drag from the interior defines a new mask.
// The upper overview retains its independent move/resize behavior.
function __xenP10DetailMode(/** @type {import('../ts/wave/songParts').MaskGesture['mode']} */ mode) {
  return mode === "move" ? "new" : mode;
}
function __xenP10CrossedDragThreshold(/** @type {number} */ x0, /** @type {number} */ x1) {
  return Math.abs(x1 - x0) >= 4;
}
/** @type {WeakMap<Xen.SourceAsset, { start: number; duration: number; width: number; values: Float32Array }>} the last picture per recording */
const __XenForgeWaveformCache = new WeakMap();
function __XenForgeWaveformEnvelope(/** @type {Xen.SourceAsset} */ asset, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ range, /** @type {number} */ width) {
  const old = __XenForgeWaveformCache.get(asset);
  if (
    old &&
    old.start === range.startSec &&
    old.duration === range.durationSec &&
    old.width === width
  )
    return old.values;
  const values = MGe(asset.monoSamples, asset.sampleRate, range, width);
  __XenForgeWaveformCache.set(asset, {
    start: range.startSec,
    duration: range.durationSec,
    width,
    values
  });
  return values;
}

/** @param {{ detailRef: Xen.Ref<HTMLCanvasElement | null> }} props */
function __XenWaveNativeMorph({ detailRef: e }) {
  const editor = globalThis.__XenWaveUIW01.getEditor(e.current);
  const binding = editor?.nativeMorphBinding?.();
  if (!binding) return null;
  const field = Zr(null),
    values = binding.read(field.deformation.resolution);
  field.range = { startRatio: 0, endRatio: 1 };
  field.deformation.curve = [...values];
  field.deformation.interior = [...values];
  field.edgeHandles = { left: values[0] ?? 0, right: values[values.length - 1] ?? 0 };
  /** @type {Record<string, any>} */ (field.targetSlots)["dynamic-fade"] = {
    edgeHandles: { ...field.edgeHandles },
    deformation: {
      ...field.deformation,
      curve: [...values],
      interior: [...values],
      xOffsets: new Array(values.length).fill(0)
    }
  };
  const history = { capture: binding.capture, undo: binding.undo, canUndo: binding.canUndo };
  return ao.createPortal(
    u.jsx("div", {
      "data-xwe-native-morph": "true",
      children: u.jsx(G$, {
        fieldInput: field,
        historyKey: binding.key,
        fixedTarget: "dynamic-fade",
        compact: true,
        title: binding.title,
        xweExpandMorph: binding.expand,
        description: "",
        statusDescription: "",
        historyController: history,
        showBypass: false,
        showGrid: false,
        onCommit: (next, message) => binding.commit(next.deformation.curve, message)
      })
    }),
    binding.host
  );
}

/** @param {{ detailRef: Xen.Ref<HTMLCanvasElement | null> }} props */
function __XenWaveOfflineEQPortal({ detailRef: e }) {
  const editor = globalThis.__XenWaveUIW01.getEditor(e.current);
  const binding = editor?.offlineEqBinding?.();
  const [expanded, setExpanded] = P.useState(false);
  if (!binding) return null;
  return ao.createPortal(
    u.jsx("div", {
      "data-xwe-offline-eq": "true",
      children: u.jsx(__XenEQPanel, {
        sourceKey: binding.key,
        owner: "Wave Editor · Offline",
        onClose: binding.close,
        expanded,
        setExpanded
      })
    }),
    binding.host
  );
}
/* __xenPreviewCue hoisted to src/rooms/02_lab_meter_and_parts.js for shared scope */
/**
 * The two waveforms of Import Audio: drawing, drag gestures, the running playhead, and the Wave Editor attached to them.
 * Overview `d` = the whole recording with the visible window, detail `p` = that window with the purple mask, `f` = Taktometer.
 * Still pictures are kept (`…CacheRef`); per animation frame only they and the playhead are drawn.
 * @param {Pick<import('../ts/forge/materialIntake').MaterialIntake, 'source' | 'selection' | 'previewPlaying' | 'setDetailViewport' | 'setFineLoopRange'
 *   | 'clearRepairUndo' | 'scrubPreviewAt' | 'playOverviewFrom' | 'updateActivePreviewRange' | 'commitWaveDocument'
 *   | 'setWaveSelection' | 'stopWaveSourcePreview' | 'pushMaskUndo'> & {
 *   meter: Xen.MaterialExport | null | undefined;
 *   exportMeta?: Xen.MaterialExport | null;
 *   onMetaPatch?: ((patch: Partial<Xen.MaterialExport>) => void) | null;
 *   onLoopPlay?: (range: import('../ts/wave/editorAndPaint').SecondsRange | null) => any;
 *   sendBridge?: import('../ts/wave/editorAndPaint').SendBridge;
 * }} e
 */
function RGe(e) {
  const {
      source: t,
      selection: n,
      previewPlaying: r,
      meter: a,
      setDetailViewport: o,
      setFineLoopRange: i,
      clearRepairUndo: s,
      scrubPreviewAt: l,
      playOverviewFrom: playOverviewFrom,
      updateActivePreviewRange: c
    } = e,
    d = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    p = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    f = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    snapMetaRef = P.useRef(/** @type {Pick<Parameters<typeof RGe>[0], 'exportMeta' | 'onMetaPatch'> | null} */ (null)),
    playSecRef = P.useRef(/** @type {number | null} */ (null)),
    overviewCacheRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    detailCacheRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    /** @type {Xen.Ref<HTMLCanvasElement | null>} */ meterCacheRef = P.useRef(null),
    playRenderRef = P.useRef(
      /** @type {{ t: import('../ts/forge/materialIntake').IntakeSource | null; n: import('../ts/forge/materialIntake').IntakeSelection | null; a: Xen.MaterialExport | null | undefined; r: boolean; waveActive: boolean; waveEd: import('../ts/wave/editorAndPaint').RoomWaveEditor | null | undefined; hasActiveMask: boolean } | null} what the running playhead needs, as of the last drawing */ (null)
    ),
    [b, g] = P.useState(/** @type {import('../ts/wave/songParts').WaveformPress | null} */ (null)),
    [A, M] = P.useState("crosshair"),
    [v, w] = P.useState("crosshair"),
    [rawGainRevision, bumpRawGain] = P.useState(0),
    [waveEditorRevision, bumpWaveEditor] = P.useState(0);
  snapMetaRef.current = { exportMeta: e.exportMeta, onMetaPatch: e.onMetaPatch };
  P.useEffect(() => {
    const refresh = () => {
      const ed = p.current && globalThis.__XenWaveUIW01?.getEditor?.(p.current);
      if (ed?.paint?.tool === "structure") ed.syncStructureRibbon(false);
    };
    refresh();
    return __xenSongPartsEdit.subscribe(refresh);
  }, [t, e.exportMeta?.bars, e.exportMeta?.guideSegments, e.exportMeta?.bpm]);
  const [cueRev, bumpCue] = P.useState(0);
  P.useEffect(() => __xenPreviewCue.subscribe(() => bumpCue((v) => v + 1)), []);
  const [pvRev, bumpPv] = P.useState(0);
  P.useEffect(() => __xenTaktPreview.subscribe(() => bumpPv((v) => v + 1)), []);
  P.useEffect(() => {
    if (!t || !p.current) return;
    return globalThis.__XenWaveUIW01.attach({
      source: t,
      selection: n,
      detailCanvas: p.current,
      overviewCanvas: d.current,
      meterCanvas: f.current,
      onCommit: e.commitWaveDocument,
      onSelection: e.setWaveSelection,
      stopSourcePreview: e.stopWaveSourcePreview,
      sendBridge: e.sendBridge,
      onMaskGestureStart: () => e.pushMaskUndo?.(),
      snapMask: (range, drag) =>
        __xenSnapMaskGesture(range, drag, {
          source: t,
          total: t?.durationSec,
          exportMeta: snapMetaRef.current?.exportMeta,
          onMetaPatch: snapMetaRef.current?.onMetaPatch
        }),
      /* SAME-MASK-01: the open Wave Editor runs EXACTLY the gesture code of this view: hit test (hA on the mask clipped to the view), range ($_: no crossing, min 50 ms) and snap */ maskHit:
        (sec, mask, view, secPerPx) => hA(sec, Ty(mask, view) ?? mask, secPerPx),
      maskRange: (sec, drag) =>
        __xenSnapMaskGesture($_(sec, drag, t?.durationSec, 0.05), drag, {
          source: t,
          total: t?.durationSec,
          exportMeta: snapMetaRef.current?.exportMeta,
          onMetaPatch: snapMetaRef.current?.onMetaPatch
        }),
      onMaskGestureEnd: (mode) => {
        if (mode === "new") s();
      },
      snapMaskCancel: (drag) =>
        __xenSnapMaskCancel(drag, { onMetaPatch: snapMetaRef.current?.onMetaPatch }),
      onLoopPlay: (range) => e.onLoopPlay?.(range),
      onViewChange: () => bumpWaveEditor((v) => v + 1),
      previewCue: {
        get: () => __xenPreviewCue.get(),
        set: (sec) => __xenPreviewCue.set(sec),
        clear: () => __xenPreviewCue.clear(),
        inside: (sec, fr) => __xenPreviewCue.inside(sec, fr)
      },
      /* SPECTRAL-PAINT-10: the Taktometer's meter for rhythmic brushes */ meterInfo: () =>
        snapMetaRef.current?.exportMeta || null,
      structureGrid: () => ({ snap: __xenSongPartsEdit.snapMode(), grid: __xenAnalysisBeatGrid(t) })
    });
  }, [!!t]);
  P.useLayoutEffect(() => {
    if (t && p.current)
      globalThis.__XenWaveUIW01.getEditor(p.current)?.update({
        source: t,
        selection: n,
        detailCanvas: p.current,
        overviewCanvas: d.current,
        meterCanvas: f.current,
        onCommit: e.commitWaveDocument,
        onSelection: e.setWaveSelection,
        stopSourcePreview: e.stopWaveSourcePreview,
        sendBridge: e.sendBridge,
        onMaskGestureStart: () => e.pushMaskUndo?.(),
        snapMask: (range, drag) =>
          __xenSnapMaskGesture(range, drag, {
            source: t,
            total: t?.durationSec,
            exportMeta: snapMetaRef.current?.exportMeta,
            onMetaPatch: snapMetaRef.current?.onMetaPatch
          }),
        /* SAME-MASK-01: the open Wave Editor runs EXACTLY the gesture code of this view: hit test (hA on the mask clipped to the view), range ($_: no crossing, min 50 ms) and snap */ maskHit:
          (sec, mask, view, secPerPx) => hA(sec, Ty(mask, view) ?? mask, secPerPx),
        maskRange: (sec, drag) =>
          __xenSnapMaskGesture($_(sec, drag, t?.durationSec, 0.05), drag, {
            source: t,
            total: t?.durationSec,
            exportMeta: snapMetaRef.current?.exportMeta,
            onMetaPatch: snapMetaRef.current?.onMetaPatch
          }),
        onMaskGestureEnd: (mode) => {
          if (mode === "new") s();
        },
        snapMaskCancel: (drag) =>
          __xenSnapMaskCancel(drag, { onMetaPatch: snapMetaRef.current?.onMetaPatch }),
        onLoopPlay: (range) => e.onLoopPlay?.(range),
        onViewChange: () => bumpWaveEditor((v) => v + 1),
        previewCue: {
          get: () => __xenPreviewCue.get(),
          set: (sec) => __xenPreviewCue.set(sec),
          clear: () => __xenPreviewCue.clear(),
          inside: (sec, fr) => __xenPreviewCue.inside(sec, fr)
        },
        /* SPECTRAL-PAINT-10: the Taktometer's meter for rhythmic brushes */ meterInfo: () =>
          snapMetaRef.current?.exportMeta || null,
        structureGrid: () => ({
          snap: __xenSongPartsEdit.snapMode(),
          grid: __xenAnalysisBeatGrid(t)
        })
      });
  }, [
    t,
    n,
    e.commitWaveDocument,
    e.setWaveSelection,
    e.stopWaveSourcePreview,
    e.sendBridge,
    e.onLoopPlay,
    e.pushMaskUndo,
    s
  ]);
  /* WAVE-LOOP-01: the editor's Loop button mirrors the big PLAY (Preview Loop) of this panel */
  P.useEffect(() => {
    if (t && p.current) globalThis.__XenWaveUIW01.getEditor(p.current)?.setLoopPlaying?.(!!r);
  }, [r, t, waveEditorRevision]);
  P.useEffect(() => __XenForgeRawGain.subscribe(() => bumpRawGain((v) => v + 1)), []);
  P.useLayoutEffect(() => {
    if (t) {
      __XenForgeRawGain.bind(t);
      if (n?.fineLoopRange) __XenForgeRawGain.setRange(t, n.fineLoopRange);
    }
  }, [t?.id, t?.sourceAsset, n?.fineLoopRange?.startSec, n?.fineLoopRange?.durationSec]);
  const waveEd = p.current ? globalThis.__XenWaveUIW01?.getEditor?.(p.current) : null;
  const waveActive = !!(waveEd?.enabled && waveEd?.overlay);
  const hasActiveMask = waveActive
    ? !!(
        waveEd.activeWorkspace !== "scratch" &&
        waveEd.doc &&
        waveEd.doc.selection.end > waveEd.doc.selection.start
      )
    : !!(n?.fineLoopRange && n.fineLoopRange.durationSec > 0);
  playRenderRef.current = { t, n, a, r, waveActive, waveEd, hasActiveMask };
  const drawOverviewPlayheadLine = (/** @type {CanvasRenderingContext2D} */ L, /** @type {number} */ B, /** @type {number} */ O, /** @type {import('../ts/forge/materialIntake').IntakeSource} */ src, /** @type {number | null} */ absSec) => {
    if (absSec == null || !src || !(src.durationSec > 0)) return;
    if (absSec >= 0 && absSec <= src.durationSec) {
      const H = Math.round(pA(absSec, src.durationSec, B));
      ((L.strokeStyle = "rgba(34, 197, 94, 0.98)"),
        (L.lineWidth = 2),
        L.beginPath(),
        L.moveTo(H, 0),
        L.lineTo(H, O),
        L.stroke());
    }
  };
  const drawDetailPlayheadLine = (/** @type {CanvasRenderingContext2D} */ L, /** @type {number} */ B, /** @type {number} */ O, /** @type {import('../ts/forge/materialIntake').IntakeSelection} */ sel, /** @type {number | null} */ absSec) => {
    if (absSec == null || !sel) return;
    const vp = sel.detailViewport;
    if (!vp) return;
    if (absSec >= vp.startSec && absSec <= pc(vp)) {
      const H = Math.round(((absSec - vp.startSec) / Math.max(1e-4, vp.durationSec)) * B);
      ((L.strokeStyle = "rgba(34, 197, 94, 0.98)"),
        (L.lineWidth = 2),
        L.beginPath(),
        L.moveTo(H, 0),
        L.lineTo(H, O),
        L.stroke());
    }
  };
  const drawMeterPlayheadLine = (/** @type {CanvasRenderingContext2D} */ L, /** @type {number} */ B, /** @type {number} */ O, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ vp, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ activeRange, /** @type {number | null} */ absSec) => {
    if (absSec == null || !vp || !activeRange) return;
    if (absSec >= activeRange.startSec && absSec <= pc(activeRange)) {
      const v = Math.round(((absSec - vp.startSec) / Math.max(1e-4, vp.durationSec)) * B);
      ((L.strokeStyle = "rgba(34, 197, 94, 0.98)"),
        (L.lineWidth = 2),
        L.beginPath(),
        L.moveTo(v, 0),
        L.lineTo(v, O),
        L.stroke());
    }
  };
  const paintPlayheadFrame = (/** @type {number | null} */ absSec) => {
    playSecRef.current = absSec;
    const st = playRenderRef.current;
    if (!st) return;
    const {
      t: src,
      n: sel,
      a: meter,
      r: playing,
      waveActive: wa,
      waveEd: we,
      hasActiveMask: hm
    } = st;
    if (src && p.current) globalThis.__XenWaveUIW01.getEditor(p.current)?.setLoopClock?.(absSec);
    const D = d.current,
      oCache = overviewCacheRef.current;
    if (D && oCache && src && !globalThis.__XenWaveUIW01.enabled(p.current)) {
      const L = D.getContext("2d");
      if (L) {
        L.drawImage(oCache, 0, 0);
        if (playing && absSec != null) drawOverviewPlayheadLine(L, D.width, D.height, src, absSec);
      }
    }
    const F = p.current,
      cache = detailCacheRef.current;
    if (F && cache && src && sel && !globalThis.__XenWaveUIW01.enabled(F)) {
      const L = F.getContext("2d");
      if (L) {
        L.drawImage(cache, 0, 0);
        drawDetailPlayheadLine(L, F.width, F.height, sel, absSec);
      }
    }
    const M = f.current;
    if (M && sel) {
      const L = M.getContext("2d");
      if (L) {
        if (!hm) {
          L.clearRect(0, 0, M.width, M.height);
        } else {
          const activeRange =
              wa && we?.doc
                ? {
                    startSec: we.doc.selection.start / we.doc.sampleRate,
                    durationSec: (we.doc.selection.end - we.doc.selection.start) / we.doc.sampleRate
                  }
                : sel.fineLoopRange,
            pv = __xenTaktPreview.get(),
            mCache = meterCacheRef.current;
          if (!pv && mCache && mCache.width === M.width && mCache.height === M.height) {
            L.drawImage(mCache, 0, 0);
            drawMeterPlayheadLine(L, M.width, M.height, sel.detailViewport, activeRange, absSec);
          } else {
            wGe(
              L,
              M.width,
              M.height,
              sel.detailViewport,
              activeRange,
              meter,
              absSec,
              pv,
              !!(wa && we?.goldenMoveArmed)
            );
          }
        }
      }
    }
  };
  return (
    P.useEffect(() => {
      if (t && p.current)
        globalThis.__XenWaveUIW01.getEditor(p.current)?.setLoopClock?.(playSecRef.current);
    }, [r, n, t, waveEditorRevision]),
    P.useEffect(() => {
      if (!r || !n) {
        const activeMask =
          waveActive && waveEd?.doc && waveEd.doc.selection.end > waveEd.doc.selection.start
            ? {
                startSec: waveEd.doc.selection.start / waveEd.doc.sampleRate,
                durationSec:
                  (waveEd.doc.selection.end - waveEd.doc.selection.start) / waveEd.doc.sampleRate
              }
            : n?.fineLoopRange;
        const off = activeMask ? __xenPreviewCue.offsetIn(activeMask) : null;
        paintPlayheadFrame(off != null ? /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ (activeMask).startSec + off : null);
        return;
      }
      let F = 0;
      const L = (/** @type {number} */ rafTs) => {
        (paintPlayheadFrame(Id.getPlaybackPositionSec(rafTs)),
          (F = window.requestAnimationFrame(L)));
      };
      return (L(performance.now()), () => window.cancelAnimationFrame(F));
    }, [r, n, cueRev, waveEditorRevision]),
    P.useEffect(() => {
      const F = d.current;
      if (!F || !t || !n) return;
      const L = F.getContext("2d");
      if (!L) return;
      const { width: B, height: O } = F;
      const editorOn = globalThis.__XenWaveUIW01.enabled(p.current);
      if (editorOn) overviewCacheRef.current = null;
      (L.clearRect(0, 0, B, O),
        (L.fillStyle = "#020617"),
        L.fillRect(0, 0, B, O),
        (L.strokeStyle = "rgba(148,163,184,0.35)"),
        L.beginPath(),
        L.moveTo(0, O * 0.5 + 0.5),
        L.lineTo(B, O * 0.5 + 0.5),
        L.stroke(),
        (editorOn &&
          globalThis.__XenWaveUIW01.drawStereo(
            L,
            t.sourceAsset,
            { startSec: 0, durationSec: t.durationSec },
            B,
            O,
            __XenForgeRawGain.effective(t)
          )) ||
          K_(L, /** @type {Float32Array} */ (t.waveformPreview), B, O, "rgba(248,250,252,0.92)", __XenForgeRawGain.effective(t)));
      const T = pA(n.detailViewport.startSec, t.durationSec, B),
        _ = Math.max(2, pA(n.detailViewport.durationSec, t.durationSec, B));
      ((L.fillStyle = "rgba(34, 211, 238, 0.12)"),
        L.fillRect(T, 0, _, O),
        (L.strokeStyle = "rgba(34, 211, 238, 0.95)"),
        (L.lineWidth = 1.5),
        L.strokeRect(T + 0.5, 0.5, Math.max(1, _ - 1), O - 1));
      if (!editorOn) {
        const G = pA(n.fineLoopRange.startSec, t.durationSec, B),
          j = Math.max(2, pA(n.fineLoopRange.durationSec, t.durationSec, B));
        ((L.fillStyle = "rgba(168, 85, 247, 0.13)"),
          L.fillRect(G, 6, j, O - 12),
          (L.strokeStyle = "rgba(168, 85, 247, 0.95)"),
          L.strokeRect(G + 0.5, 6.5, Math.max(1, j - 1), O - 13));
      }
      globalThis.__XenWaveUIW01.drawEditSelection?.(
        L,
        p.current,
        { startSec: 0, durationSec: t.durationSec },
        B,
        O
      );
      if (!editorOn) {
        let cache = overviewCacheRef.current;
        if (!cache || cache.width !== B || cache.height !== O) {
          cache = document.createElement("canvas");
          cache.width = B;
          cache.height = O;
          overviewCacheRef.current = cache;
        }
        const cl = cache.getContext("2d");
        if (cl) {
          cl.clearRect(0, 0, B, O);
          cl.drawImage(F, 0, 0);
        }
        if (r && playSecRef.current != null)
          drawOverviewPlayheadLine(L, B, O, t, playSecRef.current);
      }
    }, [n, t, r, rawGainRevision, waveEditorRevision]),
    P.useEffect(() => {
      const F = p.current;
      if (!F || !t || !n) return;
      const L = F.getContext("2d");
      if (!L) return;
      const { width: B, height: O } = F;
      (L.clearRect(0, 0, B, O),
        (L.fillStyle = "#020617"),
        L.fillRect(0, 0, B, O),
        (L.strokeStyle = "rgba(148,163,184,0.35)"),
        L.beginPath(),
        L.moveTo(0, O * 0.5 + 0.5),
        L.lineTo(B, O * 0.5 + 0.5),
        L.stroke());
      const editorOn = globalThis.__XenWaveUIW01.enabled(p.current);
      if (editorOn) detailCacheRef.current = null;
      (editorOn &&
        globalThis.__XenWaveUIW01.drawStereo(
          L,
          t.sourceAsset,
          n.detailViewport,
          B,
          O,
          __XenForgeRawGain.effective(t)
        )) ||
        K_(
          L,
          __XenForgeWaveformEnvelope(t.sourceAsset, n.detailViewport, B),
          B,
          O,
          "rgba(248,250,252,0.92)",
          __XenForgeRawGain.effective(t)
        );
      const _ = Ty(n.fineLoopRange, n.detailViewport);
      if (_ && !editorOn) {
        const G =
            (_.startSec - n.detailViewport.startSec) / Math.max(1e-4, n.detailViewport.durationSec),
          j = _.durationSec / Math.max(1e-4, n.detailViewport.durationSec),
          N = G * B,
          W = Math.max(2, j * B);
        ((L.fillStyle = "rgba(168, 85, 247, 0.16)"),
          L.fillRect(N, 0, W, O),
          (L.strokeStyle = "rgba(168, 85, 247, 0.95)"),
          (L.lineWidth = 1.5),
          L.strokeRect(N + 0.5, 0.5, Math.max(1, W - 1), O - 1));
      }
      globalThis.__XenWaveUIW01.drawEditSelection?.(L, p.current, n.detailViewport, B, O);
      if (!editorOn) {
        let cache = detailCacheRef.current;
        if (!cache || cache.width !== B || cache.height !== O) {
          cache = document.createElement("canvas");
          cache.width = B;
          cache.height = O;
          detailCacheRef.current = cache;
        }
        const cl = cache.getContext("2d");
        if (cl) {
          cl.clearRect(0, 0, B, O);
          cl.drawImage(F, 0, 0);
        }
        drawDetailPlayheadLine(L, B, O, n, playSecRef.current);
      }
    }, [r, n, t, rawGainRevision, waveEditorRevision]),
    P.useEffect(() => {
      const F = f.current;
      if (!F || !n) return;
      const L = F.getContext("2d");
      if (!L) return;
      if (!hasActiveMask) {
        meterCacheRef.current = null;
        L.clearRect(0, 0, F.width, F.height);
        return;
      }
      const activeRange =
          waveActive && waveEd?.doc
            ? {
                startSec: waveEd.doc.selection.start / waveEd.doc.sampleRate,
                durationSec:
                  (waveEd.doc.selection.end - waveEd.doc.selection.start) / waveEd.doc.sampleRate
              }
            : n.fineLoopRange,
        pv = __xenTaktPreview.get(),
        golden = !!(waveActive && waveEd?.goldenMoveArmed);
      if (!pv) {
        let mc = meterCacheRef.current;
        if (!mc || mc.width !== F.width || mc.height !== F.height) {
          mc = document.createElement("canvas");
          mc.width = F.width;
          mc.height = F.height;
          meterCacheRef.current = mc;
        }
        const ml = mc.getContext("2d");
        if (ml) {
          wGe(ml, mc.width, mc.height, n.detailViewport, activeRange, a, null, null, golden);
          L.drawImage(mc, 0, 0);
          drawMeterPlayheadLine(
            L,
            F.width,
            F.height,
            n.detailViewport,
            activeRange,
            playSecRef.current
          );
          return;
        }
      }
      meterCacheRef.current = null;
      wGe(L, F.width, F.height, n.detailViewport, activeRange, a, playSecRef.current, pv, golden);
    }, [a, r, n, pvRev, waveEditorRevision, hasActiveMask]),
    P.useEffect(() => {
      if (!b || !t || !n) return;
      const F = (/** @type {Xen.PointerInput} */ B) => {
          if (b.pointerId != null && B.pointerId !== b.pointerId) return;
          const O = b.target === "overview" ? d.current : p.current;
          if (!O) return;
          const T = O.getBoundingClientRect(),
            _ = "clientX" in B ? B.clientX : 0,
            G = Jb((_ - T.left) / Math.max(1, T.width)),
            j = t.durationSec;
          if (b.target === "overview") {
            if (!b.activated) {
              if (!__xenP10CrossedDragThreshold(b.clientX, _)) return;
              b.activated = true;
            }
            const N = G * t.durationSec;
            o($_(N, b, j, 0.15));
            return;
          }
          // Do not mutate the lower mask or repair undo on click / 1-3px jitter.
          if (!b.activated) {
            if (!__xenP10CrossedDragThreshold(b.clientX, _)) return;
            b.activated = true;
            e.pushMaskUndo?.();
          }
          const curSel = playRenderRef.current?.n;
          if (!curSel) return;
          const N = curSel.detailViewport,
            W = N.startSec + G * N.durationSec;
          /* TAKT-SNAP-04 / SNAP-ALL-01: Bar / Beat / Segment only decide HOW THE WINDOW IS DEFINED (stepped instead of free); the live loop (i / c below) and the playhead run the same code as for Off. One snap function for this view and the open Wave Editor. */
          const V = __xenSnapMaskGesture($_(W, b, j, 0.05), b, {
            source: t,
            total: j,
            exportMeta: snapMetaRef.current?.exportMeta,
            onMetaPatch: snapMetaRef.current?.onMetaPatch
          });
          (i(V), r && c(V));
        },
        L = (/** @type {PointerEvent} */ B) => {
          if (b.pointerId != null && B.pointerId !== b.pointerId) return;
          if (b.finished || b.cancelled) return;
          b.finished = true;
          if (b.target === "overview" && !b.activated) {
            const ed = p.current ? globalThis.__XenWaveUIW01?.getEditor?.(p.current) : null;
            if (ed?.overlay && ed?.playFromSec) ed.playFromSec(b.anchorTime);
            else playOverviewFrom?.(b.anchorTime);
          }
          if (b.target === "detail" && b.activated && b.mode === "new") s();
          g(null);
        },
        K = (/** @type {any} PointerEvent, or the blur of the window */ B) => {
          if (B?.pointerId != null && b.pointerId != null && B.pointerId !== b.pointerId) return;
          // Cancellation is not a commit: restore the original purple mask, including preview.
          if (b.finished || b.cancelled) return;
          b.cancelled = true;
          if (b.target === "detail" && b.activated && b.originalMask) {
            i(b.originalMask);
            r && c(b.originalMask);
            __xenSnapMaskCancel(b, { onMetaPatch: snapMetaRef.current?.onMetaPatch });
          }
          g(null);
        };
      window.addEventListener("pointermove", F);
      window.addEventListener("pointerup", L);
      window.addEventListener("pointercancel", K);
      window.addEventListener("blur", K);
      return () => {
        window.removeEventListener("pointermove", F);
        window.removeEventListener("pointerup", L);
        window.removeEventListener("pointercancel", K);
        window.removeEventListener("blur", K);
      };
    }, [b, r, o, i, t, c, s, playOverviewFrom]),
    {
      overviewRef: d,
      detailRef: p,
      playstripRef: f,
      hasActiveMask,
      overviewCursor: A,
      detailCursor: v,
      resetOverviewCursor: () => M("crosshair"),
      resetDetailCursor: () => w("crosshair"),
      updateOverviewCursor: (/** @type {Xen.MouseInput} */ F) => {
        if (!t || !n) {
          M("crosshair");
          return;
        }
        const L = F.currentTarget.getBoundingClientRect(),
          O = Jb((F.clientX - L.left) / Math.max(1, L.width)) * t.durationSec,
          T = hA(O, n.detailViewport, t.durationSec / Math.max(1, L.width));
        M(
          T === "resize-start" || T === "resize-end"
            ? "ew-resize"
            : T === "move"
              ? "pointer"
              : "crosshair"
        );
      },
      updateDetailCursor: (/** @type {Xen.MouseInput} */ F) => {
        if (!t || !n) {
          w("crosshair");
          return;
        }
        const L = F.currentTarget.getBoundingClientRect(),
          B = Jb((F.clientX - L.left) / Math.max(1, L.width)),
          O = n.detailViewport.startSec + B * n.detailViewport.durationSec,
          T = Ty(n.fineLoopRange, n.detailViewport) ?? n.fineLoopRange,
          _ = hA(O, T, n.detailViewport.durationSec / Math.max(1, L.width));
        w(_ === "resize-start" || _ === "resize-end" ? "ew-resize" : "crosshair");
      },
      beginOverviewDrag: (/** @type {Xen.PointerInput} */ F) => {
        if (F.button !== 0 || !t || !n) return;
        const L = F.currentTarget.getBoundingClientRect(),
          O = Jb((F.clientX - L.left) / Math.max(1, L.width)) * t.durationSec,
          T = hA(O, n.detailViewport, t.durationSec / Math.max(1, L.width));
        g({
          target: "overview",
          pointerId: F.pointerId,
          clientX: F.clientX,
          activated: false,
          mode: T,
          anchorTime: O,
          startSec: T === "new" ? O : n.detailViewport.startSec,
          durationSec: T === "new" ? 0.15 : n.detailViewport.durationSec
        });
      },
      beginDetailDrag: (/** @type {Xen.PointerInput} */ F) => {
        if (F.button !== 0 || !t || !n) return;
        const L = F.currentTarget.getBoundingClientRect(),
          B = Jb((F.clientX - L.left) / Math.max(1, L.width)),
          O = n.detailViewport.startSec + B * n.detailViewport.durationSec,
          T = Ty(n.fineLoopRange, n.detailViewport) ?? n.fineLoopRange,
          _ = hA(O, T, n.detailViewport.durationSec / Math.max(1, L.width));
        const D = __xenP10DetailMode(_);
        g({
          target: "detail",
          pointerId: F.pointerId,
          clientX: F.clientX,
          activated: false,
          originalMask: { ...n.fineLoopRange },
          mode: D,
          anchorTime: O,
          startSec: D === "new" ? O : n.fineLoopRange.startSec,
          durationSec: D === "new" ? 0.05 : n.fineLoopRange.durationSec
        });
      }
    }
  );
}
/** Name of a recording without its file extension. */
function fA(/** @type {import('../ts/forge/materialIntake').IntakeSource | null | undefined} */ e) {
  const t = (e?.sourceAsset?.fileName || e?.label || "").trim();
  return t.replace(/\.[a-z0-9]{1,8}$/i, "").trim() || t || "Audio Selection";
}
function __f3562SameMask(/** @type {import('../ts/forge/forgeState').ForgeSource | null} */ a, /** @type {Xen.SourceAsset} */ b) {
  if (!a || !b) return false;
  const close = (/** @type {any} */ x, /** @type {any} */ y) =>
    Math.abs(Number(x) - Number(y)) < 1 / Math.max(1, a.sampleRate || b.sampleRate || 48000);
  return (
    a.sampleRate === b.sampleRate &&
    a.monoSamples === b.monoSamples &&
    close(a.importStartSec, b.importStartSec) &&
    close(a.importDurationSec, b.importDurationSec)
  );
}
function __f435OnExtractTimbre() {
  const mode = __ForgeListeningMode.value();
  if (mode === "fractalia" || mode === "donor") return mode;
  __ForgeListeningMode.choose("donor", { prepare: false });
  return "donor";
}
/**
 * Says in words where the donor timbre comes from.
 * @param {{ runtime: any, activeLibraryId: string | null, rawAsset: Xen.SourceAsset | null | undefined, mask: import('../ts/wave/editorAndPaint').SecondsRange | null | undefined }} props
 */
function __xenForgeTimbreProvenanceP29({ runtime, activeLibraryId, rawAsset, mask }) {
  const ready = !!(runtime?.model?.hybrid && runtime?.source);
  if (ready && activeLibraryId) return "Library · " + (runtime.source?.fileName || activeLibraryId);
  if (ready) return "Cache · Prepared Timbre";
  if (rawAsset && Number.isFinite(mask?.durationSec) && /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ (mask).durationSec > 0)
    return "Current Purple Mask · auto-extract when listening to Donor";
  if (rawAsset) return "Raw Audio · select the purple mask";
  return "Audio Import Missing · Donor Library Entry Missing";
}
function CGe(props) {
  const key = props.persistenceKey ?? null;
  const [attempt, retry] = P.useState(0),
    [restoration, setRestoration] = P.useState(/** @type {import('../ts/forge/labState').RestorationState} */ ({ key: null, status: "loading", error: null }));
  P.useEffect(() => {
    const controller = new AbortController();
    const releaseBootHold = window.__XenBoot?.isBooting?.()
      ? window.__XenBoot.hold("forge-audio-restore", 8500)
      : null;
    let holdDone = false,
      /** @type {number | null} */ holdTimer = null,
      holdRaf1 = 0,
      holdRaf2 = 0;
    const finishHold = (waitFrames = false) => {
      if (holdDone) return;
      const drop = () => {
        if (holdDone) return;
        holdDone = true;
        if (holdTimer != null) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        if (holdRaf1) {
          cancelAnimationFrame(holdRaf1);
          holdRaf1 = 0;
        }
        if (holdRaf2) {
          cancelAnimationFrame(holdRaf2);
          holdRaf2 = 0;
        }
        releaseBootHold?.();
      };
      if (!waitFrames || !releaseBootHold) {
        drop();
        return;
      }
      holdTimer = setTimeout(drop, 260);
      if (typeof requestAnimationFrame === "function") {
        holdRaf1 = requestAnimationFrame(() => {
          holdRaf1 = 0;
          holdRaf2 = requestAnimationFrame(() => {
            holdRaf2 = 0;
            drop();
          });
        });
      }
    };
    setRestoration({ key, status: "loading", error: null });
    __ForgeF33.ensureMaterialIntakeState(key, { signal: controller.signal }).then(
      () => {
        if (!controller.signal.aborted) setRestoration({ key, status: "ready", error: null });
        finishHold(!controller.signal.aborted);
      },
      (error) => {
        if (!controller.signal.aborted) setRestoration({ key, status: "error", error });
        finishHold(false);
      }
    );
    return () => {
      controller.abort();
      finishHold(false);
    };
  }, [key, attempt]);
  if (restoration.key === key && restoration.status === "ready")
    return u.jsx(__CGeHydrated, { ...props }, key ?? "unsaved");
  if (restoration.key === key && restoration.status === "error")
    return u.jsxs("div", {
      "data-material-intake-restoration": "error",
      role: "alert",
      children: [
        u.jsx("p", {
          children: String(restoration.error?.message ?? "Saved source could not be restored.")
        }),
        u.jsx("button", {
          type: "button",
          onClick: () => retry((value) => value + 1),
          children: "Retry saved source"
        })
      ]
    });
  return u.jsx("div", {
    "data-material-intake-restoration": "loading",
    role: "status",
    children: "Restoring saved source …"
  });
}

/* __XenWaveTaktometer, __XenSongPartsStrip & __XenMeterAnalysisPanel live in src/rooms/02_lab_meter_and_parts.js */
