/**
 * Klangfeld · Critical Resonance — Interactive Playfield, Tactile Controls,
 * AudioWorklet + Sandbox ScriptProcessor Fallback, Phrase Looper & Stereo WAV Export.
 */

import {
  ContinuousGestureField,
  runJitterFalsificationBenchmark,
  SpectralEfferenceBank,
  type GesturePrediction,
} from './dsp/efferenceField';
import { HopfModalField, type HopfFieldParams, type HopfTelemetrySnapshot } from './dsp/hopfField';
import { MUSICAL_PALETTES, type MusicalPalette } from './dsp/palettes';
import {
  buildTuningFrets,
  computeRoughnessCurve,
  hzToNormY,
  magnetizePitch,
  normYToHz,
  TUNING_LIST,
  TUNINGS,
  type FretLine,
  type TuningId,
} from './dsp/tunings';

declare const __CRITICAL_WORKLET_CODE__: string;

interface VisualRipple {
  x: number;
  y: number;
  hz: number;
  bornMs: number;
  color: string;
  ghost: boolean;
  strength: number;
}

interface RecordedEvent {
  offsetMs: number;
  hz: number;
  force: number;
  brightness: number;
  pan: number;
  withhold?: boolean;
}

interface LiveAudioHandle {
  backend: 'AudioWorklet' | 'ScriptProcessor (Fallback)';
  ctx: AudioContext;
  sendParams(patch: Partial<HopfFieldParams>, residualBalance?: number): void;
  excite(hz: number, force: number, brightness: number, pan: number, bowed?: boolean): void;
  glide(voice: number, hz: number): void;
  withhold(targetHz?: number): void;
  freeze(frozen: boolean): void;
  clear(): void;
  resetMemory(): void;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const state = {
  palette: MUSICAL_PALETTES[0] as MusicalPalette,
  tuning: MUSICAL_PALETTES[0].tuning as TuningId,
  rootHz: MUSICAL_PALETTES[0].rootHz,
  minHz: MUSICAL_PALETTES[0].minHz,
  maxHz: MUSICAL_PALETTES[0].maxHz,
  snap: MUSICAL_PALETTES[0].snap,
  residualBalance: MUSICAL_PALETTES[0].residualBalance,
  hopf: { ...MUSICAL_PALETTES[0].hopf } as HopfFieldParams,
  frozen: false,
  frets: [] as FretLine[],
  roughnessCurve: new Float32Array(96),

  // Live telemetry from audio thread
  telemetry: null as (HopfTelemetrySnapshot & {
    prediction: GesturePrediction | null;
    ghostHz: number;
    ghostEnergy: number;
    noveltyRatio: number;
    prototypes: number;
    memoryStrength: number;
  }) | null,
  lastVoiceIdx: 0,

  // Pointer & visual ripples
  pointerDown: false,
  pointerX: 0.5,
  pointerY: 0.5,
  lastPointerHz: 0,
  lastBowTimeMs: 0,
  ripples: [] as VisualRipple[],

  // Demo & Phrase Looper
  demoTimers: [] as number[],
  demoPlaying: false,
  loopMode: 'idle' as 'idle' | 'recording' | 'playing',
  loopStartMs: 0,
  loopLengthMs: 0,
  loopEvents: [] as RecordedEvent[],
  loopTimer: 0,
};

let audio: LiveAudioHandle | null = null;
let audioInitPromise: Promise<LiveAudioHandle> | null = null;

function rebuildFrets(): void {
  state.frets = buildTuningFrets(state.tuning, state.rootHz, state.minHz, state.maxHz);
}

async function ensureAudio(): Promise<LiveAudioHandle> {
  if (audio) {
    if (audio.ctx.state === 'suspended') await audio.ctx.resume();
    return audio;
  }
  if (audioInitPromise) return audioInitPromise;

  audioInitPromise = (async (): Promise<LiveAudioHandle> => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') await ctx.resume();

    // Try AudioWorklet first (blob URL, then data URL)
    if (ctx.audioWorklet && typeof AudioWorkletNode === 'function') {
      let loaded = false;
      const modes: ('blob' | 'data')[] = ['blob', 'data'];
      for (const mode of modes) {
        let blobUrl = '';
        try {
          const url =
            mode === 'blob'
              ? (blobUrl = URL.createObjectURL(new Blob([__CRITICAL_WORKLET_CODE__], { type: 'application/javascript' })))
              : 'data:application/javascript;charset=utf-8,' + encodeURIComponent(__CRITICAL_WORKLET_CODE__);
          await ctx.audioWorklet.addModule(url);
          loaded = true;
          break;
        } catch {
          // Try next mode or fall back cleanly
        } finally {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
        }
      }

      if (loaded) {
        const node = new AudioWorkletNode(ctx, 'critical-resonance-v1', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        node.connect(ctx.destination);
        node.port.onmessage = (ev: MessageEvent) => {
          const d = ev.data;
          if (!d) return;
          if (d.type === 'voiceAssigned' && typeof d.voice === 'number' && d.voice >= 0) {
            state.lastVoiceIdx = d.voice;
          } else if (d.type === 'telemetry') {
            state.telemetry = d;
            updateLiveReadouts();
          }
        };
        const handle: LiveAudioHandle = {
          backend: 'AudioWorklet',
          ctx,
          sendParams: (patch, residualBalance) => node.port.postMessage({ type: 'params', patch, residualBalance }),
          excite: (hz, force, brightness, pan, bowed) =>
            node.port.postMessage({ type: 'excite', hz, force, brightness, pan, bowed }),
          glide: (voice, hz) => node.port.postMessage({ type: 'glide', voice, hz }),
          withhold: (targetHz) => node.port.postMessage({ type: 'withhold', targetHz }),
          freeze: (frozen) => node.port.postMessage({ type: 'freeze', frozen }),
          clear: () => node.port.postMessage({ type: 'clear' }),
          resetMemory: () => node.port.postMessage({ type: 'resetMemory' }),
        };
        handle.sendParams(state.hopf, state.residualBalance);
        handle.freeze(state.frozen);
        audio = handle;
        updateAudioStatus(handle.backend);
        return handle;
      }
    }

    // Sandbox-safe fallback: identical Hopf + Efference DSP running in ScriptProcessorNode
    const hopf = new HopfModalField(ctx.sampleRate, state.hopf);
    const efference = new SpectralEfferenceBank(ctx.sampleRate);
    efference.residualBalance = state.residualBalance;
    const gestures = new ContinuousGestureField();
    let clockSec = 0;
    let lastPrediction: GesturePrediction | null = null;
    let predictionDueSec = -1;
    let lastGhostHz = 0;
    let lastGhostEnergy = 0;
    let lastNovelty = 0;

    const proc = ctx.createScriptProcessor(1024, 0, 2);
    proc.onaudioprocess = (ev) => {
      const outL = ev.outputBuffer.getChannelData(0);
      const outR = ev.outputBuffer.getChannelData(1);
      const frames = outL.length;
      clockSec += frames / ctx.sampleRate;

      if (predictionDueSec > 0 && clockSec >= predictionDueSec) {
        predictionDueSec = -1;
        if (lastPrediction && efference.residualBalance > 0.25) {
          efference.notifyOnset();
          const gs = lastPrediction.confidence * Math.min(1, (efference.residualBalance - 0.15) * 1.25);
          hopf.applyGhostBias(lastPrediction.targetHz, Math.min(1, gs + 0.25), gs * 0.42);
        }
      }

      hopf.render(outL, outR, 0, frames);
      const eff = efference.processBlock(outL, outR, 0, frames);
      lastNovelty = eff.noveltyRatio;
      if (eff.ghostEnergy > 0.015 && eff.ghostHz > 40) {
        lastGhostHz = eff.ghostHz;
        lastGhostEnergy = eff.ghostEnergy;
        hopf.applyGhostBias(eff.ghostHz, Math.min(1, eff.ghostEnergy * 1.5), eff.ghostEnergy * 0.08);
      } else {
        lastGhostEnergy *= 0.92;
      }

      state.telemetry = {
        ...hopf.getTelemetry(),
        prediction: lastPrediction,
        ghostHz: lastGhostHz,
        ghostEnergy: lastGhostEnergy,
        noveltyRatio: lastNovelty,
        prototypes: gestures.prototypeCount,
        memoryStrength: efference.learnedStrength,
      };
      updateLiveReadouts();
    };
    proc.connect(ctx.destination);

    const handle: LiveAudioHandle = {
      backend: 'ScriptProcessor (Fallback)',
      ctx,
      sendParams: (patch, residualBalance) => {
        hopf.setParams(patch);
        if (typeof residualBalance === 'number') efference.residualBalance = residualBalance;
      },
      excite: (hz, force, brightness, pan, bowed) => {
        const v = hopf.excite(hz, force, brightness, pan, Boolean(bowed));
        if (v >= 0) state.lastVoiceIdx = v;
        if (!bowed) {
          efference.notifyOnset();
          const pred = gestures.observe({ timeSec: clockSec, hz, velocity: force, brightness });
          lastPrediction = pred;
          if (pred && pred.confidence > 0.22) {
            predictionDueSec = clockSec + pred.expectedDelaySec;
            hopf.applyGhostBias(pred.targetHz, pred.confidence * 0.82, 0);
          } else {
            predictionDueSec = -1;
          }
        }
      },
      glide: (voice, hz) => hopf.glideVoice(voice, hz),
      withhold: (targetHz) => {
        efference.notifyOnset();
        const t = targetHz ?? lastPrediction?.targetHz ?? 0;
        if (t > 30) hopf.applyGhostBias(t, 0.95, 0.48);
      },
      freeze: (frozen) => {
        gestures.frozen = frozen;
        efference.frozen = frozen;
      },
      clear: () => hopf.clearAll(),
      resetMemory: () => {
        gestures.reset();
        efference.clearMemory();
        lastPrediction = null;
        predictionDueSec = -1;
      },
    };
    audio = handle;
    updateAudioStatus(handle.backend);
    return handle;
  })();

  return audioInitPromise;
}

function updateAudioStatus(backend: string): void {
  const el = $('audioStatus');
  el.textContent = `Aktiv · ${backend === 'AudioWorklet' ? 'AudioWorklet' : 'Fallback'}`;
  el.classList.add('live');
  $('mBackend').textContent = backend;
}

function syncControlsFromState(): void {
  document.documentElement.style.setProperty('--accent', state.palette.accent);
  $('paletteTitle').textContent = state.palette.name;
  $('paletteSub').textContent = `${TUNINGS[state.tuning].shortLabel} · ${state.palette.subtitle.split('·').slice(1).join('·').trim() || state.palette.subtitle}`;
  ($('tuningSelect') as HTMLSelectElement).value = state.tuning;

  ($('ctrlAgency') as HTMLInputElement).value = String(state.hopf.agency);
  ($('ctrlCoupling') as HTMLInputElement).value = String(state.hopf.coupling);
  ($('ctrlResidual') as HTMLInputElement).value = String(state.residualBalance);
  ($('ctrlStiffness') as HTMLInputElement).value = String(state.hopf.stiffness);
  ($('ctrlSnap') as HTMLInputElement).value = String(state.snap);
  ($('ctrlDecay') as HTMLInputElement).value = String(state.hopf.decaySec);

  const a = state.hopf.agency;
  const aLabel = a < 0.35 ? 'Farbe' : a < 0.75 ? 'Sympathie' : 'Stimme';
  $('valAgency').textContent = `${Math.round(a * 100)}% · ${aLabel}`;
  $('zColor').classList.toggle('on', a < 0.35);
  $('zSympathy').classList.toggle('on', a >= 0.35 && a < 0.75);
  $('zVoice').classList.toggle('on', a >= 0.75);

  $('valCoupling').textContent = `${Math.round(state.hopf.coupling * 100)}%`;

  const r = state.residualBalance;
  const rLabel = r < 0.25 ? 'Klang' : r < 0.68 ? 'Differenz' : 'Nachbild';
  $('valResidual').textContent = `${Math.round(r * 100)}% · ${rLabel}`;
  $('rSound').classList.toggle('on', r < 0.25);
  $('rDiff').classList.toggle('on', r >= 0.25 && r < 0.68);
  $('rGhost').classList.toggle('on', r >= 0.68);

  $('valStiffness').textContent = `${Math.round(state.hopf.stiffness * 100)}%`;

  $('modeNonlinear').classList.toggle('active', state.hopf.nonlinear);
  $('modeLinear').classList.toggle('active', !state.hopf.nonlinear);
  $('freezeBtn').classList.toggle('active', state.frozen);

  document.querySelectorAll<HTMLButtonElement>('.palette-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.palette === state.palette.id);
  });
}

