const fs = require('node:fs'),
  path = require('node:path');
const esbuild = require('../../tools/slim/node_modules/esbuild');
const bundle = (file, define = {}) =>
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, file + '.ts')],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    write: false,
    define,
  }).outputFiles[0].text;
const script = bundle('app', {
  WORKLET: JSON.stringify(bundle('worklet')),
  WORKER: JSON.stringify(bundle('worker')),
});
const html = fs
  .readFileSync(path.join(__dirname, 'instrument.html'), 'utf8')
  .replace('<!--app-->', () => '<script>' + script.replace(/<\/script/gi, '<\\/script') + '</script>');
const file = process.argv[2] || path.join(__dirname, 'build', 'Afferent.html');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, html);

const projection = bundle('projection-ui');
fs.writeFileSync(
  path.join(path.dirname(file), 'Afferent-Projection.html'),
  fs
    .readFileSync(path.join(__dirname, 'projection.html'), 'utf8')
    .replace(
      '<!--script-->',
      () => '<script>' + projection.replace(/<\/script/gi, '<\\/script') + '</script>',
    ),
);

const residual = bundle('residual-ui');
fs.writeFileSync(
  path.join(path.dirname(file), 'Residual.html'),
  fs
    .readFileSync(path.join(__dirname, 'residual.html'), 'utf8')
    .replace(
      '<!--script-->',
      () => '<script>' + residual.replace(/<\/script/gi, '<\\/script') + '</script>',
    ),
);

const fft = require('../../src/audio/00_dsp_primitives.js').__XenFFT;
const dialogue=bundle('dialogue/ui',{ANALYSIS:JSON.stringify(fft.workerSource()+'\n'+bundle('dialogue/worker'))});
fs.writeFileSync(path.join(path.dirname(file),'Wechselspiel.html'),fs.readFileSync(path.join(__dirname,'dialogue/index.html'),'utf8').replace('<!--script-->',()=>'<script>'+dialogue.replace(/<\/script/gi,'<\\/script')+'</script>'));
