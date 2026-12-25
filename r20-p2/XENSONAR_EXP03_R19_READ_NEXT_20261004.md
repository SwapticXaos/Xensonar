# XenSonar EXP03 R19 · Arbeitsgrundlage für die Fortsetzung

Stand: 4. Oktober 2026. Vorgänger: R18, Commit `976f19dced3f229e292b639a438ca37863d82227`. Arbeitsbranch: `fix-r19-loader-off`.

Die Zusatzbefunde aus „XenSonar – Zusatzbefunde für den bestehenden Work-Chat.md“ sind auf dem bestehenden R18-Projekt umgesetzt. R19 ersetzt weder die musikalische Architektur noch den Resident-DSP. Es repariert den eingebetteten Modul-Ladeweg und die Effektsteuerung im OFF-Zustand.

## Welche Datei verwenden?

| Datei | Raw Resident | Sample Resident | Particle Resident | Zweck |
|---|---|---|---|---|
| `Xensonar_EXP03_R19_NORMAL_CORE.html` | an | aus | aus | Normaler CORE-Stand mit Reparaturen |
| `Xensonar_EXP03_R19_PARTICLE_PILOT_CORE.html` | an | aus | an | Partikel-Worklet isoliert vom Sample-Piloten |
| `Xensonar_EXP03_R19_WORKLET_PILOT_CORE.html` | an | an | an | Kombinierter Sample-/Partikel-Pilot |
| `Xensonar_EXP03_R19_LADERTEST.html` | Modulprüfung | Modulprüfung | echte Bridge-Vorbereitung | Stiller Browser-Ladetest mit genauer Fehlerphase |

C11-Auswahl und die bisherige Eignungsprüfung bleiben bestehen. Ein Wave-Attack mit `custom-gradient-graph` wird weiterhin nicht in einen musikalisch ungleichwertigen C11-Pfad gezwungen. Die Pilot-Dateien sind weiterhin Pilotstände: Native Klang-/Latenzqualifikation aus R17/R18 wird durch einen erfolgreichen Modul-Ladevorgang nicht ersetzt.

## Reparaturen

1. **Gemeinsamer Worklet-Ladeweg.** `src/core/audio/inlineWorkletLoader.ts` übernimmt die bereits in C11 vorhandene Transportreihenfolge: `file:` versucht DATA zuerst und danach Blob; andere Laufzeiten versuchen Blob und dann DATA. C11, Raw, Sample und Particle verwenden diese Funktion. Die registrierenden Bridges behalten ihre eigenen Kontext-Promises; parallele Vorbereitung erzeugt keinen zweiten Modul-Ladevorgang für dasselbe Modul und denselben Kontext. Fehlgeschlagene Promises werden weiterhin entfernt. Blob-URLs werden erst nach Abschluss von `addModule` freigegeben.
2. **Partikelfehler unterscheiden.** Live- und pensionierte Partikel-Diagnosen enthalten `preparePhase` und `lastError`. Modul-, Worker- und Node-/Bankfehler werden nicht mehr alle als `particle-prepare-error` zusammengefasst. Der tatsächliche Fehlertext überlebt auch die Freigabe eines fehlgeschlagenen Owners.
3. **Kalte Effekte bleiben kalt.** OFF erzeugt weder die jeweiligen Effektgraphen noch deren LFOs, Kurven und Sends. Collective Memory erzeugt nur die aktiv gespeisten Quellen. Auch später aktivierte Effekte werden korrekt mit bestehenden Drone-/Myzel-Bussen verbunden. Von Warmup retained Ensure-Callbacks lesen den aktuellen UI-Zustand.
4. **Warme Effekte werden einmal geparkt.** Die OFF-Prüfung liegt vor Snapshot-/Body-Lesen, Schwarmanalyse, Intent-Ableitung, Kurvenberechnung und Parameter-Fanout. Die Parkinformation folgt dem Geräteobjekt über Scheduler-Neuaufbauten hinweg. Collective Memory, Spiral und Myzel schließen die Eingänge, behalten aber ihre Tail-Parameter. Schwarm interpretiert im Bypass nicht seinen alten `lastState` erneut. Transient Drive schließt seinen Ausgang auf echtes Null. Enter/Hold erhält seine bisherige Deaktivierung einmalig, ohne wiederholte OFF-Updates.
5. **OFF-Sends verbrauchen keine neuen Wave-/Particle-Aux-Slots.** Ein gemeinsames Aktivitätsregister filtert ausgeschaltete beziehungsweise nicht gespeiste Rack-Sends. Wave-Kataloge und deren Prefixes werden bei Aktivitätsänderung auch dann aktualisiert, wenn die Node-Identität gleich bleibt. Bereits ausgegebene Kataloge werden nicht verändert. Partikel-Ziele werden nach dem Ensure-Schritt aufgelöst; der erste Attack nach kalter Aktivierung sieht dadurch die inzwischen existierenden Nodes.
6. **Scheduler hängt nicht mehr an Spiral.** Ein absichtlich nicht erzeugtes Spiral-Gerät stoppt weder Mastersteuerung noch Audio-Tap oder die anderen Kontrollaufgaben.

## Was ist tatsächlich belegt?

