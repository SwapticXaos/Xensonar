'use strict';
/* The user interface is English. This test reads every string in the source (not only tooltips) and reports German text.
 * Allowed: names of keys on a German keyboard (Ü, Ö, Ä, ß) and the coined names below, which are never translated (see CLAUDE.md).
 * Usage: node tests/ui_text_english.cjs */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const ts = (() => { try { return require('../tools/slim/node_modules/typescript'); } catch { return require('typescript'); } })();

/** Typical German words that do not exist in English. Short words that English shares ("die", "an", "bei") are left out. */
const GERMAN = /[äöüÄÖÜß]|(?<![\w\-./#])(und|oder|nicht|kein|keine|keinen|wird|wurde|werden|ist|sind|das|dem|ein|eine|einen|einer|mit|aus|zur|zum|von|vom|auf|nach|noch|nur|alle|alles|ohne|Spur|Spuren|Takt|Takte|Schritte?|Klang|Töne|Datei|Dateien|Fehler|Abbrechen|abgebrochen|fehlt|geladen|gespeichert|gesichert|Eintrag|Projekte?|Sitzung|Anzahl|bereits|vorhanden|Auswahl|Tauschen|Reinschieben|Neue?|Laden|Speichern|Aktiv|Aus|Ja|Nein|Weiter|Ende|Anfang|Raster|Modus|Kein\w*|Unbekannte\w*|\w+(?:ungen|keit|heit|lich|ierung|iert|bibliothek|stelle|pegel|profil|material(?=e)|kombination|grenze))(?![\w\-./])/;
/** German parts of longer words, also behind a hyphen ("Ball-Lautheit"). */
const GERMAN_PART = /\b(Auf|Ab|Lang|Kurz|Tief|Hoch|Roh)\b|Lautheit|[Nn]achklang|[Zz]uordnung|[Zz]uweisung|[Vv]ergleich|[Mm]ikrofon|[Ss]trecke\b|[Ss]chweben|[Ss]timme\b|[Kk]lang(?!ing)|[Ss]piel|[Aa]uswahl|[Bb]ibliothek|[Ww]erkzeug|[Gg]renz|[Qq]uelle|[Ee]instellung|getrennt\b/;
const COINED = /\b(Taktometer|Klanggestalt|Xensonar Variante|Wellenstarter|IRRLICHT|Pantoffeltier)\b/g;
/** Not text for people: identifiers, CSS, code for workers, markup. */
const technical = text => /^[a-z0-9_\-:.×/]+$/.test(text) || /[{};]\s*\n|=>|\bfunction\b|font-family|sans-serif/.test(text) || text.length > 2000;
/** Labels of keys on a German keyboard. */
const KEYS = [/^[ÄÖÜäöüß?/\s]+$/, /\((?:Ü|ß|ß \/ Ü)\)/g, /Ö\/Ä/g];
/** Words that are the right English (or proper) term where they stand. */
const EXACT = new Set([
  'Freie Session', // name in old stored sessions, recognised when loading
  'Raster', 'Raster EQ fixed frequency bands', // mode of the EQ
]);
const files = [];
(function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|ts)$/.test(p) && !p.endsWith('.d.ts') && !/vendor|035-xen-room-xenpolar/.test(p)) files.push(p); } })(path.join(__dirname, '..', 'src'));

// the search itself must work, otherwise "nothing found" means nothing
for (const probe of ['Alle Rubriken abwählen', 'Datei geladen', 'Materialbibliothek', 'Zustandskopplung wurde', 'Ende', 'Ball-Lautheit ']) assert.ok(GERMAN.test(probe) || GERMAN_PART.test(probe), `the search must find: ${probe}`);
for (const english of ['Swap', 'Shove in', 'Delete from the library and all sessions?', 'Drag: push / brake']) assert.ok(!GERMAN.test(english) && !GERMAN_PART.test(english), `the search must not report: ${english}`);

const found = [];
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (text.length > 3e6) continue;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  (function visit(node) {
    const isText = ts.isStringLiteralLike(node) || node.kind === ts.SyntaxKind.TemplateHead || node.kind === ts.SyntaxKind.TemplateMiddle || node.kind === ts.SyntaxKind.TemplateTail;
    if (isText && !technical(node.text) && !EXACT.has(node.text)) {
      let rest = node.text.replace(COINED, '');
      for (const key of KEYS) rest = rest.replace(key, '');
      const hit = GERMAN.exec(rest) || GERMAN_PART.exec(rest);
      if (hit) found.push(`${path.relative(process.cwd(), file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} [${hit[0]}] ${JSON.stringify(node.text.slice(0, 100))}`);
    }
    ts.forEachChild(node, visit);
  })(source);
}
assert.deepEqual(found, [], `German text in the English user interface:\n${found.join('\n')}\n`);
console.log(`PASS all texts in ${files.length} source files are English`);
