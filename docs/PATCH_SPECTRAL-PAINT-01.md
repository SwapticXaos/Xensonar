# SPECTRAL-PAINT-01 · Spektral-Malen im Wave Editor — Stufe 0 + 1 (Claude-Variante)

Plan: `docs/PLAN_SPECTRAL-PAINT_CLAUDE.md`. Branch: `claude/gracious-faraday-axytfu` (Vergleich mit der Gemini-Variante, danach Cherry-Pick).
Rollback: der Commit vor SPECTRAL-PAINT-01. Zone: KALT (Wave Editor, Offline-Resynthese im Web Worker). Kein Live-Audio-Graph.
Status: CODE_PRESENT, TESTED (Node-Kern 6/6, Browser-E2E), gehört: nein (vom Nutzer zu beurteilen).

## Bedienung
- In der **Spektralansicht** erscheint unter der Toolbar die Mal-Leiste: **Auswahl** (V), **Pinsel** (B, Alt = abschwächen), **Radierer** (E; *Attenuate* / *Restore*),
  **Morph Push** (M, nach oben/unten ziehen verschiebt Teiltöne in der Frequenz). Regler **Size / Int / Hard**, Anzeige der Engine **Phase-Warp**,
  Sitzungsbereich und Strichzahl, **↶ ↷ · Clear · Apply Spectral**. `[` `]` ändern die Pinselgröße, Esc kehrt zur Auswahl zurück.
  Ein Werkzeug-Klick in der Wave-Ansicht schaltet auf Spectrum.
- **Sitzung** = lila Maske (ohne Maske: die Ansicht), 0,25 … 20 s. Außerhalb wird abgedunkelt, der Bereich gestrichelt umrahmt.
  Die äußeren 10 px der Maske bleiben ihre Anfasser (Verschieben / Größe ändern / Golden Move wie gewohnt).
- Kanal-Schalter **L / R / L+R** bestimmt, welche Spur(en) ein Strich trifft; ein Strich bleibt in seiner Startspur.
- Während des Ziehens: Pinselring mit Frequenzanzeige, Tönung (hell = verstärkt, rot = abgeschwächt, violett = verschoben).
  Nach dem Loslassen rechnet der Worker; danach zeigen **beide** Wellenformen das **berechnete Ergebnis** (Tönung nur noch als Hauch).
- **Hören:** Play, **Loop** (spielt die Vorschau der Maske in Schleife) und **B · Project** hören die Vorschau; **A · Original** das Original.
- **Undo-Kette:** Ctrl+Z / ↶ Undo nimmt zuerst offene Striche zurück, danach das Dokument. Solange Striche offen sind, sind andere Audio-Änderungen
  gesperrt (Hinweis wie bei unangewendeten Effekten). **Apply Spectral** = ein Undo-Schritt; **Clear** verwirft die Sitzung.

## DSP (Kern `__XenSpectralPaintCore`, `015d-xen-wave-spaint-core-w01.js`)
- STFT N 2048 / Hop 512, periodisches Hann als Analyse- und Synthesefenster, Normierung durch Σw² → ohne Bearbeitung exakt (< −100 dB gemessen).
  L und R in einer komplexen FFT (z = L + iR).
- Felder je Kanal: `gain` (linear) und `dy` (log-Verschiebung) auf Frames × 256 log-Zeilen (30 Hz … maxHz, wie die Ansicht).
- **Phase-Warp:** Rückwärts-Warp des Betrags aus dem Quellbin; Phase = Vorgänger + Hop · (Ziel/Quelle) · ω_inst(Quelle), gehalten in ±π;
  Peak-Locking (Laroche–Dolson) für Nicht-Spitzen-Bins; bei gleicher Verschiebung in L und R wird die ursprüngliche IPD erhalten.
- Frames, deren Fenster über die Sitzung ragen, bleiben unbearbeitet; die Felder laufen über 2 Frames ein → Ränder klickfrei.
- Laufzeit (Node, ungünstigster Fall: 97 % der Bins verschoben, 20 s Stereo): Analyse ~150 ms, Render ~0,8 s; ohne Verschiebung ~0,3 s.

## Tests
- `tests/spectral_paint_core.test.cjs` (Node): Dry-Passthrough < −100 dB · Radierer −∞ um 2 kHz > 40 dB, 300 Hz ± 1 dB · Push 1 Oktave 440 → 880 Hz (± 1,5 dB, 440 Hz < −30 dB) ·
  Ränder stetig (< 1e-3 in den ersten/letzten 16 Samples) · IPD bei L+R erhalten (± 0,15 rad) · Laufzeit 20 s Stereo < 3 s.
- `tests/e2e/wave_spectral_paint.cjs` (echte App, echte Maus): Leiste nur im Spectrum · Strich im Worker gerendert · Löschen gesperrt · Strich-Undo/Redo
  über die Editor-Undo-Kette · Apply = ein Schritt, außerhalb der Sitzung bitgenau, gemaltes Band −50 dB · Dokument-Undo bitgenau · Morph Push hebt den Schwerpunkt.

## Bewusst noch nicht (nächste Stufen laut Plan)
Expand / Pinch / Shear / Relax, Morph in Zeitrichtung, S+T+N (Stufe 2) · Stempel, Capture, Painterly (Stufe 3) · Spezialpinsel (Stufe 4).
Render rechnet noch die ganze Sitzung neu (nicht nur den geänderten Streifen); bei 20 s ≈ 0,3–0,8 s im Worker.
Pinsel- und Morph-Stärke folgen der Bildschirm-Geometrie (Pinsel rund am Bildschirm); kein Jacobi-Energieausgleich bei Push (sinusgetreu, Rauschen wird beim Hochschieben etwas leiser).
