# REC-UI-02 · Aufnahme-Leiste im Live Room neu geordnet (Master Recording + Stems)

Parent: `19cc498` (TECHDEBT-1130). Rollback: `19cc498`. Zone: KALT (Markup/CSS). Audio und Aufnahme-Logik unverändert (`__XenStemRecorder`, Master-Recorder).

## Vorher
Erklärtext links, Stems-Kasten rechts oben mit gleich aussehenden Knöpfen für Modus, Auswahl, Abgriff und „Rec also records stems“, darunter „Drums in Take“, kleiner Rec-Knopf und NAME-Feld ohne Ordnung.

## Jetzt
- **Kopf:** Titel „Master Recording“, Format, Archiv-Hinweis, ein kurzer Erklärsatz, Quelle. Rechts der Transport: Rec / Enough! (größer, Hauptaktion) und Add Marker.
- **Karte „Take“:** NAME-Feld (Forge-Namensgrammatik bleibt), „Drums in Take“ als Segmentschalter (with / without).
- **Karte „Stems → Multitrack“:** Aufnahmeknopf im Kopf der Karte (pulsiert rot während der Aufnahme). Darunter die Einstellungen als erkennbare Bedienelemente: **Split** (By role / By instrument) und **Tap** (After EQ / Before EQ) als Segmentschalter, **„Rec also records stems“** als Kippschalter, die Stems als **farbige Chips** (eine Farbe je Rolle bzw. Klangquelle). Hinweistext und Status darunter.
- Unter 1100 px stehen die Karten untereinander; Fokusrahmen für die Tastatur; `prefers-reduced-motion` ohne Puls.
- Alle Testattribute und Texte bleiben (`data-xen-stems-rec`, `data-xen-stem-mode`, `data-xen-stem-tap`, `data-xen-stem-role`, `data-xen-stems-withtake`, „Record stems → Multitrack“, „By instrument“, „Before EQ“).
- Dateien: `src/runtime/instrument/09_monitoring_and_manual_patterns.js`, neu `styles/post-oct/rec-ui-02.css` (im Abschnitt `css-024-inline` hinter `028_inline-028.css`).

## Tests
Grün: `stems_record`, `stems_setup`, `stems_instruments`, `stems_with_take`, `unload_guard_recording`, `room_seams_recording`, `pcm_take_stale_clock_live`, `looprec_live_lanes`, `mtw04_level_and_input`, `tooltips_english`, `run_tests` 177/0, `engine_smoke`. Optik per Screenshot (1440 px Rollen- und Instrumentenmodus, 760 px).
