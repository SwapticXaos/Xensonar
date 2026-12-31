'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function harness() {
  const read = path => fs.readFileSync(path, 'utf8');
  const grid = require('./helpers/load_section.cjs').readForgeBootTools();
  const painter = read('src/app/forge/07_preview_cache_and_controls.js');
  const display = read('src/forge/editor/01_display_and_canvas.js').split('/* xen-lazy:lab */')[0];
  const editor = require('./helpers/load_section.cjs').readLabRoom();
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
  const phStart = grid.search(/\bclass\s+ph\s*\{/);
  const kBStart = painter.indexOf('function kB(');
  const kBEnd = painter.indexOf('function __F33NativeFrame(', kBStart);
  const boundedStart = editor.search(/const\s+__forgeBoundedDisplayBrushes\s*=/);
  const { compileOne } = require('../tools/ts_module.cjs');
  const canvasTs = compileOne(require('node:path').join(__dirname, '..', 'src/ts/forge/spectralForgeCanvas.ts'));
  const context = vm.createContext({ document: { createElement: canvas } });
  const api = vm.runInContext([
    canvasTs,
    grid.slice(phStart, grid.indexOf('// Melodic owns note construction')),
    painter.slice(kBStart, kBEnd),
    painter.slice(kBEnd),
    display,
    editor.slice(boundedStart, editor.indexOf('function I5e(')),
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

test('__forgeDisplayCarrierLayers updates protection and columnMask incrementally with 0 getImageData readbacks', () => {
  const read = path => fs.readFileSync(path, 'utf8');
  const gridSrc = require('./helpers/load_section.cjs').readForgeBootTools();
  const painterSrc = read('src/app/forge/07_preview_cache_and_controls.js');
  const displaySrc = read('src/forge/editor/01_display_and_canvas.js');
  const editorSrc = require('./helpers/load_section.cjs').readLabRoom();
  let getImageDataCalls = 0, canvasesCreated = 0;
  function makeCanvas() {
    canvasesCreated++;
    const node = { width: 0, height: 0, writes: [], pixels: null };
    const ctx = {
      createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      getImageData: () => { getImageDataCalls++; throw new Error('getImageData GPU readback forbidden on drag path'); },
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
  const carrierStart = displaySrc.indexOf('function __forgeDisplayCarrierLayers(');
  const carrierEnd = displaySrc.indexOf('\nfunction ', carrierStart + 1);
  const context = vm.createContext({ document: { createElement: makeCanvas } });
  const phStart = gridSrc.search(/\bclass\s+ph\s*\{/);
  const kBStart = painterSrc.indexOf('function kB(');
  const kBEnd = painterSrc.indexOf('function __F33NativeFrame(', kBStart);
  const boundedStart = editorSrc.search(/const\s+__forgeBoundedDisplayBrushes\s*=/);
  const { compileOne } = require('../tools/ts_module.cjs');
  const canvasTs = compileOne(require('node:path').join(__dirname, '..', 'src/ts/forge/spectralForgeCanvas.ts'));
  const api = vm.runInContext([
    canvasTs,
    gridSrc.slice(phStart, gridSrc.indexOf('// Melodic owns note construction')),
    painterSrc.slice(kBStart, kBEnd),
    painterSrc.slice(kBEnd),
    displaySrc.split('/* xen-lazy:lab */')[0],
    displaySrc.slice(carrierStart, carrierEnd),
    editorSrc.slice(boundedStart, editorSrc.indexOf('function I5e(')),
    '({Grid:ph, update:__forgeRememberBrushDisplayRegion, carrier:__forgeDisplayCarrierLayers})',
  ].join('\n'), context);

  const grid = new api.Grid(64, 48);
  for (let i = 0; i < grid.data.length; i++) {
    grid.data[i] = (i % 13 === 0) ? 0.65 : 0;
    grid.grainData[i] = 0.5;
  }
  const lut = Uint8Array.from({ length: 768 }, (_, i) => (i * 37) % 256);
  const target = makeCanvas();
  const args = { canvas: target, spectralData: grid, renderVersion: 0, colorLut: lut, showGrain: false, variant: 'forge3', forge3Lens: 'hear' };

  const first = api.carrier(args);
  assert.equal(getImageDataCalls, 0);

  for (const [x, y, mode] of [[20, 20, 'push'], [28, 22, 'twirlCW'], [4, 4, 'pinch']]) {
    grid.applyMorph(x, y, 6, 0.8, mode, 3, -2);
    api.update(grid, ++args.renderVersion, { x, y, radius: 6 });
    const before = canvasesCreated;
    const next = api.carrier(args);
    assert.equal(getImageDataCalls, 0, 'zero getImageData readbacks during incremental carrier updates');
    assert.equal(canvasesCreated, before, 'reuses protection and columnMask canvases without reallocating');
    assert.equal(next.protection, first.protection);
    assert.equal(next.columnMask, first.columnMask);
    assert.ok(next.protection.writes.at(-1).height < grid.height, 'protection canvas updates only dirty subrect');
    const freshTarget = makeCanvas();
    const fresh = api.carrier({ ...args, canvas: freshTarget });
    assert.deepEqual(next.protection.pixels, fresh.protection.pixels, `protection parity after ${mode}`);
    assert.deepEqual(next.columnMask.pixels, fresh.columnMask.pixels, `columnMask parity after ${mode}`);
  }
});

test('ph.applyMorph and xDe.applyMorph reuse scratch buffers across calls with accurate warp results', () => {
  const gridSrc = require('./helpers/load_section.cjs').readForgeBootTools();
  const bodySrc = fs.readFileSync('src/app/forge/04_profiles_and_body_models.js', 'utf8');
  const { compileOne } = require('../tools/ts_module.cjs');
  const canvasTs = compileOne(require('node:path').join(__dirname, '..', 'src/ts/forge/spectralForgeCanvas.ts'));
  const context = vm.createContext({});
  const api = vm.runInContext([
    canvasTs,
    gridSrc.slice(gridSrc.search(/\bclass\s+ph\s*\{/), gridSrc.indexOf('// Melodic owns note construction')),
    bodySrc.slice(bodySrc.indexOf('function Ks(')),
    '({Grid:ph, Body:xDe})',
  ].join('\n'), context);

  const g = new api.Grid(48, 36);
  for (let y = 0; y < 36; y++) for (let x = 0; x < 48; x++) {
    const inPatch = Math.abs(x - 20) <= 2 && Math.abs(y - 18) <= 2;
    g.set(x, y, inPatch ? 0.95 : 0.2 * (x / 48));
    g.setGrain(x, y, y / 36);
  }
  g.applyMorph(20, 18, 8, 0.85, 'push', 3, -2);
  const scratch1 = g._morphScratch;
  assert.ok(scratch1 && ArrayBuffer.isView(scratch1.y) && scratch1.y.BYTES_PER_ELEMENT === 4 && ArrayBuffer.isView(scratch1.x));
  g.applyMorph(22, 18, 8, 0.85, 'twirlCW', 0, 0);
  g.applyMorph(22, 18, 6, 0.7, 'pinch', 0, 0);
  assert.equal(g._morphScratch, scratch1, 'ph.applyMorph reuses scratch buffers for same/smaller radius');
  assert.ok(g.data.some(v => v > 0.5), 'ph.applyMorph preserves signal energy');

  const b = new api.Body();
  b.ensureInitialized(g, null);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    b.bodyMass[(18 + dy) * 48 + (20 + dx)] = 0.9;
    b.sourceWeight[(18 + dy) * 48 + (20 + dx)] = 0.85;
  }
  b.applyMorph(g, 20, 18, 8, 0.85, 'push', 2, 1);
  const bScratch = b._morphScratch;
  assert.ok(bScratch && ArrayBuffer.isView(bScratch.x) && bScratch.x.BYTES_PER_ELEMENT === 4 && ArrayBuffer.isView(bScratch.F));
  b.applyMorph(g, 22, 18, 8, 0.85, 'bloat', 0, 0);
  b.applyMorph(g, 22, 18, 5, 0.6, 'twirlCCW', 0, 0);
  assert.equal(b._morphScratch, bScratch, 'xDe.applyMorph reuses all 10 scratch buffers without GC churn');
  assert.ok(b.bodyMass.some(v => v > 0.4), 'xDe.applyMorph warps linked body fields');
});

