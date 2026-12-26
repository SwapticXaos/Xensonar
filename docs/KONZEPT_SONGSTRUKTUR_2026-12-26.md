# Konzept: Songstrukturanalyse, nächste Ausbaustufe

Stand 26.12.2026, Branch `feature/song-structure-ts`, Basis `1084151`. Dieses Papier legt fest, was als Nächstes gebaut wird, in welcher Reihenfolge und woran wir Erfolg messen. Paket 0 ist bis auf die Zeitmarken umgesetzt, Paket 1 bis 5 sind umgesetzt. Die Fassung aus AI Studio (`main`, ea1801e4) ist zusammengeführt: Sie war die alte Analyse in TypeScript mit gleichen Ergebnissen in 48 von 48 Läufen. Übernommen ist daraus `describePartReturn` (`partReturn.ts`). Der Blindtest fiel leicht positiv aus, beweist aber noch nichts.

## Kurzfassung

- **Die Schnitte sitzen, die Wiedererkennung nicht.** In 42 synthetischen Prüfstücken lagen die Hauptgrenzen in 31 Fällen vollständig richtig. In den übrigen 11 fehlten sie, weil Teile zusammengefasst wurden. Die Schnitte selbst waren auch dort gefunden.
- **Kehrt ein Teil verändert zurück, gilt er heute als neuer Teil.** Das betrifft den höher gesetzten letzten Refrain ebenso wie die Strophe mit anderem Schlagzeug.
- **Aus diesem Fehler entsteht oft ein zweiter.** Eine nachgelagerte Regel fasst die vermeintlich neuen Teile zu einem Block zusammen. Aus `ABABCB` wird dann `ABCB`.
- **Vorschlag:** Zwischen „gleich“ und „neu“ kommt eine dritte Aussage hinzu: *Variante von A*, mit Begründung (transponiert, anders besetzt) und Sicherheit. Zusammengefasst wird erst danach und nur bei klarer Lage.
- **Zuerst brauchen wir echte, annotierte Songs.** Alle Zahlen hier stammen von synthetischem Material.

## 1. Was bereits steht

| Baustein | Datei | Aufgabe |
|---|---|---|
| Formanalyse | `src/ts/wave/songStructure.ts` | Grenzen, Buchstaben, mehrteilige Refrains, Rückkehr nach ungeraden Takten |
| Taktkarte | `src/ts/wave/meterMap.ts` | Taktwechsel unabhängig von Formteilen, gemeinsames Raster |
| Tonale Karte | `src/ts/wave/tonalMap.ts` | Zentrum, Dur/Moll, Stimmungsabweichung je Sekunde |
| Ablauf und Merkmale | `src/rooms/00_song_parts.js` | Tempo, Beats, Klang- und Harmoniemerkmale je Takt, Worker |
| Bearbeitung | `src/rooms/00_song_parts_edit.js` | Arbeitskopie, Namen, Farben, Umordnen, Speicherung |
| Prüfstand | `tools/meter_bench/` | Bewertung gegen Zeitmarken, MIDI-Generator |

Die Tonalität hat mit `HANDOFF_TONAL_MAP.md` einen eigenen Arbeitsplan. Dieses Konzept ersetzt ihn nicht. Es nutzt die tonale Karte als Anzeige, nicht als Schnittkriterium: Laut Kommentar in `00_song_parts.js` fielen Tonartwechsel nur in 13–25 % der Fälle auf Teilgrenzen.

## 2. Messung des Ist-Zustands

**Regression.** Neun zugehörige Testdateien, `typecheck:wave`, `build --check` und `check:arch` sind grün. Vollständige Suite und E2E wurden nicht ausgeführt.

**MIDI-Prüfstand** (acht Stücke, TimGM6mb): Gesamtmetrum 16/16, Teile 15/16 über zwei Durchgänge. Im zweiten Durchgang (`seed + 247`) fiel `p7_4_rock` durch, weil die „1“ um zwei Zählzeiten verschoben lag. Das README nannte dort 8/8, hier wurden 7/8 gemessen.

