'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/forge/hearingWorkbenchMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/forge/ui/02c_hearing_workbench_dialog.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Date,
    Error,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'hearingWorkbenchMath.ts' });
  return sandbox.__XenTs_hearingWorkbenchMath;
}

const M = loadModule();
const plain = (v) => JSON.parse(JSON.stringify(v));

test('hearingWorkbenchMath: zero-any, zero-DOM, zero-WebAudio source hygiene & wiring', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|AudioContext|CanvasRenderingContext2D|localStorage|sessionStorage)\b/.test(
      stripped
    ),
    false,
    'module must remain pure'
  );

  const consumer = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.match(consumer, /__XenTs_hearingWorkbenchMath/);
  assert.equal(/globalThis\.__XenTs_hearingWorkbenchMath/.test(consumer), false);

  const manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  assert.match(manifest, /"src\/ts\/forge\/hearingWorkbenchMath\.ts"/);
});

test('hearingWorkbenchMath: formatSelectionPct & buildGestureSampleRequest', () => {
  assert.equal(M.formatSelectionPct(0), '00');
  assert.equal(M.formatSelectionPct(0.05), '05');
  assert.equal(M.formatSelectionPct(0.754), '75');
  assert.equal(M.formatSelectionPct(1), '100');

  assert.equal(
    M.buildGestureSampleRequest({
      selectedProject: null,
      gestureStrip: { id: 'strip' },
      gestureSelection: { start: 0.1, end: 0.4 },
      normalizeSelection: (s) => s,
      createSpectralSelection: () => ({}),
    }),
    null
  );

  const req = plain(
    M.buildGestureSampleRequest({
      selectedProject: { id: 'p1', name: 'Glass Drone' },
      gestureStrip: { frames: 64 },
      gestureSelection: { start: 0.08, end: 0.62 },
      normalizeSelection: (s) => ({ start: s.start, end: s.end }),
      createSpectralSelection: (strip, sel) => ({ frames: strip.frames, span: sel.end - sel.start }),
    })
  );
  assert.deepEqual(req, {
    projectId: 'p1',
    projectName: 'Glass Drone',
    spectralSelection: { frames: 64, span: 0.54 },
    normalizedSelection: { start: 0.08, end: 0.62 },
    startLabel: '08',
    endLabel: '62',
    sampleName: 'Glass Drone 08-62.wav',
  });
});

test('hearingWorkbenchMath: sortLibraryEntries supports manual, name-asc, created-desc, and updated-desc', () => {
  const entries = [
    { id: 'a', name: 'Zeta', createdAt: 100, updatedAt: 500 },
    { id: 'b', name: 'alpha', createdAt: 300, updatedAt: 200 },
    { id: 'c', name: 'Beta', createdAt: 200, updatedAt: 800 },
  ];

  assert.deepEqual(
    Array.from(M.extractLibraryEntryIds(M.sortLibraryEntries(entries, 'updated-desc', []))),
    ['c', 'a', 'b']
  );
  assert.deepEqual(
    Array.from(M.extractLibraryEntryIds(M.sortLibraryEntries(entries, 'created-desc', []))),
    ['b', 'c', 'a']
  );
  assert.deepEqual(
    Array.from(M.extractLibraryEntryIds(M.sortLibraryEntries(entries, 'name-asc', []))),
    ['b', 'c', 'a']
  );
  // Manual puts ranked IDs first, then unranked by updatedAt desc
  assert.deepEqual(
    Array.from(M.extractLibraryEntryIds(M.sortLibraryEntries(entries, 'manual', ['b']))),
    ['b', 'c', 'a']
  );
});

