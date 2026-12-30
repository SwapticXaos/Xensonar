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

## Second stage: symbols and verdicts

rank.py finds files. symbols.cjs compares single declarations. It renames locals, folds numeric constants, follows imports and references, and looks for an equal syntax tree among about 76,000 current declarations. After run.sh, in the same disposable directory:

```sh
node test-symbols.cjs
node symbols.cjs now pinned
node files.cjs now pinned
```

To check a newer main, export source-manifest.json, src and public of that commit into another directory and pass it instead of now. The committed tables describe main at b2526b010, so line numbers refer to that commit. files.cjs overwrites files.tsv and symbols.tsv.

symbols.tsv lists every match for the 841 files with at least 25 syntax nodes:

- Gleich: the declaration and everything it references are equal.
- Eigener Code gleich: equal, but at least one reference differs. The last column names the pairs.
- Text geändert, Werte geändert: same structure, different strings or numbers. The last column lists them.
- Code geändert: nearest declaration by 4-gram overlap. Accepted from 0.7, or from 0.5 if it scores 1.5 times the runner-up.

files.tsv has one verdict per file. Angeschlossen says whether main.tsx reached the file at runtime in R20 P2. Wortspur is the share of its longer names and strings that still occur in current src or public.

| Urteil | Dateien |
| --- | --- |
| Gleich | 39 |
| Gleich bis auf Abhängigkeiten | 25 |
| Weiterentwickelt | 249 |
| Teilweise | 19 |
| Ersetzt | 10 |
| Prüfen | 6 |
| Dokumentiert entfernt | 10 |
| Ohne Gegenstück | 167 |
| Nicht im Bündel | 18 |
| Nicht angeschlossen | 187 |
| Klein | 95 |
| Typen | 16 |

Ohne Gegenstück means the traces found no equivalent code. Nicht angeschlossen means no match was found and the file was not part of the running R20 P2 app. Neither proves that a loss was intended. Dokumentiert entfernt has a patch note or module header that names the removal. Ersetzt does the same job with new code, and sound or behaviour was not compared. Nicht im Bündel means the R20 P2 core build already dropped every declaration of at least 25 nodes. Klein has only short declarations, which this stage does not judge.

On the 100 held-out control files, 158 of 194 accepted symbols point to the single reference file. The other 36 were read by name only. Most are moves to src/ts or second copies.

Equality covers source structure. It does not cover load order, runtime state or sound. The gates above still apply before anything is connected to the build.

## Third stage: the open files

The second stage left 142 files as Prüfen. review.tsv holds the finding for each of them, with its reason. files.cjs reads it and applies it only to files it would otherwise leave open. To rebuild the evidence, export the complete r20-p2 folder, assets included, into full:

```sh
mkdir -p full
git -C "$REPO" archive 3d7b4c58ad3a2576e35147b5a6d5a37d8f35fc22:r20-p2 | tar -xf - -C full
node bodies.cjs full
node open.cjs now pinned
```

- bodies.cjs bundles R20 P2 for each build body and lists what survives tree shaking. The core, xensonar-only and nodal-patch-basis bodies keep the same declarations. The full body lacks src/features/xenpolar in this snapshot, so its list is incomplete.
- open.cjs uses the module order of the old bundle. Matched neighbours of a file show where its code should be today. It measures how much of the old code occurs in that window and compares this with the second best of 40 random windows. A hit needs a share of 0.4 and 1.5 times the random value. Results are in open.tsv.

The window alone proves nothing. Of 951 surely matched files, 885 lie inside their own window. Code that was moved later is missed, and small helpers can match by chance. The 71 files with an empty window were therefore also checked for rare names and strings, and likely candidates were read beside the old source. One of the 52 window hits was rejected.

Line numbers in review.tsv refer to main at b2526b010. Review the file again before using it with a later main.

## Fourth stage: functions instead of files

Rule set by the owner: no real function may be missing, the old structure may. Types follow the current architecture. Old code is reused only where it pays.

features.tsv applies this rule to the 173 files marked Ohne Gegenstück or Prüfen. Im Kern-Build erreichbar follows the imports from main.tsx and cuts the ones that R20 P2 guards with XENSONAR_EXTRAS_ENABLED or XENSONAR_CORE_TEST_BUILD.

Result: no function has to be restored.

- Ersetzt: the meta presets belonged to the wheel. Today's Wheel of Fortune has its own randomizer. An earlier version of this table wrongly listed them as missing, because it searched for the old name.
- Vorhanden: the overtone arpeggio, with a new scheduler.
- Darf fehlen: not docked in the current interface, or without a musical function of its own. This includes Jump Run by owner decision. The Myzel enhancer view was retired on purpose, but its values still act as fixed settings and must stay.

Files are grouped by role, path and users. Not every file was read line by line. Restore functions as new typed modules under src/ts on top of the current setters. Do not copy the old boundary files.

## Fifth stage: code that only looks alive

The test for a real function is a control or an effect at the end of the chain, not a mention in reachable code. tools/slim/zombie_props.cjs follows property names through state, bundles and props to that end. handed-on.tsv lists 498 of 17,025 names that are handed on and never used, for main at b2526b010.

31 of these names were callbacks bound to controls in R20 P2. Most belong to the retired enhancer view. Bass clips are renamed in the Meta Editor and crops are exported by the recorder. The remaining ones were not each traced to a replacement.

The list holds candidates, not proofs. Check persistence, saved sessions and side effects before deleting anything. Exports of TypeScript modules appear too, because the bundle hands them on.

First removal: the arena and Resonanzwanderer stubs are gone from the source, 17 names of the list with them. The room "GAME" could no longer be entered. handed-on.tsv still describes b2526b010.

Two live functions were wired through arena names and had to be kept: the "Go to Drum Machine" button of the Drum Pattern Menu (enterArenaWorkspace, now openForgeRoom) and the way back to the Live Room (returnToXensonarHauptraum). So an old name proves nothing. Follow each callback to its control before removing it, and run tests/slim_undefined_names.cjs afterwards.
