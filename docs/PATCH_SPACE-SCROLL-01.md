# PATCH SPACE-SCROLL-01 · Leertaste scrollt nicht mehr + HOVER-HINT-01

Stand 2026-12-05.

## Leertaste: nur noch Halte-Taste des Editors
- **Fehler:** Hatte ein Schieberegler der Spektral-Leiste den Fokus (nach dem Verstellen von Size / Hard / Round / Int), ließ der
  Editor die Leertaste durch. Er hielt jedes `<input>` für ein Textfeld. Der Browser scrollte die Seite um eine Bildschirmhöhe,
  und der Lift startete nicht.
- **Jetzt:**
  - Nur Felder, die Text aufnehmen (Text, Zahl, Textarea, editierbarer Text), behalten die Leertaste.
  - Auf Schiebereglern, Checkboxen und Buttons gehört sie dem Editor (Halten = Lane-Lock / Space-Morph) und scrollt nie.
  - Eine Auswahlliste mit Fokus behält die Leertaste nur, solange die Maus nicht über dem Spektrum ist.
- **Doppelbelegungen geprüft:** Im Test wird jeder Tastatur-Empfänger der App mitprotokolliert. Die Leertaste wird in allen
  Situationen von genau einem Empfänger behandelt, dem Editor. Keine Instrument-Tastatur, kein Transport, kein Seiten-Scroll.

## HOVER-HINT-01: kein Loop-Mask-Tooltip über der Arbeitsfläche
- Die große Fläche (Wave/Spektrum) trug den Tooltip „Independent Loop Mask · …“, der beim Arbeiten ständig aufging.
- Die Erklärung steht jetzt nur noch an der Überschrift „Loop Mask“.

## Test
- `tests/e2e/wave_space_keys.cjs`: Leertaste nach Fokus auf vier Reglern, einer Auswahlliste und ohne Fokus.
  - Kein Scroll.
  - Genau ein Empfänger, der Editor.
  - Space-Lift startet auch mit Fokus auf einem Regler.
  - Kein Loop-Mask-Tooltip auf einer Arbeitsfläche.
