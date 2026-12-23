'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const src02d = fs.readFileSync('src/rooms/02d_lab_workspace_and_hearing.js', 'utf8');
const src02f = fs.readFileSync('src/rooms/02f_lab_synthetic_forge_room.js', 'utf8');
const srcP32 = fs.readFileSync('src/rooms/00_empty_audio_p32.js', 'utf8');
const srcAlign = fs.readFileSync('src/forge/editor/09_workflow_controls.js', 'utf8');
const css028 = fs.readFileSync('styles/areas/028_inline-028.css', 'utf8');

test('Synth Lab collapse button uses explanatory right arrow → when expanded and ← when collapsed', () => {
  assert.match(
    src02d,
    /"aria-label":"Collapse Synth Lab",title:"Collapse Synth Lab","aria-expanded":!0[\s\S]{0,260}?children:"→"/,
    'expanded Collapse Synth Lab button must show → with preserved aria-label and title'
  );
  assert.match(
    src02d,
    /"aria-label":"Expand Synth Lab",title:"Expand Synth Lab","aria-expanded":!1[\s\S]{0,260}?children:"←"/,
    'collapsed Expand Synth Lab button must keep symmetric ←'
  );
});

test('Forge draw header renders symmetric swap button immediately left of PLAY with tooltip and aria-pressed', () => {
  assert.match(
    src02f,
    /className:\s*"xen-forge-draw-lead flex items-center gap-2"[\s\S]{0,1200}?"data-forge-layout-swap":\s*"true"[\s\S]{0,3200}?u\.jsx\(__ForgeHeaderPlay,\s*\{\}\)/,
    'swap button must live immediately left of __ForgeHeaderPlay inside .xen-forge-draw-lead'
  );
  assert.match(src02f, /"aria-pressed":\s*__forgeWaveFirst/);
  assert.match(src02f, /title:\s*__forgeWaveFirst\s*\?\s*"Restore layout · Spectral Forge on top, Wave Editor below"\s*:\s*"Swap layout · Wave Editor on top, Spectral Forge below above the action rack"/);
  assert.match(src02f, /"aria-label":\s*__forgeWaveFirst\s*\?\s*"Restore Spectral Forge above Wave Editor"\s*:\s*"Swap Wave Editor above Spectral Forge"/);
});

test('waveFirst layout swap state persists via __xenLoadForgeViewPrefs / __xenSaveForgeViewPrefs', () => {
  assert.match(src02f, /__xenLoadForgeViewPrefs\(\)\.waveFirst/);
  assert.match(src02f, /__xenSaveForgeViewPrefs\(\{\s*waveFirst:\s*next\s*\}\)/);
  assert.match(src02f, /new CustomEvent\("xensonar:forge-layout-swap",\s*\{\s*detail:\s*\{\s*waveFirst:\s*__forgeWaveFirst\s*\}\s*\}\)/);
});

test('swapped order moves Wave Editor above Spectral Forge and portals shared action rack below Spectral Forge', () => {
  assert.match(src02f, /"data-forge-wave-first":\s*__forgeWaveFirst\s*\?\s*"true"\s*:\s*"false"/);
  assert.match(src02f, /"data-forge-wave-first":\s*t === "forge3" && __forgeWaveFirst \? "true" : "false"/);
  assert.match(src02f, /id:\s*"spectralforge-station-draw"[\s\S]{0,120}?style:\s*\{\s*order:\s*__forgeWaveFirst\s*\?\s*2\s*:\s*1\s*\}/);
  assert.match(src02f, /id:\s*"spectralforge-station-material"[\s\S]{0,120}?style:\s*\{\s*order:\s*__forgeWaveFirst\s*\?\s*1\s*:\s*2\s*\}/);
  assert.match(src02f, /"data-forge-swapped-action-rack":\s*"true"[\s\S]{0,120}?style:\s*\{\s*order:\s*3\s*\}/);
  assert.match(src02f, /"data-forge-advanced":\s*"v1"[\s\S]{0,80}?style:\s*\{\s*order:\s*4\s*\}/);
  assert.match(src02f, /controlsPortalTarget:\s*t === "forge3" && __forgeWaveFirst \? __swappedRackHost : null/);
  assert.match(src02d, /controlsPortalTarget=null,waveFirst=false/);
  assert.match(src02d, /controlsPortalTarget\?ao\.createPortal\(__forgeSharedControls,controlsPortalTarget\):__forgeSharedControls/);
  assert.match(src02d, /__XenForgeNoAudioP32,\{onImport:rt,[^}]*controls:__forgeSharedControls,controlsPortalTarget,waveFirst\}/);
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
