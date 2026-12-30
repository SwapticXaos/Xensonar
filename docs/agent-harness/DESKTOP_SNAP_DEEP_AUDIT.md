# XenSonar — Deep Audit of Desktop Edition, Ubuntu App Center Snap & Hidden Bugs (Phase VI)

> **Scope & Epistemic Notice**: This is a strictly read-only, empirically grounded audit of the XenSonar Desktop edition (Electron `45.8.2` shell + C++20 JUCE Studio Engine + Linux `.deb`/`.tar.gz`, Windows Inno Setup, macOS bundles), the Ubuntu App Center Snap package (`snap/snapcraft.yaml`, `native/desktop/packaging/snap/`, `.github/workflows/ubuntu-snap*.yml`, `tools/snap/`), and their interaction with the web runtime (`src/package_station/03_desktop_library_sync.js`, `src/forge/editor/07b_preview_controls_and_panels.js`, `native/desktop/Resources/desktop_bridge.js`).
>
> All findings distinguish clearly between **VERIFIED** code/runtime facts (backed by exact `file:line:symbol` pointers and live Node execution) and **`[PROPOSED — NOT IMPLEMENTED]`** architectural improvements. No runtime, packaging, workflow, or test files were modified during this audit.

---

## 1. Executive Summary

XenSonar's Desktop and Ubuntu Snap editions already demonstrate unusually strong engineering discipline in several hard areas: a lock-free C++20 DSP/MIDI sidecar (`XenSonar-Engine`), transactional web-delta updates with rollback (`updater_core.js`), explicit Snap size/WebKit2GTK regression gates (`audit-snap-size.sh`, `audit-linux-packages.cjs`), and a carefully engineered two-way Library Vault (`library_vault.js`).

However, a deep line-by-line audit across the Electron main/preload layers, C++20 JUCE engine, CMake build graph, Linux/Windows installers, GitHub Actions release pipelines, and Snap confinement stack uncovered **12 confirmed hidden bugs** (including **1 critical silent user-data-loss bug**, **4 high-severity runtime/MIDI/security bugs**, and **1 active failing test regression on `main`**) alongside **8 structural build-and-packaging bottlenecks** where both Desktop and Snap can be rebuilt dramatically leaner, faster, and cleaner.

### Top 5 Highest-Impact Findings at a Glance

| Rank | ID | Severity | Area | One-Line Summary |
|---|---|---|---|---|
| 1 | `bug.ds.library_manifest_stale_cache` | **CRITICAL** | Desktop & Snap Vault | Switching the Library folder (`xenLibraryChooseDir`) leaves `cachedLibraryManifest` stale; after one edit + restart, `reconcileExternal` **silently deletes all unreferenced `managed: true` Samples, Materials, and Master Recordings from IndexedDB** (empirically reproduced). |
| 2 | `bug.ds.no_usb_midi_hotplug` | **HIGH** | Desktop & Snap MIDI | `EngineSidecarBridge` enumerates MIDI inputs only once at startup (`Main.cpp:412`) and `desktop_bridge.js:728` never fires `onstatechange`; USB MIDI keyboards plugged in after launch remain invisible until restart. |
| 3 | `bug.ds.rpc_queue_head_of_line_blocking` | **HIGH** | Electron <-> C++ IPC | Single-flight `rpcFlushInFlight` queue (`preload.js:78-249`) plus all-or-nothing `allRealtime` batching (`Main.cpp:1068-1111`) lets one slow plugin scan or UI poll stall live MPE/MIDI notes and demote them onto the GTK Message Thread. |
| 4 | `bug.ds.wildcard_permission_auto_grant` & `bug.ds.renderer_no_isolation_eval` | **HIGH** | Electron Shell Hardening | `main.js:1491-1502` auto-grants **every** Chromium permission by fallthrough; `BrowserWindow` disables `contextIsolation`/`sandbox`, runs `(0, eval)(bridgeSource)` in main world, and exposes raw filesystem/engine IPC globals. |
| 5 | `bug.ds.snap_audio_confinement_and_wayland_contradiction` & `bug.ds.engine_embeds_gstreamer_binary` | **MEDIUM-HIGH** | Snap & Linux Build | Snap runs a double shell wrapper doing redundant `ldd` scans on every launch, forces XWayland despite Wayland drag support, stages `libjack` without JACK/ALSA plugs or engine playback tests, and `XenSonar-Engine` accidentally embeds unused `libgstxensonarsink.so` via `XenSonarWeb`. |

---

## 2. Confirmed Hidden Bugs (VERIFIED)

### 2.1 `bug.ds.library_manifest_stale_cache` — CRITICAL (Silent Data Loss on Library Folder Switch)

- **Verified Locations**:
  - `native/desktop/electron/main.js:1343-1366` (`xenLibraryChooseDir`)
  - `native/desktop/electron/main.js:1469-1486` (`libraryManifestPath`, `cachedLibraryManifest`, `getLibraryManifest`)
  - `native/desktop/electron/library_vault.js:281-321` (`detectExternalChanges`)
  - `native/desktop/electron/library_vault.js:368` (`writeVaultItem`) and `:441` (`commitStreamItem`)
  - `src/package_station/03_desktop_library_sync.js:246-255` (`chooseFolder`), `:299-347` (`runSync`), `:450-457` (`boot` sync)
