# Spektral-Werkzeuge · Möglichkeitsraum, Fragenkatalog, Erdung

Stand: nach SPECTRAL-PAINT-05 (14 Werkzeuge, Stempel, gemalte Energie auf exakter Tonhöhe). Zweck dieses Papiers: Wir öffnen den Raum
erst bewusst weit, bevor wir ihn eingrenzen, und machen dann daraus eine baubare Reihenfolge.

---

## 0. Ausgangsthese

Klassische Wave-Editoren wählen **Zeitstreifen** (X) und wenden darauf **globale Frequenzwerkzeuge** an (EQ-Kurve, Filter).
Unsere Leinwand ist das **Zeit × Frequenz-Bild**. Ein Werkzeug wirkt dort *an einer Stelle in beiden Achsen zugleich*, mit fließender
Stärke (Feld statt Ja/Nein-Auswahl). Und es wirkt, sobald wir es wollen, auf **Objekte im Bild** statt auf Pixel: einen Teilton, eine Obertonreihe,
eine Rauschfahne, einen Anschlag.

**Was es schon gibt, damit wir uns ehrlich verorten** (nach meinem Kenntnisstand; vor Entscheidungen gegenprüfen):
- iZotope RX, Adobe Audition (Spektralansicht) und SpectraLayers wählen auch in Zeit × Frequenz aus (Rechteck, Lasso, Pinsel). Die
  Auswahl bekommt einen Effekt oder wird repariert. SpectraLayers kennt Ebenen und das Herauslösen von Klangteilen.
- MetaSynth und Photosounder behandeln das Spektrogramm als Bild (malen, Bildfilter).
- SPEAR, Loris und AudioSculpt (IRCAM) arbeiten mit Teilton-Spuren als Objekten. Melodyne arbeitet mit Noten als Objekten.

**Wo der offene Raum liegt:** Auswahl in Zeit × Frequenz an sich ist nicht neu. Neu wird es bei diesen fünf Punkten:
1. **Werkzeug = Wirkung mit fließender Stärke** (Pinsel statt Auswahl → Effekt → Anwenden), mit Live-Bild und haptischer Geste.
2. **Objekt-Adressierung**: Teilton, Obertonfamilie, Formant, Schicht (Anschlag, tonal oder Rauschen) mit einem Werkzeug greifen.
3. **Xenharmonik als Werkzeugdimension**: Teiltöne auf eine Stimmung beziehen, also auf EDO, Skala oder Obertonreihe. XenSonars Eigenheit.
4. **Zeitstruktur als Werkzeugdimension**: Die Wirkung atmet im Takt des Taktometers, folgt dem Material oder bleibt frei.
5. **Effekte aus der Offline-Kette als Pinsel**: Jeder vorhandene Effekt wirkt nur dort, wo gemalt wurde.

---

## 1. Morphologischer Kasten (der Generator)

Ein Werkzeug ist eine Kombination aus je einem Wert pro Zeile. Neue Ideen entstehen durch neue Kombinationen.

| Dimension | Ausprägungen |
|---|---|
| **WO** – wie adressiert | Fläche (Pinsel) · Linie/Pfad · Rechteck/Lasso · **Teilton-Spur** · **Obertonfamilie n·f0** · Formant/Hülle · Schicht (Transient / tonal / Rauschen) · Pegel (nur Lautes / nur Leises) · Stereo-Lage (nur Mitte / nur Seiten) · **Stimmungsraster** (alles nahe an Skalentönen ± x Cent) · Taktraster (jede 3. Achtel) · Ähnlichkeit („alles, was so klingt wie hier“) |
| **WAS** – Operation | Pegel · Frequenzlage · Zeitlage / Dehnung / Einfrieren · **Phase** (Rotation, Dekorrelation, Dispersion, Zufall) · **Stereo** (Pan, Breite je Teilton) · Verzerrung (Teilton-Sättigung, neue Obertöne, Inharmonizität) · Modulation (Tremolo/Vibrato/AM/FM je Teilton) · Hüllkurve (Anschlag schärfen / weichen) · Resonanz / Kamm · Granular / Streuung · Hall / Echo · Kreuzsynthese |
| **WIE** – Geste | malen · ziehen (Morph) · halten = Stärke · Stiftdruck/Neigung · Geschwindigkeit · Rad · zwei Punkte (Quelle → Ziel) · Ankerpunkte (Puppet-Warp) · Symmetrie / Spiegelachse · Stempel (Pinselspitze aus Klang) · Wiederholungsraster |
| **WANN** – Zeitstruktur der Wirkung | statisch · LFO · **taktsynchron (Taktometer)** · Hüllkurvenfolger (folgt dem Material) · zufällig / generativ · Automationspfad |
| **WIE GENAU** – Auflösung | grob (Geste, kleine Ansicht) · Zeilen-genau (Zoom) · **Teilton-genau** · **Cent-genau** · Sample-genau (Anschläge) |

