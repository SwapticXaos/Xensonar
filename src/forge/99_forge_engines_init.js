/**
 * Spectral Forge — Engine Registry & Preset Hydration Bootstrap
 *
 * Part of js-010-main-bundle. Initializes Forge synthesis engine registries and
 * resiliently hydrates saved presets from localStorage.
 */

// P9/M3: materialize the hybrid offline Worker source only on first run.
function __F352WorkerScript() {
  return [
    "// F3-50. Pure offline donor module. Original PCM is the source of every grain.\n// The carrier controls timing, gain and voiced pitch; it never masks the source spectrum.\n\n/* F3-55: original PCM loop bodies, bounded seam repair and independent pitch transport.\n * Offline only. No synthetic layer is added; transformed frames come from the body.\n * FFT peaks keep their neighbourhood phases (Laroche/Dolson 1999). */\n\n\n\n\n\n\n\n\n/* F3.53: donor-conditioned structural planning. No oscillator or PCM is returned\n * by this module. Carrier run boundaries and target curves remain unchanged.\n * Historical inspirations: Bert (continuity), Antonia (event role), Cecilia\n * (within-event energy movement), HX (measured native register). L1 transfers.\n */\n\n\nconst Kc=1024;\nconst v3e=199.834572;\nconst a_=[.0533437,.1280363,.7784623,.5341669,.0620899,.1369675,.2177907,.1049711,.0172901,.0059834,.0045256,.0039858,.0036316,.0035388,.003048,.0029331,.0024074,.0025647,.0024391,.0020912,.0018565,.0022511,.0020288,.0018316,.0016913,.0015208,.0014905,.0014174,.0015873,.0016795,.0014376,.0012828,9072e-7,8462e-7,8299e-7,8723e-7,8148e-7,175e-6,0,0];\nconst Vk=[[650,1400,2600],[450,1900,2800],[300,2300,3e3],[450,900,2500],[300,700,2400]];\nconst xd=Math.PI*2;\n",
    A3e.toString() + "\n",
    "\n",
    x3e.toString() + "\n",
    "\n",
    M3e.toString() + "\n",
    "\n/* Combination DSP keeps donor PCM intact; only the synthetic stem is spectrally shaped. */\n/* Combination DSP keeps donor PCM intact; only the synthetic stem is spectrally shaped. */\n",
    "const __F352DSP=(" + __f347CeciliaDSPFactory.toString() + ")();\n",
    "\n\n/* Cecilia's proven vocal oscillator, driven directly by the common carrier plan.\n * No second peak tracker, chord inference, autonomous vibrato or attack envelope.\n */\n/* Cecilia's proven vocal oscillator, driven directly by the common carrier plan.\n * No second peak tracker, chord inference, autonomous vibrato or attack envelope.\n */\n",
    __f352RenderCecilia.toString() + "\n",
    "\n\n",
    "const __F352DSPOriginal=(" + __f347OriginalCeciliaDSPFactory.toString() + ")();\n",
    "\n",
    __f352RenderCeciliaOriginal.toString() + "\n",
    "\n\nconst __f352Cancelled=new Set();let __f352WorkerQueue=Promise.resolve();\nself.onmessage=event=>{const message=event.data;if(message.cancel!=null){__f352Cancelled.add(message.cancel);return;}\n __f352WorkerQueue=__f352WorkerQueue.catch(()=>{}).then(async()=>{const {id,stage,job,input}=message;\n  const options={isCancelled:()=>__f352Cancelled.has(id),onProgress:progress=>postMessage({id,progress})};\n  try{if(options.isCancelled())throw new DOMException('Offline calculation aborted.','AbortError');let value;\n   if(stage==='synthetic')value=await (job.recipe?.variantRevision==='original'?__f352RenderCeciliaOriginal:__f352RenderCecilia)(job,{material:input.material},options);\n   else if(stage==='combine'){\n    // Use the same mask semantics as the main carrier owner; no function crosses threads.\n    const bands=job.support.plan.bands;job.support.activeAt=(at,length)=>bands.some(b=>b.gainCurve[Math.round(at/Math.max(1,length-1)*(b.gainCurve.length-1))]>0);\n    value=await (job.recipe?.variantRevision==='original'?__f352DSPOriginal:__f352DSP).combine(job,input.donor,input.synthetic,options);\n   }else if(stage==='spectrum')value=await __F352DSP.spectrum(input.pcm,job.sampleRate,options);\n   else throw Error('Unknown offline worker stage.');\n   if(options.isCancelled())throw new DOMException('Offline calculation aborted.','AbortError');postMessage({id,value},value.pcm?.buffer?[value.pcm.buffer]:value.values?.buffer?[value.values.buffer]:[]);\n  }catch(e){postMessage({id,error:String(e.message??e),name:e.name});}finally{__f352Cancelled.delete(id);}\n });\n};\n"
  ].join("");
}

