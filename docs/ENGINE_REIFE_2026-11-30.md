# Reife-Vergleich der Engines, 30.11.2026

Grundlage: Quelltext, PATCH-/AUDIT-Berichte, Testläufe auf `main` @ `fe370e7`. Abgeglichen mit einem zweiten Befund (Gemini) zur gleichen Frage; dessen Aussagen sind unten einzeln am Code geprüft. Nichts gehört (Nutzerentscheidung 18.11.: Hörstatus ist kein Kriterium).

## Maßstab
Vier Achsen à 0–3: **T** Tests (grüne Kern-Node-Tests + e2e; rote Alt-Tests zählen als Lücke), **D** Doku/Owner, **C** Code (lesbar vs. minifiziert, parallele Alt-Pfade, leere `catch`), **M** bekannte offene Mängel (3 = keine). Testzuordnung per Stichwortsuche: Näherung, die Reihenfolge ist aber deutlich.

| Engine | T | D | C | M | Σ | Kernbefund |
|---|---|---|---|---|---|---|
| Multitrack + Stems | 3 | 3 | 3 | 3 | 12 | Nulltest Stems, 12 Node / 26 e2e |
| Psy Lab | 3 | 3 | 3 | 2 | 11 | jung, dicht getestet; nur 6 Stimmen (`NV=6`) |
| Hold/Thunder (Resident-Uhr) | 3 | 3 | 2 | 2 | 10 | `thunder_one_clock` lastabhängig |
| Melodic Loop | 3 | 3 | 1 | 3 | 10 | viel Alt-Code |
| Recording/Export | 3 | 2 | 2 | 3 | 10 | |
| Pitch C (offline, Worker) | 2 | 3 | 2 | 3 | 10 | −38…−56 dB Fremdanteil |
| Dual Donor | 2 | 3 | 2 | 3 | 10 | |
| Wave Editor + Analyse | 3 | 2 | 2 | 2 | 9 | `wave_meter_live` rot; PRs ab 28.11. ohne PATCH-Doku |
| EQ | 2 | 2 | 2 | 3 | 9 | 7 rote Alt-Tests |
| Myzel G | 2 | 3 | 2 | 2 | 9 | `particle_head_hum` nur im Gesamtlauf rot |
| Nodal inkl. Sound Design | 2 | 2 | 2 | 2 | 8 | Sound Design / Stereo-Emilia (#11/#12) ohne neue Tests |
| Entrophon (C11/WASM) | 2 | 3 | 1 | 2 | 8 | 202 KB minifiziert, 41 leere `catch` |
| Bass | 2 | 2 | 1 | 3 | 8 | Kern minifiziert, 3 rote Alt-Tests |
| Stamps/Atlas · Emilia | 3 | 1 | 1–2 | 2–3 | 8 | |
| Xenpolar Variante + Drone | 2 | 3 | 2 | 1 | 8 | Nebenzweig, keine Persistenz |
| Drums + Dub Echo | 2 | 2 | 1 | 2 | 7 | kein Node-Test für `xen-drum-voices`; 3,9-s-Grenze |
| Synthetic / Pure Dieter | 2 | 1 | 1 | 2 | 6 | |
| Avalanche (Hold-Morph) | 1→2 | 1 | 2 | 2 | 6→7 | 2 von 9 roten Tests repariert (s. u.) |
| Pitch A (Echtzeit) | 1 | 3 | 2 | 0 | 6 | 15–20 dB schlechter als C; RFL-Pitch-Regler läuft darüber |
| Hardware-Keyboard (Eingabe) | 1 | 2 | 3 | 1 | 7 | MIDI → synthetische DOM-`KeyboardEvent`s; Pitch Bend bewusst ungenutzt („the Grid decides the pitch“), Aftertouch nur gezählt; nie an echter Hardware getestet |
| **Root Follow Loop** | 1→2 | 2 | 0 | 1→2 | 4→6 | resident-Pfad seit GRAN-01 lokal tot → **behoben** (RFL-FRAG-FILE-01) |
| Forge: Fractalia | 1 | 0 | 1 | 2 | 4 | alter F2-Kern eingebettet |
| Forge: Original/Revised | 1 | 0 | 1 | 2 | 4 | zwei Fassungen parallel; passende Tests rot |
| Forge: Hybrid/Cecilia | 1 | 0 | 1 | 2 | 4 | Cecilia-DSP doppelt |
| Forge: Donor/Carrier V2 | 0 | 0 | 1 | 2 | 3 | 191 KB, kein einziger Test |

Quer: `build.py --check` war auf `main` rot (seit den PRs vom 28.11. unverdichtet eingecheckt) → behoben (BUILD-SYNC-01).

## Abgleich mit dem Gemini-Befund
| Gemini-Aussage | geprüft | übernommen |
|---|---|---|
| RFL schwächster Audio-Kandidat, beide e2e rot, resident-Pfad nicht gewählt | ja; Ursache gefunden: Modul-Worker auf `file://` seit GRAN-01 | ja, behoben |
| Hardware-Keyboard: DOM-Event-Umweg, kein MPE-Ausdruck | ja (`037-xen-hardware-keyboard.js:157`, `:365`); Pitch Bend ist bewusste Designentscheidung | als Zeile ergänzt |
| Psy Lab: 6 Stimmen, lineare Wavetables, kein Oversampling, paraphoner Filter | 6 Stimmen ja; Rest nicht geprüft | als Ausbau-Kandidat, nicht als Reifemangel |
| Dub Echo: DUB02/DUB03 konkurrierende Pfade | **nein**: DUB02-Teile (Time Warp, N in M) sind in den einen DUB03-Weg eingebaut (`02_bass_and_rack.js:118`, `:785`). 3,9-s-Grenze ja (`:84`); Bruch bei ungeraden Taktarten nicht belegt (Segmentraster wird live gelesen) | nur 3,9 s und Odd-Meter-Prüfung |
| Material-Phase: Allokation in `process()` | im 30-Hz-Report-Zweig (`{...curve}` neben ohnehin allokierendem `postMessage`), nicht pro Sample | geringe Priorität |
| Wave-Worklet ohne monotone Uhr | ja (rohes `currentFrame`); wirkt nur bei Graph-Last, deren größte Quelle (RFL-Grains lokal) jetzt weg ist | beobachten |
| `createScriptProcessor`-Notfallweg im Multitrack | ja (`033:244`), nur ohne AudioWorklet | nein |
| Multitrack ohne Aux/Gruppen-Busse | Funktionswunsch, kein Reifemangel | als Ausbau (P4 im Audit) |
| Forge „7,0“ | Gemini übersieht, dass die Offline-Kerne Original/Revised/Hybrid/Donor V2/Fractalia ohne einen einzigen Render-Test sind | eigener Befund bleibt |

## Plan (Stand nach diesem Tag)
- [x] **0** Build wieder regulär, `--check` grün (BUILD-SYNC-01).
- [x] **1.1** RFL: resident-Pfad zurück, beide e2e grün (RFL-FRAG-FILE-01). **Anhören** offen (Klangänderung bei lokalem Start).
- [~] **3** Avalanche: `avalanche_pcm` (auf TG-01-Vertrag: Ausklänge werden in 40 ms umgefärbt, vorher/nachher bitgenau) und `avalanche_native_timbre` (Funktions-Ausschneider) grün und in der grünen Liste. Weiter rot und neu zu schreiben, weil sie gegen den Vertrag vor dem Avalanche-Umbau prüfen bzw. per Namen minifizierter Funktionen schneiden: `avalanche_handlers` (zieht inzwischen Psy-Lab-Tastatur, Grid-Handles … mit), `avalanche_axes_load`, `avalanche_control`, `avalanche_mod_budget`, `avalanche_worker_lifecycle`, `avalanche_axes_browser` (Auswahlfeld fehlt).
- [x] **Melodic Loop → Root Follow** (Nutzervorgabe 30.11.): synthetisiert statt granuliert, Roh-Audio-Blöcke als Hybrid; Nodal und Entrophon direkt, klingende Noten folgen dem Grundton (RFL-ML-DIRECT-01/02). Offen: eigene Instrumente (Rezepte mit mehreren Feldern).
- [ ] **2.1** Forge: Golden-Render-Test für die fünf testlosen Offline-Kerne (KALT, keine Produktänderung).
- [ ] **1.2** RFL-Pitch-Regler weg von Weg A: grundtonsynchrones Überlappungsverfahren (Fenster = Vielfaches der bekannten Periode), Ziel ≤ −38 dB am Messplatz `tools/probes/pitch_engine_bench.js`.
- [ ] Drums/Dub Echo: Node-Test `xen-drum-voices`, Odd-Meter-Funktionsprüfung, 3,9-s-Grenze sichtbar.
- [x] `dj_seek_nudge` (TECHDEBT-1130). [ ] `wave_meter_live` (seit der Gemini-Phase ganz rot).
- [ ] Ausbau (nach Wunsch): MPE-Ausdruck am Hardware-Keyboard, Psy-Lab-Polyphonie/Anti-Aliasing, Multitrack-Aux-Busse.