- **Root Cause (3-Step Failure Chain)**:
  1. **Stale in-memory cache on folder switch**: `getLibraryManifest(libraryDir)` (`main.js:1481-1486`) populates `cachedLibraryManifest` once and never checks whether `libraryDir` changed. When the user picks a new empty folder `dirB` via `xenLibraryChooseDir` (`main.js:1343-1366`), `prefs.libraryDir` is updated to `dirB`, `ensureLibraryLayout(dirB)` creates empty subdirectories, and `getLibraryManifest(dirB)` returns the **old manifest** whose `manifest.libraryDir` is still `dirA` and whose `manifest.items` still tracks every item from `dirA`.
  2. **100% of existing items silently skipped in `dirB`**: Immediately after `chooseFolder()`, `03_desktop_library_sync.js:253` calls `syncNow({ reason: 'folder-changed', reconcileExternal: false })`. `detectExternalChanges({ libraryDir: dirB, manifest })` (`library_vault.js:288`) detects `manifestRoot !== resolvedRoot` and returns `{ rootMissing: true, externallyDeleted: [], needRestore: [] }`. Because `forceRewrite` (`03_desktop_library_sync.js:299`) is empty, lines `343-347` hit `prev && prev.fingerprint === fingerprint && !forceRewrite.has(itemKey)` and **skip every single existing item**. `dirB` stays empty!
  3. **One edit re-binds the manifest root -> next boot deletes user library**: As soon as the user adds or edits **one** item, `writeVaultItem` (`library_vault.js:368`) or `commitStreamItem` (`library_vault.js:441`) executes `manifest.libraryDir = path.resolve(libraryDir)`, overwriting `manifest.libraryDir` to `dirB` while all uncopied old keys remain in `manifest.items`. On the next app launch, `03_desktop_library_sync.js:453` runs `scheduleSync(3000, 'boot')` with `reconcileExternal: true`. Now `manifestRoot === resolvedRoot` (`rootMissing: false`), so `detectExternalChanges` flags **every uncopied `managed: true` item** (Samples, Materials, Master Recordings) in `externallyDeleted[]`. Line `315` calls `ownerActions.remove(row, () => Promise.resolve(true))` **without confirmation**, permanently deleting every unreferenced managed asset from IndexedDB.
- **Empirical Reproduction (Live Node Probe against real `library_vault.js`)**:
  Executed in an isolated `os.tmpdir()` fixture (2026-12-29):
  - `step2_planAfterSwitch`: `{ rootMissing: true, externallyDeleted: [], needRestore: [], externalAudioFiles: 0 }`
  - `step2_skippedExistingItems`: `["db:s:1", "db:s:2"]` (100% skipped, never mirrored to `dirB`)
  - After writing 1 new item (`db:s:3`) and restarting:
  - `step4_reloadedLibraryDirMatchesDirB`: `true`
  - `step4_bootPlan`: `{ rootMissing: false, externallyDeleted: ["db:s:1", "db:s:2"], needRestore: [], externalAudioFiles: 0 }` -> both items scheduled for automatic deletion!

---

### 2.2 `bug.ds.no_usb_midi_hotplug` — HIGH (USB MIDI Devices Plugged In After Launch Never Appear)

- **Verified Locations**:
  - `native/desktop/Source/Main.cpp:412-435` (`EngineSidecarBridge` constructor)
  - `native/desktop/Resources/desktop_bridge.js:697-739` (`navigator.requestMIDIAccess` override)
- **Root Cause**:
  - On Desktop and Snap, `desktop_bridge.js:697` replaces Chromium's `navigator.requestMIDIAccess` with a bridge to the JUCE engine (`xenMidiList` / `xenMidiOpen`).
  - However, `Main.cpp:412` iterates `juce::MidiInput::getAvailableDevices()` **only once inside the `EngineSidecarBridge` constructor**, and neither `Main.cpp` nor `desktop_bridge.js:728-729` polls or subscribes to ALSA/CoreMIDI/WinMM device arrival/removal events or dispatches `MIDIAccess.onstatechange`.
  - **User Impact**: If a musician starts XenSonar Desktop/Snap and then plugs in a USB MIDI keyboard, MPE surface, or microtonal controller (e.g. Lumatone / LinnStrument), the device is completely invisible until XenSonar is fully restarted.

---

### 2.3 `bug.ds.rpc_queue_head_of_line_blocking` — HIGH (Live MPE/MIDI Jitter, MessageManager Demotion & Silent Drops)

- **Verified Locations**:
  - `native/desktop/electron/preload.js:78-249` (`pendingRpcQueue`, `rpcFlushInFlight`, `flushPendingRpcs`, `sendRpcSlice`)
  - `native/desktop/Source/Main.cpp:588, 658-690, 1057-1155` (`dispatchRpc`, `/__xen_rpc_batch`)
