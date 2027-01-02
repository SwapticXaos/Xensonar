# Contributing to XenSonar

Welcome! XenSonar is a self-contained, high-performance microtonal web instrument. Because its audio engine behaves like a real-time game loop while its studio rooms perform heavy offline DSP, a few clear conventions keep the codebase fast, predictable, and safe to refactor.

---

## 1. Repository Layout

```text
source-manifest.json     Exact file order for every CSS layer and JS/TS chunk
tools/build.cjs          Main Node.js builder (byte-identical to tools/build.py)
tools/minify.cjs         esbuild 0.25.10 compactor for the shipped index.html
server.js                Local Express server (port 3000) serving index.html
src/
  01_app_runtime.js      Main application shell & Live Room wiring
  audio/                 Voice ownership (01/01b), Entrophon backend & Particle FX (02/02b), Live Voice & Direct Synth (05/05b), RFL
  rhythm/                Live Room drum/bass engines (02_bass_and_rack.js + 02b_room_shell_and_playfield_handlers.js) and scheduler
  mix/                   Quick Rack presets (03) & One-Shot assignments/PCM worker (03b), Meta Menu, spatial routing, synth registry
  runtime/               Instrument timing & admission (05) + Recipe/EQ ZIP packaging (05b), lifecycle, monitoring
  nodal/                 Coupled modal synthesis engine (Room III)
  forge/                 Offline synthesis engines:
    workbench/             Donor Workshop state store, presets, recipe normalization
    hybrid/                Cecilia/Hybrid offline worker & playback runtime
    dual/                  Dual Donor aligned DSP, worker, session store
    rich_transfer/         Rich Transfer (Phrase + Spectral Passage Implant) DSP & UI
    fractalia/             Fractalia relational instrument engine
    emilia/                Emilia nodal-carrier offline renderer
    module_bundle/         Pure offline donor/carrier analysis & rendering modules
  rooms/                 Lazy-loaded room UI chunks (all modules <= 185 KB):
    01b_lab_forge_voices.js           Room II · Forge Voices DSP & voice editor
    lab.js                            Room II · SpectralForge IIFE entry & nav
    02b..02f_lab_*.js                 Room II · Canvas/tools, raw intake, hearing, V2 analysis, room shell
    03..05_lab_donor_*.js             Room II · Donor Workshop panels, Dual Donor & 4-mode dialog
    canonical.js                      Room II · Melodic Loop IIFE entry, Note Clips & transport
    03..06_canonical_*.js             Room II · Samples/export, editors, composer canvas & room controller
    nodal.js                          Room III · Nodal Center UI
  post-oct/              Wave Editor (3-slice UI), Spectral Paint (4-slice), Psy Lab, Multitrack (DSP + Room)
  ts/                    TypeScript runtime contracts (RoomBus, VersionedStore)
styles/areas/            Layered CSS files concatenated in manifest order
tests/                   Node.js built-in test runner suites (`node --test`) + `helpers/load_section.cjs`
tools/arch_check.cjs     Checks & Balances 5-auditor gate (`npm run check:arch`)
```

---

## 2. How the Chunk & Manifest System Works

XenSonar does **not** use ES module imports between files inside the same chunk. Instead, `tools/build.cjs` concatenates each section's `files` array from `source-manifest.json` in exact order and then minifies the assembled script with `esbuild`.

### Critical Rule: IIFE Scope Boundaries

Lazy room chunks such as `js-019-xen-room-lab` and `js-018-xen-room-canonical` contain a main IIFE (`(() => { "use strict"; ... })()`):

