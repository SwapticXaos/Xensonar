# GOLDEN-FX-01 · Wave Editor: Animationen für Golden Move (↓ Insert, Insert ↓, Mix Paste)

Rollback: der Commit davor. Zone: KALT (rein visuell, Wave Editor geöffnet). Kein Audio-Graph, kein PCM.
Status: CODE_PRESENT, BROWSER_CHECKED (1 neuer Test, Screenshots aus laufender Animation geprüft). Nicht gehört (nichts zu hören).

Beim Loslassen eines Golden Move spielt über der Loop-Mask-Wellenform eine kurze Animation (~1,3 s Insert, ~1,65 s Mix).
Grundlage ist ein Schnappschuss der Wellenform beim Drag-Start; die echte, schon geänderte Wellenform liegt darunter und wird am Ende eingeblendet.

- **↓ Insert / Insert ↓:** Der Block hebt als Karte mit goldenem Rand ab (die Quelle bleibt als gestrichelter Umriss zurück) → an der Einfügestelle reißt ein goldener Spalt auf, Funken → der Rest wird weggeschoben (leuchtende Bugwelle an der Vorderkante) → der Block springt im Bogen in den Spalt, schlägt mit Stauchung ein (Funken aus beiden Nähten, Schockfront läuft nach außen) → die Nähte glühen, ein Schweißlicht läuft einmal durch den Block.
- **Mix Paste:** Der Block hebt ab, die Quelle bleibt als Stille (Nulllinie) zurück → auf dem Flug glüht er orange auf, Glutspur → über dem Ziel heizt der „Ofen“ vor (orange Glut von unten, pulsierender Rahmen) → der Block senkt sich flimmernd (Hitzeflirren) hinein und wird **additiv** eingebacken, Glut steigt auf → kurzer Hitzeblitz, kühlt ab. Bei vertikalem Spurwechsel (GM02) wandert/streckt sich der Block in die Zielspur(en).

Nie klickbar (`pointer-events:none`); ein neuer Druck auf die Wellenform oder Schließen des Editors beenden die Animation, `prefers-reduced-motion` unterdrückt sie (der Schnappschuss wird trotzdem genommen: er ist auch die Vorlage für den Spektrum-Ghost beim Ziehen).
Dateien: `src/post-oct/015d-xen-wave-golden-fx-w01.js` (neu, im Chunk `wave-editor-ui`), Anbindung in `015d-xen-wave-ui-w01.js` (`playGoldenFx`), CSS `.xwe-golden-fx`.
Test: `tests/e2e/wave_golden_fx.cjs` (alle drei Modi, Overlay erscheint, räumt sich weg, genau eine Edit-Revision je Move).
