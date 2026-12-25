#!/usr/bin/env node
/**
 * xnc-ws-bridge — browser WebSocket (binary) -> UDP datagram, dependency-free.
 *
 * Deliberately dumb: it forwards 32-byte command records and nothing else. No PCM, no state,
 * no queue (a datagram is either handed to the kernel now or dropped). The audio path never
 * waits on this process; if it stalls, gestures are lost or arrive stale and the daemon drops
 * them — the bed is unaffected.
 *
 *   node native/bridge/xnc-ws-bridge.mjs [--ws 47812] [--udp 47811] [--origin http://localhost:5173]
 *
 * Security: binds 127.0.0.1 only; optional --origin allow-list (a web page can otherwise talk to
 * any local port); only binary frames whose length is a multiple of 32 are forwarded.
 * The optional 32-byte op=5 request is a lossy, rate-limited diagnostic round-trip;
 * its 192-byte (ABI v2) answer never participates in the audio path.
 */
import { createHash } from 'node:crypto';
import dgram from 'node:dgram';
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const DIAG_MAGIC = 0x31444e58; // "XND1" in little-endian
const DIAG_ABI = 2;
const DIAG_BYTES = 192;

export function startBridge({ wsPort = 47812, udpHost = '127.0.0.1', udpPort = 47811, origins = [] } = {}) {
  const udp = dgram.createSocket('udp4');
  const stats = { forwarded: 0, dropped: 0, badLength: 0, clients: 0, diagReplies: 0 };
  const server = http.createServer((_req, res) => { res.writeHead(426); res.end('WebSocket only'); });
  const pending = new Map(); // at most 8 diagnostic requests, never player PCM
  let nextDiagId = 0;
  udp.on('message', (data, rinfo) => {
    if (rinfo.address !== udpHost || rinfo.port !== udpPort || data.length !== DIAG_BYTES ||
        data.readUInt32LE(0) !== DIAG_MAGIC || data.readUInt32LE(8) !== DIAG_ABI) return;
    const id = data.readUInt32LE(4);
    const request = pending.get(id);
    if (!request) return;
    clearTimeout(request.timer);
    pending.delete(id);
    if (request.socket.destroyed || request.socket.writableLength > 4096) return;
    data.writeUInt32LE(request.originalId, 4);
    const header = Buffer.from([0x82, 126, data.length >>> 8, data.length & 255]); // 192 B: 16-bit extended length
    request.socket.write(Buffer.concat([header, data]));
    stats.diagReplies++;
  });

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    const origin = req.headers.origin;
    if (!key || req.headers.upgrade?.toLowerCase() !== 'websocket' || (origins.length && !origins.includes(origin))) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    socket.setNoDelay(true);
    stats.clients++;
    let buf = Buffer.alloc(0);
    let lastDiagAt = 0;
    const send = (opcode, payload = Buffer.alloc(0)) => {
      const header = payload.length < 126
        ? Buffer.from([0x80 | opcode, payload.length])
        : Buffer.from([0x80 | opcode, 126, payload.length >>> 8, payload.length & 255]);
      socket.write(Buffer.concat([header, payload]));
    };
    socket.on('data', (chunk) => {
      if (buf.length + chunk.length > 8192) { socket.destroy(); return; }
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (buf.length < 2) return;
        if (!(buf[0] & 0x80)) { socket.destroy(); return; } // no fragmented messages
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { socket.destroy(); return; } // no giant frames
        if (!masked) { socket.destroy(); return; } // RFC 6455: client frames are masked
        if (buf.length < off + 4 + len) return;
        const mask = buf.subarray(off, off + 4);
        const payload = Buffer.from(buf.subarray(off + 4, off + 4 + len));
        for (let i = 0; i < len; i++) payload[i] ^= mask[i & 3];
        buf = buf.subarray(off + 4 + len);
        if (opcode === 0x2) {
          if (len === 0 || len % 32 !== 0 || len > 32 * 64) { stats.badLength++; continue; }
          // op=5 is strictly one record, never hidden inside a player batch.
          // Otherwise the daemon could answer a request that this bridge did not track.
          if (len > 32) {
            let containsDiag = false;
            for (let i = 0; i < len; i += 32) if ((payload.readUInt32LE(i) & 255) === 5) { containsDiag = true; break; }
            if (containsDiag) { stats.badLength++; continue; }
          }
          if (len === 32 && (payload.readUInt32LE(0) & 255) === 5) {
            const now = Date.now();
            if (now - lastDiagAt < 250 || pending.size >= 8) { stats.dropped++; continue; }
            lastDiagAt = now;
            const id = (nextDiagId = (nextDiagId + 1) >>> 0);
            const originalId = payload.readUInt32LE(4);
            const timer = setTimeout(() => pending.delete(id), 1000);
            pending.set(id, { socket, originalId, timer });
            payload.writeUInt32LE(id, 4);
            udp.send(payload, udpPort, udpHost, (err) => {
              if (err) {
                stats.dropped++;
                clearTimeout(timer);
                pending.delete(id);
              }
            });
            continue;
          }
          udp.send(payload, udpPort, udpHost, (err) => { if (err) stats.dropped++; });
          stats.forwarded++;
        } else if (opcode === 0x8) { send(0x8); socket.end(); return; }
        else if (opcode === 0x9) send(0xa, payload.subarray(0, 125));
      }
    });
    socket.on('close', () => {
      stats.clients--;
      for (const [id, request] of pending) if (request.socket === socket) {
        clearTimeout(request.timer);
        pending.delete(id);
      }
    });
    socket.on('error', () => socket.destroy());
  });

  return new Promise((resolve) => {
    server.listen(wsPort, '127.0.0.1', () => resolve({ port: server.address().port, stats, close: () => {
      for (const req of pending.values()) clearTimeout(req.timer);
      pending.clear(); server.close(); udp.close();
    } }));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const allowedOrigin = arg('--origin', '');
  if (!allowedOrigin) console.warn('xnc-ws-bridge: NO ORIGIN FILTER. Any local browser tab may send player/panic commands. For file:// use --origin null.');
  const b = await startBridge({ wsPort: +arg('--ws', 47812), udpPort: +arg('--udp', 47811), origins: allowedOrigin ? [allowedOrigin] : [] });
  console.log(`xnc-ws-bridge: ws://127.0.0.1:${b.port} -> udp://127.0.0.1:${arg('--udp', 47811)}`);
}
