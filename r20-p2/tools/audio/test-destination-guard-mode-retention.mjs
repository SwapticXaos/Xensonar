import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '../..');
const moduleUrl = pathToFileURL(path.join(root, 'src/features/xensonar/implant/xrg/destinationGuard.ts')).href;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xensonar-destination-guard-'));
const child = path.join(tmp, 'test.mjs');
fs.writeFileSync(child, String.raw`
class FakeAudioNode {
  connect(destination) { return destination; }
  disconnect() {}
}
class FakeGainNode extends FakeAudioNode {
  constructor(value = 1) { super(); this.gain = { value }; }
}
globalThis.AudioNode = FakeAudioNode;
globalThis.GainNode = FakeGainNode;

const { DestinationGuard, getDestinationGuard } = await import(${JSON.stringify(moduleUrl)});
const makeContext = () => ({ destination: new FakeAudioNode() });

const auditCtx = makeContext();
const auditGuard = DestinationGuard.for(auditCtx, 'audit');
if (auditGuard.mode !== 'audit') throw new Error('explicit audit install failed');
if (getDestinationGuard(auditCtx) !== auditGuard) throw new Error('guard identity changed');
if (auditGuard.mode !== 'audit') throw new Error('guard lookup silently changed audit to enforce');

DestinationGuard.for(auditCtx, 'enforce');
if (auditGuard.mode !== 'enforce') throw new Error('explicit reconfiguration to enforce failed');
DestinationGuard.for(auditCtx);
if (auditGuard.mode !== 'enforce') throw new Error('implicit lookup changed explicit enforce mode');

const defaultCtx = makeContext();
const defaultGuard = DestinationGuard.for(defaultCtx);
if (defaultGuard.mode !== 'enforce') throw new Error('fresh guard default is no longer enforce');

console.log(JSON.stringify({ pass: true, auditLookupRetained: true, explicitReconfigure: true, freshDefault: 'enforce' }));
`);

const result = spawnSync(process.execPath, ['--experimental-transform-types', child], { encoding: 'utf8' });
fs.rmSync(tmp, { recursive: true, force: true });
if (result.status !== 0) {
  process.stderr.write(result.stderr || result.stdout);
  process.exit(result.status ?? 1);
}
process.stdout.write(result.stdout);
