const esbuild = require('../../tools/slim/node_modules/esbuild');
const path = require('node:path');
const vm = require('node:vm');
const code = esbuild.buildSync({
  stdin: {
    contents:
      "export * from './model'; export * from './memory'; export * from './experiment'; export * from './projection'; export * from './residual'",
    resolveDir: __dirname,
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
}).outputFiles[0].text;
vm.runInThisContext('(function(module){' + code + '})', { filename: path.join(__dirname, 'lab.cjs') })(
  module,
);
