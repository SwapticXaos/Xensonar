# SPAINT-MEM-01 · Spectral Paint / Wave Editor: Speicherstau beseitigt (Browser-Abstürze)

Stand 2026-12-03. Anlass: gehäufte Tab-Abstürze beim Arbeiten mit Spectral Paint im Wave Editor (Spectral Forge).

## Befund (gemessen, nicht geschätzt)

Neuer Browser-Test `tests/e2e/spectral_paint_memory.cjs`: 4-Minuten-Stereo-Song laden, Spektrumansicht, 24 Radierer-Striche,
8× Undo, 8× Redo, danach Resident-Speicher des Renderer-Prozesses messen.

| | Renderer-RSS-Zuwachs | ≈ Song-Vollkopien (L+R float) |
|---|---|---|
| vorher (main 521572a) | **+2094 MB** | 25,9 |
| nachher | **+337 MB** | 4,2 |

Bei längeren Songs oder längerem Malen wuchs der Speicher weiter bis zum Absturz.

### Ursachen

1. **Vollkopie des ganzen Songs pro Render.** Jedes gerenderte Strich-Ergebnis (und jedes gecachte Undo/Redo) baute
   `s.doc.channels.map(ch => ch.slice())`, also L+R des kompletten Songs (≈ 80 MB bei 4 min Stereo), nur um das 20-s-Fenster
   einzusetzen.
2. **Spektrogramm-Cache hielt die Kopien fest.** `__XenWaveSpectral` merkt sich bis zu 24 Audio-Zustände (für 0-ms-Undo). Jeder
   Eintrag hielt `chans` (die Vollkopie), `asset` (dazu noch Mono- und Side-Kopie) sowie Canvas-Bitmap **und** ImageData
   (je Breite×Höhe×4) fest – auch nachdem er fertig berechnet war. 24 Zustände × mehrere Ansichten → GB.
3. **FX-Pinsel:** pro FX-Typ eine weitere Vollkopie des Songs, nur damit das Live-Bild die Wet-Pegel des Fensters lesen kann.
4. **Render-Cache** (Undo/Redo-Vorschauen) nur nach Anzahl (12) begrenzt, nicht nach Bytes; **Donor-Vorhör-Cache** unbegrenzt.

## Änderungen

- `015d-xen-wave-spectral-w01.js`
  - Ein fertig berechneter Spektrogramm-Eintrag lässt sein PCM los (`chans`/`asset` → `null`, Kanalzahl bleibt in `nch`).
  - Nach dem fertigen Bild wird das ImageData freigegeben (nur bei Profil-/Gain-Wechsel neu angelegt).
  - Zustands-Cache mit Byte-Budget (160 MB): die 3 neuesten Zustände behalten ihre Bitmaps (0-ms-Undo), ältere nur die
    Pegel-Bytes (ein LUT-Durchlauf ≈ 2–5 ms beim Zurückkehren), über Budget fällt der älteste Zustand weg.
  - `retire(chans)`: wer gepoolte PCM-Puffer überschreibt, meldet das vorher; unfertige Einträge auf diesen Puffern werden
    verworfen (kein Mischbild zweier Zustände).
  - Assets dürfen ein Excerpt tragen (`__specOffset`, `__specFrames`): das Spektrogramm liest es an Ort und Stelle.
  - `stats()` zur Diagnose.
  - Oktav-Beschriftung mit dunkler Kontur statt `shadowBlur` (der Gauß-Schatten lief bei jedem Verfeinerungsschritt).
- `015d-xen-wave-spaint-w01.js`
  - `previewWork()`: zwei gepoolte Vollpuffer pro Session (Double Buffering). Pro Render wird nur noch das Fenster
    umgeschrieben; der gezeigte Zustand bleibt unangetastet, der freie Puffer wird vorher bei `retire` abgemeldet.
  - FX-Pinsel-Wet-Assets sind jetzt Excerpts (keine Vollkopie je FX-Typ).
  - Render-Cache zusätzlich auf 48 MB begrenzt (mindestens 2 Zustände bleiben).
  - Donor-Vorhör-Cache: höchstens 8 Einträge (LRU).
  - Overlay-Geometrie ohne Layout-Lesezugriffe im Schnellpfad (vorher `clientWidth`/`scrollLeft` = erzwungener Reflow pro Frame);
    ResizeObserver + Scroll invalidieren, 250-ms-Nachmessung bleibt als Netz.

## Layout-Sprung Wave ⇄ Spektrum (schmale Fenster)

Die Frequenz-Zoom-Gruppe im Loop-Mask-Kopf sollte in der Wave-Ansicht unsichtbar ihren Platz halten
(`.xwe-paint-zoom[hidden]{display:inline-flex;visibility:hidden}`). Die gebündelte Basis-CSS setzt aber in einer Cascade-Layer
`[hidden]{display:none!important}` – ein geschichtetes `!important` schlägt jedes ungeschichtete, die Regel griff nie. Bei ≤ 1000 px
brach der Kopf deshalb beim Umschalten in eine zweite Zeile um (+48 px Sprung). Jetzt: Klasse `is-off` + `inert`/`aria-hidden`.

## Vorbestehend rote Browser-Tests repariert (auf main ebenfalls rot)

- `wave_spectral_paint`: Nach „Clear“ (seit einiger Zeit per Undo umkehrbar) bleibt die Session offen; der Test gab das Session-Objekt
  an Node zurück → Playwright serialisierte alle Felder/Puffer, der Testprozess lief auf > 13 GB und wurde vom Kernel beendet. Zudem
  holte er zwei komplette Preview-Arrays nach Node; der Vergleich läuft jetzt in der Seite.
- `wave_spectral_view`: gespeicherte Ansicht-Prefs tragen inzwischen weitere Felder → Teilmengenvergleich.
- `wave_taktometer_seek`: `name:'Stop'` traf (Teilstring) den Forge-Button „Stop preview“; der Play-Toggle heißt „Play Audio“ mit
  `aria-pressed`.
- `wave_playhead_scale`: der Playhead wird per `transform: translate3d` bewegt, nicht mehr per `left`.
- `wave_spectral_layout`: grün durch den Layout-Fix oben.

## Branch-Abgleich (Stand 2026-12-03)

Alle jüngeren Arbeitszweige (`fix/*`, `feat/*`, `perf/*`, `refactor/*`, `claude/gracious-faraday-axytfu`, …) sind inhaltlich in `main`
(Squash-Merges, identischer Baum). Zweige ohne gemeinsame Historie mit `main` (`tech-debt-wave-*`, `storage-opt-finish-and-tech-debt`,
`fix/song-parts-*`, …) sind ältere Linien vor dem Neuaufbau von `main`; ihre Inhalte stecken in weiterentwickelter Form in `main`.

## Build-Synchronität

`index.html` war seit `acc4842` ohne esbuild gebaut worden (11,1 MB); der CI-Job `index-html-sync` baut mit esbuild und ist seitdem
rot. Neu gebaut mit `npm ci --prefix tools/slim && python3 tools/build.py` → 9,8 MB (≈ 1,3 MB weniger JavaScript zu parsen).
Wer ohne `tools/slim/node_modules` baut, erzeugt die größere Variante und bricht den Sync-Check erneut.

## Prüfung

- `node tests/e2e/spectral_paint_memory.cjs dist/XenSonar_PROBE.html` (neu)
- `bash tools/run_tests.sh` (mit `npm ci --prefix tools/slim`)
- `XEN_E2E_ONLY='wave_spectral|spectral_paint_memory|wave_taktometer|wave_playhead' tools/run_e2e.sh --fast`
