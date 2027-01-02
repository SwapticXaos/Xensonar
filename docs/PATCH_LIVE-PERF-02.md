# PATCH LIVE-PERF-02 · Aetherloom und Holomorph: gleiche Klänge, weniger Rechenzeit

Stand 2027-01-02. Anlass: Im Live Room knackst es gefühlt wieder häufiger als vor der Einführung von Aetherloom (Schwebwerk) und Holomorph.

## Ursache

Verglichen wurde der Stand unmittelbar vor Aetherloom („davor“) mit dem Stand vor diesem Patch („bisher“): gleiche Seite, gleiches Spiel
(Drums, Bass, Zeiger, vier Tasten), Chromium ohne Bildschirm.

- **Die alten Klänge sind nicht teurer geworden.** Audio-Thread 18,3–18,4 % davor, 18,3–18,8 % bisher.
- **Die neuen Klänge kosten etwa das Doppelte**, wenn alle drei Spuren sie spielen: 36–44 % des Audio-Threads.
- Nach dem Zurückschalten auf Classic rechnet nichts heimlich weiter (19,5 %).
- Die Signale selbst haben keine Sprünge: kein Treffer beim Stehlen, Loslassen und Biegen von Stimmen. Die Kanten in „Undertow“ gehören zur
  Wellenform; sie kehren im festen Muster über vier Schwingungen wieder.

Die Knackser sind demnach Aussetzer: Ein Block wird nicht rechtzeitig fertig. Das wurde hier gemessen, nicht auf dem Gerät des Autors.

## Änderung

Die Schleifen über jedes einzelne Sample laufen als fertig übersetzter SIMD-Code (WebAssembly, zwei Werte zugleich). Steuerung und Klanglogik
bleiben in JavaScript/TypeScript.

| | Quelle | eingebettet in | Bau |
|---|---|---|---|
| HOLO-SIMD-01 | `native/dsp/holomorph_simd.cpp` | `src/holomorph/02b_simd.js` | `tools/native/build_holomorph_wasm.sh` |
| AETHER-SIMD-01 | `native/dsp/schwebwerk_simd.cpp` | `src/ts/schwebwerk/simd.ts` | `tools/native/build_schwebwerk_wasm.sh` |

- `src/ts/core/wasmModule.ts` macht aus dem Text ein Modul. Kann der Browser kein SIMD, liefert es `null`, und dieselben Schleifen laufen in
  JavaScript weiter.
- Aetherloom liest die Farbe aus der Landschaft außerdem in einer flachen Schleife statt über Funktionsaufrufe je Punkt.

## Wirkung

Rechenzeit in Node, Anteil am Zeitbudget eines Blocks:

| | bisher | jetzt |
|---|---|---|
| Aetherloom, Mittel je Klang | 4,9–21,7 % | 3,7–18,9 % (13–29 % weniger) |
| Holomorph, je Klang | | 20–45 % weniger |

Im Browser, drei Spuren mit neuen Klängen, auf zwei Prozessorkerne begrenzt, 12 s Spiel, je zwei Läufe:

| | Audio-Thread | Aussetzer |
|---|---|---|
| Aetherloom bisher | 40,0 / 41,3 % | 0 / 0 |
| Aetherloom jetzt | 34,4 / 36,2 % | 0 / 1 |
| Holomorph bisher | 43,8 / 44,1 % | 51 / 22 |
| Holomorph jetzt | 39,0 / 40,1 % | 7 / 0 |
| Classic davor | 22,2 / 22,4 % | 39 / 102 |
| Classic jetzt | 21,6 / 21,8 % | 6 / 1 |

Auf **einen** Kern begrenzt ist der Rechner mit beiden neuen Synths auf allen drei Spuren weiterhin überfordert: Der Ton setzt fast
durchgehend aus, vorher wie nachher. Die Läufe schwanken stark; kleine Unterschiede bei den Aussetzern besagen nichts.

Klangunterschied zur JavaScript-Fassung: Holomorph höchstens 1,2e-7. Bei Aetherloom meist unter 1e-7; die Stimmen hören aufeinander und
bewegen sich, darum wachsen letzte Stellen bei einzelnen Klängen über Sekunden (Hollow Drift 4e-3 nach 9 s). Die JavaScript-Fassung weicht von
der bisherigen höchstens 6e-8 ab.

## Desktop-Versionen

Snap und heruntergeladene Version zeigen dieselbe `index.html` in Chromium (Electron) und bekommen die Beschleunigung ohne eigene Arbeit. Gemessen wurde
sie dort nicht. Der Tonpuffer ist dort wählbar (256 bis 2048, Vorgabe 512).

## Tonpuffer im Browser (LIVE-BUFFER-01)

Im Kopf des Live Rooms steht im Browser „Audio buffer“ mit `Shortest` (Vorgabe, wie bisher), `20 ms` und `40 ms`. Ein längerer Puffer
überbrückt verspätete Blöcke, dafür sind Tasten und Zeiger etwa um diese Zeit später zu hören. Der Browser legt den Puffer fest, wenn die App
beim Laden ihren AudioContext anlegt. Eine Änderung gilt darum erst nach dem Neuladen (Knopf daneben). Die Wahl bleibt gespeichert
(`xensonar.live-audio-buffer.v1`). Die Desktop-App zeigt sie nicht, sie hat ihre eigene im Desktop-Menü. Code: `src/ts/runtime/liveBuffer.ts`.

- Messung mit Classic auf einem Kern:
  10 ms 138/186 Aussetzer, 20 ms 76/70, 40 ms 36/0. Die ausgefallene Zeit sank bei 20 ms kaum (1,4–1,9 s auf 1,4–1,5 s), bei 40 ms in einem
  von zwei Läufen auf 0.

## Offen

- Bei Aetherloom liegt der größte Rest in der Steuerung je 32 Samples (`emit`, `hear`, `colour`).

Tests: `tests/worklet_simd.test.cjs`, `tests/live_buffer.test.cjs`, `tests/e2e/live_buffer.cjs`. Messung: `node tools/bench_holomorph.cjs`.
