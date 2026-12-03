# LIVE-HOT-02 · Legacy-Klänge im Live-Raum: halbe Kernel-Kosten, kein Kernel-Neubau pro Anschlag

Stand 2026-12-03. Anlass: Audio-Kratzer unter Last im Live-Raum mit Thunder (Exact) + Legacy-Sound **Bell Tone** auf der Klaviatur,
Psy-Lab-Wellenstarter, Dust-Partikel, Root Follow Loop (Raw Audio), Drums + Bass, ohne Material-Track.

Parent: `7ffefc2` (`index.html` 9 789 601 Bytes, sha256 `cab41ae4…786d`). Rollback: `7ffefc2`.
Neu: `index.html` 9 794 871 Bytes (**+5 270 Bytes**), sha256 `617c0b4e…00bd`.
Zone: **HEISS** (Audio-Thread: C11-Worklet und eingebetteter WASM-Kern).
Status: CODE_PRESENT, BROWSER_CHECKED (headless Chromium, Audio-Thread-CPU aus `/proc`), **nicht gehört**, Firefox nicht geprüft.

## Messung (Audio-Thread des Renderers, „Realtime AudioWorklet“, CPU-Anteil der Wandzeit)

| Szenario | vorher | nachher |
|---|---|---|
| Power, Standard-Groove (Drone + Drums + Bass laufen ab Power) | 15 % | 15 % |
| Bell-Klaviatur: 3 Tasten anschlagen und halten, erste 2 s | 42 % | 25 % |
| Bell-Klaviatur: 12 kurze Anschläge / s | 42 % | 24–25 % |
| **Gesamtes Setup** (Drums+Bass, RFL, Partikel, Wellenstarter gehalten, 12 Anschläge / s) | **46–47 %** | **33–34 %** |
| zum Vergleich: Nodal-Sound statt Bell, 12 Anschläge / s | 17 % | 17 % |

Gehaltene Töne (Thunder-Schritte aus fertigem PCM) kosteten schon vorher nur 1–3 %. Teuer waren der **Anschlag** und die **Stimme selbst**.

## Ursache 1: ein kompletter Kernel pro Anschlag (Worklet)

Thunder Exact spielt Wiederholungen einer gehaltenen Taste aus vorgerenderten Stems („tap“). Für jede Geste legte der C11-Worklet
dafür einen **neuen WASM-Kern** an – auf dem Echtzeit-Thread:

- `WebAssembly.compile` des ganzen Moduls (die INIT-Nachricht trägt `wasmBytes`, kein kompiliertes Modul),
- neue Instanz mit **32 MB** linearem Speicher, `init_profile` (≈ 6 ms) und Kopie von Wave-Bank + tanh-Tabelle (3,6 MB, ≈ 3 ms),
- 10 Kanalpuffer über die volle Stemlänge (bei Bell ≈ 1 MB), obwohl ein Legacy-Klang 1–2 Busse belegt,
- nach dem Rendern `destroy()`: die 32 MB gingen an den Garbage Collector.

≈ 10 ms am Stück bei 2,7 ms pro Audio-Block – ein sicherer Aussetzer pro Anschlag – plus Speicherchurn (12 Anschläge/s ≈ 380 MB/s).
Bei kurzen Anschlägen wurde der Stem zudem nie benutzt (Taste vor dem ersten Hold-Schritt losgelassen), aber voll mitgerechnet.

### Änderungen (`src/audio/entrophon/02_worklet_and_voice_backend.js`, eingebetteter Worklet `T8`)
- **Modul einmal kompilieren** (`WeakMap` je `wasmBytes`).
- **Residente Producer:** bis zu drei Kerne bleiben am Leben und werden wiederverwendet. `panic()` setzt einen Kern auf einen Zustand
  zurück, der **bit-identisch** zu einem frischen Kern rendert (geprüft für alle Legacy-Sounds und Entrophon, auch direkt nach einem
  abgebrochenen Job). Mehr gleichzeitige Vorbereitungen bekommen wie bisher einen temporären Kern.
- **Stem-Cache:** ein Stem ist eine reine Funktion des Programms (Record-Wörter ohne Token/Epoche/Frame, plus Offsets). Gleiches
  Programm → derselbe fertige Stem, ohne Producer und ohne Rendern. FNV-1a-Schlüssel + vollständiger Wortvergleich (keine
  Kollisionsrisiken), LRU, höchstens 24 MB / 256 Programme. Hinweis: der Pegel eines Records hängt von der aktuellen Polyfonie ab,
  daher trifft der Cache vor allem bei gehaltenen und wiederholt gleich gespielten Tasten.
- **Kanäle bei Bedarf:** ein Bus bekommt seinen Puffer erst mit dem ersten Nicht-Null-Block (vorher 10 × volle Länge).
- **Verzögerter Start:** die Vorbereitung beginnt erst 4096 Frames (≈ 85 ms) vor dem ersten fälligen Worklet-Schritt. Ein kurzer
  Anschlag, der vorher endet, rendert nichts doppelt. Ist der Stem zum Schritt noch nicht bereit, spielt der Schritt nativ (wie bisher
  während jeder Vorbereitung) – nichts wird zu spät oder stumm.
- Diagnose im `DIAGNOSTIC_SNAPSHOT`: `holdStemCacheHits/Misses/Entries/Bytes`, `holdProducersCreated/Resident`, `holdPrepDeferredStarts`.

## Ursache 2: Filterkoeffizienten pro Sample (WASM-Kern)

