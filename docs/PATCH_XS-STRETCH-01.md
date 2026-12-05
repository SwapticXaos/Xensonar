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

### Bekannte Grenzen
- Post-Effekte (Blur, Gate, FX-Pinsel, Donor) wirken im Bassband auf den 2048-Anteil. Wo sie mit einem Warp überlappen,
  sehen sie den tiefen Teil des Warps nicht. Das ist selten und klanglich unkritisch.
- Ein Bass-Anschlag unter einem Warp wird im 8192-Pfad über die Fensterlänge geglättet. Pre-Echo bei verschobenen Bursts:
  −31 dB mit Bass-Pass, −34 dB ohne. Rate-1-Zonen wie in XS Hybrid gibt es im Morph nicht, weil das Feld frei gemalt ist.
- Die 20-s-Fenstergrenze des Spektralmalens bleibt (gekacheltes Modell, siehe PATCH_MORPH-LIFT-01).

## Tests
- `tests/xs_stretch.test.cjs` (10): Rate-1-Exaktheit, Bandweiche, Sinus, Pitch 3/2, Bass, Anschläge (samplegenau, < −80 dB),
  Bass unter Kicks, Stereo/Mono, keine Fehlerkennung bei schwebenden Tönen, Anker.
- `tests/spectral_morph_bass_onset.test.cjs` (5): Bass-Auflösung im Morph, Exaktheit außerhalb, Anschlag-Kopie, keine Klicks, Expand-Rampe.
- `tests/e2e/wave_xs_stretch.cjs`: echter Browser, XS gegen Granular am gerenderten Klang.
- `tests/e2e/mtw03_wave_pitch_time.cjs` läuft unverändert grün (jetzt über XS Hybrid).
