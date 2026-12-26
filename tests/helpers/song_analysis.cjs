'use strict';
// Exercise the same compiled TypeScript function as the serialized Lab worker.
const fs = require('node:fs'),
  path = require('node:path');
const extract = require('./extract_function.cjs');
const { compileOne } = require('../../tools/ts_module.cjs');
require('../../src/audio/00_dsp_primitives.js');
const src = (p) => fs.readFileSync(path.resolve(__dirname, '../../src/rooms', p), 'utf8');
const compiled = compileOne(path.resolve(__dirname, '../../src/ts/wave/songStructure.ts'));
const {
  createSongStructure: structure,
  createMeterMap,
  createTonalMap,
  createPartRelations,
  meterRuns,
} = new Function(compiled + '\nreturn __XenTs_songStructure;')();
module.exports = new Function(
  extract(src('00_meter_analysis.js'), '__xenMeterAnalysisFactory') +
    '\n' +
    extract(src('00_song_parts.js'), '__xenSongPartsFactory') +
    '\nconst M=__xenMeterAnalysisFactory(),structure=(' +
    structure.toString() +
    ')(),meterMap=(' +
    createMeterMap.toString() +
    ')(),tonal=(' +
    createTonalMap.toString() +
    ')(),relations=(' +
    createPartRelations.toString() +
    ')(),withMeter=(m)=>__xenSongPartsFactory(m,structure,meterMap,tonal,relations);return {M,S:withMeter(M),withMeter,structure,meterMap,relations};',
)();
module.exports.meterRuns = meterRuns;