function pushParamsToAudio(): void {
  audio?.sendParams(state.hopf, state.residualBalance);
}

function triggerNote(hz: number, force: number, brightness: number, pan: number, bowed = false, record = true): void {
  const normY = hzToNormY(hz, state.minHz, state.maxHz);
  const x = Math.max(0.05, Math.min(0.95, brightness));
  if (!bowed) {
    state.ripples.push({
      x,
      y: 1 - normY,
      hz,
      bornMs: performance.now(),
      color: state.palette.accent,
      ghost: false,
      strength: force,
    });
    if (state.ripples.length > 28) state.ripples.shift();
  }
  state.lastPointerHz = hz;
  $('pitchReadout').textContent = `${hz.toFixed(1)} Hz`;

  if (record && state.loopMode === 'recording' && !bowed) {
    state.loopEvents.push({
      offsetMs: performance.now() - state.loopStartMs,
      hz,
      force,
      brightness,
      pan,
    });
  }

  void ensureAudio().then((h) => h.excite(hz, force, brightness, pan, bowed));
}

function triggerWithhold(targetHz?: number): void {
  const predHz = targetHz ?? state.telemetry?.prediction?.targetHz ?? state.rootHz * 1.5;
  const normY = hzToNormY(predHz, state.minHz, state.maxHz);
  state.ripples.push({
    x: 0.5,
    y: 1 - normY,
    hz: predHz,
    bornMs: performance.now(),
    color: '#c084fc',
    ghost: true,
    strength: 0.9,
  });
  void ensureAudio().then((h) => h.withhold(predHz));
}