- `npm run test:repair:r19` besteht: 9 Transportfälle, 11 Effekt-/Schedulerfälle, 21 Partikel-Bridgefälle, 7 Raw-Bridgefälle, 14 Fragment-Bridgefälle und 18 Sample-Bridgefälle; **80 Fälle**. Dazu **48 genaue Vergleiche** eingeschalteter Effektgeräte gegen eingefrorenen R18-Code.
- Die file:-Bridgeprüfungen akzeptieren ausschließlich DATA-Modul-URLs und verwenden die echten generierten Worker-/Processor-Bundles im instrumentierten Host. Datenübertragung, Receipts, Fences, Claims, Fehlerfreigabe und späte Vorbereitung sind getestet.
- Nach einmaligem warmem OFF entstehen in 300 weiteren Steuerungsdurchläufen keine zusätzlichen AudioParam-Kommandos, Analyse-Lesevorgänge, Kurven oder Nodes. Das gilt auch bei Scheduler-Neukonstruktion. OFF/ON verwendet dieselben Graphen und nimmt echte Steuerung und Analyse wieder auf.
- Partikel-Core, Sample-Core, Raw-Core, Sample-Stimmenbesitz, R12/R13/R14, Live-Instrument-Suiten, tatsächliche Live-Responsiveness-Suiten und Wave-Auswahl-/Admission-Tests bestehen. R7-Myzel-Intent und R8-Kurvenparität bestehen ebenfalls. Die allgemeine Myzel-Intent-API behält ihre bisherigen Terminierungs-/OFF-Verträge; das neue tail-erhaltende Parken wird gezielt durch den UI-Scheduler verwendet.
- Keine zusätzlichen TypeScript-Diagnosen gegenüber R18: Hauptkonfiguration 451 → 451, App-Konfiguration 19 → 19; jeweils identische normalisierte Diagnosemenge. Die vorhandenen Projektfehler sind damit nicht als behoben ausgewiesen.
- Die drei Produktions-CORE-Dateien sind vollständig eingebettet, ohne externe Script-/Stylesheet-Tags und ohne React-/Vite-Entwicklungstokens. Alle liegen unter 3.800.000 Bytes. Genaue Größen und Hashes: `R19_BUILD_VALIDATION.json`.
- `git diff --check` und Syntaxprüfung der eingebetteten Ladetest-JavaScript-Datei bestehen.

**Noch offen:** Diese Sitzung hat keinen nativen Browser-Audiolauf ausgeführt. Die zuvor beobachteten rund 600 Legacy-BufferSources/Gains pro Sekunde werden daher nicht als bereits gemessen beseitigt ausgegeben. Der Raw-Ladefehler ist im Code gezielt repariert; echte Ownership und CPU-Entlastung müssen anhand eines neuen Browser-Diagnosestands bestätigt werden. Der Partikel-Ladetest prüft auch den unveränderten Worker-Ladeweg und meldet eine eventuell verbleibende Worker-Ursache getrennt.

Ein warmer OFF-Graph bleibt für Nachklänge erhalten und kann im Audio-Thread weiterhin Arbeit verursachen. Die nachgewiesene Null bezieht sich auf wiederkehrende **Effektsteuerung**, nicht auf die gesamte Web-Audio-Last. Kaltes OFF erzeugt hingegen keinen solchen Effektgraphen. Master, Tap und eigentliche Instrumentquellen sind davon unabhängig.

Der übernommene statische Keyboard-Test `tools/audio/test-protected-keyboard-routing-400-3.mjs:42` erwartet weiterhin einen Text, der bereits in R18 fehlt. Diese Assertion bleibt rot; die tatsächlichen Responsiveness-Tests bestehen. Es wurden keine Keyboard-/Owner-Regeln geändert, um diese Textprüfung grün zu machen.

## Vollständiger Fortsetzungsstand

`Xensonar_EXP03_R19_CHECKPOINT.zip` enthält die drei Spieldateien, den Ladetest, Quellprojekt-ZIP einschließlich der bestehenden Dependencies, vollständige Git-Historie als Bundle, R18→R19-Patch, beide R19-Dokumente, Zusatzbefunde, Prüfprotokolle und SHA256-Manifest. R18 bleibt unverändert in der Historie erhalten.

Zum Fortsetzen zuerst dieses Dokument, danach `XENSONAR_EXP03_R19_REPAIR_NOTES.md` lesen. Im Quellprojekt sind `npm run test:repair:r19`, `npm run test:particle-resident:exp03`, `npm run test:sample-resident:exp03` und `npm run test:live-instrument` die relevanten Einstiegspunkte. Das Projekt ist kein neu erfundenes Minimalprojekt.

## Nächster sachlicher Entwicklungsschritt

Ein neuer nativer Diagnosestand soll zuerst bestätigen: Raw `ready/owned` statt Modulfehler; Particle `ready` statt Vorbereitungsfehler; tatsächliche Verteilung Legacy/Resident; OFF-Aux-Ziele verschwinden; erneutes Aktivieren behält den direkten Attack. Erst danach lässt sich anhand gleicher Spielszenarien belastbar vergleichen, wie viel Audio-Thread-/Main-Thread-Arbeit entfällt. Wenn Worker nach dem Modulfix weiterhin scheitern, liefert R19 deren Phase und Originalmeldung, statt einen AudioWorklet-Fehler zu suggerieren.
