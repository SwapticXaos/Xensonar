# Extract Structure

In der Wave-Leiste links neben den beiden DNA-Werkzeugen **Extract Structure**
öffnen. Die Vorlage markieren und **Capture** wählen. Dann die Zielphrase
mit der lila Maske auswählen. Capture behält die Vorlage auch bei weiterem
Kopieren. Zum Einstieg eignen sich vier Takte Drums und vier Takte Bass.

**Fine → Legato** bestimmt, wie eng die Schnitte dem Raster folgen.
Bei 80 % verbinden sich gehaltene Töne über mehrere Schritte. Anschläge,
Pausen und Tonwechsel beginnen neue Phrasen. Die Karte verbindet die
entsprechenden Balken. Für mehr einzelne Impulse den Regler senken.
Bei 0 % startet jeder aktive Schritt neu. Der Regler wirkt in Slices
und Hybrid. Fracture setzt auch bei hohem Legato gezielt Wiederholungen
vor Pausen und Taktwechseln.

## Welcher Weg passt zur Aufnahme?

| Verarbeitung | Arbeitsweise | Typischer Einsatz |
|---|---|---|
| Slices | Spielt vorhandene Ausschnitte in ihrer eigenen Tonhöhe ab. | Eine neue Figur aus den Tönen des Ziels bauen. |
| Spectral | Analysiert die Vorlage in kurzen Zeitfenstern ohne festes Taktraster. | Einem gehaltenen Klang eine neue Melodie oder Textur geben. |
| Hybrid | Ordnet zuerst die Ausschnitte an und formt dann das Ergebnis spektral. | Zwischen Originaltönen und neu gebildeten Klängen wechseln. |

**Swap A ↔ B** vertauscht die Rollen. Das Klangmaterial kommt dann aus der
Kopie. Das Ergebnis wird weiter in die Markierung geschrieben. Ohne Swap
verwendet Slices ausschließlich Samples des Ziels. Im spektralen Cross-Breed
können Anschläge und Klanganteile der Vorlage selbst hörbar werden.

## Raster der Zielauswahl

**Auto · Snap** folgt der Maske im Wave Editor. Bei BeatSnap mit vorhandener
Analyse übernimmt die Karte die erkannten Takt- und Beatzeiten einschließlich
Temposchwankungen. Bei Takt- oder Count-Snap gilt das Taktometer. **Taktometer**
lässt sich auch direkt wählen. Bei ausgeschaltetem Snap oder mit **Free** bleibt
die Auswahl ein zusammenhängender Bereich mit zeitbasierten Analyseschritten.

Drei Takte und zwei Counts im 4/4-Takt ergeben drei volle Bereiche und einen
halb so breiten Schluss mit der Beschriftung **2 ct**. **Auto · counts** ergibt
hier bei ausreichender Audiolänge 56 Schritte. Bei kurzen Passagen sinkt die
Auflösung. Für ein bewusst anderes Metrum lassen sich 1 bis 64 gleich lange
Takte und eine eigene Schrittzahl pro Takt einstellen.

## Ein Beispiel mit vier Takten

1. Einen Drumloop kopieren und eine Basslinie markieren. **Hybrid**, **Auto · Snap**
   und **16 steps/bar** wählen. Das ergibt Sechzehntel im Viervierteltakt.
   Für Triolen eignen sich 12 Schritte.
2. **Groove** als Hauptmuster wählen und **Transient Shatter** als Spektraleffekt.
3. Unter **Arrange individual bars** die Spektraltiefe für Takt 1 und 2
   auf 0 % setzen. Für Takt 3 **Mosaic** mit 25 % einstellen und im letzten
   Takt **Fracture** mit 100 % verwenden. **Depth** übernimmt den globalen
   Wert **Spectral depth**.
4. Über **Preview** hören und mit **Before** synchron zur Zielphrase
   zurückschalten. **Level-match A/B** gleicht nur beim Abhören den
   Effektivwert an. **Difference** spielt die Änderung gegenüber der Auswahl.
5. Die Balkenhöhe folgt den Akzenten. Dieselbe Farbe bezeichnet denselben
   Ausschnitt. Unterteilungen zeigen Wiederholungen, weiße Unterstreichungen
   einen rückwärts gestarteten Schritt. **New variation** probiert andere
   Zuordnungen. Dieselbe Nummer liefert bei identischen Einstellungen und
   gleichem Audiomaterial dasselbe Ergebnis.
6. **Apply** übernimmt die Fassung als einen Undo-Schritt. Offene Effekte
   vorher anwenden oder entfernen. Die endgültige Mischung mit dem
   ursprünglichen Ziel regelt **Mix**.

## Arrangement

