# Plan: Time-Stretch der Oberklasse, frequenzselektiver Morph-Stretch und Space-Hold-Kreuzmorph

Stand 2026-12-05. Ausgangsfrage: Was fehlt gegenüber Adobe Audition noch, und wie wird aus dem Morph-Werkzeug ein
Time-Stretch, der eine Dimension weiter geht als lineares Dehnen?

## 0. Abgleich der Gemini-Liste mit dem Code

Einige Punkte, die als „fehlt“ genannt wurden, sind schon da:

| Gemini: „fehlt“ | tatsächlicher Stand |
|---|---|
| LUFS-Messung/-Normalisierung (BS.1770 / EBU R128), True-Peak-Ziel −1 dBTP | vorhanden: Wave Editor (Analyse + LUFS-Ziel), Mehrspur-Mixdown (−14/−16/−23 LUFS, True Peak) |
| Dither, 24 Bit, 32 Bit Float | vorhanden (WAV 16 Bit mit TPDF-Dither, 24 Bit, Float32) |
| FLAC-Export | vorhanden (flac16/flac24) |
| Faltungshall | nur mit **synthetischer** IR im Mehrspurraum, ein Loader für eigene IR-Dateien fehlt (noch prüfen) |
| MP3-Export | Import ja, Export noch prüfen |

Wirklich offen sind: Auto-Heal/Inpainting, De-Reverb, Stem-Trennung, Batch/Makros, Disk-Streaming für sehr lange
Dateien, Live-Loop-Hotswap beim Spektralmalen, echte Browser-Tests und vor allem die **Time-Stretch-Qualität**.

## 1. Ist-Zustand Time-Stretch und Morph

**Pitch / Time (Wave Editor, `015d-xen-wave-ui-w01.js` `pitchTime`)**
- Länge = Resampling (über `OfflineAudioContext`) + granulare Tonhöhenkorrektur mit der OSQR-Engine
  (`__XenOfflinePCM`, `src/mix/03_quick_menu__before_eq-core.js`: Sinc-80-Interpolation, Korrelationsausrichtung der Grains,
  Transientenschutz pro Quelle).
- Grenzen: Faktor ¼…4, etwa 48 MB pro Durchgang, kein Formanterhalt, ein einziges Verfahren für alle Materialarten.
- Das ist ein gutes Zeitbereichs-Granularverfahren. Bei einstimmigem Material und Sprache ist es stark. Bei
  polyphonem Material und großen Faktoren entstehen Phasing/Doppelungen, und es arbeitet global („linear“).

**Morph / Chaos-Stern (`015d-xen-wave-spaint-core-w01.js`)**
- Verschiebungsfelder `dx` (Zeit) und `dy` (log-Frequenz) pro Zelle, Phase-Warp mit Peak-Locking (Laroche/Dolson).
- Feste STFT: N 2048, Hop 512. Bei 48 kHz sind das 43 ms Fenster und 23 Hz Bin-Abstand: im Bass zu grob,
  bei Transienten zu träge.
- Push verschiebt lokal in der Zeit. Einen echten **frequenzabhängigen Dehnungsfaktor** (Zeitkarte pro Band) gibt es nicht.

**Folgerung:** Der Morph kann nur so gut dehnen wie sein Phase-Vocoder-Kern. Deshalb braucht zuerst der Kern ein Upgrade,
und Pitch/Time **und** Morph sollen ihn gemeinsam nutzen.

## 2. Ziel-Engine „XS-Stretch“: Drei-Schichten-Hybrid (geht in Single-File-HTML)

Ein besonders guter einzelner Algorithmus reicht nicht. Jeder Klanganteil braucht das Verfahren, das für ihn
artefaktfrei ist:

1. **Zerlegung** jedes Frames in tonal / Rauschen / Transient. Die HPSS-artige Trennung „Harmonic vs.
   Aperiodic/Breath/Transient“ existiert schon im Spaint-Kern und wird wiederverwendet.
2. **Tonal → Phase-Vocoder mit Phase-Gradient-Integration (PGHI, Průša 2017) und Multi-Resolution**:
   langes Fenster (4096–8192) unter ca. 300 Hz, mittleres (2048) im Mittenbereich, kurzes (512–1024) in den Höhen.
   Das ist das Prinzip der aktuellen Spitzen-Engines (Rubber Band R3, Signalsmith Stretch, Bungee): kein „phasiness“,
   Obertöne bleiben vertikal kohärent.
3. **Rauschen → stochastische Resynthese**: Hüllkurve dehnen, Phase neu zufällig. Bei Rauschen ist das
   prinzipiell artefaktfrei (kein Metallklang, kein Flattern).
4. **Transienten → granular, ungedehnt**: Attack-Grains werden 1:1 kopiert und nur an die neue Zeitposition gesetzt.
   Phase-Reset der tonalen Schicht am Onset (Röbel). Hier gehört der granulare Gedanke hin: Grains für das, was nicht
   gedehnt werden darf.
