# PATCH XS-STRETCH-01 · Hybrid Time-Stretch / Pitch-Shift + Morph für Bass und Anschläge

Stand 2026-12-05. Bezug: `docs/PLAN_STRETCH-MORPH-ROADMAP_2026-12-05.md` (Schicht 1 + 2).

## Was vorher nicht ideal war

| Stelle | Problem |
|---|---|
| Pitch / Time (Wave Editor) | Granular (OSQR) + Resampling. Bass-Obertöne verschmieren, Anschläge bekommen Pre-Echo, Bereich ¼–4, Grenze 48 MB. |
| Morph-Kern | Feste STFT N 2048 / Hop 512: 43-ms-Fenster verschmieren Anschläge, 23-Hz-Bins lösen Bass-Partials nicht auf. |

## XS Hybrid (`src/post-oct/015c-xen-stretch-w01.js`)

- **Multi-Resolution:** Eine linearphasige, exakt komplementäre Bandweiche (Kaiser-Sinc, 90 dB) teilt bei 300 / 1500 / 6000 Hz.
  Pro Band arbeitet ein eigener Phase-Vocoder: **8192** (Bass), **4096**, **2048**, **512** (Höhen), jeweils mit Hop N/4.
- **Phase-Locking** (Laroche–Dolson, Identity): Jede Region eines Peaks wird als Ganzes gedreht. Der Phasenvorschub wird aus dem
  Framepaar (a − Hs, a) gemessen, ohne Unwrapping. Bei Rate 1 ist das Ergebnis exakt (−132 dB).
- **Anschläge:**
  - Erkennung über Log-Spektralfluss (Höhen gewichtet) mit adaptiver Schwelle. Neu ist ein **Energieanstiegs-Gate**:
    Schwebende Töne erzeugen keine Fehlerkennung mehr. Neu ist auch die **samplegenaue Lage** über den steilsten Anstieg
    der differenzierten Hüllkurve (Abweichung ≤ 2 Samples).
  - Um jeden Anschlag liegt eine **Rate-1-Zone** (22 ms davor, 35 ms danach). Darin wird nur verschoben, nicht gestreckt,
    der Anschlag ist also eine exakte Kopie. Der Rest der Datei wird entsprechend etwas mehr gestreckt.
  - **Phasen-Reset** pro Bin, nur wo der Anschlag die Energie um mehr als 6 dB hebt. Ein durchlaufender Bass behält seine Phase.
  - **Segmentierung:** Frames außerhalb der Zone sehen nur ihre Seite des Anschlags (4 ms Raised-Cosine).
    Im Bassband sitzt der Schnitt um das **Vorschwingen der Bandweiche** früher (−60-dB-Ausdehnung des Kernels, ca. 14 ms).
    Sonst verschmieren die langen Bassfenster dieses Vorschwingen zu hörbarem Pre-Echo. Ergebnis: von −52 dB auf −96 dB.
- **Stereo:** Die Phasen-Offsets stammen aus einer gemeinsamen Referenz (L+R, bei Auslöschung der lautere Kanal).
  Die IPD bleibt erhalten. DC und Nyquist werden auf den Realteil projiziert, so bleiben identische Kanäle bitgleich (Mono-kompatibel).
- **Pitch:** Erst wird um Zeit × Pitch gestreckt, dann folgt ein Kaiser-Sinc-Resampler (512 Phasen).
- **Anker:** Die Auswahlgrenzen landen in der Zeitkarte exakt auf Grenze × Faktor. Die Ränder dienen nur als Kontext.
- Läuft im Worker (`__XenStretchAsync`, Blob-Worker, Fallback im Haupt-Thread).

### Im Wave Editor
- **Pitch / Time engine:** **XS Hybrid** ist Standard, **Granular (classic)** bleibt wählbar.
- XS: Länge ⅛–8, Pitch ¼–4. Die Speichergrenze richtet sich nach den Faktoren (statt fester 48 MB) und wird genannt.
- Die Meldung nennt die Engine und die Zahl der erhaltenen Anschläge.

### Messwerte (Node + echter Browser)

