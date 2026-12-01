# KEY-GRID-01 · „Apply Live Room Grid“: das Raster des Live Room auf einen Songpart

Nutzer-Roadmap: Was in der lila Maske markiert ist (höchstens ein Songpart), bekommt das Raster, das im Live Room gerade aktiv ist:
Stimmung, Modus **und Mute-Pattern**, aber **ohne** dessen Grundton (den bestimmt der Song) und **ohne** das Bass-Grid. Kein eigener
Raster-Editor im Wave Editor. Das Raster wählt man mit einem Klick im Hauptraum, wo die Raster-Werkzeuge schon liegen.

## Bedienung (Wave Editor → Edit Audio → Pitch & Time)
- **Apply Live Room Grid**, dazu Stärke 100 / 75 / 50 / 25 %. Während der Arbeit wird der Button zu „Cancel“.
- Bereich:
  - die lila Maske, ohne Maske (nur Caret) die ganze Datei,
  - höchstens **ein Songpart**: Überdeckt die Maske mehrere Parts, wird der mit der größten Überdeckung genommen; der Hinweis sagt welcher,
  - höchstens 3 min.
- Ergebnis-Text:
  - Raster (z. B. „Just Intonation · Aeolian (Minor), 7 of 12 steps open“),
  - Grundton des Songs in Hz mit Konfidenz,
  - wie viele Noten wie weit verschoben wurden.
- Ein Undo-Schritt; die lila Maske bleibt.

## Wie es rechnet
1. **Raster**: neue Brücke `globalThis.__XenLiveGrid.snapshot()` im Hauptbundle (`038-xen-grid-modes.js`). Sie liefert
   - Stimmung und Modus,
   - Periode (1200 ct, Bohlen-Pierce 1902 ct),
   - alle Stufen in Cent inklusive Step-Offsets,
   - die **erlaubten** (nicht gemuteten) Stufen aus `manualGridMutedSteps`.

   Den Live-Room-Grundton gibt sie nur zur Info zurück; er wird nicht verwendet.
   Dazu `subscribe()` und `set({tuning, mode, rootHz})` (dieselben Schalter wie im Live Room, für Automatisierung und Tests).
2. **Grundton des Songs**: die tiefe Tonanalyse (KEY-02, `wave-analysis`). Sie liefert den Grundton in Hz mit Cent-Abweichung und gilt damit auch für
   mikrotonales Material und abweichenden Kammerton. Die schnelle Key-Analyse der Song Parts kennt nur 12 Tonklassen.
   Die Unterteilung eines Parts (Rechtsklick „Subdivide by analysis“) wird nicht gebraucht: Die Transformation arbeitet je **Note**, nicht je Abschnitt.
3. **Je Note statt je Teilton** (Kern `retuneFields` / `retuneRange`):
   - Die Noten sind Skelett-Stimmen (Teiltonverfolgung, mehrstimmig).
   - Jede Note springt mit ihrem Median auf die nächste erlaubte Stufe über dem Song-Grundton; eine Verschiebung gilt für die ganze Note, Vibrato und Gleiten bleiben.
   - Alle Teiltöne folgen ihrer Note, die Klangfarbe bleibt. Ein gemeinsamer Teilton folgt der stärkeren Note.
   - Rauschen und Perkussion bleiben unberührt.
4. **Lange Parts**:
   - Bis 45 s läuft alles in einem phasenkohärenten Fenster.
   - Darüber setzt jedes Fenster an der **leisesten Stelle** der zweiten Hälfte des vorigen fort (meist zwischen zwei Noten), mit 30-ms-Blende.
     Zwei getrennt gerechnete Fenster tragen andere Phasen; eine lange Blende in einer gehaltenen Note würde eine Delle machen.
   - Die Grenzen des Parts bleiben exakt.
   - Gerechnet wird in einem Worker.

## Tests
- Kern (30/30), neu: A-Dur (12-EDO) auf reine Moll-Stufen über A:
  - Cis → 528,25 Hz (6/5), sein 2. Teilton → 1056,75 Hz, E → 659,75 Hz, A bleibt.
  - Mit kleinen Testfenstern liegen die Fugen genau auf den Notengrenzen (2,40 / 3,60 s); der Pegel in den Noten bleibt ruhig.
- Neu `tests/e2e/wave_live_grid.cjs` (echter Klick):
  - Live Room auf Just Intonation · Aeolian mit eigenem Grundton 300 Hz.
  - Apply → Grundton A 439,98 Hz aus dem Song (Konfidenz 100 %); Cis → 528,25 Hz, E → 660,25 Hz, A 439,75 Hz.
    Der 300-Hz-Grundton des Live Room wurde nicht verwendet.
  - Ein Undo stellt bitgenau wieder her.

## Offen / nächste Schritte
- Ordnet man Stufen nach **Stufenzahl** statt nach Nähe zu, z. B. Dur-Terz → Moll-Terz auch bei Rastern mit anderer Stufenzahl,
  ist das musikalisch manchmal näher am Gemeinten. Das wäre eine Option „nearest / by degree“.
- Die Skelett-Statistik zählt bei mehreren Fenstern Noten je Fenster.
