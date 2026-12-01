# SPECTRAL-PAINT-03 · Zusammenführung mit der Gemini-Variante, Live-Morph-Bild, Morph-Untermodi, Zeitrichtung, vertikaler Zoom, Painterly

Grundlage: `docs/COMPARE_SPECTRAL-PAINT_CLAUDE-vs-GEMINI.md` (Messvergleich). Branch: `claude/gracious-faraday-axytfu` (main @ 91d0e69 hineingeführt).
Status: CODE_PRESENT, TESTED (Node 12/12, Browser-E2E `wave_spectral_paint`, Wave-Editor-Suite 37/37). Gehört: nein.

## Zusammenführung
- Klangkern: Claude (Phase-Warp mit Laroche/Dolson-Regionen-Verschiebung). Geminis Kern- und UI-Dateien entfernt (Historie: `91d0e69`), Kollision `__XenSpectralPaintCore` / Testdatei aufgelöst.
- Von Gemini übernommen: **Werkzeug-Ort** (React-Slot `data-xwe-spectral-tools-slot` in der „Loop Mask“-Kopfzeile, `lab.js`), **Reglerzeile zwischen Taktometer und Editor**,
  **Host-Loop und Übersichts-Wiedergabe spielen die Vorschau** (`__XenSpectralPaint.previewAsset`), **Leertaste** hört offene Striche, **Morph-Untermodi**, **Painterly**.

## Neu
- **Live-Morph-Bild:** Beim Malen/Morphen verformt das Overlay sofort die Pegeldaten der Spektralansicht mit denselben Feldern, die der Klang bekommt,
  und färbt sie mit derselben Farbtabelle (Bild-Liquify). Der Klang wird danach im Worker gerechnet; das Live-Bild bleibt, bis das Spektrogramm des
  berechneten Klangs fertig ist (kein Springen). Abnahme im Test: Live-Bild ↔ berechnetes Spektrum r = 0,94 (Original ↔ berechnet r = 0,74).
- **Morph-Untermodi:** Push (2D, folgt dem Zeiger; Shift = nur Frequenz), Expand / Pinch (gedrückt halten: Teiltöne um die Pinselmitte spreizen/zusammenziehen; Alt tauscht),
  Shear (gedrückt halten: Teiltöne kippen = Glissando; Alt = andere Richtung), Relax (gedrückt halten: Verformung fließt zurück).
- **Zeitrichtung (`dx`) im Kern:** Ziel-Bin liest Quellframe *und* Quellfrequenz; Phase läuft mit der Quellfrequenz weiter (Phase-Vocoder-Zeitwarp).
- **Vertikaler Zoom:** Alt + Mausrad über dem Spektrum (um die Frequenz unter dem Zeiger), Alt + Umschalt + Rad verschiebt; Knöpfe ↕+ ↕− ⤢ und Bereichsanzeige
  in der Kopfzeile; Bereich der Spur links am Rand. Gilt für die Loop-Mask-Ansicht; Pinsel und Live-Bild folgen. Loop-Mask-Fläche bis 900 px hoch ziehbar.
- **Feineres Raster:** 512 log-Zeilen (≈ 4,5 Zeilen pro Halbton); Striche sichern nur die berührten Spalten (Undo bleibt klein).
- **Engines:** *Precise* (Phase-Warp) und *Painterly* (Fast Griffin-Lim, Momentum 0,82, Warm-Start aus Phase-Warp, nur bearbeitete Frames). Umschalten rechnet dieselben Striche sofort neu.

## Messwerte (Node, 48 kHz)
| | Precise | Painterly |
|---|---|---|
| Quinte, größter Teiltonfehler | 0,75 dB | 6,9 dB (Griffin-Lim-Färbung) |
| Klicks einen Halbton hoch, Verschmieren | −37,8 dB | −36,4 dB |
| Oktav-Push 440 → 880 Hz | −0,18 dB | −0,19 dB |
| 20 s mono, ganze Achse verformt | 0,63 s | 6,3 s (lokale Striche deutlich schneller) |

## Tests
- `tests/spectral_paint_core.test.cjs` (12): bisherige 9 + Zeitrichtung (Tonstoß um 20 Hops, stehender Ton unverändert) + Painterly (exakt ohne Bearbeitung, Oktav-Push).
- `tests/e2e/wave_spectral_paint.cjs`: Ort im Kopfzeilen-Slot, einklappende Reglerzeile, Worker-Render, Sperre, Undo/Redo, Apply bitgenau außerhalb, Undo exakt,
  Alt-Rad-Zoom + Full, **Live-Bild-Korrelation**, Expand symmetrisch, Host-Loop-Vorschau, Engine-Wechsel.

## Offen (nächste Schritte laut Plan)
Stempel (Atlas, Capture, Drehen/Skalieren/Spiegeln) · Spezialpinsel (Harmonic, Noise, Formant, Dodge/Burn, Delay Smear, Threshold, Line) · nur den geänderten Zeitstreifen neu rendern.
