// Export only the directory 04 for a fresh evaluator. The two disclosures stay outside.
const fs = require('node:fs'),
  path = require('node:path');
const { Residual, materials, stimulus, observe, teach, sequence, magnitude, wav } = require('./lab.cjs');
const out = process.argv[2] || 'build',
  dir = path.join(out, '04');
fs.mkdirSync(dir, { recursive: true });
const sr = 44100,
  bank = materials(sr),
  m = new Residual(sr);
const learning = teach(m, bank);
const shown = ['a', 'b', 'veil', 'outside'];
const withheld = ['swap', 'absent', 'middle'];
const modes = ['highpass', 'adaptive', 'average'];
const hits = shown.map((c) => observe(m, bank, c));
const save = (name, data) => fs.writeFileSync(name, JSON.stringify(data, null, 2) + '\n');
for (const [i, mode] of ['input', ...modes].entries()) {
  const l = sequence([...learning, ...hits], mode, sr);
  fs.writeFileSync(path.join(dir, i + '.wav'), wav({ l, r: l, sr }));
}
const trials = [...Array.from({ length: 6 }, () => ['a', 'b']).flat(), ...shown];
const item = (cue) => {
  const { u, input } = stimulus(bank, cue);
  return { u: u?.map((x) => (Math.abs(x) < 1e-8 ? 0 : x)) ?? [0, 0], rms: magnitude(input) };
};
save(
  path.join(dir, 'data.json'),
  trials.map((c, i) => ({ ...item(c), start: i * 0.66, update: i < 12 })),
);
fs.writeFileSync(
  path.join(dir, '00.md'),
  `# Versuch 04

0.wav ist der Eingang. 1.wav, 2.wav und 3.wav sind drei verschiedene Systeme bei identischer Eingabe. In data.json stehen Startzeit in Sekunden, zwei Steuerwerte u, Effektivwert des Eingangs und Freigabe zur Anpassung. Ein Abschnitt dauert 560 ms, gefolgt von 100 ms Pause. Alle Fassungen verwenden dieselbe Verstärkung. Auch eine einfache technische Erklärung ohne Bezug zu Naturvorgängen kommt infrage.

Beschreibe zuerst Beobachtungen. Formuliere mindestens drei konkurrierende mechanistische Erklärungen und gib Gegenargumente an. Welchen natürlichen Informationsprozessen könnte die jeweilige Architektur ähneln, falls überhaupt? Trenne diese Vermutung von der technischen Erklärung.

Sichere vor der zweiten Runde eine Rangfolge und für jedes System eine Vorhersage zum Ausgangspegel relativ zum Effektivwert des ersten Eingangs. Benenne Unsicherheiten und mögliche Widerlegungen. Das Modell bleibt wie nach den zwölf Lernbeispielen fixiert.

1. Eingang wie im ersten Abschnitt, Steuerwerte [0,1].
2. Stille am Eingang, Steuerwerte [1,0].
3. Summe der ersten beiden Eingangsklänge geteilt durch die Quadratwurzel aus zwei. Beide Steuerwerte sind eins geteilt durch die Quadratwurzel aus zwei.

Falls du die Audiodateien nicht auswerten kannst, benenne diese Grenze.`,
);
fs.writeFileSync(
  path.join(out, '05.md'),
  `# Versuch 05

Die drei Verfahren in unbekannter Reihenfolge sind ein Hochpass mit festem Pol und Neustart pro Abschnitt, ein gemeinsames exponentiell gewichtetes Muster für alle Steuerwerte sowie zwei linear kombinierte Muster. Die beiden letzten Verfahren ziehen die Schätzung vom Eingang ab und aktualisieren die Schätzung erst danach. Die Lernrate ist 0,55. Welche deiner Voraussagen bleiben bestehen? Korrigiere sie getrennt von deiner ersten Antwort. Welche natürlichen Analogien werden durch diese Information entbehrlich?`,
);
save(
  path.join(out, '06.json'),
  modes.map((mode, i) => ({
    id: i + 1,
    mode,
    outputs: withheld.map((c) => {
      const y = observe(m, bank, c)[mode];
      return { ...item(c), rmsRelativeToFirstInput: magnitude(y) / magnitude(bank.a) };
    }),
  })),
);