**Nachprüfung `p7_4_rock`:** Zwölf Zufallswerte mit zwei Soundfonts (TimGM6mb, FluidR3) ergaben 19 von 24 richtige Ergebnisse. Das Stück liegt also an der Kippe:
- Zweimal ist die „1“ um zwei Zählzeiten verschoben. In beiden Fällen las die Tempoanalyse doppelt so schnelle Schläge (0,24 statt 0,48 s).
- Zweimal meldet die Analyse „kein klares Metrum“ und nur einen Teil. Nur eines von drei Tempofenstern stützte den gewählten Schlag, verlangt wird die Hälfte.
- Einmal liegt eine Grenze einen Takt zu früh.

**Belastungsprobe.** Form meist `ABABCB` mit je acht Takten, 14 Fälle mit je drei Seeds. „Paar-F1“ misst, wie gut gleiche und verschiedene Abschnitte als solche erkannt werden (1,0 = perfekt).

| Veränderung | Form richtig | Typische Ausgabe | Grenzen-F1 | Paar-F1 |
|---|---|---|---|---|
| keine; 5/4; Rauschen; Tempodrift; Tempowechsel im C-Teil | 15/15 | `ABABCB` | 1,00 | 1,00 |
| Wiederkehr 12 dB leiser | 3/3 | `ABABCB` | 1,00 | 1,00 |
| Refrain mit derselben Harmonie wie die Strophe | 3/3 | `ABABCB` | 1,00 | 1,00 |
| `ABAC` mit 16-taktigen Teilen | 3/3 | `ABAC` | 1,00 | 1,00 |
| **letzter Refrain +1 oder +2 Halbtöne** | **0/6** | `ABABCD` | 1,00 | 0,83 |
| **Wiederkehr mit anderem Schlagzeug, ohne Melodie oder beidem** | **0/9** | `ABCB`, C dreiteilig | meist 0,75 | meist 0,57 |
| **`ABACABA` mit viertaktigen Teilen** | **0/3** | `ABABA` | 0,80 | 0,84 |

In 23 der 42 Läufe erschienen zusätzliche Unterteilungen, die im Material nicht angelegt sind. Welche Teile betroffen waren, wechselte meist mit dem Zufallswert.

### Ursachen

1. **Eine einzige Distanz entscheidet über Identität.** `segment()` mischt Klangfarbe, Harmonie und Anschlagsdichte. Die Harmonie wird mit festen Tonklassen verglichen, eine Transposition zählt also als völlig anderes Material.
2. **Zusammenfassen verstärkt Fehler.** Die Regel „einmaliger Ausflug zwischen zwei gleichen Refrains ist ein Kontrastteil“ setzt richtige Buchstaben voraus. Gegenprobe ohne diese Regel: In den neun umbesetzten Fällen stiegen die Hauptgrenzen auf 1,00 und das Paar-F1 von meist 0,57 auf meist 0,72. Die Buchstaben blieben falsch. Einfach streichen lässt sich die Regel nicht, der Test für den dreiteiligen Mittelteil braucht sie.
3. **Kurze Einzelteile werden verschluckt.** Einmalige Teile unter 10 s gehen im Nachbarn auf. Das ist so gewollt, trifft aber auch echte kurze Bridges.
4. **Unsicherheit geht verloren.** Das Ergebnis enthält nur Buchstaben. Die UI kann ein knappes „neu“ nicht von einem klaren unterscheiden.

### Machbarkeitsprobe Harmonievergleich

Verglichen wurde die zeitliche Folge der Harmonien zweier Abschnitte über alle zwölf Transpositionen und bis zu zwei Takte Versatz, bei bekannten Grenzen. Die Trennschärfe (AUC, 1,0 = perfekt) wurde an 342 Abschnittspaaren bestimmt. „Heutige Merkmale“ ist die mittlere Taktdistanz, eine Näherung der tatsächlichen Entscheidungsfunktion.

| Material | Heutige Merkmale | Harmonie ohne Transposition | Harmonie mit Transposition |
|---|---|---|---|
| letzter Refrain +1 Halbton | 0,94 | 0,53 | **1,00** |
| letzter Refrain +2 Halbtöne | 0,91 | 0,50 | **1,00** |
| Schlagzeug und Melodie geändert | 0,96 | 1,00 | **1,00** |
| Strophe und Refrain mit gleicher Harmonie | **1,00** | 0,98 | 0,98 |
| alle Paare | 0,99 | 0,92 | 1,00 (gerundet) |

Der Ansatz trägt, reicht allein aber nicht: Bei gleicher Harmonie überlappen „gleich“ (Distanz bis 0,032) und „verschieden“ (ab 0,028). Außerdem sind die synthetischen Akkorde ungewöhnlich sauber. Auf Studioaufnahmen ist mit deutlich schlechteren Werten zu rechnen.

