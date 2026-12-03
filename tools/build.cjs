#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { stripTypeScriptTypes } = require('node:module');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const SEP = '\u2063';

function compileTsModule(filePath) {
  const stem = path.basename(filePath, '.ts');
  const globalName = `__XenTs_${stem}`;
  const raw = fs.readFileSync(filePath, 'utf8');
  const stripped = stripTypeScriptTypes(raw, { mode: 'strip' });

  const exportedNames = [];
  const transformed = stripped.replace(
    /^(\s*)export\s+(async\s+function|function|const|let|var|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    (_match, indent, decl, name) => {
      exportedNames.push(name);
      return `${indent}${decl} ${name}`;
    }
  );

  return `\nconst ${globalName} = (() => {\n${transformed}\nreturn Object.freeze({${exportedNames.join(', ')}});\n})();\n`;
}

function readSectionFiles(files) {
  return files
    .map((rel) => {
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) {
        throw new Error(`Missing source file in source-manifest.json: ${rel}`);
      }
      if (rel.endsWith('.ts')) {
        return compileTsModule(abs);
      }
      return fs.readFileSync(abs, 'utf8');
    })
    .join('');
}

function stripDiagScriptElement(html, marker) {
  const idx = html.indexOf(marker);
  if (idx < 0) return html;
  const open = html.lastIndexOf('<script', idx);
  const closeEnd = html.indexOf('</script>', idx + marker.length) + '</script>'.length;
  if (open < 0 || closeEnd < '</script>'.length) return html;
  let start = open;
  while (start > 0 && (html[start - 1] === ' ' || html[start - 1] === '\t')) start--;
  let end = closeEnd;
  while (end < html.length && (html[end] === ' ' || html[end] === '\t')) end++;
  if (html[end] === '\n') end++;
  return html.slice(0, start) + html.slice(end);
}

function buildHtml(options = {}) {
  const includeDiag = Boolean(options.diag);
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const templatePath = path.join(ROOT, manifest.template || 'src/index.template.html');
  let html = fs.readFileSync(templatePath, 'utf8');

  for (const section of manifest.sources) {
    const marker = `${SEP}XEN-SECTION:${section.id}${SEP}`;
    if (!html.includes(marker)) {
      throw new Error(`Template marker not found for section: ${section.id}`);
    }
    if (section.diag && !includeDiag) {
      html = stripDiagScriptElement(html, marker);
      continue;
    }
    const content = readSectionFiles(section.files);
    html = html.replace(marker, () => content);
  }

  const outRel = includeDiag ? 'dist/XenSonar_DIAG.html' : (manifest.output || 'index.html');
  const outPath = path.join(ROOT, outRel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return { outPath, bytes: Buffer.byteLength(html, 'utf8') };
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  const includeDiag = args.has('--diag');
  const { outPath, bytes } = buildHtml({ diag: includeDiag });
  console.log(`Built ${path.relative(ROOT, outPath)} (${bytes.toLocaleString('en-US')} bytes)`);
}

module.exports = { buildHtml };
