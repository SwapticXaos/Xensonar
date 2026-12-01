# Spektral-Malen: Vergleich Claude-Variante ↔ Gemini-Variante

Stand: Claude = Branch `claude/gracious-faraday-axytfu` (nach Korrektur SPECTRAL-PAINT-02), Gemini = `main` @ `91d0e69`.
Gemessen mit **identischen Signalen und Messgrößen** (beide Kerne im selben Node-Prozess, Skript: Abschnitt „Messverfahren“).

## 1. DSP-Kern (Phase-Warp) — objektiv messbar

| Messung | Claude | Gemini | besser |
|---|---|---|---|
| Durchreichen ohne Bearbeitung (Fehler) | −163 dB | −148 dB | beide exakt |
| Oktav-Push 440 → 880 Hz: Pegel | **−0,18 dB** | −1,78 dB | Claude |
| Radierer um 2 kHz / 300 Hz bleibt | −145 dB / 0,00 dB | −149 dB / 0,00 dB | gleich |
| Gegenläufig (300 Hz ↓, 1800 Hz ↑ je ½ Oktave): Pegel am Ziel | **−0,22 / −0,12 dB** | −0,74 / −0,94 dB | Claude |
| Stereo-Phasendifferenz (1 rad) nach Push | 1,00 rad | 1,00 rad | gleich |
| Harmonischer Klang (10 Teiltöne) um eine Quinte: größter Teiltonfehler | **0,75 dB** | 1,33 dB | Claude (knapp) |
| Klick-Folge um einen Halbton: Energie abseits der Klicks (Verschmieren) | **−37,8 dB** (seit SPECTRAL-PAINT-04: −23,4 dB, Preis für geisterfreies Spreizen) | **+1,4 dB** | Claude (deutlich) |
| 20 s Stereo, Render mit Verschiebung | **0,95 s** | 1,51 s | Claude |
| Speicher der Analyse, 20 s Stereo | **37 MB** | 78–95 MB | Claude |

Weitere Gemini-Engines (gleiche Messungen):

| Engine | Klick-Verschmieren | Quinte: Teiltonfehler | 20 s Render |
|---|---|---|---|
| Gemini S+T+N | −21,7 dB | **21,2 dB (Fehler)** | 1,9 s |
| Gemini Painterly (Griffin-Lim) | −16,9 dB | 2,1 dB | 5,6 s |

**Warum der Unterschied:** Gemini setzt die Phase der Nachbar-Bins eines Teiltons starr auf ±π zur Spitze. Das ist für stehende Töne richtig, zerstört aber die Phasenbeziehungen eines Anschlags, daher das Verschmieren.
Claude übernimmt seit SPECTRAL-PAINT-02 Betrag **und** Phasenbeziehung aus der Quelle mit unverändertem Bin-Abstand (Laroche/Dolson-Regionen-Verschiebung). Dadurch bleiben sowohl die Teiltöne als auch die Anschläge erhalten.
(Vor SPECTRAL-PAINT-02 hatte die Claude-Variante hier selbst einen Fehler: Teiltöne bis 18 dB daneben, weil die Hauptkeule gedehnt wurde. Dieser Vergleich hat ihn aufgedeckt; jetzt sind dafür 3 Regressionstests da.)

## 2. Oberfläche und Einbindung

