# Spektral-Malen im Wave Editor — Claude-Variante des Umsetzungsplans

Grundlage: der ursprüngliche Plan „Rückwirkende Spektral-Mal-, Morph- & Stempelwerkzeuge im Wave Editor“.
Dieser Text übernimmt dessen Kern und korrigiert ihn dort, wo er nicht zum Code oder zur DSP-Realität passt.
Parallel entsteht eine Gemini-Variante; beide sollen vergleichbar und cherry-pick-fähig bleiben.

---

## 1. Was vom Originalplan bleibt

- **Nicht-destruktive Bearbeitungsebene** über einem unveränderten Original-STFT des Ausschnitts:
  Verschiebungsfeld (`dy`, später `dx`), Verstärkungsfeld (`gain`), additives Feld (`add`, ab Stufe 3).
  Einmaliges Rückwärts-Warpen beim Rendern statt kumulativer Neuberechnung pro Strich.
- **Geometrie im logarithmischen Frequenzraum**, identisch zur Spektralansicht (30 Hz … 20 kHz bzw. Nyquist):
  Pinsel und Stempel wirken in jeder Oktave gleich.
- **Unberührte Zellen = exakter Original-Komplexwert** („Dry-Passthrough“), messbar.
- **Stereo:** folgt dem Kanal-Schalter L / R / L+R; bei L+R wird die Phasendifferenz zwischen L und R (IPD) erhalten.
- **Berechnung im Web Worker**, Übernahme als **ein** Undo-Schritt, Ränder klickfrei.

## 2. Korrekturen gegenüber dem Originalplan

| # | Problem im Originalplan | Korrektur |
|---|---|---|
| 1 | Anzeige (FFT 4096 je Pixelspalte), Synthese (2048/512) und Bearbeitungsraster (256 log-Zeilen) haben verschiedene Auflösungen; unter ~100 Hz hat 2048 nur ~2 Bins pro Oktave. Man malt feiner, als es klingen kann. | Nach jedem Worker-Render zeigt die Ansicht das Spektrum des **berechneten Ergebnisses**. Während des Ziehens nur eine Überlagerung (Pinselring, Tönung, Verschiebungspfeile) — klar als Vorschau erkennbar. |
| 2 | „~60 s am Stück“ sprengt das Undo-Budget (64 MB): 60 s Stereo 48 kHz vorher+nachher ≈ 46 MB. | Sitzung auf **20 s** begrenzt (≈ 15 MB Undo). Längeres Material ausschnittweise. |
| 3 | Painterly / Griffin-Lim „< 200 ms“: 20 Iterationen über 60 s ≈ 450 000 FFTs — Sekunden bis zig Sekunden in JS. | Griffin-Lim nur auf geänderten Bereich + Rand, mit festgehaltenen Randframes; kommt erst in Stufe 3. |
| 4 | Morph in Zeitrichtung (`dx`) fehlt im DSP-Konzept (= lokales Time-Stretching, eigene Phasenfortschreibung nötig). | Stufe 1 nur Frequenzrichtung. Zeitrichtung in Stufe 2 mit eigener Phasenbehandlung und Transientenschutz. Phasenformel über **Momentanfrequenz** (entfaltete Abweichung von der Bin-Mitte) × Frequenzverhältnis. |
| 5 | Sicherheitsrand „±2 Frames“ bei N = 2048 / Hop 512 zu klein (ein Frame überlappt 4 Hops). | Rand ≥ 3 Frames je Seite; zusätzlich laufen alle Bearbeitungsfelder zu den Sitzungsrändern hin aus, und ein kurzer Übergang schließt nahtlos ans Original an. |
| 6 | Werkzeuge in der „Loop Mask“-Zeile und unter dem Taktometer: diese gehören dem Host (`lab.js`, minifizierter Altkern), nicht dem Editor. | Werkzeuge und Regler in einer **eigenen Leiste im Editor**, die nur in der Spektralansicht erscheint. Pinselring und Vorschau auf einer eigenen Overlay-Ebene über der Loop-Mask-Wellenform (kein Neuzeichnen des Hosts pro Mausbewegung). Die mühsam einzeilig gemachte Toolbar bleibt unberührt. |
| 7 | Zwei Undo-Systeme auf `Ctrl+Z` (Strich vs. Dokument) führen zu Fehlbedienung. | **Eine** Undo-Kette: offene Striche werden zuerst zurückgenommen, danach greift das Dokument-Undo (Muster wie `UNDO-MASK-01`). |
| 8 | Eigener „A/B Dry“-Knopf, eigene Wiedergabe. | Vorhandenes nutzen: **A · Original** hört das Original, **B · Project** und Play/Loop hören die Vorschau der offenen Sitzung. Offene Mal-Sitzung blockiert andere Audio-Änderungen wie unangewendete Effekte (`warnUnappliedFx`). |
| 9 | Gedrehte „echte komplexe“ Stempel aus der Wave: nach einer Drehung ist die Originalphase bedeutungslos. | Ehrlich: Betrag wird gedreht, Phase aus der neuen Momentanfrequenz synthetisiert (Chirp-Phase). Forge-Atlas-Stempel brauchen zuerst einen festen Maßstab (Sekunden × Oktaven). |
| 10 | Stufe 1 enthält drei Engines, insgesamt 15 Werkzeuge. | Neuer Zuschnitt (unten). Jede Stufe einzeln nutzbar und testbar. |

