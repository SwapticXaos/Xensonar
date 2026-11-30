# TECHDEBT-1130 · Bereinigungsrunde vor der Übernahme auf `main`

Parent: `aae5400` (HOLD-GLISS-01). Rollback: `aae5400`. Kein Audio-Pfad verändert (der gelöschte Code war beweisbar unerreichbar).

## Erledigt
| Punkt | Was | Nachweis |
|---|---|---|
| Toter Code | 8 beweisbar unerreichbare Deklarationen (1 495 Zeichen) gelöscht, u. a. `rW` (RFL-Worklet-Rest), `Pse` (Electron-Erkennung, seit GRAN-01 ungenutzt), drei Konstanten in `01_instrument_state.js`, `__XEN_PART_SWATCHES` | `tools/slim/dead_code.cjs` meldet danach 0 |
| Englische Oberfläche | Mixing-Desk-Tooltips waren deutsch („ausblenden“, „im Mixing Desk dazu holen“, „aktiv“), ein Song-Part-Tooltip nannte „Taktometer“ | übersetzt. `tests/tooltips_english.cjs` prüft jetzt auch zusammengesetzte Texte (`title: x + '…'`) und mehr deutsche Wörter. Die Paketstation ist als ganze Fläche noch deutsch und dort ausgenommen (Test `test_package_station_selection_p41` erwartet ihre Beschriftungen) |
| Roter Browser-Test | `dj_seek_nudge`: Der Tab „Root · Bass · Drums“ wurde mit MIX-DESK-02 zu zuschaltbaren Kanälen (`data-xen-dj-rubric`) | Test holt die Bass-Spur über den Rubrik-Knopf; grün |
| Verwaiste Datei | `public/assets/aistudio/photo_2026-11-29_….jpg` (45 KB, nirgends referenziert, mit `fe370e7` hereingekommen) | entfernt, in Git wiederherstellbar |
| Doku | README (408 Quelldateien), `tests/README.md` (177 grüne Node-Tests, ca. 3 min), `ARCHITECTURE.md` (zwei Wege des Root Follow Loop) | – |

## Bewusst nicht angefasst
- **Duplikate** (`tools/slim/duplicates.cjs`): Der größte Fund (2 × 3 925 Zeichen in `rooms/lab.js`) sind zwei minifizierte JSX-Varianten eines Panels seit dem 09.11. Ein Umbau im minifizierten Kern lohnt die 4 KB nicht.
- **„Unerreichbares“ CSS** (16,7 KB laut `css_unused.py`): Stichproben (z. B. `.nd-gate-door.is-left`) sind Laufzeitklassen der Tor-Animation. Ohne Sichtprüfung je Regel nicht löschen.
- **6 rote Alt-Tests von Avalanche** (nicht in den Suiten): Sie prüfen den Vertrag vor dem Avalanche-Umbau bzw. schneiden minifizierte Funktionen per Namen aus; neu schreiben statt flicken.
- **`wave_meter_live`** (e2e): Das Taktometer folgt der Maske beim Ziehen nicht mehr (27.11.: 599 < 696 < 696, jetzt 599 / 599 / 599). Seit den Wave-Editor-Commits der Gemini-Phase schlechter; eigene Untersuchung nötig.
