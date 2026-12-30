/**
 * Material Forge — Raw Audio Intake, Microphone Capture & Loop Trim Editor
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   - __createForgeMicCapture (browser microphone recording lifecycle)
 *   - lGe (raw audio loop workspace & material intake gateway)
 *   - RGe (detail/overview waveform viewport, fine trim handles & live loop seek)
 */
/**
 * Records the microphone and hands the finished file to the intake. Every start gets a number (`token`); whatever
 * answers late, after a cancel or a new start, finds a newer number and is dropped.
 * @param {object} options
 * @param {(file: File) => any} options.onFile false = the room could not read it
 * @param {(state: import('../ts/forge/materialIntake').MicState) => void} [options.onState]
 * @param {MediaDevices} [options.mediaDevices]
 * @param {any} [options.Recorder] MediaRecorder
 * @param {boolean} [options.secure]
 * @param {number} [options.maxSeconds]
 * @returns {import('../ts/forge/materialIntake').MicCapture}
 */
function __createForgeMicCapture({
  onFile,
  onState = /** @type {(state: import('../ts/forge/materialIntake').MicState) => void} */ (() => {}),
  mediaDevices = navigator.mediaDevices,
  Recorder = globalThis.MediaRecorder,
  secure = globalThis.isSecureContext !== false,
  maxSeconds = 60
}) {
  let phase = "idle",
    generation = 0,
    disposed = false,
    /** @type {MediaStream | null} */ stream = null,
    /** @type {(MediaRecorder & { __xenInputChannelCount?: number | null }) | null} */ recorder = null,
    /** @type {any} timer ids */ tick = null,
    /** @type {any} */ limit = null,
    started = 0;
  const notify = (/** @type {string} */ next, message = "", seconds = 0) => {
    phase = next;
    if (!disposed) onState({ phase, message, seconds });
  };
  const clearTimers = () => {
    clearInterval(tick);
    clearTimeout(limit);
    tick = limit = null;
  };
  const release = () => {
    clearTimers();
    if (recorder) {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
      try {
        if (recorder.state !== "inactive") recorder.stop();
      } catch {}
      recorder = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
      stream = null;
    }
  };
  const messageFor = (/** @type {any} */ error) =>
    error?.name === "NotAllowedError" || error?.name === "SecurityError"
      ? "Microphone access was denied. Please allow microphone access in your browser and try again."
      : error?.name === "NotFoundError"
        ? "No microphone found. Please connect a microphone and try again."
        : error?.name === "NotReadableError" || error?.name === "AbortError"
          ? "The microphone could not be started (another program or a running tab / screen share is holding it). Stop the Speaker Sound recording, then choose Microphone again."
          : error?.message || "Microphone recording failed.";
  const fail = (/** @type {any} */ error, /** @type {number} */ token) => {
    if (disposed || token !== generation) return;
    generation++;
    release();
    notify("failed", messageFor(error));
    /* MIC-PROMPT-01: "denied" without any question means the browser holds a stored Block for this page; say so and where to undo it */
    if (error?.name === "NotAllowedError" || error?.name === "SecurityError") {
      try {
        navigator.permissions?.query({ name: /** @type {any} */ ("microphone") }).then(
          (st) => {
            if (disposed || phase !== "failed") return;
            if (st.state === "denied")
              notify(
                "failed",
                "The browser has this page\u2019s microphone on “Blocked”, so it does not ask. Click the lock / site-settings icon in the address bar, set Microphone to Allow (or “Ask”), then reload the page and choose Microphone again."
              );
            /* a 'prompt' state that is refused WITHOUT a question is Chromium's temporary auto-block after a question was dismissed several times (Opera / Opera GX / Chrome / Edge:
         "Permission dismissed"); it lifts by itself after days, or at once when the microphone is set explicitly to Allow */
            else if (st.state === "prompt")
              notify(
                "failed",
                "The browser refused without asking" +
                  (error?.message ? " (“" + error.message + "”)" : "") +
                  ". After a question was closed several times, Opera / Chrome stop asking for a while. Fix: click the site icon left in the address bar → Site settings → Microphone → Allow (not “Ask”), reload, choose Microphone again."
              );
          },
          () => {}
        );
      } catch {}
    }
  };
  function cancel() {
    if (disposed || !["requesting", "recording"].includes(phase)) return;
    generation++;
    release();
    notify("idle", "Recording discarded.");
  }
  function stop() {
    if (disposed || phase !== "recording") return;
    clearTimers();
    notify("processing", "Importing the recording as audio …");
    {
      const token = generation;
      setTimeout(() => {
        if (!disposed && token === generation && phase === "processing")
          fail(Error("Importing the recording did not finish. Please record again."), token);
      }, 45000);
    }
    try {
      if (recorder?.state !== "inactive") /** @type {MediaRecorder} */ (recorder).stop();
    } catch (error) {
      fail(error, generation);
    }
  }
  async function start() {
    if (disposed || !["idle", "failed"].includes(phase)) return;
    if (!secure || !mediaDevices?.getUserMedia) {
      notify(
        "failed",
        "Microphone recording requires HTTPS or localhost and a browser that supports microphone input."
      );
      return;
    }
    if (!Recorder) {
      notify(
        "failed",
        "This browser does not support microphone recording. Audio file import is still available."
      );
      return;
    }
    const token = ++generation;
    notify("requesting", "Please allow microphone access in your browser.");
    /* MIC-WAIT-01: some browsers (Opera GX) never answer a blocked request – no question, no refusal. After 10 s the wait ends with a message; nothing stays stuck. */
    const waitLimit = setTimeout(() => {
      if (!disposed && token === generation && phase === "requesting") {
        generation++;
        release();
        notify(
          "failed",
          "The browser did not answer the microphone request (no question appeared). Click the site icon left in the address bar → Site settings → Microphone → Allow, reload, and choose Microphone again. Speaker Sound (Line-In) works independently of this."
        );
      }
    }, 10000);
    try {
      /* MIC-RETRY-01: Opera GX (and others) can leave the input in a broken state after a tab / screen share (Line-In): NotReadable / Abort / Overconstrained.
        The microphone is then asked again, a moment later and with the plainest request; a real "denied" or "no device" is not retried. */
      let /** @type {MediaStream | undefined} */ acquired;
      {
        const ask = (/** @type {MediaStreamConstraints} */ c) => mediaDevices.getUserMedia(c);
        try {
          acquired = await ask({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
            video: false
          });
        } catch (first) {
          if (["NotAllowedError", "SecurityError", "NotFoundError"].includes(first?.name))
            throw first;
          await new Promise((r) => setTimeout(r, 350));
          if (disposed || token !== generation) return;
          try {
            acquired = await ask({ audio: true });
          } catch (second) {
            if (["NotAllowedError", "SecurityError", "NotFoundError"].includes(second?.name))
              throw second;
            await new Promise((r) => setTimeout(r, 700));
            if (disposed || token !== generation) return;
            acquired = await ask({ audio: {} });
          }
        }
      }
      clearTimeout(waitLimit);
      if (disposed || token !== generation) {
        acquired.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = acquired;
      const mime = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((type) =>
        Recorder.isTypeSupported?.(type)
      );
      recorder = mime ? new Recorder(stream, { mimeType: mime }) : new Recorder(stream);
      const reportedChannels =
        Number(stream.getAudioTracks()[0]?.getSettings?.().channelCount) || null;
      /** @type {any} */ (recorder).__xenInputChannelCount = reportedChannels;
      const current = /** @type {MediaRecorder & { __xenInputChannelCount?: number | null }} */ (recorder),
        /** @type {Blob[]} */ chunks = [];
      let finished = false;
      current.ondataavailable = (event) => {
        if (token === generation && event.data?.size) chunks.push(event.data);
      };
      current.onerror = (/** @type {any} */ event) =>
        fail(event.error || Error("Microphone recording was interrupted."), token);
      current.onstop = async () => {
        if (finished || disposed || token !== generation) return;
        finished = true;
        const type = current.mimeType || chunks[0]?.type || "audio/webm";
        release();
        notify("processing", "Importing the recording as audio …");
        try {
          if (!chunks.length) throw Error("The recording contains no audio. Please record again.");
          const extension = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "webm";
          const stamp = new Date().toISOString().replace(/[:.]/g, "-");
          let file = new File(chunks, "Microphone_" + stamp + "." + extension, { type });
          // Only a genuinely mono input track may require decoding a wrongly
          // stereo-tagged MediaRecorder container back into mono for the editor.
          // Never silently downmix a genuinely stereo microphone.
          if (current.__xenInputChannelCount === 1) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) {
              const context = new AC();
              try {
                const decoded = await context.decodeAudioData(await file.arrayBuffer());
                if (decoded.numberOfChannels > 1) {
                  const mono = new Float32Array(decoded.length);
                  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
                    const src = decoded.getChannelData(ch);
                    for (let i = 0; i < mono.length; i++)
                      mono[i] += src[i] / decoded.numberOfChannels;
                  }
                  const wav = xt.encodeSamplesToWAV(mono, decoded.sampleRate);
                  file = new File([wav], "Microphone_" + stamp + ".wav", { type: "audio/wav" });
                }
              } finally {
                await context.close();
              }
            }
          }
          const loaded = await onFile(file);
          if (disposed || token !== generation) return;
          if (loaded === false)
            throw Error(
              "The recording could not be imported. Please record again or import an audio file."
            );
          notify(
            "idle",
            "Recording loaded as a donor source. Select a region in the mask below and preview the donor."
          );
        } catch (error) {
          fail(error, token);
        }
      };
      current.start(250);
      started = performance.now();
      notify("recording", "Microphone recording in progress.", 0);
      tick = setInterval(() => {
        if (token === generation && phase === "recording")
          notify(
            "recording",
            "Microphone recording in progress.",
            Math.min(maxSeconds, (performance.now() - started) / 1000)
          );
      }, 250);
      limit = setTimeout(stop, maxSeconds * 1000);
      for (const track of stream.getAudioTracks()) track.onended = stop;
    } catch (error) {
      fail(error, token);
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    generation++;
    release();
  }
  return { start, stop, cancel, dispose };
}
/** @param {{ onFile: (file: File) => any, disabled?: boolean, onBusyChange?: (busy: boolean) => void, compact?: boolean }} props */
function __ForgeMicrophoneIntake({ onFile, disabled = false, onBusyChange, compact = false }) {
  const [state, setState] = P.useState({ phase: "idle", message: "", seconds: 0 }),
    owner = P.useRef(/** @type {import('../ts/forge/materialIntake').MicCapture | null} */ (null)),
    element = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    importRef = P.useRef(onFile);
  importRef.current = onFile;
  P.useEffect(() => {
    const capture = __createForgeMicCapture({
      onFile: (file) => importRef.current(file),
      onState: setState
    });
    owner.current = capture;
    const unwatch = __forgeObserveIntakeVisibility(element.current, () => capture.cancel());
    return () => {
      owner.current = null;
      unwatch();
      capture.dispose();
    };
  }, []);
  const [menu, setMenu] = P.useState(false),
    menuEl = P.useRef(/** @type {HTMLDivElement | null} */ (null));
  /* MIC-MENU-01: the rack clips (overflow) whatever hangs below the button, so the menu lives in a fixed layer on the page, under the button (above it when there is no room) */
  const __menuPos = () => {
    const b = element.current?.getBoundingClientRect();
    if (!b) return { position: "fixed", left: 8, top: 8, zIndex: 2147482000 };
    const w = 230,
      left = Math.max(8, Math.min(b.left, innerWidth - w - 8)),
      below = innerHeight - b.bottom - 8;
    return below >= 130
      ? { position: "fixed", left, top: b.bottom + 4, zIndex: 2147482000 }
      : { position: "fixed", left, bottom: innerHeight - b.top + 4, zIndex: 2147482000 };
  };
  P.useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(false);
    addEventListener("scroll", close, true);
    addEventListener("resize", close);
    return () => {
      removeEventListener("scroll", close, true);
      removeEventListener("resize", close);
    };
  }, [menu]);
  const recording = state.phase === "recording",
    requesting = state.phase === "requesting",
    processing = state.phase === "processing",
    busy = recording || requesting || processing;
  P.useEffect(() => {
    if (!menu) return;
    const off = (/** @type {any} */ ev) => {
      if (!element.current?.contains(ev.target) && !menuEl.current?.contains(ev.target))
        setMenu(false);
    };
    document.addEventListener("pointerdown", off, true);
    return () => document.removeEventListener("pointerdown", off, true);
  }, [menu]);
  /* MIC-WAIT-01: only a running recording / import locks the intake (source picker, Import Audio). A pending browser question does not: a browser that never answers (Opera GX) locked the whole page. */
  const locks = recording || processing;
  P.useEffect(() => {
    onBusyChange?.(locks);
  }, [locks, onBusyChange]);
  return u.jsxs("div", {
    ref: element,
    "data-forge-microphone": state.phase,
    className: compact ? "xen-rack-microphone" : "",
    style: compact
      ? undefined
      : { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, maxWidth: 440 },
    children: [
      u.jsx("button", {
        type: "button",
        disabled: processing || (!busy && disabled),
        onClick: () =>
          recording
            ? owner.current?.stop()
            : compact
              ? setMenu((m) => !m)
              : requesting
                ? owner.current?.cancel()
                : owner.current?.start(),
        className: recording ? "xen-enough-finish" : undefined,
        "aria-label": recording
          ? "Finish and import microphone recording"
          : requesting
            ? "Cancel microphone request"
            : processing
              ? "Importing microphone recording"
              : "Microphone",
        style: {
          border: "1px solid " + (recording ? "#f87171" : "#3f6e77"),
          borderRadius: 5,
          padding: "6px 9px",
          background: recording ? "#6b1620" : "#10232a",
          color: "#e5f6f5",
          opacity: processing || (!busy && disabled) ? 0.5 : 1
        },
        title:
          state.message ||
          "Mic/Line-In: record the Microphone, or Speaker Sound (Line-In / loopback, lossless)",
        children: recording
          ? u.jsxs("span", {
              className: "xen-enough-layers",
              children: [
                u.jsx("span", {
                  className: "xen-enough-veil xen-enough-veil--left",
                  "aria-hidden": "true"
                }),
                u.jsx("span", {
                  className: "xen-enough-veil xen-enough-veil--right",
                  "aria-hidden": "true"
                }),
                u.jsx("span", { className: "xen-enough-ripples", "aria-hidden": "true" }),
                u.jsx("span", { className: "xen-enough-filaments", "aria-hidden": "true" }),
                u.jsx("span", {
                  className: "xen-enough-legend",
                  children: "🎙 Enough! · " + state.seconds.toFixed(1) + " s"
                })
              ]
            })
          : requesting
            ? "🎙 Cancel"
            : processing
              ? "🎙 Importing…"
              : compact && state.phase === "failed"
                ? "⚠ Microphone"
                : compact
                  ? "🎙 Mic/Line-In"
                  : "🎙 Microphone"
      }),
      menu &&
        !recording &&
        !processing &&
        typeof document !== "undefined" &&
        ao.createPortal(
          u.jsxs("div", {
            role: "menu",
            "data-forge-mic-menu": "true",
            className: "xen-mic-menu",
            ref: menuEl,
            style: __menuPos(),
            children: [
              state.phase === "failed" && state.message
                ? u.jsx("div", {
                    role: "status",
                    "data-forge-mic-error": "true",
                    className: "xen-mic-error",
                    children: state.message
                  })
                : null,
              u.jsx("button", {
                type: "button",
                role: "menuitem",
                title: "Voice / instrument through the microphone",
                onClick: () => {
                  setMenu(false);
                  if (requesting) owner.current?.cancel();
                  else owner.current?.start();
                },
                children: requesting ? "■ Cancel the microphone request" : "🎙 Microphone"
              }),
              u.jsx("button", {
                type: "button",
                role: "menuitem",
                "data-forge-line-in": "true",
                title:
                  "Line-In: record what your speakers play (a browser tab such as YouTube, the system sound, or a line / loopback input), lossless, 32-bit float stereo",
                onClick: () => {
                  setMenu(false);
                  if (requesting) owner.current?.cancel();
                  window.dispatchEvent(new CustomEvent("xensonar:forge:linein-open"));
                },
                children: "↺ Speaker Sound (Line-In)"
              })
            ]
          }),
          document.body
        ),
      ,
      recording &&
        u.jsx("button", {
          type: "button",
          onClick: () => owner.current?.cancel(),
          className: "rounded border border-neutral-600 px-2 py-1 text-neutral-300",
          "aria-label": "Discard microphone recording",
          children: compact ? "×" : "Discard"
        }),
      u.jsx("span", {
        role: "status",
        "aria-live": recording ? "off" : "polite",
        className: compact ? "sr-only" : "",
        style: compact
          ? undefined
          : {
              fontSize: 10,
              color: state.phase === "failed" ? "#fca5a5" : "#94a3b8",
              maxWidth: 260
            },
        children: state.message || "Voice / microphone · up to 60 s"
      })
    ]
  });
}
/**
 * Calls back as soon as the element is no longer on screen, whichever ancestor hid it. Returns the way to stop.
 * @param {HTMLElement | null} element
 * @param {() => void} onHidden
 * @returns {() => void}
 */