- **Root Cause (Three Compounding Flaws)**:
  1. **Single-flight client queue**: `preload.js` serializes ALL non-shell RPCs behind one `rpcFlushInFlight` lock (`preload.js:80, 198-221`). While a slow call (`xenPluginScan`, `xenRackAdd`, `xenWavePluginOpen`, `xenRackPresetLoad`) is executing on the engine, all subsequent real-time `xenRackMpe` / `xenRackMidi` events sit queued in `pendingRpcQueue` waiting for `await sendRpcSlice(slice)`.
  2. **All-or-nothing real-time batch demotion**: `Main.cpp:1068-1111` takes the lock-free `<5 µs` audio-queue fast path **only if `allRealtime == true` for every call in the batch**. If a single UI poll (`xenRackState`, `xenPluginList`) shares the same 2 ms coalescing window as live MPE notes, the entire batch—including every noteOn/pitch-bend packet—is demoted to `MessageManager::callAsync` on the JUCE GTK Message Thread.
  3. **Silent failure resolution & dead duplicate handlers**: `preload.js:174-179` resolves callers with `undefined` when `fetch` throws or the response array is short (making engine disconnects indistinguishable from a valid `undefined` return). Separately, `Main.cpp:658-690` retains dead duplicate `xenRackMidi` / `xenRackMpe` dispatch branches immediately below `tryDispatchRealtimeRpc` (`Main.cpp:588`).

---

### 2.4 `bug.ds.wildcard_permission_auto_grant` — HIGH (Unbounded Chromium Permission Auto-Grant)

- **Verified Locations**:
  - `native/desktop/electron/main.js:1488-1505` (`configurePersistentStoragePermission`)
- **Root Cause**:
  - The function name states its intended scope (`persistent-storage`), and both handlers explicitly check `if (permission === 'persistent-storage')`. Immediately afterward, however, both `setPermissionRequestHandler` (`main.js:1496`) and `setPermissionCheckHandler` (`main.js:1501`) unconditionally fall through to `callback(true)` / `return true` for **every** Chromium permission (`camera`, `geolocation`, `usb`, `hid`, `serial`, `clipboard-read`, `notifications`, `midiSysex`, etc.).

---

### 2.5 `bug.ds.renderer_no_isolation_eval` — HIGH (Unisolated Renderer, `eval()` Bootstrap & Exposed IPC Surface)

- **Verified Locations**:
  - `native/desktop/electron/main.js:1015-1022` (`createWindow` `webPreferences`)
  - `native/desktop/electron/preload.js:289-294` (`(0, eval)(bootstrap.bridgeSource)`)
  - `native/desktop/Resources/desktop_bridge.js:746` (`window.__xenDesktopToken`)
- **Root Cause**:
  - `BrowserWindow` runs with `contextIsolation: false` and `sandbox: false`.
  - `preload.js:291` evaluates `desktop_bridge.js` directly into the renderer main world and attaches raw `ipcRenderer.invoke` capabilities (`xenLibraryWriteItem`, `xenLibraryRemoveItems`, `xenOpenExternal`, `xenUpdateApply`, `xenSaveFile`) plus `window.__xenDesktopToken` to `window`.
  - If any loaded project file, preset name, or pasted HTML/SVG ever triggers script execution in the page context, it immediately inherits full local vault read/write/delete rights, URL launching, and authenticated HTTP access to the local C++ engine.

---

### 2.6 `bug.ds.engine_embeds_gstreamer_binary` — MEDIUM-HIGH (Unused GStreamer `.so` Embedded in `XenSonar-Engine`)

- **Verified Locations**:
  - `native/desktop/CMakeLists.txt:112-144` (`XenSonarWeb` target + `${XEN_EXTRA_BINARY_DATA}`)
  - `native/desktop/CMakeLists.txt:182-234` (`XenSonarEngine` target, line `224` linking `XenSonarWeb`)
- **Root Cause**:
  - `XenSonarEngine` is built with `JUCE_WEB_BROWSER=0` and `XEN_HAVE_GST_SINK=0` explicitly to exclude WebKit2GTK and GStreamer.
  - Yet line `224` links `XenSonarWeb`, which on Linux includes `${XEN_EXTRA_BINARY_DATA}` = **`libgstxensonarsink.so`**. Thus `XenSonar-Engine`—shipped inside `.deb`, `.tar.gz`, and the Ubuntu Snap—embeds a compiled GStreamer shared library inside its binary data that it can never load, inflating binary size and unnecessarily coupling the headless engine build to the GStreamer build target.

---

### 2.7 `bug.ds.snap_audio_confinement_and_wayland_contradiction` — MEDIUM-HIGH (Snap Audio Gap, XWayland Lock-in & Startup Drag)

- **Verified Locations**:
  - `snap/snapcraft.yaml:28-35` (plugs), `:52` (`libjack-jackd2-0`), `:92-100` (`cleanup` part)
  - `native/desktop/packaging/snap/launch.sh:8, 24-30`
  - `native/desktop/packaging/snap/stage-deb.sh:60-62`
  - `native/desktop/electron/launcher.sh:65-90, 99, 118-125, 145-178`
  - `native/desktop/electron/main.js:77-82`
  - `tools/snap/snap-playback.js:1-61` and `.github/workflows/ubuntu-snap-playback.yml:1-92`
