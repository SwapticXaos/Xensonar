# DESKTOP-SHELL-01 — XenSonar Desktop: own shell, native audio, plug-in rack, download link

Date: 2026-12-08 · Code: `native/desktop/`, `.github/workflows/desktop.yml`, `src/runtime/instrument/05_timing_and_admission.js` (download panel)

## What it is

A native application (C++20, JUCE 9, CMake) that runs the **unchanged** web instrument (`index.html`, compiled into the
binary) in its own window and adds what a browser cannot do:

| Capability | How |
|---|---|
| Own window, no browser UI | `WebBrowserComponent` (WebView2 / WKWebView / WebKitGTK) inside a JUCE `DocumentWindow` |
| Native audio devices | `AudioDeviceManager`: WASAPI + DirectSound (Windows), Core Audio (macOS), ALSA + JACK (Linux); device and buffer chosen in *Audio settings*, saved |
| Plug-in host | VST3 (all), AU (macOS), LV2 (Linux): scan, instrument slots, insert chain, editor windows, bypass, order, state saved with the plug-in's own data (`rack.xml`) |
| Hardware MIDI | all inputs feed the instrument slots of the rack; the page gets Web MIDI from the native devices in every WebView (polyfill: native ports plus the virtual output **XenSonar Native Rack**). WebView2's own Web MIDI asks a permission nobody can answer in the shell and would compete for the devices (Windows opens a MIDI device in one process only); it stays reachable as `navigator.__xenWebMidi` |
| Web audio → rack | optional (**ROUTE: RACK**, default off): what the page sends to its speakers goes through the insert chain instead |

Nothing in the web instrument was removed or changed in sound. In the shell, with the route off, it plays exactly as in
the browser. The desktop parts only appear inside the shell (`window.__XenDesktop`).

## Architecture

```
 ┌─────────────── XenSonar (one process) ──────────────────────────────────────────────┐
 │ LocalServer 127.0.0.1:47613–47617  ──serves──▶ WebView (index.html, desktop_bridge) │
 │   COOP/COEP → secure context + crossOriginIsolated (AudioWorklet works)             │
 │                                                                                     │
 │ WebView  ──__juce__invoke──▶ native functions (xenRack*, xenMidi*, xenDesktopInfo…) │
 │          ──xenPcm (1024-frame blocks)──▶ WebStreamProcessor (FIFO, drift-steered    │
 │                                          resampling, target buffer 60 ms)           │
 │ AudioProcessorGraph: [web streams] + [instrument slots ← MIDI]                      │
 │                       → insert 1 → insert 2 → … → meter → audio device              │
 └─────────────────────────────────────────────────────────────────────────────────────┘
```

* **Why a local server instead of a custom URL scheme:** a `juce://` page is not a secure context on Linux and macOS,
  and AudioWorklet needs one. Fixed ports keep the page origin stable, and with it `localStorage` / IndexedDB (presets,
  library). If none of the five ports is free the app says so and quits.
* **Route web → native:** `AudioNode.connect/disconnect` are patched so a connection to a realtime context's destination
  goes to a tap worklet (`xen-desktop-tap`) when the route is on. OfflineAudioContext is never touched (renders/export stay
  as they are). The tap sends interleaved float32 blocks; the native side keeps a FIFO per stream and steers its resampling
  ratio (±0.5 %) to hold the fill at the target, so browser clock and device clock never drift apart.
* **Non-ASCII messages:** JUCE's Linux path reads a message as ASCII; the bridge escapes everything above U+007F as `\uXXXX`.

## Files

`native/desktop/`
* `CMakeLists.txt` — JUCE fetched (tag 9.0.7) or `-DXEN_JUCE_DIR`; CPack DEB + TGZ on Linux (only our own files).
* `Source/Main.cpp` — app, single instance, windows. `LocalServer.*` — HTTP server. `AudioEngine.*` — devices, graph,
  rack, scan, state. `WebStreamProcessor.*` — web audio streams. `RackWindow.*` — rack UI. `ShellComponent.*` — WebView,
  native functions, MIDI, self-test.
* `Resources/desktop_bridge.js` — `window.__XenDesktop`, route tap, Web MIDI polyfill, handle (bottom right:
  **NATIVE RACK**, **ROUTE: DIRECT / RACK**).
* `packaging/windows/xensonar.iss` — Inno Setup installer.
* `tests/selftest_basic.js`, `tests/selftest_audio.js` — self-tests (below).

User data: `~/.config/XenSonar` (Linux), `%APPDATA%\XenSonar` (Windows), `~/Library/XenSonar` (macOS):
`settings.xml`, `audio-device.xml`, `plugins.xml`, `rack.xml`, `WebView2/`.

## Build

```bash
cmake -S native/desktop -B build/desktop -DCMAKE_BUILD_TYPE=Release
cmake --build build/desktop --parallel
```
Linux needs: `libasound2-dev libjack-jackd2-dev libwebkit2gtk-4.1-dev libgtk-3-dev libfreetype-dev libfontconfig1-dev
libcurl4-openssl-dev ladspa-sdk`. Windows: Visual Studio 2022 and the WebView2 SDK from NuGet (see the workflow).

## Self-test

`XEN_DESKTOP_SELFTEST=1` loads the page, runs a probe, prints `XEN-SELFTEST {json}` and quits.
`XEN_DESKTOP_SELFTEST_SCRIPT=<file>` adds a script, `XEN_DESKTOP_SELFTEST_DELAY` (ms, default 15000) waits longer.

