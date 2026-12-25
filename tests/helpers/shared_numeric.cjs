'use strict';
// The scalar helpers every file of the main bundle can use (src/startup/01_shared_numeric.js), compiled from the real source.
// Tests that run single source files in their own scope spread these into it: { ...require('./helpers/shared_numeric.cjs') }.
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
module.exports = { ...new Function(`${compileOne(path.join(ROOT, 'src/ts/core/numeric.ts'))}\nreturn __XenTs_numeric;`)() };
