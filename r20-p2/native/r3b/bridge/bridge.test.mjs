/**
 * Chain test: raw WebSocket client -> bridge -> UDP -> real xnc_daemon (simulated device).
 *   node native/bridge/bridge.test.mjs        (needs ./native/xnc_daemon built)
 */
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync, unlinkSync } from 'node:fs';
import dgram from 'node:dgram';
import net from 'node:net';
import { startBridge } from './xnc-ws-bridge.mjs';

let fails = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function wsClient(port, origin) {
  return new Promise((resolve, reject) => {
    const key = randomBytes(16).toString('base64');
    const s = net.connect(port, '127.0.0.1', () => {
      s.write(`GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n${origin ? `Origin: ${origin}\r\n` : ''}\r\n`);
    });
    let head = '';
    s.once('data', (d) => {
      head = d.toString();
      if (!head.startsWith('HTTP/1.1 101')) return resolve({ ok: false, head });
      const expect = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
      resolve({ ok: head.includes(expect), head, sendBin: (payload) => {
        const mask = randomBytes(4);
        const body = Buffer.from(payload).map((b, i) => b ^ mask[i & 3]);
        const hdr = payload.length < 126 ? Buffer.from([0x82, 0x80 | payload.length]) : Buffer.from([0x82, 0x80 | 126, payload.length >> 8, payload.length & 255]);
        s.write(Buffer.concat([hdr, mask, body]));
      }, waitBin: (timeoutMs = 1200) => new Promise((resolveReply, rejectReply) => {
        let pending = Buffer.alloc(0);
        const timer = setTimeout(() => { s.off('data', onData); rejectReply(new Error('diag-timeout')); }, timeoutMs);
        const onData = (chunk) => {
          pending = Buffer.concat([pending, chunk]);
          if (pending.length < 4 || (pending[0] & 15) !== 2) return;
          const len = (pending[1] & 127) === 126 ? pending.readUInt16BE(2) : pending[1] & 127;
          const hdr = (pending[1] & 127) === 126 ? 4 : 2;
          if (pending.length < hdr + len) return;
          clearTimeout(timer); s.off('data', onData);
          resolveReply(pending.subarray(hdr, hdr + len));
        };
        s.on('data', onData);
      }), close: () => s.destroy() });
    });
    s.on('error', reject);
  });
}

const rec = (op, preset, token, ageMs, freq, peak, birthAgoMs = null) => {
  const b = Buffer.alloc(32);
  b.writeUInt32LE((op | (preset << 16) | (birthAgoMs === null ? 0 : 1 << 8)) >>> 0, 0);
  b.writeUInt32LE(token, 4);
  b.writeUInt32LE(birthAgoMs === null ? 0 : (Date.now() - birthAgoMs) >>> 0, 8);
  b.writeUInt32LE(ageMs, 12);
  b.writeFloatLE(freq, 16); b.writeFloatLE(peak, 20); b.writeFloatLE(0, 24); b.writeUInt32LE(1, 28);
  return b;
};

// ---- 1. bridge alone against a mock UDP sink
const sink = dgram.createSocket('udp4');
const got = [];
sink.on('message', (m) => got.push(m));
await new Promise((r) => sink.bind(0, '127.0.0.1', r));
const bridge = await startBridge({ wsPort: 0, udpPort: sink.address().port, origins: ['http://ok.local'] });
console.log('bridge -> UDP');
const denied = await wsClient(bridge.port, 'http://evil.local');
check(!denied.ok && denied.head.startsWith('HTTP/1.1 403'), 'foreign origin refused (403)');
const c = await wsClient(bridge.port, 'http://ok.local');
check(c.ok, 'handshake accepted, Sec-WebSocket-Accept verified');
for (let i = 0; i < 100; i++) c.sendBin(rec(1, 2, i + 1, 0, 440 + i, 0.5));
c.sendBin(Buffer.alloc(31)); // bad length
c.sendBin(Buffer.concat([rec(1, 2, 1000, 0, 440, 0.5), rec(1, 2, 1001, 0, 440, 0.5)])); // batch of two
c.sendBin(Buffer.concat([rec(1, 2, 1002, 0, 440, 0.5), rec(5, 0, 1003, 0, 0, 0)])); // diagnostic hidden in batch must not be forwarded
await sleep(150);
check(got.length === 101 && got.every((m) => m.length % 32 === 0), `100 single + 1 batch forwarded unchanged (${got.length} datagrams)`);
check(got[7].readUInt32LE(4) === 8 && Math.abs(got[7].readFloatLE(16) - 447) < 1e-3, 'payload bytes intact');
check(bridge.stats.badLength === 2, 'bad length and embedded diagnostic rejected without reaching daemon');
c.close(); bridge.close(); sink.close();

