# Wechsellicht im Live Room

## Die erste Minute

1. Im **Wave Starter** unter **Schwebwerk → Wechsellicht** wählen. Keyboard und Particles können ihre eigenen Synths behalten. Im Browser wurde **Liquid Bell** auf beiden Spuren getestet. Für einen gehaltenen Ton zuerst Hold-Pulse ausschalten.
2. **Edit** am Wave Starter öffnen, **Listens to → Others** wählen. Einen tiefen Ton halten. Auf dem Keyboard darüber erst eine Oktave, dann eine Quinte spielen. Die kleinen Striche rechts in der Zeile der Welle zeigen die Kontakte an ihren ersten zwölf Teiltönen. Bei Material mit gespreizten oder ungeraden Teiltönen liegen die Treffpunkte anders.
3. **Imprint** rechts hebt Übereinstimmungen hervor und senkt die Umgebung ab. Links entstehen Lücken an den gleichen Stellen. Die Mitte schaltet Imprint aus. **Trace** steuert die Abklingzeit einer Spur nach dem Kontakt. Langes Verweilen auf einem Treffer nimmt ihm einen Teil des Akzents.
4. **Timbre Gradient** einschalten, zum Einstieg eine ansteigende X-Kurve wählen. Bei gleichbleibender Höhe von links nach rechts fahren. Die Welle wird heller, die gemeinsame Klangfarbe geht von Bloom über neutral nach Carve. Bei negativem Imprint dreht sich die Richtung um. Andere Gradientenkurven werden über die vorhandene Xensonar-Funktion ausgewertet. Für die neutrale Gegenprobe Imprint selbst auf null stellen.
5. Die Partikel aktivieren. Hohe Partikel betonen höhere Teiltöne, weit rechts liegende Partikel wirken schmalbandiger. Die letzten Treffer haben größeres Gewicht. Die Regler **Keyboard** und **Particles** steuern die externen Analysepegel. Unter ihnen stehen die gemessenen Eingangspegel vor diesen Reglern und die momentane Imprint-Einstellung. **Own** und **Lowest** nehmen die externen Signale aus der Analyse.
6. Umgekehrte Spielweise für einen isolierten Effekt. **Keyboard → Wechsellicht**, **Wave Starter → Silent Bow**. Eine Taste halten und mit der Maus über Teiltöne streichen. Der Bogen selbst bleibt stumm. Der X-Gradient fokussiert ihn bis auf eine einzelne Frequenz. Die Anzeige des Empfängers reagiert auch dann, wenn dessen Tonhöhe feststeht. Einstellungen gelten pro Klang und werden zwischen Händen geteilt. Für verschiedene Einstellungen **Save as…** nutzen.

## Vergleich der drei Ausgangspunkte

Die untersuchten Git-Stände liegen in einer Linie. Auf Codex `2182697e` folgt Neon `9dec152c`, darauf Claude `bdbf294a`. Die gemeinsame Fassung integriert auch `main` bei `2757d8e3`. Der Merge erforderte einen Abgleich des ES2020-Guards in `forgeStateReducers.ts` und einen Neubau von `index.html`.

| Ansatz | Musikalischer Gewinn | Grenze und Konsequenz |
| --- | --- | --- |
| Claude · Schwebwerk | Jede Stimme misst Schwebungen an ihren eigenen Teiltönen. Spektrum und gespielte Intervalle bestimmen gemeinsam, wohin sie sich bewegt. Gahjer macht Raster und Vorgeschichte hörbar. Ein Worklet mit drei getrennten Ausgängen erhält die Live-Spuren. | Beste Basis für den Live Room. Im Stressversuch mit 20 gleichzeitigen Tasten, automatischer Zweitstimme und einem Partikel blieben 9 gespielte Hauptstimmen. Ohne Zweitstimme blieben 19. Die neue Vergabe schützt in beiden Fällen alle 20. Bisher waren die anderen Synthfamilien für den Hörer im Worklet unsichtbar. |
| Neon · Critical Resonance | Die nichtlineare Kopplung der Moden verändert auch die Energieverteilung. Die Analyse von Bandhüllkurven ist ein sinnvoller Ansatz gegen das Timingproblem beim Vergleich ganzer Wellenformen. Die Gestenvorhersage erlaubt musikalisch interessante Antworten auf eine Pause. | Bei sechs aktiven Stimmen ersetzte `applyGhostBias(580, .7, 0)` die Stimme bei 155 Hz durch 580 Hz. `clear` lässt einen erwarteten Einsatz und die spektrale Rückkopplung bestehen. Im Worklet-Test stieg der Spitzenwert nach dem Abklingen erneut von 0,0000045 auf 0,0067. Für eine Live-Übernahme wären ein separater Stimmenpool für Antworten und ein verlässlicher Stopp nötig. |
| Codex · Afferent, Residual, Wechselspiel | Die Lernversuche trennen eingeübte und überraschende Reaktionen. Wechselspiel macht gemeinsame und abweichende Anteile ganzer Phrasen separat spielbar. | Der einfache Residual-Versuch lässt sich bei identischen Wiederholungen durch zwei abgeschwächte Samples erklären. Die zeitliche Ausrichtung und die spektralen Masken in Wechselspiel brauchen beide Phrasen. Der Live Room braucht eine sofortige Reaktion. |

