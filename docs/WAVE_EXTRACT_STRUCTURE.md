# Extract Structure

Im Wave Editor unter **Edit Audio** eine Phrase markieren und **Copy** wählen.
Dann die zweite Phrase markieren und **Extract Structure** öffnen. Die Kopie
gibt das Muster vor. Die neue Phrase besteht ausschließlich aus Ausschnitten
der zweiten Auswahl. Die Kopie bleibt für weitere Versuche verfügbar.

## Ein Beispiel mit vier Takten

1. Vier Takte eines Drumloops kopieren und vier Takte einer Basslinie markieren.
2. **4 bars** und **16 steps/bar** für Sechzehntel im Viervierteltakt einstellen.
   Für Triolen eignen sich 12 Schritte. Unterschiedliche Tempi sind möglich.
   Anfang und Ende beider Auswahlen sollten genau auf den Taktgrenzen liegen.
3. **Groove** wählen. Unter **Arrange individual bars** für den dritten Takt
   **Mosaic** und für den letzten Takt **Fracture** einstellen.
4. **Preview** hören und mit **Before** synchron zur Zielphrase zurückschalten.
   Die Höhe der Balken folgt den kopierten Akzenten. Dieselbe Farbe bezeichnet
   denselben Zielausschnitt. Unterteilungen zeigen Wiederholungen, weiße
   Unterstreichungen einen rückwärts gestarteten Schritt.
5. Mit **New variation** weitere Zuordnungen ausprobieren. Die Nummer und die
   gleichen Einstellungen erzeugen bei identischem Audiomaterial dasselbe
   Ergebnis. **Apply structure** übernimmt die Fassung als einen Undo-Schritt.

## Modi

- **Groove** orientiert sich an der Position im Ziel. Lücken im Ziel werden
  bei Bedarf mit dem nächsten aktiven Ausschnitt besetzt. Pausen der Vorlage
  bleiben im bearbeiteten Signal frei.
- **Mosaic** vergleicht Akzent, Anschlag, relative Tonhöhe und Helligkeit.
  Ähnliche Gesten der Vorlage rufen denselben Zielausschnitt erneut auf.
- **Contour** sucht vorhandene Zielnoten entsprechend der relativen Tonhöhe
  in der Vorlage. Am besten mit einstimmigen, klar getrennten Noten. Bei
  fehlender Tonhöhenerkennung helfen die übrigen Klangmerkmale. Akkorde
  werden nicht in Einzelstimmen zerlegt.
- **Fracture** baut aus Akzenten kurze Wiederholungen, Richtungswechsel
  und neu kombinierte Fragmente.

**Timing** bewegt die Einsätze vom geraden Raster zum Timing der Vorlage.
**Accents** steuert die Übernahme der Lautstärkeverhältnisse und der
Artikulation innerhalb eines Schritts. **Wet** mischt mit der ursprünglichen
Zielauswahl. Bei null Prozent bleibt diese unverändert.

Die Taktzahl wird vorgegeben. Ein Schritt muss in beiden Auswahlen mindestens
22 ms lang sein. Bei sehr kurzen Schritten oder tiefen Basstönen eine gröbere
Auflösung wählen. Die Wiedergabe der Ausschnitte erfolgt in Originaltonhöhe.
Längere Schritte verwenden bei Bedarf überblendete Wiederholungen. Länge,
Samplerate und Kanalzahl des Ziels bleiben erhalten. Bei L+R werden beide
Kanäle mit denselben Schnittpunkten, Abspielrichtungen und Pegeln verarbeitet.
