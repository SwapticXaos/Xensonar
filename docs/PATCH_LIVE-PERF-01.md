# PATCH LIVE-PERF-01 · Live Room: gleicher Klang, weniger Rechenzeit, keine kalten Stimmen

Stand 2027-01-01. Anlass: Der Live Room soll vor Publikum ohne Kratzer laufen.

## Ursache der Kratzer

Ein Audioblock (128 Frames) hat 2,7 ms (48 kHz) bzw. 2,9 ms (44,1 kHz) Zeit. Im Mittel lagen alle Engines weit darunter. Die Ausreißer
von 5 bis 14 ms kamen vom **Übersetzen des Codes während des Spiels**: Der Browser macht aus JavaScript erst nach einigen Durchläufen
schnellen Code und verwirft ihn wieder, sobald etwas zum ersten Mal vorkommt (eine Tonbiegung, ein anders geformtes Nachrichtenobjekt).

## Änderungen

| Bereich | Was | Ergebnis |
|---|---|---|
| Aetherloom (`src/ts/schwebwerk/engine.ts`) | Einstellungen in fester Form, Blockschleifen mit lokalen Werten, Stimmen paarweise | 20–28 % weniger Rechenzeit, Ausgabe bitgleich |
| Nodal (`02_synthesis_kernel.js`) | Blockweise statt samplweise Klangformung, Moden paarweise, flache Tabellen | 2- bis 4-mal schneller. `v1`-Klänge bitgleich, `v2` höchstens −156 dB Abweichung |
| Nodal (`04_audio_runtime.js`) | Notenoptionen in einer Form (`Tone`), Halte-Takt ohne Formwechsel | kein Verwerfen mehr durch andere Objektformen |
| Alle Engines | **Generalprobe** (siehe unten) | erste Töne laufen auf fertigem Code |

## Generalprobe

Jede Engine spielt ihre Tonarten einmal unhörbar (Gain 0) auf einem eigenen Prozessor derselben Klasse. Der schnelle Code gilt dann auch für
den echten. Dabei sind: Nodal (jeder neue Klang), Drums, Bass, PsyLab, Partikel. Aetherloom probt im eigenen Prozessor auf einer zweiten Engine.

`__XenRehearsal` (`src/audio/07b_live_voice_host.js`) ordnet die Proben:

- immer nur eine zur gleichen Zeit,
- nur wenn 1,5 s lang niemand Tasten, Maus, Touch oder MIDI benutzt hat,
- Abbruch bei der ersten Berührung, Neustart in der nächsten Pause,
- Änderungen am Audiograph nur in einer Pause.

Ohne diese Ordnung waren die Proben schädlich: Wer sofort nach POWER spielte, hatte 8–9 Aussetzer statt 0.

## Messwerte (Chromium, 4 Kerne ohne Grafikkarte, Drums + Bass + Partikel + 4 Tasten)

Aussetzer laut `AudioContext.playbackStats`, abwechselnd alter und neuer Stand:

| Fall | alt | neu |
|---|---|---|
| sofort nach POWER (15 Läufe) | 18 | 16 |
| nach 15 bis 17 s Ruhe, Startklänge | 24 in 18 Läufen | 0 in 9 Läufen |
| nach 15 s Ruhe, „Overtone Ripple“ (4 Läufe) | 0 | 0 |
| PsyLab-Klang mitten im Spiel laden (5 Läufe) | 5 | 0 |

Die zweite Zeile gilt für den Endstand. Ein Zwischenstand ohne Partikel-Probe und mit nur *einer* geprobten Haltetaste hatte noch 6 Aussetzer
in 13 Läufen: Was nur eine Stimme geprobt hat, ist für die zweite wieder neu.

**Grenzen:** In den ersten Sekunden nach POWER ist es so gut wie vorher, nicht besser. Für einen Auftritt: POWER drücken, Klänge wählen,
etwa 20 Sekunden nichts anfassen, dann spielen. Der C11-Kern hat keine eigene Probe. 0 Aussetzer auf dem Messrechner sind keine Zusage für
andere Geräte.

## Sonstiges

- Größenlimit von `index.html` von 11 150 000 auf 11 200 000 Byte angehoben (vorher 577 Byte frei, neuer Code rund 23 kB).
- Test: `tests/live_rehearsal.test.cjs`. Die Sollwerte der zehn Nodal-Klänge stammen aus dem alten Kern.
