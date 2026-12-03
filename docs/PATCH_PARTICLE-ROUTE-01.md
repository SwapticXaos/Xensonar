# PARTICLE-ROUTE-01 · Partikel-Spur: eine EQ-Kette statt bis zu 32, kein Graph-Umbau beim ersten Spielen

Stand 2026-12-03. Folgepatch zu LIVE-HOT-02 (Befund „Erstes Anspielen baut Spur-Ketten nach“).

Parent: `db50ed7` (`index.html` 9 794 871 Bytes, sha256 `617c0b4e…00bd`). Rollback: `db50ed7`.
Neu: `index.html` 9 795 341 Bytes (**+470 Bytes**), sha256 `1e131fe8…2050`.
Zone: **WARM** (Routing beim Anlegen von Knoten, Main-Thread; kein Worklet- und kein Kernel-Code).
Status: CODE_PRESENT, BROWSER_CHECKED (headless Chromium, Knoten- und Graph-Zähler), **nicht gehört**.

## Befund
`getParticleOutput(ctx, index)` (Forge-Raum-Shell) schickte jeden Partikel-Agenten über `__XenPan.route(ctx, "particle:"+index, …)`
auf den Main-Bus, und erst **dahinter** wickelte `ewe()` den Ausgang in `__XenLoopRec.route(ctx, 'particle', …)`. Folge, je
Agent-Index (0–31) beim ersten Ton:

- eine eigene Balance-Stufe (Panner + Gains), **auch ohne jede Panorama-Einstellung**,
- dahinter eine eigene Instrument-EQ-Kette (`xensonar-eq-live-v2`-Worklet) und ein eigener LoopRec-/Stem-Abgriff.

Das war nicht nur teuer, sondern auch falsch: Partikel liefen je Index durch eine **eigene** EQ-Instanz (das Partikel-EQ wirkte
mehrfach parallel, statt einmal auf der Spur), und LoopRec/Stems griffen die Partikel über mehrere Abgriffe ab.
Messung LIVE-HOT-02: ≈ 90 neue Knoten und ≈ 15 Graph-Änderungen pro Sekunde in den ersten Sekunden des Spielens. Graph-Änderungen
während des Spielens sind der bekannte Auslöser veralteter `currentFrame` in Worklets (VOICE-HOST-01, Kratzer).

## Änderungen
- `src/app/forge/01_room_shell.js`
  - `getParticleOutput`: Agent → `__XenPan.routeAgent(ctx, "particle:"+i, <gemeinsame Partikel-Spur>)`. Die gemeinsame Spur ist
    `__XenPan.route(ctx, "particle", Hh(ctx))` – also **eine** Balance-Stufe, **eine** LoopRec-/EQ-Kette.
  - Die gemeinsame Spur wird bei Power angelegt (Effekt auf `Gr`/Kontext), nicht beim ersten Partikel.
- `src/mix/01_pan.js`
  - `routeAgent(ctx, kind, dest)`: legt eine Agenten-Stufe **nur** an, wenn für diesen Agenten ein Panorama gesetzt ist (oder die
    Stufe schon existiert); sonst geht der Agent direkt auf die Spur. Neutrales Panorama ist exakt `[1, 1]` – klanglich gleich.
  - Eine Stufe, die in einen bereits erfassten Spur-Eingang führt, wird selbst als erfasst markiert (`insideLane`): kein zweiter
    LoopRec-Abgriff, keine zweite EQ-Kette.
- `src/audio/03b_live_loop_recorder_bridge.js`: `isCaptured(node)` (Lesezugriff auf die vorhandene `captured`-Menge).

## Messung (headless Chromium, Probe-Build)
| | vorher | nachher |
|---|---|---|
| neue Audio-Knoten während der ersten Sekunden Partikel + Klaviatur | ≈ 90 | **0** |
| Graph-Änderungen / s in dieser Phase | ≈ 15 | **0** |
| Partikel-EQ-Worklets bei 32 Agenten | bis 32 | **1** |
| alle Agenten gepannt | 32 Stufen + 32 EQ-Ketten | 32 Panner-Stufen, 1 EQ-Kette, 1 Abgriff |
| Audio-Thread, gesamtes Setup (LIVE-HOT-02-Szenario) | 33–34 % | **29–30 %** |

## Prüfung
- `bash tools/run_tests.sh` → 182/182, `python3 tools/build.py --check`.
- Browser: `looprec_*`, `stems_*`, `particle_head_hum`, `keyboard_lane_eq`, `live_gf05_mix_bus_eq_park`, `psylab_stage1_expansion`.

## Leerlauf-Analyse (gemessen, ohne Codeänderung)
Die in LIVE-HOT-02 als „Leerlauf“ geführten 15 % Audio-Thread sind **kein Leerlauf**: Power startet standardmäßig Drone, Drums (🥁1)
und Bass (🎸2). In 10 s nach Power gingen 64 Drum-Hits und 19 Bass-Noten an die Voice-Hosts, der Ausgang liegt bei ≈ −18 dBFS RMS.

| Bestandteil (Power, Standard-Groove) | Anteil Audio-Thread | Bemerkung |
|---|---|---|
| Kontext vor Power (16 Worklets, Master, kein Klang) | ≈ 8 % | davon Worklet-JS ≈ 1,3–2 % |
| Drone-Klangpfad (Oszillatoren, Chorus, Refucktor-Submix) | ≈ 3,7 % | hörbarer Klang |
| 22 stumme JI-Obertonoszillatoren (Gain 0) | **≈ 0 %** | nicht messbar, kein Handlungsbedarf |
| Worklet-JS gesamt (`process()` je Prozessor gemessen) | 3–4,4 % | C11-Hosts 4× ≈ 0,2–0,5 %, EQ 7× ≈ 0,1–0,16 %, Bass/Drums spielen |

Instrumentierung: `registerProcessor` im Worklet-Scope gewrappt, `process()`-Dauer per `Date.now()`-Stichprobe aufsummiert.

Nicht umgesetzt, weil Risiko > Nutzen:
- C11-Hosts im Leerlauf nicht rendern (≈ 0,2–0,5 % je Host): der Kern-Takt (`renderedFrames`) läuft über `render()`, geplante
  Records und Hold-Schritte hängen daran. Ein Aussetzen wäre ein Eingriff in die Exact-Zeitbasis.
- EQ-Worklets: haben bereits Schlafmodus (nach 1 s Stille) und einen Identitätspfad ohne Filterarithmetik.
- Meter-Analyser/Kompressor im Master: Teil der Pegelanzeige bzw. des Ausgangs, je < 1 %.

Fazit: Die Grundlast ist überwiegend Klang. Für Kratzer zählen Lastspitzen (Kernel-Neubau pro Anschlag, Graph-Umbauten beim ersten
Spielen) – beide sind mit LIVE-HOT-02 und diesem Patch beseitigt. Gesamtes Setup jetzt ≈ 29–30 % statt 46–48 %.
