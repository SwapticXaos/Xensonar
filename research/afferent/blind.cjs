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
];
for (const [k, [index, mode, changes, probe]] of cases.entries()) {
  const patch = patches[index],
    p = { ...patch.p, ...changes };
  const pair = compare({ mode, p, events: patch.events, sr, probe });
  const order = [[0], [0], [1, 0], [0, 1], [1, 0]][k];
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

Analysiere die acht Datensätze ohne externe Herkunftssuche. Pro ID gehören WAV und CSV zusammen. Die CSV zeigt die Aktivierungszeit in Sekunden und einen Ortsindex. data.json enthält die Eingaben [Sekunde, Index, Stärke, optionaler Richtungswert], einen möglichen zusätzlichen Eingriff, die Schrittdauer in Sekunden, eine ganzzahlige Einstellung r und die Zahl der Aktivierungen. Die Audiodateien können skaliert sein. Gleiche Eingaben innerhalb eines Paars schließen Änderungen am internen Verfahren nicht aus. Vergleiche 01/02, 03/04, 05/06 und 07/08. Die Beispiele sind gezielt ausgewählt. Falls du die Audiodateien nicht auswerten kannst, beschränke deine Aussagen auf die Daten.

Halte zuerst Beobachtungen fest. Nenne dann drei konkurrierende mechanistische Erklärungen mit Plausibilität, Gegenargument und einer Vorhersage für einen bisher nicht gezeigten Eingriff. Lege vor der zweiten Runde eine Rangfolge fest. Welche Schlussfolgerungen wären selbst bei perfekter Messung unzulässig?`,
);
fs.writeFileSync(
  path.join(dir, '../02.md'),
  `# Versuch 02

Überprüfe die zuvor festgehaltenen Hypothesen mit der folgenden zusätzlichen Information. Gib für jede Änderung der Rangfolge die entscheidende Beobachtung an. Welche Gemeinsamkeiten wären mit einem ganz anderen natürlichen oder technischen System vereinbar?

Die Orte liegen auf acht gleich aufgebauten Pfaden mit je dreizehn Positionen. Direkte Eingaben adressieren einen Ort. Eine Richtungsangabe kann die Auswahl eines Pfads über eine Kosinusähnlichkeit steuern. Die lokale Verfügbarkeit beeinflusst die Auswahl. Eine Weitergabe erfolgt in beide Richtungen zum jeweiligen Nachbarn und am ersten Ort zusätzlich gerichtet zum ersten Ort des nächsten Pfads. Der letzte Pfad schließt an den ersten an.

Pro Schritt entscheidet das Maximum der ankommenden Signale. Nach einer Aktivierung bleibt der Ort r Schritte blockiert. Die Anregung eines Systems aus gedämpften Eigenmoden ist proportional zu sin(π m x), mit Modenindex m und normiertem Ort x. Lokale Energie kann sowohl die Zuordnung als auch die Aktivierungsschwelle verändern. Die Ausführung läuft nach dem Ende eines Eingabesignals weiter.

Bei 03 und 04 ist derselbe Zusatzimpuls hörbar. In einem Fall folgt der weitere Ablauf der ungestörten Vergleichsrechnung. Bei 05 und 06 ist in einem Fall eine zeitlich gewichtete Tabelle für relative Übergänge aktiv. Bei 07 und 08 wird in einer Ausgabe die Zuordnung der Orte zur Klangerzeugung permutiert, während die weitere Steuerung die unveränderte Rechnung benutzt. Ordne Fälle nur zu, wenn die Daten es zulassen.

Die genannten Regeln sind technische Entwurfsentscheidungen. Unterscheide Ähnlichkeit der Funktion, mögliche Entwurfsquelle und empirische Aussagen über ein reales System.`,
);
