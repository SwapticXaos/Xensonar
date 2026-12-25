// Sends a keyboard storm as raw 32-byte command datagrams (same wire format the browser bridge forwards).
//   node pw/udp-storm.mjs <udpPort> <delayMs>
import dgram from 'node:dgram';
const [port, delay] = [+process.argv[2] || 47811, +process.argv[3] || 0];
const sock = dgram.createSocket('udp4');
let token = 0, sent = 0;
const dor = [0, 2, 3, 5, 7, 9, 10];
const freq = (s) => 440 * Math.pow(2, (50 + 12 * Math.floor(s / 7) + dor[s % 7] - 69) / 12);
const rec = (preset, f, peak) => { const b = Buffer.alloc(32); b.writeUInt32LE((1 | (preset << 16)) >>> 0, 0); b.writeUInt32LE(++token, 4); b.writeUInt32LE(0, 8); b.writeUInt32LE(0, 12);
  b.writeFloatLE(f, 16); b.writeFloatLE(peak, 20); b.writeFloatLE(0, 24); b.writeUInt32LE(1, 28); return b; };
const at = (ms, fn) => setTimeout(fn, delay + ms);
let last = 0;
const send = (b) => { sock.send(b, port, '127.0.0.1'); sent++; };
for (let g = 0; g < 6; g++) for (let k = 0; k < 30; k++) { at(g * 700 + k * 8, () => send(rec([12, 13, 2][g % 3], freq(g % 2 ? 29 - k : k), 0.5))); last = Math.max(last, g * 700 + k * 8); }
for (let c = 0; c < 34; c++) at(4400 + c * 90, () => { for (let n = 0; n < 6; n++) send(rec(2, freq(((c * 5) % 14) + n * 2), 0.4)); });
at(4400 + 34 * 90 + 300, () => { console.log(JSON.stringify({ sent })); sock.close(); });