function __forgeObserveIntakeVisibility(element, onHidden) {
  const /** @type {HTMLElement[]} */ ancestors = [];
  for (let node = element; node; node = node.parentElement) ancestors.push(node);
  const hidden = () =>
    ancestors.some(
      (node) =>
        node.hidden ||
        node.getAttribute("aria-hidden") === "true" ||
        getComputedStyle(node).display === "none" ||
        getComputedStyle(node).visibility === "hidden"
    );
  const observer =
    typeof MutationObserver === "function"
      ? new MutationObserver(() => {
          if (hidden()) onHidden();
        })
      : null;
  if (observer)
    for (const node of ancestors)
      if (node instanceof Node)
        observer.observe(node, {
          attributes: true,
          attributeFilter: ["class", "style", "hidden", "aria-hidden"]
        });
  window.addEventListener("pagehide", onHidden);
  return () => {
    observer?.disconnect();
    window.removeEventListener("pagehide", onHidden);
  };
}
function __audioCarrierWorkerMain() {
  const tools = __forgeGestaltToolsFactory(Math.PI * 2, { resamplingPhases: 64 }, (v, a, b) =>
    Math.max(a, Math.min(b, v))
  );
  const analyzer = __audioCarrierAnalysisFactory(tools);
  onmessage = ({ data }) => {
    try {
      postMessage({ result: analyzer.analyze(data, (progress) => postMessage({ progress })) });
    } catch (error) {
      postMessage({ error: error?.message || String(error) });
    }
  };
}
/** @returns {Promise<import('../ts/forge/materialIntake').CarrierExtraction>} */
function __audioCarrierAnalyze(/** @type {Xen.SourceAsset | null | undefined} */ source, /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ range, /** @type {import('../ts/forge/materialIntake').CarrierExtraction['settings']} */ options, /** @type {import('../ts/runtime/job').JobControl} */ { signal, onProgress = () => {} } = {}) {
  if (signal?.aborted) return Promise.reject(new DOMException("Cancelled", "AbortError"));
  const rate = /** @type {number} */ (source?.sampleRate),
    start = Math.round(range?.startSec * rate),
    end = Math.min(
      source?.monoSamples?.length ?? 0,
      Math.round((range?.startSec + range?.durationSec) * rate)
    );
  if (
    !Number.isFinite(rate) ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end <= start ||
    range.durationSec < 0.12 ||
    range.durationSec > 60
  )
    return Promise.reject(Error("Please select an audio region between 0.12 and 60 seconds."));
  let /** @type {string} */ code, /** @type {Float32Array} */ samples;
  try {
    const __carrierFactory = __xenLoadChunk("wave-analysis").carrierAnalysisFactory;
    code = [
      __forgeGestaltToolsFactory.toString(),
      __carrierFactory.toString(),
      "(" + __audioCarrierWorkerMain.toString() + ")();"
    ].join("\n");
    samples = /** @type {Xen.SourceAsset} */ (source).monoSamples.slice(start, end);
  } catch (error) {
    return Promise.reject(error);
  }
  return __xenRunBlobWorker({
    code,
    payload: { samples, sampleRate: rate, options },
    transfer: [samples.buffer],
    signal,
    onProgress,
    timeoutMs: 120000,
    timeoutMessage: "Analysis is taking too long. Please select a shorter region.",
    errorMessage: "Audio analysis failed."
  });
}
/** The notes found as a melodic loop that lasts exactly as long as the recording: bars rounded, tempo adapted. */
function __audioCarrierDocument(/** @type {import('../ts/forge/materialIntake').CarrierExtraction} */ result, /** @type {Xen.MaterialExport} */ material) {
  const duration = result.durationSec,
    reference = Math.max(40, material.bpm || 108),
    baseBeats = Math.max(1, material.beatsPerBar || 4);
  const beatsPerBar =
    duration < (baseBeats * 60) / reference
      ? Math.max(1, Math.min(baseBeats, Math.round((duration * reference) / 60)))
      : baseBeats;
  const bars = Da(Math.round((duration * reference) / (60 * beatsPerBar))),
    durationBeats = bars * beatsPerBar,
    bpm = (durationBeats * 60) / duration;
  return {
    target: "legacy",
    transferVersion: 3,
    origin: "audio-to-carrier",
    name: "Audio Carrier",
    role: "loop",
    bars,
    beatsPerBar,
    bpm,
    durationSec: duration,
    guideSegments: 4,
    guideMarkers: [0.25, 0.5, 0.75],
    carrier: {
      version: "melodic-carrier-v1",
      origin: "audio-to-carrier",
      durationBeats,
      tracks: [{ id: "audio-carrier", label: "Audio to Carrier", enabled: true }],
      notes: result.notes.map((note) => ({
        id: note.id,
        voiceId: note.id,
        trackId: "audio-carrier",
        startBeat: (note.startSec * bpm) / 60,
        durationBeats: ((note.endSec - note.startSec) * bpm) / 60,
        pitchHz: note.pitchHz,
        gainCurve: [0.65, 0.65],
        fadeInBeats: (Math.min(0.008, (note.endSec - note.startSec) * 0.1) * bpm) / 60,
        fadeOutBeats: (Math.min(0.008, (note.endSec - note.startSec) * 0.1) * bpm) / 60
      }))
    }
  };
}
function __ForgeDetuneControl() {
  const mode = __useForgeListeningMode(),
    route = pe((state) => __f333Route(state)),
    amount = pe((state) => __forgeDetuneAmount(state.spectralData?.carrierDetune));
  const last = P.useRef(0.5),
    drag = P.useRef(false);
  if (amount !== 0) last.current = amount;
  if (mode.value === "donor" || !["carrier", "hearing"].includes(route)) return null;
  const update = (next, undo = true) => {
    const state = pe.getState();
    if (undo) state.pushUndo();
    state.spectralData.carrierDetune = __forgeDetuneAmount(next);
    state.triggerRender();
    if (!drag.current) __f333PersistNow();
  };
  /* FORGE-DETUNE-02: the slider is always there; its middle (0) is the melody as it really sounds, with its correct intervals. A marker sits on the middle and the control turns green there;
    clicking the marker or double-clicking the slider returns to 0 at once. A tiny detune stays possible: the slider has 0.1 % steps and only a hair's breadth around 0 (0.3 %) is magnetic. */
  const zero = amount === 0,
    SNAP = 0.3,
    pct = Math.round(amount * 1000) / 10,
    shown = Math.abs(pct);
  return u.jsxs("div", {
    "data-forge-detune": true,
    style: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
    children: [
      u.jsx("button", {
        type: "button",
        "aria-pressed": !zero,
        onClick: () => update(zero ? last.current : 0),
        title:
          "Detune · bends the frequency space around the middle: right = compress, left = spread. The Hz numbers on the left show what each row will sound like. 0 = the melody as drawn, with its correct intervals.",
        className:
          "h-8 rounded border px-2 text-xs " +
          (!zero
            ? "border-amber-400 bg-amber-900 text-amber-100"
            : "border-neutral-700 bg-neutral-900 text-neutral-300"),
        children: "Detune"
      }),
      u.jsxs("label", {
        style: {
          display: "flex",
          gap: 6,
          alignItems: "center",
          flexWrap: "wrap",
          fontSize: 10,
          flex: "1 1 100%",
          minWidth: 0
        },
        children: [
          u.jsx("span", { style: { color: "#a3a3a3" }, children: "spread" }),
          u.jsxs("span", {
            style: {
              position: "relative",
              flex: "1 1 150px",
              display: "flex",
              alignItems: "center"
            },
            children: [
              u.jsx("input", {
                type: "range",
                min: -100,
                max: 100,
                step: 0.1,
                value: pct,
                "aria-label":
                  "Detune amount (left spread, right compress, middle = original tuning)",
                title:
                  "Left: spread the frequency space wider · right: compress it · the middle (0) is the original tuning · double-click or the marker returns to 0 · 0.1 % steps for a subtle detune",
                style: { width: "100%", accentColor: zero ? "#34d399" : "#fbbf24" },
                onPointerDown: () => {
                  pe.getState().pushUndo();
                  drag.current = true;
                },
                onPointerUp: () => {
                  drag.current = false;
                  __f333PersistNow();
                },
                onPointerCancel: () => {
                  drag.current = false;
                  __f333PersistNow();
                },
                onBlur: () => {
                  drag.current = false;
                  __f333PersistNow();
                },
                onDoubleClick: () => update(0, true),
                onChange: (event) => {
                  let v = Number(event.currentTarget.value);
                  if (Math.abs(v) <= SNAP) v = 0;
                  if (Math.abs(v / 100 - amount) > 1e-9) update(v / 100, !drag.current);
                }
              }),
              u.jsx("button", {
                type: "button",
                "data-forge-detune-zero": zero ? "on" : "off",
                "aria-label": "Detune 0: original tuning",
                title: zero
                  ? "0 · the melody as it really sounds"
                  : "Back to 0 · the original tuning",
                onClick: () => update(0),
                style: {
                  position: "absolute",
                  left: "50%",
                  top: -9,
                  transform: "translateX(-50%)",
                  width: 14,
                  height: 8,
                  padding: 0,
                  border: 0,
                  background: "transparent",
                  cursor: "pointer",
                  color: zero ? "#34d399" : "#a3a3a3",
                  fontSize: 9,
                  lineHeight: "8px"
                },
                children: zero ? "▼" : "▽"
              })
            ]
          }),
          u.jsx("span", { style: { color: "#a3a3a3" }, children: "compress" }),
          u.jsx("output", {
            "data-forge-detune-readout": zero ? "zero" : amount < 0 ? "spread" : "compress",
            style: {
              flex: "1 1 100%",
              textAlign: "center",
              color: zero ? "#34d399" : "#fbbf24",
              fontWeight: zero ? 600 : 400
            },
            children: zero
              ? "0 % · original tuning ✓"
              : (amount < 0 ? "spread " : "compress ") + shown + " %"
          })
        ]
      })
    ]
  });
}
/**
 * @param {object} props
 * @param {Xen.SourceAsset | null | undefined} props.source
 * @param {import('../ts/wave/editorAndPaint').SecondsRange | null | undefined} props.range the purple mask
 * @param {boolean} [props.disabled]
 * @param {(busy: boolean) => void} [props.onBusyChange]
 * @returns {import('../ts/forge/materialIntake').CarrierController}
 */