| | XS Hybrid | Granular | eine 2048-STFT |
|---|---|---|---|
| Bass-Säge 55 Hz × 1.5, Obertöne gegen Lücken | **53.8 dB** | 15.6 dB | 11 dB |
| Noise-Bursts × 2, Pre-Echo (60…8 ms vor dem Anschlag) | **−94 dB** | −8 dB | — |
| Anschlag als Kopie (Fehler) | **−41 dB** | −9 dB | — |
| 9 kHz nach × 2 / × ½ | 0.150 / 0.150 (voll) | | |
| Sinus 0.7 / 1.5 / 2 | 440.00 Hz, 0.00 dB, Welligkeit < 0.15 dB | | |
| Tempo | 30 s Stereo × 1.5 in ≈ 6 s (Node) | | |

## Morph-Kern (`015d-xen-wave-spaint-core-w01.js`)

- **MORPH-BASS-01:** Wo ein Warp gemalt ist (dy / dx / Lift), kommt die Änderung unterhalb von **400 Hz** (Übergang 250–550 Hz)
  aus einem zweiten Kern mit **N 8192** (5.9-Hz-Bins, gleicher Hop, gleiche Feldspalten):
  - Ausgabe = 2048-Render ohne den tiefen Anteil der Änderung + tiefer Anteil der 8192-Änderung.
  - Beides sind Differenzen zum Original. Unberührte Zellen bleiben bitgenau. Ohne Warp-Felder, etwa bei reinem Gain, läuft der Pass nicht.
  - Eine verschobene Partialschwingung geht **ganz** an den Kern ihrer Frequenz. Die beiden Kerne müssen in der Phase nicht
    übereinstimmen, daher gibt es keine Auslöschung im Übergangsband. Der entfernte Originalinhalt ist linear und blendet weich über.
  - Der Bereich ist der bearbeitete Abschnitt ± 2 Fenster, höchstens 12 s. Die Analyse wird pro Sitzung gecacht.
    Der Pass rechnet nur seine tiefen Bins. Kosten: 20 s Stereo mit halber Achse gewarpt in 1.7 s statt 1.0 s.
  - Ergebnis: 55-Hz-Säge eine Quinte hoch, Obertöne gegen Lücken unter 400 Hz **22.8 dB** statt 5.9 dB.
- **MORPH-ONSET-01:** Gewarpte Partials, die ein Anschlag bringt, starten mit der **Quellphase** statt der fortgeschriebenen.
  Bedingung: Die Höhen des Quellframes steigen um mindestens 6 dB gegenüber einem Fenster vorher, und der Partial selbst ebenfalls
  um mindestens 6 dB. Ein um 6 Frames verschobener Anschlag ist damit eine Kopie: Fehler **−23 dB** statt +3.4 dB.
  Ein Bass unter Kicks bleibt unberührt, ohne zusätzliche Klicks. Der Bass-Kern trifft seine Reset-Entscheidung mit der
  Analyse des Hauptkerns, also gleiche Frames und gleiches Kriterium.
- **MORPH-ROOT-01 (Fehlerbehebung):** Die Zielfrequenz eines verschobenen Partials wird zuerst lokal am Peak gelöst
  (ks(kt) = Quellfrequenz). An steilen Rampen eines Expand/Pinch-Pinsels schwang die globale Fixpunkt-Iteration vorher hin und her.
  Die Phase lief dann mit einer Frequenz einige Bins neben dem Betrag, und bei feineren Fenstern löschten sich die Frames aus.
  Bei 2048 landet „Opposing Spread“ jetzt mit −0.2 dB statt −2.9 dB.

- **MORPH-TIME-01:** Zeit-Warps (dx) lesen ihre Quelle an der **exakten** Bruchteil-Position m − dx, nicht mehr am nächsten ganzen
  Frame. Die Position wird auf HOP/8 (1.3 ms) quantisiert, bei Bedarf analysiert (Cache, höchstens 8 neue Positionen pro Frame) und
  als „virtueller Frame“ gelesen. Der Phasenvorschub kommt aus dem exakten HOP-Paar, wo es vorliegt (Rate 1: reine Verschiebung,
  Anschlag-Lock), sonst aus dem Rasterpaar. Ein gedehntes Band wiederholt oder überspringt keine Frames mehr.
  - Verschiebung um 0.5 bzw. 2.25 Hops: **exakt (−130 dB)**, vorher +4.8 dB (bis zu einem halben Hop daneben).
  - Band > 1 kHz × 2 gedehnt: Rauheit der Tremolo-Hüllkurve **−44 dB** statt −33 dB, Hüllkurvenfehler −38 statt −35 dB.