function stopDemo(): void {
  for (const t of state.demoTimers) clearTimeout(t);
  state.demoTimers = [];
  state.demoPlaying = false;
  $('demoBtn').textContent = '▶ Demo hören';
  $('demoBtn').classList.remove('active');
}

function playDemo(): void {
  if (state.demoPlaying) {
    stopDemo();
    return;
  }
  stopLoop();
  state.demoPlaying = true;
  $('demoBtn').textContent = '■ Demo stoppen';
  $('demoBtn').classList.add('active');

  const pal = state.palette;
  let maxMs = 0;
  void ensureAudio().then(() => {
    for (const note of pal.demoNotes) {
      const ms = Math.round(note.timeSec * 1000);
      if (ms > maxMs) maxMs = ms;
      const timer = window.setTimeout(() => {
        if (!state.demoPlaying) return;
        const hz = pal.rootHz * note.ratio;
        if (note.withhold) {
          triggerWithhold(hz);
        } else {
          const pan = (note.brightness - 0.5) * 1.2;
          triggerNote(hz, note.force, note.brightness, pan, false, false);
        }
      }, ms);
      state.demoTimers.push(timer);
    }
    state.demoTimers.push(
      window.setTimeout(() => {
        stopDemo();
      }, maxMs + 1400)
    );
  });
}

