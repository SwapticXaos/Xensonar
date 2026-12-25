# XenSonar EXP03 R19 · Reparaturnotizen

## Befund und Entscheidung

Der Zusatzbefund zeigt eine relevante Asymmetrie: Im selben lokalen Browserlauf lädt C11 erfolgreich ein eingebettetes DATA-Modul, Raw Resident lädt dagegen ausschließlich über Blob und scheitert bereits vor Ownership. Die musikalische Quelle, Rate, Kanalzahl und der Banketat erklären diesen konkreten Fehler nicht. R19 vereinheitlicht deshalb den Transport, statt Grain-Programme oder DSP-Eignung zu erweitern. Particle und Sample verwendeten denselben Blob-only-Ansatz und nutzen nun denselben gemeinsamen Loader.

Partikeldiagnosen unterschieden bislang nicht zwischen einem Fehler in `addModule`, Worker-Erzeugung und Worklet-Node-/Bankübergabe. Der Modulfehler ist deshalb für Particle eine plausible Ursache, jedoch nicht rückwirkend bewiesen. R19 bewahrt die Phase und Originalmeldung, einschließlich pensionierter Owner. Worker-Format, Quelle, Bankvorbereitung und DSP sind unverändert.

OFF ist in einem Instrument ein musikalischer Übergang. Ein Delay-/Feedbackgraph besitzt noch einen Signalzustand, nachdem keine neuen Ereignisse mehr hineingehen. R19 beendet die Eingangs- und Kontrollarbeit, ohne die graphinternen Tail-Parameter zwangsläufig auf Null zu setzen. Das ist der Grund für zwei verschiedene Zustände: kaltes OFF ohne Graph; warmes OFF mit einmal geschlossenem Eingang und stehenbleibendem Tail-Graph. Das ist ausdrücklich kein Beleg für null Audio-Thread-CPU bei warmem OFF.

## Loader-Eigentum

Der gemeinsame Loader registriert keine globale Namenstabelle und übernimmt keine Voice-Ownership. Die bestehenden C11-/Raw-/Sample-/Particle-Caches bleiben Eigentümer ihrer Kontext-Promises. Ein Modulfehler wird nicht in einen spielbaren Owner umgedeutet. Die Resident-Fences, Stop-/Release-Receipts, Übertragungsbuffers, Route-Refcounts und gemeinsamen PCM-Credits bleiben unverändert. Eine fehlgeschlagene Partikelvorbereitung gibt ihren Etat frei; bereits übergebene Bänke werden weiterhin erst nach bestätigter Freigabe beziehungsweise geschlossenem Kontext verrechnet.

Im file:-Hosttest wird jede Blob-Modul-URL abgewiesen. Die echten generierten Module registrieren beim DATA-Transport ihre tatsächlichen Prozessornamen. Die vollständigen Bridge-Suiten testen außerdem Ready/Owned, Stall, verspätete Vorbereitung, Stop und Bank-Credits. Diese Tests simulieren den Host; sie sind keine physische Browser-Latenzmessung.

## OFF-Steuerung

`fxRouteActivity.ts` enthält die Aktivitätsmetadaten für Rack-eigene Sends und Parkzustände nach Objektidentität. Diese Informationen werden nicht als Audioevents gepuffert. Auf jedem Render wird die aktuelle Routingabsicht markiert; Ensure-Funktionen markieren auch frisch erzeugte Sends. Übernommene Ensure-Callbacks lesen die aktuellen Args über einen Ref, sodass eine anfangs ausgeschaltete Quelle später korrekt aktivierbar bleibt.

Die relevanten Source-Sends gelten bei `enabled && send > 0.002` als gespeist. Myzel verwendet seinen bisherigen Parallel-Schwellwert. Collective mit Send Null erzeugt keinen neuen Analysegraphen allein wegen eines hohen Wet-Reglers; ein bestehender Tail darf trotzdem weiterlaufen. Enter/Hold berücksichtigt weiterhin die Hold-Bedingung im Wave-Katalog.

- Collective parkt individuelle Eingänge und liest nur aktive Geräte. Globales OFF parkt das Geräteverzeichnis einmal und leert den Monitor einmal.
- Spiral parkt die Sends vor dem Lesen dynamischer Felder. Seine Modulatoren werden nicht zerstört oder neu gestartet; der Tail und die laufende LFO-Phase bleiben erhalten.
- Transient beendet Body-/Myzel-Rechnung und Kurvenarbeit vor dem allgemeinen Parameterpfad. Sein OFF-Ausgang ist echtes Null statt des bisherigen 0.0001-Rests.
- Enter/Hold führt die vorhandene Abschaltung einmal aus, statt in jedem Kontrolltick dieselben Parameter zu schreiben.
- Schwarm schließt die Eingänge und setzt Bypass einmal. `setParams` wendet im Bypass nicht mehr den alten `lastState` auf Filter, Delay und Feedback an. Aktivieren verwendet denselben Engine-Graphen.
- Myzel besitzt ein separates Parkverfahren, das nur die fünf Eingänge schließt und die Applied-Target-Caches entsprechend aktualisiert. Seine allgemeine Intent-API und die bestehenden Future-/Rewind-/Fehlerverträge bleiben bestehen; das ist durch die R7-Suite abgesichert.

