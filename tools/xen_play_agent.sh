#!/usr/bin/env bash
# Autonomous XenSonar Play-Agent & Differential Performance Gate
# Runs 6 live musical & adversarial scenes against a running XenSonar server
# using global playwright-cli (headless Chromium, never importing playwright in Node).
#
# Usage:
#   bash tools/xen_play_agent.sh [URL] [OUT_JSON] [SCREENSHOT_DIR]
# Example:
#   bash tools/xen_play_agent.sh http://localhost:3000 .playwright-cli/xen_play_agent_report.json .playwright-cli

set -euo pipefail

URL="${1:-http://localhost:3000}"
OUT_JSON="${2:-.playwright-cli/xen_play_agent_report.json}"
SHOT_DIR="${3:-}"
mkdir -p "$(dirname "$OUT_JSON")"
if [ -n "$SHOT_DIR" ]; then
  mkdir -p "$SHOT_DIR"
fi

cleanup() {
  playwright-cli close >/dev/null 2>&1 || true
}
trap cleanup EXIT

playwright-cli open --browser=chromium "$URL" >/dev/null
playwright-cli resize 1440 900 >/dev/null

RUN_SCRIPT="$(cat <<'PLAYAGENT_EOF'
async page => {
  await page.waitForTimeout(900);

  const installProfiler = async () => {
    await page.evaluate(() => {
      if (window.__xenProfInstalled) return;
      window.__xenProfInstalled = true;
      const st = {
        rafInvoked: 0,
        dts: [],
        workMs: [],
        longTasks: [],
        counts: { fillText: 0, stroke: 0, fill: 0, linearGrad: 0, radialGrad: 0, shadowBlurSet: 0, getBCR: 0 },
        lastFrameTs: 0,
        frameWorkAcc: 0,
        frameStartTs: 0,
        active: false,
        heavyRaf: []
      };
      window.__xenProf = st;
      try {
        const po = new PerformanceObserver((list) => {
          if (!st.active) return;
          for (const e of list.getEntries()) st.longTasks.push(Math.round(e.duration));
        });
        po.observe({ type: 'longtask', buffered: false });
      } catch (_) {}

      const origRaf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = function(cb) {
        return origRaf(function(ts) {
          if (!st.active) return cb(ts);
          st.rafInvoked++;
          if (ts !== st.frameStartTs) {
            if (st.frameStartTs > 0) {
              st.dts.push(ts - st.frameStartTs);
              st.workMs.push(st.frameWorkAcc);
            }
            st.lastFrameTs = st.frameStartTs || ts;
            st.frameStartTs = ts;
            st.frameWorkAcc = 0;
          }
          const t0 = performance.now();
          try {
            return cb(ts);
          } finally {
            const dur = performance.now() - t0;
            st.frameWorkAcc += dur;
            if (dur > 12 && st.heavyRaf.length < 12) {
              st.heavyRaf.push({ name: cb.name || 'anon', ms: +dur.toFixed(2) });
            }
          }
        });
      };

      const proto = CanvasRenderingContext2D.prototype;
      const wrap = (key, counter) => {
        const orig = proto[key];
        if (!orig) return;
        proto[key] = function() {
          if (st.active) st.counts[counter]++;
          return orig.apply(this, arguments);
        };
      };
      wrap('fillText', 'fillText');
      wrap('stroke', 'stroke');
      wrap('fill', 'fill');
      wrap('createLinearGradient', 'linearGrad');
      wrap('createRadialGradient', 'radialGrad');

      const sbDesc = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
      if (sbDesc && sbDesc.set) {
        Object.defineProperty(proto, 'shadowBlur', {
          configurable: true,
          get: sbDesc.get,
          set(v) {
            if (st.active && v > 0) st.counts.shadowBlurSet++;
            return sbDesc.set.call(this, v);
          }
        });
      }

      const origBCR = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function() {
        if (st.active) st.counts.getBCR++;
        return origBCR.apply(this, arguments);
      };
    });
  };

  const resetProf = async () => {
    await page.evaluate(() => {
      const st = window.__xenProf;
      st.rafInvoked = 0;
      st.dts = [];
      st.workMs = [];
      st.longTasks = [];
      st.heavyRaf = [];
      st.lastFrameTs = 0;
      st.frameStartTs = 0;
      st.frameWorkAcc = 0;
      for (const k of Object.keys(st.counts)) st.counts[k] = 0;
      st.tStart = performance.now();
      st.active = true;
    });
  };

  const stopProf = async () => {
    return await page.evaluate(() => {
      const st = window.__xenProf;
      st.active = false;
      const elapsedSec = Math.max(0.001, (performance.now() - st.tStart) / 1000);
      const pct = (arr, p) => {
        if (!arr.length) return 0;
        const s = [...arr].sort((a, b) => a - b);
        return +s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(2);
      };
      const max = (arr) => arr.length ? +Math.max(...arr).toFixed(2) : 0;
      const sum = (arr) => arr.reduce((a, b) => a + b, 0);
      const frames = st.dts.length;
      const over16 = st.dts.filter(d => d > 20).length;
      const over33 = st.dts.filter(d => d > 33.4).length;
      const over50 = st.dts.filter(d => d > 50).length;
      const perSec = {};
      for (const [k, v] of Object.entries(st.counts)) perSec[k] = +(v / elapsedSec).toFixed(1);
      return {
        elapsedSec: +elapsedSec.toFixed(2),
        frames,
        fps: +(frames / elapsedSec).toFixed(1),
        rafInvokedPerSec: +(st.rafInvoked / elapsedSec).toFixed(1),
        dt_p50: pct(st.dts, 50),
        dt_p95: pct(st.dts, 95),
        dt_p99: pct(st.dts, 99),
        dt_max: max(st.dts),
        work_p50: pct(st.workMs, 50),
        work_p95: pct(st.workMs, 95),
        work_max: max(st.workMs),
        workCpuPct: +((sum(st.workMs) / (elapsedSec * 1000)) * 100).toFixed(1),
        over16ms: over16,
        over33ms: over33,
        over50ms: over50,
        longTasks: st.longTasks.length,
        longTaskMax: max(st.longTasks),
        perSec,
        heavyRaf: st.heavyRaf.slice(0, 6)
      };
    });
  };

  const clickTab = async (label) => {
    const t0 = await page.evaluate(() => performance.now());
    const clicked = await page.evaluate((lbl) => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(el => (el.textContent || '').trim().toUpperCase().includes(lbl.toUpperCase()));
      if (!b) return false;
      b.click();
      return true;
    }, label);
    if (!clicked) return { ok: false, ms: -1 };
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const t1 = await page.evaluate(() => performance.now());
    return { ok: true, ms: +(t1 - t0).toFixed(1) };
  };

  const consoleErrors = [];
  page.on('pageerror', err => consoleErrors.push('pageerror: ' + err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push('console.error: ' + msg.text());
  });

  await installProfiler();
  const report = { url: page.url(), scenes: {}, consoleErrors };

  // Scene 1: Idle Offline (2s)
  await resetProf();
  await page.waitForTimeout(2000);
  report.scenes.scene1_idle_offline = await stopProf();

  // Scene 2: Live Room Power ON + Playfield Glissando + Keyboard
  await page.evaluate(() => {
    const pwr = document.querySelector('button[aria-label="Power"]');
    if (pwr) pwr.click();
  });
  await page.waitForTimeout(700);
  const playBox = await page.evaluate(() => {
    const area = document.querySelector('[data-xen-play-area]');
    if (!area) return null;
    const r = area.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });

  await resetProf();
  if (playBox) {
    const cx = playBox.x + playBox.width * 0.25;
    const cy = playBox.y + playBox.height * 0.5;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      const nx = playBox.x + playBox.width * (0.2 + 0.6 * t);
      const ny = playBox.y + playBox.height * (0.5 + 0.35 * Math.sin(t * Math.PI * 4));
      await page.mouse.move(nx, ny);
      if (i % 10 === 0) await page.keyboard.down('KeyA');
      if (i % 10 === 4) await page.keyboard.up('KeyA');
      await page.waitForTimeout(28);
    }
    await page.mouse.up();
    await page.keyboard.up('KeyA');
  } else {
    await page.waitForTimeout(2000);
  }
  report.scenes.scene2_live_glissando = await stopProf();
  await page.evaluate(() => {
    try {
      const area = document.querySelector('[data-xen-play-area]');
      if (!area) return;
      const r = area.getBoundingClientRect();
      const layers = area.tagName === 'CANVAS' ? [area] : Array.from(area.querySelectorAll('canvas'));
      if (!layers.length || r.width < 10 || r.height < 10) return;
      const out = document.createElement('canvas');
      out.width = Math.round(r.width);
      out.height = Math.round(r.height);
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, out.width, out.height);
      for (const c of layers) {
        if (c.width > 0 && c.height > 0) {
          const cr = c.getBoundingClientRect();
          ctx.drawImage(c, cr.left - r.left, cr.top - r.top, cr.width || out.width, cr.height || out.height);
        }
      }
      window.__xenLiveCanvasPng = out.toDataURL('image/png');
    } catch (_) {}
  });

  // Scene 3: Room Switch Storm
  const switches = {};
  for (const room of ['MATERIAL FORGE', 'NODAL CENTER', 'PSY LAB', 'MULTITRACK', 'LIVE ROOM']) {
    switches[room] = await clickTab(room);
    await page.waitForTimeout(180);
  }
  report.scenes.scene3_room_switches = switches;

  // Scene 4: Material Forge Drag
  await clickTab('MATERIAL FORGE');
  await page.waitForTimeout(350);
  await resetProf();
  const forgeCanvas = await page.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('canvas'));
    const best = cs.map(c => ({ r: c.getBoundingClientRect() })).filter(x => x.r.width > 300 && x.r.height > 120).sort((a, b) => (b.r.width * b.r.height) - (a.r.width * a.r.height))[0];
    return best ? { x: best.r.left, y: best.r.top, width: best.r.width, height: best.r.height } : null;
  });
  if (forgeCanvas) {
    await page.mouse.move(forgeCanvas.x + 60, forgeCanvas.y + 60);
    await page.mouse.down();
    for (let i = 0; i < 35; i++) {
      await page.mouse.move(forgeCanvas.x + 60 + i * 8, forgeCanvas.y + 60 + Math.sin(i * 0.4) * 35);
      await page.waitForTimeout(24);
    }
    await page.mouse.up();
  } else {
    await page.waitForTimeout(1000);
  }
  report.scenes.scene4_forge_drag = await stopProf();

  // Scene 5: PsyLab Visual Load (2s)
  await clickTab('PSY LAB');
  await page.waitForTimeout(450);
  await resetProf();
  await page.waitForTimeout(2000);
  report.scenes.scene5_psylab = await stopProf();
  await page.evaluate(() => {
    try {
      const cs = Array.from(document.querySelectorAll('canvas'))
        .filter(c => c.offsetParent !== null)
        .map(c => ({ c, r: c.getBoundingClientRect() }))
        .filter(x => x.r.width > 300 && x.r.height > 200)
        .sort((a, b) => (b.r.width * b.r.height) - (a.r.width * a.r.height));
      if (cs[0]) window.__xenPsyLabCanvasPng = cs[0].c.toDataURL('image/png');
    } catch (_) {}
  });

  // Scene 6: Adversarial Rapid Input Stress
  await clickTab('LIVE ROOM');
  await page.waitForTimeout(250);
  await resetProf();
  const keys = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH'];
  for (let i = 0; i < 18; i++) {
    const k = keys[i % keys.length];
    await page.keyboard.down(k);
    await page.waitForTimeout(22);
    await page.keyboard.up(k);
  }
  report.scenes.scene6_adversarial = await stopProf();

  const gates = {
    idle_getBCR_zero: report.scenes.scene1_idle_offline.perSec.getBCR <= 1.0,
    idle_linearGrad_low: report.scenes.scene1_idle_offline.perSec.linearGrad <= 6.0,
    live_fillText_zero: report.scenes.scene2_live_glissando.perSec.fillText <= 5.0,
    psylab_fillText_zero: report.scenes.scene5_psylab.perSec.fillText <= 5.0,
    psylab_shadowBlur_zero: report.scenes.scene5_psylab.perSec.shadowBlurSet === 0,
    zero_console_errors: consoleErrors.length === 0
  };
  report.gates = gates;
  report.allGatesPassed = Object.values(gates).every(Boolean);
  await page.evaluate(r => { window.__xenAgentReport = r; }, report);
}
PLAYAGENT_EOF
)"

