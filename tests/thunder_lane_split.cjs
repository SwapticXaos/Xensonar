'use strict';
// ROOM5-07: Thunder Mode is switchable per input. thunderModeEnabled = Enter / Wave Starter (as before), thunderKeyboardEnabled = Keyboard;
// a state without thunderKeyboardEnabled (every saved state so far) behaves exactly as before: the keyboard follows thunderModeEnabled.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'..','dist','XenSonar_Standalone.html'),'utf8');
const i=html.indexOf('function __xenThunderLane('),j=html.indexOf('\n}',i);
assert(i>=0&&j>i,'helper present');
const ctx=vm.createContext({});
const f=vm.runInContext(html.slice(i,j+2)+';__xenThunderLane',ctx);
for(const lane of['wellenstart','klaviatur']){assert.equal(f({},lane),true,'default on');assert.equal(f(undefined,lane),true,'no params: on')}
assert.equal(f({thunderModeEnabled:false},'wellenstart'),false);assert.equal(f({thunderModeEnabled:false},'klaviatur'),false,'old state: keyboard follows');
assert.equal(f({thunderModeEnabled:true},'klaviatur'),true);
assert.equal(f({thunderModeEnabled:true,thunderKeyboardEnabled:false},'wellenstart'),true,'Enter stays on');assert.equal(f({thunderModeEnabled:true,thunderKeyboardEnabled:false},'klaviatur'),false,'keyboard off alone');
assert.equal(f({thunderModeEnabled:false,thunderKeyboardEnabled:true},'wellenstart'),false,'Enter off alone');assert.equal(f({thunderModeEnabled:false,thunderKeyboardEnabled:true},'klaviatur'),true,'keyboard on alone');
// wiring: the keyboard key path and the Enter path ask for their own lane; the scheduler stays on while either lane is on
assert(/thunder\s*=\s*\w+\s*&&\s*__xenThunderLane\(\s*\w+\s*,\s*"klaviatur"\s*\)\s*[,;]\s*(?:const\s+)?hpp\s*=\s*thunder\s*\?/.test(html),'keyboard path uses the keyboard lane');
assert(/holdSlotGain:\s*thunder\s*\?/.test(html),'pattern levels only count while Thunder is on');
assert(/L\s*=\s*\(\s*T\s*,\s*_\s*\)\s*=>\s*\{\s*if\s*\(\s*!thunderOn\(\s*"wellenstart"\s*\)\s*\)/.test(html)&&/B\s*=\s*\(\s*T\s*,\s*_\s*\)\s*=>\s*\{\s*if\s*\(\s*!thunderOn\(\s*"klaviatur"\s*\)\s*\)/.test(html),'Enter / keyboard hold handlers use their own lane');
assert(/thunderModeEnabled:\s*__xenThunderLane\(\s*et\s*,\s*"wellenstart"\s*\)\s*\|\|\s*__xenThunderLane\(\s*et\s*,\s*"klaviatur"\s*\)/.test(html),'scheduler flag = either lane on');
// With no registry, the saved switches still gate the two lanes independently.
assert.equal(f({thunderModeEnabled:false,thunderKeyboardEnabled:true,waveStarterHoldSoundPreset:'psylab:x'},'wellenstart'),false);
console.log('PASS ROOM5-07 thunder lane split');