function __useAudioToCarrierController({ source, range, disabled = false, onBusyChange }) {
  const [status, setStatus] = P.useState({ phase: "idle", progress: 0, message: "" }),
    [settings, setSettings] = P.useState({
      voices: 4,
      strictness: 0.5,
      noiseDb: -46,
      minimumMs: 90,
      register: "standard"
    });
  const controller = P.useRef(/** @type {AbortController | null} */ (null)),
    generation = P.useRef(0),
    input = P.useRef(/** @type {{ source: Xen.SourceAsset | null | undefined; start?: number; duration?: number; range: import('../ts/wave/editorAndPaint').SecondsRange | null | undefined }} */ (/** @type {unknown} */ (null))),
    settingsRef = P.useRef(settings),
    busyRef = P.useRef(false),
    disabledRef = P.useRef(disabled),
    onFailRef = P.useRef(/** @type {(() => void) | null} */ (null));
  input.current = { source, start: range?.startSec, duration: range?.durationSec, range };
  settingsRef.current = settings;
  disabledRef.current = disabled;
  const busy = status.phase === "analyzing";
  busyRef.current = busy;
  const cancel = P.useCallback(() => {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    setStatus((previous) =>
      previous.phase === "analyzing"
        ? { phase: "idle", progress: 0, message: "Analysis canceled; carrier unchanged." }
        : previous
    );
  }, []);
  const updateSettings = P.useCallback((/** @type {Partial<import('../ts/forge/materialIntake').CarrierFilters>} */ patch) => {
    setSettings((value) => ({ ...value, ...patch }));
  }, []);
  P.useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  P.useEffect(() => {
    cancel();
    setStatus({ phase: "idle", progress: 0, message: "" });
  }, [source, range?.startSec, range?.durationSec, cancel]);
  P.useEffect(() => {
    if (disabled) cancel();
  }, [disabled, cancel]);
  P.useEffect(
    () => () => {
      generation.current++;
      controller.current?.abort();
    },
    []
  );
  const transform = P.useCallback(async (/** @type {import('../ts/wave/editorAndPaint').SecondsRange | null} */ rangeOverride = null) => {
    /* SEND-MT-01: the Send menu's Full Track scope analyses the whole source instead of the purple mask */
    const base = input.current,
      curSettings = settingsRef.current,
      cur =
        rangeOverride && base?.source
          ? {
              ...base,
              start: rangeOverride.startSec,
              duration: rangeOverride.durationSec,
              range: rangeOverride
            }
          : base;
    if (busyRef.current || disabledRef.current || !cur?.source || !cur?.range) return false;
    const token = ++generation.current,
      abort = new AbortController();
    controller.current = abort;
    const captured = { source: cur.source, start: cur.start, duration: cur.duration },
      version = pe.getState().renderVersion;
    setStatus({
      phase: "analyzing",
      progress: 0,
      message: "Analyzing pitches in the background …"
    });
    try {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (abort.signal.aborted) return false;
      const register =
        curSettings.register === "deep"
          ? { minHz: 35, maxHz: 1200 }
          : curSettings.register === "high"
            ? { minHz: 100, maxHz: 3000 }
            : { minHz: 65, maxHz: 1600 };
      const result = await __audioCarrierAnalyze(
        cur.source,
        cur.range,
        { ...curSettings, ...register },
        {
          signal: abort.signal,
          onProgress: (/** @type {number} */ progress) => {
            if (token === generation.current)
              setStatus({
                phase: "analyzing",
                progress,
                message: "Analyzing pitches in the background …"
              });
          }
        }
      );
      if (token !== generation.current) return false;
      const current = input.current;
      if (
        current.source !== captured.source ||
        (!rangeOverride &&
          (current.start !== captured.start || current.duration !== captured.duration)) ||
        pe.getState().renderVersion !== version
      )
        throw Error("Source, selection, or carrier has changed. Please run the analysis again.");
      if (!result.notes.length)
        throw Error(
          "No stable notes detected. Lower the noise threshold or strictness, or select a clearer audio region."
        );
      const transfer = __audioCarrierDocument(result, pe.getState().materialExport);
      transfer.name = (cur.source.fileName || "Audio").replace(/\.[^.]+$/, "") + " · Carrier";
      transfer.carrier.extraction = {
        algorithm: "harmonic-pitch-skeleton-v1",
        settings: result.settings,
        sourceName: cur.source.fileName || "Audio",
        startSec: cur.range.startSec,
        durationSec: result.durationSec
      };
      __f334CommitCarrier(transfer, {
        neutral: true,
        message: "Audio converted to neutral pitch lines."
      });
      __f333PersistNow();
      setStatus({
        phase: "idle",
        progress: 1,
        message:
          result.notes.length +
          " pitch lines imported · sound engine preserved · Undo restores the previous figure."
      });
      requestAnimationFrame(() =>
        document
          .querySelector("#spectralforge-station-draw")
          ?.scrollIntoView({ block: "start", behavior: "auto" })
      );
      return true;
    } catch (error) {
      if (token === generation.current && error?.name !== "AbortError") {
        setStatus({
          phase: "failed",
          progress: 0,
          message: error.message || "Audio analysis failed."
        });
        onFailRef.current?.();
      }
      return false;
    } finally {
      if (token === generation.current) controller.current = null;
    }
  }, []);
  const setOnFail = P.useCallback((/** @type {(() => void) | null} */ fn) => {
    onFailRef.current = fn;
  }, []);
  return P.useMemo(
    () => ({ status, settings, busy, cancel, transform, updateSettings, setOnFail }),
    [status, settings, busy, cancel, transform, updateSettings, setOnFail]
  );
}
/**
 * @param {object} props
 * @param {Xen.SourceAsset | null | undefined} props.source
 * @param {import('../ts/wave/editorAndPaint').SecondsRange | null | undefined} props.range
 * @param {boolean} [props.disabled]
 * @param {(busy: boolean) => void} [props.onBusyChange]
 * @param {import('../ts/forge/materialIntake').CarrierController | null} [props.sharedController] set = this panel only shows the detection the room runs
 */
