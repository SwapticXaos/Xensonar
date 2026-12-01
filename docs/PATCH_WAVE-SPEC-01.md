# WAVE-SPEC-01 · Wave Editor: Spektralansicht (Spektrogramm) + Farbprofile

Rollback: der Commit davor. Zone: KALT (nur Darstellung im geöffneten Wave Editor). Liest PCM, ändert nichts.
Status: CODE_PRESENT, BROWSER_CHECKED (1 neuer Test, Screenshots geprüft).

In der Kanalzeile der Toolbar (neben L · R · L+R) sitzt der Umschalter **Wave | Spectrum** mit Farbfeld und **Farbprofil**-Auswahl.
Beide Wellenformen des Editors (Übersicht oben, Loop Mask unten) und das Scratchpad folgen.

- **Spectrum:** Zeit → x, Frequenz → y logarithmisch (30 Hz … 20 kHz bzw. Nyquist), je Spur L/R, Pegel → Farbe. Hann-FFT 4096 pro Pixelspalte.
  Obertöne erscheinen als waagerechte Linien, Rauschen als Schleier, Anschläge als senkrechte Streifen. Rasterlinien 50 Hz … 10 kHz, Beschriftung 100 / 1k / 10k rechts.
  Auto-Pegel: die hellsten 0,4 % der Ansicht liegen oben im Profil (78 dB Fenster); der Raw-Gain-Regler hellt mit auf.
  Berechnung in Zeitscheiben von ~10 ms, grob → fein (jede 16./8./4./2./1. Spalte): sofort ein Bild, die Seite hängt nie (Test: Timer-Verzug < 200 ms, gemessen ~18 ms).
  Pegel werden je Ansicht gecacht; Profilwechsel und Gain färben nur um, ohne neue FFT.
- **Farbprofile Spectrum:** Turquoise (Standard, wie Spectral Forge), Inferno, Magma, Viridis, Aurora, Violet / Gold, Ice, Greyscale.
- **Farbprofile Wave:** Classic (Standard, pixelgleich wie bisher), Turquoise, Amber, Neon, Ember, Ice, Mono.
- Jede Ansicht merkt sich ihr eigenes Profil; Ansicht und Profile werden im Browser gespeichert (`localStorage` `xensonar.waveEditor.view.v1`) und gelten für alle Wave Editoren.

Dateien: `src/post-oct/015d-xen-wave-spectral-w01.js` (neu, im Chunk `wave-editor-ui`), `drawStereo` + Toolbar in `015d-xen-wave-ui-w01.js`, CSS `.xwe-view-*`.
Test: `tests/e2e/wave_spectral_view.cjs`.

## Nachtrag WAVE-SPEC-02
- Toolbar: Ansichts-Gruppe und Profil-Auswahl haben feste Breite (kein Umbruch mehr beim Wechsel Wave ⇄ Spectrum, auch bei großer Ansicht).
- Golden Move: In der Spektralansicht zeigt die beim Ziehen mitgeführte Maske einen Ausschnitt des Spektrums (aus dem Bild beim Drag-Start) statt der goldenen Wellenform.
- Test: `tests/e2e/wave_spectral_layout.cjs` (3 Fenstergrößen, alle Profile; Ghost-Farbprüfung).

## Nachtrag WAVE-SPEC-03
- Der Wave|Spectrum-Umschalter sitzt jetzt in der Zeile A · Original / B · Project / WAV (dort ist viel Platz). In der Kanalzeile hatte er die Navigation in eine zusätzliche Toolbar-Zeile gedrängt. Test: Toolbar hat mit und ohne Umschalter dieselbe Höhe (1000 / 1440 / 2200 px).
- Raster der Spektralansicht: Haarlinien nur noch auf den **Oktaven von A** (A1 55 Hz … A9 14 kHz, A4 = 440 Hz etwas heller), Zahlen am rechten Rand, nur so viele beschriftet wie Platz haben (A4 immer). Oktaven sind in jeder Stimmung gleich, daher musikalisch lesbar.