Beispiel: *Teilton-Spur × Stereo × halten × taktsynchron × Teilton-genau* ergibt „der 5. Oberton der Stimme pendelt im Takt zwischen links und rechts“.

---

## 2. Ideenpool (bewusst ungefiltert, geordnet nach Familien)

Aufwand bezogen auf unseren Kern (Felder Frames × 512 Zeilen, Phase-Warp, Teiltonverfolgung aus PAINT-05): **S** = Tage, **M** = 1–2 Wochen, **L** = mehr.

### A · Teilton als Objekt (Teilton-Ebene)
| Idee | Klang / Nutzen | Aufwand |
|---|---|---|
| **Teilton anklicken = ganze Spur gewählt** (mit Vibrato, über die Zeit verfolgt) | einen einzelnen Oberton greifen, ohne Rechteck | M |
| **Obertonfamilie**: Klick auf den Grundton wählt n·f0 (mit Toleranz) | die „Note“ als Objekt inmitten eines Mixes | M |
| **Oberton-Mischpult**: Fader je Harmonischer der gewählten Note | Klangfarbe einer Note umbauen (hohl, nasal, glockig) | M |
| **Xen-Snap / Spektrum an Stimmung anpassen** (Sethares-Idee): Teiltöne eines Klangs auf eine EDO oder Skala ziehen | eine Glocke wird zur 7-EDO-Glocke; Klänge werden in fremden Stimmungen konsonant | M |
| **Inharmonizitäts-Pinsel**: Teiltöne strecken/stauchen (f_n = n·f0·√(1+B·n²)) | Saite wird Klavier, Glocke oder Metallplatte | S–M |
| **Teilton-Vibrato / -Tremolo**: nur gewählte Teiltöne modulieren | Schweben, Chorus im Inneren eines Klangs | S |
| **Teilton-Freeze**: ein Teilton bleibt stehen, der Rest läuft weiter | Bordun aus einem Moment des Materials | S |
| **Teilton-Pan / Fächer**: Obertöne im Stereo auffächern | ein Klang wird räumlich zerlegt | S |
| **Magnet**: Teiltöne in der Pinselnähe zieht es zu Skalentönen (Stärke = Haltezeit) | Autotune als Malwerkzeug, auch für einzelne Obertöne | M |

### B · Effektpinsel (Wirkung nur, wo gemalt)
| Idee | Klang / Nutzen | Aufwand |
|---|---|---|
| **Masken-Sidechain für beliebige Effekte**: den gemalten Anteil herauslösen → Effekt aus der Offline-Kette (Verzerrer, Hall, Delay, Bitcrusher …) → zurückmischen, Dry/Wet = Pinselstärke | *der* allgemeine Baustein: „nur die Rauschfahne der Snare verhallt, der Körper bleibt trocken“ | M |
| **Phasen-Pinsel**: Rotation, **Dekorrelation L/R** (Breite nur hier), Phasenzufall (Flüstern bei gleicher Hülle), Phasen-Einfrieren (robotisch) | Raum und Textur ohne Pegeländerung | S |
| **Dispersions-Pinsel** (Gruppenlaufzeit): hohe Frequenzen später als tiefe | Laser-, Federhall- und Chirp-Charakter, nur lokal | S–M |
| **Spektral-Verzerrer**: Teiltonpegel sättigen/komprimieren, neue Obertöne an gemalten Teiltönen erzeugen | Verzerrung ohne Intermodulations-Matsch | M |
| **Zeit-Pinsel**: lokales Dehnen (nur die Höhen klingen länger aus), Rückwärts nur hier, Freeze-Fläche | Ausklänge formen, Morphing in der Zeitachse | M |
| **Spektral-Hall**: Abklingzeit je Bin verlängern (Hall nur für gemalte Frequenzen) | „Hallfahne nur auf dem 3. Oberton“ | S–M |
| **Resonanz-/Kamm-Pinsel**: Resonanzen auf Skalentönen einprägen | Material „singt“ in der gewählten Stimmung | S–M |
| **AM/FM/Ring-Pinsel**: Seitenbänder um gemalte Teiltöne | metallisch, glockig, gezielt | S |
| **Streu-/Granular-Pinsel**: Bins zeitlich verwürfeln | Zerfall, Glitzern | S |

