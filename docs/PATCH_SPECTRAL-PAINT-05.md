# SPECTRAL-PAINT-05 · Spezialpinsel und Stempel im Wave Editor

Auftrag: die Pinsel der Spectral Forge und den Stempel (mit Stauchen/Strecken/Drehen) in die Loop-Mask-Werkzeugleiste übernehmen; Forge-Icons
(Stempel, Weichzeichner, Spray, Radierer) wiederverwenden. Bedienlogik aus dem nicht minifizierten Referenzstand `reference/ts-400.2`
(`SpectralData.ts`, `storeStampToolActions.ts`, `useCanonicalStampHotkeys.ts`, `canonicalStampWorkflowController.ts`).
Das Morph-Icon oben bleibt vorerst unverändert (eigener Fall, folgt).

## Werkzeuge (Kürzel wie in der Forge)
| Werkzeug | Kürzel | Wirkung | Alt |
|---|---|---|---|
| Maske | V | lila Maske, Golden Move | — |
| Pinsel | B | **Paint**: malt Energie (Regler *Tone*: Rauschen … tonal) · **Boost**: hebt Vorhandenes bis +24 dB | abschwächen |
| Linie | L | dünne Tonlinie vom Drücken bis zum Loslassen; Shift = gleiche Tonhöhe | entlang der Linie ausschneiden |
| Harmonisch | A | Grundton am Zeiger + Obertöne auf **ihrer eigenen** Tonhöhe (n · f0), *Partials*, *Roll-off* | Obertonreihe ausschneiden |
| Rauschen | N | Energie ohne Tonhöhe | abschwächen |
| Spray | S | Körner mit zufälligem Pegel und Korn, sprüht weiter, solange gehalten (*Density*) | Löcher sprühen |
| Vokal | F | Formanten a e i o u als Hüllkurve über die ganze Spalte | Gegenform |
| Stempel | T | Forge-Bibliothek (56) + Atlas 2026 (8) + eigene Aufnahmen | Form ausstanzen |
| Dodge/Burn | D | lauter Anteil heller | dunkler |
| Blur/Sharpen | K | Spektrum glätten (±2 Bins, Vorframe) | schärfen |
| Delay Smear | Y | Echos des Spektrums nach vorn verschmieren | Smear entfernen |
| Threshold | G | leise Anteile ausdünnen (Schwelle −60 … −10 dB unter der Spitze) | leise Zonen anheben |
| Radierer | E | Attenuate / Restore (Restore setzt **alle** Felder zurück) | — |
| Morph | M | Push · Expand · Pinch · Shear · Relax | — |

## Stempel (Forge-Bedienlogik)
- Klick setzt den Stempel (ein Klick = ein Undo-Schritt). Mitte am Zeiger; **Shift** = an seiner Originaltonhöhe.
- **← / →** Breite, **↑ / ↓** Höhe: Tippen 0,004, Halten beschleunigt (ab 2 / 4 / 6 s: 0,015 / 0,03 / 0,06) — Bereich 0,2 … 4 wie in der Forge.
- **Q / E** drehen ∓π/32 (beim Stempel hat E Vorrang vor dem Radierer, wie in der Forge), **Mausrad** skaliert beide Achsen (× 1,085).
- Spiegeln in Zeit ⇋ / Frequenz ⇵, ↺ ↻, 1:1 (zurücksetzen); Anzeige `W · H · Grad`.
- **R / Capture**: Rechteck über das Spektrum ziehen → wird zum Stempel (aus dem gehörten Klang, also der Vorschau bei offenen Strichen);
  **Alt** beim Ziehen schneidet das Rechteck zusätzlich heraus. Esc bricht die Aufnahme ab, Enter zurück zum Setzen.
- **Geist**: der Stempel wird beim Zeigen genau mit der Transformation gezeichnet, die der Klang bekommt.
- Die Tasten wirken, solange der Zeiger über dem Spektrum ist oder der letzte Klick im Editor war — auch wenn der Fokus noch auf dem Stempel-Icon liegt.
- Maßstab: Forge-Stempel überspannen bei Höhe 1 die Achse 20 Hz … 20 kHz, eine Stempelspalte = ein Hop (10,7 ms bei 48 kHz).

## Kern (`015d-xen-wave-spaint-core-w01.js`)
- Optionale Felder `add · grain · blur · gate · smear · dodge` (werden erst angelegt, wenn ein Werkzeug sie braucht; Speicher nur bei Bedarf).
- **Gemalte Energie klingt auf der gemalten Tonhöhe**, auch weit unter einem FFT-Bin (23 Hz): lokale Maxima der add-Spalte sind Teiltöne
  (Tonhöhe = Schwerpunkt des Hügels, Pegel = Parabel), von Frame zu Frame mit eigener laufender Phase verfolgt (Glissandi laufen weiter) und
  über die Hann-Hauptkeule (±2 Bins) verteilt. Breite Flächen werden Bin für Bin gefüllt (Energie pro Zeile konstant). grain 1 = tonal … 0 = Rauschen.
  1 add = Sinus mit −18 dBFS.
- Threshold negativ (Alt) hebt leise Anteile an (wie Restore in der Forge).

## UI (`015d-xen-wave-spaint-w01.js`)
- Ein gemeinsamer Zellen-Besucher für alle Malwerkzeuge (Copy-on-write je Spalte für Undo, „ein Anstrich“: überlappende Tupfer stapeln nicht).
- Undo/Redo, Fenster-Wachstum, Render, Apply, Tönung und Live-Bild arbeiten mit allen Feldern; das Live-Bild zeigt gemalte Energie,
  Dodge/Burn und Threshold sofort, Blur/Smear als Tönung.
- Reglerzeile zeigt nur, was das Werkzeug braucht (Size/Int/Hard, Tone, Partials, Roll-off, Density, Vokal, Stempelgruppe).
- Cursor: Obertonmarken (Harmonisch), Formantbänder (Vokal), Linienvorschau, Aufnahme-Rechteck, Stempel-Geist.

## Tests
- `tests/spectral_paint_core.test.cjs` 17/17, neu: Linie bei 110 Hz klingt bei 110 Hz (−18 dBFS ± 1,5 dB, Nachbarbins > 12 dB leiser);
  Obertonkamm 98 Hz (jeder Teilton auf seinem Pegel ± 1,5 dB), Rausch-Korn ohne Tonhöhe; Threshold / Lift / Dodge / Burn / Blur / Smear.
- Neu `tests/e2e/wave_spectral_tools.cjs` (echte Maus und Tasten): 14 Werkzeuge in der Kopfzeile, Forge-Icons; Harmonisch 220 Hz → 220/440/660 Hz
  fallend, dazwischen > 25 dB leiser; Linie mit Shift = reiner 1-kHz-Ton (+40 dB über Umgebung); Stempel-Bibliothek inkl. Atlas 2026; Tasten
  (0,004 je Tipp, Beschleunigung beim Halten, Q/E), Mausrad; Ausdehnung des gesetzten Stempels folgt Breite / Höhe / 90°-Drehung exakt (± 3 Spalten),
  Spiegeln ändert sie nicht; Capture + Shift-Setzen erklingt bei 1 kHz an neuer Stelle (+57 dB), nicht auf Zeigerhöhe; übrige Pinsel je ein Strich,
  alle Felder entstehen, Vorschau endlich, Apply schreibt.
- Weiter grün: `wave_spectral_paint`, `wave_spectral_paint_long`, `wave_spectral_morph_opposing`, `wave_spectral_layout`, `wave_spectral_view`.
