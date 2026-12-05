# PATCH MORPH-LIFT-01 · Space-Lift im Morph + WINDOW-VIEW-01

> Abgelöst für den Space-Morph durch **MORPH-LIFT-02** (elastisch statt ausschneiden), siehe `PATCH_MORPH-LIFT-02.md`.

Stand 2026-12-05.

## Space-Lift (Morph mit gehaltener Leertaste)

- **Push + Space:** Der Inhalt innerhalb des Pinsels (Kreis/Ellipse, mit Härte/Profil) wird herausgehoben und folgt dem Zeiger 1:1.
  Alles außerhalb bleibt eingefroren. Das Stück gleitet **über** das Eingefrorene und wird dazuaddiert, es ersetzt nichts.
  Die Herkunftsstelle wird geleert.
- **Alt beim Start:** Kopie, die Herkunft bleibt erhalten.
- **Expand / Pinch + Space:** Das gehobene Stück wird als Ganzes um seine Mitte gestreckt oder gestaucht, solange man hält
  (Frequenz; bei Zeitachse „horiz“ in der Zeit). Gleichzeitig lässt es sich verschieben.
- **Shear + Space:** Das Stück wird als Ganzes gekippt (Glide).
- **Relax:** lässt auch einen Lift zurückfließen (Gewicht und geleerte Stelle).
- Achsen-Sperre (frei / vertikal / horizontal, Shift = nur Frequenz) gilt auch für den Lift.

### Technik
- Neue optionale Felder im Spaint-Kern: `lx`, `ly` (Rückwärtsverschiebung der Lift-Ebene), `lg` (Gewicht der Lift-Ebene in
  Zielzellen), `lv` (geleerte Herkunft im Hintergrund).
- Der Phase-Warp wurde in `warpLayer()` herausgelöst. Hintergrund und Lift-Ebene laufen durch denselben Algorithmus
  (Peak-Locking, kohärente Phase) mit eigenem Phasenzustand. Danach werden beide addiert, dann folgen die Post-Effekte.
- Ohne Verschiebung ist Lift bitnah das Original (< −60 dB). Ohne Lift-Felder ändert sich am Rendering nichts.
- Live-Bild: Das Stück wird über das eingefrorene Bild gezeichnet (Pegel als Leistung addiert). Die Nachrender-Tönung ist cyan.

### Bekannte Grenzen (v1)
- Es gibt **eine** Lift-Ebene pro Zelle: Wo sich zwei Lifts überlagern, gewinnt der stärkere.
- Der Lift hebt den **Originalklang** der Stelle (× deren Gain) und nicht frühere Morph-Verschiebungen derselben Stelle.
  Wer erst morpht und dann liftet, sollte vorher „Apply Spectral“ drücken.

### Tests
- `tests/spectral_morph_lift.test.cjs` (Kern, 6 Tests, in GREEN_NODE_TESTS).
- `tests/e2e/wave_spectral_morph_lift.cjs` (echter Browser, echte Leertaste, gemessen am gerenderten Klang).

## WINDOW-VIEW-01: Rechenfenster deckt die Ansicht ab

Spektralmalen rechnet in einem Fenster von höchstens 20 s. Bei längeren Dateien wurde es um den ersten Klick zentriert.
Bei Ansicht 0–18 s und Klick bei 15 s lag es bei 5–25 s, also mit einer harten Kante mitten im Bild. Jetzt deckt das Fenster
den sichtbaren Ausschnitt vollständig ab, sobald dieser in 20 s passt. Nur bei breiteren Ansichten wird weiter um den Pinsel
zentriert. Test: `tests/e2e/wave_spectral_window_view.cjs`.

### Offen: Die Fenstergrenze ganz abschaffen
Die 20 s schützen Speicher und Renderzeit: Pro Fenster liegen das Spektrum (ca. 30 MB stereo) und die Felder (ca. 4 MB pro Feld
und Kanal) im Speicher, und jeder Render rechnet das ganze Fenster. Einfach hochdrehen skaliert linear schlecht.
Der saubere Weg ist ein **gekacheltes Modell**:
- Felder werden spärlich in Kacheln (z. B. 2 s) gespeichert, nur bearbeitete Kacheln belegen Speicher.
- Es wird nur gerendert, was sich geändert hat, mit überlappenden STFT-Rändern. So entstehen keine Nähte, weil jede Kachel
  ihre Nachbarn als Kontext liest.
- Die Analyse liegt pro Kachel im LRU-Cache.
- Damit entfällt „Auto-Apply an der Fenstergrenze“, und Morph/Lift können beliebig weit über die Datei ziehen.