### C · Auswahl wie in der Bildbearbeitung
Lasso · **Zauberstab** (Pegeltoleranz bzw. Ähnlichkeit) · **Obertonzauberstab** · **Schicht-Auswahl** (HPSS: nur Anschläge / nur Tonales / nur Rauschen) ·
**Auswahl aus Stimmung** (alles ± x Cent um Skalentöne) · **Auswahl aus Takt** (jede Zählzeit) · weiche Kante (Feder) · Auswahl speichern/laden.
Jede Auswahl lässt sich mit jedem Werkzeug aus A/B bespielen. Nutzen: Präzision statt Freihand. Aufwand S–M.

### D · Ebenen
Herausgelöste Teile (eine Note, die Anschläge, eine Formantzone) werden zur **Ebene**: stummschalten, pegeln, einzeln bearbeiten,
**als neues Material weiterschicken** (Multitrack, Forge, Donor Library). Damit wird der Wave Editor zur Klangquelle für andere Räume. Aufwand M–L.

### E · Zeitstruktur / generativ
**Taktsynchrones Feld**: Jede Pinselwirkung kann im Taktometer-Raster pulsieren (spektrales Gate-Sequencing einzelner Bänder) ·
**Hüllkurvenfolger**: Die Wirkung folgt dem Material, z. B. stärker bei Anschlägen · LFO-Feld · Zufallsfeld mit Seed ·
**Fluss-Feld**: Der Morph wird als Vektorfeld mit Turbulenz gemalt und „weht“ durch die Zeit · Zellautomat auf dem Spektrum. Aufwand S–M.

### F · Haptik / Geste
**Stiftdruck und Neigung** (PointerEvent pressure/tilt) steuern Stärke und Form · Geschwindigkeit steuert Stärke · **Symmetrie-Pinsel** (Spiegelachse in Frequenz oder Zeit) ·
**Zwei-Punkt-Werkzeuge** (Quelle → Ziel: Formant von A nach B übertragen; Klonpinsel mit Versatz in Zeit **und** Frequenz) ·
**Ankerpunkte** (Puppet Warp: Stellen festpinnen, andere ziehen) · Heilen-Pinsel (aus der Umgebung interpolieren, wie RX Spectral Repair). Aufwand S–M.

### G · Hören beim Malen
**Hör-Lupe**: Der Pinselkopf ist ein Bandpass auf die Stelle unter dem Zeiger, man hört vor dem Malen, was man greift · A/B-Blinken des Bereichs ·
Live-Monitor der Pinselwirkung (kurze Schleife um den Zeiger). Aufwand S. Hebel für alle anderen Werkzeuge.

---

## 3. Fragenkatalog

