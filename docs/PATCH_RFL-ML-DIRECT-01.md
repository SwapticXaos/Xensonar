# RFL-ML-DIRECT-01 · Melodic Loop im Root Follow Loop: synthetisiert statt granuliert, Roh-Audio als Hybrid

Parent: `2a8480b` (ENGINE-REIFE). Rollback: `2a8480b`.
Zone: **WARM** (Spieler/Instrument vorbereiten, einmal je Loop-Sitzung; Entscheidung beim Senden), **HEISS** nur über den unveränderten Nodal-Worklet.
Daten-Owner: Root-Follow-Eintrag (`synthPattern.nodalInstruments`, neu, additiv; fehlt es, gilt die Bibliothek). Status: CODE_PRESENT, UNIT_VERIFIED, BROWSER_CHECKED (Chromium headless, `file://`). **Nicht gehört.**

## Vorgabe (Nutzer, 30.11.)
Ein Melodic Loop im Root Follow Loop wird nicht granular umgerechnet, außer er enthält Roh-Audio-Samples; dann ist er ein Hybrid aus granular und synthetisch.

## Befund vorher
- Der Root Follow Loop hat zwei Wege: **direkt** (`sourceKind:"synth"`, `renderMode:"direct"`, Notenplan; `lSe` → `cSe`: Synth-Noten als Oszillator-Stimmen, Sample-Noten als Audio, also schon ein Hybrid) und **granular** (gerendertes Audio).
- Der Melodic Loop (`__mlNodalRflConfig`, `src/rooms/canonical.js`) wählte den granularen Weg, sobald der Loop **Nodal-Instrumente, gespeicherte Entrophon-Sounds, eigene Instrumente oder ein Spur-Panorama** enthielt; Statusmeldung „no direct Nodal RFL synth yet“. Beim Abspielen stufte `__mlRflLegacyNodalFallback` jeden Eintrag mit `nodal:`-Noten zusätzlich auf gerendertes Audio zurück.
- Der direkte Weg konnte Nodal nicht: `dL` wirft für `nodal:`-IDs; Entrophon- und eigene Instrumente fielen still auf den Standard-Synth `subPulse`.
- Spur-Pan war kein echter Hinderungsgrund mehr: `lSe` reicht `note.panOverride ?? track.pan` an jede Note durch.

## Änderung
- **Neu `src/audio/rfl/03_nodal_direct.js`:** Nodal-Noten des direkten Wegs spielt derselbe Echtzeit-Spieler wie im Melodic Loop (`__XenNodalLive`), auf der Root-Follow-Zielfrequenz jeder Note.
  - Je Sitzung und Pan-Position gibt es einen Spieler. Er steht in `refs.activeNodesRef` und endet deshalb mit dem RFL-Stopp/-Fade.
  - Stimmenbudget wie im Melodic Loop: ein globales Ticket je Stimme, DSP-Kosten im gemeinsamen Ledger. Pegelvertrag gleich: Spurlautstärke × 0,7.
  - Klingende Noten werden beim Grundtonwechsel nachgestimmt wie die Synth-Stimmen (`setFrequency`, ab 1 Cent).
  - Diagnose: `__XenRflNodalDirect.stats()`.
- `cSe`: `nodal:`-Noten gehen dorthin. `lSe`: bereitet die Instrumente des Musters vor (idempotent) und stimmt nach.
- `tge` (Normalisierung des Eintrags): lässt die eingebettete Bank `nodalInstruments` durch (Schlüssel `nodal:`, höchstens 48, reines JSON).
- `__mlRflLegacyNodalFallback`: Gerendertes Audio nur noch, wenn ein Nodal-Instrument weder eingebettet noch in Werk/Bibliothek auffindbar ist. Ältere Einträge mit Bibliotheks-Instrument laufen damit auch synthetisch.
- `__mlNodalRflConfig`:
  - Notenplan (synthetisch, Nodal-Instrumente eingebettet), außer der Loop enthält gespeicherte Entrophon-Sounds oder eigene Instrumente (die synthetisiert der direkte Weg noch nicht).
  - Spur-Pan ist kein Grund mehr; `__mlHasTrackPan` entfällt.
  - Statusmeldung je Fall: „synthesized, no granulation“ / „synthesized, audio blocks granular: hybrid“ / „rendered audio … not synthesized there yet“.

## Messung (`tests/e2e/rfl_melodic_direct.cjs`)
Muster: Nodal „Troodle“, Linien 220/330 Hz, Pan −0,8, eine Note über 3,5 Schläge; dazu eine Werks-Synth-Spur.
| | Ergebnis |
|---|---|
| Nodal-Noten gespielt / abgelehnt / nicht vorbereitet | 22 / 0 / 0 |
| Granular-Abspielknoten, residenter Granular-Worklet | 0 / 0 |
| Intervall 330/220 | 308,59 / 205,73 = 1,4999 (Position A), 441,32 / 294,21 (Position B) |
| Grundton folgt der Maus | 205,73 → 294,21 Hz; klingende Note nachgestimmt (`retuned` 1) |
| Pan | L 0,058 / R 0,009 |
| Hybrid (+ Sample-Block aus der Sample-Bibliothek) | Nodal weiter synthetisiert (12 Noten), Audio-Block über den Sample-/Granularweg (30 Abspielknoten) |
Vor dem Patch: derselbe Eintrag lief über den residenten Granular-Worklet (`resident` 1, 0 Nodal-Noten).

