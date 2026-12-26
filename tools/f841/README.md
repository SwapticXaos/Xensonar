# XenSonar F841 · frozen retrieval benchmark

Run in a disposable local directory. Node 24.24.0, Python 3.12.16 on Linux. The scripts execute isolated snippets of the two source snapshots. Use only trusted checkouts. Source trees are not bundled.

From a local clone of https://github.com/SwapticXaos/Xensonar with both commits available, set REPO to its absolute path. From a disposable copy of tools/f841 run

```sh
mkdir -p hist now
git -C "$REPO" archive 3d7b4c58ad3a2576e35147b5a6d5a37d8f35fc22:r20-p2 src | tar -xf - -C hist
git -C "$REPO" archive 3bf925c1ebe484f761e1a85a667bd5747b1f2447 source-manifest.json src | tar -xf - -C now
npm install --no-save acorn@8.15.0 esbuild@0.25.10 typescript@5.6.3
bash run.sh
```

F.json holds the original 841 unresolved source paths. diff.json holds 14 prior behavioral reference paths. ctrl.json holds 261 single-target references based on unique text anchors. strong.json is the 161-path development subset with at least four anchors. The other 100 have two or three anchors and were held out. These are frozen fixtures. The earlier discovery of these cohorts is outside the replay.

rank.json maps each source to [feature count, ranked candidates]. Each candidate is [path, score, matched 11-grams, symbols and pairs, target-exclusive matches, symbol examples]. Missing targets have score zero. show.py defines the gate. loc.json records [first line, hits in a 25-line window] where at least four matching 11-grams occur once each in the raw target. tests.json records the selective checks. Tokens and generated results stay local.

Expected top-1 / top-2 / top-5 counts are 13/14/14, 141/149/150, 71/79/81. Filtered top-1 hits over accepted cases are 13/13, 114/120, 44/49. F has 228 strong JS, 14 strong TS, 569 weak, 30 empty. Control targets may have valid alternatives. This is path retrieval, not proof of safe substitution. No full application or native audio tests are performed.

## Recovery handoff

The editable TSV files contain the full ranked map (841 rows), case studies and controls. Column names and notes are in German. JS and TS flag strong retrieval candidates, not merge approvals. Start with cases.tsv. Preserve explicit audio start precedence, delegated worklet loading, adaptive oversampling and the shared FFT. Never restore an old module by score alone.

Keep AI Studio on main. Continue on a separate branch. The replay is pinned to the two commits above even if main advances. No compiled runtime or release files are changed by this checkpoint.

## Current checkout checks (Node 24)

Run from the root of this branch, without historical checkout or npm install.

```sh
node tools/f841/test-bus.cjs
node tools/f841/test-wave.cjs
node tools/f841/test-pcm.cjs
node tools/f841/test-donor.cjs
node tools/f841/test-evolution.cjs
```

These historical contracts are isolated test references. Before connecting any to the build, verify the existing main symbols and generated output, then run browser and desktop gates. Overtone mode is varied in the wave test but does not currently change PCe decisions.

The PCM reference has its own counter for tests only. A production migration must replace the original allocator and migrate all its users together. Two live counters could admit twice the intended 32 MiB.

Donor noise and residual texture use R20 P2 as an independent test reference. Keep its private inverse FFT outside the production build. The current JS engine must use the shared FFT. Reset clears overlap buffers and retains the random sequence. This test does not qualify native FFT implementations.

The evolution checks protect two intentional changes from historical rollback. They execute the live Entrophon input mapping, its adapter and the stripped TypeScript clock function, plus the shared worklet loader with simulated protocols and registration failures. They do not start an audio device or test Electron permissions. When symbols move, review the extraction points before updating them.
