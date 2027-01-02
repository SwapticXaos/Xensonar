const tF="xensonar:open-grid-workbench-for-melodic-loop",nF="xensonar:apply-grid-tuning-to-melodic-loop";
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const bQe=[{id:"patternA",label:"Pattern A"},{id:"patternB",label:"Pattern B"},{id:"patternC",label:"Pattern C"}];
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */


/* xen-lazy:canonical */
/** @returns {Xen.DrumGrid} */ function WR(/** @type {string} */ e,/** @type {number} */ t,/** @type {number} */ n,/** @type {number[]} */ r){const a=Math.max(1,Math.round(t||1)),o=No(n||16),i=sl(r,o),s=IL({pattern:e,bars:a,segmentsPerBar:o,segmentMarkers:i});return iR(e,s,!1)}
/* xen-lazy:canonical */
function MQe(/** @type {Xen.DrumGrid} */ e,/** @type {Xen.DrumGrid} */ t,/** @type {string} */ n,r,/** @type {number} */ a){const o=im(e.useCustom?e:t);o.useCustom=!0,o.presetSource=n;const i=sl(o.segmentMarkers,o.segmentsPerBar);return i[r]=a,o.segmentMarkers=sl(i,o.segmentsPerBar),o}
/* xen-lazy:canonical */
function RQe(/** @type {Xen.DrumGrid} */ e,/** @type {Xen.DrumGrid} */ t,/** @type {string} */ n,/** @type {number} */ r,/** @type {number} */ a){const o=e.useCustom?e:t,i=wg(o,r,a,_S(a));return e.useCustom?{...i,useCustom:!0,presetSource:e.presetSource||n}:WR(n,r,a,i.segmentMarkers)}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function IQe(/** @type {Xen.DrumGrid} */ e,/** @type {string | undefined} */ t){return{pattern:t||"broken_lilt",bars:e.bars,segmentsPerBar:e.segmentsPerBar,segmentMarkers:[...e.segmentMarkers],stepCount:e.stepCount,laneOrder:[...e.laneOrder],laneSteps:Object.fromEntries(e.laneOrder.map(n=>[n,[...e.laneSteps[n]??[]]])),stepPrograms:e.stepPrograms,sampleSlots:__f52NormalizeSampleSlots(e.sampleSlots),sourceKind:"static"}}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const Pz="xensonar:canonical-intake-commit",Iz="xensonar:canonical-intake-raw-send",Ez="xensonar:melodic-sample-from-raw-selection",Fz="xensonar:melodic-sample-from-blob",$Qe="xensonar:melodic-sample-request-result";
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const gy=new Map,pP=new Map;
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const ZUe=e=>{};
/* xen-lazy:canonical */
const tKe=Object.freeze(Object.defineProperty({__proto__:null,get CanonicalForgeRoom(){return __xenLoadDeferred("canonical").eKe}},Symbol.toStringTag,{value:"Module"}));

let __F33KeyStamp='',__F33KeyValue='';