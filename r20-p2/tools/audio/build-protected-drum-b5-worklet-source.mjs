#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ts from '/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js';

const repo = process.cwd();
const corePath = path.resolve(repo, 'src/features/xensonar/groove/protectedDrumCore.ts');
const outPath = path.resolve(repo, 'src/features/xensonar/groove/protectedDrumB5WorkletProcessorSource.generated.ts');
const src = fs.readFileSync(corePath, 'utf8');
const sha256 = crypto.createHash('sha256').update(src).digest('hex');
let js = ts.transpileModule(src, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
js = js
  .replace(/^import[^;]+;\s*$/gm, '')
  .replace(/\bexport\s+(?=(const|let|var|function|class)\b)/g, '')
  .replace(/\bexport\s*\{[^}]*\};?/g, '');
if (/\bexport\b/.test(js)) throw new Error('unstripped export in protectedDrumCore B5 worklet bundle');

const processor = `${js}\nclass XensonarProtectedDrumB5Processor extends AudioWorkletProcessor {\n  constructor(options) {\n    super();\n    const p = options?.processorOptions ?? {};\n    this.core = new ProtectedDrumCore({ sampleRate, maxVoices: p.maxVoices ?? 64 });\n    this.program = p.program;\n    this.startAtFrame = Math.max(0, Math.round(p.startAtFrame ?? currentFrame));\n    this.started = false;\n    this.reported = false;\n  }\n  process(_inputs, outputs) {\n    const out = outputs[0];\n    if (!out || !out[0]) return true;\n    const left = out[0];\n    const right = out[1] ?? out[0];\n    left.fill(0); right.fill(0);\n    if (!this.started) {\n      const blockStart = currentFrame;\n      const blockEnd = blockStart + left.length;\n      if (this.startAtFrame >= blockEnd) return true;\n      const offset = Math.max(0, this.startAtFrame - blockStart);\n      this.started = this.core.start(this.program);\n      if (!this.reported) {\n        this.reported = true;\n        this.port.postMessage({ kind: this.started ? 'started' : 'start-rejected', startAtFrame: this.startAtFrame, blockStart });\n      }\n      if (!this.started) return true;\n      if (offset > 0) {\n        this.core.renderBlock(left.subarray(offset), right.subarray(offset));\n        return true;\n      }\n    }\n    this.core.renderBlock(left, right);\n    return true;\n  }\n}\nregisterProcessor('xensonar-protected-drum-b5', XensonarProtectedDrumB5Processor);`;

const generated = `// GENERATED FILE — do not hand edit.\n// Source: protectedDrumCore.ts sha256=${sha256}\nexport const PROTECTED_DRUM_B5_CORE_SHA256 = ${JSON.stringify(sha256)};\nexport const PROTECTED_DRUM_B5_WORKLET_PROCESSOR_SOURCE = ${JSON.stringify(processor)};\n`;
fs.writeFileSync(outPath, generated);
console.log(JSON.stringify({ ok: true, corePath, outPath, coreSha256: sha256, bytes: Buffer.byteLength(generated) }, null, 2));