if ! RUN_OUT="$(playwright-cli run-code "$RUN_SCRIPT" 2>&1)"; then
  echo "$RUN_OUT" >&2
  exit 1
fi

RAW_EVAL="$(playwright-cli eval "JSON.stringify(window.__xenAgentReport)")"
node -e '
const fs = require("fs");
const raw = process.argv[1];
const outPath = process.argv[2];
const m = raw.match(/### Result\s*\n([\s\S]*?)(?:\n### |\s*$)/);
if (!m) {
  console.error("Failed to parse playwright-cli eval output:\n" + raw);
  process.exit(2);
}
const parsedStr = JSON.parse(m[1].trim());
const report = typeof parsedStr === "string" ? JSON.parse(parsedStr) : parsedStr;
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (!report.allGatesPassed) {
  console.error("XEN PLAY AGENT: ONE OR MORE PERFORMANCE GATES FAILED");
  process.exit(1);
}
' "$RAW_EVAL" "$OUT_JSON"

if [ -n "$SHOT_DIR" ]; then
  LIVE_CANVAS_B64="$(playwright-cli eval "window.__xenLiveCanvasPng || ''")"
  PSY_CANVAS_B64="$(playwright-cli eval "window.__xenPsyLabCanvasPng || ''")"
  node -e '
const fs = require("fs");
function saveDataUrl(raw, outPath) {
  const m = raw.match(/### Result\s*\n([\s\S]*?)(?:\n### |\s*$)/);
  if (!m) return;
  const dataUrl = JSON.parse(m[1].trim());
  const b64 = (typeof dataUrl === "string" && dataUrl.startsWith("data:image/png;base64,")) ? dataUrl.slice("data:image/png;base64,".length) : "";
  if (b64) fs.writeFileSync(outPath, Buffer.from(b64, "base64"));
}
saveDataUrl(process.argv[1], process.argv[3]);
saveDataUrl(process.argv[2], process.argv[4]);
' "$LIVE_CANVAS_B64" "$PSY_CANVAS_B64" "$SHOT_DIR/after-live-canvas.png" "$SHOT_DIR/after-psylab-canvas.png"
fi