function __AudioToCarrierControls({
  source,
  range,
  disabled = false,
  onBusyChange,
  sharedController = null
}) {
  const localCtrl = __useAudioToCarrierController({
    source: sharedController ? null : source,
    range: sharedController ? null : range,
    disabled: sharedController ? true : disabled,
    onBusyChange: sharedController ? undefined : onBusyChange
  });
  const ctrl = sharedController || localCtrl;
  const { status, settings, busy, cancel, transform, updateSettings } = ctrl;
  const element = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    filterPanel = P.useRef(/** @type {HTMLDetailsElement | null} */ (null));
  P.useEffect(() => {
    ctrl.setOnFail?.(() => {
      if (filterPanel.current) {
        filterPanel.current.open = true;
        requestAnimationFrame(() => __forgePositionCarrierFilterPanel(filterPanel.current));
      }
    });
    return () => ctrl.setOnFail?.(null);
  }, [ctrl]);
  P.useEffect(() => {
    const unwatch = __forgeObserveIntakeVisibility(element.current, cancel);
    return () => {
      unwatch();
    };
  }, [cancel]);
  P.useEffect(() => {
    const relocate = () => __forgePositionCarrierFilterPanel(filterPanel.current);
    window.addEventListener("resize", relocate);
    document.addEventListener("scroll", relocate, true);
    return () => {
      window.removeEventListener("resize", relocate);
      document.removeEventListener("scroll", relocate, true);
    };
  }, []);
  const field = (key, label, min, max, step, display) =>
    u.jsxs("label", {
      style: { display: "grid", gap: 2, minWidth: 0, fontSize: 10 },
      children: [
        label,
        u.jsx("input", {
          type: "range",
          min,
          max,
          step,
          value: settings[key],
          "aria-label": label,
          onChange: (event) => {
            const next = Number(event.currentTarget.value);
            updateSettings({ [key]: next });
          }
        }),
        u.jsx("output", { children: display })
      ]
    });
  return u.jsxs("div", {
    ref: element,
    "data-audio-to-carrier": status.phase,
    className: "xen-carrier-actions",
    children: [
      u.jsx("button", {
        type: "button",
        disabled: !busy && (disabled || !source || !range),
        onClick: busy ? cancel : () => transform() /* the click event is not a range */,
        "aria-busy": busy,
        title: status.message
          ? status.message + " · Audio to Carrier · Undo remains available."
          : "Audio to Carrier · detects fundamental pitch lines, including chords, from the Raw Audio selection below. Replaces the carrier figure; Undo remains available.",
        className: __ForgeRackClass("carrier"),
        children: __ForgeRackCaption(
          "carrier",
          busy ? "Cancel · " + Math.round(status.progress * 100) + " %" : undefined
        )
      }),
      u.jsxs("details", {
        ref: filterPanel,
        className: "xen-carrier-filter",
        onToggle: () => {
          const target = filterPanel.current;
          if (target && !target.open) delete target.dataset.forgeFilterAutoScroll;
          __forgePositionCarrierFilterPanel(target);
        },
        children: [
          u.jsxs("summary", {
            title: "Pitch detection filters for Transform to Carrier",
            "aria-label": "Filters for Transform to Carrier",
            children: [
              u.jsx("span", { className: "xen-carrier-filter-text", children: "Filter" }),
              u.jsx("span", {
                className: "xen-carrier-filter-chevron",
                "aria-hidden": true,
                children: "⌄"
              })
            ]
          }),
          u.jsx("fieldset", {
            disabled: busy,
            className: "xen-carrier-filter-panel",
            children: u.jsxs(P.Fragment, {
              children: [
                field("voices", "Maximum simultaneous notes", 1, 6, 1, String(settings.voices)),
                field("noiseDb", "Noise threshold", -70, -20, 1, settings.noiseDb + " dB"),
                field(
                  "strictness",
                  "Detection strictness",
                  0,
                  1,
                  0.05,
                  Math.round(settings.strictness * 100) + " %"
                ),
                field("minimumMs", "Minimum note length", 40, 240, 10, settings.minimumMs + " ms"),
                u.jsxs("div", {
                  className: "xen-carrier-filter-footer",
                  children: [
                    u.jsxs("label", {
                      className: "xen-carrier-range",
                      children: [
                        "Pitch range",
                        u.jsxs("select", {
                          "aria-label": "Pitch range",
                          value: settings.register,
                          onChange: (event) => {
                            const next = event.currentTarget.value;
                            updateSettings({ register: next });
                          },
                          style: {
                            display: "block",
                            background: "#171322",
                            padding: 4,
                            border: "1px solid #4d3e61"
                          },
                          children: [
                            u.jsx("option", {
                              value: "standard",
                              children: "Voice / guitar · 65–1600 Hz"
                            }),
                            u.jsx("option", { value: "deep", children: "Low · 35–1200 Hz" }),
                            u.jsx("option", { value: "high", children: "High · 100–3000 Hz" })
                          ]
                        })
                      ]
                    }),
                    u.jsx("span", {
                      className: "xen-carrier-filter-help",
                      children:
                        "Higher strictness suppresses uncertain notes. Lower the noise threshold for quiet voices. Dense chords and octave doublings may remain ambiguous."
                    })
                  ]
                }),
                (status.phase !== "idle" || status.message) &&
                  u.jsx("div", {
                    role: "status",
                    "aria-live": "polite",
                    className: "xen-carrier-feedback",
                    style: { color: status.phase === "failed" ? "#fca5a5" : "#b6a8c9" },
                    children: status.message
                  })
              ]
            })
          })
        ]
      })
    ]
  });
}
/**
 * What was open when this place was left.
 * @param {string | null | undefined} e persistence key
 * @returns {import('../ts/forge/materialIntake').IntakeState | null}
 */
