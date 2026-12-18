# Detail Repair im Wave Editor

Nach mehreren Tuning- oder Morph-Durchgängen eine Passage markieren und
**Detail Repair** bei den Reparaturwerkzeugen öffnen. Bei L+R greifen beide
Kanäle auf dieselben Verstärkungsfaktoren und dieselbe Zeitverschiebung für
Aussetzer zu. Für eine einseitige Bearbeitung vorher L oder R wählen.

- **Original · same time** vergleicht dieselbe Zeitspanne mit der ursprünglichen
  Aufnahme des Dokuments. Nach Schnitten oder Umstellungen die Zuordnung prüfen.
- **Original · find passage** sucht die Auswahl anhand von Anschlägen und
  Lautstärkeverlauf in der ursprünglichen Aufnahme. Mindestens eine halbe
  Sekunde mit drei oder mehr markanten Anschlägen wählen. Das Verfahren
  erlaubt einen konstanten Geschwindigkeitsfaktor zwischen 0,8 und 1,25.
  Bei wechselndem Tempo einzelne Phrasen auswählen. Nur das Analysesignal
  wird zeitlich angepasst. Vor dem Anwenden die angezeigte Fundstelle prüfen.
  Der Prozentwert bezeichnet Ähnlichkeit, keine Trefferwahrscheinlichkeit.
  Bei unsicheren oder mehrdeutigen Treffern bricht die Suche ab.
- **Original · set start** gibt den Anfang der entsprechenden Passage im Original
  in Sekunden an. Der Ausschnitt muss dort vollständig hineinpassen und mit
  derselben Geschwindigkeit laufen. Bei Tempoänderungen kürzere Abschnitte
  wählen oder **Standalone** verwenden.
- **Standalone** arbeitet ausschließlich mit der aktuellen Bearbeitung.

## Einstellen und hören

Für mehrfach gestimmte Melodien mit **Retune · keep overtones** beginnen.
Bei verschliffenen Anschlägen nach einem Morph **Morph · recover attacks**
probieren. **Percussion · reduce smear** setzt den Schwerpunkt auf die
Zwischenräume zwischen Schlägen. **Dropouts only** braucht keine Referenz.

1. **Clarity** reduziert schwache Spektralanteile zwischen stärkeren Spitzen.
   Der Algorithmus verfolgt den Phasenfortschritt über mehrere Zeitfenster,
   um stabil schwingende Teiltöne zu schützen. Mit Original wirkt er besonders
   dort, wo der diffuse Anteil relativ zum Gesamtsignal zugenommen hat.
   Bei absichtlich rauen Texturen oder
   Becken zurücknehmen.
2. **Tone** gleicht mit dem Original die relative Energie breiter Frequenzbänder
   an. Bei gewollten Klangfarbenänderungen auf null setzen.
3. **Transients** nähert die lokale Anschlag- und Ausklingdynamik dem Original
   an. Ohne Referenz hebt es vorhandene Anschläge hervor.
4. **De-smear** reduziert Vor- und Nachklang in kurzen Pausen nahe einem
   Anschlag, wenn die Referenz dort deutlich leiser war. Bei bewusst
   hinzugefügtem Hall auf null lassen.
5. **Dropouts** ist zunächst aus. Bei digitalen Aussetzern auf 100 % stellen.
   Die Funktion sucht für Nullstellenfolgen von drei Samples bis 6 ms passende
   Zyklen auf beiden Seiten im bearbeiteten Ton. Bei einseitigen Lücken kann
   der intakte Stereokanal einspringen, wenn sein Pegel- und Polaritätsverhältnis
   auf beiden Seiten der Lücke hinreichend konstant ist. Dafür L+R wählen.
   Lange Pausen, unzureichende
   Übereinstimmungen und Lücken ohne genügend Kontext bleiben unverändert.

**Preview** spielt die Reparatur. **Before** schaltet währenddessen synchron
auf die bisherige Bearbeitung. **Level-match A/B** senkt nur beim Vergleich
die lautere Variante auf denselben RMS-Pegel der Auswahl ab. Der gerenderte
Pegel bleibt davon unberührt. **Δ RMS** zeigt den Effektivwert des
Differenzsignals in dB relativ zur bisherigen Bearbeitung. Der Wert misst
die Stärke der Veränderung, keine Klangqualität. **Difference** spielt nur die Differenz zwischen
Reparatur und bisheriger Bearbeitung. Sind darin wichtige musikalische Details
deutlich zu hören, die entsprechenden Regler zurücknehmen.

**Apply repair** übernimmt die Auswahl als einen Undo-Schritt. Offene
Spektraländerungen vorher anwenden oder verwerfen. Die Referenz liefert
Messwerte für die spektrale Balance und die Dynamik. Ihre Tonhöhen, Phasen
und Samples werden nicht eingemischt. Vollständig entfernte Stimmen oder
Obertöne lassen sich so nicht zurückholen.
