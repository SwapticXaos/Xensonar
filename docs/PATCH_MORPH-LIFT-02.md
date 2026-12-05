# PATCH MORPH-LIFT-02 · Space-Morph elastisch + MORPH-SHIFT-01

Stand 2026-12-05. Ersetzt das Verhalten von MORPH-LIFT-01 (dort wurde das Stück unter dem Pinsel ausgeschnitten und starr verschoben).

## Space-Morph: herausziehen statt ausschneiden

Mit gehaltener Leertaste wird die Linie unter dem Pinsel wie ein **Gummiband** herausgezogen:
- **Enden bleiben angebunden:** Am Pinselrand in der Zeit liegt die gezogene Ebene exakt auf der Herkunft. Die Linie reißt nicht,
  es bleibt keine Lücke und keine zweite Kopie zurück.
- **Über andere Linien hinweg:** Die gezogene Linie ist eine eigene Ebene, die **über** alles Übrige läuft. Eine Linie, über die man
  hinwegzieht, bleibt vollständig erhalten. Beide sind hörbar, nichts wird abgeschnitten oder verdrängt.
- **Auswahl:** Der Pinsel wählt in der **Frequenz**, welche Linie gegriffen wird (Profil und Härte geben den weichen Rand). Über die
  ganze Pinselbreite in der **Zeit** wird sie vollständig herausgelöst, damit sie sich als Ganzes biegt und nicht teilt.
  Mit **Round** < 100 % (flache Spitze) greift man eine einzelne Linie und zieht sie trotzdem lang.
- **Die Kurve bestimmt das Pinselprofil:** Die **Härte** legt fest, wie lange das gezogene Stück oben flach bleibt, das **Profil**
  (smooth, linear, eigene Kurve …) die Form der Flanken.
  - Gemessen (400 Hz auf 1600 Hz gezogen, Zeitscheiben über den Pinsel):
    - Härte 10 %: durchgehende Rampe 400 → 700 → 1200 → 1600 → 1200 → 750 → 400 Hz.
    - Härte 95 %: Plateau bei 1600 Hz bis 0,9 Pinselradien, dann steile Flanke.
- **Frequenz:** Jede Spalte wird als Ganzes um φ(Spalte) · Zug verschoben. Expand/Pinch skalieren um die Mitte, Shear kippt.
  Die Verschiebung faltet nie.
- **Zeit:** Pro Zeile ein monotones Gummiband, am Pinselrand verankert. Die Greifstelle folgt dem Zug (bis 0,85 Pinselradien),
  ein kurzer Kern behält sein Tempo, die Seiten werden gedehnt bzw. gestaucht.
  Beide Abbildungen sind geschlossen umkehrbar.
- **Alt beim Start:** Kopie (die Herkunft bleibt), wie bisher.

Im Browser gemessen (Partialtöne 400/1100/3000 Hz, 400 Hz mit Space auf 1600 Hz gezogen, quer über die 1100-Hz-Linie):
- Gezogene Linie oben: −0,3 dB.
- Unter dem Griff bleibt bei 400 Hz nichts zurück: −109 dB.
- Die überquerte 1100-Hz-Linie bleibt in allen Zeitscheiben bei ± 0,0 dB.
- Energie beider Linien gegen das Original: ± 0,4 dB, in der schnellen Gleitflanke −1,5 dB.
- Außerhalb des Pinsels unverändert.

## MORPH-SHIFT-01: Pegel bei großen Tonhöhenverschiebungen (Kern, betrifft auch Push)

Ein Partialton, der zwischen zwei FFT-Bins liegt, verlor bei großem Verschiebefaktor Pegel.
- Messwerte vorher (44,1 kHz): 400 → 1600 Hz −5,8 dB, 400 → 2400 Hz −18 dB.
- Ursache: Die kopierte Spektralform wurde am Bin mit der größten interpolierten Magnitude verankert, bis zu Faktor × Bin-Versatz
  neben der Frequenz, mit der ihre Phase lief.
- Jetzt wird die Kopie um ganze Bins so verankert, dass die Mitte des Quell-Partials auf ½ Bin genau auf der Zielfrequenz liegt.
- Die Phase des Peak-Bins bleibt die Bezugsphase des Partials. Die Ausgabephase des umverankerten Bins wird getrennt gehalten,
  sonst kippt sie von Frame zu Frame.
- Ergebnis: alle geprüften Verschiebungen bis × 6 innerhalb von 1 dB, kein Nebenton (< −40 dB).
- Unverschobene Zellen sind unverändert, der bekannte Timbre-Fehler in `wave_spectral_tips` misst mit altem und neuem Kern identisch.

## Bekannte Grenzen
- Sehr schnelle Glissandi (zwei Oktaven in ca. 100 ms, weiche Kurve) verlieren in der Flanke etwa 1,3 dB (Phasenvocoder).
- Der Zug in der Zeit ist auf 0,85 Pinselradien begrenzt. Wer weiter will, nimmt einen breiteren Pinsel.
- Die Pinselgröße koppelt Länge und Auswahlhöhe. Mit Round entkoppeln.

## Tests
- `tests/spectral_morph_shift.test.cjs` (3, in GREEN_NODE_TESTS): Pegel bis × 6 für Push und Lift, sauberer Ton ohne Nebenkomponente.
- `tests/e2e/wave_spectral_morph_cross.cjs`: echter Browser, echte Leertaste. Linie über eine andere hinwegziehen, gemessen in
  Zeitscheiben (Biegung, kein Loch, überquerte Linie bleibt). `SZ` / `HARD` als Umgebungsvariablen für Größe/Härte.
- `tests/e2e/wave_spectral_morph_lift.cjs` läuft unverändert weiter.
