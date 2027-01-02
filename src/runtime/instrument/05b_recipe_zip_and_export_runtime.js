/**
 * Recipe/EQ ZIP Packaging & Workspace Export Runtime
 *
 * Part 2 of the instrument timing runtime (continues 05_timing_and_admission.js).
 * Packages read-only instrument recipes, EQ curves, and cold workspace diagnostics into ZIP archives.
 */
function __xenRecipeAndEqZipEntries() {
  const files = [];
  let instruments = null;
  try {
    instruments = window.__XenSoundRecipeDiagnostics?.archive?.() ?? {
      schema: "xensonar-runtime-instrument-recipes-v1",
      items: [],
      warnings: ["Recipe bridge not available"]
    };
  } catch (error) {
    instruments = {
      schema: "xensonar-runtime-instrument-recipes-v1",
      items: [],
      warnings: [String(error)]
    };
  }
  files.push({
    name: "instrument_recipes_snapshot.json",
    text: JSON.stringify(instruments, null, 2) + "\n"
  });
  let eq;
  try {
    const patterns = __XenEQ.listPatterns();
    const current = Object.fromEntries(
      ["keyboard:instrument", "wave:instrument", "particle:instrument"].map((key) => [
        key,
        __XenEQ.get(key)
      ])
    );
    const savedSourceEQ = __XenEQ.snapshot();
    const holdBindings = __XenEQ.bindings();
    const instrumentNames = new Set(
      (instruments.items || []).map((x) =>
        String(x.name ?? "")
          .trim()
          .toLowerCase()
      )
    );
    eq = {
      schema: "xensonar-runtime-eq-library-v1",
      originKeys: ["xensonar.quickrack.eq.patterns.v1", "xensonar.quickrack.eq.v1"],
      note: "Native named EQ curves and saved/active source EQ values. Name matches are candidates only; no automatic instrument-EQ assignment is made. No tempo or Hold pattern.",
      namedPatterns: patterns,
      currentSourceEQ: current,
      savedSourceEQ,
      holdEQBindings: holdBindings,
      nameMatchCandidates: patterns
        .filter((p) =>
          instrumentNames.has(
            String(p.name ?? "")
              .trim()
              .toLowerCase()
          )
        )
        .map((p) => ({ eqPatternId: p.id, name: p.name, relation: "name-match-only" }))
    };
  } catch (error) {
    eq = {
      schema: "xensonar-runtime-eq-library-v1",
      namedPatterns: [],
      warnings: ["Unable to read EQ state: " + String(error)]
    };
  }
  files.push({ name: "eq_presets_snapshot.json", text: JSON.stringify(eq, null, 2) + "\n" });
  return files;
}
async function Bre(/** @type {Xen.Props<'audioCtx'>} */ e) {
  if (typeof document > "u" || typeof URL > "u") return !1;
  try {
    const t = await y6(),
      n = Lre(),
      r = Tre(),
      a = Gz(6e4),
      o = Tne(),
      sourceTrace = __XenSoundTrace.read(),
      admissionTrace = __XenAudioProbe.read(),
      acousticSync =
        typeof __XenAcousticSync !== "undefined"
          ? __XenAcousticSync.read()
          : { markers: [], exports: [], runtimeAnchors: [], snapshots: [] };
    bn("diagnostic", "zip-requested", { snapshot: e.snapshot });
    const rflPitchProbe = __XenRFLPitchReentryProbe.read();
    const __xenLcr1a = window.__XenLCR1A?.snapshot?.() ?? null;
    const i = xw(e.audioCtx),
      s = ki.events.filter((A) => A.area === "audible-output"),
      __xenD3Optional = window.__XenOperaPowerD3?.enabled?.()
        ? window.__XenOperaPowerD3.snapshot()
        : null,
      l = {
        format: "xensonar-browser-implant-runtime-diagnostic-v2",
        diagnosticBuild: Hx,
        createdIso: new Date().toISOString(),
        sessionId: ki.sessionId,
        eventCount: ki.events.length,
        audibleDropoutEventCount: s.length,
        burstRecorderPayloadIncluded: n !== null,
        operaPowerD3Included: __xenD3Optional !== null,
        lcr1aIncluded: __xenLcr1a !== null,
        filesAreStoreOnlyZip: !0,
        soundSelectionEvents: sourceTrace.events.length,
        soundSelectionDropped: sourceTrace.dropped,
        admissionEvents: admissionTrace.records.length,
        admissionEnabled: admissionTrace.enabled,
        admissionSession: admissionTrace.session,
        admissionTruncated: admissionTrace.truncated,
        recorderSideMarkers: sourceTrace.events.filter((v) => v.kind === "recorder-side-marker")
          .length,
        acousticSyncMarkers: acousticSync.markers.length,
        acousticSnapshots: acousticSync.snapshots.length,
        aggregateSchema: "400.1-reject-fence-input-age-v2",
        rflPitchReentryProbe: {
          schema: rflPitchProbe.schema,
          eventCount: rflPitchProbe.events.length,
          dropped: rflPitchProbe.dropped,
          enabled: rflPitchProbe.enabled
        },
        pressureCouplingTimeline: {
          windowMs: a.windowMs,
          bucketMs: a.bucketMs,
          pointCount: a.points.length
        },
        snapshotsAreAtomicAcrossOwners: !1,
        note: "No audio PCM is included. Primary evidence is the bounded internal load-coupling timeline; user markers are optional audible anchors. Pressure, bypasses and context gaps are correlated evidence, not automatic dropout labels."
      },
      c = [
        {
          name: "README.txt",
          text: [
            "Xensonar C11 Browser Implant runtime diagnostic",
            `Build: ${Hx}`,
            `Session: ${ki.sessionId}`,
            "",
            "Important boot stages to inspect:",
            "- worklet-module-*",
            "- processor-constructed",
            "- init-posted / init-ack",
            "- kernel-bridge-create-*",
            "- ready / fault / ready-timeout",
            "",
            "Primary diagnostic question: how load is coupled through the runtime.",
            "- audio_pressure_coupling_timeline.json contains up to 60 s in 250 ms buckets.",
            "- rootFollowMaterialBufferSourcesStartedPerSecond is the real legacy material grain-start rate; the legacy rootFollowMaterialGrainsPerSecond aggregate is retained only for pressure-calibration compatibility.",
            "- raw_resident_diagnostic.json is event-driven ownership/fallback truth; it does not poll the Worklet or the material renderer.",
            "- rfl_pitch_reentry_d1.json correlates RFL Pitch values, double-click resets, canvas/gate transitions, and INPUT/OUTPUT sample-step metrics inside the existing RFL Pitch Worklet. No PCM captured. Metrics are not an audible click detector.",
            "- Each bucket keeps input/adaptive actions together with source/kind rates so glissando density can be compared with downstream grains, oscillators, node creation and admission pressure.",
            "- F8 or the green Runtime panel remains an optional user-heard anchor and triggers one cold Direct/Entrophon host+consumer snapshot.",
            "- Legacy bypass, event pressure and context gaps remain evidence only; they are not auto-labeled as audible bursts.",
            "- If the broader Xensonar burst recorder is available, its payload is included as xensonar_burst_recorder.json.",
            "",
            "- sound_source_timeline.json contains chronological source requests/commits, configurations, per-slot readiness and routing changes.",
            "- audio_admission_trace.json contains automatically started correlated event IDs and rejection/acceptance reasons up to its bounded capacity.",
            "- recorder_side_markers.json contains left/right user clicks with recording offsets where a take was active; these clicks do not prove audio dropouts.\n- The 60-second pressure buckets remain a ROLLING window; source timeline covers the full capture up to its own explicit cap.",
            "- acoustic_sync_markers.json contains the marker-to-FLAC fingerprint map, recording ID, clock anchors, and frozen per-marker diagnostic windows (15 s before + 5 s after).",
            "- FLAC sync tones are opt-in (default OFF) and added OFFLINE to diagnostic exports only. WAV and Spectral Import preserve clean Float32 PCM. Normal FLAC encodes clean 16-bit PCM.",
            "- Exactness applies to the SYNTHETIC FINGERPRINT in the exported FLAC. MediaRecorder latency makes the physical user-click-to-musical-waveform alignment an ESTIMATE.",
            "- Marker fingerprints use three 320-frame pseudo-random bipolar sequences at sample offsets 0, 512 and 1024, amplitude 0.075, opposite stereo polarity; use their known positions and correlation to identify them.",
            "- User markers remain subjective and are not proof of engine XRUNs. Diagnostic snapshots are bounded and may have been dropped or be pending if exported sooner than five seconds after a marker.",
            "- Runtime diagnostics are control-thread observations, NOT proof of audible PCM or XRUN-free operation.",
            "- Optional Opera Power D3 trace: off by default; opt in via the Runtime gear. When active, opera_power_d3.json is embedded in this ZIP. Switching off detaches D3 hooks, clears pending timers and its stored trace.",
            "",
            "No audio samples are stored in this diagnostic. Loop-Rec transaction and Quick Rack click metadata are included in loop_rec_diagnostics.json.",
            ""
          ].join(`
`)
        },
        {
          name: "manifest.json",
          text:
            JSON.stringify(l, null, 2) +
            `
`
        },
        {
          name: "environment.json",
          text:
            JSON.stringify(i, null, 2) +
            `
`
        },
        {
          name: "browser_implant_snapshot.json",
          text:
            JSON.stringify(nc(e.snapshot), null, 2) +
            `
`
        },
        {
          name: "host_snapshot.json",
          text:
            JSON.stringify(t.direct?.host ?? nc(e.host ?? null), null, 2) +
            `
`
        },
        {
          name: "admission_session_snapshots.json",
          text:
            JSON.stringify(t, null, 2) +
            `
`
        },
        {
          name: "audible_dropout_markers.json",
          text:
            JSON.stringify(s, null, 2) +
            `
`
        },
        {
          name: "eq_live_and_pcm.json",
          text:
            JSON.stringify(
              {
                eq: typeof __XenEQ !== "undefined" ? __XenEQ.diagnostics() : null,
                recorder:
                  typeof __XenPcmCaptureStatus !== "undefined" ? __XenPcmCaptureStatus : null
              },
              null,
              2
            ) + `\n`
        },
        {
          name: "xensonar_runtime_surfaces.json",
          text:
            JSON.stringify(r, null, 2) +
            `
`
        },
        {
          name: "loop_rec_diagnostics.json",
          text:
            JSON.stringify(
              typeof window !== "undefined" && window.__XenLoopRecDiagnostics
                ? window.__XenLoopRecDiagnostics
                : { snapshotStatus: "unavailable" },
              null,
              2
            ) +
            `
`
        },
        {
          name: "audio_pressure_coupling_timeline.json",
          text:
            JSON.stringify(a, null, 2) +
            `
`
        },
        {
          name: "raw_resident_diagnostic.json",
          text:
            JSON.stringify(o, null, 2) +
            `
`
        },
        { name: "rfl_pitch_reentry_d1.json", text: JSON.stringify(rflPitchProbe, null, 2) + `\n` },
        {
          name: "sample_resident_diagnostic.json",
          text:
            JSON.stringify(nre(), null, 2) +
            `
`
        },
        {
          name: "particle_resident_diagnostic.json",
          text:
            JSON.stringify(Sre(), null, 2) +
            `
`
        },
        ...(n === null
          ? []
          : [
              {
                name: "xensonar_burst_recorder.json",
                text:
                  JSON.stringify(n, null, 2) +
                  `
`
              }
            ]),
        {
          name: "extra.json",
          text:
            JSON.stringify(nc(e.extra ?? {}), null, 2) +
            `
`
        },
        { name: "sound_source_timeline.json", text: JSON.stringify(sourceTrace, null, 2) + `\n` },
        {
          name: "audio_admission_trace.json",
          text: JSON.stringify(admissionTrace, null, 2) + `\n`
        },
        { name: "acoustic_sync_markers.json", text: JSON.stringify(acousticSync, null, 2) + "\n" },
        {
          name: "recorder_side_markers.json",
          text:
            JSON.stringify(
              {
                schema: "xensonar-recorder-side-marker-v1",
                markers: sourceTrace.events.filter((v) => v.kind === "recorder-side-marker"),
                droppedFromSourceHistory: sourceTrace.dropped,
                description:
                  "User placed markers, not automatic XRUN detection; recordingTimeMs is null when no audio take is running."
              },
              null,
              2
            ) + `\n`
        },
        {
          name: "sound_source_timeline.tsv",
          text:
            [
              "seq\tiso\tperfMs\taudioSec\tkind\tslot\tpreset\tprevious",
              ...sourceTrace.events.map((x) =>
                [
                  x.seq,
                  x.iso,
                  x.perfMs ?? "",
                  x.audioSec ?? "",
                  x.kind,
                  x.slot ?? "",
                  x.data?.current ?? x.data?.requested ?? "",
                  x.data?.previous ?? ""
                ]
                  .map((v) => String(v).replace(/[\t\n\r]/g, " "))
                  .join("\t")
              )
            ].join("\n") + `\n`
        },
        {
          name: "events.json",
          text:
            JSON.stringify(ki.events, null, 2) +
            `
`
        },
        { name: "events.log", text: Fre(ki.events) }
      ];
    // Full read-only instrument/ EQ data are requested only when this ZIP is created.
    c.push(...__xenRecipeAndEqZipEntries());
    c[0].text +=
      "\n- instrument_recipes_snapshot.json contains exact current/draft/saved Nodal and Entrophon sound recipes (no BPM or Hold).\n- eq_presets_snapshot.json contains named saved EQ curves including troodle if it exists in THIS browser profile, plus per-source EQ and Hold-EQ bindings.\n- Names are not proof of an instrument/EQ assignment.\n";
    // Package export trace remains a cold diagnostic only.
    c.push({
      name: "package_station_export_trace.json",
      text: JSON.stringify(__XenPackageExportTraceP315.read(), null, 2)
    });
    if (__xenD3Optional)
      c.push({
        name: "opera_power_d3.json",
        text: JSON.stringify(__xenD3Optional, null, 2) + "\n"
      });
    if (__xenLcr1a)
      c.push({
        name: "lcr1a_master_record_boundary.json",
        text: JSON.stringify(__xenLcr1a, null, 2) + "\n"
      });
    const d = Ere(c),
      p = new ArrayBuffer(d.byteLength);
    new Uint8Array(p).set(d);
    const f = new Blob([p], { type: "application/zip" }),
      b = URL.createObjectURL(f),
      g = document.createElement("a"),
      y = new Date().toISOString().replace(/[:.]/g, "-");
    g.href = b;
    const x = S6();
    return (
      (g.download = x
        ? `Xensonar_${x}_BROWSER_IMPLANT_RUNTIME_${y}.zip`
        : `Xensonar_BROWSER_IMPLANT_RUNTIME_${y}.zip`),
      (g.style.display = "none"),
      document.body.appendChild(g),
      g.click(),
      g.remove(),
      window.setTimeout(() => URL.revokeObjectURL(b), 5e3),
      bn("diagnostic", "zip-download-triggered", { bytes: d.byteLength }),
      !0
    );
  } catch (t) {
    return (bn("diagnostic", "zip-failed", { error: t }), !1);
  }
}
v6(); /* FS-EXIT-01: there is always a visible way out of fullscreen.
   - Page fullscreen (this button, Fullscreen API): the exit button is rendered into document.body (portal) at the top of the
     z-order, so no room, overlay or transformed ancestor can hide or clip it; Esc leaves it (browser) and is also handled here.
   - Browser fullscreen (F11 / Ctrl+Cmd+F): a page can neither leave nor reliably detect it; document.fullscreenElement is null.
     Before, the button then offered "Fullscreen" again (a second, page fullscreen on top) and Esc did nothing: the trap.
     Now it is recognised (display-mode or a window that covers the screen without toolbars) and the button explains the key. */
