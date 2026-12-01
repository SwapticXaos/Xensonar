# WAVE-SPEC · Wave Editor: Spektralansicht, Farbprofile, kompakte Toolbar

Rollback: der Commit vor WAVE-SPEC-01. Zone: KALT (nur Darstellung im geöffneten Wave Editor). Liest PCM, ändert nichts.
Status: CODE_PRESENT, BROWSER_CHECKED (2 Tests, Screenshots geprüft).

## Ansicht: Wave | Spectrum
- Icon-Schalter (Wellenform / kleines Spektrogramm) + Farbprofil-Auswahl. Beide Wellenformen (Übersicht, Loop Mask) und das Scratchpad folgen.
- **Spectrum:** Zeit → x, Frequenz → y logarithmisch (30 Hz … 20 kHz bzw. Nyquist), je Spur L/R, Pegel → Farbe. Hann-FFT 4096 je Pixelspalte.
  Auto-Pegel (die hellsten 0,4 % der Ansicht oben im Profil, 78-dB-Fenster), der Raw-Gain hellt mit auf.
  Berechnung in Zeitscheiben von ~10 ms, grob → fein (jede 16./8./4./2./1. Spalte): sofort ein Bild, die Seite hängt nie (Test: Timer-Verzug < 200 ms, gemessen ~15 ms).
  Pegel je Ansicht gecacht (Bytes, 0,5 dB); Profilwechsel und Gain färben nur um.
- **Raster = Oktaven von A** (A1 55 Hz … A9 14 kHz, A4 = 440 Hz etwas heller): Oktaven sind in jeder Stimmung gleich, also musikalisch lesbar.
  Nur Haarlinien; Beschriftung am rechten Rand, nur so viele wie Platz haben (A4 immer). Test: ein reiner Sinus 440 / 1760 Hz liegt auf A4 / A6 (± 1,5 Pixelzeilen).
- **Golden Move im Spectrum:** Die mitgeführte Maske zeigt beim Ziehen das Spektrum der Quelle (Ausschnitt des Bildes vom Drag-Start), keine Wellenform.

## Farbprofile
- Spectrum: Turquoise (Standard, wie Spectral Forge), Inferno, Magma, Viridis, Aurora, Violet, Ice, Grey.
- Wave: Classic (Standard, pixelgleich wie bisher), Turquoise, Amber, Neon, Ember, Ice, Mono.
- Jede Ansicht merkt sich ihr Profil; Ansicht + Profile im Browser gespeichert (`localStorage` `xensonar.waveEditor.view.v1`), gelten für alle Wave Editoren.
  Die Farben zeigt ein dünner Streifen unten in der Auswahl.

## Toolbar
- „L+R“ statt „L+R · Both“; „Zoom Sel“ = Lupe über lila Maske, „Full View“ = Doppelpfeil mit Auge (Icons in `WAVE_UI_ICONS`, Helfer `iconButton`).
- Ansicht + A · Original / B · Project / Float32 / WAV bilden einen Block (`.xwe-toolbar-end`).
  - **Eine Zeile** ab ca. 1710 px Fensterbreite (CSS-Pixel): Block rechts am Ende der Navigation.
  - **Umbruch** (ResizeObserver setzt `data-wrapped`): Ansicht links unter L/R/L+R, A/B/WAV exakt unter Golden Move … Insert ↓ (gleiche linke und rechte Kante).
- Der 2×2-Block Play / Loop über Preview FX / Apply bleibt beisammen, auch bei zwei Zeilen.

## Dateien
`src/post-oct/015d-xen-wave-spectral-w01.js` (neu, Chunk `wave-editor-ui`), `drawStereo`/Toolbar in `015d-xen-wave-ui-w01.js`, CSS-Block „WAVE-SPEC“ in `071-xen-wave-editor-w01-css.css`
(Grundwerte direkt in den Originalregeln: Toolbar-Abstand 6 px, Gruppen-Innenabstand 4 px, Golden Move `space-between`; keine Override-Kaskade).
Tests: `tests/e2e/wave_spectral_view.cjs`, `tests/e2e/wave_spectral_layout.cjs`.
