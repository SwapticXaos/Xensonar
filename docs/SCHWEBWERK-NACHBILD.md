# Schwebwerk: Verdrängung, Wellenzug, Nachbild, Anker und Langzeitrelief

Grundlage ist der gemeinsame Stand `ef5f0332` (Codex, „Wechsellicht“), zusammengeführt mit `main` bei `0fd91d98`. Anlass ist die Review von Gemini Neon mit vier Vorschlägen (A–D). Alle vier wurden zuerst am Code und durch Messung geprüft. Was davon blieb, ist eingebaut. Alles ist bisher gemessen, nichts mit Ohren beurteilt.

## Spielen

1. **Keyboard → Afterimage**, **Wave Starter → Silent Bow**, Hold-Pulse aus, Timbre Gradient mit ansteigender X-Kurve an. Eine Taste halten, mit der Maus weit rechts auf einem Teilton etwa eine Sekunde bleiben, loslassen. Der ausgesparte Teilton tritt danach hervor und verklingt in gut einer Sekunde.
2. **Overtone Ripple** an derselben Stelle: kurze Berührungen laufen als Welle durch die Obertöne nach oben und unten.
3. **Gahjer Memory** auf dem Keyboard: eine Weile um wenige Töne kreisen, eine halbe Minute warten, einen anderen Ton spielen. Die rosa Bänder in der Landschaft zeigen, was sich eingetragen hat.
4. **Stays put → Longest held** bei jedem Klang mit *Speed* über null: Einen Ton in der Mitte halten und darunter einen Bass spielen. Der Bass stimmt sich auf den Halteton.

Die Striche rechts in jeder Zeile zeigen jetzt die tatsächliche Pegeländerung je Teilton: nach oben angehoben, nach unten abgesenkt, voller Ausschlag bei 12 dB. Vorher zeigten sie nur den Kontakt. Gefärbt ist, was gerade Kontakt hat.

## Die Vorschläge und was die Prüfung ergab

| Vorschlag | Befund | Umsetzung |
| --- | --- | --- |
| **A. Verdrängung statt EQ-Kerbe** | Beim Aussparen ist es ein eigener Vorgang: Bei einem 165-Hz-Ton mit Kerbe am dritten Teilton steigen der zweite um 2,1 und der vierte um 1,6 dB, die übrigen bleiben. Ein bloßer Pegelausgleich höbe alle um höchstens 0,6 dB. Das ist ein kleiner Effekt. Beim Hervorheben ändert sich fast nichts, weil Wechsellicht dort die Nachbarn schon absenkt. | *Displace*. Erhalten bleibt die **gehörte** Stärke (A-bewertete Leistung), nicht die rohe Energie. Sonst würde ein ausgesparter Grundton im empfindlichen Bereich des Ohrs zu laut wieder auftauchen. |
| **A. Wanderwelle als kurze Verstimmung** | Verworfen in dieser Form. Kurze kleine Verstimmungen einzelner Teiltöne sind in einem Einzelton im Wesentlichen eine Phasenverschiebung. Zugleich würden sie den Hörkanälen den Bezug nehmen: Jeder misst Schwebungen gegen seinen eigenen Teilton, und die Stimme liefe der eigenen Verstimmung nach. | *Ripple*: dieselbe Welle, aber im **Pegel**. Gedämpfte Wellengleichung auf zwölf Teiltönen mit freien Enden, 30 Teiltöne pro Sekunde. |
| **B. Anker aus Haltedauer und Kontaktzahl** | Das Problem ist echt: Tritt unter einen Halteton (330 Hz) ein um 18 ct verstimmter Bass, wandert bisher der Halteton um 18 ct. Eine gleitende „Trägheit“ aus Zeit und Kontakten wäre aber beim Spielen nicht vorherzusehen, und die Kontakte existieren nur bei eingeschaltetem *Imprint*. | *Stays put*: **Lowest note** (wie bisher) oder **Longest held**. Eine Regel, die man beim Spielen im Kopf behalten kann. |
| **C. Zweites, langsames Relief mit Neuheit als Schreibtor** | Das vorgeschlagene Tor funktioniert so nicht. `familiar` gehört zu einer einzelnen Stimme und beginnt mit jedem Ton bei null: Die 40. Wiederholung derselben Kreuzung zählt mit 0,941 genau so viel wie die erste. In den Gahjer-Klängen steht *Imprint* auf null, dort würde nie etwas geschrieben. Musikalisch ist die Richtung fraglich: Ein Verspieler wäre das überraschendste Ereignis und brennte sich am stärksten ein. | *Memory*: Die Neuheit misst sich am Relief selbst. Jeder Ton füllt nur auf, was an seiner Stelle noch fehlt. Wiederholung festigt, ein Streifton (0,1 s) hinterlässt etwa 0,06 von 1. Verblassen mit 150 s Zeitkonstante. |
| **D. Nachbild aus `familiar − contact`** | Idee gut, Formel falsch. `contact` ist bereits um die Gewöhnung gemindert, deshalb meldet die Differenz **mitten im Dauerkontakt** 0,53 „fehlt“. Verglichen werden muss mit dem rohen Treffer. Den fehlenden Teilton einfach wieder anzuheben, wäre beim Hervorheben außerdem nur ein längeres *Trace*. | *Afterimage*: das **Gegenteil** des Kontakts. Eine Lücke singt nach (+5,6 dB nach 1,5 s Kontakt), ein angehobener Teilton sinkt ein (−4,1 dB). 0,1 s Kontakt hinterlassen 0,1 dB. |