function E6e(e) {
  return e ? (ZK.get(e) ?? __ForgeF33.getPreloadedMaterialIntakeState(e) ?? null) : null;
}
/**
 * @param {string | null | undefined} e
 * @param {import('../ts/forge/materialIntake').IntakeState} t
 */
function F6e(e, t) {
  e && (ZK.set(e, t), __ForgeF33.saveMaterialIntakeState(e, t));
}
/** 0…1 */
function qM(/** @type {number} */ e) {
  return Math.max(0, Math.min(1, e));
}
/** Bars, 1…8 */
function WE(/** @type {number} */ e) {
  return Math.max(1, Math.min(8, Math.round(e)));
}
/** @returns {e is number} */
function j_(/** @type {number | null | undefined} */ e) {
  return typeof e == "number" && Number.isFinite(e) && e > 0;
}
/** Tempo, 50…220 */
function mA(/** @type {number} */ e) {
  return Math.max(50, Math.min(220, e));
}
/** How alike the beginning and the end of a loop sound, 0…1. */
function G_(/** @type {Xen.SourceAsset} */ e, /** @type {number} seconds */ t, /** @type {number} */ n) {
  const r = Math.max(0, Math.floor(t * e.sampleRate)),
    a = Math.max(1, Math.floor(n * e.sampleRate)),
    o = Math.min(e.monoSamples.length, r + a),
    i = Math.max(1, o - r),
    s = Math.max(32, Math.min(Math.floor(e.sampleRate * 0.03), Math.max(32, Math.floor(i * 0.12))));
  let l = 0,
    c = 0,
    d = 0;
  for (let b = 0; b < s && r + b < o && o - s + b >= r; b += 1) {
    const g = e.monoSamples[r + b] ?? 0,
      y = e.monoSamples[o - s + b] ?? 0,
      x = g - y;
    ((l += x * x), (c += (g * g + y * y) * 0.5), (d += 1));
  }
  if (d === 0) return 0;
  const p = Math.sqrt(l / d),
    f = Math.sqrt(Math.max(1e-8, c / d));
  return qM(1 - p / Math.max(0.02, f * 1.15));
}
/** Loudness around sample `t`. */
function V_(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = Math.max(0, t - n),
    a = Math.min(e.length, t + n);
  if (a <= r) return 0;
  let o = 0;
  for (let i = r; i < a; i += 1) {
    const s = e[i] ?? 0;
    o += s * s;
  }
  return Math.sqrt(o / Math.max(1, a - r));
}
/** How well one can cut at second `t`: quiet, and equally loud on both sides, 0…1. */
function W_(/** @type {Xen.SourceAsset} */ e, /** @type {number} */ t) {
  const n = Math.max(1, Math.min(e.monoSamples.length - 2, Math.floor(t * e.sampleRate))),
    r = Math.max(16, Math.floor(e.sampleRate * 0.008)),
    a = Math.abs(e.monoSamples[n] ?? 0),
    o = V_(e.monoSamples, n - r, r),
    i = V_(e.monoSamples, n + r, r),
    s = 1 - Math.min(1, Math.abs(o - i) / Math.max(0.005, Math.max(o, i)));
  return qM((1 - Math.min(1, a / 0.45)) * 0.6 + s * 0.4);
}
/**
 * Tempo of the music around the mask.
 * @param {Xen.SourceAsset} e
 * @param {number} t start of the mask
 * @param {number} n its length
 * @param {import('../ts/wave/editorAndPaint').SecondsRange | undefined} r the visible window
 */
function K6e(e, t, n, r) {
  const a = Q6e(e),
    o = r?.startSec ?? t,
    i = r ? r.startSec + r.durationSec : t + n,
    s = Math.max(0, Math.min(t, o) - Math.max(0.2, n * 0.35)),
    l = Math.min(e.originalDuration, Math.max(t + n, i) + Math.max(0.2, n * 0.35)),
    c = Math.max(s + 0.5, l);
  return n$(a, s, c, 60, 210);
}
/**
 * Bar counts worth trying beside `e`.
 * @param {number} e
 */
