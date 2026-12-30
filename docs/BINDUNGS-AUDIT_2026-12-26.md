# Bindungs-Audit, erster Durchgang (26.12.2026)

Frage: Wo hat XenSonar durch frühere Entscheidungen Beweglichkeit verloren, die es noch braucht? Leitsatz: größtmöglicher funktionaler Zusammenhalt bei möglichst wenig vorzeitiger Festlegung.

Dieses Dokument trifft **keine Architekturentscheidung**. Es hält fest, welche Bindungen messbar da sind, und beschreibt einen ersten umkehrbaren Versuch. Es ergänzt das Fähigkeiten-Inventar in `docs/agent-harness/`, das aus dem Quelltext gelesen wurde. Hier wurde an der laufenden Seite und am Quellbaum gemessen.

Nachmessen:

```bash
node tools/bindings/graph.cjs
```

```bash
node tools/bindings/reach.cjs
```

```bash
node tools/bindings/second_player.cjs
```

```bash
node tools/bindings/second_player_more.cjs
```

## Ergebnis

1. **Klangberechnung und Oberfläche sind weniger verschmolzen als vermutet.** Das Werkzeug findet nur 10 Funktionen, die zugleich React-Hooks benutzen und selbst Web-Audio-Knoten bauen. Die engere Bindung liegt beim Auslösen und beim Zustand: Wer spielt, stoppt und aufnimmt, steckt in Komponenten der Oberfläche.
2. **Vieles ist ohne Klick erreichbar.** Von 56 globalen Einstiegen aus dem Inventar sind 39 direkt nach dem Start da. 9 weitere kommen durch bloßes Nachladen über `__XenLazyLoader` hinzu, ohne Klick und ohne Raumwechsel. 8 fehlen auch dann.
3. **Die stärkste technische Bindung ist der gemeinsame Namensraum.** 252 Dateien (7,3 MB) teilen sich einen einzigen. Jede kann jeden Namen der anderen benutzen, ohne dass eine Schnittstelle das festhält.
4. **Eine schädliche Bindung ist bisher nicht nachgewiesen.** Es gibt keinen Anlass für einen großen Umbau.
5. **Eine Szene lässt sich fast ohne Oberfläche spielen.** Töne, Loops, Stoppen und Aufnehmen gehen ohne Bedienelement. Power, die Welle auf dem Spielfeld, der Zeiger für den Root Follow Loop und zwei Räume gehen nicht, siehe „Ergebnis des Versuchs“ und „Zweiter Teil“.

## Die Bindungen im Einzelnen

| Bindung | Befund | Einordnung | Umgang |
|---|---|---|---|
| Drums, Bass, Loops und Aufnahme an eine gemeinsame Uhr | `__XenLiveTempo` gibt allen denselben Takt | Essenziell | Erhalten |
| Räume an nachgeladene Pakete | 9 Einstiege erscheinen erst nach dem Laden, alle Pakete laden fehlerfrei ohne Raumwechsel | Produktiv | Erhalten. Wer sie ohne Oberfläche nutzt, muss vorher laden |
| Dateien an einen gemeinsamen Namensraum | 5.371 Verweise zwischen Bereichen (ohne React und Startcode). Von 115 verbundenen Bereichspaaren greifen 59 in beide Richtungen zu | Kontingent, Folge des früheren Gesamtbündels | Hinterfragen, nur dort lösen, wo ein Versuch es braucht |
| Zustand an fremde Dateien | 36 Variablen werden von einer anderen Datei beschrieben als der, in der sie stehen. Viele liegen beieinander, etwa zwischen `04_wave_worklet.js` und `05_live_voice_runtime.js` | Kontingent, vermutlich durch das Aufteilen großer Dateien | Kandidaten für kleine, einzelne Schritte |
| Fast alles an die Raum-Hülle | `src/app/forge/01_room_shell.js` hat 3.123 Zeilen. In R20 P2 hatte `App.tsx` schon 2.462 | Kontingent, geerbt | Nicht im Ganzen umbauen |
| Spielen, Stoppen und Aufnehmen an Komponenten | Im Versuch bestätigt für Power und Master Recorder. Den Root Follow Loop gab es auch in R20 P2 schon als Hook | Power: Hindernis für ein Spiel ohne Oberfläche. Übrige noch nicht verstanden | Form offen lassen, siehe Ergebnis des Versuchs |
| Werte an Durchreiche-Ketten | 481 Namen werden weitergereicht und nie benutzt | Überwiegend obsolet, einzeln zu prüfen | In kleinen Gruppen auflösen |
| Myzel-Enhancer an feste Werte | Regler entfernt, Werte wirken weiter im Klang | Noch nicht verstanden | Erhalten, bis der Klangbeitrag gehört wurde |
| Code an Tests | 34 sonst unbenutzte Deklarationen bleiben nur, weil ein Test oder Werkzeug ihren Namen nennt | Kontingent | Beim Aufräumen mitprüfen |
| Funktionen an alte Namen | „Go to Drum Machine“ lief über einen Arena-Namen | Obsolet | Gelöst in `fb50014` |

