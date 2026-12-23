/**
 * Wave Editor — Native DOM Overlay Shell, Viewport & Sliced Edit Controller
 *
 * Part of js-015d-xen-chunk-wave-editor-ui. Owns the Wave Editor DOM overlay,
 * prepared preview snapshot lifecycle, undo-step budget management, sliced
 * non-blocking edits over large PCM buffers, and context menus.
 */

/* W01 UI: native DOM overlay; source owner remains lGe, PCM authority remains Core. */
(function (root) {
  "use strict";
  /* STAB-02: sliced whole-file edits. Above this many samples (all channels) a range edit runs in slices with a yield between them. */
  const SLICE_MIN_SAMPLES = 1 << 20;
  /* UNDO-STEPS-01: user setting for the number of undo steps (null = Auto: up to 64, limited by the memory budget). */
  const UNDO_STEPS_KEY = "xensonar.wave.undo-steps.v1",
    UNDO_STEP_CHOICES = [1, 2, 3, 5, 10, 20, 40];
  const undoStepsSetting = () => {
    try {
      const n = Number(localStorage.getItem(UNDO_STEPS_KEY));
      return UNDO_STEP_CHOICES.includes(n) ? n : null;
    } catch {
      return null;
    }
  };
  const drain = (gen) => {
    for (;;) {
      const s = gen.next();
      if (s.done) return s.value;
    }
  };
  const sliceYield = (() => {
    let ch = null;
    const waits = [];
    return () =>
      new Promise((resolve) => {
        if (typeof MessageChannel === "undefined") {
          setTimeout(resolve, 0);
          return;
        }
        if (!ch) {
          ch = new MessageChannel();
          ch.port1.onmessage = () => {
            const w = waits.shift();
            if (w) w();
          };
        }
        waits.push(resolve);
        ch.port2.postMessage(0);
      });
  })();
  // A published Wave revision owns one prepared native snapshot. Public AudioBuffers
  // stay on the standard path. A seek or selection change can reuse the same PCM.
  function releaseWavePreview(editor) {
    const cached = editor._previewBufCache;
    editor._previewBufCache = null;
    if (cached && editor._activePreviewBuffer === cached.buffer) editor._activePreviewBuffer = null;
    if (cached?.native) cached.buffer.dispose();
  }

  function handleWavePreviewUploadError(editor, failedBuf) {
    if (!editor) return;
    if (editor._previewBufCache?.buffer === failedBuf) {
      editor._previewBufCache = null;
    }
    if (
      editor._activePreviewBuffer === failedBuf &&
      (editor.audioNode || editor._previewPreparing)
    ) {
      editor._activePreviewBuffer = null;
      editor.stopAudio({ keepContext: true });
      editor.syncPlayButtonUI?.();
      editor.setStatus?.("Native preview upload failed — press Play to retry.");
    }
  }

  function wavePreviewSource(editor, cs, sr, previewRev, mode) {
    const ctx = editor.audioContext;
    const c0 = cs[0],
      c1 = cs[1] || null;
    const state = editor.doc?.audioStateId,
      revision = editor.doc?.revision;
    const session = previewRev ? editor.paint?.session : null;
    let bc = editor._previewBufCache;
    if (!(
      bc &&
      bc.ctx === ctx &&
      bc.sr === sr &&
      bc.ch === cs.length &&
      bc.c0 === c0 &&
      bc.c1 === c1 &&
      bc.len === c0.length &&
      bc.previewRev === previewRev &&
      bc.mode === mode &&
      bc.state === state &&
      bc.revision === revision &&
      bc.session === session &&
      !(bc.native && (bc.buffer?.failed || bc.buffer?.released))
    )) {
      const native =
        ctx.__xenNative && typeof ctx._prepareWavePreview === "function" && cs.length <= 2;
      let preparedRef = null;
      const buffer = native
        ? ctx._prepareWavePreview(cs, sr, {
            onError: () => handleWavePreviewUploadError(editor, preparedRef)
          })
        : ctx.createBuffer(cs.length, c0.length, sr);
      preparedRef = buffer;
      if (!native) cs.forEach((channel, index) => buffer.copyToChannel(channel, index));
      releaseWavePreview(editor);
      bc = editor._previewBufCache = {
        ctx,
        sr,
        ch: cs.length,
        c0,
        c1,
        len: c0.length,
        previewRev,
        mode,
        state,
        revision,
        session,
        native,
        buffer
      };
    }
    const buffer = bc.buffer;
    const node = bc.native ? buffer.createSource() : ctx.createBufferSource();
    if (!bc.native) node.buffer = buffer;
    return { node, buffer };
  }
  const instances = new WeakMap(),
    canvasOwners = new WeakMap(),
    liveEditors =
      new Set() /* FORGE-SLEEP-01: editors that exist; awake = the Forge is the shown room (set only by the Forge lifecycle owner __setForgeWorkspaceVisible) */,
    peakCache = new WeakMap();
  let forgeAwake = typeof __forgeWorkspaceVisible === "boolean" ? __forgeWorkspaceVisible : false,
    serial = 0,
    clipboard = null,
    laneClipboard = null;
  const $ = (tag, attrs = {}, text) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v != null) e.setAttribute(k, v);
    }
    if (text != null) e.textContent = text;
    return e;
  };
  const button = (text, fn, attrs = {}) =>
    $("button", { type: "button", ...attrs, onclick: fn }, text);
  // W20: styling and SVGs are exactly Chromatic Contour's static design assets.
  // Event owners remain the original Wave Editor edit commands; this is not a second editor.
  const CHROMATIC_EDIT_ASSETS = Object.freeze({
    copy: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><rect height="14" rx="1.6" width="11" x="8" y="7"></rect><path d="M16 7V5.1A2.1 2.1 0 0 0 13.9 3H6.2A2.2 2.2 0 0 0 4 5.2v11.7A2.1 2.1 0 0 0 6.1 19H8"></path><path d="M11 11h5M11 14h5"></path></svg>',
      accent: "#64caff",
      mid: "#203753",
      tip: "#2a4d6c"
    },
    cut: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><circle cx="5.5" cy="6" r="2.5"></circle><circle cx="5.5" cy="18" r="2.5"></circle><path d="M7.5 8l11 10M7.5 16l11-10M18 6l2-2M18 18l2 2"></path><circle cx="11.5" cy="12" fill="currentColor" r=".7" stroke="none"></circle></svg>',
      accent: "#ff8ca6",
      mid: "#342f47",
      tip: "#533d55"
    },
    insert: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M5 13v7h14v-7M12 3v12M8 11l4 4 4-4M7 20v-3h10v3"></path></svg>',
      accent: "#69ddab",
      mid: "#213948",
      tip: "#2c5257"
    },
    overwrite: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><rect height="14" rx="2" width="15" x="4.5" y="5"></rect><path d="M7.5 10h9M7.5 13h9" opacity=".6"></path><path d="M9 16l3-3 3 3M12 13v5"></path></svg>',
      accent: "#ffba70",
      mid: "#343540",
      tip: "#534947"
    },
    mix: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M2.5 9c3-9 5 9 8 0s5 9 8 0 3-2 3-2M2.5 15c3-9 5 9 8 0s5 9 8 0 3-2 3-2"></path><path d="M12 3v18" opacity=".52"></path></svg>',
      accent: "#bca1ff",
      mid: "#2c3253",
      tip: "#41426c"
    },
    delete: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M2 12h4l2-5 3.2 10 2.5-5h2.3M17 7l5 10M22 7l-5 10"></path><path d="M4 5v3M4 16v3" opacity=".55"></path></svg>',
      accent: "#ff6b89",
      mid: "#342b43",
      tip: "#53344e"
    },
    trim: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M3 7V4h4M21 7V4h-4M3 17v3h4M21 17v3h-4"></path><path d="M6 12h2l1.5-4 2.5 8 2-6 1 2h3"></path><path d="M7 3v18M17 3v18" opacity=".4"></path></svg>',
      accent: "#65e5d6",
      mid: "#203a4d",
      tip: "#2b5462"
    },
    split: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M3 12h2l1.8-5 2.2 10 1.4-5h1.1M15 12h1l1.3-5 2.3 10 1.6-5H22"></path><path d="M13 3v18" stroke-dasharray="2 2"></path></svg>',
      accent: "#ffd47c",
      mid: "#343842",
      tip: "#53504a"
    },
    silence: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3Z"></path><path d="M16 8l6 8M22 8l-6 8"></path></svg>',
      accent: "#9eaddc",
      mid: "#28334e",
      tip: "#394563"
    },
    reverse: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M9 7 4 12l5 5M4 12h12a4 4 0 0 0 0-8h-3"></path><path d="M17.5 15 12 19v-8z" stroke-linejoin="round"></path></svg>',
      accent: "#879bff",
      mid: "#253153",
      tip: "#33416c"
    },
    invert: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M2 7h5M4.5 4.5v5M2 17h5M10 7h2l2-4 3 8 2-4h3M10 17h2l2 4 3-8 2 4h3"></path></svg>',
      accent: "#e98de6",
      mid: "#312f4f",
      tip: "#4d3d66"
    },
    normalize: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M3 5h18M3 19h18M3 12h2l1.5-3 2 6L11 4l2.5 16L16 8l1.5 7 1.5-3h2"></path><path d="M20 3v4M20 17v4"></path></svg>',
      accent: "#68d7e9",
      mid: "#213950",
      tip: "#2b5067"
    },
    dcRemove: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M2 12h20" opacity=".5" stroke-dasharray="2 2"></path><path d="M3 8h2l1.5-4 2.5 8 3-7 2.5 7 2-4H21"></path><path d="M12 14v7m-3-3 3 3 3-3"></path></svg>',
      accent: "#b7e174",
      mid: "#2b3a41",
      tip: "#405348"
    },
    envelope: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M2 20h20M3 18 7 8l5 5 4-8 5 7"></path><circle cx="3" cy="18" fill="currentColor" r="1.7" stroke="none"></circle><circle cx="7" cy="8" fill="currentColor" r="1.7" stroke="none"></circle><circle cx="12" cy="13" fill="currentColor" r="1.7" stroke="none"></circle><circle cx="16" cy="5" fill="currentColor" r="1.7" stroke="none"></circle><circle cx="21" cy="12" fill="currentColor" r="1.7" stroke="none"></circle></svg>',
      accent: "#ff9ed7",
      mid: "#34314e",
      tip: "#534262"
    },
    gain: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M3 20h18M5 17v-4M9 17V9M13 17V6M17 17V3"></path><path d="M18 9h5M20.5 6.5v5"></path></svg>',
      accent: "#ffb673",
      mid: "#343441",
      tip: "#534848"
    },
    insertSilence: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><path d="M3 7v10M21 7v10M9 6v12M15 6v12"></path><path d="M5 12h3M16 12h3" opacity=".45"></path></svg>',
      accent: "#8dbce9",
      mid: "#253550",
      tip: "#354967"
    },
    analyze: {
      svg: '<svg aria-hidden="true" class="glyph" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" viewbox="0 0 24 24"><circle cx="10" cy="10" r="6.4"></circle><path d="M14.5 14.5 21 21M5.5 10h2l1.2-2.5 2.2 5 1.3-2.5h2.2"></path></svg>',
      accent: "#73dbc5",
      mid: "#22394b",
      tip: "#2e515d"
    }
  });
  const chromaticButton = (key, label, fn, attrs = {}) => {
    const asset = CHROMATIC_EDIT_ASSETS[key];
    if (!asset) return button(label, fn, attrs);
    const control = button(label, fn, {
      ...attrs,
      class: "xwe-chromatic-action",
      "data-xwe-chromatic-action": key,
      "aria-label": label
    });
    control.style.setProperty("--xwe-accent", asset.accent);
    control.style.setProperty("--xwe-mid", asset.mid);
    control.style.setProperty("--xwe-tip", asset.tip);
    const icon = $("span", { class: "xwe-chromatic-mark", "aria-hidden": "true" });
    icon.innerHTML = asset.svg;
    const name = $("span", { class: "xwe-chromatic-label" }, label);
    control.replaceChildren(icon, name);
    return control;
  };
  const WAVE_UI_ICONS = Object.freeze({
    play: '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="currentColor" focusable="false"><path d="M7.5 4.8a1.1 1.1 0 0 1 1.66-.95l11.2 6.8a1.1 1.1 0 0 1 0 1.9l-11.2 6.8A1.1 1.1 0 0 1 7.5 18.4V4.8Z"/></svg>',
    loop: '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M17 2.8 20.5 6.3 17 9.8"/><path d="M3.5 11.5v-1.2a4 4 0 0 1 4-4h13"/><path d="M7 21.2 3.5 17.7 7 14.2"/><path d="M20.5 12.5v1.2a4 4 0 0 1-4 4h-13"/></svg>',
    stop: '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="currentColor" focusable="false"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    close:
      '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" focusable="false"><path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/></svg>',
    snapZero:
      '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M2.5 12h19" opacity=".45" stroke-dasharray="2 2"/><path d="M3.5 16.5C7 16.5 8.5 12 12 12s5-4.5 8.5-4.5"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/></svg>',
    stopwatch:
      '<svg aria-hidden="true" class="xwe-range-icon-svg" viewBox="0 0 24 24" fill="none" focusable="false"><rect x="8.6" y="1" width="6.8" height="2.3" rx="1" fill="#bae6fd"/><rect x="10.8" y="3.1" width="2.4" height="2.2" fill="#7dd3fc"/><path d="M17.3 5.7l1.8-1.8 1.5 1.5-1.8 1.8" fill="#7dd3fc"/><circle cx="12" cy="13.5" r="8.6" fill="#081224" stroke="#93c5fd" stroke-width="1.9"/><circle cx="12" cy="13.5" r="6.7" stroke="#38bdf8" stroke-opacity=".32" stroke-width=".9"/><path d="M12 13.5V7.1a6.4 6.4 0 0 1 4.9 2.3Z" fill="#38bdf8" fill-opacity=".22"/><path d="M12 6.8v1.5M12 18.7v1.5M5.3 13.5h1.5M17.2 13.5h1.5" stroke="#cbd5e1" stroke-width="1.35" stroke-linecap="round"/><path d="M12 13.5 16.2 9.7" stroke="#fb7185" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="13.5" r="1.5" fill="#f8fafc" stroke="#fb7185" stroke-width=".8"/></svg>',
    download:
      '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M10 3v9.2"/><path d="M6.3 9 10 12.7 13.7 9"/><path d="M3.5 15v1.2A1.8 1.8 0 0 0 5.3 18h9.4a1.8 1.8 0 0 0 1.8-1.8V15"/></svg>',
    goldenInsertLeft:
      '<svg aria-hidden="true" class="xwe-gm-svg" viewBox="0 0 20 18" fill="none" focusable="false"><path d="M4.5 2v11.5M1.6 10.6 4.5 14.3 7.4 10.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><rect x="8.8" y="3.5" width="9.2" height="11" rx="1.6" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.35" stroke-opacity=".8"/></svg>',
    zoomSelection:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 22 18" width="20" height="16" fill="none"><rect x="1.5" y="2" width="11" height="10" rx="1.5" fill="rgba(168,85,247,.28)" stroke="#c084fc" stroke-width="1.3"/><path d="M3.2 7h1.2l1-2.4 1.4 4.8 1.4-3.6 1 1.2h1.6" stroke="#e9d5ff" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12.6" cy="9.2" r="4.6" fill="rgba(15,23,42,.35)" stroke="currentColor" stroke-width="1.7"/><path d="M16 12.6l4 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    fullView:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 26 16" width="24" height="15" fill="none"><path d="M1.5 8h4.5M1.5 8l2.6-2.6M1.5 8l2.6 2.6M24.5 8H20M24.5 8l-2.6-2.6M24.5 8l-2.6 2.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 8C8.8 5.2 10.8 3.8 13 3.8S17.2 5.2 18.8 8C17.2 10.8 15.2 12.2 13 12.2S8.8 10.8 7.2 8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="13" cy="8" r="2.1" fill="currentColor"/><circle cx="13.7" cy="7.3" r=".6" fill="#0b1020"/></svg>',
    viewWave:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 20 16" width="18" height="14" fill="none"><path d="M1 8h2l1.5-4 2 9 2-12 2 13 2-10 2 7 1.5-3H19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    viewSpectrum:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 20 16" width="18" height="14" fill="currentColor"><rect x="1" y="12.5" width="18" height="2" rx="1"/><rect x="2" y="9" width="15" height="1.6" rx=".8" opacity=".8"/><rect x="3" y="5.8" width="11" height="1.4" rx=".7" opacity=".6"/><rect x="5" y="3" width="7" height="1.2" rx=".6" opacity=".42"/><rect x="7" y=".8" width="4" height="1" rx=".5" opacity=".28"/></svg>',
    goldenInsertRight:
      '<svg aria-hidden="true" class="xwe-gm-svg" viewBox="0 0 20 18" fill="none" focusable="false"><rect x="2" y="3.5" width="9.2" height="11" rx="1.6" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.35" stroke-opacity=".8"/><path d="M15.5 2v11.5M12.6 10.6 15.5 14.3 18.4 10.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    undoFire:
      '<svg aria-hidden="true" class="xwe-btn-svg xwe-undo-fire-svg" viewBox="0 0 24 22" focusable="false"><defs><radialGradient id="xwe-undo-fire-grad" cx="38%" cy="42%" r="68%" fx="34%" fy="40%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="28%" stop-color="#fde047"/><stop offset="56%" stop-color="#fb923c"/><stop offset="82%" stop-color="#ef4444"/><stop offset="100%" stop-color="#b91c1c"/></radialGradient></defs><path d="M9.4 2.4 2 8.7l7.4 6.3v-3.7h4.2c2.7 0 4.6 1.5 4.6 3.7 0 2.1-1.6 3.4-4 3.4H9.8v2.6h4.6c4.3 0 7.6-2.5 7.6-6.2 0-3.8-3.3-6.4-8.1-6.4H9.4V2.4Z" fill="url(#xwe-undo-fire-grad)" stroke="#fdba74" stroke-opacity=".72" stroke-width=".75" stroke-linejoin="round"/></svg>',
    redoGlow:
      '<svg aria-hidden="true" class="xwe-btn-svg xwe-redo-glow-svg" viewBox="0 0 24 22" focusable="false"><defs><radialGradient id="xwe-redo-glow-grad" cx="62%" cy="42%" r="68%" fx="66%" fy="40%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="28%" stop-color="#d9f99d"/><stop offset="58%" stop-color="#4ade80"/><stop offset="84%" stop-color="#16a34a"/><stop offset="100%" stop-color="#15803d"/></radialGradient></defs><path d="M14.6 2.4 22 8.7l-7.4 6.3v-3.7h-4.2c-2.7 0-4.6 1.5-4.6 3.7 0 2.1 1.6 3.4 4 3.4h4.4v2.6H9.6C5.3 21 2 18.5 2 14.8c0-3.8 3.3-6.4 8.1-6.4h4.5V2.4Z" fill="url(#xwe-redo-glow-grad)" stroke="#bbf7d0" stroke-opacity=".72" stroke-width=".75" stroke-linejoin="round"/></svg>',
    send: '<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M21 3 10 14"/><path d="m21 3-6.6 18a.7.7 0 0 1-1.3.05L10 14l-7.05-3.1A.7.7 0 0 1 3 9.6L21 3Z"/></svg>',
    sendStable:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><circle cx="12" cy="12" r="7.4" stroke="#fbbf24" stroke-width="2" stroke-dasharray="30 9"/><path d="M17.8 6.4l1.1 3.7-3.8-.5" stroke="#fde68a" stroke-width="2"/><circle cx="12" cy="12" r="2.2" fill="#fbbf24" fill-opacity=".35" stroke="#fcd34d" stroke-width="1.5"/></svg>',
    sendPink:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 20 18" fill="none" focusable="false"><rect x="1.5" y="12.5" width="4.5" height="3.2" rx="1" fill="#f9a8d4"/><rect x="7" y="9" width="5.5" height="3.2" rx="1" fill="#ec4899"/><rect x="13.5" y="5.5" width="5" height="3.2" rx="1" fill="#c084fc"/><rect x="8.5" y="2.2" width="4" height="2.6" rx=".9" fill="#e9d5ff"/></svg>',
    sendRoot:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M3.5 9.2h12.8M3.5 13.5h12.8M3.5 17.8h12.8" stroke="#c084fc" stroke-width="1.3" stroke-opacity=".52"/><ellipse cx="7.4" cy="15.8" rx="2.7" ry="2" transform="rotate(-18 7.4 15.8)" fill="#c084fc"/><path d="M9.9 15.2V6.3l5.1-1.3v3" stroke="#e9d5ff" stroke-width="1.95"/><path d="M14.2 15.5h6.1m-2.3-2.4 2.6 2.4-2.6 2.4" stroke="#f0abfc" stroke-width="1.95"/></svg>',
    sendMultitrack:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 22 18" fill="none" focusable="false"><rect x="1.5" y="2.2" width="8.5" height="3.6" rx="1.1" fill="#22d3ee"/><rect x="11.5" y="2.2" width="9" height="3.6" rx="1.1" fill="#a855f7"/><rect x="4" y="7.2" width="11.5" height="3.6" rx="1.1" fill="#f59e0b"/><rect x="16.8" y="7.2" width="3.7" height="3.6" rx="1.1" fill="#ec4899"/><rect x="1.5" y="12.2" width="13.5" height="3.6" rx="1.1" fill="#10b981"/><rect x="16.3" y="12.2" width="4.2" height="3.6" rx="1.1" fill="#3b82f6"/><line x1="9.5" y1="1.2" x2="9.5" y2="16.8" stroke="#f8fafc" stroke-width="1.35" stroke-linecap="round"/></svg>',
    sendSample:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4.5 4.5h12.2l2.8 2.8v12.2a1.4 1.4 0 0 1-1.4 1.4H5.9a1.4 1.4 0 0 1-1.4-1.4V4.5Z" fill="#7c3aed" fill-opacity=".24" stroke="#a78bfa" stroke-width="1.85"/><path d="M7.6 4.5v5h7.6v-5" fill="#c4b5fd" fill-opacity=".26" stroke="#ddd6fe" stroke-width="1.55"/><rect x="7.8" y="13.2" width="8.4" height="5.8" rx="1" fill="#a78bfa" fill-opacity=".22" stroke="#c4b5fd" stroke-width="1.55"/></svg>',
    sendDonor:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><rect x="3.4" y="4.5" width="3.8" height="15" rx="1" fill="#06b6d4" fill-opacity=".26" stroke="#22d3ee" stroke-width="1.7"/><rect x="8.8" y="6.8" width="3.8" height="12.7" rx="1" fill="#0891b2" fill-opacity=".24" stroke="#67e8f9" stroke-width="1.7"/><path d="M14.3 6.2l3.1 13.1" stroke="#38bdf8" stroke-width="1.9"/><path d="M17.2 7.2h4.2M19.3 5.1v4.2" stroke="#a5f3fc" stroke-width="2"/></svg>',
    sendCarrier:
      '<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 28 24" fill="none" stroke-linecap="round" focusable="false"><defs><linearGradient id="xwe-send-carrier-grad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ef4444"/><stop offset="52%" stop-color="#fb923c"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs><path d="M3 18.5C9.5 18.5 11.5 13 17.5 13S23 16 25.5 15.5" stroke="url(#xwe-send-carrier-grad)" stroke-width="2.65"/><path d="M3 13.2C9.5 13.2 11.5 8.2 17.5 8.2S23 10.8 25.5 10.3" stroke="#2dd4bf" stroke-width="1.85" opacity=".9"/><path d="M3 8.2C9.5 8.2 11.5 4.2 17.5 4.2S23 6.2 25.5 5.8" stroke="#5eead4" stroke-width="1.4" opacity=".6"/></svg>'
  });
  /* icon-only button: the label lives in aria-label / title */
  const iconButton = (iconKey, onClick, attrs) => {
    const el = button("", onClick, attrs);
    el.innerHTML = WAVE_UI_ICONS[iconKey] || "";
    return el;
  };
  const setIconButtonContent = (el, iconKey, label, iconAfter = false) => {
    if (!el) return;
    const icon = $("span", { class: "xwe-btn-icon", "aria-hidden": "true" });
    icon.innerHTML = WAVE_UI_ICONS[iconKey] || "";
    if (!label) {
      el.replaceChildren(icon);
      return;
    }
    const text = $("span", { class: "xwe-btn-label" }, label);
    el.replaceChildren(...(iconAfter ? [text, icon] : [icon, text]));
  };

  const core = () => root.__XenWaveCoreW01,
    dsp = () => root.__XenWaveDSPW01;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    fmt = (v, n = 3) => Number(v || 0).toFixed(n);
  function channels(asset) {
    return asset?.channelCount > 1 && asset.leftSamples?.length && asset.rightSamples?.length
      ? [asset.leftSamples, asset.rightSamples]
      : [asset?.monoSamples || asset?.leftSamples || new Float32Array()];
  }
  const peakMipCache = new WeakMap();
  function buildChannelMip(samples) {
    const n = samples.length;
    if (n < 512) return null;
    const len0 = (n + 255) >> 8,
      l0 = new Float32Array(len0 * 2);
    for (let b = 0; b < len0; b++) {
      const i0 = b << 8,
        i1 = Math.min(n, i0 + 256);
      let lo = Infinity,
        hi = -Infinity;
      for (let i = i0; i < i1; i++) {
        const v = samples[i] || 0;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      l0[b * 2] = lo === Infinity ? 0 : lo;
      l0[b * 2 + 1] = hi === -Infinity ? 0 : hi;
    }
    const len1 = (len0 + 15) >> 4,
      l1 = new Float32Array(len1 * 2);
    for (let b = 0; b < len1; b++) {
      const j0 = b << 4,
        j1 = Math.min(len0, j0 + 16);
      let lo = Infinity,
        hi = -Infinity;
      for (let j = j0; j < j1; j++) {
        const a = l0[j * 2],
          c = l0[j * 2 + 1];
        if (a < lo) lo = a;
        if (c > hi) hi = c;
      }
      l1[b * 2] = lo === Infinity ? 0 : lo;
      l1[b * 2 + 1] = hi === -Infinity ? 0 : hi;
    }
    return { n, len0, l0, len1, l1 };
  }
  function getAssetMips(asset, cs) {
    let mips = peakMipCache.get(asset);
    if (!mips || mips.length !== cs.length || mips.some((m, i) => m && m.n !== cs[i].length)) {
      mips = cs.map(buildChannelMip);
      peakMipCache.set(asset, mips);
    }
    return mips;
  }
  function queryExactPeak(samples, mip, a, b, out, idx) {
    let lo = Infinity,
      hi = -Infinity;
    const span = b - a;
    if (!mip || span < 512) {
      for (let i = a; i < b; i++) {
        const y = samples[i] || 0;
        if (y < lo) lo = y;
        if (y > hi) hi = y;
      }
    } else {
      const scanRaw = (s, e) => {
        for (let i = s; i < e; i++) {
          const y = samples[i] || 0;
          if (y < lo) lo = y;
          if (y > hi) hi = y;
        }
      };
      const scanL0 = (b0, b1) => {
        const l0 = mip.l0;
        for (let k = b0; k < b1; k++) {
          const v0 = l0[k * 2],
            v1 = l0[k * 2 + 1];
          if (v0 < lo) lo = v0;
          if (v1 > hi) hi = v1;
        }
      };
      const b0Start = (a + 255) >> 8,
        b0End = b >> 8;
      if (b0Start < b0End) {
        scanRaw(a, b0Start << 8);
        if (b0End - b0Start >= 32) {
          const b1Start = (b0Start + 15) >> 4,
            b1End = b0End >> 4;
          if (b1Start < b1End) {
            scanL0(b0Start, b1Start << 4);
            const l1 = mip.l1;
            for (let k = b1Start; k < b1End; k++) {
              const v0 = l1[k * 2],
                v1 = l1[k * 2 + 1];
              if (v0 < lo) lo = v0;
              if (v1 > hi) hi = v1;
            }
            scanL0(b1End << 4, b0End);
          } else scanL0(b0Start, b0End);
        } else scanL0(b0Start, b0End);
        scanRaw(b0End << 8, b);
      } else scanRaw(a, b);
    }
    out[idx] = lo === Infinity ? 0 : lo;
    out[idx + 1] = hi === -Infinity ? 0 : hi;
  }
  function peaks(asset, range, width) {
    let cache = peakCache.get(asset);
    if (!cache) {
      cache = new Map();
      peakCache.set(asset, cache);
    }
    const w = Math.max(1, Math.round(width));
    const key = [range.startSec, range.durationSec, w].join(":");
    if (cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const sr = asset.sampleRate,
      cs = channels(asset),
      mips = getAssetMips(asset, cs);
    const start = Math.max(0, Math.floor(range.startSec * sr)),
      end = Math.min(cs[0].length, Math.ceil((range.startSec + range.durationSec) * sr)),
      span = Math.max(1, end - start);
    const result = cs.map((samples, ci) => {
      const out = new Float32Array(w * 2),
        mip = mips[ci];
      for (let x = 0; x < w; x++) {
        const a = start + Math.floor((x / w) * span),
          b = Math.min(end, Math.max(a + 1, start + Math.floor(((x + 1) / w) * span)));
        queryExactPeak(samples, mip, a, b, out, x * 2);
      }
      return out;
    });
    if (cache.size >= 12) cache.delete(cache.keys().next().value);
    cache.set(key, result);
    return result;
  }
  /* WAVE-SPEC-01: view (Wave | Spectrum) and colour profiles, shared by every Wave Editor, remembered per browser */
  const VIEW_KEY = "xensonar.waveEditor.view.v1";
  const viewPrefs = (() => {
    const d = {
      mode: "wave",
      wave: "classic",
      spectral: "turquoise",
      detailHeight: null,
      overviewScale: null,
      rangeUnit: "sec",
      goldenMoveMode: "mix",
      fxFocus: "morph",
      playMode: "play",
      exportFormat: "float32",
      exportScope: "full",
      editorOpen: false
    };
    try {
      const s = JSON.parse(root.localStorage?.getItem(VIEW_KEY) || "null");
      if (s && typeof s === "object") {
        if (s.mode === "spectral") d.mode = "spectral";
        if (typeof s.wave === "string") d.wave = s.wave;
        if (typeof s.spectral === "string") d.spectral = s.spectral;
        if (Number.isFinite(s.detailHeight) && s.detailHeight >= 124 && s.detailHeight <= 900)
          d.detailHeight = Math.round(s.detailHeight);
        if (Number.isFinite(s.overviewScale) && s.overviewScale >= 0.3 && s.overviewScale <= 1)
          d.overviewScale = clamp(Number(s.overviewScale), 1 / 3, 1);
        if (s.rangeUnit === "frame") d.rangeUnit = "frame";
        if (["mix", "insert-left", "insert-right"].includes(s.goldenMoveMode))
          d.goldenMoveMode = s.goldenMoveMode;
        if (s.fxFocus === "scratch") d.fxFocus = "scratch";
        if (s.playMode === "loop") d.playMode = "loop";
        if (["float32", "pcm24", "pcm16", "flac24", "flac16"].includes(s.exportFormat))
          d.exportFormat = s.exportFormat;
        if (s.exportScope === "crop") d.exportScope = "crop";
        if (typeof s.editorOpen === "boolean") d.editorOpen = s.editorOpen;
      }
    } catch {}
    return d;
  })();
  function saveViewPrefs() {
    try {
      root.localStorage?.setItem(VIEW_KEY, JSON.stringify(viewPrefs));
    } catch {}
  }
  // store the choice, update every editor's switch and repaint every open editor
  function applyViewPrefs() {
    saveViewPrefs();
    for (const e of liveEditors) {
      e.syncViewUI();
      if (e.enabled) {
        e.options.onViewChange?.();
        e.drawScratchpad();
      }
    }
  }
  const spectralApi = () => root.__XenWaveSpectral || null;
  const CLASSIC_WAVE = { bg: "#030817", L: "#7dd3fc", R: "#c4a7ff", mid: "#33405a" };
  function waveProfile() {
    return spectralApi()?.WAVE_PROFILES?.[viewPrefs.wave] || CLASSIC_WAVE;
  }
  function drawStereo(ctx, asset, range, width, height, gain = 1, owner = null) {
    if (!asset) return false;
    const editor = canvasOwners.get(ctx.canvas);
    asset =
      editor?.paint?.displayAsset(asset) ||
      asset; /* SPECTRAL-PAINT-01: open spectral edits show (and sound) as their rendered preview */
    const hover = editor?.hoverChannelLabel,
      cs = channels(asset),
      lane = height / cs.length,
      prof = waveProfile();
    ctx.save();
    let spectral = false;
    if (viewPrefs.mode === "spectral" && spectralApi()) {
      const who = owner || editor,
        detail = !!editor && ctx.canvas === editor.options.detailCanvas;
      if (detail) editor.lastSpectralGain = gain;
      try {
        spectral = spectralApi().draw(ctx, asset, cs, range, width, height, gain, {
          profile: viewPrefs.spectral,
          onProgress: who?.specProgress,
          freqView: detail ? editor.freqView : null /* vertical zoom: the Loop-Mask spectrum only */
        });
      } catch (error) {
        console.warn("[Wave Editor W01] spectral view failed:", error);
      }
    }
    if (!spectral) {
      const sr = asset.sampleRate || 48000,
        startF = Math.max(0, range.startSec * sr),
        spanF = Math.max(1e-6, range.durationSec * sr),
        spp = spanF / Math.max(1, width);
      ctx.fillStyle = prof.bg;
      ctx.fillRect(0, 0, width, height);
      if (spp < 1.5 && cs[0].length >= 2) {
        // Sample-accurate continuous waveform polyline when zoomed to <= 1.5 samples/px
        const i0 = Math.max(0, Math.floor(startF) - 1),
          i1 = Math.min(cs[0].length - 1, Math.ceil(startF + spanF) + 1),
          drawDots = spp < 0.2;
        for (let c = 0; c < cs.length; c++) {
          const middle = lane * (c + 0.5),
            samples = cs[c],
            col = c ? prof.R : prof.L;
          ctx.strokeStyle = prof.mid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, middle + 0.5);
          ctx.lineTo(width, middle + 0.5);
          ctx.stroke();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.25;
          ctx.lineJoin = "round";
          ctx.beginPath();
          for (let i = i0; i <= i1; i++) {
            const px = ((i - startF) / spanF) * width,
              py = middle - clamp((samples[i] || 0) * gain, -1, 1) * lane * 0.41;
            if (i === i0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          if (drawDots) {
            ctx.fillStyle = col;
            for (let i = i0; i <= i1; i++) {
              const px = ((i - startF) / spanF) * width,
                py = middle - clamp((samples[i] || 0) * gain, -1, 1) * lane * 0.41;
              ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
            }
          }
        }
      } else {
        const ps = peaks(asset, range, width);
        for (let c = 0; c < ps.length; c++) {
          const middle = lane * (c + 0.5),
            p = ps[c];
          ctx.strokeStyle = c ? prof.R : prof.L;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = 0; x < width; x++) {
            ctx.moveTo(x + 0.5, middle - clamp(p[x * 2 + 1] * gain, -1, 1) * lane * 0.41);
            ctx.lineTo(x + 0.5, middle - clamp(p[x * 2] * gain, -1, 1) * lane * 0.41);
          }
          ctx.stroke();
          ctx.strokeStyle = prof.mid;
          ctx.beginPath();
          ctx.moveTo(0, middle + 0.5);
          ctx.lineTo(width, middle + 0.5);
          ctx.stroke();
        }
      }
    }
    for (let c = 0; c < cs.length; c++) {
      const ch = cs.length === 1 ? "MONO" : c ? "R" : "L",
        isHover = hover?.canvas === ctx.canvas && hover?.channel === ch;
      const selected = editor?.channel === "all" || editor?.channel === ch;
      ctx.fillStyle = isHover ? "#ffffff" : selected ? (c ? "#e5cfff" : "#b5f0ff") : "#72809a";
      const compact = lane < 24;
      const fontPx = compact
        ? isHover
          ? Math.max(10, Math.round(lane * 0.68))
          : Math.max(8, Math.round(lane * 0.54))
        : isHover
          ? 16
          : 11;
      const labelY = compact ? lane * c + Math.max(fontPx, Math.round(lane * 0.76)) : lane * c + 18;
      ctx.font = `700 ${fontPx}px system-ui`;
      if (spectral) {
        ctx.lineWidth = 3;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(0,0,0,.85)";
        ctx.strokeText(ch, 24, labelY);
      }
      ctx.fillText(ch, 24, labelY);
    }
    ctx.restore();
    return true;
  }
  function registry() {
    const r = dsp()?.getRegistry?.() || dsp()?.registry || [];
    return Array.isArray(r) ? r : Object.entries(r).map(([type, v]) => ({ type, ...v }));
  }
  function selectableEffects() {
    const hasVst = !!root.__XenDesktop?.wavePlugin;
    return registry().filter(
      (e) => e.type !== "fadeIn" && e.type !== "fadeOut" && (!e.desktopOnly || hasVst)
    );
  }
  function definitions(effect) {
    const p = effect?.params || effect?.parameters || {};
    return Array.isArray(p)
      ? p.map((x) => [x.key || x.id, x])
      : Object.entries(p).map(([key, value]) => [
          key,
          typeof value === "object" ? value : { default: value }
        ]);
  }
  const ENGLISH_EFFECT_TEXT = Object.freeze({
    Effekte: "Effects",
    "Lautstärke & Dynamik": "Gain & Dynamics",
    "Delay & Raum": "Delay & Space",
    "Verzerrung & Amp": "Distortion & Amp",
    "Stereo & Kanäle": "Stereo & Channels",
    Verstärkung: "Gain",
    Einblenden: "Fade In",
    Ausblenden: "Fade Out",
    Tiefpass: "Low-Pass Filter",
    Hochpass: "High-Pass Filter",
    Bandpass: "Band-Pass Filter",
    Kerbfilter: "Notch Filter",
    "Parametrischer EQ": "Parametric EQ",
    Kompressor: "Compressor",
    "Algorithmischer Hall": "Reverb",
    "Sättigung / Distortion": "Saturation / Distortion",
    Stereobreite: "Stereo Width",
    Frequenz: "Frequency",
    "Resonanz Q": "Resonance Q",
    Effektanteil: "Wet Mix",
    "LFO-Frequenz": "LFO Rate",
    Bandverstärkung: "Band Gain",
    Schwelle: "Threshold",
    Verhältnis: "Ratio",
    Knie: "Knee",
    Aufholverstärkung: "Makeup Gain",
    Vorausschau: "Lookahead",
    Expansionsverhältnis: "Expansion Ratio",
    Delayzeit: "Delay Time",
    Rückkopplung: "Feedback",
    Raumgröße: "Room Size",
    Höhendämpfung: "High-Frequency Damping",
    Modulationstiefe: "Modulation Depth",
    Basisdelay: "Base Delay",
    Balance: "Balance",
    Kurvenexponent: "Curve Exponent"
  });
  /* MTW-03: an interval typed the XenSonar way: a frequency ratio (3/2, 7:4, 1.5x) or cents (50, -1200, "386.3 ct"). A plain number is cents for pitch and a factor for length. */
  function parseInterval(text, kind) {
    const t = String(text ?? "")
      .trim()
      .toLowerCase()
      .replace(",", ".");
    if (!t) return kind === "time" ? 1 : 1;
    let m = /^([+-]?\d*\.?\d+)\s*[/:]\s*(\d*\.?\d+)$/.exec(t);
    if (m) {
      const a = Number(m[1]),
        b = Number(m[2]);
      return a > 0 && b > 0 ? a / b : NaN;
    }
    m = /^x?\s*([+-]?\d*\.?\d+)\s*x$|^x\s*([+-]?\d*\.?\d+)$/.exec(t);
    if (m) {
      const v = Number(m[1] ?? m[2]);
      return v > 0 ? v : NaN;
    }
    m = /^([+-]?\d*\.?\d+)\s*(c|ct|cent|cents)?$/.exec(t);
    if (!m) return NaN;
    const v = Number(m[1]);
    if (kind === "time" && !m[2]) return v > 0 ? v : NaN;
    return Math.pow(2, v / 1200);
  }
  function displayText(t) {
    return ENGLISH_EFFECT_TEXT[t] || t;
  }
  function displayEffect(effect) {
    return displayText(effect?.label || effect?.type || "Effect");
  }
  function category(effect) {
    return displayText(effect.category || "Effects");
  }

  function attach(options) {
    const canvas = options.detailCanvas;
    if (!canvas) return () => {};
    let inst = instances.get(canvas);
    if (inst) {
      inst.update(options);
      return () => {};
    }
    try {
      inst = new Editor(options);
    } catch (error) {
      console.warn("[Wave Editor W01] source unsupported:", error);
      return () => {};
    }
    instances.set(canvas, inst);
    liveEditors.add(inst);
    return () => {
      inst.dispose();
      liveEditors.delete(inst);
      instances.delete(canvas);
    };
  }
  class Editor {
    constructor(options) {
      this.options = options;
      /* UNDO-MASK-01: mask / Taktometer steps of the host join this editor's Undo; each remembers how many audio edits existed then, so one Undo walks back in the order of the actions */ this.maskUndo =
        [];
      this.onMaskUndoPush = () => {
        const sel = this.doc?.selection;
        this.maskUndo.push({
          at: this.doc?.history?.past?.length || 0,
          start: sel?.start,
          end: sel?.end
        });
        if (this.maskUndo.length > 60) this.maskUndo.shift();
        if (this.undoApplyButton) this.undoApplyButton.disabled = !this.canUndoDocument();
      };
      globalThis.addEventListener?.("xensonar:mask-undo-push", this.onMaskUndoPush);
      this.bluePanFrame = null;
      this.bluePanHeld = null;
      this.rangeUnit = viewPrefs.rangeUnit || "sec";
      this.rangeStepTimer = null;
      this.rangeStepFrame = null;
      this.rangeStepHeld = null;
      this.bluePanStopOnBlur = () => {
        this.stopBluePan();
        this.stopRangeStep();
      };
      this.bluePanStopOnVisibility = () => {
        if (document.hidden) {
          this.stopBluePan();
          this.stopRangeStep();
        }
      };
      root.addEventListener("blur", this.bluePanStopOnBlur);
      document.addEventListener("visibilitychange", this.bluePanStopOnVisibility);
      this.enabled = false;
      this.playMode = viewPrefs.playMode === "loop" ? "loop" : "play";
      this.loopPlaying = false;
      this.sendPopover = null;
      this.sendFilterOpen = false;
      this.sendOutside = null;
      this.sendBridgeUnsub = null;
      this.goldenMoveArmed = false;
      this.goldenMoveMode = viewPrefs.goldenMoveMode || "mix";
      this.goldenGesture = null;
      this.goldenInsertEdgeEl = null;
      this.goldenMoveGroup = null;
      this.doc = null;
      this.source = null;
      this.nodes = [];
      this.activeNode = null;
      this.eqVisible = false;
      this.channel = "all";
      this.maskVertical = { top: 0, bottom: 1 };
      this.activeWorkspace = "project";
      this.fxFocus = viewPrefs.fxFocus || "morph";
      this.scratchContext = null;
      this.projectContext = null;
      this.renderToken = 0;
      this.lastResult = null;
      this.computeJob = null;
      this.computeNoticeTimer = null;
      this.status = "Ready · Right-click either waveform for editing and effects.";
      this.update(options);
      this.context = (e) => this.contextMenu(e);
      options.detailCanvas.addEventListener("contextmenu", this.context);
      options.overviewCanvas?.addEventListener("contextmenu", this.context);
      const region =
        options.detailCanvas.closest('[data-material-intake-gateway="true"]') || document;
      this.launchHost = region.querySelector('[data-xwe-launch-slot="true"]');
      this.launch = button("Wave Editor", () => this.open(), {
        class: "xwe-launch",
        title: "Open stereo Wave Editor · right-click the waveform",
        "aria-label": "Open Wave Editor"
      });
      this.launchClose = button("", () => this.close(), {
        class: "xwe-launch-close",
        "aria-label": "Close Wave Editor",
        title: "Close Wave Editor (Esc)",
        hidden: true
      });
      setIconButtonContent(this.launchClose, "close", "Close", true);
      this.launchHost?.append(this.launch, this.launchClose);
      this.editPointerDown = (e) => this.beginEditPointer(e);
      this.goldenDoubleClick = (e) => this.toggleGoldenMove(e);
      this.channelPointerDown = (e) => this.handleChannelPointerDown(e);
      this.hoverPointerMove = (e) => this.onWavePointerMove(e);
      this.hoverPointerLeave = (e) => this.onWavePointerLeave(e);
      for (const canvas of [options.overviewCanvas, options.detailCanvas])
        if (canvas) {
          canvasOwners.set(canvas, this);
          canvas.addEventListener("pointerdown", this.channelPointerDown, true);
          canvas.addEventListener("pointermove", this.hoverPointerMove, true);
          canvas.addEventListener("pointerleave", this.hoverPointerLeave, true);
        }
      this.attachLoopMaskResize();
      this.attachOverviewResize();
      this.meterCanvas = null;
      this.meterPointerMove = (e) => this.onMeterPointerMove(e);
      this.meterPointerLeave = (e) => this.onMeterPointerLeave(e);
      this.meterPointerDown = (e) => {
        if (e.button !== 0) return;
        if (this.meterCanvas) this.meterCanvas.dataset.xweDownX = String(e.clientX);
        const region = this.meterPointerRegion(e);
        if (!region) return;
        this.beginEditPointer(e, region, this.meterCanvas);
      };
      this.meterDoubleClick = (e) => {
        if (e.button !== 0 || !this.meterPointerRegion(e)) return;
        if (this.meterCanvas) {
          this.meterCanvas.dataset.xweSuppressClick = "1";
          root.setTimeout(() => {
            if (this.meterCanvas?.dataset.xweSuppressClick === "1")
              delete this.meterCanvas.dataset.xweSuppressClick;
          }, 300);
        }
        this.stopAudio();
        this.options.stopSourcePreview?.();
        this.toggleGoldenMove(e, true);
      };
      this.bindMeterCanvas(options.meterCanvas);
      options.detailCanvas.addEventListener("pointerdown", this.editPointerDown, true);
      options.detailCanvas.addEventListener("dblclick", this.goldenDoubleClick, true);
      this.key = (e) => this.handleKey(e);
      /* WAVE-KEYS-03: the edit keys belong to the editor when the LAST pointer press was inside its audio box (waveforms, Loop Mask, Taktometer, 'Wave Editor' button, editor panel, or portaled Spectral Paint popovers), even if the focus stayed on a button there */ this.keyZone =
        (e) => {
          const g =
              this.options.detailCanvas?.closest?.("[data-material-intake-gateway]") ||
              this.options.detailCanvas?.parentElement,
            p = this.paint;
          this.pointerOwnsKeys =
            !!(g && g.contains(e.target)) ||
            !!this.dialog?.contains(e.target) ||
            !!p?.toolsEl?.contains(e.target) ||
            !!p?.bar?.contains(e.target) ||
            !!p?.layersDock?.contains(e.target) ||
            !!p?.stampPerspPopover?.contains(e.target) ||
            !!p?.donorPopover?.contains(e.target) ||
            !!p?.loupePopover?.contains(e.target);
        };
      this.listenKeys(forgeAwake);
      this.eqLastConfigs = new Map();
      this.eqUnsubscribe = root.__XenWaveOfflineEQ?.subscribe(() => {
        let changed = false;
        for (const n of this.nodes) {
          if (n.type !== "liveRoomEQ") continue;
          const cfg = root.__XenWaveOfflineEQ.get(n.eqSourceKey);
          if (this.eqLastConfigs.get(n.eqSourceKey) !== cfg) {
            this.eqLastConfigs.set(n.eqSourceKey, cfg);
            changed = true;
          }
        }
        if (changed) this.invalidate();
      });
      this.vstPlugins = [];
      this.vstPluginsLoaded = false;
      this.vstUnsubscribe = root.__XenDesktop?.wavePlugin?.onChanged?.((ev) => {
        if (!ev || !ev.stageKey) return;
        const node = this.nodes.find(
          (n) => n.type === "vstPlugin" && n.vstStageKey === ev.stageKey
        );
        if (!node) return;
        if (typeof ev.stateB64 === "string") node.vstStateB64 = ev.stateB64;
        node.vstStateRev = Number(ev.stateVersion) || (node.vstStateRev || 0) + 1;
        this.invalidate();
        if (ev.closed)
          this.setStatus(
            (node.pluginName || "Plug-in") + " state saved · Preview FX or Apply / Bake."
          );
      });
      this.vstRackUnsubscribe = root.__XenDesktop?.onRackChanged?.(() => {
        void this.refreshVstPlugins(true);
      });
      if (root.__XenDesktop?.wavePlugin) void this.refreshVstPlugins(false);
    }
    handleKey(e) {
      /* WAVE-KEYS-01: a mouse click on the waveform or the Taktometer leaves the focus on the focusable Forge panel that hosts the canvases (not on the canvas), so Delete/Backspace/Space/arrows were ignored until a button was clicked; that host counts as the editor's own focus */ const host =
        this.options.detailCanvas?.closest?.("[tabindex]");
      /* WAVE-KEYS-03 room separation: FORGE-SLEEP-01 removes this listener while the Forge is parked */ if (
        !this.options.detailCanvas?.isConnected
      )
        return;
      const p = this.paint,
        inPaintUI = !!(
          p?.toolsEl?.contains(e.target) ||
          p?.bar?.contains(e.target) ||
          p?.layersDock?.contains(e.target) ||
          p?.stampPerspPopover?.contains(e.target) ||
          p?.donorPopover?.contains(e.target) ||
          p?.loupePopover?.contains(e.target)
        );
      const editable =
          /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || !!e.target.isContentEditable,
        foreign =
          !this.dialog?.contains(e.target) &&
          !inPaintUI &&
          !!e.target.closest?.("[role=menu],[role=listbox],[role=dialog]"),
        zone = !!this.pointerOwnsKeys && !editable && !foreign,
        nav =
          !!e.target.closest?.("header") &&
          !e.target.closest("[data-xen-forge-room]") &&
          !editable &&
          !foreign; /* FORGE-SLEEP-01: the room navigation owns no edit key. Coming back by a header button leaves the focus on it; for the awake editor that counts as focus nowhere (Backspace/Delete/Ctrl+X cut at once, as after any other way in) */
      /* only the EDIT keys are taken when the focus is on the Forge panel or nowhere: Escape, Space and the arrows stay with whoever owns them (e.g. the Taktometer menu) */
      const editKey =
          ["Delete", "Backspace"].includes(e.key) ||
          ((e.ctrlKey || e.metaKey) &&
            ["x", "c", "v", "z", "y"].includes(String(e.key).toLowerCase())),
        weak =
          (host && e.target === host) ||
          /^(BODY|HTML)$/.test(e.target.tagName) ||
          zone ||
          nav; /* WAVE-KEYS-02: in the import view the editor panel is not open (edits come from the right-click menu); the edit keys run the SAME runEdit as that menu there too (Delete/Backspace = Ripple Delete, Ctrl+X/C/V/Z/Y) while the waveform or its Forge panel has focus */
      const __arb = root.__XenRuntimeHygiene?.focusArbitrator;
      const __act =
        e.code === "Space" || e.key === " "
          ? "space"
          : (e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "z"
            ? e.shiftKey
              ? "redo"
              : "undo"
            : (e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "y"
              ? "redo"
              : null;
      if (__arb && __act) {
        const __t = __arb.resolveTarget({
          action: __act,
          inTextInputOrDialog: editable || foreign,
          activeEditorId: this.overlay ? "wave-editor" : null,
          visibleRoomId: "forge"
        });
        if (__t.tier === "pointer-gesture" && __t.ownerId && __t.ownerId !== "wave-editor-edit")
          return;
      }
      if (!this.overlay) {
        if (
          !this.doc ||
          this.menu?.contains(e.target) ||
          !(
            e.target === this.options.detailCanvas ||
            e.target === this.options.overviewCanvas ||
            (host && e.target === host) ||
            /^(BODY|HTML)$/.test(e.target.tagName) ||
            zone ||
            nav
          ) ||
          editable
        )
          return;
        const mod = e.ctrlKey || e.metaKey,
          k = String(e.key).toLowerCase();
        let type = null;
        if (!mod && ["Delete", "Backspace"].includes(e.key)) type = "delete";
        else if (mod && !e.shiftKey && !e.altKey && k === "x") type = "cut";
        else if (mod && !e.shiftKey && !e.altKey && k === "c") type = "copy";
        else if (mod && !e.shiftKey && !e.altKey && k === "v") type = "insert";
        else if (mod && k === "z") type = e.shiftKey ? "redo" : "undo";
        else if (mod && k === "y") type = "redo";
        if (type) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.runEdit(type);
        }
        return;
      }
      const editorOwnsKey =
        this.dialog?.contains(e.target) ||
        inPaintUI ||
        e.target === this.options.detailCanvas ||
        e.target === this.options.overviewCanvas ||
        e.target === this.scratchCanvas ||
        zone ||
        (weak && editKey);
      /* ESC-MENU-01: with the pointer over the editor (zone) the editor takes every key; an open Taktometer menu still gets Escape first (it closes the menu, not the editor) */
      if (
        e.key === "Escape" &&
        !this.dialog?.contains(e.target) &&
        !inPaintUI &&
        document.querySelector("[data-xwe-meter-menu]")
      )
        return;
      if (!this.overlay || this.menu?.contains(e.target) || !editorOwnsKey) return;
      if (e.target.closest?.("[data-xwe-view-controls]")) return;
      if (e.key === "Tab") return;
      const isRangeField = !!e.target?.dataset?.xweRangeField,
        input = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || isRangeField,
        mod = e.ctrlKey || e.metaKey;
      if (
        e.target.closest?.("[data-xwe-grid-map-view]") &&
        ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
      )
        return;
      const inOpenPopover = [
        this.sendPopover,
        this.mixPopover,
        p?.donorPopover,
        p?.stampPerspPopover,
        p?.loupePopover
      ].some((el) => el?.contains?.(e.target));
      /* When focus is on an interactive button/option inside an open popover (Send, Mix, Donor, Stamp Perspective, Loupe),
     let Enter/Space activate that control natively instead of toggling transport or hijacking it. */
      if (
        inOpenPopover &&
        !input &&
        (e.key === "Enter" || e.code === "Enter" || e.key === " " || e.code === "Space")
      ) {
        if (
          /^(BUTTON|A|SUMMARY)$/.test(e.target.tagName) ||
          e.target.closest?.('button,a,summary,[role="button"],[role="option"],[role="menuitem"]')
        )
          return;
      }
      // Hotkeys only when editor or waveform owns focus; other XenSonar instruments keep their keyboard events.
      e.stopImmediatePropagation();
      /* SPACE-SCROLL-01: Space on a slider / checkbox / button input is the editor's Hold key, never a page scroll or a toggle */
      if (
        input &&
        !isRangeField &&
        (e.code === "Space" || e.key === " ") &&
        e.target.tagName === "INPUT" &&
        /^(range|checkbox|radio|button|submit|reset|color|file|image)$/i.test(e.target.type || "")
      ) {
        e.preventDefault();
        return;
      }
      if (input) {
        if (isRangeField) {
          if (mod && ["z", "y"].includes(String(e.key).toLowerCase())) {
            e.preventDefault();
            if (String(e.key).toLowerCase() === "z") this.runEdit(e.shiftKey ? "redo" : "undo");
            else this.runEdit("redo");
            return;
          }
          this.handleRangeInputKey(e);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          if (this.sendPopover) {
            this.closeSendPopover();
            this.sendButton?.focus({ preventScroll: true });
            return;
          }
          if (p?.donorPopover) {
            p.closeDonorPopover();
            p.donorPickerBtn?.focus?.({ preventScroll: true });
            return;
          }
          if (p?.stampPerspPopover) {
            p.closeStampPerspective();
            p.stampPerspBtn?.focus?.({ preventScroll: true });
            return;
          }
          if (p?.loupePopover) {
            p.closeLoupePopover();
            return;
          }
          e.target.blur?.();
        }
        return;
      }
      if (e.key === "Escape") {
        if (this.sendPopover) {
          e.preventDefault();
          this.closeSendPopover();
          this.sendButton?.focus({ preventScroll: true });
          return;
        }
        if (this.mixPopover) {
          e.preventDefault();
          this.closeMixPane();
          return;
        }
        if (p?.donorPopover) {
          e.preventDefault();
          p.closeDonorPopover();
          p.donorPickerBtn?.focus?.({ preventScroll: true });
          return;
        }
        if (p?.stampPerspPopover) {
          e.preventDefault();
          p.closeStampPerspective();
          p.stampPerspBtn?.focus?.({ preventScroll: true });
          return;
        }
        if (p?.loupePopover) {
          e.preventDefault();
          p.closeLoupePopover();
          return;
        }
      }
      if (this.paint?.handleKey(e)) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (this.goldenMoveArmed && !this.goldenGesture) {
          this.goldenMoveArmed = false;
          this.syncGoldenMoveUI();
          this.options.onViewChange?.();
          this.setStatus("Golden Move cancelled.");
          return;
        }
        this.close();
        return;
      }
      if (mod) {
        const key = e.key.toLowerCase();
        if (["z", "y", "c", "x", "v", "a"].includes(key)) {
          e.preventDefault();
          if (key === "z") this.runEdit(e.shiftKey ? "redo" : "undo");
          if (key === "y") this.runEdit("redo");
          if (key === "c") this.runEdit("copy");
          if (key === "x") this.runEdit("cut");
          if (key === "v") {
            if (e.shiftKey) this.openMixPane();
            else this.runEdit(e.altKey ? "overwrite" : "insert");
          }
          if (key === "a") {
            this.doc = core().setSelection(this.doc, 0, this.doc.frames);
            this.applySelection();
            this.refresh(false);
          }
        }
        return;
      }
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        return;
      } /* Space is exclusively Hold-to-Lock lane/edge in Wave Editor — never playback */
      if (e.code === "Enter" || e.key === "Enter") {
        e.preventDefault();
        if (e.repeat) return;
        this.togglePlayTransport();
        return;
      } /* Enter toggles Play / Loop cleanly without key-repeat crackle */
      if (e.key === "z" || e.key === "Z") {
        e.preventDefault();
        this.snapZero();
        return;
      }
      if (["Delete", "Backspace"].includes(e.key)) {
        e.preventDefault();
        this.runEdit("delete");
        return;
      }
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        let f = this.doc.selection.start;
        if (e.key === "Home") f = 0;
        else if (e.key === "End") f = this.doc.frames;
        else
          f = clamp(
            f +
              (e.key === "ArrowLeft" ? -1 : 1) *
                (e.shiftKey ? Math.round(this.doc.sampleRate * 0.01) : 1),
            0,
            this.doc.frames
          );
        this.doc = core().setSelection(this.doc, f, f);
        this.applySelection();
        this.refresh(false);
      }
    }

    setFxFocus(target) {
      if (target !== "morph" && target !== "scratch") return;
      this.fxFocus = target;
      if (viewPrefs.fxFocus !== target) {
        viewPrefs.fxFocus = target;
        saveViewPrefs();
      }
      this.fxLayout?.setAttribute("data-xwe-fx-focus", target);
      this.morphFocusButton?.setAttribute("aria-pressed", String(target === "morph"));
      this.scratchFocusButton?.setAttribute("aria-pressed", String(target === "scratch"));
      if (target === "scratch") this.drawScratchpad();
      else this.requestMorphRefresh();
      this.scheduleFxLayout();
    }
    retainExpandedScratchHeight() {
      if (
        this.fxFocus !== "scratch" ||
        !this.fxLayout ||
        !this.scratchRoot ||
        !this.scratchRoot.isConnected
      )
        return;
      const previous =
        parseFloat(this.fxLayout.style.getPropertyValue("--xwe-scratch-retained-height")) || 0;
      const current = this.scratchRoot.getBoundingClientRect().height;
      if (current > previous + 1)
        this.fxLayout.style.setProperty("--xwe-scratch-retained-height", Math.ceil(current) + "px");
    }
    scheduleFxLayout() {
      if (this.fxMeasureFrame) root.cancelAnimationFrame(this.fxMeasureFrame);
      this.fxMeasureFrame = root.requestAnimationFrame(() => {
        this.fxMeasureFrame = null;
        if (!this.fxLayout || !this.morphArea || !this.scratchRoot || !this.fxLayout.isConnected)
          return;
        if (this.fxFocus !== "morph" && root.innerWidth > 900) {
          this.fxLayout.style.removeProperty("--xwe-morph-reserve");
          return;
        }
        // Determine the free top-right band before the full-width native morph editor.
        // Avoid cyclic layout growth by subtracting the previous reserved margin.
        const pane = this.fxLayout.getBoundingClientRect();
        const morph = this.morphArea.getBoundingClientRect();
        const old =
          Number.parseFloat(this.fxLayout.style.getPropertyValue("--xwe-morph-reserve")) || 0;
        const naturalTop = morph.top - pane.top - old;
        const scratchTop = 35;
        const available = naturalTop - scratchTop - 8;
        const extra = Math.max(0, 163 - available);
        this.fxLayout.style.setProperty("--xwe-morph-reserve", extra.toFixed(1) + "px");
        const height = Math.max(163, Math.min(258, available + extra));
        this.fxLayout.style.setProperty("--xwe-scratch-compact-height", height.toFixed(1) + "px");
      });
    }
    workspaceSnapshot() {
      return {
        doc: this.doc,
        nodes: this.nodes,
        activeNode: this.activeNode,
        channel: this.channel,
        maskVertical: { ...this.maskVertical },
        bypass: this.bypass || false,
        lastResult: null,
        activeParam: this.activeParam,
        curveHistory: this.curveHistory,
        stampMeta: this.activeWorkspace === "scratch" ? this.scratchStampMeta || null : null
      };
    }
    restoreWorkspace(snapshot) {
      this.doc = snapshot.doc;
      this.nodes = snapshot.nodes;
      this.activeNode = snapshot.activeNode;
      this.channel = snapshot.channel;
      this.maskVertical = { ...snapshot.maskVertical };
      this.bypass = !!snapshot.bypass;
      this.activeParam = snapshot.activeParam;
      this.curveHistory = snapshot.curveHistory;
      this.lastResult = null;
      if (this.activeWorkspace === "scratch") this.scratchStampMeta = snapshot.stampMeta || null;
    }
    changeWorkspace(which) {
      if (which === this.activeWorkspace) {
        this.drawScratchpad();
        return true;
      }
      if (which === "scratch" && !this.scratchContext) {
        this.setStatus(
          "Copy audio in the project and choose Paste to Scratchpad first — or click Stamp → Pad."
        );
        return false;
      }
      this.abort("choice");
      this.stopAudio();
      releaseWavePreview(this);
      this.cancelEditGesture?.();
      this.goldenMoveArmed = false;
      this.goldenGesture = null;
      this.syncGoldenMoveUI();
      this.closeMixPane();
      const savedPaint = this.paint?.saveWorkspaceState?.() || null;
      const outSnap = { ...this.workspaceSnapshot(), paintState: savedPaint };
      if (this.activeWorkspace === "project") this.projectContext = outSnap;
      else this.scratchContext = outSnap;
      const next = which === "project" ? this.projectContext : this.scratchContext;
      if (!next) return false;
      this.activeWorkspace = which;
      this.restoreWorkspace(next);
      // A parent navigator can change the project's range while Scratchpad owns
      // the active document. On return, no old FX target may become active again.
      if (which === "project") this.syncFxTargetsToSelection();
      this.dialog?.setAttribute("data-xwe-active-workspace", which);
      this.scratchRoot?.setAttribute("data-active", String(which === "scratch"));
      this.projectSwitch?.setAttribute("aria-pressed", String(which === "project"));
      if (this.previewTargetButton)
        this.previewTargetButton.textContent =
          which === "scratch" ? "B · Scratchpad" : "B · Project";
      if (this.scratchCanvas) {
        this.scratchCanvas.style.cursor = which === "scratch" ? "crosshair" : "pointer";
      }
      this.syncScratchStampUI();
      this.invalidatePlayheadGeo?.();
      if (this.paint) this.paint._ovGeo = null;
      this.paint?.restoreWorkspaceState?.(next.paintState || null);
      if (which === "project" && this.paint?.tool === "stamp")
        this.paint.syncStampFromPad?.(); /* STAMP-PAD-01: the stamp follows its motif's Scratchpad edits */
      if (this.overlay) this.refresh();
      this.options.onViewChange?.();
      this.setStatus(
        which === "scratch"
          ? this.scratchStampMeta
            ? "Scratchpad active (Stamp motif · unwarped) · use any Spectral Paint tool or Offline FX, then click Pad → Stamp."
            : "Scratchpad active · Spectral Paint & Offline FX work locally here until copied or sent to Stamp."
          : "Project active · use Insert, Mix Paste, or Stamp to place your edited Scratchpad audio."
      );
      return true;
    }
    /** Loads PCM directly into the independent Audio Scratchpad (e.g. an unwarped Stamp motif or freshly pasted Stereo/Mono clipboard) and activates Scratchpad editing. */
    loadScratchAudio(
      channels,
      sampleRate,
      { label = "Scratchpad", stampMeta = null, expandFocus = false } = {}
    ) {
      if (!channels?.length || !channels[0]?.length) return false;
      let preservedPriorAudio = false;
      if (stampMeta) {
        /* Keep any existing Stereo/Mono Audio Scratchpad stashed while sculpting a Stamp motif so the two modes never destroy each other. */
        const curScratch =
          this.activeWorkspace === "scratch"
            ? {
                ...this.workspaceSnapshot(),
                paintState: this.paint?.saveWorkspaceState?.() || null
              }
            : this.scratchContext;
        if (curScratch?.doc && !curScratch.stampMeta) {
          this.savedAudioScratchContext = curScratch;
          preservedPriorAudio = true;
        }
      } else {
        this.savedAudioScratchContext = null;
      }
      const doc = core().create({
        sampleRate: sampleRate || 48000,
        channels: channels.map((c) => Float32Array.from(c)),
        label
      });
      this.scratchPeakAsset = null;
      if (this.activeWorkspace === "scratch") {
        if (!preservedPriorAudio) this.paint?.discard?.(null);
        this.abort("choice");
        this.stopAudio();
        releaseWavePreview(this);
        if (!preservedPriorAudio) this.releaseOfflineEQState?.();
        this.doc = doc;
        this.nodes = [];
        this.activeNode = null;
        this.channel = "all";
        this.maskVertical = { top: 0, bottom: 1 };
        this.bypass = false;
        this.lastResult = null;
        this.activeParam = null;
        this.curveHistory = null;
        this.scratchStampMeta = stampMeta || null;
        this.scratchContext = { ...this.workspaceSnapshot(), paintState: null };
        this.paint?.docChanged?.();
        this.paint?.sync?.();
      } else {
        this.scratchStampMeta = stampMeta || null;
        this.scratchContext = {
          doc,
          nodes: [],
          activeNode: null,
          channel: "all",
          maskVertical: { top: 0, bottom: 1 },
          bypass: false,
          lastResult: null,
          activeParam: null,
          curveHistory: null,
          stampMeta: stampMeta || null,
          paintState: null
        };
        this.changeWorkspace("scratch");
      }
      if (expandFocus) this.setFxFocus?.("scratch");
      this.syncScratchStampUI();
      this.refresh();
      this.drawScratchpad();
      return true;
    }
    /** Restores a previously stashed Stereo/Mono Audio Scratchpad after finishing a Stamp motif edit via Pad → Stamp. */
    restoreSavedAudioScratchpad() {
      if (this.activeWorkspace === "scratch" || !this.savedAudioScratchContext) return false;
      this.scratchContext = this.savedAudioScratchContext;
      this.savedAudioScratchContext = null;
      this.scratchStampMeta = this.scratchContext.stampMeta || null;
      this.scratchPeakAsset = null;
      this.syncScratchStampUI();
      this.drawScratchpad();
      return true;
    }
    syncScratchStampUI() {
      const hasScratch =
        this.activeWorkspace === "scratch" ? !!this.doc : !!this.scratchContext?.doc;
      const meta =
        this.activeWorkspace === "scratch"
          ? this.scratchStampMeta
          : this.scratchContext?.stampMeta || null;
      if (this.scratchModeLabel) {
        this.scratchModeLabel.textContent =
          this.activeWorkspace === "scratch"
            ? meta
              ? "Editing: Scratchpad · Stamp Motif"
              : "Editing: Scratchpad"
            : "Editing: Project";
      }
      if (this.scratchRoot)
        this.scratchRoot.setAttribute("data-stamp-mode", String(!!meta && hasScratch));
      if (this.scratchToStampBtn) {
        this.scratchToStampBtn.disabled = !hasScratch;
        this.scratchToStampBtn.dataset.ready = String(!!meta && hasScratch);
      }
      if (this.scratchFromStampBtn) {
        const hasStamp = !!(this.paint?.stamp || this.paint?.stampLib?.length);
        this.scratchFromStampBtn.disabled = !hasStamp && !this.paint;
      }
    }
    ensureScratchSelection() {
      if (this.activeWorkspace !== "scratch" || !this.doc) return false;
      if (this.doc.selection.start === this.doc.selection.end) {
        this.doc = core().setSelection(this.doc, 0, this.doc.frames);
        this.maskVertical = { top: 0, bottom: 1 };
        if (this.channel !== "all") this.setChannel("all", true);
        this.refresh(false);
        this.drawScratchpad();
        return true;
      }
      return false;
    }
    async pasteToScratchpad() {
      if (!clipboard?.frames) {
        const msg = "Copy a selection from the project first, then click Paste.";
        this.setStatus(msg);
        this.paint?.notice?.(msg, 3200);
        return false;
      }
      const existingDoc = this.activeWorkspace === "scratch" ? this.doc : this.scratchContext?.doc;
      const existingMeta =
        this.activeWorkspace === "scratch"
          ? this.scratchStampMeta
          : this.scratchContext?.stampMeta || null;
      const sel = existingDoc?.selection;
      /* A deliberate sub-range inside a normal Audio Scratchpad splices into that range;
     an empty pad, a loaded Stamp motif, or a full-pad paste with a different channel count / sample rate
     creates a clean Scratchpad doc in the clipboard's native Stereo/Mono format (never downmixing Stereo to Mono
     and never getting blocked by stale Stamp FX or strokes). */
      const isSubRange =
        !!existingDoc &&
        !existingMeta &&
        !!sel &&
        sel.end > sel.start &&
        (sel.start > 0 || sel.end < existingDoc.frames);
      const needsFreshDoc =
        !existingDoc ||
        !!existingMeta ||
        (!isSubRange &&
          (existingDoc.channels.length !== clipboard.channels.length ||
            existingDoc.sampleRate !== clipboard.sampleRate));
      if (needsFreshDoc) {
        const ok = this.loadScratchAudio(clipboard.channels, clipboard.sampleRate, {
          label: "Scratchpad",
          stampMeta: null,
          expandFocus: false
        });
        if (ok)
          this.setStatus(
            `Pasted ${clipboard.frames} frames (${clipboard.channels.length === 2 ? "Stereo" : "Mono"}) into independent Scratchpad PCM.`
          );
        return ok;
      }
      if (this.activeWorkspace !== "scratch" && !this.changeWorkspace("scratch")) return false;
      if (isSubRange && this.doc.channels.length === 1 && clipboard.channels.length === 2) {
        await this.runEdit("toStereo");
        if (this.doc.channels.length !== 2) return false;
      }
      await this.runEdit("replace");
      return true;
    }
    scratchAction(type) {
      if (this.activeWorkspace !== "scratch" && !this.changeWorkspace("scratch")) return;
      return this.runEdit(type);
    }
    copyFromScratchpad() {
      if (!this.scratchContext && this.activeWorkspace !== "scratch") {
        this.setStatus("Scratchpad is empty.");
        return;
      }
      if (this.activeWorkspace !== "scratch" && !this.changeWorkspace("scratch")) return;
      this.runEdit("copy");
      this.setStatus(
        "Scratchpad selection copied · click the upper waveform and Insert or Mix Paste."
      );
    }
    syncScratchCanvasSize() {
      const canvas = this.scratchCanvas;
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect?.();
      const rw = rect?.width || canvas.clientWidth || 0,
        rh = rect?.height || canvas.clientHeight || 0;
      if (!(rw >= 32 && rh >= 32)) return false;
      const tw = Math.max(64, Math.round(rw)),
        th = Math.max(64, Math.round(rh));
      if (canvas.width === tw && canvas.height === th) return false;
      canvas.width = tw;
      canvas.height = th;
      return true;
    }
    drawScratchpad() {
      const canvas = this.scratchCanvas;
      if (!canvas) return;
      const resized = this.syncScratchCanvasSize();
      const ctx = canvas.getContext("2d"),
        w = canvas.width,
        h = canvas.height;
      ctx.fillStyle = "#050a14";
      ctx.fillRect(0, 0, w, h);
      const d = this.activeWorkspace === "scratch" ? this.doc : this.scratchContext?.doc;
      this.scratchRoot?.setAttribute("data-has-audio", String(!!d));
      if (!d) {
        ctx.save?.();
        ctx.fillStyle = "#9ca3bb";
        ctx.font = "12px system-ui";
        ctx.textBaseline = "middle";
        const full = "Copy above → Paste here → edit → Copy → place above";
        const fullW =
          typeof ctx.measureText === "function" ? ctx.measureText(full).width : full.length * 6.8;
        if (fullW <= w - 24) {
          ctx.textAlign = "center";
          ctx.fillText(full, w / 2, Math.min(h / 2, Math.max(24, h * 0.45)));
        } else {
          ctx.textAlign = "center";
          const cy = Math.min(h / 2, Math.max(28, h * 0.45));
          ctx.fillText("Copy above → Paste here", w / 2, cy - 8);
          ctx.fillText("Edit → Copy → place above", w / 2, cy + 9);
        }
        ctx.restore?.();
        if (this.scratchInfo) this.scratchInfo.textContent = "Empty";
        if (resized) this.paint?.requestDraw?.();
        return;
      }
      // Draw through the already shared stereo waveform renderer's canonical asset contract.
      // Using {channels:...} silently rendered MONO and no waveform.
      // W29/P6: cache the *asset identity*, not the changing selection/document wrapper.
      // drawStereo's existing WeakMap key is an asset object. A new wrapper on each
      // pointer redraw invalidated it even when every PCM frame was identical.
      // Revision AND channel references guard against a revised source (including
      // reloaded sources with reused document IDs). Only one Scratchpad asset is held.
      const prior = this.scratchPeakAsset;
      const __mc = globalThis.__XenContracts;
      const nextDesc =
        __mc && typeof __mc.createMaterialDescriptor === "function"
          ? __mc.createMaterialDescriptor({
              id: d.id || "scratch",
              revision: d.revision,
              sampleRate: d.sampleRate,
              frames: d.frames,
              channels: d.channels
            })
          : null;
      const samePCM =
        nextDesc && prior?.descriptor && typeof __mc.isSameMaterialRevision === "function"
          ? __mc.isSameMaterialRevision(prior.descriptor, nextDesc)
          : prior &&
            prior.revision === d.revision &&
            prior.frames === d.frames &&
            prior.sampleRate === d.sampleRate &&
            prior.left === d.channels[0] &&
            prior.right === (d.channels[1] || null);
      if (!samePCM) {
        const asset = {
          channelCount: d.channels.length,
          leftSamples: d.channels[0],
          rightSamples: d.channels[1],
          monoSamples: d.channels[0],
          sampleRate: d.sampleRate
        };
        this.scratchPeakAsset = {
          revision: d.revision,
          frames: d.frames,
          sampleRate: d.sampleRate,
          left: d.channels[0],
          right: d.channels[1] || null,
          descriptor: nextDesc,
          asset
        };
      }
      drawStereo(
        ctx,
        this.scratchPeakAsset.asset,
        { startSec: 0, durationSec: d.frames / Math.max(1, d.sampleRate) },
        w,
        h,
        1,
        this
      );
      const range = d.selection,
        from = Math.max(0, Math.min(w, (range.start / Math.max(1, d.frames)) * w)),
        to = Math.max(0, Math.min(w, (range.end / Math.max(1, d.frames)) * w));
      const vertical = (this.activeWorkspace === "scratch"
        ? this.maskVertical
        : this.scratchContext?.maskVertical) || { top: 0, bottom: 1 };
      const top = vertical.top * h,
        height = (vertical.bottom - vertical.top) * h;
      if (range.end > range.start) {
        ctx.fillStyle = "rgba(170,104,237,.26)";
        ctx.fillRect(from, top, Math.max(1, to - from), height);
        ctx.strokeStyle = "#be9ffa";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(from + 0.5, top + 0.5, Math.max(1, to - from - 1), Math.max(1, height - 1));
      }
      this.scratchInfo &&
        (this.scratchInfo.textContent = `${(d.frames / d.sampleRate).toFixed(3)} s · ${d.channels.length === 2 ? "Stereo" : "Mono"} · ${d.frames} frames`);
      if (resized) this.paint?.requestDraw?.();
    }
    onScratchPointerMove(event) {
      if (this.activeWorkspace !== "scratch" || !this.doc) {
        this.scratchCanvas.style.cursor = "pointer";
        return;
      }
      if (this.paint?.painting?.()) {
        this.scratchCanvas.style.cursor = "";
        return;
      }
      const gesture = this.selectionPointerRegion(
        event,
        this.scratchCanvas,
        this.doc,
        this.maskVertical,
        { start: 0, end: this.doc.frames }
      );
      this.scratchCanvas.style.cursor =
        gesture === "move"
          ? "grab"
          : gesture === "resize-left" || gesture === "resize-right"
            ? "ew-resize"
            : "crosshair";
    }
    beginScratchPointer(event) {
      if (event.button !== 0 || (!this.scratchContext && this.activeWorkspace !== "scratch"))
        return;
      if (!this.changeWorkspace("scratch")) return;
      if (this.paint?.pointerDown?.(event)) return;
      event.preventDefault();
      event.stopPropagation();
      this.cancelEditGesture?.();
      const canvas = this.scratchCanvas,
        rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const full = { start: 0, end: this.doc.frames },
        at = (e) => Math.round(clamp((e.clientX - rect.left) / rect.width, 0, 1) * this.doc.frames);
      const mode = this.selectionPointerRegion(event, canvas, this.doc, this.maskVertical, full);
      if (mode === "select" && this.doc.channels.length === 2) {
        const y = event.clientY - rect.top,
          requested = y < rect.height * 0.25 ? "L" : y > rect.height * 0.75 ? "R" : "all";
        if (this.channel !== requested) this.setChannel(requested);
      }
      const origin = at(event),
        prior = { ...this.doc.selection },
        vertical = { ...this.maskVertical },
        priorChannel = this.channel,
        id = event.pointerId;
      this.invalidate();
      // Keep selection state synchronous. refresh() already paints the entire scratch canvas.
      let frame = null;
      const redraw = () => {
        frame = null;
        this.refresh(false);
      };
      const move = (e) => {
        if (e.pointerId !== id) return;
        e.stopPropagation();
        if (mode === "move") {
          const span = prior.end - prior.start,
            shifted = clamp(prior.start + at(e) - origin, 0, this.doc.frames - span);
          this.doc = core().setSelection(this.doc, shifted, shifted + span);
        } else if (mode === "resize-left")
          this.doc = core().setSelection(this.doc, at(e), prior.end);
        else if (mode === "resize-right")
          this.doc = core().setSelection(this.doc, prior.start, at(e));
        else this.doc = core().setSelection(this.doc, origin, at(e));
        if (frame === null) frame = root.requestAnimationFrame(redraw);
      };
      const clear = () => {
        if (frame !== null) {
          root.cancelAnimationFrame(frame);
          frame = null;
        }
        this.cancelEditGesture = null;
        root.removeEventListener("pointermove", move, true);
        root.removeEventListener("pointerup", finish, true);
        root.removeEventListener("pointercancel", cancel, true);
        root.removeEventListener("blur", cancel, true);
      };
      const finish = (e) => {
        if (e?.pointerId != null && e.pointerId !== id) return;
        move(e);
        clear();
        redraw();
      };
      const cancel = (e) => {
        if (e?.pointerId != null && e.pointerId !== id) return;
        clear();
        this.doc = core().setSelection(this.doc, prior.start, prior.end);
        this.maskVertical = vertical;
        if (this.channel !== priorChannel) this.setChannel(priorChannel, true);
        redraw();
      };
      this.cancelEditGesture = cancel;
      root.addEventListener("pointermove", move, true);
      root.addEventListener("pointerup", finish, true);
      root.addEventListener("pointercancel", cancel, true);
      root.addEventListener("blur", cancel, true);
    }
    setChannel(channel, preserveMask = false) {
      if (this.doc?.channels.length < 2 && channel !== "all") return;
      if (channel !== this.channel) {
        this.lastResult = null;
        this.abort("choice");
      }
      this.channel = channel;
      this.syncFxTargetsToSelection();
      if (!preserveMask)
        this.maskVertical =
          channel === "L"
            ? { top: 0, bottom: 0.5 }
            : channel === "R"
              ? { top: 0.5, bottom: 1 }
              : { top: 0, bottom: 1 };
      this.channelModes
        ?.querySelectorAll("[data-xwe-channel-mode]")
        .forEach((button) =>
          button.setAttribute("aria-pressed", String(button.dataset.xweChannelMode === channel))
        );
      this.syncMixPaneTarget();
      this.options.onViewChange?.();
      this.setStatus(
        channel === "all"
          ? "L+R linked · both channels selected."
          : `Channel ${channel} · editing the ${channel === "L" ? "upper" : "lower"} waveform.`
      );
    }
    goldenMoveArmedStatus() {
      if (this.goldenMoveMode === "insert-left")
        return "Golden Move armed (↓ Insert · left edge) · drag the top border or Taktometer to insert at the pulsing left border; double-click again to cancel.";
      if (this.goldenMoveMode === "insert-right")
        return "Golden Move armed (Insert ↓ · right edge) · drag the top border or Taktometer to insert at the pulsing right border; double-click again to cancel.";
      return "Golden Move armed (Mix Paste) · drag the top border or Taktometer to move and mix original PCM; double-click again to cancel.";
    }
    hideGoldenInsertEdge() {
      if (this.goldenInsertEdgeEl && this.goldenInsertEdgeEl.style.display !== "none")
        this.goldenInsertEdgeEl.style.display = "none";
    }
    syncGoldenInsertEdge(visible, ratio, topRatio, heightRatio, blocked = false) {
      const canvas = this.options.detailCanvas;
      if (
        !visible ||
        !this.overlay ||
        !this.goldenMoveArmed ||
        this.goldenMoveMode === "mix" ||
        this.activeWorkspace === "scratch" ||
        !canvas?.parentElement
      ) {
        this.hideGoldenInsertEdge();
        return;
      }
      const parent = canvas.parentElement;
      let el = this.goldenInsertEdgeEl;
      if (!el || !el.isConnected) {
        el = this.goldenInsertEdgeEl = $("div", {
          class: "xwe-golden-insert-edge",
          "aria-hidden": "true"
        });
        parent.classList.add("xwe-playhead-owner");
        parent.append(el);
      }
      const c = canvas.getBoundingClientRect(),
        p = parent.getBoundingClientRect();
      if (!c.width || !c.height) {
        this.hideGoldenInsertEdge();
        return;
      }
      const px = c.left - p.left + parent.scrollLeft + c.width * clamp(ratio, 0, 1);
      const py = c.top - p.top + parent.scrollTop + c.height * clamp(topRatio, 0, 1);
      const ph = Math.max(4, c.height * clamp(heightRatio, 0, 1));
      el.style.left = px + "px";
      el.style.top = py + "px";
      el.style.height = ph + "px";
      el.dataset.side = this.goldenMoveMode === "insert-right" ? "right" : "left";
      el.dataset.blocked = String(!!blocked);
      if (el.style.display !== "block") el.style.display = "block";
    }
    /* WAVE-SPEC: Wave / Spectrum and the colour profile of the current view; every open editor follows */
    get specProgress() {
      return this._specProgress || (this._specProgress = () => this.requestSpecRedraw());
    }
    requestSpecRedraw() {
      if (this.specRedrawTimer) return;
      this.specRedrawTimer = root.setTimeout(() => {
        this.specRedrawTimer = 0;
        if (viewPrefs.mode !== "spectral" || !this.enabled) return;
        this.options.onViewChange?.();
        this.drawScratchpad();
      }, 50);
    }
    setViewMode(mode) {
      if (mode !== "wave" && mode !== "spectral") return;
      viewPrefs.mode = mode;
      applyViewPrefs();
      this.setStatus(
        mode === "spectral"
          ? "Spectrum view · frequency over time (log, 30 Hz – 20 kHz), brightness = level · overtones run as horizontal lines."
          : "Wave view · amplitude over time."
      );
    }
    setViewProfile(id) {
      const api = spectralApi(),
        table = viewPrefs.mode === "spectral" ? api?.SPECTRAL_PROFILES : api?.WAVE_PROFILES;
      if (!table?.[id]) return;
      viewPrefs[viewPrefs.mode === "spectral" ? "spectral" : "wave"] = id;
      applyViewPrefs();
    }
    syncViewUI() {
      this.paint?.sync();
      const g = this.viewGroup;
      if (!g) return;
      const api = spectralApi(),
        spectral = viewPrefs.mode === "spectral";
      g.dataset.mode = viewPrefs.mode;
      g.querySelectorAll("[data-xwe-view-mode]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.xweViewMode === viewPrefs.mode))
      );
      const sel = this.viewProfileSelect;
      if (!sel) return;
      const table = (spectral ? api?.SPECTRAL_PROFILES : api?.WAVE_PROFILES) || {},
        current = spectral ? viewPrefs.spectral : viewPrefs.wave,
        ids = Object.keys(table);
      if (sel.dataset.table !== viewPrefs.mode) {
        sel.replaceChildren(...ids.map((id) => $("option", { value: id }, table[id].label)));
        sel.dataset.table = viewPrefs.mode;
      }
      sel.value = table[current] ? current : ids[0] || "";
      sel.title = spectral
        ? "Colour profile of the Spectrum view"
        : "Colour profile of the Wave view";
      const p = waveProfile(),
        strip = spectral
          ? api?.gradientCss(current)
          : `linear-gradient(90deg,${p.L} 0 50%,${p.R} 50% 100%)`;
      sel.style.setProperty("--xwe-profile-strip", strip || "none");
    }
    syncGoldenMoveUI() {
      if (this.goldenMoveGroup) {
        this.goldenMoveGroup.setAttribute("data-armed", String(!!this.goldenMoveArmed));
        this.goldenMoveGroup
          .querySelectorAll("[data-xwe-golden-move-mode]")
          .forEach((btn) =>
            btn.setAttribute(
              "aria-pressed",
              String(btn.dataset.xweGoldenMoveMode === this.goldenMoveMode)
            )
          );
        const armBtn = this.goldenMoveGroup.querySelector("[data-xwe-golden-move-arm]");
        if (armBtn) armBtn.setAttribute("aria-pressed", String(!!this.goldenMoveArmed));
      }
      if (
        !this.overlay ||
        !this.goldenMoveArmed ||
        this.goldenMoveMode === "mix" ||
        this.activeWorkspace === "scratch"
      )
        this.hideGoldenInsertEdge();
    }
    setGoldenMoveMode(mode) {
      if (!["mix", "insert-left", "insert-right"].includes(mode)) return;
      this.goldenMoveMode = mode;
      if (viewPrefs.goldenMoveMode !== mode) {
        viewPrefs.goldenMoveMode = mode;
        saveViewPrefs();
      }
      this.syncGoldenMoveUI();
      if (this.goldenMoveArmed) {
        this.setStatus(this.goldenMoveArmedStatus());
      } else {
        const label =
          mode === "insert-left"
            ? "↓ Insert (left border)"
            : mode === "insert-right"
              ? "Insert ↓ (right border)"
              : "Mix Paste";
        this.setStatus(
          `Golden Move mode: ${label} · double-click the purple mask top border or click Golden Move to arm.`
        );
      }
      this.options.onViewChange?.();
    }
    toggleGoldenMoveFromButton() {
      if (!this.overlay || !this.doc || this.activeWorkspace !== "project") return;
      if (!this.goldenMoveArmed && this.doc.selection.end <= this.doc.selection.start) {
        this.setStatus("Select a time range first to arm Golden Move.");
        return;
      }
      if (!this.goldenMoveArmed && this.nodes.length) {
        this.warnUnappliedFx("Golden Move");
        return;
      }
      this.goldenMoveArmed = !this.goldenMoveArmed;
      this.goldenGesture = null;
      this.syncGoldenMoveUI();
      this.setStatus(
        this.goldenMoveArmed
          ? this.goldenMoveArmedStatus()
          : "Golden Move cancelled · purple selection moves normally."
      );
      this.options.onViewChange?.();
    }
    toggleGoldenMove(event, forcedMove = false) {
      if (!this.overlay || event.button !== 0 || !this.doc || this.activeWorkspace !== "project")
        return;
      if (forcedMove) {
        if (this.doc.selection.end <= this.doc.selection.start) return;
      } else if (this.selectionPointerRegion(event) !== "move") return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (!this.goldenMoveArmed && this.nodes.length) {
        this.warnUnappliedFx("Golden Move");
        return;
      }
      this.goldenMoveArmed = !this.goldenMoveArmed;
      this.goldenGesture = null;
      this.syncGoldenMoveUI();
      this.setStatus(
        this.goldenMoveArmed
          ? this.goldenMoveArmedStatus()
          : "Golden Move cancelled · purple selection moves normally."
      );
      this.options.onViewChange?.();
    }
    /* GOLDEN-FX-01: Insert = block jumps into the torn-open gap, pushes the rest aside and is welded in; Mix Paste = block glows, hovers and is baked in additively. Purely visual. */
    playGoldenFx(mode, sourceRange, destination, channel, targetChannel) {
      const fx = root.__XenWaveGoldenFx,
        snapshot = this.goldenSnapshot,
        view = this.goldenSnapshotView;
      this.goldenSnapshot = null;
      this.goldenSnapshotView = null;
      if (!fx || !snapshot || !view || !this.doc || !this.overlay) return false;
      const sr = this.doc.sampleRate,
        stereo = this.doc.channels.length === 2;
      const lane = (c) =>
        !stereo || c === "all"
          ? { top: 0, bottom: 1 }
          : c === "R"
            ? { top: 0.5, bottom: 1 }
            : { top: 0, bottom: 0.5 };
      try {
        return fx.play({
          canvas: this.options.detailCanvas,
          snapshot,
          view,
          mode,
          stereo,
          sourceStartSec: sourceRange.start / sr,
          sourceEndSec: sourceRange.end / sr,
          destinationSec: destination / sr,
          laneFrom: lane(channel),
          laneTo: lane(targetChannel)
        });
      } catch (error) {
        console.warn("[Wave Editor W01] Golden FX failed:", error);
        return false;
      }
    }
    async applyGoldenMove(
      sourceRange,
      destination,
      channel,
      targetChannel = channel,
      mode = this.goldenMoveMode
    ) {
      if (!this.doc || !this.goldenMoveArmed || this.activeWorkspace !== "project") return false;
      if (this.warnUnappliedFx("Golden Move")) return false;
      if (!(await this.commitPendingSpectral("Golden Move"))) return false;
      if (mode === "insert-left" || mode === "insert-right") {
        if (destination > sourceRange.start && destination < sourceRange.end) {
          this.setStatus(
            "Golden Move Insert: insertion edge is inside the source range — drag past the edge or switch ↓ Insert / Insert ↓."
          );
          return false;
        }
        if (destination === sourceRange.start || destination === sourceRange.end) return false;
        try {
          const next = core().edit(this.doc, {
            type: "moveInsert",
            range: sourceRange,
            position: destination,
            channels: channel
          });
          if (next === this.doc) return false;
          await this.publish(
            next,
            mode === "insert-left" ? "Golden Move · ↓ Insert" : "Golden Move · Insert ↓"
          );
          this.playGoldenFx("insert", sourceRange, destination, channel, channel);
          return true;
        } catch (error) {
          this.setStatus(error.message || String(error));
          return false;
        }
      }
      if (destination === sourceRange.start && targetChannel === channel) return false;
      try {
        const next = core().edit(this.doc, {
          type: "moveMix",
          range: sourceRange,
          position: destination,
          channels: channel,
          targetChannels: targetChannel
        });
        if (next === this.doc) return false;
        await this.publish(next, "Golden Move & Mix");
        if (targetChannel !== channel && this.channel !== targetChannel)
          this.setChannel(targetChannel);
        this.playGoldenFx("mix", sourceRange, destination, channel, targetChannel);
        return true;
      } catch (error) {
        this.setStatus(error.message || String(error));
        return false;
      }
    }
    beginEditPointer(event, forcedMode = null, surfaceCanvas = null) {
      if (!this.overlay || event.button !== 0 || !this.doc) return;
      const wasScratch = this.activeWorkspace === "scratch" || !!this._justLeftScratch;
      this._justLeftScratch = false;
      if (this.activeWorkspace === "scratch") this.changeWorkspace("project");
      if (!forcedMode && !surfaceCanvas && this.paint?.painting?.()) {
        if (wasScratch) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        if (this.paint?.pointerDown(event))
          return; /* SPECTRAL-PAINT-01: a paint tool owns the Loop-Mask surface (the mask handles stay with the mask) */
      }
      const target = surfaceCanvas || this.options.detailCanvas,
        rect = target?.getBoundingClientRect();
      if (!rect?.width) return;
      const verticalRect = this.options.detailCanvas?.getBoundingClientRect() || rect;
      // While the Wave Editor is expanded, the existing lower waveform is the edit surface.
      // Closed editor: keep the original P10 donor resize / nested selection gestures.
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      this.cancelEditGesture?.();
      root.__XenWaveGoldenFx?.stop();
      const rate = this.doc.sampleRate,
        view = this.doc.viewport;
      const at = (e) =>
        clamp(
          Math.round(
            view.start + clamp((e.clientX - rect.left) / rect.width, 0, 1) * (view.end - view.start)
          ),
          0,
          this.doc.frames
        );
      const prior = { ...this.doc.selection };
      const localY = event.clientY - rect.top;
      const stereo = this.doc.channels.length === 2,
        half = rect.height / 2;
      const laneTop = stereo && this.channel === "R" ? half : 0;
      const laneBottom = stereo && this.channel !== "all" ? laneTop + half : rect.height;
      const viewSpan = Math.max(1, view.end - view.start);
      const px = event.clientX;
      const hasRange = prior.start < prior.end;
      // Same region classifier drives cursor feedback and actual pointer gesture.
      const mode = forcedMode || this.selectionPointerRegion(event);
      // The two native stereo zero-lines are at height/4 and 3*height/4.
      // A fresh range/caret begins in L (above first line), L+R (between
      // lines), or R (below second line), regardless of the previous mode.
      // Edge resize and upper-border move retain their existing lane owner.
      if (mode === "select" && stereo) {
        const requested =
          localY < rect.height * 0.25 ? "L" : localY > rect.height * 0.75 ? "R" : "all";
        if (requested !== this.channel) this.setChannel(requested);
      }
      if (mode !== "move" && this.goldenMoveArmed) {
        this.goldenMoveArmed = false;
        this.goldenGesture = null;
        this.syncGoldenMoveUI();
        this.options.onViewChange?.();
      }
      const golden = mode === "move" && this.goldenMoveArmed;
      const gesture = {
        start: at(event),
        clientX: event.clientX,
        clientY: event.clientY,
        prior,
        vertical: { ...this.maskVertical },
        priorChannel: this.channel,
        pointerId: event.pointerId,
        active: false,
        mode,
        golden
      };
      if (golden) {
        if (this.nodes.length) {
          this.warnUnappliedFx("Golden Move");
          return;
        }
        this.goldenGesture = {
          sourceStart: prior.start,
          sourceEnd: prior.end,
          channels: this.doc.channels,
          src: this.channel,
          dest: this.channel
        };
        /* GOLDEN-FX-01: the waveform as it looks BEFORE the move; the animation after release cuts it apart */
        this.goldenSnapshot = root.__XenWaveGoldenFx?.capture(this.options.detailCanvas) || null;
        this.goldenSnapshotView = this.lastDetailView ? { ...this.lastDetailView } : null;
      }
      // GM02: a single-channel Golden Move retargets by vertical drag, like a fresh mask does:
      // the mask centre above 3/8 = L, 3/8..5/8 = L+R, below 5/8 = R (starting from its own lane).
      const retarget =
        golden &&
        this.goldenMoveMode === "mix" &&
        stereo &&
        this.channel !== "all" &&
        this.goldenGesture;
      this.selectionGestureActive = true;
      root.__XenRuntimeHygiene?.focusArbitrator?.acquirePointer?.(
        "wave-editor-edit",
        gesture.pointerId
      );
      let maskUndoPushed = false;
      const ensureMaskUndo = () => {
        if (maskUndoPushed) return;
        maskUndoPushed = true;
        this.options.onMaskGestureStart?.();
      }; /* UNDO-MASK-01: push lazily when the mask actually changes (never on a bare Taktometer click-to-play) */
      if (golden) ensureMaskUndo();
      /* BAR-METER-LIVE: the Taktometer (and the donor selection) follow the mask WHILE it is dragged, once per frame, as in the import view; before, they jumped at release. A Golden Move keeps its own commit at release. */
      let liveFrame = null,
        lastCountKey;
      /* SNAP-ALL-01: the purple mask snaps here exactly as in the closed (import) view: the host's snapMask (Bar / Beat / Segment / Off of the
     song-parts strip, Taktometer count) is the one owner. */
      /* GOLDEN-SNAP-01: a Golden Move also lands on the snap (its target start); it keeps its length and never counts the Taktometer. */
      const snapHook = typeof this.options.snapMask === "function" ? this.options.snapMask : null;
      const snapDrag = {
        mode:
          mode === "move"
            ? "move"
            : mode === "resize-left"
              ? "resize-start"
              : mode === "resize-right"
                ? "resize-end"
                : "new",
        anchorTime: gesture.start / rate,
        originalMask: {
          startSec: prior.start / rate,
          durationSec: Math.max(0, prior.end - prior.start) / rate
        },
        state: {}
      };
      /* SAME-MASK-01: with the host's maskRange the mask is computed by the import view's own gesture code ($_ + the one snap), from the pointer time */
      const rangeHook =
        typeof this.options.maskRange === "function" ? this.options.maskRange : null;
      Object.assign(snapDrag, {
        startSec: snapDrag.mode === "new" ? gesture.start / rate : snapDrag.originalMask.startSec,
        durationSec: snapDrag.mode === "new" ? 0 : snapDrag.originalMask.durationSec
      });
      const hostSel = (frame) => {
        let r = null;
        try {
          r = rangeHook(frame / rate, snapDrag);
        } catch (error) {
          console.warn("[Wave Editor W01] mask range failed:", error);
        }
        if (!r || !(r.durationSec > 0)) return null;
        const s0 = clamp(Math.round(r.startSec * rate), 0, this.doc.frames),
          e0 = clamp(Math.round((r.startSec + r.durationSec) * rate), 0, this.doc.frames);
        return e0 > s0 ? [s0, e0] : null;
      };
      const snapSel = (a, b) => {
        const lo = Math.min(a, b),
          hi = Math.max(a, b);
        if (!snapHook || hi <= lo) return [lo, hi];
        let r = null;
        try {
          r = snapHook({ startSec: lo / rate, durationSec: (hi - lo) / rate }, snapDrag);
        } catch (error) {
          console.warn("[Wave Editor W01] snap failed:", error);
        }
        if (!r || !(r.durationSec > 0)) return [lo, hi];
        const s0 = clamp(Math.round(r.startSec * rate), 0, this.doc.frames),
          e0 = clamp(Math.round((r.startSec + r.durationSec) * rate), 0, this.doc.frames);
        return e0 > s0 ? [s0, e0] : [lo, hi];
      };
      const cancelFrame = () => {
        if (liveFrame !== null) root.cancelAnimationFrame(liveFrame);
        liveFrame = null;
      };
      const drawLiveSelection = () => {
        this.refresh(false, false);
        if (golden) this.options.onViewChange?.();
        else this.applySelection();
      };
      const move = (e) => {
        if (e.pointerId !== gesture.pointerId) return;
        e.stopPropagation();
        if (
          !gesture.active &&
          Math.max(Math.abs(e.clientX - gesture.clientX), Math.abs(e.clientY - gesture.clientY)) < 4
        )
          return;
        if (!gesture.active) {
          ensureMaskUndo();
          this.invalidate();
        }
        gesture.active = true;
        if (gesture.mode === "move") {
          const span = gesture.prior.end - gesture.prior.start;
          const shifted = clamp(
            gesture.prior.start + at(e) - gesture.start,
            0,
            this.doc.frames - span
          );
          const [ms, me] = (rangeHook && hostSel(at(e))) || snapSel(shifted, shifted + span);
          this.doc = core().setSelection(this.doc, ms, me);
          if (retarget) {
            const centre =
              (gesture.priorChannel === "L" ? 0.25 : 0.75) +
              (e.clientY - gesture.clientY) / Math.max(1, verticalRect.height);
            const dest = centre < 0.375 ? "L" : centre > 0.625 ? "R" : "all";
            this.goldenGesture.dest = dest;
            this.maskVertical =
              dest === "L"
                ? { top: 0, bottom: 0.5 }
                : dest === "R"
                  ? { top: 0.5, bottom: 1 }
                  : { top: 0, bottom: 1 };
          }
        } else {
          const [a, b] =
            gesture.mode === "resize-left"
              ? [at(e), gesture.prior.end]
              : gesture.mode === "resize-right"
                ? [gesture.prior.start, at(e)]
                : [gesture.start, at(e)];
          const [ss, se] = (rangeHook && hostSel(at(e))) || snapSel(a, b);
          this.doc = core().setSelection(this.doc, ss, se);
        }
        /* COUNT-STEADY-01: when the snap just changed the Taktometer count (meta patch sent synchronously by the host's snap), the mask must
      reach the host in the SAME task – one render shows new count + new length. Before, the mask followed one frame later and the
      Taktometer painted the new count over the old length: the bar numbers jittered while dragging (the import view sends both at once). */
        const key = snapDrag.state?.countKey;
        if (!golden && key !== lastCountKey) {
          lastCountKey = key;
          cancelFrame();
          drawLiveSelection();
        } else if (liveFrame === null) {
          liveFrame = root.requestAnimationFrame(() => {
            liveFrame = null;
            drawLiveSelection();
          });
        }
      };
      const clear = () => {
        cancelFrame();
        root.removeEventListener("pointermove", move, true);
        root.removeEventListener("pointerup", up, true);
        root.removeEventListener("pointercancel", cancel, true);
        root.removeEventListener("lostpointercapture", cancel, true);
        root.removeEventListener("blur", cancel, true);
        this.cancelEditGesture = null;
        this.selectionGestureActive = false;
        root.__XenRuntimeHygiene?.focusArbitrator?.releasePointer?.("wave-editor-edit");
      };
      const up = (e) => {
        if (e.pointerId !== gesture.pointerId) return;
        e.stopPropagation();
        const redrawPending = liveFrame !== null;
        clear();
        if (
          (gesture.active || gesture.golden) &&
          surfaceCanvas &&
          surfaceCanvas !== this.options.detailCanvas
        ) {
          surfaceCanvas.dataset.xweSuppressClick = "1";
          root.setTimeout(() => {
            if (surfaceCanvas.dataset.xweSuppressClick === "1")
              delete surfaceCanvas.dataset.xweSuppressClick;
          }, 300);
        }
        if (gesture.golden) {
          const gMode = this.goldenMoveMode || "mix";
          const destination =
            gMode === "insert-right" ? this.doc.selection.end : this.doc.selection.start;
          const dest =
            gMode === "mix"
              ? this.goldenGesture?.dest || gesture.priorChannel
              : gesture.priorChannel;
          this.doc = core().setSelection(this.doc, gesture.prior.start, gesture.prior.end);
          this.goldenGesture = null;
          this.maskVertical = gesture.vertical;
          this.refresh(false);
          this.options.onViewChange?.();
          const moved =
            gMode === "insert-right"
              ? destination !== gesture.prior.end
              : destination !== gesture.prior.start || dest !== gesture.priorChannel;
          if (gesture.active && moved)
            void this.applyGoldenMove(
              gesture.prior,
              destination,
              gesture.priorChannel,
              dest,
              gMode
            );
          return;
        }
        if (gesture.active) {
          if (redrawPending) this.refresh(false, false);
          this.applySelection();
          try {
            this.options.onMaskGestureEnd?.(snapDrag.mode);
          } catch {}
        } else if (gesture.mode === "select") {
          ensureMaskUndo();
          this.setCursor(gesture.start);
        } else if (!surfaceCanvas || surfaceCanvas === this.options.detailCanvas) {
          this.refresh(false);
          this.options.onViewChange?.();
        }
      };
      const cancel = (e) => {
        if (e?.pointerId != null && e.pointerId !== gesture.pointerId) return;
        clear();
        if (snapHook)
          try {
            this.options.snapMaskCancel?.(snapDrag);
          } catch {}
        this.goldenGesture = null;
        this.goldenSnapshot = null;
        this.doc = core().setSelection(this.doc, gesture.prior.start, gesture.prior.end);
        this.maskVertical = gesture.vertical;
        if (this.channel !== gesture.priorChannel) this.setChannel(gesture.priorChannel, true);
        this.refresh(false);
        this.options.onViewChange?.();
      };
      this.cancelEditGesture = cancel;
      root.addEventListener("pointermove", move, true);
      root.addEventListener("pointerup", up, true);
      root.addEventListener("pointercancel", cancel, true);
      root.addEventListener("lostpointercapture", cancel, true);
      root.addEventListener("blur", cancel, true);
    }

    cachedCanvasRect(canvas) {
      if (!canvas) return null;
      if (typeof globalThis.__xenGetCachedRect === "function")
        return globalThis.__xenGetCachedRect(canvas);
      const now = performance.now(),
        cache = this._rectCache || (this._rectCache = new WeakMap()),
        hit = cache.get(canvas);
      if (hit && hit.rect && hit.rect.width > 0 && hit.rect.height > 0 && now - hit.at < 200)
        return hit.rect;
      const rect = canvas.getBoundingClientRect();
      cache.set(canvas, { rect, at: now });
      return rect;
    }
    // The visible L/R letters painted by drawStereo are the sole channel controls.
    // Never create a duplicate toolbar control, square badge, or a second pointer overlay.
    waveformChannelHit(event) {
      if (!this.overlay || this.doc.channels.length !== 2 || this.paint?._spaceHeld) return null;
      const canvas = event.currentTarget,
        rect = this.cachedCanvasRect(canvas);
      if (!rect || !rect.width || !rect.height) return null;
      const x = event.clientX - rect.left,
        y = event.clientY - rect.top,
        half = rect.height / 2,
        band = Math.min(25, Math.max(12, half - 1));
      const ch = y < band ? "L" : y >= half && y < half + band ? "R" : null;
      if (x < 18 || x > 48 || !ch) return null;
      // The blue viewport's left/right resize handles ALWAYS win over channel labels.
      if (canvas === this.options.overviewCanvas) {
        const view = this.doc.viewport,
          scale = rect.width / Math.max(1, this.doc.frames);
        if ([view.start, view.end].some((frame) => Math.abs(x - frame * scale) < 12)) return null;
      } else {
        const view = this.doc.viewport,
          span = Math.max(1, view.end - view.start);
        if (
          [this.doc.selection.start, this.doc.selection.end].some(
            (frame) => Math.abs(x - ((frame - view.start) / span) * rect.width) < 10
          )
        )
          return null;
      }
      return ch;
    }
    handleChannelPointerDown(event) {
      if (event.button !== 0) return;
      if (this.activeWorkspace === "scratch") {
        this._justLeftScratch = true;
        this.changeWorkspace("project");
      }
      const ch = this.waveformChannelHit(event);
      if (!ch) return;
      this._justLeftScratch = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      event.stopPropagation();
      this.setChannel(ch);
    }
    applySavedDetailHeight(redraw = false) {
      const h = viewPrefs.detailHeight,
        canvas = this.options?.detailCanvas;
      if (!canvas || !(h >= 124 && h <= 900)) return;
      const pxCss = Math.round(clamp(h, 124, 900));
      if (canvas.style.height !== pxCss + "px") canvas.style.height = pxCss + "px";
      const syncBitmap = () => {
        if (!canvas.isConnected) return;
        const r = canvas.getBoundingClientRect();
        if (!(r.width > 10)) return;
        const pixels = Math.max(124, Math.round((pxCss * canvas.width) / Math.max(1, r.width)));
        if (canvas.height !== pixels) {
          canvas.height = pixels;
          this.options.onViewChange?.();
          this.paint?.requestDraw?.();
        } else if (redraw) {
          this.options.onViewChange?.();
          this.paint?.requestDraw?.();
        }
      };
      syncBitmap();
      if (!(canvas.getBoundingClientRect().width > 10)) root.requestAnimationFrame(syncBitmap);
    }
    attachLoopMaskResize() {
      const canvas = this.options.detailCanvas;
      canvas.dataset.xweWorkspaceResize = "true";
      this.applySavedDetailHeight(false);
      this.detailResizeMove = (e) => {
        const g = this.paint?._ovGeo,
          now = performance.now();
        let r = g && g.canvas === canvas && g.rect?.width && now - g.at < 15000 ? g.rect : null;
        if (!r) {
          const c = this._detailRectCache;
          if (c && now - c.at < 1000) r = c.rect;
          else {
            r = canvas.getBoundingClientRect();
            this._detailRectCache = { at: now, rect: r };
          }
        }
        const near = String(
          !this.paint?._spaceHeld && e.clientY >= r.bottom - 11 && e.clientY <= r.bottom + 3
        );
        if (canvas.dataset.xweWorkspaceEdge !== near) {
          canvas.dataset.xweWorkspaceEdge = near;
          this.paint?.syncMorphStarCursor?.();
          if (this.paint?.updateCursorImmediate) this.paint.updateCursorImmediate();
          else this.paint?.requestDraw?.();
        }
      };
      this.detailResizeDown = (e) => {
        if (e.button !== 0 || this.paint?._spaceHeld) return;
        const r = canvas.getBoundingClientRect();
        if (e.clientY < r.bottom - 11 || e.clientY > r.bottom + 3) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const initial = canvas.getBoundingClientRect().height,
          top = e.clientY,
          id = e.pointerId;
        let scheduled = 0,
          pending = Math.round(initial);
        const queueHeight = (y) => {
          pending = Math.round(clamp(initial + (y - top), 124, 900));
          if (scheduled) return;
          scheduled = root.requestAnimationFrame(() => {
            scheduled = 0;
            canvas.style.height = pending + "px";
          });
        };
        const finish = (y) => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          pending = Math.round(clamp(initial + (y - top), 124, 900));
          canvas.style.height = pending + "px";
          this._detailRectCache = null;
          this.loopClockGeo = null;
          if (this.paint) this.paint._ovGeo = null;
          viewPrefs.detailHeight = pending;
          saveViewPrefs();
          // Reallocate the bitmap ONCE at pointer release. Doing this on every
          // pointermove cleared the waveform each time and caused visible flashes.
          const pixels = Math.max(124, Math.round((pending * canvas.width) / Math.max(1, r.width)));
          if (canvas.height !== pixels) canvas.height = pixels;
          this.options.onViewChange?.();
          this.paint?.requestDraw?.();
          for (const other of liveEditors) {
            if (other !== this) other.applySavedDetailHeight(true);
          }
        };
        const move = (ev) => {
          if (ev.pointerId === id) queueHeight(ev.clientY);
        };
        const up = (ev) => {
          if (ev.pointerId !== id) return;
          finish(ev.clientY);
          clean();
        };
        const cancel = () => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          this._detailRectCache = null;
          this.loopClockGeo = null;
          if (this.paint) this.paint._ovGeo = null;
          this.applySavedDetailHeight(true);
          clean();
        };
        const clean = () => {
          root.removeEventListener("pointermove", move, true);
          root.removeEventListener("pointerup", up, true);
          root.removeEventListener("pointercancel", cancel, true);
        };
        root.addEventListener("pointermove", move, true);
        root.addEventListener("pointerup", up, true);
        root.addEventListener("pointercancel", cancel, true);
      };
      canvas.addEventListener("pointermove", this.detailResizeMove, true);
      canvas.addEventListener("pointerdown", this.detailResizeDown, true);
    }
    overviewHeightBounds(canvas = this.options?.overviewCanvas) {
      const r = canvas?.getBoundingClientRect?.();
      const baseW = canvas?.width || 1200;
      const defaultH = r && r.width > 10 ? Math.max(48, Math.round(r.width * (102 / baseW))) : 102;
      const minH = Math.max(24, Math.round(defaultH / 3));
      return { defaultH, minH, maxH: defaultH, rect: r };
    }
    applySavedOverviewHeight(redraw = false) {
      const canvas = this.options?.overviewCanvas;
      if (!canvas) return;
      const sc = viewPrefs.overviewScale;
      const syncBitmap = () => {
        if (!canvas.isConnected) return;
        const { defaultH, minH, maxH, rect: r } = this.overviewHeightBounds(canvas);
        if (!(r && r.width > 10)) return;
        if (sc == null || sc >= 0.995) {
          if (canvas.style.height) canvas.style.height = "";
          if (canvas.height !== 102) {
            canvas.height = 102;
            this.options.onViewChange?.();
          } else if (redraw) this.options.onViewChange?.();
          return;
        }
        const pxCss = Math.round(clamp(defaultH * sc, minH, maxH));
        if (canvas.style.height !== pxCss + "px") canvas.style.height = pxCss + "px";
        const pixels = Math.max(32, Math.round((pxCss * canvas.width) / Math.max(1, r.width)));
        if (canvas.height !== pixels) {
          canvas.height = pixels;
          this.options.onViewChange?.();
        } else if (redraw) this.options.onViewChange?.();
      };
      syncBitmap();
      if (!(canvas.getBoundingClientRect?.().width > 10)) root.requestAnimationFrame?.(syncBitmap);
    }
    attachOverviewResize() {
      const canvas = this.options?.overviewCanvas;
      if (!canvas) return;
      canvas.dataset.xweOverviewResize = "true";
      this.applySavedOverviewHeight(false);
      const edgeZone = (r) => Math.min(10, Math.max(7, Math.round((r.height || 34) * 0.28)));
      const isNearEdge = (e, r) => e.clientY >= r.bottom - edgeZone(r) && e.clientY <= r.bottom + 3;
      this.overviewResizeMove = (e) => {
        const now = performance.now();
        let r =
          this._overviewRectCache && now - this._overviewRectCache.at < 200
            ? this._overviewRectCache.rect
            : null;
        if (!r) {
          r = canvas.getBoundingClientRect();
          this._overviewRectCache = { at: now, rect: r };
        }
        const near = String(isNearEdge(e, r));
        if (canvas.dataset.xweOverviewEdge !== near) canvas.dataset.xweOverviewEdge = near;
      };
      this.overviewResizeDown = (e) => {
        if (e.button !== 0) return;
        const r = canvas.getBoundingClientRect();
        if (!isNearEdge(e, r)) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const { defaultH, minH, maxH } = this.overviewHeightBounds(canvas);
        const initial = clamp(r.height, minH, maxH),
          top = e.clientY,
          id = e.pointerId;
        let scheduled = 0,
          pending = Math.round(initial);
        const queueHeight = (y) => {
          pending = Math.round(clamp(initial + (y - top), minH, maxH));
          if (scheduled) return;
          scheduled = root.requestAnimationFrame(() => {
            scheduled = 0;
            canvas.style.height = pending + "px";
          });
        };
        const finish = (y) => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          pending = Math.round(clamp(initial + (y - top), minH, maxH));
          this._overviewRectCache = null;
          const scale = clamp(pending / Math.max(1, defaultH), 1 / 3, 1);
          if (scale >= 0.99) {
            viewPrefs.overviewScale = null;
            canvas.style.height = "";
            if (canvas.height !== 102) canvas.height = 102;
          } else {
            viewPrefs.overviewScale = Math.round(scale * 1000) / 1000;
            canvas.style.height = pending + "px";
            const pixels = Math.max(
              32,
              Math.round((pending * canvas.width) / Math.max(1, r.width))
            );
            if (canvas.height !== pixels) canvas.height = pixels;
          }
          saveViewPrefs();
          this.options.onViewChange?.();
          for (const other of liveEditors) {
            if (other !== this) other.applySavedOverviewHeight(true);
          }
        };
        const move = (ev) => {
          if (ev.pointerId === id) queueHeight(ev.clientY);
        };
        const up = (ev) => {
          if (ev.pointerId !== id) return;
          finish(ev.clientY);
          clean();
        };
        const cancel = () => {
          if (scheduled) {
            root.cancelAnimationFrame(scheduled);
            scheduled = 0;
          }
          this._overviewRectCache = null;
          this.applySavedOverviewHeight(true);
          clean();
        };
        const clean = () => {
          root.removeEventListener("pointermove", move, true);
          root.removeEventListener("pointerup", up, true);
          root.removeEventListener("pointercancel", cancel, true);
        };
        root.addEventListener("pointermove", move, true);
        root.addEventListener("pointerup", up, true);
        root.addEventListener("pointercancel", cancel, true);
      };
      this.overviewResizeDblClick = (e) => {
        const r = canvas.getBoundingClientRect();
        if (!isNearEdge(e, r)) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        this._overviewRectCache = null;
        viewPrefs.overviewScale = null;
        saveViewPrefs();
        this.applySavedOverviewHeight(true);
        for (const other of liveEditors) {
          if (other !== this) other.applySavedOverviewHeight(true);
        }
      };
      canvas.addEventListener("pointermove", this.overviewResizeMove, true);
      canvas.addEventListener("pointerdown", this.overviewResizeDown, true);
      canvas.addEventListener("dblclick", this.overviewResizeDblClick, true);
    }
    onWavePointerMove(event) {
      const canvas = event.currentTarget;
      if (canvas === this.options.detailCanvas && this.paint?.painting?.()) {
        if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
        if (this.hoverChannelLabel?.canvas === canvas) {
          this.hoverChannelLabel = null;
          this.options.onViewChange?.();
        }
        return;
      }
      const ch = this.waveformChannelHit(event);
      const old = this.hoverChannelLabel;
      if (ch) {
        if (canvas.dataset.xweHoverHit !== "channel") canvas.dataset.xweHoverHit = "channel";
        if (!old || old.canvas !== canvas || old.channel !== ch) {
          this.hoverChannelLabel = { canvas, channel: ch };
          this.options.onViewChange?.();
        }
        return;
      }
      if (old?.canvas === canvas) {
        this.hoverChannelLabel = null;
        this.options.onViewChange?.();
      }
      if (canvas !== this.options.detailCanvas || !this.overlay) {
        if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
        return;
      }
      const region = this.selectionPointerRegion(event);
      if (region === "move" || region === "resize-left" || region === "resize-right") {
        if (canvas.dataset.xweHoverHit !== region) canvas.dataset.xweHoverHit = region;
      } else if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
    }
    onWavePointerLeave(event) {
      const canvas = event.currentTarget;
      if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
      if (canvas === this.options.detailCanvas && canvas.dataset.xweWorkspaceEdge === "true") {
        canvas.dataset.xweWorkspaceEdge = "false";
        this.paint?.syncMorphStarCursor?.();
        if (this.paint?.updateCursorImmediate) this.paint.updateCursorImmediate();
        else this.paint?.requestDraw?.();
      }
      if (canvas === this.options.overviewCanvas && canvas.dataset.xweOverviewEdge === "true") {
        canvas.dataset.xweOverviewEdge = "false";
      }
      if (this.hoverChannelLabel?.canvas === canvas) {
        this.hoverChannelLabel = null;
        this.options.onViewChange?.();
      }
    }
    bindMeterCanvas(canvas) {
      if (!this.meterPointerDown) return;
      const next = canvas || null;
      if (this.meterCanvas === next) return;
      if (this.meterCanvas) {
        this.meterCanvas.removeEventListener("pointermove", this.meterPointerMove, true);
        this.meterCanvas.removeEventListener("pointerleave", this.meterPointerLeave, true);
        this.meterCanvas.removeEventListener("pointerdown", this.meterPointerDown, true);
        this.meterCanvas.removeEventListener("dblclick", this.meterDoubleClick, true);
        delete this.meterCanvas.dataset.xweHoverHit;
        delete this.meterCanvas.dataset.xweSuppressClick;
      }
      this.meterCanvas = next;
      if (next) {
        next.addEventListener("pointermove", this.meterPointerMove, true);
        next.addEventListener("pointerleave", this.meterPointerLeave, true);
        next.addEventListener("pointerdown", this.meterPointerDown, true);
        next.addEventListener("dblclick", this.meterDoubleClick, true);
      }
    }
    meterPointerRegion(event) {
      const canvas = this.meterCanvas;
      if (!canvas || !this.overlay || !this.doc || this.activeWorkspace !== "project") return null;
      const selection = this.doc.selection,
        view = this.doc.viewport;
      if (!view || selection.end <= selection.start) return null;
      const rect = this.cachedCanvasRect(canvas);
      if (!rect || !rect.width || !rect.height) return null;
      const span = Math.max(1, view.end - view.start);
      const rawLeft = ((selection.start - view.start) / span) * rect.width;
      const rawRight = ((selection.end - view.start) / span) * rect.width;
      if (rawRight < 0 || rawLeft > rect.width) return null;
      const left = clamp(rawLeft, 0, rect.width),
        right = clamp(rawRight, 0, rect.width);
      const x = event.clientX - rect.left;
      const w = Math.max(0, right - left);
      const edge = Math.min(11, Math.max(6, w * 0.18));
      const dl = Math.abs(x - left),
        dr = Math.abs(x - right);
      if (x >= left - 4 && x <= left + edge && (dl <= dr || x < left)) return "resize-left";
      if (x >= right - edge && x <= right + 4) return "resize-right";
      if (x >= left - 2 && x <= right + 2) return "move";
      return null;
    }
    onMeterPointerMove(event) {
      const canvas = this.meterCanvas;
      if (!canvas) return;
      const region = this.meterPointerRegion(event);
      if (region) {
        if (canvas.dataset.xweHoverHit !== region) canvas.dataset.xweHoverHit = region;
      } else if ("xweHoverHit" in canvas.dataset) delete canvas.dataset.xweHoverHit;
    }
    onMeterPointerLeave() {
      if (this.meterCanvas) delete this.meterCanvas.dataset.xweHoverHit;
    }
    selectionPointerRegion(
      event,
      canvas = this.options.detailCanvas,
      doc = this.doc,
      mask = this.maskVertical,
      view = doc?.viewport
    ) {
      if (!this.overlay || !doc) return "select";
      const rect = this.cachedCanvasRect(canvas);
      if (!rect || !rect.width || !rect.height) return "select";
      const selection = doc.selection;
      if (selection.end <= selection.start) return "select";
      const y = event.clientY - rect.top,
        x = event.clientX - rect.left;
      const vertical = mask || { top: 0, bottom: 1 };
      const laneTop = rect.height * vertical.top,
        laneBottom = rect.height * vertical.bottom;
      const span = Math.max(1, view.end - view.start);
      const rawLeft = ((selection.start - view.start) / span) * rect.width,
        rawRight = ((selection.end - view.start) / span) * rect.width;
      if (rawRight < 0 || rawLeft > rect.width) return "select";
      /* GRAB-EDGE-01: a grabbed edge always resizes, never starts a new mask.
     - The mask is clipped to the view as it is drawn: a mask larger than the view has its edges at the view border (as in the import view).
     - The edges hold over the full height (an L- or R-only mask is also grabbed beside its lane).
     - Narrow mask: the NEAREST edge wins (before, the left one always did). */
      /* SAME-MASK-01: on the loop-mask canvas the import view's own hit test decides (host option maskHit = hA), so an edge grab is the same in both views */
      const hostHit =
        canvas === this.options.detailCanvas &&
        doc === this.doc &&
        typeof this.options.maskHit === "function";
      if (hostHit && y >= 0 && y <= rect.height) {
        const r = doc.sampleRate,
          vs = { startSec: view.start / r, durationSec: span / r },
          hit = this.options.maskHit(
            (view.start + clamp(x / rect.width, 0, 1) * span) / r,
            { startSec: selection.start / r, durationSec: (selection.end - selection.start) / r },
            vs,
            vs.durationSec / Math.max(1, rect.width)
          );
        if (hit === "resize-start") return "resize-left";
        if (hit === "resize-end") return "resize-right";
      }
      const left = clamp(rawLeft, 0, rect.width),
        right = clamp(rawRight, 0, rect.width),
        tol = 9,
        dl = Math.abs(x - left),
        dr = Math.abs(x - right);
      if (!hostHit && Math.min(dl, dr) <= tol && y >= 0 && y <= rect.height)
        return dr < dl || (dr === dl && x >= right) ? "resize-right" : "resize-left";
      if (y < laneTop || y > laneBottom) return "select";
      if (
        x > left &&
        x < right &&
        Math.abs(y - laneTop) <= Math.max(5, Math.min(8, rect.height * 0.07))
      )
        return "move";
      // W17: no bottom edge on the purple mask; resize belongs to the entire
      // Loop Mask waveform's outer lower border (separate workflow).
      return "select";
    }
    drawEditOverlay(ctx, view, w, h) {
      const isDetail = ctx.canvas === this.options.detailCanvas;
      if (isDetail && view?.durationSec)
        this.lastDetailView = {
          startSec: view.startSec,
          durationSec: view.durationSec
        }; /* GOLDEN-FX-01: geometry of the painted waveform */
      if (!this.overlay || !this.doc || !view?.durationSec) {
        if (isDetail) this.hideGoldenInsertEdge();
        return;
      }
      if (this.activeWorkspace === "scratch") {
        if (isDetail) this.hideGoldenInsertEdge();
        return;
      }
      if (this.doc.markers?.length) {
        ctx.save();
        ctx.fillStyle = "rgba(107,241,210,.95)";
        ctx.strokeStyle = "#6bf1d2";
        ctx.lineWidth = 1.5;
        const visibleStart = view.startSec,
          visibleEnd = view.startSec + view.durationSec;
        for (const frame of this.doc.markers) {
          const sec = frame / this.doc.sampleRate;
          if (sec < visibleStart || sec > visibleEnd) continue;
          const mx = Math.round(((sec - visibleStart) / view.durationSec) * w) + 0.5;
          ctx.beginPath();
          ctx.moveTo(mx - 5, 0.5);
          ctx.lineTo(mx + 5, 0.5);
          ctx.lineTo(mx, 9);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(mx, 9);
          ctx.lineTo(mx, 16);
          ctx.stroke();
        }
        ctx.restore();
      }
      const a = this.doc.selection.start / this.doc.sampleRate,
        b = this.doc.selection.end / this.doc.sampleRate;
      if (b < view.startSec || a > view.startSec + view.durationSec) {
        if (isDetail) this.hideGoldenInsertEdge();
        return;
      }
      const x = clamp(((a - view.startSec) / view.durationSec) * w, 0, w),
        end = clamp(((b - view.startSec) / view.durationSec) * w, 0, w);
      const stereo = this.doc.channels.length === 2;
      const vertical = this.maskVertical || { top: 0, bottom: 1 };
      const y = h * vertical.top,
        laneH = h * (vertical.bottom - vertical.top);
      ctx.save();
      ctx.lineWidth = 1;
      if (a === b) {
        if (isDetail) this.hideGoldenInsertEdge();
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, y);
        ctx.lineTo(Math.round(x) + 0.5, y + laneH);
        ctx.stroke();
      } else {
        ctx.fillStyle =
          viewPrefs.mode === "spectral" ? "rgba(168,85,247,.20)" : "rgba(168,85,247,.16)";
        ctx.fillRect(x, y, end - x, laneH);
        if (this.goldenMoveArmed) {
          // The actual edited PCM is unchanged during drag; draw a light ghost
          // from source samples, sampled at a bounded per-pixel cost.
          const ghost = this.goldenGesture;
          if (ghost && this.selectionGestureActive) {
            const frames = ghost.sourceEnd - ghost.sourceStart;
            const columns = Math.min(1200, Math.max(1, Math.round(end - x)));
            const idx = (v) =>
              v === "all" ? ghost.channels.map((_, i) => i) : [v === "R" ? 1 : 0];
            const from = idx(ghost.src || this.channel),
              to = idx(ghost.dest || this.channel);
            const stereoLanes = ghost.channels.length === 2 && to.length === 2;
            if (viewPrefs.mode === "spectral") {
              /* WAVE-SPEC-02: in the Spectrum view the dragged ghost is the SPECTRUM of the source (slice of the picture taken at drag start), never a waveform */
              const snap = this.goldenSnapshot,
                sv = this.goldenSnapshotView;
              if (snap && sv?.durationSec > 0) {
                const sr = this.doc.sampleRate,
                  sw = snap.width,
                  sh = snap.height,
                  sx = ((ghost.sourceStart / sr - sv.startSec) / sv.durationSec) * sw,
                  sW = (frames / sr / sv.durationSec) * sw;
                const stereoSrc = ghost.channels.length === 2;
                ctx.save();
                ctx.globalAlpha = 0.9;
                for (let k = 0; k < to.length; k++) {
                  const c = from.length === to.length ? from[k] : from[0],
                    srcY = stereoSrc ? (c * sh) / 2 : 0,
                    srcH = stereoSrc ? sh / 2 : sh;
                  const dY = stereoLanes ? y + (k * laneH) / 2 : y,
                    dH = stereoLanes ? laneH / 2 : laneH;
                  const cx0 = Math.max(0, sx),
                    cx1 = Math.min(sw, sx + sW);
                  if (cx1 - cx0 < 1 || sW <= 0) continue;
                  ctx.drawImage(
                    snap,
                    cx0,
                    srcY,
                    cx1 - cx0,
                    srcH,
                    x + ((cx0 - sx) / sW) * (end - x),
                    dY,
                    ((cx1 - cx0) / sW) * (end - x),
                    dH
                  );
                }
                ctx.restore();
              }
            } else {
              ctx.fillStyle = "rgba(255,215,90,.78)";
              for (let k = 0; k < to.length; k++) {
                const c = from.length === to.length ? from[k] : from[0];
                const cy = y + laneH * (stereoLanes ? (k === 0 ? 0.25 : 0.75) : 0.5);
                const hh = laneH * (stereoLanes ? 0.24 : 0.46);
                const channel = ghost.channels[c];
                for (let col = 0; col < columns; col++) {
                  const lo = Math.floor((frames * col) / columns),
                    hi = Math.max(lo + 1, Math.ceil((frames * (col + 1)) / columns));
                  let min = 0,
                    max = 0;
                  for (let j = lo; j < hi; j += Math.max(1, Math.floor((hi - lo) / 8))) {
                    const v = channel[ghost.sourceStart + j] || 0;
                    min = Math.min(min, v);
                    max = Math.max(max, v);
                  }
                  const top = cy - Math.min(1, max) * hh,
                    btm = cy - Math.max(-1, min) * hh;
                  ctx.fillRect(
                    x + (col * (end - x)) / columns,
                    top,
                    Math.max(0.7, (end - x) / columns),
                    Math.max(1, btm - top)
                  );
                }
              }
            }
          }
        }
        ctx.strokeStyle = this.goldenMoveArmed
          ? "#f6c453"
          : viewPrefs.mode === "spectral"
            ? "#d8b4fe"
            : "rgba(192,132,252,.85)";
        ctx.lineWidth = this.goldenMoveArmed ? 2.2 : viewPrefs.mode === "spectral" ? 1.8 : 1;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, end - x - 1), Math.max(1, laneH - 1));
        if (this.goldenMoveArmed && this.goldenMoveMode !== "mix") {
          const isRight = this.goldenMoveMode === "insert-right";
          const edgeSec = isRight ? b : a;
          const edgeVisible =
            edgeSec >= view.startSec && edgeSec <= view.startSec + view.durationSec;
          const edgeFrame = isRight ? this.doc.selection.end : this.doc.selection.start;
          const blocked = !!(
            this.goldenGesture &&
            this.selectionGestureActive &&
            edgeFrame > this.goldenGesture.sourceStart &&
            edgeFrame < this.goldenGesture.sourceEnd
          );
          if (edgeVisible) {
            const edgeX = clamp(
              ((edgeSec - view.startSec) / view.durationSec) * w,
              1,
              Math.max(1, w - 1)
            );
            ctx.save();
            ctx.strokeStyle = blocked ? "rgba(253,224,71,.42)" : "#fef08a";
            ctx.lineWidth = isDetail ? 3 : 2.4;
            ctx.beginPath();
            ctx.moveTo(edgeX, y);
            ctx.lineTo(edgeX, y + laneH);
            ctx.stroke();
            ctx.fillStyle = blocked ? "rgba(253,224,71,.45)" : "#fde047";
            const tw = isDetail ? 5.5 : 4,
              th = isDetail ? 7.5 : 5.5;
            ctx.beginPath();
            ctx.moveTo(edgeX - tw, y);
            ctx.lineTo(edgeX + tw, y);
            ctx.lineTo(edgeX, y + th);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          if (isDetail)
            this.syncGoldenInsertEdge(
              edgeVisible,
              (edgeSec - view.startSec) / view.durationSec,
              vertical.top,
              vertical.bottom - vertical.top,
              blocked
            );
        } else if (isDetail) {
          this.hideGoldenInsertEdge();
        }
      }
      ctx.restore();
    }

    update(options) {
      this.options = options;
      this.applySavedDetailHeight(false);
      this.bindMeterCanvas(options.meterCanvas);
      if (!options.source) return;
      let fresh = false;
      if (this.source?.sourceAsset !== options.source.sourceAsset) {
        if (this.committedAsset === options.source.sourceAsset) {
          this.staleSourceAssets?.clear();
          this.source = options.source;
        } else if (this.staleSourceAssets?.has(options.source.sourceAsset)) {
          /* Ignore stale pre-commit React render echoes before onCommit flushes so we never revert committed audio or wipe Undo history. */
        } else {
          this.staleSourceAssets?.clear();
          this.committedAsset = null;
          this.abort();
          this.stopAudio();
          root.__XenWaveGoldenFx?.stop();
          if (this.goldenGesture) this.cancelEditGesture?.();
          this.goldenMoveArmed = false;
          this.goldenGesture = null;
          this.goldenSnapshot = null;
          this.syncGoldenMoveUI();
          releaseWavePreview(this);
          this.doc = core().create(options.source, {
            selection: options.selection,
            viewport: options.selection?.detailViewport
          });
          {
            const steps = undoStepsSetting();
            if (steps) this.doc = core().limitHistory(this.doc, steps);
          }
          this.scratchContext = null;
          this.savedAudioScratchContext = null;
          this.scratchStampMeta = null;
          this.projectContext = null;
          this.activeWorkspace = "project";
          this.triangleZeroSource = null;
          this.syncScratchStampUI?.();
          this.releaseOfflineEQState();
          this.nodes = [];
          this.activeNode = null;
          this.lastResult = null;
          fresh = true;
          this.stopBluePan();
          this.stopRangeStep();
          if (this.doc.restoreWarning) this.setStatus(this.doc.restoreWarning);
          this.source = options.source;
          if (this.source?.sourceAsset && this.doc?.audioStateId)
            spectralApi()?.linkState?.(this.source.sourceAsset, this.doc.audioStateId);
          this.paint?.docChanged();
        }
      } else if (this.committedAsset && this.committedAsset === options.source.sourceAsset) {
        this.staleSourceAssets?.clear();
      }
      let activeSelectionChanged = false;
      if (this.doc && options.selection) {
        // P2: the parent Import Audio navigator is a separate selection owner.
        // When Scratchpad is active, update the dormant *project* document instead
        // of erroneously moving the independent scratch selection.
        const context =
          this.activeWorkspace === "scratch" && this.projectContext ? this.projectContext : null;
        const owner = context || this;
        const rate = owner.doc.sampleRate,
          range = options.selection.fineLoopRange,
          view = options.selection.detailViewport;
        const rangeChanged =
          range &&
          (fresh ||
            !this.incomingRange ||
            range.startSec !== this.incomingRange.startSec ||
            range.durationSec !== this.incomingRange.durationSec);
        const viewChanged =
          view &&
          (fresh ||
            !this.incomingViewport ||
            view.startSec !== this.incomingViewport.startSec ||
            view.durationSec !== this.incomingViewport.durationSec);
        // Record the parent's new values before requesting any UI refresh: a
        // synchronous React rerender must not see the same update as new again.
        const outgoingEcho = !!(
          range &&
          this.pendingOutgoingRange &&
          range.startSec === this.pendingOutgoingRange.startSec &&
          range.durationSec === this.pendingOutgoingRange.durationSec
        );
        if (range) {
          this.incomingRange = { startSec: range.startSec, durationSec: range.durationSec };
          if (outgoingEcho) this.pendingOutgoingRange = null;
        }
        if (view)
          this.incomingViewport = { startSec: view.startSec, durationSec: view.durationSec };
        // Do not overwrite a live pointer gesture or the editor's local caret with
        // an echo of the last outgoing parent selection.
        if (rangeChanged && !this.selectionGestureActive && !this.rangeStepHeld && !outgoingEcho) {
          this.goldenMoveArmed = false;
          this.goldenGesture = null;
          this.syncGoldenMoveUI();
          const previous = owner.doc.selection;
          const selected = core().setSelection(
            owner.doc,
            Math.round(range.startSec * rate),
            Math.round((range.startSec + range.durationSec) * rate)
          );
          if (
            selected.selection.start !== previous.start ||
            selected.selection.end !== previous.end
          ) {
            owner.doc = selected;
            if (!context) {
              activeSelectionChanged = true;
              this.invalidate();
              if (this.audioNode) this.stopAudio();
            } // stale preview must not keep playing
            else context.lastResult = null;
            this.syncFxTargetsToSelection(context);
            if (
              !context &&
              this.nodes.length &&
              this.curveHint &&
              selected.selection.end <= selected.selection.start
            ) {
              this.curveHint.textContent =
                "No active time range · select a purple region before Preview FX or Apply.";
            }
          }
        }
        if (viewChanged && core().setViewport)
          owner.doc = core().setViewport(
            owner.doc,
            Math.round(view.startSec * rate),
            Math.round((view.startSec + view.durationSec) * rate)
          );
      }
      if (this.overlay) {
        this.refresh(false);
        if (activeSelectionChanged && this.nodes.length) {
          this.drawParameters();
          if (this.doc.selection.end <= this.doc.selection.start && this.curveHint)
            this.curveHint.textContent =
              "No active time range · select a purple region before Preview FX or Apply.";
        }
        this.syncSendPopover();
      } else if (this.doc && viewPrefs.editorOpen && forgeAwake) {
        this.scheduleAutoOpen();
      }
    }

    cancelAutoOpen() {
      if (this.autoOpenFrame != null) {
        root.cancelAnimationFrame?.(this.autoOpenFrame);
        this.autoOpenFrame = null;
      }
      if (this.autoOpenTimer != null) {
        root.clearTimeout?.(this.autoOpenTimer);
        this.autoOpenTimer = null;
      }
      if (this._autoOpenBootRelease) {
        const rel = this._autoOpenBootRelease;
        this._autoOpenBootRelease = null;
        try {
          rel();
        } catch {}
      }
    }
    scheduleAutoOpen() {
      if (!viewPrefs.editorOpen || !forgeAwake || !this.doc || this.overlay || this.disposed)
        return;
      if (this.autoOpenFrame != null || this.autoOpenTimer != null) return;
      const duringBoot = !!root.__XenBoot?.isBooting?.();
      if (duringBoot && !this._autoOpenBootRelease) {
        this._autoOpenBootRelease = root.__XenBoot.hold?.("wave-editor-auto-open", 5000) || null;
      }
      const releaseBootHold = () => {
        const rel = this._autoOpenBootRelease;
        if (!rel) return;
        this._autoOpenBootRelease = null;
        if (typeof root.requestAnimationFrame === "function") {
          root.requestAnimationFrame(() =>
            root.requestAnimationFrame(() => {
              root.setTimeout(() => {
                try {
                  rel();
                } catch {}
              }, 140);
            })
          );
        } else {
          root.setTimeout(() => {
            try {
              rel();
            } catch {}
          }, 140);
        }
      };
      const run = () => {
        this.autoOpenFrame = null;
        this.autoOpenTimer = root.setTimeout(
          () => {
            this.autoOpenTimer = null;
            if (
              !viewPrefs.editorOpen ||
              !forgeAwake ||
              !this.doc ||
              this.overlay ||
              this.disposed
            ) {
              releaseBootHold();
              return;
            }
            if (this.options.detailCanvas && this.options.detailCanvas.isConnected === false) {
              releaseBootHold();
              return;
            }
            this.open({ silent: true, persist: false });
            releaseBootHold();
          },
          duringBoot ? 140 : 40
        );
      };
      if (typeof root.requestAnimationFrame === "function") {
        this.autoOpenFrame = duringBoot
          ? root.requestAnimationFrame(() => {
              this.autoOpenFrame = root.requestAnimationFrame(run);
            })
          : root.requestAnimationFrame(run);
      } else run();
    }
    dispose() {
      if (this._strPlanTimer) {
        clearTimeout(this._strPlanTimer);
        this._strPlanTimer = null;
      }
      this.stopDetailRepair?.();
      this.detailCache = null;
      this.stopStructureTransfer?.();
      this.structureCache = null;
      releaseWavePreview(this);
      this.disposed = true;
      this.cancelAutoOpen();
      if (this._specProgress) spectralApi()?.removeOwner?.(this._specProgress);
      this.paint?.dispose();
      this.paint = null;
      this.detachPlayheadGeoObserver?.();
      globalThis.removeEventListener?.("xensonar:mask-undo-push", this.onMaskUndoPush);
      this.stopBluePan();
      this.stopRangeStep();
      root.removeEventListener("blur", this.bluePanStopOnBlur);
      document.removeEventListener("visibilitychange", this.bluePanStopOnVisibility);
      this.scratchPeakAsset = null;
      this.clearP5Warning();
      this.eqUnsubscribe?.();
      this.vstUnsubscribe?.();
      this.vstRackUnsubscribe?.();
      this.releaseOfflineEQState();
      this.closeSendPopover();
      this.closeMixPane();
      this.abort();
      this.stopAudio();
      this.close({ persist: false });
      this.closeMenu();
      this.cancelEditGesture?.();
      this.goldenInsertEdgeEl?.remove();
      this.goldenInsertEdgeEl = null;
      this.launch?.remove();
      this.launchClose?.remove();
      this.bindMeterCanvas(null);
      for (const canvas of [this.options.overviewCanvas, this.options.detailCanvas])
        if (canvas) {
          canvas.removeEventListener("pointerdown", this.channelPointerDown, true);
          canvas.removeEventListener("pointermove", this.hoverPointerMove, true);
          canvas.removeEventListener("pointerleave", this.hoverPointerLeave, true);
          canvasOwners.delete(canvas);
          delete canvas.dataset.xweHoverHit;
        }
      this.options.detailCanvas?.removeEventListener("pointerdown", this.editPointerDown, true);
      this.options.detailCanvas?.removeEventListener("dblclick", this.goldenDoubleClick, true);
      this.options.detailCanvas?.removeEventListener("pointermove", this.detailResizeMove, true);
      this.options.detailCanvas?.removeEventListener("pointerdown", this.detailResizeDown, true);
      this.options.detailCanvas?.removeEventListener("contextmenu", this.context);
      if (this.options.overviewCanvas) {
        this.options.overviewCanvas.removeEventListener(
          "pointermove",
          this.overviewResizeMove,
          true
        );
        this.options.overviewCanvas.removeEventListener(
          "pointerdown",
          this.overviewResizeDown,
          true
        );
        this.options.overviewCanvas.removeEventListener(
          "dblclick",
          this.overviewResizeDblClick,
          true
        );
        this.options.overviewCanvas.removeEventListener("contextmenu", this.context);
      }
      this.listenKeys(false);
    }
    /* FORGE-SLEEP-01: the editor's document listeners exist only while the Forge is the shown room. Parked (another room shown) it owns no key and no pointer: Backspace = octave hold in the Live Room, Delete/Backspace in Nodal/Multitrack belong to those rooms */
    listenKeys(on) {
      on = !!on;
      if (this.keysOn === on) return;
      this.keysOn = on;
      const m = on ? "addEventListener" : "removeEventListener";
      document[m]("keydown", this.key, true);
      document[m]("pointerdown", this.keyZone, true);
      this.paint?.listenKeys?.(on); /* the spectral tools' keys sleep with the editor */
    }
    setAwake(on) {
      this.listenKeys(on);
      if (on) {
        this.scheduleAutoOpen();
        return;
      }
      this.cancelAutoOpen();
      this.pointerOwnsKeys = false;
      this.cancelEditGesture?.();
      this.closeMenu();
      this.closeSendPopover();
      this.closeMixPane();
      this.paint?.closeDonorPopover?.();
      this.paint?.closeStampPerspective?.();
      this.paint?.closeLoupePopover?.();
      this.stopBluePan();
      this.stopRangeStep();
      root.__XenWaveGoldenFx?.stop();
      this.stopAudio();
      releaseWavePreview(this);
    }
    setStatus(text) {
      this.clearP5Warning();
      this.status = text;
      if (this.statusElement) this.statusElement.textContent = text;
    }
    clearP5Warning() {
      if (this.p5WarningTimer != null) {
        root.clearTimeout(this.p5WarningTimer);
        this.p5WarningTimer = null;
      }
      this.statusElement?.classList.remove("xwe-p5-warning");
    }
    async commitPendingSpectral(operation = "Action") {
      if (!this.paint?.dirty) return true;
      const ok = await this.paint.apply();
      if (ok === false || this.paint?.dirty) {
        this.setStatus(`${operation}: open spectral strokes could not be applied automatically.`);
        return false;
      }
      this.invalidate();
      return true;
    }
    warnUnappliedFx(operation = "Audio edit") {
      if (!this.nodes?.length) return false;
      this.setStatus(
        `${operation} not applied · ${this.nodes.length} unapplied effect stage(s) preserved. Use Apply / Bake, or remove the stages (×) first.`
      );
      // W12 uses an invisible ARIA status. Only a blocked action needs brief visible feedback.
      if (this.statusElement) {
        this.statusElement.classList.add("xwe-p5-warning");
        this.p5WarningTimer = root.setTimeout(() => this.clearP5Warning(), 5000);
      }
      return true;
    }
    setEnabled(value) {
      this.enabled = value;
      this.options.onViewChange?.();
      this.launch?.setAttribute("aria-pressed", String(value));
      if (this.launchClose) this.launchClose.hidden = !value;
    }
    range() {
      return { ...this.doc.selection };
    }
    target() {
      return this.channel === "all" ? "all" : this.channel;
    }
    // Keep every unapplied chain stage attached to the SINGLE visible purple range.
    // Morph automation is stored in absolute frames, so rebase it relatively whenever
    // the range moves/resizes; all stages and L/R ownership move together.
    syncFxTargetsToSelection(context = null) {
      const owner = context || this,
        doc = owner.doc,
        nodes = owner.nodes;
      if (!doc || !nodes?.length) return false;
      const target = { ...doc.selection },
        channels = owner.channel === "all" ? "all" : owner.channel;
      if (!(target.end > target.start)) return false; // A caret is not a valid FX range.
      let changed = false;
      for (const node of nodes) {
        const old = node.targetRange || target;
        if (old.start === target.start && old.end === target.end && node.channels === channels)
          continue;
        const oldSpan = Math.max(1, old.end - old.start - 1),
          newSpan = Math.max(1, target.end - target.start - 1);
        if (old.start !== target.start || old.end !== target.end) {
          const remap = (points) =>
            points.map((point) => ({
              ...point,
              frame: Math.round(
                target.start + clamp((point.frame - old.start) / oldSpan, 0, 1) * newSpan
              )
            }));
          for (const lane of Object.values(node.automation || {})) {
            if (Array.isArray(lane?.points)) lane.points = remap(lane.points);
          }
          // Undo snapshots are absolute too. Otherwise a later Morph Undo resurrects
          // automation from the old, now invisible location.
          for (const history of owner.curveHistory || []) {
            if (history.id === node.id && Array.isArray(history.lane?.points))
              history.lane.points = remap(history.lane.points);
          }
        }
        node.targetRange = { ...target };
        node.channels = channels;
        changed = true;
      }
      if (changed && !context) {
        this.invalidate();
        this.requestMorphRefresh();
      }
      return changed;
    }
    // A cursor-only selection used to silently create a zero-frame FX stage
    // (and therefore no Morph). Honor the whole-audio default visibly.
    ensureEffectSelection() {
      if (!this.doc || this.doc.selection.end > this.doc.selection.start) return;
      this.doc = core().setSelection(this.doc, 0, this.doc.frames);
      this.applySelection();
      this.refresh(false);
      this.setStatus("No range selected · the entire audio is now selected for the effect.");
    }
    abort(reason = "replace") {
      this.stopDetailRepair?.();
      this.detailCache = null;
      this.stopStructureTransfer?.();
      this.structureCache = null;
      this.renderToken++;
      const controller = this.controller;
      const job = this.computeJob;
      this.controller = null;
      if (controller && !controller.signal.aborted) controller.abort();
      if (job) this.finishComputeFeedback(job.token, reason === "choice" || reason === "manual");
    }
    beginComputeFeedback(token) {
      this.clearComputeNotice();
      const job = { token, startedAt: root.performance.now(), showTimer: null, longTimer: null };
      this.computeJob = job;
      if (this.computeStrip) {
        this.computeStrip.hidden = true;
        this.progressElement.hidden = false;
        this.progressElement.removeAttribute("value");
        this.computeCancel.hidden = true;
        this.computeMessage.textContent = "Processing…";
      }
      job.showTimer = root.setTimeout(() => {
        if (this.computeJob !== job || !this.controller || this.controller.signal.aborted) return;
        this.computeStrip.hidden = false;
      }, 700);
      job.longTimer = root.setTimeout(() => {
        if (this.computeJob !== job || !this.controller || this.controller.signal.aborted) return;
        this.computeStrip.hidden = false;
        this.computeCancel.hidden = false;
      }, 20000);
    }
    clearComputeNotice() {
      if (this.computeNoticeTimer != null) {
        root.clearTimeout(this.computeNoticeTimer);
        this.computeNoticeTimer = null;
      }
    }
    finishComputeFeedback(token, interrupted = false) {
      const job = this.computeJob;
      if (!job || job.token !== token) return;
      root.clearTimeout(job.showTimer);
      root.clearTimeout(job.longTimer);
      this.computeJob = null;
      if (!this.computeStrip) return;
      this.computeCancel.hidden = true;
      // Don't flash for subsecond invisible work; explicitly stopping stale long work
      // is shown briefly, without adding a permanent button or shifting the panel.
      if (
        interrupted &&
        (root.performance.now() - job.startedAt >= 600 || !this.computeStrip.hidden)
      ) {
        this.computeStrip.hidden = false;
        this.progressElement.hidden = true;
        this.computeMessage.textContent = "Interrupted";
        this.clearComputeNotice();
        this.computeNoticeTimer = root.setTimeout(() => {
          if (!this.computeJob && this.computeStrip) {
            this.computeStrip.hidden = true;
            this.progressElement.hidden = false;
          }
          this.computeNoticeTimer = null;
        }, 1450);
      } else {
        this.computeStrip.hidden = true;
        this.progressElement.hidden = false;
      }
    }
    async publish(
      next,
      message,
      {
        consumeChain = false,
        preserveChain = false,
        adoptAsset = null,
        dirtyRange = null,
        materialized = null
      } = {}
    ) {
      if (!next) return false;
      if (next === this.doc) {
        this.setStatus("Nothing changed.");
        return false;
      }
      if (this.nodes.length && !consumeChain && !preserveChain)
        return !this.warnUnappliedFx(message || "Audio edit");
      if (preserveChain && this.nodes.length) {
        for (const n of this.nodes) {
          if (n.targetRange) {
            const s = clamp(n.targetRange.start, 0, Math.max(0, next.frames - 1));
            const e = clamp(n.targetRange.end, s, next.frames);
            n.targetRange = { start: s, end: e };
          }
        }
      }
      if (this.activeWorkspace === "scratch") {
        this.retainExpandedScratchHeight();
        this.abort();
        this.stopAudio();
        releaseWavePreview(this);
        this.doc = next;
        this.lastResult = null;
        if (!preserveChain) {
          this.releaseOfflineEQState();
          this.nodes = [];
          this.activeNode = null;
        }
        this.scratchContext = { ...this.workspaceSnapshot(), paintState: null };
        this.paint?.docChanged?.();
        this.refresh();
        this.drawScratchpad();
        this.setStatus(message + " · Scratchpad only · revision " + next.revision);
        return;
      }
      const prevDoc = this.doc,
        prevAsset =
          this.committedAsset && this.committedAsset === this.source?.sourceAsset
            ? this.committedAsset
            : this.source?.sourceAsset || null;
      if (prevAsset && prevDoc?.audioStateId)
        spectralApi()?.linkState?.(prevAsset, prevDoc.audioStateId);
      this.goldenMoveArmed = false;
      this.goldenGesture = null;
      this.syncGoldenMoveUI();
      this.abort();
      this.stopAudio();
      releaseWavePreview(this);
      root.__XenWaveGoldenFx?.stop();
      this.doc = next;
      if (next.channels.length === 1 && this.channel === "R") this.channel = "all";
      this.lastResult = null;
      if (!preserveChain) {
        this.releaseOfflineEQState();
        this.nodes = [];
        this.activeNode = null;
      }
      // STAB-02: a sliced edit brings its result already materialized (same document, same prior source).
      const result =
        materialized &&
        materialized.doc === next &&
        materialized.prior === this.source &&
        materialized.result
          ? materialized.result
          : core().materialize(next, this.source);
      const spec = spectralApi(),
        nextAsset = result.source.sourceAsset;
      if (spec && nextAsset) {
        if (adoptAsset) spec.adoptState?.(adoptAsset, nextAsset);
        if (
          !spec.hasState?.(nextAsset) &&
          prevAsset &&
          prevDoc &&
          next.frames === prevDoc.frames &&
          next.channels.length === prevDoc.channels.length &&
          next.sampleRate === prevDoc.sampleRate
        ) {
          let dr = dirtyRange;
          if (!dr) {
            const last = next.history?.past?.[next.history.past.length - 1];
            if (
              last &&
              !last.gain &&
              !last.permutation &&
              !last.sparse &&
              Number.isFinite(last.start) &&
              Number.isFinite(last.insert) &&
              last.remove === last.insert
            )
              dr = { start: last.start, end: last.start + last.insert };
          }
          if (dr) spec.seedFrom?.(prevAsset, nextAsset, dr.start, dr.end);
        }
      }
      if (next.selection.start === next.selection.end && result.selection?.fineLoopRange) {
        const prior = this.options.selection?.fineLoopRange;
        // The Wave caret is local. Loop/Donor consumers must not receive a zero-duration region.
        const sr = next.sampleRate,
          min = next.frames ? 1 / sr : 0;
        const originalFrames = Math.round((prior?.durationSec || min) * sr);
        const length = Math.min(next.frames, Math.max(next.frames ? 1 : 0, originalFrames));
        const start = Math.min(
          Math.max(0, next.frames - length),
          Math.round((prior?.startSec || 0) * sr)
        );
        result.selection.fineLoopRange = { startSec: start / sr, durationSec: length / sr };
        this.pendingOutgoingRange = { ...result.selection.fineLoopRange };
      }
      if (this.source?.sourceAsset && this.source.sourceAsset !== result.source.sourceAsset) {
        this.staleSourceAssets ||= new Set();
        this.staleSourceAssets.add(this.source.sourceAsset);
        if (this.staleSourceAssets.size > 16)
          this.staleSourceAssets.delete(this.staleSourceAssets.values().next().value);
      }
      this.committedAsset = result.source.sourceAsset;
      this.source = result.source;
      this.paint?.docChanged();
      if (!this.triangleGainPending) {
        this.triangleZeroSource = null;
        globalThis.__XenForgeRawGain?.resetEditorGain();
      }
      globalThis.__XenForgeRawGain?.rebindCommitted(result.source);
      this.options.onCommit(result);
      this.options.onViewChange?.();
      this.drawScratchpad();
      this.setStatus(
        message +
          " · revision " +
          next.revision +
          (next.history.lastWarning ? " · " + next.history.lastWarning : "")
      );
      this.refresh();
    }

    async applyTriangleGain(next, prior) {
      if (!this.overlay || this.activeWorkspace !== "project" || !this.doc) return false;
      if (this.warnUnappliedFx("Triangle Gain")) return false;
      if (!(await this.commitPendingSpectral("Triangle Gain"))) return false;
      if (
        !Number.isFinite(next) ||
        next < 0 ||
        next > 4 ||
        !Number.isFinite(prior) ||
        prior < 0 ||
        prior > 4
      )
        return false;
      if (next === prior) return true;
      const current = this.doc;
      let reference = current,
        factor;
      if (prior === 0) {
        const zero = this.triangleZeroSource;
        if (
          !zero ||
          zero.doc.frames !== current.frames ||
          zero.doc.channels.length !== current.channels.length
        ) {
          this.setStatus(
            "Gain from mute needs an unchanged audio document; Undo restores the earlier audio."
          );
          return false;
        }
        reference = zero.doc;
        factor = next / zero.gain;
      } else {
        factor = next / prior;
        if (next === 0) this.triangleZeroSource = { doc: current, gain: prior };
      }
      try {
        // Compute from frozen source channels, then publish one atomic render. Never
        // modify the clipboard or rescale later Insert / Mix Paste operations.
        const channels = reference.channels.map((input) => {
          const output = new Float32Array(input.length);
          for (let i = 0; i < input.length; i++) {
            const sample = input[i] * factor;
            if (!Number.isFinite(sample) || Math.abs(sample) > 3.4028234663852886e38)
              throw Error("Gain would exceed the supported Float32 amplitude; audio unchanged.");
            output[i] = sample;
          }
          return output;
        });
        const result = {
          documentId: current.id,
          revision: current.revision,
          channels,
          sampleRate: current.sampleRate,
          selection: { ...current.selection }
        };
        const edited = core().commitRender(current, result);
        if (edited === current) return true;
        this.triangleGainPending = true;
        try {
          await this.publish(
            edited,
            "Triangle Gain " + (next === 0 ? "mute" : (20 * Math.log10(next)).toFixed(1) + " dB")
          );
        } finally {
          this.triangleGainPending = false;
        }
        if (prior === 0 || next > 0) this.triangleZeroSource = null;
        return true;
      } catch (error) {
        if (next === 0) this.triangleZeroSource = null;
        this.setStatus(error.message || String(error));
        return false;
      }
    }

    /* STAB-02: a whole-file range edit (gain, normalize, fades, reverse, …) of a long file runs in slices and gives the page back
    between them, so playback, drawing and input stay alive. While one runs, further edits wait in order behind it; an idle
    editor starts an edit at once, exactly as before. */
    runEdit(type, extra = {}) {
      const run = () => this.runEditNow(type, extra),
        p = this.editBusy ? this.editBusy.then(run, run) : run();
      const tail = p.then(
        () => {},
        () => {}
      );
      this.editBusy = tail;
      tail.then(() => {
        if (this.editBusy === tail) this.editBusy = null;
      });
      return p;
    }
    async slicedSteps(gen) {
      let t = performance.now();
      for (;;) {
        const s = gen.next();
        if (s.done) return s.value;
        if (performance.now() - t > 8) {
          await sliceYield();
          t = performance.now();
        }
      }
    }
    async computeEdit(base, op, label) {
      const steps = core().editSteps?.(base, op);
      if (!steps || base.frames * base.channels.length < SLICE_MIN_SAMPLES)
        return { next: steps ? drain(steps) : core().edit(base, op) };
      this.setStatus(label + " …");
      const next = await this.slicedSteps(steps);
      if (
        this.doc !== base &&
        (this.doc?.channels !== base.channels ||
          this.doc?.revision !== base.revision ||
          this.doc?.id !== base.id)
      ) {
        this.setStatus(label + " discarded: the audio changed while it was being computed.");
        return { next: null };
      }
      const prior = this.source,
        materialized =
          next && next !== base
            ? {
                doc: next,
                prior,
                result: await this.slicedSteps(core().materializeSteps(next, prior))
              }
            : null;
      return { next, materialized };
    }
    async runEditNow(type, extra = {}) {
      try {
        if (!this.doc) return;
        /* SPECTRAL-PAINT-01: open strokes are the newest steps of the one undo chain; other audio edits automatically commit them first */
        if (type === "undo" && this.paint?.undo()) return;
        if (type === "redo" && this.paint?.redo()) return;
        if (type === "undo" && this.takeMaskUndo()) return;
        // P5: destructive edits may not silently clear a draft FX chain.
        // Undo/Redo preserve the active FX chain cleanly so Spectral Paint & FX Brush stay fluid.
        if (type !== "copy" && type !== "undo" && type !== "redo" && this.nodes.length) {
          this.warnUnappliedFx(this.operationLabel(type));
          return;
        }
        if (type !== "copy" && type !== "undo" && type !== "redo" && this.paint?.dirty) {
          if (!(await this.commitPendingSpectral(this.operationLabel(type)))) return;
        }
        const autoWhole =
          this.activeWorkspace === "scratch" && !["undo", "redo"].includes(type)
            ? this.ensureScratchSelection()
            : false;
        if (type === "copy") {
          clipboard = core().copy(this.doc, this.range(), this.target());
          for (const ed of liveEditors) ed.syncStructureClipboard?.();
          this.setStatus(
            `${clipboard.frames} frames copied across ${clipboard.channels.length} channel(s).`
          );
          return;
        }
        if (type === "undo" || type === "redo") {
          if (!(type === "undo" ? this.doc.history.past.length : this.doc.history.future.length))
            return;
          const base = this.doc,
            next = core()[type](base);
          let materialized = null;
          if (
            next !== base &&
            core().materializeSteps &&
            next.frames * next.channels.length >= SLICE_MIN_SAMPLES
          ) {
            const prior = this.source;
            materialized = {
              doc: next,
              prior,
              result: await this.slicedSteps(core().materializeSteps(next, prior))
            };
            if (this.doc !== base) return;
          }
          await this.publish(next, type === "undo" ? "Edit undone" : "Edit redone", {
            preserveChain: true,
            materialized
          });
          return;
        }
        const selection = this.range();
        const op = {
          type: type === "insert" && selection.start < selection.end ? "replace" : type,
          range: selection,
          channels: this.target(),
          ...extra
        };
        if (["insert", "overwrite", "replace", "mix"].includes(type)) {
          if (!clipboard?.frames) throw Error("Copy an audio selection first.");
          op.clipboard = clipboard;
        }
        if (type === "cut") {
          clipboard = core().copy(this.doc, this.range(), this.target());
          for (const ed of liveEditors) ed.syncStructureClipboard?.();
        }
        if (type === "insertSilence") {
          op.frames = Math.max(
            1,
            Math.round(Number(this.silenceInput?.value || 1) * this.doc.sampleRate)
          );
          op.durationFrames = op.frames;
          op.durationSec = op.frames / this.doc.sampleRate;
        }
        if (type === "gain")
          op.db = Number.isFinite(extra.db) ? extra.db : Number(this.gainInput?.value || 0);
        if (type === "normalize") {
          const t = Number(this.peakInput?.value);
          op.targetDb = Number.isFinite(t) ? clamp(t, -60, 0) : -1;
        }
        if (type === "fadeIn" || type === "fadeOut")
          op.curve = extra.curve || this.fadeCurve?.value || "linear";
        if (type === "trimSilence" || type === "stripSilence") {
          const t = Number(this.silenceThreshold?.value),
            m = Number(this.silenceMinMs?.value);
          op.thresholdDb = Number.isFinite(t) ? clamp(t, -120, -6) : -50;
          op.minSilenceMs = Number.isFinite(m) ? clamp(m, 5, 60000) : 400;
          op.padMs = 20;
        }
        if (type === "swapChannels" && this.doc.channels.length < 2)
          throw Error("Swap L/R needs stereo audio.");
        if (type === "mix") {
          op.limitToSelection = true;
          op.existingGain = 1;
          op.insertGain = 1;
          op.crossfadeFrames = 0;
          op.clip = false;
        }
        const base = this.doc,
          label = this.operationLabel(type);
        const big =
          !!core().editSteps &&
          base.frames * base.channels.length >= SLICE_MIN_SAMPLES &&
          core().editSteps(base, op);
        if (big) {
          const out = await this.computeEdit(base, op, label);
          if (!out.next) return;
          if (
            this.doc !== base &&
            (this.doc?.channels !== base.channels || this.doc?.revision !== base.revision)
          )
            return;
          await this.publish(out.next, label + " applied", { materialized: out.materialized });
        } else await this.publish(core().edit(this.doc, op), label + " applied");
        if (
          this.activeWorkspace === "scratch" &&
          this.doc?.frames > 0 &&
          type !== "cut" &&
          autoWhole
        ) {
          // A whole-pad action stays visibly whole; never expand a deliberate subset.
          this.doc = core().setSelection(this.doc, 0, this.doc.frames);
          this.refresh(false);
          this.drawScratchpad();
        }
      } catch (error) {
        this.setStatus(error.message || String(error));
      }
    }
    operationLabel(type) {
      return (
        {
          copy: "Copy",
          cut: "Cut",
          insert: "Insert",
          overwrite: "Overwrite",
          replace: "Replace Selection",
          mix: "Mix Paste",
          delete: "Ripple Delete",
          trim: "Trim to Selection",
          silence: "Mute Selection",
          reverse: "Reverse",
          invert: "Invert Polarity",
          normalize: "Normalize Peak",
          dcRemove: "Remove DC",
          gain: "Amplify",
          fadeIn: "Fade In",
          fadeOut: "Fade Out",
          trimSilence: "Trim Silence (start / end)",
          stripSilence: "Strip Silence (gaps)",
          swapChannels: "Swap L ↔ R",
          insertSilence: "Insert Silence",
          split: "Add Split Marker",
          toMono: "Convert to Mono",
          toStereo: "Convert to Stereo",
          undo: "Undo",
          redo: "Redo"
        }[type] || type
      );
    }
    contextMenu(event) {
      if (!this.doc) return;
      const surface = event.currentTarget;
      const scratch = surface === this.scratchCanvas;
      if (scratch) {
        if (this.activeWorkspace !== "scratch") this.changeWorkspace("scratch");
      } else if (this.activeWorkspace === "scratch") this.changeWorkspace("project");
      if ((surface === this.options.detailCanvas || scratch) && this.paint?.contextMenu?.(event))
        return;
      if (
        !scratch &&
        surface !== this.options.overviewCanvas &&
        surface !== this.options.detailCanvas
      )
        return;
      const bounds = surface.getBoundingClientRect();
      if (!bounds.width) return;
      const sec = this.doc.sampleRate,
        full = { start: 0, end: this.doc.frames },
        zoom = this.doc.viewport;
      const display = scratch ? full : surface === this.options.overviewCanvas ? full : zoom;
      const fraction = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
      const at = clamp(
        Math.round(display.start + fraction * (display.end - display.start)),
        0,
        this.doc.frames
      );
      event.preventDefault();
      event.stopPropagation();
      // Scratch context preserves empty selection: choosing a command will visibly
      // promote the entire pad. The project keeps its original caret semantics.
      if (
        !scratch &&
        (at < this.doc.selection.start ||
          at > this.doc.selection.end ||
          this.doc.selection.start === this.doc.selection.end)
      ) {
        this.invalidate();
        this.doc = core().setSelection(this.doc, at, at);
        this.refresh(false);
        this.options.onViewChange?.();
      }
      this.contextTarget = surface;
      // A context menu is NOT an opened Wave Editor. The Import Audio owner
      // must continue drawing the purple mask until the editor is actually mounted.
      if (this.overlay) this.setEnabled(true);
      this.menuX = event.clientX;
      this.menuY = event.clientY;
      this.menuPage("root");
    }

    /* UNDO-STEPS-01: right-click on Undo / Redo: how many undo steps are kept. */
    undoStepsMenu(event) {
      event.preventDefault();
      event.stopPropagation();
      this.closeMenu();
      const opener = event.target?.closest?.("button") || this.undoApplyButton;
      const h = this.doc?.history,
        current = undoStepsSetting(),
        MB = (n) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
      const menu = $("div", {
        class: "xwe-menu",
        role: "menu",
        "aria-label": "Undo steps",
        "data-xwe-undo-steps-menu": "true"
      });
      this.menu = menu;
      menu.append($("div", { class: "xwe-menu-title" }, "Undo steps"));
      if (h)
        menu.append(
          $(
            "div",
            { class: "xwe-menu-title", "data-xwe-undo-steps-info": "true" },
            `Kept now: ${h.past.length} undo · ${h.future.length} redo · ${MB(h.bytes || 0)} (memory limit ${MB(h.maxBytes)})`
          )
        );
      const pick = (n) => {
        try {
          if (n) localStorage.setItem(UNDO_STEPS_KEY, String(n));
          else localStorage.removeItem(UNDO_STEPS_KEY);
        } catch {}
        if (this.doc) this.doc = core().limitHistory(this.doc, n || 64);
        this.closeMenu();
        this.refresh(false);
        this.setStatus(
          n
            ? `Undo keeps the last ${n} step${n > 1 ? "s" : ""}.`
            : "Undo steps: Auto (up to 64, limited by memory)."
        );
      };
      const row = (label, n) =>
        menu.append(
          button((current === n ? "✓ " : "   ") + label, () => pick(n), {
            role: "menuitemradio",
            "aria-checked": String(current === n),
            "data-xwe-undo-steps": String(n || "auto")
          })
        );
      row("Auto (up to 64, limited by memory)", null);
      for (const n of UNDO_STEP_CHOICES) row(n + (n === 1 ? " step" : " steps"), n);
      document.body.append(menu);
      const box = menu.getBoundingClientRect();
      menu.style.left = clamp(event.clientX, 8, Math.max(8, innerWidth - box.width - 8)) + "px";
      menu.style.top = clamp(event.clientY, 8, Math.max(8, innerHeight - box.height - 8)) + "px";
      this.menuOutside = (e) => {
        if (!menu.contains(e.target)) this.closeMenu();
      };
      this.menuKey = (e) => {
        const items = [...menu.querySelectorAll("button")],
          index = items.indexOf(document.activeElement);
        if (e.key === "Escape") {
          e.preventDefault();
          this.closeMenu();
          opener?.focus?.();
        }
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          items[(index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }
      };
      document.addEventListener("pointerdown", this.menuOutside, true);
      document.addEventListener("keydown", this.menuKey, true);
      menu.querySelector('[aria-checked="true"]')?.focus() || menu.querySelector("button")?.focus();
    }
    closeMenu() {
      this.menu?.remove();
      this.menu = null;
      if (this.menuOutside) document.removeEventListener("pointerdown", this.menuOutside, true);
      if (this.menuKey) document.removeEventListener("keydown", this.menuKey, true);
    }
    menuPage(page) {
      this.closeMenu();
      const menu = $("div", {
        class: "xwe-menu",
        role: "menu",
        "aria-label": "Wave Editor Context Menu"
      });
      this.menu = menu;
      const row = (label, action) =>
        menu.append(
          button(
            label,
            () => {
              this.closeMenu();
              action();
            },
            { role: "menuitem" }
          )
        );
      if (page !== "root") row("‹ Back", () => this.menuPage("root"));
      menu.append(
        $("div", { class: "xwe-menu-title" }, page === "root" ? "Wave Editor · Selection" : page)
      );
      if (page === "root") {
        if (root.__XenDesktop?.wavePlugin && !this.vstPluginsLoaded)
          void this.refreshVstPlugins(false);
        row("Open Editor & Effect Chain", () => this.open());
        row("Edit ›", () => this.menuPage("Edit"));
        for (const c of [...new Set(selectableEffects().map(category))])
          if (c !== "Stereo & Channels") row(c + " ›", () => this.menuPage(c));
        row("Stereo & Channels ›", () => this.menuPage("Stereo & Channels"));
        row("Analyze · Peaks / RMS / Loudness", () => {
          this.open();
          this.analyze();
        });
        row("Export Audio (WAV / FLAC)", () => {
          this.open();
          void this.downloadWav();
        });
      } else if (page === "Edit") {
        for (const key of [
          "undo",
          "redo",
          "copy",
          "cut",
          "insert",
          "overwrite",
          "mix",
          "delete",
          "trim",
          "split",
          "insertSilence",
          "silence",
          "reverse",
          "invert",
          "normalize",
          "dcRemove",
          "fadeIn",
          "fadeOut",
          "trimSilence",
          "stripSilence"
        ])
          row(this.operationLabel(key), () => {
            if (key === "insertSilence") {
              this.open();
              this.runEdit("insertSilence");
            } else if (key === "mix") {
              this.open();
              this.openMixPane();
            } else this.runEdit(key);
          });
        row("Structure Transfer (Clipboard → Selection)", () => {
          this.open();
          this.openStructurePanel();
        });
        row("Envelope", () => this.openVolumeEnvelope());
      } else if (page === "VST3 / LV2 / AU Plug-ins") {
        if (this.vstPlugins?.length) {
          for (const p of this.vstPlugins)
            row(
              p.name + (p.format ? " · " + p.format : "") + (p.vendor ? " (" + p.vendor + ")" : ""),
              () => {
                this.open();
                this.addVstPlugin(p);
              }
            );
        } else
          row("No effect plug-ins scanned yet — Add empty stage", () => {
            this.open();
            this.addVstPlugin();
          });
        row("Scan for VST3 / LV2 / AU Plug-ins…", () => {
          root.__XenDesktop?.scanPlugins?.();
        });
      } else if (page === "Stereo & Channels") {
        row("Both Channels Linked", () => {
          this.open();
          this.setChannel("all");
        });
        row("Edit L Only", () => {
          this.open();
          this.setChannel("L");
        });
        if (this.doc.channels.length > 1)
          row("Edit R Only", () => {
            this.open();
            this.setChannel("R");
          });
        row("Convert to Mono", () => this.runEdit("toMono"));
        row("Convert to Stereo", () => this.runEdit("toStereo"));
        if (this.doc.channels.length > 1) row("Swap L ↔ R", () => this.runEdit("swapChannels"));
        for (const effect of selectableEffects().filter((x) => category(x) === page))
          row(displayEffect(effect), () => {
            this.open();
            this.addNode(effect.type);
          });
      } else
        for (const effect of selectableEffects().filter((x) => category(x) === page))
          row(displayEffect(effect), () => {
            this.open();
            this.addNode(effect.type);
          });
      document.body.append(menu);
      const box = menu.getBoundingClientRect();
      menu.style.left = clamp(this.menuX, 8, Math.max(8, innerWidth - box.width - 8)) + "px";
      menu.style.top = clamp(this.menuY, 8, Math.max(8, innerHeight - box.height - 8)) + "px";
      this.menuOutside = (e) => {
        if (!menu.contains(e.target)) this.closeMenu();
      };
      this.menuKey = (e) => {
        const items = [...menu.querySelectorAll("button")],
          index = items.indexOf(document.activeElement);
        if (e.key === "Escape") {
          e.preventDefault();
          this.closeMenu();
          this.contextTarget?.focus?.();
        }
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          items[(index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }
        if (e.key === "ArrowLeft" && page !== "root") {
          e.preventDefault();
          this.menuPage("root");
        }
      };
      document.addEventListener("pointerdown", this.menuOutside, true);
      document.addEventListener("keydown", this.menuKey, true);
      menu.querySelector("button")?.focus();
    }
