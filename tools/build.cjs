'use strict';

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const MARKER_DELIM = '\u2063';

function compileTsModule(relPath) {
  const absPath = path.join(ROOT, relPath);
  const baseName = path.basename(relPath, '.ts');
  const globalName = `__XenTs_${baseName}`;
  const result = esbuild.buildSync({
    entryPoints: [absPath],
    bundle: true,
    write: false,
    format: 'iife',
    globalName,
    target: 'es2020',
    charset: 'utf8',
    legalComments: 'none',
  });
  return result.outputFiles[0].text;
}

function readSectionSource(files) {
  return files
    .map((relPath) => {
      if (relPath.endsWith('.ts')) {
        return compileTsModule(relPath);
      }
      return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    })
    .join('');
}

function compactSection(raw, { isStyle, isFunctionIsland, isInertScript, plain }) {
  if (plain) {
    return raw;
  }
  if (isStyle) {
    return esbuild
      .transformSync(raw, {
        loader: 'css',
        charset: 'utf8',
        minifyWhitespace: true,
        minifySyntax: true,
        legalComments: 'none',
      })
      .code.trim();
  }
  if (isFunctionIsland) {
    const code = esbuild
      .transformSync(raw, {
        loader: 'js',
        charset: 'utf8',
        minifyWhitespace: true,
        legalComments: 'none',
      })
      .code.trim();
    return `(${code})`;
  }
  if (isInertScript) {
    return esbuild
      .transformSync(raw, {
        loader: 'js',
        charset: 'utf8',
        minifyWhitespace: true,
        legalComments: 'none',
      })
      .code.trim();
  }
  return esbuild
    .transformSync(raw, {
      loader: 'js',
      charset: 'utf8',
      minifyWhitespace: true,
      minifySyntax: true,
      legalComments: 'none',
    })
    .code.trim();
}

function stripDiagScript(html, markerIndex, markerLength) {
  const open = html.lastIndexOf('<script', markerIndex);
  const closeEnd = html.indexOf('</script>', markerIndex + markerLength);
  if (open < 0 || closeEnd < 0) {
    throw new Error('Malformed <script> tag around diagnostic section marker.');
  }
  const close = closeEnd + '</script>'.length;
  let start = open;
  while (start > 0 && (html[start - 1] === ' ' || html[start - 1] === '\t')) {
    start--;
  }
  let end = close;
  while (end < html.length && (html[end] === ' ' || html[end] === '\t')) {
    end++;
  }
  if (html[end] === '\n') {
    end++;
  }
  return html.slice(0, start) + html.slice(end);
}

function assembleHtml({ diag = false, plain = false } = {}) {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const templatePath = path.join(ROOT, manifest.template || 'src/index.template.html');
  let html = fs.readFileSync(templatePath, 'utf8');

  for (const section of manifest.sources) {
    const marker = `${MARKER_DELIM}XEN-SECTION:${section.id}${MARKER_DELIM}`;
    const index = html.indexOf(marker);
    if (index < 0) {
      throw new Error(`Missing template marker for section "${section.id}".`);
    }

    if (section.diag && !diag) {
      html = stripDiagScript(html, index, marker.length);
      continue;
    }

    const openTagStart = html.lastIndexOf('<', index);
    const openTag = openTagStart >= 0 ? html.slice(openTagStart, index) : '';
    const isStyle = openTag.startsWith('<style');
    const isFunctionIsland = openTag.includes('application/x-xensonar-function');
    const isInertScript = openTag.includes('application/x-xensonar-');

    const raw = readSectionSource(section.files);
    const body = compactSection(raw, {
      isStyle,
      isFunctionIsland,
      isInertScript,
      plain,
    });

    html = html.slice(0, index) + body + html.slice(index + marker.length);
  }

  return { html, manifest };
}

function resolveOutputPath(manifest, { diag = false, plain = false } = {}) {
  if (diag && plain) return path.join(ROOT, 'dist', 'XenSonar_DIAG_PLAIN.html');
  if (diag) return path.join(ROOT, 'dist', 'XenSonar_DIAG.html');
  if (plain) return path.join(ROOT, 'dist', 'XenSonar_PLAIN.html');
  return path.join(ROOT, manifest.output || 'index.html');
}

function buildHtml(options = {}) {
  const { diag = false, plain = false, check = false } = options;
  const { html, manifest } = assembleHtml({ diag, plain });
  const outputPath = resolveOutputPath(manifest, { diag, plain });

  if (check) {
    if (!fs.existsSync(outputPath)) {
      throw new Error(`Build check failed: ${path.relative(ROOT, outputPath)} does not exist.`);
    }
    const existing = fs.readFileSync(outputPath, 'utf8');
    if (existing !== html) {
      throw new Error(
        `Build check failed: ${path.relative(ROOT, outputPath)} does not match fresh build (${existing.length} vs ${html.length} chars).`
      );
    }
    return { outputPath, bytes: Buffer.byteLength(html, 'utf8'), changed: false };
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  let changed = true;
  if (fs.existsSync(outputPath)) {
    const existing = fs.readFileSync(outputPath, 'utf8');
    if (existing === html) {
      changed = false;
    }
  }
  if (changed) {
    fs.writeFileSync(outputPath, html, 'utf8');
  }
  return { outputPath, bytes: Buffer.byteLength(html, 'utf8'), changed };
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  const diag = args.has('--diag');
  const plain = args.has('--plain');
  const check = args.has('--check');

  try {
    const result = buildHtml({ diag, plain, check });
    const rel = path.relative(ROOT, result.outputPath);
    if (check) {
      console.log(`OK ${rel} (${result.bytes} bytes) matches source build.`);
    } else {
      console.log(
        `${result.changed ? 'Built' : 'Up-to-date'} ${rel} (${result.bytes} bytes).`
      );
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

module.exports = { buildHtml };