__F341Workbench.attach({
  beforeChange() {
    Vt.stop();
    xt.stop();
  },
  afterChange() {
    const s = pe.getState();
    pe.setState({ audioBufferDirty: true, renderVersion: s.renderVersion + 1 });
    xt.invalidateBuffer();
  },
  loadPresets() {
    try {
      const raw = localStorage.getItem("xensonar:donor-workbench:presets:v1");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  savePresets(items) {
    try {
      localStorage.setItem("xensonar:donor-workbench:presets:v1", JSON.stringify(items));
    } catch (e) {
      throw Error("Could not save preset: " + e.message);
    }
  }
});
let __F341LastSource = null;
Vt.subscribe(() => {
  const source = Vt.getSnapshot().source;
  if (source && source !== __F341LastSource) {
    __F341LastSource = source;
    __F341Workbench.sourceChanged(source);
  }
});

__ForgeF33.attachDonorDiagnostics({ runtime: Vt, store: pe, key: __F33CurrentKey });
__f333AttachTransitionGuard(pe);
__f333Persistence = __ForgeF33.attachExperimentStatePersistence({
  runtime: Vt,
  store: pe,
  prepareDonor: kE
});
// F447: mounted Forge canvas / explicit playback owns the subscriptions.
const __forgeF35Api = {
  version: "F3-56.29",
  baseVersion: "F3-56.27",
  klanggestalt: __F356Gestalt,
  klanggestaltWorker: __F356GestaltWorker,
  restoreExperiment: () => __f333Persistence?.restore(),
  planner: __F356Material,
  analysisCache: __F353AnalysisCache,
  hybrid: __F352Runtime,
  combination: __F352Session,
  legacy: { playDonor: __f352LegacyPlayDonor, exportDonor: __f352LegacyExportDonor },
  sourceGrains: __F350Donor,
  onsetEvidence: __F347OnsetEvidence,
  workbench: __F341Workbench,
  master: __F3564Master,
  saveExperiment: () => __f333Persistence?.saveNow(),
  ...__ForgeF33,
  analyze: KNe,
  prepareDonor: kE,
  runtime: Vt,
  store: pe,
  engine: xt,
  prepareCache: fU
};
Object.assign(__forgeF35Api, {
  version: "F3-56.40",
  dualDonor: __F35636DualDSP,
  articulation: __F35636Articulation
});
Object.assign(__forgeF35Api, {
  version: "F3-56.43",
  donorField: __F35641Field,
  comparisonRevision: 41
});
Object.assign(__forgeF35Api, {
  variants: {
    original: {
      gestalt: __F356GestaltOriginal,
      material: __F356MaterialOriginal,
      get dual() {
        return __F35636DualDSP.forPlan();
      }
    },
    revised: {
      gestalt: __F356Gestalt,
      material: __F356Material,
      get dual() {
        return __F35636DualDSP.forPlan();
      }
    }
  }
});
Object.defineProperty(globalThis, "__SpectralForgeF35", {
  value: __forgeF35Api,
  writable: true,
  configurable: true,
  enumerable: true
});
if (typeof __forgeWorkspaceVisible === "boolean" && __forgeWorkspaceVisible) __F352Runtime.attach();

Object.freeze({
  __F35640OfflineJob,
  __PureDieter,
  __F341PresetCatalog,
  __F341Workbench,
  __F356MaterialOriginal,
  __F356GestaltOriginal,
  __F356Material,
  __F356Gestalt,
  __ForgeF33,
  __XenStampFigureAudition,
  __F352Session,
  __F351Combination,
  __F352Runtime,
  __F353SourceIdentity,
  __F353AnalysisCache,
  __F35636DualDSP,
  __F35636DualWorker,
  __F35636DualStore,
  __F35638DonorBridge,
  __forgeMaterialToolsFactory,
  __forgeGestaltToolsFactory,
  __F35634Key,
  __F35634LegacyKey,
  __SpectralForgeF35: __forgeF35Api
});
