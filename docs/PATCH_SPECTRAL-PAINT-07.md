# SPECTRAL-PAINT-07 · Hör-Lupe, Phase, Breite, Freeze (Stufe 1 aus docs/EXPLORE_SPECTRAL-TOOLS.md)

## Hör-Lupe (H, Ohr-Symbol neben dem Frequenz-Zoom)
- Hören, was unter dem Pinsel liegt, **bevor** man malt: Gespielt wird eine Schleife von ±Pinselbreite (mindestens 120 ms) um den Zeiger,
  durch zwei Bandpässe auf der Zeigerfrequenz. Die Bandbreite entspricht der Pinselhöhe.
- Eine Bewegung in der Frequenz lässt den Filter auf derselben Schleife gleiten. Eine Bewegung in der Zeit schneidet die Schleife neu (mit Überblendung).
- Gespielt wird der Klang, wie er jetzt ist, also mit offenen Strichen nach dem Render. Ein gelber Rahmen zeigt den gehörten Bereich.
  Beim Malen schweigt die Lupe. H wirkt auch, wenn der Fokus noch auf einem Werkzeug-Button liegt.

## Neue Werkzeuge (Spitze, Flow/Airbrush und Alt wie bei den anderen Pinseln)
| Werkzeug | Kürzel | Wirkung | Alt |
|---|---|---|---|
| Phase | P | **Whisper**: Phase pro Frame gestreut, gleiche Klangfarbe ohne stehende Tonhöhe, Pegel ausgeglichen (+5,7 dB für die inkohärente Überlagerung) · **Robot**: Phase pro Frame auf 0 gezogen, schnarrend und metallisch | zurücknehmen |
| Width | W | Stereo breiter **nur hier**: L und R bekommen je Bin einen festen Phasenversatz (±π/2·Stärke) | zur Mitte falten (Mono) |
| Freeze | I | Wo das Feld einsetzt, behält jeder Bin den Betrag dieses Moments und läuft mit seiner gemessenen Frequenz weiter, solange das Feld in der Zeit reicht | lösen |

## Kern
Neue optionale Felder `phase` (±), `width` (±, Stereo-Schritt nach beiden Kanälen) und `freeze` (0…1, Haltezustand je Bin mit momentaner Frequenz).

## Tests
- `tests/spectral_paint_core.test.cjs` 20/20, neu:
  - Whisper: 440-Hz-Linie −10 dB bei gleichem Pegel. Robot: 440 Hz verschwindet.
  - Width +1 auf Mono: Korrelation 0,32. Width −1 auf unabhängigem Rauschen: 0,999.
  - Freeze hält einen endenden 440-Hz-Ton auf ±0 dB und löst ihn danach wieder.
- Neu `tests/e2e/wave_spectral_phase.cjs` (echte Maus):
  - Lupe: Filter auf 1000 bzw. 3000 Hz, gleiche Schleife beim Frequenzwechsel, neue Schleife beim Zeitwechsel, H schaltet aus.
  - Width: Korrelation 0,29 im bemalten Bereich, 1,0 daneben.
  - Freeze: Burst gehalten (−0,5 dB gegenüber dem Original-Burst).
  - Whisper auf 2 kHz: Linie −12,5 dB, Bandpegel +0,7 dB.
- Weiter grün: `wave_spectral_tools` (18 Werkzeuge), `wave_spectral_tips`, `wave_spectral_paint`, `wave_spectral_paint_long`, `wave_spectral_morph_opposing`.