// ---- 2. full chain with the real daemon
console.log('browser-side client -> bridge -> daemon (simulated device, resident RFL, 3 s)');
// Small deterministic PCM16 stereo resident material: verifies the optional RFL lane across the real wire.
const rflPath = new URL('../build/bridge-rfl-test.wav', import.meta.url).pathname;
{
  const sr = 48000, frames = sr, dataBytes = frames * 4, b = Buffer.alloc(44 + dataBytes);
  b.write('RIFF',0); b.writeUInt32LE(36+dataBytes,4); b.write('WAVE',8); b.write('fmt ',12); b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20); b.writeUInt16LE(2,22); b.writeUInt32LE(sr,24); b.writeUInt32LE(sr*4,28); b.writeUInt16LE(4,32); b.writeUInt16LE(16,34);
  b.write('data',36); b.writeUInt32LE(dataBytes,40);
  for(let i=0;i<frames;i++){ const v=Math.round(Math.sin(2*Math.PI*173*i/sr)*9000); b.writeInt16LE(v,44+i*4); b.writeInt16LE(v,46+i*4); }
  writeFileSync(rflPath,b);
}
const daemon = spawn('./xnc_daemon', ['--presets', 'presets.bin', '--port', '47921', '--seconds', '4', '--rfl-wav', rflPath], { cwd: new URL('..', import.meta.url).pathname });
let out = '';
daemon.stdout.on('data', (d) => (out += d));
await sleep(500);
const b2 = await startBridge({ wsPort: 0, udpPort: 47921 });
const c2 = await wsClient(b2.port);
await sleep(200);
const diag = rec(5, 0, 0x1234abcd, 0, 0, 0);
const awaiting = c2.waitBin();
c2.sendBin(diag);
const reply = await awaiting;
check(reply.length === 192 && reply.readUInt32LE(0) === 0x31444e58 && reply.readUInt32LE(4) === 0x1234abcd && reply.readUInt32LE(8) === 2, '192-byte ABI v2 daemon snapshot returned through the bridge with the original request id');
check((reply.readUInt32LE(12) & 4) !== 0, 'daemon snapshot proves the resident RFL lane is actually configured');
const rr = rec(6, 0, 77, 0, 1.25, 0.12, 0); rr.writeUInt32LE(rr.readUInt32LE(0) | (1 << 9), 0); rr.writeFloatLE(0.018, 24); rr.writeUInt32LE(2400, 28); c2.sendBin(rr);
check(reply.readBigUInt64LE(24) > 0n && reply.readBigUInt64LE(136) !== 0n && reply.readBigUInt64LE(168) >= 0n, 'native callbacks and nonzero daemon boot id are present (not fabricated by bridge)');
check(b2.stats.diagReplies === 1, 'snapshot returned by the bounded diagnostic path');
for (let g = 0; g < 3; g++) { for (let k = 0; k < 30; k++) { c2.sendBin(rec(1, 12, g * 100 + k + 1, 1, 220 * Math.pow(2, k / 12), 0.4)); await sleep(8); } await sleep(300); }
c2.sendBin(rec(1, 2, 4999, 0, 440, 0.4, 0)); // new bit-8 format, born now, should pass
c2.sendBin(rec(1, 2, 5000, 90, 440, 0.4)); // reports itself as 90 ms old -> must be refused as stale
c2.sendBin(rec(1, 2, 5001, 0, 440, 0.4, 100)); // reports age=0 but was born 100 ms ago: transit-stale
await sleep(200);
if (daemon.exitCode === null) await new Promise((r) => daemon.once('close', r));
const s = JSON.parse(out.trim().split('\n').pop());
console.log('  daemon:', JSON.stringify(s));
check(s.datagrams >= 93 && s.accepted >= 86, `daemon received ${s.datagrams} datagrams, accepted ${s.accepted} of 93 commands`);
check(s.tones_admitted > 80, `${s.tones_admitted} partials rendered by the native voice engine (patient-bank-neutral threshold)`);
check(s.rej_stale >= 2, 'both sender-stale and transport-stale gesture refused');
check(s.age_ms_max < 40, `max admission age ${s.age_ms_max.toFixed(2)} ms (< 40 hard cap)`);
check(s.callbacks > 1000, `device callbacks continued: ${s.callbacks}, deadline misses ${s.deadline_misses}`);
check(s.rfl_controls >= 1 && s.rfl_controls_applied >= 1 && s.rfl_blocks_published > 0, `resident RFL crossed WS/UDP and rendered: controls ${s.rfl_controls}/${s.rfl_controls_applied}, blocks ${s.rfl_blocks_published}`);
c2.close(); b2.close(); try { unlinkSync(rflPath); } catch {}
console.log(fails ? `\n${fails} FAILED` : '\nchain test passed');
process.exit(fails ? 1 : 0);
