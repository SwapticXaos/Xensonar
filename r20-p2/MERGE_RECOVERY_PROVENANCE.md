# XenSonar Merge Recovery Provenance

Recovered on 2026-10-05 after the original merge was found to have been persisted only as built HTML, not as a canonical source ZIP.

## Historical target

- Historical branch: `merge-r20-p2-particle-local-clock-forge-donor-f3`
- Historical merge commit reported at creation time: `eba59c3` (abbreviated)
- Historical built artifact: `Xensonar_R20_P2_PARTICLE_LOCAL_CLOCK_FORGE_DONOR_F3_HYBRID_CORE.html`
- Later Selective-X head: `daaed9c958d38f579d4e67b994d8f491d638f5ae`
- This recovery ZIP represents the **pre-Selective-X merge source state**. It does not claim to reconstruct the later Selective-X source changes, because only that step's built HTML was persisted.

## Recovery inputs

Mainline side:
- `Xensonar_EXP03_R20_P2_PARTICLE_LOCAL_CLOCK_SOURCE.zip`, recovered from `Xensonar_EXP03_R20_P2_PARTICLE_LOCAL_CLOCK_CHECKPOINT.zip`

Forge side:
- base `Xensonar_EXP03_R20_P1_2_PARAM_GATE_SOURCE.zip`
- `Xensonar_FORGE_DONOR_F1_FROM_P1_2.patch`
- `Xensonar_Forge_Cecilia_C1_FROM_DONOR_F1.patch`
- `Xensonar_Forge_Cecilia_C1_1_FROM_C1.patch`
- cumulative `Xensonar_Forge_Donor_F3_HYBRID_FROM_CECILIA_C1_1.patch`
- cross-check source: `Xensonar_Forge_Donor_F3_HYBRID_SOURCE.zip`

## Verification performed

1. The entire Forge patch chain applies cleanly to R20 P1.2.
2. The rebuilt Forge tree matches the stored F3 Hybrid source tree in code/config content; differences are only extra handoff/read-next files and a reports directory.
3. A three-way merge against Particle Local Clock produces exactly one conflict: `package.json`.
4. That conflict consists of adjacent Entrophon test scripts versus Forge F2/F3 test scripts and was resolved by retaining both sets.
5. This reproduces the historical merge report that the only content overlap was `package.json`.

## Validation limitation

A fresh Singlefile build was not completed in the recovery environment because the archived source's `node_modules` is intentionally incomplete: the packaged Vite installation lacks its `dist/` runtime. Therefore this artifact is **source-reconstruction verified**, not newly build-hash verified.

Do not use the later Selective-X HTML as a substitute for source history. Reconstruct or recover that later source step separately before further source-level patching.
