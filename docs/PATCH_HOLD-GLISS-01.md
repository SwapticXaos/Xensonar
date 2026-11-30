# HOLD-GLISS-01 · Keyboard-Hold und Maus-Glissando gleichzeitig: Morph und Ball parallel

Parent: `c6cfb9d` (RFL-ML-DIRECT-02). Rollback: `c6cfb9d`.
Zone: WARM (Zeigerbehandlung der Live-Spielfläche, `onCanvasMouseMove` in `src/rhythm/02_bass_and_rack.js`). Audio unverändert. Status: CODE_PRESENT, BROWSER_CHECKED (Chromium headless). **Nicht gehört.**

## Gemeldet
Das Keyboard kann den Wellenstarterball auf seiner Linie festfrieren: eine oder zwei Noten spielen, dann mit der Maus ein Glissando hochziehen, man kommt nicht heraus.

## Befund (gemessen, `main` und `great-cori` gleich)
- Tasten angetippt und losgelassen: Der Ball folgt der Maus.
- Taste(n) **gehalten** (Thunder/Hold) und Mausdruck: Der Druck startet den Wave Starter **und** die Avalanche-Morphgeste der gehaltenen Note (X = Klangfarbe, Y = EQ-A/B-Morph). `onCanvasMouseMove` endete bei laufender Morphgeste mit `if(__XenAvalanche.move(t,e))return;`. Damit erreichte keine Bewegung mehr Ball, Cursor und Glissando; der Ball blieb auf seiner Linie, bis die Maus losgelassen wurde.
- Avalanche stammt aus der Zeit vor dem Psy Lab. ROOM5-09/12 (11.11.) wollten Keyboard-Hold und Wave-Starter-Glissando gleichzeitig spielbar machen; die Morphgeste verhinderte genau das.

## Entscheidung (Nutzer, 30.11.)
Nicht wählen müssen, sondern beides parallel: Die Maus wirkt auf den Thunder-Morph wie bisher **und** auf Ball/Wave Starter/Glissando wie ohne Hold.

## Änderung
- Bei laufender Morphgeste aktualisiert jede Bewegung zusätzlich den Fokus-Cursor (`updateFocusCursor`) und die Zeigerbewegung (`pointer.move`: Ball, Root-Eingang, Psy-Lab-Glissando), genau wie ohne Hold.
- Ausgelassen bleiben während des Morphs nur die Raster-Griffe und der Bass-Raster-Zeiger, damit ein Zug nicht nebenbei eine Rasterlinie greift.
- Avalanche selbst ist unverändert (es rechnet nur mit Bewegungen relativ zum Druckpunkt).
- Tooltip der Hold-EQ-Zuweisung ergänzt: „The ball follows the pointer as usual (Wave Starter, glissando).“
- `gridBase` (Grundton des Rasters) ändert sich weiterhin nur per Rechtsklick; gehaltene Keyboard-Noten werden durch das Ziehen nicht verstimmt.

## Test
Neu `tests/e2e/hold_glissando_parallel.cjs`: Taste halten, auf dem Ball drücken, diagonal ziehen.
| | vorher (`great-cori`) | nachher |
|---|---|---|
| Morphgeste läuft, Klangfarbe 0,40 → 0,62 | ja | ja |
| Ball y 441,2 → | 441,2 (eingefroren) | 132,8 (folgt, Rasterende) |
| monotones Gleiten, Ende bei Loslassen, ohne Taste kein Morph | – | ja |
Grün: `live_click_during_hold`, `room5_live_psylab`, `room5_live_psylab_xgradient`, `hold_cards_live_edit`, `hold_arp_classic`, `thunder_one_clock` (einmal lastbedingt rot, Wiederholung grün), `key_hang_matrix`, `key_owner_guard`, `live_grid_handles`, `grid_drag_selection`, `psylab_live_grid`, `avalanche_eq_ui_browser`, `run_tests` 177/0, `engine_smoke`.

## Offen / bitte anhören
- Gleichzeitiges Ziehen nach oben bewegt jetzt auch den EQ-Morph (Y) der gehaltenen Note. Wenn das beim Glissando stört, wäre eine Schwelle oder Shift für den EQ-Morph der nächste Schritt.
- Zusammenspiel Glissando + Hold-Pulse anhören (Pegel, Gleitgefühl).
