# EYE-03 · Package Station: Paketinhalt hinter einem Trabanten, aufgeräumtes Auge mit echten Löschwegen

Stand 2026-12-03. Anlass: Das Paketinhalt-Fenster öffnete sich mit jeder Paketstation sofort. Im Auge (Archiv-Inventar) hatte jede Zeile
ein weißes Kästchen, die meisten ließen sich aber nicht anwählen. Es gab keinen Überblick, wo und wie viel gespeichert ist, und kaum Wege,
Altbestände (Uploads, Aufnahmen) zu löschen.

Parent: `1cb1bdf`. Rollback: `1cb1bdf`.
Zone: **KALT** (Paketstation und Inventar laufen nur auf Klick; der Recorder bekommt einen Ereignis-Listener, die Master-Aufnahme
einen Set-Eintrag pro laufender Aufnahme).
Status: CODE_PRESENT, BROWSER_CHECKED (headless Chromium, echte App, Testdaten in IndexedDB), nicht von Hand bedient.

## Paketstation (Popup)
- **Paketinhalt** ist beim Öffnen geschlossen. Ein schmaler **Trabant** (13 × 30 px) dockt rechts an den quadratischen Download-Button an
  (`Choose package contents`). Ein Klick klappt die Rubrikenauswahl auf bzw. zu. Er sitzt im vorhandenen Innenabstand des Popups:
  die Paketstation behält ihre Größe (im Test geprüft).
- Ist nicht alles ausgewählt, trägt der Trabant einen kleinen Bernstein-Punkt: Die Teilauswahl ist sichtbar, auch wenn das Fenster zu ist.
- Schließen der Paketstation schließt auch das Paketinhalt-Fenster; die gewählten Rubriken bleiben erhalten.

## Auge (Saved content)
- **Wo liegt das?** Ein aufklappbarer Hinweis erklärt es: Alles liegt auf diesem Rechner in den Website-Daten dieser Seite im
  Browserprofil (IndexedDB für Audio und Bibliotheken, localStorage für Einstellungen). Nichts liegt in einer Cloud. Ein anderer Browser,
  ein anderes Profil oder ein privates Fenster sieht nichts davon, und „Websitedaten löschen“ entfernt alles. Ein Workspace Package ist
  die eigene Kopie.
- **Bereichskacheln** (Projects, Audio & material, Instruments & templates, Settings, Backups & internals) mit Größe und Anzahl, als Filter.
- **Bereiche** sind auf- und zuklappbar und nach Größe sortiert; der größte Brocken steht oben. Settings und Backups sind anfangs zu.
  Jede Kopfzeile nennt Anzahl, Größe und „n deletable“ bzw. „nothing to delete here“.
- **Kästchen nur, wo Löschen wirklich geht.** Andere Zeilen tragen ein kleines Schild mit Grund (Tooltip):
  `META` (Sessions → im Meta-Menü), `ROOM` (im eigenen Raum/Editor), `LIVE` (aktueller Raumzustand), `SETTING`, `AUTO`
  (automatische Sicherung/Spiegel), `OPTIMIZE` (unbenutzte Forge-Audios → Optimize Storage), `STEMS`, `RECORDING` (läuft gerade).
- Pro Zeile: Name; darunter Rubrik, Größe, Speicherort (IndexedDB-Datenbank bzw. localStorage) und ggf. „Used in“. ▶ erscheint nur,
  wenn es eine Vorschau gibt (vorher stand bei fast jeder Zeile „Keine direkte Audio-Vorschau“). Details wie bisher, read-only.
- **Fußleiste** (bleibt sichtbar): „n selected · Größe“, Clear, Delete selected. Löschen fragt **einmal** für die ganze Auswahl
  (Namen, Gesamtgröße, was erhalten bleibt). Ein abgelehnter Eintrag hält die anderen nicht auf; das Ergebnis meldet die freigegebene
  Größe und die nicht gelöschten Einträge mit Grund.
- Verwendete Einträge werden beim Anhaken abgewiesen, mit verständlicher Meldung („Still used in the current main room“ bzw.
  „… in a saved session (…). Delete that session in Meta first.“).

## Neue Löschwege (immer über den Owner, keine Rohzugriffe auf Datenbanken)
| Eintrag | Owner-Weg | Schutz |
|---|---|---|
| Sample (Samples & Uploads) | `DP(id)` = `__xenP24SampleDeleteStrict` – **derselbe Pfad wie das Löschen in Melodic Loop** (inkl. Donor-Absicherung `detachBeforeSampleDelete`) | gemeinsame Referenzprüfung des Auges (Meta-Sessions, aktueller Hauptraum, Melodic-Session, Quick Rack, Melodic-Projekte) vor und nach der Bestätigung; alle Sample-Listen aktualisieren sich über das vorhandene Bibliotheksereignis |
| Master-Aufnahme | `__xenLongMasterPCM.remove(id, parts)` – derselbe Weg wie „Delete“ im Recorder | laufende Aufnahmen sind gesperrt (`isRecording`, neu); ist die gelöschte Aufnahme im Recorder geladen, leert er sich (Ereignis `xensonar:long-archives-changed`) |
| Aufnahme-Fragmente ohne Manifest (Absturzreste) | ebenso `remove(id, Anzahl)` | – |

Bestehende Löschwege (Bass-Clips, Nodal/Entrophon-Instrumente, Melodic-Projekte, Materialbibliothek) laufen unverändert über
`__XenArchiveOwnerActions.remove`.

## Katalog
- Eine Master-Aufnahme ist **eine Zeile** (Name, Datum, Länge, Größe = Frames × 8 Byte). Vorher erschien jeder 4-MiB-PCM-Block als
  eigene Zeile, und das Auge las dafür jeden Block. Jetzt zählt es die Blöcke nur über die Schlüssel (`openKeyCursor`) und liest kein PCM.
- Stem-Archive bleiben sichtbar, aber Sache des Stem-Recorders.

## Prüfung
- `node tests/e2e/package_eye_cleanup.cjs dist/XenSonar_PROBE.html` (neu): Trabant/Popupgröße, Kästchen nur bei löschbaren Einträgen,
  Aufnahme als eine Zeile, verwendetes Sample abgewiesen, Löschen von Sample + Aufnahme + Fragmenten, Datenbank-Readback, keine Seitenfehler.
- `node tests/test_package_station_selection_p41.cjs` (angepasst: Paketinhalt erst über den Trabanten).
- `bash tools/run_tests.sh`, Browser: `package|storage|record|key_owner`.
