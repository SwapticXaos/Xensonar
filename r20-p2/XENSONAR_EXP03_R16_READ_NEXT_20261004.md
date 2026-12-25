# XenSonar EXP03 R16 — Read Next

Stand: 2026-10-04. Arbeitsbasis: R15 `349b3d07916e0259393274860225408d2b55536e`.
Branch: `exp03-r16-sample-voice-contract`.

## Was hier fertiggestellt wurde

R16 repariert die Zuständigkeit für einzelne Sample-Grains im bisherigen
Root-Follow-Sample-Renderer und reduziert dessen Timer-Aufwand. Der vollständige
Entwurf für den nächsten persistenten Sample-Pilot steht in
`XENSONAR_EXP03_R16_SAMPLE_VOICE_CONTRACT.md`.

- Ein Sample-Grain-Index wird pro Note nur einmal beansprucht. Wiederholte und
  überlappende Fenster erzeugen keine doppelten BufferSource-/Gain-Paare.
- Der Renderer verwirft verspätete Grains vor Node-Erzeugung. Originale
  Notenphase, Quellfortschritt und das Raster bleiben die Referenz.
- Notendauer und Tuning bilden die stabile Rasterreferenz der gestarteten Note;
  auch ursprünglich fehlendes Tuning bleibt dafür `null`.
- Sample-Sitzungen gehören zur stabilen Token-Ref plus Tokenwert, Context und
  Ausgang. Stop entfernt die Notenmetadaten ausdrücklich.
- Source und Grain-Gain verwenden im tatsächlichen Synth-Sample-Pfad den
  vorhandenen gemeinsamen Grain-Registrar/Reaper. Normale Ended-Belege räumen
  beide gemeinsam auf; der Panner bleibt noteneigen.

## Prüfungen und Aussagekraft

| Prüfung | Ergebnis |
| --- | --- |
| Neuer R16-Verhaltenstest | 12 Fälle PASS, mit eingefrorener R15-Referenz; R15-Doppelstart ist im Test ausdrücklich reproduziert. |
| R15-Gain-Scratch-Parität | PASS gegen die eingefrorene R14-Referenz. |
| Raw Resident Core / tatsächliche Bridge+Processor im Shell-Test | 19 / 7 Fälle PASS. |
| Raw Fragment Core / Worker+Bridge+Processor im Shell-Test | 6 / 14 Fälle PASS. |
| R14-Vorbereitung | PASS. |
| R12 aktive Pfadauswahl / R13 Material-Zuständigkeit | PASS. |
| Local Field / Audio-Node-Registry / Infrastruktur-Grenzen | PASS. |
| TypeScript-Diagnosen R15→R16 | 451→451; gleiche normalisierte Multimenge aus Datei, Fehlercode und Meldung. Geerbte Fehler bleiben bestehen. |
| `git diff --check` | PASS. |
| Core-Singlefile-Build | PASS mit `VITE_XENSONAR_RAW_RESIDENT_DEFAULT=1`. |
| HTML-Inspection / Budget | PASS; 3.606.529 Bytes bei 3.800.000-Byte-Grenze. |

HTML-SHA256:
`e22fd224d4d8eeb80a64adab10c9372a74edc59c943c0241578958a4e6e28a38`.
Gegenüber R15 wächst die Core-HTML um 659 Bytes.

Die normalen R16-Tests vergleichen Graph, Grain-Starts, Source-Offsets,
Playback-Rates, Stops und vollständige 160-Punkte-Gain-Kurven exakt mit R15.
Zusätzliche Fälle umfassen Pitch-/Gain-Felder, Ausschnitt, Tuning, flowing/grainy,
neue Tokens, Ref-Hüllen und Context-/Ausgangswechsel.

Das sind Planungs-/Graph-/Lifecycle-Belege. Es gab hier keine Browser-Hörprüfung,
keine physische Audioabnahme und keinen Nachweis, dass die allgemeinen
Instrument-Bursts damit bereits behoben sind. Der persistente Sample-DSP ist
noch nicht implementiert. Das bisherige Node-Paar pro rechtzeitigem Grain
existiert weiterhin. Der Full-App-Build bleibt durch die geerbte Xenpolar-
Quelllücke getrennt vom gebauten Core eingeschränkt.

## Reproduzierbare Befehle

```bash
npm run test:sample-voice-ownership:exp03
node tools/audio/test-sample-grain-envelope-scratch-r15.mjs
node tools/audio/test-raw-resident-exp03.mjs
node tools/audio/test-raw-resident-bridge-exp03.mjs
node tools/audio/test-raw-fragment-r5.mjs
node tools/audio/test-raw-fragment-bridge-r5.mjs
VITE_XENSONAR_RAW_RESIDENT_DEFAULT=1 npm run build:core-singlefile
npm run inspect:html
npm run assert:html-budget
```

## Nächster konkreter Auftrag

Den persistenten Sample-Pilot auf diesem Stand entwickeln. Zuerst PCM-/Note-Pool,
exacte Grain-/Gain-Referenz und bestätigte Besitzerübergabe gemeinsam festlegen.
Die adversarialen Anforderungen stehen im Vertragsdokument. Raw Resident liefert
wiederverwendbare Besitz-/Budget-/Freigabeprinzipien, sein Loop-DSP darf dabei
nicht still als identischer Sample-Voice-DSP eingesetzt werden.

Die erste Pilotaktivierung braucht einen Audiovergleich gegen den tatsächlichen
Browser-Renderer, insbesondere für Resampling, Ausschnitt-Enden und Stereo-Pan.
Danach folgen Shared Aux und die gemeinsame frühe Zulassung nach den bekannten
Backend-Kosten. Diagnosen bleiben punktuelle Regressionsevidenz.
