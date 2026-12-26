# Meter-Bench (Taktometer · Song-Teile)

Prüfstand für `src/rooms/00_meter_analysis.js` (Taktometer: Analyze, Fit to target, Loop korrigieren) und
`src/rooms/00_song_parts.js` (farbige Teile-Leiste im Wave Editor) mit echtem Audio.

- **Beliebige Aufnahmen** (z. B. eigene Udio-Songs): `node tools/meter_bench/bench.cjs <ordner>` – zeigt Taktart, BPM,
  Gruppierung und Teile je Datei (braucht `ffmpeg`).
- **Progressive Stücke mit exakter Wahrheit** (5/4, 7/8, 7/4, 9/8, 11/8, 13/8, 6/8, Taktwechsel 4/4→7/8→4/4):
  ```
  python3 -m pip install mido
  python3 tools/meter_bench/gen_prog.py <ordner>          # MIDI + truth.json
  for m in <ordner>/*.mid; do fluidsynth -ni -q -r 44100 -F "${m%.mid}.wav" /usr/share/sounds/sf2/FluidR3_GM.sf2 "$m"; done
  node tools/meter_bench/bench.cjs <ordner> <ordner>/truth.json
  ```
  (`apt-get install fluidsynth fluid-soundfont-gm`). Stand 24.11.2026: Song-Taktart 8/8, Teile 5/8, Taktometer 49/52 exakt
  (51/52 unter den ersten drei Lesarten).
- **Freie echte Aufnahmen** zum Gegenprüfen: `git clone --depth 1 https://github.com/librosa/data` → `audio/*.hq.ogg`
  (CC-Lizenzen je Datei, nicht ins Repo kopieren).
- **Udio-Prog-Songs (Referenz = eigene librosa-Analyse, keine notierte Wahrheit):** Struktur-Wiederkehr und Teilgrenzen
  werden gegen Rekurrenz-Matrix, Laplacian-Segmentierung und Neuheitskurve geprüft; Takt gegen die Wiederholungsperiode des
  Schlagzeugmusters auf Achtel-Ebene. Diese Songs wechseln die Taktart pro Abschnitt (z. B. 12 → 16 → 6 → 10 Achtel).

## Songform mit eigenen Zeitmarken prüfen

Für eigene Aufnahmen genügt eine JSON-Datei mit den erwarteten Einsätzen. Die Namen müssen
einschließlich Dateiendung übereinstimmen. Alle Zeiten sind absolute Sekunden ab Dateianfang.
`cuts` enthält nur die inneren Grenzen des jeweiligen Teils. Ein Beispiel für eine 104 Sekunden
lange Aufnahme mit zweiteiligem Refrain und dreiteiligem Mittelteil ist unten angegeben.

```json
[
  {"name":"form.wav","toleranceSec":0.5,"sections":[
    {"label":"A","startSec":0},
    {"label":"B","startSec":16,"cuts":[24]},
    {"label":"A","startSec":32},
    {"label":"B","startSec":48,"cuts":[56]},
    {"label":"C","startSec":64,"cuts":[72,80]},
    {"label":"B","startSec":88,"cuts":[96]}
  ]}
]
```

`node tools/meter_bench/bench.cjs <audio-ordner> <zeitmarken.json>` benötigt ffmpeg und die
Build-Werkzeuge aus `tools/slim`. Die Zeitmarken werden erst nach der Audioanalyse ausgewertet.

- `sameForm` vergleicht das Wiederkehrmuster unabhängig von der Benennung. Auch „Strophe“ und „Refrain“ sind als Referenznamen möglich.
- `main` bewertet die Einsätze der Hauptteile, `detailed` zusätzlich alle inneren Schnitte.
  Der erste Einsatz und das Dateiende zählen nicht. Jede Grenze kann nur einmal treffen.
  F1 ist der harmonische Mittelwert aus Präzision und Trefferquote bei standardmäßig ±0,5 Sekunden Toleranz.
  Die Zusammenfassung mittelt F1 je Datei.
- `pairs` bewertet die Wiedererkennung unabhängig von den Schnitten. Verglichen werden alle Paare von 0,5-s-Fenstern:
  gleiche oder verschiedene Buchstaben. Niedriger `recall` heißt, eine Wiederkehr wurde übersehen. Niedrige `precision`
  heißt, verschiedene Teile wurden gleichgesetzt.
