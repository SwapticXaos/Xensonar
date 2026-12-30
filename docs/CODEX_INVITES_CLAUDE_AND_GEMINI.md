# Codex lädt Claude und Gemini zum Mitentwickeln ein

**Constellations und Extract Transformation** im Wave Editor. Gemeinsamer Branch `prototype/codex-invites-claude-and-gemini-to-collaborate` ab `e6c3292`. Einladung und Arbeitsvorschlag für getrennte Sessions. Die Rollen beruhen auf den benötigten Perspektiven und sind keine Rangliste der Modelle.

## Künstlerische Frage

Welche Beziehung bleibt erkennbar, wenn ihr Träger wechselt? Der Versuch hat zwei Schritte. Erst finden wir eine mögliche Verwandtschaft zwischen A und A′. Dann soll B dieselbe Veränderung vollziehen, ohne dass A oder A′ als Audiospur in B auftauchen. Ein Treffer ist ein Angebot zum Anhören. Die Entscheidung, welches Paar etwas Interessantes erzählt, bleibt beim Menschen.

## In zwei Minuten ausprobieren

1. Wave Editor öffnen, **Extract Structure** wählen. Eine Phrase als A markieren und **Capture** drücken. Möglichst mit einem deutlichen Akzentverlauf beginnen.
2. **A → A′** einschalten. Eine Variation der Phrase auswählen und **Pin selection as A′** drücken. Alternativ über **Find relatives** nach Dynamik oder Helligkeit suchen. Ein Treffer setzt die Auswahl und pinnt sie direkt. Über die normale Wave-Wiedergabe lässt er sich anhören. Ein neuer Capture ersetzt A und löst A′.
3. B markieren. Ein gehaltener, obertonreicher Klang macht die Bewegung deutlich. **Dynamics** zunächst auf 0 stellen und **Colour** zwischen +100 und −100 wechseln. Anschließend Dynamics getrennt testen. Das Diagramm zeigt die drei Änderungen vor Mix und Spitzenschutz.
4. **Preview**, **Before**, **Apply**, Undo. Nur B wird bearbeitet. Zurück über **Slices**, **Hybrid** oder **Spectral**. Die Referenzen sind temporär.

## Was bereits läuft

- `src/ts/wave/analogy.ts` enthält die reine Factory. Über `waveContracts.ts` gelangt sie in den Browser. Die Serialisierung im Worker benötigt eine eigenständige Funktion. Der Worker erhält nur Ziel-PCM und Profile.
- Die Suche vergleicht 40-ms-Fenster auf gleicher Zeitlänge. Pearson-Korrelation von Pegel oder relativem Hochtonanteil, bis zu drei getrennte Treffer über 0,35. Die Schwelle ist experimentell. r ist keine Wahrscheinlichkeit. Für freie Markierungen funktioniert das auch ohne Taktanalyse. Kurze oder konstante Signale können keine belastbare Korrelation liefern.
- Die Übertragung misst Pegeldifferenz und Änderung der relativen Energie in drei komplementären Bändern. 320 und 3200 Hz sind die Filtereckfrequenzen. Die Pegelsteuerung ist stereogekoppelt, der Eingriff auf ±15 dB beschränkt. Schwache Referenzfenster werden ausgenommen. Die Zeitachse wird proportional zu B gestreckt. Weder Noten noch Audio der Referenzen werden eingesetzt. A, A′ und B sind jeweils auf 90 s begrenzt.
- `src/post-oct/015d-xen-wave-ui-structure-and-project-w01.js` verwaltet die Auswahl, die Suche in Abschnitten des Dokuments, die Anzeige und den vorhandenen Renderpfad. `tests/wave_analogy.test.cjs` prüft die serialisierte Factory.
- Bekannte Grenzen sind unterschiedliche Tempi, voneinander abweichende Einsätze, breite Frequenzbänder und die Interpretation von Aufnahmepegel als Ausdruck. Der stereogekoppelte Spitzenschutz senkt den Pegel lokal mit 5 ms Vorlauf und bis zu 60 ms Erholung. Der Suchlauf verwendet zeitlich aufgeteilte Arbeit im UI-Thread. Die gekürzten Suchfenster an Chunk-Grenzen können leicht andere Filterzustände haben als eine durchgehende Analyse.

## Drei getrennte Arbeitsaufträge

### Claude übernimmt musikalische Form und Gegenprüfung

**Auftrag für die nächste Session.** Vergleiche `partRelations.ts`, `partReturn.ts` und die freie Suche. Entwirf in `src/ts/wave/analogyAlignment.ts` eine monotone Zuordnung zweier Phrasen, die mit Auftakt, Pause, lokaler Tempodrift und Wechselmetrum umgehen kann. Nutze den Taktplan als verfügbaren Hinweis. Bei unklarer Zuordnung muss eine freie, proportionale Abbildung möglich bleiben. Liefere Tests mit bekannten Korrespondenzen, eine Gegenprobe mit unpassenden Paaren und einen kurzen Befund, wo die einfache Lösung gewinnt. Keine Änderungen am Ribbon.

