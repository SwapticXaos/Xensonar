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

## Grenzen

- Schwebungen über 24 pro Sekunde gelten als nicht mehr verfolgbar. Oberhalb von etwa 500 Hz bleibt die zweite Stimme deshalb oft, wo sie beginnt.
- Ist *Reach* größer als der kleinste Rasterschritt, können Nachbartöne zusammenfallen. Der Editor warnt dann. *Stretched Grid* bleibt nah am Raster.
- 16 Stimmen insgesamt, davon höchstens 6 für Partikel; eine Note mit zweiter Stimme zählt doppelt.
- Pan wirkt für diese Familie nicht, wie bei Psy Lab.

## Tests

`tests/schwebwerk_live.test.cjs`, `research/schwebwerk/engine.test.cjs`, im Browser `tests/e2e/schwebwerk_live.cjs`.
