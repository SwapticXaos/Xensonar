# Klangfeld · Critical Resonance

Eigenständiger Forschungs-Synthesizer auf dem Branch `prototype/critical-resonance-instrument` (abgezweigt vom Codex-Stand `2182697`). Kein Umbau an `main`, kein Eingriff in die XenSonar-Desktop-App — ein fokussiertes, direkt spielbares Instrument, das psychoakustische Rauheit, nichtlineare Hopf-Bifurkation und jitter-feste spektrale Efferenz in einer haptischen Oberfläche zusammenführt.

## 1. Selektive Extraktion aus `2182697` (Was übernommen wurde — und was bewusst draußen blieb)

| Herkunft | Übernommen | Verworfen & Begründung |
|---|---|---|
| **XenSonar / Codex Build-Disziplin** | Single-File-HTML-Build via `esbuild` + `AudioWorklet` + automatisierte Falsifikationstests | Abhängigkeiten von globalen `__Xen*`-Monolith-Skripten |
| **Wechselspiel (`2182697`)** | Intuition der bandweisen spektralen Differenz statt Sample-Subtraktion | Offline-2-Take-Zwang und klinische 3-Spur-Automationsmaske |
| **Afferent (`research/afferent`)** | Ehrliche Gegenproben-Disziplin | Festes 46-ms-Stroboskop-Gate (Sample-Rate-abhängiges Phasen-Rauschen), triviale `8 × 13 = 104`-Arithmetik, starre 8-Tasten-Markov-Tabelle |
| **Residual (`research/residual`)** | Frage nach prädiktiver Unterdrückung & Nachbild | Einkanaliger Sample-LMS (bricht bereits bei 1 ms Timing-Jitter mit `+4,1 dB` zusammen) |

## 2. Drei tragende Säulen (Physik/Psychoakustik vs. Designentscheidung)

### Säule 1 — Sethares-Rauheits-gekoppeltes Hopf-Modalfeld (`dsp/hopfField.ts`)
- **Physik/Mathematik:** 6 Stimmen × 6 komplexe Stuart-Landau-/Hopf-Moden (`36` kontinuierliche Audiorate-Oszillatoren). Integration per exakter Rotation `exp(i·ω·dt)` und analytisch-impliziter radialer Sättigung `dr/dt = μ·r − β·r³` — **100 % sample-rate-invariant** und ohne Blowup-Risiko.
- **Psychoakustik:** Paarweise Plomp-Levelt-/Sethares-Rauheit (`dsp/tunings.ts`, kritische Bandbreite / ERB nach Glasberg & Moore) steuert die Kopplung *ausschließlich zwischen tatsächlich klingenden Stimmen*:
  - Konsonante Teilton-Koinzidenz erhöht per kompressiver cochleärer Empfindlichkeit (`tanh`) die Güte (`Mode-Lock`).
  - Rauheit innerhalb der kritischen Bandbreite erzeugt hörbare nichtlineare Frequenz-Biegung (`detuneRad ∝ r²`) und AM/FM-Schimmer auf den Obertönen.
- **Designentscheidung (Agency-Achse):** Ein einziger kontinuierlicher Regler `Agency` (`0..1`) fährt weich durch drei Zonen:
  - `Farbe` (`0..0,35`): streng subkritisch (`μ < 0`), reine Klangfarben-/Q-Formung, null Eigenleben.
  - `Sympathie` (`0,35..0,75`): aktive cochleäre Resonanz-Verstärkung knapp unterhalb `μ = 0`.
  - `Stimme` (`0,75..1,0`): gekoppelte oder prädizierte Moden überschreiten `μ > 0` in einen weich begrenzten Grenzzyklus.
- **Eingebaute Gegenprobe:** Der Schalter `Hopf + Sethares` vs. `Lineare Baseline` (`nonlinear: false`) schaltet im laufenden Spiel auf eine streng lineare Modalbank mit identischem Soft-Clipper um.

### Säule 2 — Jitter-robuste 20-Band-Spektral-Efferenz & Akustisches Nachbild (`dsp/efferenceField.ts`)
- **Mechanismus:** 20 logarithmisch verteilte Bandpass-Filter (`75 Hz – 6,8 kHz`, `Q = 3,2`) mit phasen-invarianter Hüllkurve (`Attack 14 ms`, `Release 75 ms`) und Onset-gekoppeltem Zeitgedächtnis (`28 × 18 ms` mit `±1`-Frame-Glättung).
- **Wirkung:** Menschliches Mikrotiming (`±12 ms`) verschiebt nur weich die Band-Hüllkurve — Kammfilter-Explosionen wie bei Sample-LMS sind mathematisch ausgeschlossen.
- **Akustisches Negativ-Nachbild:** Übersteigt die erwartete Band-Hüllkurve das reale Signal (`max(0, M_hat − 1,15·|X|)`), etwa wenn ein erwarteter Ton bewusst ausgelassen wird (`Pause / Nachbild` oder Taste `G`), regt der positive Überschuss als spektraler Schatten das Hopf-Feld sanft an.

