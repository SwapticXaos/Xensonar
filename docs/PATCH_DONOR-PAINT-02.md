# DONOR-PAINT-02 · Der Donor kennt den Song: Carrier-Skelett, Melodie, Akkorde, Aufspaltung

Nutzer-Anforderung: Der Donor wird nicht hineinkopiert, er ist sich des Songs bewusst, also seiner Carrier-Skelett-Struktur
(Melodie als nackte Struktur). Präzisierungen im Gespräch:
- Der Pinsel wirkt auf die Noten, die man im Spektralbild anvisiert, nicht automatisch auf jede Akkordnote.
- Wenn eine Note sich aufspaltet oder Noten sich kreuzen, gilt der **Wirkbereich des Pinsels**: selektiv, aber fließend, nicht mechanisch.

## Prinzip: Der Wirkbereich entscheidet WO, das Skelett entscheidet WIE
1. **Carrier-Skelett** (`skeleton()` im Kern) aus den Teiltonspuren des Sitzungsfensters:
   - Pro Frame bis zu 4 Noten. Grundton = das f0, dessen Vielfache das meiste Teiltongewicht erklären. Vorhergesagte, fehlende Harmonische
     kosten (bis zur 24.). So wird ein Akkord 220 + 277 Hz nicht als gemeinsamer Grundton 55 Hz gelesen.
   - Erklärte Teiltöne werden entfernt, dann folgt die nächste Note (mehrstimmig). Nicht beständige Noten fallen weg.
   - **Notenalter** je Note: Fortsetzung (±50 ct) oder **Abzweig/Gleiten** (≤150 ct von einer Note der letzten ~40 ms) zählt weiter.
     Nur eine wirklich neue Note beginnt bei 0 (Einsatz).
2. **Zugehörigkeit je Zelle**: Jede bemalte Zelle gehört der Note, deren Teilton ihr am nächsten liegt (≤45 ct).
   - **Gemeinsame Teiltöne** (660 Hz = 3 × 220 = 2 × 330) bedienen beide Noten; es gilt die stärkere Donor-Antwort, ohne Bruch.
   - Zwischen den Teiltönen gilt die nächste Note.
3. **Quelle-Filter**: Die Teiltonreihe des Donors (Betrag ÷ Hüllkurve, trägt seine Tonhöhe) wird auf die Note gesetzt, Frame für Frame:
   - **Formants stay** (Standard): Die Resonanzen des Donors bleiben an ihrem Ort, auch bei großen Sprüngen natürlich.
   - **Recipe moves**: Das ganze Teiltonprofil wandert mit der Note (instrumentenhaft).
   - **Note octave** oder **Donor octave** (Tonklasse der Note im eigenen Register des Donors).
   - Die Donor-Teiltöne liegen dann auf dem Teiltonraster des Songs, dessen Phase dort kohärent ist.
4. **Timing „Notes“**: Der Donor läuft je Note ab deren eigenem Einsatz (sein Anschlag auf jedem Noteneinsatz, das Sustain-Drittel
   wird gehalten). Das gilt **pro Note**: Ein neuer Ton im Akkord stößt den gehaltenen nicht neu an, und ein Abzweig ist kein neuer Anschlag.
5. Bei der Tonhöhe des Donors zählt je Frame seine eigene Hauptnote (bei Average sein Hauptgrundton).

## Grenzfälle (durchdacht, getestet oder benannt)
| Fall | Verhalten |
|---|---|
| Melodie mit Tonwechseln | Jede Zelle folgt der Note, deren Teilton sie trifft; ein waagerechter Strich über die Teiltöne folgt der Melodie |
| Akkord, schmaler Pinsel auf einem Teilton | nur die Note(n), deren Teilton im Pinsel liegt; Hover zeigt „follows 330 Hz“ bzw. „220 Hz + 330 Hz“ |
| Gemeinsamer Teilton zweier Noten | beide Noten liefern, die stärkere Donor-Antwort gilt |
| Note spaltet sich auf | beide Zweige erben das Alter: kein neuer Anschlag, die Zugehörigkeit trennt sich fließend mit dem Abstand |
| Noten kreuzen sich | Zugehörigkeit nach Nähe, wechselt am Kreuzungspunkt Zelle für Zelle |
| Kurze Lücke in der Verfolgung (Schwebung beim Aufspalten) | bis ~40 ms überbrückt |
| Unbestimmte Tonhöhe (Rauschen, Perkussion) oder Donor ohne Tonhöhe | kein Folgen: Donor in eigener Tonhöhe (+ Pitch) |
| Pinsel nahe am Dateirand bei Maske über die ganze Datei | dort liegt der Maskengriff (bestehendes Verhalten); weiter innen ansetzen |
| Offen | gleitende Noten über >150 ct in einem Frame (Sprung) gelten als neuer Einsatz; Vibrato-Übernahme vom Donor (Motion der Tonhöhe) |