function $6e(e) {
  const t = [e];
  return (
    e > 1 && t.push(e - 1),
    e < 8 && t.push(e + 1),
    e % 2 === 0 && e / 2 >= 1 && t.push(e / 2),
    e * 2 <= 8 && t.push(e * 2),
    Array.from(new Set(t.map(WE)))
  );
}
/** The best cut near the wanted length `r`, when the mask starts at `t` and is `n` long; `a` = seconds of a beat. */
function X6e(/** @type {Xen.SourceAsset} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a) {
  const o = H_(e, t, r),
    i = o.startSec + o.durationSec,
    s = t + n,
    l = Math.max(0.035, Math.min(0.22, a * 0.22), Math.min(0.25, Math.abs(r - n) + a * 0.12)),
    c = 32,
    d = Math.max(8, Math.floor(e.sampleRate * 0.015));
  let p = o,
    f = -1 / 0;
  for (let b = -c; b <= c; b += 1) {
    const g = Math.max(o.startSec + 0.08, Math.min(e.originalDuration, i + (b / c) * l)),
      y = U6e(e.monoSamples, Math.floor(g * e.sampleRate), d),
      x = Math.max(0.08, y / e.sampleRate - o.startSec),
      A = H_(e, o.startSec, x),
      M = A.startSec + A.durationSec,
      v = G_(e, A.startSec, A.durationSec),
      w = W_(e, M),
      R = 1 - Math.min(1, Math.abs(A.durationSec - r) / Math.max(0.08, a * 0.55)),
      k = 1 - Math.min(1, Math.abs(M - s) / Math.max(0.08, a * 0.75)),
      I = 1 - Math.abs(b) / (c + 1),
      E = R * 0.42 + k * 0.31 + w * 0.11 + v * 0.1 + I * 0.06;
    E > f && ((f = E), (p = A));
  }
  return {
    candidate: p,
    seam: G_(e, p.startSec, p.durationSec),
    softness: W_(e, p.startSec + p.durationSec),
    fitScore: Math.max(0, f)
  };
}
/**
 * The older loop correction: only the end moves, by tempo. Used when the counts cannot be read.
 * @param {Xen.SourceAsset} e
 * @param {number} t
 * @param {number} n
 * @param {{ detailViewport?: import('../ts/wave/editorAndPaint').SecondsRange; meter?: Partial<import('../ts/wave/meterReading').TaktometerPatch> | null }} r
 * @returns {import('../ts/forge/materialIntake').TempoRepair}
 */
function Y6e(e, t, n, r = {}) {
  const a = K6e(e, t, n, r.detailViewport),
    o = mA(Math.round(a.bpm)),
    i = r.meter,
    s = j_(i?.bars) ? WE(i.bars) : null,
    l = Math.max(1, Math.round(n / Math.max(0.001, (60 / o) * 4))),
    c = s ?? WE(l),
    d = j_(i?.bpm) ? mA(Math.round(i.bpm)) : null,
    p = mA((c * 240) / Math.max(0.25, n)),
    f = d ?? mA(a.confidence >= 0.45 ? o * 0.7 + p * 0.3 : p * 0.72 + o * 0.28),
    b = 60 / Math.max(1, f),
    y = (s ? [c] : $6e(c))
      .map((A) => {
        const M = Math.max(0.25, Math.min(e.originalDuration, A * b * 4)),
          v = X6e(e, t, n, M, b),
          w = 1 - Math.min(1, Math.abs(v.candidate.durationSec - M) / Math.max(0.08, b * 0.55)),
          R = 1 - Math.min(1, Math.abs(v.candidate.durationSec - n) / Math.max(0.12, n * 0.28)),
          k = qM(v.fitScore * 0.46 + w * 0.24 + R * 0.24 + a.confidence * 0.06);
        return {
          bars: A,
          bpm: Math.round(f),
          startSec: t,
          durationSec: v.candidate.durationSec,
          confidence: qM(
            a.confidence * 0.34 + v.seam * 0.12 + v.softness * 0.14 + w * 0.22 + R * 0.18
          ),
          fitScore: k
        };
      })
      .sort((A, M) =>
        A.bars === c && M.bars !== c
          ? -1
          : M.bars === c && A.bars !== c
            ? 1
            : (M.fitScore ?? 0) !== (A.fitScore ?? 0)
              ? (M.fitScore ?? 0) - (A.fitScore ?? 0)
              : Math.abs(A.durationSec - n) - Math.abs(M.durationSec - n)
      );
  return { primary: y.find((A) => A.bars === c) ?? y[0], candidates: y.slice(0, 4) };
}
/** @param {string} e */
function eGe(e) {
  return e.replace(/\.[^.]+$/, "").trim() || "material";
}
/**
 * View and mask of a new recording: its beginning.
 * @param {import('../ts/forge/materialIntake').IntakeSource} e
 * @returns {import('../ts/forge/materialIntake').IntakeSelection}
 */
function tGe(e) {
  const t = Math.min(e.durationSec, Math.max(4, J6e)),
    n = Math.min(t, Math.max(0.5, Math.min(Z6e, e.durationSec)));
  return {
    detailViewport: { startSec: 0, durationSec: t },
    fineLoopRange: { startSec: 0, durationSec: n }
  };
}
/**
 * @param {import('../ts/forge/materialIntake').IntakeSelection} e
 * @param {import('../ts/forge/materialIntake').LoopCorrection | null} t
 * @returns {import('../ts/forge/materialIntake').BeforeRepair}
 */
function nGe(e, t) {
  return { selection: r$(e), repairResult: t };
}
/**
 * @param {import('../ts/forge/materialIntake').IntakeSelection} e
 * @returns {import('../ts/forge/materialIntake').IntakeSelection}
 */
function r$(e) {
  return { detailViewport: { ...e.detailViewport }, fineLoopRange: { ...e.fineLoopRange } };
}
/**
 * A corrected loop as mask, with a view around it; `t` = length of the recording.
 * @param {import('../ts/forge/materialIntake').LoopCorrection} e
 * @param {number} t
 */
function rGe(e, t) {
  return {
    fineLoopRange: { startSec: e.primary.startSec, durationSec: e.primary.durationSec },
    detailViewport: $B(e.primary.startSec, e.primary.durationSec, t, 2.6)
  };
}
/**
 * @param {import('../ts/wave/editorAndPaint').SecondsRange} e
 * @param {number} t
 */
function aGe(e, t) {
  return {
    fineLoopRange: { startSec: e.startSec, durationSec: e.durationSec },
    detailViewport: $B(e.startSec, e.durationSec, t, 2.6)
  };
}
/**
 * @param {import('../ts/forge/materialIntake').LoopCorrection} e
 * @param {Partial<import('../ts/wave/meterReading').TaktometerPatch> | null | undefined} t
 */
function oGe(e, t) {
  return `Loop corrected: start remains at ${e.primary.startSec.toFixed(2)}s, end was set to ${a$(e.primary).toFixed(2)}s. Working meter remains at ${t?.bars ?? e.primary.bars} bars and ${t?.bpm ?? e.primary.bpm} BPM.`;
}
/** @param {import('../ts/wave/editorAndPaint').SecondsRange} e */
function iGe(e) {
  return `Alternative applied: start remains at ${e.startSec.toFixed(2)}s · end ${a$(e).toFixed(2)}s. Working meter remains unchanged.`;
}
/** @param {string} e */
function sGe(e) {
  return { success: `The raw loop was set to ${e}.`, failure: `Sending the raw loop to ${e} failed.` };
}
/** @param {import('../ts/wave/editorAndPaint').SecondsRange} e */
function a$(e) {
  return e.startSec + e.durationSec;
}
/**
 * The state of Import Audio: recording, view, mask, what is heard and what is sent. One owner; the two waveforms and all
 * buttons only call what it returns.
 * @param {object} props
 * @param {import('../ts/forge/materialIntake').SourceAdapter[]} props.sourceAdapters
 * @param {import('../ts/forge/materialIntake').IntakeTarget} props.targetAdapter the Spectral Workbench
 * @param {import('../ts/forge/materialIntake').IntakeTarget | null | undefined} props.rawTargetAdapter the Live Room
 * @param {((patch: Partial<Xen.MaterialExport>) => void) | null | undefined} props.onMetaPatch
 * @param {Partial<import('../ts/wave/meterReading').TaktometerPatch> | null | undefined} props.meter
 * @param {string} props.persistenceKey
 * @param {((shipment: import('../ts/forge/materialIntake').IntakeShipment) => any) | null | undefined} props.onUseDonorFromLibrary
 * @returns {import('../ts/forge/materialIntake').MaterialIntake}
 */
function lGe({
  sourceAdapters: e,
  targetAdapter: t,
  rawTargetAdapter: n,
  onMetaPatch: r,
  meter: a,
  persistenceKey: o,
  onUseDonorFromLibrary: __useDonor
}) {
  const i = E6e(o),
    __activation = P.useRef(/** @type {number | null} */ (0)),
    __fileLoadSerial = P.useRef(0),
    __fileLoadPending = P.useRef(false),
    __playReqRef = P.useRef(0),
    [s, l] = P.useState(() => i?.source ?? null),
    [c, d] = P.useState(() => i?.selection ?? null),
    [p, f] = P.useState(() => i?.sourceAdapterId ?? e[0]?.id ?? "local-file"),
    [b, g] = P.useState(() => i?.readMode ?? "hybrid"),
    [y, x] = P.useState(() => i?.repairResult ?? null),
    [A, M] = P.useState(/** @type {import('../ts/forge/materialIntake').BeforeRepair | null} */ (null)),
    [v, w] = P.useState(!1),
    [R, k] = P.useState(() => i?.status ?? "No source loaded yet."),
    __statusRef = P.useRef(R),
    [I, E] = P.useState(!1),
    F = P.useMemo(() => e.find((J) => J.id === p) ?? e[0] ?? null, [p, e]);
  __statusRef.current = R;
  (P.useEffect(() => {
    const update = () => E(Id.isPlaying());
    window.addEventListener("xensonar:forge:raw-preview-state", update);
    return () => {
      window.removeEventListener("xensonar:forge:raw-preview-state", update);
      Id.stop();
    };
  }, []),
    P.useEffect(() => {
      F6e(o, {
        source: s,
        selection: c,
        sourceAdapterId: p,
        readMode: b,
        repairResult: y,
        status: __statusRef.current
      });
    }, [o, b, y, c, s, p]));
  const L = P.useCallback(
      (/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ J) => {
        d((Z) =>
          !Z || !s
            ? Z
            : { ...Z, detailViewport: VE(J.startSec, J.durationSec, s.durationSec, 0.15) }
        );
      },
      [s]
    ),
    B = P.useCallback(
      (/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ J) => {
        d((Z) =>
          !Z || !s ? Z : { ...Z, fineLoopRange: VE(J.startSec, J.durationSec, s.durationSec, 0.05) }
        );
      },
      [s]
    ),
    O = P.useCallback(
      async (/** @type {File} */ J, { fromEditor = false } = {}) => {
        __ForgeDonorRoutingF317.cancel();
        const sourceAdapter = fromEditor ? rVe : F;
        if (!sourceAdapter?.loadFromFile)
          return (
            k(sourceAdapter?.unavailableReason ?? "This source cannot load files in this build."),
            !1
          );
        const epoch = ++__fileLoadSerial.current;
        __fileLoadPending.current = true;
        (w(!0), k(`Loading ${J.name} …`));
        try {
          const Z = await sourceAdapter.loadFromFile(J);
          if (epoch !== __fileLoadSerial.current) return !1;
          if (fromEditor) f("local-file");
          const te = __ForgeF33.resolveMaterialIntakeSelection(o, Z) ?? tGe(Z);
          Id.stop();
          globalThis.__XenWaveUIW01?.stopAllAudio?.();
          return (
            l(Z),
            d(te),
            x(null),
            M(null),
            E(!1),
            r?.({ name: eGe(Z.label) }),
            k(
              `${Z.label} loaded. The middle shows the full WAV; the lower view shows the precise loop.`
            ),
            !0
          );
        } catch (Z) {
          if (epoch !== __fileLoadSerial.current) return !1;
          const msg = Z instanceof Error && Z.message ? ` (${Z.message})` : "";
          return (
            console.error("[xensonar][material-intake][load]", Z),
            k(`Source could not be loaded${msg}.`),
            !1
          );
        } finally {
          if (epoch === __fileLoadSerial.current) {
            __fileLoadPending.current = false;
            w(!1);
          }
        }
      },
      [F, r]
    ),
    T = P.useCallback(() => {
      if (!s || !c) return !1;
      const J = $B(c.fineLoopRange.startSec, c.fineLoopRange.durationSec, s.durationSec, 2.4);
      return (
        d((Z) => Z && { ...Z, detailViewport: J }),
        k(
          "The lower fine selection now determines the upper view range without changing the fine selection itself."
        ),
        !0
      );
    }, [c, s]),
    _ = P.useCallback(() => {
      (M(null), x(null));
    }, []),
    G = P.useCallback(async () => {
      if (!s || !c) return !1;
      (w(!0),
        k(
          "Loop repair respects your chosen start point, measures tempo in context, and then primarily adjusts the end."
        ));
      try {
        /* METER-ANALYSIS-01: micro correction on the counted segment grid; the old tempo repair stays as fallback */ const J =
          __xenMeterRepair(s.sourceAsset, c.fineLoopRange, a) ??
          Y6e(s.sourceAsset, c.fineLoopRange.startSec, c.fineLoopRange.durationSec, {
            detailViewport: c.detailViewport,
            meter: a
          });
        return (
          M((Z) => Z ?? nGe(c, y)),
          x(J),
          d((Z) => Z && { ...Z, ...rGe(J, s.durationSec) }),
          Id.stop(),
          E(!1),
          k(J.meterAnalysis ? __xenMeterRepairMessage(/** @type {Parameters<typeof __xenMeterRepairMessage>[0]} */ (J)) : oGe(J, a)),
          !0
        );
      } catch (J) {
        return (
          console.error("[xensonar][material-intake][repair]", J),
          k("Loop repair failed."),
          !1
        );
      } finally {
        w(!1);
      }
    }, [a, y, c, s]),
    __selectSongPart = P.useCallback(
      (/** @type {import('../ts/wave/songParts').LoopChoice} */ part) => {
        if (!s || !part) return !1;
        __pushMaskUndo();
        const total = s.durationSec,
          ls = part.loopStartSec,
          ld = Math.max(0.05, part.loopEndSec - part.loopStartSec);
        d(
          (Z) =>
            Z && {
              ...Z,
              detailViewport: VE(
                part.startSec,
                Math.max(0.15, part.endSec - part.startSec),
                total,
                0.15
              ),
              fineLoopRange: VE(ls, ld, total, 0.05)
            }
        );
        Id.stop();
        E(!1);
        k(
          `Part ${part.label}: ${ls.toFixed(2)} s → ${(ls + ld).toFixed(2)} s · ${part.bars} bars of ${part.segmentsPerBar}.`
        );
        return !0;
      },
      [s]
    ),
    __applyMeterRange = P.useCallback(
      (/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ J, /** @type {string | undefined} */ message) => {
        if (!s || !c || !J) return !1;
        __pushMaskUndo();
        d((Z) => Z && { ...Z, ...aGe(J, s.durationSec) });
        Id.stop();
        E(!1);
        k(message || "Loop mask set by the Taktometer.");
        return !0;
      },
      [c, s, y]
    ),
    j = P.useCallback(
      () =>
        A
          ? (Id.stop(),
            E(!1),
            d(r$(A.selection)),
            x(A.repairResult),
            M(null),
            k(
              "Loop correction reverted. Start and end are restored to their pre-correction positions."
            ),
            !0)
          : !1,
      [A]
    ),
    N = P.useCallback(
      (/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ J) => (s ? (d((Z) => Z && { ...Z, ...aGe(J, s.durationSec) }), k(iGe(J)), !0) : !1),
      [s]
    ),
    W = P.useCallback(
      async (/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ J, Z = 0) => {
        if (!s) return !1;
        const __req = ++__playReqRef.current;
        try {
          if (globalThis.__XenSpectralPaint?.needsRender?.(s.sourceAsset)) {
            k("Finishing spectral render before looping…");
            const __ok = await globalThis.__XenSpectralPaint.ensureRendered(s.sourceAsset);
            if (__req !== __playReqRef.current) return !1;
            if (__ok === false && globalThis.__XenSpectralPaint?.needsRender?.(s.sourceAsset)) {
              k("Spectral render failed — loop preview not started.");
              E(!1);
              return !1;
            }
          }
          const __pa =
            globalThis.__XenSpectralPaint?.previewAsset?.(s.sourceAsset) || s.sourceAsset;
          return (
            await Id.playLoop(__pa, J, Z),
            E(Id.isPlaying()),
            k(
              Z > 0
                ? "Loop preview jumps to the clicked position of the lower mask."
                : "Loop preview reads the current lower mask."
            ),
            !0
          );
        } catch (te) {
          return (
            console.error("[xensonar][material-intake][preview-restart]", te),
            k("Loop preview could not be updated."),
            E(!1),
            !1
          );
        }
      },
      [s]
    ),
    __playOverviewFrom = P.useCallback(
      async (/** @type {number} */ J) => {
        if (!s || !Number.isFinite(J)) return !1;
        const __req = ++__playReqRef.current;
        try {
          if (globalThis.__XenSpectralPaint?.needsRender?.(s.sourceAsset)) {
            k("Finishing spectral render before playback…");
            const __ok = await globalThis.__XenSpectralPaint.ensureRendered(s.sourceAsset);
            if (__req !== __playReqRef.current) return !1;
            if (__ok === false && globalThis.__XenSpectralPaint?.needsRender?.(s.sourceAsset)) {
              k("Spectral render failed — playback not started.");
              E(!1);
              return !1;
            }
          }
          const __pa =
            globalThis.__XenSpectralPaint?.previewAsset?.(s.sourceAsset) || s.sourceAsset;
          return (
            await Id.playOnceFrom(__pa, J),
            E(Id.isPlaying()),
            k(`Playing from ${J.toFixed(2)} s.`),
            !0
          );
        } catch (te) {
          return (
            console.error("[xensonar][material-intake][overview-play]", te),
            k("Playback could not be started."),
            E(!1),
            !1
          );
        }
      },
      [s]
    ),
    V = P.useCallback(
      async (/** @type {number} */ J, /** @type {import('../ts/wave/editorAndPaint').SecondsRange | undefined} */ Z) => {
        if (!s || !c) return !1;
        const te = Z ?? c.fineLoopRange,
          X = Math.max(0, Math.min(Math.max(0, te.durationSec - 0.001), J - te.startSec));
        return W(te, X);
      },
      [W, c, s]
    ),
    U = P.useCallback((/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ J) => {
      const Z = Id.updateLoopRangeLive(J);
      return (Z && (E(!0), k("Loop preview follows the moved lower mask without restarting.")), Z);
    }, []),
    H = P.useCallback(
      async (/** @type {import('../ts/wave/editorAndPaint').SecondsRange | null} */ rangeOverride = null) =>
        !s || !c
          ? !1
          : Id.isPlaying()
            ? (__playReqRef.current++, Id.stop(), E(!1), k("Loop preview stopped."), !0)
            : rangeOverride
              ? W(rangeOverride, 0)
              : W(c.fineLoopRange, __xenPreviewCue.take(c.fineLoopRange)),
      [W, c, s]
    ),
    q = P.useCallback(async () => {
      if (!s || !c) return !1;
      (w(!0), k(`${t.label} is receiving the selected loop …`));
      try {
        return (
          await t.commitLoop({ source: s, selection: c, readMode: b, repairResult: y }),
          k("Loop transferred to the Forge-3 workbench."),
          !0
        );
      } catch (J) {
        return (
          console.error("[xensonar][material-intake][commit]", J),
          k("Transfer to workbench failed."),
          !1
        );
      } finally {
        w(!1);
      }
    }, [b, y, c, s, t]),
    K = P.useCallback(
      async (/** @type {import('../ts/forge/materialIntake').IntakeTarget | null | undefined} */ J, /** @type {{ success: string; failure: string } | null | undefined} */ Z, /** @type {string | null | undefined} */ te, /** @type {import('../ts/forge/materialIntake').SendIntent | null} */ intent = null) => {
        if (!J || !s || !c) return !1;
        if (
          J.id === "raw-melodic-pink-lane-send" &&
          (!intent?.fromUser || intent.sourceId !== s.id || __fileLoadPending.current)
        )
          return !1;
        (w(!0), k(`${J.label} …`));
        try {
          return (
            await J.commitLoop({
              source: s,
              selection: intent?.selection || c,
              fullTrack: !!intent?.selection,
              meterScale: intent?.meterScale,
              readMode: b,
              repairResult: y,
              exportTitle: te?.trim() || null
            }),
            k(Z?.success ?? `${J.label} completed.`),
            !0
          );
        } catch (X) {
          return (
            console.error("[xensonar][material-intake][raw-send]", X),
            k(Z?.failure ?? `${J.label} failed.`),
            !1
          );
        } finally {
          w(!1);
        }
      },
      [b, y, c, s]
    ),
    Y = P.useCallback(
      async (/** @type {string | null | undefined} */ J, /** @type {import('../ts/forge/materialIntake').SendIntent | null} */ intent = null) => (n ? K(n, sGe("Xensonar"), J, intent) : !1),
      [n, K]
    );
  const __commitWaveDocument = P.useCallback(
    (/** @type {import('../ts/forge/materialIntake').EditedSource} */ result) => {
      if (!result?.source?.sourceAsset || !result?.selection) return false;
      const request = __XenForgeRawGain.get(s);
      Id.stop();
      E(false);
      __ForgeDonorRoutingF317.cancel();
      __XenForgeRawGain.bind(result.source);
      __XenForgeRawGain.setRange(result.source, result.selection.fineLoopRange);
      __XenForgeRawGain.set(result.source, request);
      l(result.source);
      d(result.selection);
      x(null);
      M(null);
      k(
        "Wave Editor · edited project revision committed. Preview, donor and export use this source."
      );
      return true;
    },
    [s]
  );
  /* WAVE-LOOP-LIVE: as in the import view (RGe: i(V),r&&c(V)), a running Preview Loop follows the moved loop mask without restarting */
  const __setWaveSelection = P.useCallback((/** @type {import('../ts/forge/materialIntake').IntakeSelection | null} */ selection) => {
    d(selection);
    if (selection?.fineLoopRange && Id.isPlaying()) Id.updateLoopRangeLive(selection.fineLoopRange);
  }, []);
  const __loadDonorLibrary = P.useCallback(
    async (/** @type {import('../ts/forge/materialIntake').IntakeLibraryEntry} */ J, apply = false, /** @type {number | null} */ requestedTicket = null) => {
      if (!J?.source?.sourceAsset || !J?.selection) throw Error("Incomplete saved donor.");
      if (!apply && requestedTicket === null && !J.__keepPreparedHybrid)
        __ForgeDonorRoutingF317.cancel();
      if (requestedTicket !== null && !__ForgeDonorRoutingF317.current(requestedTicket))
        throw new DOMException("Donor selection superseded.", "AbortError");
      const ticket = apply ? (requestedTicket ?? __ForgeDonorRoutingF317.begin(J.id)) : null;
      if (apply && !__ForgeDonorRoutingF317.current(ticket))
        throw new DOMException("Donor selection superseded.", "AbortError");
      const __keepWaveSource = apply && !!globalThis.__XenWaveUIW01?.anyOpen?.();
      __activation.current = ticket;
      Id.stop();
      E(false);
      if (!__keepWaveSource) {
        l(J.source);
        d(J.selection);
        x(null);
        M(null);
        g(J.readMode ?? "hybrid");
        f(J.sourceAdapterId ?? "local-file");
        r?.({ name: eGe(J.source.label) });
      }
      if (!apply) {
        w(false);
        k(
          J.__keepPreparedHybrid
            ? "Hybrid donor active in Spectral Forge. Ready for Carrier playback."
            : "Donor selection loaded as source. The painted figure remains unchanged."
        );
        return true;
      }
      w(true);
      k("Extracting donor timbre for the painted figure …");
      try {
        if (typeof __useDonor !== "function")
          throw Error("Donor timbre extraction is unavailable.");
        pe.getState().setCarrierDonorV2DonorUseMode("timbre_projection");
        await new Promise((resolve) =>
          window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))
        );
        if (!__ForgeDonorRoutingF317.current(ticket))
          throw new DOMException("Donor selection superseded.", "AbortError");
        const ok = await __ForgeDonorRoutingF317.invoke(/** @type {number} */ (ticket), () =>
          __useDonor({
            source: J.source,
            selection: J.selection,
            readMode: J.readMode ?? "hybrid",
            repairResult: null
          })
        );
        if (!__ForgeDonorRoutingF317.current(ticket) || ok === false)
          throw new DOMException("Donor activation cancelled.", "AbortError");
        if (!Vt.selectDonor() || !__ForgeDonorRoutingF317.applied(/** @type {number} */ (ticket), J.id))
          throw Error("Donor analysis was not activated.");
        pe.getState().setSourcePreviewMode("forge");
        k("Donor timbre activated · painted figure unchanged.");
        return true;
      } catch (error) {
        __ForgeDonorRoutingF317.failed(ticket, error);
        if (__activation.current === ticket)
          k(
            error?.name === "AbortError"
              ? "Donor activation cancelled."
              : "Could not activate donor: " + String(error?.message ?? error)
          );
        throw error;
      } finally {
        if (__activation.current === ticket) w(false);
      }
    },
    [r, __useDonor]
  ); /* UNDO-MASK-01: the lower purple loop mask and its Taktometer count (bars / segments / tempo) had no undo. Every mask gesture, Taktometer apply, part pick and
     subdivision pushes the state BEFORE the change and tells the Wave Editor; the ONE existing Undo (button / Ctrl+Z) takes mask and audio steps in the order they happened. */
  const __cur = P.useRef(/** @type {{ c: import('../ts/forge/materialIntake').IntakeSelection | null; a: Partial<import('../ts/wave/meterReading').TaktometerPatch> | null | undefined; r: ((patch: Partial<Xen.MaterialExport>) => void) | null | undefined } | null} mask, meter and its setter as they are now */ (null));
  __cur.current = { c, a, r };
  const __mu = P.useRef(/** @type {import('../ts/forge/materialIntake').MaskUndoStep[]} */ ([])),
    /** @type {(...args: any[]) => any} */ __muBump = () => {};
  const __pushMaskUndo = P.useCallback(() => {
    const x = __cur.current;
    if (!x?.c) return;
    const st = __mu.current,
      last = st[st.length - 1];
    if (
      last &&
      last.sel === x.c &&
      last.meter.bars === x.a?.bars &&
      last.meter.bpm === x.a?.bpm &&
      last.meter.guideSegments === x.a?.guideSegments &&
      last.meter.beatsPerBar === x.a?.beatsPerBar
    )
      return;
    st.push({
      sel: x.c,
      meter: {
        bars: x.a?.bars,
        bpm: x.a?.bpm,
        guideSegments: x.a?.guideSegments,
        beatsPerBar: x.a?.beatsPerBar
      }
    });
    if (st.length > 60) st.shift();
    __muBump((v) => v + 1);
    globalThis.dispatchEvent?.(new CustomEvent("xensonar:mask-undo-push"));
  }, []);
  const __undoMask = P.useCallback(() => {
    const st = __mu.current,
      en = st.pop();
    if (!en) return false;
    const x = /** @type {NonNullable<typeof __cur.current>} */ (__cur.current);
    d(en.sel);
    if (
      en.meter.bars != null &&
      (en.meter.bars !== x.a?.bars ||
        en.meter.bpm !== x.a?.bpm ||
        en.meter.guideSegments !== x.a?.guideSegments ||
        en.meter.beatsPerBar !== x.a?.beatsPerBar)
    )
      x.r?.({
        bars: en.meter.bars,
        bpm: en.meter.bpm,
        guideSegments: en.meter.guideSegments,
        beatsPerBar: en.meter.beatsPerBar
      });
    try {
      if (en.sel?.fineLoopRange && Id.isPlaying()) Id.updateLoopRangeLive(en.sel.fineLoopRange);
    } catch {}
    k("Mask and count restored (undo).");
    __muBump((v) => v + 1);
    return true;
  }, []);
  P.useEffect(() => {
    const run = () => __undoMask();
    globalThis.addEventListener("xensonar:mask-undo-run", run);
    return () => globalThis.removeEventListener("xensonar:mask-undo-run", run);
  }, [__undoMask]);
  const __stopWaveSourcePreview = P.useCallback(() => {
    Id.stop();
    E(false);
    try {
      Vt?.stop?.();
      xt?.stop?.();
    } catch {}
  }, []);
  return {
    pushMaskUndo: __pushMaskUndo,
    source: s,
    selection: c,
    repairResult: y,
    hasRepairUndo: !!A,
    status: R,
    busy: v,
    previewPlaying: I,
    readMode: b,
    sourceAdapterId: p,
    activeSourceAdapter: F,
    setSourceAdapterId: f,
    setReadMode: g,
    loadSourceFromFile: O,
    setDetailViewport: L,
    setFineLoopRange: B,
    clearRepairUndo: _,
    fitViewportToFineLoop: T,
    repairLoop: G,
    applyMeterRange: __applyMeterRange,
    selectSongPart: __selectSongPart,
    undoRepairLoop: j,
    applyRepairCandidate: N,
    togglePreview: H,
    playOverviewFrom: __playOverviewFrom,
    restartPreviewWithRange: W,
    scrubPreviewAt: V,
    updateActivePreviewRange: U,
    commitToTarget: q,
    sendRawToAdapter: K,
    sendRawToTarget: Y,
    loadLibraryEntry: __loadDonorLibrary,
    commitWaveDocument: __commitWaveDocument,
    setWaveSelection: __setWaveSelection,
    stopWaveSourcePreview: __stopWaveSourcePreview
  };
}