**Entscheidend für das Konzept:** „Strophe ohne Schlagzeug-Hats“ und „Refrain über denselben Akkorden“ können dem Signal nach fast dieselbe Veränderung sein. Einmal heißt die richtige Antwort „gleicher Teil“, einmal „anderer Teil“. Kein Schwellwert löst das. Die Analyse muss die Beziehung benennen und die Entscheidung dem Nutzer leicht machen.

## 3. Zielbild

Die Analyse arbeitet in vier getrennten Schritten:

1. **Grenzen finden.** Bleibt wie heute.
2. **Beziehungen messen.** Für jedes Abschnittspaar getrennt: Harmoniefolge mit bester Transposition, Klangfarbe, Rhythmus, Länge.
3. **Identität entscheiden.** *Gleich*, *Variante* oder *neu*, jeweils mit Begründung und Sicherheit.
4. **Hierarchie bilden.** Mehrteilige Refrains und Kontrastteile erst jetzt zusammenfassen. Eine Variante von A zählt dabei als A und verhindert so das Verschlucken.

### Datenvertrag

`label` behält Bedeutung und Format, damit Farben, Namen, Multitrack-Übergabe und gespeicherte Projekte weiter funktionieren. Neu ist ein optionales Feld je Teil:

```ts
relation?: {
  to: number;                           // Kennung (id) des Bezugsteils
  kind: 'same' | 'variant';
  transpose: number;                    // Halbtöne, -5 … +6
  changed: ('timbre' | 'rhythm' | 'harmony' | 'length')[];
  confidence: 'clear' | 'likely' | 'open';
}
```

- Eine Variante erhält den Buchstaben ihres Bezugsteils. Der Unterschied steht nur in `relation`.
- Fehlt das Feld (Altprojekt), verhält sich alles wie bisher.
- Die Arbeitskopie speichert heute eine feste Feldliste, ebenso Umordnen und Multitrack-Übergabe. `relation` muss dort bewusst übernommen oder verworfen werden. Nach dem Umordnen stimmt `to` sonst nicht mehr.

### Darstellung

Ein Strich hinter dem Kürzel kennzeichnet Varianten, der Tooltip nennt den Grund: `B3′ · wie B1, +2 Halbtöne`. Bei Sicherheit `open` bietet das Kontextmenü beide Lesarten an: „gleicher Teil“ oder „eigener Teil“. Nutzerkorrekturen haben immer Vorrang vor einer Neuanalyse.

## 4. Arbeitspakete

Jedes Paket ist einzeln lieferbar und wird vor dem nächsten abgenommen.

### Paket 0: Messgrundlage
- `main` übernehmen (ein Commit voraus, ein Probe-Merge war konfliktfrei) und `index.html` neu bauen.
- Die Belastungsprobe aus Abschnitt 2 als `tools/meter_bench/stress.cjs` einchecken, Paar-F1 in `form_score.cjs` ergänzen.
- Zeitmarken für 10–15 eigene Songs im vorhandenen JSON-Format anlegen, Audio bleibt lokal. Vor jeder Abstimmung nach Songs trennen: etwa zwei Drittel Entwicklung, ein Drittel Blindtest.
- Das 7/8-Ergebnis bei `p7_4_rock` klären. Erledigt, siehe Abschnitt 2.

*Abnahme:* Ein Befehl liefert Grenzen-F1, Paar-F1 und Formtreffer für alle Bestände. Ist-Werte sind festgehalten.

### Paket 1: Beziehungen messen
- Neue reine Factory `src/ts/wave/partRelations.ts`, eingebunden wie `tonalMap.ts` und ohne äußere Laufzeitabhängigkeiten, weil der Worker sie serialisiert.
- Harmoniefolge je Takt mit einer gemeinsamen Transposition pro Abschnittspaar. Nicht pro Takt, sonst wird fast alles ähnlich.
- Ergebnis zunächst nur im Debug-Ausgang, sichtbares Verhalten unverändert.

*Abnahme:* Trennschärfe auf den Entwicklungssongs besser als die heutige Distanz. Teileausgabe identisch mit vorher. Bringt das Paket auf echten Aufnahmen keinen Gewinn, endet der Ansatz hier.

