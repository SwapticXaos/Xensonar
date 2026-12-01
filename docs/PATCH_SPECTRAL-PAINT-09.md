# SPECTRAL-PAINT-09 · FX-Pinsel: Effekte der Offline-Kette malen (Baustein B2 aus docs/EXPLORE_SPECTRAL-TOOLS.md)

## Werkzeug „FX Brush“ (X), Anfang der Bearbeiten-Gruppe
- Effekt wählen aus der Offline-Kette: Overdrive, Hard Clip, Fuzz, Amp Crunch, Wavefolder, Saturation, Flanger, Chorus, Phaser, Tremolo,
  Delay, Reverb, Material Resonator, Tuning Resonator. Die Hauptparameter (bis zu drei; ohne Wet und Output, denn die Mischung macht der Pinsel)
  stehen direkt in der Reglerzeile.
- **Malen** legt fest, *wo* und *wie stark* der Effekt wirkt, in Zeit **und** Frequenz zugleich. Zusammen mit den Pinselspitzen aus -06
  (Bell, Peak, Ring, eigene Kurve, Airbrush) **setzt der Effekt leicht an und wird stärker**. Alt nimmt ihn zurück.
- **Danach drehen:** Ändert man einen Parameter, wird die Effektfassung neu berechnet (entprellt), und der bemalte Bereich folgt sofort.
- **Mehrere Effekte** in einer Sitzung: Je Effekt gibt es eine eigene Ebene (Feld `fx:<typ>`), die Ebenen überlagern sich.
- Live-Bild: Orange Schimmer, wo der Effekt liegt; der bearbeitete Klang erscheint nach dem Render.

## Technik (Masken-Sidechain)
1. Die Offline-Kette (`__XenWaveDSPW01.render`) rendert das Sitzungsfenster einmal durch den Effekt (100 % wet, `truncate`).
2. Diese Fassung wird mit derselben STFT analysiert (im Worker, je Effekt eine Analyse).
3. Der Kern blendet **pro Zelle** zwischen trockenem (bereits bearbeitetem) Spektrum und Effektspektrum: `Y = Y_trocken + (Y_fx − Y_trocken) · fx`.
Neue Effekte der Kette lassen sich so ohne Kern-Änderung als Pinsel anbieten (Liste `FX_BRUSHES`).

## Tests
- `tests/spectral_paint_core.test.cjs` 22/22, neu: Ein fx-Feld übernimmt die Effektfassung nur in den bemalten Zellen.
  Dort 2 kHz −181 dB, 3 kHz ±0 dB. Das unbemalte Band und die unbemalte Zeit bleiben trocken (±0,00 dB).
- Neu `tests/e2e/wave_spectral_fx.cjs` (echte Maus, reiner 220-Hz-Sinus):
  - Overdrive über 3–4 s gemalt: 660 Hz −7,7 dB / 1100 Hz −12,6 dB dort, −197 dB anderswo. Fern vom Strich −146 dB Abweichung (STFT-Rundreise).
  - Drive danach heruntergedreht: 660 Hz fällt auf −40 dB, der bemalte Bereich folgt.
  - Flanger als zweite Ebene bei 5–6 s; die Overdrive-Stelle bleibt unverändert. Apply schreibt beides.
- Weiter grün: `wave_spectral_tools` (20 Werkzeuge), `wave_spectral_tips`, `wave_spectral_phase`, `wave_spectral_partials`, `wave_spectral_paint`.