function stopLoop(): void {
  if (state.loopTimer) {
    clearTimeout(state.loopTimer);
    state.loopTimer = 0;
  }
  state.loopMode = 'idle';
  $('loopBtn').textContent = '● Phrase loopen';
  $('loopBtn').classList.remove('active');
}

function scheduleLoopCycle(): void {
  if (state.loopMode !== 'playing' || !state.loopEvents.length) return;
  for (const ev of state.loopEvents) {
    const id = window.setTimeout(() => {
      if (state.loopMode !== 'playing') return;
      if (ev.withhold) triggerWithhold(ev.hz);
      else triggerNote(ev.hz, ev.force, ev.brightness, ev.pan, false, false);
    }, ev.offsetMs);
    state.demoTimers.push(id);
  }
  state.loopTimer = window.setTimeout(scheduleLoopCycle, Math.max(500, state.loopLengthMs));
}

function toggleLoop(): void {
  stopDemo();
  if (state.loopMode === 'idle') {
    state.loopMode = 'recording';
    state.loopEvents = [];
    state.loopStartMs = performance.now();
    $('loopBtn').textContent = '■ Aufnahme → Loop';
    $('loopBtn').classList.add('active');
  } else if (state.loopMode === 'recording') {
    if (!state.loopEvents.length) {
      stopLoop();
      return;
    }
    state.loopLengthMs = Math.max(600, performance.now() - state.loopStartMs);
    state.loopMode = 'playing';
    $('loopBtn').textContent = '↻ Loop läuft (Stop)';
    $('loopBtn').classList.add('active');
    scheduleLoopCycle();
  } else {
    stopLoop();
    for (const t of state.demoTimers) clearTimeout(t);
    state.demoTimers = [];
  }
}

function applyPalette(pal: MusicalPalette): void {
  stopDemo();
  state.palette = pal;
  state.tuning = pal.tuning;
  state.rootHz = pal.rootHz;
  state.minHz = pal.minHz;
  state.maxHz = pal.maxHz;
  state.snap = pal.snap;
  state.residualBalance = pal.residualBalance;
  state.hopf = { ...pal.hopf, nonlinear: state.hopf.nonlinear };
  rebuildFrets();
  syncControlsFromState();
  pushParamsToAudio();
}

function updateLiveReadouts(): void {
  const t = state.telemetry;
  if (!t) return;
  $('lockReadout').textContent = `${Math.round(t.globalLock * 100)}%`;
  $('roughReadout').textContent = `${Math.round(t.globalRoughness * 100)}%`;
  $('mMaxMu').textContent = t.maxMu.toFixed(2);
  $('mProtos').textContent = String(t.prototypes);
  $('mMemStr').textContent = `${Math.round(t.memoryStrength * 100)}%`;

  if (t.ghostEnergy > 0.03 && t.ghostHz > 30) {
    $('ghostReadout').textContent = `${t.ghostHz.toFixed(0)} Hz`;
  } else if (t.prediction && t.prediction.confidence > 0.25) {
    $('ghostReadout').textContent = `→ ${t.prediction.targetHz.toFixed(0)} Hz`;
  } else {
    $('ghostReadout').textContent = '—';
  }
}

/* ============================================================================
 * Stereo WAV Export (Deterministic Offline Render of Active Palette or Loop)
 * ========================================================================== */