- Files listed **before** `src/rooms/lab.js` (e.g. `02_lab_meter_and_parts.js`, `02_rich_transfer_ui.js`) execute **outside** the IIFE. They must **never** reference variables declared only inside `lab.js`'s IIFE (doing so causes runtime `ReferenceError` and esbuild `*2` shadowing renames).
- Files listed **after** `src/rooms/lab.js` (`03_lab_donor_workshop_panels.js`, `04_lab_dual_donor_workbench.js`, `05_lab_donor_workshop_dialog.js`) live **inside** the same IIFE body, sharing lexical scope with `lab.js` and closing with `return Object.freeze({...})()`.
- After adding a TypeScript module, run `node tools/typecheck_app.cjs --write-bridge`. `npm run typecheck:app` checks every call from JavaScript into TypeScript.
- Give data that crosses a function boundary a name: an interface in the `.d.ts` file of its area (map: `docs/ARCHITECTURE.md`, TS-APP-02), used as `/** @type {import('../ts/<area>/<file>').Name} */`. Structures that several parts of the app hand to each other also have a short name in `src/ts/xen.d.ts`: write `/** @type {Xen.LoopComposer} */`.
- A function that reads only a few fields of a large structure names them: `Pick<Xen.LiveParams, 'gridTuning' | 'gridBase'>`. A component names the shared state it needs: `Xen.Props<'loopComposer' | 'nexusRefs'>`; a caller that forgets one of them fails the check.
- Annotate structures, not plain numbers and text. Files listed in a `tsconfig.*.json` do not know the `Xen` names; use the path there.
  - Put the comment on the line above a declaration or directly before the name: `let /** @type {T | null} */ x = null;`. Before a `let` in the middle of a line, or inside `for (const … of …)`, TypeScript ignores it; there, cast the list: `of /** @type {T[]} */ (list)`.
  - A cast `/** @type {T} */ (value)` says that the caller guarantees it. Do not cast a possible `null` away without looking whether it can happen.
  - A field that a class fills outside its constructor (`build()`, `open()`): `/** @type {HTMLButtonElement} */ this.playButton = …` where it is made. The named type means it is there when it is read; write `| null` if readers must check.
  - If a test looks a function up by its text, put the types in `@param` lines above it instead of inside the brackets.
  - `node tools/typecheck_app.cjs --list <text>` names every finding. The baseline is empty: fix a new finding or type it, do not add it to the baseline.
  - Type the parameters of a new function, otherwise the share of unknown reads rises and the check fails (`--unknown` shows where).
  - Several tests find a function by its text in `src/`. Write its types in front, as `/** @param {number} x */ function f(x)`, not inside the brackets. In `const a = …, b = …` the comment goes directly before the name.
- Every text a user can see is English; coined names such as "Taktometer" stay as they are. `tests/ui_text_english.cjs` reads all strings in `src/` and reports German ones. Some code recognises an error by its wording (package backup retries), so change message and check together.
- Always register any new file in `source-manifest.json` and run:
  ```bash
  node --test tests/room_scope_integrity.test.cjs
  ```

---

## 3. Legacy Symbol Glossary ("Rosetta Stone")

Parts of the codebase originated from an earlier compiled React/Zustand bundle. When reading `src/rooms/lab.js` or `src/rooms/03..05_lab_*.js`, use this quick lookup table:

| Symbol | Meaning |
| --- | --- |
| `P` | React namespace (`P.useState`, `P.useEffect`, `P.useSyncExternalStore`, `P.createElement`) |
| `u` | React JSX runtime (`u.jsx`, `u.jsxs`, `u.Fragment`) |
| `pe` | SpectralForge Zustand store (`pe(selector)` hook, `pe.getState()`, `pe.setState()`) |
| `Vt` | Active Donor audio runtime & prepared model store (`Vt.getSnapshot()`, `Vt.subscribe()`) |
| `xt` | SpectralForge Web Audio preview engine (`xt.stop()`, `xt.invalidateBuffer()`, `xt.getContext()`) |
| `Zp` | Shared offline AudioContext / sample-rate provider |
| `ph` | `SpectralData` grid class (width × height magnitude & grain fields) |
| `cU()` | React hook returning current `Vt` donor runtime snapshot |
| `QGe` | Hearing-mode picker & Donor Workshop launcher wrapper |
| `__F341Workbench` | Donor Workshop configuration, preset & output state store |
| `__F352Runtime` / `__F352Session` | Hybrid / Cecilia offline render runtime and session recipe store |
| `__F35634DualWorkbench` | Dual Donor A+B Assembly UI component |
| `__F35636DualStore` / `__F35636DualDSP` | Dual Donor state store & aligned DSP worker |
| `__ForgePassageImplant` | Rich Transfer (Phrase Retune & Spectral Passage Implant) DSP engine |
| `__F3564Master` | Forge master tuning / live gain controller |
| `__ForgeF33` | Core offline donor analysis, material planning & diagnostics facade |

