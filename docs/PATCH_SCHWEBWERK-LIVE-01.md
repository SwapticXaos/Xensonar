# SCHWEBWERK-LIVE-01: „Stretched World“ im Live Room

Schwebwerk ist jetzt eine Synth-Familie im Live Room, wählbar für Wave Starter, Keyboard und Particles. Herkunft und Theorie: `research/schwebwerk/README.md`.

## Warum kein eigener Raum

Die Räume unterscheiden sich darin, was man steuert: Nodal Center den Körper, der schwingt; Psy Lab die Bewegung eines Klangs über die Zeit.
Schwebwerk steuert das Verhältnis zwischen Stimmen. Das gibt es nur dort, wo mehrere Stimmen zusammenkommen, also im Live Room. Ein eigener Raum
wäre ein zweiter Spielort, und in Psy Lab oder Nodal Center ginge verloren, dass Maus, Tasten und Partikel einander hören.

## Bedienung

- Klangmenü einer Hand → Rubrik **Schwebwerk** → z. B. *Stretched World*. Daneben erscheint **Edit**.
- **Edit** öffnet ein verschiebbares Fenster. Feld und Tasten bleiben spielbar, jede Änderung ist sofort zu hören, auch in gehaltenen Tönen.
- Die Anzeige zeigt je Stimme die gespielte Höhe (Mitte), den gefundenen Ort (Punkt), die Abweichung in Cent und die gehörte Schwebung pro Sekunde.
- **Save as…** legt einen eigenen Klang an, der sofort bei allen drei Händen steht. Werksklänge bleiben unverändert; Änderungen an ihnen überstehen
  ein Neuladen, bis **Reset** gedrückt wird. Gespeichert wird im Browser (`xensonar.schwebwerk.sounds.v1`).
- **Mouse X adds** wirkt nur für die Maus und nur bei eingeschaltetem Timbre Gradient.
- **Grid follows** dehnt die Abstände des Rasters mit den Obertönen; der Referenzton bleibt.

## Aufbau

| Teil | Datei |
|---|---|
| Klangerzeugung, auch für den Prototyp | `src/ts/schwebwerk/engine.ts` |
| Klänge, Regler, Speicher | `src/ts/schwebwerk/sounds.ts` |
| Audio-Knoten, Noten, Gleiten, Sustain | `src/ts/schwebwerk/host.ts` |
| Editor | `src/ts/schwebwerk/editor.ts` |
| Anmeldung im Live Room, immer geladen | `src/mix/02b_schwebwerk.js` |

Der Rest liegt im Chunk `schwebwerk` und wird erst geladen, wenn ein Klang der Familie gewählt oder wiederhergestellt wird. Alle drei Hände teilen sich
einen Audio-Knoten mit drei Stereo-Ausgängen. Darum hören sie einander und laufen trotzdem getrennt durch EQ, Loop-Rec und Stems.
Die Synth-Registry kennt neu `edit(lane, soundId, choose)` und `changed()`; andere Familien können denselben Knopf benutzen.

## Gahjer im Live Room (Terrain)

Gahjer liest in der Spectral Forge eine Zeichnung: Jede Note umkreist ihren Ort in Zeit und Tonhöhe, und was die Bahn überquert, wird ihre Wellenform.
Im Live Room tritt das Spiel an die Stelle der Zeichnung. Jeder klingende Ton schreibt seine wirkliche Tonhöhe in eine Landschaft der letzten 11 Sekunden,
und die offenen Linien des Rasters stehen als Relief darin. Dieselbe Note klingt darum in einer anderen Stimmung oder nach einer anderen Melodie anders.

Übernommen sind Bahn, Faltung, Neigung, Drift, gegenläufige Bahnen für links und rechts, der gesicherte Grundton und der Rückfall auf den einfachen Klang
über leerem Grund. Neu ist die Verbindung: Eine Wellentabelle ist immer harmonisch und würde den gedehnten Klang zerstören. Darum werden nur die Stärken der
24 Teiltöne eines Umlaufs übernommen und auf die gedehnten Teiltöne gelegt. Die Phasen gehen dabei verloren, der Klang ist also verwandt, nicht gleich.
Der Blick geht nur zurück, weil es live keine Zukunft gibt; in der Forge läuft die Figur im Kreis.

Klänge: *Gahjer World*, *Gahjer Canyon*, *Gahjer Needle*, *Gahjer Fold*. Jeder andere Klang bekommt das Terrain über denselben Regler.

## Knackgeräusche und Lautstärke (behoben)

| Ursache | Lösung |
|---|---|
| Eine neue Note übernahm eine klingende Stimme schlagartig | Die alte wird in 4 ms ausgeblendet, dann beginnt die neue |
| Ein neuer tiefster Ton sprang in die Stereomitte | Er gleitet dorthin |
| Das Hold-Muster warf eine klingende Stimme auf andere Tonhöhen | Jede Tonhöhe hat ihre eigene Stimme und klingt aus |
| Der Begrenzer griff ohne Vorlauf zu, gemeinsam für alle Hände | 2,7 ms Vorschau, je Hand ein eigener |
| Zeigerschritte, Klangwechsel und Pegel sprangen | Sie werden geglättet |
| Tiefe Tasten waren bei gleichem Pegel viel schwächer zu hören | Ausgleich nach Gehörkurve, tiefe Töne bekommen mehr Obertöne |

## Grenzen

- Schwebungen über 24 pro Sekunde gelten als nicht mehr verfolgbar. Oberhalb von etwa 500 Hz bleibt die zweite Stimme deshalb oft, wo sie beginnt.
- Ist *Reach* größer als der kleinste Rasterschritt, können Nachbartöne zusammenfallen. Der Editor warnt dann. *Stretched Grid* bleibt nah am Raster.
- 20 Stimmen insgesamt, davon höchstens 6 für Partikel; eine Note mit zweiter Stimme zählt doppelt.
- Pan wirkt für diese Familie nicht, wie bei Psy Lab.

## Tests

`tests/schwebwerk_live.test.cjs`, `research/schwebwerk/engine.test.cjs`, im Browser `tests/e2e/schwebwerk_live.cjs`.

Die Erweiterung mit Keyboard- und Partikelanalyse ist in [Wechsellicht](SCHWEBWERK-WECHSELLICHT.md) beschrieben. Verdrängung, Wellenzug, Nachbild, wählbarer Anker und Langzeitrelief stehen in [Nachbild](SCHWEBWERK-NACHBILD.md).