- **Root Causes (Four Concrete Snap Issues)**:
  1. **JACK/ALSA confinement & test blind spot**: `snapcraft.yaml:52` stages `libjack-jackd2-0` and `XenSonar-Engine` compiles with `JUCE_ALSA=1` + `JUCE_JACK=1` (`CMakeLists.txt:216-217`), yet `snapcraft.yaml:28-35` declares only `audio-playback` and `audio-record` (no `alsa` or `jack1` plug). Native VST3/LV2 plugin playback relies solely on the `libasound2-plugins` ALSA->Pulse shim, JACK fails outright under strict confinement, and `ubuntu-snap-playback.yml` (`snap-playback.js`) tests **only** Chromium's `AudioContext`—never waking or verifying `XenSonar-Engine` audio output inside the Snap.
  2. **Double shell wrapper + per-launch `ldd` overhead**: `launch.sh` execs `$SNAP/opt/xensonar/XenSonar` (which is `launcher.sh` unpacked from the `.deb`). On **every** Snap launch, `launcher.sh:65-90` spawns `ldd` against both the ~200 MB `electron` binary and `XenSonar-Engine` (completely redundant inside an immutable SquashFS image), runs a `stat -c '%u'` check on `chrome-sandbox` guaranteed to fail because `stage-deb.sh:62` stripped setuid, and applies 1-second-granularity `$(date +%s)` crash detection (`ELAPSED < 3`) where any quick user close or SIGTERM triggers a spurious `--disable-gpu` relaunch (`launcher.sh:145-178`).
  3. **Wayland / X11 contradiction**: `launch.sh:8,30` and `main.js:77` force X11/XWayland on Snap, while `main.js:82` still appends `WaylandWindowDecorations` and `desktop_bridge.js:107-113` already implements `-webkit-app-region: drag` for Wayland frameless dragging. Forcing XWayland on Ubuntu 24.04 Wayland desktops introduces fractional-scaling blur and extra compositor copy latency.
  4. **Unverified destructive `cleanup` part**: `snapcraft.yaml:92-100` deletes files matching `gnome-46-2404`/`mesa-2404` via `find ... -exec rm -f`, leaving empty directory trees and running **no** post-cleanup `ldd` or broken-symlink check against `$CRAFT_PRIME`.

---

### 2.8 `bug.ds.config_dir_collision_and_partial_rollback` — MEDIUM (Profile/Config Collision, Partial Rollback Skew & RAM-Buffered Updates)

- **Verified Locations**:
  - `native/desktop/electron/main.js:56, 85, 118-127, 440-509`
  - `native/desktop/Source/AudioEngine.cpp:86`
  - `native/desktop/electron/launcher.sh:118-125`
  - `native/desktop/electron/library_vault.js:186-195, 357-359`
- **Root Causes**:
  - **Three subsystems share one directory**: `app.setName('XenSonar')` (`main.js:56`) stores Electron's Chromium `userData` (`Cache`, `IndexedDB`, `Local Storage`, `Preferences`) in `~/.config/XenSonar` — the exact same folder as shell prefs (`main.js:85`) and JUCE's `settings.xml` / `rack.xml` / `plugins.xml` (`AudioEngine.cpp:86`). Clearing Chromium cache risks wiping user configs, and backup tools cannot distinguish durable settings from multi-hundred-MB Chromium caches.
  - **Partial fallback rollback creates version skew**: `launcher.sh:118-125` restores **only** `res/app` from `app.prev`, leaving `res/web`, `res/engine/XenSonar-Engine`, and `VERSION.txt` at the broken update version.
  - **Non-atomic & RAM-heavy I/O**: `httpsGetBuffer` (`main.js:440-509`) buffers up to 64 MB update tarballs completely in RAM (`Buffer.concat(chunks)`) instead of streaming to disk while hashing; `saveBufferFrames` (`main.js:118-127`) writes two state files non-atomically; `library_vault.js:189-190, 357-359` does not unlink `.tmp` files if `writeFileSync` throws (e.g. `ENOSPC`).

---

### 2.9 `bug.ds.linux_postinst_root_chown_and_no_flock` — MEDIUM (Root `.deb` Install Race & Group Assumption)

- **Verified Locations**:
  - `native/desktop/packaging/linux/postinst:24-41`
- **Root Cause**:
  - Runs as `root` during `dpkg` / `apt` installation:
    1. `chown -R "$TARGET_USER:$TARGET_USER"` assumes the user's primary group matches their username, failing on Debian/Ubuntu LDAP or corporate systems where the primary group is `users` or a domain group (`chown -R "$TARGET_USER:"` resolves the real primary group automatically).
    2. Deletes `$LOCAL_ENTRY` and `$LOCAL_APP` and modifies `$TARGET_HOME/.config/XenSonar` as `root` without symlink checks (`-L`) and without acquiring the shared `.update.lock` (`flock`) that `install.sh`, `LinuxIntegration.cpp`, and `updater_core.js` coordinate on.

---

### 2.10 `bug.ds.desktop_bridge_css_zoom_and_pcm_pool_leak` — MEDIUM (Canvas Coordinate Drift & Worklet Buffer Pool Leak)