function __xenBrowserFullscreen() {
  try {
    if (document.fullscreenElement) return !1;
    if (window.matchMedia?.("(display-mode: fullscreen)").matches) return !0;
    const sc = window.screen,
      z = window.outerWidth / Math.max(1, window.innerWidth);
    return (
      Math.abs(window.outerWidth - sc.width) <= 2 &&
      Math.abs(window.outerHeight - sc.height) <= 2 &&
      Math.abs(window.outerHeight - window.innerHeight * z) <= 3
    );
  } catch {
    return !1;
  }
}
/* DESKTOP-SHELL-01 / DESKTOP-DL-02: download of the desktop version (own window, native audio devices, VST3 / AU / LV2 rack).
   Fixed asset names on the newest GitHub release (.github/workflows/desktop.yml). Hidden inside the desktop shell itself.
   No request on load (the page works offline): the release is only looked up when the panel is opened.
   Per system: what to click, which warning comes and why (no paid code-signing certificate), how the files were checked
   instead (public build, signed build provenance, SHA-256, automatic start tests) and what stays uncertain. */
const __XEN_DESKTOP_REPO = "SwapticXaos/Xensonar";
/* XenSonar's own licence (LICENSE in the repository). */
const __XEN_DESKTOP_OWN_LICENSE = "GNU AGPL v3 (open source)";
const __XEN_DESKTOP_OS = {
  windows: {
    tab: "Windows",
    files: [
      {
        file: "XenSonar-Desktop-Windows-Setup.exe",
        label: "Windows 10 / 11 — Installer",
        main: !0
      },
      {
        file: "XenSonar-Desktop-Windows-Portable.zip",
        label: "Portable (no installation: unzip, start XenSonar.exe)"
      }
    ],
    steps: [
      "Click the installer in your downloads.",
      "Windows shows “Windows protected your PC” (blue window, “Unknown publisher”). Click **More info**, then **Run anyway**.",
      "**Next** → **Install**. If your PC lacks Microsoft’s WebView2 component (some Windows 10 PCs), the installer adds it by itself.",
      "Start XenSonar from the Start menu or the desktop icon."
    ],
    why: "The installer is not signed with a paid code-signing certificate (Authenticode, a few hundred euros a year). Windows SmartScreen warns about every unsigned or new program; the warning is not a virus finding."
  },
  mac: {
    tab: "macOS",
    files: [
      {
        file: "XenSonar-Desktop-macOS.dmg",
        label: "macOS 11 or newer — Apple silicon and Intel",
        main: !0
      }
    ],
    steps: [
      "Open the downloaded .dmg and drag **XenSonar** onto **Applications**.",
      "Start XenSonar once. macOS blocks it (“Apple could not verify … is free of malware”). Click **Done**.",
      "Open **System Settings** → **Privacy & Security**, scroll down to “XenSonar was blocked” and click **Open Anyway**, confirm with your password or Touch ID.",
      "Only the first start needs this. (macOS 14 and older: right-click XenSonar → Open → Open.)"
    ],
    why: "The app has no Apple Developer ID signature (99 $ a year) and is not notarised by Apple; it carries only an ad-hoc signature, which Apple silicon requires to run it at all. Gatekeeper therefore asks you once."
  },
  linux: {
    tab: "Linux",
    files: [
      {
        file: "XenSonar-Desktop-Linux-x86_64.tar.gz",
        match: /^XenSonar-Desktop-.+-Linux-x86_64\.tar\.gz$/,
        label: "Linux 64-bit — portable folder + 1-click installer",
        main: !0
      },
      {
        file: "XenSonar-Desktop-Linux-amd64.deb",
        match: /^XenSonar-Desktop-.+-Linux-amd64\.deb$/,
        label: "Ubuntu / Debian package (system-wide, for package installers)"
      }
    ],
    steps: [
      "Right-click the downloaded file → **Extract Here**. A versioned folder **XenSonar-…** appears.",
      "Open the folder and double-click **Install XenSonar** (or right-click **install.sh** → **Run as a Program**, or double-click **XenSonar** directly). It installs or replaces XenSonar in your applications menu without a password and keeps all settings, projects and plug-ins.",
      "After installing, you can delete the downloaded folder. Future updates run right inside **Native ▾ → Updates** as tiny **~1.5–15 MB** SHA-256-verified delta downloads instead of re-downloading the full package.",
      "Sound: Pro-Audio Chromium Web Audio runs crackle-free out of the box (ALSA stays free in Direct mode); ALSA / JACK / PipeWire & VST3/LV2 plug-ins open automatically in **Native ▾**."
    ],
    whyLabel: "Why ~100 MB once, then ~1.5–15 MB updates: ",
    why: "The initial download bundles a dedicated Pro-Audio Chromium studio runtime + C++20 engine so XenSonar runs smoothly without browser throttling on any Linux desktop. After that one-time install, the built-in delta updater reuses Chromium and only fetches changed app or engine files. The .deb is an optional system-wide alternative for App Center / apt."
  }
};
function __xenDetectOs() {
  const s = (
    navigator.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    ""
  ).toLowerCase();
  return /win/.test(s)
    ? "windows"
    : /mac|iphone|ipad/.test(s)
      ? "mac"
      : /linux|x11/.test(s)
        ? "linux"
        : "windows";
}
const __xenH = (/** @type {string} */ t, p, ...c) =>
  (c.length > 1 ? u.jsxs : u.jsx)(t, { ...(p || {}), children: c.length > 1 ? c : c[0] });