test('hearingWorkbenchMath: reorderManualLibraryIds handles swap, insert-before, insert-after, and no-op guards', () => {
  const entries = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  assert.equal(
    M.reorderManualLibraryIds({ entries, manualOrder: [], dragId: '', targetId: 'b', operation: 'swap' }),
    null
  );
  assert.equal(
    M.reorderManualLibraryIds({ entries, manualOrder: [], dragId: 'a', targetId: 'a', operation: 'swap' }),
    null
  );

  assert.deepEqual(
    Array.from(
      M.reorderManualLibraryIds({
        entries,
        manualOrder: ['a', 'b', 'c', 'd'],
        dragId: 'a',
        targetId: 'c',
        operation: 'swap',
      })
    ),
    ['c', 'b', 'a', 'd']
  );

  assert.deepEqual(
    Array.from(
      M.reorderManualLibraryIds({
        entries,
        manualOrder: ['a', 'b', 'c', 'd'],
        dragId: 'd',
        targetId: 'b',
        operation: 'insert-before',
      })
    ),
    ['a', 'd', 'b', 'c']
  );

  assert.deepEqual(
    Array.from(
      M.reorderManualLibraryIds({
        entries,
        manualOrder: ['a', 'b', 'c', 'd'],
        dragId: 'a',
        targetId: 'c',
        operation: 'insert-after',
      })
    ),
    ['b', 'c', 'a', 'd']
  );
});

test('hearingWorkbenchMath: status formatters and library state builders', () => {
  assert.equal(
    M.formatSampleSavedMessage({
      dbVerified: true,
      renderMachineLabel: 'Emilia',
      sampleName: 'Tone 00-50.wav',
      durationSec: 2.5,
    }),
    'Sample saved · Emilia · Tone 00-50.wav · DB confirmed · 2.50s'
  );
  assert.equal(M.formatSampleSaveError(new Error('disk full')), 'disk full');
  assert.equal(M.formatSampleSaveError('oops'), 'Could not save sample');
  assert.equal(M.formatLibraryError(new Error('db locked')), 'db locked');
  assert.equal(M.formatLibraryError(null), 'Library action failed');

  assert.deepEqual(plain(M.buildLibrarySavedState({ id: 'x', name: 'Pad' })), {
    selectedProjectId: 'x',
    projectName: 'Pad',
    libraryMessage: 'saved · Pad',
  });
  assert.deepEqual(Array.from(M.removeIdFromOrder(['a', 'b', 'c'], 'b')), ['a', 'c']);
  assert.deepEqual(
    plain(M.buildLibraryDeletedState({ selectedProjectName: 'Old', projectName: 'Fallback' })),
    {
      selectedProjectId: null,
      deletedName: 'Old',
      libraryMessage: 'deleted · Old',
    }
  );
  assert.deepEqual(plain(M.buildLibrarySelectedState({ id: 'p2', name: 'Bell' })), {
    selectedProjectId: 'p2',
    projectName: 'Bell',
    auditionValueSource: 'stored-entry',
    auditionError: null,
    libraryMessage: 'loaded onto workbench · values active · Bell',
  });
  assert.deepEqual(plain(M.buildLibraryLoadedState({ id: 'p2', name: 'Bell' })), {
    selectedProjectId: 'p2',
    projectName: 'Bell',
    libraryMessage: 'loaded · Bell',
  });
});

test('hearingWorkbenchMath: trimOptionalString & parseCarrierEditorIntent normalize intent payloads', () => {
  assert.equal(M.trimOptionalString('  hello  '), 'hello');
  assert.equal(M.trimOptionalString('   '), undefined);
  assert.equal(M.trimOptionalString(123), undefined);
  assert.equal(M.parseCarrierEditorIntent(null, 1000), null);

  const intent = plain(
    M.parseCarrierEditorIntent(
      {
        reason: 'missing-pink-plan',
        focusTarget: 'library',
        materialEntryId: ' mat-1 ',
        materialName: '  ',
        machineId: 'emilia',
      },
      1700000000000
    )
  );
  assert.equal(intent.token, `carrier-editor:${(1700000000000).toString(36)}`);
  assert.equal(intent.createdAt, 1700000000000);
  assert.equal(intent.reason, 'missing-pink-plan');
  assert.equal(intent.focusTarget, 'library');
  assert.equal(intent.materialEntryId, 'mat-1');
  assert.equal(intent.materialName, undefined);
  assert.equal(intent.machineId, 'emilia');

  const fallback = plain(
    M.parseCarrierEditorIntent({ token: 'tok-9', createdAt: 42, reason: 'unknown', focusTarget: 'other' }, 999)
  );
  assert.equal(fallback.token, 'tok-9');
  assert.equal(fallback.createdAt, 42);
  assert.equal(fallback.reason, 'edit-audio-paint-entry');
  assert.equal(fallback.focusTarget, 'melodic-pink-send');
});