- **Verified Locations**:
  - `native/desktop/Resources/desktop_bridge.js:179` (`document.documentElement.style.zoom`)
  - `native/desktop/Resources/desktop_bridge.js:407-416` (`blobUrlRegistry`)
  - `native/desktop/Resources/desktop_bridge.js:657` (`applyRoute` clearing `t.pcmPending`)
  - `native/desktop/Source/Main.cpp:1180-1184` and `native/desktop/Source/WebStreamProcessor.cpp:22`
- **Root Causes**:
  - **CSS `style.zoom` breaks canvas geometry**: `desktop_bridge.js:179` scales the UI via `document.documentElement.style.zoom` instead of Electron's native `webFrame.setZoomFactor()`. CSS `zoom` skews `getBoundingClientRect()` vs pointer coordinates in 2D Canvas rooms (Wave Editor, Nodal Installation, Spectral Paint).
  - **Worklet pool leak on route change**: `desktop_bridge.js:657` truncates `t.pcmPending.length = 0` without calling `recycle(ch)` on queued `Float32Array` chunks, leaking buffers out of the AudioWorklet's 8-buffer ring pool.
  - **Unchecked frame alignment & silent stream slot drop**: `Main.cpp:1180-1184` computes `frames = getSize() / 8` without rejecting non-multiple-of-8 payloads, and `WebStreamProcessor::streamFor` (`WebStreamProcessor.cpp:22`) silently drops audio if fixed stream slots are exhausted.

---

### 2.11 `bug.ds.audio_engine_input_blip_and_cpack_drift` — LOW-MEDIUM (Input Device Blip, Stale CPack & SPA 200 Catch-All)

- **Verified Locations**:
  - `native/desktop/Source/AudioEngine.cpp:159-180` (`initialise(2, 2, ...)` then immediately disabling all inputs on lines `172-180`)
  - `native/desktop/CMakeLists.txt:237-261` (stale CPack rules for `XenSonarDesktop` + `libwebkit2gtk-4.1-0`)
  - `server.js:61-66` (SPA catch-all returning HTTP 200 `index.html` for missing static asset files)
- **Root Cause**:
  - Opening 2 input channels on deferred audio wake (`AudioEngine.cpp:159`) only to close them milliseconds later (`172-180`) briefly creates a PulseAudio/PipeWire recording stream and triggers desktop microphone-in-use indicators on macOS/Ubuntu.
  - `CMakeLists.txt:237-261` still defines CPack `.deb` rules targeting the superseded WebKitGTK shell (`XenSonarDesktop` + `libwebkit2gtk-4.1-0`), completely diverged from `desktop.yml`'s actual Electron `.deb` assembly.
  - `server.js:61-66` returns HTTP 200 `index.html` for missing `.js`/`.css`/`.wasm` paths instead of HTTP 404.

---

### 2.12 `bug.ds.live_test_drift_forge_preview_ctx` — LOW-MEDIUM (Active Failing Test on `main`)

- **Verified Locations**:
  - `src/forge/editor/07b_preview_controls_and_panels.js:1870-1882`
  - `src/app/forge/07_preview_cache_and_controls.js:836-852` (`__xenCreateForgePreviewAudioContext`)
  - `tests/desktop_updater_playhead_audio_hardening.test.cjs:63`
- **Root Cause**:
  - Verified live via `node --test`: `tests/desktop_updater_playhead_audio_hardening.test.cjs:63` currently **fails** on `main` (`AssertionError`). `07b_preview_controls_and_panels.js:1870-1882` delegates to `__xenCreateForgePreviewAudioContext()` with a fallback `new AudioContext({ latencyHint: 0.15 })` that ignores user-configured `0.15..0.25s` desktop presets if the helper is absent and breaks the test's regex contract.

---

## 3. Live Diagnostic & Test Suite Verification

Executed read-only against the current workspace on 2026-12-29 (Node `v22.24.0`, Linux):

| Check | Scope | Result | Notes |
|---|---|---|---|
| `node tools/build.cjs --check` | Bundle integrity vs `source-manifest.json` | **PASS** | `OK 11025972 bytes sha256 a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09` |
| Desktop & Snap core suite (10 test files, 67 tests) | `desktop_library_vault`, `desktop_slim_updater_and_ux`, `desktop_updater_playhead_audio_hardening`, `snap_managed_updates`, `snap_source_provenance`, `snap_webkit_removal_and_size_audit`, `desktop_chromium_shell_and_brakes`, `desktop_linux_dock_icon_grouping`, `desktop_bridge_p10`, `desktop_live_latency` | **64 PASS / 3 FAIL** | 1 real repo test drift (`desktop_updater_playhead_audio_hardening.test.cjs:63`); 2 container-env artifacts (`snap_source_provenance.test.cjs:23` because `jq` is absent in container; `desktop_live_latency.test.cjs:479` because sandbox hydration strips `+x` on `postinst`) |
| Extended Desktop suite (6 test files, 45 tests) | `desktop_10x_linux_fluidity`, `desktop_audible_clock_compat`, `desktop_input_monitor_safety`, `desktop_linux_parity`, `desktop_preview_playhead_clock`, `desktop_selftest_native_signal` | **44 PASS / 1 FAIL** | 1 container-env artifact (`desktop_linux_parity.test.cjs:446` missing `+x` on `install.sh` under sandbox hydration) |
| Custom `library_vault` folder-switch probe (isolated `os.tmpdir()`) | Reproducing `bug.ds.library_manifest_stale_cache` | **REPRODUCED** | Confirmed 100% skip after switch + `rootMissing: false` + `externallyDeleted: ["db:s:1", "db:s:2"]` on reboot |

