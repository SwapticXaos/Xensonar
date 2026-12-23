"use strict";
// Historical PCM1 entry point, upgraded to the integrated Float32 contract.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'../dist/XenSonar_Standalone.html'),'utf8');
assert.match(html,/await\s+__xenCreateMasterPCMRecorder\(\s*R\s*,\s*I\.stream\s*,\s*I\.__xenPcmTap(?:\s*,[\s\S]*?)?\)/ /* Stufe 2b: W31/MRU01 adds status + long-session sink args */);
assert.match(html,/n\.__xenPcmCapture\s*\?\s*n\.toWavBlob\(\)/);
assert.match(html,/n\.__xenPcmCapture\s*\?\s*await\s+n\.toAudioBuffer\(\s*t\b/);
assert.match(html,/new MediaRecorder\(I\.stream/);
assert.match(html,/Browser-Codec \(möglicherweise verlustbehaftet\)|Browser codec \(lossy fallback\)/);
assert.match(html,/PCM Float32 \(ohne Codec-Kompression\)|PCM Float32 \(lossless\)/);
assert.match(html,/u\.jsx\(\s*"audio"\s*,\s*\{\s*ref:\s*y\s*,\s*src:\s*g\s*,\s*controls:\s*!0/);
process.argv.length=2;
require('./merge_pcm2_continuity.cjs');
