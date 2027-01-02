# Holomorph – Übergabe zum Echtzeit-Review

Basis ist `be91e483` auf `codex/f841-recovery-20261226`. Holomorph kam mit `24393c45`. Der Stand enthält das neu gebaute `index.html`. Die Integration in main steht noch aus.

## Was geändert wurde

- Jede aktive Spur behält ihren eigenen Stereo-Worklet und Hall. Ein gemeinsamer stiller Aufwärmlauf pro Worklet-Scope endet beim ersten echten Anschlag. Ab 88,2 kHz arbeitet der Kern mit der Geräterate, darunter mit doppelter Rate. Die Zeitkonstanten für Kin und Size orientieren sich an der Abtastrate.
- Der Ausklang einer verdrängten Stimme durchläuft denselben Dezimationsfilter wie die letzten Samples. Inaktive Engines übernehmen Reglerwerte vor dem nächsten Anschlag. Rise hält seine Historie im Bypass aktuell. Die Untertonteilung bleibt pro Stimme bis zum Loslassen erhalten. Bei starkem Abyss begrenzt eine spektrale Schätzung den Polradius, was die Klangfarbe ändern kann.
- Spurpegel wirken auch auf gehaltene Töne und Hall. Partikel übernehmen Helligkeit und Anschlaghärte pro Treffer. Vorgeplante Treffer starten am ersten Audioblock ab Fälligkeit. Beim Laden abgelaufene oder abgebrochene Noten entfallen.
- Stems gruppieren gleiche Familien wie angekündigt. Nodal berechnet Entwürfe unabhängig je Klang. Der Editor schützt Undo beim Import, erlaubt Intervalle für Kin A/B und meldet Speicherfehler. Psy Lab verhindert den Verlust des 501. Patches.

## Geprüft

`npm run typecheck`, `npm run typecheck:app`, `node tools/build.cjs --check` und alle sechs Architekturprüfungen waren grün. Die 14 Tests in `tests/holomorph*.test.cjs` sowie die gezielten Nodal-, Stem- und Paneltests bestanden. Chromium über localhost mit dem Probe-Build bestand `holomorph_live.cjs` und alle vier Teile von `sound_panels.cjs`. Hier war für die Browserläufe nur die Navigation von file auf localhost umgestellt.

`node tools/bench_holomorph.cjs` misst den isolierten Kern mit Node 24, 128 Frames und 1500 Messblöcken. Bei 24 Stimmen einschließlich acht leichten Partikelstimmen sank der Median bei 96 kHz von 1,348 auf 0,757 ms. 142 statt 788 Blöcke lagen über 1,333 ms. Bei 48 kHz waren es 75 statt 65 über 2,667 ms. Die geteilte Cloud-Maschine hat schwankende Laufzeiten. Diese Werte garantieren keine störungsfreie Wiedergabe.

## Offene Prüfungen in Reihenfolge

1. GitHub-Build und Desktop-Artefakte prüfen. Auf Ubuntu mit echtem Ausgang bei 48 und 96 kHz schnelle Akkordwechsel mit Partikeln, Pegel auf null während Sustain, Rise aus/an und Wechsel Oktave/Tritave testen. CPU-Spitzen am Gerät messen. Bei Bedarf zuerst die Last der Partikel reduzieren. Keine pauschale Klangreduktion ohne Hörvergleich.
2. Der zusätzliche Test `tests/omega_particle_selection_epoch.test.cjs` außerhalb der grünen CI-Liste scheitert bereits beim Extrahieren des alten Textmarkers `$2e=()=>{`. Er liest außerdem die frühere Backend-Datei. Auf die heutige Funktion in `src/rhythm/04_workspace_and_transport.js`, `readEntrophonBackend()` und den TS-Guard nach dem Vorbild von `tests/omega_async_sample_ownership.test.cjs` umstellen. Den Wechsel A → B → A mit ausstehendem Decode weiterhin tatsächlich ausführen. Der breitere lokale Testlauf war beim Sicherungspunkt noch nicht abgeschlossen.
3. Grenzfälle für Aliasing bei extremen Kombinationen aus Weave, Air und Abyss über weitere Tonhöhen und Abtastraten prüfen. Der Regressionstest kontrolliert ein konkretes Faltungsprodukt bei 4591 Hz. Die allgemeine Behauptung einer garantierten Aliasing-Grenze wäre zu weitgehend.