- **Groove** folgt der Reihenfolge des Ziels. Bei Lücken greift es auf nahe
  aktive Ausschnitte zurück. Pausen der Vorlage bleiben frei.
- **Mosaic** vergleicht Akzent, Anschlag, relative Tonhöhe und Helligkeit.
  Ähnliche Gesten rufen denselben Zielausschnitt erneut auf.
- **Contour** sucht vorhandene Zielnoten anhand der relativen Tonhöhe der
  Vorlage. Am besten mit einstimmigen, klar getrennten Noten. Bei unsicherer
  Tonhöhenerkennung helfen die übrigen Klangmerkmale.
- **Fracture** baut aus Akzenten kurze Wiederholungen, Richtungswechsel
  und neu kombinierte Fragmente.

**Timing** bewegt Einsätze vom geraden Raster zum Timing der Vorlage.
**Accents** steuert die Übernahme der Lautstärkeverhältnisse und der
Artikulation innerhalb eines Schritts. Die Taktzahl wird vorgegeben.
Ein Schritt braucht mindestens 22 ms. Bei tiefem Bass eine gröbere
Auflösung wählen. Die Töne werden bei Bedarf überblendet wiederholt.
Bei L+R gelten dieselben Schnittpunkte und Abspielrichtungen für beide Kanäle.

## Spektrale Bearbeitung

| Modus | Wirkung |
|---|---|
| Groove & Slice Re-Map | Im reinen Spektralweg erkennt und sortiert er Ereignisse frei. Im Hybridweg bleibt die Taktfolge erhalten und sechs Frequenzbereiche folgen der Dynamik der Vorlage. |
| Harmonic Skeleton Morph | Verschiebt zusammengehörige Teiltöne in Richtung der erkannten Melodie oder Harmonie. |
| Spectral Cross-Breed | Verbindet Formanten, tonale Anteile und Anschläge beider Aufnahmen. |
| Psychedelic Halo | Formt aus Rauschanteilen gestimmte Resonanzen. |
| Transient Shatter & Melt | Löst mit Anschlägen gehaltene Klangfragmente und Nachklänge aus. |
| Counterpoint & Mirror | Spiegelt harmonische Bewegungen und betont leise Stellen der Vorlage. |

**Structure** bestimmt den Einfluss der Vorlage, **Harmony / Warp** die
harmonische Verschiebung oder Verschmelzung. **Halo & Infill** ergänzt
Resonanzen und **Xen-Orbit** bewegt höhere Frequenzbereiche im Stereobild.
**Grid: Live Room** richtet unterstützte Zieltonhöhen am aktiven Raster aus.

**Fit: Stretch** verteilt die Vorlage über die Auswahl. **Loop** wiederholt
sie, **1:1** folgt der Originalzeit. Die Spektralwege sind auf 90 Sekunden
pro Passage begrenzt. Die Tonhöhenanalyse trennt keine einzelnen Instrumente
eines fertigen Mixes. Für dichte Akkorde zuerst eine geringe Spektraltiefe
und einen Vergleich mit der Originalfassung wählen.

## Expression

Unter der Wave **Expression** öffnen. **Original order** spielt das Ziel
durchgehend und überträgt nur die gewählten Ausdrucksmerkmale. Bei Slices,
Hybrid und Spectral greift Expression nach der jeweiligen Bearbeitung.
**Mix** mischt das Ergebnis mit der unbearbeiteten Markierung.

- **Volume** folgt der relativen Lautstärke der Vorlage. Negative Werte
  senken das Ziel ab, wenn der Capture lauter wird.
- **Melody** folgt der erkannten Tonhöhe. **Follow · target register**
  orientiert sich an der mittleren Tonlage beider Phrasen, **Follow · capture
  pitch** an der absoluten Frequenz. **Mirror** kehrt die Intervallrichtung
  um. **Duet** mischt eine zweite Stimme zum Ausgangston.
- **Bends** überträgt kleine Tonhöhenbewegungen um die lokale Tonmitte.
  Für Vibrato auf einer eigenen Melodie mit **Melody** auf null beginnen.
- **Brightness** folgt hellen und dunklen Momenten der Vorlage. **Pan**
  folgt der Stereobalance, wenn beide Passagen stereo sind. Negative
  Werte spiegeln die Bewegung bei Bends, Brightness und Pan.

**Breathe**, **Sing**, **Duet**, **Answer** und **Vibrato** sind Startpunkte.
**Reset** schaltet die Übertragung aus. Tonhöhen werden alle 10 ms über
50-ms-Fenster geschätzt. Pro Fenster wird eine dominante Linie verfolgt.
Bei mehrstimmigen Aufnahmen können die erkannten Töne zwischen Stimmen
wechseln. Die Verschiebung ist auf eine Oktave in beide Richtungen begrenzt.