Verified on Linux (Xvfb, JACK dummy device 48 kHz / 256, lsp-plugins-lv2):
* basic: secure context, crossOriginIsolated, AudioWorklet, app mounted, bridge, MIDI polyfill with
  "XenSonar Native Rack", download button hidden → `pass: true`
* audio: 176 LV2 plug-ins found, "LSP Surge Filter Stereo" as insert, 330 Hz tone from the page through the route:
  stream at 44.1 kHz, fill ≈ 56 ms, 0 underruns, 0 overruns, output peak 0.30 → `pass: true`
* packages: `.deb` (10.7 MB: `/usr/bin/XenSonar`, desktop entry, icon) and `.tar.gz`

Windows and macOS are built and start-tested only by CI (no machine here): `XEN_DESKTOP_SELFTEST_OUT=<file>` writes the
report to a file (a Windows GUI app has no console).

## Installers and download link

`.github/workflows/desktop.yml`
* push / PR touching `native/desktop/**` (or `index.html`): builds Linux (with both self-tests), Windows, macOS; artifacts 14 days.
* tag `desktop-v*` or manual run with *release*: GitHub Release with fixed names:
  `XenSonar-Desktop-Windows-Setup.exe`, `XenSonar-Desktop-Windows-Portable.zip`, `XenSonar-Desktop-macOS.dmg`
  (universal, ad-hoc signed), `XenSonar-Desktop-Linux-amd64.deb`, `XenSonar-Desktop-Linux-x86_64.tar.gz`.

Web page (DESKTOP-DL-02): a **⤓** button next to *Rec* opens the panel *XenSonar Desktop* with one tab per system
(the visitor's system first) and, per tab:
* the files (links to `releases/latest/download/<name>`), with size and SHA-256 from the GitHub API (`asset.digest`);
* **Install — what you will see**: the clicks, including the expected warning (SmartScreen "Windows protected your PC" →
  *More info* → *Run anyway*; macOS Gatekeeper → *System Settings → Privacy & Security → Open Anyway*; Ubuntu App Center
  → *Install*, third-party label);
* **Why the warning**: no paid code-signing certificate (Authenticode / Apple Developer ID + notarisation);
* **How these files were checked instead**: built only by GitHub Actions from the public source (commit linked), signed
  build provenance per file (`actions/attest-build-provenance`, Sigstore; `gh attestation verify <file> -R …`), SHA-256
  (`SHA256SUMS.txt`), automatic start tests on all three systems (reports in `XenSonar-Desktop-Selftests.txt`) — the
  release job depends on all of them, so a published release has passed them;
* **What stays uncertain**: no OS-recognised publisher, no test on real audio hardware or third-party plug-ins,
  plug-ins run in-process, early version;
* **Open source and licences**: source link, XenSonar's own licence (`__XEN_DESKTOP_OWN_LICENSE`, empty until decided),
  JUCE (AGPLv3 / commercial), VST3 SDK (MIT), LV2 (ISC), the system web views.

The release is only looked up when the panel opens (no request on load; the page stays offline-capable); while no release
exists the panel says so and the links are dimmed. Hidden inside the shell.

Click-only installation: the Windows installer carries Microsoft's WebView2 bootstrapper and installs the runtime only
where it is missing; the Linux `.deb` opens in App Center / Software Install with a double-click and pulls its system
dependencies itself; macOS is drag-to-Applications.

## Found by the start tests on the CI runners (fixed)

| System | Symptom | Cause | Fix |
|---|---|---|---|
| Linux | page loaded, app never mounted | `StreamingSocket::write` sends once; a send interrupted by a signal (EINTR) ended the transfer: the 10 MB page arrived cut off | own send loop (EINTR / EAGAIN retried, no SIGPIPE), graceful close |
| Windows | no `window.__JUCE__`, no bridge | WebView2 registers its document-start scripts asynchronously; the first navigation ran before | watchdog: a page that finished loading without its bridge is loaded once more |
| Windows | self-test never reported | WebView2's `requestMIDIAccess` waits for a permission | Web MIDI always from the native devices |
| all | test started before the page | fixed delay | self-test starts `XEN_DESKTOP_SELFTEST_DELAY` ms after page + bridge are ready; every step has a time limit |

`XEN_DESKTOP_LOG=<file>` writes a progress log (start, server, served files, page state every 5 s, self-test); the CI
start tests print it and upload a screenshot when the app does not report.

## Open decisions (owner)

1. **JUCE licence.** JUCE is AGPLv3 or commercial. Publishing a binary means either releasing XenSonar under AGPLv3
   (source open — it already is public, but has no licence) or a JUCE licence (Starter is free below a revenue limit;
   check the current terms). No release before this is decided.
2. **macOS signing.** Without an Apple Developer ID (yearly fee) and notarisation, macOS warns on first start
   (right-click > Open). Windows: without a code-signing certificate SmartScreen warns ("More info > Run anyway").
3. **ASIO** (Windows, lowest latency): needs the Steinberg ASIO SDK under its own licence; WASAPI for now.
4. **CLAP** hosting: JUCE has none built in; later via the clap-juce-extensions / own host.

## Honest limits of this first step

* The web engines still compute in the WebView. **ROUTE: RACK adds latency** (the target buffer, 60 ms default,
  adjustable 20–300 ms in the rack). The gain now is native plug-ins, native devices and MIDI; the latency gain comes when
  engines move native.
* Next steps, in order of benefit: Xensonar grid/keyboard → rack instruments over MIDI (with microtonal pitch: MPE /
  per-note pitch bend); native file storage (library outside the browser quota); CLAP; native ports of the heavy engines
  and the P0-N kernel from `reference/ts-400.2`.