## 3. Stufen

| Stufe | Inhalt | Abnahme (automatisch geprüft) |
|---|---|---|
| **0 · Fundament** | STFT/ISTFT-Kern (N 2048, Hop 512, Hann, exakte Normierung über Σw²), Web Worker, Sitzung auf Maske/Ansicht (≤ 20 s), Vorschau-Wiedergabe, Übernahme als ein Undo-Schritt | Ohne Bearbeitung: Abweichung < −100 dB; Ränder klickfrei; Undo stellt bitgenau wieder her |
| **1 · Erster Klang** | Engine **Phase-Warp** (Momentanfrequenz × Verhältnis, Peak-Locking, IPD-Schutz bei L+R). Werkzeuge: **Auswahl** (V), **Pinsel** (verstärken, Alt = abschwächen), **Radierer** (Abschwächen / Restore), **Morph Push** (Frequenzrichtung). Regler Size / Intensity / Hardness. Strich-Undo/Redo in der Editor-Kette, Clear, Apply. Ansicht zeigt das berechnete Ergebnis. | Sinus 440 Hz um eine Oktave hochgeschoben → Spitze bei 880 Hz; kein NaN, kein Clipping; IPD bei L+R erhalten; Radierer −∞ dB entfernt ein Band; E2E: malen → hören → Apply → Undo |
| **2 · Verformen** | Expand, Pinch, Shear, Relax; Morph in Zeitrichtung; Engine **S+T+N** (Median-HPSS, Transientenschutz); Jacobi-Energieausgleich | „Oberes Band hoch, unteres runter“ ohne Löcher/Clipping; Transientenschärfe messbar erhalten |
| **3 · Stempel** | Forge-Atlas mit Drehen/Skalieren/Spiegeln, Capture aus der Wave, additives Feld; Engine **Painterly** (lokales Griffin-Lim) | Rechenzeit pro Strich gemessen und begrenzt |
| **4 · Spezialpinsel** | Harmonic, Noise, Formant, Dodge/Burn, Delay Smear, Threshold, Line | — |

## 4. Architektur (Stufen 0–1)

```
Wave Editor (Main Thread)                         Spectral Worker (Blob-Worker, offline)
┌──────────────────────────────┐   init(PCM, Bereich)   ┌───────────────────────────────┐
│ Mal-Leiste (nur Spectrum)    │ ─────────────────────▶ │ Analyse: STFT L+R (1× pro     │
│ Overlay: Pinselring, Tönung, │   render(Felder, Job)  │ Sitzung, L+iR in einer FFT)   │
│ Verschiebungspfeile          │ ─────────────────────▶ │ Phase-Warp + Gain + IPD       │
│ Sitzung: Felder gain/dy je   │ ◀───────────────────── │ ISTFT, Σw²-Normierung,        │
│ Kanal (Frames × 256 log-Z.), │   Vorschau-PCM (Job)   │ Randübergang ans Original     │
│ Strich-Undo, Job-Abbruch     │                        └───────────────────────────────┘
└──────────────┬───────────────┘
               │ Vorschau ersetzt in der Anzeige und bei Play/Loop/B den Bereich
               ▼ Apply → ein Undo-Schritt im Wave-Dokument
```

- Kern als reine Funktionen (`__XenSpectralPaintCore`), identisch im Worker und in Node-Tests.
- Bearbeitungsraster: Spalten = STFT-Frames der Sitzung, Zeilen = 256 log-Zeilen 30 Hz … maxHz (dieselbe Abbildung wie die Anzeige).
- Phase-Warp für Bin k mit Verschiebung d (log-Einheiten): Quellfrequenz fₛ = f_k · e^(−d·ln(maxHz/30)), Betrag linear aus dem Quellframe interpoliert,
  Phase = Vorgänger-Ausgabephase + Hop · r · ω_inst(Quelle), r = f_k / fₛ; Peak-Locking: Nicht-Spitzen-Bins übernehmen die Phasenbeziehung zur nächsten Spitze.
  Unverschobene Zellen: Original × gain (exakt). Bei L+R: R-Phase = L-Ausgabephase + ursprüngliche IPD.

## 5. Stand der Umsetzung
- **Stufe 0 + 1: umgesetzt** (SPECTRAL-PAINT-01, `docs/PATCH_SPECTRAL-PAINT-01.md`). Kern, Worker, Mal-Leiste, Overlay, Pinsel, Radierer (Attenuate/Restore),
  Morph Push (Frequenz), eine Undo-Kette, Sperre anderer Änderungen, Vorschau über Play/Loop/B, Apply als ein Undo-Schritt. Tests: Node 6/6, Browser-E2E.
- Offen für Stufe 1-Feinschliff: nur den geänderten Zeitstreifen neu rendern (statt ganzer Sitzung).
- **SPECTRAL-PAINT-03:** Zusammenführung mit Gemini (Ort, Host-Loop, Morph-Untermodi, Painterly), Live-Morph-Bild, Zeitrichtung, vertikaler Zoom, 512 Zeilen (`docs/PATCH_SPECTRAL-PAINT-03.md`).