Ein Legacy-Wellenstarter-Klang läuft nicht als „Sinus + Dreieck“, sondern als **Wave-Gradient-Stimme** des C11-Kerns (Record Typ 3,
Modell 1: Exciter, Jawari, zwei Vokalformanten, Shine, Kernfilter – mit Sweeps über die ganze Note). Gemessen kostete eine Bell-Note
≈ 90 µs pro Block, eine Entrophon-Note ≈ 9 µs: **der „8-Bit“-Klang war 10× teurer als der komplexe.**

Der C-Quelltext dieser Stimme liegt in keinem Zweig (der September-Kern `genesis-kernel` in `origin/reference/ts-400.2` hat sie noch
nicht; seit Oktober existiert nur das Binary). Profil des Binaries (wabt-Dekompilat):
- func 45 (51 % der Zeit): RBJ-Biquad-Koeffizienten – zwei interpolierte sin/cos-Tabellenzugriffe + fünf Double-Divisionen,
- func 46 (Filter-Tick) ruft func 45 **für jedes Sample jedes sweependen Filters**,
- func 47 (25 %): tanh-Waveshaper per Tabelle (unverändert).

### Änderung (`src/audio/entrophon/01_wasm_asset.js`, reproduzierbar über `tools/wasm/c11_krate_patch.py`)
Kontrollrate: func 46 berechnet die Koeffizienten nur noch jedes **4. Frame** (12 kHz bei 48 kHz); der Sweep-Wert selbst läuft weiter
pro Sample, der Stimmenstart berechnet die Anfangskoeffizienten wie bisher. Der Frame-Zähler ist notenrelativ: dieselbe Note klingt
unabhängig vom Startzeitpunkt identisch (Stem-Cache und Tap/Native-Gleichheit bleiben exakt).

Das Skript prüft den SHA-256 des Originals (`be354e3e…3a68`), verlangt einen byte-identischen wabt-Rundweg und erzeugt genau
`b5e8f6d7…febf`. Werkzeug: `npm ci --prefix tools/wasm` (wabt 1.0.39, nur Entwicklung).

| | Kosten pro Note (Kern) | Abweichung zum Original |
|---|---|---|
| 15 Legacy-Sounds (Glass Ping … Dust Pulse) | **−41 … −58 %** | 62–71 dB SNR (max. 0,2 % des Spitzenpegels) |
| Entrophon | unverändert | **bit-identisch** |

K=8 bzw. 16 sparen kaum mehr (≈ 50 %), weichen aber stärker ab (55 / 48 dB); K=4 ist der Sweetspot.

## Thunder Loose
Loose (Main-Thread-Timer, absichtlich unregelmäßig) baut keine Hold-Session auf: Stem-Cache, Producer und verzögerte Vorbereitung
greifen nur bei Exact. Der Kernel-Patch gilt für beide Modi – er ändert die Filterberechnung innerhalb einer Stimme, nicht ihr Timing.
Loose-Pulse werden billiger, wackeln aber genau wie vorher.

## Weitere Befunde (nicht umgesetzt)
- **Erstes Anspielen baut Spur-Ketten nach:** beim ersten Ton einer Spur entstehen EQ-Worklet, Balance-Panner und Gains
  (`__XenLoopRec.route` je Synth-Familie, `__XenPan.route` je Partikel-Index 0–31): ≈ 90 Knoten / 15 Graph-Änderungen pro Sekunde in den
  ersten Sekunden des Spielens, danach null. Graph-Änderungen sind der bekannte Auslöser veralteter `currentFrame` in Worklets
  (VOICE-HOST-01). Erledigt in `docs/PATCH_PARTICLE-ROUTE-01.md`.
- **15 % nach Power** sind kein Leerlauf, sondern der Standard-Groove (Drone, Drums, Bass); Aufschlüsselung in
  `docs/PATCH_PARTICLE-ROUTE-01.md`. Vor Power: ≈ 8 %.
- Die Gradient-Stimme bleibt der teuerste Legacy-Pfad (tanh-Shaper, 10 Filter). Eine echte Neufassung bräuchte den Kern-Quelltext;
  das Dekompilat (`wasm-decompile`) ist eine brauchbare Vorlage dafür.
- `tests/hold_prefix_takeover.cjs` und `tests/e2e/live_tempo_hold.cjs` sind vorbestehend rot (`__xenHoldVolumeVector is not defined` bzw. Glide-Abstand), nicht in der Grünliste.

## Prüfung
- `node tests/c11_kernel_krate.cjs` (neu): alle 15 Legacy-Programme aus der App gegen den Original-Kern (Git-Historie), SNR-Gate
  58 dB, Entrophon exakt, Zeitinvarianz.
- `node tests/hold_stem_cache.cjs` (neu): Producer-Wiederverwendung und Cache bit-identisch zum frischen Kern, Abbruch,
  Konkurrenz (3 resident + 1 temporär), Protokoll (kein Producer bei kurzem Anschlag, Start ≈ 4096 Frames vor dem Schritt, Cache bei COMMIT).
- `node tests/hold_resident_processor.cjs` (angepasst: verzögerter Start, Nullkanäle).
- `bash tools/run_tests.sh` → **182/182**, `python3 tools/build.py --check`.
- Browser: `XEN_E2E_ONLY='thunder|hold_|live_click_during_hold|legacy' tools/run_e2e.sh --fast` → 9/9; zusätzlich
  `thunder_one_clock`, `hold_arp_classic`, `hold_quiet_classic` grün. `live_tempo_hold` ist rot – **vorbestehend**, auf `7ffefc2`
  mit demselben Bild (Abstand Onset↔Uhr während des Glides > 6 ms: vorher 48,9 ms, jetzt 41,7 ms).
