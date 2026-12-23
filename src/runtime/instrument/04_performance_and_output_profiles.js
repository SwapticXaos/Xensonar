/* TS-MOD-06: Room architecture profiles, Mycelium post-FX group routing & resident timbre lookup live in src/ts/runtime/performanceProfiles.ts. */
let {MYZEL_POST_GROUPS:H0,getRoomArchitectureProfile:c2,buildMaterialRoutingPlan:Nx,formatMaterialRoutingSummary:Dee,describeMaterialRoleHandoff:Q5,describeEngineOwnership:Fj,describeArchitectureResponsibilityShift:U5,RESIDENT_TIMBRE_OPTIONS:hg,resolveResidentTimbreOption:Tj}=__XenTs_performanceProfiles;

/* TS-MOD-10: Shared Sound Catalog, surface filters & option builders live in src/ts/runtime/sharedSoundCatalog.ts. */
const __xenSharedSoundCatalog = __XenTs_sharedSoundCatalog.createSharedSoundCatalog({
  wavePresets: bS,
  particlePresets: gS,
  dronePresets: dg,
  residentOptions: hg,
  formatSampleMeta: Xp,
});
let {
  groups: jee,
  syntheticSounds: Lj,
  allSounds: Bj,
  byId: Qee,
  lookupSoundById: LF,
  supportsSurface: $ee,
  filterSoundsForSurface: Xee,
  listFullSoundsForSurface: Dj,
  appendOriginLabel: K5,
  buildWaveStarterOptions: Nj,
  buildParticleOptions: _j,
} = __xenSharedSoundCatalog;
const {
  WAVE_STARTER_CATALOG_META: u2,
  PARTICLE_CATALOG_META: d2,
  DRONE_CATALOG_META: m2,
  appendOriginLabel: Oj,
} = __XenTs_sharedSoundCatalog;
const ete = Nj();
new Set(ete.map(e => e.value));
const rte = _j();
new Set(rte.map(e => e.value));

/* TS-MOD-07: Runtime traffic ring buffer, burst recorder transitions & resident gain helpers live in src/ts/runtime/telemetryRing.ts. */
let {createBurstRecorderState:zP,classifyStableLaneHealth:ate,createRuntimeTrafficSnapshot:BF,patchRootFollowTraffic:ute,patchWaveOvertoneArpTraffic:zy,pushRuntimeTrafficEvent:Fn,startBurstRecorder:dte,stopBurstRecorder:mte,clearBurstRecorder:pte,RESIDENT_DEFAULT_VOLUME:fte,isOscillatorBallResidentCoupled:yte,computeResidentHitGain:jP}=__XenTs_telemetryRing;
function hte() {
  const [e, t] = P.useState(() => zP());
  const n = P.useRef(zP());
  const r = P.useRef(BF());
  const [a, o] = P.useState('');
  const i = 'core-runtime-minimal';
  const s = { recorderRef: n, trafficRef: r };
  const l = { setRecorder: t };
  return {
    audioBurstRecorder: e,
    audioPairTherapistStatus: a,
    setAudioPairTherapistStatus: o,
    recorderRef: n,
    trafficRef: r,
    activeStressScenarioId: i,
    setActiveStressScenarioId: () => {},
    appendSnapshot: () => {},
    recordMarker: () => {},
    start: () => dte(s, l),
    stop: () => mte(s, l),
    clear: () => pte(s, l),
    exportLog: () => {},
  };
}

/* TS-MOD-04: Pitch blend, transient voice admission controller & 160-ms rate gate live in src/ts/runtime/voiceAdmission.ts. */
let {DEFAULT_PITCH_BLEND_WEIGHTS:$5,blendFreqLog:DF,resolveHybridFieldFreq:jj,acquireVoiceLease:NF,PERFORMANCE_TRACK_KINDS:Gj,DEFAULT_VOICE_ADMISSION_CONFIG:wte,DEFAULT_VOICE_MIN_OCCUPANCY_OVERRIDE:Rte,createRate160State:kte,resetRate160State:Pte,evaluateRate160Gate:Ete}=__XenTs_voiceAdmission;
let Mte = (e = {}) => __XenTs_voiceAdmission.createVoiceAdmissionController(e, (k, v) => fr(k, v));

/* PackageActionRow & WorkspacePackageImportModeDialog
   (reference: origin/reference/ts-400.2:src/components/systemMemory/PackageActionRow.tsx) */
