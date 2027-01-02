/* SCALE-ARCHIVE-01 (zone COLD): scales from the Scala archive, which is loaded once and then kept in the browser. It lies next to
   the web page (public/scales, see the README there), not in it. A scale becomes a grid through the same adapter as "Import .scl"
   (src/myzel/01c_scala_tuning_and_workbench.js). */
const ARCHIVE_PAGE = 'https://www.huygens-fokker.org/scala/downloads.html';
/** Beside the page when it comes from a server; otherwise (opened as a file, desktop app) from the web version, which allows that. */
const ARCHIVE_FILES = [...(/^https?:$/.test(location.protocol) ? ['scales/scales.zip'] : []), 'https://swapticxaos.github.io/Xensonar/scales/scales.zip'];
const ZIP_MAX_FILES = 50000, ZIP_MAX_FILE_BYTES = 1 << 20;

/** Scala files are older than UTF-8: most are plain ASCII, the rest Latin-1. */
function scaleText(/** @type {Uint8Array} */ bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/** The .scl files in a ZIP archive, by its central directory. @returns {Promise<{ name: string; text: string }[]>} */
async function readScaleZip(/** @type {ArrayBuffer} */ buffer) {
  const view = new DataView(buffer), bytes = new Uint8Array(buffer);
  let end = bytes.length - 22;
  const first = Math.max(0, end - 65535);
  while (end >= first && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < first) throw Error('This is not a complete ZIP file.');
  const count = view.getUint16(end + 10, true), jobs = [];
  let at = view.getUint32(end + 16, true);
  if (count === 0xffff || at === 0xffffffff || count > ZIP_MAX_FILES) throw Error('This ZIP file is too large to be a scale archive.');
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw Error('This ZIP file is damaged.');
    const flags = view.getUint16(at + 8, true), method = view.getUint16(at + 10, true), packed = view.getUint32(at + 20, true), size = view.getUint32(at + 24, true);
    const nameBytes = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true), path = scaleText(bytes.subarray(at + 46, at + 46 + nameBytes));
    at += 46 + nameBytes + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (!/\.scl$/i.test(path) || /(^|\/)(__MACOSX\/|\._)/.test(path)) continue;
    if (flags & 1) throw Error('This ZIP file is encrypted.');
    if (size > ZIP_MAX_FILE_BYTES) throw Error(path + ' is too large to be a scale.');
    if ((method !== 0 && method !== 8) || local + 30 > bytes.length) throw Error('This ZIP file cannot be read.');
    const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    jobs.push({ name: path.replace(/^.*\//, ''), method, size, data: bytes.subarray(from, from + packed) });
  }
  const unpack = async (/** @type {typeof jobs[number]} */ job) => {
    if (job.method === 0) return { name: job.name, text: scaleText(job.data) };
    const reader = new Blob([/** @type {any} */ (job.data)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = new Uint8Array(job.size);
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (n + value.length > job.size) throw Error('This ZIP file is damaged.');
      out.set(value, n); n += value.length;
    }
    return { name: job.name, text: scaleText(out.subarray(0, n)) };
  };
  const files = [];
  for (let i = 0; i < jobs.length; i += 64) files.push(...await Promise.all(jobs.slice(i, i + 64).map(unpack)));
  return files;
}

/** One Scala file → what is kept of it, or null when it is not a scale. @returns {import('../ts/live/scaleArchive').ArchiveRow | null} */
function scaleRow(/** @type {string} */ fileName, /** @type {string} */ text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).filter((l) => !/^\s*!/.test(l)), count = parseInt(lines[1] ?? '', 10);
  if (!(count >= 1)) return null;
  const pitches = lines.slice(2).map((l) => l.trim().split(/\s+/)[0]).filter(Boolean).slice(0, count);
  if (pitches.length < count) return null;
  return { name: fileName.replace(/\.scl$/i, '').replace(/\s+/g, ' ').trim(), description: lines[0].replace(/\s+/g, ' ').trim(), pitches: pitches.join(' ') };
}

const plainText = (/** @type {string} */ s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Scala file of a kept scale; the workbench's own adapter reads it. */
const scaleFile = (/** @type {import('../ts/live/scaleArchive').ArchiveRow} */ row) =>
  [row.description || row.name, row.pitches.split(' ').length, ...row.pitches.split(' ')].join('\n');

const pitchCents = (/** @type {string} */ token) => {
  if (token.includes('.')) return Number(token);
  const [a, b] = token.split('/').map(Number);
  return 1200 * Math.log2(a / (b || 1));
};
/** The Live Room shows three octaves of a grid (GRID_RANGE_OCTAVES); what is wider than that never appears completely. */
const GRID_SPAN_CENTS = 3600;

/** All pitches moved into one period: the scale's own when it has a usual one, otherwise the octave. Ratios stay ratios.
    @returns {import('../ts/live/scaleArchive').ArchiveRow | null} null = nothing would change */
function foldScale(/** @type {import('../ts/live/scaleArchive').ArchiveRow} */ row) {
  const tokens = row.pitches.split(' '), last = tokens[tokens.length - 1], end = pitchCents(last), outside = tokens.slice(0, -1).some((t) => pitchCents(t) < 0 || pitchCents(t) > end + 0.05);
  const own = end > 1100 && end < 2000;
  if (!tokens.every((t) => Number.isFinite(pitchCents(t))) || (own ? !outside : !outside && end < 2000 && end > 0)) return null;
  const period = own ? last : '2/1', span = pitchCents(period), exact = /^(\d+)(?:\/(\d+))?$/.exec(period), /** @type {Map<string, number>} */ tones = new Map();
  for (const token of own ? tokens.slice(0, -1) : tokens) {
    const cents = ((pitchCents(token) % span) + span) % span, ratio = exact && /^(\d+)(?:\/(\d+))?$/.exec(token);
    if (cents < 0.05 || cents > span - 0.05 || [...tones.values()].some((c) => Math.abs(c - cents) < 0.05)) continue;
    let text = cents.toFixed(5);
    if (ratio) {
      const p = BigInt(exact[1]), q = BigInt(exact[2] ?? 1);
      let a = BigInt(ratio[1]), b = BigInt(ratio[2] ?? 1);
      while (a * q >= b * p) { a *= q; b *= p; }
      while (a < b) { a *= p; b *= q; }
      let x = a, y = b;
      while (y) [x, y] = [y, x % y];
      text = b / x === 1n ? a / x + '/1' : a / x + '/' + b / x;
    }
    tones.set(text, cents);
  }
  const where = own && Math.abs(end - 1200) > 0.5 ? 'period' : 'octave';
  return {
    name: row.name.slice(0, 45) + ' · one ' + where, description: (row.description || row.name) + ' (tones moved into one ' + where + ')',
    pitches: [...[...tones].sort((a, b) => a[1] - b[1]).map((t) => t[0]), period].join(' ')
  };
}

/** @returns {import('../ts/live/scaleArchive').ArchiveScale} */
function describeScale(/** @type {import('../ts/live/scaleArchive').ArchiveRow} */ row, /** @type {'starter' | 'archive'} */ source) {
  /** @type {import('../ts/live/scaleArchive').ArchiveRow | null} */
  let written = row, problem = '', periodCents = 0, tones = row.pitches.split(' ').length;
  const folded = foldScale(row), cents = row.pitches.split(' ').map(pitchCents);
  try { __xenScalaParse(scaleFile(row), row.name); } catch (error) { written = null; problem = error instanceof Error ? error.message : String(error); }
  // Equal steps look the same in every octave, however long the written period is.
  const step = cents[0], even = cents.every((c, i) => Math.abs(c - step * (i + 1)) < 0.5), end = cents[cents.length - 1];
  const foldFirst = !!folded && (!written || cents.some((c) => c < 0 || c > end + 0.05) || (end > GRID_SPAN_CENTS + 60 && !even));
  const first = foldFirst ? folded : written;
  if (first) {
    try { const q = __xenScalaParse(scaleFile(first), first.name); periodCents = q.periodCents; tones = q.stepCents.length; problem = ''; } catch (error) { problem = String(error); }
  }
  return {
    ...row, source, key: source + ':' + row.name, tones, periodCents, problem, written, folded, foldFirst,
    period: Math.abs(periodCents - 1200) < 0.5 ? 'octave' : Math.abs(periodCents - 1200 * Math.log2(3)) < 0.5 ? 'tritave' : 'other',
    just: !row.pitches.includes('.'), search: plainText(row.name + ' ' + row.description)
  };
}

const scaleNames = new Intl.Collator('en', { numeric: true });
/** Every word of the text must occur; a scale whose name begins with it comes first. */
function findScales(/** @type {import('../ts/live/scaleArchive').ArchiveScale[]} */ scales, /** @type {import('../ts/live/scaleArchive').ScaleFilter} */ filter) {
  const text = plainText(filter.text).trim(), words = text.split(/\s+/).filter(Boolean), from = parseInt(filter.from, 10), to = parseInt(filter.to, 10);
  const found = scales.filter((s) => (!filter.source || s.source === filter.source) && (!filter.period || (s.period === filter.period && !s.problem)) && (!filter.just || s.just) &&
    !(s.tones < from) && !(s.tones > to) && words.every((w) => s.search.includes(w)));
  const rank = (/** @type {import('../ts/live/scaleArchive').ArchiveScale} */ s) => (text && s.search.startsWith(text) ? 0 : 1);
  return found.sort((a, b) => rank(a) - rank(b) || (filter.sort === 'tones' ? a.tones - b.tones : 0) || scaleNames.compare(a.name, b.name));
}

// ---- storage: one record with one line per scale ----
/** @type {any} */
let scaleStore = null;
const openScaleStore = () => (scaleStore ??= __XenTs_versionedStore.createIdbStore({
  owner: 'scale-archive', dbName: 'xensonar-scale-archive-v1', storeName: 'archives', version: 1, keyPath: null
}));
/** @returns {Promise<import('../ts/live/scaleArchive').StoredArchive | null>} */
async function readArchive() {
  const saved = await openScaleStore().get('scala');
  return saved?.format === 1 && typeof saved.text === 'string' ? saved : null;
}
const archiveRows = (/** @type {string} */ text) => text.split('\n').filter(Boolean).map((line) => {
  const [name = '', description = '', pitches = ''] = line.split('\t');
  return { name, description, pitches };
});
/** Adds ZIP archives and single .scl files to what is stored; a scale of the same name is replaced. */
async function addToArchive(/** @type {File[]} */ files) {
  const found = [], skipped = [];
  for (const file of files) {
    const buffer = await file.arrayBuffer();
    if (/\.scl$/i.test(file.name)) found.push({ name: file.name, text: scaleText(new Uint8Array(buffer)) });
    else found.push(...await readScaleZip(buffer));
  }
  const before = await readArchive(), rows = new Map(archiveRows(before?.text ?? '').map((r) => [r.name, r]));
  let added = 0;
  for (const f of found) {
    const row = scaleRow(f.name, f.text);
    if (row) { rows.set(row.name, row); added++; } else skipped.push(f.name);
  }
  if (!added) throw Error('No Scala scales (.scl) were found in it.');
  const text = [...rows.values()].map((r) => [r.name, r.description, r.pitches].join('\t')).join('\n');
  await openScaleStore().put('scala', { format: 1, title: files.map((f) => f.name).join(', '), savedAt: Date.now(), text });
  return { added, skipped, rows: [...rows.values()] };
}
/** The archive that lies next to the web page. A server may answer an unknown address with a page of its own, so the first bytes count. */
async function fetchArchive() {
  for (const url of ARCHIVE_FILES) {
    try {
      const answer = await fetch(url, { credentials: 'omit' });
      if (!answer.ok) continue;
      const data = await answer.arrayBuffer();
      if (data.byteLength > 22 && new DataView(data).getUint16(0) === 0x504b) return new File([data], 'scales.zip');
    } catch {}
  }
  throw Error('The archive could not be fetched. Are you online? You can also download it from its page and choose the file here.');
}
const clearArchive = () => openScaleStore().delete('scala');
