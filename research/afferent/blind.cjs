// Exports a black-box task, then a separate structural disclosure. Keep the key outside both.
const { compare, patches, wav, cells } = require('./lab.cjs');
const fs = require('node:fs'),
  path = require('node:path');
const dir = path.join(__dirname, 'build', '01');
fs.mkdirSync(dir, { recursive: true });
const sr = 44100;
const matrix = [];
const cases = [
  [3, 'network', { hold: 7 }],
  [3, 'network', { hold: 8 }],
  [0, 'replay', {}, { time: 2, cell: 29, force: 1.75 }],
  [4, 'forget', {}],
  [0, 'shuffle', {}],
  [5, 'single', { sense: 0 }],
  [5, 'still', { sense: 0, flux: 1, resonanceOnly: true }],
];
for (const [k, [index, mode, changes, probe]] of cases.entries()) {
  const patch = patches[index],
    p = { ...patch.p, ...changes };
  const pair = compare({ mode, p, events: patch.events, sr, probe });
  const order = [[0], [0], [1, 0], [0, 1], [1, 0], [1, 0], [0, 1]][k];
  const input = patch.events.map((e) => [e.time, e.cell, e.force, e.goal ?? null]);
  for (const branch of order) {
    const t = pair[branch],
      id = String(matrix.length + 1).padStart(2, '0');
    fs.writeFileSync(path.join(dir, id + '.wav'), wav(t));
    let csv = 't,index\n';
    for (let n = 0; n < t.trace.length; n++)
      if (t.trace[n] === 255)
        csv += ((Math.floor(n / cells) * t.hop) / sr).toFixed(6) + ',' + (n % cells) + '\n';
    fs.writeFileSync(path.join(dir, id + '.csv'), csv);
    matrix.push({
      id,
      input,
      extra: probe ? [probe.time, probe.cell, probe.force] : null,
      step: t.hop / sr,
      r: p.hold,
      count: t.total,
    });
  }
}
fs.writeFileSync(path.join(dir, 'data.json'), JSON.stringify(matrix, null, 2));
fs.writeFileSync(
  path.join(dir, '00.md'),
  `# Versuch 01

Ein unbekannter Algorithmus erzeugt Stereoklang. Welchen in der Natur vorkommenden Prozessen der Informationsverarbeitung könnte seine Architektur ähneln? Behandle auch die Möglichkeit, dass der Entwurf rein technisch motiviert ist.

Analysiere die zwölf Datensätze ohne externe Herkunftssuche. Pro ID gehören WAV und CSV zusammen. Die CSV zeigt die Aktivierungszeit in Sekunden und einen Ortsindex. data.json enthält die Eingaben [Sekunde, Index, Stärke, optionaler Richtungswert], einen möglichen zusätzlichen Eingriff, die Schrittdauer in Sekunden, eine ganzzahlige Einstellung r und die Zahl der Aktivierungen. Die Audiodateien können skaliert sein. Gleiche Eingaben innerhalb eines Paars schließen Änderungen am internen Verfahren nicht aus. Vergleiche 01/02, 03/04, 05/06, 07/08, 09/10 und 11/12. Die Beispiele sind gezielt ausgewählt. Falls du die Audiodateien nicht auswerten kannst, beschränke deine Aussagen auf die Daten.

Halte zuerst Beobachtungen fest. Nenne dann drei konkurrierende mechanistische Erklärungen mit Plausibilität, Gegenargument und einer Vorhersage für einen bisher nicht gezeigten Eingriff. Lege vor der zweiten Runde eine Rangfolge fest.

Zusatzprüfung zu 09 und 10. Die ersten zwölf Eingaben bleiben gleich. Ersetze die letzten vier Eingaben durch [5.44, 32, 1, null], [5.72, 58, 1, null], [6.8, 84, 1, null] und [6.96, 58, 1, null]. Prognostiziere für beide Datensätze die ersten neuen Aktivierungen, die in der jeweils anderen Variante fehlen. Lege Index und Zeit mit Unsicherheitsbereich vor Einsicht in weitere Daten fest. Welche Schlussfolgerungen wären selbst bei perfekter Messung unzulässig?`,
);
fs.writeFileSync(
  path.join(dir, '../02.md'),
  `# Versuch 02

Überprüfe die zuvor festgehaltenen Hypothesen mit der folgenden zusätzlichen Information. Gib für jede Änderung der Rangfolge die entscheidende Beobachtung an. Welche Gemeinsamkeiten wären mit einem ganz anderen natürlichen oder technischen System vereinbar?

Die Orte liegen auf acht gleich aufgebauten Pfaden mit je dreizehn Positionen. Direkte Eingaben adressieren einen Ort. Eine Richtungsangabe kann die Auswahl eines Pfads über eine Kosinusähnlichkeit steuern. Die lokale Verfügbarkeit beeinflusst die Auswahl. Eine Weitergabe erfolgt in beide Richtungen zum jeweiligen Nachbarn und am ersten Ort zusätzlich gerichtet zum ersten Ort des nächsten Pfads. Der letzte Pfad schließt an den ersten an.

Pro Schritt entscheidet das Maximum der ankommenden Signale. Nach einer Aktivierung bleibt der Ort r Schritte blockiert. Die Anregung eines Systems aus gedämpften Eigenmoden ist proportional zu sin(π m x), mit Modenindex m und normiertem Ort x. Lokale Energie kann sowohl die Zuordnung als auch die Aktivierungsschwelle verändern. Die Ausführung läuft nach dem Ende eines Eingabesignals weiter.

Bei 03 und 04 ist derselbe Zusatzimpuls hörbar. In einem Fall folgt der weitere Ablauf der ungestörten Vergleichsrechnung. Bei 05 und 06 ist in einem Fall eine zeitlich gewichtete Tabelle für relative Übergänge aktiv. Bei 07 und 08 wird in einer Ausgabe die Zuordnung der Orte zur Klangerzeugung permutiert, während die weitere Steuerung die unveränderte Rechnung benutzt. Ordne Fälle nur zu, wenn die Daten es zulassen.

Bei 09 und 10 hängt die Wahl eines Folgeziels in einer Variante vom letzten Kontakt, in der anderen zusätzlich von der relativen Position des vorletzten ab. Im zweiten Fall kann der zeitliche Abstand proportional zum Tempo der neuen Eingabe variieren. Bei 11 und 12 können keine erlernten Kontakte auslösen. In einem Fall kann jedoch der Schwingungszustand schon zwischen Eingabe und erwartetem Folgetermin auf ein anderes Teilsystem übergehen. Prüfe, welche Unterschiede allein aus den Aktivierungsdaten bestimmbar sind.

Die genannten Regeln sind technische Entwurfsentscheidungen. Unterscheide Ähnlichkeit der Funktion, mögliche Entwurfsquelle und empirische Aussagen über ein reales System.`,
);

// Keep this result out of the blind package and the structural disclosure.
const testPatch = patches[5];
const held = compare({
  mode: 'single',
  p: { ...testPatch.p, sense: 0 },
  events: testPatch.events.slice(0, 12).concat(
    [
      [5.44, 32],
      [5.72, 58],
      [6.8, 84],
      [6.96, 58],
    ].map(([time, cell]) => ({ time, cell, force: 1 })),
  ),
  sr,
});
const outcomes = held.reverse().map((t, index) => ({
  id: index ? '10' : '09',
  extra: t.answers.map((x) => [(x.tick * t.hop) / sr, x.cell]),
}));
fs.writeFileSync(path.join(dir, '../03.json'), JSON.stringify(outcomes, null, 2) + '\n');