Die Parkinformation ist graphgebunden, nicht nur eine lokale Variable in einer neu erzeugten Scheduler-Factory. Dadurch bleiben gewöhnliche UI-Renders und Scheduler-Neustarts im OFF-Zustand ohne erneuten Fanout. Erfolgreiche ON-Steuerung entfernt die Parkmarkierung und stellt die aktuellen Zielwerte wieder her.

## Routing und Attack

Die Wave-Prefix-Kataloge vergleichen die effektiven aktiven Node-Ziele. Bei gleicher Topologie wird der bereits gebaute Katalog wiederverwendet, ohne einen neuen Argument-Wrapper pro Attack anzulegen. Bei OFF/ON entsteht ein neuer Katalog; ein bereits ausgegebener Katalog wird nicht mutiert. Somit verlieren bereits reservierte Stimmen ihre Route-Identitäten nicht rückwirkend.

Partikel lösen ihre Aux-Ziele nach dem Ensure-Schritt auf. Zuvor konnte ein kaltes, soeben aktiviertes Gerät zwar erzeugt werden, aber der schon davor gelesene Target-Snapshot enthielt noch Null. Die kompakte Zielliste beseitigt außerdem ausgeschaltete Sends und Null-Lücken vor der Budget-/Routingwahl. Unbekannte externe Ziele behalten ihren bisherigen Vertrag.

R19 verändert keine Particle-Oszillatorbank, Filterkoeffizienten, Attack-/Release-Marken, PCM-Interpolation, Grain-Lattice, Voice-/Port-Kapazität oder Eigentumsfence. Er fügt keinen Lookahead, keine nachträglich wiederholten Noten und keine neue Verzögerung zum direkten Tonpfad hinzu. Die vorhandenen 296 eingefrorenen Partikel-Preset-/Achsenvergleiche sowie Core-/Bridge-/Live-Regressionen bestehen. Die 48 neuen R18-Vergleiche prüfen komplette eingeschaltete Effektgraphen, Parametertraces und Float32-Kurven.

Bei aktivierenden Sends bleiben die bestehenden Steuerungs-/Glättungsintervalle erhalten. „Attack unverändert“ bedeutet hier unveränderte direkte Tonerzeugung und Hüllkurve; es behauptet weder gemessene End-to-End-Latenz noch sofort vollständig aufgeblendete Parallel-FX.

## Reproduzierbarkeit und Grenzen

Alle drei CORE-Dateien verwenden identischen R19-Quellcode; lediglich Sample-/Particle-Pilot-Flags unterscheiden sich. Raw ist in allen drei Varianten wie bisher standardmäßig an. Der CORE-Buildumfang bleibt bestehen; der übernommene vollständige Xenpolar-Buildstand und seine bekannten Lücken wurden nicht als behoben ausgegeben.

Prüfergebnisse sind im Checkpoint unter `verification/` enthalten. Haupt-/App-Type-Diagnosen sind jeweils exakt zum R18-Vorgänger verglichen. Die geerbte statische Keyboard-Assertion ist separat dokumentiert und nicht als erfolgreicher Test geführt. `R19_BUILD_VALIDATION.json` enthält tatsächliche Bytezahlen, Hashes und Einbettungsprüfung.

Der stille Ladetest ist eine eigenständige lokale HTML-Datei. Er lädt C11/Raw/Sample mit dem echten gemeinsamen Loader und startet die echte Particle-Bridge einschließlich Worker und Bank-Ready-Receipt. Er enthält keinen Tonauftrag, sendet keine Daten und schließt anschließend seinen Kontext. Sein JavaScript wurde gebaut und syntaxgeprüft; er wurde hier nicht im nativen Browser ausgeführt. Frühere Fehlversuche desselben Testfensters führen nicht zu falschen Fehlern eines späteren Durchlaufs.

Nicht behauptet werden eine bereits gemessene CPU-Reduktion, eine browserübergreifend qualifizierte Klanggleichheit der Sample-/Particle-Piloten oder ein vollständig kostenloser warmer OFF-Audiograph. Die Zusatzbefunde liefern keine per-Effekt-CPU-Messung; R19 erfindet daher keine Rangliste der teuersten Effekte.