### 3a · Divergent: Ideen finden
**Einheit:** Auf welche Einheit wirkt das Werkzeug: Zelle, Teilton, Note, Schicht, Klangobjekt, Takt? Was passiert, wenn wir die Einheit tauschen?
**SCAMPER auf ein vorhandenes Werkzeug:**
- Ersetzen: Was, wenn der Pinsel statt Pegel die Phase malt?
- Kombinieren: Stempel + Takt?
- Anpassen: Welches Fotoshop-, Bildhauer- oder Lichtwerkzeug fehlt noch?
- Verändern: Was ergibt die Größe 1 Teilton und was die Größe der ganzen Datei?
- Zweckentfremden: Was wird aus dem Morph-Feld als Pan-Feld?
- Weglassen: Was bleibt vom Werkzeug ohne Live-Bild oder ohne Tonhöhe übrig?
- Umkehren: Wie wäre Rauschen malen, um Tonales zu entfernen?

**Analogien:**
- Bildbearbeitung: Klon, Heilen, Abwedeln, Verflüssigen, Ebenenmodi.
- Bildhauerei: wegnehmen statt hinzufügen.
- Licht: Spot, Filterfolie, Gobo.
- Textil: Kette und Schuss als Zeit und Frequenz.
- Gärtnern: säen und wachsen lassen.

**Material:** Was macht das Werkzeug mit Sprache, Schlagzeug, Glocke, Rauschen, Akkord? Wo ist es überraschend, wo langweilig?
**Xen:** Was bedeutet das Werkzeug in 7-EDO, in einer Obertonskala, ohne Stimmung? Kann es eine Stimmung *hörbar machen*?
**Zeit:** Soll die Wirkung stehen, atmen, im Takt schlagen, dem Material folgen oder wachsen?
**Körper:** Welche Geste fühlt sich für diese Wirkung natürlich an (ziehen, halten, drücken, streichen)? Was sagt die Hand, bevor das Ohr urteilt?
**Fehler als Gestalt:** Welche Artefakte (Phasigkeit, Verschmieren, Körnung) sind schön, und wie macht man sie *steuerbar*?
**Extrem:** Was passiert bei 0 %, 100 % und 1000 %? Was bei einem Teilton und bei allen Teiltönen?

### 3b · Konvergent: Ideen abklopfen
1. **Hörbar?** Hört man den Unterschied in 3 s blind im A/B? Wenn nicht: verwerfen oder bündeln.
2. **Vorhersagbar?** Zeigt das Live-Bild vorher, was hinterher klingt (Bildkorrelation messbar, Ziel r > 0,9)?
3. **Präzise?** Kann man genau *das* greifen, was man meint (ein Teilton in einem Mix, ein Anschlag)? Wie viele Klicks braucht es dafür?
4. **Musikalisch?** Kommt es in einem Stück vor oder nur in einer Demo? Hat es ein Gegenstück, und lässt es sich zurücknehmen?
5. **Einzigartig?** Gibt es das in RX, Audition oder SpectraLayers? Wenn ja: Was ist unser Mehrwert (Geste, Live-Bild, Xen, Takt)?
6. **Baustein?** Passt es ins Feldmodell, oder braucht es einen neuen Baustein? Wie viele weitere Werkzeuge ermöglicht dieser Baustein?
7. **Kosten?** Rechnet es im 20-s-Fenster in < 2 s, und ist das Live-Bild flüssig (60 fps)?
8. **Erklärbar?** Lässt es sich in einem Satz Tooltip erklären? Gibt es einen sinnvollen Alt-Modus?
9. **Messbar?** Welche Messung im berechneten Klang beweist, dass es tut, was es soll (wie bei Linie 110 Hz oder gegenläufigem Morph)?
10. **Risiko?** Pegelsprünge, Klicks an Fenstergrenzen, Stereo-Phasenbruch, Speicher?

---

## 4. Erdungs-Heuristiken (vom Spinnen zum Bauen)