const Fte = !1;
const Tte = 'fixed left-[-10000px] top-0 h-px w-px opacity-0';
function Lte(e) {
  return e ? (e.click(), !0) : !1;
}
function p2(...e) {
  return e.filter(Boolean).join(' ');
}
function Hj({ open: e, onClose: t, onChoose: n }) {
  P.useEffect(() => {
    if (!e) return;
    const r = a => { a.key === 'Escape' && t(); };
    window.addEventListener('keydown', r);
    return () => window.removeEventListener('keydown', r);
  }, [e, t]);
  if (!e) return null;
  const r = u.jsx('div', {
    role: 'presentation',
    className: 'fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-sm',
    onMouseDown: a => { a.target === a.currentTarget && t(); },
    children: u.jsxs('div', {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Load Workspace Package as Working Copy',
      className: 'w-full max-w-xl rounded-2xl border border-amber-700/50 bg-neutral-950 p-4 text-xs text-neutral-300 shadow-2xl shadow-black/60',
      children: [
        u.jsxs('div', {
          className: 'flex items-start justify-between gap-3',
          children: [
            u.jsxs('div', {
              children: [
                u.jsx('div', { className: 'uppercase tracking-[0.18em] text-amber-300/90', children: 'Load Working Copy' }),
                u.jsx('div', { className: 'mt-1 text-sm font-semibold text-neutral-100', children: 'How should the workspace package be integrated?' }),
              ],
            }),
            u.jsx('button', {
              type: 'button',
              onClick: t,
              className: 'rounded border border-neutral-700 px-2 py-1 text-neutral-300 hover:bg-neutral-900',
              'aria-label': 'Close Dialog',
              children: 'Close',
            }),
          ],
        }),
        u.jsxs('div', {
          className: 'mt-4 grid gap-2 sm:grid-cols-3',
          children: [
            u.jsxs('button', {
              type: 'button',
              onClick: () => n('replace'),
              className: 'rounded-xl border border-rose-700/70 bg-rose-950/15 p-3 text-left text-rose-100 hover:bg-rose-950/30',
              children: [
                u.jsx('div', { className: 'font-semibold', children: 'Ersetzend' }),
                u.jsx('div', { className: 'mt-1 text-[11px] leading-relaxed text-rose-100/70', children: 'The existing working copy (or selected package categories) will be replaced.' }),
              ],
            }),
            u.jsxs('button', {
              type: 'button',
              onClick: () => n('merge'),
              className: 'rounded-xl border border-cyan-700/70 bg-cyan-950/15 p-3 text-left text-cyan-100 hover:bg-cyan-950/30',
              children: [
                u.jsx('div', { className: 'font-semibold', children: 'Additive' }),
                u.jsx('div', { className: 'mt-1 text-[11px] leading-relaxed text-cyan-100/70', children: 'New package contents will be added without deleting or overwriting existing items.' }),
              ],
            }),
            u.jsxs('button', {
              type: 'button',
              onClick: () => n('differential'),
              className: 'rounded-xl border border-amber-600/80 bg-amber-950/20 p-3 text-left text-amber-100 hover:bg-amber-950/35',
              children: [
                u.jsx('div', { className: 'font-semibold', children: 'Differential' }),
                u.jsx('div', { className: 'mt-1 text-[11px] leading-relaxed text-amber-100/72', children: 'Matching IDs and names will be updated; new items will be added.' }),
              ],
            }),
          ],
        }),
        u.jsx('div', {
          className: 'mt-3 text-[11px] leading-relaxed text-neutral-500',
          children: 'All three modes work for selective and complete .xenpack archives as well as JSON packages.',
        }),
      ],
    }),
  });
  return typeof document !== 'undefined' && typeof ao?.createPortal === 'function'
    ? ao.createPortal(r, document.body)
    : r;
}

