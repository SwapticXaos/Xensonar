'use strict';
// JavaScript of the modules the synth registry stands on, for tests that run it or a provider on their own:
// the note contract (`__XenTs_directSynthAdapter`) and the sounds of the open song (`__XenTs_songSounds`).
const path = require('node:path');
const { compileOne } = require('../../tools/ts_module.cjs');
const compile = (file) => compileOne(path.join(__dirname, '../../src/ts/live', file));

exports.SONG_SOUNDS = compile('songSounds.ts');
exports.DIRECT_SYNTH_ADAPTER = compile('directSynthAdapter.ts') + '\n' + exports.SONG_SOUNDS;
