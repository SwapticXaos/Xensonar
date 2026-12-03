# LOOP-TRIM-LIVE-01 · Loop live trimmen = nur Loop-Grenzen verschieben (wie die Loop Mask)

Parent: `f340dcf` (LOOP-EDIT-SMOOTH-01). Zone HEISS (Live-Material-Player / Phasen-Worklet). Status: CODE_PRESENT, BROWSER_CHECKED (gemessener Ausgang + sample-genauer Worklet-Test), nicht am Gerät, nicht von Hand gehört.

## Vorher
Jeder Bar-Edit im Loop Editor (Quick Rack) erzeugte eine neue PCM-Kopie des Takes, übertrug sie in einen **neuen** Phasen-Worklet-Player und blendete zum nächsten Raumtakt über (zwei Player kurz gleichzeitig, voller PCM-Transfer pro Edit).

## Jetzt
- **Reiner Trim** (vorne/hinten Takte weg, auch das Zurücknehmen bis zum Original): der Take spielt das **Original** mit engeren Loop-Grenzen (`__xenMaterialTrimEntry`: ein Quell-Takt = Loop-Bereich / Takte, damit bleibt die Abspielrate exakt die des Takes).
  Läuft der Take schon, schickt `__xenMaterialLiveCrop` dem **laufenden** Player nur neue Grenzen (`player.crop`) zum nächsten Raumtakt, mit derselben Phasen-Abbildung wie die bisherige Übergabe (`__xenRackPhaseHandoff`). Kein neuer Player, kein PCM-Transfer, keine Überblendung.
  Im Worklet (`crop`-Nachricht) wird die Grenze **sample-genau** zum Taktzeitpunkt gesetzt; der Playhead läuft weiter, solange seine Stelle im neuen Loop liegt. Liegt er in einem weggeschnittenen Takt, springt er an die abgebildete Stelle mit 8-ms-Blende.
- **Naht** eines getrimmten Loops (Ende → Anfang) im Worklet: Fortsetzungs-Blende wie bei der Loop Mask. Ausgeblendet wird, was im Take **wirklich** hinter dem neuen Ende folgt (bzw. hinter dem Take-Ende dessen eigener Loop-Anfang, wo der ungeschnittene Loop weiterliefe), eingeblendet der neue Anfang, 8 ms equal-power. Ein ungeschnittener Loop ist unverändert (bit-genau).
- **Stilletakte hinzufügen** braucht weiter neue PCM → bisherige Übergabe mit Überblendung (LOOP-EDIT-SMOOTH-01).
- Rückfall auf die Übergabe, sobald sich noch etwas anderes ändert: Tempo, Zeitmodus, ATT übernommen, Pitch-Variante aktiv, nativer Player (kein Worklet), laufende Übergabe.

## Messung
- `tests/e2e/loop_trim_live_worklet.cjs` (neu, OfflineAudioContext, sample-genau): ungeschnitten bit-genau; getrimmte Naht 2. Differenz = Signalniveau (1,4e-3) statt Rohsprung 4,6e-1; Crop am laufenden Player hält den Playhead sample-genau; verschobener Playhead geblendet. Gegenprobe ohne Naht-Blende: Test rot.
- `tests/e2e/loop_edit_live_smooth.cjs` (umgebaut): 9 Live-Crops in einer echten Session (langsam und schneller als ein Takt), **0 Übergaben**, keine Sprünge am Ausgang; der Stilletakt danach wird übergeben, ebenfalls ohne Sprung.
- Hash-Pin des Worklet-`process()` in `tests/expressive_burst_contract.test.cjs` bewusst neu gesetzt (Provenienz im Kommentar).
- Grün: Unit-Suite, `looprec_bars`, `looprec_seam`, `loop_trim_and_more_choices`, `live_tempo_material`, `looprec_live_lanes`, `loop_seam_live`, `dj_seek_nudge`, `loop_clock_line`, `pcm_take_stale_clock_live`, `stems_with_take`, `looprec_retry_other_tab`.

## Offen / bewusst nicht
- Die Edit-PCM wird im Loop Editor weiterhin gerendert (andere Verbraucher: Raumwechsel, DJ-Stage, Session-Archiv); die Live-Wiedergabe braucht sie bei reinem Trim nicht mehr.
- Mit aktiver Pitch-Variante (vorgerendert nur für den Loop-Bereich) läuft ein Trim über die Übergabe.