- **Ein Baustein, viele Werkzeuge.** Vor einem Werkzeug fragen wir, welcher Baustein dahinter steckt. Bausteine haben Vorrang, weil sie den Raum multiplizieren.
- **Das Bild lügt nicht.** Jedes Werkzeug zeigt sofort eine ehrliche Vorschau; was das Bild nicht zeigen kann, wird gefärbt und benannt.
- **Erst messen, dann malen.** Jede Wirkung bekommt einen Kerntest im Node-Test (Messung im Klang), bevor sie eine Oberfläche bekommt.
- **Klein = gestisch, groß = präzise.** In der kleinen Ansicht wirkt das Werkzeug grob und musikalisch, gezoomt teilton- oder cent-genau, mit derselben Geste.
- **Alt kehrt um, Shift hält fest.** Eine feste Grammatik statt Sonderregeln pro Werkzeug.
- **Zwei Hörer.** Erst hört das Messprogramm (Pegel, Tonhöhe, Bandenergie), dann du. Beide müssen zustimmen.
- **Bewertung je Idee:** Klangneuheit (1–5) · Präzision (1–5) · Xen-/Takt-Bezug (0–2) · Aufwand (S/M/L) · Baustein-Hebel (wie viele Folgewerkzeuge).
  Dann ein 2×2-Raster *Neuheit × Aufwand*: Zuerst bauen wir „hohe Neuheit, kleiner Aufwand“ und die Bausteine mit großem Hebel.

---

## 5. Daraus geformt: vier Bausteine

| Baustein | schaltet frei | Aufwand | warum jetzt |
|---|---|---|---|
| **B1 Teilton-Ebene**: Teiltonverfolgung über die Sitzung, Spuren als Objekte (wählen, Familie, Pegel, Pan, Cent, **Xen-Snap**) | A komplett, Obertonzauberstab, Magnet, Ebenen-Vorstufe | M–L | Alleinstellung (Xen); die Verfolgung gibt es im Kern schon für gemalte Energie |
| **B2 Masken-Sidechain**: Feld 0…1 → Anteil herauslösen → beliebiger Effekt der Offline-Kette → zurück, Dry/Wet = Feld | B komplett mit vorhandenen Effekten, Schichten, Ebenen | M | nutzt die bestehende Effektkette; ein Baustein ergibt Dutzende Pinsel |
| **B3 Zeitstruktur-Modulator**: jedes Feld × Modulation (Taktometer-Raster, LFO, Hüllkurvenfolger, Zufall mit Seed) | E komplett, rhythmische Spektral-Sequenzen | S–M | verbindet Spektrum und Takt; klein im Kern |
| **B4 Neue Kern-Operatoren**: Phase (Rotation, Dekorrelation, Dispersion, Zufall), Pan/Breite-Feld, Freeze, lokales Dehnen | Phasen-, Raum- und Zeit-Pinsel | S je Operator | schnelle neue Klangfarben, prüft das Feldmodell |
| *Querschnitt* **Hör-Lupe** | besseres Greifen für alle Werkzeuge | S | macht Präzision hörbar, bevor gemalt wird |

### Nachtrag (Nutzer-Feedback): Pinselspitzen, Verläufe, Klangfarbe entlang von Linien
- **Spitzen-Profile** (umgesetzt in SPECTRAL-PAINT-06): Pen, Dome, Soft, Linear, Bell, Peak, Ring, eigene Kurve. Dazu Rundheit, Winkel und Flow (Airbrush).
  Mit B2 entsteht daraus ein Effekt, der „irgendwo leicht ansetzt und stärker wird“: Das Profil ist der Dry/Wet-Verlauf des Effekts im Bild.
- **Verlaufswerkzeug** (wie der Photoshop-Verlauf): von A nach B ziehen; die Wirkung steigt entlang der Zugrichtung in Zeit **und/oder** Frequenz,
  mit wählbarer Kurve. Beispiel: ein Verzerrer, der nach oben hin zunimmt.
- **Spitzen-Dynamik**: Stiftdruck/Neigung bzw. Geschwindigkeit steuern Größe, Flow und Winkel. Dazu Spacing und Scatter wie bei Bildpinseln.
- **Klangfarben-Linie / Donor-Carrier** (Timbre, umgesetzt in -06 als erste Stufe): Spektralprofil eines Donors entlang eines Strichs. Mögliche Ausbauten:
  - *formanttreu*: die Hülle bleibt bei absoluter Frequenz, nur die Teiltöne folgen dem Strich (klingt eher wie Stimme statt wie Chipmunk);
  - *Überblendung A → B* entlang des Strichs (zwei Donors);
  - *zeitlich lebendig*: die Quelle läuft beim Malen ab, statt nur gemittelt zu werden.