**Stand 26.12.2026:** umgesetzt in `partRelations.ts`, sichtbar nur mit `debug`. Die Ausgabe blieb auf 30 Prüfstücken bitgleich. Gemessen mit `relations.cjs` gegen die echte Entscheidungsfunktion, nicht mehr gegen die Näherung aus Abschnitt 2:

| Bestand | Heute | Harmonie ohne Transposition | Harmonie mit Transposition | Klangfarbe |
|---|---|---|---|---|
| Belastungsprobe | 0,97 | 0,93 | **1,00** | 0,97 |
| veränderte Wiederkehr, TimGM6mb | 0,94 | 0,82 | 0,93 | **0,97** |
| dieselben Stücke, anderer Zufall, FluidR3 | 0,89 | 0,83 | **0,99** | 0,98 |

Die Transposition wurde in allen 218 Wiederholungspaaren richtig bestimmt, einschließlich der unveränderten.

Lehren für Paket 2:
- **Die heutige Distanz ordnet transponierte Refrains richtig ein, liegt aber über ihrer Schwelle.** In der Belastungsprobe trennt sie dort mit 1,00 und vergibt trotzdem einen neuen Buchstaben. Am schwächsten ist sie bei neuer Besetzung (0,56 bis 0,89 je Stück).
- **Derselbe Akkordkreis, versetzt begonnen, ist oft der Unterschied zwischen Strophe und Refrain** (vi–IV–I–V gegen I–V–vi–IV). Mit freiem Versatz hielt der Vergleich beide für gleich. Erlaubt ist deshalb nur noch ein Takt statt der geplanten zwei.
- **Harmonie braucht eine zweite Stimme, und auch die reicht nicht immer.** Dasselbe Akkordmuster in anderer Tonart kommt auf 0,13 bis 0,28, echte Wiederkehr mit neuer Besetzung auf bis zu 0,37. Die Klangfarbe überlappt ebenfalls: Fallen ab 1,62, echte Wiederkehr bis 1,67. Transponierte Treffer mit deutlich anderem Klang gehören deshalb als `open` markiert und dem Nutzer vorgelegt.
- **Rhythmus taugt nur als Begründung,** nicht zur Entscheidung (AUC 0,70 bis 0,95).

**Erster Blick auf echte Aufnahmen (26.12.2026).** Zehn eigene Stücke des Nutzers, ohne Zeitmarken. Drei wurden vor jeder Auswertung per Dateihash als Blindtest zurückgelegt und bisher nicht analysiert. Die übrigen sieben liefen durch XenSonar und eine unabhängige librosa-Auswertung (CQT-Chroma, Wiederholungssuche über alle Transpositionen). Letztere ist eine zweite Meinung, keine Wahrheit.

- **Transponierte Wiederkehr kommt vor.** Drei Passagen in zwei Songs kehren drei Halbtöne tiefer wieder (Ähnlichkeit 0,48 bis 0,69, Zufallsniveau p99 0,33 bis 0,41). XenSonar vergibt dort jeweils einen anderen Buchstaben.
- **Zwei weitere Fehlerarten sind hier wahrscheinlich häufiger:** benachbarte Abschnitte mit gleicher Harmonie bekommen neue Buchstaben, und harmonisch verschiedene Abschnitte mit ähnlichem Klang bekommen denselben.
- **Das Harmoniemaß aus Paket 1 stimmt mit der Gegenanalyse nur mäßig überein** (Rangkorrelation −0,64 über 427 Paare bei vergleichbarem Raster, −0,53 bei freiem Versatz). Die Laborwerte oben sind auf Studiomaterial nicht übertragbar.
- **Vergleiche entlang erkannter Abschnitte greifen zu kurz.** Sind zwei Wiederholungen unterschiedlich geschnitten, reicht ein Takt Versatz nicht. Paket 2 sollte zusätzlich lange Wiederholungen in der ganzen Taktmatrix suchen und erst danach den Abschnitten zuordnen.

Ein Hörtest mit 18 Paaren liefert das Urteil des Nutzers. Die Paare sind bewusst aus Streitfällen gewählt, dazu vier Kontrollen. Sie eignen sich zum Abstimmen, nicht als Fehlerquote. Die Abnahme von Paket 1 steht bis dahin aus.

### Paket 2: Identität und Hierarchie
- Dreiwertige Entscheidung einführen, danach erst zusammenfassen.
- Kontrastteil-Regel nur anwenden, wenn kein enthaltener Abschnitt Variante eines bekannten Teils ist.
- Kurze Einzelteile behalten, wenn beide Grenzen stark sind.