---

## 4. The Hot / Warm / Cold Performance Contract

Before touching runtime code, identify which zone your change belongs to (full specification in [docs/HOT_COLD_CONTRACT.md](docs/HOT_COLD_CONTRACT.md)):

1. **HOT · Audio Thread** (`AudioWorklet.process()`, audio graph): Zero allocations, zero per-block messages, smooth `AudioParam` ramps only.
2. **HOT · Control** (25 ms scheduler ticks, live note triggers, slider → `AudioParam`): Work strictly proportional to events in the window. **No React renders, no `localStorage`, no `JSON.stringify`, no DOM reads.**
3. **WARM · Main Room UI** (React UI, canvas visuals): Controls write directly to audio first (≤ 1×/frame); state persistence waits until the gesture settles.
4. **COLD · Studio & Offline** (Material Forge, Donor Workshop, Rich Transfer, Wave Editor, Package Station): Must sleep completely while Live Room is playing — no background `requestAnimationFrame`, timers, or live audio nodes leaking out.

### DOM & Browser Safety Rules

- **Guard every Observer & 2D Canvas Context**: Always check `typeof ResizeObserver === 'function'` (or `IntersectionObserver` / `MutationObserver`) and `node instanceof Element` (or `node instanceof Node` for `MutationObserver`) before calling `.observe(node)` — or use `__xenObserveElement` / `__xenObserveResize` / `__xenObserveNode` from `src/startup/02_runtime_hygiene.js`. Never chain `.getContext('2d').foo()` directly without null-checking the context first.
- **Guard `localStorage` / `sessionStorage` / `JSON.parse`**: Private browsing, quota limits, or corrupted storage must never block boot or room startup; use `__xenSafeReadJsonStorage` / `__xenSafeWriteStorage` or wrap reads/writes in `try/catch`.
- **Avoid full-screen `backdrop-filter: blur(...)`** on large studio dialogs over live canvases (causes compositor stalls in Chromium/Linux).
- **Guard optional cross-chunk globals**: When core modules read optional engines (like `__ForgePassageImplant` or `__ForgeVoices`), guard with `typeof ... !== 'undefined'` so isolated worker tests and partial boots stay clean.

---

## 5. Development & Verification Workflow

1. Edit source files under `src/` or `styles/` (never edit `index.html` directly — it is generated).
2. Rebuild, check syntax, and run the Checks & Balances architecture gate:
   ```bash
   npm run build
   npm run check:arch
   ```
3. Run focused unit & integrity tests:
   ```bash
   node --test tests/architecture_checks_and_balances.test.cjs \
               tests/room_scope_integrity.test.cjs \
               tests/forge_rich_transfer.test.cjs \
               tests/wave_mod_and_rich_transfer.test.cjs \
               tests/dual_donor_aligned.test.cjs \
               tests/harmony_grid_and_lifecycle.test.cjs
   ```
4. Verify in a real browser (`npm start` → `http://localhost:3000`): confirm zero console errors across room switches and studio dialogs.
5. Check bundle parity: readable formatting and comments in `src/` are stripped by `tools/minify.cjs`, so refactoring for clarity should not increase the built `index.html` size (enforced automatically by `npm run check:arch`).
