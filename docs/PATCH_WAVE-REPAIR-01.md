# WAVE-REPAIR-01 · Wave Editor: Restaurierung, Enhancer, Charakter-Effekte, neue Edit-Werkzeuge

Rollback: der Commit davor. Zone: KALT (Wave Editor, Offline-DSP im bestehenden Worker; kein Live-Audio-Graph).
Status: CODE_PRESENT, NODE_TESTED, BROWSER_CHECKED (Unit + E2E im echten Build). **Nicht gehört** – Klangurteile sind Messwerte aus synthetischen Signalen, keine Hörbefunde.

## Neue Effekte (Offline Effect Chain, „Add effect“ und Kontextmenü)
DSP in `src/post-oct/015c-xen-wave-repair-w01.js` (`createWaveRepair`, DOM-frei; im Worker als Prelude, im Hauptthread für Rauschprofil und Diagnose), Register in `015c-xen-wave-dsp-w01.js`.

**Restoration & Repair**
- **De-Click / De-Crackle** – Ausreißer im Residuum eines LPC-Modells (Ordnung 24, robuste MAD-Schwelle), Reparatur durch AR-Interpolation von beiden Seiten. Output „Clicks only“ zum Abhören des Entfernten.
- **De-Clip** – Clip-Decke automatisch aus flachen Plateaus (ein Klick darüber stört nicht), Spitzen als Hermite-Bogen + AR-Vorhersage neu gezeichnet; Ausgang −3 dB (Spitzen wachsen über die alte Decke).
- **Noise Reduction · Spectral** – STFT (2048/4096, 75 % Überlappung, √Hann), Wiener-Gain mit Decision-Directed-Glättung gegen „musical noise“. Profil: *Auto* (20.-Perzentil je Bin, tonale Spitzen gekappt) oder *Learned* („Learn Noise Profile“ auf reinem Rauschen).
- **De-Hum · 50/60 Hz** – erkennt 50 oder 60 Hz samt Drift (Spektrum + Golden-Section-Feinsuche), Notch-Kamm über die Harmonischen, Vorwärmung der Filter an der Audio davor.
- **De-Esser** – Split-Band-Detektor, dynamischer High-Shelf, Stereo gekoppelt.

**Enhance & Shape**: Harmonic Exciter, Bass Enhancer (psychoakustisch, 2./3. Harmonische, pegelfolgend), Transient Shaper (Attack/Sustain), Multiband Compressor (3 Bänder, Linkwitz-Riley 24 dB/Okt., phasenkorrekte Summe).
**Character & Modulation**: Bitcrusher, Ring Modulator, Frequency Shifter (Hilbert-SSB), Vibrato (zentriert, keine Zeitverschiebung).
**Stereo & Channels**: Auto-Pan, Channel Utility (Mono-Summe, Tausch, Side, Polarität je Kanal, L/R → beide, M/S-Kodierung und -Dekodierung).

Neutrale Einstellung = Knoten wird übersprungen (bitgleich). Alles deterministisch, endlich, Automation wie bei den bestehenden Effekten.

## Neue Edit-Werkzeuge (Edit-Panel und Kontextmenü)
- **Normalize Peak** mit einstellbarem Ziel (vorher fest −1 dB).
- **Fade In / Fade Out** mit Kurve: Linear, Equal Power, S-Curve, Exponential, Logarithmic (vorher keine Fade-Buttons).
- **Trim Silence** (Anfang/Ende) und **Strip Silence** (alle Lücken ≥ Mindestlänge; 20 ms bleiben, 3-ms-Blenden an den Nähten) – je ein Undo-Schritt.
- **Swap L ↔ R**, Mono/Stereo direkt im Panel.
- **Restoration & Repair**-Schnellknöpfe + **Learn Noise Profile**.
- **Analyze** zeigt zusätzlich einen **Repair check**: Rauschteppich, geclippte Spitzen, Klicks, Brummen – jeweils mit dem passenden Werkzeug.

## Tests
- `tests/wave_repair.test.cjs` (in `GREEN_NODE_TESTS.txt`): Register, Endlichkeit, Determinismus, Neutralität, Wirkung jedes Repair-Effekts gegen ein sauberes Original, Core-Edits.
- `tests/e2e/wave_repair.cjs dist/XenSonar_PROBE.html`: echter Build, Buttons, Bake im Worker, Lernprofil, Fade, Strip, Swap, Undo, keine Seitenfehler.
- Rechenzeit (60 s Stereo, Node): De-Click 1,7 s, Noise Reduction 1,6 s, Multiband 1,3 s, Rest < 0,4 s.