- **MORPH-LOCK-01:** Läuft ein Anschlag durchs Fenster, liest ein zeitgewarpter Bin seine Quelle mit Rate 1 (N/HOP + 1 Frames).
  Danach gleitet er weich zurück auf die gemalte Karte (Abstand × 0.7 pro Frame, nie rückwärts).
  Noise-Bursts in einem × 2 gedehnten Band: Pre-Echo **−34 dB** statt −9 dB, Kopiefehler −20 statt −11 dB.
  Anschlag-Frames brauchen jetzt einen **steilen** Anstieg (≥ 4 dB in einem Hop), Tremolo und Schwellen zählen nicht.
  Der Bass-Kern übernimmt die Anschläge des Hauptkerns, zeitlich so verschoben, dass sie vorne in sein langes Fenster eintreten.
- **MORPH-STAR-01 · zwei neue Morph-Modi (Zieh-Gesten, Drehpunkt = Klickpunkt, der Zug setzt die Stärke, nichts baut sich auf):**
  - **Radial:** Hochziehen schiebt alles über der Tonhöhe des Klickpunkts nach oben und alles darunter nach unten, über die
    **ganze Frequenzachse** (Runterziehen: zusammen). Seitlich ziehen gewichtet Höhen bzw. Tiefen stärker (asymmetrisch).
    Die Pinselbreite ist die Zeitspanne. Im Browser gemessen: 3000 Hz → ≈ 5.6 kHz und 400 Hz → ≈ 210 Hz, 1100 Hz am Drehpunkt ± 0.0 dB.
  - **Tempo:** Rechts ziehen verlangsamt, links ziehen beschleunigt **nur das Band unter dem Pinsel**, um den Klickpunkt herum
    (Faktor bis 3 bzw. ⅓ bei einem Pinselradius Zug). Die Pinselhöhe wählt das Band, der Faktor fällt mit dem Pinselprofil über der
    Frequenz ab. Ab einem Pinselradius gleicht eine Rampe aus, bei zwei Radien läuft das Band wieder auf seiner eigenen Zeit
    (monotone Zeitkarte, Gummituch). Im Browser gemessen: 4-kHz-Blips alle 100 ms → um den Drehpunkt alle ≈ 300 ms, weiter weg
    samplegenau an der alten Stelle, der 220-Hz-Ton darunter unverändert (± 0.0 dB).

### Bekannte Grenzen
- Post-Effekte (Blur, Gate, FX-Pinsel, Donor) wirken im Bassband auf den 2048-Anteil. Wo sie mit einem Warp überlappen,
  sehen sie den tiefen Teil des Warps nicht. Das ist selten und klanglich unkritisch.
- Ein Bass-Anschlag unter einem Warp wird im 8192-Pfad über die Fensterlänge geglättet. Der Anschlag-Lock (MORPH-LOCK-01) ersetzt
  im Morph die festen Rate-1-Zonen von XS Hybrid, weil das Feld frei gemalt ist. Er ist dynamisch pro Bin und deshalb etwas weniger
  exakt (Kopiefehler −20 dB statt −41 dB).
- Ein Pinsel, dessen Zeitverschiebung sich in jeder Zeile unterscheidet, kostet mehr: 20 s Stereo mit halber Achse und
  Sägezahn-Karte brauchen 3.9 s statt 2.3 s. Ein Budget pro Frame begrenzt das.
- Die 20-s-Fenstergrenze des Spektralmalens bleibt (gekacheltes Modell, siehe PATCH_MORPH-LIFT-01).

## Tests
- `tests/xs_stretch.test.cjs` (10): Rate-1-Exaktheit, Bandweiche, Sinus, Pitch 3/2, Bass, Anschläge (samplegenau, < −80 dB),
  Bass unter Kicks, Stereo/Mono, keine Fehlerkennung bei schwebenden Tönen, Anker.
- `tests/spectral_morph_bass_onset.test.cjs` (5): Bass-Auflösung im Morph, Exaktheit außerhalb, Anschlag-Kopie, keine Klicks, Expand-Rampe.
- `tests/spectral_morph_time.test.cjs` (3): exakte Bruchteil-Verschiebung, glatt gedehntes Band, Anschläge im gedehnten Band.
- `tests/e2e/wave_spectral_morph_star.cjs`: Radial- und Tempo-Stern mit echter Maus, gemessen am gerenderten Klang.
- `tests/e2e/wave_xs_stretch.cjs`: echter Browser, XS gegen Granular am gerenderten Klang.
- `tests/e2e/mtw03_wave_pitch_time.cjs` läuft unverändert grün (jetzt über XS Hybrid).