function Vj({
  exportLabel: e,
  replaceLabel: t = 'Load Package as Working Copy',
  compact: n = !1,
  title: r,
  description: a,
  onExport: o,
  onImport: i,
  hasWorkspacePackageContent: s = !0,
  className: l,
}) {
  const c = n ? 'flex max-w-full flex-wrap justify-end gap-1.5' : 'mt-2 flex flex-wrap gap-2';
  const d = n ? 'rounded border px-2 py-1 text-[9px] uppercase tracking-[0.14em]' : 'rounded border px-3 py-2';
  const [p, f] = P.useState(!1);
  P.useEffect(() => {
    if (!p) return;
    const x = A => { A.key === 'Escape' && f(!1); };
    window.addEventListener('keydown', x);
    return () => window.removeEventListener('keydown', x);
  }, [p]);
  const b = x => { f(!1); i(x); };
  const g = () => {
    if (!s) {
      i('replace');
      return;
    }
    f(!0);
  };
  const y = u.jsxs(u.Fragment, {
    children: [
      u.jsxs('div', {
        className: p2(c, l),
        children: [
          u.jsx('button', {
            type: 'button',
            onClick: o,
            className: p2(d, 'border-cyan-700/70 text-cyan-100 hover:bg-cyan-950/30'),
            children: e,
          }),
          u.jsx('button', {
            type: 'button',
            onClick: g,
            className: p2(d, 'border-amber-700/70 text-amber-100 hover:bg-amber-950/30'),
            title: s
              ? 'Opens the choice for replace, additive, or differential/combine import.'
              : 'No local working copy detected: opens the package file picker directly.',
            children: t,
          }),
        ],
      }),
      u.jsx(Hj, { open: p, onClose: () => f(!1), onChoose: b }),
    ],
  });
  return !r && !a
    ? y
    : u.jsxs('div', {
        className: 'rounded border border-neutral-800 bg-neutral-950/40 p-2 text-[11px] text-neutral-400',
        children: [
          r ? u.jsx('div', { className: 'uppercase tracking-[0.16em] text-neutral-500', children: r }) : null,
          a ? u.jsx('div', { className: 'mt-1 text-neutral-500', children: a }) : null,
          y,
        ],
      });
}

/* TS-MOD-05: Workspace package envelope, FNV-1a hash, Base64 codec & download helpers live in src/ts/runtime/workspacePackageCodec.ts. */
let {findPackageSectionPayload:Bte,createPackageId:wS,hashStringFnv1a:al,isRecordObject:vt,stringifyPrettyJson:Dte,validateWorkspacePackageEnvelope:Wj,encodeArrayBufferToBase64Chunks:OF,encodeArrayBufferToBase64:Sw,decodeBase64ToBlob:qj,formatPackageFilenameFromMeta:Ote,createJsonBlobDownload:Uj,revokeDownloadUrl:Ox,triggerJsonDownload:zte,WORKSPACE_PACKAGE_DEFAULT_TITLE:GP}=__XenTs_workspacePackageCodec;

/* Vite modulepreload helper (legacy bundle boundary) */
const jte = (function () {
  const t = typeof document < 'u' && document.createElement('link').relList;
  return t && t.supports && t.supports('modulepreload') ? 'modulepreload' : 'preload';
})();
const Gte = function (e, t) {
  return new URL(e, t).href;
};
const t4 = {};
const yy = function (t, n, r) {
  let a = Promise.resolve();
  if (n && n.length > 0) {
    const c = d =>
      Promise.all(
        d.map(p =>
          Promise.resolve(p).then(
            f => ({ status: 'fulfilled', value: f }),
            f => ({ status: 'rejected', reason: f }),
          ),
        ),
      );
    const i = document.getElementsByTagName('link');
    const s = document.querySelector('meta[property=csp-nonce]');
    const l = s?.nonce || s?.getAttribute('nonce');
    a = c(
      n.map(d => {
        d = Gte(d, r);
        if (d in t4) return;
        t4[d] = !0;
        const p = d.endsWith('.css');
        const f = p ? '[rel="stylesheet"]' : '';
        if (r) {
          for (let g = i.length - 1; g >= 0; g--) {
            const y = i[g];
            if (y.href === d && (!p || y.rel === 'stylesheet')) return;
          }
        } else if (document.querySelector(`link[href="${d}"]${f}`)) return;
        const b = document.createElement('link');
        b.rel = p ? 'stylesheet' : jte;
        if (!p) b.as = 'script';
        b.crossOrigin = '';
        b.href = d;
        if (l) b.setAttribute('nonce', l);
        document.head.appendChild(b);
        if (p) {
          return new Promise((g, y) => {
            b.addEventListener('load', g);
            b.addEventListener('error', () => y(new Error(`Unable to preload CSS for ${d}`)));
          });
        }
      }),
    );
  }
  function o(i) {
    const s = new Event('vite:preloadError', { cancelable: !0 });
    s.payload = i;
    window.dispatchEvent(s);
    if (!s.defaultPrevented) throw i;
  }
  return a.then(i => {
    for (const s of i || []) s.status === 'rejected' && o(s.reason);
    return t().catch(o);
  });
};