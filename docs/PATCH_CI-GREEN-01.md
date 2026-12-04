# CI-GREEN-01 — red checks fixed; one build for AI Studio and CI; DNA Brush Resonance restored

## BUILD-ONE-01: one build path
AI Studio had replaced `tools/build.cjs` with its own esbuild pipeline (f7136ff), using esbuild ^0.28 and different options.
The result was an `index.html` that differed from the reference build (`tools/build.py`).

The fix:
- `tools/build.cjs` again delegates to `tools/ts_module.cjs` and `tools/minify.cjs`, like `build.py`.
- Both helpers use the esbuild in `tools/slim` and fall back to the root `esbuild`.
- The root `package.json` pins esbuild to 0.25.10, the same version as `tools/slim`.

Verified: `node tools/build.cjs --check` reports byte-identical output to `build.py`, both with and without `tools/slim/node_modules`.

## DNA-BAND-01: DNA Brush Resonance as before DNA Extract
DNA Extract (457b62f/f7136ff) changed two things about captured donors:
- It stored song captures with `band:null`. Box and lasso captures used to carry their band.
- It normalized the captured level.

Resonance then pulled the carrier's own partials down. On the test material, the fundamental went from −34 dB to −58 dB, where it used to stay at −35.8 dB.

The fix:
- Box and lasso captures carry `band:{lo,hi}` again. Full-band captures keep `null`.
- Captures keep the song's level (`normalize:false`).

The measurements now match the state before DNA Extract exactly.

## Tests updated to current, intended behavior
- `harmony_grid_and_lifecycle`: five source-text checks now follow refactored code. The behavior is unchanged:
  - the Taktometer mask click;
  - the redesigned DNA icon;
  - the `playTok` guard;
  - `sendBridge` in the dependency list;
  - the Morph-star resize-edge condition.
- `wave_spectral_tools`: the new `donorExtract` tool. Stamp capture now uses the Capture button, because R was deliberately dropped as the stamp hotkey.
- `wave_spectral_more` / `wave_spectral_donor`: donor capture goes through DNA Extract, using Box for a time-span + band capture.
