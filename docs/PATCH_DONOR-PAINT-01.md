# DONOR-PAINT-01 · Donor-Pinsel: Donor-Klangfarbe zellgenau in einen bestehenden Klang mischen

Anlass (Nutzer): Die Donor Workbench (Normal Donor, Dual Donor Assembly) als Werkzeug im Wave Editor. Die bisherige Vorrichtung legt die
Donor-Klangfarbe global auf ein gemaltes Carrier-*Skelett*. Hier ist der Carrier ein **reicher Carrier**: ein fertiger, organischer Song mit
eigenem Timbre. In ihn wird selektiv eine Donor-Klangfarbe hineingemischt, in genau ausgewählten Zeit-Frequenz-Bereichen, ersetzend oder mischend,
hart oder weich nach der Pinselform.

## Werkzeug „Donor“ (U), eigene Gruppe vor dem FX-Pinsel
**Quellen**
- **Donor Library**: alle Einträge, auch Hybride, die die Dual Donor Assembly dort speichert. Der zuletzt in der Forge angewandte Donor ist mit ● markiert.
  Neue Brücke `globalThis.__XenDonorAccess` (`list`, `load`, `lastId`) im Hauptbundle.
- **Aus diesem Song (R / Capture)**: ein Rechteck über eine andere Stelle des Songs. Seine Zeitspanne und sein Frequenzband werden zum Donor;
  nur dieses Band zählt, mit weichen Kanten von 1/6 Oktave. Aufgenommen wird der Klang, wie er jetzt klingt, also mit offenen Strichen.

**Wirkarten** (Quelle-Filter-Trennung wie in der Dual Donor Assembly, „aligned“)

| Modus | Was passiert | Charakter |
|---|---|---|
| **Resonance** | Dein Klang behält Noten, Teiltöne und Timing; nur seine spektrale Hüllkurve (Formanten, Körper) zieht zur Hüllkurve des Donors, pegelneutral | der subtilste „Hauch“ |
| **Texture** | Hüllkurve deines Klangs, gefüllt mit der *laufenden* Feinstruktur des Donors (Körnung, Rauschen, Rauheit) samt seiner Phase | Oberfläche tauschen |
| **Morph** | Log-Betrags-Morph zum Donor (pegelangepasst), Phase und Timing deines Klangs | Klangfarbe verschieben |
| **Replace** | Der Donor selbst übernimmt, pegelangepasst an das, was da war; im Loop-Timing ohne Transposition mit seiner eigenen Phase | ersetzen |
| **Motion** | Lautheitskontur des Donors je Band (Rhythmus, Dynamik) wird deinem Klang aufgeprägt; Bänder, in denen der Donor nichts hat, folgen seiner Gesamtlautheit | Rhythmus übertragen |

**Weitere Regler**
- **Timing**: *Average* bedeutet Klangfarbe ohne Zeit (für Resonance und Morph). *Loop* lässt den Donor ab dem ersten Pinselansatz laufen und wiederholen.
  Texture, Replace und Motion laufen immer durch seine Frames.
- **Pitch**: transponiert die Feinstruktur; die Resonanzen bleiben. **Match** stimmt den Grundton des Donors oktavgleich auf den Grundton deines Klangs.
  Die Grundton-Bestimmung erklärt die meisten Teiltöne und bestraft vorhergesagte Lücken, ist also robust gegen Oktavfehler.
- **Level** (±18 dB) für Texture, Morph und Replace.
- **Pinselform** (Profil, Rundheit, Winkel, Flow/Airbrush) bestimmt die Stärke je Zelle, also wie hart oder weich die Klangfarbe einsetzt. Alt nimmt zurück.
- **Mehrere Donors und Modi** in einer Sitzung, jeder als eigene Ebene (`dn:<donor>:<modus>`).

## Donor-Obertöne auf der Teilton-Ebene (O)
Neuer Regler **Donor** in der Teilton-Zeile: Die gegriffenen Teiltöne (z. B. per Alt-Klick die Obertonfamilie einer Note) bekommen das
**Harmonischen-Profil** des Donors. Teilton n erhält den Pegel der n-ten Harmonischen des Donors, pegelneutral über die gegriffene Menge.
Das ist das **Obertonspektrum** des Donors relativ zum Grundton und unabhängig von der Tonhöhe, also etwas anderes als seine Formanten.

## Kern
- `prepDonor(excerpt, sr, band)`: Donor einmal in Sitzungsrate (Linearresampling) analysieren. Pro Frame entstehen Mono-Spektrum, Hüllkurve auf 512 Zeilen
  (Oberhülle über ±1/6 Oktave, dann geglättet: überbrückt den Obertonkamm) und Bandlautheit; dazu die Mittelwerte.
- `envRows(mag, ax)`: dieselbe Hüllkurve für den Carrier, pro Frame.
- `render(…, {donors})`: Felder `dn:<slot>:<res|tex|mor|rep|mot>` nach den FX-Ebenen. Pegelabgleich über die bemalten Bins (−40 … +20 dB),
  Begrenzung der Hüllkurven-Korrektur auf ±24 dB, der Bewegung auf ±18 dB.

## Tests
- `tests/spectral_paint_core.test.cjs` 23/23, neu (flacher 150-Hz-Carrier, Formant-Donor):
  - Resonance: 1050 Hz gegen 3000 Hz 0 → +23 dB, die Teiltöne bleiben auf 150·n.
  - Texture: Rausch-Donor löst die stehende Linie auf (−18 dB).
  - Replace: 2-kHz-Donor ersetzt (1050 Hz −151 dB).
  - Motion: gegateter Donor prägt seinen Rhythmus auf (36 dB Hub).
- Neu `tests/e2e/wave_spectral_donor.cjs` (echte Maus):
  - Library-Brücke antwortet. Vokal aus dem Song per R aufgenommen (1,80 s).
  - Donor-Obertöne auf die Obertonfamilie des Carriers: 10. Teilton +11 dB, 2. und 20. −13 dB.
  - Resonance: Formant +20 dB, Teiltöne und Grundton bleiben.
  - Match: −499 ct (Soll −498, also 100 → 75 Hz = 150 Hz oktavgleich).
  - Texture (Loop): stehende Linie −42 dB. Apply.
- Airbrush baut jetzt nach **vergangener Zeit** auf statt nach Timer-Ticks; unter Last war es vorher zu schwach.
- Weiter grün: `wave_spectral_tools` (21 Werkzeuge), `_tips`, `_phase`, `_partials`, `_fx`, `_paint`, `_paint_long`, `_layout`.