---

## 4. How to Build Desktop & Ubuntu Snap Much More Elegantly (`[PROPOSED — NOT IMPLEMENTED]`)

Today's Linux Desktop + Snap pipeline evolved organically from the legacy WebKitGTK era into Electron `45.8.2` + `XenSonar-Engine`. That history left behind **double compilation**, **double packaging** (`.deb` -> unpack -> `.snap`), **double launch wrappers** (`launch.sh` -> `launcher.sh`), and a **55-minute CI polling bridge**. Below is the clean architectural blueprint to eliminate that complexity.

### 4.1 CMake & C++ Build Elegance (`opt.ds.cmake_core_obj_and_split_assets`)
- **Extract `XenSonarCoreObj` (`OBJECT` library)** for the 6 shared C++ files (`AudioEngine.cpp`, `LocalServer.cpp`, `WebStreamProcessor.cpp`, `LinuxIntegration.cpp`, etc.) so they compile **once** instead of twice.
- **Split `XenSonarWeb` (pure web assets) from `XenSonarGstSink` (WebKitGTK-only `libgstxensonarsink.so`)** so `XenSonar-Engine` is genuinely GStreamer-free.
- **Default Linux Electron/Snap builds to `-DXEN_BUILD_WEBKIT_SHELL=OFF`**: stop compiling and running 6 legacy WebKitGTK test suites on every Electron release build; keep WebKitGTK in an opt-in diagnostic workflow.
- **Delete or update stale CPack `.deb` rules** (`CMakeLists.txt:237-261`) so the repo has a single source of truth for Linux packaging.

### 4.2 Single Canonical Linux Staging Payload (`opt.ds.single_canonical_linux_staging_artifact`)
- **Current flow**: `desktop.yml` builds `.deb` -> copies unversioned `.deb` duplicate (~300 MB extra release storage) -> uploads artifact -> `ubuntu-snap.yml` downloads `.deb` -> `stage-deb.sh` unpacks `.deb` with `dpkg-deb -x` -> deletes/chmod-strips `chrome-sandbox` -> `snapcraft` dumps it again and runs a destructive `cleanup` pass.
- **Elegant flow**:
  1. `desktop.yml` produces **one** canonical, deterministic Linux staging tree (`xensonar-linux-payload.tar.zst`) containing `electron/`, `res/app/`, `res/web/`, `res/engine/XenSonar-Engine`, `VERSION.txt`, and `icons/`.
  2. Three thin, parallel stampers consume that identical payload:
     - **`.deb` stamper**: adds `DEBIAN/control` + hardened `postinst` (with `flock` + `chown "$TARGET_USER:"` + `-L` symlink guard) + `launcher.sh` -> `.deb`.
     - **Portable `.tar.gz` stamper**: adds `install.sh` + `launcher.sh` -> `.tar.gz`.
     - **`.snap` stamper**: consumes the payload directly (zero `dpkg-deb -x`, zero `launcher.sh`, zero `chrome-sandbox` setuid hack) -> `.snap`.
  3. Extract `ENGINE_ABI_HASH` computation (currently duplicated at `desktop.yml:140` and `:201`) into one shared script `tools/desktop/compute-engine-abi.sh`.
  4. Pin and SHA-256 verify `MicrosoftEdgeWebview2Setup.exe` in Windows CI (`desktop.yml:298-299`).

### 4.3 Lean, Native-Wayland, Engine-Verified Ubuntu Snap (`opt.ds.snap_direct_launcher_and_native_wayland` & `opt.ds.declarative_snap_pruning_and_post_prime_audit`)
- **Direct Snap launcher (`bin/xensonar`)**: Replace the `launch.sh` -> `launcher.sh` double-indirection with a clean 15-line Snap-native launcher that execs `$SNAP/opt/xensonar/electron/electron "$SNAP/opt/xensonar/res/app" --no-sandbox` directly. Eliminates per-launch `ldd` scans on 200 MB binaries, removes read-only SquashFS rollback dead code, and cuts cold startup latency.
- **Native Wayland on Ubuntu 24.04**: Switch Snap from forced `--ozone-platform=x11` to `--ozone-platform-hint=auto` (keeping `XEN_FORCE_X11=1` as an escape hatch), leveraging the Wayland `-webkit-app-region: drag` support already implemented in `desktop_bridge.js:107-113` and verifying `StartupWMClass` / icon grouping on GNOME 46.
- **Honest Audio Confinement & Real Engine Playback Smoke Test**:
  - Either add optional `alsa` + `jack1` plugs (or document PipeWire-JACK / PulseAudio-only and stop staging unused `libjack-jackd2-0` if JACK is unsupported inside strict Snap).
  - Extend `ubuntu-snap-playback.yml` (`tools/snap/snap-playback.js`) with a second assertion that wakes `XenSonar-Engine` and verifies non-zero RMS audio from the native C++ engine inside the strictly confined Snap—not just Chromium Web Audio.