*Abnahme:*
- Transponierte Wiederkehr 6/6, umbesetzte Wiederkehr mindestens 7/9.
- Alle heute richtigen Fälle bleiben richtig, einschließlich „gleiche Harmonie“ 3/3.
- Bestehende Tests bleiben unverändert grün.
- Blindtest: Paar-F1 steigt, Grenzen-F1 sinkt um höchstens 0,02.

**Stand 26.12.2026:** umgesetzt, Blindtest ausgewertet.

Der Hörtest brachte drei klare Regeln und eine Korrektur:

| Konstellation | Urteil des Nutzers | Umsetzung |
|---|---|---|
| gleiche Harmonie, gleiche Tonart, anderer Klang | 5 von 5 zusammengehörig | Variante |
| ähnlicher Klang, andere Harmonie | 3 von 5 zusammengehörig | Variante mit `open`. Weicht auch die Klangfarbe ab: neuer Teil |
| drei Halbtöne tiefer, Harmonieabstand ab 0,34 | **0 von 3 zusammengehörig** | neuer Teil |

Die Funde „drei Halbtöne tiefer“ aus Paket 1 sind also keine Wiederkehr im Sinn des Nutzers. Eine Transposition zählt jetzt nur bei fast exakter Übereinstimmung und bewegten Akkorden. Ein echtes Positivbeispiel fehlt im Material.

| Messung | Vorher | Nachher |
|---|---|---|
| Hörtest, 18 Paare (zum Abstimmen benutzt) | 8 | 13 |
| Belastungsprobe, ursprüngliche 14 Fälle | 24/42 | 28/42 |
| transponierter Refrain mit Akkordfolge | nicht gemessen | 6/6 |
| umbesetzte Wiederkehr | 0/9 | 4/9 |
| MIDI mit veränderter Wiederkehr, erster Bestand | 3/6 | 4/6 |

Nicht erreicht: umbesetzte Wiederkehr 7/9 (mehr würde Strophe und Refrain über denselben Akkorden verschmelzen) und transponierte Einzelakkorde (0/6, bewusst). Kurze Einzelteile werden weiter verschluckt. Die Suche nach langen Wiederholungen in der ganzen Taktmatrix ist nicht gebaut: Ihre transponierten Zusatzfunde hat der Hörtest nicht bestätigt.

**Blindtest (12 Paare aus zwei zurückgelegten Songs, zufällig gezogen, überwiegend Streitfälle zwischen alt und neu):** alt 6 von 12, neu 8 von 12. In den acht Streitfällen lag die neue Version fünfmal richtig, die alte dreimal. Das zeigt in die richtige Richtung, ist bei dieser Menge aber nicht vom Zufall zu unterscheiden. Die ursprüngliche Abnahme (Paar-F1 und Grenzen-F1 im Blindtest) ist ohne vollständige Zeitmarken nicht prüfbar.

- Alle drei neuen Fehler gehen in dieselbe Richtung: Die neue Version fasst zu viel zusammen. In allen dreien gilt das direkt verglichene Paar als nicht verwandt und bekommt den gemeinsamen Buchstaben erst über andere Mitglieder der Gruppe. Dort ist anzusetzen, aber mit neuem Material. Diese zwölf Paare sind als Blindtest verbraucht.
- Der dritte zurückgelegte Song hat laut Analyse kein klares Metrum und zeigt deshalb gar keine Teile (Paket 5).
- **Keine weiteren Hörtests mit dem Nutzer.** Künftige Prüfungen brauchen Musik mit veröffentlichten Strukturangaben, etwa aus dem SALAMI-Datensatz.

### Paket 3: Anzeige und Bearbeitung
- Kennzeichnung, Tooltip und Auswahl der Lesart in `02_lab_meter_and_parts.js`.
- `relation` durch Speichern, Undo, Umordnen, Duplizieren und Multitrack-Übergabe führen.

*Abnahme:* E2E für Import, Korrektur, Neuladen und Umordnen in Chromium. Firefox und Desktop von Hand. Altprojekte öffnen unverändert.

**Stand 26.12.2026:** umgesetzt. In der Leiste steht `B2′`, bei unsicheren Funden zusätzlich ein `?`. Tooltip und Kontextmenü nennen Bezugsteil und Grund. Das Menü bietet drei Lesarten: eigener Teil, Variante behalten, gleicher Teil.