- **Klonpinsel**: Alt-Klick setzt die Quelle, gemalt wird mit Versatz in Zeit **und** Frequenz. Modi: absolut / tonhöhenrelativ / nur Hülle
  (Kreuzsynthese: Hülle der Quelle, Feinstruktur des Ziels).
- **Heilen-Pinsel**: aus der Umgebung interpolieren (Klicks, Huster, Störtöne).

### Vorschlag zur Reihenfolge
Grundsatz (abgestimmt): Wir setzen alles nach und nach um, gruppiert in gemeinsame Bausteine statt vieler Einzelfunktionen.
Was ungenutzt bleibt, dampfen wir später wieder ein.

1. **Hör-Lupe + B4** (Phase/Breite/Freeze-Pinsel): schnell, sofort neue Klänge, wenig Risiko.
2. **B1 Teilton-Ebene mit Xen-Snap**: der eigentliche neue Ort, also „genau diesen Oberton greifen und umstimmen“.
3. **B2 Masken-Sidechain**: Effektpinsel mit der vorhandenen Offline-Kette.
4. **B3 Zeitstruktur**: Wirkung im Takt atmen lassen.

Jede Stufe folgt dem bekannten Muster: Kerntest mit Messung, dann UI mit Live-Bild, dann E2E mit echter Maus, dann dein Hörtest.

### Klangbeispiele als Prüfsteine (Abnahme-Szenarien)
- Glocke → 7-EDO-Glocke, die zu einem 7-EDO-Akkord konsonant klingt (B1).
- Stimme: Nur der 5. Oberton pendelt im Takt zwischen links und rechts (B1 + B3).
- Snare: Die Rauschfahne verhallt, der Körper bleibt trocken (B2 + Schicht-Auswahl).
- Pad: Die Höhen breit und dekorreliert, die Tiefen mono und fest (B4).
- Akkord: Ein Ton wird herausgelöst, umgestimmt und als eigenes Material in die Forge geschickt (B1 + D).

---

## 6. Carrier–Donor im Song: Möglichkeitsraum (Nutzer-Impuls, Stand DONOR-PAINT-01)

**Grundverschiebung:** Bisher: Donor-Klangfarbe → gemaltes *Skelett* (global). Jetzt: Donor-Aspekt → *reicher Carrier* (fertiger Song), **lokal**,
**teilweise** (nur ein Band, ein Teilton, ein Moment) und **dosiert** (Pinselform = Übergang). Ein Klang wird nicht ersetzt, sondern um einen Aspekt erweitert.

**Zerlegung eines Klangs in übertragbare Aspekte**
| Aspekt | Messgröße | Werkzeug heute | ausbaufähig |
|---|---|---|---|
| Resonanz / Körper | spektrale Hüllkurve (absolut in Hz) | Donor · Resonance | Formant-Bewegung über die Zeit, Formant-Verschiebung (Geschlecht/Größe) |
| Obertonrezept | Pegel der Harmonischen relativ zu f0 | Teilton · Donor-Regler | Inharmonizitäts-Muster des Donors (Glocke → Saite), Phasenrezept |
| Textur / Oberfläche | Feinstruktur, Rauschanteil, Rauheit | Donor · Texture | nur Rauschanteil (HPSS), nur Rauheit (Modulationsspektrum) |
| Bewegung | Lautheitskontur je Band, Einsätze | Donor · Motion | Vibrato- und Tonhöhenkontur, Swing/Mikrotiming (DTW auf Carrier-Einsätze) |
| Tonhöhe / Skelett | f0, Teiltonspuren, Tonart | Teilton · Detune / Xen-Snap, Match | Skelett aus Transform-to-Carrier bzw. Part- und Tonart-Analyse als Ziel-Raster |
| Raum / Breite | Hall, Dekorrelation | Width, FX-Pinsel (Reverb) | Raum eines Donors (Nachhall-Profil) übertragen |

**Ideen für die nächsten Stufen** (nach Hebel sortiert)
1. **Follow-Timing (DTW)**: Donor-Ereignisse folgen den Einsätzen des Carriers (aus der Dual Donor Assembly „aligned“). Ein Donor-Anschlag sitzt
   dann auf jedem Carrier-Anschlag statt in einer starren Schleife.