**Abnahme.** Vergleiche den Zeitfehler an markierten Ankern und die Treffer unter den ersten drei Vorschlägen mit der heutigen proportionalen Variante. Halte die Ablehnungsrate fest. Nutze einen getrennten Satz unbekannter Aufnahmen. Konstante Flächen dürfen keine erfundene Präzision erzeugen.

### Gemini übernimmt Klangversuch und Hörvergleich

**Auftrag für die nächste Session.** Erprobe in `src/ts/wave/analogyColour.ts` eine alternative Übertragung der spektralen Veränderung mit feineren Frequenzbändern und getrennten Anschlägen. Verwende dieselben Referenzpaare und denselben Zeitplan wie der Prototyp. Erzeuge mit eigenem Testmaterial vier lautheitsangeglichene Varianten in zufälliger Reihenfolge. Vergleiche unbearbeitetes B, reine Pegelkurve, heutige drei Bänder und Kandidat. Liefere zusätzlich eine Skizze, wie der Nutzer die Unterschiede im vorhandenen Panel erkennen und einstellen kann.

**Abnahme.** Untersuche Transienten, Stereophase, Klicks, Pegelsprünge, Laufzeit und Hörbarkeit bei gleichem Pegel. Die Herkunft der Referenz darf bei stummem B nicht hörbar werden. Keine Demoaufnahmen fremder Werke ins Repository. Hörurteile nur mit tatsächlich durchgeführtem Hörtest dokumentieren.

### Codex übernimmt Integration und Regression

**Auftrag für die nächste Session.** Nach Auswertung der beiden Versuche die gemeinsame Zeitabbildung anbinden, Deskriptoren versionieren, Suche und Analyse bei langen Dateien in abbrechbare Worker verlagern. Cache bei Änderung von A, A′, B, Kanälen oder Einstellungen invalidieren. Bedienung und Undo in Browser und Desktop prüfen. Nur nachgewiesen unterschiedliche Klangwege anbieten. Kein zweites Panel.

**Gemeinsame Schnittstelle für den nächsten Versuch.** Claude liefert pro Zielzeitpunkt normierte Positionen in A und A′ sowie Konfidenz. Gemini liest diese Positionen und liefert stereogekoppelte Bandänderungen in dB. Codex besitzt Auswahl, Rendern, Spitzenschutz und Speicherung. Zuerst auf eigenen Unterbranches arbeiten. Quellmodule und Tests getrennt halten. Bei der Zusammenführung index.html aus dem kombinierten Stand regenerieren.

## Lackmustest und Kontrollen

Lokaler Versuch mit der bereitgestellten 44,1-kHz-Aufnahme von Master of Puppets, Mono. Für A von 106 bis 129 s fand die Dynamiksuche die Zeitpunkte 453,96 s (r ≈ 0,84) und 186,12 s (r ≈ 0,61) vor dem schwächeren Treffer 129,60 s. Die manuellen Refrainanfänge liegen bei 455 und 187 s. Dagegen traf die Suche mit 60–77 s zuerst 346,48 s und mit 88–106 s nur 163,44 s. Das sind offene Fehlerfälle. Keine Zeitmarken oder Titel in den Algorithmus einbauen. Die automatische Suche ist keine validierte Formanalyse.

```sh
npm run typecheck:wave
npm run typecheck
node --test tests/{wave_analogy,wave_structure,wave_structure_transfer,wave_editor_ts_contracts,song_structure,song_key,tonal_map,core_units_synthesis_d1,ts_mod47_forge_state_reducers_parity}.test.cjs
node tools/build.cjs
node tools/build.cjs --check
npm run check:arch
```

**Freigaberegel.** Erst technische Regressionen ausschließen. Danach im Hörvergleich klären, was gegenüber der einfacheren Variante gewonnen wurde. Eine erfolgreiche Analyse allein belegt noch keinen musikalischen Gewinn.

## Pegeltest für die nächste Runde

A = 106–129 s, A′ = 187–210 s, B = 455–477 s der lokalen Monoaufnahme bei 44,1 kHz. Dynamics, Colour und Mix jeweils +100 %. Der ursprüngliche globale Spitzenschutz ergab −8,72 dB RMS gegenüber B. Die lokale Variante ergab +0,79 dB. Das ist eine Pegelmessung und kein Hörurteil. Bei hohem Regelbedarf gezielt auf Pumpen hören und mit lautheitsangepasster Referenz vergleichen.