- **Post-Prime Integrity Gate**: After `snapcraft`'s `cleanup` step, run an automated `ldd` check on `$CRAFT_PRIME/opt/xensonar/electron/electron` and `XenSonar-Engine` plus a broken-symlink scan so GNOME/Mesa content-snap updates can never silently break runtime linkage.

### 4.4 Event-Driven CI Without 55-Minute Polling (`opt.ds.event_driven_snap_ci_no_polling`)
- Replace `desktop.yml:545-598`'s `for i in $(seq 1 220); do sleep 15` polling loop with a reusable `ubuntu-snap.yml` (`on: workflow_call`) triggered directly by `desktop.yml` once `build-check` and `linux` finish.
- Remove the stale hardcoded bootstrap run ID (`DESKTOP_RUN: '50944751843'`) and obsolete `distribution/ubuntu-snap*` branch trigger from `ubuntu-snap.yml:17,22`.
- Replace `jq` in `verify-desktop-source.sh` with `node -e` so provenance checks run cleanly in any Node environment without external CLI dependencies.

### 4.5 Electron Shell & Real-Time Audio/MIDI Polish (`opt.ds.dual_lane_rpc_and_midi_hotplug`, `opt.ds.context_isolation_preload_bridge`, `opt.ds.clean_state_layout_and_streaming_updater`)
- **Dual-lane RPC + USB MIDI hot-plug**: Give `xenRackMpe` / `xenRackMidi` an unqueued high-priority path (`/__xen_rpc_rt`) that never shares a batch with UI/plugin calls, reject promises on HTTP transport errors, delete dead duplicate handlers (`Main.cpp:658-690`), and add 1 Hz device-list diffing in `EngineSidecarBridge` emitting `MIDIAccess.onstatechange` for true USB MIDI hot-plug.
- **Hardened Electron Renderer**: Enable `contextIsolation: true` + `sandbox: true`, move `desktop_bridge.js` behind `contextBridge.exposeInMainWorld`, replace `document.documentElement.style.zoom` with `webFrame.setZoomFactor()`, and narrow `configurePersistentStoragePermission` to an explicit minimal allowlist.
- **Clean State Layout & Streaming Updater**: Move Chromium `userData` to `~/.config/XenSonar/chromium-profile`, keep prefs/JUCE XML in `~/.config/XenSonar/config/`, fix `xenLibraryChooseDir` to invalidate `cachedLibraryManifest` and cleanly migrate/re-mirror the vault, stream delta tarballs directly to disk while hashing (`fs.createWriteStream` + `crypto.createHash`), fix `AudioEngine.cpp:159` to initialize with `0` inputs until input monitoring is explicitly armed, and make `launcher.sh` rollback atomic across `app + web + engine + VERSION.txt`.

---

## 5. Reversible Prioritized Action Plan (`[PROPOSED — NOT IMPLEMENTED]`)

| Priority | Action | Files Affected (Proposed) | Verification Criterion |
|---|---|---|---|
| **P0 (Immediate)** | Fix `xenLibraryChooseDir` stale manifest cache + add folder-switch regression test covering switch -> edit -> reboot | `native/desktop/electron/main.js`, `src/package_station/03_desktop_library_sync.js`, `tests/desktop_library_vault.test.cjs` | Switching folders mirrors all items into `dirB`; rebooting after 1 edit deletes **0** IndexedDB items. |
| **P0 (Immediate)** | Fix active test drift in `07b_preview_controls_and_panels.js` / `desktop_updater_playhead_audio_hardening.test.cjs` | `src/forge/editor/07b_preview_controls_and_panels.js`, `tests/desktop_updater_playhead_audio_hardening.test.cjs` | `node --test tests/desktop_updater_playhead_audio_hardening.test.cjs` exits 0. |
| **P1 (High)** | Narrow `configurePersistentStoragePermission` to explicit allowlist; plan `contextIsolation: true` migration; switch zoom to `webFrame.setZoomFactor` | `native/desktop/electron/main.js`, `native/desktop/electron/preload.js`, `native/desktop/Resources/desktop_bridge.js` | Non-allowlisted Chromium permissions denied by default; Canvas pointer coordinates exact at 75%–150% zoom. |
| **P1 (High)** | Dual-lane realtime RPC for MPE/MIDI + USB MIDI hot-plug polling in `EngineSidecarBridge` | `native/desktop/electron/preload.js`, `native/desktop/Source/Main.cpp`, `native/desktop/Resources/desktop_bridge.js` | Live MPE latency stays `<2 ms` during concurrent `xenPluginScan`; hot-plugged MIDI keyboard appears within `<=1.5 s`. |
| **P2 (Build & Snap Elegance)** | Split `XenSonarGstSink` from `XenSonarWeb`, add `XenSonarCoreObj`, default `-DXEN_BUILD_WEBKIT_SHELL=OFF`, introduce canonical Linux staging artifact + direct Snap launcher + native engine playback check | `native/desktop/CMakeLists.txt`, `snap/snapcraft.yaml`, `native/desktop/packaging/snap/*`, `.github/workflows/desktop.yml`, `.github/workflows/ubuntu-snap*.yml` | Zero `libgstxensonarsink.so` in `XenSonar-Engine`; no `ldd` on Snap cold boot; Snap playback workflow verifies both Chromium and JUCE engine audio; CI wall-clock time reduced without 55-minute polling. |
| **P3 (Polish)** | Separate `chromium-profile` from config/JUCE XML, stream delta downloads, fix `postinst` `chown "$TARGET_USER:"` + `flock`, fix `AudioEngine.cpp:159` input-open blip, fix `applyRoute` PCM pool recycle | `native/desktop/electron/main.js`, `native/desktop/packaging/linux/postinst`, `native/desktop/Source/AudioEngine.cpp`, `native/desktop/Resources/desktop_bridge.js`, `server.js` | Clean `dpkg` upgrade on LDAP primary groups; zero mic-indicator blip on engine wake; zero Worklet buffer leak on route toggle. |