function encodeStereoWav(left: Float32Array, right: Float32Array, sr: number): Blob {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 4);
  const v = new DataView(buf);
  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 4, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    v.setInt16(44 + i * 4, Math.round(l * 32767), true);
    v.setInt16(46 + i * 4, Math.round(r * 32767), true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

function exportWav(): void {
  const sr = 44100;
  const events = state.loopEvents.length
    ? state.loopEvents.map((e) => ({
        timeSec: e.offsetMs / 1000,
        hz: e.hz,
        force: e.force,
        brightness: e.brightness,
        pan: e.pan,
        withhold: e.withhold,
      }))
    : state.palette.demoNotes.map((n) => ({
        timeSec: n.timeSec,
        hz: state.palette.rootHz * n.ratio,
        force: n.force,
        brightness: n.brightness,
        pan: (n.brightness - 0.5) * 1.2,
        withhold: n.withhold,
      }));

  const maxT = events.reduce((m, e) => Math.max(m, e.timeSec), 0) + 2.6;
  const totalSamples = Math.round(maxT * sr);
  const outL = new Float32Array(totalSamples);
  const outR = new Float32Array(totalSamples);

  const hopf = new HopfModalField(sr, state.hopf);
  const eff = new SpectralEfferenceBank(sr);
  eff.residualBalance = state.residualBalance;
  const gest = new ContinuousGestureField();

  const sorted = [...events].sort((a, b) => a.timeSec - b.timeSec);
  let evIdx = 0;
  const block = 128;

  for (let i = 0; i < totalSamples; i += block) {
    const end = Math.min(totalSamples, i + block);
    const nowSec = i / sr;
    while (evIdx < sorted.length && sorted[evIdx].timeSec <= nowSec) {
      const e = sorted[evIdx++];
      if (e.withhold) {
        eff.notifyOnset();
        hopf.applyGhostBias(e.hz, 0.95, 0.45);
      } else {
        hopf.excite(e.hz, e.force, e.brightness, e.pan, false);
        eff.notifyOnset();
        const pred = gest.observe({ timeSec: nowSec, hz: e.hz, velocity: e.force, brightness: e.brightness });
        if (pred && pred.confidence > 0.22) hopf.applyGhostBias(pred.targetHz, pred.confidence * 0.8, 0);
      }
    }
    hopf.render(outL, outR, i, end);
    const res = eff.processBlock(outL, outR, i, end);
    if (res.ghostEnergy > 0.015 && res.ghostHz > 40) {
      hopf.applyGhostBias(res.ghostHz, Math.min(1, res.ghostEnergy * 1.5), res.ghostEnergy * 0.08);
    }
  }

  const blob = encodeStereoWav(outL, outR, sr);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `klangfeld-${state.palette.id}-${state.hopf.nonlinear ? 'hopf' : 'linear'}.wav`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ============================================================================
 * Tactile Playfield Canvas Renderer (60 fps physics visual feedback)
 * ========================================================================== */

const canvas = $('playfield') as HTMLCanvasElement;
const ctx2d = canvas.getContext('2d')!;
let roughnessTick = 0;

function resizeCanvas(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(320, Math.round(rect.width * dpr));
  canvas.height = Math.max(240, Math.round(rect.height * dpr));
}

function drawPlayfield(nowMs: number): void {
  const w = canvas.width;
  const h = canvas.height;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const ribbonW = Math.round(28 * dpr);
  const playW = w - ribbonW;

  // Background resonant chamber gradient
  const bg = ctx2d.createLinearGradient(0, 0, playW, h);
  bg.addColorStop(0, '#0a0e18');
  bg.addColorStop(0.5, '#080b12');
  bg.addColorStop(1, '#0d1019');
  ctx2d.fillStyle = bg;
  ctx2d.fillRect(0, 0, w, h);

  // Subtle horizontal timbre zones (body left -> harmonic center -> metallic right)
  const zoneGrad = ctx2d.createLinearGradient(0, 0, playW, 0);
  zoneGrad.addColorStop(0, 'rgba(94, 234, 212, 0.035)');
  zoneGrad.addColorStop(0.5, 'rgba(232, 168, 86, 0.025)');
  zoneGrad.addColorStop(1, 'rgba(192, 132, 252, 0.045)');
  ctx2d.fillStyle = zoneGrad;
  ctx2d.fillRect(0, 0, playW, h);

  // Periodically update Sethares roughness curve (~12 Hz) against live voices
  if (++roughnessTick % 5 === 0) {
    const active =
      state.telemetry?.voices
        .filter((v) => v.energy > 0.002)
        .map((v) => ({ hz: v.hz, weight: Math.min(1, Math.sqrt(v.energy) * 2.2) })) ?? [];
    state.roughnessCurve = computeRoughnessCurve(
      active.length ? active : [{ hz: state.rootHz, weight: 0.45 }],
      state.minHz,
      state.maxHz,
      state.hopf.stiffness,
      96
    );
  }

  // Draw magnetic microtonal tuning strings / frets
  ctx2d.save();
  ctx2d.font = `${Math.round(10.5 * dpr)}px ${getComputedStyle(document.documentElement).getPropertyValue('--mono')}`;
  ctx2d.textBaseline = 'middle';
  for (const fret of state.frets) {
    const y = (1 - fret.normY) * h;
    const isNearPointer =
      state.pointerDown && Math.abs(Math.log2(fret.hz / Math.max(20, state.lastPointerHz))) * 1200 < 22;
    ctx2d.strokeStyle = isNearPointer
      ? state.palette.accent
      : fret.isRoot
        ? 'rgba(255, 255, 255, 0.24)'
        : 'rgba(255, 255, 255, 0.075)';
    ctx2d.lineWidth = (fret.isRoot || isNearPointer ? 1.5 : 1) * dpr;
    ctx2d.beginPath();
    ctx2d.moveTo(0, y);
    ctx2d.lineTo(playW, y);
    ctx2d.stroke();

    if (fret.isRoot || state.frets.length <= 28 || fret.degreeIndex % 2 === 0) {
      ctx2d.fillStyle = fret.isRoot ? 'rgba(255,255,255,0.78)' : 'rgba(148,163,184,0.52)';
      ctx2d.fillText(fret.label, 10 * dpr, y - 0.5 * dpr);
    }
  }
  ctx2d.restore();

  // Draw live Sethares Roughness Ribbon on the right edge!
  const rc = state.roughnessCurve;
  for (let i = 0; i < rc.length - 1; i++) {
    const u0 = i / (rc.length - 1);
    const u1 = (i + 1) / (rc.length - 1);
    const y0 = (1 - u1) * h;
    const y1 = (1 - u0) * h;
    const r = rc[i];
    // Consonance valleys = calm teal, roughness ridges = warm glowing amber/coral
    const red = Math.round(30 + r * 220);
    const green = Math.round(180 - r * 55);
    const blue = Math.round(190 - r * 145);
    ctx2d.fillStyle = `rgba(${red}, ${green}, ${blue}, ${0.18 + r * 0.72})`;
    ctx2d.fillRect(playW + 2 * dpr, y0, ribbonW - 4 * dpr, Math.max(1.5, y1 - y0 + 0.5));
  }

  // Draw sounding Hopf modal voices + consonant lock arcs & roughness fringes!
  const voices = state.telemetry?.voices ?? [];
  const activeNodes: { x: number; y: number; energy: number; lock: number; rough: number; ghost: number }[] = [];
  for (let i = 0; i < voices.length; i++) {
    const v = voices[i];
    const amp = Math.min(1, Math.sqrt(Math.max(0, v.energy)) * 2.1);
    if (amp < 0.02 && v.ghostBias < 0.08) continue;
    const normY = hzToNormY(v.hz, state.minHz, state.maxHz);
    const y = (1 - normY) * h;
    const x = playW * (0.2 + (i / Math.max(1, voices.length - 1)) * 0.6);
    activeNodes.push({ x, y, energy: amp, lock: v.lockScore, rough: v.roughness, ghost: v.ghostBias });
  }

  // Pairwise acoustic interaction arcs (teal = consonant lock, amber shimmer = Sethares roughness)
  for (let i = 0; i < activeNodes.length; i++) {
    for (let j = i + 1; j < activeNodes.length; j++) {
      const a = activeNodes[i];
      const b = activeNodes[j];
      const pairE = Math.min(a.energy, b.energy);
      if (pairE < 0.05) continue;
      const lock = Math.min(1, (a.lock + b.lock) * 0.6);
      const rough = Math.min(1, (a.rough + b.rough) * 0.6);
      ctx2d.save();
      ctx2d.beginPath();
      const midX = (a.x + b.x) * 0.5 + Math.sin(nowMs * 0.008 + i + j) * rough * 26 * dpr;
      const midY = (a.y + b.y) * 0.5;
      ctx2d.moveTo(a.x, a.y);
      ctx2d.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx2d.strokeStyle =
        rough > lock
          ? `rgba(245, 158, 11, ${Math.min(0.75, pairE * rough * 1.1)})`
          : `rgba(94, 234, 212, ${Math.min(0.75, pairE * (0.35 + lock))})`;
      ctx2d.lineWidth = (1.2 + pairE * 2.5) * dpr;
      ctx2d.stroke();
      ctx2d.restore();
    }
  }

  // Voice orbs (breathing with Hopf energy & roughness shimmer)
  for (const node of activeNodes) {
    const r = (10 + node.energy * 34 + Math.sin(nowMs * 0.025) * node.rough * 5) * dpr;
    const g = ctx2d.createRadialGradient(node.x, node.y, 1, node.x, node.y, r);
    const col = node.ghost > 0.35 && node.energy < 0.25 ? '192, 132, 252' : node.rough > 0.45 ? '245, 158, 11' : '94, 234, 212';
    g.addColorStop(0, `rgba(${col}, ${Math.min(0.95, 0.25 + node.energy * 0.75)})`);
    g.addColorStop(0.55, `rgba(${col}, ${Math.min(0.35, node.energy * 0.3)})`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx2d.fillStyle = g;
    ctx2d.beginPath();
    ctx2d.arc(node.x, node.y, r, 0, Math.PI * 2);
    ctx2d.fill();
  }

  // Predicted target / Ghost Afterimage glow line
  const pred = state.telemetry?.prediction;
  if (pred && pred.confidence > 0.22) {
    const py = (1 - hzToNormY(pred.targetHz, state.minHz, state.maxHz)) * h;
    ctx2d.save();
    ctx2d.setLineDash([6 * dpr, 6 * dpr]);
    ctx2d.strokeStyle = `rgba(192, 132, 252, ${0.22 + pred.confidence * 0.55})`;
    ctx2d.lineWidth = 1.6 * dpr;
    ctx2d.beginPath();
    ctx2d.moveTo(0, py);
    ctx2d.lineTo(playW, py);
    ctx2d.stroke();
    ctx2d.restore();
  }

  // Tactile strike & ghost ripples
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const rip = state.ripples[i];
    const age = (nowMs - rip.bornMs) / 1000;
    if (age > 1.35) {
      state.ripples.splice(i, 1);
      continue;
    }
    const alpha = Math.pow(1 - age / 1.35, 1.8) * rip.strength;
    const rad = (12 + age * 140) * dpr;
    ctx2d.save();
    ctx2d.strokeStyle = rip.ghost ? `rgba(192, 132, 252, ${alpha})` : state.palette.accent;
    ctx2d.globalAlpha = alpha;
    ctx2d.lineWidth = (rip.ghost ? 2.2 : 1.8) * dpr;
    if (rip.ghost) ctx2d.setLineDash([4 * dpr, 4 * dpr]);
    ctx2d.beginPath();
    ctx2d.arc(rip.x * playW, rip.y * h, rad, 0, Math.PI * 2);
    ctx2d.stroke();
    ctx2d.restore();
  }

  // Active bow/pointer halo
  if (state.pointerDown) {
    const px = state.pointerX * playW;
    const py = state.pointerY * h;
    ctx2d.save();
    ctx2d.strokeStyle = state.palette.accent;
    ctx2d.lineWidth = 2 * dpr;
    ctx2d.beginPath();
    ctx2d.arc(px, py, 14 * dpr, 0, Math.PI * 2);
    ctx2d.stroke();
    ctx2d.restore();
  }

  requestAnimationFrame(drawPlayfield);
}

/* ============================================================================
 * Pointer & Polyphonic Keyboard Input
 * ========================================================================== */

function resolvePointer(ev: PointerEvent): { hz: number; brightness: number; pan: number; normX: number; normY: number } {
  const rect = canvas.getBoundingClientRect();
  const playW = Math.max(1, rect.width - 28);
  const normX = Math.max(0, Math.min(1, (ev.clientX - rect.left) / playW));
  const normY = Math.max(0, Math.min(1, 1 - (ev.clientY - rect.top) / Math.max(1, rect.height)));
  const rawHz = normYToHz(normY, state.minHz, state.maxHz);
  const { hz } = magnetizePitch(rawHz, state.frets, state.snap);
  return {
    hz,
    brightness: Math.max(0.08, Math.min(0.95, normX)),
    pan: (normX - 0.5) * 1.4,
    normX,
    normY,
  };
}

canvas.addEventListener('pointerdown', (ev) => {
  canvas.setPointerCapture(ev.pointerId);
  state.pointerDown = true;
  const p = resolvePointer(ev);
  state.pointerX = p.normX;
  state.pointerY = 1 - p.normY;
  state.lastBowTimeMs = performance.now();
  triggerNote(p.hz, 0.88, p.brightness, p.pan, false);
});

canvas.addEventListener('pointermove', (ev) => {
  if (!state.pointerDown) return;
  const p = resolvePointer(ev);
  state.pointerX = p.normX;
  state.pointerY = 1 - p.normY;
  const now = performance.now();
  if (now - state.lastBowTimeMs >= 32) {
    state.lastBowTimeMs = now;
    audio?.glide(state.lastVoiceIdx, p.hz);
    triggerNote(p.hz, 0.52, p.brightness, p.pan, true, false);
  }
});

const releasePointer = () => {
  state.pointerDown = false;
};
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

// Polyphonic keyboard mapping onto the active microtonal fret lattice!
const KEY_MAP = 'zsxdcvgbhnjmq2w3er5t6y7ui12345678';
const heldKeys = new Set<string>();

window.addEventListener('keydown', (ev) => {
  if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return;
  const key = ev.key.toLowerCase();
  if (key === ' ') {
    ev.preventDefault();
    playDemo();
    return;
  }
  if (key === 'g' && !ev.repeat) {
    triggerWithhold();
    return;
  }
  if (ev.repeat || heldKeys.has(key)) return;
  const idx = KEY_MAP.indexOf(key);
  if (idx < 0 || !state.frets.length) return;
  heldKeys.add(key);
  const fret = state.frets[Math.min(state.frets.length - 1, idx % state.frets.length)];
  const bright = 0.32 + (idx / KEY_MAP.length) * 0.5;
  const pan = ((idx % 7) / 6 - 0.5) * 1.1;
  triggerNote(fret.hz, 0.85, bright, pan, false);
});

window.addEventListener('keyup', (ev) => {
  heldKeys.delete(ev.key.toLowerCase());
});

/* ============================================================================
 * Wire Controls, Palettes & Honest-Lab Drawer
 * ========================================================================== */

function initUi(): void {
  // Build palette pills
  const palWrap = $('palettes');
  for (const pal of MUSICAL_PALETTES) {
    const btn = document.createElement('button');
    btn.className = 'palette-pill';
    btn.dataset.palette = pal.id;
    btn.innerHTML = `<span class="palette-dot" style="background:${pal.accent}"></span>${pal.name}`;
    btn.addEventListener('click', () => applyPalette(pal));
    palWrap.appendChild(btn);
  }

  // Build tuning dropdown
  const tSel = $('tuningSelect') as HTMLSelectElement;
  for (const t of TUNING_LIST) {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.shortLabel;
    tSel.appendChild(opt);
  }
  tSel.addEventListener('change', () => {
    state.tuning = tSel.value as TuningId;
    rebuildFrets();
    syncControlsFromState();
  });

  // Expressive macro sliders
  $('ctrlAgency').addEventListener('input', (e) => {
    state.hopf.agency = Number((e.target as HTMLInputElement).value);
    syncControlsFromState();
    pushParamsToAudio();
  });
  $('ctrlCoupling').addEventListener('input', (e) => {
    state.hopf.coupling = Number((e.target as HTMLInputElement).value);
    syncControlsFromState();
    pushParamsToAudio();
  });
  $('ctrlResidual').addEventListener('input', (e) => {
    state.residualBalance = Number((e.target as HTMLInputElement).value);
    syncControlsFromState();
    pushParamsToAudio();
  });
  $('ctrlStiffness').addEventListener('input', (e) => {
    state.hopf.stiffness = Number((e.target as HTMLInputElement).value);
    syncControlsFromState();
    pushParamsToAudio();
  });
  $('ctrlSnap').addEventListener('input', (e) => {
    state.snap = Number((e.target as HTMLInputElement).value);
  });
  $('ctrlDecay').addEventListener('input', (e) => {
    state.hopf.decaySec = Number((e.target as HTMLInputElement).value);
    pushParamsToAudio();
  });

  // Musical action buttons
  $('demoBtn').addEventListener('click', playDemo);
  $('loopBtn').addEventListener('click', toggleLoop);
  $('ghostBtn').addEventListener('click', () => triggerWithhold());
  $('freezeBtn').addEventListener('click', () => {
    state.frozen = !state.frozen;
    syncControlsFromState();
    audio?.freeze(state.frozen);
  });
  $('resetMemBtn').addEventListener('click', () => audio?.resetMemory());
  $('clearBtn').addEventListener('click', () => {
    stopDemo();
    stopLoop();
    audio?.clear();
  });
  $('wavBtn').addEventListener('click', exportWav);

  // Honest Lab Drawer
  const drawer = $('labDrawer');
  const toggleDrawer = (open?: boolean) => {
    const next = open ?? drawer.hidden;
    drawer.hidden = !next;
    $('labToggle').setAttribute('aria-expanded', String(next));
    $('labToggle').classList.toggle('active', next);
  };
  $('labToggle').addEventListener('click', () => toggleDrawer());
  $('labClose').addEventListener('click', () => toggleDrawer(false));

  $('modeNonlinear').addEventListener('click', () => {
    state.hopf.nonlinear = true;
    syncControlsFromState();
    pushParamsToAudio();
  });
  $('modeLinear').addEventListener('click', () => {
    state.hopf.nonlinear = false;
    syncControlsFromState();
    pushParamsToAudio();
  });
  $('runJitterBtn').addEventListener('click', () => {
    const res = runJitterFalsificationBenchmark(44100, 12);
    $('mRawDiff').textContent = `${res.rawSampleDiffDb >= 0 ? '+' : ''}${res.rawSampleDiffDb} dB`;
    $('mSpecRep').textContent = `${res.spectralEfferenceRepeatDb} dB`;
    $('mSpecNov').textContent = `${res.spectralEfferenceNoveltyDb} dB`;
    $('mGhostE').textContent = `${res.ghostAfterimageEnergy.toFixed(3)}`;
  });

  rebuildFrets();
  syncControlsFromState();
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(drawPlayfield);
}

initUi();