### Säule 3 — Kontinuierliches Log-Intervall-Gestenfeld (`ContinuousGestureField`)
- **Mechanismus:** Stimmungs- und tempo-invariante Gauß-Kernel-Regression (`O(N)`, `N ≤ 32`) über relative Log-Intervalle `log₂(f_t / f_{t-1})` und IOI-Verhältnisse `log(Δt₂ / Δt₁)`.
- Funktioniert ohne diskrete Tasten-Tabellen auf freien Glissandi, `7-Limit JI`, `31-EDO`, `19-EDO`, `Bohlen–Pierce (13-EDT)` und `Slendro`.
- `Prägung halten` friert das gelernte Gestenfeld ein und verhindert Drift.

## 3. Empirische Falsifikationsergebnisse (`node research/critical-resonance/verify.test.cjs`)

Alle 8 automatisierten Gates laufen reproduzierbar durch (`tsc --noEmit` fehlerfrei, `8/8 PASS`):

| Gate | Prüfung | Gemessener Wert |
|---|---|---|
| **1. Sample-Rate-Invarianz** | Identischer Akkord bei `44,1` / `48` / `96 kHz` | `48 vs. 44,1 kHz`: **0,009 dB** · `96 vs. 44,1 kHz`: **0,150 dB** (Tail: **0,155 dB**) |
| **2a. Konsonanz-Lock vs. Linear** | Reine Quinte (`220 + 330 Hz`), `nonlinear` vs. `linear` | **+10,50 dB** Nachklang-Gewinn · Peak-Lock `0,950` · Peak-Rauheit `0,124` |
| **2b. Rauheits-Trennung & Nichtlinearität** | Reibung (`220 + 236 Hz`) vs. Quinte & vs. Linear | Rauheit **0,845 vs. 0,134** (**6,3×**) · **28,1 %** relative Wellenform-Divergenz zu Linear |
| **2c. Agency-Bifurkation** | Sweep `Farbe (0,20)` → `Sympathie (0,64)` → `Stimme (0,94)` | Peak `μ`: **−4,119 → −0,902 → +0,806** · Mid-Tail Sympathie **2,7×** Farbe · Stimme stabil begrenzt (`Peak 0,302`) |
| **3. ±12 ms Jitter-Gegenprobe** | Wiederholte Geste +12 ms / −12 ms & neue Geste | Rohe Sample-Diff: **+4,85 dB** (Explosion) · Spektral-Efferenz: **−23,94 dB** (+12 ms) / **−16,58 dB** (−12 ms) · Neuheit: **−7,63 dB** (+16,3 dB Kontrast) · Nachbild-Energie: **0,480** |
| **4. Gesten-Transposition & Tempo** | Training auf `110 Hz` (7-Limit), Abfrage bei `153,7 Hz` & `0,5×` Tempo | Tonhöhen-Fehler: **0,00 Cent** · Tempo-Vorhersage: **0,700 s** (exakt) · Konfidenz `0,746` |
| **5. Sethares-Kurve & Stimmungen** | Rauheitskurve + Bohlen–Pierce 13-EDT + 5 Paletten | Reibung `0,946` vs. Quinte `0,204` · `34` Tritave-Bünde · `5` spielbare Paletten |
| **6. Artefakt-Integrität** | Single-File-HTML ohne offene Platzhalter | `research/critical-resonance/build/CriticalResonance.html` (~169 KB), Sandbox-Fallback (`ScriptProcessorNode`) falls `AudioWorklet` blockiert ist |

## 4. Spielen, Bauen & Prüfen

```bash
# TypeScript streng prüfen
./tools/slim/node_modules/.bin/tsc -p research/critical-resonance/tsconfig.json --noEmit

# Standalone-Instrument bauen (research/critical-resonance/build/CriticalResonance.html)
node research/critical-resonance/build.cjs

# Alle 8 DSP- & Falsifikations-Gates ausführen
node research/critical-resonance/verify.test.cjs
```

**Bedienung im Instrument:**
- **Playfield:** Klicken schlägt an, horizontale Position formt Helligkeit & Stereo-Feld, Ziehen streicht/biegt kontinuierlich über das magnetische Stimmungsraster, rechts läuft die Live-Sethares-Rauheitskurve mit.
- **Tastatur:** `Z–M`, `A–K`, `Q–I` oder `1–8` spielen polyphon auf den aktuellen Bünden · `Leertaste` startet/stoppt die Demo-Phrase · `G` triggert eine bewusste Pause für das Akustische Nachbild.
- **Export & Labor:** `↓ WAV` rendert die letzte gespielte Phrase deterministisch als 16-Bit-Stereo-WAV; `Labor & Gegenprobe` bleibt aus dem Weg, bis man die Live-A/B-Baseline oder den ±12-ms-Jitter-Test direkt im Instrument ansehen will.
