# TESTS-WAVE-1130 · Die 12 roten Browser-Tests der Wave-Editor-Phase (28.–30.11.)

Rollback: Commit vor `521492f`. Ergebnis: **ein echter Fehler (MT-PEAK-01), elf veraltete Testannahmen**; alle 12 Tests sind wieder grün.

## Echter Fehler (behoben): MT-PEAK-01
`mt_end_and_navseek`: Die Spitzenanzeige im Multitrack („peak 0.7 dB“) wurde bei Übersteuerung zu einem **roten Block über die ganze Kopfzeile** (Position −75 px, 970 px hoch) und verdeckte die Transportknöpfe. Ursache: Der Zustand heißt `.clip` wie die Audio-Clips; `.xmt .clip` ist absolut positioniert (`top/bottom:5px`). Fix in `src/post-oct/032-xen-room-multitrack.js`: Anzeige zurück auf statische Position.

## Gewollte Änderungen, Tests nachgezogen (kein Fehler in der App)
| Test | Änderung der App | Anpassung |
|---|---|---|
| `holo_title` | Titel „Nodal Sound Design“ | erwarteter Text |
| `forge_noaudio_nav`, `song_part_tags_send` | Kacheln „Apply Raw“ → „Apply Audio“, „Send raw as a loop…“ → „Send as Stable Loop“ | Namen |
| `mask_undo`, `taktometer_meter_analysis`, `audio_analysis` | Bereichsfelder sind Spinbuttons mit Ziffernanzeige („Start sec“/„End sec“), kein `<input>` mehr; „Close ×“ → Symbol „Close Wave Editor“ | Lesen über `aria-valuenow`, Schreiben über Editor-API (`setRangeFromFields`) |
| `wave_loop_live`, `wave_meter_live` | Ziehen der Maske rastet standardmäßig auf Takte ein (Snap) | Test schaltet Snap ab (wie `mask_undo`) |
| `wave_loop_button` | Play/Loop sind Symbolknöpfe | Reihenfolge per `aria-label`, Zustand per `aria-pressed` |
| `stage_split_liquid` | UI-SWAP-02: Desk + Spielfläche sitzen standardmäßig oben zwischen den Seitenleisten (`sideTop`) | prüft den Standard und schaltet für den klassischen Fensterrand-Test auf `sideTop=false` |
| `song_parts_edit` | Farbfelder → Farbrack mit freiem Farbfeld; Menü bleibt nach Farbwahl offen | Test setzt das Farbfeld |
| `snap_all_wave_editor` | siehe unten | Zustand und Rasterlängen im Test |

## `snap_all_wave_editor` (kein App-Fehler)
- **Zustandsübertrag:** Das „neue“ Ziehen begann auf der Kante der Maske aus dem Vorgängermodus und wurde nach GRAB-EDGE-01 als Kanten-Resize gewertet (Anfang/Ende lagen dadurch auf verschiedenen Rastern). Der Test setzt jetzt vor jedem Modus eine Schreibmarke weit weg.
- **Falsche Rasterlängen:** `bar`/`count` rasten bewusst auf das Taktraster des Taktometers (Standardtempo 108 BPM seit der Tempo-Konsolidierung, Takt 2,222 s), nur `beat` auf das analysierte Raster (120 BPM, 0,5 s). Eine Ganzdatei-Maske passt die Taktzahl der Datei an (15 Takte in 30,7 s). Der Test erwartete überall 120 BPM.
