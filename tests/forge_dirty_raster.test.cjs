'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function harness() {
  const read = path => fs.readFileSync(path, 'utf8');
  const grid = read('src/app/forge/02_boot_and_workspace_tools.js');
  const painter = read('src/app/forge/07_preview_cache_and_controls.js');
  const display = read('src/forge/editor/01_display_and_canvas.js').split('/* xen-lazy:lab */')[0];
  const editor = read('src/rooms/lab.js');
  function canvas() {
    const node = { width: 0, height: 0, writes: [], pixels: null };
    const ctx = {
      createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData(image, x, y, left = 0, top = 0, width = image.width, height = image.height) {
        node.writes.push({ x, y, left, top, width, height });
        node.pixels ??= new Uint8ClampedArray(node.width * node.height * 4);
        for (let row = top; row < top + height; row++) {
          const start = (row * image.width + left) * 4;
          node.pixels.set(image.data.subarray(start, start + width * 4), ((y + row) * node.width + x + left) * 4);
        }
      },
    };
    node.getContext = () => ctx;
    return node;
  }
  const context = vm.createContext({ document: { createElement: canvas } });
  const api = vm.runInContext([
    grid.slice(grid.indexOf('class ph{'), grid.indexOf('// Melodic owns note construction')),
    painter.slice(painter.indexOf('function kB('), painter.indexOf('function kB(') + painter.slice(painter.indexOf('function kB(')).indexOf('\n')),
    painter.slice(painter.indexOf('function __F33NativeFrame(')),
    display,
    editor.slice(editor.indexOf('const __forgeBoundedDisplayBrushes='), editor.indexOf('function I5e(')),
    '({Grid:ph, update:__forgeRememberBrushDisplayRegion, raster:__forgeDisplayLayers, overview:__forgeOverviewRaster, bounded:__forgeBoundedDisplayBrushes})',
  ].join('\n'), context);
  return { ...api, canvas };
}

test('Bounded Forge brush writes and successive raster updates match full draw byte for byte', () => {
  const { Grid, update, raster, overview, canvas, bounded } = harness();
  const grid = new Grid(99, 73);
  for (let index = 0; index < grid.data.length; index++) {
    grid.data[index] = (index * 19 % 253) / 253;
    grid.grainData[index] = (index * 17 % 251) / 251;
  }
  const lut = Uint8Array.from({ length: 768 }, (_, i) => (i * 43) % 256);
  const target = canvas(), args = {
    canvas: target, spectralData: grid, renderVersion: 0, colorLut: lut, showGrain: true, variant: 'forge3', forge3Lens: 'hear',
  };
  let incremental = raster(args);
  let navigator = overview(target.getContext(), null, grid, 0, lut, true, 63, 24);
  const donor = new Float32Array(57 * 35).fill(.6);
  const radius = 4.5;
  const tools = {
    brush: (x, y, erase) => grid.applyBrush(x, y, radius, .7, .3, erase, .2),
    hardBrush: (x, y, erase) => grid.applyBrush(x, y, radius, .7, 1, erase, .2),
    line: (x, y, erase) => grid.drawLine(x, y, x + 7, y + 3, radius, .7, .3, 'brush', erase, .3, .2),
    noiseBrush: (x, y, erase) => grid.applyNoiseBrush(x, y, radius, .7, erase, .2),
    spray: (x, y, erase) => grid.drawLine(x, y, x + 7, y + 3, radius, .7, .3, 'spray', erase, .3, .2),
    morph: (x, y) => grid.applyMorph(x, y, radius, .7, 'push', 2, 1),
    smudge: (x, y) => grid.applySmudge(x, y, radius, .7, 3, 5, .2),
    dodgeBurn: (x, y, erase) => grid.applyDodgeBurn(x, y, radius, .7, .3, erase, .2),
    blurSharpen: (x, y, erase) => grid.applyBlurSharpen(x, y, radius, .7, .3, erase),
    threshold: (x, y, erase) => grid.applyThresholdBrush(x, y, radius, .7, .3, erase, .2),
    sourceTrace: (x, y, erase) => grid.applySourceTrace(x, y, radius, .7, .3, donor, 57, 35, null, erase, .2),
  };
  assert.deepEqual([...bounded].sort(), Object.keys(tools).sort());
  for (const [tool, stroke] of Object.entries(tools)) {
    // Let two edits coalesce between raster draws, including a clipped brush.
    for (const [x, y, erase] of [[74, 31, false], [3, 2, true]]) {
      stroke(x, y, erase);
      const usesLine = tool === 'line' || tool === 'spray';
      const dirty = usesLine
        ? { x0: x - radius, x1: x + 7 + radius, y0: y - radius, y1: y + 3 + radius }
        : { x, y, radius };
      update(grid, ++args.renderVersion, dirty);
    }
    const patched = raster(args);
    assert.equal(patched.raster, incremental.raster);
    assert.deepEqual(patched.raster.pixels, raster({ ...args, canvas: canvas() }).raster.pixels, tool);
    assert.ok(patched.raster.writes.at(-1).height < grid.height, tool);
    incremental = patched;
    navigator = overview(target.getContext(), navigator, grid, args.renderVersion, lut, true, 63, 24);
    const fresh = overview(target.getContext(), null, grid, args.renderVersion, lut, true, 63, 24);
    assert.deepEqual(navigator.canvas.pixels, fresh.canvas.pixels, tool);
    assert.ok(navigator.canvas.writes.at(-1).height < navigator.height, tool);
  }

  // An unreported edit (e.g. undo) anywhere requires a full update.
  grid.set(0, grid.height - 1, 1);
  args.renderVersion++;
  update(grid, ++args.renderVersion, { x: 80, y: 30, radius });
  const patched = raster(args);
  assert.deepEqual(patched.raster.pixels, raster({ ...args, canvas: canvas() }).raster.pixels);
  assert.equal(patched.raster.writes.at(-1).height, grid.height);
  navigator = overview(target.getContext(), navigator, grid, args.renderVersion, lut, true, 63, 24);
  assert.equal(navigator.canvas.writes.at(-1).height, navigator.height);
});
