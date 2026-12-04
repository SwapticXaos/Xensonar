# STAMP-PAD-01 · Stempel ⇄ Audio Scratchpad: keine „hängenden“ Zustände mehr

Stand 2026-12-04. Anlass: Beim Radieren eines Stempel-Motivs im Scratchpad zeigte das Bild mal das volle, mal das radierte Motiv,
und beim anschließenden Stempeln war das Radierte wieder da.

## Befund (im Browser nachgestellt, `tests/e2e/stamp_scratch_link.cjs`)

Radier-Striche sind bis „Apply“ bzw. „Pad → Stamp“ eine offene Vorschau-Ebene über dem Audio. An mehreren Stellen fiel die Anzeige
oder der Stempel auf das unbearbeitete Audio zurück:

1. **Geparkter Workspace zeigte das Original.** Wechsel Scratchpad → Projekt (z. B. Klick ins Projekt-Spektrum zum Stempeln):
   Die offenen Striche wurden geparkt, das Scratchpad-Bild fiel auf das unradierte Motiv zurück; zurück im Scratchpad war das
   Radierte wieder da. Ebenso zeigte die Projektansicht ihre offenen Striche nicht, solange das Scratchpad aktiv war.
2. **Stempel nahm das alte Motiv.** Nur „Pad → Stamp“ übertrug die Scratchpad-Bearbeitung in den Stempel. Wer direkt ins Projekt
   stempelte, stempelte das unradierte Motiv.
3. **Abgebrochener Render beim Parken.** Ein Strich, dessen Render beim Wechsel noch lief, fehlte in der geparkten Vorschau.
   Partial-Regler, FX- und Donor-Parameter, die noch auf ihren Verzögerungs-Timer warteten, gingen beim Wechsel ganz verloren.
4. **Worker vergaß FX/Donor-Daten.** Jeder Wechsel initialisiert den Worker neu (`init` löscht alles); die Sitzung hielt ihre
   FX-Wet-Fenster und Donoren aber für übertragen → der nächste Render ließ FX-/Donor-Striche stillschweigend weg.
5. **Spektrogramm startete beim Original.** Jeder neue Render-Zustand wurde aus dem *unbearbeiteten* Original vorbefüllt und dann
   neu berechnet: Wo kein Live-Bild darüber liegt (Übersicht, geparktes Scratchpad), blitzte das volle Bild bei jedem Strich auf.
6. **Violette Auswahl flackerte** im Scratchpad: Das deckende Live-Bild verdeckte sie beim Malen, nach jedem Render kam sie zurück.

## Änderungen

- `015d-xen-wave-spaint-w01.js`
  - `saveWorkspaceState`: wartende Partial-/FX-/Donor-Änderungen werden übernommen; ein unfertiger Render wird aus dem
    Undo-Cache oder synchron (`renderParkedSync`, Fenster ≤ 8 s, ohne Donor) fertiggestellt.
  - `displayAsset`/`parkedPaint`: Der geparkte Workspace zeigt seine Vorschau (Scratchpad im Projektmodus und umgekehrt).
  - `padStampSource`/`syncStampFromPad`: Der Stempel, der aus dem Scratchpad kommt, folgt dessen Bearbeitung (offene Striche
    eingeschlossen), sobald im Projekt gestempelt oder das Stempel-Werkzeug gewählt wird. Perspektive, Größe, Drehung bleiben.
    Ein inzwischen aus der Bibliothek gewählter Stempel wird nicht überschrieben.
  - `initRunner`: FX-Wet-Fenster werden nach jedem `init` erneut gesendet, Donoren als „nicht gesendet“ markiert.
  - `commitRender`/`seedSpectrum`: Neuer Zustand startet vom zuletzt gezeigten Zustand (alle früheren Striche), nicht vom Original.
  - Overlay: violette Auswahl auch über dem Live-Bild im Scratchpad. Neuer Strich hebt A/B-Bypass auch im Scratchpad sichtbar auf.
- `015d-xen-wave-ui-w01.js`: beim Wechsel ins Projekt mit aktivem Stempel-Werkzeug `syncStampFromPad()`.

## Prüfung

- neu `tests/e2e/stamp_scratch_link.cjs`: grün (auf main rot: geparktes Scratchpad zeigte das Original).
- grün: `wave_spectral_paint`, `wave_spectral_fx`, `wave_spectral_partials`, Unit-Tests (184).
- unverändert rot wie auf main: `harmony_grid_and_lifecycle.test.cjs` (Unit), `wave_spectral_tools`, `wave_spectral_donor`,
  `wave_spectral_more` (Browser).
