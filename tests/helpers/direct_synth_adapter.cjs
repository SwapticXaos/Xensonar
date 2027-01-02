'use strict';
// JavaScript of the direct-synth contract (`__XenTs_directSynthAdapter`), for tests that run the synth registry or a provider on their own.
const path = require('node:path');
const { compileOne } = require('../../tools/ts_module.cjs');

exports.DIRECT_SYNTH_ADAPTER = compileOne(path.join(__dirname, '../../src/ts/live/directSynthAdapter.ts'));
