# SPECTRAL-PAINT-08 · Teiltöne als Objekte, Xen-Snap (Baustein B1 aus docs/EXPLORE_SPECTRAL-TOOLS.md)

## Werkzeug „Partial“ (O), direkt hinter der Maske
- **Klick auf einen Teilton** greift ihn über seine ganze Länge. Grundlage ist die Teiltonverfolgung des Fensters, berechnet einmal je Sitzungsfenster
  aus dem Original. Alle Spuren erscheinen dünn weiß, gegriffene gelb.
- **Alt-Klick**: die **Obertonfamilie**, also alle zeitgleichen Spuren mit n · f0 (± 30 ct). **Shift** fügt hinzu, ein Klick ins Leere lässt los.
- **Ziehen** eines gegriffenen Teiltons stimmt ihn um: Detune folgt dem Zeiger cent-genau.
- Reglerzeile:
  - **Level** (−36 … +12 dB), **Detune** (±1200 ct).
  - **Xen-Snap** (0–100 %) mit Stimmung 5- bis 53-EDO (A4 = 440 Hz) oder **Harmonics**. Harmonics zieht auf n · f0 des tiefsten gegriffenen Teiltons
    und korrigiert so Inharmonizität.
  - **Mute**, **Release**.
- Live: Die Regler ersetzen fortlaufend EINEN Undo-Schritt. Die gelben Spuren zeigen die Zieltonhöhe, das Live-Bild den Klang.
- Technik: Längs der Spur werden dy (Verschiebung) und gain auf dem Zielband geschrieben (± max(3 Zeilen, 2,2 Bins), weiche Kante,
  2 Frames Ein- und Ausblendung). Der Phase-Warp-Kern verschiebt den Teilton mit seiner Hauptkeule (Laroche/Dolson).

## Kern
`partials(an, {floorDb, maxPeaks, maxCents, minFrames})`:
- Spitzen pro Frame (L+R-Leistung, ≥ −54 dB unter dem Frame-Maximum, parabolisch auf dB, also Frequenz unter einem Bin genau).
- Verkettung über die nächste Frequenz (± 45 ct, eine Frame-Lücke erlaubt), kurze Spuren verworfen.

## Tests
- `tests/spectral_paint_core.test.cjs` 21/21, neu: zwei harmonische Noten → je Teilton eine Spur auf ± 1 Hz, kein Spuren-Wirrwarr.
- Neu `tests/e2e/wave_spectral_partials.cjs` (echte Maus, 220-Hz-Ton mit 6 Teiltönen):
  - Klick auf 660 Hz greift genau diese Spur (659,7 Hz).
  - Mute: −33 dB, 440 und 880 Hz ±0,0 dB.
  - Alt-Klick: Familie 220 … 1320 Hz.
  - 7-EDO-Snap 100 %: 660 → 654,2 Hz (Soll 653,8), 880 bleibt (880,2), 1320 → 1307,4 Hz (Soll 1307,7).
  - 880 Hz um 150 ct hochgezogen: Detune 150 ct, Klang 959,7 Hz (Soll 959,4).
- Weiter grün: `wave_spectral_tools` (19 Werkzeuge), `wave_spectral_tips`, `wave_spectral_phase`, `wave_spectral_paint`, `wave_spectral_layout`.
