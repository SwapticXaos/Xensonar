/**
 * Material Forge — Raw Audio Intake, Microphone Capture & Loop Trim Editor
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   - __createForgeMicCapture (browser microphone recording lifecycle)
 *   - lGe (raw audio loop workspace & material intake gateway)
 *   - RGe (detail/overview waveform viewport, fine trim handles & live loop seek)
 */
function __createForgeMicCapture({
  onFile,
  onState = () => {},
  mediaDevices = navigator.mediaDevices,
  Recorder = globalThis.MediaRecorder,
  secure = globalThis.isSecureContext !== false,
  maxSeconds = 60
}) {
  let phase = "idle",
    generation = 0,
    disposed = false,
    stream = null,
    recorder = null,
    tick = null,
    limit = null,
    started = 0;
  const notify = (next, message = "", seconds = 0) => {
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
  const messageFor = (error) =>
    error?.name === "NotAllowedError" || error?.name === "SecurityError"
      ? "Microphone access was denied. Please allow microphone access in your browser and try again."
      : error?.name === "NotFoundError"
        ? "No microphone found. Please connect a microphone and try again."
        : error?.name === "NotReadableError" || error?.name === "AbortError"
          ? "The microphone could not be started (another program or a running tab / screen share is holding it). Stop the Speaker Sound recording, then choose Microphone again."
          : error?.message || "Microphone recording failed.";
  const fail = (error, token) => {
    if (disposed || token !== generation) return;
    generation++;
    release();
    notify("failed", messageFor(error));
    /* MIC-PROMPT-01: "denied" without any question means the browser holds a stored Block for this page; say so and where to undo it */
    if (error?.name === "NotAllowedError" || error?.name === "SecurityError") {
      try {
        navigator.permissions?.query({ name: "microphone" }).then(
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
      if (recorder?.state !== "inactive") recorder.stop();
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
      let acquired;
      {
        const ask = (c) => mediaDevices.getUserMedia(c);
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
      recorder.__xenInputChannelCount = reportedChannels;
      const current = recorder,
        chunks = [];
      let finished = false;
      current.ondataavailable = (event) => {
        if (token === generation && event.data?.size) chunks.push(event.data);
      };
      current.onerror = (event) =>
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
          let file = new File(chunks, "Mikrofon_" + stamp + "." + extension, { type });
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
function __ForgeMicrophoneIntake({ onFile, disabled = false, onBusyChange, compact = false }) {
  const [state, setState] = P.useState({ phase: "idle", message: "", seconds: 0 }),
    owner = P.useRef(null),
    element = P.useRef(null),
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
    menuEl = P.useRef(null);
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
    const off = (ev) => {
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
        children: state.message || "Stimme / Mikrofon · bis 60 s"
      })
    ]
  });
}
function __forgeObserveIntakeVisibility(element, onHidden) {
  const ancestors = [];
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
function __audioCarrierAnalyze(source, range, options, { signal, onProgress = () => {} } = {}) {
  if (signal?.aborted) return Promise.reject(new DOMException("Abgebrochen", "AbortError"));
  const rate = source?.sampleRate,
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
  let code, samples;
  try {
    const __carrierFactory = __xenLoadChunk("wave-analysis").carrierAnalysisFactory;
    code = [
      __forgeGestaltToolsFactory.toString(),
      __carrierFactory.toString(),
      "(" + __audioCarrierWorkerMain.toString() + ")();"
    ].join("\n");
    samples = source.monoSamples.slice(start, end);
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
    errorMessage: "Audioanalyse fehlgeschlagen."
  });
}
function __audioCarrierDocument(result, material) {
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
function __useAudioToCarrierController({ source, range, disabled = false, onBusyChange }) {
  const [status, setStatus] = P.useState({ phase: "idle", progress: 0, message: "" }),
    [settings, setSettings] = P.useState({
      voices: 4,
      strictness: 0.5,
      noiseDb: -46,
      minimumMs: 90,
      register: "standard"
    });
  const controller = P.useRef(null),
    generation = P.useRef(0),
    input = P.useRef(null),
    settingsRef = P.useRef(settings),
    busyRef = P.useRef(false),
    disabledRef = P.useRef(disabled),
    onFailRef = P.useRef(null);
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
  const updateSettings = P.useCallback((patch) => {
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
  const transform = P.useCallback(async (rangeOverride = null) => {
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
          onProgress: (progress) => {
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
  const setOnFail = P.useCallback((fn) => {
    onFailRef.current = fn;
  }, []);
  return P.useMemo(
    () => ({ status, settings, busy, cancel, transform, updateSettings, setOnFail }),
    [status, settings, busy, cancel, transform, updateSettings, setOnFail]
  );
}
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
  const element = P.useRef(null),
    filterPanel = P.useRef(null);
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
function E6e(e) {
  return e ? (ZK.get(e) ?? __ForgeF33.getPreloadedMaterialIntakeState(e) ?? null) : null;
}
function F6e(e, t) {
  e && (ZK.set(e, t), __ForgeF33.saveMaterialIntakeState(e, t));
}
function qM(e) {
  return Math.max(0, Math.min(1, e));
}
function WE(e) {
  return Math.max(1, Math.min(8, Math.round(e)));
}
function j_(e) {
  return typeof e == "number" && Number.isFinite(e) && e > 0;
}
function mA(e) {
  return Math.max(50, Math.min(220, e));
}
function G_(e, t, n) {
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
function V_(e, t, n) {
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
function W_(e, t) {
  const n = Math.max(1, Math.min(e.monoSamples.length - 2, Math.floor(t * e.sampleRate))),
    r = Math.max(16, Math.floor(e.sampleRate * 0.008)),
    a = Math.abs(e.monoSamples[n] ?? 0),
    o = V_(e.monoSamples, n - r, r),
    i = V_(e.monoSamples, n + r, r),
    s = 1 - Math.min(1, Math.abs(o - i) / Math.max(0.005, Math.max(o, i)));
  return qM((1 - Math.min(1, a / 0.45)) * 0.6 + s * 0.4);
}
function K6e(e, t, n, r) {
  const a = Q6e(e),
    o = r?.startSec ?? t,
    i = r ? r.startSec + r.durationSec : t + n,
    s = Math.max(0, Math.min(t, o) - Math.max(0.2, n * 0.35)),
    l = Math.min(e.originalDuration, Math.max(t + n, i) + Math.max(0.2, n * 0.35)),
    c = Math.max(s + 0.5, l);
  return n$(a, s, c, 60, 210);
}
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
function X6e(e, t, n, r, a) {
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
function eGe(e) {
  return e.replace(/\.[^.]+$/, "").trim() || "material";
}
function tGe(e) {
  const t = Math.min(e.durationSec, Math.max(4, J6e)),
    n = Math.min(t, Math.max(0.5, Math.min(Z6e, e.durationSec)));
  return {
    detailViewport: { startSec: 0, durationSec: t },
    fineLoopRange: { startSec: 0, durationSec: n }
  };
}
function nGe(e, t) {
  return { selection: r$(e), repairResult: t };
}
function r$(e) {
  return { detailViewport: { ...e.detailViewport }, fineLoopRange: { ...e.fineLoopRange } };
}
function rGe(e, t) {
  return {
    fineLoopRange: { startSec: e.primary.startSec, durationSec: e.primary.durationSec },
    detailViewport: $B(e.primary.startSec, e.primary.durationSec, t, 2.6)
  };
}
function aGe(e, t) {
  return {
    fineLoopRange: { startSec: e.startSec, durationSec: e.durationSec },
    detailViewport: $B(e.startSec, e.durationSec, t, 2.6)
  };
}
function oGe(e, t) {
  return `Loop corrected: start remains at ${e.primary.startSec.toFixed(2)}s, end was set to ${a$(e.primary).toFixed(2)}s. Working meter remains at ${t?.bars ?? e.primary.bars} bars and ${t?.bpm ?? e.primary.bpm} BPM.`;
}
function iGe(e) {
  return `Alternative applied: start remains at ${e.startSec.toFixed(2)}s · Ende ${a$(e).toFixed(2)}s. Working meter remains unchanged.`;
}
function sGe(e) {
  return { success: `The raw loop was set to ${e}.`, failure: `Rohsendung an ${e} failed.` };
}
function a$(e) {
  return e.startSec + e.durationSec;
}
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
    __activation = P.useRef(0),
    __fileLoadSerial = P.useRef(0),
    __fileLoadPending = P.useRef(false),
    __playReqRef = P.useRef(0),
    [s, l] = P.useState(() => i?.source ?? null),
    [c, d] = P.useState(() => i?.selection ?? null),
    [p, f] = P.useState(() => i?.sourceAdapterId ?? e[0]?.id ?? "local-file"),
    [b, g] = P.useState(() => i?.readMode ?? "hybrid"),
    [y, x] = P.useState(() => i?.repairResult ?? null),
    [A, M] = P.useState(null),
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
      (J) => {
        d((Z) =>
          !Z || !s
            ? Z
            : { ...Z, detailViewport: VE(J.startSec, J.durationSec, s.durationSec, 0.15) }
        );
      },
      [s]
    ),
    B = P.useCallback(
      (J) => {
        d((Z) =>
          !Z || !s ? Z : { ...Z, fineLoopRange: VE(J.startSec, J.durationSec, s.durationSec, 0.05) }
        );
      },
      [s]
    ),
    O = P.useCallback(
      async (J, { fromEditor = false } = {}) => {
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
          k(J.meterAnalysis ? __xenMeterRepairMessage(J) : oGe(J, a)),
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
      (part) => {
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
      (J, message) => {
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
      (J) => (s ? (d((Z) => Z && { ...Z, ...aGe(J, s.durationSec) }), k(iGe(J)), !0) : !1),
      [s]
    ),
    W = P.useCallback(
      async (J, Z = 0) => {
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
      async (J) => {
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
      async (J, Z) => {
        if (!s || !c) return !1;
        const te = Z ?? c.fineLoopRange,
          X = Math.max(0, Math.min(Math.max(0, te.durationSec - 0.001), J - te.startSec));
        return W(te, X);
      },
      [W, c, s]
    ),
    U = P.useCallback((J) => {
      const Z = Id.updateLoopRangeLive(J);
      return (Z && (E(!0), k("Loop preview follows the moved lower mask without restarting.")), Z);
    }, []),
    H = P.useCallback(
      async (rangeOverride = null) =>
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
      async (J, Z, te, intent = null) => {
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
            k(Z?.success ?? `${J.label} abgeschlossen.`),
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
      async (J, intent = null) => (n ? K(n, sGe("Xensonar"), J, intent) : !1),
      [n, K]
    );
  const __commitWaveDocument = P.useCallback(
    (result) => {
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
  const __setWaveSelection = P.useCallback((selection) => {
    d(selection);
    if (selection?.fineLoopRange && Id.isPlaying()) Id.updateLoopRangeLive(selection.fineLoopRange);
  }, []);
  const __loadDonorLibrary = P.useCallback(
    async (J, apply = false, requestedTicket = null) => {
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
        const ok = await __ForgeDonorRoutingF317.invoke(ticket, () =>
          __useDonor({
            source: J.source,
            selection: J.selection,
            readMode: J.readMode ?? "hybrid",
            repairResult: null
          })
        );
        if (!__ForgeDonorRoutingF317.current(ticket) || ok === false)
          throw new DOMException("Donor activation cancelled.", "AbortError");
        if (!Vt.selectDonor() || !__ForgeDonorRoutingF317.applied(ticket, J.id))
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
  const __cur = P.useRef(null);
  __cur.current = { c, a, r };
  const __mu = P.useRef([]),
    __muBump = () => {};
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
    const x = __cur.current;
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
function uGe(e = cGe) {
  const t = P.useRef({}),
    [n, r] = P.useState({}),
    [a, o] = P.useState({});
  P.useEffect(
    () => () => {
      (Object.values(t.current).forEach((l) => window.clearTimeout(l)), (t.current = {}));
    },
    []
  );
  const i = P.useCallback(
      (l) => {
        (t.current[l] && window.clearTimeout(t.current[l]),
          o((c) => ({ ...c, [l]: !0 })),
          (t.current[l] = window.setTimeout(() => {
            (o((c) => ({ ...c, [l]: !1 })), delete t.current[l]);
          }, e)));
      },
      [e]
    ),
    s = P.useCallback(
      async (l, c) => {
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
function o$(e) {
  if (e.getAttribute("data-spectralforge-scroll-root") === "true") return "spectral-root";
  const t = e.getAttribute("data-xensonar-scroll-island");
  return t
    ? "scroll-island:" + t
    : e.getAttribute("data-wheel-allow-scroll") === "true"
      ? "wheel-allow-scroll"
      : null;
}
function pGe(e) {
  const t = o$(e),
    n = e.id ? "#" + e.id : "",
    r =
      typeof e.className == "string" && e.className.trim()
        ? "." + e.className.trim().split(/\s+/).slice(0, 3).join(".")
        : "";
  return e.tagName.toLowerCase() + n + r + (t ? "[" + t + "]" : "");
}
function hGe(e, t) {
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
function Eo(e) {
  try {
    const t = i$(),
      n = { ts: e.ts ?? Math.round(performance.now()), ...e };
    (t.events.push(n),
      t.events.length > q_ && t.events.splice(0, t.events.length - q_),
      n.token && (t.latestByToken[n.token] = n));
  } catch {}
}
function Q_(e) {
  const n = window.getComputedStyle(e).overflowY;
  return (n === "auto" || n === "scroll" || n === "overlay") && e.scrollHeight > e.clientHeight + 2;
}
function fGe(e, t) {
  if (t && Q_(t)) return { element: t, kind: "spectral-root" };
  let n = e.parentElement;
  for (; n && n !== document.body && n !== document.documentElement;) {
    if (Q_(n)) return { element: n, kind: n === t ? "spectral-root" : "scrollable-parent" };
    n = n.parentElement;
  }
  return t ? { element: t, kind: "spectral-root" } : { element: null, kind: "window" };
}
function Zk(e) {
  return e.element?.scrollTop ?? document.scrollingElement?.scrollTop ?? window.scrollY;
}
function eP(e) {
  return e.element ? window.getComputedStyle(e.element).overflowY : "window";
}
function gGe(e, t) {
  const n = t.element?.getBoundingClientRect() ?? null;
  return n ? e.top - n.top : e.top;
}
function s$(e, t) {
  const n = e.getBoundingClientRect(),
    r = t.element?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight },
    a = Math.max(n.top, r.top),
    o = Math.min(n.bottom, r.bottom),
    i = Math.max(0, o - a);
  return Math.max(0, Math.min(1, i / Math.max(1, n.height)));
}
function bGe(e, t, n) {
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
      s = (c, d) => {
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
    o = document.querySelector(dGe),
    i = document.querySelector(qE);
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
function xGe({
  sourceReady: e,
  intakeGatewayRef: t,
  externalLoadFile: n,
  externalLoadOrigin: r = null,
  entryScrollIntent: a = null,
  onExternalLoadConsumed: o,
  onEntryScrollIntentConsumed: i,
  loadSourceFromFile: s,
  runActionWithFeedback: l
}) {
  const c = P.useRef(""),
    d = P.useRef(null),
    p = P.useRef([]),
    f = P.useRef([]),
    b = P.useRef(0),
    g = P.useRef(e),
    y = P.useRef(s),
    x = P.useRef(l),
    A = P.useRef(o),
    M = P.useRef(i);
  P.useEffect(() => {
    ((g.current = e), (y.current = s), (x.current = l), (A.current = o), (M.current = i));
  }, [s, i, o, l, e]);
  const v = P.useCallback((I) => {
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
        const E = d.current;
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
      const I = d.current;
      (Eo({
        phase: "intent-scheduled",
        reason: I.reason,
        target: I.target,
        token: I.token,
        sourceReady: g.current,
        note: "starting RAF/timer convergence for material-intake gateway entry"
      }),
        w());
      const E = (F) => {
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
            reason: a.reason,
            target: a.target,
            token: a.token,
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
          reason: a.reason,
          target: a.target,
          token: a.token,
          sourceReady: g.current,
          note: "MaterialIntakePanel observed a valid material-intake entry scroll intent"
        }),
        (d.current = a),
        k());
    }, [a, k, e]));
}
function Jb(e) {
  return Math.max(0, Math.min(1, e));
}
function pA(e, t, n) {
  return t <= 0 ? 0 : (e / t) * n;
}
function K_(e, t, n, r, a, rawGain = 1) {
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
function MGe(e, t, n, r) {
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
function __xenDrawTaktPreview(e, t, n, r, a, i, pv) {
  const l = Math.max(1e-4, r.durationSec),
    X = (s) => ((s - r.startSec) / l) * t,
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
function wGe(e, t, n, r, a, o, i, pv, golden = false) {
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
  if (pv?.segments > 0) {
    __xenDrawTaktPreview(e, t, n, r, a, i, pv);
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
function __xenP10DetailMode(mode) {
  return mode === "move" ? "new" : mode;
}
function __xenP10CrossedDragThreshold(x0, x1) {
  return Math.abs(x1 - x0) >= 4;
}
const __XenForgeWaveformCache = new WeakMap();
function __XenForgeWaveformEnvelope(asset, range, width) {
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
  field.targetSlots["dynamic-fade"] = {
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
    d = P.useRef(null),
    p = P.useRef(null),
    f = P.useRef(null),
    snapMetaRef = P.useRef(null),
    playSecRef = P.useRef(null),
    overviewCacheRef = P.useRef(null),
    detailCacheRef = P.useRef(null),
    meterCacheRef = P.useRef(null),
    playRenderRef = P.useRef(null),
    [b, g] = P.useState(null),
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
  const drawOverviewPlayheadLine = (L, B, O, src, absSec) => {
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
  const drawDetailPlayheadLine = (L, B, O, sel, absSec) => {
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
  const drawMeterPlayheadLine = (L, B, O, vp, activeRange, absSec) => {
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
  const paintPlayheadFrame = (absSec) => {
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
        paintPlayheadFrame(off != null ? activeMask.startSec + off : null);
        return;
      }
      let F = 0;
      const L = (rafTs) => {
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
          K_(L, t.waveformPreview, B, O, "rgba(248,250,252,0.92)", __XenForgeRawGain.effective(t)));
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
      const F = (B) => {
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
        L = (B) => {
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
        K = (B) => {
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
      updateOverviewCursor: (F) => {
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
      updateDetailCursor: (F) => {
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
      beginOverviewDrag: (F) => {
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
      beginDetailDrag: (F) => {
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
function fA(e) {
  const t = (e?.sourceAsset?.fileName || e?.label || "").trim();
  return t.replace(/\.[a-z0-9]{1,8}$/i, "").trim() || t || "Audio Selection";
}
function __f3562SameMask(a, b) {
  if (!a || !b) return false;
  const close = (x, y) =>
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
function __xenForgeTimbreProvenanceP29({ runtime, activeLibraryId, rawAsset, mask }) {
  const ready = !!(runtime?.model?.hybrid && runtime?.source);
  if (ready && activeLibraryId) return "Library · " + (runtime.source?.fileName || activeLibraryId);
  if (ready) return "Cache · Prepared Timbre";
  if (rawAsset && Number.isFinite(mask?.durationSec) && mask.durationSec > 0)
    return "Current Purple Mask · auto-extract when listening to Donor";
  if (rawAsset) return "Raw Audio · select the purple mask";
  return "Audio Import Missing · Donor Library Entry Missing";
}
function CGe(props) {
  const key = props.persistenceKey ?? null;
  const [attempt, retry] = P.useState(0),
    [restoration, setRestoration] = P.useState({ key: null, status: "loading", error: null });
  P.useEffect(() => {
    const controller = new AbortController();
    const releaseBootHold = window.__XenBoot?.isBooting?.()
      ? window.__XenBoot.hold("forge-audio-restore", 8500)
      : null;
    let holdDone = false,
      holdTimer = null,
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