Kleinere Korrekturen an der Review: Der Regelblock hat 32 Samples, nicht 64. Die Behauptung „CPU unter 1 %“ für das Ganze stimmt nicht, denn 20 Stimmen brauchen auf diesem Rechner rund 13–14 % eines Kerns. Die Neuerungen selbst liegen unter der Messstreuung (141 ms ohne, 131 ms mit, je Sekunde Klang).

## Bezug zur Hörforschung

Zum Nachbild gibt es ein bekanntes Gegenstück im Hören: Nach Rauschen mit einer spektralen Lücke hören etwa die Hälfte der Menschen kurz einen schwachen Ton in der Lücke, den [Zwicker-Ton](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12411427/). Verwandt ist, dass ein Teilton, der aus einem Klang verschwindet und wiederkehrt, [einzeln hervortritt](https://mcdermottlab.mit.edu/mcusi/bass/HartmannGoupell2006.pdf). Das war der Anlass, das Nachbild gegensinnig zu bauen. Es ist kein Modell dieser Vorgänge. Praktisch heißt es auch: Schon das bloße Schließen einer Lücke kann auffallen, und ein Teil der Wirkung entsteht womöglich ohne *Afterimage*. Nur der Blindvergleich klärt, wie viel der Regler beiträgt.

„Muskulärer Hydrostat“ und „Vertikallappen“ waren Anregungen, keine Nachbildungen. Sie stehen deshalb weder in der Oberfläche noch im Code.

## Was berechnet wird

- Alles läuft im Regelblock über zwölf Teiltöne. Mit allen neuen Reglern auf null ist die Ausgabe für alle bisherigen Werksklänge **bitgleich** mit dem Stand davor.
- **Relief** je Teilton = *Imprint* × (Kontakt − *Afterimage* × fehlende Erwartung). Positiv tritt hervor, negativ tritt zurück.
- **Verdrängung**: Was ein Teilton abgibt, geht je zur Hälfte nach oben und unten, läuft an geschlossenen Teiltönen vorbei und bleibt am nächsten offenen. Der Rest an den Enden verteilt sich auf alle. Kein Teilton steigt über 11 dB.
- **Welle**: `RUN · dt` liegt unter 0,03, die Grenze der Stabilität bei 1. Laufzeiten bei 44,1, 48 und 96 kHz stimmen auf 3 ms überein.
- **Nachbild** und Welle wirken nur auf Teiltöne einer klingenden Stimme. Sie erzeugen keine Stimmen und enden mit der Note.
- **Memory** hat keine Zeitachse. Es ist ein zweiter Grund neben den Rasterlinien, gelegt durch das Spiel, gemeinsam für alle Hände. Es verschwindet beim Ausschalten und wird nicht gespeichert.

## Prüfen

```sh
node --test tests/schwebwerk_afterimage.test.cjs tests/schwebwerk_gradient.test.cjs
node research/schwebwerk/afterimage.cjs /tmp/schwebwerk-ab
```

Das zweite Kommando schreibt sechs Fassungen derselben Phrase, im RMS abgeglichen: *dry*, *carve*, *carve, long trace*, *+ displace*, *+ ripple*, *+ afterimage*. Einmal hintereinander (je 9 s) und einmal als `blind_1` bis `blind_6` in gemischter Reihenfolge mit getrenntem Schlüssel. Die Fassung mit langem *Trace* ist die eigentliche Gegenprobe: Wer sie nicht vom Nachbild unterscheiden kann, braucht den Regler nicht. Gleicher RMS bedeutet nicht gleiche empfundene Lautheit.

## Timbre Gradient

Der Timbre Gradient des Live-Raums griff bei Schwebwerk nicht: Das Keyboard bekam den X-Wert gar nicht, und beim Wave Starter änderte er nur Schwebungstempo und Relief, nicht die Klangfarbe. Jetzt nutzt Schwebwerk dieselben zwei Pole wie die übrigen Stimmen, mit allen Formen des Menüs:

- **Sitar (wire)**: flacher Obertonabfall mit einem Gipfel, der nach dem Anschlag durch die Obertöne nach unten läuft.
- **Psy (shine)**: zwei Vokalresonanzen auf festen Tonhöhen, die sich nach dem Anschlag öffnen. Bei tiefen Tönen rücken sie so weit herunter, dass sie noch auf Teiltöne treffen.

Er gilt für Wave Starter und Keyboard und wirkt je Stimme: Offene Töne folgen dem Zeiger, losgelassene behalten ihre Farbe. Die gehörte Stärke (A-bewertet) bleibt über das ganze Feld die des Tons ohne Gradient, gemessen auf 1,5 dB genau bei 110, 330 und 880 Hz. Ausgeschaltet ist die Ausgabe aller 16 Werksklänge **bitgleich** mit vorher. Partikel haben im Live-Raum keinen Timbre Gradient, und *Silent Bow* hat keine eigene Farbe, dort steuert X weiter die Breite. Beurteilt nach Messung, nicht nach Gehör.

## Desktop und Snap

Alle Pakete enthalten dieselbe `index.html`. Linux-Desktop und Snap spielen über Chromiums Web Audio, Windows und macOS ab Werk über die Web-Ansicht des Systems. Der Selbsttest der Pakete lädt deshalb den Klang *Afterimage* aus der eingebauten Oberfläche und spielt ihn. Unter Linux und im Snap ist das Bedingung für die Veröffentlichung, unter Windows und macOS steht der Pegel im Bericht des Laufs. Die optionale native Klang-Engine hat kein eigenes C++-Gegenstück für Schwebwerk und führt es, wo JavaScriptCore vorhanden ist, als Skript aus. Das ist nicht gemessen.

## Grenzen

- *Displace* ist der schwächste der neuen Regler. Fällt er im Blindvergleich durch, sollte er wieder verschwinden.
- Löst sich ein gehaltener Anker, kehrt der nächste zu seinem gespielten Ton zurück und die übrigen folgen. Das ist hörbar und beabsichtigt, damit der Akkord nicht vom Raster wegdriftet.
- Mit gestreckten Spektren zählen Nachbarn in der Reihenfolge des Materials, nicht nach Tonabstand.
- Ein Unterschied zwischen Eigen- und Fremdklang (Geminis „Self-Signatur“) ist nicht gebaut. *Listens to → Others* trennt das bereits nach Händen.
