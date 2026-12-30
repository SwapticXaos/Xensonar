# Schwebwerk

Dritter Ansatz neben **Afferent/Residual** (Codex) und **Klangfeld · Critical Resonance** (Gemini). Branch `prototype/claude-schwebwerk`, abgezweigt vom Gemini-Stand `9dec152`, damit alle drei nebeneinander lauffähig sind. Die XenSonar-App selbst ist nicht verändert.

**Der Gedanke in einem Satz:** Eine Stimme regelt nicht, was sie aussendet, sondern was sie *hört*. Gespielt wird die Schwebung, die Tonhöhe ergibt sich.

Jeder übliche Synthesizer bekommt eine Frequenz und erzeugt sie. Hier bekommt jede Stimme einen Wunsch („ich möchte zweimal pro Sekunde schweben“ oder „ich möchte Ruhe“), hört auf den Rest des Klangs und verschiebt sich, bis der Wunsch erfüllt ist. In `engine.ts` stehen weder Verhältnisse noch Skalen, und keine Stimme erfährt die Frequenz einer anderen.

## Ausprobieren

```sh
npm ci --prefix tools/slim          # einmalig, vom Repository-Stamm
node research/schwebwerk/build.cjs  # erzeugt build/Schwebwerk.html, direkt im Browser öffnen
```

1. **Coming to rest**: Akkorde in 12-EDO. Nach 1,4 s öffnen sich die Ohren, die Reibung verschwindet. Leertaste schließt die Ohren zum Vergleich.
2. **Chord as rhythm**: Niemand schlägt etwas an. Die Terz schwillt zweimal, die Quinte dreimal pro Sekunde.
3. **Tune to the bell**: Die Stimmen finden die Teiltöne einer Glocke, die in keiner Tabelle stehen. Unter „A sound from outside“ geht das auch mit eigenen Aufnahmen.
4. Selbst spielen: zwei Töne halten und **Beating** langsam von 0 hochziehen.

## Kritik an den beiden Vorgängern

Gemeinsamer Befund: In allen bisherigen Engines sitzt die Biologie im *Auslösen* oder *Ausklingen* einer gewöhnlichen Modalbank. Die Tonhöhe, also das, worum es in einem mikrotonalen Instrument geht, reagiert nie.

| Behauptung | Nachgemessen (`critique.cjs`, unveränderter Code) |
|---|---|
| Critical Resonance: Konsonanz führt zu „Mode-Lock“ | Es rastet nichts ein. Eine um 2 Hz verstimmte Quinte schwebt bei Agency 0,20 / 0,68 / 0,94 weiter mit 2,000 / 2,000 / 1,989 Hz. |
| +10,5 dB Nachklang gegenüber linearer Kontrolle | Bestätigt. Dieselbe lineare Bank mit Decay 2,2 s statt 1,5 s erreicht denselben Nachklangpegel (Abweichung 0,13 dB). Die Kontrolle durfte nur nicht länger klingen. |
| Hopf-Nichtlinearität trägt den Klang | Ohne den kubischen Term ändert sich das Signal der reinen Quinte um −19,8 dB. Vorhanden, aber klein. |
| Spektrale Efferenz trennt Vertrautes von Neuem | Mikrotonal blind. Nach dem Lernen von 220 Hz bleibt vom selben Ton −25,4 dB übrig, von einem 100 Cent höheren −20,8 dB. Die mitgelieferte Probe nahm als „neu“ einen Ton über eine Oktave höher. |
| Residual: −41,6 dB nach sechs Wiederholungen | Codex schreibt es selbst: Das ist 20·log₁₀(0,45⁶), also die Lernrate, kein Befund. |
| Afferent: 1456 gegen 104 Auslösungen | Reale Schwelle eines erregbaren Netzes, aber eine Zählung von Ereignissen. Die acht Tonhöhen stehen vorher fest. |

Was trägt und hier übernommen ist: Codex' Disziplin, jede Behauptung mit einer Gegenprobe zu versehen, und die räumliche Vertauschungsprobe bei Afferent. **Wechselspiel** (Codex) ist musikalisch der stärkste Teil der Vorarbeiten, gerade weil es keine Biologie behauptet. Von Gemini stammt der richtige Einwand, dass Sample-Subtraktion an 1 ms Versatz scheitert, und die Idee stimmungsneutraler Log-Intervalle.

## Woher das Prinzip kommt