function __XenDesktopDownloadButton() {
  const [open, setOpen] = P.useState(!1),
    [rel, setRel] = P.useState(null),
    [os, setOs] = P.useState(__xenDetectOs),
    [more, setMore] = P.useState(!1),
    [at, setAt] = P.useState(null);
  const btnRef = P.useRef(/** @type {HTMLButtonElement | null} */ (null)),
    fetchedAtRef = P.useRef(0);
  if (typeof window !== "undefined" && window.__XenDesktop?.isDesktop)
    return u.jsx(__XenDesktopMenu, {});
  const h = __xenH,
    repo = "https://github.com/" + __XEN_DESKTOP_REPO,
    base = repo + "/releases";
  const toggle = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r)
      setAt({ left: Math.max(12, Math.min(r.left, window.innerWidth - 452)), top: r.bottom + 8 });
    const next = !open;
    setOpen(next);
    if (next && (!rel || rel.error === "offline" || Date.now() - fetchedAtRef.current > 15000)) {
      fetchedAtRef.current = Date.now();
      fetch("https://api.github.com/repos/" + __XEN_DESKTOP_REPO + "/releases/latest", {
        cache: "no-store",
        headers: { Accept: "application/vnd.github+json" }
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((j) => {
          const list = Array.isArray(j.assets) ? j.assets : [];
          const latestAssetTs = list.reduce(
            (best, a) => (a?.updated_at && a.updated_at > best ? a.updated_at : best),
            j.published_at || ""
          );
          setRel({
            tag: j.tag_name,
            url: j.html_url,
            date: (latestAssetTs || j.published_at || "").slice(0, 10),
            commit: j.target_commitish || "",
            // Set when GitHub had no Mac for this release and it carries an older macOS file (tools/desktop_release_macos.cjs).
            macFrom:
              list
                .map((a) => /^XenSonar-Desktop-macOS-from-(.+)\.txt$/.exec(a.name)?.[1])
                .find(Boolean) || "",
            assets: Object.fromEntries(
              list.map((a) => [
                a.name,
                {
                  size: a.size,
                  updatedAt: a.updated_at || "",
                  digest: (a.digest || "").replace(/^sha256:/, "")
                }
              ])
            )
          });
        })
        .catch((e) =>
          setRel((prev) => (prev && !prev.error ? prev : { error: e === 404 ? "none" : "offline" }))
        );
    }
  };
  const d = __XEN_DESKTOP_OS[os],
    olderMac = os === "mac" ? rel?.macFrom : "";
  const pickFile = (f) => {
    if (rel?.assets && f.match) {
      const hits = Object.keys(rel.assets).filter((n) => f.match.test(n));
      if (hits.length) {
        hits.sort(
          (a, b) =>
            (rel.assets[b]?.updatedAt || "").localeCompare(rel.assets[a]?.updatedAt || "") ||
            b.localeCompare(a)
        );
        return hits[0];
      }
    }
    return f.file;
  };
  const has = (f) => !rel || rel.error || !!rel.assets[pickFile(f)];
  const sec = {
    margin: "10px 0 4px",
    fontWeight: 700,
    color: "#c4b5fd",
    fontSize: 11,
    letterSpacing: ".08em",
    textTransform: "uppercase"
  };
  const lnk = { color: "#93c5fd", textDecoration: "underline" };
  /* DESKTOP-DL-05: a square on the left over the row's full height carries a clear download symbol; name, file, size and
    SHA-256 stand to its right (the hash's second line used to leave that space empty) */
  const dlIcon = (main) =>
    h(
      "svg",
      {
        viewBox: "0 0 24 24",
        width: 26,
        height: 26,
        fill: "none",
        stroke: main ? "#ede9fe" : "#c4b5fd",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true"
      },
      h("path", { key: "a", d: "M12 3v12" }),
      h("path", { key: "b", d: "M7 10l5 5 5-5" }),
      h("path", { key: "c", d: "M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17" })
    );
  const fileRow = (f) => {
    const name = pickFile(f),
      a = rel?.assets?.[name];
    return h(
      "a",
      {
        key: f.file,
        href: base + "/latest/download/" + name,
        "data-os": os,
        "data-xen-dl-file": name,
        style: {
          display: "flex",
          alignItems: "stretch",
          gap: 9,
          padding: "6px 9px 6px 6px",
          margin: "5px 0",
          borderRadius: 6,
          border: "1px solid " + (f.main ? "#a78bfa" : "#374151"),
          background: f.main ? "rgba(167,139,250,.14)" : "transparent",
          color: "#e5e7eb",
          textDecoration: "none",
          opacity: has(f) ? 1 : 0.45,
          pointerEvents: has(f) ? "auto" : "none"
        }
      },
      h(
        "span",
        {
          style: {
            flex: "0 0 auto",
            alignSelf: "stretch",
            aspectRatio: "1 / 1",
            minWidth: 44,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 5,
            background: f.main ? "rgba(167,139,250,.35)" : "rgba(167,139,250,.12)",
            border: "1px solid " + (f.main ? "#a78bfa" : "#4b5563")
          }
        },
        dlIcon(f.main)
      ),
      h(
        "span",
        { style: { flex: "1 1 auto", minWidth: 0 } },
        h("span", { style: { display: "block", fontWeight: 600 } }, f.label),
        h(
          "span",
          {
            style: {
              display: "block",
              color: "#9ca3af",
              fontSize: 10.5,
              fontFamily: "ui-monospace,monospace",
              wordBreak: "break-all"
            }
          },
          name + (a ? " · " + (a.size / 1048576).toFixed(1) + " MB" : ""),
          a?.digest
            ? h(
                "span",
                { style: { display: "block" }, title: "SHA-256 of this file as GitHub stores it" },
                "SHA-256 " + a.digest
              )
            : null
        )
      )
    );
  };
  const panel = open
    ? h(
        "div",
        {
          role: "dialog",
          "aria-label": "XenSonar Desktop download",
          "data-xen-desktop-download": "",
          style: {
            position: "fixed",
            top: at?.top ?? 64,
            left: at?.left ?? 12,
            zIndex: 2147483646,
            width: 440,
            maxWidth: "calc(100vw - 24px)",
            maxHeight: "calc(100vh - " + ((at?.top ?? 64) + 16) + "px)",
            overflowY: "auto",
            background: "#10151e",
            color: "#e5e7eb",
            border: "1px solid #a78bfa",
            borderRadius: 8,
            padding: "12px 14px",
            font: "12px/1.45 system-ui",
            boxShadow: "0 10px 28px rgba(0,0,0,.7)"
          }
        },
        h(
          "div",
          { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline" } },
          h("b", { style: { fontSize: 14 } }, "XenSonar Desktop"),
          h(
            "span",
            { style: { color: "#9ca3af" } },
            rel?.tag
              ? "Version " + rel.tag.replace(/^desktop-v/, "") + (rel.date ? " · " + rel.date : "")
              : rel?.error === "offline"
                ? "offline"
                : rel
                  ? ""
                  : "…"
          )
        ),
        h(
          "div",
          { style: { color: "#a3a3a3", margin: "4px 0 8px" } },
          "The full instrument in its own window: native audio devices (WASAPI, Core Audio, ALSA / JACK), a VST3 / AU / LV2 plug-in rack, hardware MIDI. Everything is inside the download; after installing, one click starts it. The browser version stays as it is."
        ),
        rel?.error === "none"
          ? h(
              "div",
              { style: { color: "#fbbf24", marginBottom: 8 } },
              "No desktop release has been published yet."
            )
          : null,
        h(
          "div",
          { role: "tablist", style: { display: "flex", gap: 4, margin: "6px 0" } },
          ...Object.entries(__XEN_DESKTOP_OS).map(([k, v]) =>
            h(
              "button",
              {
                key: k,
                type: "button",
                role: "tab",
                "aria-selected": k === os,
                "data-xen-dl-tab": k,
                onClick: () => setOs(k),
                style: {
                  flex: 1,
                  padding: "5px 0",
                  borderRadius: 6,
                  border: "1px solid " + (k === os ? "#a78bfa" : "#374151"),
                  background: k === os ? "rgba(167,139,250,.22)" : "transparent",
                  color: k === os ? "#ede9fe" : "#9ca3af",
                  fontWeight: k === os ? 700 : 400
                }
              },
              v.tab
            )
          )
        ),
        ...d.files.map(fileRow),
        olderMac
          ? h(
              "div",
              { "data-xen-dl-older": "", style: { color: "#fbbf24", margin: "4px 0" } },
              "This macOS file is still version " +
                olderMac +
                ": GitHub had no Mac free to build the newest one. It follows with one of the next releases."
            )
          : null,
        h("div", { style: sec }, "Install — what you will see"),
        h(
          "ol",
          { style: { margin: 0, paddingLeft: 20, listStyle: "decimal" } },
          ...d.steps.map((t, i) =>
            h(
              "li",
              { key: i, style: { margin: "3px 0" } },
              ...t
                .split("**")
                .map((x, j) => (j % 2 ? h("b", { key: j, style: { color: "#fff" } }, x) : x))
            )
          )
        ),
        h(
          "div",
          {
            style: {
              marginTop: 6,
              padding: "6px 8px",
              borderLeft: "3px solid #fbbf24",
              background: "rgba(251,191,36,.07)",
              color: "#e5e7eb"
            }
          },
          h("b", null, d.whyLabel || "Why the warning: "),
          d.why
        ),
        h("div", { style: sec }, "How these files were checked instead"),
        h(
          "ul",
          { style: { margin: 0, paddingLeft: 20, listStyle: "disc" } },
          h(
            "li",
            null,
            "Built only by GitHub’s build servers from the public source code",
            rel?.commit && !olderMac
              ? h(
                  "span",
                  null,
                  " (commit ",
                  h(
                    "a",
                    {
                      href: repo + "/commit/" + rel.commit,
                      target: "_blank",
                      rel: "noopener",
                      style: lnk
                    },
                    rel.commit.slice(0, 7)
                  ),
                  ")"
                )
              : null,
            "; no private computer touched the files."
          ),
          h(
            "li",
            null,
            "Each file has a signed build provenance (GitHub attestation, Sigstore). It proves which repository, workflow and commit produced exactly this file. ",
            h(
              "a",
              { href: repo + "/attestations", target: "_blank", rel: "noopener", style: lnk },
              "Attestations"
            )
          ),
          h(
            "li",
            null,
            "SHA-256 fingerprint of every file (shown above, and in SHA256SUMS.txt of the release)."
          ),
          h(
            "li",
            null,
            "Automatic start test on GitHub’s build servers, on all three systems, before every release: the app starts and the instrument loads; on Linux in addition, sound from the page passes through a plug-in in the rack without a dropout. The reports are part of the release."
          )
        ),
        h(
          "button",
          {
            type: "button",
            onClick: () => setMore((m) => !m),
            style: { marginTop: 6, color: "#93c5fd", textDecoration: "underline" }
          },
          more ? "Less" : "Verify it yourself (optional)"
        ),
        more
          ? h(
              "div",
              { style: { color: "#a3a3a3", marginTop: 4 } },
              "With the GitHub command line tool: ",
              h(
                "code",
                { style: { color: "#e5e7eb", wordBreak: "break-all" } },
                "gh attestation verify <file> -R " + __XEN_DESKTOP_REPO
              ),
              ". Fingerprint only: Windows ",
              h("code", { style: { color: "#e5e7eb" } }, "certutil -hashfile <file> SHA256"),
              ", macOS / Linux ",
              h("code", { style: { color: "#e5e7eb" } }, "shasum -a 256 <file>"),
              "."
            )
          : null,
        h("div", { style: sec }, "What stays uncertain"),
        h(
          "ul",
          { style: { margin: 0, paddingLeft: 20, listStyle: "disc", color: "#d1d5db" } },
          h(
            "li",
            null,
            "No Microsoft or Apple signature: the system cannot name a verified publisher. The provenance above confirms the origin, but Windows and macOS do not read it."
          ),
          h(
            "li",
            null,
            "The automatic start tests run on build servers without sound cards. They show that the app starts and that audio flows through the rack; they cannot show how your audio interface, drivers and plug-ins behave."
          ),
          h(
            "li",
            null,
            "Third-party plug-ins run inside XenSonar: a plug-in that crashes can close the app."
          ),
          h("li", null, "Early version (0.x): settings and rack format may still change.")
        ),
        h("div", { style: sec }, "Who made it"),
        h(
          "div",
          null,
          "XenSonar (sound, instruments, interface, playing logic) is developed by its author, by ear, coded together with several AI language models. The desktop packaging (the shell around the instrument, the installers and the automatic start tests) was written with Claude (Anthropic)."
        ),
        h("div", { style: sec }, "Open source and licences"),
        h(
          "div",
          null,
          "Source code: ",
          h(
            "a",
            { href: repo, target: "_blank", rel: "noopener", style: lnk },
            "github.com/" + __XEN_DESKTOP_REPO
          ),
          " (public, everything in the download is built from it). XenSonar’s own licence: " +
            (__XEN_DESKTOP_OWN_LICENSE || "being finalised before the first release") +
            ". Built with JUCE (AGPLv3 / commercial), Steinberg VST3 SDK (MIT), LV2 (ISC), Electron / Chromium (MIT / BSD, Linux), Microsoft WebView2, and Apple WebKit."
        ),
        h(
          "div",
          { style: { display: "flex", justifyContent: "space-between", marginTop: 10 } },
          h(
            "a",
            { href: rel?.url || base, target: "_blank", rel: "noopener", style: lnk },
            "Release page"
          ),
          h(
            "button",
            { type: "button", onClick: () => setOpen(!1), style: { textDecoration: "underline" } },
            "Close"
          )
        )
      )
    : null;
  const btn = u.jsx("button", {
    ref: btnRef,
    type: "button",
    onClick: toggle,
    title: "Download XenSonar Desktop (own window, native audio, VST3 / AU / LV2 plug-ins)",
    "aria-expanded": open,
    "aria-label": "Download XenSonar Desktop",
    "data-xen-desktop-download-btn": "",
    "data-xen-header-download": !0,
    className:
      "rounded-full border border-cyan-700/70 bg-cyan-950/25 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-cyan-100 hover:bg-cyan-900/35",
    style: { flexShrink: 0, maxWidth: 112, lineHeight: 1.35 },
    children: "Download App"
  });
  return panel
    ? u.jsxs(u.Fragment, { children: [btn, ao.createPortal(panel, document.body)] })
    : btn;
}
/* DESKTOP-WIN-01: inside the desktop shell (window without system title bar).
   - __XenDesktopMenu takes the place of "Download App": native rack, audio device, plug-in scan, where the web instrument
     plays (direct / through the rack) and, on Linux, the web view's output buffer. It replaces the two buttons the shell
     used to put into the bottom-right corner, where they covered the instrument.
   - __XenWindowControls: minimise, fullscreen, close at the right end of the header (in place of the page fullscreen button).
   - __xenHeaderDrag: the whole header moves the window (open hand over its free areas, closed hand while dragging;
     the buttons keep their pointer). A press only becomes a drag after 5 px of movement, so the
     header's buttons (which act on release) keep working; the click that ends a drag is swallowed. */
const __xenIsDesktop = () => typeof window !== "undefined" && !!window.__XenDesktop?.isDesktop;
function __xenHeaderDrag(/** @type {HTMLElement | null} */ el) {
  const D = __xenIsDesktop() ? window.__XenDesktop : null;
  if (!el || !D?.window) return () => {};
  let st = null,
    /** @type {number[] | null} */ last = null,
    raf = 0,
    swallow = !1,
    prevUserSelect = "";
  const skip = (/** @type {HTMLElement} */ t) =>
    t?.closest?.(
      "input,select,textarea,[contenteditable=true],[data-xen-no-drag],[role=dialog],[role=menu]"
    );
  const skipDbl = (/** @type {HTMLElement} */ t) =>
    t?.closest?.(
      "button,a,input,select,textarea,label,[role=button],[contenteditable=true],[data-xen-no-drag],[role=dialog],[role=menu]"
    );
  const finish = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (st && st.moving) {
      if (!st.nativeMove && last) D.window("dragTo", last[0], last[1]);
      el.style.cursor = "grab";
      document.documentElement.style.userSelect = prevUserSelect;
      prevUserSelect = "";
    }
    st = null;
    last = null;
    setTimeout(() => {
      swallow = !1;
    }, 0);
  };
  const down = (/** @type {Xen.PointerInput} */ ev) => {
    if (ev.button !== 0 || skip(ev.target)) return;
    st = { x: ev.screenX, y: ev.screenY, id: ev.pointerId, moving: !1, nativeMove: !1 };
  };
  const move = (/** @type {Xen.PointerInput} */ ev) => {
    if (!st || ev.pointerId !== st.id) return;
    if (st.nativeMove) return;
    const dx = Math.round(ev.screenX - st.x),
      dy = Math.round(ev.screenY - st.y);
    if (!st.moving) {
      if (Math.hypot(dx, dy) < 5) return;
      st.moving = !0;
      swallow = !0;
      prevUserSelect = document.documentElement.style.userSelect || "";
      document.documentElement.style.userSelect = "none";
      el.style.cursor = "grabbing";
      const curSt = st;
      Promise.resolve(D.window("nativeMove", Math.round(ev.screenX), Math.round(ev.screenY)))
        .then((r) => {
          if (r && r.nativeMove) {
            if (st === curSt) {
              curSt.nativeMove = !0;
              finish();
            }
            return;
          }
          if (st === curSt) {
            try {
              el.setPointerCapture(ev.pointerId);
            } catch {}
            D.window("dragStart");
          }
        })
        .catch(() => {
          if (st === curSt) {
            try {
              el.setPointerCapture(ev.pointerId);
            } catch {}
            D.window("dragStart");
          }
        });
      return;
    }
    last = [dx, dy];
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (last && st && !st.nativeMove) D.window("dragTo", last[0], last[1]);
      });
  };
  const up = (/** @type {PointerEvent} */ ev) => {
    if (!st || ev.pointerId !== st.id) return;
    finish();
  };
  const lost = () => {
    if (st && st.moving) finish();
  };
  const click = (/** @type {Xen.FieldInput} */ ev) => {
    if (swallow) {
      ev.stopPropagation();
      ev.preventDefault();
      swallow = !1;
    }
  };
  const dbl = (ev) => {
    if (ev.button !== 0 || skipDbl(ev.target)) return;
    ev.preventDefault();
    D.window("fullscreen");
  };
  el.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  el.addEventListener("lostpointercapture", lost);
  el.addEventListener("click", click, !0);
  el.addEventListener("dblclick", dbl);
  return () => {
    if (st && st.moving) finish();
    el.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    el.removeEventListener("lostpointercapture", lost);
    el.removeEventListener("click", click, !0);
    el.removeEventListener("dblclick", dbl);
  };
}
function __XenWindowControls() {
  const D = window.__XenDesktop,
    [fs, setFs] = P.useState(!1);
  const apply = (r) => {
    if (r && typeof r.fullscreen === "boolean") setFs(r.fullscreen);
  };
  const act = (/** @type {string} */ a) =>
    Promise.resolve(D.window(a))
      .then(apply)
      .catch(() => {});
  P.useEffect(() => {
    act("state");
    const off = D.onWindowState?.(apply);
    const key = (/** @type {Xen.KeyInput} */ ev) => {
      if (ev.key === "F11" && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
        ev.preventDefault();
        act("fullscreen");
      }
    };
    window.addEventListener("keydown", key, !0);
    return () => {
      off?.();
      window.removeEventListener("keydown", key, !0);
    };
  }, []);
  const cls = "h-[31px] w-[34px] rounded border border-neutral-600 text-neutral-100";
  const b = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ title, fn, /** @type {string} */ hover) =>
    u.jsx(
      "button",
      {
        type: "button",
        onClick: fn,
        title,
        "aria-label": title,
        "data-xen-window": key,
        className: cls + " " + hover,
        style: { width: 34, minWidth: 34, height: 31, flexShrink: 0, lineHeight: 1 },
        children: label
      },
      key
    );
  /* last item of the room row (same look as the browser's fullscreen button); the row wraps upwards (wrap-reverse), so
    when space runs out these buttons move to a line above, not below */
  return u.jsxs("div", {
    "data-xen-window-controls": "",
    "data-xen-no-drag": "",
    className: "ml-1 flex items-center gap-1",
    style: { flexShrink: 0, flexWrap: "nowrap" },
    children: [
      b("minimise", "\u2013", "Minimise", () => act("minimise"), "hover:bg-neutral-800"),
      b(
        "fullscreen",
        fs ? "\u2922" : "\u26f6",
        fs ? "Restore resizable window (F11)" : "Fullscreen (F11)",
        () => act("fullscreen"),
        "hover:bg-neutral-800"
      ),
      b(
        "close",
        "\u00d7",
        "Close XenSonar",
        () => act("close"),
        "hover:bg-red-800 hover:border-red-500"
      )
    ]
  });
}
function __XenDesktopMenu() {
  const D = window.__XenDesktop,
    [open, setOpen] = P.useState(!1),
    [route, setRoute] = P.useState(() => !!D.routeToNative?.()),
    [wa, setWa] = P.useState(null),
    [nb, setNb] = P.useState(null),
    [bk, setBk] = P.useState(null),
    [di, setDi] = P.useState(null),
    [ns, setNs] = P.useState(null),
    [dr, setDr] = P.useState(null),
    [libInfo, setLibInfo] = P.useState(null),
    [libSyncing, setLibSyncing] = P.useState(!1),
    [at, setAt] = P.useState(null),
    [upd, setUpd] = P.useState(null),
    [updProg, setUpdProg] = P.useState(null),
    [updApplied, setUpdApplied] = P.useState(() => {
      const bo = D.update?.bootOutcome?.();
      return bo && bo.upgraded ? bo : null;
    }),
    [updRolledBack, setUpdRolledBack] = P.useState(() => {
      const bo = D.update?.bootOutcome?.();
      return bo && bo.rolledBack ? bo : null;
    }),
    [updChecking, setUpdChecking] = P.useState(!1);
  const btnRef = P.useRef(/** @type {HTMLButtonElement | null} */ (null)),
    panelRef = P.useRef(/** @type {HTMLDivElement | null} */ (null));
  P.useEffect(() => {
    Promise.resolve(D.info?.())
      .then((v) => v && setDi(v))
      .catch(() => {});
    const offP = D.update?.onProgress?.((p) => p && setUpdProg(p));
    const offA = D.update?.onAvailable?.((u) => u && setUpd(u));
    const offOk = D.update?.onApplied?.((a) => a && setUpdApplied(a));
    const offRb = D.update?.onRolledBack?.((r) => r && setUpdRolledBack(r));
    const offW = D.onWebAudioChanged?.((w) => w && setWa(w));
    const offLib = globalThis.__XenDesktopLibrarySync?.subscribe?.((s) => {
      setLibSyncing(!!s.syncing);
      if (s.info) setLibInfo(s.info);
    });
    return () => {
      offP?.();
      offA?.();
      offOk?.();
      offRb?.();
      offW?.();
      offLib?.();
    };
  }, []);
  P.useEffect(() => {
    if (!open) return;
    const out = (ev) => {
      if (!panelRef.current?.contains(ev.target) && !btnRef.current?.contains(ev.target))
        setOpen(!1);
    };
    const key = (/** @type {KeyboardEvent} */ ev) => {
      if (ev.key === "Escape") setOpen(!1);
    };
    document.addEventListener("pointerdown", out, !0);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out, !0);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const refreshStatus = () => {
    Promise.resolve(D.webAudio?.())
      .then((v) => v && setWa(v))
      .catch(() => {});
    Promise.resolve(D.nativeBuffer?.())
      .then((v) => v && setNb(v))
      .catch(() => {});
    Promise.resolve(D.audioBackends?.())
      .then((v) => v && setBk(v))
      .catch(() => {});
    Promise.resolve(D.info?.())
      .then((v) => v && setDi(v))
      .catch(() => {});
    Promise.resolve(D.rack?.state?.())
      .then((v) => v && setNs(v))
      .catch(() => {});
    Promise.resolve(D.drawing?.())
      .then((v) => v && setDr(v))
      .catch(() => {});
    Promise.resolve(D.library?.info?.())
      .then((v) => v && setLibInfo(v))
      .catch(() => {});
  };
  const toggle = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r)
      setAt({ left: Math.max(12, Math.min(r.left, window.innerWidth - 362)), top: r.bottom + 8 });
    setOpen((o) => !o);
    refreshStatus();
  };
  const h = __xenH,
    sec = {
      margin: "10px 0 4px",
      fontWeight: 700,
      color: "#c4b5fd",
      fontSize: 11,
      letterSpacing: ".08em",
      textTransform: "uppercase"
    };
  const item = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ note, fn) =>
    h(
      "button",
      {
        key,
        type: "button",
        role: "menuitem",
        onClick: () => {
          setOpen(!1);
          fn();
        },
        style: {
          display: "block",
          width: "100%",
          textAlign: "left",
          padding: "6px 8px",
          borderRadius: 6,
          border: "1px solid #374151",
          margin: "4px 0",
          color: "#e5e7eb"
        }
      },
      h("span", { style: { fontWeight: 600 } }, label),
      note ? h("span", { style: { display: "block", color: "#9ca3af", fontSize: 11 } }, note) : null
    );
  const choice = (/** @type {string} */ key, /** @type {boolean} */ on, /** @type {string} */ label, /** @type {string} */ note, fn) =>
    h(
      "button",
      {
        key,
        type: "button",
        role: "menuitemradio",
        "aria-checked": on,
        onClick: fn,
        style: {
          display: "block",
          width: "100%",
          textAlign: "left",
          padding: "6px 8px",
          borderRadius: 6,
          margin: "4px 0",
          border: "1px solid " + (on ? "#a78bfa" : "#374151"),
          background: on ? "rgba(167,139,250,.16)" : "transparent",
          color: "#e5e7eb"
        }
      },
      h("span", { style: { fontWeight: 600 } }, (on ? "◉ " : "○ ") + label),
      h("span", { style: { display: "block", color: "#9ca3af", fontSize: 11 } }, note)
    );
  const setR = (/** @type {boolean} */ v) => {
    setRoute(!!D.setRouteToNative(v));
  };
  const setB = (val) => {
    Promise.resolve(D.webAudio(val))
      .then((v) => {
        if (v) {
          setWa(v);
          if (v.mode === "chromium") window.__xenWebAudioBuffer = v;
        }
      })
      .catch(() => {});
  };
  const setNB = (/** @type {number} */ frames) => {
    Promise.resolve(D.nativeBuffer?.(frames))
      .then((v) => v && setNb(v))
      .catch(() => {});
  };
  const setBackend = (name) => {
    Promise.resolve(D.audioBackends?.(name))
      .then((v) => {
        if (v) setBk(v);
        Promise.resolve(D.nativeBuffer?.())
          .then((b) => b && setNb(b))
          .catch(() => {});
      })
      .catch(() => {});
  };
  const toggleInputMon = () => {
    Promise.resolve(D.inputMonitor?.(!bk?.inputMonitor))
      .then((v) => v && setBk(v))
      .catch(() => {});
  };
  const checkUpdate = () => {
    if (!D.update?.check || updChecking) return;
    setUpdChecking(!0);
    setUpdProg(null);
    Promise.resolve(D.update.check())
      .then((v) => {
        if (v && typeof v === "object") setUpd(v);
        else setUpd({ status: "error", error: "Update check returned no response." });
      })
      .catch((e) => setUpd({ status: "error", error: String(e?.message || e) }))
      .finally(() => setUpdChecking(!1));
  };
  const applyUpdate = () => {
    if (!D.update?.apply) return;
    setUpdProg({ phase: "downloading", pct: 0, label: "Starting delta update…" });
    Promise.resolve(D.update.apply())
      .then((res) => {
        if (!res || res.ok === !1)
          setUpdProg({
            phase: "error",
            pct: 0,
            label: String((res && res.error) || "Delta update failed or was interrupted.")
          });
      })
      .catch((e) => setUpdProg({ phase: "error", pct: 0, label: String(e?.message || e) }));
  };
  const nativeOn = !!D.nativeEngineActive?.();
  const isChromiumShell = D.shell === "chromium";
  const edition = D.edition || {
    kind: "desktop",
    label: "Desktop App",
    shortLabel: "Desktop",
    managedUpdates: !1
  };
  const isSnapEdition = edition.kind === "snap";
  const editionRev = edition.revision ? " · Rev. " + edition.revision : "";
  const editionNote = isSnapEdition
    ? "Ubuntu App Center · strictly confined Snap"
    : "Standalone Desktop · Delta Updater active";
  const editionAccent = isSnapEdition ? "#a78bfa" : "#f59e0b";
  const editionBg = isSnapEdition ? "rgba(167,139,250,.12)" : "rgba(245,158,11,.12)";
  const nbAvail = Array.isArray(nb?.availableSizes) ? nb.availableSizes : [];
  const rackSlots = Array.isArray(ns?.rack) ? ns.rack.length : 0;
  const knownCount = Number(ns?.knownPlugins) || 0;
  const backendsList = Array.isArray(bk?.backends) ? bk.backends : [];
  const rtLoadPct = Number.isFinite(nb?.rtLoadPct)
    ? nb.rtLoadPct
    : Number.isFinite(bk?.rtLoadPct)
      ? bk.rtLoadPct
      : null;
  const isChromiumWa = wa?.mode === "chromium";
  const waNeedsRestart = isChromiumWa
    ? wa.savedFrames !== wa.bufferFrames
    : wa?.savedMs !== wa?.bufferMs;
  const hasReadyUpdate = !isSnapEdition && upd?.status === "available";
  const updPct =
    updProg && Number.isFinite(Number(updProg.pct))
      ? Math.max(0, Math.min(100, Math.round(Number(updProg.pct))))
      : 0;
  const panel = open
    ? h(
        "div",
        {
          ref: panelRef,
          role: "menu",
          "aria-label": "XenSonar Desktop",
          "data-xen-desktop-menu-panel": "",
          style: {
            position: "fixed",
            top: at?.top ?? 64,
            left: at?.left ?? 12,
            zIndex: 2147483646,
            width: 356,
            maxWidth: "calc(100vw - 24px)",
            maxHeight: "calc(100vh - " + ((at?.top ?? 64) + 16) + "px)",
            overflowY: "auto",
            background: "#10151e",
            color: "#e5e7eb",
            border: "1px solid #a78bfa",
            borderRadius: 8,
            padding: "10px 12px",
            font: "12px/1.45 system-ui",
            boxShadow: "0 10px 28px rgba(0,0,0,.7)"
          }
        },
        h(
          "div",
          {
            "data-xen-desktop-edition": edition.kind,
            style: {
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 8px",
              marginBottom: 6,
              borderRadius: 6,
              border: "1px solid " + editionAccent,
              background: editionBg
            }
          },
          h("span", {
            "aria-hidden": "true",
            style: {
              width: 10,
              height: 10,
              borderRadius: "9999px",
              flexShrink: 0,
              background: editionAccent,
              boxShadow: "0 0 8px " + editionAccent
            }
          }),
          h(
            "div",
            { style: { minWidth: 0 } },
            h(
              "div",
              { style: { fontWeight: 700, color: "#f3f4f6", lineHeight: 1.25 } },
              edition.label + editionRev
            ),
            h("div", { style: { color: "#cbd5e1", fontSize: 11, lineHeight: 1.3 } }, editionNote)
          )
        ),
        h("div", { style: sec }, "Native Rack & Plug-ins"),
        item(
          "rack",
          "Native rack" + (rackSlots ? " (" + rackSlots + " active)" : ""),
          "VST3 / AU / LV2 instruments and master inserts" +
            (knownCount ? " · " + knownCount + " scanned" : ""),
          () => D.openRack()
        ),
        item(
          "audio",
          "Audio device and channels",
          "Hardware device, sample rate, I/O channels",
          () => D.audioSettings()
        ),
        item("scan", "Scan for VST3 / LV2 / AU plug-ins", "", () => D.scanPlugins()),
        backendsList.length
          ? h(
              "div",
              { "data-xen-audio-backends": "" },
              h("div", { style: sec }, "Audio driver (Pro Audio)"),
              h(
                "div",
                { style: { display: "flex", flexWrap: "wrap", gap: 4 } },
                ...backendsList.map((b) =>
                  h(
                    "button",
                    {
                      key: b.name,
                      type: "button",
                      onClick: () => setBackend(b.name),
                      "aria-pressed": !!b.active,
                      title: b.available
                        ? b.name + " (" + b.outputs + " out / " + b.inputs + " in)"
                        : b.name + " not running",
                      style: {
                        flex: "1 1 auto",
                        minWidth: 72,
                        padding: "5px 6px",
                        borderRadius: 6,
                        border:
                          "1px solid " +
                          (b.active ? "#22d3ee" : b.available ? "#374151" : "#1f2937"),
                        background: b.active ? "rgba(34,211,238,.16)" : "transparent",
                        color: b.active ? "#cffafe" : b.available ? "#d1d5db" : "#6b7280",
                        fontWeight: b.active ? 700 : 400
                      }
                    },
                    b.name + (b.active ? " ●" : "")
                  )
                )
              ),
              bk?.standby
                ? h(
                    "div",
                    {
                      "data-xen-audio-standby": "",
                      style: { color: "#86efac", fontSize: 11, marginTop: 4 }
                    },
                    "Standby in Direct mode: ALSA stays free for Chromium Web Audio (no dual-stream crackle). Opens automatically when you load a plug-in or pick a driver."
                  )
                : bk?.activeType && /jack/i.test(bk.activeType)
                  ? h(
                      "div",
                      { style: { color: "#67e8f9", fontSize: 11, marginTop: 4 } },
                      "JACK active: XenSonar ports are live for QjackCtl, Carla, Ardour, Helvum & Bitwig."
                    )
                  : h(
                      "div",
                      { style: { color: "#9ca3af", fontSize: 11, marginTop: 4 } },
                      "Switch live between native drivers (e.g. JACK / PipeWire-JACK for Linux Pro Audio)."
                    ),
              bk?.error
                ? h("div", { style: { color: "#f87171", fontSize: 11, marginTop: 4 } }, bk.error)
                : null,
              bk?.inputMonitorDisabledOnSwitch
                ? h(
                    "div",
                    { style: { color: "#fbbf24", fontSize: 11, marginTop: 4 } },
                    "External input monitoring turned off for the driver change."
                  )
                : null,
              D.inputMonitor
                ? choice(
                    "in-mon",
                    !!bk?.inputMonitor,
                    "External / JACK input → Native rack",
                    "Play the hardware or JACK input through the rack and speakers. A nearby microphone can cause feedback.",
                    toggleInputMon
                  )
                : null
            )
          : null,
        !nativeOn
          ? h(
              "div",
              null,
              h("div", { style: sec }, "The web instrument plays"),
              choice(
                "direct",
                !route,
                "Direct",
                "Lowest latency. Native rack instruments still play through the rack.",
                () => setR(!1)
              ),
              choice(
                "rack",
                route,
                "Through the native rack",
                "For native plug-ins on the web instrument or another device. Adds the rack buffer (latency slider in the rack).",
                () => setR(!0)
              )
            )
          : null,
        D.setNativeEngine && !isChromiumShell
          ? h(
              "div",
              null,
              h("div", { style: sec }, "Sound engine"),
              choice(
                "eng-web",
                !D.nativeEngine(),
                "Web view",
                "Every room as in the browser.",
                () => {
                  if (D.nativeEngine()) D.setNativeEngine(!1);
                }
              ),
              D.nativeEngineAvailable?.() !== !1
                ? choice(
                    "eng-native",
                    !!D.nativeEngine(),
                    "Native C++ engine (low latency)",
                    "Direct JUCE audio graph + VST3 / LV2 / AU rack + native C++ stretch & file decoder. Reloads when switching.",
                    () => {
                      if (!D.nativeEngine()) D.setNativeEngine(!0);
                    }
                  )
                : h(
                    "div",
                    { style: { fontSize: 11, color: "#9ca3af" } },
                    "Native: not available on this system yet (needs JavaScriptCore for the AudioWorklets; Linux and macOS have it)."
                  ),
              D.nativeEngine() && !nativeOn
                ? h(
                    "div",
                    { style: { fontSize: 11, color: "#fbbf24" } },
                    "Not active in this page yet: reload."
                  )
                : null
            )
          : null,
        (nativeOn || (isChromiumShell && !bk?.standby)) && nb?.bufferSize
          ? h(
              "div",
              { "data-xen-native-buffer": "" },
              h("div", { style: sec }, isChromiumShell ? "Native rack buffer" : "Native buffer"),
              h(
                "div",
                { style: { display: "flex", gap: 4 } },
                ...[64, 128, 256, 512].map((f) => {
                  const active = nb.bufferSize === f,
                    exact = !nbAvail.length || nbAvail.includes(f);
                  return h(
                    "button",
                    {
                      key: f,
                      type: "button",
                      onClick: () => setNB(f),
                      "aria-pressed": active,
                      title: exact ? f + " frames" : f + " frames (uses nearest device step)",
                      style: {
                        flex: 1,
                        padding: "5px 0",
                        borderRadius: 6,
                        border: "1px solid " + (active ? "#a78bfa" : "#374151"),
                        background: active ? "rgba(167,139,250,.22)" : "transparent",
                        color: active ? "#ede9fe" : exact ? "#d1d5db" : "#6b7280",
                        fontWeight: active ? 700 : 400
                      }
                    },
                    String(f)
                  );
                })
              ),
              h(
                "div",
                { style: { color: "#9ca3af", fontSize: 11, marginTop: 4 } },
                "Active: " +
                  nb.bufferSize +
                  " frames · " +
                  (Number.isFinite(nb.outputLatencyMs) ? nb.outputLatencyMs.toFixed(1) : "–") +
                  " ms · " +
                  Math.round((nb.sampleRate || 48000) / 100) / 10 +
                  " kHz" +
                  (nb.deviceType ? " (" + nb.deviceType + ")" : "") +
                  (rtLoadPct !== null ? " · DSP " + rtLoadPct.toFixed(0) + "%" : "") +
                  ". Applies immediately."
              ),
              ns && ((ns.nativeContexts || []).length || ns.bufferRaisedFrom)
                ? h(
                    "div",
                    {
                      "data-xen-native-timing": "",
                      style: { fontSize: 11, color: "#9ca3af", marginTop: 3 }
                    },
                    ((ns.nativeContexts || []).length
                      ? "Bridge page → engine ≤ " +
                        Math.round(Math.max(...ns.nativeContexts.map((c) => +c.lateMs || 0))) +
                        " ms"
                      : "") +
                      (ns.bufferRaisedFrom
                        ? ((ns.nativeContexts || []).length ? " · " : "") +
                          "raised from " +
                          ns.bufferRaisedFrom +
                          " frames (the device did not keep up)"
                        : "")
                  )
                : null,
              nb.error
                ? h("div", { style: { color: "#f87171", fontSize: 11, marginTop: 4 } }, nb.error)
                : null,
              nb.xruns > 0
                ? h(
                    "div",
                    { style: { color: "#fbbf24", fontSize: 11, marginTop: 4 } },
                    "Audio overruns detected (" +
                      nb.xruns +
                      "): try one buffer step larger or PipeWire/JACK in Audio driver above."
                  )
                : null
            )
          : null,
        /* DESKTOP-GFX-01 (Linux): the web view draws with the GPU or the CPU; applies after a restart */
        dr?.available
          ? h(
              "div",
              { "data-xen-drawing": dr.gpu ? "gpu" : "cpu" },
              h("div", { style: sec }, "Drawing"),
              ...[
                [
                  "auto",
                  "Automatic",
                  "GPU when this computer has one" +
                    (dr.renderNode ? " (found)" : " (none found: CPU)") +
                    "."
                ],
                [
                  "gpu",
                  "GPU",
                  "Smooth particles and waves. If the page turns black or flickers, choose CPU."
                ],
                ["cpu", "CPU", "Every frame painted by the processor: slower, works everywhere."]
              ].map(([k, label, note]) =>
                choice("draw-" + k, dr.saved === k, label, note, () => {
                  Promise.resolve(D.drawing(k))
                    .then((v) => v && setDr(v))
                    .catch(() => {});
                })
              ),
              h(
                "div",
                { style: { color: "#9ca3af", fontSize: 11, marginTop: 4 } },
                "In use: " + (dr.gpu ? "GPU" : "CPU") + ". A change applies after a restart."
              ),
              (dr.saved === "gpu" && !dr.gpu) ||
                (dr.saved === "cpu" && dr.gpu) ||
                (dr.saved === "auto" && dr.gpu !== !!dr.renderNode)
                ? h(
                    "button",
                    {
                      type: "button",
                      onClick: () => D.restart(),
                      style: {
                        marginTop: 6,
                        padding: "5px 10px",
                        borderRadius: 6,
                        border: "1px solid #a78bfa",
                        color: "#ede9fe"
                      }
                    },
                    "Restart XenSonar now"
                  )
                : null
            )
          : null,
        wa?.available && !nativeOn
          ? h(
              "div",
              { "data-xen-output-buffer": isChromiumWa ? "chromium" : "webkit" },
              h(
                "div",
                { style: sec },
                isChromiumWa ? "Output buffer (Chromium Web Audio)" : "Output buffer"
              ),
              isChromiumWa
                ? h(
                    "div",
                    { style: { display: "flex", gap: 4 } },
                    ...(wa.steps || [256, 512, 1024, 2048]).map((fr) => {
                      const active = fr === wa.savedFrames;
                      const approxMs = Math.round((fr / 48) * 10) / 10;
                      return h(
                        "button",
                        {
                          key: fr,
                          type: "button",
                          onClick: () => setB(fr),
                          "aria-pressed": active,
                          title: fr + " frames (~" + approxMs + " ms at 48 kHz)",
                          style: {
                            flex: 1,
                            padding: "5px 2px",
                            borderRadius: 6,
                            border: "1px solid " + (active ? "#a78bfa" : "#374151"),
                            background: active ? "rgba(167,139,250,.22)" : "transparent",
                            color: active ? "#ede9fe" : "#9ca3af",
                            fontWeight: active ? 700 : 400,
                            fontSize: 11
                          }
                        },
                        String(fr)
                      );
                    })
                  )
                : h(
                    "div",
                    { style: { display: "flex", gap: 4 } },
                    ...(wa.steps || [10, 15, 30, 60]).map((ms) =>
                      h(
                        "button",
                        {
                          key: ms,
                          type: "button",
                          onClick: () => setB(ms),
                          "aria-pressed": ms === wa.savedMs,
                          style: {
                            flex: 1,
                            padding: "5px 0",
                            borderRadius: 6,
                            border: "1px solid " + (ms === wa.savedMs ? "#a78bfa" : "#374151"),
                            background: ms === wa.savedMs ? "rgba(167,139,250,.22)" : "transparent",
                            color: ms === wa.savedMs ? "#ede9fe" : "#9ca3af",
                            fontWeight: ms === wa.savedMs ? 700 : 400
                          }
                        },
                        ms + " ms"
                      )
                    )
                  ),
              isChromiumWa
                ? h(
                    "div",
                    { style: { color: "#9ca3af", fontSize: 11, marginTop: 4 } },
                    "Active: " +
                      wa.bufferFrames +
                      " frames (~" +
                      Math.round((wa.bufferFrames / 48) * 10) / 10 +
                      " ms · Pulse " +
                      wa.bufferMs +
                      " ms; default 1024). Wave Editor always uses generous playback buffering and adopts larger presets on next Play; restart updates OS PipeWire/Pulse buffer."
                  )
                : h(
                    "div",
                    { style: { color: "#9ca3af", fontSize: 11, marginTop: 4 } },
                    "In use: " +
                      wa.bufferMs +
                      " ms. Smaller means an earlier attack; if the sound crackles, take one step larger. A change applies after a restart."
                  ),
              !isChromiumWa
                ? h(
                    "div",
                    {
                      "data-xen-webaudio-check": wa.confirmedSink ? "ok" : "none",
                      style: {
                        fontSize: 11,
                        marginTop: 4,
                        color: wa.confirmedSink ? "#86efac" : "#fbbf24"
                      }
                    },
                    wa.confirmedSink
                      ? "Check: the web view plays through XenSonar's short-buffer output (" +
                          wa.confirmedSink +
                          ")."
                      : "Check: no sound played through XenSonar's short-buffer output since the start yet. Play a note and open this menu again; if this stays, the web view uses the system's slower output."
                  )
                : null,
              waNeedsRestart
                ? h(
                    "button",
                    {
                      type: "button",
                      "data-xen-restart-buffer": "",
                      onClick: () => D.restart(),
                      style: {
                        marginTop: 6,
                        padding: "5px 10px",
                        borderRadius: 6,
                        border: "1px solid #a78bfa",
                        color: "#ede9fe"
                      }
                    },
                    "Restart XenSonar now"
                  )
                : null
            )
          : null,
        isChromiumShell && D.library
          ? h(
              "div",
              { "data-xen-desktop-library": "true" },
              h("div", { style: sec }, "Library Folder"),
              h(
                "div",
                {
                  style: {
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #374151",
                    background: "rgba(16,185,129,.06)",
                    color: "#cbd5e1",
                    fontSize: 11
                  }
                },
                h(
                  "div",
                  { style: { fontWeight: 600, color: "#ecfdf5", wordBreak: "break-all" } },
                  libInfo?.path || "~/XenSonar"
                ),
                h(
                  "div",
                  { style: { color: "#9ca3af", marginTop: 2 } },
                  libInfo
                    ? (libInfo.trackedCount || 0) +
                        " files" +
                        (libInfo.diskFreeBytes != null
                          ? " · " +
                            Math.round((libInfo.diskFreeBytes / 1073741824) * 10) / 10 +
                            " GB free"
                          : "")
                    : "Projects, Audio-Material, Instruments, Settings, Exports"
                ),
                h(
                  "div",
                  { style: { display: "flex", gap: 6, marginTop: 6 } },
                  h(
                    "button",
                    {
                      type: "button",
                      "data-xen-desktop-library-open": "true",
                      onClick: () => D.library.openFolder?.(""),
                      style: {
                        flex: 1,
                        padding: "4px 6px",
                        borderRadius: 5,
                        border: "1px solid #10b981",
                        color: "#d1fae5",
                        fontSize: 11
                      }
                    },
                    "Open XenSonar Folder"
                  ),
                  h(
                    "button",
                    {
                      type: "button",
                      "data-xen-desktop-library-sync": "true",
                      disabled: libSyncing,
                      onClick: () =>
                        globalThis.__XenDesktopLibrarySync?.syncNow?.({
                          reason: "menu-manual",
                          reconcileExternal: !0
                        }),
                      style: {
                        padding: "4px 8px",
                        borderRadius: 5,
                        border: "1px solid #374151",
                        color: "#e5e7eb",
                        fontSize: 11
                      }
                    },
                    libSyncing ? "Syncing…" : "Sync now"
                  )
                )
              )
            )
          : null,
        isChromiumShell && isSnapEdition
          ? h(
              "div",
              { "data-xen-snap-updates": "true" },
              h("div", { style: sec }, "Updates (Ubuntu App Center)"),
              h(
                "div",
                {
                  style: {
                    color: "#cbd5e1",
                    fontSize: 11,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid rgba(167,139,250,.4)",
                    background: "rgba(167,139,250,.08)"
                  }
                },
                "Managed automatically by snapd / Ubuntu App Center (xdelta3 delta updates). Run: sudo snap refresh xensonar"
              )
            )
          : null,
        isChromiumShell && !isSnapEdition && D.update
          ? h(
              "div",
              { "data-xen-delta-updater": "" },
              h("div", { style: sec }, "Updates (Lightweight Delta)"),
              updApplied
                ? h(
                    "div",
                    {
                      "data-xen-update-applied": "",
                      style: {
                        color: "#86efac",
                        fontSize: 11,
                        marginBottom: 4,
                        padding: "4px 6px",
                        borderRadius: 5,
                        border: "1px solid rgba(134,239,172,.35)",
                        background: "rgba(34,197,94,.08)"
                      }
                    },
                    "Updated cleanly to v" +
                      (updApplied.version || di?.app || "latest") +
                      (updApplied.tier ? " (" + updApplied.tier + " delta)" : "") +
                      " — verified & committed."
                  )
                : null,
              updRolledBack
                ? h(
                    "div",
                    {
                      "data-xen-update-rolled-back": "",
                      style: {
                        color: "#fbbf24",
                        fontSize: 11,
                        marginBottom: 4,
                        padding: "4px 6px",
                        borderRadius: 5,
                        border: "1px solid rgba(251,191,36,.4)",
                        background: "rgba(251,191,36,.08)"
                      }
                    },
                    "Previous update failed to start and was automatically rolled back to v" +
                      (updRolledBack.prevVersion || di?.app || "previous") +
                      (updRolledBack.reason ? " (" + updRolledBack.reason + ")" : "") +
                      "."
                  )
                : null,
              h(
                "button",
                {
                  type: "button",
                  "data-xen-update-check": "",
                  disabled: updChecking || !!(updProg && updProg.phase !== "error"),
                  onClick: checkUpdate,
                  style: {
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #374151",
                    margin: "4px 0",
                    color: "#e5e7eb",
                    opacity: updChecking ? 0.65 : 1
                  }
                },
                h(
                  "span",
                  { style: { fontWeight: 600 } },
                  updChecking ? "Checking GitHub Releases…" : "Check for lightweight update"
                ),
                h(
                  "span",
                  { style: { display: "block", color: "#9ca3af", fontSize: 11 } },
                  "Downloads only changed app/engine files (~1.5–15 MB) with SHA-256 + auto-rollback safety."
                )
              ),
              upd?.status === "up-to-date"
                ? h(
                    "div",
                    {
                      "data-xen-update-status": "up-to-date",
                      style: { color: "#86efac", fontSize: 11, marginTop: 4 }
                    },
                    upd.note || "Up to date (" + (upd.latestVersion || di?.app || "current") + ")."
                  )
                : null,
              upd?.status === "available"
                ? h(
                    "div",
                    {
                      "data-xen-update-status": "available",
                      style: {
                        marginTop: 6,
                        padding: "7px 8px",
                        borderRadius: 6,
                        border: "1px solid #22d3ee",
                        background: "rgba(34,211,238,.09)"
                      }
                    },
                    h(
                      "div",
                      { style: { fontWeight: 600, color: "#cffafe" } },
                      "Update available: v" +
                        (upd.latestVersion || "new") +
                        (upd.sizeLabel ? " · " + upd.sizeLabel : "")
                    ),
                    h(
                      "div",
                      { style: { color: "#9ca3af", fontSize: 11, marginTop: 2 } },
                      upd.tierLabel || "Delta update"
                    ),
                    upd.note
                      ? h(
                          "div",
                          { style: { color: "#fbbf24", fontSize: 11, marginTop: 3 } },
                          upd.note
                        )
                      : null,
                    upd.canAutoApply
                      ? h(
                          "button",
                          {
                            type: "button",
                            "data-xen-update-apply": "",
                            disabled: !!(updProg && updProg.phase !== "error"),
                            onClick: applyUpdate,
                            style: {
                              marginTop: 6,
                              padding: "5px 10px",
                              borderRadius: 6,
                              border: "1px solid #22d3ee",
                              background: "rgba(34,211,238,.18)",
                              color: "#ecfeff",
                              fontWeight: 600
                            }
                          },
                          updProg && updProg.phase !== "error"
                            ? updProg.label || "Updating…"
                            : "Install delta update & restart"
                        )
                      : upd.releaseUrl
                        ? h(
                            "button",
                            {
                              type: "button",
                              onClick: () => D.openExternal?.(upd.releaseUrl),
                              style: {
                                marginTop: 6,
                                padding: "5px 10px",
                                borderRadius: 6,
                                border: "1px solid #a78bfa",
                                color: "#ede9fe"
                              }
                            },
                            "Open GitHub Release"
                          )
                        : null
                  )
                : null,
              upd?.status === "unavailable"
                ? h(
                    "div",
                    { style: { color: "#fbbf24", fontSize: 11, marginTop: 4 } },
                    upd.note || "Delta manifest not available on this release yet."
                  )
                : null,
              upd?.status === "error"
                ? h(
                    "div",
                    { style: { color: "#f87171", fontSize: 11, marginTop: 4 } },
                    upd.error || "Update check failed."
                  )
                : null,
              updProg
                ? h(
                    "div",
                    { "data-xen-update-progress": updProg.phase || "", style: { marginTop: 5 } },
                    updProg.phase !== "error"
                      ? h(
                          "div",
                          {
                            "data-xen-update-progressbar": "",
                            style: {
                              height: 5,
                              borderRadius: 999,
                              background: "#1f2937",
                              overflow: "hidden",
                              marginBottom: 4
                            }
                          },
                          h("div", {
                            style: {
                              height: "100%",
                              width: updPct + "%",
                              background: "linear-gradient(90deg,#22d3ee,#a78bfa)",
                              transition: "width 120ms ease-out"
                            }
                          })
                        )
                      : null,
                    h(
                      "div",
                      {
                        style: {
                          color: updProg.phase === "error" ? "#f87171" : "#67e8f9",
                          fontSize: 11
                        }
                      },
                      updProg.label || ""
                    )
                  )
                : null
            )
          : null,
        di?.app
          ? h(
              "div",
              {
                "data-xen-desktop-build": "",
                style: {
                  marginTop: 10,
                  paddingTop: 6,
                  borderTop: "1px solid #1f2937",
                  color: "#6b7280",
                  fontSize: 10
                }
              },
              edition.label +
                editionRev +
                " · v" +
                di.app +
                (di.build && di.build !== di.app ? " · build " + di.build : "") +
                (di.engine?.deviceType ? " · " + di.engine.deviceType : "")
            )
          : null
      )
    : null;
  const shortBuild =
    di?.build && di?.build !== di?.app
      ? String(di.build).replace(
          /^(\d{4})(\d{2})(\d{2})\.(\d{2})(\d{2})/,
          (_, y, m, d, H, M) => `${m}${d}-${H}${M}`
        )
      : "";
  const drvTag = bk?.activeType || di?.engine?.deviceType || "";
  const badgeText =
    edition.shortLabel +
    " · " +
    (di?.app
      ? "v" +
        di.app +
        (shortBuild ? " · " + shortBuild : "") +
        (nativeOn ? " · " + (drvTag || "Native") : " · Web")
      : nativeOn
        ? "Native"
        : "Web");
  const btn = u.jsxs("div", {
    className: "flex items-center gap-1.5",
    style: { flexShrink: 0 },
    children: [
      u.jsxs("button", {
        ref: btnRef,
        type: "button",
        onClick: toggle,
        title:
          "XenSonar Desktop (" +
          badgeText +
          (hasReadyUpdate ? " · update available" : "") +
          "): JACK/ALSA/WASAPI/CoreAudio, VST3/LV2/AU rack, native engine",
        "aria-expanded": open,
        "aria-haspopup": "menu",
        "data-xen-desktop-menu": "",
        "data-xen-header-download": !0,
        className:
          "relative rounded-full border border-cyan-700/70 bg-cyan-950/25 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-cyan-100 hover:bg-cyan-900/35",
        style: { flexShrink: 0, maxWidth: 112, lineHeight: 1.35 },
        children: [
          "Native ▾",
          hasReadyUpdate
            ? u.jsx("span", {
                "data-xen-update-dot": "",
                "aria-label": "Update available",
                style: {
                  position: "absolute",
                  top: -2,
                  right: -2,
                  width: 8,
                  height: 8,
                  borderRadius: "9999px",
                  background: "#22d3ee",
                  boxShadow: "0 0 6px #22d3ee"
                }
              })
            : null
        ]
      }),
      u.jsx("span", {
        "data-xen-desktop-build-badge": "",
        title: "Running XenSonar Desktop " + badgeText,
        className:
          "hidden sm:inline-block rounded border border-neutral-800 bg-neutral-950/80 px-2 py-0.5 text-[10px] tracking-wide text-neutral-400 select-text",
        style: { flexShrink: 0, lineHeight: 1.35 },
        children: badgeText
      })
    ]
  });
  return panel
    ? u.jsxs(u.Fragment, { children: [btn, ao.createPortal(panel, document.body)] })
    : btn;
}
const __xenFsKeyHint = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "")
  ? "Ctrl+Cmd+F (or the green window button)"
  : "F11";