**Entscheidung für die gemeinsame Fassung.** Schwebwerk bleibt die spielbare Basis. Aus Wechselspiel kommt die musikalische Entscheidung zwischen Übereinstimmung und Differenz, aus Neon die Orientierung an zeitlich geglätteten spektralen Energien. Die Umsetzung nutzt die komplexen Messkanäle der Schwebwerk-Stimmen. Die Vorhersage und die Hopf-Engine bleiben als eigenständige Experimente erhalten. Die ursprünglichen Forschungsinstrumente wurden für diesen Vergleich unverändert gelassen.

## Was tatsächlich berechnet wird

- Jeder aktive Teilton demoduliert die anderen Signale an seiner eigenen Frequenz. Ein frequenzabhängiger Vertrauenswert reduziert Übersprechen. Die gemessene Leistung wird mit einer weichen Sättigung auf einen Kontaktwert abgebildet. Der tatsächliche Abstand zum gespielten Ton und die maximale Schwebungsrate begrenzen die Reichweite.
- Eine lokale Hüllkurve reagiert mit 12 ms Zeitkonstante. Ein langsamer Mittelwert von 550 ms senkt den Akzent an dauerhaft angeregten Stellen um bis zu 55 %. Trace gibt die Zeit bis auf etwa 37 % nach Ende der Anregung vor. Es handelt sich um lokale Anpassung während einer Stimme. Die Engine lernt keine ganze Komposition und erhebt keinen Anspruch auf eine Nachbildung eines Nervensystems.
- Die Lautstärke jedes Teiltons geht kontinuierlich in die neue Verteilung über. Der Werksklang hält die Tonhöhe, weil Speed und Glow auf null stehen. Bei anderen Schwebwerk-Klängen kann das Ohr zusätzlich die Tonhöhe bewegen. Die festen 12 Hörkanäle beziehen sich auf die tatsächlichen Materialfrequenzen. Die weiteren Terrain-Teiltöne werden nicht einzeln analysiert.
- Die zwei Mono-Eingänge des Worklets erhalten die vorhandenen Instrumentensignale nach dem EQ über `kindTaps` und `watchKindTaps`. Sie dienen allein zur Steuerung. Keyboard und Particles sind weiterhin auf ihren eigenen Ausgängen hörbar. Externe Signale werden weder in die Welle gemischt noch an Loop-Rec doppelt ausgegeben. Gegenphasige Stereoanteile können beim Mono-Abgriff verschwinden. Synths, die diese Live-Spuren umgehen, liefern kein Steuersignal.
- Schwebwerks eigene Ausgänge sind vom Abgriff ausgeschlossen. Die interne Kopplung erfolgt weiterhin direkt zwischen den Stimmen. Die beiden Pegelregler betreffen fremde Synths. Der Partikelregler steuert zusätzlich das Positionsgewicht, auch bei internen Partikeln.
- Die aktuelle Position und die Zeit seit dem letzten Treffer ergeben eine Gewichtung je Teilton. Diese zwölf Werte werden nur während aktiver Wellen mit Partikeleinfluss bis etwa 30-mal pro Sekunde aktualisiert. Der tatsächliche Partikelpegel öffnet die Gewichtung auch für perkussive Signale ohne stabile Tonhöhe. **Grenze** ist die gemeinsame Partikelspur. Bei mehreren gleichzeitigen Treffern lässt sich ein einzelnes Audiosample keinem bestimmten Partikel sicher zuordnen. Dichte Schwärme und lange Hallfahnen können die räumliche Trennung verwischen.
- Partikel, Begleitstimmen und der stumme Bogen dürfen gespielte Hauptstimmen bei voller Belegung nicht verdrängen. Beim ersten Laden werden inzwischen losgelassene Tasten entfernt. Die Landschaft altert auch bei stillstehender Synthese und deckt bei 96 kHz die vollen sechs Sekunden ab.