| Stufe | Aussage | Status |
|---|---|---|
| Befund | *Eigenmannia* verschiebt ihre Entladungsfrequenz, wenn eine Nachbarin zu nahe kommt, und zwar in die richtige Richtung. Das Vorzeichen gewinnt sie aus gemeinsamen Amplituden- und Phasenänderungen, verteilt über die Körperoberfläche. | Abstracts gelesen [1–3] |
| Befund | Das Vorzeichen wird laut Kawasaki aus den Sinnesdaten gewonnen, *ohne* internen Bezug auf den eigenen Schrittmacher. Eine afrikanische Gattung hat unabhängig davon dieselben Rechenregeln entwickelt. | Abstracts gelesen [2, 4] |
| Befund | Gleichheit ist ein *instabiles* Gleichgewicht. Rückkehr zur eigenen Frequenz und sensorische Flucht konkurrieren, mit Bifurkation. | Abstract gelesen [5] |
| Abstraktion | Regle den gehörten Unterschied statt der eigenen Aussendung. Null kann stabil oder instabil sein. | Eigene Verallgemeinerung |
| Mathematik | Fehler e = Δ − B·tanh(Δ/0,3 Hz). Für B < 0,3 Hz ein Ruhepunkt, darüber zwei, bei ±B: eine Gabelverzweigung mit der Schwebungsrate als Parameter. | Herleitung, in Versuch C geprüft |
| Musik | B ist der wichtigste Spielregler. | Künstlerische Entscheidung |

Der Bericht schlug elektrische Fische als Vorbild für eine *Efferenzkopie* vor, Codex hat das als Residual gebaut. Dieser Fisch hier löst seine Aufgabe gerade ohne sie. Das ist kein Widerspruch: Es sind verschiedene Verhaltensweisen verschiedener Gruppen. Aber es ist die für Musik ergiebigere Hälfte.

**Was ich aus der Biologie wieder hinausgeworfen habe.** Der elegante Teil, das Vorzeichen aus zwei verschieden gemischten „Hautstellen“ zu lesen, funktioniert (`ear.ts`, Versuch A). Im Instrument bringt er nichts, weil Software eine saubere Kopie der eigenen Stimme besitzt. Er steht deshalb nur im Versuch. Gebraucht würde er, sobald Stimmen sich in der Luft mischen, etwa Sänger und Lautsprecher vor einem Mikrofonpaar. Ebenfalls verworfen ist die „Abstimmung“ aller Kanäle: Der Fisch mittelt, hier trifft die Mittelung die verlangte Rate nicht (Versuch G). Vom Oktopus bleibt nur das Allgemeine: lokale Regelung ohne Zentrale, die den Plan kennt.

## Messungen

`node experiments.cjs`. Schwebungen sind in D, E und K am fertigen Audiosignal gemessen, nicht an der Anzeige der Engine.

| | Frage | Ergebnis |
|---|---|---|
| B | Wohin laufen 12-EDO-Intervalle durch bloßes Hören? | 300→315,64 · 400→386,31 · 600→582,51 (7:5) · 700→701,96 · 1000→1017,60 (9:5) Cent. Abweichung vom reinen Verhältnis unter 0,01 Cent. |
| B | Entscheidet das Spektrum statt einer Regel? | Gespielt 1240 Cent: harmonisch → 1200,00, gestreckt → 1284,47 (= 2,1:1). |
| C | Gabelverzweigung? | Bis 0,2 Hz Ruhe, ab 0,5 Hz zwei Lagen. Von welcher Seite man kommt, entscheidet über zu tief oder zu hoch. |
| D | Hängen die Schwebungen eines Akkords zusammen? | Ja, exakt: 2·b₅₆ = 5·b₄₆ − 3·b₄₅ nahe 4:5:6. Derselbe Akkord mit demselben Wunsch (1 und 1 Hz) gibt für das dritte Paar 1 Hz, wenn die Terz von unten eintritt, und 4 Hz, wenn sie von oben eintritt. |
| E | Landen die Schweller auf dem Puls? | Mit Phasenkopplung höchstens 3,2 ms daneben, ohne im Mittel 165 ms (Zufall: 144 ms). |
| F | Unbekannte Glocke | Sechs von sechs Stimmen unter 0,01 Hz Restschwebung. Eine Verhältnistabelle auf dem stärksten Teilton lässt in vier Fällen 3 bis 15 Hz übrig. |
| F | Bewegtes Ziel mit Rauschen (±25 Cent in 4 s) | 4,1 Cent mittlere Abweichung statt 17,7. |
| H | Abtastrate 44,1 / 48 / 96 kHz | Unterschied höchstens 0,002 Cent. |
| K | Hört man davon überhaupt etwas im Gesamtklang? | Pegelschwankung der ganzen Quinte 1,3 dB, mit „Bring out“ auf 100 % 5,2 dB. |

### Wo es verliert oder scheitert

- **Eine Rechenregel, der man alle Frequenzen verrät, kann dasselbe** (Versuch J, identische Werte). Zwischen eigenen Stimmen ist Hören also Eleganz, kein Leistungsgewinn. Der Unterschied beginnt bei Aufnahmen, bewegten Zielen und Klängen ohne bekanntes Spektrum. Wer die Aufnahme vorher per FFT analysieren darf, kommt bei stehenden Klängen vermutlich ebenfalls ans Ziel. Das ist nicht verglichen.
- **Es braucht etwa eine halbe Sekunde.** Schnelle Läufe werden nicht gestimmt. Das ist grundsätzlich so: Eine Schwebung von 2 Hz ist erst nach einem Teil ihrer Periode erkennbar.
- **Tiefe Lagen:** Auf 55 Hz landet die Terz im Dreiklang bei 393,5 statt 386,3 Cent, weil die Teiltöne zu dicht für die Hörkanäle liegen. Ab 82 Hz stimmt es.
- **Hohe Terzen:** Auf 880 Hz bleibt die Terz bei 400 Cent. Ihre Reibung liegt über 24 Hz und gilt hier als Rauheit, nicht als Schwebung.
- **Hörurteil fehlt.** Ich habe gemessen, nicht gehört. Ob „Chord as rhythm“ als Rhythmus oder als Tremolo wirkt, ist offen.