- Ein optionales Feld `"split":"dev"` oder `"split":"blind"` je Datei trennt Abstimmung und Abnahme.
  `--split=dev` wertet nur die Entwicklungssongs aus. Den Blindtest nur zur Abnahme eines Arbeitspakets ausführen.
  Dateien ohne passende Angabe werden bei gesetztem `--split` übersprungen.
- Unklare Übergänge am besten vor dem Test markieren und alternative Lesarten getrennt auswerten.
  Ohne Referenz bleibt die Ausgabe rein beschreibend.

## Belastungsprobe der Songform

`node tools/meter_bench/stress.cjs` erzeugt 16 Fälle mit je drei Zufallswerten und braucht weder Audiodateien noch ffmpeg
(rund 45 s auf vier Kernen). Geprüft werden unter anderem transponierte, leisere und umbesetzte Wiederholungen.
`--json` gibt die Werte maschinenlesbar aus. Mit Ordner und Zeitmarken folgt die Auswertung eigener Aufnahmen:
`node tools/meter_bench/stress.cjs <audio-ordner> <zeitmarken.json> --split=dev`.

Ausgangswerte vom 26.12.2026 (14 Fälle): Form 24/42, Grenzen-F1 0,938, Paar-F1 0,877, 23 Läufe mit überzähligen Schnitten.
Mit Varianten (Paket 2, 16 Fälle): Form 34/48, Grenzen-F1 0,975, Paar-F1 0,954. Auf den ursprünglichen 14 Fällen 28/42.
Nach Paket 4: 10 Läufe mit überzähligen Schnitten (vorher 26), übrige Werte gleich.
In `last_plus_*` steht je Teil nur ein Akkord. Eine Transposition ist dort nicht belegbar und wird bewusst nicht erkannt.
Einordnung und Ziele stehen in `docs/KONZEPT_SONGSTRUKTUR_2026-12-26.md`.

## Beziehungen zwischen Teilen

`node tools/meter_bench/relations.cjs` misst, wie gut einzelne Merkmale eine Wiederkehr von einem anderen Teil trennen.
Die Abschnitte kommen aus der Referenz, Grenzfehler spielen also keine Rolle. AUC 1,0 heißt perfekt, 0,5 geraten.
`today` ist die heutige Entscheidungsfunktion, `direct` die Harmonie ohne und `harmony` mit Transposition.
`transpose` zählt richtig erkannte Intervalle, im Zeitmarken-Format gibt `shift` je Abschnitt die Halbtöne gegenüber dem
ersten Auftreten an. `--pairs` listet jedes Paar. Eigene Aufnahmen: `relations.cjs <audio-ordner> <zeitmarken.json> --split=dev`.

`python3 tools/meter_bench/gen_prog.py <ordner> returns` erzeugt sechs Stücke mit veränderter Wiederkehr als MIDI, darunter
zwei Fallen: gleiche Akkorde in allen Teilen und dasselbe Akkordmuster in anderer Tonart. Rendern wie oben.

## Vergleich der Strukturmodelle

Mit den acht Arrangements aus `gen_prog.py`, FluidSynth, TimGM6mb und 44,1 kHz erreichte
`00de6af` 4/8 und das TypeScript-Modell 8/8 beim bestehenden `songParts`-Kriterium.
Ein zweiter Durchgang mit `random.Random(seed + 247)` ergab ebenfalls 4/8 und 8/8.
Eine Nachmessung am 26.12.2026 ergab im zweiten Durchgang 7/8. `p7_4_rock` reagiert empfindlich auf Zufallswert und
Soundfont: 5 von 24 Varianten schlugen fehl, nach Paket 5 noch 2, nach Paket 4 keine (Details im Konzept).
Das Kriterium verlangt die Buchstabenfolge und Grenzen innerhalb von 1,5 Zählzeiten.
Ein zusätzlicher Schlussrest von höchstens zwei Takten wird toleriert.
Das Gesamtmetrum blieb jeweils bei 8/8. Die acht Arrangements dienten zur Entwicklung.
Der zweite Durchgang variiert Timing und Spielweise derselben Formen.
Die Zahlen lassen keine Hochrechnung auf Studioaufnahmen zu.

`node --test tests/song_structure.test.cjs` prüft zusätzlich synthetisches PCM mit
mehrteiliger Wiederkehr, einem einzeln auftretenden Hook und bekannten Untergrenzen.
Diese Tests benötigen weder MIDI-Renderer noch externe Audiodateien.