5. **Formanterhalt optional**: Cepstrum- oder True-Envelope-Hüllkurve abziehen, verschieben, wieder aufprägen.
   Formant-Hüllkurvencode existiert bereits.
6. **Blockweise/streamend** rechnen statt in einem Durchgang: Die 48-MB-Grenze und die ¼…4-Begrenzung fallen weg.

**Lizenz:** Rubber Band ist GPL/kommerziell, also nicht verwenden. Signalsmith Stretch (MIT) und Bungee (MPL-2.0) taugen
als Referenz bzw. Vorlage. Eigene JS-Implementierung, optional WASM, rund 1500–3000 Zeilen.

**Realistische Erwartung:** Gleichwertig mit Auditions Radius ist mit diesem Aufbau gut erreichbar. „Besser“ ist kein
Versprechen, sondern muss gemessen werden (Abschnitt 6). Klar überlegen wird XenSonar dort, wo Audition prinzipiell
nichts anbietet: beim **selektiven** Dehnen (Abschnitt 3).

## 3. Frequenzselektiver Morph-Stretch (die eigentliche Innovation)

Aus dem Verschiebungsfeld `dx` wird eine **Zeitkarte pro Frequenzzeile**: `t_quelle = T(t_ziel, f)`. Ihre Ableitung
nach der Zeit ist der lokale Dehnfaktor. Damit geht zum Beispiel:
- Bässe auf halbes Tempo dehnen, Höhen bleiben im Takt.
- Höhen „vorauslaufen“ lassen, Tiefen nachziehen (Zeit-Schere je Band).
- Nur ein Band (z. B. Hall-Fahne der Höhen) einfrieren oder strecken.

Damit es sauber klingt, braucht es:
- **Monotonie-Regel:** `T` darf pro Zeile nicht rückwärts laufen (außer bei bewusstem Reverse-Modus).
- **Kohärenz über Frequenz:** Die Obertöne eines Tons müssen gemeinsam wandern, sonst zerfällt der Ton in einen Chor.
  Dafür werden Partialtracks gruppiert (Harmonie-Gruppen aus dem Partial-Editor/f0-Tracking). Für die Zeitkarte zählt
  die **Gruppe**, nicht das einzelne Bin. Absichtliches Auseinanderreißen bleibt als Modus erhalten.
- **Längenregel:** Die Datei hat eine globale Länge. Ein lokal gedehntes Band wird innerhalb der Region kompensiert
  (Gummituch-Prinzip: hier gedehnt, dort gestaucht) oder per Region-Ende eingefaltet/ausgeblendet.
- **Gleicher Kern wie Pitch/Time:** Der Morph-Renderer nutzt die Multi-Resolution-/PGHI-/Transienten-Pipeline aus
  Abschnitt 2. Nur dann ist der selektive Stretch so sauber wie der globale.

Chaos-Stern-Gesten (zusätzlich zu Push/Expand/Pinch/Shear/Relax):
- **Radial-Stern:** Pivot-Frequenz + Kurve „wie stark wird jedes Band nach oben bzw. unten gezogen“ (Höhen hoch,
  Tiefen runter in einem Zug, auch asymmetrisch).
- **Tempo-Stern:** dieselbe Geste auf der Zeitachse: Dehnfaktor als Kurve über der Frequenz.

## 4. Space-Hold-Kreuzmorph (Ebenen-Morph)

Lesart der Idee: Mit gedrückter Leertaste wird **gegriffen**. Ein Teil des Klangs (Ebene A) wird bewegt, ein anderer
(Ebene B) bleibt fest. Ziehen beide in Gegenrichtung, kreuzen sie sich. Drei Ausbaustufen:

1. **Anker/Pins (Puppet-Warp im Spektrum):** Space + Klick setzt Pins oder malt eine Schutzmaske. Morph wirkt nur
   außerhalb, mit weichem Übergang. Das ist schnell umsetzbar, weil die Felder schon maskierbar sind.
2. **Ebene greifen:** Space + Ziehen löst eine Ebene heraus (über Frequenzbereich, Harmonie-Gruppe, HPSS-Komponente
   oder Lasso) und verschiebt/dehnt sie **über** die feste Ebene hinweg. Beide bleiben hörbar.
3. **Über-Kreuz-Morph:** A wandert z. B. nach oben/später, B nach unten/früher. Am Kreuzungspunkt wählt man:
   - *Durchdringen:* additiv, beide bleiben.
   - *Tausch:* Kreuzsynthese, A erhält die Hüllkurve/Amplituden von B und umgekehrt (Frequenzen von A, Klangfarbe von B).
   - *Verschmelzen:* echte Morph-Interpolation zwischen den Partialtracks von A und B (Zuordnung per Partial-Matching,
     McAulay-Quatieri). Der Ton von A „wird“ entlang des Wegs zu B.

