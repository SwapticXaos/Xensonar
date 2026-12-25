// @ts-check
/**
 * Audio Recorder Helpers
 *
 * Stateless utilities supporting Live Room take recording, timeline crop selection,
 * and safe browser Blob URL lifecycle management (allocation, download, revocation).
 *
 * Shared symbols preserved for cross-fragment callers in js-010-main-bundle:
 *   - FW  : build take export filename (.wav)
 *   - Sve : timeline drag-to-crop / click-to-seek pointer handler
 *   - _I  : revoke a recording preview object URL
 *   - vve : replace current preview object URL with a new Blob
 *   - Ave : trigger hidden anchor download and schedule Blob URL revocation
 */

/**
 * Formats a deterministic WAV filename for a recorded take.
 * @param {string} e - Base take name (defaults to "xensonar-take")
 * @param {string} t - Mix mode ("without_drums" | "with_drums")
 * @param {number} n - Full recording duration in ms
 * @param {{ startMs: number, endMs: number } | null} r - Optional crop range in ms
 */
function FW(e, t, n, r) {
  const a = String(e || "").trim() || "xensonar-take";
  const o = t === "without_drums" ? "-no-drums" : "-with-drums";
  const i = r
    ? `-crop-${My(r.startMs).replace(":", "-")}_to_${My(r.endMs).replace(":", "-")}`
    : `-${My(n).replace(":", "-")}`;
  return `${a}${o}${i}.wav`;
}

/**
 * Mouse-down handler for the recording timeline:
 *   - Short click or selection < 180 ms: clears crop and seeks playback to clicked position.
 *   - Drag >= 180 ms (normalized delta > 0.3%): commits a [startMs, endMs] crop range.
 * @param {any} e
 */
function Sve(e) {
  const {
    event: t,
    hasTake: n,
    timelineElement: r,
    previewAudio: a,
    recordedBuffer: o,
    fallbackDurationMs: i,
    setRecordingCropDraft: s,
    setRecordingCrop: l,
    seekTo,
  } = e;

  if (!n) return;
  const c = IW(o, i);
  if (!c) return;

  const d = K2(r, t.clientX);
  let p = d;
  let f = !1;
  s(U2(d, d, c));

  /** @param {MouseEvent} y */
  const b = (y) => {
    p = K2(r, y.clientX);
    f = f || Math.abs(p - d) > 0.003;
    s(U2(d, p, c));
  };

  /** @param {MouseEvent} y */
  const g = (y) => {
    window.removeEventListener("mousemove", b);
    window.removeEventListener("mouseup", g);
    p = K2(r, y.clientX);
    const x = U2(d, p, c);
    const A = gve(x);
    s(null);
    if (!f || A < 180) {
      l(null);
      if (seekTo) {
        seekTo(bve(p, c, clampNum));
      } else if (a) {
        a.currentTime = bve(p, c, clampNum) / 1e3;
      }
      return;
    }
    l(x);
  };

  window.addEventListener("mousemove", b);
  window.addEventListener("mouseup", g);
}

/**
 * Revokes an existing recording preview Blob URL and logs lifecycle cleanup.
 * @param {string | null | undefined} e
 */
function _I(e) {
  if (e) {
    URL.revokeObjectURL(e);
    wge(e, "recording-object-url-revoked");
  }
}

/**
 * Replaces a previous preview Blob URL with a newly allocated one (or null).
 * @param {string | null | undefined} e
 * @param {Blob | null | undefined} t
 */
function vve(e, t) {
  _I(e);
  if (!t) return null;
  const n = URL.createObjectURL(t);
  Mge(n, t);
  return n;
}

/**
 * Triggers a browser download for a Blob using an off-screen anchor element,
 * then removes the element and revokes the Blob URL after `n` ms (default 4000 ms).
 * @param {Blob} e
 * @param {string} t
 * @param {number} [n]
 * @param {(() => any) | null} [afterRevoke]
 */
function Ave(e, t, n = 4e3, afterRevoke = null) {
  const r = URL.createObjectURL(e);
  Rge(r, e, t, n);

  const a = document.createElement("a");
  a.href = r;
  a.download = t;
  a.rel = "noopener";
  a.style.position = "fixed";
  a.style.left = "-9999px";
  document.body.appendChild(a);
  a.dispatchEvent(new MouseEvent("click", { bubbles: !0, cancelable: !0, view: window }));

  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(r);
    Cge(r, "recording-download-object-url-revoked");
    if (afterRevoke) {
      Promise.resolve()
        .then(afterRevoke)
        .catch((error) => console.warn("[XenSonar] Export temporary file cleanup failed", error));
    }
  }, n);
}