# DIRECT-SYNTH-01 · Ein Vertrag für alle Noten der Direkt-Synths (N06), N05 fertig

Setzt `GEMINI_4_NEON_PATCHPLAN.md` ab `baccfd05` fort. Dort war N05 drin und N06 halb: der Adapter stand, aber ohne Test,
ohne Eintrag im Sammelmodul, mit veralteter Typbrücke und sechs roten Tests.

## Was gilt
`src/ts/live/directSynthAdapter.ts` ist die einzige Stelle, die entscheidet, was eine Note für Psy Lab, Holomorph, Aetherloom,
VST3 und eigene Familien bedeutet:

- **Spur**: `wave`, `keyboard`, `particle`. Die alten Namen werden nur noch hier übersetzt.
- **Zwei Pegel**: `velocity` enthält den Lautstärkeregler der Spur, `rawVelocity` nur die Geste. Wer den Regler auf seiner eigenen
  Spur anwendet, meldet `gainMode: 'lane-gain'`. Die Typen verbieten, das eine für das andere einzusetzen.
- **Länge**: `lengthMs` ist immer entschieden (`null` = bis zum Loslassen). `gateMs` bleibt, was der Aufrufer verlangt hat.
- **Zeit**: `when` sind Sekunden der Audiouhr, `gateMs` Millisekunden. Vertauschen ist ein Typfehler.
- **Keine offenen Zusatzfelder** mehr im `DirectTrigger`.

Partikel fragen die Fähigkeit des Synths ab statt `startsWith("holomorph:")`. Die Registry sortiert ihre Familien nur noch, wenn
eine dazukommt oder geht, nicht mehr bei jedem Treffer.

## Im halben Stand gefundene Fehler
- VST-Antipper klangen 600 statt 420 ms und endeten hart, am Sustain-Pedal vorbei, weil die Vorgabe als verlangtes Gate ankam.
- Die Abbruch-Tests zum Wave Editor (N03) prüften nur einen Ersatzplaner, der nie ausgeliefert wurde. Sie laufen jetzt gegen den
  echten Weg; der Ersatzplaner ist weg. Die Kurznamen im Ausführer sind ausgeschrieben.

## Hörbare Änderung
Steht der Lautstärkeregler auf 0, schweigen auch Psy Lab und VST3. Vorher spielten sie mit Anschlag 0,03 weiter.

## Nachweis
`tests/direct_synth_adapter.test.cjs`: 1 080 Kombinationen gegen die Formeln von `1b1c2574`, dazu Velvet Core und Glass Orbit
gleich laut über Tastatur und Wellenstarter, Halten, Loslassen, Vorhören, Partikel, spätes Anmelden, Panic und Typ-Negativtests.
Gerechnet und gemessen, nicht gehört.

Das Größenbudget von `index.html` steht nur noch in `tools/arch_check.cjs` (jetzt 11,40 MB).