- `relation.to` ist die feste Kennung (`id`) des Bezugsteils, nicht mehr sein Index. Der Bezug übersteht damit Verschieben, Teilen, Umordnen, Duplizieren, Undo und Neuladen. Wird der Bezugsteil gelöscht oder umbenannt, entfällt der Strich.
- `tag` bleibt ohne Strich, weil Farben und Titel gesendeter Karten daran hängen.
- Ins Multitrack reist nur das Zeichen (`B2′`, `B2′?`), nicht der Grund.
- Früher gespeicherte Analysen haben keine Beziehungen. Der Strich erscheint dort erst nach einer neuen Analyse (↻), bei einer Arbeitskopie erst nach dem Zurücksetzen.
- Geprüft in Chromium mit `tests/e2e/song_part_variants.cjs`. Firefox und Desktop sind nicht geprüft.

### Paket 4: Unterteilungen beruhigen
- Untergrenzen nur ausgeben, wenn sie in den Wiederholungen desselben Teils an ähnlicher Stelle auftreten oder für sich allein deutlich sind.

*Abnahme:* Höchstens 5 der 42 Läufe mit überzähligen Schnitten (heute 23). Bekannte Untergrenzen in `song_structure.test.cjs` bleiben erhalten.

**Stand 26.12.2026:** umgesetzt. Ziel um zwei Läufe verfehlt.

- Ein Schnitt zwischen zwei Hälften, die die Analyse selbst für dasselbe hält, entfällt. Er bleibt nur, wenn eine Wiederkehr desselben Teils am selben Takt geschnitten ist oder die Hälften deutlich verschieden sind (Abstand ab 1).
- Eine Wiederkehr des ersten Teils beginnt dort, wo auch der erste Teil begann, wenn die Takte dann eindeutig besser übereinander passen (höchstens ein Takt Verschiebung). Als Anker dient nur der Songanfang, und nur wenn das Taktraster dort beginnt: Andere Originale können selbst falsch geschnitten sein und zögen die Wiederkehr mit.

| Messung | Vorher | Nachher |
|---|---|---|
| Läufe mit überzähligen Schnitten, ursprüngliche 14 Fälle (42 Läufe) | 23 | 7 |
| dasselbe mit allen 16 Fällen (48 Läufe) | 26 | 10 |
| `p7_4_rock`, 24 Varianten | 22 | 24 |
| Innenschnitte in sieben echten Songs | 59 | 45 |

Die sieben verbliebenen Läufe zeigen alle denselben Schnitt: Der letzte Refrain von Durchgang 2 weicht in den drei Schlusstakten ab. Bei den drei weiteren liegt eine Hauptgrenze daneben, kein Innenschnitt. Eine Schwelle nur für diesen einen Zufallswert wäre Überanpassung. Ob die verbliebenen Innenschnitte der echten Songs musikalisch stimmen, ist nicht geprüft.

### Paket 5: Schlagebene stabilisieren
- Tempofenster, die sich nur um den Faktor zwei unterscheiden, gemeinsam zählen lassen statt gegeneinander. Danach erst die Schlagebene wählen.

*Abnahme:* `p7_4_rock` mindestens 23 von 24. Drones und Effekte bleiben ohne Metrum, die übrigen MIDI-Stücke unverändert. Das Paket hängt nicht von den anderen ab und kann vorgezogen werden.

**Stand 26.12.2026:** umgesetzt, vor Paket 4. Ziel um ein Stück verfehlt.

- Fenster, die denselben Puls einfach oder doppelt so schnell lesen, zählen gemeinsam. Danach wird jede Ebene an allen diesen Fenstern gemessen.
- Die vorhandene Sicherung für die „1“ (`structure.phase`) gilt jetzt auch, wenn der schnelle Puls erst zur Zählzeit zusammengefasst wird.
- Zweite Runde, nur wenn die erste kein Metrum findet und der Song mindestens 128 s lang ist: bis zu 24 Fenster über den ganzen Song. Derselbe Puls muss auf 1 % genau in mindestens 40 % der Fenster wiederkehren, und die Hälfte der Fenster muss überhaupt pulsieren. Die Leiste nennt so gefundene Metren „weak pulse, meter uncertain“.

