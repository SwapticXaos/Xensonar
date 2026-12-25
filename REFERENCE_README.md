# Referenzen (TypeScript/React) — NUR LESEN

## WICHTIGSTE REFERENZ: `r20-p2/` (Stand 2026-10-05)

`r20-p2/` ist der späteste wiedergefundene TypeScript-Quellstand vor dem Bruch, nach dem nur noch die gebaute HTML gepatcht wurde. **Immer zuerst hier nachsehen.**

- Quelle: `Xensonar_R20_P2_PARTICLE_LOCAL_CLOCK_FORGE_DONOR_F3_MERGE_RECOVERED_SOURCE.zip`, SHA-256 `9cbfb505c15b7730dc12fd8fa3d4f22f9fd34cad1ae4484b13346a934b5fca73`, unverändert entpackt.
- Rekonstruierter Merge (R20 P2 Particle Local Clock + Forge Donor F3). Die spätere Selective-X-Stufe ist nicht enthalten; Details in `r20-p2/MERGE_RECOVERY_PROVENANCE.md`.
- Laut Provenienz quellseitig verifiziert, aber nicht neu gebaut.
- Nicht bauen, nicht ausliefern, nicht in `main` mergen.

## Ältere Referenz: 400.2 (Wurzelverzeichnis)

Bleibt für `docs/TS_ORIGIN_MAP.json` in `main` erhalten, dessen Pfade sich auf diesen Baum beziehen.

---

# Referenz: XenSonar 400.2 (TypeScript/React, September 2026) — NUR LESEN

Dieser Zweig enthält den historischen TypeScript/React/Vite-Quellbaum **400.2** (`Xensonar_400_2_MUSICIAN_DIRECT_SOURCE.zip`, SHA-256 `71951ccbcef0c2d298452a510408b9d87e8ddf0b81d81201885c270c560c0ee7`), unverändert entpackt.

- **Nicht bauen, nicht ausliefern, nicht in `main` mergen.** Die aktuelle App ist `main` (`index.html`, gebaut aus `source-manifest.json`).
- Zweck: lesbare Herkunft des minifizierten React-Kerns in `main` (Namen, Typen, Kommentare, Datenverträge). Zuordnung: `docs/TS_ORIGIN_MAP.json` in `main`.
- Seit September wurde der Kern stark weiterentwickelt; der heutige Code in `main` ist die Wahrheit. TS-Dateien sind Ausgangspunkt für eine bereichsweise Rückführung, kein Ersatz.