## Oberfläche (Donor-Werkzeug)
- Neu: **Follows the song / Own pitch**, **Formants stay / Recipe moves**, **Note octave / Donor octave**; Timing **Notes**.
- Das Skelett erscheint als rosa gestrichelte Linien.
- Hover zeigt, welchen Noten der Pinsel hier folgt.
- „Match“ gilt nur für Own pitch.

## Tests
- `tests/spectral_paint_core.test.cjs` 27/27, neu:
  - Skelett: Melodie 220 / 330 / 262 Hz und Akkord 220 + 276 Hz erkannt, Einsätze an den Notenanfängen.
  - Recipe folgt der Melodie: 3. Harmonische +20 dB auf jeder Note, nichts auf der Donor-Tonhöhe.
  - Formants stay: der 1-kHz-Formant liegt auf beiden Noten, auf dem Raster des Songs.
  - Nur der bemalte Bereich um 990 Hz im Akkord ändert sich (880 / 660 Hz ±1 dB).
  - Split 300 → 280 + 320 Hz: beide Zweige mit fortlaufendem Alter; eine neue Note bei 2 s beginnt bei 0.
- Neu `tests/e2e/wave_spectral_donor_follow.cjs` (echte Maus):
  - Skelett-Stimmen erkannt. Schmaler Pinsel über dem Akkord erreicht nur 330 Hz, ein breiter Pinsel beide Noten.
  - Ein Strich über die Melodie: +20,1 / +20,1 / +20,2 dB auf allen drei Noten.
  - Akkord: 990 Hz +22 dB, die 220-Hz-Note ±0,0 dB.
- Weiter grün: `wave_spectral_donor` (Match / Texture mit Own pitch), `_tools`, `_fx`, `_rhythm`.

---

# DONOR-PAINT-03 · Nachtrag: offene Punkte gelöst, Malen unabhängig von der Maske

- **Malen hängt nicht an der lila Maske** (Nutzer: „die Maske ist nur zum Anhören und Senden“): Mit einem Malwerkzeug gehört die ganze
  Spektralfläche dem Pinsel, auch dort, wo die Griffe der Maske liegen. Die Maske verschiebt man am Taktometer oder mit dem Masken-Werkzeug (V).
  Der Cursor bleibt beim Malen ein Fadenkreuz.
- **Schnelles Portamento** (z. B. eine Oktave in 120 ms) bleibt eine Note:
  - Die Teiltonverfolgung sagt die Gleitrichtung voraus (setzt die Steigung fort).
  - Wo das 43-ms-Fenster das Gleiten so verschmiert, dass gar keine Note erkannt wird, überbrückt das Skelett bis ~160 ms. Bedingungen:
    Der Klang klang ohne neuen Anschlag weiter (Energie weder > 2× gestiegen noch < 10 % gefallen), und dazwischen lagen mindestens 2 notenlose Frames.
  - Legato-Tonwechsel und hinzukommende Akkordnoten bleiben neue Einsätze.
- **Donor-Vibrato** (Auswahl „Steady on the note / Donor vibrato“):
  - Bei Donor vibrato bezieht sich die Transposition auf die geglättete Tonhöhe des Donors (Median ±0,27 s). Seine eigene Tonhöhenbewegung bleibt so erhalten.
  - Die Phase läuft als Phase-Vocoder mit Regionen-Verschiebung (Laroche/Dolson): Jeder Donor-Teilton wird als Ganzes um ganze Bins an seinen Platz auf der Note
    verschoben, seine Phase mit dem eigenen Fortschritt × Transposition fortgeführt.
  - Das gilt für Replace und Texture (Loop/Notes). Morph behält definitionsgemäß Phase und Timing des Songs.
- Tests: Kern 29/29, neu:
  - Portamento bleibt eine Note (Alter 139 bei 143 möglichen Frames), eine angeschlagene neue Note beginnt neu.
  - Donor-Vibrato ±50 ct kommt mit 116 ct Spanne an, „Steady“ hält 12 ct.
- `wave_spectral_donor_follow`: Ein Strich direkt am linken Dateirand malt, die Maske bleibt unverändert.