function __XenFullscreenButton() {
  const read = () => ({ page: !!document.fullscreenElement, browser: __xenBrowserFullscreen() });
  const [st, setSt] = P.useState(read),
    [hint, setHint] = P.useState(!1);
  P.useEffect(() => {
    const cb = () => setSt(read());
    const key = (/** @type {KeyboardEvent} */ ev) => {
      if (ev.key === "Escape" && document.fullscreenElement) {
        try {
          document.exitFullscreen?.()?.catch?.(() => {});
        } catch {}
      }
    };
    document.addEventListener("fullscreenchange", cb);
    window.addEventListener("resize", cb);
    document.addEventListener("keydown", key, !0);
    return () => {
      document.removeEventListener("fullscreenchange", cb);
      window.removeEventListener("resize", cb);
      document.removeEventListener("keydown", key, !0);
    };
  }, []);
  P.useEffect(() => {
    if (!st.browser) setHint(!1);
  }, [st.browser]);
  const toggle = () => {
    if (st.page) {
      try {
        document.exitFullscreen?.()?.catch?.(() => {});
      } catch {}
      return;
    }
    if (st.browser) {
      setHint((h) => !h);
      return;
    }
    try {
      document.documentElement.requestFullscreen?.()?.catch?.(() => {});
    } catch {}
  };
  const active = st.page || st.browser;
  const title = st.page
    ? "Exit fullscreen (Esc)"
    : st.browser
      ? "Browser fullscreen is on. A web page cannot end it: press " + __xenFsKeyHint + " to leave."
      : "Fullscreen · Esc or this button leaves it again";
  const btn = u.jsx("button", {
    type: "button",
    onClick: toggle,
    title,
    "aria-label": active ? "Exit fullscreen" : "Fullscreen",
    "data-xen-fullscreen": st.page ? "page" : st.browser ? "browser" : "off",
    className:
      "ml-1 h-[31px] w-[34px] rounded border border-neutral-600 text-neutral-100 hover:bg-neutral-800",
    style: {
      width: 34,
      minWidth: 34,
      height: 31,
      flexShrink: 0,
      ...(st.page
        ? {
            position: "fixed",
            top: 12,
            right: 12,
            zIndex: 2147483647,
            background: "#10151e",
            boxShadow: "0 0 0 2px #05070a"
          }
        : {})
    },
    children: active ? "\u2922" : "\u26f6"
  });
  const note =
    hint && st.browser
      ? u.jsxs("div", {
          role: "alert",
          "data-xen-fullscreen-hint": "",
          style: {
            position: "fixed",
            top: 56,
            right: 12,
            zIndex: 2147483647,
            maxWidth: 340,
            background: "#10151e",
            color: "#e5e7eb",
            border: "1px solid #67e8f9",
            borderRadius: 8,
            padding: "10px 12px",
            font: "13px/1.4 system-ui",
            boxShadow: "0 10px 28px rgba(0,0,0,.7)"
          },
          children: [
            u.jsx("b", { children: "Browser fullscreen" }),
            u.jsx("div", {
              children:
                "Press " +
                __xenFsKeyHint +
                " to leave it. A web page cannot end the browser's own fullscreen; Esc only ends the fullscreen started with this button."
            }),
            u.jsx("button", {
              type: "button",
              onClick: () => setHint(!1),
              style: { marginTop: 6, textDecoration: "underline" },
              children: "OK"
            })
          ]
        })
      : null;
  if (st.page) return ao.createPortal(btn, document.body);
  /* browser fullscreen: the button stays in the header (the browser shows no toolbar, the header is the top edge) */
  return note ? u.jsxs(u.Fragment, { children: [btn, ao.createPortal(note, document.body)] }) : btn;
}
function Nre({
  room: e,
  recordingActive: t,
  logoMarkerPulses: n,
  recordingDurationLabel: r,
  xenpolarShortcutActive: a,
  xenpolarButtonActive: o,
  onLogoClick: i,
  onToggleRecordingFromHeader: s,
  onDiscardRecordingFromHeader: discard,
  onOpenResonance: l,
  onOpenTopology: c,
  onOpenMaterialschmiede: d,
  onOpenXenpolar: p,
  onOpenMultitrack: __xenOpenMultitrack,
  onOpenPsylab: __xenOpenPsylab
}) {
  const [f, b] = P.useState(!1);
  const __xenHdr = P.useRef(/** @type {HTMLElement | null} */ (null));
  P.useEffect(() => __xenHeaderDrag(__xenHdr.current), []);
  return u.jsxs("header", {
    ref: __xenHdr,
    "data-xen-drag-zone": __xenIsDesktop() ? "" : void 0,
    style: __xenIsDesktop() ? { cursor: "grab" } : void 0,
    className: "p-4 border-b border-neutral-800 flex justify-between items-center bg-black",
    // HEADER-FOCUS-01: a mouse click must not leave the focus up here: Psy Lab and the Multitrack Studio only take keys from inside their room.
    // Keyboard activation (detail 0) keeps the focus.
    onClick: (e) => {
      e.detail > 0 && e.target.closest?.("button")?.blur();
    },
    children: [
      u.jsxs("div", {
        className: "flex items-center gap-3",
        children: [
          u.jsxs("button", {
            type: "button",
            onClick: i,
            className:
              "relative shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70",
            "aria-label": t ? "Set marker" : "Xensonar Logo",
            title: t ? "Set Marker (Logo/F9)" : "Xensonar Logo",
            children: [
              n.map((g, y) =>
                u.jsx(
                  "span",
                  {
                    className:
                      "pointer-events-none absolute left-1/2 top-1/2 rounded-full border border-emerald-300/80",
                    style: {
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      width: 16,
                      height: 16,
                      transformOrigin: "50% 50%",
                      transform: "translate(-50%, -50%)",
                      animation: `logoMarkerPulse 1.2s ease-out ${y * 0.04}s forwards`
                    }
                  },
                  g.id
                )
              ),
              u.jsxs("svg", {
                width: "36",
                height: "36",
                viewBox: "0 0 64 64",
                fill: "none",
                xmlns: "http://www.w3.org/2000/svg",
                className: "relative z-10 text-neutral-300",
                children: [
                  u.jsxs("g", {
                    stroke: "currentColor",
                    strokeWidth: "2.35",
                    strokeLinecap: "round",
                    strokeLinejoin: "round",
                    children: [
                      u.jsx("ellipse", { cx: "32", cy: "32", rx: "3.4", ry: "12.2" }),
                      u.jsx("ellipse", {
                        cx: "32",
                        cy: "32",
                        rx: "3.4",
                        ry: "12.2",
                        transform: "rotate(45 32 32)"
                      }),
                      u.jsx("ellipse", {
                        cx: "32",
                        cy: "32",
                        rx: "3.4",
                        ry: "12.2",
                        transform: "rotate(90 32 32)"
                      }),
                      u.jsx("ellipse", {
                        cx: "32",
                        cy: "32",
                        rx: "3.4",
                        ry: "12.2",
                        transform: "rotate(135 32 32)"
                      }),
                      u.jsx("circle", { cx: "32", cy: "23", r: "9.2" }),
                      u.jsx("circle", { cx: "41", cy: "32", r: "9.2" }),
                      u.jsx("circle", { cx: "32", cy: "41", r: "9.2" }),
                      u.jsx("circle", { cx: "23", cy: "32", r: "9.2" }),
                      u.jsx("polygon", { points: "32,4.4 38.0,10.5 26.0,10.5" }),
                      u.jsx("polygon", { points: "59.6,32 53.5,38.0 53.5,26.0" }),
                      u.jsx("polygon", { points: "32,59.6 26.0,53.5 38.0,53.5" }),
                      u.jsx("polygon", { points: "4.4,32 10.5,26.0 10.5,38.0" }),
                      u.jsx("polygon", { points: "13.1,13.1 21.1,13.1 13.1,21.1" }),
                      u.jsx("polygon", { points: "50.9,13.1 42.9,13.1 50.9,21.1" }),
                      u.jsx("polygon", { points: "13.1,50.9 21.1,50.9 13.1,42.9" }),
                      u.jsx("polygon", { points: "50.9,50.9 42.9,50.9 50.9,42.9" })
                    ]
                  }),
                  u.jsx("circle", { cx: "32", cy: "14.0", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "44.7", cy: "19.3", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "50.0", cy: "32", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "44.7", cy: "44.7", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "32", cy: "50.0", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "19.3", cy: "44.7", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "14.0", cy: "32", r: "1.5", fill: "currentColor" }),
                  u.jsx("circle", { cx: "19.3", cy: "19.3", r: "1.5", fill: "currentColor" })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("h1", {
                className:
                  "text-2xl font-extrabold tracking-widest bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent",
                style: { fontFamily: "'Trebuchet MS', serif" },
                children: "XENSONAR"
              }),
              u.jsx("p", {
                className: "text-[10px] text-neutral-400 tracking-widest uppercase mt-0.5",
                children: "Xenharmonic Audio Thing"
              })
            ]
          }),
          u.jsx(Zte, { open: f, onToggleOpen: () => b((g) => !g), onOpenMaterialschmiede: d }),
          u.jsx(__XenDesktopDownloadButton, {}),
          u.jsx(ene, {
            recordingActive: t,
            recordingDurationLabel: r,
            onToggleRecordingFromHeader: s
          }),
          t
            ? u.jsx("button", {
                type: "button",
                onClick: discard,
                title: "Discard recording (no take, no scroll)",
                "aria-label": "Discard recording",
                className:
                  "h-[30px] w-[30px] rounded border border-red-500/55 text-red-200 hover:bg-red-900/40",
                children: "×"
              })
            : null
        ]
      }),
      u.jsx("div", {
        className: "hidden xl:block text-[11px] text-amber-200/85 tracking-wide",
        style: { minWidth: 0, marginLeft: 10 },
        children: '("Also" suitable for Banana Groove!)'
      }),
      u.jsxs("div", {
        className: "xen-h1-room-nav flex flex-wrap gap-2 justify-end",
        style: __xenIsDesktop() ? { flexWrap: "wrap-reverse" } : void 0,
        children: [
          u.jsx("button", {
            className: `xen-h1-room-btn px-4 py-1 text-sm ${e === "RESONANCE" ? "bg-purple-300 text-black" : "border border-neutral-700"}`,
            onClick: l,
            children: u.jsxs(u.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-h1-room-disc",
                  "aria-hidden": "true",
                  children: "I"
                }),
                u.jsx("span", { className: "xen-h1-room-label", children: "LIVE ROOM" })
              ]
            })
          }),
          u.jsx("button", {
            className: `xen-h1-room-btn px-4 py-1 text-sm ${e === "L3LAB" && !a ? "bg-cyan-200 text-black" : "border border-neutral-700"}`,
            onClick: d,
            children: u.jsxs(u.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-h1-room-disc",
                  "aria-hidden": "true",
                  children: "II"
                }),
                u.jsx("span", { className: "xen-h1-room-label", children: "MATERIAL FORGE" })
              ]
            })
          }),
          u.jsx("button", {
            className: `xen-h1-room-btn px-4 py-1 text-sm ${e === "TOPOLOGY" ? "bg-white text-black" : "border border-neutral-700"}`,
            onClick: c,
            children: u.jsxs(u.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-h1-room-disc",
                  "aria-hidden": "true",
                  children: "III"
                }),
                u.jsx("span", { className: "xen-h1-room-label", children: "NODAL CENTER" })
              ]
            })
          }),
          u.jsx("button", {
            className: `xen-h1-room-btn px-2 py-1 text-sm ${e === "PSYLAB" ? "text-black" : "border border-neutral-700"}`,
            style: e === "PSYLAB" ? { background: "#f0abfc" } : void 0,
            onClick: __xenOpenPsylab,
            title:
              "Psychedelic Lab: feedback FM, endless staircase, spiral echo, scale crystals and chaos (Room IV)",
            children: u.jsxs(u.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-h1-room-disc",
                  "aria-hidden": "true",
                  children: "IV"
                }),
                u.jsx("span", { className: "xen-h1-room-label", children: "PSY LAB" })
              ]
            })
          }),
          u.jsx("button", {
            className: `xen-h1-room-btn px-4 py-1 text-sm ${e === "MULTITRACK" ? "bg-amber-200 text-black" : "border border-neutral-700"}`,
            onClick: __xenOpenMultitrack,
            title:
              "Multitrack: arrange harvested material on tracks (Room V in this build; the optional games room is not part of it)",
            children: u.jsxs(u.Fragment, {
              children: [
                u.jsx("span", {
                  className: "xen-h1-room-disc",
                  "aria-hidden": "true",
                  children: "V"
                }),
                u.jsx("span", { className: "xen-h1-room-label", children: "MULTITRACK" })
              ]
            })
          }),
          Fte,
          __xenIsDesktop() ? u.jsx(__XenWindowControls, {}) : u.jsx(__XenFullscreenButton, {})
        ]
      })
    ]
  });
}
const Ore = `@keyframes logoMarkerPulse { 0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.2); } 70% { opacity: 0.55; } 100% { opacity: 0; transform: translate(-50%, -50%) scale(6.2); } }
@keyframes mandalaCenterPulse {
  0%, 100% { transform: scale(1); opacity: 0.82; }
  50% { transform: scale(1.08); opacity: 1; }
}`;
function _re(e, t, n, r) {
  const a = P.useRef(n),
    o = P.useRef(r);
  ((a.current = n),
    (o.current = r),
    P.useEffect(() => {
      if (e !== t || o.current?.useRouter) return;
      const i = (/** @type {string} */ b, /** @type {string | undefined} */ g, y) => {
          o.current?.onInputEvent?.({ room: t, type: b, key: g, pointer: y });
        },
        s = (/** @type {Xen.KeyInput} */ b) => {
          const y = b.target?.tagName?.toLowerCase();
          y === "input" ||
            y === "textarea" ||
            y === "select" ||
            (i("keydown", b.key), a.current.onKeyDown?.(b));
        },
        /** @param {KeyboardEvent} b */ l = (b) => {
          (i("keyup", b.key), a.current.onKeyUp?.(b));
        },
        c = (/** @type {Xen.ClientPoint} */ b) => {
          (i("pointerdown", void 0, { x: b.clientX, y: b.clientY }), a.current.onPointerDown?.(b));
        },
        d = (/** @type {Xen.ClientPoint} */ b) => {
          (i("pointermove", void 0, { x: b.clientX, y: b.clientY }), a.current.onPointerMove?.(b));
        },
        p = (/** @type {Xen.ClientPoint} */ b) => {
          (i("pointerup", void 0, { x: b.clientX, y: b.clientY }), a.current.onPointerUp?.(b));
        },
        f = [];
      return (
        n.onKeyDown &&
          (window.addEventListener("keydown", s), f.push({ type: "keydown", listener: s })),
        n.onKeyUp && (window.addEventListener("keyup", l), f.push({ type: "keyup", listener: l })),
        n.onPointerDown &&
          (window.addEventListener("pointerdown", c), f.push({ type: "pointerdown", listener: c })),
        n.onPointerMove &&
          (window.addEventListener("pointermove", d), f.push({ type: "pointermove", listener: d })),
        n.onPointerUp &&
          (window.addEventListener("pointerup", p), f.push({ type: "pointerup", listener: p })),
        () => {
          f.forEach(({ type: b, listener: g }) => {
            window.removeEventListener(b, g);
          });
        }
      );
    }, [e, t, !!n.onKeyDown, !!n.onKeyUp, !!n.onPointerDown, !!n.onPointerMove, !!n.onPointerUp]));
}
const A6 = new Set();
function zre(e) {
  e != null && A6.add(e);
}
function jre(e) {
  e != null && A6.delete(e);
}
const Gre = 18,
  Hre = 0.1,
  Vre = 30;