| Punkt | Claude | Gemini | Einschätzung |
|---|---|---|---|
| Ort der Werkzeuge | eigene Leiste im Editor unter der Toolbar | Werkzeug-Icons in der „Loop Mask“-Kopfzeile (sauberer React-Slot in `lab.js`), Parameterzeile unter dem Taktometer | **Gemini besser**: näher an der Malfläche, wie im Ursprungsplan; kostet keine Editor-Höhe |
| Loop während offener Sitzung | eigener Editor-Loop (Puffer) | **Host-Loop spielt die Vorschau** (`Id.playLoop` bekommt das Vorschau-Asset) | **Gemini besser**: Taktometer, Playhead, Loop-Verhalten bleiben identisch |
| Leertaste | unverändert (Preview FX) | spielt Vorschau, wenn Striche offen | Gemini |
| Undo-Kette, Sperre anderer Änderungen, Apply = 1 Schritt | ja | ja | gleich |
| Teil-Render nur des geänderten Streifens | nein (ganze Sitzung) | ja, aber als wachsende Vereinigung aller Striche | Gemini leicht vorn, Nutzen schrumpft nach verteilten Strichen |
| **Live-Bild beim Morphen** (Nutzer-Feedback) | Pinselring + violette Tönung *wo* verschoben wird | einzelner Vektor-Strich | **beide unzureichend** — das verformte Bild erscheint erst nach dem Render |
| Morph-Empfindlichkeit | zu stark in kleiner Ansicht (30 px Zug ≈ 4–6 Oktaven) | moderat | Claude anpassen |
| Werkzeugumfang | 4 (Auswahl, Pinsel, Radierer, Push) | 15 + 3 Engines + Stempel (Atlas, Capture, Drehen/Skalieren) | Gemini deutlich mehr — Qualität der Zusatzwerkzeuge noch ungeprüft |
| Tests | Node 9, Browser-E2E 1 | Node 10, kein Browser-Test | Claude (E2E), Gemini (Breite) |
| Umfang | ~600 Zeilen | ~3500 Zeilen | — |

## 3. Zusammenführen: Kollisionen

- Beide exportieren `__XenSpectralPaintCore` (gleicher globaler Name, verschiedene APIs).
- Beide Testdateien heißen `tests/spectral_paint_core.test.cjs`.
- Beide hängen sich an dieselben Editor-Stellen (`runEdit`, `warnUnappliedFx`, `preview`, `drawStereo`, `canUndoDocument`, Escape).
→ Nicht parallel lassen; **eine** Variante als Gerüst, die andere wird portiert.

## 4. Empfehlung

**Objektiv entschieden:**
1. **DSP-Kern Phase-Warp: Claude** — genauer bei Teiltönen und Pegeln, Anschläge bleiben scharf statt zu verschmieren, schneller, halber Speicher.
2. **Werkzeug-Ort und Loop-Einbindung: Gemini** — Icons in der Loop-Mask-Kopfzeile über den React-Slot, Parameterzeile unter dem Taktometer, Host-Loop spielt die Vorschau.
3. **Live-Morph (dein Feedback): neu für beide** — beim Ziehen das Spektrogramm-Bild selbst live verformen (Bild-Warp mit demselben Verschiebungsfeld, 60 fps), der Klang wird hinterher im Worker gerechnet.
   Abnahme: Das Live-Bild beim Loslassen und das Spektrogramm des berechneten Klangs stimmen überein (Bildkorrelation im Sitzungsbereich).
4. **S+T+N streichen oder reparieren**: Der Transientenschutz ist mit dem korrigierten Phase-Warp schon besser (−37,8 dB statt −21,7 dB), und Geminis S+T+N beschädigt Teiltöne (21 dB).

**Geschmacksfrage → als Modus anbieten:**
- **Engine „Präzise“ (Claude Phase-Warp) ↔ „Malerisch“ (Gemini Painterly, Griffin-Lim)**: klingen grundsätzlich verschieden (Painterly weich, schwebend, leicht verwaschen); beide sauber messbar, Painterly langsamer (5,6 s / 20 s).
  Das ist kein Richtig/Falsch, sondern zwei Klangästhetiken.
- **Morph-Verhalten**: Gemini-Untermodi (Expand, Pinch, Shear, Relax, Zeitrichtung) übernehmen; sie sind reine Feld-Operationen und laufen auf dem Claude-Kern.

**Portierung von Gemini auf den Claude-Kern (in dieser Reihenfolge):** Werkzeug-Ort + Host-Loop → Live-Morph-Bild → Morph-Untermodi + Zeitrichtung → Painterly als zweite Engine → Stempel / Capture → übrige Pinsel, jeweils mit Test.

## Messverfahren
Signale 48 kHz, Messung mit Hann-gewichtetem DFT-Bin über die mittlere Sekunde; „Klick-Verschmieren“ = Energie außerhalb −5 … +10 ms um jeden Klick relativ zur Energie darin.
Beide Kerne im Hauptkontext geladen (nicht im `vm`, das Fremd-Realm-`Math` nicht inlinet). Skript: `scratchpad/gem/compare.cjs` dieser Sitzung (Inhalt im Commit-Text beschrieben).