## Reproduzierbare Gegenproben

Alle Befehle im Projektverzeichnis ausführen, mit den Abhängigkeiten aus `tools/slim`.

```sh
node research/critical-resonance/build.cjs
node --test research/critical-resonance/verify.test.cjs research/afferent/*.test.cjs research/schwebwerk/engine.test.cjs
node research/schwebwerk/peer-review.cjs
node tools/build.cjs --check
tools/slim/node_modules/.bin/tsc --noEmit -p src/ts/tsconfig.json
node --test tests/schwebwerk_live.test.cjs tests/schwebwerk_wechsellicht.test.cjs
node tools/build.cjs --probe
node tests/e2e/schwebwerk_live.cjs dist/XenSonar_PROBE.html
node research/schwebwerk/wechsellicht.cjs /tmp/Wechsellicht-ABC.wav
```

Der Browser-Test benötigt Playwright. Mit der Option `CHROMIUM=/pfad/zum/browser` nutzt er ein vorhandenes Chromium und liefert die lokale HTML-Datei über einen abgefangenen localhost-Aufruf aus. Er prüft die tatsächliche Live-App, einschließlich Presetwahl, Hold, Speichern, Tastatur, Maus, Audiosignalen anderer Synths und Gradient. Für den präzisen Treffertest am dritten Teilton setzt er nach dem Mausanschlag die Zielfrequenz einmal direkt über die Worklet-Nachricht.

**Hörprobe.** Drei je acht Sekunden lange Durchläufe mit identischer Welle, synthetischem Keyboard in 31-EDO und deterministischen Rauschimpulsen an bewegten Positionen. Nur der Wave-Ausgang wird exportiert. Die Durchläufe sind im Stereo-RMS abgeglichen. Bei 0 s beginnt die Referenz, bei 8 s Bloom, bei 16 s Carve. RMS-Gleichheit garantiert keine identische empfundene Lautstärke.

**Messungen.** Bei 165 Hz mit stummem Bogen auf 495 Hz steigen der dritte und sechste Teilton im Bloom-Test um mehr als Faktor 2,5. Bei Carve fallen beide unter ein Fünftel der Ausgangsamplitude. Das wurde am Ausgang bei 44,1, 48 und 96 kHz geprüft. Ein zusätzlicher 1933-Hz-Prüfton aus dem externen Keyboard erscheint bei der 150-Hz-Welle nicht als beigemischte Linie. Der synthetische Positionsversuch hält das Audio konstant und variiert nur X und Y.

Im Node-Versuch bei 48 kHz benötigte eine Sekunde mit vier Stimmen 23–32 ms, mit zehn 59–76 ms, mit zwanzig 139–196 ms in jeweils fünf warmen Durchläufen. Diese Werte betreffen den Rechenkern im Cloud-System. Sie sagen wenig über die schlechteste einzelne Audiofrist unter Desktop-Last aus. Neons acht Prüfungen bestehen ebenfalls. Der Samplerate-Test dort vergleicht primär RMS-Werte des modalen Kerns. Die zeitliche Gleichheit des gesamten Vorhersagepfads folgt daraus nicht.

## Vor einer Freigabe

Den aktuellen Stand von Claude würde ich wegen der Stimmenvergabe und der beiden Mergekonflikte nicht direkt auf Main setzen. Die integrierte Fassung ist ein Kandidat für einen Spieltest. Zu prüfen bleiben die kürzesten Audiofristen mit aktivem Loop-Rec unter Ubuntu, die Hörbarkeit der Partikel bei sehr leisen Presets und das Verhalten bei wechselnden Einstellungen während langer Akkorde. Für ein unabhängiges Urteil die drei Durchläufe verdeckt und in wechselnder Reihenfolge anbieten. Die entscheidende Frage ist, ob Musiker die Richtung der Änderung gezielt spielen und wiederholen können.

Die Weiterentwicklung nach der Review von Gemini Neon steht in [Nachbild](SCHWEBWERK-NACHBILD.md). Die Striche in der Stimmenzeile zeigen seitdem die Pegeländerung je Teilton statt des Kontakts.
