# PATCH SOUND-PANEL-01 · „Edit“ für alle Klänge, Partikel-Echo für alle Synths

Stand 2027-01-02.

## Ein Fenster für alle Familien

Rechts neben dem Klangnamen steht bei jeder Familie **Edit**. Es öffnet ein verschiebbares Fenster; gespielt werden kann weiter, jede Änderung ist sofort
im Klang. Ätherloom behält seinen eigenen Editor. Die bisherigen Räume (Nodal Center, Psy Lab, Entrophon, Sample Database) bleiben, wie sie sind.

| Familie | Im Fenster | Wo Änderungen bleiben |
|---|---|---|
| Classic | Teiltöne, Anschlag, Hüllkurve, Filter | Browser, auch ungesichert; Export/Import als Datei |
| Holomorph | alle Regler, Bild der Umlaufbahn | Browser, auch ungesichert; Export/Import als Datei |
| Psy Lab, Entrophon, Nodal | wichtigste Regler | erst mit **Save** / **Save as…**; ungesichert nur bis zum Neuladen |
| Samples | Abspielart, Tempo, Länge, Ende | je Spielweise, mit der Session |

Zahlenfelder nehmen Brüche (`3/2`), Faktoren (`1.5`), Cent (`702 ct`) und Schritte einer gleichen Teilung (`7\12`).

## Classic verstehen und neu bauen

Die eingebauten Classic-Klänge sind Code. `src/audio/05c_classic_sounds.js` liest diesen Code aus und macht ein Rezept daraus: je Teilton Intervall, Lautstärke,
Länge, Verzögerung, Wellenform und Filter, dazu der Anschlag. Bei Partikeln kommt dazu, wie Helligkeit und Härte des Ortes jeden Wert verschieben.

- Solange nichts geändert ist, spielt weiter der alte Code.
- Ein geändertes Rezept gilt **überall**, wo dieser Werksklang benutzt wird, bis **Reset**. **Save as…** macht einen eigenen Klang daraus und stellt den
  Werksklang wieder her.
- **Add partial**, **Remove last**, **Only the first** bauen den Klang um, **To the tuning** legt jeden Teilton auf das Raster.
- `tests/e2e/sound_panels.cjs classic` vergleicht für jeden eingebauten Partikel-Klang Rezept und alten Code, Ton für Ton.

## Partikel-Echo

Das Echo bekam nur die kurzen Töne der Partikel. Gehaltene Synths mit eigenem Audio-Knoten liefen daran vorbei. `__XenParticleEcho`
(`src/audio/03b_live_loop_recorder_bridge.js`) zweigt jetzt jede Partikel-Spur hinter ihrem EQ ab, mit einem Tor, das nur bei eingeschaltetem Echo offen ist.
Angeschlossen sind Ätherloom, Holomorph und Psy Lab. Wave Starter und Keyboard bleiben trocken. Der Tooltip nennt jetzt die Partikel.

## Aufbau

- `src/mix/01c_sound_panel.js`: `__xenSoundStore` (eigene Klänge und ungesicherte Änderungen) und `__XenSoundPanel` (öffnen, schließen, Spur wechseln). Immer geladen.
- `src/soundpanel/`: das Fenster und je Familie ein Modell. Chunk `soundpanel`, geladen beim ersten **Edit**.
- Neue Familie: `panelModels[providerId] = (lane) => PanelModel` (Typen in `src/ts/live/soundPanel.d.ts`) und `edit` in der Synth-Registry.

## Grenzen

- Sessions enthalten die eigenen Klänge nicht, nur ihre Namen. Das gilt auch für Ätherloom und Psy Lab.
- Pfeiltasten gehören im Live Room dem Spielzeiger. Regler: Maus, Bild auf/ab, Pos1/Ende oder Zahl eintippen.

## Größe

`index.html` wächst von 11,17 auf 11,28 MB. Das Budget in `tools/arch_check.cjs` und `tests/ts_bundle_and_storage_v2.test.cjs` steht jetzt bei 11,3 MB (vorher 11,2).
