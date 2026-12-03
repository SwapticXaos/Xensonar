# LOOP-EDIT-SMOOTH-01 · Loop live zurechtschneiden ohne Knacken (Quick Rack → Loop Editor)

Parent: `717cec8`. Zone WARM/HEISS (Live-Übergabe des Material Tracks). Status: CODE_PRESENT, BROWSER_CHECKED mit **gemessenem Audio-Ausgang** (AudioWorklet-Tap), nicht am Gerät, nicht von Hand gehört.

## Befund (gemessen)
Take läuft live, im Loop Editor werden Taktgriffe verschoben. Auswertung des gerenderten Ausgangs (Sprünge der 2. Differenz weit über dem lokalen Median, 10-ms-Fenster):
- ohne Edit: keine Sprünge außer den Noteneinsätzen des Takes selbst;
- mit Edits: **zwei Knackser pro Übergabe**, 0,226 s auseinander = Vorlauf-Start (Takt − 250 ms) und Beginn der 24-ms-Überblendung.

Ursache: `__xenLRF53Fade` hielt vor dem Einblenden den *aktuellen* Wert des Gain-Parameters (`param.value`). Beim frisch gebauten Kandidaten ist das der GainNode-Standard **1** (die gerade geplante 0 ist noch nicht gerendert). Der neue Player spielte also ab dem Vorlauf mit voller Lautstärke **zusätzlich** zum alten (verdoppelter Loop, Einsatz-Knackser) und fiel zu Beginn der Überblendung hart auf 0 (zweiter Knackser). Betrifft jede Live-Übergabe des Material Tracks mit laufendem Vorgänger (Bar-Edit, Material-Wechsel, Pitch-Variante, ATT).

## Fix
1. `src/audio/01_voice_and_rfl_ownership.js`: Einblenden (`descending=false`) hält ab „jetzt“ **0** bis zum Übergabezeitpunkt; Ausblenden hält wie bisher den laufenden Wert.
2. Naht des getrimmten Loops, nach dem Vorbild der Wave-Editor-Loop-Mask (konsolidiert, nicht nachgebaut): Ein **reiner Trim** (keine Stilletakte) nutzt jetzt dieselbe Naht-Reparatur wie die Loop Mask (`__xenSeamChannels`: Klick-Test; wenn nötig Fortsetzungs-Überblendung aus dem Material, das im Take hinter dem neuen Loop-Ende folgt, sonst Gleiten des Endes auf den Anfang). Vorher wurde jede Naht 5 ms auf **null** geblendet: kleine Lücke bei jedem Durchlauf. Mit Stilletakten grenzt das Audio an Stille, dort bleibt der kurze Raised-Cosine-Fade.

## Messung nachher
8 Live-Übergaben (davon 5 abgebrochene/ersetzte durch Edits schneller als ein Takt): 0 Sprünge in 300 ms vor / 80 ms nach jeder Übergabe. Gegenprobe: Test auf Parent rot.

## Vergleich mit der Loop Mask (Nutzerfrage „konsolidieren?“)
- **Loop Mask (Wave Editor):** ein laufender Quellknoten; beim Ziehen werden nur `loopStart/loopEnd` verschoben (`Id.updateLoopRangeLive`), Naht per `__xenSeamRegion`. Kein neuer Player → nichts zu überblenden.
- **Quick Rack Loop Editor:** ganze Takte, auch *hinzugefügte* Stilletakte, Phasen-Worklet-Player mit Pitch/ATT, Wechsel auf den nächsten Raumtakt → baut eine neue PCM und übergibt mit Überblendung. Die Naht-Logik ist jetzt dieselbe; der Übergabeweg bleibt getrennt, weil Stilletakte und die Phase-Engine eine neue PCM brauchen. Ein Umbau auf „nur Loop-Grenzen verschieben“ ginge für reine Trims, müsste aber in den Phasen-Worklet-Player (nicht nur in den nativen Quellknoten): eigener, größerer Schritt, nicht gemacht.

## Tests
- `tests/e2e/loop_edit_live_smooth.cjs` (neu, misst den Ausgang; Hilfe `tests/helpers/output_tap_init.js`).
- `tests/e2e/looprec_seam.cjs` angepasst: reiner Trim = keine Lücke, Pegel bleibt, stetige Naht; Sinus-Trim mit echtem Sprung wird repariert; Stilletakte weiter Fade auf 0.
- Grün: `looprec_bars`, `loop_trim_and_more_choices`, `loop_seam_live`, `live_tempo_material`.
