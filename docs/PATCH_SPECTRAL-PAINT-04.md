# SPECTRAL-PAINT-04 · Malen überall, wachsendes Fenster, sichtbare Hinweise, Masken-Werkzeug, Scrollbar für den Frequenz-Zoom

Anlass (Nutzertest): „Ich kann nichts morphen, nichts malen.“ Ursache: Die lila Maske umfasst nach dem Laden die ganze Datei; bei Material über 20 s
wurde jeder Strich abgelehnt — mit einer Begründung nur im (unsichtbaren) Screenreader-Status. Die Tests setzten die Maske per Skript auf 5-s-Material
und sahen das nicht. Auch die Gemini-Variante morphte nur in einem festen Fenster um die Maskenmitte.

## Jetzt
- **Malen und Morphen überall in der Datei.** Die lila Maske bestimmt nur noch, was man hört und weiterschickt; Apply lässt sie unverändert.
- **Fenster um den Pinsel:** Gerechnet wird in einem Fenster von höchstens 20 s um die Stelle, an der der Strich beginnt (gestrichelt umrahmt).
  Ein Strich außerhalb **verbreitert** das offene Fenster (ganze Hops, bisherige Striche bleiben exakt an ihrem Platz); ginge das über 20 s,
  wird das offene Fenster **automatisch übernommen** (ein Undo-Schritt) und der Strich läuft **ohne Unterbrechung** im neuen Fenster weiter
  (die Bewegung wird während der Übernahme gepuffert und nachgespielt). Mindestens 1 s Luft um jeden Strichbeginn: kein Ausdünnen am Fensterrand.
- **Sichtbare Hinweise** unten links auf dem Spektrum und in der Reglerzeile (Fenster, Übernahme, Grenzen).
- **Masken-Werkzeug** (V) mit lila Masken-Icon an erster Stelle der Werkzeugleiste: Maske ziehen, verschieben, Größe ändern, Golden Move.
- **Scrollbar** für den Frequenz-Zoom am rechten Rand des Spektrums (nur gezoomt): Daumen ziehen, oberhalb/unterhalb klicken = blättern, Mausrad = verschieben.
- **Push** folgt dem Zug wie in der Gemini-Geste: 85 % in der Frequenz, 65 % in der Zeit (bei voller Intensität).

## Tests
- Neu `tests/e2e/wave_spectral_paint_long.cjs`: 39-s-Material, Standardmaske über die ganze Datei, **nur echte Klicks und Mausbewegungen**:
  Morph am Anfang, in der Mitte und am Ende (alle drei Stellen verändert), Fensterhinweis sichtbar, Live-Bild beim Ziehen, automatische Übernahme
  ohne verlorenen Strich, Maske nach Apply unverändert, Scrollbar (Ziehen, Blättern).
- `tests/e2e/wave_spectral_paint.cjs`, `tests/spectral_paint_core.test.cjs` (12/12) weiter grün.

## Gegenläufiges Morphen (Nutzer-Anforderung: „in den Höhen nach oben, in den Mitten nach unten — und es klingt auch so, nicht wie Pitch“)
Neuer Prüfstein `tests/e2e/wave_spectral_morph_opposing.cjs` (echte App, Loop-Mask per echtem Ziehen auf 580 px hochgezogen, EIN Expand-Zug quer durch die Zeit):
Teiltöne 400 / 1100 / 3000 Hz → 3000 Hz wandert hoch (Band leer, Energie oberhalb −0,6 dB), 400 Hz wandert runter (Band leer, Energie unterhalb +0,2 dB),
1100 Hz in der Mitte bleibt (−0,4 dB). Gemessen im **berechneten Klang**. Der Test hat vier Fehler aufgedeckt, alle behoben:
1. **Expand / Pinch / Shear überschossen:** jeder Tupfer addierte ohne Grenze → Spreizfaktor > 1 → das Spektrum klappte um (Stille). Jetzt nähern sie sich
   einem Ziel (Spreizung ≤ 0,7 × Intensität) — Halten/Ziehen verstärkt, kann aber nicht kippen.
2. **Geisterlinien beim Spreizen:** Nebenkeulen eines Teiltons wurden zu eigenen „Spitzen“, und eine Region kopierte über das Tal hinaus Bins des
   Nachbar-Teiltons. Jetzt zählt als Spitze nur ein echter Quell-Teilton (lokales Maximum, ≥ −20 dB der Umgebung), und kopiert wird nur innerhalb seiner Quell-Region.
3. **Phase am Fixpunkt:** die Frequenz einer Spitze kommt jetzt aus der Vorwärtsabbildung ihrer gemessenen Quellfrequenz durch das Feld (Fixpunkt-Iteration),
   nicht aus dem Verhältnis am Ziel-Bin.
4. **Abwärts in den Bass bis −23 dB:** gestauchte Ziel-Bins trafen die Quell-Spitze nie. Jetzt wird die Spitze über den ganzen Quellbereich des Ziel-Bins gesucht.
   400 → 200 Hz −1,0 dB, 200 → 100 Hz −1,9 dB.
Kern-Tests: 14/14 (neu: Abwärts in den Bass, gegenläufige Spreizung mit Pinselprofil). Messvergleich mit Gemini (Phase-Warp): Teiltöne 0,75 dB (Gemini 1,33),
Klick-Verschmieren −23,4 dB (Gemini +1,4), zwischen den Teiltönen −85,8 dB (Gemini −77,3).
