'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const lab=require('./helpers/load_section.cjs').readLabRoom();
const idle=fs.readFileSync('src/rooms/00_empty_audio_p32.js','utf8');
const rack=fs.readFileSync('src/rooms/00_forge_rack_presentation.js','utf8');
const css=fs.readFileSync('styles/areas/040_xen-p9-m9-cockpit-canonical.css','utf8');
assert.match(lab,/const\s+__forgeSharedControls\s*=\s*u\.jsxs\(/,'single shared live rack and NAME render tree must exist');
assert.match(lab,/controls:\s*__forgeSharedControls/,'first-contact must receive SAME React controls tree');
assert.match(lab,/controlsPortalTarget\s*\?\s*ao\.createPortal\(__forgeSharedControls,\s*controlsPortalTarget\)\s*:\s*__forgeSharedControls\s*\]\s*\}\s*\)\s*:\s*u\.jsx\(__XenForgeNoAudioP32/, 'loaded view must render same controls tree');
assert.match(idle,/function __XenForgeNoAudioP32\(\{onImport,disabled=false,controls(?:,controlsPortalTarget=null,waveFirst=false)?\}\)/,'idle stage receives controls from active owner');
assert.match(idle,/controls\);/,'idle stage renders supplied controls');
assert.doesNotMatch(idle,/__ForgeRackInactivePreview|xen-p33-name-dummy|xen-forge-name-word|xen-forge-quick-field/,'idle stage must not recreate NAME and rack markup');
assert.doesNotMatch(rack,/__ForgeRackInactivePreview|xen-p33-inactive-tile/,'no second independent button representation');
assert.doesNotMatch(css,/\.xen-p33-name-dummy|\.xen-p33-inactive-tile/,'no abandoned dummy geometry overrides');
/* NOAUDIO-NAV-01: not the whole rack but every control except UP / UPPER (they only scroll) is made inert, also controls added later (MutationObserver) */
assert.match(idle,/el\.inert=true/,'idle rack controls must be inert even if new actions are added');
assert.match(idle,/MutationObserver/,'controls added later are made inert too');
assert.match(idle,/xen-forge-upper-triangle,\.xen-forge-up-triangle/,'only the scroll helpers UP / UPPER stay active');
assert.match(lab,/disabled:\s*!E\s*\|\|\s*T\s*\|\|\s*__micBusy/,'carrier cannot activate without source');
assert.match(lab,/disabled:\s*!E\s*\|\|\s*!F\s*\|\|\s*T/,'export action cannot activate without source');
assert.match(lab,/value:\s*oe,\s*onChange:\s*\(?qe\)?\s*=>\s*ue\(qe\.target\.value\),\s*disabled:\s*!E/,'shared input is disabled in no-audio mode');
console.log('PASS: R14 one owner for both states; no separate dummy layout, no active idle controls');

// Render the real first-contact component with a React-compatible lightweight
// element factory. The SAME caller-owned object must be present exactly once.
const vm=require('node:vm');
const P={createElement:(type,props,...children)=>({type,props:props||{},children}),useRef:()=>({current:null}),useState:x=>[x,()=>{}],useEffect:()=>{}};
const ctx=vm.createContext({P,Float32Array});
vm.runInContext(idle,ctx);
const controls=P.createElement('section',{'data-identity':'real-forge-rack'},'one shared rack and name band');
const tree=vm.runInContext('__XenForgeNoAudioP32({onImport:()=>{},disabled:true,controls:__testControls})',vm.createContext({...ctx,P,__testControls:controls}));
const seen=[];
function traverse(node){if(!node||typeof node!=='object')return;if(node===controls)seen.push(node);
 for(const child of node.children||[])Array.isArray(child)?child.forEach(traverse):traverse(child);
}
traverse(tree);
assert.equal(seen.length,1,'idle stage includes exactly one copy of caller-owned actual rack');
const inertRack=tree.children.find(x=>x&&x.props&&x.props['data-p33-inactive-rack']);
/* NOAUDIO-NAV-01: the wrapper itself is no longer inert (UP / UPPER must work); the controls inside are made inert one by one in an effect, verified in the browser by tests/e2e/forge_noaudio_nav.cjs */
assert(inertRack&&inertRack.props.inert===undefined&&inertRack.props.ref,'the shared rack wrapper carries a ref for the per-control inert pass, not a blanket inert');
assert.strictEqual(inertRack.children[0],controls,'not a recreated/dummy rack tree');
console.log('PASS R14 actual first-contact component renders the identical controls instance once');
