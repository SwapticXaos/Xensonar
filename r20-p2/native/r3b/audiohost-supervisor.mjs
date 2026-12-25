#!/usr/bin/env node
/**
 * Xensonar AudioHost supervisor (Linux/PipeWire implementation).
 * Product responsibilities:
 *   - own native daemon lifecycle
 *   - serve Xensonar and the cold asset-control API on localhost
 *   - keep browser/bridge wiring local
 *   - never require machine-specific sink names or pw-link commands
 *
 * The browser uploads an RFL AudioBuffer ONCE to /xnc/rfl-asset. The daemon is then
 * restarted with that resident asset. Live audio remains command/state only.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBridge } from './bridge/xnc-ws-bridge.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const ROOT=path.resolve(HERE,'../..');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>=0?process.argv[i+1]:d};
const HTTP_PORT=+(arg('--http','8765')); const WS_PORT=+(arg('--ws','47812')); const UDP_PORT=+(arg('--udp','47811'));
const LISTEN_HOST=arg('--listen','127.0.0.1'); const PUBLIC_HOST=arg('--public-host',LISTEN_HOST==='0.0.0.0'?'127.0.0.1':LISTEN_HOST);
const NO_OPEN=process.argv.includes('--no-open');
const FULL_OWNER_AUDITION=process.argv.includes('--full-owner-audition') || process.env.XENSONAR_FULL_OWNER_AUDITION==='1';
const HTML=path.resolve(arg('--html', fs.existsSync(path.join(ROOT,'dist/index.html'))?path.join(ROOT,'dist/index.html'):path.join(ROOT,'index.html')));
const BACKEND=arg('--backend', process.platform==='linux'?'pipewire':'sim');
const DAEMON=path.resolve(arg('--daemon',path.join(HERE,BACKEND==='sim'?'xnc_daemon':'xnc_daemon_pw')));
const PRESETS=path.resolve(arg('--presets',path.join(HERE,'presets.bin')));
const TMP=path.join(os.tmpdir(),'xensonar-audiohost');
await fsp.mkdir(TMP,{recursive:true});
const RFL_PATH=path.join(TMP,'resident-rfl.wav');
let daemon=null, daemonGeneration=0, restarting=Promise.resolve(), shuttingDown=false;
let currentRflProgram={transportRate:1};

function daemonArgs(rfl,program=currentRflProgram){
  const a=['--presets',PRESETS,'--port',String(UDP_PORT),'--cb','512','--block','128','--lead','2'];
  if(BACKEND==='pipewire') a.unshift('--pipewire');
  else if(BACKEND==='sim') a.push('--seconds','1000000');
  else throw new Error(`unsupported backend ${BACKEND}`);
  // No sentinel and no machine-specific output. The ordinary synthetic musical foundation is protected.
  if(rfl) a.push('--rfl-wav',rfl,'--rfl-gain','1.0','--rfl-transport-rate',String(program?.transportRate??1));
  return a;
}
async function stopDaemon(){
  const p=daemon; daemon=null; if(!p)return;
  p.kill('SIGTERM');
  await Promise.race([new Promise(r=>p.once('exit',r)),new Promise(r=>setTimeout(r,1200))]);
  if(p.exitCode===null) p.kill('SIGKILL');
}
async function startDaemon(rfl=null,program=currentRflProgram){
  await stopDaemon();
  daemonGeneration++;
  const log=fs.openSync(path.join(TMP,'daemon.log'),'a');
  const p=spawn(DAEMON,daemonArgs(rfl,program),{cwd:HERE,stdio:['ignore',log,log]}); daemon=p;
  p.on('exit',(code,signal)=>{ if(daemon===p) daemon=null; if(!shuttingDown) console.error(`AudioHost daemon exited code=${code} signal=${signal}`); });
  await new Promise(r=>setTimeout(r,300));
  if(p.exitCode!==null) throw new Error(`native daemon failed to start (see ${path.join(TMP,'daemon.log')})`);
}
async function installRfl(body,program){
  if(body.length<44||body.length>128*1024*1024) throw new Error('invalid RFL asset size');
  const transportRate=Number(program?.transportRate);
  if(!(transportRate>=1/32&&transportRate<=32)) throw new Error('invalid RFL transport rate');
  currentRflProgram={transportRate};
  await fsp.writeFile(RFL_PATH,body);
  restarting=restarting.then(()=>startDaemon(RFL_PATH,currentRflProgram));
  await restarting;
  return {ok:true,generation:daemonGeneration,bytes:body.length,transportRate};
}
function sendJson(res,status,obj){const b=Buffer.from(JSON.stringify(obj));res.writeHead(status,{'Content-Type':'application/json','Content-Length':b.length,'Cache-Control':'no-store'});res.end(b)}
function safeHtml(reqPath){return reqPath==='/'||reqPath==='/index.html';}
const htmlBytes=await fsp.readFile(HTML);
const server=http.createServer((req,res)=>{
  if(req.method==='POST'&&req.url==='/xnc/rfl-asset'){
    const chunks=[];let n=0;
    req.on('data',c=>{n+=c.length;if(n>128*1024*1024){res.destroy();req.destroy();return;}chunks.push(c)});
    req.on('end',async()=>{try{
      const transportRate=Number(req.headers['x-xensonar-rfl-transport-rate']??1);
      sendJson(res,200,await installRfl(Buffer.concat(chunks),{transportRate}));
    }catch(e){sendJson(res,500,{ok:false,error:String(e?.message||e)})}});return;
  }
  if(req.method==='GET'&&req.url==='/xnc/status'){sendJson(res,200,{ok:true,daemon:!!daemon,generation:daemonGeneration,rfl:fs.existsSync(RFL_PATH),rflTransportRate:currentRflProgram.transportRate});return;}
  if(req.method==='GET'&&safeHtml(req.url?.split('?')[0]||'/')){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':htmlBytes.length,'Cache-Control':'no-store'});res.end(htmlBytes);return;}
  res.writeHead(404);res.end('not found');
});

if(!fs.existsSync(DAEMON)) throw new Error(`AudioHost binary missing: ${DAEMON}`);
if(!fs.existsSync(PRESETS)) throw new Error(`Preset bank missing: ${PRESETS}`);
// Never resurrect an old browser material on a new application session. The current Xensonar
// session will upload the selected RFL asset explicitly before ownership can transfer.
try { await fsp.unlink(RFL_PATH); } catch {}
await startDaemon(null);
const origin=`http://${PUBLIC_HOST}:${HTTP_PORT}`;
const bridge=await startBridge({wsPort:WS_PORT,udpPort:UDP_PORT,origins:[origin]});
await new Promise((resolve,reject)=>server.listen(HTTP_PORT,LISTEN_HOST,e=>e?reject(e):resolve()));
const hostParam=PUBLIC_HOST==='127.0.0.1'?'':`&xncHost=${encodeURIComponent(PUBLIC_HOST)}`;
const fullOwnerParam=FULL_OWNER_AUDITION?'&xncFullOwner=1':'';
const url=`${origin}/index.html?bluefield=1&xnc=1&xncRfl=1${fullOwnerParam}${hostParam}`;
console.log(`Xensonar AudioHost READY backend=${BACKEND} ${url}`);

// Desktop convenience only. No audio routing is done by this shell call.
const opener=process.platform==='linux'?'xdg-open':process.platform==='darwin'?'open':null;
if(opener && !NO_OPEN) { const p=spawn(opener,[url],{stdio:'ignore',detached:true}); p.unref(); }

async function shutdown(){if(shuttingDown)return;shuttingDown=true;server.close();bridge.close();await stopDaemon();process.exit(0)}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
