# Zusammenführung der offenen Branches, 29.12.2026

Arbeitslinie: `codex/f841-recovery-20261226`. Verfahren wie im [Abgleich vom 27.11.](BRANCH_AUDIT_2026-11-27.md): je Branch gemessen,
welcher Anteil seiner hinzugefügten Zeilen schon da ist, und der Rest einzeln am Inhalt geprüft.

## Übernommen
| Branch | Inhalt |
|---|---|
| `main` | Prüfberichte Phase II bis IV |
| `fix/song-analysis-partial-bins-and-ambiguous-shifts` (enthält `refactor/ts-round-c-synthesis`) | TS-MOD-42 bis 45: Raum 3, Partikelton, FX-Kurven, Raumregister und Welten; Korrektur der Songanalyse |
| `refactor/binding-audit-capability-surface` | TS-MOD-49: Fähigkeitsregister und Bindungsprüfung |
| `claude/zen-pascal-kgsmmo` | nur die Klangtests der Forge Voices; der Code war schon da, die Tests waren beim Umbau verloren gegangen |
| `integration/round-c-song-structure` | der Beispieltest zu Teil-Wiederkehren |

**Beim Zusammenführen gefunden:** Runde C hatte `prepareRoom3BodyMemoized` verloren. Der Klangkörper in Raum 3 wäre mit einem
TypeError ausgefallen, obwohl alle Tests des Branches und `tsc` grün waren. Die Funktion ist wieder da. 8951 Vergleichsfälle
alt gegen neu (`tools/parity/compare_builds.cjs`) zeigen keinen Unterschied.

## Bewusst nicht übernommen
| Branch | Grund |
|---|---|
| `perf/live-directness` (PR 56) | Versuch zur Latenz am Desktop. `LIVE_LATENZ_UEBERGABE_2026-12-14.md` verlangt vorher einen Vergleich auf echter Hardware |
| `fix/gb-00-green-build` | Veröffentlichung je Plattform; widerspricht dem neueren `desktop.yml` und lässt sich nur mit einer echten Veröffentlichung prüfen |
| `diagnose/*`, `diagnostics/*`, `test/xg-dsp-quality-measurement`, `integration/snap-audible-clock-compat`, `distribution/ubuntu-snap-stable-candidate` | einmalige Mess- und Diagnoseläufe |
| `reference/*`, `codex/granular-sample-hold` | Archiv |
| `integration/round-c-song-structure`, `tests/round_c_baseline_parity.test.cjs` | gegen die ältere Modulaufteilung geschrieben; der Vergleich alt gegen neu deckt dieselben Funktionen ab |

Alle übrigen Branches sind enthalten oder durch spätere Arbeit ersetzt, auch die offenen PRs 9, 13, 14, 15, 17, 57 und 65.
Gelöscht oder geschlossen wurde nichts.

## Typprüfung der ganzen App
Bisher waren 53 von 409 JavaScript-Dateien (3 % der Menge) typgeprüft, und niemand prüfte Aufrufe aus JavaScript in die
TypeScript-Module. `npm run typecheck:app` prüft jetzt Haupt-Bundle und Räume als ein Programm (12 MB, rund 35 s):

1. Aufrufe in TypeScript müssen passen: 2347 Aufrufe, 0 Fehler. Ausnahmen gibt es nicht.
2. Unbekannte Namen: keine.
3. Alles andere ist je Datei gezählt (`tools/app_types/baseline.json`, 3857 Meldungen). Die Zahl darf sinken, nicht steigen.
   Der größte Teil ist fehlende Beschreibung, kein Fehler.

Dabei gefunden und behoben:
- `wave.d.ts` beschrieb Funktionen, die es so nie gab (`encodeWav`, `loudness`, `commitRender`, Ebenen, Entwurfsspeicher).
- Der Zähler `rfl-sample-late-grain-dropped` war nicht angemeldet und wurde nie zurückgesetzt; die Diagnose zeigte alte Werte.
- Root Follow rechnete ohne Tempo unter hoher Audiolast mit 20 statt wie überall sonst mit 108 BPM und hielt den Grundton zu lange.
- `projectSwitch` im Wellen-Editor: ein Zugriff auf ein Bedienelement, das es nicht mehr gibt.

Nächste lohnende Stellen (`npm run typecheck:app -- --list <Datei>`): `015d-xen-wave-spaint-layers-ui-w01.js` und
`015d-xen-wave-spaint-strokes-and-overlay-w01.js` haben die meisten Meldungen, weil ihre Klassen aus mehreren Dateien zusammengesetzt sind.