## Abgleich mit dem Inventar

- Sechs Einstiege, die dort als sofort nutzbar stehen, brauchen vorher einen Ladeschritt: `__XenDonorAccess`, `createRichTransferDSP`, `__XenWaveUIW01`, `__XenWaveDSPW01`, `__XenWaveRepairDSP`, `__XenWaveStructureDSP`.
- Drei Probeaufrufe ohne Klick antworteten richtig: Raster auf Bohlen-Pierce umstellen (Periode 1902 Cent), Bass-Ducking setzen, Lautheit eines Testtons messen. Das sagt nichts über die übrigen Einstiege.
- Die 8 fehlenden Einstiege sind nicht einzeln verfolgt. Einige entstehen erst bei Benutzung, etwa die Hold-Patterns.

## Was offen bleiben soll

- Ob der historische TypeScript-Baum, die heutige Struktur oder eine neu rekonstruierte die Vorlage ist. F841 vergleicht Funktionen und legt keine Struktur fest.
- Ob es ein `__XenAgentHarness` gibt und wie es aussieht. Eine feste Schnittstelle vor dem ersten echten Versuch wäre eine vorzeitige Bindung.
- Auch die Einordnung oben ist eine Arbeitshypothese.

## Versuch: der zweite Spieler

Ein Skript außerhalb der App soll ohne einen Klick eine kurze Szene bauen: Raster, Tempo, Drums, Bass, acht Takte aufnehmen. Es nutzt den vorhandenen Test-Build, ändert also nichts an der App.

- **Erkenntnis:** eine Liste der Stellen, an denen es ohne Oberfläche nicht weitergeht. Nur diese Bindungen sind ein Hindernis.
- **Danach entscheiden:** ob und wo eine Schnittstelle nötig ist.
- **Umkehrbar:** Der Versuch lässt sich löschen, ohne Spuren zu hinterlassen.

### Ergebnis des Versuchs

`node tools/bindings/second_player.cjs` hat die Szene gebaut und aufgenommen: Bohlen-Pierce, 96 BPM, eigenes Schlagzeug, eigene Basslinie. **Ein Klick war nötig: Power.**

| Schritt | Ohne Oberfläche? | Weg |
|---|---|---|
| Raster setzen | Ja, von außen | `__XenLiveGrid.set` |
| Tempo und Lautstärken | Ja, aber nur von innen | `__XenMainRoomSessionBridge.patch` |
| Eigenes Drum-Pattern | Ja, aber nur von innen | `__f52CommitSharedDrumGrid` |
| Eigene Basslinie | Ja, aber nur von innen | `Pce` und `patch` |
| **Power** | **Nein** | `setNexusActive` gibt es nur in der Raum-Komponente |
| Master Recorder | Nein, aber umgehbar | Start und Stopp gibt es nur in `src/audio/03_recorder.js` im Hook |
| Aufnehmen über den Stem Recorder | Ja, von außen | `__XenStemRecorder.start` und `stop` |
| Aufnahme als Klang auslesen | Ja, aber nur von innen | `__xenLongMasterPCM.readFrames`. Von außen geht sie an den Multitrack |

„Nur von innen“ heißt: Die Funktion braucht kein Bedienelement, ist in der ausgelieferten Seite aber nicht als globaler Name erreichbar. Das Skript nutzt dafür den Test-Build.

- **Gehört wurde, was geschrieben war:** 45 von 45 Bassnoten lagen auf der geschriebenen Tonhöhe. Der Bass saß 0,5 ms neben dem Drum-Raster. Die Aufnahme hatte keine Lücken und die Seite keine Fehler.
- **Gegenprobe:** `--try-switch` ergänzt in einer Wegwerf-Kopie einen einzigen globalen Schalter für Power. Danach lief dieselbe Szene ganz ohne Klick, mit denselben Messwerten.
- **Folgerung:** Klangerzeugung, Uhr und Aufnahme hängen nicht an der Oberfläche. Es fehlen Zugänge, kein Umbau. Ob und in welcher Form es sie geben soll, bleibt offen.
- **Grenze:** In einem normalen Browser verlangt der Ton immer eine erste Nutzergeste. Der Testbrowser hebt diese Regel auf.

### Zweiter Teil: Töne, Loops, Stoppen, Räume