---

## 6. Phase VI-B Implementation Status (Applied on `main`, 2026-12-29)

Following explicit user authorization after backing up `main`, the following high-confidence, non-breaking hardening and build-elegance items were implemented and verified on `main` (bundle rebuilt via `node tools/build.cjs`, `index.html` SHA-256 `51783b103889879806c9819018e761c21345f96061187b1624e1e1f8256297af`):

- **`bug.ds.library_manifest_stale_cache` (FIXED)**: Added `resetManifestForFolderSwitch` in `native/desktop/electron/library_vault.js` (plus `.tmp` unlink cleanup in `saveManifest` & `writeVaultItem`), wired `xenLibraryChooseDir` in `native/desktop/electron/main.js` to reset `cachedLibraryManifest` atomically, added belt-and-suspenders `staleFolderSwitch` guard in `src/package_station/03_desktop_library_sync.js`, and made `saveBufferFrames` atomic.
- **`bug.ds.no_usb_midi_hotplug` (FIXED)**: Added `juce::Timer`-driven `refreshMidiDevices(true)` hot-plug polling + `xenMidiPortsChanged` event emission in `native/desktop/Source/Main.cpp` and full `MIDIAccess.onstatechange` input/output synchronization in `native/desktop/Resources/desktop_bridge.js`.
- **`bug.ds.rpc_queue_head_of_line_blocking` (FIXED)**: Split `native/desktop/electron/preload.js` into independent `realtimeRpcLane` (`xenRackMidi`, `xenRackMpe`) and `controlRpcLane` queues so slow plugin/UI RPCs never block or demote live notes, and removed dead duplicate MIDI/MPE branches in `Main.cpp`.
- **`bug.ds.wildcard_permission_auto_grant` (FIXED)**: Replaced wildcard fallthrough in `configurePersistentStoragePermission` (`main.js`) with explicit `ALLOWED_RENDERER_PERMISSIONS` + audio-only `media` validation.
- **`bug.ds.engine_embeds_gstreamer_binary` (FIXED)**: Split `libgstxensonarsink.so` into `XenSonarGstSink` (`GstSinkBinaryData.h` / `XenGstData`) linked solely to `XenSonarDesktop` (`native/desktop/CMakeLists.txt`, `Source/WebAudioOutput.cpp`).
- **`bug.ds.pcm_route_buffer_leak_and_unaligned_push` (FIXED)**: Recycled queued `Float32Array` buffers in `desktop_bridge.js:applyRoute` and enforced 8-byte stereo float alignment (`HTTP 400`) on `/__xen_pcm` in `Main.cpp`.
- **`bug.ds.linux_packaging_postinst_and_launcher_races` (FIXED)**: Guarded `launcher.sh` `ldd` scan inside `$SNAP`, ignored `SIGINT`/`SIGTERM` (`130`/`143`) for GPU fallback, expanded shell rollback to restore `web`/`engine`/`VERSION.txt`; hardened `postinst` with `chown -R "$TARGET_USER:"`, `[ ! -L ... ]` symlink guards, and `flock -w 5`; added Node.js JSON fallback to `verify-desktop-source.sh`; added empty-directory pruning and dangling-symlink check to `snap/snapcraft.yaml`; updated `server.js` to return `404` for missing static assets.
- **`bug.ds.active_forge_preview_test_drift` (FIXED)**: Restored Electron playback latency hint in `src/forge/editor/07b_preview_controls_and_panels.js` and aligned `tests/desktop_updater_playhead_audio_hardening.test.cjs` with `07_preview_cache_and_controls.js`.
- **Deferred (Requires Live Electron GUI / Multi-OS CI Validation)**: `contextIsolation: true` + `sandbox: true` renderer migration, `chromium-profile` directory migration, `ubuntu-snap.yml` `workflow_call` refactor, and `AudioEngine.cpp` 0-input default validation.

