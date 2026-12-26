'use strict';
// Reference starts and detected starts are chronological. Match each at most
// once. Exclude the obligatory first start and the file end from boundary F1.
function boundaries(reference, detected, tolerance) {
  let matches = 0,
    j = 0;
  for (const t of reference) {
    while (j < detected.length && detected[j] < t - tolerance) j++;
    if (j < detected.length && detected[j] <= t + tolerance) {
      matches++;
      j++;
    }
  }
  return {
    matches,
    expected: reference.length,
    detected: detected.length,
    f1: reference.length + detected.length ? (2 * matches) / (reference.length + detected.length) : 1,
  };
}
// Compare every pair of 0.5 s frames: does the reference call them the same
// kind of part, and does the analysis? Letter names do not matter.
function pairs(reference, detected, durationSec, stepSec = 0.5) {
  const frames = (items) => {
    const out = [];
    for (let t = stepSec / 2, i = 0; t < durationSec; t += stepSec) {
      while (i + 1 < items.length && items[i + 1].startSec <= t) i++;
      out.push(items[i].label);
    }
    return out;
  };
  const a = frames(reference),
    b = frames(detected);
  let both = 0,
    expected = 0,
    found = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      const x = a[i] === a[j],
        y = b[i] === b[j];
      if (x) expected++;
      if (y) found++;
      if (x && y) both++;
    }
  return {
    precision: found ? both / found : 1,
    recall: expected ? both / expected : 1,
    f1: expected + found ? (2 * both) / (expected + found) : 1,
  };
}
function scoreForm(sections, parts, tolerance = 0.5, durationSec = null) {
  if (!Number.isFinite(tolerance) || tolerance < 0 || !sections.length)
    throw Error('Invalid form or tolerance');
  const expected = [],
    actual = [];
  for (const [i, s] of sections.entries()) {
    if (
      !s.label ||
      !Number.isFinite(s.startSec) ||
      s.startSec < 0 ||
      (i && s.startSec <= sections[i - 1].startSec)
    )
      throw Error('Expected labelled sections in chronological order');
    expected.push(s.startSec);
    for (const t of s.cuts ?? []) {
      if (!Number.isFinite(t) || t <= expected.at(-1) || t >= (sections[i + 1]?.startSec ?? Infinity))
        throw Error('Expected absolute internal cut times in chronological order');
      expected.push(t);
    }
  }
  for (const p of parts)
    actual.push(p.loopStartSec, ...(p.subParts ?? []).slice(1).map((s) => s.loopStartSec));
  // Letter names are arbitrary. Compare the pattern of repeat identities.
  const pattern = (items) => {
    const labels = new Map();
    return items
      .map(({ label }) => {
        if (!labels.has(label)) labels.set(label, labels.size);
        return labels.get(label);
      })
      .join(',');
  };
  return {
    sameForm: pattern(sections) === pattern(parts),
    main: boundaries(
      sections.slice(1).map((s) => s.startSec),
      parts.slice(1).map((s) => s.loopStartSec),
      tolerance,
    ),
    detailed: boundaries(expected.slice(1), actual.slice(1), tolerance),
    ...(durationSec > 0
      ? {
          pairs: pairs(
            sections,
            parts.map((p) => ({ label: p.label, startSec: p.startSec ?? p.loopStartSec })),
            durationSec,
          ),
        }
      : {}),
  };
}
module.exports = { scoreForm, pairs };