## Tests
Neu: `tests/rfl_melodic_route.test.cjs` (Entscheidungsregeln mit den echten Funktionen, 5/5) und `tests/e2e/rfl_melodic_direct.cjs`. Grün: `run_tests` 177/0, `live_tempo_rfl`, `rfl_resident_clock_live`, `meta_copy_root_follow`, `melodic_factory_sounds`, `melodic_rclick_play_and_octave_glow`, `song_sources`, `stems_instruments`, `engine_smoke`.

## Offen
- **Anhören**: Klangfarbe und Pegel gegenüber dem bisherigen granulierten Render; Verhalten bei schnellen Grundtonsprüngen.
- Gespeicherte Entrophon-Sounds und eigene Instrumente werden im Root Follow Loop noch nicht synthetisiert (Loop mit solchen Spuren: weiter gerendertes Audio). Nächster Schritt: Entrophon-Noten über den C11-Weg als direkte Noten.
- Die allererste Note nach dem Start kann fehlen, wenn das Instrument noch vorbereitet wird (gezählt als `unprepared`; im Test 0).

---

# RFL-ML-DIRECT-02 · Entrophon ebenfalls synthetisiert (Nachtrag, selber Tag)

Parent: `f75b3ec`. Rollback: `f75b3ec`. Zone: WARM (ein Render-Worker je Root-Follow-Sitzung, Jobs nacheinander, Cache ≤ 64 MB), Audio je Note eine Pufferquelle wie im Melodic Loop selbst. Nicht gehört.

## Was der Melodic Loop tut, und was der Root Follow Loop jetzt tut
Der Melodic Loop rendert jede Entrophon-Note mit dem C11-Kern im Worker auf ihrer exakten Frequenz (`prepareEntrophonMelodicSources`). Neu `src/audio/rfl/04_entrophon_direct.js` macht dasselbe auf dem gefolgten Grundton:
- **exakt:** Jede Note wird auf ihrer Root-Follow-Zielfrequenz gerendert und zwischengespeichert. Schlüssel: Form der Note (Dauer, Anschlag, Fades, Konturen) plus Frequenz auf 0,01 Hz. Der gefolgte Grundton ist auf das Raster quantisiert, also treffen nach einem Durchlauf alle Noten den Cache.
- **Vorlauf:** Jeder Planer-Takt stellt das ganze Muster für den aktuellen Grundton in die Warteschlange (≤ 96 Aufträge, Duplikate entfallen).
- **Überbrückung:** Fehlt die exakte Synthese noch, spielt die nächstgelegene Synthese **derselben Note** mit angepasster Geschwindigkeit (eine synthetische Note, umgetastet, keine Körner). Höchstens eine Oktave Abstand, sonst wird die Note verworfen (gezählt).
- **Grundton bewegt sich:** Klingende Noten folgen über `playbackRate` (ab 1 Cent, 26 ms Glättung wie die Synth-Stimmen).
- Instrumente reisen eingebettet mit dem Eintrag (`synthPattern.entrophonInstruments`); Werk und Bibliothek dienen als Rückfall.
- Pegel wie im Melodic Loop: Spurlautstärke.
- Ins gerenderte Audio fällt ein Loop jetzt **nur noch mit eigenen Instrumenten** (Rezepte mit mehreren Artikulationsfeldern je Note).

## Messung (`tests/e2e/rfl_melodic_direct.cjs`, Werks-Entrophon, Pan +0,6)
| | Ergebnis |
|---|---|
| Noten aus exakter Synthese / überbrückt / verworfen | 23 / 0 / 0 (der Vorlauf greift vor der ersten Note) |
| Gerenderte Frequenzen | 205,73 · 308,59 (Verhältnis 1,4999); neuer Grundton: 294,21 · 441,32 |
| Klingende Noten nachgestimmt | 3 |
| Quellen in 4,2 s | 8 (je Note eine, kein Kornstrom) |
| Pegel L / R | 0,067 / 0,206 |
Grün: `rfl_melodic_route` 6/6, `run_tests` 177/0, `live_tempo_rfl`, `rfl_resident_clock_live`, `meta_copy_root_follow`, `melodic_factory_sounds`, `stems_instruments`, `song_sources`, `engine_smoke`.

## Offen
- Eigene Instrumente: Ein Rezept über Nodal/Entrophon/Werks-Synth mit mehreren Feldern je Note wird noch gerendert. Weg: Felder beim Senden zu `compiledGainCurve`/`compiledPitchSemitones` verdichten, die der direkte Weg schon kennt.
- Entrophon klingt im Melodic Loop lauter als Nodal (gleiche Pegelverträge wie dort); bitte im Zusammenhang anhören.
