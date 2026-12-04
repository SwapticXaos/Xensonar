# UX-FIX-01 — Pink-Farbwahl, Take-Name, Vollbild-Ausstieg

## PINK-COLOR-01: Farbwahl für weitere pinke Spuren
**Befund:** Gibt es im Melodic Loop schon eine pinke Spur, fragt jede weitere pinke Spur nach ihrer Farbe
(„Choose Color for Additional Import Track“). Das galt aber nur noch für die Kachel **Import Audio → Send as Pink Track**.
Der Quick-Send der SpectralForge (**Send to Melodic Loop → Scattered / Fretless Field / Monotone / Raw Audio**) setzte die Spur
ohne Frage in eine automatische Farbe.

**Ursache:** Es war kein Rückfall durch einen Fehler. Der Quick-Send wurde in einer früheren Runde (SFML-003, „One click
imports directly“) bewusst als Direktweg gebaut. Er rief den Import direkt auf, an der Farbwahl (`requestImportLane` im Melodic
Loop) vorbei. Der Menütext sagte das auch: „no second confirmation“. Dass der Direktweg damit auch die Farbwahl überspringt,
hat niemand bemerkt. Es gab keinen Test, der die Farbwahl über diesen Weg prüft. `tests/e2e/pink_raw_send.cjs` prüft die Farbwahl
nur über die Import-Audio-Kachel, `tests/forge_pink_transfer.test.cjs` prüft keine Farben.

**Änderung:** Beide Direktwege (Raw Audio = `spectral-forge-direct`, Carrier-Projektionen = `directMode`-Ticket) gehen jetzt
durch dieselbe `requestImportLane` wie die Kachel:
- Für die erste pinke Spur gibt es keine Frage.
- Ab der zweiten öffnet sich der Farbdialog.
- „Import with This Color“ importiert in eine eigene Spur in der gewählten Farbe.

Solange der Dialog offen ist, meldet die Forge „choose the colour of the additional pink track in the Melodic Loop“. Der
Menütext nennt jetzt die Farbwahl.

**Test:** `tests/e2e/pink_track_color.cjs` geht über den echten Weg:
1. Figur malen.
2. Scattered senden: keine Frage.
3. Scattered noch einmal senden: der Farbdialog erscheint.
4. Raw Audio senden: der Farbdialog erscheint.

Bei jedem Senden kommt eine eigene Spur mit eigener Farbe hinzu. Auf dem alten Stand ist der Test rot, mit der Änderung grün.

## NAME-CLEAR-01: Take-Name im Record-Rack des Live Rooms
**Befund:** Das Namensfeld ließ sich nicht leeren. Wurde das letzte Zeichen gelöscht, stand sofort wieder „xensonar-take“ da.

**Ursache:** `onChange` schrieb `value || "xensonar-take"` in den Zustand. Ein leeres Feld wurde also sofort durch den Standard
ersetzt.

**Änderung:** Das Feld enthält genau das, was getippt wurde, auch nichts. Der Standard steht als Platzhalter im Feld. Erst der
Dateiname fällt auf „xensonar-take“ zurück, auch bei reinen Leerzeichen. Im übrigen Code wurde dasselbe Muster gesucht
(`value||"…"` in `onChange` von Textfeldern). Es kommt sonst nirgends vor. Die übrigen Treffer sind Zahlen- und
Auswahlfelder. Der Namensdialog im Meta-Menü prüft schon richtig.

**Test:** `tests/e2e/take_name_clear.cjs`.

## FS-EXIT-01: immer ein Weg aus dem Vollbild
**Befund:** Der Nutzer kam aus dem Vollbild nicht mehr heraus und schaffte es nur über die F-Tasten.

**Ursache (wahrscheinlich, nicht nachgestellt):** Es gibt zwei Arten von Vollbild.

| | Vollbild der Seite (Knopf ⛶) | Vollbild des Browsers (F11, Mac: Ctrl+Cmd+F) |
|---|---|---|
| Esc beendet es | ja | nein |
| Die Seite kann es beenden | ja | nein |
| Die Seite kann es sicher erkennen | ja | nein |

Im Browser-Vollbild ist `document.fullscreenElement` leer. Der alte Knopf zeigte dann „Fullscreen“ an. Ein Klick legte ein
zweites Vollbild darüber, Esc beendete nur dieses, und das Browser-Vollbild blieb. Nur F11 half. Das passt zu „mit den
F-Tasten gerade so“.

**Änderung:**
- **Seiten-Vollbild:**
  - Der Ausstiegsknopf ⤢ wird in `document.body` gerendert (Portal), mit höchstem z-Index. Kein Raum, kein Overlay und kein
    transformierter Vorfahre kann ihn verdecken oder abschneiden.
  - Esc wird zusätzlich von der Seite selbst behandelt.
- **Browser-Vollbild:**
  - Es wird erkannt: `display-mode: fullscreen` oder ein Fenster, das den Bildschirm ohne Werkzeugleisten füllt (unabhängig
    vom Zoom).
  - Der Knopf bietet dann kein zweites Vollbild an. Er zeigt ⤢, und sein Tooltip nennt die Taste (F11 bzw. Ctrl+Cmd+F).
  - Ein Klick zeigt einen Hinweis: „Press F11 to leave it. A web page cannot end the browser's own fullscreen.“

**Test:** `tests/e2e/fullscreen_exit.cjs` prüft:
- Im Seiten-Vollbild ist der Ausstiegsknopf in allen fünf Räumen sichtbar und liegt obenauf.
- Der Knopf und Esc beenden das Vollbild.
- Das Browser-Vollbild wird erkannt, es entsteht kein zweites Vollbild, und der Hinweis nennt die Taste.

Hinweis: In headless Chromium ist das Fenster so groß wie der „Bildschirm“. Dort zeigt der Knopf deshalb den Browser-Vollbild-Zustand.
Er bleibt dabei im Header und verdeckt nichts.

## Testlauf
- Unit: 185 grün, 0 rot. Build-Check grün.
- E2E (Auswahl: pink, take_name, fullscreen, send_figure, rec, power, melodic): 15 grün, 5 rot.
- Rot sind nur `melodic_drag_preview`, `melodic_erase`, `melodic_noteclip`, `melodic_noteclip_playing` und
  `melodic_rclick_play_and_octave_glow`. Sie sind schon auf dem Stand vor dieser Sitzung (3cbd49b) rot, haben also nichts mit
  diesen Änderungen zu tun. Offen: klären, ob der Rechtsklick im Melodic-Loop-Raster (spielt Noten / beendet Copy und leert die
  Zwischenablage) und Undo beim Einfügen gewollt geändert wurden und nur die Tests veraltet sind.
