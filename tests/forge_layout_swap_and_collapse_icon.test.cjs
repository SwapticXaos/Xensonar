'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const src02d = fs.readFileSync('src/rooms/02d_lab_workspace_and_hearing.js', 'utf8');
const src02d2 = fs.readFileSync('src/rooms/02d2_lab_hearing_and_donor_ui.js', 'utf8');
const src02f = fs.readFileSync('src/rooms/02f_lab_synthetic_forge_room.js', 'utf8');
const srcP32 = fs.readFileSync('src/rooms/00_empty_audio_p32.js', 'utf8');
const srcAlign = fs.readFileSync('src/forge/editor/09_workflow_controls.js', 'utf8');
const css028 = fs.readFileSync('styles/areas/028_inline-028.css', 'utf8');

test('Synth Lab collapse button reuses Quickrack collapse arrow (> / <) with visible styling', () => {
  assert.match(
    src02d2,
    /"aria-label":\s*"Collapse Synth Lab",\s*title:\s*"Collapse Synth Lab",\s*"aria-expanded":\s*!0,\s*className:\s*"xen-forge-lab-collapse-trigger",[\s\S]{0,160}?__xenQuickCollapseArrow\(!1\)\s*:\s*">"/,
    'expanded Collapse Synth Lab button must use .xen-forge-lab-collapse-trigger and __xenQuickCollapseArrow(!1) (>)'
  );
  assert.match(
    src02d2,
    /"aria-label":\s*"Expand Synth Lab",\s*title:\s*"Expand Synth Lab",\s*"aria-expanded":\s*!1,\s*className:\s*"xen-forge-lab-collapse-trigger is-collapsed",[\s\S]{0,160}?__xenQuickCollapseArrow\(!0\)\s*:\s*"<"/,
    'collapsed Expand Synth Lab button must use .xen-forge-lab-collapse-trigger.is-collapsed and __xenQuickCollapseArrow(!0) (<)'
  );
  assert.match(css028, /\.xen-forge-lab-collapse-trigger\{[^}]*color:#f191ff[^}]*font:700 21px\/1/);
  assert.match(css028, /\.xen-forge-lab-collapse-trigger\.is-collapsed\{/);
});

test('Forge draw header renders symmetric swap button immediately left of PLAY with tooltip and aria-pressed', () => {
  assert.match(
    src02f,
    /className:\s*"xen-forge-draw-lead flex items-center gap-2"[\s\S]{0,1200}?"data-forge-layout-swap":\s*"true"[\s\S]{0,3200}?u\.jsx\(__ForgeHeaderPlay,\s*\{\}\)/,
    'swap button must live immediately left of __ForgeHeaderPlay inside .xen-forge-draw-lead'
  );
  assert.match(src02f, /"aria-pressed":\s*__forgeWaveFirst/);
  const swapMatch = src02f.match(/"data-forge-layout-swap":\s*"true"[\s\S]{0,600}?onClick:/);
  assert.ok(swapMatch, 'swap button props block must exist');
  assert.doesNotMatch(swapMatch[0], /Wave Editor/i, 'swap button aria-label/title must not hijack getByRole("button",{name:"Wave Editor"}).first()');
  assert.match(src02f, /title:\s*__forgeWaveFirst\s*\?\s*"Restore layout · Spectral Forge on top, Audio Intake below"\s*:\s*"Swap layout · Move Audio Intake to top, Spectral Forge below above the action rack"/);
  assert.match(src02f, /"aria-label":\s*__forgeWaveFirst\s*\?\s*"Restore Spectral Forge above Audio Intake"\s*:\s*"Swap Audio Intake above Spectral Forge"/);
});

test('waveFirst layout swap state persists via __xenLoadForgeViewPrefs / __xenSaveForgeViewPrefs', () => {
  assert.match(src02f, /__xenLoadForgeViewPrefs\(\)\.waveFirst/);
  assert.match(src02f, /__xenSaveForgeViewPrefs\(\{\s*waveFirst:\s*next\s*\}\)/);
  assert.match(src02f, /new CustomEvent\("xensonar:forge-layout-swap",\s*\{\s*detail:\s*\{\s*waveFirst:\s*__forgeWaveFirst\s*\}\s*\}\)/);
});

test('swapped order moves Wave Editor above Spectral Forge and portals Donor Library and action rack below Spectral Forge', () => {
  assert.match(src02f, /"data-forge-wave-first":\s*__forgeWaveFirst\s*\?\s*"true"\s*:\s*"false"/);
  assert.match(src02f, /"data-forge-wave-first":\s*t === "forge3" && __forgeWaveFirst \? "true" : "false"/);
  assert.match(src02f, /id:\s*"spectralforge-station-draw"[\s\S]{0,120}?style:\s*\{\s*order:\s*__forgeWaveFirst\s*\?\s*2\s*:\s*1\s*\}/);
  assert.match(src02f, /id:\s*"spectralforge-station-material"[\s\S]{0,120}?style:\s*\{\s*order:\s*__forgeWaveFirst\s*\?\s*1\s*:\s*2\s*\}/);
  assert.match(src02f, /"data-forge-swapped-donor-host":\s*"true"[\s\S]{0,120}?style:\s*\{\s*order:\s*3\s*\}/);
  assert.match(src02f, /"data-forge-swapped-action-rack":\s*"true"[\s\S]{0,120}?style:\s*\{\s*order:\s*4\s*\}/);
  assert.match(src02f, /"data-forge-advanced":\s*"v1"[\s\S]{0,80}?style:\s*\{\s*order:\s*5\s*\}/);
  assert.match(src02f, /controlsPortalTarget:\s*t === "forge3" && __forgeWaveFirst \? __swappedRackHost : null/);
  assert.match(src02f, /donorLibraryPortalTarget:\s*t === "forge3" && __forgeWaveFirst \? __swappedDonorHost : null/);
  assert.match(src02d, /controlsPortalTarget\s*=\s*null,\s*donorLibraryPortalTarget\s*=\s*null,\s*waveFirst\s*=\s*false/);
  assert.match(src02d, /donorLibraryPortalTarget\s*&&\s*__donorLibraryNode\s*\?\s*ao\.createPortal\(__donorLibraryNode,\s*donorLibraryPortalTarget\)\s*:\s*__donorLibraryNode/);
  assert.match(src02d, /controlsPortalTarget\s*\?\s*ao\.createPortal\(__forgeSharedControls,\s*controlsPortalTarget\)\s*:\s*__forgeSharedControls/);
  assert.match(src02d, /__XenForgeNoAudioP32,\s*\{\s*onImport:\s*rt,[\s\S]{0,120}?controls:\s*__forgeSharedControls,\s*controlsPortalTarget,\s*waveFirst\s*\}/);
});

test('CSS flips vertical Import Audio button triangle upward when waveFirst is active and re-aligns on swap', () => {
  assert.match(
    css028,
    /\[data-forge-wave-first="true"\]\s*\.f31-play-rack\s*\.xen-vertical-import-audio\{flex-direction:column-reverse;padding:4px 2px 6px;\}/
  );
  assert.match(
    css028,
    /\[data-forge-wave-first="true"\]\s*\.f31-play-rack\s*\.xen-vertical-import-arrow\{transform:scaleY\(-1\);\}/
  );
  assert.match(srcAlign, /window\.addEventListener\('xensonar:forge-layout-swap',queue\)/);
  assert.match(srcAlign, /window\.removeEventListener\('xensonar:forge-layout-swap',queue\)/);
});

test('__XenForgeNoAudioP32 supports portal target, flips helper copy, and suppresses connector when swapped', () => {
  assert.match(srcP32, /if\(!inView\(a\)\|\|!inView\(b\)\|\|a\.top>b\.bottom\)\{setConnect\(null\);return;\}/);
  assert.match(srcP32, /waveFirst\?'No audio imported · select IMPORT AUDIO below':'No audio imported · select IMPORT AUDIO above'/);
  assert.match(srcP32, /window\.addEventListener\('xensonar:forge-layout-swap',schedule\)/);
  assert.match(srcP32, /window\.removeEventListener\('xensonar:forge-layout-swap',schedule\)/);

  const portalCalls = [];
  const P = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useRef: () => ({ current: null }),
    useState: x => [x, () => {}],
    useEffect: () => {},
  };
  const ao = {
    createPortal: (node, target) => {
      portalCalls.push({ node, target });
      return { __portal: true, node, target };
    },
  };
  const ctx = vm.createContext({ P, ao, Float32Array });
  vm.runInContext(srcP32, ctx);

  const controls = P.createElement('section', { id: 'rack' }, 'shared rack');
  const host = { id: 'swapped-host' };
  const tree = vm.runInContext(
    '__XenForgeNoAudioP32({onImport:()=>{},disabled:true,controls:__c,controlsPortalTarget:__h,waveFirst:true})',
    vm.createContext({ ...ctx, __c: controls, __h: host })
  );

  const textDump = JSON.stringify(tree);
  assert.match(textDump, /IMPORT AUDIO below/);
  assert.equal(portalCalls.length, 1, 'inactiveRack must be portaled when controlsPortalTarget is set');
  assert.strictEqual(portalCalls[0].target, host);
  assert.strictEqual(portalCalls[0].node.props['data-p33-inactive-rack'], 'true');
  assert.strictEqual(portalCalls[0].node.children[0], controls);
});
