# SPECTRAL-PAINT-10 · Rhythmus: Zeitstruktur für alle Pinsel (Baustein B3 aus docs/EXPLORE_SPECTRAL-TOOLS.md)

Jeder Malpinsel bekommt einen **Rhythmus**. Ausgenommen sind Maske, Teilton und Stempel. Die Stärke des Pinsels wird je Zeitspalte mit einem Muster
multipliziert. Das wirkt für alle Felder gleich (Pegel, Energie, Effekt-, Donor-, Phasen-, Breite-, Freeze-Ebenen, Morph). So entstehen:
- spektrale Gate-Sequenzen einzelner Bänder (Radierer oder Boost mit Steps),
- ein Effekt nur auf jeder dritten Achtel (FX-Pinsel mit Steps, Länge 3),
- eine Donor-Klangfarbe, die im Takt atmet,
- ein Morph, der auf den Anschlägen zuckt.

## Modi (Gruppe „Rhythm“ in der Reglerzeile)
- **Steady**: gleichmäßig (wie bisher).
- **Steps**: Step-Raster auf dem **Taktometer**.
  - Raster: Die lila Maske ist die Schleife aus *bars* × *counts*; ein Schlag ist ein Count. Ohne Maske gilt die BPM der Metadaten, sonst 120 BPM 4/4.
  - Step-Länge 1 Takt, ½, ¼, ⅛, 1/16, ⅛T, 1/16T. Muster mit bis zu 16 Steps zum Anklicken; **Len** setzt die Wiederholungslänge
    (Shift-Klick auf einen Step setzt sie ebenfalls).
  - **Gate** (offener Anteil je Step), **Soft** (weiche Flanken), **Depth**.
- **LFO**: an die Steps gekoppelt (Zyklus 1–32 Steps), Form Sine, Triangle, Ramp up, Ramp down, Square, dazu Depth.
- **Follow**: folgt dem Material. *Onset* öffnet an Anschlägen und klingt in ~120 ms ab; *Level* folgt der Lautheit (obere 40 dB des Fensters).
- Über dem Spektrum zeigt sich das Step-Raster: aktive Steps hell, Gate-Anteil getönt.

## Technik
- Die Werte je Sitzungsspalte (Frame-Mitte) werden einmal je Einstellung berechnet und im Zellen-Besucher mit der Pinselstärke multipliziert.
  Das Live-Bild zeigt den Rhythmus sofort.
- Der Host reicht die Taktometer-Metadaten durch (`meterInfo` in `src/rooms/lab.js`: `bars`, `beatsPerBar`, `bpm`).
- Airbrush/Halten baut nach der im Browser vergangenen Zeit auf. Der Test misst diese Zeit mit (lastfest).

## Tests
- Neu `tests/e2e/wave_spectral_rhythm.cjs` (echte Maus, 220-Hz-Sinus mit Rauschbursts):
  - Taktometer-Raster: Achtel = 0,25 s aus der Maske.
  - Overdrive mit Steps ⅛, Länge 3: Die hinzugefügten 660 Hz liegen −18,6 / −7,7 dB auf jeder dritten Achtel und −180 dB auf allen anderen.
  - LFO (Sinus, 4 Steps) schwingt den Boost zwischen 0 und +24 dB.
  - Follow · Onset: +11 … +18 dB an den Anschlägen, +1,6 … +2,9 dB dazwischen.
- Weiter grün: `wave_spectral_tools`, `_tips` (lastfester Airbrush-Test), `_fx`, `_donor`, `_paint`, `_phase`; Kern 23/23.