## Was daran neu ist und was nicht

Nicht neu: adaptive Stimmung (Sethares 1994, Hinrichsen, Hermode) [6, 7], konstante Schwebung über die Tastatur bei verstimmten Oszillatoren (Apple-Patent) [8], Schwebungsproportionen in Akkorden (in der xenharmonischen Szene als delta-rational chords bekannt) [9], die Ausweichreaktion als technisches Verfahren [10]. Balinesische Paarstimmung kennt die gewünschte Schwebungsrate seit Langem [11].

Nicht gefunden habe ich ein Instrument, das (a) die Intonation über die *gehörte* Schwebung im geschlossenen Kreis führt, (b) die Schwebungsrate zwischen Ruhe und zwei Lagen als Spielparameter anbietet und (c) die Schwebungen eines Akkords phasengenau auf einen Puls legt. Das ist das Ergebnis weniger Websuchen, keine Neuheitsprüfung. ICMC-, DAFx-, NIME- und Patentbestand sind nicht systematisch durchsucht.

## Weg nach XenSonar

> **Stand:** *Stretched World* ist im Live Room eingebaut, siehe `docs/PATCH_SCHWEBWERK-LIVE-01.md`. Der folgende Absatz ist der ursprüngliche Vorschlag.

Kein neuer Raum. **„Ears“ wäre eine Eigenschaft gehaltener Stimmen im Live Room:** ein Regler *Beating*, ein Schalter *Ears*. Die gewählte Stimmung bleibt, was gespielt wird, die Leine begrenzt die Abweichung, der tiefste Ton bewegt sich nie. Zwei Anknüpfungen lohnen sich besonders:

- **Root Follow Loop und eigene Aufnahmen als Gegenüber.** Hier leistet das Hören etwas, das keine Tabelle kann.
- **Schwebung als Puls des Rhythmusrasters.** Harmonie und Rhythmus wären dann dieselbe Einstellung. Freie Verhältnisse wie 1:1,618 sind schon möglich.

Vor einer Integration: Hörvergleich mit geschlossenen Ohren bei angeglichener Lautheit, Rechenzeit auf Zielhardware (hier im Node-Lauf etwa 30- bis 70-fache Echtzeit), und die Frage an Musiker, ob sie die Kontrolle über den Ton als gewonnen oder verloren erleben.

## Prüfen

```sh
cd research/schwebwerk
../../tools/slim/node_modules/.bin/tsc -p .
node --test engine.test.cjs   # 11 Tests
node critique.cjs             # Messungen an Critical Resonance
node demo.cjs                 # build/Schwebwerk-examples.wav
node build.cjs && node browser.cjs   # Chromium, mit und ohne AudioWorklet
```

## Quellen

Volltexte waren aus dieser Umgebung nicht erreichbar. Gelesen sind Abstracts und Auszüge über die Websuche. Zahlen aus Volltexten werden deshalb nicht zitiert.

1. Heiligenberg, Baker, Matsubara 1978, *The jamming avoidance response in Eigenmannia revisited: the structure of a neuronal democracy*. https://link.springer.com/article/10.1007/BF01350117 (nur Titel und Zitate)
2. Kawasaki, Vergleich afrikanischer und südamerikanischer Arten. https://pmc.ncbi.nlm.nih.gov/articles/PMC6576568
3. Heiligenberg, Bastian 1980, *The control of Eigenmannia's pacemaker by distributed evaluation of electroreceptive afferences*. https://link.springer.com/article/10.1007/BF00656907
4. Kawasaki 1993, *Independently evolved jamming avoidance responses employ identical computational algorithms*, J. Comp. Physiol. A 173, 9–22. https://link.springer.com/article/10.1007/BF00209614
5. Madhav, Stamper, Fortune, Cowan 2013, *Closed-loop stabilization of the Jamming Avoidance Response reveals its locally unstable and globally nonlinear dynamics*, J. Exp. Biol. 216, 4272–4284. https://sicb.org/?p=20238
6. Sethares, *Adaptive Tunings for Musical Scales*. https://sethares.engr.wisc.edu/papers/adaptun.html
7. *Playing Music in Just Intonation – A Dynamically Adapting Tuning Scheme*. https://arxiv.org/pdf/1706.04338
8. US 6974902 B2, *Music synthesizer … with a constant beat*. https://patents.google.com/patent/US6974902
9. Xenharmonic Wiki, *Delta-rational chord*. https://en.xen.wiki/w/DR
10. *Jamming Avoidance Response Inspired by Wave-type Weakly Electric Fish*, J. Bionic Eng. 2018. https://link.springer.com/article/10.1007/s42235-018-0086-9
11. *Ombak*. https://en.wikipedia.org/wiki/Ombak