Technische Voraussetzung: Morph-Felder müssen **pro Ebene** existieren (heute: ein Feld pro Kanal), und am Ende
werden die Ebenen summiert. Wo zwei Ebenen dieselben Bins belegen, interferieren ihre Phasen. Deshalb rendert man den
Kreuzungsbereich auf **Partialebene** (sinusoidale Resynthese mit eigener Phase je Track) statt auf Bin-Ebene.

> Offen für Stefan: Stimmt diese Lesart (A greifen, B bleibt, Kreuzung mit Durchdringen/Tausch/Verschmelzen)?
> Welche Kreuzungsart ist die wichtigste?

## 5. Was geht im Single-File-HTML und was braucht mehr

| Vorhaben | Single-File? | Anmerkung |
|---|---|---|
| XS-Stretch (Abschn. 2), selektiver Morph-Stretch, Kreuzmorph | ja | reines DSP, Worker |
| Live-Loop-Hotswap beim Spektralmalen | ja | Engineering: Loop-Puffer im Transport austauschen, Crossfade an der Loopgrenze |
| Spectral Auto-Heal / Inpainting | ja | Betrag aus Nachbarschaft (zeitlich + harmonisch) interpolieren, Phase per PGHI; für kurze Lücken AR-Extrapolation im Zeitbereich |
| De-Reverb (klassisch) | ja | Schätzung des späten Nachhalls (Lebart/Habets) + spektrale Subtraktion; gut, aber nicht auf ML-Niveau |
| IR-Loader für Faltungshall | ja | `ConvolverNode` + Datei-Import, offline mit FFT-Faltung |
| MP3-Export | ja | Encoder ca. 150 KB (LGPL beachten), lazy laden |
| Batch / Makros | ja | Effektkette als Rezept speichern und auf eine Dateiliste anwenden |
| Disk-Streaming lange Projekte | ja, ohne Backend | OPFS (Origin Private File System) + blockweises Rendern |
| **Stem-Trennung** | **nicht als Teil des HTML** | Modelle (HTDemucs/Open-Unmix/MDX) wiegen 30–300 MB. Zwei Wege: (a) **ohne Server**: ONNX Runtime Web + WebGPU, Modell einmalig nachladen und in OPFS/IndexedDB cachen. Die HTML bleibt single-file, das Modell ist ein optionales Paket. (b) lokales Backend (`server.js` ist schon da) mit Python/Demucs. Empfehlung (a) mit (b) als Fallback |
| ML-De-Reverb / Voice-Enhance | wie Stem-Trennung | gleiches Lazy-Modell-Prinzip |
| VST3/AU, Video, 5.1 | nein / niedrig | VST ist im Browser nicht möglich (höchstens Web Audio Modules); geringe Priorität |

Ein klassisches Backend braucht also streng genommen nichts. Stem-Trennung braucht aber ein **nachladbares Modellpaket**
außerhalb der einen HTML-Datei.

## 6. Messbarkeit statt Behauptung

- **Benchmark-Korpus:** Sprache, Gesang, Schlagzeug-Loop, Klavier, Orchester, dichte Pop-Mischung, Rauschen/Atmo.
- **Objektive Metriken:** Round-Trip (×2 dann ×0,5) Spektralkonvergenz, Onset-Schärfe (Anstiegszeit an Transienten),
  Tonhöhenstabilität (f0-Jitter), Phasiness-Maß (Inter-Bin-Phasenkohärenz), Formantabweichung.
- **Hören:** Blind-ABX gegen die bisherige OSQR-Engine und gegen Referenzdateien aus Audition/Rubber Band
  (Faktoren 0,5 / 0,8 / 1,25 / 2 / 4, Pitch ±7 / ±12 Halbtöne).
- **Echte Browser-Tests:** Chromium + Playwright sind in der Umgebung vorhanden. Damit lassen sich Scroll-Container,
  Hitboxen und WebAudio-Timing unter Last testen (Kritikpunkt „nur Mock-Tests“).

## 7. Reihenfolge

| Phase | Inhalt | Aufwand (grob) |
|---|---|---|
| 0 | Benchmark-Harness + erste Playwright-Tests für den Wave Editor | klein |
| 1 | XS-Stretch-Kern (Multi-Res-PGHI, Drei-Schichten, Formant, Streaming) → ersetzt Pitch/Time | groß, Kernstück |
| 2 | Morph-Renderer auf XS-Kern umstellen, Zeitkarte pro Band, Tempo-/Radial-Stern | mittel–groß |
| 3 | Space-Hold: Pins → Ebene greifen → Kreuzmorph (Durchdringen, Tausch, Verschmelzen) | groß |
| 4 | Live-Loop-Hotswap | klein–mittel |
| parallel | Auto-Heal, klassisches De-Reverb, IR-Loader, MP3-Export, Batch | je klein–mittel |
| 5 (optional) | Stem-Trennung als nachladbares WebGPU-Modellpaket | groß, eigenes Modul |

Phase 1 ist der Hebel: Alles Kreative aus Phase 2 und 3 klingt nur so gut wie dieser Kern.
