'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeStore() {
  const sources = ['01_preset_catalog.js', '02_recipe_normalization.js', '05_state_store.js'];
  const storeSource = sources.map(file =>
    fs.readFileSync(path.join(__dirname, '../src/forge/workbench', file), 'utf8')
  ).join('\n');
  const changes = [];
  const restoredSound = [];
  const store = vm.runInNewContext(storeSource + `
    __createF341WorkbenchStore({
      recipe: __createF341Recipe(__F341PresetCatalog, value => value ?? {}),
      selection: {},
      restoreSound: sound => restoredSound.push(sound),
      soundSettings: () => ({}),
      emitChange: () => changes.push('applied')
    });
  `, {changes, restoredSound});
  return {store, changes, restoredSound};
}

test('Workshop drafts keep separate edits and commit only the chosen recipe', () => {
  const {store, changes} = makeStore();
  store.preset('material-flow-original');
  store.patch({carrierTranspose: 3});
  store.addRegion(.1, .6, 'include');
  const original = store.getSnapshot();

  const timbre = store.createDraft();
  const phrase = store.createDraft();
  phrase.preset('gestalt-phrase');
  phrase.patch({phrasePulse: .47});
  timbre.patch({carrierTranspose: 6});
  assert.equal(phrase.getConfig().params.phrasePulse, .47);
  assert.equal(timbre.getConfig().params.carrierTranspose, 6);
  assert.equal(store.getSnapshot(), original);
  assert.equal(phrase.getConfig().regions[0].start, .1);

  const priorChanges = changes.length;
  phrase.apply();
  assert.equal(changes.length, priorChanges + 1);
  assert.equal(store.getConfig().params.gestaltMode, 'phrase');
  assert.equal(store.getConfig().params.phrasePulse, .47);
  store.undo();
  assert.equal(store.fingerprint(), store.fingerprint(original.config));
});

test('Saving a draft recipe adds the preset without applying it', () => {
  const {store, changes, restoredSound} = makeStore();
  store.restorePresets([{
    id: 'existing', name: 'Existing', values: {carrierTranspose: 5},
    cecilia: {breath: .4}
  }]);
  const original = store.getConfig();
  const draft = store.createDraft();
  draft.preset('existing');
  draft.patch({carrierTranspose: 7});
  const item = draft.savePreset('Draft');
  assert.equal(item.values.carrierTranspose, 7);
  assert.equal(item.cecilia.breath, .4);
  assert.equal(store.getConfig(), original);
  assert.equal(changes.length, 0);
  assert.equal(restoredSound.length, 0);
  draft.apply();
  assert.equal(restoredSound[0].cecilia.breath, .4);
});
