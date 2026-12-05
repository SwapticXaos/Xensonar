# PATCH CLONE-02 · Clone-Werkzeug überarbeitet

Stand 2026-12-05.

## Was vorher störte
- Der Versatz zwischen Quelle und Ziel wurde beim ersten Strich festgelegt und blieb für immer. Ein neuer Abstand ging nur über
  einen neuen Alt-Klick, es gab keinen Weg, die Quelle einfach zu leeren.
- Der Klon schrieb die Verschiebung direkt in das Warp-Feld der Zelle. Am weichen Pinselrand wurde der Versatz interpoliert, und die
  Zelle las von einer Stelle **zwischen** Ziel und Quelle (verschmiertes Material statt Überblendung). Außerdem teilte er sich die
  Felder mit dem Morph.
- Die Reichweite in der Zeit war auf 400 Frames (ca. 4,3 s) begrenzt. Weiter entfernte Quellen wurden still abgeschnitten.

## CLONE-MIX-01: Warp ist zurück (die ursprüngliche Klon-Klangweise)
In der ersten Fassung von CLONE-02 wurde der ursprüngliche Klon durch Replace/Layer **ersetzt**. Das war falsch: Seine Wölbung am weichen
Rand ist eine eigene, legitime Klangweise. Er ist jetzt wieder da, als Mischmodus **Warp**, und ist der **Standard**:
- Die Zellen unter dem Pinsel lesen die Quelle über das Warp-Feld (`dx`/`dy`). Am weichen Rand gleitet der Lesepunkt zwischen Pinsel
  und Quelle, die Kopie wölbt sich hinein.
- Gegen den Stand vor CLONE-02 geprüft (beide Builds, derselbe Strich): **bitgenau identisch** (maximale Sample-Abweichung 0),
  für Clone und Heal.
- Warp gilt für Clone, Heal und das Lasso. Die neuen Optionen (Ausrichtung, Achse, ♪, Lasso) lassen sich damit kombinieren.
- Einzige Erweiterung: Die Reichweite ist nicht mehr auf 400 Frames (ca. 4,3 s) begrenzt. Innerhalb davon ist der Klang unverändert.
- Eigener Einstellungsschlüssel (`cloneMix`), damit ein kurzzeitig gespeichertes „Replace“ Warp nicht verdeckt.

**Mischmodi:** Warp (Original, Standard) · Replace (Überblendung ohne Wölbung) · Layer (dazulegen).

Ursprünglich ebenfalls als Problem notiert, beide behoben:
- Die Reichweite war auf 400 Frames begrenzt.
- Clone teilte sich die Felder mit dem Morph; Replace und Layer tun das nicht.

## Jetzt
- **Rechtsklick** über dem Spektrum leert die Quelle und ihren gespeicherten Versatz. Alt-Klick setzt eine neue Quelle.
  Es öffnet sich kein Kontextmenü.
- **Ausrichtung:**
  - **Aligned:** Der erste Strich legt den Versatz fest, alle weiteren Striche setzen die Kopie fort (wie bisher).
  - **Per stroke:** Jeder Strich beginnt wieder an der Quelle.
  - **Pinned:** Der Pinsel kopiert immer die Stelle um den Quellpunkt, egal wo gemalt wird. So lässt sich ein Klangmoment entlang
    eines Strichs wiederholen.
- **Achse:**
  - **Free:** Die Kopie ist in Zeit und Frequenz versetzt.
  - **Time:** Kopie aus einem anderen Moment auf **derselben Tonhöhe**.
  - **Pitch:** Kopie aus **demselben Moment** auf anderer Tonhöhe (Dopplung, Oktaven).
- **♪ Semitones:** Der Tonhöhenversatz rastet auf ganze Halbtöne ein (Oktave = 12).
- **Mischen:**
  - **Warp** (Standard, das Original): siehe oben, mit Wölbung am weichen Rand.
  - **Replace:** Die Kopie blendet ein, das Original unter dem Pinsel blendet mit demselben Gewicht aus. Weiche Ränder sind eine
    saubere Überblendung.
  - **Layer:** Die Kopie wird **dazugelegt**, das Original bleibt (Dopplung). Intensity = Pegel der Kopie.
- **Technik:** Der Klon ist eine eigene Ebene (`lx`/`ly`/`lg`, bei Replace zusätzlich `lv`) und läuft durch denselben phasenkohärenten
  Warp wie der Space-Morph. Die Reichweite ist das ganze Rechenfenster (bis 20 s).
- **Heal** ist unverändert (füllt von direkt neben dem Pinsel, Alt = andere Seite). Mit Warp klingt es wie bisher, Replace ist als weitere Option dazugekommen.

## CLONE-LASSO-01: Lasso statt Pinselkreis
- **Brush / Lasso** wählt die Form der Quelle.
- **Lasso:** Umfahre die Struktur, die du klonen willst. Ist noch kein Lasso da, genügt einfaches Ziehen. Ein neues Lasso legst du
  mit **Alt + Ziehen** an.
- **Klick** setzt die Kopie in genau dieser Form ein. Die Mitte des Lassos landet am Zeiger. **Halten und ziehen** schiebt die Kopie,
  bis du loslässt (ein Undo-Schritt).
- Vorschau: Das Quell-Lasso ist gestrichelt, die Zielform folgt dem Zeiger, mit Versatz in Sekunden und Halbtönen.
- Achse (Time / Pitch), ♪ und Replace / Layer gelten wie beim Pinsel. Die **Härte** bestimmt den weichen Rand innerhalb des Lassos.
  Außerhalb der Form wird nichts kopiert.
- **Rechtsklick** löscht das Lasso.

## Gemessen (echter Browser, gerenderter Klang)
Material: 500-Hz-Ton nur von 1,0 bis 2,0 s, 3000 Hz durchgehend.

| Fall | Ergebnis |
|---|---|
| Aligned + Time, Quelle 1,5 s → Strich bei 4,0 s | 500 Hz kommt mit 0,0 dB an |
| 3000 Hz unter der Kopie | bleibt (−6,4 dB = Materialpegel) |
| Sonst überall | < −160 dB |
| Aligned, zweiter Strich bei 5,0 s | liest 2,5 s, dort ist Stille: −162 dB |
| Rechtsklick | Quelle und Versatz sind leer, kein Kontextmenü |
| Per stroke, Striche bei 4,0 s und 5,0 s | beide kopieren von der Quelle: 0,0 / 0,0 dB |
| Pinned, langer Strich 3,4 → 5,6 s | Ton durchgehend: 0,0 dB bei 3,8 / 5,0 / 5,4 s |
| Pitch + ♪ + Layer | Versatz genau 12 Halbtöne, die Oktave kommt mit −0,2 dB, das Original bleibt bei 0,0 dB |
| Lasso um den Ton (1,2–1,8 s), Klick bei 4,0 s | Ton über die Lassobreite: 0,0 / −0,4 / −0,4 dB bei 4,0 / 3,82 / 4,18 s |
| Lasso, außerhalb der Form | 3,4 und 4,6 s: −162 dB |
| Lasso, 3000 Hz neben der Form | bleibt (−6,4 dB = Materialpegel) |
| Lasso, Quelle | bleibt (0,0 dB) |
| Lasso + Pitch + ♪ + Layer, gezogen | Oktave −0,2 dB, Original 0,0 dB, Form in der Zeit erhalten (bei 2,5 s nichts: −158 dB) |
| Rechtsklick | Lasso gelöscht |

## Test
- `tests/e2e/wave_spectral_clone.cjs`.