`node tools/bindings/second_player_more.cjs` prüft jede Aktion am Klang: Es muss etwas zu hören sein und danach wieder still werden.

| Schritt | Ohne Oberfläche? | Weg |
|---|---|---|
| Ton, Psy Lab | Ja, von innen | `__xenDirectSynthNote`. Spielt sofort, nimmt keine Startzeit |
| Ton, Nodal | Ja, von innen | `__XenNodalLive`, `noteOn` mit genauer Startzeit |
| **Welle auf dem Spielfeld** | **Nein** | Enter-Taste. Die Startfunktion gibt es nur in der Raum-Komponente. Mit ihr hängen auch die Partikelklänge daran |
| Eigenen Loop übergeben | Ja, von außen | `__XenMultitrackInbox.send` |
| Loop spielen und stoppen | Ja, von innen | `patch` |
| **Root Follow Loop** | **Nein** | Spielt nur, solange der Zeiger über dem Spielfeld ist. Die Sperre ist Absicht, der Loop folgt dem Zeiger |
| Drums und Bass stoppen | Ja, von innen | `patch` |
| Alles stoppen | Ja, von außen | Raumwechsel zum Multitrack schaltet den Ton des Live Room ab |
| Zu Material Forge, Multitrack und zurück | Ja, von außen | `__XenSendToWaveEditor.navigate`. Nach der Rückkehr ist wieder Power nötig |
| **Zu Nodal Center und Psy Lab** | **Nein** | `navigate` lässt nur drei Räume zu. Seit dem 28.12. meldet es die übrigen als `not-allowed` |

- **Mit `--more` gebaut:** dieselbe Szene, dazu ein Loop von außen und eine Nodal-Melodie, Ton für Ton auf der gemeinsamen Uhr. 35 von 36 Melodietönen waren zur geschriebenen Zeit auf der geschriebenen Tonhöhe messbar, keiner wurde abgelehnt. Bass und Drums saßen auf 0,5 ms genau.
- **Stille Fehlschläge:** Zwei Wege tun ohne Meldung nichts: der Raumwechsel zu einem nicht zugelassenen Raum und ein Root Follow Loop, der nur per `patch` gewählt und nicht vorher mit `activatePrepared` geladen wurde. Für ein Spiel ohne Oberfläche ist das gefährlicher als eine fehlende Funktion.
- **Folgerung:** Es bleiben vier Zugänge, die fehlen: Power, Welle, Zeigerposition und zwei Räume. Die ersten drei liegen in derselben Datei, `src/app/forge/01_room_shell.js`. Ob sie gebaut werden, bleibt offen.
- **Nicht geprüft:** Halten und Glissando auf dem Keyboard, Drone, Effekte und die Arbeit innerhalb von Material Forge, Nodal Center, Psy Lab und Multitrack.

### Erster Zugang als Versuch: der zweite Zeiger (28.12.2026)

`src/post-oct/040-xen-second-pointer.js` gibt dem Root Follow Loop einen zweiten, unsichtbaren Zeiger. Solange er an ist, folgt der Loop ihm und spielt auch ohne Maus über dem Spielfeld. Maus und Tasten bleiben frei, Bass und Drone folgen weiter der Hand. Er ist standardmäßig aus und wird nicht gespeichert.

- **In der App:** Root-Follow-Fenster, Schalter „Second pointer · slow drift (experiment)“. Eine langsame künstliche Kurve steht für den zweiten Spieler oder einen Sensor.
- **Von außen:** `__XenSecondPointer.set(0 … 1)` (unten bis oben im Spielfeld), `drift(true)`, `release()`. Sprünge werden geglättet.
- **Gemessen** (`tests/e2e/second_pointer.cjs`): Zwischen zwei Positionen wanderte der Loop um 1502 Cent, verlangt waren 1516. Maus und Tasten verschoben ihn nicht. Nach `release()` folgte er wieder der Maus und verstummte ohne sie.
- **Entfernen:** die Datei, ihre Zeile in `source-manifest.json`, den Test samt Eintrag in `MEASURE_TESTS.txt` und die mit `SECOND-POINTER-01` markierten Stellen löschen.
- **Offen:** ob die Idee musikalisch trägt. Einen echten Sensor oder eine Brücke dafür gibt es noch nicht. Power, Welle und die zwei Räume haben weiter keinen Zugang.

## Grenzen der Messung

Der Bindungsgraph zählt nur direkte Namen, keine Zugriffe über `window` oder Objekte. Die Zahlen sind daher Untergrenzen. Die Namen in `reach.cjs` stammen aus dem Inventar, was dort fehlt, wurde nicht geprüft. Die App wurde nur beim Start gemessen, nicht beim Spielen.
