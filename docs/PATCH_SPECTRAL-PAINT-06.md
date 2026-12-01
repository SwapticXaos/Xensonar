# SPECTRAL-PAINT-06 · Pinselspitzen und Klangfarben-Linie

Anlass (Nutzer): Pinsel nicht nur in der Größe, sondern im **Verlauf** wählen. Es zählt, wie hart die Wirkung einsetzt und welche Kurve sie
dabei hat (Glocke, harter Anstieg und dann flach …). Ein Effekt kann so irgendwo leicht ansetzen, stärker werden und auf das Umfeld abstrahlen.
Dazu kommt Klangfarbe nach dem Donor-Carrier-Prinzip entlang neuer Linien.

## Pinselspitze (für Pinsel, Rauschen, Dodge/Burn, Blur, Smear, Threshold, Radierer, Morph; zeitlich für Vokal und Timbre)
- **Profil** (Reglerzeile, Mini-Kurven):
  - **Pen**: hart bis zum Rand.
  - **Dome**: flach und stark, steiler Rand.
  - **Soft**: S-Kurve, die bisherige Voreinstellung.
  - **Linear**: gleichmäßige Rampe.
  - **Bell** (Gauß): setzt sehr sanft ein, lange Ausläufer.
  - **Peak**: starker Kern, weiter, schwacher Saum.
  - **Ring**: in der Mitte schwach, auf halbem Radius am stärksten.
  - **Curve**: eigene Kurve; sechs Punkte von der Mitte zum Rand werden per Ziehen gesetzt.
- **Hard** bleibt der volle Kern; außerhalb davon gilt das Profil.
- **Round** (Rundheit 10–100 %) und **Angle** (−90 … 90°): eine flache Spitze, auf dem Bildschirm gedreht. Sie wirkt in jeder Zoomstufe gleich,
  und eine schräge Spitze folgt einem Glissando.
- **Flow** < 100 % = **Airbrush**: Die Stärke baut sich beim Übermalen oder Stillhalten auf, bis höchstens *Int*.
  Bei 100 % bleibt es ein gleichmäßiger Anstrich pro Strich.
- Der Cursor zeigt die Spitze, wie sie wirkt: Form, Winkel und Profil als Helligkeitsverlauf. Ein gestrichelter Außenring kennzeichnet den Airbrush.

## Timbre (C): Klangfarben-Linie
- Quelle ist ein Stempel oder eine **Aufnahme (R, Rechteck ziehen)**. Daraus entsteht ein Spektralprofil: Mittel der gehaltenen Spalten,
  Bezugszeile ist der tiefste deutliche Teilton.
- Beim Malen sitzt der Grundton der Quelle am Zeiger, die Teiltöne behalten ihre Verhältnisse. Der Kern spielt sie als Sinustöne auf der
  gemalten Tonhöhe, so dass die Linie die Melodie ist. Shift hält die Tonhöhe des Strichbeginns, Alt stanzt die Klangfarbe aus.
- Der Cursor zeigt die Teiltöne der Quelle relativ zum Zeiger.

## Tests
- Neu `tests/e2e/wave_spectral_tips.cjs` (echte Maus):
  - Pen: 24 / 24 / 24 dB bei 0 / ½ / 0,85 Radius. Bell: 24 / 7,5 / 0,9 dB.
  - Flache Spitze (30 %): 30 px in der Zeit erfasst, 30 px in der Frequenz nicht. Um 90° gedreht umgekehrt.
  - Airbrush 5 %: 2,4 dB nach 60 ms, 24 dB nach ~1 s gehalten.
  - Kurvenpunkt per Ziehen geändert.
  - Timbre: 200-Hz-Ton (Teiltöne 1 / ½ / ¼) aufgenommen und bei 300 Hz gemalt. Ergebnis 300 / 600 / 900 Hz mit −5,5 / −7,6 dB Abstand,
    bei 200 Hz 46 dB weniger.
- Weiter grün: `wave_spectral_tools` (jetzt 15 Werkzeuge), `wave_spectral_paint`, `wave_spectral_paint_long`, `wave_spectral_morph_opposing`.