| Messung | Vorher | Nachher |
|---|---|---|
| `p7_4_rock`, 24 Varianten | 19 | 22 |
| MIDI-Bestände, Teile richtig (8 + 8 Stücke) | 15 | 16 |
| MIDI mit veränderter Wiederkehr, Metrum richtig (6 + 6 Stücke) | 9 | 11 |
| 72 künstliche Klänge ohne Metrum von 200 s, fälschlich erkannt | 10 | 10 |
| echte Songs mit Metrum | 9 von 10 | 10 von 10 |

Die beiden restlichen Fehler bei `p7_4_rock` sind Teilgrenzen, die einen Takt zu früh liegen, kein Pulsfehler. Sie sind mit Paket 4 behoben. Beim zehnten Song stimmt der Puls mit librosa überein (104 zu 103 BPM), die Taktlänge ist aber offen: Sechs und acht Zählzeiten liegen gleichauf. Unregelmäßige Anschläge und sprachähnliche Silben erhalten weiterhin manchmal ein Metrum. Das war schon vorher so.

### Nicht Teil dieser Ausbaustufe
Benennung als Strophe oder Refrain, Stimmentrennung, neuronale Modelle (Offline-Betrieb, Dateigröße) und die Punkte aus dem Tonal-Handoff.

## 5. Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Größenbudget: `index.html` hat auf diesem Branch nur 11,6 KB Luft bis 11 150 000 Byte | Zuerst `main` übernehmen: Im Probe-Merge ist die Datei rund 174 KB kleiner als das Budget. Nach dem Neubau nachmessen und je Paket prüfen |
| Songs mit einer Akkordfolge in allen Teilen werden zu einem Buchstaben | Harmonie allein führt nie zu „gleich“. Eigener Pflichttest |
| Zufällig ähnliche Folgen nach Transposition, etwa zwei Akkorde im Wechsel | Transponierte Treffer verlangen mehr Belege als nicht transponierte |
| Überanpassung an synthetische Stücke | Blindtest nur zur Abnahme verwenden, nicht zum Abstimmen |
| Längere Rechenzeit | Vergleich je Abschnittspaar statt je Taktpaar. Grenze: höchstens 20 % mehr als heute |

## 6. Entscheidungen

**Entschieden am 26.12.2026:** Ein transponierter oder umbesetzter Teil behält seinen Buchstaben und wird als Variante mit Strich geführt (B′). Das entspricht dem Zweck der Buchstaben („was kehrt zurück“).

Offen:

1. **Welche Songs dienen als Referenz?** Empfehlung: eigene Stücke, darunter mindestens drei mit Tonartwechsel, drei mit deutlich umbesetzter Wiederkehr und drei mit ungeraden Takten.
2. **Wie fein soll die erste Ansicht sein?** Empfehlung: wenige Hauptteile wie heute, Feinschnitte erst innerhalb der Teile.

Paket 0 kann beginnen. Nur die Zeitmarken warten auf die Songauswahl.

## Anhang: Versuchsaufbau

Material aus `tests/helpers/meter_synth.cjs`, 120 BPM, 4/4 und acht Takte je Teil, sofern nicht anders genannt. Stimmen A, B und C wie in `tests/song_structure.test.cjs`. Seed je Abschnitt: `100 × Durchgang + Index`, Durchgänge 1 bis 3. Jeder Abschnitt wird einzeln normalisiert, bevor Pegeländerungen greifen.

| Fall | Änderung |
|---|---|
| Transposition | letztes B: Bass, Akkord und Melodie um 1 bzw. 2 Halbtöne höher |
| Leise Wiederkehr | zweites A mit Faktor 0,25 |
| Umbesetzung | zweites A und zweites B: Hats umgeschaltet, Melodie entfernt oder beides |
| Gleiche Harmonie | B übernimmt Bass und Akkord von A, ohne Hats, Melodie bei 660 Hz |
| Rauschen | gleichverteilt, Amplitude 0,03 |
| Drift, Tempowechsel | 0,6 % schneller je Teil; C-Teil mit 96 BPM |
| Fünfertakt | fünf Zählzeiten bei 150 BPM |

Ausführen: `node tools/meter_bench/stress.cjs`. Grenzen gelten bei höchstens 0,5 s Abweichung als getroffen. Paar-F1 vergleicht alle Paare von 0,5-s-Fenstern auf gleiche oder verschiedene Buchstaben.