function Wre(e, t) {
  if (e != null && Number.isFinite(e) && e > 0) return e;
}
function qre(/** @type {number} */ e, t) {
  return t != null && e * 1e3 > t;
}
function Qre(e, /** @type {number} */ t) {
  t < Vre;
}
function Ure({
  canvasRef: e,
  active: t,
  update: n,
  draw: r,
  registerRaf: a = !0,
  roomId: o,
  maxFrameMs: i
}) {
  const s = P.useRef(0),
    l = P.useRef(!1),
    c = P.useRef(0),
    d = P.useRef(n),
    p = P.useRef(r),
    f = P.useRef(null),
    b = P.useRef(null),
    g = P.useRef(0),
    y = P.useRef(0);
  ((d.current = n),
    (p.current = r),
    P.useEffect(() => {
      if (!t) return;
      ((l.current = !0), a && zre(o));
      const x = Wre(i),
        A = () => {
          const v = e.current;
          if (!v) return null;
          if (f.current != null && b.current === v) return f.current;
          const w = v.getContext("2d");
          return ((f.current = w), (b.current = v), w);
        },
        M = (/** @type {number} */ v) => {
          const w = c.current,
            R = w === 0 ? 0 : Math.min((v - w) / 1e3, Hre);
          c.current = v;
          try {
            if ((d.current(R, v), !qre(R, x))) {
              const I = A();
              I ? ((g.current = 0), p.current(I)) : ((g.current += 1), Qre(o, g.current));
            }
            y.current = 0;
          } catch (k) {
            ((y.current += 1), y.current);
          } finally {
            l.current && (s.current = requestAnimationFrame(M));
          }
        };
      return (
        (c.current = performance.now()),
        (g.current = 0),
        (y.current = 0),
        (s.current = requestAnimationFrame(M)),
        () => {
          ((l.current = !1),
            cancelAnimationFrame(s.current),
            a && jre(o),
            (f.current = null),
            (b.current = null),
            (c.current = 0),
            (g.current = 0),
            (y.current = 0));
        }
      );
    }, [t, a, o, i, e]));
}
function Kre({
  room: e,
  roomId: t,
  canvasRef: n,
  active: r,
  update: a,
  draw: o,
  inputHandlers: i,
  inputOptions: s,
  registerRaf: l = !0,
  inputActive: c,
  maxFrameMs: d = Gre
}) {
  (_re((c ?? r) ? e : "NONE", t, i, s),
    Ure({
      canvasRef: n,
      active: r,
      update: a,
      draw: o,
      registerRaf: l,
      roomId: l ? t : void 0,
      maxFrameMs: d
    }));
}
function $re(e, t, n) {
  const r = P.useRef(n.onMount),
    a = P.useRef(n.onUnmount);
  ((r.current = n.onMount), (a.current = n.onUnmount));
  const o = P.useRef(!1);
  P.useEffect(() => {
    if (e !== t) {
      o.current && (a.current?.(), (o.current = !1));
      return;
    }
    return (
      (o.current = !0),
      r.current?.(),
      () => {
        (a.current?.(), (o.current = !1));
      }
    );
  }, [e, t]);
}
function Xre(e, t, n, r) {
  const a = P.useRef(void 0),
    o = P.useRef(void 0);
  ((a.current = r.onKeyDown),
    (o.current = r.onKeyUp),
    P.useEffect(() => {
      if (!(!n || !t))
        return (
          (t.current[e] = { onKeyDown: (i) => a.current?.(i), onKeyUp: (i) => o.current?.(i) }),
          () => {
            delete t.current[e];
          }
        );
    }, [n, t, e]));
}
function Yre(/** @type {Record<string, any>} */ {
  room: e,
  roomId: t,
  canvasRef: n,
  active: r,
  keymapActive: a,
  update: o,
  draw: i,
  inputHandlers: s,
  inputOptions: l,
  registerRaf: c,
  inputActive: d,
  lifecycle: p,
  keymapRegistryRef: f,
  keymapHandlers: b
}) {
  (f && b && Xre(t, f, a ?? r, b),
    Kre({
      room: e,
      roomId: t,
      canvasRef: n,
      active: r,
      update: o,
      draw: i,
      inputHandlers: s,
      inputOptions: l,
      registerRaf: c,
      inputActive: d
    }),
    p && $re(e, t, p));
}
