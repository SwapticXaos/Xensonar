'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Carrier support preserves split boundaries and amplitude values with a reused column', () => {
  const source = fs.readFileSync('src/forge/module_bundle/04_carrierSupportField.js', 'utf8');
  const factory = vm.runInThisContext('({' + source + '})');
  const api = {};
  Object.values(factory)[0]({}, api, () => ({ buildContinuousCarrierPlan: field => field }));

  const columns = [
    [0, .8, .6, .1, .7, .06, .65, .91, 0],
    [NaN, Infinity, -Infinity, -1, -0, .99, 1.8, 0, 0],
    [0, .8, .7, .1, .05, .02, .7, .8, 0],
  ];
  const grid = { width: columns.length, height: columns[0].length };
  const buffers = new Set();
  const reused = api.buildCarrierSupportPlan({
    ...grid,
    getColumn(index, output) {
      buffers.add(output);
      output.set(columns[index]);
      return output;
    },
  }, 4);
  const fresh = api.buildCarrierSupportPlan({
    ...grid, getColumn: index => Float32Array.from(columns[index]),
  }, 4);

  assert.equal(buffers.size, 1);
  assert.deepEqual(reused, fresh);
  assert.deepEqual(reused.regions.map(column => column.map(({ firstBin, lastBin }) => [firstBin, lastBin])), [
    [[1, 3], [4, 5], [6, 7]],
    [[5, 6]],
    [[1, 5], [6, 7]],
  ]);
  assert.deepEqual(Array.from({ length: grid.height }, (_, row) => reused.values[row * grid.width + 1]),
    [0, 0, 0, 0, 0, Math.fround(.99), 1, 0, 0]);
});
