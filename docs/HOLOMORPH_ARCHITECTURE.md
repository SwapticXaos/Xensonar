# Holomorph: Synthesizer für Wave Starter, Keyboard und Particles

Stand 2027-01-02. Kürzel im Code: `HOLOMORPH-01`.

## Abgrenzung

| Vorhanden | Was dort klingt | Warum Holomorph etwas anderes ist |
|---|---|---|
| Classic | wenige Oszillatoren mit Filter und Abklingen | keine Oszillatorform, kein Filter |
| Entrophon | Anregung, Körper, Textur | kein Resonanzmodell |
| Nodal | Moden schwingender Körper | keine Modenliste |
| Psy Lab | Oszillatoren, Filter, Modulation über die Zeit | keine Filterfahrt; die Bewegung sitzt in der Abbildung |
| Ätherloom | Stimmen, die einander hören und sich stimmen | die Verwandtschaft liegt **in** einem Ton |

## Klangerzeugung

Ein Ton ist ein Punkt auf dem Einheitskreis, der sich mit der Tonhöhe dreht. Jeder Schritt einer Umlaufbahn schickt ihn durch eine holomorphe
Abbildung (Quotient zweier Blaschke-Faktoren). Sie bildet den Kreis auf sich selbst ab und läuft genau einmal um. Daraus folgt:

- **Tonal:** Die Tonhöhe bleibt erhalten, das Ergebnis ist exakt periodisch, egal wie oft gefaltet wird (**Depth**, 0 bis 4).
- **Fraktal:** Jeder Durchgang legt eine feinere Kopie derselben Struktur in den Kreis.
- **Keine Übersteuerung in der Faltung:** Der Betrag bleibt 1.

**Abyss** öffnet Untertöne (Teilung durch 2, in Tritave-Stimmungen durch 3). **Kin** sind sechs Verwandte des Grundtons, ein Stammbaum aus zwei Intervallen.
Mit **Grid bond** = 1 sitzt jeder Verwandte auf einem Ton des aktuellen Live-Room-Rasters: Dieselbe Note baut in 19-EDO andere Farben als in
Bohlen-Pierce. **Weave** lässt Eltern die Pole ihrer Kinder bewegen, so entstehen Kombinationstöne der Stimmung. **Rise / fall** lässt den Raum bei
jedem Durchgang um Kin A steigen oder fallen.

## Spielen

- **Wave Starter, Snap an:** gehaltene Maus springt von Rasterton zu Rasterton, **Glide** bestimmt die Zeit dazwischen.
- **Wave Starter, Snap aus:** freies Glissando. Ruht der Zeiger, setzt sich der Ton auf den nächsten Rasterton (**Landing**, 0 = bleibt frei).
- **Timbre Gradient:** Die X-Position bewegt Pull, Bloom und Aperture, wie in *Touch* eingestellt.
- Haltefußpedal/Sustain, Hold-Muster, Octave Key und Pitchrad arbeiten wie bei den anderen gehaltenen Synths.

## Aufbau

| Teil | Datei |
|---|---|
| Namen, Noten, Gleiten (immer geladen) | `src/holomorph/00_provider.js` |
| Reglertabelle | `src/holomorph/01_params.js` |
| Audio-Kern, auch in Node lauffähig | `src/holomorph/02_kernel.js` |
| 16 Werksklänge | `src/holomorph/03_factory.js` |
| Speicher | `src/holomorph/04_library.js` auf `__xenSoundStore` |
| Raster und Verwandte | `src/holomorph/05_tuning.js` |
| Audio-Knoten (`xen-holomorph-v1`) | `src/holomorph/06_host.js` |
| Klangwerkstatt | `src/holomorph/07_panel.js` im Fenster aus `docs/PATCH_SOUND-PANEL-01.md` |

Der Chunk `holomorph` wird erst geladen, wenn ein Klang der Familie gewählt oder wiederhergestellt wird. Alle drei Spielweisen teilen sich einen Knoten mit
drei Stereo-Ausgängen, laufen also getrennt durch EQ, Loop-Rec und Stems. Im Audio-Takt wird nichts angelegt und nichts gesendet.

## Messwerte

- 8 Stimmen: 17 bis 18,6 % eines Kerns (48 kHz, doppelte Abtastrate).
- Aliasing: −97 bis −72 dB bis 441 Hz Grundton.
- Glissando-Ziel: Abweichung unter 0,005 Cent (`tests/holomorph.test.cjs`), ohne die absichtliche Bewegung durch **Flow**, **Beating** und **Drift**.

Gemessen in Chromium und Node, nicht gehört.
