const esbuild=require('../../../tools/slim/node_modules/esbuild');
require('../../../src/audio/00_dsp_primitives.js');
const vm=require('node:vm');
const code=esbuild.buildSync({stdin:{contents:"export * from './score'; export * from './separate'; export * from './mix'; export {wav} from '../experiment';",resolveDir:__dirname},platform:'node',bundle:true,format:'cjs',write:false}).outputFiles[0].text;
vm.runInThisContext('(function(module){'+code+'})')(module);
