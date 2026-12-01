# SPECTRAL-PAINT-11 · die offenen Werkzeuge: Verlauf, Klon/Heilen, Stiftdruck, Donor Blend A→B, Hits, Song → Donor Library

| Werkzeug | Bedienung | Technik |
|---|---|---|
| **Gradient** (J) | Von A nach B ziehen: Die Wirkung des gewählten Werkzeugs (FX, Donor, Boost, Radierer, Dodge, Blur, Smear, Phase, Width, Freeze, Threshold, Vokal) steigt entlang des Zugs, in einem Korridor ±Size. Shift: rein zeitlich oder rein in der Frequenz. Alt: fällt statt steigt. Die Regler des Zielwerkzeugs (z. B. FX-Typ, Donor) bleiben sichtbar. | Gewicht je Zelle = Pinselprofil(t entlang A→B) × weiche Kante quer dazu; Geometrie auf dem Bildschirm (gleich in jedem Zoom). Ein Undo-Schritt. |
| **Clone** (Q) | Alt-Klick setzt die Quelle, dann malen: Der Inhalt der Quelle erscheint unter dem Pinsel, mit Versatz in Zeit **und** Frequenz. „Aligned“: Der Versatz bleibt für weitere Striche. Der Cursor zeigt die Quelle. | Phase-Warp mit festem Versatz (`dx`, `dy`): Die Zelle liest den Inhalt bei (m − dx, u − dy). Das Sitzungsfenster schließt die Quelle mit ein. |
| **Heal** (Clone-Modus) | Über Störungen malen (Klicks, Huster, Störtöne). Gefüllt wird aus dem Bereich direkt daneben (links, mit Alt rechts). | Clone mit automatischem Versatz von 2 × Size in der Zeit. |
| **Stiftdruck / Neigung** | Mit einem Stift: Druck regelt die Stärke (0,15 … 1), Neigung den Winkel einer flachen Spitze. Maus bleibt unverändert. | `PointerEvent.pressure` / `tiltX`, `tiltY` je Tupfer. |
| **Donor: Blend to B** | Zweiten Donor wählen: Jeder Strich blendet von A (Anfang) zu B (Ende). Zwei Klangfarben in einer Geste. | Nach dem Strich wird je Spalte entlang der Strichrichtung zwischen den Feldern `dn:A` und `dn:B` aufgeteilt. Das B-Feld existiert schon vor dem Strich, damit Undo es kennt. |
| **Donor-Timing „Hits“** | Der Donor setzt bei jedem Anschlag des Songs neu an, auch ohne Tonhöhe (Schlagzeug, Plucks, Konsonanten). | Anschläge = Spitzen des Energieflusses im Original (≥ 35 % des stärksten, ≥ 4 Frames Abstand). |
| **Song → Donor Library** | „Save to Library“ bei einer Aufnahme aus dem Song: Sie wird ein Eintrag der Donor Library und ist damit in Forge, Dual Donor Assembly und hier nutzbar. | Brücke `__XenDonorAccess.save(name, {channels, sampleRate})`, derselbe Speicherweg wie in der Forge. |

## Tests
- Neu `tests/e2e/wave_spectral_more.cjs` (echte Maus, Stift per PointerEvent):
  - Klon: 440 Hz bei 1 s → 880 Hz bei 6 s (−114 → −25 dB).
  - Heal: Störton −16,5 → −32,8 dB, Ton darunter ±0,0 dB.
  - Gradient: Boost steigt 2,5 → 24 dB.
  - Stiftdruck 0,3 / 1,0: 7,2 / 24 dB.
  - Blend: A/B = 0,91/0,09 → 0,5/0,5 → 0,09/0,91.
  - Hits: Anschläge bei 3,0 / 5,0 s gefunden.
  - Library: +1 Eintrag.
- Weiter grün: `wave_spectral_tools` (23 Werkzeuge), `_tips`, `_phase`, `_partials`, `_fx`, `_donor`, `_donor_follow`, `_rhythm`, `_paint`, `_paint_long`, `forge_sleep_parked`; Kern 30/30.