2. **Tonhöhen-Folgen**: Die Feinstruktur des Donors wird je Frame auf den f0-Verlauf des Carriers gestimmt (aus den Teiltonspuren), statt einmal per Match.
   Die Klangfarbe singt die Melodie des Songs mit.
3. **Zwei Donors im Strich (Dual im Pinsel)**: entlang des Strichs A → B überblenden. Alternativ steuern Druck oder Alt zwischen A und B,
   oder A bekommt die Resonanz und B die Textur derselben Stelle (Rollen wie in der Assembly, aber gemalt).
4. **Aspekt-Schichten aus dem Song selbst**: „Was hier klingt, soll dort klingen“. Eine Stelle wird aufgenommen und in Aspekte zerlegt
   (Resonanz / Textur / Bewegung). Sie erscheinen als drei Stempel, die einzeln gemalt werden.
5. **Nahtlose Übergänge**: Ein Verlaufswerkzeug (vgl. Abschnitt 5) über Donor-Ebenen lässt einen Songteil über 8 Takte in die Klangfarbe eines anderen gleiten,
   nur in den Höhen oder nur auf der Melodie.
6. **Key-/Skelett-Raster**: Tonart und Parts aus der Analyse als Raster im Spektrum anzeigen. Donor-Pinsel und Xen-Snap rasten darauf ein.
7. **Rückweg in die Forge**: Das Ergebnis einer Stelle geht als neuer Donor in die Library (Kreislauf: Song → Donor → Song).

**Abgrenzung zu generativen Modellen** (Udio u. ä.): Dort wird *irgendwie* gemischt. Hier ist jede Übertragung benennbar (welcher Aspekt), örtlich
(welche Zellen), dosiert (welche Kurve), umkehrbar (Undo pro Strich) und messbar (Tests im berechneten Klang).

---

## 7. Umsetzungsstand (Stand Push auf main)

| Baustein / Idee | Stand | Patch |
|---|---|---|
| Spezialpinsel (Linie, Harmonisch, Rauschen, Spray, Vokal, Dodge/Burn, Blur, Smear, Threshold) + Stempel mit Forge-Logik | umgesetzt | SPECTRAL-PAINT-05 |
| Pinselspitzen (8 Profile, eigene Kurve, Rundheit, Winkel, Flow/Airbrush), Timbre-Linie | umgesetzt | -06 |
| Hör-Lupe, Phase (Whisper/Robot), Width, Freeze | umgesetzt | -07 |
| B1 Teilton-Ebene (greifen, Familie, Level, Detune, Xen-Snap) | umgesetzt | -08 |
| B2 FX-Pinsel (Masken-Sidechain mit der Offline-Kette) | umgesetzt | -09 |
| B3 Rhythmus (Taktometer-Steps, LFO, Follow) | umgesetzt | -10 |
| Donor-Pinsel (Resonance / Texture / Morph / Replace / Motion), Library-Brücke, Song-Capture, Donor-Obertöne | umgesetzt | DONOR-PAINT-01 |
| Donor kennt den Song (Skelett, Zugehörigkeit je Zelle, Melodie, Akkord, Split, Notes-Timing pro Note) | umgesetzt | DONOR-PAINT-02 |
| Portamento bleibt eine Note, Donor-Vibrato, Malen unabhängig von der Maske | umgesetzt | DONOR-PAINT-03 |
| Tonart-Raster: Live-Room-Grid (Stimmung, Modus, Mute-Pattern; ohne Grundton und Bass-Grid) auf einen Songpart, Grundton aus dem Song | umgesetzt | KEY-GRID-01 |
| Verlauf, Klon / Heilen, Stiftdruck / Neigung, Donor Blend A→B, Donor-Timing Hits, Song → Donor Library | umgesetzt | SPECTRAL-PAINT-11 |
| Donor-Zeitverzerrung per DTW (statt Neustart je Note / Anschlag), Raster-Zuordnung „nach Stufe“ statt „nach Nähe“ | offen | — |
