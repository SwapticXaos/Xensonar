
const __wave39MakeBodyProfile=e=>{switch(e){case"bell_tone":return En("wave-bell",{duration:.34,attack:.004,q:5.2,highpassHz:180,lowpassHz:5200,bodyGain:.9,voices:[{type:"sine",ratio:1,gain:.78},{type:"triangle",ratio:2.02,gain:.34,delay:.012}]});case"deep_sub":return En("wave-sub",{duration:.42,attack:.01,q:2.2,highpassHz:40,lowpassHz:1200,bodyGain:1.18,voices:[{type:"sine",ratio:.5,gain:1},{type:"triangle",ratio:.74,gain:.34,delay:.018}]});case"vibrato_glass":return En("wave-vibrato-glass",{duration:.3,attack:.006,q:4.8,highpassHz:220,lowpassHz:5600,noiseGain:.04,bodyGain:.92,voices:[{type:"triangle",ratio:1,gain:.7},{type:"sine",ratio:2.01,gain:.28,detuneCents:8,delay:.015}]});case"tape_halo":return En("wave-tape",{duration:.4,attack:.01,q:3.1,highpassHz:90,lowpassHz:2600,noiseGain:.08,bodyGain:.94,voices:[{type:"triangle",ratio:1,gain:.72},{type:"sine",ratio:1.5,gain:.24,delay:.03}]});case"membrane_thump":return En("wave-thump",{duration:.18,attack:.002,q:1.9,highpassHz:35,lowpassHz:900,noiseGain:.03,bodyGain:1.22,voices:[{type:"triangle",ratio:.5,gain:1},{type:"sine",ratio:1,gain:.32}]});case"reed_sigh":return En("wave-reed",{duration:.26,attack:.004,q:3.9,highpassHz:140,lowpassHz:2200,noiseGain:.11,bodyGain:1.04,voices:[{type:"square",ratio:1,gain:.6},{type:"triangle",ratio:1.48,gain:.24,delay:.015}]});case"spark_chime":return En("wave-spark",{duration:.16,attack:.002,q:6.2,highpassHz:280,lowpassHz:6400,noiseGain:.06,bodyGain:.82,voices:[{type:"sine",ratio:1,gain:.64},{type:"triangle",ratio:2.48,gain:.2},{type:"sine",ratio:3.72,gain:.14,delay:.01}]});case"kalimba_tine":return En("wave-kalimba-tine",{duration:.22,attack:.002,q:4.6,highpassHz:180,lowpassHz:3600,noiseGain:.02,bodyGain:.9,voices:[{type:"triangle",ratio:1,gain:.72},{type:"sine",ratio:2.02,gain:.2,delay:.012}]});case"gong_wash":return En("wave-gong-wash",{duration:.62,attack:.01,q:3.4,highpassHz:90,lowpassHz:3200,noiseGain:.08,bodyGain:1.02,voices:[{type:"sine",ratio:1,gain:.66},{type:"triangle",ratio:1.5,gain:.22,delay:.02},{type:"sine",ratio:2.48,gain:.14,delay:.06}]});case"chime_spray":return En("wave-chime-spray",{duration:.2,attack:.002,q:6.6,highpassHz:300,lowpassHz:6600,noiseGain:.05,bodyGain:.8,voices:[{type:"sine",ratio:1,gain:.58},{type:"triangle",ratio:2.62,gain:.18},{type:"sine",ratio:3.94,gain:.12,delay:.008}]});case"dust_pulse":return En("wave-dust-pulse",{duration:.14,attack:.0015,q:5,highpassHz:260,lowpassHz:5200,noiseGain:.1,bodyGain:.78,voices:[{type:"triangle",ratio:1,gain:.46},{type:"sine",ratio:2.2,gain:.14,delay:.004},{type:"sine",ratio:3.36,gain:.08,delay:.012}]});case"bowed_glass":return En("wave-bowed-glass",{duration:.44,attack:.014,q:4.6,highpassHz:160,lowpassHz:4200,noiseGain:.1,bodyGain:.96,voices:[{type:"triangle",ratio:1,gain:.68},{type:"sine",ratio:2.01,gain:.24,delay:.04}]});case"clean_pluck":return En("wave-clean-pluck",{duration:.14,attack:.002,q:2.8,highpassHz:120,lowpassHz:1800,bodyGain:.94,voices:[{type:"sawtooth",ratio:1,gain:.7}]});case"soft_pluck":return En("wave-soft-pluck",{duration:.18,attack:.003,q:2.6,highpassHz:90,lowpassHz:1600,bodyGain:1.02,voices:[{type:"triangle",ratio:1,gain:.66}]});case"glass_ping":default:return En("wave-glass",{duration:.22,attack:.003,q:4.8,highpassHz:180,lowpassHz:5e3,bodyGain:.88,voices:[{type:"triangle",ratio:1,gain:.74},{type:"sine",ratio:2.02,gain:.24,delay:.012}]})}};
function CH(e){const key=Object.prototype.hasOwnProperty.call(fL.presets,e)?e:"glass_ping";let p=__wave39BodyProfiles.get(key);if(!p){p=__wave39MakeBodyProfile(key);__wave39BodyProfiles.set(key,p)}return p}
const kH=(e,t=0)=>{const n=typeof t=="number"?{brightness:jr(t,0,1),attackHardness:jr(t,0,1)}:{brightness:jr(t.brightness,0,1),attackHardness:jr(t.attackHardness,0,1)},r=n.brightness,a=n.attackHardness;switch(e){case"marimba":return En("particle-marimba",{duration:.17+r*.06-a*.03,attack:.0015+(1-a)*.0012,q:2.4+a*1.8,highpassHz:110+a*60,lowpassHz:2100+r*1500,noiseGain:.01+a*.03,bodyGain:1.04,voices:[{type:"sine",ratio:1,gain:.8},{type:"sine",ratio:3.2+r*.6,gain:.18}]});case"fm_bell":return En("particle-fm-bell",{duration:.32+r*.1-a*.04,attack:.0018+(1-a)*.0018,q:4.2+a*2.2,highpassHz:170+a*80,lowpassHz:4200+r*1e3,bodyGain:.88,voices:[{type:"sine",ratio:1,gain:.72},{type:"triangle",ratio:1.38+r*.12,gain:.34},{type:"triangle",ratio:2.28+r*.55,gain:.14}]});case"steel_pan":return En("particle-pan",{duration:.25+r*.08-a*.04,attack:.0024+(1-a)*.0024,q:3.8+a*1.3,highpassHz:140+a*50,lowpassHz:3400+r*1200,bodyGain:.96,voices:[{type:"sine",ratio:1,gain:.78},{type:"sine",ratio:1.08+r*.12,gain:.28,delay:.02}]});case"crystal_bowl":return En("particle-bowl",{duration:.5+r*.24-a*.08,attack:.006+(1-a)*.006,q:5+a*1.2,highpassHz:70+a*40,lowpassHz:1500+r*420,bodyGain:.86,voices:[{type:"sine",ratio:1,gain:.76},{type:"sine",ratio:1.01+r*.02,gain:.22,delay:.08}]});case"velvet_bloom":return En("particle-velvet",{duration:.42+r*.16-a*.08,attack:.007+(1-a)*.007,q:2.8+a*1.2,highpassHz:80+a*40,lowpassHz:2100+r*900,noiseGain:.02+a*.03,bodyGain:.92,voices:[{type:"triangle",ratio:1,gain:.7},{type:"sine",ratio:1.46+r*.12,gain:.24,delay:.04}]});case"shimmer_pad":return En("particle-shimmer",{duration:.46+r*.2-a*.08,attack:.006+(1-a)*.006,q:4.1+a*1.3,highpassHz:110+a*50,lowpassHz:3200+r*1200,noiseGain:.03+a*.03,bodyGain:.86,voices:[{type:"sine",ratio:1,gain:.68},{type:"triangle",ratio:1.96+r*.14,gain:.24,delay:.06},{type:"sine",ratio:2.96+r*.16,gain:.12,delay:.11}]});case"dust_chime":return En("particle-dust-chime",{duration:.14+r*.09-a*.03,attack:.0012+(1-a)*.0012,q:5.6+a*1.8,highpassHz:260+a*120,lowpassHz:5e3+r*1800,noiseGain:.08+a*.06,bodyGain:.76,voices:[{type:"sine",ratio:1,gain:.56},{type:"triangle",ratio:2.56+r*.42,gain:.16},{type:"sine",ratio:3.84+r*.56,gain:.08,delay:.008}]});case"rubber_click":return En("particle-rubber",{duration:.08+r*.025-a*.02,attack:.001+(1-a)*9e-4,q:1.6+a*1.2,highpassHz:60+a*30,lowpassHz:1200+r*600,noiseGain:.02+a*.03,bodyGain:1.18,voices:[{type:"triangle",ratio:.84+r*.12,gain:.9}]});case"reed_pop":return En("particle-reed-pop",{duration:.11+r*.05-a*.03,attack:.0012+(1-a)*.0012,q:3.4+a*1.8,highpassHz:140+a*50,lowpassHz:1800+r*900,noiseGain:.06+a*.05,bodyGain:1.04,voices:[{type:"square",ratio:1,gain:.66},{type:"triangle",ratio:1.46+r*.16,gain:.18,delay:.01}]});case"granular_spark":return En("particle-granular",{duration:.12+r*.06-a*.03,attack:.001+(1-a)*.001,q:4.9+a*1.9,highpassHz:220+a*120,lowpassHz:3800+r*1400,noiseGain:.08+a*.08,bodyGain:.82,voices:[{type:"triangle",ratio:1,gain:.5},{type:"sine",ratio:2.12+r*.26,gain:.14,delay:.004},{type:"sine",ratio:3.2+r*.32,gain:.1,delay:.012}]});case"kalimba":return En("particle-kalimba",{duration:.18+r*.08-a*.04,attack:.0014+(1-a)*.0012,q:3.8+a*1.4,highpassHz:140+a*50,lowpassHz:2600+r*1200,bodyGain:.96,voices:[{type:"triangle",ratio:1,gain:.74},{type:"sine",ratio:2.04+r*.18,gain:.16,delay:.012}]});case"gong":return En("particle-gong",{duration:.56+r*.24-a*.08,attack:.004+(1-a)*.003,q:3.2+a*1.2,highpassHz:80+a*30,lowpassHz:2200+r*900,noiseGain:.04+a*.04,bodyGain:1,voices:[{type:"sine",ratio:1,gain:.62},{type:"triangle",ratio:1.5,gain:.22,delay:.02},{type:"sine",ratio:2.46+r*.2,gain:.12,delay:.06}]});case"chime":return En("particle-chime",{duration:.22+r*.1-a*.04,attack:.0014+(1-a)*.0012,q:5.4+a*1.6,highpassHz:220+a*80,lowpassHz:4600+r*1600,bodyGain:.82,voices:[{type:"sine",ratio:1,gain:.58},{type:"triangle",ratio:2.5+r*.22,gain:.16},{type:"sine",ratio:3.78+r*.28,gain:.1,delay:.008}]});case"tine":return En("particle-tine",{duration:.14+r*.06-a*.03,attack:.001+(1-a)*.001,q:4.2+a*1.6,highpassHz:180+a*60,lowpassHz:3200+r*1100,bodyGain:.9,voices:[{type:"triangle",ratio:1,gain:.68},{type:"sine",ratio:2.08+r*.16,gain:.14,delay:.005}]});case"reed_tap":return En("particle-reed-tap",{duration:.095+r*.04-a*.025,attack:.001+(1-a)*.001,q:3.2+a*1.4,highpassHz:120+a*40,lowpassHz:1700+r*700,noiseGain:.05+a*.04,bodyGain:1,voices:[{type:"square",ratio:1,gain:.6},{type:"triangle",ratio:1.42+r*.14,gain:.16,delay:.008}]});case"blip":return En("particle-blip",{duration:.07+r*.025-a*.018,attack:9e-4+(1-a)*8e-4,q:4.8+a*1.7,highpassHz:260+a*90,lowpassHz:4200+r*1400,bodyGain:.74,voices:[{type:"sine",ratio:1,gain:.5},{type:"triangle",ratio:2.22+r*.2,gain:.12}]});case"shimmer":return En("particle-shimmer-alt",{duration:.34+r*.16-a*.06,attack:.003+(1-a)*.003,q:5+a*1.3,highpassHz:180+a*70,lowpassHz:5200+r*1300,noiseGain:.04+a*.03,bodyGain:.8,voices:[{type:"sine",ratio:1,gain:.6},{type:"triangle",ratio:2.02+r*.12,gain:.18,delay:.04},{type:"sine",ratio:3.04+r*.16,gain:.1,delay:.09}]});case"dust":return En("particle-dust-alt",{duration:.1+r*.05-a*.025,attack:.001+(1-a)*.001,q:5.2+a*1.7,highpassHz:300+a*120,lowpassHz:5400+r*1200,noiseGain:.12+a*.08,bodyGain:.68,voices:[{type:"sine",ratio:1,gain:.42},{type:"triangle",ratio:2.8+r*.32,gain:.1,delay:.006}]});case"pizzicato":return En("particle-pizz",{duration:.1+r*.04-a*.025,attack:.0012+(1-a)*.001,q:2.6+a*1.8,highpassHz:120+a*40,lowpassHz:1500+r*700,bodyGain:1.02,voices:[{type:"triangle",ratio:1,gain:.74}]});case"woodblock":return En("particle-wood",{duration:.065+r*.025-a*.015,attack:8e-4+(1-a)*6e-4,q:2.8+a*1.4,highpassHz:120+a*40,lowpassHz:1200+r*700,bodyGain:1.14,voices:[{type:"triangle",ratio:1,gain:.8}]});case"soft_pluck":return En("particle-soft",{duration:.16+r*.06-a*.04,attack:.0016+(1-a)*.0014,q:2.2+a*1.8,highpassHz:90+a*40,lowpassHz:1500+r*850,bodyGain:.98,voices:[{type:"triangle",ratio:1,gain:.72}]});case"glass_ping":default:return En("particle-glass",{duration:.2+r*.1-a*.04,attack:.0015+(1-a)*.0015,q:4.1+a*1.9,highpassHz:170+a*60,lowpassHz:3400+r*1800,bodyGain:.88,voices:[{type:"triangle",ratio:1,gain:.74},{type:"sine",ratio:1.92+r*.2,gain:.24,delay:.02}]})}};
const PH=(e,t,n,r,a="warm_pad")=>{const o=Hpe(a),i=jr(e.constellationTension??e.tensionField??0,0,1),s=jr(e.constellationFlux??0,0,1),l=jr(e.constellationBrightness??.5,0,1),c=(e.constellationRatios?.length?e.constellationRatios:[1.18,1.46,1.94]).slice(0,3);for(;c.length<3;)c.push(1.18+c.length*.46);const d=jr(r.drift,0,1),p=jr(e.constellationCentroidX??.5,0,1),f=n.inharmonicity*.16+i*.08,b=1.8+n.resonanceFocus*4.6+(1-n.damping)*2.4,g=.008+n.bodyMix*.02+s*.014,x=[1,c[0]*(1+f*.18),c[1]*(1+f*.3),c[2]*(1+f*.46)].map((A,M)=>A*(o.modeRatioMul[M]??1)).map((A,M)=>{const v=U4(t*A*(1+(p-.5)*.035*M),90,5400),w=jr((b+M*(.8+l*.35)-d*M*.6)*o.qMul,1.2,18),k=jr(g*(M===0?1.1:M===1?.92:M===2?.72:.52)*(.72+l*.34+i*.28)*(o.modeGainMul[M]??1),.001,.09);return{freq:v,q:w,gain:k}});return{exciterGain:jr((.001+r.gateBody*.018+s*.012+n.exciterHardness*.008)*o.exciterMul,.001,.09),noiseGain:jr((5e-4+n.exciterNoise*.02+r.air*.008)*o.noiseMul,5e-4,.065),pulseFrequency:U4(t*(1.2+n.exciterHardness*1.8+l*.6)*o.pulseMul,40,2200),highpassHz:jr((80+n.exciterHardness*260+l*160)*o.highpassMul,40,1800),lowpassHz:jr((1400+l*2600+n.air*1100-n.damping*520)*o.lowpassMul,700,7800),preDriveAmount:jr(n.saturationPre*(.75+s*.45+r.roughness*.2)*o.preDriveMul,.02,1),postDriveAmount:jr(n.saturationPost*(.72+l*.32+i*.28)*o.postDriveMul,.02,1),masterGain:jr((1e-4+n.bodyMix*.08+s*.025+l*.012)*o.masterMul,1e-4,.2),modes:x,partialGroups:{fundamental:jr(n.partialGroups.fundamental*(o.groupBias.fundamental??1),.18,1.4),formant:jr(n.partialGroups.formant*(o.groupBias.formant??1),.14,1.35),shimmer:jr(n.partialGroups.shimmer*(o.groupBias.shimmer??1),.08,1.4),roughness:jr(n.partialGroups.roughness*(o.groupBias.roughness??1),.05,1.35)}}};
const Vpe=(e,t)=>{if(e==="Root")return t.fundamental;const n=e.match(/(\d+)\/(\d+)/);if(!n)return 1;const r=Number(n[1])/Number(n[2]);return!Number.isFinite(r)||r<=0?1:r<=1.6?t.fundamental:r<=2.4?t.formant:r<=4.2?t.shimmer:t.roughness};const __xenLive15Uninitialized={};
function __xenLive15OwnedRef(create){
 const ref=P.useRef(__xenLive15Uninitialized);
 if(ref.current===__xenLive15Uninitialized)ref.current=create();
 return ref;
}
function Wpe(){const[e,t]=P.useState(!1),[n,r]=P.useState({tension:0,slimLayers:.8,rawReality:.3,intensityGlobal:.48}),[a,o]=P.useState($5),[i,s]=P.useState(Wl),[l,c]=P.useState(eI),[d,p]=P.useState(!0),[f,b]=P.useState(0),[g,y]=P.useState("breath"),[x,A]=P.useState("master"),[M,v]=P.useState(.58),[w,R]=P.useState(.42),[k,I]=P.useState(!1),[E,F]=P.useState(!0),[,L]=P.useState(null),[B,O]=P.useState("scanner"),[T,_]=P.useState("hybrid"),[G,j]=P.useState(4),[N,W]=P.useState(!0),[V,U]=P.useState(ay),[H,q]=P.useState("installation"),[K,Y]=P.useState(Q4),[J,Z]=P.useState(VA),[te,X]=P.useState(null),[Q,ne]=P.useState("New constellation"),[ee,ie]=P.useState(()=>rI(220)),[de,oe]=P.useState(VA.residentSound),[ue,fe]=P.useState(!1),[he,re]=P.useState(()=>Ow()),[le,Ae]=P.useState("Flowing Mycelium"),ce=P.useRef(VA),ge=P.useRef(!1),Ce=P.useRef(!0),Re=P.useRef(ay),se=P.useRef("installation"),xe=P.useRef(Q4),Be=__xenLive15OwnedRef(Ipe),Ie=P.useRef($5),Qe=P.useRef(Wl),Ne=P.useRef(eI),Ue=P.useRef(null),Ye=P.useRef({particles:null,drone:null,waves:null,myzel:null,forge:null}),Ve=P.useRef({drone:!1,myzel:!1}),tt=P.useRef(null),dt=P.useRef("auto"),gt=P.useRef(null),Ge=P.useRef({nodeIndex:null,offsetX:0,offsetY:0}),Te=P.useRef({nodes:[],cursor:{x:0,y:0,vx:0,vy:0},osc:null,filter:null,gain:null,fmOsc:null,fmGain:null}),rt=__xenLive15OwnedRef(Fd),lt=P.useRef({ratios:[1.25,1.5,1.875],tension:0,brightness:.5,centroidX:.5,centroidY:.5,flux:0}),ut=P.useRef(.35),at=__xenLive15OwnedRef(()=>({...IT(Fd(),0),formantWet:0})),qe=__xenLive15OwnedRef(()=>(ET(Fd(),.48,55,"scanner","hybrid"))),mt=P.useRef(0),It=__xenLive15OwnedRef(ype),Ct=P.useRef(0),St=__xenLive15OwnedRef(ipe),At=__xenLive15OwnedRef(mpe),Et=__xenLive15OwnedRef(()=>(RH(Fd(),0,ay))),Se=__xenLive15OwnedRef(()=>(dH(Fd(),Et.current,ay))),be=__xenLive15OwnedRef(()=>(PH(Fd(),110,Se.current,Et.current))),ve=P.useRef({pre:-1,post:-1}),Je=P.useRef(null),Oe=P.useRef("Flowing Mycelium"),Xe=P.useMemo(()=>H0.find(st=>st.id===x)??H0[0],[x]),it=P.useMemo(()=>({installationSharedFieldActive:e,installResidentsEnabled:J.residentsEnabled,installAttractCursor:J.nomadAttractors.cursor,installAttractOscillatorBall:J.nomadAttractors.oscillatorBall,installResidentWaveExcitationEnabled:J.residentWaveExcitation.sonarWaves,installResidentBallCouplingEnabled:J.residentBallCoupling.oscillatorBall}),[J,e,H]),Ze=P.useMemo(()=>({installationFieldConfigRef:ce,installationSharedFieldActiveRef:ge,room3BodyEnabledRef:Ce,room3BodyControlsRef:Re,myzelTopologyModeRef:se,myzelInstallationMixRef:xe,myzelLegacyAudioRef:Be,myzelInterpreterMixRef:Ie,myzelCentralColorMixerRef:Qe,nodalDeviceMatrixRef:Ne,myzelPostFxRouterRef:Ue,myzelPostFxSendsRef:Ye,myzelPostFxConnectionsRef:Ve,myzelPrimedYRef:tt,myzelPrimedSourceRef:dt,topologyCanvasRef:gt,topologyDragRef:Ge,topologyRefs:Te,myceliumSnapshotRef:rt,constellationStateRef:lt,myceliumDroneAmountRef:ut,myceliumDroneModRef:at,myzelLayerModRef:qe,myzelGateRef:mt,myzelAudioFieldEnvelopeRef:It,myzelFieldSpaceBoostRef:Ct,semanticInteractionEnvelopeRef:St,topologicalResonatorEnvelopeRef:At,room3ModFieldRef:Et,room3TimbreStateRef:Se,room3ModalStateRef:be,room3BodyCurveRef:ve,topologyLoopErrorRef:Je,topologyLastStatusRef:Oe}),[]);return{myzelEnabled:e,setMyzelEnabled:t,tParams:n,setTParams:r,myzelInterpreterMix:a,setMyzelInterpreterMix:o,myzelCentralColorMixer:i,setMyzelCentralColorMixer:s,nodalDeviceMatrix:l,setNodalDeviceMatrix:c,myzelDriveEnabled:d,setMyzelDriveEnabled:p,keyboardWindowStamp:f,setKeyboardWindowStamp:b,myzelPattern:g,setMyzelPattern:y,myzelPostFxGroup:x,setMyzelPostFxGroup:A,activeMyzelPostFxGroup:Xe,myzelPostFxDepth:M,setMyzelPostFxDepth:v,myzelPostFxParallel:w,setMyzelPostFxParallel:R,myzelPostFxEnabled:k,setMyzelPostFxEnabled:I,myzelFollowForgeHandoff:E,setMyzelFollowForgeHandoff:F,setMyzelPostFxMonitor:L,myzelBallMode:B,setMyzelBallMode:O,myzelNodeMode:T,setMyzelNodeMode:_,myzelStep16ths:G,setMyzelStep16ths:j,room3BodyEnabled:N,setRoom3BodyEnabled:W,room3BodyControls:V,setRoom3BodyControls:U,myzelTopologyMode:H,setMyzelTopologyMode:q,myzelInstallationMix:K,setMyzelInstallationMix:Y,installationFieldConfig:J,setInstallationFieldConfig:Z,selectedResidentId:te,setSelectedResidentId:X,residentConstellationName:Q,setResidentConstellationName:ne,residentAddFrequencySlider:ee,setResidentAddFrequencySlider:ie,customResidentSoundPreset:de,setCustomResidentSoundPreset:oe,customResidentElasticPitch:ue,setCustomResidentElasticPitch:fe,savedResidentConstellations:he,setSavedResidentConstellations:re,systemState:le,setSystemState:Ae,...Ze,room3TopologyStateRefs:Ze,installationSharedFieldFlags:it}}function qpe({room3Topology:e,residentBaseHz:t,residentAddFrequencyHz:n,particleSoundsMuted:r,setMyzelModeAndPower:a,setRoom:o,updateNParams:i,nodalAudio:nodalAudio}){const{topologyRefs:s,topologyDragRef:l,setSelectedResidentId:c,setSystemState:d,customResidentSoundPreset:p,customResidentElasticPitch:f,residentConstellationName:b,savedResidentConstellations:g,setSavedResidentConstellations:y,setResidentConstellationName:x,installationFieldConfigRef:A,setInstallationFieldConfig:M,installationSharedFieldFlags:v}=e;const nodalBackend=useNodalInstallationBackend(P,s,{width:mu,height:tc,referenceHz:t,name:b,room:nodalAudio?.room,audio:nodalAudio});return P.useMemo(()=>({...Ude({residentConfig:{topologyNodes:s.current.nodes,residentBaseHz:t},roomSupport:{refs:{topologyRefs:s,topologyDragRef:l},selection:{setSelectedResidentId:c},system:{setSystemState:d,setMyzelModeAndPower:a,setRoom:o},residentRuntime:{residentBaseHz:t,residentAddFrequencyHz:n,customResidentSoundPreset:p,customResidentElasticPitch:f,residentConstellationName:b,savedResidentConstellations:g,setSavedResidentConstellations:y,setResidentConstellationName:x},installationField:{installationFieldConfigRef:A,setInstallationFieldConfig:M,updateNParams:i}},installationSharedField:{refs:{topologyRefs:s,topologyDragRef:l},installState:v,particleState:{particleSoundsMuted:r}}}),nodalInstrumentBackend:nodalBackend}),[s,l,c,d,a,o,t,n,p,f,b,g,y,x,A,M,i,v,r,nodalBackend])}function Qpe(e){return{topologyScene:{...e.topologyScene,room3MaterialLabel:e.topologyScene.room3TimbreState.materialLabel,primedY:e.topologyScene.primed.y,primedSource:e.topologyScene.primed.source,activeMyzelPostFxGroupSummary:e.topologyScene.activeMyzelPostFxGroup.summary,activeMyzelPostFxGroupReceivesFrom:e.topologyScene.activeMyzelPostFxGroup.receivesFrom,activeMyzelPostFxGroupKeepsStableBy:e.topologyScene.activeMyzelPostFxGroup.keepsStableBy},installationScene:{...e.installationScene,selectedResidentLabel:e.installationScene.selectedResidentNode?.label??null,selectedResidentFrequencyHz:e.installationScene.selectedResidentNode?.freq??null},viewportScene:{...e.viewportScene}}}function Upe({room3Topology:e,room3RuntimeEntry:t,topologyScene:n,installationScene:r,viewportScene:a}){return P.useMemo(()=>tde(Qpe({topologyScene:{topologySnapshot:e.myceliumSnapshotRef.current,installationSoundEnabled:n.installationSoundEnabled,onToggleInstallationSound:n.onToggleInstallationSound,room3BodyEnabled:e.room3BodyEnabled,room3TimbreState:e.room3TimbreStateRef.current,primed:{y:e.myzelPrimedYRef.current,source:e.myzelPrimedSourceRef.current},freqFromY:n.freqFromY,room3BodyMaterial:e.room3BodyControls.material,selectedLoopHandoffProfile:n.selectedLoopHandoffProfile,selectedLoopMaterial:n.selectedLoopMaterial,summarizeHandoffProfile:n.summarizeHandoffProfile,setFamilyRequestedActive:n.setFamilyRequestedActive,setRoom:n.setRoom,myzelTopologyMode:e.myzelTopologyMode,setMyzelModeAndPower:n.setMyzelModeAndPower,myzelEnabled:e.myzelEnabled,toggleMyzelEnabled:n.toggleMyzelEnabled,resetMyzelTopologyNodes:n.resetMyzelTopologyNodes,getMyzelEffectNodes:()=>e.topologyRefs.current.nodes,onSetMyzelEffect:(id,type)=>myzelAssignEffectToNode(e.topologyRefs.current.nodes,id,type),systemState:e.systemState,activeMyzelRootHz:n.activeMyzelRootHz,topologyCanvasRef:e.topologyCanvasRef,handleTopologyCanvasMouseDown:t.handleTopologyCanvasMouseDown,handleTopologyCanvasMouseMove:t.handleTopologyCanvasMouseMove,handleTopologyCanvasMouseUp:t.handleTopologyCanvasMouseUp,handleTopologyCanvasContextMenu:t.handleTopologyCanvasContextMenu,tParams:e.tParams,setTParams:e.setTParams,myzelPostFxGroup:e.myzelPostFxGroup,setMyzelPostFxGroup:e.setMyzelPostFxGroup,myzelPostFxEnabled:e.myzelPostFxEnabled,setMyzelPostFxEnabled:e.setMyzelPostFxEnabled,myzelFollowForgeHandoff:e.myzelFollowForgeHandoff,setMyzelFollowForgeHandoff:e.setMyzelFollowForgeHandoff,myzelPostFxDepth:e.myzelPostFxDepth,setMyzelPostFxDepth:e.setMyzelPostFxDepth,myzelPostFxParallel:e.myzelPostFxParallel,setMyzelPostFxParallel:e.setMyzelPostFxParallel,activeMyzelPostFxGroup:{summary:e.activeMyzelPostFxGroup.summary,receivesFrom:e.activeMyzelPostFxGroup.receivesFrom,keepsStableBy:e.activeMyzelPostFxGroup.keepsStableBy}},installationScene:{myzelPattern:e.myzelPattern,setMyzelPattern:e.setMyzelPattern,myzelBallMode:e.myzelBallMode,setMyzelBallMode:e.setMyzelBallMode,myzelNodeMode:e.myzelNodeMode,setMyzelNodeMode:e.setMyzelNodeMode,myzelStep16ths:e.myzelStep16ths,setMyzelStep16ths:e.setMyzelStep16ths,myzelDriveEnabled:e.myzelDriveEnabled,setMyzelDriveEnabled:e.setMyzelDriveEnabled,room3BodyEnabledState:e.room3BodyEnabled,setRoom3BodyEnabled:e.setRoom3BodyEnabled,setMyzelInterpreterMix:e.setMyzelInterpreterMix,setMyzelCentralColorMixer:e.setMyzelCentralColorMixer,nodalDeviceMatrix:e.nodalDeviceMatrix,onNodalDeviceEnabledChange:r.onNodalDeviceEnabledChange,onNodalDeviceAmountChange:r.onNodalDeviceAmountChange,onNodalDeviceTargetChange:r.onNodalDeviceTargetChange,setRoom3BodyControls:e.setRoom3BodyControls,myzelInterpreterMix:e.myzelInterpreterMix,myzelCentralColorMixer:e.myzelCentralColorMixer,room3BodyControls:e.room3BodyControls,setMyzelInstallationMix:e.setMyzelInstallationMix,myzelInstallationMix:e.myzelInstallationMix,installationFieldConfig:e.installationFieldConfig,particleSoundsMuted:r.particleSoundsMuted,toggleInstallNomadAttractor:t.toggleInstallNomadAttractor,toggleInstallResidents:t.toggleInstallResidents,setInstallResidentVolumeLevel:t.setInstallResidentVolumeLevel,setInstallResidentSystemValue:t.setInstallResidentSystemValue,setInstallResidentModeValue:t.setInstallResidentModeValue,toggleInstallResidentWaveExcitation:t.toggleInstallResidentWaveExcitation,toggleInstallResidentBallCoupling:t.toggleInstallResidentBallCoupling,setInstallParticleSoundMode:t.setInstallParticleSoundMode,setInstallResidentSoundPreset:t.setInstallResidentSoundPreset,setInstallResidentElasticPitch:t.setInstallResidentElasticPitch,customResidentSoundPreset:e.customResidentSoundPreset,customResidentElasticPitch:e.customResidentElasticPitch,setCustomResidentSoundPreset:e.setCustomResidentSoundPreset,setCustomResidentElasticPitch:e.setCustomResidentElasticPitch,previewPendingCustomResident:r.previewPendingCustomResident,selectedResidentNode:r.selectedResidentNode,residentBaseHz:r.residentBaseHz,residentAddFrequencyHz:r.residentAddFrequencyHz,setResidentAddFrequencySlider:e.setResidentAddFrequencySlider,addInstallationResident:t.addInstallationResident,residentConstellationName:e.residentConstellationName,setResidentConstellationName:e.setResidentConstellationName,savedResidentConstellations:e.savedResidentConstellations,saveCurrentResidentConstellation:t.saveCurrentResidentConstellation,loadResidentConstellation:t.loadResidentConstellation,deleteResidentConstellation:t.deleteResidentConstellation},viewportScene:a})),[e,t,n,r,a])}function Kpe(e){return{resetMyzelTopologyNodes:()=>{e.topologyRefs.current.nodes=Gpe(220,e.topologyWidth,e.topologyHeight),kS(e.topologyRefs.current.nodes,220,e.installationFieldConfig.residentSystem,e.installationFieldConfig.residentMode)},setMyzelModeAndPower:mode=>{e.topologyLoopErrorRef.current=null;e.setMyzelTopologyMode(mode);e.setSystemState(mode==="sounddesign"?"Nodal Sounddesign":"Art Installation · Resident Constellations");/* mode navigation preserves power, constellation and timbre */},toggleMyzelEnabled:()=>{if(!e.isInNodalRoom()){e.openMyzelRoom();return;}e.topologyLoopErrorRef.current=null;const on=!e.myzelEnabled;e.setMyzelEnabled(on);e.setInstallationSoundEnabled(on);e.setSystemState(on?"Mycelium active":"Mycelium offline");if(on)e.ensureMyzelAudioReady();}}}const IH="__XENSONAR_WAVE_STARTER_SPECIAL_PATH_ISOLATION__",oM={holdGestureLoopWorkletBridge:!0,holdGestureLegacyFallback:!0,deferredSlot:!0,staleFailoverCandidates:!0,workletShadowMirroring:!0,liveReports:!0};function $pe(e){return e?.specialPathIsolation??oM}function EH(e){const t=e?.specialPathIsolation;return t?{holdGestureLoopWorkletBridge:t.holdGestureLoopWorkletBridge===!0,holdGestureLegacyFallback:t.holdGestureLegacyFallback===!0,deferredSlot:t.deferredSlot===!0,staleFailoverCandidates:t.staleFailoverCandidates===!0,workletShadowMirroring:t.workletShadowMirroring===!0,liveReports:t.liveReports===!0}:{...oM}}function Xpe(e){const t=EH(e);return typeof window<"u"&&(window[IH]=t),t}function FT(){if(typeof window>"u")return oM;const e=window[IH];return e&&typeof e=="object"?e:oM}function Ype(){return EH({specialPathIsolation:FT()})}const au="balanced",FH="legacy",L2=e=>{},Jpe=e=>{},Zpe=e=>{},ehe=e=>{},X4=e=>{},Y4=e=>{},J4=e=>{},the=e=>{};function nhe(e){const t=[16,24,27,32,64].includes(e??16)?String(e??16):"other";return{stylePresetId:au,particlePresetId:au,waveStarterPresetId:au,rootFollow:{sourcePresetId:au,quantization:{mode:"fallback",grid:"32",customSegmentsPerBar:32,fallbackPressureFloor:.72,fallbackFullPressure:.94,holdLastValidUnderLoad:!0,catchUpOnGrid:!0},overloadStrategy:"continue-last-valid",preserveTransportContinuity:!0,preserveLastValidPitch:!0,densityReductionUnderLoad:.12,lateGrainStrategy:"smear",staleWindowMs:96,preventCatchUpStorm:!0,voiceEngineMode:FH},particles:{passThroughCount:5,denseFrameMaxIntents:10,strongGainThreshold:.68,diversityBonus:.075,staleWindowMs:32,catchUpStrategy:"smear",timeBasis:"hybrid",intentMode:"diverse",crisisMode:"quantization-loosening",smoothBeforeThin:!0,maxMicroDelayMs:14,pyramidMaxSubdivision:1,liberationMaxEventsPerWindow:6,ambientMotion:{mode:"gentle",enabled:!0,minAmbientMotionScale:.82,attackMs:650,releaseMs:1100,preserveRingWaveMotion:!0,preserveImpactImpulse:!0,impactPreserveWindowMs:180},loadReduction:{mode:"soft-taper",enabled:!0,pressureFloor:.78,fullEffectPressure:.96,minAudioIntentScale:.78,minFlushAdmissionScale:.78,preserveStrongImpacts:!0,smoothAfterCrisisDistribution:!0},quantization:{mode:"fallback",grid:t,customSegmentsPerBar:e??16,fallbackPressureFloor:.72,fallbackFullPressure:.94,holdLastValidUnderLoad:!0,catchUpOnGrid:!0},preserveStrongImpacts:!0,preferDiverseImpacts:!0,sourcePresetId:au},waveStarter:{sourcePresetId:au,admissionMode:"defer",maxDeferralMs:8,staleDropMs:18,preserveStrongAttacks:!0,specialPathIsolation:{holdGestureLoopWorkletBridge:!0,holdGestureLegacyFallback:!0,deferredSlot:!0,staleFailoverCandidates:!0,workletShadowMirroring:!1,liveReports:!0}}}}function rhe(e={}){const t=P.useMemo(()=>nhe(e.particleQuantizeGrid),[e.particleQuantizeGrid]);return P.useEffect(()=>{Xpe(t.waveStarter)},[t.waveStarter]),{performanceCrisisPresetId:au,setPerformanceCrisisPresetId:L2,particleCrisisPresetId:au,setParticleCrisisPresetId:L2,waveStarterCrisisPresetId:au,setWaveStarterCrisisPresetId:L2,particleCrisisMode:"preset",setParticleCrisisMode:Jpe,particleAmbientMotionMode:"preset",setParticleAmbientMotionMode:Zpe,particleLoadReductionMode:"preset",setParticleLoadReductionMode:ehe,rootFollowQuantizationMode:"fallback",setRootFollowQuantizationMode:X4,rootFollowQuantizationGrid:"32",setRootFollowQuantizationGrid:Y4,rootFollowQuantizationCustomSegments:32,setRootFollowQuantizationCustomSegments:J4,rootFollowVoiceEngineMode:FH,setRootFollowVoiceEngineMode:the,particleQuantizationMode:"fallback",setParticleQuantizationMode:X4,particleQuantizationGrid:e.particleQuantizeGrid?String(e.particleQuantizeGrid):"16",setParticleQuantizationGrid:Y4,particleQuantizationCustomSegments:e.particleQuantizeGrid??16,setParticleQuantizationCustomSegments:J4,performanceCrisisRuntimePolicy:t}}const TH={nominalFrameMs:1e3/60,fixedStepMs:1e3/120,droppedFrameHintMs:1e3/42,hardResetGapMs:180,maxFrameContributionMs:96,maxSubstepsPerFrame:8,maxResidualMs:1e3/120},ahe=(e,t)=>Number.isFinite(e)?e:t,Z4=(e,t,n)=>Math.min(n,Math.max(t,e));function ohe(){return{lastFrameMs:null,accumulatorMs:0,lastRawFrameMs:TH.nominalFrameMs,droppedFrameHint:!1}}function ihe(e,t){const n=TH,r=e.lastFrameMs,a=ahe(t,r??0);e.lastFrameMs=a;const o=n.fixedStepMs/n.nominalFrameMs;if(r===null||!Number.isFinite(r))return e.accumulatorMs=0,e.lastRawFrameMs=n.nominalFrameMs,e.droppedFrameHint=!1,{steps:[{nowMs:a,stepMs:n.fixedStepMs,motionScale:o}],rawFrameMs:n.nominalFrameMs,renderAlpha:1,reset:!0,droppedFrameHint:!1,spiralGuarded:!1,stepMs:n.fixedStepMs,motionScale:o};const i=Math.max(0,a-r),s=i>=n.hardResetGapMs,l=i>=n.droppedFrameHintMs&&!s;if(s)return e.accumulatorMs=0,e.lastRawFrameMs=i,e.droppedFrameHint=!1,{steps:[{nowMs:a,stepMs:n.fixedStepMs,motionScale:o}],rawFrameMs:i,renderAlpha:1,reset:!0,droppedFrameHint:!1,spiralGuarded:!0,stepMs:n.fixedStepMs,motionScale:o};const c=Z4(i,0,n.maxFrameContributionMs);e.accumulatorMs+=c;const d=Math.floor(e.accumulatorMs/n.fixedStepMs),p=Math.min(d,n.maxSubstepsPerFrame),f=d>n.maxSubstepsPerFrame||i>n.maxFrameContributionMs,b=[];for(let g=0;g<p;g+=1){const y=a-(p-g-1)*n.fixedStepMs;b.push({nowMs:y,stepMs:n.fixedStepMs,motionScale:o})}return e.accumulatorMs-=p*n.fixedStepMs,f&&(e.accumulatorMs=Math.min(e.accumulatorMs,n.maxResidualMs)),e.lastRawFrameMs=i,e.droppedFrameHint=l,{steps:b,rawFrameMs:i,renderAlpha:Z4(e.accumulatorMs/n.fixedStepMs,0,1),reset:!1,droppedFrameHint:l,spiralGuarded:f,stepMs:n.fixedStepMs,motionScale:o}}function she(e,t){const n=e.trafficRef?.current;zy(n,{queueLength:0,lastStage:t}),Fn(n,{kind:"stop-cleanup",subsystem:"wave-overtone-arp",audioNowSec:null,detail:{reason:t}})}/* P9-C2: resetting queue contents is not stopping the runtime. Only Whe/Hhe
   own flush-timer teardown; unchanged/coalesced React values may not rerun effects. */
function _w(e){e.quantizeAnchorRef.current=null,e.nexusRefs.current.nextAbsoluteStep=null,e.waveCollisionQueueRef.current=[],e.particleQuantizeSeenRef.current=[],e.waveOvertoneArpQueueRef.current=[],she(e,"quantized-traffic-reset")}function lhe(e){return raw=>{const value=Number(raw);if(!Number.isFinite(value))return;
 const bpm=Math.max(40,Math.min(240,Math.round(value)));
 if(e.refs.nexusParamsRef.current.quantizeBpm===bpm)return;
 _w(e.refs);e.setGridTempoBpm(bpm);
}}function che(e){return t=>{_w(e.refs),e.setQuantizeGrid(t)}}function uhe(e){return"refs"in e?e.refs:{quantizeAnchorRef:e.quantizeAnchorRef,nexusRefs:e.nexusRefs,waveCollisionQueueRef:e.waveCollisionQueueRef,particleQuantizeSeenRef:e.particleQuantizeSeenRef,particleQuantizeTimerRef:e.particleQuantizeTimerRef,waveOvertoneArpQueueRef:e.waveOvertoneArpQueueRef}}function dhe(e){const t=uhe(e);_w(t),e.onWaveOvertoneArpQueueClear?.("quantize-grid-cycle"),e.setQuantizeGrid(n=>rie(n))}function iM(e){return e.trafficRef?.current}function TT(e,t){e.waveOvertoneArpQueueRef.current=[];const n=iM(e);zy(n,{queueLength:0,lastStage:t}),Fn(n,{kind:"stop-cleanup",subsystem:"wave-overtone-arp",audioNowSec:null,detail:{reason:t}})}function mhe(e){e.waveOvertoneArpTimerRef.current!==null&&(window.clearInterval(e.waveOvertoneArpTimerRef.current),e.waveOvertoneArpTimerRef.current=null),TT(e,"runtime-stop"),zy(iM(e),{timerActive:!1,queueLength:0,lastStage:"runtime-stop"})}function phe(e){const{audioCtx:t,room:n,refs:r,enabled:a}=e,o=()=>e.getAudioCtx?.()??t;if(!a)return()=>{};if(!o()||n!=="RESONANCE")return()=>{};r.waveOvertoneArpTimerRef.current!==null&&(window.clearInterval(r.waveOvertoneArpTimerRef.current),r.waveOvertoneArpTimerRef.current=null),zy(iM(r),{timerActive:!0,queueLength:r.waveOvertoneArpQueueRef.current.length,lastStage:"runtime-start"});const i=window.setInterval(()=>{if(r.waveOvertoneArpTimerRef.current!==i)return;const s=o(),l=r.waveOvertoneArpQueueRef.current;if(!s||l.length===0)return;const c=Ii(s)+.02;let d=null,p=0;const f=l.length;for(let v=0;v<f;v+=1){const w=l[v];w.dueTime>c?l[p++]=w:(d??=[]).push(w)}if(l.length=p,!d)return;const b=()=>r.waveOvertoneArpTimerRef.current===i&&r.waveOvertoneArpQueueRef.current===l,g=d.length;let y=0,x=0,A=0,M=null;for(const v of d){if(!b())return;const w=Ii(s);if(w-v.dueTime>.09){x+=1;continue}let R="admission";try{const k=e.beginTransientEvent("other",1,v.amp*1.8);if(!b())return;R="targets";const I=e.getTargets().filter(aw);if(!b())return;R="playback",e.playScheduledTone(v.freq,Math.max(0,v.dueTime-w),v.duration,v.waveform,v.amp,v.q,v.cutoff,I,{source:"other",plan:k,prominence:v.prominence,intendedStartTimeSec:v.dueTime})?y+=1:x+=1}catch(k){x+=1,A+=1,M=`${R}: ${k instanceof Error?k.message:String(k)}`.substring(0,300)}}if(b()&&g>0){const v=iM(r),w=v?.waveOvertoneArp;zy(v,{timerActive:r.waveOvertoneArpTimerRef.current!==null,queueLength:l.length,playedTotal:(w?.playedTotal??0)+y,failedTotal:(w?.failedTotal??0)+x,lastFlushDue:g,lastFlushPlayed:y,lastFlushFailed:x,lastFlushAtAudioSec:c,lastStage:x>0?"flush-with-failures":"flush"}),Fn(v,{kind:"queue-flush",subsystem:"wave-overtone-arp",audioNowSec:c,detail:{due:g,played:y,failed:x,callbackFailed:A,lastCallbackError:M,queueLength:l.length}}),y>0&&Fn(v,{kind:"play-admitted",subsystem:"wave-overtone-arp",audioNowSec:c,detail:{played:y,queueLength:l.length}}),x>0&&Fn(v,{kind:"play-failed",subsystem:"wave-overtone-arp",audioNowSec:c,detail:{failed:x,callbackFailed:A,lastCallbackError:M,queueLength:l.length}})}},20);return r.waveOvertoneArpTimerRef.current=i,()=>{r.waveOvertoneArpTimerRef.current===i&&mhe(r)}}function hhe({nexusRefs:e,nexusParamsRef:t,trafficRef:n,setGridTempoBpm:r,setQuantizeGrid:a}){const o=P.useRef(null),i=P.useRef([]),s=P.useRef([]),l=P.useRef(null),c=P.useRef(null),d=P.useRef([]),p=P.useRef(null),f=P.useMemo(()=>({quantizeAnchorRef:o,nexusRefs:e,nexusParamsRef:t,waveCollisionQueueRef:i,particleQuantizeSeenRef:s,particleQuantizeRafRef:l,particleQuantizeTimerRef:c,waveOvertoneArpQueueRef:d,trafficRef:n}),[e,t,n]),b=P.useMemo(()=>({waveOvertoneArpQueueRef:d,waveOvertoneArpTimerRef:p,trafficRef:n}),[n]),g=P.useCallback(()=>{_w(f)},[f]),y=P.useMemo(()=>lhe({refs:f,setGridTempoBpm:r}),[f,r]),x=P.useMemo(()=>che({refs:f,setQuantizeGrid:a}),[f,a]),A=P.useCallback(()=>dhe({refs:f,setQuantizeGrid:a,onWaveOvertoneArpQueueClear:M=>TT(b,M)}),[f,a,b]);return{quantizeAnchorRef:o,waveCollisionQueueRef:i,particleQuantizeSeenRef:s,particleQuantizeRafRef:l,particleQuantizeTimerRef:c,waveOvertoneArpQueueRef:d,waveOvertoneArpTimerRef:p,quantizedTrafficQueueRefs:f,waveOvertoneArpTrafficRefs:b,resetQuantizedTrafficQueues:g,setGridTempoBpmWithTrafficReset:y,setQuantizeGridMode:x,cycleQuantizeGrid:A}}const J0=(e,t,n)=>Math.max(t,Math.min(n,Number.isFinite(e)?e:t));function LH(e,t){return e==="16"?16:e==="24"?24:e==="27"?27:e==="32"?32:e==="64"?64:Math.round(J0(Number(t??32),1,256))}function fhe(e){return 60/J0(e.bpm,20,320)*4/LH(e.grid,e.customSegmentsPerBar)}function BH(e,t,n){const r=e??{mode:"fallback",grid:"32",customSegmentsPerBar:32,fallbackPressureFloor:.72},a=J0(t,0,1),o=J0(r.fallbackPressureFloor,0,1);if(!(r.mode==="strict"||r.mode==="fallback"&&a>=o)||r.mode==="off")return{active:!1,stepSec:null,segmentsPerBar:null,pressure:a};const s=LH(r.grid,r.customSegmentsPerBar);return{active:!0,stepSec:fhe({bpm:n,grid:r.grid,customSegmentsPerBar:r.customSegmentsPerBar}),segmentsPerBar:s,pressure:a}}function e3(e,t,n){return Math.floor((e-t)/Math.max(.001,n))}function ghe(e){const t=Number.isFinite(e.liveValue)?e.liveValue:e.state.value??220,n=BH(e.policy,e.pressureBias,e.bpm);if((e.policy?.mode??"fallback")==="fallback"&&n.active&&n.pressure>=J0(e.policy?.fallbackFullPressure??.94,0,1)&&n.segmentsPerBar!==null&&(n.segmentsPerBar=Math.max(1,Math.floor(n.segmentsPerBar/2)),n.stepSec=60/J0(e.bpm,20,320)*4/n.segmentsPerBar),!n.active||!n.stepSec)return e.state.value=t,e.state.lastAcceptedTimeSec=e.nowSec,{value:t,decision:n,acceptedLiveValue:!0};const r=e.state.lastAcceptedTimeSec;if(e.state.value===null||r===null||!Number.isFinite(r))return e.state.value=t,e.state.lastAcceptedTimeSec=e.nowSec,{value:t,decision:n,acceptedLiveValue:!0};const a=e3(e.nowSec,e.anchorSec,n.stepSec),o=e3(r,e.anchorSec,n.stepSec);return a>o?(e.state.value=t,e.state.lastAcceptedTimeSec=e.nowSec,{value:t,decision:n,acceptedLiveValue:!0}):{value:e.state.value,decision:n,acceptedLiveValue:!1}}function bhe(e){const t=BH(e.policy,e.pressureBias,e.bpm),n=Number.isFinite(e.eventTimeSec)?e.eventTimeSec:e.nowSec;if(!t.active||!t.stepSec){const a=Math.max(e.nowSec+.004,n+.004);return{dueTime:a,macroDueTime:a,decision:t}}const r=e.getAnchoredDueTime(Math.max(e.nowSec,n),t.stepSec,e.anchorSec);return{dueTime:r,macroDueTime:r,decision:t}}const Ua=(e,t,n)=>Math.max(t,Math.min(n,Number.isFinite(e)?e:t));function LT(e){const t=Ua(e.audioPressureBias??0,0,1),n=Ua(((e.dueCount??0)-6)/14,0,1),r=Ua(((e.retainedCount??0)-18)/42,0,1)*.75,a=Ua(((e.activeWaveCount??0)-4)/12,0,1)*.72,o=Ua(((e.activeAgentCount??0)-18)/22,0,1)*.4;return Math.max(t,n,r,a,o)}function DH(e,t,n){const r=e?.loadReduction;if(!r?.enabled||r.mode==="off")return 1;const a=Ua(r.pressureFloor,0,1),o=Math.max(a+.01,Ua(r.fullEffectPressure,a+.01,1.2)),i=Ua(t,0,1),s=Ua((i-a)/(o-a),0,1),l=s*s*(3-2*s);return 1-(1-Ua(n==="flush-admission"?r.minFlushAdmissionScale:r.minAudioIntentScale,.25,1))*l}function yhe(e){const t=DH(e.policy,e.pressureBias,e.surface),n=Math.max(1,Math.floor(e.minimum));return Math.max(n,Math.round(e.budget*t))}function She(e,t){const n=Ua(t,0,1),r=e?.crisisMode??"quantization-loosening",a=e?.smoothBeforeThin!==!1,o=Ua(e?.denseFrameMaxIntents??8,2,18),i=s=>({...s,maxTotal:yhe({budget:s.maxTotal,minimum:r==="stability-first"?2:r==="off"?Math.min(6,s.maxTotal):3,policy:e,pressureBias:n,surface:"flush-admission"})});if(r==="off")return i({mode:r,maxTotal:Math.max(7,Math.min(12,o)),maxResidents:n>=.82?2:3,deferBaseSec:.004,deferLaneSec:.004,subdivision:1,freeBeforeDrop:!0});if(r==="quantization-liberation")return i({mode:r,maxTotal:n>=.88?Math.max(5,Math.min(o,7)):Math.max(6,Math.min(o,9)),maxResidents:n>=.76?1:2,deferBaseSec:.006+n*.006,deferLaneSec:.004+n*.004,subdivision:1,freeBeforeDrop:!0});if(r==="quantization-pyramid"){const s=n>=.68?e?.pyramidMaxSubdivision??4:n>=.42?2:1;return i({mode:r,maxTotal:n>=.9?Math.max(5,Math.min(o,7)):Math.max(6,Math.min(o,9)),maxResidents:n>=.72?1:2,deferBaseSec:.01+n*.01,deferLaneSec:.006+n*.008,subdivision:s===4?4:s===2?2:1,freeBeforeDrop:!1})}return i(r==="stability-first"?{mode:r,maxTotal:n>=.82?4:n>=.58?5:6,maxResidents:n>=.72?1:2,deferBaseSec:.018+n*.018,deferLaneSec:.012+n*.014,subdivision:1,freeBeforeDrop:!1}:{mode:"quantization-loosening",maxTotal:n>=.88?Math.max(5,Math.min(o,7)):n>=.58?Math.max(6,Math.min(o,8)):Math.max(6,Math.min(o,10)),maxResidents:n>=.72?1:2,deferBaseSec:a?.006+n*((e?.maxMicroDelayMs??14)/1e3)*.45:.016+n*.014,deferLaneSec:a?.003+n*.005:.01+n*.012,subdivision:1,freeBeforeDrop:!1})}const xhe=.24,Mhe=.008,whe=.024,Rhe=.0025,t3=.014,Che=.004,khe=.012,B2=.018,NH=.02,Phe=.06;function Ihe(e){let t=2166136261;for(let n=0;n<e.length;n+=1)t^=e.charCodeAt(n),t=Math.imul(t,16777619);return t>>>0}function Ehe(e){return Ihe(e)/4294967295}function Fhe(e,t,n){return Math.min(n,Math.max(t,e))}function The(e){if(!Number.isFinite(e.currentTimeSec)||!Number.isFinite(e.previousFlushTimeSec))return!1;const t=Math.max(NH,Number.isFinite(e.minimumGapSec??NaN)?Number(e.minimumGapSec):Phe);return e.currentTimeSec-e.previousFlushTimeSec>t}function Lhe(e){if(!Number.isFinite(e.dueTime)||!Number.isFinite(e.currentTimeSec))return!0;const t=Math.max(0,Number.isFinite(e.maxLatenessSec??NaN)?Number(e.maxLatenessSec):NH);return e.currentTimeSec-e.dueTime>t}function D2(e){const t=Math.max(.005,Number.isFinite(e.stepSec)?e.stepSec:.125),n=e.mode??"regular",r=Fhe(t*.12,.004,n==="overflow"?B2:t3),a=n==="catchup"?Math.min(r,khe):n==="overflow"?Math.min(r,B2):Math.min(r,t>=xhe?B2:t3),o=n==="catchup"?Che:Rhe;if(a<=o)return 0;const i=Math.round(e.macroDueTime*1e3),s=Ehe(`${n}:${e.targetKind}:${e.sourceKey}:${i}:${e.salt??""}`);return o+s*(a-o)}function Bhe(e){return typeof e=="number"&&Number.isFinite(e)}function OH(e,t){return Number.isFinite(e??NaN)?e:t}function zw(e,t,n){const r=Math.max(.005,t),a=Math.max(0,e-n),o=Math.ceil(a/r);return n+o*r}function Dhe(e){const t=e.nowSec+Mhe;if(e.macroDueTime>=t)return{dueTime:e.macroDueTime+D2({...e,mode:"regular"}),macroDueTime:e.macroDueTime,catchup:!1};const n=t-e.macroDueTime;if(n<=whe)return{dueTime:e.nowSec+D2({...e,mode:"catchup",salt:Math.round(n*1e3)}),macroDueTime:e.macroDueTime,catchup:!0};const r=zw(t,e.stepSec,e.anchorSec);return{dueTime:r+D2({...e,macroDueTime:r,mode:"regular",salt:"late-next-grid"}),macroDueTime:r,catchup:!1}}function _H(e){const t=Bhe(e.eventTimeSec)?Math.min(e.nowSec,Math.max(e.anchorSec,e.eventTimeSec)):e.nowSec,n=zw(t,e.stepSec,e.anchorSec),r=Dhe({macroDueTime:n,nowSec:e.nowSec,stepSec:e.stepSec,anchorSec:e.anchorSec,sourceKey:e.sourceKey,targetKind:e.targetKind});return{dueTime:r.dueTime,macroDueTime:r.macroDueTime}}function zH(e,t){const n=t.sourceKey,r=t.macroDueTime??t.dueTime;if(!n){e.push(t);return}const a=e.findIndex(s=>s.sourceKey===n&&s.targetKind===t.targetKind&&Math.abs((s.macroDueTime??s.dueTime)-r)<.001);if(a<0){e.push(t);return}const o=e[a],i=Math.max(o.amp,t.amp);e[a]={...o,...t,amp:i,waveGain:Math.max(o.waveGain,t.waveGain),dueTime:Math.min(o.dueTime,t.dueTime),macroDueTime:r}}function Nhe(e){return Number.isFinite(e??NaN)?e:typeof performance<"u"&&typeof performance.now=="function"?performance.now():Date.now()}function Ohe(e){return Number.isFinite(e)?Math.max(1,e):108}function sM(e){const t=Number.isFinite(e.audioNowSec??NaN)?e.audioNowSec:Ii(e.audioCtx),n=Nhe(e.wallNowMs),r=Ohe(e.bpm),a=Math.max(.125,Math.min(16,Number.isFinite(e.quantizeReferenceBars??NaN)?Number(e.quantizeReferenceBars):1)),o=yS(r,e.quantizeGrid,a),i=OH(e.currentAnchorSec,t),
 /* LIVE-TEMPO-01: while the Live Room tempo map runs a ramp, the particle grid follows it. Same grid (step = fixed share of a beat,
    counted from the same anchor); the caller gets the latest grid point on the map as anchor and the true distance to the next one
    as step, so its linear due-time maths stays exact for the next step. Without a ramp nothing changes. */
 lt=e.liveTempo&&typeof __XenLiveTempo!=='undefined'&&__XenLiveTempo.mapped()?__XenLiveTempo:null;
 if(lt){const sb=o*r/60,bA=lt.beatAt(i),lf=Math.max(0,lt.beatAt(t)-bA)/sb,k=Math.floor(lf),g0=lt.timeAt(bA+k*sb),g1=lt.timeAt(bA+(k+1)*sb),st=Math.max(1e-4,g1-g0),ph=Math.max(0,Math.min(1,(t-g0)/st));
  return{audioNowSec:t,wallNowMs:n,bpm:lt.bpmAt(t),quantizeGrid:e.quantizeGrid,quantizeReferenceBars:a,quantizeStepSec:st,anchorSec:g0,absoluteStepFloat:ph,absoluteStepIndex:0,nextStepDueSec:t<=g0?g0:g1,phase01:ph,source:"live-tempo-map",laneId:e.laneId}}
 const l=Math.max(0,t-i)/Math.max(1e-4,o),c=Math.floor(l),d=zw(t,o,i),p=l-Math.floor(l);return{audioNowSec:t,wallNowMs:n,bpm:r,quantizeGrid:e.quantizeGrid,quantizeReferenceBars:a,quantizeStepSec:o,anchorSec:i,absoluteStepFloat:l,absoluteStepIndex:c,nextStepDueSec:d,phase01:p,source:e.audioCtx?.currentTime===t?"audio-context":"visual-fallback",laneId:e.laneId}}function n3(e,t){e.current=t.anchorSec}const Lb="dust_chime",r3="fm_bell",_he=new Set(gS.map(e=>e.value));function BT(e){if(!e)return{kind:"preset",presetId:Lb,selectionId:Lb};if(e.startsWith("resident-elastic-sample:"))return{kind:"sample",sampleId:e.slice(24),fallbackPresetId:r3,selectionId:e,elasticPitchStable:!0};if(e.startsWith("resident-sample:"))return{kind:"sample",sampleId:e.slice(16),fallbackPresetId:r3,selectionId:e,elasticPitchStable:!1};if(e.startsWith("sample:"))return{kind:"sample",sampleId:e.slice(7),fallbackPresetId:Lb,selectionId:e,elasticPitchStable:!1};if(_he.has(e))return{kind:"preset",presetId:e,selectionId:e};const t=LF(e);return t?.particlePresetId?{kind:"preset",presetId:t.particlePresetId,selectionId:e}:{kind:"preset",presetId:Lb,selectionId:Lb}}function jH(e){const t=BT(e);return t.kind==="preset"?t.presetId:t.fallbackPresetId}function DT(e,t,n){return Math.max(t,Math.min(n,e))}function GH(e,t){return!e||!Number.isFinite(e)?t:DT(e,24,6e3)}function zhe(e){const t=(typeof e.octaveHeld==='number'?e.octaveHeld:e.octaveHeld?(typeof __XenHoldInterval==='undefined'?2:__XenHoldInterval.factor()):1)/* UI-HOLD-INTERVAL-01: Backspace / right-click hold interval */*(typeof __XenOctaves==='undefined'?1:__XenOctaves.factor(e.sourceLane??'wave')),n=e.openKeyboardPitch&&Number.isFinite(e.baseFreq)&&e.baseFreq>0?e.baseFreq/2*t:GH(e.baseFreq/2*t,220),r=e.isSector?(e.openKeyboardPitch?n*1.5:DT(n*1.5,24,6e3)):n;return{rootFreq:n,playbackFreq:r,octaveScalar:t}}function NT(e){const t=GH(e.rootFreq,220),n=e.minHz??40,r=e.maxHz??2400;return{rootFreq:t,playbackFreq:DT(t*e.ratio*(typeof __XenOctaves==='undefined'?1:__XenOctaves.factor('particle')),n,r),ratio:e.ratio}}function jhe(e){const t=NT({rootFreq:e.rootFreq,ratio:e.ratio,minHz:e.minHz,maxHz:e.maxHz});return{dueTime:e.dueTime,freq:t.playbackFreq,rootFreq:t.rootFreq,amp:e.amp,preset:e.preset,x:e.x,y:e.y,waveGain:e.waveGain,targetKind:"particle"}}function Ghe(e){const t=BT(e);return t.kind==="sample"?{kind:"sample",selectionId:t.selectionId,sampleId:t.sampleId,fallbackPresetId:t.fallbackPresetId,synthPresetId:t.fallbackPresetId,elasticPitchStable:!!t.elasticPitchStable}:{kind:"synth",selectionId:t.selectionId,synthPresetId:t.presetId}}// P4: shutdown is an explicit control command, never a new particle hit.
// Invalidate only particle decode intent; shared context/beat leases stay live.
function __xenRetireParticleTraffic(refs){
 const state=refs.nexusRefs.current,params=refs.nexusParamsRef?.current;
 state.__xenParticlePowerActive=false;
 if(params){
  if(!Object.hasOwn(params,'__xenParticleSourceRevision'))Object.defineProperty(params,'__xenParticleSourceRevision',{value:0,writable:true,configurable:true});
  params.__xenParticleSourceRevision++;
 }
 for(const agent of state.agents??[]){
  agent.lastAudioIntentHit=0;agent.lastAudioIntentAudioTimeSec=undefined;agent.lastAudioIntentGain=0;
  agent.lastAudioIntentX=agent.x;agent.lastAudioIntentY=agent.y;
 }
 Hhe(refs);
}
function HH(e){const t=e.lastAudioIntentHit??e.lastHit??0;return Number.isFinite(t)?t:0}function a3(e){return(e.nexusRefs.current.agents??[]).map(t=>HH(t))}function Hhe(e){Uce(e,"quantized-collision-runtime-stop-raf"),rM(e,"quantized-collision-runtime-stop-interval"),e.waveCollisionQueueRef.current=[],e.particleQuantizeSeenRef.current=[]}function Vhe(e,t,n){return LT({audioPressureBias:n,dueCount:e,retainedCount:t})}function Whe(e){const{audioCtx:t,room:n,refs:r}=e;if(!t||n!=="RESONANCE")return()=>{};const a=()=>Hhe(r);if(e.nexusActive===false){a();return a;}if(!__xenLiveGridParams(r.nexusParamsRef.current).quantizeOn)return a(),a;r.waveCollisionQueueRef.current=[],r.particleQuantizeSeenRef.current=a3(r);const o=()=>{if(r.nexusRefs.current.__xenParticlePowerActive===false){a();return;}const s=__xenLiveGridParams(r.nexusParamsRef.current),l=doe(s.agentEnabled,s.particleMute);if(!s.quantizeOn){E2(r,o,{stage:"loop-continue-disabled",quantizeGrid:e.quantizeGrid,gridTempoBpm:e.gridTempoBpm});return}const c=r.nexusRefs.current.agents??[];r.particleQuantizeSeenRef.current.length!==c.length&&(r.particleQuantizeSeenRef.current=a3(r));const d=sM({audioCtx:t,bpm:e.gridTempoBpm,quantizeGrid:e.quantizeGrid,quantizeReferenceBars:e.quantizeReferenceBars,currentAnchorSec:r.quantizeAnchorRef.current,liveTempo:!0});n3(r.quantizeAnchorRef,d);const p=d.audioNowSec,f=d.quantizeStepSec,b=d.anchorSec,g=e.freqFromY(r.nexusRefs.current.cursorY),y=e.getParticlePolicy?.(),x=LT({audioPressureBias:e.getAudioPressureBias?.()??0,retainedCount:r.waveCollisionQueueRef.current.length,activeAgentCount:c.length});for(let A=0;A<c.length;A+=1){const M=HH(c[A]),v=r.particleQuantizeSeenRef.current[A]??0;if(!Number.isFinite(M)||M<=v||(r.particleQuantizeSeenRef.current[A]=M,!(l[A]??!0)))continue;const w=e.clamp(c[A].lastAudioIntentGain??c[A].lastHitGain??1,0,1),k=s.particleVolume*(s.agentVolumes[A]??1)*Math.pow(w,2.2),E=jH(s.particlePreset)==="crystal_bowl"?Math.min(k,.24):k,F=`particle:${A}`,L=Number.isFinite(c[A].lastAudioIntentAudioTimeSec??NaN)?Number(c[A].lastAudioIntentAudioTimeSec):Number.isFinite(c[A].lastHitAudioTimeSec??NaN)?Number(c[A].lastHitAudioTimeSec):p-Math.max(0,(performance.now()-M)/1e3),B=bhe({policy:y?.quantization,pressureBias:x,nowSec:p,eventTimeSec:L,bpm:e.gridTempoBpm,anchorSec:b,getAnchoredDueTime:zw}),O=B.decision.active?{dueTime:B.dueTime,macroDueTime:B.macroDueTime}:_H({nowSec:p,stepSec:f,anchorSec:b,sourceKey:F,targetKind:"particle",eventTimeSec:L});zH(r.waveCollisionQueueRef.current,{agentIndex:A,...jhe({dueTime:O.dueTime,rootFreq:g,ratio:c[A].ratio,amp:E,preset:s.particlePreset,x:c[A].lastAudioIntentX??c[A].lastHitX??c[A].x,y:c[A].lastAudioIntentY??c[A].lastHitY??c[A].y,waveGain:w,minHz:40,maxHz:2400}),sourceKey:F,macroDueTime:O.macroDueTime})}E2(r,o,{stage:"loop-continue",quantizeGrid:e.quantizeGrid,gridTempoBpm:e.gridTempoBpm})};E2(r,o,{stage:"loop-start",quantizeGrid:e.quantizeGrid,gridTempoBpm:e.gridTempoBpm});let i=Ii(t);return Kce(r,()=>{if(r.nexusRefs.current.__xenParticlePowerActive===false){a();return;}if(!__xenLiveGridParams(r.nexusParamsRef.current).quantizeOn){r.waveCollisionQueueRef.current.length=0;return}const s=Ii(t),l=The({currentTimeSec:s,previousFlushTimeSec:i});i=s;const c=s+.02,d=sM({audioCtx:t,bpm:e.gridTempoBpm,quantizeGrid:e.quantizeGrid,quantizeReferenceBars:e.quantizeReferenceBars,currentAnchorSec:r.quantizeAnchorRef.current,liveTempo:!0});n3(r.quantizeAnchorRef,d);const p=r.waveCollisionQueueRef.current,f=[];let b=0;for(let v=0;v<p.length;v+=1){const w=p[v];if(w.dueTime<=c){if(l&&Lhe({dueTime:w.dueTime,currentTimeSec:s})){ea(w.targetKind==="resident"?"resident-synth-tone":"particle-synth-tone","voice-rejected",1),fr("safe-envelope-stale-dropped",1);continue}f.push(w)}else p[b]=w,b+=1}if(f.length===0){b!==p.length&&(p.length=b);return}p.length=b,f.sort((v,w)=>w.amp-v.amp);const g=e.getParticlePolicy?.(),y=Vhe(f.length,b,e.getAudioPressureBias?.()??0),x=She(g,y);x.maxTotal<=4?fr("flush-reduced-to-4",1):x.maxTotal<=5&&fr("flush-reduced-to-5",1),x.maxResidents<=1&&fr("resident-reduced-to-1",1);let A=0,M=0;for(const v of f){if(moe(v.targetKind,r.nexusParamsRef.current.particleMute))continue;const w=v.targetKind==="resident"&&M>=x.maxResidents,R=A>=x.maxTotal;if(w||R)continue;const k=r.nexusParamsRef.current.echoOn&&r.nexusRefs.current.delayNode?r.nexusRefs.current.delayNode:void 0;e.playNexusAgentTone(v.freq,v.amp,k,v.dueTime,v.preset,v.targetKind==="resident"?void 0:{x:v.x,y:v.y},v.targetKind,v.rootFreq,{agentIndex:v.agentIndex}),A+=1,v.targetKind==="resident"&&(M+=1)}},20,{quantizeGrid:e.quantizeGrid,gridTempoBpm:e.gridTempoBpm}),a}function qhe(){return new Error("IndexedDB not available")}function Qhe(){return typeof indexedDB<"u"}function NS(e) {
 return new Promise((resolve,reject)=>{
  if(!Qhe()){reject(qhe());return;}
  let settled=false;const request=indexedDB.open(e.dbName,e.version??1);
  request.onupgradeneeded=()=>{const db=request.result;e.upgrade?.(db);if(!db.objectStoreNames.contains(e.storeName))db.createObjectStore(e.storeName,{keyPath:e.keyPath??"id"});};
  request.onblocked=()=>{settled=true;const error=new Error("Persistent storage is blocked by another open version.");error.name="BlockedError";reject(error);};
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();if(settled){db.close();return;}settled=true;resolve(db);};
  request.onerror=()=>{settled=true;reject(request.error??new Error(e.openErrorMessage??"Failed to open IndexedDB"));};
 });
}
/* Request success precedes durable commit. Own the connection through the
   transaction's final event, including a late abort after request success. */
async function __xenIDBTransaction(schema,mode,operation,message) {
 const db=await NS(schema);
 return new Promise((resolve,reject)=>{
  let tx,request,result,requestError,settled=false;
  const finish=(error)=>{if(settled)return;settled=true;db.close();if(error)reject(error);else resolve(result);};
  try{
   tx=db.transaction(schema.storeName,mode);
   tx.oncomplete=()=>finish(requestError);
   tx.onabort=()=>{const error=tx.error??requestError??new DOMException(message??"IndexedDB transaction aborted","AbortError");finish(error);};
   tx.onerror=()=>{requestError=tx.error??request?.error??requestError;};
   request=operation(tx.objectStore(schema.storeName));
   // P3.8: batch plans enqueue multiple put/delete requests and return no
   // single request. Their outcome is the transaction's oncomplete/onabort.
   if(request){
     request.onsuccess=()=>{result=request.result;};
     request.onerror=()=>{requestError=request.error??new Error(message??"IndexedDB request failed");};
   }
  }catch(error){try{tx?.abort();}catch{}finish(error);}
 });
}async function em(e,t){return await __xenIDBTransaction(e,"readonly",store=>store.getAll(),t)??[];}async function Uhe(e,t,n){return await __xenIDBTransaction(e,"readonly",store=>store.get(t),n)??null;}async function bg(e,t,n){await __xenIDBTransaction(e,"readwrite",store=>store.put(t),n);}async function OS(e,t,n){await __xenIDBTransaction(e,"readwrite",store=>store.delete(t),n);}async function Khe(e,t){await __xenIDBTransaction(e,"readwrite",store=>store.clear(),t);}
/* DRUM-LANE-EQ-01: one versioned, neutral-by-default lane EQ contract.
 * Lane settings live in canonical Drum Config and Sample Slots; no second DB.
 * All implementations use low shelf 160 Hz, peak 1 kHz Q=1, high shelf 5 kHz,
 * gain ±12 dB. Zero/disabled is a true bypass. */
/* DRUM-LANE-EQ-03 · one canonical lane state. Historical v1 stays acoustically
 * bit-compatible until a lane is explicitly edited as a static paint EQ.
 * The v2 graph is the same 360-sample MWCM curve and original XenSonar
 * raster-band planner; there is NO A/B curve or morph state per lane. */
const __f52EQNormalizeCache=new WeakMap();
const __f52EQNeutralCurve=Object.freeze(Array(360).fill(0));
function __f52EQNormalize(value){
 const row=value&&typeof value==='object'?value:{};
 if(__f52EQNormalizeCache.has(row))return __f52EQNormalizeCache.get(row);
 const clamp=(v,lo,hi,f=0)=>Number.isFinite(Number(v))?Math.max(lo,Math.min(hi,Number(v))):f;
 let normalized;
 if(row.schema==='drum-lane-eq-v2'){
  const source=Array.isArray(row.curve)&&row.curve.length>1?row.curve:__f52EQNeutralCurve;
  const curve=Array.from({length:360},(_,i)=>clamp(source[Math.round(i*(source.length-1)/359)],-1,1));
  normalized={schema:'drum-lane-eq-v2',enabled:row.enabled===true,
   bands:Math.round(clamp(row.bands,4,24,12)),curve};
 }else{
  normalized={schema:'drum-lane-eq-v1',enabled:row.enabled===true,
   lowDb:clamp(row.lowDb,-12,12),midDb:clamp(row.midDb,-12,12),highDb:clamp(row.highDb,-12,12)};
 }
 __f52EQNormalizeCache.set(row,normalized);
 __f52EQNormalizeCache.set(normalized,normalized);
 return normalized;
}
function __f52EQActive(value){
 const eq=__f52EQNormalize(value);
 return eq.enabled&&(eq.schema==='drum-lane-eq-v2'
  ?eq.curve.some(v=>Math.abs(v)>1e-6)
  :Math.abs(eq.lowDb)>1e-6||Math.abs(eq.midDb)>1e-6||Math.abs(eq.highDb)>1e-6);
}
function __f52EQRead(lane){
 const m=__mlSharedDrumMachine,s=m.snapshot,e=m.liveEdit;
 if(__f52SampleLanes.includes(lane)){
  const grid=__f52EnsureDrumGrid(e?.grid||__mlGridFromSelection(s));return __f52EQNormalize(grid.sampleSlots[lane]?.eq);
 }
 const settings=e?.laneSettings||s?.exported?.laneSettings||s?.laneSettings||{};
 return __f52EQNormalize(settings[lane]?.eq);
}
function __f52EQSet(lane,change){
 if(!Object.hasOwn(__f52DrumLaneNames,lane))return;
 const m=__mlSharedDrumMachine,s=m.snapshot,edit=m.liveEdit;
 const before=__f52EQRead(lane),next=__f52EQNormalize({...before,...change});
 if(JSON.stringify(before)===JSON.stringify(next))return;
 if(!__f52SampleLanes.includes(lane))__XenDrumSessionWorkspace.rememberEQ(lane,next);
 if(__f52SampleLanes.includes(lane)){
  const grid=__f52EnsureDrumGrid(edit?.grid||__mlGridFromSelection(s));
  grid.sampleSlots[lane]={...grid.sampleSlots[lane],eq:next};__f52CommitSharedDrumGrid(grid);
 }else{
  const settings={...(edit?.laneSettings||s?.exported?.laneSettings||s?.laneSettings||{})};
  settings[lane]={...Z0[lane],...settings[lane],eq:next};
  const grid=__f52EnsureDrumGrid(edit?.grid||__mlGridFromSelection(s));grid.useCustom=true;
  m.setLiveEdit({grid,kit:edit?.kit||s?.kit||'standard',
   laneKitOverrides:edit?.laneKitOverrides||s?.exported?.laneKitOverrides||s?.laneKitOverrides||{},laneSettings:settings});
 }
 // Original coalesced preview controller. No eager PCM render per pointer sample.
 __xenDrumVolumeCommit.touch();
}
/* Original right-side EQ planner, not a parallel filter design. One source
 * curve, no per-lane B curve, and never an EQ device/Worker per lane. A plan is
 * memoized by normalized lane-config identity and sample rate. */
const __f52EQStaticPlans=new WeakMap();
function __f52EQStaticPlan(rawEq,rate){
 const eq=__f52EQNormalize(rawEq);if(eq.schema!=='drum-lane-eq-v2')return null;
 let rates=__f52EQStaticPlans.get(eq);if(!rates){rates=new Map();__f52EQStaticPlans.set(eq,rates)}
 const sampleRate=Math.max(8000,Math.min(192000,Number(rate)||48000));
 if(rates.has(sampleRate))return rates.get(sampleRate);
 const cfg=__XenEQ.clean({a:eq.curve,b:eq.curve,morph:0,enabled:eq.enabled,
  bands:eq.bands,mode:'raster',low:-36,high:12,manualCenters:[]});
 const plan=__XenEQ.peekPlan(cfg,sampleRate,'drum-lane-static-preview');
 const result={cfg,plan,filters:plan.filters.slice(0,eq.bands)};
 rates.set(sampleRate,result);return result;
}
function __f52EQStaticFilters(eq,rate){
 const info=__f52EQStaticPlan(eq,rate);
 return info&&__f52EQActive(eq)?info.filters:[];
}
/* Live / OfflineAudioContext Biquad bus uses the SAME filter frequencies,
 * gains and Q as the canonical raster planner. No preview-only EQ. When band
 * count changes, the previous bus is retired outside the audio render thread. */
const __f52DrumEQContexts=new WeakMap();
function __f52DrumEQBus(ctx,master,lane,rawEq,at=0){
 const eq=__f52EQNormalize(rawEq);
 if(!__f52EQActive(eq))return master;
 if(!ctx||typeof ctx.createBiquadFilter!=='function')throw Error('Drum lane EQ requires native BiquadFilter');
 let buses=__f52DrumEQContexts.get(ctx);if(!buses){buses=new WeakMap();__f52DrumEQContexts.set(ctx,buses)}
 let lanes=buses.get(master);if(!lanes){lanes=new Map();buses.set(master,lanes)}
 let bus=lanes.get(lane);
 const sampleRate=ctx.sampleRate||48000;
 const filters=eq.schema==='drum-lane-eq-v2'
  ?__f52EQStaticFilters(eq,sampleRate).filter(f=>Math.abs(f.gain)>1e-6).map(f=>({type:'peaking',hz:f.frequency,gain:f.gain,q:f.q}))
  :[{type:'lowshelf',hz:160,gain:eq.lowDb,q:null},{type:'peaking',hz:1000,gain:eq.midDb,q:1},{type:'highshelf',hz:5000,gain:eq.highDb,q:null}];
 const topology=eq.schema+':'+filters.length;
 if(!bus||bus.topology!==topology){
  const nodes=filters.map(f=>{const node=ctx.createBiquadFilter();node.type=f.type;return node});
  nodes.forEach((node,index)=>node.connect(nodes[index+1]||master));
  const old=bus;
  bus={topology,nodes,retiring:old?.retiring||[]};lanes.set(lane,bus);
  if(old){
   bus.retiring.push(old.nodes);
   // Preserve existing voices while their outgoing PCM completes. Bound
   // obsolete paths independently of the current filter chain.
   if(bus.retiring.length>2){for(const node of bus.retiring.shift())try{node.disconnect()}catch{}}
   setTimeout(()=>{const index=bus.retiring.indexOf(old.nodes);if(index>=0)bus.retiring.splice(index,1);
    for(const node of old.nodes)try{node.disconnect()}catch{}},30000);
  }
 }
 const time=Math.max(ctx.currentTime||0,Number.isFinite(at)?at:0),maxHz=sampleRate*.47;
 filters.forEach((f,index)=>{
  const node=bus.nodes[index];node.frequency.setValueAtTime(Math.min(maxHz,f.hz),time);
  if(f.q!==null&&f.q!==undefined)node.Q.setValueAtTime(Math.max(.1,Math.min(40,f.q||1)),time);
  node.gain.setValueAtTime(f.gain,time);
 });
 return bus.nodes[0]||master;
}
/* Original RBJ coefficient family extended only to accept the existing
 * canonical plan's peaking Q. With Q=1 the v1 coefficients are unchanged. */
function __f52EQCoefficients(type,freq,db,rate,q=1){
 const A=Math.pow(10,db/40),w=2*Math.PI*Math.min(freq,rate*.47)/rate,cs=Math.cos(w),sn=Math.sin(w);
 let b0,b1,b2,a0,a1,a2;
 if(type==='peak'){
  const alpha=sn/(2*Math.max(.1,Math.min(40,q)));
  b0=1+alpha*A;b1=-2*cs;b2=1-alpha*A;a0=1+alpha/A;a1=-2*cs;a2=1-alpha/A;
 }else{
  const alpha=sn/2*Math.sqrt(2),beta=2*Math.sqrt(A)*alpha;
  if(type==='low'){
   b0=A*((A+1)-(A-1)*cs+beta);b1=2*A*((A-1)-(A+1)*cs);b2=A*((A+1)-(A-1)*cs-beta);
   a0=(A+1)+(A-1)*cs+beta;a1=-2*((A-1)+(A+1)*cs);a2=(A+1)+(A-1)*cs-beta;
  }else{
   b0=A*((A+1)+(A-1)*cs+beta);b1=-2*A*((A-1)+(A+1)*cs);b2=A*((A+1)+(A-1)*cs-beta);
   a0=(A+1)-(A-1)*cs+beta;a1=2*((A-1)-(A+1)*cs);a2=(A+1)-(A-1)*cs-beta;
  }
 }
 return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
}
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
function* __f52DrumBiquadKernel(channels,banks){
 for(const samples of channels){
  for(const [b0,b1,b2,a1,a2] of banks){
   let z1=0,z2=0;
   for(let pass=0;pass<2;pass++){
    for(let start=0;start<samples.length;start+=4096){
     const end=Math.min(samples.length,start+4096);
     for(let i=start;i<end;i++){
      const x=samples[i],y=b0*x+z1;
      z1=b1*x-a1*y+z2;z2=b2*x-a2*y;
      if(pass===1)samples[i]=Number.isFinite(y)?y:0;
     }
     yield;
    }
   }
  }
 }
 return channels;
}
function __f52DrumEQCoefficientsFor(rawEq,rate){
 const eq=__f52EQNormalize(rawEq);
 if(!__f52EQActive(eq))return [];
 return eq.schema==='drum-lane-eq-v2'
  ?__f52EQStaticFilters(eq,rate).filter(f=>Math.abs(f.gain)>1e-6).map(f=>__f52EQCoefficients('peak',f.frequency,f.gain,rate,f.q))
  :[['low',160,eq.lowDb],['peak',1000,eq.midDb],['high',5000,eq.highDb]]
   .filter(row=>Math.abs(row[2])>1e-6).map(row=>__f52EQCoefficients(...row,rate));
}
function __f52FilterRawLanePCM(channels,rawEq,rate){
 const banks=__f52DrumEQCoefficientsFor(rawEq,rate);
 const job=__f52DrumBiquadKernel(channels,banks);
 for(let current=job.next();!current.done;current=job.next()){}
 return channels;
}
/* DRUM-LANE-EQ-03 Budget gate: the new STATIC multi-band Raw PCM is filtered
 * on a separate worker, never inside the immediate drum-stem scheduling turn.
 * A single Worker per offline render, 3ms CPU slices with cooperative rests;
 * if Blob Workers are unavailable, same kernel yields on the main thread.
 * A v1 EQ is intentionally never sent through this new path. */
function __f52DrumEQAbort(){return new DOMException('Drum EQ render superseded','AbortError')}
async function __f52DrumEQFallback(tasks,signal){
 for(const task of tasks){
  const run=__f52DrumBiquadKernel(task.channels,task.banks);
  let state=run.next();
  while(!state.done){
   if(signal?.aborted)throw __f52DrumEQAbort();
   await new Promise(resolve=>setTimeout(resolve,0));
   state=run.next();
  }
 }
 return tasks;
}
async function __f52DrumEQWorker(tasks,signal){
 if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function')
  throw Error('Static Drum EQ Worker unavailable');
 const workerCode=`'use strict';\nconst __f52DrumBiquadKernel=${__f52DrumBiquadKernel.toString()};
self.onmessage=async event=>{
 try{
  const tasks=event.data.tasks;
  let start=performance.now();
  for(const task of tasks){
   const job=__f52DrumBiquadKernel(task.channels,task.banks);let step=job.next();
   while(!step.done){
    if(performance.now()-start>3){await new Promise(resolve=>setTimeout(resolve,6));start=performance.now()}
    step=job.next();
   }
  }
  self.postMessage({ok:true,tasks},tasks.flatMap(t=>t.channels.map(c=>c.buffer)));
 }catch(error){self.postMessage({ok:false,error:String(error?.message||error)})}
};`;
 const spawned=globalThis.__XenWorker.spawn(workerCode);
 const worker=spawned.worker;
 try{
  return await new Promise((resolve,reject)=>{
   let done=false;const complete=(error,result)=>{if(done)return;done=true;signal?.removeEventListener?.('abort',onAbort);
    if(error)reject(error);else resolve(result)};
   const onAbort=()=>complete(__f52DrumEQAbort());
   if(signal?.aborted){onAbort();return}
   signal?.addEventListener?.('abort',onAbort,{once:true});
   worker.onerror=event=>{event.preventDefault();complete(Error('Static Drum EQ Worker crashed'))};
   worker.onmessage=event=>{if(event.data?.ok)complete(null,event.data.tasks);
    else complete(Error(event.data?.error||'Static Drum EQ Worker failed'))};
   // Transfer COPIES, never the only unfiltered source. Failures can recover.
   const copies=tasks.map(t=>({lane:t.lane,banks:t.banks,channels:t.channels.map(c=>new Float32Array(c))}));
   worker.postMessage({tasks:copies},copies.flatMap(t=>t.channels.map(c=>c.buffer)));
  });
 }finally{spawned.dispose()}
}
let __f52StaticDrumEQTail=Promise.resolve();
async function __f52FinishStaticDrumEQ(buffer,tasks,signal){
 // One non-realtime EQ render at a time across preview/export/recording.
 // This prevents competing PCM-filter workers from saturating the CPU.
 const previous=__f52StaticDrumEQTail;
 let release;
 __f52StaticDrumEQTail=new Promise(resolve=>{release=resolve});
 await previous;
 try{
 if(!tasks.length)return buffer;
 if(signal?.aborted)throw __f52DrumEQAbort();
 const all=[];
 for(const task of tasks){
  if(signal?.aborted)throw __f52DrumEQAbort();
  all.push({lane:task.lane,channels:task.channels,banks:__f52DrumEQCoefficientsFor(task.eq,buffer.sampleRate)});
  // One band plan per task, yield before calculating the next lane's plan.
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 let filtered;
 try{filtered=await __f52DrumEQWorker(all,signal)}
 catch(error){
  if(signal?.aborted||error?.name==='AbortError')throw error;
  console.warn('[xensonar][drum-static-eq] Worker fallback:',error?.message||error);
  filtered=await __f52DrumEQFallback(all,signal);
 }
 const output=[buffer.getChannelData(0),buffer.getChannelData(Math.min(1,buffer.numberOfChannels-1))];
 for(const task of filtered){
  if(signal?.aborted)throw __f52DrumEQAbort();
  for(let channel=0;channel<2;channel++){
   const src=task.channels[channel],dst=output[channel];
   if(src.length>dst.length)throw Error('Static Drum EQ stem exceeds destination');
   for(let start=0;start<src.length;start+=8192){
    for(let i=start,end=Math.min(src.length,start+8192);i<end;i++)dst[i]+=src[i];
    if(start+8192<src.length)await new Promise(resolve=>setTimeout(resolve,0));
   }
  }
 }
 return buffer;
 }finally{release()}
}

const Z0={kick:{level:1,decay:1,pan:0,chokeGroup:"none"},snare:{level:1,decay:1,pan:0,chokeGroup:"none"},hatClosed:{level:1,decay:1,pan:-.12,chokeGroup:"hat"},hatOpen:{level:1,decay:1,pan:.14,chokeGroup:"hat"},clap:{level:1,decay:1,pan:.08,chokeGroup:"none"},perc:{level:1,decay:1,pan:.18,chokeGroup:"none"}},VH=Object.keys(Z0),N2=(e,t,n)=>Math.min(n,Math.max(t,e)),O2=(e,t)=>typeof e=="number"&&Number.isFinite(e)?e:t;function tm(e){const t=e??Z0;return Object.fromEntries(VH.map(n=>[n,{...Z0[n],...t?.[n]??{}}]))}function yg(e){if(!e||typeof e!="object")return tm();const t=e;return Object.fromEntries(VH.map(n=>{const r=Z0[n],a=t[n];if(!a||typeof a!="object")return[n,{...r}];const o=a,i=o.chokeGroup==="hat"?"hat":"none";return[n,{level:N2(O2(o.level,r.level),0,2),decay:N2(O2(o.decay,r.decay),.25,2),pan:N2(O2(o.pan,r.pan),-1,1),chokeGroup:i,muted:o.muted===true,eq:__f52EQNormalize(o.eq)}]}))}function OT(e){return e.laneSettings?.[e.laneId]??Z0[e.laneId]}const kI=(e,t,n)=>Math.min(n,Math.max(t,e)),$he=1,Xhe=32;function No(e){return Number.isFinite(e)?Math.max($he,Math.min(Xhe,Math.round(e))):16}function Yhe(e){return Math.max(.008,Math.min(.06,.36/Math.max(2,No(e)*2)))}function _S(e){const t=No(e);return t<=1?[]:Array.from({length:t-1},(n,r)=>(r+1)/t)}function sl(e,t){const n=No(t);if(n<=1)return[];const r=_S(n),a=Yhe(n),o=Array.isArray(e)?e.slice(0,n-1):[];for(;o.length<n-1;)o.push(r[o.length]??.5);const i=o.map((s,l)=>{const c=l===0?a:0,d=l===n-2?1-a:1;return kI(Number.isFinite(s)?s:r[l],c,d)});for(let s=0;s<i.length;s+=1){const l=s===0?0:i[s-1];i[s]=Math.max(i[s],l+a)}for(let s=i.length-1;s>=0;s-=1){const l=s===i.length-1?1:i[s+1];i[s]=Math.min(i[s],l-a)}return i.map((s,l)=>{const c=l===0?0:i[l-1],d=l===i.length-1?1:i[l+1];return kI(s,c+a,d-a)})}function _T(e,t){return[0,...sl(t,e),1]}function WA(e,t){const n=No(t),r=Math.max(0,Math.min(15,Math.round(e||0)))/16;return Math.max(0,Math.min(n-1,Math.floor(r*n+1e-9)))}function Td(e,t,n,r,a="center"){const o=Math.max(1,Math.round(t||1)),i=No(n),s=o*i,l=Math.max(0,Math.min(s-1,Math.floor(e||0))),c=Math.max(0,Math.min(o-1,Math.floor(l/i))),d=l%i,p=_T(i,r),f=p[d]??0,b=p[d+1]??1,g=a==="start"?f:a==="end"?b:(f+b)*.5;return(c+g)/o}
/* xen-lazy:canonical */
/* Beat-owned sound snapshot: saved in the canonical Drum Config record.
 * No extra localStorage key or persistent DSP graph. Old rows without it stay valid. */
function __xenBeatDrumStyleSafe(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const base=Q9({}),number=(name,min,max)=>Number.isFinite(value[name])?Math.max(min,Math.min(max,value[name])):base[name];
 if(!['edge','softness','air','snap'].some(key=>Number.isFinite(value[key])))return null;
 return {edge:number('edge',0,1),softness:number('softness',0,1),air:number('air',0,1),snap:number('snap',0,1),
  swing:number('swing',0,1),pan:number('pan',-1,1),decayScale:number('decayScale',.2,3),
  chokeGroup:value.chokeGroup==='hat'?'hat':'none'};
}
const zT=["kick","snare","hatClosed","hatOpen","clap","perc"],Pp=(e,t,n)=>Math.min(n,Math.max(t,e)),Ip=(e,t)=>typeof e=="number"&&Number.isFinite(e)?e:t;function Zhe(e,t){if(!e||typeof e!="object")return null;const n=e,r=n.active!==!1;return{id:typeof n.id=="string"&&n.id.trim()?n.id:`layer-${t+1}`,active:r,kit:typeof n.kit=="string"&&n.kit.trim()?n.kit:void 0,levelScale:Pp(Ip(n.levelScale,1),0,2),decayScale:Pp(Ip(n.decayScale,1),.2,3),panOffset:Pp(Ip(n.panOffset,0),-1,1),gradient:Pp(Ip(n.gradient,0),-1,1)}}function PI(e){return{laneId:e.laneId,stepIndex:e.stepIndex,value:Pp(Ip(e.value,0),0,1.25),microOffsetRatio:0,probability:1,decayLock:1,toneLock:1,ratchet:1,flam:0,hall:0,layers:[{id:"primary",active:!0,levelScale:1,decayScale:1,panOffset:0,gradient:0}]}}function WH(e,t,n,r){if(!e||typeof e!="object")return PI({laneId:t,stepIndex:n,value:r});const a=e,o=Array.isArray(a.layers)?a.layers.map((i,s)=>Zhe(i,s)).filter(Boolean):[];return{laneId:t,stepIndex:n,value:Pp(Ip(a.value,r),0,1.25),microOffsetRatio:Pp(Ip(a.microOffsetRatio,0),-.45,.45),probability:Pp(Ip(a.probability,1),0,1),decayLock:Pp(Ip(a.decayLock,1),.2,2),toneLock:Pp(Ip(a.toneLock,1),0,1),ratchet:Math.round(Pp(Ip(a.ratchet,1),1,4)),flam:Pp(Ip(a.flam,0),0,1),hall:Pp(Ip(a.hall,0),0,1),layers:o.length?o:PI({laneId:t,stepIndex:n,value:r}).layers}}function Sg(e,t={}){const n=t.laneOrder?.length?t.laneOrder:zT,r=t.laneSteps??{},a=Math.max(1,Math.round(t.stepCount??Math.max(...n.map(s=>r[s]?.length??0),16)));if(!e||typeof e!="object")return{};const o=e,i={};return n.forEach(s=>{const l=o[s];if(!l||typeof l!="object")return;const c=l,d={};Object.entries(c).forEach(([p,f])=>{const b=Math.max(0,Math.min(a-1,Math.round(Number(p))));if(!Number.isFinite(b))return;const g=r[s]?.[b]??0;d[b]=WH(f,s,b,g)}),Object.keys(d).length&&(i[s]=d)}),i}function efe(e){if(!e)return{};const t={};return Object.keys(e).forEach(n=>{const r=e[n];r&&(t[n]=Object.fromEntries(Object.entries(r).map(([a,o])=>[Number(a),{...o,laneId:n,stepIndex:Number(a),layers:(o.layers??[]).map(i=>({...i}))}])))}),t}function tfe(e,t){const n=Math.max(1,Math.round(t.stepCount||1)),r=Sg(e,{laneOrder:t.laneOrder,stepCount:n}),a={};return t.laneOrder.forEach(o=>{const i=r[o];if(!i)return;const s=Object.fromEntries(Object.entries(i).filter(([l])=>Number(l)>=0&&Number(l)<n).map(([l,c])=>[Number(l),{...c,laneId:o,stepIndex:Number(l),layers:(c.layers??[]).map(d=>({...d}))}]));Object.keys(s).length&&(a[o]=s)}),a}function jT(e){const t=Math.max(1,Math.round(e.bars||1)),n=No(e.segmentsPerBar||Math.round(e.stepCount/t)||16),r=Math.max(n,Math.round(e.stepCount||t*n)),a=e.laneOrder?.length?[...e.laneOrder]:[...zT],o=Object.fromEntries(a.map(i=>[i,Array.from({length:r},(s,l)=>e.laneSteps?.[i]?.[l]??0)]));return{presetSource:e.presetSource||"custom",globalKit:e.globalKit||"dusty_tape",bars:t,segmentsPerBar:n,segmentMarkers:sl(e.segmentMarkers,n),stepCount:r,laneOrder:a,laneSteps:o,laneKitOverrides:bc(e.laneKitOverrides),laneSettings:tm(yg(e.laneSettings)),stepPrograms:Sg(e.stepPrograms,{laneOrder:a,laneSteps:o,stepCount:r})}}function nfe(e,t,n){const r=e.laneSteps[t]?.[n]??0;return WH(e.stepPrograms?.[t]?.[n],t,n,r)}function GT(e,t){e.laneOrder.forEach(n=>{const r=OT({laneId:n,laneSettings:e.laneSettings});(e.laneSteps[n]??[]).forEach((o,i)=>{if(o<=0)return;const s=nfe(e,n,i),sr=Td(i,e.bars,e.segmentsPerBar,e.segmentMarkers,"start"),er=Td(i,e.bars,e.segmentsPerBar,e.segmentMarkers,"end");t({laneId:n,stepIndex:i,value:s.value,startRatio:sr+s.microOffsetRatio/Math.max(1,e.stepCount),stepSpanRatio:Math.max(1e-4,er-sr),probability:s.probability,decayLock:s.decayLock,toneLock:s.toneLock,ratchet:s.ratchet??1,flam:s.flam??0,hall:s.hall??0,laneSettings:r,kit:e.laneKitOverrides[n],layers:s.layers.length?s.layers:PI({laneId:n,stepIndex:i,value:s.value}).layers})})})}function rfe(e,t,n){const r=(t.windowStartRatio%1+1)%1,a=(t.windowEndRatio%1+1)%1,o=a<r||Math.abs(a-r)<1e-9;GT(e,i=>{const s=(i.startRatio%1+1)%1;(o?s>=r||s<a:s>=r&&s<a)&&n({...i,startRatio:s})})}const II={registered:"xensonar:drum-config-registered",updated:"xensonar:drum-config-updated",deleted:"xensonar:drum-config-deleted"};function HT(e,t){return typeof window>"u"||typeof window.dispatchEvent!="function"?!1:(window.dispatchEvent(new CustomEvent(II[e],{detail:t})),!0)}function o3(e,t){if(typeof window>"u")return()=>{};const n=r=>{const a=r;t(a.detail,a)};return window.addEventListener(II[e],n),()=>window.removeEventListener(II[e],n)}const afe="xensonar-drum-config-library",ofe="drumConfigs",ife=64,jw={dbName:afe,storeName:ofe,openErrorMessage:"Failed to open IndexedDB"};let lc={entries:[]};const EI=new Set;let i3=!1;const zS=new Set;function sfe(){EI.forEach(e=>e())}function qH(){return typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`drumcfg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`}function VT(e){return Object.fromEntries(Object.entries(e).map(([t,n])=>[t,[...n]]))}function nm(e){const t=Math.max(1,Math.round(e.bars||1)),n=Math.max(1,Math.min(32,Math.round(e.segmentsPerBar||(e.stepCount?Math.round(e.stepCount/t):16)||16))),r=Math.max(n,Math.round(e.stepCount||t*n));return{...e,name:e.name.trim()||"Drum Config",presetSource:e.presetSource||"custom",drumKit:fg(e.drumKit),bars:t,segmentsPerBar:n,segmentMarkers:Array.isArray(e.segmentMarkers)?[...e.segmentMarkers]:[],stepCount:r,laneOrder:[...e.laneOrder],laneSteps:VT(e.laneSteps),laneKitOverrides:bc(e.laneKitOverrides),laneSettings:tm(yg(e.laneSettings)),drumStyle:__xenBeatDrumStyleSafe(e.drumStyle),stepPrograms:Sg(e.stepPrograms,{laneOrder:e.laneOrder,laneSteps:e.laneSteps,stepCount:r}),sampleSlots:__f52NormalizeSampleSlots(e.sampleSlots),createdAt:Number.isFinite(e.createdAt)?e.createdAt:Date.now(),updatedAt:Number.isFinite(e.updatedAt)?e.updatedAt:Date.now()}}function QH(e){return[...e].sort((t,n)=>n.updatedAt-t.updatedAt).slice(0,ife)}function jS(e){lc={entries:QH(e)},sfe()}async function lfe(){if(typeof indexedDB>"u")return;const t=(await em(jw,"Failed to load drum configs")).filter(r=>!zS.has(r.id)).map(nm),n=new Map;for(const r of t)n.set(r.id,r);for(const r of lc.entries)n.set(r.id,r);jS([...n.values()])}function ch(){i3||(i3=!0,lfe().catch(e=>{console.warn("[xensonar][drum-config-library][hydrate]",e)}))}async function UH(e){typeof indexedDB>"u"||await bg(jw,e,"Failed to persist drum config")}async function cfe(e){typeof indexedDB>"u"||await OS(jw,e,"Failed to delete drum config")}function ufe(e){const t=Date.now();return nm({id:qH(),name:e.name,presetSource:e.matrix.pattern,drumKit:fg(e.drumKit),bars:e.matrix.bars,segmentsPerBar:e.matrix.segmentsPerBar,segmentMarkers:[...e.matrix.segmentMarkers],stepCount:e.matrix.stepCount,laneOrder:[...e.matrix.laneOrder],laneSteps:VT(e.matrix.laneSteps),laneKitOverrides:bc(e.laneKitOverrides),laneSettings:tm(yg(e.laneSettings)),drumStyle:__xenBeatDrumStyleSafe(e.drumStyle),stepPrograms:Sg(e.stepPrograms,{laneOrder:e.matrix.laneOrder,laneSteps:e.matrix.laneSteps,stepCount:e.matrix.stepCount}),sampleSlots:__f52NormalizeSampleSlots(e.sampleSlots||e.matrix.sampleSlots),createdAt:t,updatedAt:t,sourceWorkspace:e.sourceWorkspace})}async function KH(e){ch();const t=nm(e);return zS.delete(t.id),jS([t,...lc.entries.filter(n=>n.id!==t.id)]),await UH(t),HT("registered",{id:t.id,name:t.name,presetSource:t.presetSource}),t}async function dfe(e){const t=ufe(e);return KH(t)}async function mfe(e,t){ch();const n=lc.entries.find(a=>a.id===e);if(zS.delete(e),!n)throw new Error("Drum configuration not found");const r=nm({...n,name:t.name!==void 0&&t.name.trim()||n.name,updatedAt:Date.now()});return jS([r,...lc.entries.filter(a=>a.id!==e)]),await UH(r),HT("updated",{id:r.id,name:r.name}),r}async function $H(e){ch(),zS.add(e),jS(lc.entries.filter(t=>t.id!==e)),await cfe(e),HT("deleted",{id:e})}function tS(){return ch(),lc}function XH(e){return ch(),EI.add(e),()=>EI.delete(e)}
/* xen-lazy:canonical */
function YH(e){return nm({...e,laneOrder:[...e.laneOrder],laneSteps:VT(e.laneSteps),segmentMarkers:[...e.segmentMarkers],laneKitOverrides:bc(e.laneKitOverrides),laneSettings:tm(yg(e.laneSettings)),stepPrograms:Sg(e.stepPrograms,{laneOrder:e.laneOrder,laneSteps:e.laneSteps,stepCount:e.stepCount})})}async function hfe(){return typeof indexedDB>"u"?[]:(await em(jw,"Failed to read drum configs")).filter(t=>!zS.has(t.id)).map(nm)}async function JH(){ch();const e=new Map;try{for(const n of await hfe())e.set(n.id,n)}catch(n){console.warn("[xensonar][drum-config-library][archive-read]",n)}for(const n of lc.entries)e.set(n.id,nm(n));const t=QH([...e.values()]);return jS(t),t.map(YH)}function ffe(e){if(!vt(e))return null;const t=vt(e.aliases)?Object.fromEntries(Object.entries(e.aliases).filter(n=>typeof n[0]=="string"&&typeof n[1]=="string")):{};return{orderedIds:Array.isArray(e.orderedIds)?e.orderedIds.filter(n=>typeof n=="string"):[],hiddenIds:Array.isArray(e.hiddenIds)?e.hiddenIds.filter(n=>typeof n=="string"):[],aliases:t}}function gfe(e,t,n){if(n==="replace"||n==="differential")return{orderedIds:[...t.orderedIds],hiddenIds:[...t.hiddenIds],aliases:{...t.aliases}};const r=a=>Array.from(new Set(a.filter(Boolean)));return{orderedIds:r([...e.orderedIds,...t.orderedIds]),hiddenIds:r([...e.hiddenIds,...t.hiddenIds]),aliases:{...e.aliases,...t.aliases}}}function ZH(e){return vt(e)?{entries:Array.isArray(e.entries)?e.entries.filter(vt).map(n=>nm({id:typeof n.id=="string"?n.id:qH(),name:typeof n.name=="string"?n.name:"Drum Config",presetSource:typeof n.presetSource=="string"?n.presetSource:"custom",drumKit:fg(n.drumKit),bars:typeof n.bars=="number"?n.bars:1,segmentsPerBar:typeof n.segmentsPerBar=="number"?n.segmentsPerBar:16,segmentMarkers:Array.isArray(n.segmentMarkers)?n.segmentMarkers.filter(r=>typeof r=="number"&&Number.isFinite(r)):[],stepCount:typeof n.stepCount=="number"?n.stepCount:16,laneOrder:Array.isArray(n.laneOrder)?n.laneOrder.filter(r=>typeof r=="string"):[],laneSteps:vt(n.laneSteps)?Object.fromEntries(Object.entries(n.laneSteps).map(([r,a])=>[r,Array.isArray(a)?a.filter(o=>typeof o=="number"&&Number.isFinite(o)):[]])):{},laneKitOverrides:bc(n.laneKitOverrides),laneSettings:tm(yg(n.laneSettings)),stepPrograms:Sg(n.stepPrograms,{laneOrder:Array.isArray(n.laneOrder)?n.laneOrder.filter(r=>typeof r=="string"):[],laneSteps:vt(n.laneSteps)?Object.fromEntries(Object.entries(n.laneSteps).map(([r,a])=>[r,Array.isArray(a)?a.filter(o=>typeof o=="number"&&Number.isFinite(o)):[]])):{},stepCount:typeof n.stepCount=="number"?n.stepCount:16}),sampleSlots:__f52NormalizeSampleSlots(n.sampleSlots),createdAt:typeof n.createdAt=="number"?n.createdAt:Date.now(),updatedAt:typeof n.updatedAt=="number"?n.updatedAt:Date.now(),sourceWorkspace:typeof n.sourceWorkspace=="string"?n.sourceWorkspace:void 0})):[],playlist:ffe(e.playlist)}:null}function bfe(e){return ZH(e)}async function yfe(){return{entries:await JH(),playlist:Yl()}}function _2(e){return(e.name??"").trim().toLocaleLowerCase()}/* P3.8: Prepare one complete drum-library mutation before touching storage.
 * One IDB readwrite transaction owns all item deletions and writes. Cache,
 * event notifications and playlist changes happen ONLY after tx.oncomplete.
 * Playlist/localStorage is still outside IDB and cannot be claimed atomic. */
async function Sfe(e){
  const payload=ZH(e.payload);
  if(!payload)return{importedCount:0,skippedCount:0,replacedCount:0,dedupedCount:0,playlistImported:false};
  const existing=await JH();
  const records=e.mode==='replace'?[]:existing;
  const byId=new Map(records.map(row=>[row.id,row]));
  const byName=new Map(records.map(row=>[_2(row),row]));
  const deletes=e.mode==='replace'?existing.map(row=>row.id):[];
  const puts=[];
  let imported=0,skipped=0,replaced=0;
  for(const item of payload.entries){
    const byIdentity=byId.get(item.id)??null;
    if(e.mode==='merge'&&byIdentity){skipped++;continue;}
    const matched=e.mode==='differential'?byIdentity??byName.get(_2(item))??null:null;
    const row=YH({...item,id:matched?.id??item.id,sourceWorkspace:item.sourceWorkspace??'workspace-package'});
    if(matched)replaced++;
    puts.push(row);
    byId.set(row.id,row);byName.set(_2(row),row);imported++;
  }
  if(deletes.length||puts.length){
    await __xenIDBTransaction(jw,'readwrite',store=>{
      for(const id of deletes)store.delete(id);
      for(const row of puts)store.put(row);
    },'Failed to commit drum configuration package atomically');
    // No mutation of in-memory cache before transaction completion.
    for(const id of deletes)zS.add(id);
    for(const row of puts)zS.delete(row.id);
    jS([...byId.values()]);
    for(const id of deletes)HT('deleted',{id});
    for(const row of puts)HT('registered',{id:row.id,name:row.name,presetSource:row.presetSource});
  }
  let playlistImported=false;
  if(payload.playlist){$y(gfe(Yl(),payload.playlist,e.mode));playlistImported=true;}
  else if(e.mode==='replace'){$y({orderedIds:[],hiddenIds:[],aliases:{}});playlistImported=true;}
  return{importedCount:imported,skippedCount:skipped,replacedCount:replaced,dedupedCount:0,playlistImported};
}
async function vfe(e){const{selectedExportedDrumConfig:t}=e;if(!t)return!1;const n=window.prompt("Rename Drum Configuration",t.name);return n==null?!1:(await mfe(t.id,{name:n}),!0)}async function Afe(e){const{selectedExportedDrumConfig:t,currentDrumConfigId:n,updateNParams:r}=e;return t?(await $H(t.id),n()===t.id&&r({drumConfigMode:"preset",drumConfigId:""}),!0):!1}function xfe(){const[,e]=P.useState(0);P.useEffect(()=>{if(typeof window>"u")return;const t=()=>e(r=>r+1),n=QG(t);return window.addEventListener("storage",t),()=>{n(),window.removeEventListener("storage",t)}},[])}function Gw(e){const style=__xenBeatDrumStyleSafe(e.drumStyle);return{drumConfigMode:"exported",drumConfigId:e.id,...xT({drumKit:e.drumKit,laneKitOverrides:e.laneKitOverrides}),...(style?{drumEdge:style.edge,drumSoftness:style.softness,drumAir:style.air,drumSnap:style.snap,grooveSwing:style.swing}:{})}}function Mfe(e,t){return e.find(n=>n.id===t)??null}function wfe(e){const{drumConfigMode:t,drumConfigId:n,selectedExportedDrumConfig:r,exportedDrumConfigs:a}=e;if(t!=="exported"||r)return null;if(a.length>0){const o=a[0]?.id??"",i=a.find(s=>s.id===o)??null;return i&&o!==n?Gw(i):null}return{drumConfigMode:"preset",drumConfigId:""}}function Rfe(e){const{deletedId:t,currentDrumConfigId:n,entries:r}=e;if(t!==n)return null;const a=r.find(i=>i.id!==t)?.id??"",o=r.find(i=>i.id===a)??null;return o?Gw(o):{drumConfigId:"",drumConfigMode:"preset"}}function Cfe(e){return t=>{const n=t.detail;if(n?.id&&e.currentDrumConfigMode()==="exported"&&!e.currentDrumConfigId()){const r=tS().entries.find(a=>a.id===n.id);e.updateNParams(r?Gw(r):{drumConfigId:n.id})}}}function kfe(e){return t=>{const n=t.detail;if(!n?.id)return;const r=Rfe({deletedId:n.id,currentDrumConfigId:e.currentDrumConfigId(),entries:tS().entries});r&&e.updateNParams(r)}}function Pfe(e){return t=>{const n=t.detail;if(!n?.id)return;const r=tS().entries.find(a=>a.id===n.id);e.updateNParams({...r?Gw(r):{drumConfigMode:"exported",drumConfigId:n.id},drumActive:!0})}}function Ife(e){const t=wfe({drumConfigMode:e.drumConfigMode,drumConfigId:e.drumConfigId,selectedExportedDrumConfig:e.selectedExportedDrumConfig,exportedDrumConfigs:e.exportedDrumConfigs});t&&e.updateNParams(t)}function Efe(e){const[t,n]=P.useState(()=>tS());P.useEffect(()=>{const o=XH(()=>n(tS()));return()=>{o()}},[]);const r=P.useMemo(()=>t.entries,[t.entries]),a=P.useMemo(()=>Mfe(r,e),[r,e]);return{drumConfigLibraryState:t,exportedDrumConfigs:r,selectedExportedDrumConfig:a}}function Ffe({drumConfigId:e,drumConfigMode:t,nexusParamsRef:n,updateNParams:r}){const{drumConfigLibraryState:a,exportedDrumConfigs:o,selectedExportedDrumConfig:i}=Efe(e);return P.useEffect(()=>{Ife({drumConfigMode:t,drumConfigId:e,selectedExportedDrumConfig:i,exportedDrumConfigs:o,updateNParams:r})},[t,e,i,o,r]),P.useEffect(()=>{const s=Cfe({currentDrumConfigMode:()=>n.current.drumConfigMode,currentDrumConfigId:()=>n.current.drumConfigId,updateNParams:r}),l=kfe({currentDrumConfigId:()=>n.current.drumConfigId,updateNParams:r}),c=o3("registered",(p,f)=>s(f)),d=o3("deleted",(p,f)=>l(f));return()=>{c(),d()}},[n,r]),P.useEffect(()=>{const s=Pfe({updateNParams:r});return Xd("drumConfigSendRequest",(l,c)=>s(c))},[r]),{drumConfigLibraryState:a,exportedDrumConfigs:o,selectedExportedDrumConfig:i}}function Tfe(e){const t=Ffe(e);return xfe(),t}const eV=120;function tV(e){return e==="double"?.5:e==="half"?2:1}function Hw(e,t){const n=Math.max(1,Number(e?.bars)||1);return Math.max(.25,n*tV(t))}function nV(e){return 60/Math.max(40,e||eV)*4}function Lfe(e,t,n){const bars=Number(e?.bars);return Number.isFinite(bars)&&bars>0&&bars<1?nV(n)*bars*tV(t):Math.max(.25,nV(n)*Hw(e,t))}function Bfe(){return eV}function Dfe(e){const t=Math.max(0,Number(e)||0),n=Math.round(t*100)/100;return Number.isInteger(n)?`${n}`:n.toFixed(2).replace(/\.00$/,"").replace(/0$/,"")}const Nfe=0,s3=16;function Ofe(e,t,n){return Number.isFinite(e)?Math.max(t,Math.min(n,e)):t}function _fe(e){return Math.max(40,Number.isFinite(e)&&e>0?e:108)}function __xenMaterialLoopPhaseSec(plan,attBeats,bpm,elapsedSourceSec=0){
 // ATT is a per-voice cyclic onset shift, not latency on the entire mix.
 // All source loops keep their original loop boundaries, bar count, and playbackRate.
 const span=plan.sourceDurationSec,shift= -(Number.isFinite(attBeats)?attBeats:0)*(60/Math.max(40,bpm))*plan.playbackRate;
 return plan.loopStartSec+(((shift+elapsedSourceSec)%span)+span)%span;
}
function zfe(e){const t=_fe(e.bpm),n=sM({audioCtx:e.audioCtx,bpm:t,quantizeGrid:s3,currentAnchorSec:Nfe,laneId:Gj.MATERIAL_TRACK}),r=n.quantizeStepSec*s3,
 fractional=Number.isFinite(e.entry?.bars)&&e.entry.bars>0&&e.entry.bars<1,
 // Fractional material is a musical span, not a new discrete bar count.
 // Preserve the pre-FMB whole-bar path byte-equivalent in plan arithmetic.
 a=fractional?e.entry.bars*tV(e.timeMode):Hw(e.entry,e.timeMode),
 o=fractional?r*a:Math.max(.25,r*a),
 i=Math.max(.01,Number.isFinite(e.bufferDurationSec)?e.bufferDurationSec:.01),s=Math.max(0,Math.min(i-.01,e.entry.loopStartSec??0)),l=Math.max(s+.01,Math.min(i,e.entry.loopEndSec??i)),c=Math.max(.01,l-s),requiredRate=c/o,
 supported=!fractional||(Number.isFinite(requiredRate)&&requiredRate>=.125&&requiredRate<=8&&o>=.01),
 unsupportedReason=supported?null:`Material Track: ${__xenFormatAudioMaterialBars(e.entry?.bars)} bars needs ${Number.isFinite(requiredRate)?requiredRate.toFixed(3):'invalid'}× playback at ${(o*1e3).toFixed(2)} ms; safe native range is 0.125–8× and >=10 ms`,
 d=Ofe(requiredRate,.125,8),p=Math.max(1e-4,e.volume),f=e.syncToBeat?__XenLiveTempo.alignBar(n.audioNowSec+1e-6,r,t):n.audioNowSec+.01;/* LIVE-TEMPO-01: the bar line of the tempo map (classic formula without a ramp) */return{sharedTime:n,barDurationSec:r,interpretedBars:a,desiredLoopDurationSec:o,loopStartSec:s,loopEndSec:l,sourceDurationSec:c,playbackRate:d,supported,unsupportedReason,requiredRate,gainValue:p,startAtSec:f,syncToBeat:e.syncToBeat}}const rV="material-track:active-audio-source",aV="material-track:active-gain-node",oV="material-track.audio-source",jfe="material-track.gain-node",Gfe="material-track.cache-entry";function WT(e){return String(e.name||e.id||"material").slice(0,96)}function iV(e){return`material-track:cache-entry:${e}`}function Hfe(e,t){return Ya({id:iV(e.id),kind:"cache",subsystem:"material-track",label:Gfe,owner:"material/materialTrackLifecycleRegistry.registerMaterialTrackCacheEntry",meta:{materialId:e.id,materialName:WT(e),durationSec:Number.isFinite(t.duration)?Number(t.duration.toFixed(4)):null,channels:t.numberOfChannels,sampleRate:t.sampleRate}})}function Vfe(e,t="material-track-cache-entry-released"){return si(iV(e),t)}function Wfe(e,t="material-track-cache-cleared"){let n=0;for(const r of e.keys())Vfe(r,t)&&(n+=1);return n}function qfe(e){const{entry:t,loopStart:n,loopEnd:r,playbackRate:a,startAt:o,syncToBeat:i}=e;return Ya({id:rV,kind:"audio-source",subsystem:"material-track",label:oV,owner:"material/materialTrackLifecycleRegistry.registerMaterialTrackAudioSource",meta:{materialId:t.id,materialName:WT(t),loopStart:Number(n.toFixed(4)),loopEnd:Number(r.toFixed(4)),playbackRate:Number(a.toFixed(4)),startAt:Number(o.toFixed(4)),syncToBeat:i}})}function Qfe(e,t){return Ya({id:aV,kind:"audio-node",subsystem:"material-track",label:jfe,owner:"material/materialTrackLifecycleRegistry.registerMaterialTrackGainNode",meta:{materialId:e.id,materialName:WT(e),volume:Number(t.toFixed(4))}})}function sV(e="material-track-audio-source-released"){return si(rV,e)}function lV(e="material-track-gain-node-released"){return si(aV,e)}function Ufe(e,t="material-track-playback-failed"){tH({id:e?`material-track:playback-failed:${e.id}`:void 0,kind:"audio-source",subsystem:"material-track",label:oV,owner:"material/materialTrackLifecycleRegistry.markMaterialTrackPlaybackFailed",reason:t})}/* MIX-PHASE-01: Passive, zero-allocation live WebAudio phase observer for Material Track voices.
   Reads only ctx.currentTime + each running voice's exact audio timeline; adds zero AudioNodes. */
const __XenMaterialLivePhase=(()=>{
 const active=new Map();let headroom=1;
 return Object.freeze({
  /* DJ-CLOCK-01: the Mixing Desk schedules crossfades on the audio clock directly on a voice's level gain.
     Level = headroom × volume (primary: materialLoopVolume, layers: VoiceMix volume). */
  handle(id){const row=id?active.get(id):null;return row&&row.gain&&row.ctx&&row.ctx.state!=='closed'?{gain:row.gain,ctx:row.ctx}:null},
  setHeadroom(h){if(Number.isFinite(h)&&h>0)headroom=h},
  headroom:()=>headroom,
  register(id,gain,info){if(id&&gain)active.set(id,{...info,gain})},
  release(gain){if(!gain)return;for(const [id,row] of active)if(row.gain===gain)active.delete(id)},
  read(id,attBeats=0,muted=false){
   const row=id?active.get(id):null;
   if(!row||muted||!row.ctx||row.ctx.state!=='running')return {state:'idle',progress01:0,bars:row?.bars||1};
   const now=row.ctx.currentTime;
   if(now<row.startAtSec)return {state:'armed',progress01:0,bars:row.bars,waitSec:row.startAtSec-now};
   const dur=Math.max(1e-4,row.duration||1);
   const bpm=Math.max(40,row.bpm||120);
   const elapsed=(typeof __XenLiveTempo!=='undefined'&&typeof __XenLiveTempo.warpElapsed==='function')
    ?__XenLiveTempo.warpElapsed(now,row.originSec,bpm)
    :(now-row.originSec);
   const shift=-(Number.isFinite(attBeats)?attBeats:0)*(60/bpm);
   const raw=elapsed+shift;
   const pos=((raw%dur)+dur)%dur;
   return {state:'playing',progress01:Math.max(0,Math.min(1,pos/dur)),bars:row.bars,loopBeats:dur*bpm/60};
  },
  anyRunning(){
   for(const row of active.values())if(row.ctx&&row.ctx.state==='running')return true;
   return false;
  }
 });
})();
/* MIX-PHASE-02: Passive, zero-allocation live WebAudio phase observer for Root Follow Loop (RFL).
   Mirrors __XenMaterialLivePhase: reads only ctx.currentTime + RFL's real transportAnchor & cycle duration. */
const __XenRflLivePhase=(()=>{
 let cur=null;
 return Object.freeze({
  update(info){
   if(!info||!info.ctx||!(info.durationSec>0)){cur=null;return}
   cur={...info};
  },
  clear(token){if(!cur)return;if(token===undefined||cur.token===token)cur=null},
  snapshot:()=>cur,
  read(){
   if(!cur||!cur.ctx||cur.ctx.state!=='running'||!Number.isFinite(cur.anchorSec)||!(cur.durationSec>0)){
    return {state:'idle',progress01:0,bars:cur?.bars||1,rawBars:cur?.rawBars||null};
   }
   const now=cur.ctx.currentTime;
   if(now<cur.anchorSec)return {state:'armed',progress01:0,bars:cur.bars||1,rawBars:cur.rawBars||null,waitSec:cur.anchorSec-now};
   const dur=Math.max(1e-4,cur.durationSec);
   const bpm=Math.max(40,cur.bpm||108);
   const elapsed=(typeof __XenLiveTempo!=='undefined'&&typeof __XenLiveTempo.warpElapsed==='function')
    ?__XenLiveTempo.warpElapsed(now,cur.anchorSec,bpm)
    :(now-cur.anchorSec);
   const pos=((elapsed%dur)+dur)%dur;
   return {state:'playing',progress01:Math.max(0,Math.min(1,pos/dur)),bars:cur.bars||1,rawBars:cur.rawBars||null,durationSec:dur,entryId:cur.entryId||null};
  }
 });
})();
/* P9-C1: detach ownership immediately, release the complete captured graph after its fade.
   A replacement voice may already own these refs when the old callback runs. */
function cV(refs){const source=refs.sourceRef.current,gain=refs.gainRef.current,pitch=refs.pitchRef?.current,pan=refs.panRef?.current;__XenMaterialLivePhase.release(gain);pan?.__xenMaterialPanOff?.();if(pan)pan.__xenMaterialPanOff=null;refs.sourceRef.current=null;refs.gainRef.current=null;if(refs.pitchRef)refs.pitchRef.current=null;if(refs.panRef)refs.panRef.current=null;source?.__xenMaterialTransportOff?.();if(source)source.__xenMaterialTransportOff=null;if(pitch){pitch.__xenMaterialPitchOff?.();pitch.__xenMaterialPitchOff=null}if(source)sV('material-track-source-stopped');if(gain)lV('material-track-gain-disconnected');__f49FadeAndRelease(gain,.012,()=>{try{source?.__xenLRF5PhaseDispose?.()}catch{}try{source?.stop()}catch{}try{source?.disconnect()}catch{}try{pitch?.disconnect()}catch{}try{pan?.disconnect()}catch{}try{gain?.disconnect()}catch{}gain?.__xenEQDevice?.dispose()})}/* LRF5: detached candidate graph. The published refs remain the audible owner until
 * the candidate has an actual scheduled source, and a source-buffer onset has been
 * estimated. No extra Master destination edges or permanent audio processors. */
function __xenLRF5MaterialShadow(refs,copy=false){
 const wrap=(key)=>({current:copy?refs[key]?.current??null:null});
 return {...refs,sourceRef:wrap('sourceRef'),gainRef:wrap('gainRef'),
  pitchRef:refs.pitchRef?wrap('pitchRef'):null,panRef:refs.panRef?wrap('panRef'):null};
}
/* LRF5.3: compact C1 smoothstep amplitude pair; both curves add to unity.
 * A and B stay on the AudioContext timeline, not the polling / event-loop clock. */
const __xenLRF53CurveUp=Float32Array.from({length:33},(_,i)=>{const u=i/32;return u*u*(3-2*u)});
const __xenLRF53CurveDown=Float32Array.from(__xenLRF53CurveUp,x=>1-x);
function __xenLRF53Fade(param,ctx,at,seconds,level,descending){
 if(ctx.state!=='running'||!(seconds>0))return false;
 const now=ctx.currentTime;
 if(at<now+.002)return false;
 const start=descending?level:0,end=descending?0:level;
 try{
  /* LOOP-EDIT-SMOOTH-01: a fade-IN belongs to a freshly built candidate. Holding its "current" value would hold the GainNode default 1
     (the 0 scheduled a moment ago is not rendered yet): the candidate sounded at full level from its pre-roll until `at` and then
     jumped to 0 = two clicks and a doubled loop at every live bar edit / material handoff. A fade-in holds silence until `at`. */
  if(descending)__f49HoldParam(param,now);else{param.cancelScheduledValues(now);param.setValueAtTime(0,now)}
  // Keep the old level until the intended musical instant.
  // AF01: Firefox (Bug 1752775) retains an in-progress value curve even
   // after cancelScheduledValues/cancelAndHoldAtTime. Material handoffs are
   // interruptible: schedule a C1 smoothstep using cancellable short ramps.
   const shape=descending?__xenLRF53CurveDown:__xenLRF53CurveUp;
   param.setValueAtTime(start,at);
   for(let i=1;i<shape.length;i++){
    param.linearRampToValueAtTime(shape[i]*level,at+seconds*i/(shape.length-1));
   }
  param.setValueAtTime(end,at+seconds+.0001);
  return true;
 }catch{return false}
}
/* LRF5.5: a normal material selection changes on the NEXT schedulable
 * LIVE-ROOM BAR boundary, regardless of the selected material's bar count.
 * Material duration determines its own playback structure, never its handoff
 * deadline. Silence within A or B is intentional composition, not a trigger.
 * A stays audible until the scheduled boundary; B begins at its own bar 1.
 * A boundary that has already entered the 80 ms preparation safety window
 * cannot be reached retroactively: choose the next room bar instead. */
function __xenLRF55NextRoomBar(plan,now,minLeadSec=.080){
 const step=plan?.barDurationSec,anchor=plan?.sharedTime?.anchorSec??0;
 if(!Number.isFinite(step)||!(step>0)||!Number.isFinite(anchor)||!Number.isFinite(now))return null;
 const earliest=now+Math.max(.035,minLeadSec);
 if(typeof __XenLiveTempo!=='undefined'&&__XenLiveTempo.mappedFor(plan?.sharedTime?.bpm))return __XenLiveTempo.alignBar(earliest,step,plan.sharedTime.bpm);/* LIVE-TEMPO-01 */
 const barIndex=Math.max(1,Math.ceil((earliest-anchor)/step-1e-10));
 return anchor+barIndex*step;
}
function __xenLRF5MaterialFadeOld(refs,at,seconds){
 const gain=refs.gainRef.current,ctx=gain?.context;
 if(!gain||!ctx||ctx.state!=='running')return null;
 const prior=Math.max(0,Number(refs.__f35639MaterialVolume??gain.gain.value)||0);
 if(!__xenLRF53Fade(gain.gain,ctx,at,seconds,prior,true))return null
 return ()=>{if(refs.gainRef.current===gain&&ctx.state==='running'){
  __f49HoldParam(gain.gain,ctx.currentTime);gain.gain.setTargetAtTime(prior,ctx.currentTime,.008);
 }};
}
function __xenLRF5MaterialCancelPending(refs){
 const p=refs.__xenLRF5Pending;refs.__xenLRF5Pending=null;
 if(p?.restoreOld)p.restoreOld();
 if(p){p.cancelled=true;if(p.timer!==null)clearTimeout(p.timer);p.releaseProbe?.();if(p.refs)cV(p.refs)}
}
function __xenLRF5MaterialStop(refs){
 if(refs.__xenLRF5DisposeTimer!==undefined){clearTimeout(refs.__xenLRF5DisposeTimer);delete refs.__xenLRF5DisposeTimer}
 __xenLRF5MaterialCancelPending(refs);cV(refs);
}
/* R1 (MT-CHAIN-01): shared Material lane chain, timing-free.
   source -> [pitch] -> gain -> [pan] -> EQ -> route(output). Order and start values
   are exactly those of the Live Material Track ($fe); Room IV clips reuse it with
   their own EQ key, pan binding and output route. */
function __xenMaterialLaneChain(ctx,{source,pitchNode=null,gain,panValue=0,onPan,eqKey,route}){
 source.connect(pitchNode??gain);if(pitchNode)pitchNode.connect(gain);
 const pan=typeof __xenCreateBalancePanner==='function'?__xenCreateBalancePanner(ctx,panValue):(typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():null);
 if(pan){if(!pan.input)pan.pan.value=panValue;gain.connect(pan.input??pan);onPan?.(pan)}
 const eq=__XenEQ.create(ctx,eqKey);
 (pan?.output??pan??gain).connect(eq.input);gain.__xenEQDevice=eq;
 route(eq.output);
 return {pan,eq,output:eq.output};
}
function __xenBoundAudioBufferCache(cache,key,buffer,maxCount=16,maxBytes=128*1024*1024){
 if(!cache||!buffer)return buffer;
 cache.delete(key);
 cache.set(key,buffer);
 let bytes=0;
 for(const b of cache.values())bytes+=(b?.length??0)*(b?.numberOfChannels??1)*4;
 if(cache.size<=maxCount&&bytes<=maxBytes)return buffer;
 for(const [oldKey,oldBuf] of cache){
  if(oldKey===key)continue;
  if(cache.size<=maxCount&&bytes<=maxBytes)break;
  cache.delete(oldKey);
  bytes-=(oldBuf?.length??0)*(oldBuf?.numberOfChannels??1)*4;
 }
 return buffer;
}
/* LOOP-TRIM-LIVE-01: the take's own loop region (the same clamping as zfe) and a whole-bar trim of it. One source bar = the region / its bars,
   so the playback rate of a trimmed loop is exactly the rate of the whole take (a running player can keep it). */
function __xenMaterialNaturalRegion(entry,duration){
 const dur=Math.max(.01,Number.isFinite(duration)?duration:.01),start=Math.max(0,Math.min(dur-.01,entry?.loopStartSec??0)),end=Math.max(start+.01,Math.min(dur,entry?.loopEndSec??dur));
 return {start,end};
}
function __xenMaterialTrimEntry(entry,trim,natural){
 const bars=Math.max(1,Math.round(Number(entry.bars)||1)),bar=(natural.end-natural.start)/bars;
 return {...entry,bars:trim.bars,loopStartSec:natural.start-trim.front*bar,loopEndSec:natural.end+trim.back*bar};
}
/* LOOP-TRIM-LIVE-01: a pure trim of the material that is playing, on the same running phase player: its loop bounds move at the next bar (the
   bar the old handoff would have used, same phase mapping), the playhead goes on. No new graph, no PCM transfer, no crossfade between two players.
   Anything else changed (tempo, time mode, ATT applied, pitch variant, edited PCM, a pending handoff) → false: the regular handoff runs. */
function __xenMaterialLiveCrop({ctx:t,refs:published,entry:n,buffer:c,natural,edit,bpm:r,timeMode:a,syncToBeat:i,volume:o}){
 const gain=published.gainRef.current,rec=gain?.__xenMaterialCrop,timeline=gain?.__xenMaterialTimeline??published.__xenMaterialTimeline;
 if(!rec||!natural||published.__xenLRF5Pending||rec.player.ended||published.sourceRef.current!==rec.player.node||rec.ctx!==t||t.state!=='running'||
    rec.entryId!==n.id||rec.buffer!==c||rec.bpm!==r||rec.timeMode!==a||rec.syncToBeat!==i||timeline?.entryId!==n.id)return false;
 const voice=__XenMaterialVoiceMix.get(n.id);if(rec.attApplied!==voice.attApplied)return false;
 const d=zfe({audioCtx:t,entry:n,bufferDurationSec:c.duration,bpm:r,timeMode:a,volume:o,syncToBeat:i});
 if(d.supported===false||Math.abs(d.playbackRate-rec.playbackRate)>1e-9)return false;
 if(Math.abs(d.loopStartSec-rec.loopStartSec)<1e-9&&Math.abs(d.loopEndSec-rec.loopEndSec)<1e-9)return true;
 const barSec=d.barDurationSec,scale=tV(a);
 const old={beatsPerBar:barSec*r/60,bpm:r,origin:d.sharedTime.anchorSec,bars:Number(timeline.bars)||Math.max(.25,timeline.duration/barSec),
  front:timeline.front??0,back:timeline.back??0,startAt:timeline.startAtSec??timeline.originSec,offset:timeline.offsetSec??0};
 const target={bars:d.interpretedBars,front:(edit?.front??0)*scale,back:(edit?.back??0)*scale};
 const h=__xenRackPhaseHandoff(old,target,t.currentTime+.080);
 if(!Number.isFinite(h.at)||!(h.at>t.currentTime+.060))return false;
 const offset=__xenMaterialLoopPhaseSec(d,voice.att,r,h.offset*d.playbackRate);
 if(!rec.player.crop({loopStartSec:d.loopStartSec,loopEndSec:d.loopEndSec,naturalStartSec:natural.start,naturalEndSec:natural.end},h.at,offset))return false;
 rec.loopStartSec=d.loopStartSec;rec.loopEndSec=d.loopEndSec;
 const originSec=h.at-h.offset,next={entryId:n.id,ctx:t,bpm:r,playbackRate:d.playbackRate,duration:d.desiredLoopDurationSec,originSec,bars:d.interpretedBars,
  front:target.front,back:target.back,startAtSec:h.at,offsetSec:h.offset};
 gain.__xenMaterialTimeline=next;published.__xenMaterialTimeline=next;
 __XenMaterialLivePhase.register(n.id,gain,{ctx:t,originSec,startAtSec:h.at,duration:d.desiredLoopDurationSec,bars:d.interpretedBars,bpm:r});
 qfe({entry:n,loopStart:d.loopStartSec,loopEnd:d.loopEndSec,playbackRate:d.playbackRate,startAt:h.at,syncToBeat:d.syncToBeat});
 try{globalThis.__XenRenderMonitor?.mark('material-live-crop',{id:n.id,at:h.at},t)}catch{}
 (globalThis.__XEN_LOOP_TRIM_LIVE__??=[]).push({id:n.id,at:h.at,loopStartSec:d.loopStartSec,loopEndSec:d.loopEndSec});
 return true;
}
function Kfe(e){const{entries:t,currentId:n,currentActive:r,pendingRegisteredId:a}=e;if(e.preserveCurrentId&&!a)return{patch:null,clearPendingRegisteredId:!1};if(!t.length)return n?{patch:{materialLoopId:"",materialLoopActive:!1},clearPendingRegisteredId:!0}:{patch:null,clearPendingRegisteredId:!0};if(n&&t.some(i=>i.id===n))return{patch:null,clearPendingRegisteredId:!1};const o=a?t.find(i=>i.id===a)?.id??"":"";return{patch:{materialLoopId:o||t[0].id,materialLoopActive:r||!!o},clearPendingRegisteredId:!!o}}async function $fe(e){const{ctx:t,entry:original,quantizeBpm:r,timeMode:a,volume:o,syncToBeat:i,refs:published}=e,
 l=published.tokenRef.current;let s=published;
 // Defer this voice until the Session-specific edited PCM is ready.
 const restoring=__XenRackLiveBarEdits.pendingFor(original.id);
 if(restoring){await restoring;if(published.tokenRef.current!==l||t.state==='closed')return false}
 let edit=__XenRackLiveBarEdits.get(original.id);
 /* LOOP-TRIM-LIVE-01: a pure trim (no added silent bar) plays the ORIGINAL take with narrower loop bounds, like the Wave Editor's Loop Mask:
    no edited PCM, and a running phase player just moves its bounds at the next bar (__xenMaterialLiveCrop). Silent bars still need the edited PCM. */
 const trim=edit&&edit.front<=0&&edit.back<=0?edit:null,pcmEdit=trim?null:edit;
 let n=pcmEdit?{...original,bars:pcmEdit.bars,loopStartSec:0,loopEndSec:pcmEdit.duration}:original;
 // Prepared PCM is copied to the live AudioContext on the control thread.
 // The durable/original decoded-buffer cache is never replaced by an edit.
 let c=pcmEdit?__XenRackLiveBarEdits.bufferFor(t,pcmEdit):s.cacheRef.current.get(n.id);
 if(c&&!pcmEdit){s.cacheRef.current.delete(n.id);s.cacheRef.current.set(n.id,c);}
 if(!c)try{const blob=__materialAudioBlob(n,"material-decode");if(s.tokenRef.current!==l||t.state==="closed")return false;c=globalThis.__XenAudioDecode?.decode?await globalThis.__XenAudioDecode.decode(blob,{ctx:t,name:n.name||"",type:blob.type||""}):await t.decodeAudioData(await blob.arrayBuffer());if(s.tokenRef.current!==l||t.state==="closed")return false;__xenBoundAudioBufferCache(s.cacheRef.current,n.id,c),Hfe(n,c)}catch(g){if(s.tokenRef.current!==l||t.state==="closed")return false;throw Ufe(n,g instanceof Error?g.message:"decode-or-cache-failed"),g}if(s.tokenRef.current!==l)return!1;
// PITCH-HQ-01: a resting pitch plays its pre-rendered loop variant; the lane
// shifter then only covers the difference (zero at rest = exact bypass).
const natural=pcmEdit?null:__xenMaterialNaturalRegion(original,c.duration);
if(trim)n=__xenMaterialTrimEntry(original,trim,natural);
const pitchVariant=__XenMaterialPitchVariants.resolve(t,c,n,n.id,__XenMaterialVoiceMix.get(n.id).pitch);
const pitchBase=pitchVariant?pitchVariant.cents:0;
if(!pitchVariant&&e.liveBarEdit&&!pcmEdit&&__xenMaterialLiveCrop({ctx:t,refs:published,entry:n,buffer:c,natural,edit,bpm:r,timeMode:a,syncToBeat:i,volume:s.__f35639MaterialVolume??o}))return true;
if(pitchVariant){c=pitchVariant.buffer;n=pitchVariant.entry}
// Load processor only at source activation. The native zero-pitch bypass is exact.
const pitchReady=await __XenTimeStablePitch.ensure(t);
if(s.tokenRef.current!==l)return!1;
const phasePlayer=!e.forceNativePhase&&pitchReady?
 await __XenMaterialPhase.create(t,c,()=>published.tokenRef.current===l&&t.state!=='closed'):null;
if(s.tokenRef.current!==l||t.state==='closed'){phasePlayer?.dispose();return false;}
const previousTimeline=published.gainRef.current?.__xenMaterialTimeline??published.__xenMaterialTimeline;
 s=__xenLRF5MaterialShadow(published);const d=zfe({audioCtx:t,entry:n,bufferDurationSec:c.duration,bpm:r,timeMode:a,volume:s.__f35639MaterialVolume??o,syncToBeat:i});
if(d.supported===false){
 phasePlayer?.dispose();
 Ufe(n,d.unsupportedReason);
 console.warn('[xensonar][fractional-material]',d.unsupportedReason);
 return false;
}
const p=phasePlayer?.node??t.createBufferSource(),f=t.createGain();
const hasOld=!!published.gainRef.current&&published.gainRef.current.context===t;
// Switch at the next room BAR, not after the previous material's multi-bar
// cycle. PreviousTimeline is kept solely for same-material phase preservation.
if(hasOld&&d.syncToBeat){
 const nextBar=__xenLRF55NextRoomBar(d,t.currentTime,.080);
 if(nextBar!==null)d.startAtSec=nextBar;
}
const currentVoice=__XenMaterialVoiceMix.get(n.id);
// A change to ATT rephases ONLY this source. Use its original time origin
// so the 4/5/7-bar timeline stays intact; no new wait for a global bar.
const preservePhase=previousTimeline?.entryId===n.id&&previousTimeline?.ctx===t&&
 Math.abs(previousTimeline.playbackRate-d.playbackRate)<1e-6&&
 Math.abs(previousTimeline.duration-d.desiredLoopDurationSec)<1e-6&&previousTimeline.bpm===r;
const liveOrigin=typeof __XenLoopRec!=='undefined'?__XenLoopRec.origin(n.id,t):null;
if(preservePhase||(liveOrigin!==null&&!hasOld))d.startAtSec=t.currentTime+(hasOld?.080:.012);
// The preview's phase mapping now targets the already owned live source.
// Only a real edit of the same currently sounding material requests this handoff.
let liveHandoff=null;
if(e.liveBarEdit&&hasOld&&previousTimeline?.entryId===n.id){
 const barSec=d.barDurationSec,scale=tV(a);
 const previousBars=Number(previousTimeline.bars)||Math.max(.25,previousTimeline.duration/barSec);
 const old={beatsPerBar:barSec*r/60,bpm:r,origin:d.sharedTime.anchorSec,
  bars:previousBars,front:previousTimeline.front??0,back:previousTimeline.back??0,
  startAt:previousTimeline.startAtSec??previousTimeline.originSec,
  offset:previousTimeline.offsetSec??0};
 const target={bars:d.interpretedBars,front:(edit?.front??0)*scale,back:(edit?.back??0)*scale};
 liveHandoff=__xenRackPhaseHandoff(old,target,t.currentTime+.080);
 if(Number.isFinite(liveHandoff.at)&&liveHandoff.at>t.currentTime+.060)d.startAtSec=liveHandoff.at;
 else liveHandoff=null;
}
const transportOrigin=liveHandoff?d.startAtSec-liveHandoff.offset:(preservePhase?previousTimeline.originSec:liveOrigin??d.startAtSec);
const attackPhase=liveHandoff?liveHandoff.offset*d.playbackRate:(preservePhase||liveOrigin!==null?(d.startAtSec-transportOrigin)*d.playbackRate:0);
const pitchNode=pitchReady?__XenTimeStablePitch.createMaterial(t,currentVoice.pitch-pitchBase,d.startAtSec):null;
if(pitchNode){pitchNode.__xenPitchBaseCents=pitchBase;__xenBindMaterialPitch(pitchNode,n.id)}
if(__XenTimeStablePitch.ensure&&typeof globalThis!=='undefined'&&globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__){
 globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__.material[n.id]={state:pitchNode?'connected':'dry-fallback',pitchCents:currentVoice.pitch-pitchBase,renderedCents:pitchBase,reason:pitchNode?'':globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__.reason||'worklet node creation failed',at:Date.now()};
 if(!pitchNode)console.warn('[xensonar][material-pitch] DRY FALLBACK, Pitch has no audible effect for material',n.id);
 else if(typeof pitchNode.addEventListener==='function')pitchNode.addEventListener('processorerror',()=>{
  const item=globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[n.id];
  if(item){item.state='processor-error';item.reason='AudioWorkletProcessor crashed';item.at=Date.now()}
  console.error('[xensonar][material-pitch] processorerror for material',n.id);
 },{once:true});
}
if(s.pitchRef)s.pitchRef.current=pitchNode;if(!phasePlayer){p.buffer=globalThis.__xenLoopSeam?.(c,d.loopStartSec,d.loopEndSec)??c;p.loop=true;p.loopStart=d.loopStartSec;p.loopEnd=d.loopEndSec;p.playbackRate.setValueAtTime(d.playbackRate,d.sharedTime.audioNowSec);
 /* LIVE-TEMPO-01: the native loop glides with the tempo map: the rate follows bpm(t)/its own tempo, which is exponential in time during a glide
    (bpm(t)=f*e^(k(t-t0)/60)), so one exponential ramp per glide segment is exact. Lives as long as the source. */
 const rate0=d.playbackRate,key=r,glide=()=>{const w=__XenLiveTempo.clockWarp(t.sampleRate);if(!w||w.key!==key)return;const g=w.segs[w.segs.length-1],now=t.currentTime;if(!g||g.t1<=now)return;
  try{const at=Math.max(now,g.t0);p.playbackRate.cancelScheduledValues(at);p.playbackRate.setValueAtTime(rate0*__XenLiveTempo.bpmAt(at)/key,at);if(g.t1>at)p.playbackRate.exponentialRampToValueAtTime(rate0*g.to/key,g.t1)}catch{}};
 glide();const offTempo=__XenLiveTempo.subscribe(glide);p.addEventListener?.('ended',()=>offTempo(),{once:true})}const initialAttack=phasePlayer||e.forceNativePhase?currentVoice.att:currentVoice.attApplied;
const offset=__xenMaterialLoopPhaseSec(d,initialAttack,r,attackPhase);
const preflightAt=hasOld?Math.max(t.currentTime+.012,d.startAtSec-.250):d.startAtSec;
const preflightOffset=preflightAt<d.startAtSec?
 d.loopStartSec+((((offset-d.loopStartSec)-(d.startAtSec-preflightAt)*d.playbackRate)%d.sourceDurationSec)+d.sourceDurationSec)%d.sourceDurationSec:offset;
// Audio clock owns this boundary; a rest at the beginning of B is VALID.
const xfadeAt=d.startAtSec;
const releaseProbe=()=>{};
f.__f49StartAt=d.startAtSec;
f.gain.setValueAtTime(0,d.sharedTime.audioNowSec);
// First start is a separate case; it MUST accept figures that begin in silence.
if(!hasOld){f.gain.setValueAtTime(0,xfadeAt);f.gain.linearRampToValueAtTime(d.gainValue,xfadeAt+.008)}
const voice=__XenMaterialVoiceMix.get(s.__xenMaterialVoiceId);
const initialMaterialPan=s.__xenMaterialPrimary===true?__XenPan.snapshot().material:voice.pan;
const {pan:localPan,eq:eqDevice,output:localOutput}=__xenMaterialLaneChain(t,{source:p,pitchNode,gain:f,panValue:initialMaterialPan,
 onPan:pan=>{s.panRef.current=pan;__xenBindMaterialPan(pan,s.__xenMaterialVoiceId,s.__xenMaterialPrimary===true)},
 eqKey:__XenEQ.keyFor('material',n.id),
 route:out=>{out.connect(e.getRhythmBus(t)),e.ensureMyzelPostFxRouter(t);const b=e.getForgeSend();b&&out.connect(b)}});
s.sourceRef.current=p,s.gainRef.current=f,qfe({entry:n,loopStart:d.loopStartSec,loopEnd:d.loopEndSec,playbackRate:d.playbackRate,startAt:preflightAt,syncToBeat:d.syncToBeat}),Qfe(n,o),p.onended=()=>{__XenMaterialLivePhase.release(f);p.__xenMaterialTransportOff?.();p.__xenMaterialTransportOff=null;if(pitchNode){pitchNode.__xenMaterialPitchOff?.();pitchNode.__xenMaterialPitchOff=null}if(s.panRef?.current===localPan){localPan?.__xenMaterialPanOff?.();if(localPan)localPan.__xenMaterialPanOff=null;s.panRef.current=null;if(published.panRef?.current===localPan)published.panRef.current=null;try{localPan?.disconnect()}catch{}}if(s.sourceRef.current===p){try{p.disconnect()}catch{}s.sourceRef.current=null;if(published.sourceRef.current===p)published.sourceRef.current=null;sV("material-track-source-ended")}f.__xenEQDevice?.dispose();if(s.gainRef.current===f){try{f.disconnect()}catch{}s.gainRef.current=null;if(published.gainRef.current===f)published.gainRef.current=null;lV("material-track-gain-ended")}};
if(phasePlayer){
 p.__xenLRF5PhaseDispose=()=>phasePlayer.dispose();
 phasePlayer.onFault=()=>{if(s.tokenRef.current!==l||s.sourceRef.current!==p)return;s.tokenRef.current++;qA(s);$fe({...e,forceNativePhase:true}).catch(error=>console.error('[xensonar][material-phase] fallback',error));};
 phasePlayer.start({...d,bpm:r,startAtSec:preflightAt,naturalStartSec:natural&&!pitchVariant?natural.start:undefined,naturalEndSec:natural&&!pitchVariant?natural.end:undefined},preflightOffset,initialAttack,currentVoice.nudgeMode,n.id,currentVoice.nudgeFeel);
 // LOOP-TRIM-LIVE-01: what a later pure trim may change on this running player without a new one.
 if(!pitchVariant&&!pcmEdit)f.__xenMaterialCrop={player:phasePlayer,ctx:t,entryId:n.id,buffer:c,bpm:r,timeMode:a,syncToBeat:i,attApplied:currentVoice.attApplied,playbackRate:d.playbackRate,loopStartSec:d.loopStartSec,loopEndSec:d.loopEndSec};
 p.__xenMaterialTransportOff=__XenMaterialVoiceMix.registerTransport(n.id,phasePlayer);
}else p.start(preflightAt,preflightOffset);
// Passive L9-DIAG1 playback witness: report effective playback plan for the
// recorded Session Take (NOT proof that the user heard the same melody).
if(n.sessionTake){
 globalThis.__XenLoopRecWitness?.recordPlayback?.({ctx:t,source:localOutput,id:n.id,entryId:n.id,
  recordedBpm:n.bpm??n.timing?.bpm??null,bpm:r,materialTimeMode:a,
  playbackRate:d.playbackRate,startAtSec:d.startAtSec,offsetSec:offset,
  attackPhaseSec:attackPhase,phaseEngine:phasePlayer?'worklet':'native',
  pitchCents:currentVoice.pitch,att:initialAttack,nudgeMode:currentVoice.nudgeMode});
}
const candidateTimeline={entryId:n.id,ctx:t,bpm:r,playbackRate:d.playbackRate,
 duration:d.desiredLoopDurationSec,originSec:transportOrigin,bars:d.interpretedBars,
 front:(edit?.front??0)*tV(a),back:(edit?.back??0)*tV(a),
 startAtSec:liveHandoff?d.startAtSec:(preservePhase?previousTimeline.startAtSec??previousTimeline.originSec:transportOrigin),
 offsetSec:liveHandoff?liveHandoff.offset:(preservePhase?previousTimeline.offsetSec??0:0)};
// The AudioNode outlives React wrappers; it owns its exact musical timeline.
f.__xenMaterialTimeline=candidateTimeline;
__XenMaterialLivePhase.register(n.id,f,{ctx:t,originSec:transportOrigin,startAtSec:d.startAtSec,duration:d.desiredLoopDurationSec,bars:d.interpretedBars,bpm:r});
// A newer selection may already have superseded this candidate. Never retire its owner.
if(published.tokenRef.current!==l||t.state==='closed'){releaseProbe();cV(s);return false}
__xenLRF5MaterialCancelPending(published);
const job={refs:s,timer:null,cancelled:false,entryId:n.id,restoreOld:null,releaseProbe};
published.__xenLRF5Pending=job;
const promote=()=>{
 if(job.cancelled||published.__xenLRF5Pending!==job)return;
 if(published.tokenRef.current!==l||t.state!=='running'){__xenLRF5MaterialCancelPending(published);return}
 const old=__xenLRF5MaterialShadow(published,true);
 published.sourceRef.current=s.sourceRef.current;published.gainRef.current=s.gainRef.current;
 if(published.pitchRef)published.pitchRef.current=s.pitchRef?.current??null;
 if(published.panRef)published.panRef.current=s.panRef?.current??null;
 published.__xenMaterialTimeline=candidateTimeline;published.__xenLRF5ActiveId=n.id;
 __XenMaterialLivePhase.register(n.id,f,{ctx:t,originSec:transportOrigin,startAtSec:d.startAtSec,duration:d.desiredLoopDurationSec,bars:d.interpretedBars,bpm:r});
 job.restoreOld=null;published.__xenLRF5Pending=null;
 job.releaseProbe();
 // NEVER dispose the old phase worklet while its contribution is still fading.
 if(old.sourceRef.current||old.gainRef.current)cV(old);
};
// Commit on the next live-room bar boundary, never on A/B loop length or loudness.
// Finish the 24 ms crossfade at B's bar 1; the tiny overlap preserves click safety.
if(!hasOld){
 job.timer=setTimeout(promote,Math.max(0,Math.ceil((d.startAtSec+.035-t.currentTime)*1000)));
}else{
 const fadeStart=d.syncToBeat?d.startAtSec-.024:d.startAtSec;
 if(!__xenLRF53Fade(f.gain,t,fadeStart,.024,d.gainValue,false)){
  __xenLRF5MaterialCancelPending(published);return false;
 }
 job.restoreOld=__xenLRF5MaterialFadeOld(published,fadeStart,.024);
 if(!job.restoreOld){__xenLRF5MaterialCancelPending(published);return false;}
 // The timer only retires A AFTER the audio-timeline transition is complete.
 job.timer=setTimeout(promote,Math.max(0,Math.ceil((fadeStart+.040-t.currentTime)*1000)));
}
return true}function Xfe(){const e=P.useRef(new Map),t=P.useRef(null),n=P.useRef(null),r=P.useRef(0),p=P.useRef(null),pitch=P.useRef(null);return{cacheRef:e,sourceRef:t,gainRef:n,panRef:p,pitchRef:pitch,tokenRef:r}}function qA(e){__xenLRF5MaterialStop(e)}function Yfe(e){e.tokenRef.current+=1,qA(e),Wfe(e.cacheRef.current,"material-loop-runtime-boundary-cache-cleared"),e.cacheRef.current.clear()}/* Material Pitch P1: each live graph follows its stable material ID directly.
   A knob gesture changes only the processor, never the source/clock/ATT. */
function __xenBindMaterialPitch(node,id,mix=__XenMaterialVoiceMix){
 node.__xenMaterialPitchOff?.();
 let applied=NaN;
 const apply=()=>{const cents=mix.get(id).pitch-(node.__xenPitchBaseCents||0);if(cents===applied&&node.__xenPitchCents===cents)return;__XenTimeStablePitch.tune(node,cents);if(node.__xenPitchCents===cents)applied=cents;
  const record=globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[id];
  if(record&&record.state==='connected'){
   if(node.__xenPitchCents===cents){record.pitchCents=cents;record.commandCount=(record.commandCount||0)+1}
   else{record.state='command-failed';record.reason='pitch message was not accepted';console.warn('[xensonar][material-pitch] pitch command failed',id)}
  }
 };
 node.__xenMaterialPitchOff=mix.subscribe(apply);apply();
}
function __xenMaterialSetVoicePitch(refs,value){const node=refs.pitchRef?.current;__XenTimeStablePitch.tune(node,value-(node?.__xenPitchBaseCents||0))}
function __xenMaterialSetVoicePan(refs,ctx,value){
 const node=refs.panRef?.current;if(!node||node.context!==ctx||ctx?.state==='closed')return;
 const pan=Math.max(-1,Math.min(1,Number.isFinite(value)?value:0)),now=ctx.currentTime;
 __xenSmoothMixParam(node.pan,pan,ctx);
}
/* N3.5: connect each existing material StereoPanner to its own stable voice ID.
   Direct AudioParam automation does not depend on a deferred React repaint and
   does not restart, merge or re-route one of the three independent sources. */
function __xenBindMaterialPan(node,id,isPrimary=false,mix=__XenMaterialVoiceMix){
 node.__xenMaterialPanOff?.();
 // Primary Material is controlled by the original menu's Pan owner;
 // auxiliary Material voices use their own existing VoiceMix owners.
 const apply=()=>__xenMaterialSetVoicePan({panRef:{current:node}},node.context,
  isPrimary?__XenPan.snapshot().material:mix.get(id).pan);
 node.__xenMaterialPanOff=isPrimary?__XenPan.subscribeLive(apply):mix.subscribe(apply);
 apply();
}
/* LRF5.2: one published Material Track owner per AudioContext.
   React may remount the primary lane when selection changes. Ownership must
   follow the running source, not the ephemeral component ref. */
const __xenLRF52PrimaryOwners=new WeakMap();
function __xenLRF52AdoptPrimary(ctx,target){
 const old=__xenLRF52PrimaryOwners.get(ctx);
 if(old&&old!==target){
  if(old.__xenLRF5DisposeTimer!==undefined){clearTimeout(old.__xenLRF5DisposeTimer);delete old.__xenLRF5DisposeTimer}
  // The primary's per-render wrappers can point to the EXACT SAME React refs.
  // In that case do not dispose, invalidate or transfer their shared source.
  const shared=old.sourceRef.current&&old.sourceRef.current===target.sourceRef.current&&
    old.gainRef.current===target.gainRef.current;
  if(shared){__xenLRF52PrimaryOwners.set(ctx,target);return}
  old.tokenRef.current+=1;
  __xenLRF5MaterialCancelPending(old);
  // Transfer the ACTIVE audio graph as a single owner. Do not disconnect it.
  if(old.sourceRef.current||old.gainRef.current){
   if(target.sourceRef.current||target.gainRef.current)cV(target);
   for(const key of ['sourceRef','gainRef','pitchRef','panRef']){
    if(old[key]&&target[key]){target[key].current=old[key].current;old[key].current=null}
   }
   for(const key of ['__xenLRF5ActiveId','__xenMaterialTimeline']){
    target[key]=old[key];old[key]=null;
   }
  }
 }
 __xenLRF52PrimaryOwners.set(ctx,target);
}
function Jfe({audioCtx:e,nexusActive:t,materialLoopActive:n,selectedLoopMaterial:r,quantizeBpm:a,materialLoopTimeMode:o,materialLoopVolume:i,materialLoopSyncToBeat:s,refs:l,getRhythmBus:c,ensureMyzelPostFxRouter:d,getForgeSend:p,parallelHeadroom:headroom=1,primaryMuted:muted=false,voiceMix=null}){
  /* LIVE-TEMPO-01: the loop keeps the tempo it started with while a glide runs and when it lands (it glides with the map); a jump restarts it */
  a=__XenLiveTempo.followKey(a);
  // Ordinary mixing controls must not own the loop source or its beat phase.
  // Update synchronously so an asynchronous decoder takes the newest target.
  const voice=__XenMaterialVoiceMix.get(r?.id,voiceMix);
  const editVersion=__XenRackLiveBarEdits.version(r?.id);
  const pitchVersion=__XenMaterialPitchVariants.version(r?.id);
  const value=muted?0:i*headroom;
  l.__xenMaterialPrimary=true;
  l.__xenMaterialVoiceId=r?.id;
  l.__f35639MaterialVolume=value;
  P.useEffect(()=>{
    const gain=l.gainRef.current,ctx=e;
    if(!gain||!ctx)return;
    __f49MaterialLevel(gain,ctx,value);
  },[e,value]);
  P.useEffect(()=>__xenMaterialSetVoicePan(l,e,__XenPan.snapshot().material),[e,r?.id]);
  P.useEffect(()=>{if(l.__xenLRF5ActiveId===r?.id)__xenMaterialSetVoicePitch(l,voice.pitch)},[e,r?.id,voice.pitch]);
  P.useEffect(()=>{
    const entry=r,ctx=e;
    if(l.__xenLRF5DisposeTimer!==undefined){clearTimeout(l.__xenLRF5DisposeTimer);delete l.__xenLRF5DisposeTimer}
    if(!ctx||!t||!n||!entry){
      const owner=ctx?__xenLRF52PrimaryOwners.get(ctx):null;
      if(owner&&owner!==l){owner.tokenRef.current++;qA(owner)}
      if(ctx)__xenLRF52PrimaryOwners.delete(ctx);
      qA(l);l.__xenMaterialTimeline=null;return
    }
    __xenLRF52AdoptPrimary(ctx,l);
    let stopped=false;
    l.tokenRef.current+=1;
    __xenLRF5MaterialCancelPending(l);
    const token=l.tokenRef.current;
    $fe({ctx,entry,quantizeBpm:a,timeMode:o,volume:i,syncToBeat:s,refs:l,liveBarEdit:editVersion>0,getRhythmBus:c,ensureMyzelPostFxRouter:d,getForgeSend:p})
      .catch(error=>{if(!stopped&&l.tokenRef.current===token){console.error('[xensonar][material-loop]',error);/* keep previous audible owner */}});
    return()=>{stopped=true;l.tokenRef.current+=1;__xenLRF5MaterialCancelPending(l);
      // React executes the next setup after cleanup during a selection switch;
      // unmount/Power OFF without a successor still retires on the next task.
      l.__xenLRF5DisposeTimer=setTimeout(()=>{delete l.__xenLRF5DisposeTimer;qA(l)},0);
    };
  },[e,t,n,r,a,o,s,voice.attApplied,editVersion,pitchVersion]);
}const __XenMaterialStandalonePreview=(()=>{
  let active=null,generation=0;
  const listeners=new Set();
  const emit=()=>{for(const listener of listeners)listener();};
  function stop(){
    generation++;const old=active;active=null;if(!old)return;
    try{old.audio?.pause();if(old.audio){old.audio.onended=null;old.audio.onerror=null;old.audio.removeAttribute?.('src');old.audio.load?.();}}catch{}
    if(old.url)try{URL.revokeObjectURL(old.url)}catch{}
    emit();
  }
  async function toggleById(id){
    if(active?.id===id){stop();return 'stopped';}
    stop();
    if(typeof __XenMetaAudition!=='undefined')__XenMetaAudition.stopExternal();
    const ticket=++generation,session={id,url:null,audio:null};active=session;emit();
    const current=()=>active===session&&ticket===generation;
    try{
      await __XenStarterMaterial.ensure({kind:'material',id});
      if(!current())return 'stopped';
      const blob=bs().entries.find(item=>item.id===id)?.blob;
      if(!blob||typeof blob.size!=='number'||blob.size<=0){stop();return 'unavailable';}
      const audio=new Audio();session.url=URL.createObjectURL(blob);session.audio=audio;
      audio.preload='auto';audio.src=session.url;audio.loop=false;audio.volume=.72;
      audio.onended=()=>{if(current())stop();};
      audio.onerror=()=>{if(current())stop();};
      await audio.play();if(current())emit();return current()?'playing':'stopped';
    }catch(error){if(current())stop();throw error;}
  }
  return Object.freeze({toggleById,stop,activeId:()=>active?.id??null,subscribe:fn=>(listeners.add(fn),()=>listeners.delete(fn)),
    canPreview:id=>!!bs().entries.find(item=>item.id===id)?.blob?.size||__XenStarterMaterial.requested({kind:'material',id})});
})();
const FI={registered:"xensonar:material-registered",updated:"xensonar:material-updated",reordered:"xensonar:material-reordered",deleted:"xensonar:material-deleted"};function Vw(e,t){return typeof window>"u"||typeof window.dispatchEvent!="function"?!1:(window.dispatchEvent(new CustomEvent(FI[e],{detail:t})),!0)}function l3(e,t){if(typeof window>"u")return()=>{};const n=r=>{const a=r;t(a.detail,a)};return window.addEventListener(FI[e],n),()=>window.removeEventListener(FI[e],n)}const qT="xensonar-material-v1";function Zfe(e){return e.trim().toLowerCase().replace(/[^a-z0-9-_]+/g,"-").replace(/^-+|-+$/g,"")||"material"}function e0e(e){return Number.isFinite(e.bpm)&&e.bpm>0?e.bpm:Number.isFinite(e.tempo16)&&(e.tempo16??0)>0?Math.max(1,e.tempo16/4):108}/* FMB01: audio-material span only. Never change the globally integral Da() pattern counter. */
/* LONG-BARS-01: ONE ceiling for the bar count of drum patterns, Melodic Loops and loop metadata (was 16 in many separate places) */
const __xenMaxPatternBars=64;
function __xenAudioMaterialBars(value,max=__xenMaxPatternBars){
 const n=Number(value);
 return Number.isFinite(n)&&n>0?Math.min(max,Math.max(1/64,n)):1;
}
function __xenParseAudioMaterialBars(value,max=__xenMaxPatternBars){
 const source=String(value??'').trim();
 const fraction=/^(\d+)\s*\/\s*(\d+)$/.exec(source);
 const raw=fraction?(Number(fraction[1])/Number(fraction[2])):source!==''?Number(source):NaN;
 if(!Number.isFinite(raw)||raw<=0||raw<1/64||raw>max||fraction&&(!Number(fraction[2])||Number(fraction[2])>64))return {ok:false,reason:'Enter a positive bar span between 1/64 and '+max};
 return {ok:true,bars:raw};
}
/* FMB05: inverse fractional bar stepping, independent from structural pattern bars. */
function __xenStepAudioMaterialBars(value,direction,max=__xenMaxPatternBars){
 const n=__xenAudioMaterialBars(value,max);
 if(direction>0){
  if(n>=1)return Math.min(max,Math.floor(n+1e-10)+1);
  const d=Math.max(2,Math.min(64,Math.round(1/n)));
  return d<=2?1:1/(d-1);
 }
 if(direction<0){
  if(n>1)return Math.max(1,Math.ceil(n-1e-10)-1);
  if(n===1)return .5;
  const d=Math.max(2,Math.min(64,Math.round(1/n)));
  return 1/Math.min(64,d+1);
 }
 return n;
}
function __xenFormatAudioMaterialBars(raw){
 const n=__xenAudioMaterialBars(raw);
 if(Number.isInteger(n))return String(n);
 for(let denom=2;denom<=64;denom++){
  const numer=Math.round(n*denom);
  if(numer>0&&Math.abs(n-numer/denom)<1e-11){
   let a=numer,b=denom;while(b){const r=a%b;a=b;b=r}
   return `${numer/a}/${denom/a}`;
  }
 }
 return String(Number(n.toPrecision(12)));
}
function t0e(e){return __xenAudioMaterialBars(e)}function c3(e,t){return Number.isFinite(e)?Math.max(0,e):t}function Yd(e,t){const n=e0e(e),r=t0e(e.bars),a=new Date().toISOString(),o=Number.isFinite(e.durationSec)?Math.max(0,e.durationSec):void 0,i=c3(e.loopEndSec,o??0),s=Number.isFinite(e.intendedLoopDurationSec)?Math.max(0,e.intendedLoopDurationSec):i;return{schemaVersion:qT,id:e.stableId?.trim()||`${Zfe(e.name)}-${Math.random().toString(36).slice(2,8)}`,name:e.name,role:e.role,audio:{kind:"wav",blob:t,mimeType:t.type||"audio/wav",durationSec:o},timing:{bpm:n,bars:r,beatsPerBar:Math.max(1,Math.round(e.beatsPerBar||4)),loopStartSec:c3(e.loopStartSec,0),loopEndSec:i,intendedLoopDurationSec:s},guide:{segmentsPerBar:Number.isFinite(e.guideSegments)?Math.max(1,Math.round(e.guideSegments)):void 0,markers16:Array.isArray(e.guideMarkers)?e.guideMarkers.slice():void 0},pitch:{rootHz:e.rootHz??null},renderInfo:{sourceDevice:"SpectralForge",sourceVersion:e.sourceVersion,renderMode:e.renderMode,preferredMyzelGroup:e.preferredMyzelGroup,workspaceOrigin:e.workspaceOrigin,transitionGuard:e.transitionGuard,balanceCarrier:e.balanceCarrier,routeSummary:e.routeSummary,stabilizeBy:e.stabilizeBy,rootFollowPreferred:e.rootFollowPreferred,rootFollowGranularProfile:e.rootFollowGranularProfile,spectralGranularBridge:e.spectralGranularBridge,audioPaintImportDetailJson:e.audioPaintImportDetailJson,rawAudioUnavailable:e.rawAudioUnavailable===true,rawAudioReason:e.rawAudioReason,audioIdentityKey:e.audioIdentityKey,audioIdentitySource:e.audioIdentitySource},provenance:{createdAt:a}}}function n0e(e){const t=[];return e.schemaVersion!==qT&&t.push("unsupported schemaVersion"),e.id||t.push("missing id"),e.name||t.push("missing name"),e.role||t.push("missing role"),e.audio?.blob||t.push("missing audio blob"),(!Number.isFinite(e.timing?.bpm)||(e.timing?.bpm??0)<=0)&&t.push("invalid bpm"),(!Number.isFinite(e.timing?.bars)||(e.timing?.bars??0)<=0)&&t.push("invalid bars"),Number.isFinite(e.timing?.loopStartSec)||t.push("invalid loopStartSec"),Number.isFinite(e.timing?.loopEndSec)||t.push("invalid loopEndSec"),Number.isFinite(e.timing?.intendedLoopDurationSec)||t.push("invalid intendedLoopDurationSec"),t}function r0e(e,t){return{...e,audio:{kind:e.audio.kind,mimeType:e.audio.mimeType,durationSec:e.audio.durationSec,channels:e.audio.channels,sampleRate:e.audio.sampleRate,fileName:t}}}function a0e(e){return{id:e.id,name:e.name,role:e.role,bpm:e.timing.bpm,bars:e.timing.bars,beatsPerBar:e.timing.beatsPerBar??4,guideSegments:e.guide?.segmentsPerBar??1,guideMarkers:e.guide?.markers16?e.guide.markers16.slice():[],loopStartSec:e.timing.loopStartSec,loopEndSec:e.timing.loopEndSec,rootHz:e.pitch?.rootHz??null,sourceVersion:e.renderInfo?.sourceVersion??"unknown",renderMode:e.renderInfo?.renderMode??"unknown",durationSec:e.audio.durationSec??e.timing.loopEndSec,intendedLoopDurationSec:e.timing.intendedLoopDurationSec,preferredMyzelGroup:e.renderInfo?.preferredMyzelGroup,workspaceOrigin:e.renderInfo?.workspaceOrigin,transitionGuard:e.renderInfo?.transitionGuard,balanceCarrier:e.renderInfo?.balanceCarrier,routeSummary:e.renderInfo?.routeSummary,stabilizeBy:e.renderInfo?.stabilizeBy,rootFollowPreferred:e.renderInfo?.rootFollowPreferred??!1,rootFollowGranularProfile:e.renderInfo?.rootFollowGranularProfile,spectralGranularBridge:e.renderInfo?.spectralGranularBridge,audioPaintImportDetailJson:e.renderInfo?.audioPaintImportDetailJson,rawAudioUnavailable:e.renderInfo?.rawAudioUnavailable===true,rawAudioReason:e.renderInfo?.rawAudioReason,audioIdentityKey:e.renderInfo?.audioIdentityKey,audioIdentitySource:e.renderInfo?.audioIdentitySource,blob:e.audio.blob,blobUrl:URL.createObjectURL(e.audio.blob),createdAt:Date.parse(e.provenance?.createdAt??"")||Date.now()}}const o0e="xensonar-material-library",i0e="materials",s0e=48,u3=108,QT={dbName:o0e,storeName:i0e,openErrorMessage:"Failed to open IndexedDB"};let Ei={entries:[]};const TI=new Set;let d3=!1;const Ww=new Set;function l0e(){TI.forEach(e=>e())}function __materialBankReferenceIds(){
 try{const bank=JSON.parse(localStorage.getItem(HS)??"null");return new Set(Array.isArray(bank?.memberIds)?bank.memberIds.filter(id=>typeof id==="string"):[]);}catch{return new Set();}
}
const __xenArchiveMaterialPins=new Set();
function c0e(entries){
 const sorted=[...entries].sort((a,b)=>b.createdAt-a.createdAt),referenced=__materialBankReferenceIds();
 // The hot catalog limit must not hide the only saved audio of an RFL member.
 // Blob handles are retained; no PCM is decoded and no archived blob is deleted.
 return sorted.filter((entry,index)=>entry.sessionTake||index<s0e||referenced.has(entry.id)||__xenArchiveMaterialPins.has(entry.id));
}function GS(e){const t=c0e(e),keptUrls=new Set();for(const r of t)if(r.blobUrl)keptUrls.add(r.blobUrl);for(const r of Ei.entries)if(r.blobUrl&&!keptUrls.has(r.blobUrl))try{URL.revokeObjectURL(r.blobUrl)}catch{}for(const r of e)if(r.blobUrl&&!keptUrls.has(r.blobUrl))try{URL.revokeObjectURL(r.blobUrl)}catch{}Ei={entries:t},l0e()}function uV(e){const t=e.role==="loop"&&(e.renderMode?.startsWith("carrier-donor-v2")||e.renderMode?.startsWith("carrier-integral-")||e.workspaceOrigin==="spectralforge-v2"||e.workspaceOrigin==="spectralforge-carrier-integral"),n=e.role==="loop"&&!t&&e.renderMode!=="live-pcm"?u3:Number.isFinite(e.bpm)&&e.bpm>0?e.bpm:Number.isFinite(e.tempo16)&&(e.tempo16??0)>0?Math.max(1,e.tempo16/4):u3;return{...e,bpm:n}}function UT(e){return{...uV(e),id:e.id,blob:e.blob,blobUrl:e.blobUrl,createdAt:e.createdAt}}async function u0e(){
 if(typeof indexedDB>"u")return;
 const stored=await em(QT,"Failed to load persisted materials"),current=new Map(Ei.entries.map(entry=>[entry.id,entry]));
 // Resolve latest live edits/tombstones after the asynchronous read. Do not
 // allocate temporary object URLs for records already owned by live state or dropped by c0e().
 for(const row of stored)if(!Ww.has(row.id)&&!current.has(row.id))current.set(row.id,{...uV(row),id:row.id,blob:row.blob,blobUrl:null,createdAt:row.createdAt});
 const kept=c0e([...current.values()]).map(entry=>!entry.blobUrl&&entry.blob&&typeof entry.blob.arrayBuffer==="function"?{...entry,blobUrl:URL.createObjectURL(entry.blob)}:entry);
 GS(kept);
}let __materialHydrationTask=null;
function uh(){
 if(d3)return;d3=true;const task=u0e();__materialHydrationTask=task;
 task.catch(error=>{if(__materialHydrationTask===task&&error?.name!=="SecurityError"){d3=false;__materialHydrationTask=null;}console.warn("[xensonar][material-library][hydrate]",error);});
}
function __ensureMaterialLibraryHydrated(){uh();return (__materialHydrationTask??Promise.resolve()).then(()=>true);}/* Serialize mutations of the same material so a delete cannot finish before
   an already-started export writes the record back into the database. */
const __materialWriteQueues=new Map(),__materialWriteVersions=new Map();
let __xenMaterialImportBusy=false;
function __materialNextWrite(id){const version=(__materialWriteVersions.get(id)??0)+1;__materialWriteVersions.set(id,version);return version;}
function __materialQueueWrite(id,operation){
 if(__xenMaterialImportBusy)return Promise.reject(new Error("Material import in progress"));
 const previous=__materialWriteQueues.get(id)??Promise.resolve();
 const task=previous.catch(()=>{}).then(operation);__materialWriteQueues.set(id,task);
 task.finally(()=>{if(__materialWriteQueues.get(id)===task)__materialWriteQueues.delete(id);}).catch(()=>{});return task;
}
async function KT(e){const record={...e,blobUrl:undefined,bpm:e.bpm,blob:e.blob,createdAt:e.createdAt};await __materialQueueWrite(e.id,()=>bg(QT,record,"Failed to persist material"));}
function __materialPersistenceError(error,stage,entry){
 const failure=error instanceof Error||(typeof DOMException==="function"&&error instanceof DOMException)?error:new Error(String(error));
 failure.stage=stage;failure.materialId=entry.id;
 if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent("xensonar:material-persistence-error",{detail:{stage,materialId:entry.id,name:failure.name,message:failure.message,code:failure.code??null,sourceHash:entry.melodicSnapshot?.contentHash??null}}));
 return failure;
}
function __materialAudioBlob(entry,stage="audio-decode"){
 if(entry?.blob&&typeof entry.blob.arrayBuffer==="function"&&entry.blob.size>0)return entry.blob;
 const error=new Error('Saved audio is missing for "'+(entry?.name??"material")+'" ('+(entry?.id??"unknown")+').');
 error.name="MissingMaterialAudioError";error.code="MATERIAL_AUDIO_MISSING";
 throw __materialPersistenceError(error,stage,entry??{id:"unknown"});
}
/* Immutable artifact publication has an explicit durable contract. Existing
   synchronous/best-effort bu callers retain their established API. */
async function __registerDurableMaterial(packageEntry){
 if(__xenMaterialImportBusy)throw new Error("Material import in progress");uh();const errors=n0e(packageEntry);if(errors.length)throw new Error("Invalid Xensonar material package: "+errors.join(", "));
 const entry=UT(a0e(packageEntry));if(arguments.length>1&&arguments[1]?.sessionTake){entry.sessionTake=true;if(arguments[1].loopRecIntent)entry.loopRecIntent={...arguments[1].loopRecIntent};}const version=__materialNextWrite(entry.id);Ww.delete(entry.id);let stage="commit";
 try{
  await KT(entry);
  stage="verify";const stored=await Uhe(QT,entry.id,"Failed to verify exported material");
  if(!stored?.blob||stored.blob.size<=44)throw new Error("Exported audio snapshot was not retained.");

  // SFML-P8.1: the audible WAV is not the painted figure. A successful IDB
  // transaction must also retain the exact serialized pitch curves, timing,
  // pauses and voice identities. This check runs only at Material commit time.
  const carrierShapeRequired=entry.workspaceOrigin==='spectralforge-carrier-integral'||
    entry.renderMode==='carrier-integral-melodic-pink-export';
  if(carrierShapeRequired&&(!entry.audioPaintImportDetailJson||typeof entry.audioPaintImportDetailJson!=='string'))
    throw new Error('Carrier shape metadata missing from outgoing Material; no Pink handoff.');
  if(typeof entry.audioPaintImportDetailJson==='string'&&entry.audioPaintImportDetailJson.length>0&&
    (typeof stored?.audioPaintImportDetailJson!=='string'||
     stored.audioPaintImportDetailJson!==entry.audioPaintImportDetailJson))
    throw new Error('Carrier shape metadata did not survive the durable Material commit unchanged; no Pink handoff.');
  if(entry.rawAudioUnavailable===true&&stored.rawAudioUnavailable!==true)
    throw new Error("Raw Audio availability metadata lost on durable Material commit.");
  stage="publish";
  if(__materialWriteVersions.get(entry.id)!==version||Ww.has(entry.id))throw new DOMException("Export was superseded or deleted before publication.","AbortError");
  Ww.delete(entry.id);GS([entry,...Ei.entries.filter(item=>item.id!==entry.id)]);Vw("registered",{id:entry.id,role:entry.role,name:entry.name,selectOnRegister:arguments[1]?.selectOnRegister!==false});return entry;
 }catch(error){try{URL.revokeObjectURL(entry.blobUrl);}catch{}throw __materialPersistenceError(error,stage,entry);}
}async function d0e(e){await __materialQueueWrite(e,()=>OS(QT,e,"Failed to delete material"));}async function __xenMaterialImportBatchP39(plan){
 // One local IndexedDB transaction: no partial replace/differential writes.
 const deleteIds=new Set(plan.deletions??[]);
 // Last write wins, as in the historical immediate-cache registration path.
 const lastById=new Map();for(const entry of plan.upserts??[])lastById.set(entry.id,entry);
 const upserts=[...lastById.values()].reverse();
 await __xenIDBTransaction(QT,"readwrite",store=>{
  if(plan.mode==="replace")store.clear();
  else for(const id of deleteIds)store.delete(id);
  for(const entry of upserts)store.put({...entry,blobUrl:undefined});
 },"Failed to commit material import");
 // Do not mutate the UI cache or emit events until transaction.oncomplete.
 const previous=Ei.entries;
 const removed=plan.mode==="replace"?previous.map(entry=>entry.id):[...deleteIds];
 for(const id of removed){__materialNextWrite(id);Ww.add(id);}
 for(const entry of upserts){__materialNextWrite(entry.id);Ww.delete(entry.id);}
 const changed=new Set([...deleteIds,...upserts.map(entry=>entry.id)]);
 const published=plan.mode==="replace"?upserts:[...upserts,...previous.filter(row=>!changed.has(row.id))];
 // Subscriber failures after a durable commit must not masquerade as rollback.
 try{GS(published)}catch(error){console.warn("[xensonar][material-import][publish]",error);}
 for(const id of removed)Vw("deleted",{id});
 for(const entry of upserts)Vw("registered",{id:entry.id,role:entry.role,name:entry.name});
}
function bu(e,onPersistence=null){if(__xenMaterialImportBusy)throw new Error("Material import in progress");uh();const t=n0e(e);if(t.length)throw new Error(`Invalid Xensonar material package: ${t.join(", ")}`);const n=UT(a0e(e));__materialNextWrite(n.id);Ww.delete(n.id);GS([n,...Ei.entries.filter(r=>r.id!==n.id)]);
// Expose this exact write promise to snapshot callers; ordinary synchronous callers keep their existing API.
const write=KT(n);if(typeof onPersistence==="function")onPersistence(write);
write.catch(r=>{console.warn("[xensonar][material-library][persist]",r)});
Vw("registered",{id:n.id,role:n.role,name:n.name});return n;}function $T(e,t){const n=Yd(e,t);return bu(n)}async function QA(e,t){
 if(__xenMaterialImportBusy)throw new Error('Material import in progress');
 await __ensureMaterialLibraryHydrated();
 const old=Ei.entries.find(a=>a.id===e)??await Uhe(QT,e,'Could not resolve saved material');
 if(!old)throw new Error('Material not found');
 const wantsName=Object.hasOwn(t,'name');
 const proposed=wantsName?String(t.name??'').trim():old.name;
 if(wantsName&&(!proposed||proposed.length>100))throw new Error('Material name must contain 1–100 characters.');
 const updated=UT({...old,name:proposed,role:t.role??old.role,rootFollowPreferred:t.rootFollowPreferred??old.rootFollowPreferred,rootHz:t.rootHz===null?null:typeof t.rootHz==='number'&&Number.isFinite(t.rootHz)?t.rootHz:old.rootHz});
 if(updated.name===old.name&&updated.role===old.role&&updated.rootFollowPreferred===old.rootFollowPreferred&&updated.rootHz===old.rootHz)return old;
 // The durable owner is written first. Publication and reference caches follow the same material ID.
 __materialNextWrite(e);Ww.delete(e);
 await KT(updated);
 // M5: Names are display properties of the native Material owner, never keys.
 // Do NOT rewrite a multi-megabyte Meta archive just to rename one source.
 // The Meta and Quick displays resolve the current owner label by stable ID.
 // Archived names remain harmless fallback captions for unavailable owners.
 GS([updated,...Ei.entries.filter(a=>a.id!==e)]);
 Vw('updated',{id:updated.id,role:updated.role,name:updated.name});
 return updated;
}async function dV(e){if(__xenMaterialImportBusy)throw new Error("Material import in progress");uh();const t=e.filter((o,i,s)=>o&&s.indexOf(o)===i),n=t.map(o=>Ei.entries.find(i=>i.id===o)??null).filter(o=>!!o);if(n.length!==t.length||n.length<2){const o=n[0]??null;if(!o&&t[0])throw new Error("Material not found");return o}const r=n.map(o=>o.createdAt).sort((o,i)=>i-o),a=new Map;return n.forEach((o,i)=>{__materialNextWrite(o.id),a.set(o.id,UT({...o,createdAt:r[i]??o.createdAt}))}),GS(Ei.entries.map(o=>a.get(o.id)??o)),await Promise.all([...a.values()].map(o=>KT(o))),Vw("reordered",{id:t[0],orderedIds:t}),Ei.entries.find(o=>o.id===t[0])??null}async function LI(e,ask){
 if(__xenMaterialImportBusy)throw new Error("Material import in progress");
 uh();const entry=Ei.entries.find(t=>t.id===e)??await Uhe(QT,e,"Failed to load archived material for deletion");if(!entry)return false;
 return __xenDeleteLibraryEntry({kind:'material',relatedKinds:['rootFollow'],id:e,name:entry.name},async()=>{
  __materialNextWrite(e);await d0e(e);Ww.add(e);
  // Durable deletion owns the commit; a view listener cannot roll it back.
  try{GS(Ei.entries.filter(t=>t.id!==e))}catch(error){console.warn('[xensonar][material-delete][publish]',error)}
  Vw("deleted",{id:e});return true;
 },ask);
}function bs(){return uh(),Ei}function mV(e){return uh(),TI.add(e),()=>TI.delete(e)}
/* xen-lazy:canonical */
function p0e(e){return e==="wave-material"||e==="microtonal-logic"||e==="legacy-forge"||e==="external"||e==="forge-workshop"}function h0e(e){if(e){if(p0e(e.workspaceOrigin))return e.workspaceOrigin;if(e.renderMode?.includes("microtonal-logic"))return"microtonal-logic";if(e.renderMode?.includes("wave-material"))return"wave-material";if(e.renderMode?.includes("legacy"))return"legacy-forge"}}function f0e(e){return e?Nx({role:e.role,workspaceOrigin:h0e(e)}):null}function g0e(e,t,n){return e?.preferredMyzelGroup&&n.some(r=>r.id===e.preferredMyzelGroup)?e.preferredMyzelGroup:t?.preferredMyzelGroup??null}function b0e(e,t){return t?e.findIndex(n=>n.id===t):-1}function y0e(e){return e.requestedId??e.activeId??e.entries[0]?.id??""}function S0e(e,t){return e[Math.min(Math.max(t,0),Math.max(0,e.length-1))]??e[t-1]??null}function pV(e){const{entries:t,currentId:n,browseArmed:r,key:a,directCount:o}=e,i=t.findIndex(l=>l.id===n),s=t.length-1;return s<o?-1:!r||i<0||i<o?Math.min(a==="ö"?o:o+1,s):a==="ö"?Math.max(0,i-1):Math.min(s,i+1)}function hV(e){return e.role!=="loop"||!e.rootFollowPreferred?!1:e.workspaceOrigin==="spectral-forge-cut-root-follow"||e.renderMode==="raw-root-follow-loop-selection"||e.renderMode==="direct-root-follow-loop-upload"}function eg(e){return e.role==="loop"&&!hV(e)}function v0e(e){const{materialLoopId:t,manageId:n,hotkeyCount:r,validGroups:a}=e,[o,i]=P.useState(()=>bs());P.useEffect(()=>{const y=mV(()=>i(bs()));return()=>{y()}},[]);/* M8.4.1: Session ownership is a reactive input to Material source resolution, not just a Quick Rack label. */P.useSyncExternalStore(__XenMetaSessions.subscribe,__XenMetaSessions.snapshot,__XenMetaSessions.snapshot);const __sessionTakeIds=__XenMetaSessions.activeSessionTakeIds(),__sessionTakeKey=__sessionTakeIds.join('\0');const s=P.useMemo(()=>o.entries.filter(y=>y.role==="loop"&&!y.sessionTake),[o.entries]),l=P.useMemo(()=>[...s.filter(eg),...o.entries.filter(y=>y.role==="loop"&&y.sessionTake&&__sessionTakeIds.includes(y.id))],[s,o.entries,__sessionTakeKey]),c=P.useMemo(()=>s.filter(eg).slice(0,r),[s,r]),d=P.useMemo(()=>l.find(y=>y.id===t)??null,[l,t]),p=P.useMemo(()=>l.find(y=>y.id===n)??null,[l,n]),f=P.useMemo(()=>b0e(l,n),[l,n]),b=P.useMemo(()=>f0e(d),[d]),g=P.useMemo(()=>g0e(d,b,a),[d,b,a]);return{materialLibraryState:o,allLoopMaterials:s,exportedLoopMaterials:l,recentLoopHotkeyEntries:c,selectedLoopMaterial:d,managedLoopMaterial:p,managedLoopIndex:f,selectedLoopHandoffProfile:b,effectiveLoopMyzelGroup:g}}function A0e(e){return e==="hotkey"?"Hotkey":e==="browser"?"Materialspur-Browser":"Material Track"}function x0e(e,t,n){return`${A0e(n)}: ${e} · ${t} bars active.`}function M0e(e){return e?"Material Track activated by hotkey.":"Materialspur per Hotkey deaktiviert."}function fV(e,t,n){return`Verwalten: ${e} · position ${t+1} of ${n}.`}function w0e(e){return`Material Track deleted: ${e}`}function R0e(e){return`Materialspur umbenannt: ${e}`}function gV(e,t,n){return`Playlist verschoben: ${e} · position ${t} of ${n}.`}function C0e(e){const{entries:t,entryId:n,updateNParams:r,setStatus:a,setBrowseArmed:o,source:i="ui"}=e,s=t.find(l=>l.id===n);return s?(i!=="browser"&&o(!1),r({materialLoopId:s.id,materialLoopActive:!0}),a(x0e(s.name,s.bars,i)),!0):!1}function k0e(e){const{currentActive:t,updateNParams:n,setStatus:r,setBrowseArmed:a}=e;a(!1);const o=!t;return n({materialLoopActive:o}),r(M0e(o)),o}function P0e(e){const{entries:t,currentId:n,key:r,directCount:a,browseArmed:o,updateNParams:i,setStatus:s,setBrowseArmed:l}=e,c=pV({entries:t,currentId:n,browseArmed:o,key:r,directCount:a});if(c<0)return s("No older Material Track loops to cycle through."),!1;const d=t[c];if(!d)return!1;l(!0),i({materialLoopId:d.id,materialLoopActive:!0});const p=c+1;return s(`Material Track browser ${r==="ö"?"upward":"downward"}: ${d.name} · position ${p} of ${t.length}.`),!0}function bV(e,t){if(!t)return null;const n=e.find(a=>a.id===t)??null;if(!n)return null;const r=e.findIndex(a=>a.id===n.id);return r>=0?{entry:n,index:r}:null}function I0e(e){const{entries:t,managedIndex:n,activeId:r,direction:a}=e;if(t.length===0)return null;const o=n>=0?n:t.findIndex(c=>c.id===r),i=o>=0?o:0,s=Math.min(t.length-1,Math.max(0,i+a)),l=t[s];return l?{entry:l,index:s}:null}function yV(e){e.setManageId(""),e.setRenameDraft(""),e.setDragId(""),e.setDropId("")}/* MM-01: a session-owned Loop-Rec take may be the live material ID,
   but the legacy Material Track bank lists GLOBAL entries only.
   Never silently leave the menu closed when its requested ID is outside the bank.
   Keep bank ownership unchanged; Session-Take editing is a separate feature. */
function E0e(e){const t=y0e({entries:e.entries,requestedId:e.requestedId,activeId:e.activeId}),n=bV(e.entries,t??"")??bV(e.entries,e.activeId??"")??(e.entries.length?{entry:e.entries[0],index:0}:null);return n?(e.setters.setManageId(n.entry.id),e.setters.setRenameDraft(n.entry.name),!0):!1}function F0e(e){const t=bV(e.entries,e.entryId);return t?(e.setters.setManageId(t.entry.id),e.setters.setRenameDraft(t.entry.name),e.onSelect(t.entry.id),e.setters.setStatus(fV(t.entry.name,t.index,e.entries.length)),!0):!1}async function T0e(e){if(!e.managedLoopMaterial)return null;const t=e.renameDraft.trim()||e.managedLoopMaterial.name,n=await QA(e.managedLoopMaterial.id,{name:t});return e.setters.setRenameDraft(n.name),e.setters.setStatus(R0e(n.name)),n}function L0e(e){const t=I0e({entries:e.entries,managedIndex:e.managedIndex,activeId:e.activeId,direction:e.direction});return t?(e.setters.setManageId(t.entry.id),e.setters.setRenameDraft(t.entry.name),e.onSelect(t.entry.id),e.setters.setStatus(fV(t.entry.name,t.index,e.entries.length)),!0):!1}async function B0e(e){if(!e.managedLoopMaterial||e.managedLoopMaterial.sessionTake)return null;const n=bs().entries.filter(d=>eg(d)&&!d.sessionTake).map(d=>d.id),r=n.indexOf(e.managedLoopMaterial.id);if(r<0)return null;const a=r+e.direction;if(a<0||a>=n.length)return e.managedLoopMaterial;const o=n[a]??"";if(!o)return null;const i=ww({ids:n,draggedId:e.managedLoopMaterial.id,targetId:o,operation:"swap"});if(nT(n,i))return e.managedLoopMaterial;await dV(i);const s=bs().entries.filter(eg),l=s.find(d=>d.id===e.managedLoopMaterial?.id)??e.managedLoopMaterial;e.setters.setManageId(l.id),e.setters.setRenameDraft(l.name),e.onSelect(l.id);const c=s.findIndex(d=>d.id===l.id)+1;return e.setters.setStatus(gV(l.name,c,s.length)),l}async function D0e(e){if(bs().entries.some(f=>f.id===e.entryId&&f.sessionTake)||e.visibleOrderIds?.length&&bs().entries.some(f=>f.id===e.visibleOrderIds[e.targetIndex]&&f.sessionTake))return null;const n=bs().entries.filter(f=>eg(f)&&!f.sessionTake).map(f=>f.id),r=e.visibleOrderIds&&e.visibleOrderIds.length?e.visibleOrderIds.filter((f,b,g)=>f&&g.indexOf(f)===b&&n.includes(f)):n,a=r.length?r:n;if(a.indexOf(e.entryId)<0)return null;const i=e.clampIndex(e.targetIndex,0,a.length-1),s=a[i]??"";if(!s)return null;const l=ww({ids:a,draggedId:e.entryId,targetId:s,operation:e.operation});if(nT(a,l))return null;await dV(l);const c=bs().entries.filter(eg),d=c.find(f=>f.id===e.entryId);if(!d)return null;e.setters.setManageId(d.id),e.setters.setRenameDraft(d.name),e.onSelect(d.id);const p=c.findIndex(f=>f.id===d.id)+1;return e.setters.setStatus(gV(d.name,p,c.length)),d}async function N0e(e){const t=e.entries.find(o=>o.id===e.entryId);if(!t)return null;const n=e.entries.findIndex(o=>o.id===e.entryId);if(await LI(e.entryId)===false)return null;const r=bs().entries.filter(eg),a=S0e(r,n);return a?(e.setters.setManageId(a.id),e.setters.setRenameDraft(a.name),e.onSelect(a.id)):yV(e.setters),e.setters.setStatus(w0e(t.name)),t}function O0e(e){e.event.dataTransfer.effectAllowed="move",e.event.dataTransfer.setData("text/plain",e.entryId),Q0(e.event.dataTransfer),e.setDragId(e.entryId),e.setDropId(e.entryId)}function _0e(e){e.event.preventDefault();const t=Hy(e.operation,e.entryId);e.dropId!==t&&e.setDropId(t)}async function z0e(e){e.event.preventDefault();const t=e.sessionDraggedId||e.event.dataTransfer.getData("text/plain")||e.dragId;if(e.setDragId(""),e.setDropId(""),!t||t===e.targetId||!e.visibleOrderIds?.length)return!1;const n=e.visibleOrderIds.filter((a,o,i)=>a&&i.indexOf(a)===o);if(!n.includes(t))return!1;const r=n.findIndex(a=>a===e.targetId);return r<0?!1:(await e.onMoveToIndex(t,r,e.operation,n),!0)}function j0e(e){e.setDragId(""),e.setDropId("")}function G0e(e){return t=>{const n=t.detail;if(n?.role==="loop"&&n.id){if(n.selectOnRegister===false)return;if(typeof __XenStarterDemoIds!=="undefined"&&__XenStarterDemoIds.includes(n.id))return;const r=bs().entries.find(a=>a.id===n.id);/* M8.4.1: Loop-Rec owns its activation AFTER the durable Session reference is committed. The global Material-import event must never preselect an unowned Session Take. */if(r?.sessionTake)return;if(r&&hV(r)){e.setStatus(`Root Follow prepared: ${r.name} · Material Track selection remains unchanged.`);return}e.pendingRegisteredLoopIdRef.current=n.id,e.updateNParams({materialLoopId:n.id,materialLoopActive:!0}),r&&e.setStatus(`Newly imported: ${r.name} · ${r.bars} bars.`)}}}function H0e(e){return t=>{const n=t.detail;if(n?.id&&(e.pendingRegisteredLoopIdRef.current===n.id&&(e.pendingRegisteredLoopIdRef.current=""),n.id===e.currentMaterialLoopId())){const r=bs().entries.find(a=>a.role==="loop"&&a.id!==n.id)?.id??"";e.updateNParams({materialLoopId:r,materialLoopActive:r?e.currentMaterialLoopActive():!1}),r||e.setStatus("No Material Track loop selected anymore.")}}}function m3(e){return e?.name??""}function V0e(e){const{followForgeHandoff:t,materialLoopActive:n,effectiveLoopMyzelGroup:r,currentGroup:a}=e;return!t||!n||!r||a===r?null:r}function W0e(e){return e.replace(/\.[^.]+$/,"").trim()||"Loop Upload"}function q0e(e){return __xenAudioMaterialBars(e,64)}function Q0e(e){return Math.max(1,Math.min(16,Math.round(e)||1))}async function U0e(e){if(globalThis.__XenAudioDecode?.decode){const a=await globalThis.__XenAudioDecode.decode(e,{name:e?.name||"",type:e?.type||""});return Math.max(.05,a.duration)}const t=window.AudioContext||window.webkitAudioContext;if(!t)throw new Error("AudioContext unavailable.");const n=new t;try{const r=await e.arrayBuffer(),a=await n.decodeAudioData(r);return Math.max(.05,a.duration)}finally{try{await n.close()}catch{}}}async function SV(e){const t=q0e(e.bars),n=await U0e(e.file),r=n,a=e.target==="root-follow",o=W0e(e.file.name);return $T({name:o,role:"loop",bpm:108,bars:t,guideSegments:Q0e(t),guideMarkers:[.25,.5,.75],loopStartSec:0,loopEndSec:n,rootHz:Number.isFinite(e.rootHz??NaN)?e.rootHz??null:null,sourceVersion:"xensonar-direct-loop-upload-v1",renderMode:a?"direct-root-follow-loop-upload":"direct-material-loop-upload",durationSec:n,intendedLoopDurationSec:r,workspaceOrigin:"haupttraum-direct-upload",routeSummary:a?"Direct loop upload from Root Follow Manager: the audio file remains loop material and is placed in the live-controllable Root Follow bank.":"Direct loop upload from Material Track Manager: the audio file is saved as a stable Material Track loop without a SpectralForge detour.",stabilizeBy:"Bars were set manually during upload; Xensonar interprets the audio duration against this bar count.",rootFollowPreferred:a},e.file)}// User intent owns delayed native activation; the shared Starter preparation keeps its own lifetime.
const __xenStarterNativeEpoch={material:0,rootFollow:0},__xenStarterNativeWaiting={material:false,rootFollow:false};
function __xenStarterNativeCancel(scope){if(typeof __XenQuick!=='undefined')__XenQuick.cancelActivation?.();__xenStarterNativeEpoch[scope]++;__xenStarterNativeWaiting[scope]=false;}
function __xenStarterNativePending(value='material'){if(typeof __XenStarterMaterial==='undefined')return false;const ready=__XenStarterMaterial.snapshot().phase==='ready';if(__XenStarterMaterial.requested(value)){const id=typeof value==='string'?value:value.id;return !ready||!bs().entries.some(entry=>entry.id===id&&entry.blob?.size>44)||!__xenStarterIsDirectSynth(id)}return !ready&&['material','rootFollow'].includes(value)&&__XenStarterMaterial.pending();}
function __xenStarterNativeWatch(scope,values){const previous=P.useRef(values);P.useEffect(()=>{if(values.some((value,index)=>value!==previous.current[index]))__xenStarterNativeCancel(scope);previous.current=values;},values);P.useEffect(()=>()=>__xenStarterNativeCancel(scope),[]);}
function __xenStarterNativeEntries(scope){
 const rows=bs().entries.filter(entry=>entry.role==='loop'&&!entry.sessionTake);
 if(scope==='material')return [...rows.filter(eg),...bs().entries.filter(entry=>entry.role==='loop'&&entry.sessionTake&&__XenMetaSessions.activeSessionTakeIds().includes(entry.id))];
 const bank=Yp(),members=new Set([...bank.memberIds,...rows.filter(entry=>entry.rootFollowPreferred).map(entry=>entry.id)]),ordered=[...bank.orderedIds,...members];
 return [...new Set(ordered)].filter(id=>members.has(id)).map(id=>rows.find(entry=>entry.id===id)).filter(Boolean).map(entry=>bank.aliases[entry.id]?.trim()?{...entry,name:bank.aliases[entry.id].trim()}:entry);
}
function __xenStarterNativeRun(scope,action,status,request=scope,activation=true){
 const epoch=++__xenStarterNativeEpoch[scope];__xenStarterNativeWaiting[scope]=activation;
 status?.('Preparing saved loops …');
 void(async()=>{try{
  await __ensureMaterialLibraryHydrated();
  if(__xenStarterNativePending(request))await __XenStarterMaterial.ensure(request);
  if(epoch!==__xenStarterNativeEpoch[scope])return;
  __xenStarterNativeWaiting[scope]=false;status?.('Saved loops ready.');action(__xenStarterNativeEntries(scope));
 }catch(error){if(epoch===__xenStarterNativeEpoch[scope]){__xenStarterNativeWaiting[scope]=false;status?.(String(error?.message??error));}}})();
 return true;
}
function K0e(e){const{materialLoopId:t,materialLoopActive:n,getCurrentMaterialLoopId:r,getCurrentMaterialLoopActive:a,updateNParams:o,clampIndex:i,hotkeyCount:s,validGroups:l}=e,[c,d]=P.useState(""),[p,f]=P.useState(""),[b,g]=P.useState(""),[y,x]=P.useState(""),[A,M]=P.useState(""),v=P.useRef(!1),w=P.useRef(""),{allLoopMaterials:R,exportedLoopMaterials:k,recentLoopHotkeyEntries:I,selectedLoopMaterial:E,managedLoopMaterial:F,managedLoopIndex:L,selectedLoopHandoffProfile:B,effectiveLoopMyzelGroup:O}=v0e({materialLoopId:t,manageId:p,hotkeyCount:s,validGroups:l}),T=(Q,ne="ui")=>{const sessionEntry=bs().entries.find(x=>x.id===Q&&x.sessionTake&&__XenMetaSessions.activeSessionTakeIds().includes(x.id));if(sessionEntry){o({materialLoopId:Q,materialLoopActive:true,materialLoopSyncToBeat:true});d("Session take "+sessionEntry.name+" active.");return;}if(__xenStarterNativePending(Q)){__xenStarterNativeRun('material',entries=>{if(C0e({entries,entryId:Q,source:ne,updateNParams:o,setStatus:d,setBrowseArmed:value=>{v.current=value}})&&p){const selected=entries.find(entry=>entry.id===Q);f(selected.id);g(m3(selected))}},d,Q);return;}__xenStarterNativeCancel('material');if(!C0e({entries:k,entryId:Q,source:ne,updateNParams:o,setStatus:d,setBrowseArmed:de=>{v.current=de}})||!p)return;const ie=k.find(de=>de.id===Q);ie&&(f(ie.id),g(m3(ie)))},_=()=>{if(__xenStarterNativeWaiting.material){__xenStarterNativeCancel('material');o({materialLoopActive:false});d('Material Track stopped.');return;}if(!a()&&__xenStarterNativePending()){__xenStarterNativeRun('material',entries=>{if(!entries.length)return;const selected=entries.find(entry=>entry.id===r())??entries[0];const active=!a();o({materialLoopId:selected.id,materialLoopActive:active});d(M0e(active))},d);return;}__xenStarterNativeCancel('material');k0e({currentActive:a(),updateNParams:o,setStatus:d,setBrowseArmed:Q=>{v.current=Q}})},G=()=>{__xenStarterNativeCancel('material');yV({setManageId:f,setRenameDraft:g,setDragId:x,setDropId:M})},j=Q=>{if(__xenStarterNativePending()){__xenStarterNativeRun('material',entries=>E0e({entries,requestedId:Q||r()||entries[0]?.id,activeId:r(),setters:{setManageId:f,setRenameDraft:g}}),d,'material',false);return;}__xenStarterNativeCancel('material');E0e({entries:k,requestedId:Q,activeId:r(),setters:{setManageId:f,setRenameDraft:g}})},N=Q=>{if(__xenStarterNativePending(Q)){__xenStarterNativeRun('material',entries=>F0e({entries,entryId:Q,setters:{setManageId:f,setRenameDraft:g,setStatus:d},onSelect:ne=>T(ne,'browser')}),d,Q);return;}__xenStarterNativeCancel('material');F0e({entries:k,entryId:Q,setters:{setManageId:f,setRenameDraft:g,setStatus:d},onSelect:ne=>T(ne,"browser")})},W=async()=>{await T0e({managedLoopMaterial:F,renameDraft:b,setters:{setRenameDraft:g,setStatus:d}})},V=Q=>{L0e({entries:k,managedIndex:L,activeId:r(),direction:Q,setters:{setManageId:f,setRenameDraft:g,setStatus:d},onSelect:ne=>T(ne,"browser")})},U=async Q=>{await B0e({managedLoopMaterial:F,direction:Q,setters:{setManageId:f,setRenameDraft:g,setStatus:d},onSelect:ne=>T(ne,"browser")})},H=async(Q,ne,ee="insert-before",ie)=>{await D0e({entryId:Q,targetIndex:ne,operation:ee,visibleOrderIds:ie,clampIndex:i,setters:{setManageId:f,setRenameDraft:g,setStatus:d},onSelect:de=>T(de,"browser")})},q=async Q=>{await N0e({entries:k,entryId:Q,setters:{setManageId:f,setRenameDraft:g,setDragId:x,setDropId:M,setStatus:d},onSelect:ne=>T(ne,"browser")})},K=(Q,ne)=>{O0e({event:Q,entryId:ne,setDragId:x,setDropId:M})},Y=(Q,ne,ee="swap")=>{_0e({event:Q,entryId:ne,operation:ee,dropId:A,setDropId:M})},J=async(Q,ne,ee="swap",ie,de)=>{await z0e({event:Q,targetId:ne,operation:ee,dragId:y,sessionDraggedId:de,setDragId:x,setDropId:M,visibleOrderIds:ie,onMoveToIndex:H})},Z=()=>{j0e({setDragId:x,setDropId:M})},te=async(Q,ne)=>{try{d("Loop upload is reading audio file …");const ee=await SV({file:Q,bars:ne,target:"material"});o({materialLoopId:ee.id,materialLoopActive:!0}),f(ee.id),g(ee.name),d(`Loop uploaded: ${ee.name} · ${ee.bars} bars.`)}catch(ee){console.error("[xensonar][material-loop-upload]",ee),d(ee instanceof Error?ee.message:"Loop upload failed.")}},X=Q=>{if(__xenStarterNativePending()){__xenStarterNativeRun('material',entries=>P0e({entries,currentId:r(),key:Q,directCount:s,browseArmed:v.current,updateNParams:o,setStatus:d,setBrowseArmed:value=>{v.current=value}}),d);return;}__xenStarterNativeCancel('material');P0e({entries:k,currentId:r(),key:Q,directCount:s,browseArmed:v.current,updateNParams:o,setStatus:d,setBrowseArmed:ne=>{v.current=ne}})};__xenStarterNativeWatch('material',[t,n]);return P.useEffect(()=>{const Q=m3(F);Q&&g(Q)},[F]),P.useEffect(()=>{if(__xenStarterNativeWaiting.material)return;const Q=Kfe({entries:k,currentId:r(),currentActive:a(),pendingRegisteredId:w.current,preserveCurrentId:__XenMetaSessions.hasWorkingSession()});Q.clearPendingRegisteredId&&(w.current=""),Q.patch&&o(Q.patch)},[k,n,t,o]),P.useEffect(()=>{const Q=G0e({pendingRegisteredLoopIdRef:w,updateNParams:o,setStatus:d}),ne=H0e({pendingRegisteredLoopIdRef:w,currentMaterialLoopId:r,currentMaterialLoopActive:a,updateNParams:o,setStatus:d}),ee=l3("registered",(de,oe)=>Q(oe)),ie=l3("deleted",(de,oe)=>ne(oe));return()=>{ee(),ie()}},[n,t,o]),{materialLoopUiStatus:c,materialLoopRenameDraft:b,materialLoopDragId:y,materialLoopDropId:A,allLoopMaterials:R,exportedLoopMaterials:k,recentLoopHotkeyEntries:I,selectedLoopMaterial:E,managedLoopMaterial:F,managedLoopIndex:L,selectedLoopHandoffProfile:B,effectiveLoopMyzelGroup:O,setMaterialLoopRenameDraft:g,selectMaterialLoopDirect:T,toggleMaterialLoopDirect:_,closeMaterialLoopManager:G,openMaterialLoopManager:j,activateManagedMaterialLoop:N,saveMaterialLoopRename:W,browseManagedMaterialLoop:V,shiftMaterialLoopOrder:U,deleteMaterialLoopDirect:q,uploadMaterialLoopFile:te,handleMaterialLoopDragStart:K,handleMaterialLoopDragOver:Y,handleMaterialLoopDrop:J,handleMaterialLoopDragEnd:Z,browseMaterialLoopWithUmlaut:X}}const $0e=["synth-live","synth-frozen-sample","material-import","sample-block"];function X0e(e){return typeof e=="string"&&$0e.includes(e)?e:null}function XT(e){const t=X0e(e.renderSourceKind);return t||(e.noteClass==="material-base"||e.noteClass==="material-fragment"?"material-import":typeof e.presetId=="string"&&e.presetId.startsWith("sample:")?"sample-block":"synth-live")}function vV(e){return e==="material-import"||e==="sample-block"||e==="synth-frozen-sample"}const Y0e=3,Zf={sourceKind:"material",renderMode:"flowing",anchorGridStep:null,synthPattern:null,synthPatch:null,formantWindowPlan:null};function Wt(e,t,n=-1/0,r=1/0){return Number.isFinite(e??NaN)?Math.max(n,Math.min(r,Number(e))):t}function J0e(e){return Array.isArray(e)?e.filter(t=>typeof t=="string"):[]}function Z0e(e){if(!e||typeof e!="object")return null;const t=e;return typeof t.id!="string"?null:{id:t.id,label:typeof t.label=="string"?t.label:t.id,color:typeof t.color=="string"?t.color:"#c084fc",instrumentRole:t.instrumentRole==="bass"||t.instrumentRole==="companion"||t.instrumentRole==="aux"||t.instrumentRole==="texture"?t.instrumentRole:"aux",instrumentPreset:typeof t.instrumentPreset=="string"?t.instrumentPreset:null,patternPresetId:typeof t.patternPresetId=="string"?t.patternPresetId:null,enabled:t.enabled!==!1,volume:Wt(t.volume,.8,0,1),pan:Wt(t.pan,0,-1,1)}}function ege(e,t=null){if(!e||typeof e!="object")return null;const n=e;if(typeof n.id!="string"||typeof n.trackId!="string")return null;const r=n.noteClass==="material-base"||n.noteClass==="material-fragment"||n.noteClass==="carrier-field"||n.noteClass==="carrier-fragment"?n.noteClass:"standard",a=typeof n.instrumentPresetOverride=="string"?n.instrumentPresetOverride:null,o=Wt(n.durationBeats,.25,n.carrierGeometryVersion===1?1e-9:.0625);return{id:n.id,carrierGeometryVersion:n.carrierGeometryVersion===1?1:null,trackId:n.trackId,startBeat:Wt(n.startBeat,0,0),durationBeats:o,gridStepOffset:Math.round(Wt(n.gridStepOffset,0)),channelIndex:Math.round(Wt(n.channelIndex,0,0)),octaveOffset:Math.round(Wt(n.octaveOffset,0)),velocity:Wt(n.velocity,.8,0,1),gate:Wt(n.gate,1,0,1.5),lineId:typeof n.lineId=="string"?n.lineId:null,lineHz:Number.isFinite(n.lineHz??NaN)?Math.max(1,Number(n.lineHz)):null,instrumentPresetOverride:a,compiledGainCurve:Array.isArray(n.compiledGainCurve)?n.compiledGainCurve.slice(0,512).map(i=>Wt(i,1,0,4)):null,compiledPitchSemitones:Array.isArray(n.compiledPitchSemitones)?n.compiledPitchSemitones.slice(0,512).map(i=>Wt(i,0,-48,48)):null,panOverride:Number.isFinite(n.panOverride)?Wt(n.panOverride,0,-1,1):null,carrierIntegralTimbre:AV(n.carrierIntegralTimbre),materialPitchMode:typeof n.materialPitchMode=="string"?n.materialPitchMode:null,noteClass:r,renderSourceKind:XT({renderSourceKind:n.renderSourceKind,noteClass:r,presetId:a??t}),sourceMaterialId:typeof n.sourceMaterialId=="string"?n.sourceMaterialId:null,carrierTransfer:n.carrierTransfer&&n.carrierTransfer.version===1?{version:1,...(n.carrierTransfer.instrumentPolicy==="track"?{instrumentPolicy:"track"}:{}),mode:["last-hearing","scattered","monotone","grained"].includes(n.carrierTransfer.mode)?n.carrierTransfer.mode:null,materialId:typeof n.carrierTransfer.materialId==="string"?n.carrierTransfer.materialId:null,projectId:typeof n.carrierTransfer.projectId==="string"?n.carrierTransfer.projectId:null,revision:Number.isFinite(n.carrierTransfer.revision)?n.carrierTransfer.revision:null,sourceVoiceId:typeof n.carrierTransfer.sourceVoiceId==="string"?n.carrierTransfer.sourceVoiceId:null,geometryVersion:n.carrierTransfer.geometryVersion===1?1:null,fallbackKind:["basic-synth","native-compatible"].includes(n.carrierTransfer.fallbackKind)?n.carrierTransfer.fallbackKind:null}:null,anchorHz:Number.isFinite(n.anchorHz??NaN)?Math.max(1,Number(n.anchorHz)):null,sourceTempoBpm:Number.isFinite(n.sourceTempoBpm??NaN)?Math.max(1,Number(n.sourceTempoBpm)):null,sourceLoopDurationSec:Number.isFinite(n.sourceLoopDurationSec??NaN)?Math.max(.005,Number(n.sourceLoopDurationSec)):null,sampleOffsetSec:Number.isFinite(n.sampleOffsetSec??NaN)?Math.max(0,Number(n.sampleOffsetSec)):null,samplePlaybackDurationSec:Number.isFinite(n.samplePlaybackDurationSec??NaN)?Math.max(.005,Number(n.samplePlaybackDurationSec)):null,fadeInBeats:Wt(n.fadeInBeats,0,0,o),fadeOutBeats:Wt(n.fadeOutBeats,0,0,o),localField:n.localField&&typeof n.localField=="object"?n.localField:null,spectralWindowMeta:n.spectralWindowMeta&&typeof n.spectralWindowMeta=="object"?n.spectralWindowMeta:null}}function tge(e){if(!e||typeof e!="object")return null;const t=e,n=Array.isArray(t.tracks)?t.tracks.map(Z0e).filter(a=>!!a):[],r=new Map(n.map(a=>[a.id,a.instrumentPreset]));return{bars:Math.max(1,Math.round(Wt(t.bars,1,1))),beatsPerBar:Math.max(1,Wt(t.beatsPerBar,4,1)),stepsPerBar:Math.max(1,Math.round(Wt(t.stepsPerBar,16,1))),segmentCount:Math.max(1,Math.round(Wt(t.segmentCount,4,1))),baseHz:Math.max(1,Wt(t.baseHz,220,1)),tuning:typeof t.tuning=="string"?t.tuning:"12edo",repetitionModel:typeof t.repetitionModel=="string"?t.repetitionModel:"octave",activeTrackIds:Array.from(new Set(J0e(t.activeTrackIds))),tracks:n,notes:Array.isArray(t.notes)?t.notes.map(a=>{const o=a&&typeof a=="object"?a:null,i=typeof o?.trackId=="string"?r.get(o.trackId)??null:null;return ege(a,i)}).filter(a=>!!a):[],...__xenRflNodalBankClean(t.nodalInstruments),...__xenRflEntBankClean(t.entrophonInstruments)}}
/* RFL-ML-DIRECT-01: Nodal instruments travel with the Root Follow entry (keys `nodal:…`, at most 48, plain JSON); normalized when played. */
function __xenRflEntBankClean(bank){if(!bank||typeof bank!=="object"||Array.isArray(bank))return{};const out={};let n=0;for(const [k,v] of Object.entries(bank)){if(typeof k!=="string"||!k.startsWith("entrophon:")||k.length>220||!v||typeof v!=="object")continue;if(++n>48)break;out[k]=JSON.parse(JSON.stringify(v))}return n?{entrophonInstruments:out}:{}}
function __xenRflNodalBankClean(bank){if(!bank||typeof bank!=="object"||Array.isArray(bank))return{};const out={};let n=0;for(const [k,v] of Object.entries(bank)){if(typeof k!=="string"||!k.startsWith("nodal:")||k.length>220||!v||typeof v!=="object")continue;if(++n>48)break;out[k]=JSON.parse(JSON.stringify(v))}return n?{nodalInstruments:out}:{}}function nge(e){if(!e||typeof e!="object")return null;const t=e;return typeof t.id!="string"?null:{id:t.id,instrumentPreset:typeof t.instrumentPreset=="string"?t.instrumentPreset:null,patternPresetId:typeof t.patternPresetId=="string"?t.patternPresetId:null,enabled:t.enabled!==!1,volume:Wt(t.volume,.8,0,1),pan:Wt(t.pan,0,-1,1)}}function AV(e){if(!e||typeof e!="object")return null;const t=e;if(t.schemaVersion!=="carrier-integral-timbre-v1")return null;const n=[];if(Array.isArray(t.oscillators))for(const a of t.oscillators){if(!a||typeof a!="object")continue;const o=a,i=o.type==="sine"||o.type==="square"||o.type==="sawtooth"||o.type==="triangle"?o.type:"sine",s=Wt(o.gain,.1,0,1);if(!(s<=1e-4)&&(n.push({type:i,gain:s,freqMul:Wt(o.freqMul,1,.125,8),detune:Wt(o.detune,0,-1200,1200)}),n.length>=6))break}const r=t.filterType==="lowpass"||t.filterType==="highpass"||t.filterType==="bandpass"?t.filterType:"bandpass";return{schemaVersion:"carrier-integral-timbre-v1",presetId:typeof t.presetId=="string"?t.presetId:"neutral-body",paramsHash:typeof t.paramsHash=="string"?t.paramsHash:"unknown",oscillators:n,filterType:r,filterFrequency:Wt(t.filterFrequency,1650,160,7200),filterQ:Wt(t.filterQ,.9,.1,8),attackScale:Wt(t.attackScale,.08,.005,.6),releaseScale:Wt(t.releaseScale,.42,.04,1.4),transientGain:Wt(t.transientGain,.1,0,.45),panSpread:Wt(t.panSpread,.14,0,.65),drive:Wt(t.drive,.18,0,1),outputGain:Wt(t.outputGain,.82,.18,1)}}function rge(e){if(!e||typeof e!="object")return null;const t=e;return{compositionPresetId:typeof t.compositionPresetId=="string"?t.compositionPresetId:"jazz",baseHz:Math.max(1,Wt(t.baseHz,220,1)),tuning:typeof t.tuning=="string"?t.tuning:"12edo",repetitionModel:typeof t.repetitionModel=="string"?t.repetitionModel:"octave",trackPatches:Array.isArray(t.trackPatches)?t.trackPatches.map(nge).filter(n=>!!n):[],carrierIntegralTimbre:AV(t.carrierIntegralTimbre??null)}}function Nd(e,t=64,n=-1/0,r=1/0){const o=(Array.isArray(e)?e:ArrayBuffer.isView(e)?Array.from(e):[]).map(i=>Wt(i,0,n,r)).filter(i=>Number.isFinite(i));return o.length?o.slice(0,512):new Array(Math.max(2,Math.min(512,Math.round(t||64)))).fill(0)}function age(e,t){if(!e||typeof e!="object")return null;const n=e,r=n.role==="body-band"||n.role==="surface-band"||n.role==="residual-band"||n.role==="transient-dust"?n.role:"core-line";return{id:typeof n.id=="string"&&n.id.trim()?n.id:`root-follow-formant-band-${r}`,role:r,centerRatioCurve:Nd(n.centerRatioCurve,t,.03125,96),bandwidthRatioCurve:Nd(n.bandwidthRatioCurve,t,.001,16),gainCurve:Nd(n.gainCurve,t,0,1),confidenceCurve:Array.isArray(n.confidenceCurve)||ArrayBuffer.isView(n.confidenceCurve)?Nd(n.confidenceCurve,t,0,1):void 0,roughnessCurve:Array.isArray(n.roughnessCurve)||ArrayBuffer.isView(n.roughnessCurve)?Nd(n.roughnessCurve,t,0,1):void 0}}function oge(e){if(!e||typeof e!="object")return null;const t=e;if(t.schemaVersion!=="root-follow-formant-window-plan-v1")return null;const n=Math.max(2,Math.min(512,Math.round(Wt(t.curveResolution,64,2,512)))),r=Math.max(1,Math.min(32,Math.round(Wt(t.maxBands,8,1,32)))),a=Array.isArray(t.bands)?t.bands.map(i=>age(i,n)).filter(i=>!!i).slice(0,r):[],o=t.summary??{};return{schemaVersion:"root-follow-formant-window-plan-v1",sourceMachineId:typeof t.sourceMachineId=="string"?t.sourceMachineId:"unknown-formant-machine",sourceSchemaVersion:typeof t.sourceSchemaVersion=="string"?t.sourceSchemaVersion:"unknown-source-schema",curveResolution:n,maxBands:r,rootReferenceHz:Wt(t.rootReferenceHz,110,1,48e3),durationBeats:Wt(t.durationBeats,4,.0625,512),bands:a,roughnessCurve:Nd(t.roughnessCurve,n,0,1),transientDustCurve:Nd(t.transientDustCurve,n,0,1),residualEnergyCurve:Nd(t.residualEnergyCurve,n,0,1),summary:{inputEnergy:Wt(o.inputEnergy,0,0),retainedLineEnergy:Wt(o.retainedLineEnergy,0,0),textureEnergy:Wt(o.textureEnergy,0,0),transientEnergy:Wt(o.transientEnergy,0,0),rawMaxSliceGain:Wt(o.rawMaxSliceGain,0,0),maxSliceGain:Wt(o.maxSliceGain,0,0),safeGainCeiling:Wt(o.safeGainCeiling,.86,0,4),gainCeilingScaleCount:Math.round(Wt(o.gainCeilingScaleCount,0,0)),bandCount:Math.round(Wt(o.bandCount,a.length,0)),curveResolution:Math.round(Wt(o.curveResolution,n,2,512)),estimatedAutomationCurves:Math.round(Wt(o.estimatedAutomationCurves,a.length*3+3,0)),emptySliceCount:Math.round(Wt(o.emptySliceCount,0,0)),opposingTrackPairCount:Math.round(Wt(o.opposingTrackPairCount,0,0)),maxResidualSlice:Wt(o.maxResidualSlice,0,0),maxRoughnessSlice:Wt(o.maxRoughnessSlice,0,0),maxTransientDustSlice:Wt(o.maxTransientDustSlice,0,0)}}}function __xenPitchIdentity(value){
 if(!value||value.version!==1||!['main','nested','free','unknown'].includes(value.reference))return null;
 if(value.reference==='nested'&&(typeof value.tuningId!=='string'||!value.tuningId||value.tuningId.length>160))return null;
 return {version:1,reference:value.reference,tuningId:value.reference==='nested'?value.tuningId:null,
  pitchConstraint:['continuous','discrete'].includes(value.pitchConstraint)?value.pitchConstraint:'unknown'};
}
function __xenRflPitchLabel(config){
 const identity=__xenPitchIdentity(config?.pitchIdentity);
 if(!identity||identity.reference==='unknown')return 'Unknown';
 const label=identity.reference==='main'?'Main Grid':identity.reference==='nested'?'Nested Tuning · '+identity.tuningId:'Free / Fretless';
 return label+(identity.pitchConstraint==='continuous'?' · Continuous':identity.pitchConstraint==='discrete'?' · Discrete':'');
}
function tg(e){const t=e&&typeof e=="object"?e:{},n=t.sourceKind==="synth"?"synth":"material",r=t.renderMode==="grainy"?"grainy":t.renderMode==="direct"?"direct":"flowing",a=tge(t.synthPattern??null),o=rge(t.synthPatch??null),i=oge(t.formantWindowPlan??null);return{sourceKind:n,...(t.carrierGeometryVersion===1?{carrierGeometryVersion:1}:{}),...(__xenPitchIdentity(t.pitchIdentity)?{pitchIdentity:__xenPitchIdentity(t.pitchIdentity)}:{}),renderMode:n==="synth"?"direct":r==="direct"?"flowing":r,anchorGridStep:Number.isFinite(t.anchorGridStep??NaN)?Math.round(Number(t.anchorGridStep)):null,synthPattern:n==="synth"?a:null,synthPatch:n==="synth"?o:null,formantWindowPlan:i}}function BI(e,t){return JSON.stringify(tg(e))===JSON.stringify(tg(t))}function YT(){return{schemaVersion:Y0e,memberIds:[],orderedIds:[],aliases:{},entryConfigs:{}}}const HS="xensonar-root-follow-loop-bank-v1";Vy.rootFollowBankSync;const z2=YT();function p3(e){return Array.isArray(e)?e.filter(t=>typeof t=="string"):[]}function Gp(e){const t=e&&typeof e=="object"?e:{},n=p3(t.orderedIds),r=p3(t.memberIds),a=r.length?r:n,o=Array.from(new Set(n.filter(d=>a.includes(d)))),i=Array.from(new Set(a)),s=t.aliases&&typeof t.aliases=="object"?Object.fromEntries(Object.entries(t.aliases).filter(([d,p])=>typeof d=="string"&&typeof p=="string")):{},l=t.entryConfigs&&typeof t.entryConfigs=="object"?t.entryConfigs:{},c=Object.fromEntries(i.map(d=>[d,tg(l[d]??Zf)]));return{schemaVersion:3,memberIds:i,orderedIds:o,aliases:s,entryConfigs:c}}function xV(e){return Gp({...YT(),...e})}/* XMEM-MR03A opt-in Root IDB authority. Flag must be set by disposable test harness BEFORE module boot. */
const __XMEM_MR03_ROOT_PILOT=typeof window!=="undefined"&&window.__XMEM_MR03_ENABLE_ROOT__===true;
function Yp(){if(__XMEM_MR03_ROOT_PILOT)return Gp(window.__XenRFLDirect01.readSync());if(typeof window>"u")return z2;try{const e=window.localStorage.getItem(HS);return e?Gp(JSON.parse(e)):z2}catch{return z2}}
function UA(e){if(__XMEM_MR03_ROOT_PILOT){const owner=window.__XenRFLDirect01;if(owner.status().state!=="active")return Promise.reject(Error("Root Follow IDB not yet hydrated or blocked"));const t=Gp(e);return owner.commit(t).then(result=>{if(result?.skipped)throw Error("Root Follow commit skipped during hydration");ri("rootFollowBankSync",t);return true})}if(!(typeof window>"u"))try{const t=Gp(e);window.localStorage.setItem(HS,JSON.stringify(t)),ri("rootFollowBankSync",t)}catch{}}
function ige(){if(__XMEM_MR03_ROOT_PILOT)return window.__XenRFLDirect01.clear().then(()=>{ri("rootFollowBankSync",YT());return true});if(typeof window>"u")return;const e=YT();try{window.localStorage.removeItem(HS)}catch{}try{ri("rootFollowBankSync",e)}catch{}}
if(__XMEM_MR03_ROOT_PILOT)void window.__XenRFLDirect01.start(Gp,(bank,status)=>{ri("rootFollowBankSync",bank);if(status.state==='blocked')window.dispatchEvent(new CustomEvent('xensonar:root-follow-storage-error',{detail:status.reason}));}).catch(error=>console.error('[XMEM-MR03A] Root hydration blocked',error));
function sge(e){const t=e.validIds?new Set(e.validIds):null,n=s=>e.idMap.get(s)??s,r=Array.from(new Set(e.bank.memberIds.map(n).filter(s=>!t||t.has(s)))),a=Array.from(new Set(e.bank.orderedIds.map(n).filter(s=>r.includes(s)&&(!t||t.has(s))))),o=Object.fromEntries(Object.entries(e.bank.aliases).map(([s,l])=>[n(s),l]).filter(([s,l])=>typeof s=="string"&&typeof l=="string"&&r.includes(s)&&(!t||t.has(s)))),i=Object.fromEntries(Object.entries(e.bank.entryConfigs).map(([s,l])=>[n(s),tg(l)]).filter(([s])=>r.includes(s)&&(!t||t.has(s))));return{schemaVersion:3,memberIds:r,orderedIds:a,aliases:o,entryConfigs:i}}function lge(e,t){return e.memberIds.length===t.memberIds.length&&e.memberIds.every((n,r)=>n===t.memberIds[r])&&e.orderedIds.length===t.orderedIds.length&&e.orderedIds.every((n,r)=>n===t.orderedIds[r])&&Object.keys(e.aliases).length===Object.keys(t.aliases).length&&Object.entries(e.aliases).every(([n,r])=>t.aliases[n]===r)&&Object.keys(e.entryConfigs).length===Object.keys(t.entryConfigs).length&&Object.entries(e.entryConfigs).every(([n,r])=>{const a=t.entryConfigs[n];return a?BI(a,r):!1})}function h3(e,t,n,r){return ww({ids:e,draggedId:t,targetId:n,operation:r})}/* Legacy rescue: older saved Root Follow banks can still contain a synth-event recipe
   with Nodal IDs. There is no Nodal synth-event player in Root Follow. If its independent
   WAV snapshot still exists, play that WAV without changing the persisted old recipe.
   Do not apply this to ordinary synth loops or to an entry with missing audio. */
function __mlRflLegacyNodalFallback(entry,config){
 if(config?.sourceKind!=="synth"||!entry?.blob||!(entry.blob.size>44))return config;
 const pattern=config.synthPattern;
 // RFL-ML-DIRECT-01/02: Nodal and Entrophon notes are synthesized by the direct path. The rendered audio is used only when an instrument
 // can be found neither in the entry (synthPattern.nodalInstruments / entrophonInstruments) nor in factory/library (older entries of
 // project-only instruments).
 const unsupported=id=>typeof id==="string"&&(id.startsWith("nodal:")&&!__xenRflNodalInstrument(id,pattern?.nodalInstruments)||id.startsWith("entrophon:")&&!__xenRflEntInstrument(id,pattern?.entrophonInstruments));
 if(!pattern?.tracks?.some(track=>unsupported(track.instrumentPreset)) &&
    !pattern?.notes?.some(note=>unsupported(note.instrumentPresetOverride)))return config;
 return {...config,sourceKind:"material",renderMode:"flowing",anchorGridStep:null,
   synthPattern:null,synthPatch:null,formantWindowPlan:null};
}
function cge({exportedLoopMaterials:e,rootFollowLoopId:t,updateNParams:n,hotkeyCount:r,getCurrentRootFollowAnchorHz:a,getDefaultRootFollowAnchorHz:o}){const[i,s]=P.useState(()=>Yp()),[l,c]=P.useState(""),[d,p]=P.useState(""),[f,b]=P.useState(""),[g,y]=P.useState(""),[x,A]=P.useState("");const __xmemRflHydration=P.useRef(false);P.useEffect(()=>{s(Z=>{const te=e.filter(oe=>oe.rootFollowPreferred).map(oe=>oe.id),X=Array.from(new Set([...Z.memberIds,...te])),Q=Z.orderedIds.filter(oe=>X.includes(oe)),ne=X.filter(oe=>!Q.includes(oe)),ee=[...Q,...ne],ie=Object.fromEntries(Object.entries(Z.aliases).filter(([oe])=>X.includes(oe))),de=Object.fromEntries(X.map(oe=>[oe,Z.entryConfigs[oe]??Zf]));return X.length===Z.memberIds.length&&X.every((oe,ue)=>oe===Z.memberIds[ue])&&ee.length===Z.orderedIds.length&&ee.every((oe,ue)=>oe===Z.orderedIds[ue])&&Object.keys(ie).length===Object.keys(Z.aliases).length&&Object.entries(ie).every(([oe,ue])=>Z.aliases[oe]===ue)&&Object.keys(de).length===Object.keys(Z.entryConfigs).length&&Object.entries(de).every(([oe,ue])=>{const fe=Z.entryConfigs[oe];return fe?BI(fe,ue):!1})?Z:{...Z,memberIds:X,orderedIds:ee,aliases:ie,entryConfigs:de}})},[e]),P.useEffect(()=>{if(__XMEM_MR03_ROOT_PILOT){
 if(window.__XenRFLDirect01.status().state!=='active'){const safe=Yp();if(!lge(i,safe))s(safe);return}
 const current=Yp();if(!__xmemRflHydration.current){__xmemRflHydration.current=true;if(!lge(i,current)){s(current);return}}
 void UA(i).catch(error=>{console.error('[XMEM-MR03A] Root save failed',error);s(Yp())});return}
 UA(i)},[i]),P.useEffect(()=>{const off=Xd("rootFollowBankSync",Z=>{const te=Z||Yp();s(X=>lge(X,te)?X:te)});
 if(__XMEM_MR03_ROOT_PILOT&&window.__XenRFLDirect01.status().state==='active'){const now=Yp();s(X=>lge(X,now)?X:now)}
 return off},[]),P.useEffect(()=>Xd("rootFollowBankMembership",te=>{const X=te?.entryId,Q=te?.enabled!==!1,ne=te?.config??null;X&&(s(ee=>{const ie=ee.memberIds.includes(X),de=ee.entryConfigs[X]??Zf,oe=ne?tg({...de,...ne}):de,ue=Q?ie?ee.memberIds:[...ee.memberIds,X]:ee.memberIds.filter(le=>le!==X),fe=Q?ie?ee.orderedIds:[...ee.orderedIds.filter(le=>le!==X),X]:ee.orderedIds.filter(le=>le!==X),he=Q?ee.aliases:Object.fromEntries(Object.entries(ee.aliases).filter(([le])=>le!==X)),re=Q?{...ee.entryConfigs,[X]:oe}:Object.fromEntries(Object.entries(ee.entryConfigs).filter(([le])=>le!==X));return ue.length===ee.memberIds.length&&ue.every((le,Ae)=>le===ee.memberIds[Ae])&&fe.length===ee.orderedIds.length&&fe.every((le,Ae)=>le===ee.orderedIds[Ae])&&Object.keys(he).length===Object.keys(ee.aliases).length&&Object.entries(he).every(([le,Ae])=>ee.aliases[le]===Ae)&&Object.keys(re).length===Object.keys(ee.entryConfigs).length&&Object.entries(re).every(([le,Ae])=>{const ce=ee.entryConfigs[le];return ce?BI(ce,Ae):!1})?ee:{...ee,memberIds:ue,orderedIds:fe,aliases:he,entryConfigs:re}}),Q&&te?.activate&&n({rootFollowLoopId:X,rootFollowLoopActive:!0}),c(Q?ne?.sourceKind==="synth"?"Synth loop prepared for Root Follow.":te?.activate?"Loop loaded as Root Follow.":"Loop assigned to Root Follow.":"Loop removed from Root Follow."))}),[n]);const M=P.useMemo(()=>new Map(e.map(Z=>[Z.id,Z])),[e]),v=P.useMemo(()=>{if(i.memberIds.length===0)return[];const Z=i.orderedIds.length?i.orderedIds.filter(X=>i.memberIds.includes(X)):i.memberIds;return[...Z,...i.memberIds.filter(X=>!Z.includes(X))].map(X=>M.get(X)).filter(X=>!!X).map(X=>{const Q=i.aliases[X.id]?.trim();return Q?{...X,name:Q}:X})},[i.aliases,i.memberIds,i.orderedIds,M]),w=P.useMemo(()=>v.slice(0,r),[v,r]);P.useEffect(()=>{__xenStarterNativeWaiting.rootFollow||!v.length||v.some(te=>te.id===t)||n({rootFollowLoopId:v[0]?.id??""})},[v,t,n]);const R=P.useMemo(()=>v.find(Z=>Z.id===t)??null,[v,t]),k=P.useMemo(()=>R?__mlRflLegacyNodalFallback(R,i.entryConfigs[R.id]??Zf):null,[i.entryConfigs,R]),I=P.useMemo(()=>v.find(Z=>Z.id===d)??null,[v,d]),E=P.useMemo(()=>v.findIndex(Z=>Z.id===d),[v,d]),F=()=>{__xenStarterNativeCancel('rootFollow');p(""),b(""),y(""),A("")},L=Z=>{if(__xenStarterNativePending()){__xenStarterNativeRun('rootFollow',entries=>{const row=entries.find(entry=>entry.id===Z)??entries.find(entry=>entry.id===t)??entries[0];if(row){p(row.id);b(row.name)}else c('No Root Follow Loop entries yet.')},c,'rootFollow',false);return;}__xenStarterNativeCancel('rootFollow');const te=v.find(X=>X.id===Z)??v.find(X=>X.id===t)??v[0]??null;if(!te){c("No Root Follow Loop entries yet.");return}p(te.id),b(te.name)},B=Z=>{if(__xenStarterNativePending(Z)){__xenStarterNativeRun('rootFollow',entries=>{const row=entries.find(entry=>entry.id===Z);if(row){n({rootFollowLoopId:row.id,rootFollowLoopActive:true});p(row.id);b(row.name);c(`Root Follow Loop loaded: ${row.name}`)}},c,Z);return;}__xenStarterNativeCancel('rootFollow');const te=v.find(X=>X.id===Z);te&& (n({rootFollowLoopId:te.id,rootFollowLoopActive:!0}),p(te.id),b(te.name),c(`Root Follow Loop loaded: ${te.name}`))},O=()=>{if(!I)return;const Z=f.trim(),X=M.get(I.id)?.name??I.name;s(ne=>{const ee={...ne.aliases};return!Z||Z===X?delete ee[I.id]:ee[I.id]=Z,{...ne,aliases:ee}});const Q=Z||X;b(Q),c(`Root Follow Loop renamed: ${Q}`)},T=Z=>{if(!v.length)return;const te=E>=0?E:Math.max(0,v.findIndex(ne=>ne.id===t)),X=Math.max(0,Math.min(v.length-1,te+Z)),Q=v[X];Q&&(n({rootFollowLoopId:Q.id,rootFollowLoopActive:!0}),p(Q.id),b(Q.name),c(`Root Follow Loop loaded: ${Q.name}`))},_=Z=>{if(!I)return;const te=E+Z;te<0||te>=v.length||(s(X=>({...X,orderedIds:h3(v.map(Q=>Q.id),I.id,v[te]?.id??I.id,"swap")})),c(`Root Follow order changed: ${I.name}`))},G=async Z=>{try{if(!await __xenDeleteLibraryEntry({kind:'rootFollow',id:Z,name:v.find(x=>x.id===Z)?.name},async()=>{await QA(Z,{rootFollowPreferred:!1});return true}))return;const te=v.filter(Q=>Q.id!==Z);s(Q=>({...Q,memberIds:Q.memberIds.filter(ne=>ne!==Z),orderedIds:Q.orderedIds.filter(ne=>ne!==Z),aliases:Object.fromEntries(Object.entries(Q.aliases).filter(([ne])=>ne!==Z)),entryConfigs:Object.fromEntries(Object.entries(Q.entryConfigs).filter(([ne])=>ne!==Z))}));const X=te[Math.max(0,E-1)]??te[0]??null;t===Z&&n({rootFollowLoopId:X?.id??"",rootFollowLoopActive:!!X}),X?(p(X.id),b(X.name)):F(),c(`Root Follow Loop removed: ${I?.name??Z}`)}catch(error){c(error.message)}},j=(Z,te)=>{Z.dataTransfer.effectAllowed="move",Z.dataTransfer.setData("text/plain",te),Q0(Z.dataTransfer),y(te),A(te)},N=(Z,te,X="swap")=>{Z.preventDefault();const Q=Hy(X,te);x!==Q&&A(Q)},W=(Z,te,X="swap",Q,ne)=>{Z.preventDefault();const ee=ne||Z.dataTransfer.getData("text/plain")||g;if(y(""),A(""),!ee||ee===te||!Q?.length)return;const ie=new Set(v.map(fe=>fe.id)),de=Q.filter((fe,he,re)=>fe&&re.indexOf(fe)===he&&ie.has(fe));if(de.indexOf(te)<0||!de.includes(ee))return;s(fe=>({...fe,orderedIds:(()=>{const he=de,re=h3(he,ee,te,X);return nT(he,re)?fe.orderedIds:re})()}));const ue=v.find(fe=>fe.id===ee);ue&&c(`Root Follow order changed: ${ue.name}`)},V=()=>{y(""),A("")},U=()=>Math.max(1,o()),H=Z=>{const te=M.get(Z);if(!Z||!te)return;let X=!1;s(ee=>ee.memberIds.includes(Z)?ee:(X=!0,{...ee,memberIds:[...ee.memberIds,Z],orderedIds:[...ee.orderedIds.filter(ie=>ie!==Z),Z],entryConfigs:{...ee.entryConfigs,[Z]:ee.entryConfigs[Z]??Zf}}));const Q=te.name??Z,ne=U();n({rootFollowLoopId:Z,rootFollowLoopActive:!0}),QA(Z,{rootFollowPreferred:!0,rootHz:Number.isFinite(te.rootHz??NaN)?te.rootHz??null:ne}).catch(ee=>hr("root-follow","mark-root-follow-preferred",ee,{entryId:Z})),c(X?`Loop sent to Root Follow: ${Q}`:`Loop already in Root Follow: ${Q}`)},q=(Z,te)=>{if(!(M.get(Z)??v.find(ne=>ne.id===Z)??null))return;const Q=Tw(te);QA(Z,{rootHz:Q}).then(ne=>{c(Q===null?`Tonal Anchor flexible: ${ne.name}`:`Tonal Anchor set: ${ne.name} · ${Q.toFixed(1)} Hz`)}).catch(ne=>{hr("root-follow","set-root-follow-loop-anchor",ne,{entryId:Z,rootHz:Q}),c("Tonal anchor could not be changed.")})};return{rootFollowLoopEntries:v,recentRootFollowHotkeyEntries:w,selectedRootFollowLoop:R,selectedRootFollowLoopConfig:k,rootFollowLoopUiStatus:l,managedRootFollowLoopMaterial:I,managedRootFollowLoopIndex:E,rootFollowLoopRenameDraft:f,rootFollowLoopDragId:g,rootFollowLoopDropId:x,setRootFollowLoopRenameDraft:b,openRootFollowLoopManager:L,closeRootFollowLoopManager:F,activateManagedRootFollowLoop:B,saveRootFollowLoopRename:O,browseManagedRootFollowLoop:T,shiftRootFollowLoopOrder:_,deleteManagedRootFollowLoop:G,handleRootFollowLoopDragStart:j,handleRootFollowLoopDragOver:N,handleRootFollowLoopDrop:W,handleRootFollowLoopDragEnd:V,addToRootFollowLoopBank:H,uploadRootFollowLoopFile:async(Z,te)=>{try{c("Root Follow Loop upload is reading audio file …");const X=U(),Q=await SV({file:Z,bars:te,target:"root-follow",rootHz:X});s(ne=>({...ne,memberIds:ne.memberIds.includes(Q.id)?ne.memberIds:[...ne.memberIds,Q.id],orderedIds:[...ne.orderedIds.filter(ee=>ee!==Q.id),Q.id],entryConfigs:{...ne.entryConfigs,[Q.id]:ne.entryConfigs[Q.id]??Zf}})),n({rootFollowLoopId:Q.id,rootFollowLoopActive:!0}),p(Q.id),b(Q.name),c(`Root Follow Loop uploaded: ${Q.name} · ${Q.bars} bars.`)}catch(X){console.error("[xensonar][root-follow-upload]",X),c(X instanceof Error?X.message:"Root Follow loop upload failed.")}},setRootFollowLoopAnchor:q,stampCurrentRootFollowLoopAnchor:Z=>{const te=Math.max(1,a());q(Z,te)},isEntryInRootFollowLoopBank:Z=>i.memberIds.includes(Z)}}function uge(e){return{rootFollowLoopActive:e.nParamsUI.rootFollowLoopActive,rootFollowLoopId:e.nParamsUI.rootFollowLoopId,rootFollowLoopTimeMode:e.nParamsUI.rootFollowLoopTimeMode,rootFollowLoopVolume:e.nParamsUI.rootFollowLoopVolume,rootFollowLoopGranulationMode:e.nParamsUI.rootFollowLoopGranulationMode,rootFollowGranularSettings:e.nParamsUI.rootFollowGranularSettings,rootFollowImpulsRasterEvery:e.nParamsUI.rootFollowImpulsRasterEvery,rootFollowImpulsRasterCycleDiv:e.nParamsUI.rootFollowImpulsRasterCycleDiv,rootFollowImpulsRasterClockMode:e.nParamsUI.rootFollowImpulsRasterClockMode,rootFollowImpulsRasterPattern:e.nParamsUI.rootFollowImpulsRasterPattern,rootFollowImpulsRasterMuted:e.nParamsUI.rootFollowImpulsRasterMuted,resonanceHotkeyMode:e.nParamsUI.resonanceHotkeyMode,rootFollowLoopEntries:e.controller.rootFollowLoopEntries,recentRootFollowHotkeyEntries:e.controller.recentRootFollowHotkeyEntries,rootFollowLoopUiStatus:e.controller.rootFollowLoopUiStatus,rootFollowPreviewActive:e.controller.rootFollowPreviewActive,managedRootFollowLoopMaterial:e.controller.managedRootFollowLoopMaterial,managedRootFollowLoopIndex:e.controller.managedRootFollowLoopIndex,rootFollowLoopRenameDraft:e.controller.rootFollowLoopRenameDraft,rootFollowLoopDragId:e.controller.rootFollowLoopDragId,rootFollowLoopDropId:e.controller.rootFollowLoopDropId,selectedRootFollowLoop:e.controller.selectedRootFollowLoop,onRootFollowLoopActiveChange:t=>e.updateNParams({rootFollowLoopActive:t}),onOpenRootFollowLoopManager:e.controller.openRootFollowLoopManager,onRootFollowLoopIdChange:t=>e.updateNParams({rootFollowLoopId:t}),onRootFollowLoopTimeModeChange:t=>e.updateNParams({rootFollowLoopTimeMode:t}),onRootFollowLoopVolumeChange:t=>e.updateNParams({rootFollowLoopVolume:t}),onRootFollowLoopGranulationModeChange:t=>e.updateNParams({rootFollowLoopGranulationMode:t}),onRootFollowGranularSettingsChange:t=>e.updateNParams({rootFollowGranularSettings:t}),onRootFollowImpulsRasterEveryChange:t=>e.updateNParams({rootFollowImpulsRasterEvery:t}),onRootFollowImpulsRasterCycleDivChange:t=>e.updateNParams({rootFollowImpulsRasterCycleDiv:t}),onRootFollowImpulsRasterClockModeChange:t=>e.updateNParams({rootFollowImpulsRasterClockMode:t}),onRootFollowImpulsRasterPatternChange:t=>e.updateNParams({rootFollowImpulsRasterPattern:t}),onRootFollowPreviewToggle:e.controller.toggleRootFollowPreview,onRootFollowPreviewStop:e.controller.stopRootFollowPreview,onRootFollowAuditionPitchHz:e.controller.setRootFollowAuditionPitchHz,onResonanceHotkeyModeChange:t=>e.updateNParams({resonanceHotkeyMode:t}),onCloseRootFollowLoopManager:e.controller.closeRootFollowLoopManager,onActivateManagedRootFollowLoop:e.controller.activateManagedRootFollowLoop,onBrowseManagedRootFollowLoop:e.controller.browseManagedRootFollowLoop,onRootFollowLoopRenameDraftChange:e.controller.setRootFollowLoopRenameDraft,onSaveRootFollowLoopRename:e.controller.saveRootFollowLoopRename,onShiftRootFollowLoopOrder:e.controller.shiftRootFollowLoopOrder,onDeleteManagedRootFollowLoop:e.controller.deleteManagedRootFollowLoop,onRootFollowLoopDragStart:e.controller.handleRootFollowLoopDragStart,onRootFollowLoopDragOver:e.controller.handleRootFollowLoopDragOver,onRootFollowLoopDrop:e.controller.handleRootFollowLoopDrop,onRootFollowLoopDragEnd:e.controller.handleRootFollowLoopDragEnd,onSendManagedMaterialLoopToRootFollow:e.controller.sendManagedMaterialLoopToRootFollow,onSetRootFollowLoopAnchor:e.controller.setRootFollowLoopAnchor,onStampCurrentRootFollowLoopAnchor:e.controller.stampCurrentRootFollowLoopAnchor}}function dge({nParamsUI:e,controller:t,myzelGroups:n,updateNParams:r,hotkeyLabels:a,referenceBpm:o,formatMaterialLoopBars:i,getEffectiveMaterialLoopBars:s}){return P.useMemo(()=>{const l=t.effectiveLoopMyzelGroup?n.find(p=>p.id===t.effectiveLoopMyzelGroup)?.label??t.effectiveLoopMyzelGroup:"—",c=t.selectedLoopMaterial?.routeSummary??t.selectedLoopHandoffProfile?.routeSummary??"No explicit handoff summary is available yet.",d=t.selectedLoopMaterial?.stabilizeBy??t.selectedLoopHandoffProfile?.stabilizeBy??"";return{materialLoopActive:e.materialLoopActive,materialLoopId:e.materialLoopId,materialLoopSyncToBeat:e.materialLoopSyncToBeat,materialLoopTimeMode:e.materialLoopTimeMode,materialLoopVolume:e.materialLoopVolume,...uge({nParamsUI:e,controller:t,updateNParams:r}),quantizeBpm:e.quantizeBpm,exportedLoopMaterials:t.exportedLoopMaterials,recentLoopHotkeyEntries:t.recentLoopHotkeyEntries,materialLoopUiStatus:t.materialLoopUiStatus,managedLoopMaterial:t.managedLoopMaterial,managedLoopIndex:t.managedLoopIndex,managedLoopInRootFollowBank:t.managedLoopInRootFollowBank,materialLoopRenameDraft:t.materialLoopRenameDraft,materialLoopDragId:t.materialLoopDragId,materialLoopDropId:t.materialLoopDropId,selectedLoopMaterial:t.selectedLoopMaterial,effectiveLoopMyzelGroupLabel:l,selectedLoopRouteSummary:c,selectedLoopStabilizeBy:d,hotkeyLabels:a,referenceBpm:o,onMaterialLoopActiveChange:p=>r({materialLoopActive:p}),onOpenMaterialLoopManager:t.openMaterialLoopManager,onMaterialLoopIdChange:p=>r({materialLoopId:p}),onMaterialLoopSyncToBeatChange:p=>r({materialLoopSyncToBeat:p}),onMaterialLoopTimeModeChange:p=>r({materialLoopTimeMode:p}),onMaterialLoopVolumeChange:p=>r({materialLoopVolume:p}),onSelectMaterialLoopDirect:t.selectMaterialLoopDirect,onUploadMaterialLoopFile:t.uploadMaterialLoopFile,onUploadRootFollowLoopFile:t.uploadRootFollowLoopFile,onAudioUploadAndCutFile:(p,f=$0.MATERIAL_TRACK_MANAGER)=>{const b=wG(p,f);fG(),t.closeMaterialLoopManager(),t.closeRootFollowLoopManager(),window.requestAnimationFrame(()=>{RG(b)})},onCloseMaterialLoopManager:t.closeMaterialLoopManager,onActivateManagedMaterialLoop:t.activateManagedMaterialLoop,onBrowseManagedMaterialLoop:t.browseManagedMaterialLoop,onMaterialLoopRenameDraftChange:t.setMaterialLoopRenameDraft,onSaveMaterialLoopRename:t.saveMaterialLoopRename,onShiftMaterialLoopOrder:t.shiftMaterialLoopOrder,onDeleteManagedMaterialLoop:t.deleteMaterialLoopDirect,onMaterialLoopDragStart:t.handleMaterialLoopDragStart,onMaterialLoopDragOver:t.handleMaterialLoopDragOver,onMaterialLoopDrop:t.handleMaterialLoopDrop,onMaterialLoopDragEnd:t.handleMaterialLoopDragEnd,formatMaterialLoopBars:i,getEffectiveMaterialLoopBars:s}},[t,i,s,a,n,e,o,r])}const mge=32,pge=18,k0=[];let MV=0,wV=null,RV=null,CV=null,kV=!1;function hge(){return typeof performance<"u"&&typeof performance.now=="function"?performance.now():Date.now()}function fge(e){return e?.name??null}function gge(e){return e.audioCtx?e.nexusActive?e.rootFollowLoopActive?e.effectivePlaybackGate?e.selectedEntryExists?"unknown":"missing-selected-entry":"playback-gate-closed":"root-follow-inactive":"nexus-inactive":"no-audio-context"}const __XenRFLPreviewEvents=new Set();
function Ys(e){const t=typeof e.coldStartLeadMs=="number"&&Number.isFinite(e.coldStartLeadMs)?e.coldStartLeadMs:null,n=t!==null&&t<pge,r={stage:e.stage,perfNowMs:hge(),generatedAtIso:new Date().toISOString(),audioNowSec:e.audioNowSec??null,token:e.token??null,loopId:e.entry?.id??null,loopName:fge(e.entry),sourceKind:e.entryConfig?.sourceKind??null,renderMode:e.entryConfig?.renderMode??null,rootFollowLoopActive:e.rootFollowLoopActive??null,rootFollowPreviewActive:e.rootFollowPreviewActive??null,rootFollowPlayfieldInside:e.rootFollowPlayfieldInside??null,effectivePlaybackGate:e.effectivePlaybackGate??null,selectedEntryExists:e.selectedEntryExists??null,timerActive:e.timerActive??null,gainConnected:e.gainConnected??null,activeNodes:e.activeNodes??null,activeSynthVoices:e.activeSynthVoices??null,cacheSize:e.cacheSize??null,stopReason:e.stopReason??null,coldStartLeadMs:t,coldStartRisk:n,...e.detail?{detail:e.detail}:null};MV+=1;for(const listener of __XenRFLPreviewEvents)try{listener(r)}catch(error){console.warn("[root-follow-preview]",error)};k0.push(r),k0.length>mge&&k0.shift(),r.stage==="gate-open"&&(wV=r),r.stage==="gate-close"&&(RV=r),r.stopReason&&(CV=r.stopReason),r.coldStartRisk&&(kV=!0);const a=JT();return typeof window<"u"&&(window.__xensonarRootFollowPlaybackTruthProbeReport=a,PV()),r}function JT(){return{version:1,reportKind:"xensonar-root-follow-playback-truth-probe",generatedAtIso:new Date().toISOString(),latest:k0[k0.length-1]??null,recent:[...k0],eventCount:MV,latestGateOpen:wV,latestGateClose:RV,latestStopReason:CV,latestColdStartRisk:kV,note:"Low-overhead probe: records Root-Follow lifecycle/gate/restart edges only, not per-grain or per-window continuous telemetry."}}function PV(){typeof window>"u"||(window.__xensonarReadRootFollowPlaybackTruthProbe=JT)}function bge({nParamsUI:e,getCurrentMaterialLoopId:t,getCurrentMaterialLoopActive:n,updateNParams:r,clampIndex:a,hotkeyCount:o,validGroups:i,myzelFollowForgeHandoff:s,setMyzelPostFxGroup:l,hotkeyLabels:c,getCurrentRootFollowAnchorHz:d,getDefaultRootFollowAnchorHz:p,setRootFollowAuditionPitchHz:f,ensurePreviewAudioReady:__ensurePreviewAudioReady}){const b=K0e({materialLoopId:e.materialLoopId,materialLoopActive:e.materialLoopActive,getCurrentMaterialLoopId:t,getCurrentMaterialLoopActive:n,updateNParams:r,clampIndex:a,hotkeyCount:o,validGroups:i}),g=cge({exportedLoopMaterials:b.allLoopMaterials,rootFollowLoopId:e.rootFollowLoopId,updateNParams:r,hotkeyCount:o,getCurrentRootFollowAnchorHz:d,getDefaultRootFollowAnchorHz:p}),[y,x]=P.useState(!1),A=P.useRef(null),M=P.useRef(e),v=P.useRef(!1);M.current=e;
const w=P.useCallback((expectedOwner=null)=>{
 const L=A.current;if(expectedOwner&&typeof expectedOwner==='object'&&L?.owner!==expectedOwner)return;__xenStarterNativeCancel('rootFollow');if(!L)return;
 A.current=null;x(!1);
 const now=M.current,ownedSelection=now.rootFollowLoopId===L.previewId||(!L.seenTarget&&now.rootFollowLoopId===L.rootFollowLoopId);
 const restore={};
 if(ownedSelection&&!L.pending){
  if(L.previewId!==L.rootFollowLoopId)restore.rootFollowLoopId=L.rootFollowLoopId;
  if(now.rootFollowLoopActive===true)restore.rootFollowLoopActive=L.rootFollowLoopActive;
  if(now.resonanceHotkeyMode==='root-follow')restore.resonanceHotkeyMode=L.resonanceHotkeyMode;
 }
 if(Object.keys(restore).length){M.current={...now,...restore};r(restore)}
 Ys({stage:"preview-gate-change",rootFollowPreviewActive:!1,effectivePlaybackGate:!1,detail:{source:"stopRootFollowPreview"}});
 L.onStop?.();
},[r]);
const R=P.useCallback(async(entryId=null,options=null)=>{
 const requested=typeof entryId==='string'?entryId:null,inherited=A.current;
 if(inherited){w();if(!requested)return false}
 const L=inherited?{...M.current,rootFollowLoopId:inherited.rootFollowLoopId,rootFollowLoopActive:inherited.rootFollowLoopActive,resonanceHotkeyMode:inherited.resonanceHotkeyMode}:M.current;
 const snapshot={rootFollowLoopId:L.rootFollowLoopId,rootFollowLoopActive:L.rootFollowLoopActive,resonanceHotkeyMode:L.resonanceHotkeyMode,
  previewId:requested??L.rootFollowLoopId,owner:options?.owner??null,onStop:options?.onStop,pending:true};
 A.current=snapshot;
 const request=requested??'rootFollow';
 try{await __ensureMaterialLibraryHydrated();if(__xenStarterNativePending(request))await __XenStarterMaterial.ensure(request)}
 catch(error){if(A.current===snapshot){A.current=null;Ys({stage:"preview-error",detail:{reason:String(error?.message??error)}})}return false}
 if(A.current!==snapshot)return false;if(options?.signal?.aborted){w(options?.owner??null);return false;}
 const entries=__xenStarterNativeEntries('rootFollow'),entry=entries.find(item=>item.id===(requested??M.current.rootFollowLoopId))??(!requested?entries[0]:null);
 if(!entry){A.current=null;Ys({stage:"preview-error",detail:{reason:"no-selected-root-follow-loop"}});return false}
 snapshot.previewId=entry.id;
 try{if(__ensurePreviewAudioReady){const context=await __ensurePreviewAudioReady();options?.onReady?.(context)}}
 catch(error){if(A.current===snapshot){A.current=null;Ys({stage:"preview-error",detail:{reason:String(error?.message??error)}})}return false}
 if(A.current!==snapshot)return false;if(options?.signal?.aborted){w(options?.owner??null);return false;}
 // Both native and Sessions Play use this one preview gate and the existing RFL
 // render owner. The requested entry is temporary; no Quick/session data changes.
 const previewPatch={rootFollowLoopId:entry.id,rootFollowLoopActive:!0,resonanceHotkeyMode:"root-follow"};
 snapshot.pending=false;M.current={...M.current,...previewPatch};x(!0);r(previewPatch);
 Ys({stage:"preview-gate-change",rootFollowPreviewActive:!0,effectivePlaybackGate:!0,rootFollowLoopActive:!0,selectedEntryExists:!0,detail:{source:"toggleRootFollowPreview",loopId:entry.id}});
 return true;
},[w,r,__ensurePreviewAudioReady,g.selectedRootFollowLoop,g.rootFollowLoopEntries]);
__useSessionRFLAudition({entries:g.rootFollowLoopEntries,toggle:R,stop:w});
__xenStarterNativeWatch('rootFollow',[e.rootFollowLoopId,e.rootFollowLoopActive,e.resonanceHotkeyMode]);
__xenStarterNativeWatch('material',[e.resonanceHotkeyMode]);
P.useEffect(()=>{const pending=A.current;if(!pending)return;if(pending.pending&&(e.rootFollowLoopId!==pending.rootFollowLoopId||e.rootFollowLoopActive!==pending.rootFollowLoopActive||e.resonanceHotkeyMode!==pending.resonanceHotkeyMode)){w();return}if(!pending.owner)return;if(e.rootFollowLoopId===pending.previewId)pending.seenTarget=true;else if(pending.seenTarget||e.rootFollowLoopId!==pending.rootFollowLoopId)w(pending.owner)},[e.rootFollowLoopId,e.rootFollowLoopActive,e.resonanceHotkeyMode,w]);
P.useEffect(()=>()=>{w()},[w]),P.useEffect(()=>{l(L=>V0e({followForgeHandoff:s,materialLoopActive:e.materialLoopActive,effectiveLoopMyzelGroup:b.effectiveLoopMyzelGroup,currentGroup:L})??L)},[b.effectiveLoopMyzelGroup,s,e.materialLoopActive,l]);const k=L=>{if(__xenStarterNativePending(L)){__xenStarterNativeRun('rootFollow',entries=>{const row=entries.find(entry=>entry.id===L);if(row){v.current=false;r({rootFollowLoopId:row.id,rootFollowLoopActive:true})}},null,L);return;}__xenStarterNativeCancel('rootFollow');const B=g.rootFollowLoopEntries.find(O=>O.id===L);B&&(v.current=!1,r({rootFollowLoopId:B.id,rootFollowLoopActive:!0}))},I=()=>{if(A.current?.pending){w();r({rootFollowLoopActive:false});return;}if(__xenStarterNativeWaiting.rootFollow){__xenStarterNativeCancel('rootFollow');w();r({rootFollowLoopActive:false});return;}if(!M.current.rootFollowLoopActive&&__xenStarterNativePending()){__xenStarterNativeRun('rootFollow',entries=>{const row=entries.find(entry=>entry.id===M.current.rootFollowLoopId)??entries[0];if(row){v.current=false;r({rootFollowLoopId:row.id,rootFollowLoopActive:!M.current.rootFollowLoopActive})}});return;}__xenStarterNativeCancel('rootFollow');v.current=!1,r({rootFollowLoopActive:!e.rootFollowLoopActive})},E=L=>{if(__xenStarterNativePending()){__xenStarterNativeRun('rootFollow',entries=>{const index=pV({entries,currentId:M.current.rootFollowLoopId,browseArmed:v.current,key:L,directCount:o}),row=entries[index];if(row){v.current=true;r({rootFollowLoopId:row.id,rootFollowLoopActive:true})}},null,L);return;}__xenStarterNativeCancel('rootFollow');const B=g.rootFollowLoopEntries;if(!B.length)return;const O=pV({entries:B,currentId:e.rootFollowLoopId,browseArmed:v.current,key:L,directCount:o});if(O<0)return;const T=B[O];T&&(v.current=!0,r({rootFollowLoopId:T.id,rootFollowLoopActive:!0}))},F=dge({nParamsUI:e,controller:{exportedLoopMaterials:b.exportedLoopMaterials,recentLoopHotkeyEntries:b.recentLoopHotkeyEntries,rootFollowLoopEntries:g.rootFollowLoopEntries,recentRootFollowHotkeyEntries:g.recentRootFollowHotkeyEntries,selectedLoopMaterial:b.selectedLoopMaterial,selectedRootFollowLoop:g.selectedRootFollowLoop,managedLoopMaterial:b.managedLoopMaterial,managedLoopIndex:b.managedLoopIndex,managedRootFollowLoopMaterial:g.managedRootFollowLoopMaterial,managedRootFollowLoopIndex:g.managedRootFollowLoopIndex,managedLoopInRootFollowBank:b.managedLoopMaterial?g.isEntryInRootFollowLoopBank(b.managedLoopMaterial.id):!1,selectedLoopHandoffProfile:b.selectedLoopHandoffProfile,effectiveLoopMyzelGroup:b.effectiveLoopMyzelGroup,materialLoopUiStatus:b.materialLoopUiStatus,rootFollowLoopUiStatus:g.rootFollowLoopUiStatus,rootFollowPreviewActive:y,toggleRootFollowPreview:R,stopRootFollowPreview:w,setRootFollowAuditionPitchHz:f,materialLoopRenameDraft:b.materialLoopRenameDraft,materialLoopDragId:b.materialLoopDragId,materialLoopDropId:b.materialLoopDropId,rootFollowLoopRenameDraft:g.rootFollowLoopRenameDraft,rootFollowLoopDragId:g.rootFollowLoopDragId,rootFollowLoopDropId:g.rootFollowLoopDropId,setMaterialLoopRenameDraft:b.setMaterialLoopRenameDraft,setRootFollowLoopRenameDraft:g.setRootFollowLoopRenameDraft,selectMaterialLoopDirect:b.selectMaterialLoopDirect,closeMaterialLoopManager:b.closeMaterialLoopManager,openMaterialLoopManager:b.openMaterialLoopManager,activateManagedMaterialLoop:b.activateManagedMaterialLoop,saveMaterialLoopRename:()=>{b.saveMaterialLoopRename()},browseManagedMaterialLoop:b.browseManagedMaterialLoop,shiftMaterialLoopOrder:L=>{b.shiftMaterialLoopOrder(L)},deleteMaterialLoopDirect:L=>{b.deleteMaterialLoopDirect(L)},handleMaterialLoopDragStart:b.handleMaterialLoopDragStart,handleMaterialLoopDragOver:b.handleMaterialLoopDragOver,handleMaterialLoopDrop:(L,B,O,T,_)=>{b.handleMaterialLoopDrop(L,B,O,T,_)},handleMaterialLoopDragEnd:b.handleMaterialLoopDragEnd,uploadMaterialLoopFile:b.uploadMaterialLoopFile,uploadRootFollowLoopFile:g.uploadRootFollowLoopFile,setRootFollowLoopAnchor:g.setRootFollowLoopAnchor,stampCurrentRootFollowLoopAnchor:g.stampCurrentRootFollowLoopAnchor,closeRootFollowLoopManager:g.closeRootFollowLoopManager,openRootFollowLoopManager:g.openRootFollowLoopManager,activateManagedRootFollowLoop:g.activateManagedRootFollowLoop,saveRootFollowLoopRename:g.saveRootFollowLoopRename,browseManagedRootFollowLoop:g.browseManagedRootFollowLoop,shiftRootFollowLoopOrder:g.shiftRootFollowLoopOrder,deleteManagedRootFollowLoop:g.deleteManagedRootFollowLoop,handleRootFollowLoopDragStart:g.handleRootFollowLoopDragStart,handleRootFollowLoopDragOver:g.handleRootFollowLoopDragOver,handleRootFollowLoopDrop:g.handleRootFollowLoopDrop,handleRootFollowLoopDragEnd:g.handleRootFollowLoopDragEnd,sendManagedMaterialLoopToRootFollow:L=>g.addToRootFollowLoopBank(L)},myzelGroups:i,updateNParams:r,hotkeyLabels:c,referenceBpm:Bfe(),formatMaterialLoopBars:Dfe,getEffectiveMaterialLoopBars:Hw});return{recentLoopHotkeyEntries:b.recentLoopHotkeyEntries,recentRootFollowHotkeyEntries:g.recentRootFollowHotkeyEntries,selectedLoopMaterial:b.selectedLoopMaterial,selectedRootFollowLoop:g.selectedRootFollowLoop,selectedRootFollowLoopConfig:g.selectedRootFollowLoopConfig,managedLoopMaterial:b.managedLoopMaterial,selectedLoopHandoffProfile:b.selectedLoopHandoffProfile,rootFollowPreviewActive:y,materialLoopPanelProps:F,selectMaterialLoopDirect:b.selectMaterialLoopDirect,toggleMaterialLoopDirect:b.toggleMaterialLoopDirect,browseMaterialLoopWithUmlaut:b.browseMaterialLoopWithUmlaut,selectRootFollowLoopDirect:k,toggleRootFollowLoopDirect:I,browseRootFollowLoopWithUmlaut:E}}function yge(e){return bge(e)}/* Material Track polyphony: independent sources, independent interpretedBars.
   Reconcile by material ID: adding/removing one layer never restarts other layers.
   The existing primary lane retains its original owner and timing. */
function __xenParallelMaterialRuntime({audioCtx,active,masterEnabled,primaryEntry,bpm,timeMode,volume,syncToBeat,getRhythmBus,ensureMyzelPostFxRouter,getForgeSend,voiceMix,editRevision,pitchRevision},secondaryIds){
 const voices=P.useRef(new Map());
 const list=secondaryIds.length?__xenMaterialPolyPlan(bs().entries,primaryEntry?.id,secondaryIds):[];
 const keyed=list.map(row=>row.id).join('\0');
 const headroom=1/Math.sqrt(Math.max(1,1+list.length));
 const preservedTimelines=new Map();
 const teardown=()=>{for(const record of voices.current.values()){record.refs.tokenRef.current++;qA(record.refs)}voices.current.clear()};
 P.useEffect(()=>()=>teardown(),[audioCtx]);
 P.useEffect(()=>{
  const ctx=audioCtx;
  if(!ctx||ctx.state==='closed'||!active||!masterEnabled){teardown();return}
  const wanted=new Map(secondaryIds.length?__xenMaterialPolyPlan(bs().entries,primaryEntry?.id,secondaryIds).map(row=>[row.id,row]):[]);
  for(const [id,record] of voices.current){
   const revision=__XenRackLiveBarEdits.version(id);
   // Keep the current graph alive while the revised PCM is admitted.
   if(wanted.has(id)&&record.ctx===ctx&&record.bpm===bpm&&record.timeMode===timeMode&&
      record.syncToBeat===syncToBeat&&record.att===__XenMaterialVoiceMix.get(id,voiceMix).attApplied&&
      record.editRevision!==revision){
    record.editRevision=revision;record.refs.tokenRef.current++;
    __xenLRF5MaterialCancelPending(record.refs);
    $fe({ctx,entry:wanted.get(id).entry,quantizeBpm:bpm,timeMode,
     volume:headroom*__XenMaterialVoiceMix.get(id,voiceMix).volume,
     syncToBeat,refs:record.refs,liveBarEdit:true,getRhythmBus,ensureMyzelPostFxRouter,getForgeSend})
     .catch(err=>console.warn('[xensonar][parallel-material] live edit deferred',id,err));
   }
   // PITCH-HQ-01: a newly rendered (or released) pitch variant swaps in with phase preserved.
   const pitchVersion=__XenMaterialPitchVariants.version(id);
   if(wanted.has(id)&&record.ctx===ctx&&record.bpm===bpm&&record.timeMode===timeMode&&record.syncToBeat===syncToBeat&&
      record.att===__XenMaterialVoiceMix.get(id,voiceMix).attApplied&&record.editRevision===revision&&record.pitchVersion!==pitchVersion){
    record.pitchVersion=pitchVersion;record.refs.tokenRef.current++;
    __xenLRF5MaterialCancelPending(record.refs);
    $fe({ctx,entry:wanted.get(id).entry,quantizeBpm:bpm,timeMode,
     volume:headroom*__XenMaterialVoiceMix.get(id,voiceMix).volume,
     syncToBeat,refs:record.refs,getRhythmBus,ensureMyzelPostFxRouter,getForgeSend})
     .catch(err=>console.warn('[xensonar][parallel-material] pitch variant deferred',id,err));
   }
   if(!wanted.has(id)||record.ctx!==ctx||record.bpm!==bpm||record.timeMode!==timeMode||record.syncToBeat!==syncToBeat||record.att!==__XenMaterialVoiceMix.get(id,voiceMix).attApplied){
    if(record.att!==__XenMaterialVoiceMix.get(id,voiceMix).attApplied&&
       record.ctx===ctx&&record.bpm===bpm&&record.timeMode===timeMode&&record.syncToBeat===syncToBeat){
      preservedTimelines.set(id,record.refs.__xenMaterialTimeline);
    }
    record.refs.tokenRef.current++;qA(record.refs);voices.current.delete(id);
   }
  }
  for(const [id,row] of wanted){
   if(voices.current.has(id))continue;
   const refs={cacheRef:{current:new Map()},sourceRef:{current:null},gainRef:{current:null},panRef:{current:null},pitchRef:{current:null},tokenRef:{current:1},__xenMaterialVoiceId:id,__xenMaterialTimeline:preservedTimelines.get(id)??null};
   preservedTimelines.delete(id);
   refs.__f35639MaterialVolume=headroom*__XenMaterialVoiceMix.get(id,voiceMix).volume;
   const record={ctx,bpm,timeMode,syncToBeat,att:__XenMaterialVoiceMix.get(id,voiceMix).attApplied,editRevision:__XenRackLiveBarEdits.version(id),pitchVersion:__XenMaterialPitchVariants.version(id),refs};voices.current.set(id,record);
   $fe({ctx,entry:row.entry,quantizeBpm:bpm,timeMode,volume:headroom*__XenMaterialVoiceMix.get(id,voiceMix).volume,syncToBeat,refs,getRhythmBus,ensureMyzelPostFxRouter,getForgeSend})
    .catch(err=>{if(voices.current.get(id)!==record)return;console.warn('[xensonar][parallel-material] dropped',id,err);refs.tokenRef.current++;qA(refs);voices.current.delete(id)});
  }
  // Equal-power shared headroom. Each source retains its separate sample loop length.
  for(const record of voices.current.values()){
   const voice=__XenMaterialVoiceMix.get(record.refs.__xenMaterialVoiceId,voiceMix);
   record.refs.__f35639MaterialVolume=headroom*voice.volume;
   if(record.refs.gainRef.current)__f49MaterialLevel(record.refs.gainRef.current,ctx,record.refs.__f35639MaterialVolume);
   __xenMaterialSetVoicePan(record.refs,ctx,voice.pan);
   __xenMaterialSetVoicePitch(record.refs,voice.pitch);
  }
 },[audioCtx,active,masterEnabled,primaryEntry?.id,bpm,timeMode,syncToBeat,keyed,volume,voiceMix,editRevision,pitchRevision]);
}
function Sge(e){
 const editRevision=P.useSyncExternalStore(__XenRackLiveBarEdits.subscribe,__XenRackLiveBarEdits.revision,__XenRackLiveBarEdits.revision);
 const pitchRevision=P.useSyncExternalStore(__XenMaterialPitchVariants.subscribe,__XenMaterialPitchVariants.revision,__XenMaterialPitchVariants.revision);
 const voiceMix=P.useSyncExternalStore(__XenMaterialVoiceMix.subscribe,__XenMaterialVoiceMix.snapshot,__XenMaterialVoiceMix.snapshot);
 const primaryOff=P.useSyncExternalStore(__XenMaterialPrimarySwitch.subscribe,__XenMaterialPrimarySwitch.snapshot,__XenMaterialPrimarySwitch.snapshot);
 const extras=P.useSyncExternalStore(__XenMaterialLayers.subscribe,__XenMaterialLayers.snapshot,__XenMaterialLayers.snapshot);
 const valid=extras.length?__xenMaterialPolyPlan(bs().entries,e.selectedLoopMaterial?.id,extras):[];
 const headroom=1/Math.sqrt(1+valid.length);
 __XenMaterialLivePhase.setHeadroom(headroom);
 Jfe({...e,parallelHeadroom:headroom,primaryMuted:primaryOff,voiceMix});
 __xenParallelMaterialRuntime({audioCtx:e.audioCtx,active:e.nexusActive,masterEnabled:e.materialLoopActive,primaryEntry:e.selectedLoopMaterial,bpm:__XenLiveTempo.followKey(e.quantizeBpm),timeMode:e.materialLoopTimeMode,volume:e.materialLoopVolume,syncToBeat:e.materialLoopSyncToBeat,getRhythmBus:e.getRhythmBus,ensureMyzelPostFxRouter:e.ensureMyzelPostFxRouter,getForgeSend:e.getForgeSend,voiceMix,editRevision,pitchRevision},extras);
}const ZT="recording:media-recorder",IV="recording:max-duration-timeout",vge="recording:duration-display-second-tick",Age="recording:preview-playhead-raf",xge="recording:marker-hotkey-listener";function EV(e){return`recording:object-url:${e}`}function FV(e){return`recording:download-object-url:${e}`}function Mge(e,t){return Ya({id:EV(e),kind:"object-url",subsystem:"recording",label:"recording.preview.object-url",owner:"recording/recordingDisposalRegistry.registerRecordingPreviewObjectUrl",meta:{size:t.size,type:t.type||"unknown"}})}function wge(e,t="recording-preview-object-url-revoked"){return e?si(EV(e),t):!1}function Rge(e,t,n,r){return Ya({id:FV(e),kind:"object-url",subsystem:"recording",label:"recording.download.object-url",owner:"recording/recordingDisposalRegistry.registerRecordingDownloadObjectUrl",meta:{filename:n,size:t.size,type:t.type||"unknown",revokeDelayMs:r}})}function Cge(e,t="recording-download-object-url-revoked"){return e?si(FV(e),t):!1}function kge(){return Ya({id:vge,kind:"interval",subsystem:"recording",label:"recording.duration.display-second-tick",owner:"recording/recordingDisposalRegistry.registerRecordingDurationDisplaySecondTick",meta:{visibleResolutionMs:1e3,pollIntervalMs:1e3}})}function Pge(e){return Ya({id:Age,kind:"animation-frame",subsystem:"recording",label:"recording.preview.playhead-raf",owner:"recording/recordingDisposalRegistry.registerRecordingPreviewPlayheadRaf",meta:{hasPreviewUrl:e}})}function Ige(){return Ya({id:xge,kind:"event-listener",subsystem:"recording",label:"recording.marker.hotkey-listener",owner:"recording/recordingDisposalRegistry.registerRecordingMarkerHotkeyListener",meta:{event:"keydown"}})}function Ege(e,t){return Ya({id:ZT,kind:"media-recorder",subsystem:"recording",label:"recording.media-recorder",owner:"recording/recordingDisposalRegistry.registerRecordingMediaRecorder",meta:{sourceMode:e,mimeType:t}})}function eL(e="recording-media-recorder-released"){return si(ZT,e)}function f3(e="recording-media-recorder-failed"){tH({id:`${ZT}:failed`,kind:"media-recorder",subsystem:"recording",label:"recording.media-recorder",owner:"recording/recordingDisposalRegistry.markRecordingMediaRecorderFailed",reason:e})}function Fge(e){return Ya({id:IV,kind:"timeout",subsystem:"recording",label:"recording.max-duration-timeout",owner:"recording/recordingDisposalRegistry.registerRecordingMaxDurationTimeout",meta:{maxRecordingMs:e}})}function TV(e="recording-max-duration-timeout-released"){return si(IV,e)}const Tge=8,Lge=.35,Bge=.0015;function Dge(){return{active:!1,continuity:"idle",currentSessionId:null,currentToken:null,currentLoopId:null,currentLoopName:null,sessionStarts:0,sessionStops:0,schedulerTicks:0,retuneSamples:0,retuneSamplesWithoutRestart:0,rootHzChangesWithinSession:0,sameLoopRestartSuspicions:0,tokenMismatchWarnings:0,transportAnchorWarnings:0,lastRootHz:null,lastRootDeltaCents:null,lastTransportAnchorSec:null,lastNextSliceStartSec:null,lastStage:null,warnings:[],currentSession:null,sequence:0}}const Zt=Dge();function vy(e){Zt.warnings=[e,...Zt.warnings.filter(t=>t!==e)].slice(0,Tge),Zt.continuity="suspect"}function Nge(e,t){return!Number.isFinite(e??NaN)||!Number.isFinite(t??NaN)||!e||!t||e<=0||t<=0?null:1200*Math.log2(t/e)}function Oge(e,t){return Zt.sequence+=1,`root-follow:${t??"unknown"}:${e}:${Zt.sequence}`}function tL(e){Zt.active=!!e&&e.closedAtAudioSec===null,Zt.currentSessionId=e?.id??null,Zt.currentToken=e?.token??null,Zt.currentLoopId=e?.loopId??null,Zt.currentLoopName=e?.loopName??null,Zt.lastRootHz=e?.lastRootHz??Zt.lastRootHz,Zt.lastTransportAnchorSec=e?.lastTransportAnchorSec??Zt.lastTransportAnchorSec,Zt.lastNextSliceStartSec=e?.lastNextSliceStartSec??Zt.lastNextSliceStartSec,Zt.continuity!=="suspect"&&(Zt.continuity=Zt.active?"open":"idle")}function _ge(e){Zt.currentSession&&Zt.currentSession.closedAtAudioSec===null&&Zt.currentSession.loopId===e.loopId&&Zt.currentSession.token!==e.token&&(Zt.sameLoopRestartSuspicions+=1,vy("Root Follow session was reopened for the same loop before the previous session was visibly closed."));const t={id:Oge(e.token,e.loopId),token:e.token,loopId:e.loopId,loopName:e.loopName,sourceKind:e.sourceKind,renderMode:e.renderMode,openedAtAudioSec:e.audioNowSec,closedAtAudioSec:null,lastAudioSec:e.audioNowSec,lastRootHz:e.rootHz,lastTransportAnchorSec:null,lastNextSliceStartSec:null,retuneSamples:0,rootHzChanges:0,schedulerTicks:0};Zt.sessionStarts+=1,Zt.currentSession=t,Zt.lastStage="gate-open",Zt.continuity!=="suspect"&&(Zt.continuity="open"),tL(t)}function j2(e){const t=Zt.currentSession;t&&t.closedAtAudioSec===null&&(e.token!==null&&t.token!==e.token&&(Zt.tokenMismatchWarnings+=1,vy("Root Follow cleanup reported a token different from the active session.")),t.closedAtAudioSec=e.audioNowSec,t.lastAudioSec=e.audioNowSec,Zt.sessionStops+=1),Zt.lastStage=e.stage,Zt.continuity!=="suspect"&&(Zt.continuity="idle"),tL(t??null)}function zge(e){Zt.schedulerTicks+=1;const t=Zt.currentSession;if(!t||t.closedAtAudioSec!==null){Zt.tokenMismatchWarnings+=1,vy("Root Follow scheduler ticked without an open lifecycle session."),Zt.lastStage=e.stage;return}t.token!==e.token&&(Zt.tokenMismatchWarnings+=1,vy("Root Follow scheduler ticked with a token different from the active session.")),t.schedulerTicks+=1,t.lastAudioSec=e.audioNowSec;const n=Nge(t.lastRootHz,e.rootHz);Zt.lastRootDeltaCents=n,n!==null&&Math.abs(n)>Lge&&(t.rootHzChanges+=1,Zt.rootHzChangesWithinSession+=1,Zt.retuneSamples+=1,Zt.retuneSamplesWithoutRestart+=1,t.retuneSamples+=1,Zt.continuity!=="suspect"&&(Zt.continuity="intact")),Number.isFinite(e.rootHz??NaN)&&e.rootHz!==null&&(t.lastRootHz=e.rootHz),Number.isFinite(e.transportAnchorSec??NaN)&&e.transportAnchorSec!==null&&(t.lastTransportAnchorSec!==null&&Math.abs(t.lastTransportAnchorSec-e.transportAnchorSec+(e.attackAppliedSec??0)-(t.lastAttackAppliedSec??0))>Bge&&(Zt.transportAnchorWarnings+=1,vy("Root-Follow-Transportanker driftete innerhalb derselben Session.")),t.lastTransportAnchorSec=e.transportAnchorSec,t.lastAttackAppliedSec=e.attackAppliedSec??0),Number.isFinite(e.nextSliceStartSec??NaN)&&e.nextSliceStartSec!==null&&(t.lastNextSliceStartSec=e.nextSliceStartSec),Zt.lastStage=e.stage,tL(t)}function Bb(){const{currentSession:e,sequence:t,...n}=Zt;return{...n,warnings:[...n.warnings]}}const jge="spectral-forge:source-asset:main",Gge="spectral-forge:source-asset:embodiment",LV="spectral-forge:preview-audio-source",BV="spectral-forge:preview-position-raf",Hge="spectral-forge.source-asset",Vge="spectral-forge.preview.audio-source",Wge="spectral-forge.preview.position-raf",qge="spectral-forge.download.object-url",Qge="spectral-forge.image.object-url";function Ay(e,t=4){return Number.isFinite(e)?Number(e.toFixed(t)):null}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function b3(e){return Ya({id:LV,kind:"audio-source",subsystem:"spectral-forge",label:Vge,owner:"spectralForge/lifecycle.registerSpectralForgePreviewAudioSource",meta:{mode:e.mode,durationSec:Ay(e.durationSec),playbackRate:Ay(e.playbackRate),loopPreview:e.loopPreview}})}function G2(e="spectral-forge-preview-source-released"){return si(LV,e)}function y3(e){return Ya({id:BV,kind:"animation-frame",subsystem:"spectral-forge",label:Wge,owner:"spectralForge/lifecycle.registerSpectralForgePreviewAnimationFrame",meta:{mode:e.mode,loopPreview:e.loopPreview}})}function S3(e="spectral-forge-preview-raf-released"){return si(BV,e)}function qw(e,t){return`spectral-forge:${e}:${t}`}function DV(e,t,n,r="spectral-forge-download"){return Ya({id:qw("download-object-url",e),kind:"object-url",subsystem:"spectral-forge",label:qge,owner:r,meta:{fileName:n,size:t.size,type:t.type||"unknown"}})}function NV(e,t="spectral-forge-download-object-url-revoked"){return e?si(qw("download-object-url",e),t):!1}function OV(e,t,n,r="spectral-forge-image-import"){return Ya({id:qw("image-object-url",e),kind:"object-url",subsystem:"spectral-forge",label:Qge,owner:r,meta:{purpose:n,size:t.size,type:t.type||"unknown"}})}function _V(e,t="spectral-forge-image-object-url-revoked"){return e?si(qw("image-object-url",e),t):!1}function $ge(e){e.current=BF()}function Xge(e){e.stopRootFollowRuntimeOnly(),e.stopMaterialLoopRuntimeOnly(),e.resetResonanceTransientState(),$ge(e.trafficRef),e.updateNParams({rootFollowLoopActive:!1,materialLoopActive:!1}),e.setStatus("Runtime cleaned: Root Follow, Material Track, transients, and traffic counters were stopped/cleared. Package data and samples are preserved."),e.ensureAudioReady().then(t=>e.prewarmAudioRuntime(t)).catch(t=>e.setStatus(t instanceof Error?"Audio Reset: AudioContext could not be reactivated:"+t.message:"Audio Reset: AudioContext could not be reactivated."))}const DI="xensonar-last-workspace-package-import-ledger-v1",Yge="xensonar:workspace-package-import-ledger";function Xi(e=!1){return{present:e,incoming:0,imported:0,reused:0,replaced:0,skipped:0,deduped:0}}function Yi(e){return Math.max(0,Math.floor(Number.isFinite(Number(e))?Number(e):0))}function Jge(e){return Array.from(new Set(e.map(t=>(t??"").trim()).filter(Boolean)))}function zV(e){return{schemaVersion:1,mode:e.mode,packageId:e.packageId,packageLabel:e.packageLabel,importedAt:Date.now(),samples:{...Xi(!1),remapped:0},projects:Xi(!1),grid:{...Xi(!1),rackSlots:0},material:{...Xi(!1),remapped:0,touched:0},bassClips:Xi(!1),drumConfigs:{...Xi(!1),playlistImported:!1},spectralForgeProjects:Xi(!1),spectralForgeCustomStamps:Xi(!1),syntheticForgeSavedWorkspaces:Xi(!1),syntheticForgeCurrentWorkspace:Xi(!1),residentConstellations:Xi(!1),rootFollow:{...Xi(!1),importedBankEntries:0,reconstructedLegacyEntries:0,activatedEntryId:null,unresolvedMaterialRefs:[]},warnings:Jge(e.warnings??[])}}function jV(e){if(!vt(e))return null;const t=e.mode==="replace"||e.mode==="differential"?e.mode:"merge",n=zV({mode:t,packageId:typeof e.packageId=="string"?e.packageId:"unknown-package",packageLabel:typeof e.packageLabel=="string"?e.packageLabel:"Workspace Package",warnings:Array.isArray(e.warnings)?e.warnings.filter(a=>typeof a=="string"):[]});n.importedAt=typeof e.importedAt=="number"?e.importedAt:Date.now();const r=(a,o)=>{vt(o)&&(a.present=o.present===!0,a.incoming=Yi(o.incoming),a.imported=Yi(o.imported),a.reused=Yi(o.reused),a.replaced=Yi(o.replaced),a.skipped=Yi(o.skipped),a.deduped=Yi(o.deduped))};return r(n.samples,e.samples),r(n.projects,e.projects),r(n.grid,e.grid),r(n.material,e.material),r(n.bassClips,e.bassClips),r(n.drumConfigs,e.drumConfigs),r(n.spectralForgeProjects,e.spectralForgeProjects),r(n.spectralForgeCustomStamps,e.spectralForgeCustomStamps),r(n.syntheticForgeSavedWorkspaces,e.syntheticForgeSavedWorkspaces??e.spectralForgeSavedWorkspaces),r(n.syntheticForgeCurrentWorkspace,e.syntheticForgeCurrentWorkspace??e.spectralForgeCurrentWorkspace),r(n.residentConstellations,e.residentConstellations),r(n.rootFollow,e.rootFollow),vt(e.samples)&&(n.samples.remapped=Yi(e.samples.remapped)),vt(e.grid)&&(n.grid.rackSlots=Yi(e.grid.rackSlots)),vt(e.material)&&(n.material.remapped=Yi(e.material.remapped),n.material.touched=Yi(e.material.touched)),vt(e.drumConfigs)&&(n.drumConfigs.playlistImported=e.drumConfigs.playlistImported===!0),vt(e.rootFollow)&&(n.rootFollow.importedBankEntries=Yi(e.rootFollow.importedBankEntries),n.rootFollow.reconstructedLegacyEntries=Yi(e.rootFollow.reconstructedLegacyEntries),n.rootFollow.activatedEntryId=typeof e.rootFollow.activatedEntryId=="string"?e.rootFollow.activatedEntryId:null,n.rootFollow.unresolvedMaterialRefs=Array.isArray(e.rootFollow.unresolvedMaterialRefs)?e.rootFollow.unresolvedMaterialRefs.filter(a=>typeof a=="string"):[]),n}function Zge(e){const t=jV(e)??e;try{window.localStorage.setItem(DI,JSON.stringify(t))}catch{}try{window.sessionStorage.setItem(DI,JSON.stringify(t))}catch{}try{window.dispatchEvent(new CustomEvent(Yge,{detail:t}))}catch{}}function ebe(){const e=t=>{try{return jV(JSON.parse(t.getItem(DI)||"null"))}catch{return null}};return typeof window>"u"?null:e(window.localStorage)??e(window.sessionStorage)}function Hs(e,t){if(!t.present)return`${e}: —`;const n=[`${e}: ${t.imported}/${t.incoming}`];return t.reused&&n.push(`${t.reused} wiederverwendet`),t.replaced&&n.push(`${t.replaced} ersetzt`),t.skipped&&n.push(`${t.skipped} skipped`),t.deduped&&n.push(`${t.deduped} duplicates removed`),n.join(" · ")}function GV(e){const t=[`Root Follow: ${e.rootFollow.importedBankEntries+e.rootFollow.reconstructedLegacyEntries}`];e.rootFollow.reconstructedLegacyEntries&&t.push(`${e.rootFollow.reconstructedLegacyEntries} Legacy rekonstruiert`),e.rootFollow.unresolvedMaterialRefs.length&&t.push(`${e.rootFollow.unresolvedMaterialRefs.length} unresolved material references`);const n=[Hs("Samples",e.samples),Hs("Projects",e.projects),Hs("Raster",e.grid),Hs("Material Track",e.material),Hs("Bass Patterns / Bass Lines",e.bassClips),Hs("Drum-Patterns",e.drumConfigs),Hs("SpectralForge Projects",e.spectralForgeProjects),Hs("SpectralForge-Stempel",e.spectralForgeCustomStamps),Hs("saved SyntheticForge workspaces",e.syntheticForgeSavedWorkspaces),Hs("open SyntheticForge workspace",e.syntheticForgeCurrentWorkspace),Hs("Room III constellations",e.residentConstellations),t.join(" · ")];return`Import-Ledger (${e.mode}): ${n.join(" | ")}`}function tbe(e){return Array.from(new Set(e.map(t=>(t??"").trim()).filter(Boolean)))}function nbe(e){return e==="replace"?"ersetzend":e==="differential"?"differenzial":e==="merge"?"additiv":"—"}function rbe(e){return e==="no-ledger"?"kein Ledger":e==="import-only"?"nur Import":e==="imported-available"?"available":e==="active-from-package"?"aktiviert":e==="active-mismatch"?"Selection unresolved":"Material refs unresolved"}function abe(e){if(!e.hasLedger)return"No package-import ledger has been loaded yet.";const t=[`${e.importedRootFollowEntries} Root-Follow-Bank`,e.reconstructedLegacyEntries?`${e.reconstructedLegacyEntries} Legacy rekonstruiert`:null,e.unresolvedMaterialRefs.length?`${e.unresolvedMaterialRefs.length} unresolved material references`:null].filter(Boolean).join(" · "),n=e.state==="active-from-package"?"aktiviert":e.state==="imported-available"?"imported, not yet active":e.state==="active-mismatch"?"active selection does not match the loaded Material Track":e.state==="unresolved-material-refs"?"Import with unresolved material refs":"Import contains no activatable Root Follow bank";return`Last package: ${e.packageLabel??"Workspace Package"} · ${nbe(e.mode)} · ${t||"0 Root Follow bank"} · ${n}.`}function obe(e){const t=e.ledger===void 0?ebe():e.ledger,n=Yp(),r=new Set(e.materialEntries.map(b=>b.id)),a=n.memberIds.filter(b=>r.has(b)),o=e.selectedRootFollowLoop?.id??e.fallbackSelectedLoopId??null,i=t?.rootFollow.activatedEntryId??null,s=(t?.rootFollow.importedBankEntries??0)+(t?.rootFollow.reconstructedLegacyEntries??0),l=t?.rootFollow.reconstructedLegacyEntries??0,c=t?.rootFollow.unresolvedMaterialRefs??[];let d="no-ledger";t&&(c.length?d="unresolved-material-refs":e.rootFollowLoopActive&&o&&!r.has(o)?d="active-mismatch":e.rootFollowLoopActive&&o&&(a.includes(o)||i===o)?d="active-from-package":s||a.length||e.packagePreferredEntries?d="imported-available":d="import-only");const p=tbe([...t?.warnings??[],c.length?`${c.length} Root Follow material references remain unresolved.`:null,d==="active-mismatch"?"The active Root Follow selection does not reference a currently loaded Material Track entry.":null,t&&s&&!a.length?"Root Follow bank imported, but no matching valid Material Track is currently available.":null]),f={state:d,hasLedger:!!t,stateLabel:rbe(d),packageLabel:t?.packageLabel??null,mode:t?.mode??null,importedAt:t?.importedAt??null,ledgerSummary:t?GV(t):null,selectedLoopId:o,activatedEntryId:i,materialEntries:e.materialEntries.length,rootFollowBankEntries:n.memberIds.length,validRootFollowBankEntries:a.length,packagePreferredEntries:e.packagePreferredEntries,importedRootFollowEntries:s,reconstructedLegacyEntries:l,unresolvedMaterialRefs:c,warnings:p};return{...f,activationSummary:abe(f)}}function ibe(e){const t=Math.max(.024,e.buffer.duration||.024),n=Me(e.loopStartSec,0,Math.max(0,t-.024)),r=Math.max(n+.024,Math.min(e.loopEndSec,t)),a=Me(e.sourceOffsetSec,n,Math.max(n,r-.002));if(e.mode==="flowing")return{loopStartSec:n,loopEndSec:r,sourceOffsetSec:a,recenterThresholdSec:Math.max(.12,(r-n)*.18)};const o=Me(e.sourceWindowSec,.038,Math.max(.04,Math.min(.34,r-n))),i=o*.5,s=Me(a-i,n,Math.max(n,r-o)),l=Math.max(s+.024,Math.min(r,s+o));return{loopStartSec:s,loopEndSec:l,sourceOffsetSec:Me(a,s,Math.max(s,l-.002)),recenterThresholdSec:Math.max(.022,Math.min(.12,o*.42))}}function sbe(e,t){return!e.source||e.currentBufferId!==t.bufferId||e.currentMode!==t.mode||e.currentSourceOffsetSec===null||e.currentLoopStartSec===null||e.currentLoopEndSec===null||Math.abs(e.currentLoopStartSec-t.loopStartSec)>t.recenterThresholdSec||Math.abs(e.currentLoopEndSec-t.loopEndSec)>t.recenterThresholdSec?!0:t.mode==="flowing"?!1:Math.abs(e.currentSourceOffsetSec-t.sourceOffsetSec)>t.recenterThresholdSec}class HV{ctx;outputBus;elasticInput;compressor;cylinders=[];lastElasticGainTarget=null;lastElasticGainTimeConstant=null;disposed=!1;constructor(t,n){this.ctx=t,this.outputBus=t.createGain(),this.outputBus.gain.value=.72,this.elasticInput=t.createGain(),this.elasticInput.gain.value=1e-4,this.elasticInput.connect(this.outputBus),this.compressor=t.createDynamicsCompressor(),this.compressor.threshold.value=-14,this.compressor.knee.value=6,this.compressor.ratio.value=6,this.compressor.attack.value=.004,this.compressor.release.value=.09,this.outputBus.connect(this.compressor),this.compressor.connect(n)}ensureWalzeBed(){if(this.cylinders.length>0)return;const t=this.ctx;for(let n=0;n<4;n+=1){const r=t.createGain(),a=t.createStereoPanner(),o=t.createOscillator(),i=t.createGain();r.gain.value=1e-4,a.pan.value=(n%2===0?-.12:.12)*(1+n*.15),o.type="sine",o.frequency.value=16,i.gain.value=0,o.connect(i),i.connect(r.gain),r.connect(a),a.connect(this.outputBus),o.start(),this.cylinders.push({source:null,vca:r,panner:a,lfo:o,lfoGain:i,inUse:!1,currentBufferId:null,currentLoopStartSec:null,currentLoopEndSec:null,currentSourceOffsetSec:null,currentMode:null,lastUsedAtSec:0})}}feuern(t){if(this.disposed)return;this.ensureWalzeBed();const n=this.ctx.currentTime,r=Me(t.targetGain,0,.22),a=Me(t.transportRate,.125,8),o=Me(t.pitchRate,.125,8),i=t.mode,s=ibe({buffer:t.buffer,loopStartSec:t.loopStartSec,loopEndSec:t.loopEndSec,sourceOffsetSec:t.sourceOffsetSec,sourceWindowSec:t.sourceWindowSec,mode:i}),l=i==="grainy"?o:a;let c=this.cylinders.find(f=>f.currentBufferId===t.bufferId&&f.currentMode===i);c||(c=this.cylinders.find(f=>!f.inUse)??this.cylinders.reduce((f,b)=>b.lastUsedAtSec<f.lastUsedAtSec?b:f)),sbe(c,{bufferId:t.bufferId,mode:i,sourceOffsetSec:s.sourceOffsetSec,loopStartSec:s.loopStartSec,loopEndSec:s.loopEndSec,recenterThresholdSec:s.recenterThresholdSec})?this.replaceBand(c,{buffer:t.buffer,bufferId:t.bufferId,loopStartSec:s.loopStartSec,loopEndSec:s.loopEndSec,sourceOffsetSec:s.sourceOffsetSec,playbackRate:l,mode:i,startAtSec:t.startAtSec}):c.source&&(c.source.loopStart=s.loopStartSec,c.source.loopEnd=s.loopEndSec,c.currentLoopStartSec=s.loopStartSec,c.currentLoopEndSec=s.loopEndSec,c.currentSourceOffsetSec=s.sourceOffsetSec),c.inUse=!0,c.lastUsedAtSec=n,c.source&&(c.source.playbackRate.cancelScheduledValues(n),c.source.playbackRate.setTargetAtTime(l,n,i==="grainy"?.018:.045));const d=i==="grainy"&&!!t.grainFrequencyHz&&t.grainFrequencyHz>0,p=Me(t.lfoModulationDepth??.85,0,1);if(c.vca.gain.cancelScheduledValues(n),c.lfoGain.gain.cancelScheduledValues(n),c.lfo.frequency.cancelScheduledValues(n),d){const f=Math.max(1e-4,r*(1-p*.5)),b=r*p*.5;c.vca.gain.setTargetAtTime(f,n,.022),c.lfo.frequency.setTargetAtTime(Me(t.grainFrequencyHz??18,.5,80),n,.02),c.lfoGain.gain.setTargetAtTime(b,n,.02)}else c.vca.gain.setTargetAtTime(Math.max(1e-4,r),n,.055),c.lfoGain.gain.setTargetAtTime(0,n,.055)}drosselnWalzeBedOnly(){if(this.disposed)return;let t=-1;for(const n of this.cylinders){if(!n.inUse)continue;if(t<0)t=this.ctx.currentTime;n.vca.gain.cancelScheduledValues(t),n.lfoGain.gain.cancelScheduledValues(t),n.vca.gain.setTargetAtTime(1e-4,t,.06),n.lfoGain.gain.setTargetAtTime(0,t,.06),n.inUse=!1,n.lastUsedAtSec=t}}getElasticDestination(){return this.elasticInput}setElasticGain(t,n=.035){if(this.disposed)return;const r=Me(t,0,.22),a=Math.max(.008,n);if(this.lastElasticGainTarget===r&&this.lastElasticGainTimeConstant===a)return;const o=this.ctx.currentTime;this.elasticInput.gain.cancelScheduledValues(o),this.elasticInput.gain.setTargetAtTime(r,o,a),this.lastElasticGainTarget=r,this.lastElasticGainTimeConstant=a}drosseln(){if(this.disposed)return;const t=this.ctx.currentTime;this.elasticInput.gain.cancelScheduledValues(t),this.elasticInput.gain.setTargetAtTime(1e-4,t,.08),this.lastElasticGainTarget=null,this.lastElasticGainTimeConstant=null;for(const n of this.cylinders)n.vca.gain.cancelScheduledValues(t),n.lfoGain.gain.cancelScheduledValues(t),n.vca.gain.setTargetAtTime(1e-4,t,.08),n.lfoGain.gain.setTargetAtTime(0,t,.08),n.inUse=!1,n.lastUsedAtSec=t}dispose(){if(!this.disposed){this.drosseln(),this.disposed=!0;for(const t of this.cylinders){try{t.source?.stop(this.ctx.currentTime+.03)}catch{}try{t.source?.disconnect()}catch{}try{t.lfo.stop(this.ctx.currentTime+.03)}catch{}try{t.lfo.disconnect()}catch{}try{t.lfoGain.disconnect()}catch{}try{t.vca.disconnect()}catch{}try{t.panner.disconnect()}catch{}t.source=null,t.currentBufferId=null,t.currentLoopStartSec=null,t.currentLoopEndSec=null,t.currentSourceOffsetSec=null,t.currentMode=null,t.inUse=!1}try{this.elasticInput.disconnect()}catch{}try{this.outputBus.disconnect()}catch{}try{this.compressor.disconnect()}catch{}}}replaceBand(t,n){const r=this.ctx.currentTime;if(t.source){const i=t.source;try{i.stop(r+.055)}catch{}i.onended=()=>{try{i.disconnect()}catch{}}}const a=this.ctx.createBufferSource();a.buffer=n.buffer,a.loop=!0,a.loopStart=n.loopStartSec,a.loopEnd=n.loopEndSec,a.playbackRate.value=n.playbackRate,a.connect(t.vca);const o=Math.max(r+.008,n.startAtSec);a.start(o,n.sourceOffsetSec),t.source=a,t.currentBufferId=n.bufferId,t.currentLoopStartSec=n.loopStartSec,t.currentLoopEndSec=n.loopEndSec,t.currentSourceOffsetSec=n.sourceOffsetSec,t.currentMode=n.mode}}const xy=new Map,lM=new Set;function v3(e,t){const n=xy.get(e);if(n&&!n.disposed)return n;n?.disposed&&(xy.delete(e),lM.delete(n));const r=new HV(e,t);return xy.set(e,r),lM.add(r),r}function lbe(e){return xy.get(e)??null}let cM=null,uM=null,VV=null,dM=null,WV=null;function qV(){return cM!==null||uM!==null}function ube(){return dM!==null}function x3(e,t=null){dM=e,WV=t}async function dbe(e){return dM?dM(e):{owned:!1,reason:"native-resident-state-disabled"}}async function M3(e){if(e.length===0)return[];if(uM)return uM(e);if(!cM)return e.map(()=>({owned:!1,reason:"native-material-disabled"}));const t=[];for(const n of e)t.push(await cM(n));return t}function mbe(){WV?.(),VV?.()}function rs(e){const t=Math.max(.001,Number.isFinite(e.stepSec)?e.stepSec:.024),n=Number.isFinite(e.transportAnchor)?e.transportAnchor:0,r=Number.isFinite(e.earliestStart)?e.earliestStart:n;if(r<=n)return n;const a=Math.ceil((r-n)/t-1e-9);return n+Math.max(0,a)*t}function QV(e){const t=Me(Number.isFinite(e.rawHz)?e.rawHz:110,27.5,3520),n=Number.isFinite(e.previousHz??NaN)?Me(Number(e.previousHz),27.5,3520):null;if(n===null)return t;const r=Math.max(.001,Number.isFinite(e.stepSec)?e.stepSec:.024),a=Math.max(.006,Number.isFinite(e.timeConstantSec??NaN)?Number(e.timeConstantSec):.032),o=Me(1-Math.exp(-r/a),.08,.82);return Me(n+(t-n)*o,27.5,3520)}const pbe=1;function w3(e,t){if(!Number.isFinite(e)||!Number.isFinite(t)||t<=0)return 0;const n=e%t;return n<0?n+t:n}function R3(e){const t=Math.max(.01,e.loopEndSec-e.loopStartSec),n=Math.max(.001,e.desiredLoopDurationSec),r=Math.max(0,Math.min(e.windowDurationSec,n>0?Math.max(e.windowDurationSec,0):0));if(r<=.006||t<=.008)return null;const a=Me(Number.isFinite(e.rawTargetHz)?e.rawTargetHz:110,27.5,3520),o=QV({previousHz:e.previousSmoothedRootHz,rawHz:a,stepSec:e.stepSec}),i=Number.isFinite(e.entryRootHz??NaN)?Math.max(1,Number(e.entryRootHz)):Number.isFinite(e.sessionAnchorHz??NaN)?Math.max(1,Number(e.sessionAnchorHz)):Math.max(1,o),s=UF({targetHz:o,anchorHz:i}),l=e.mode==="fragment"?"fragment":"base",c=[];if(e.mode==="flowing"){const d=w3(__XenLiveTempo.warpElapsed(e.windowStartSec,e.transportAnchorSec,e.liveTempoBpm),n),p=Me(d/n,0,1),f=e.loopStartSec+t*p,b=Math.max(.018,t*(r/n)+.012),g=Math.max(e.loopStartSec,Math.min(e.loopEndSec-.02,f)),y=Math.min(t,b),x=XP({buffer:e.buffer,sourceEndSec:e.loopEndSec,currentTime:e.currentTimeSec,noteStart:e.windowStartSec,noteEnd:e.windowStartSec+r,nominalDur:r,safeOffsetSec:g,sliceDurationSec:y,playbackRate:s.elasticRate,quality:l,tuning:e.tuning,minimumScheduleLeadSec:e.minimumScheduleLeadSec});c.push({noteStartSec:e.windowStartSec,noteEndSec:e.windowStartSec+r,sourceOffsetSec:g,sourceDurationSec:y,elastic:x})}else{let d=r,p=e.windowStartSec,f=w3(__XenLiveTempo.warpElapsed(e.windowStartSec,e.transportAnchorSec,e.liveTempoBpm),n),b=0;for(;d>.006&&b<32;){b+=1;const g=Me(f,0,n),y=Math.max(.006,n-g),x=Math.min(d,y),A=Me(g/n,0,1),M=e.loopStartSec+t*A,v=Math.max(.008,t-t*A),w=Math.max(.008,Math.min(v,t*(x/n))),R=XP({buffer:e.buffer,sourceEndSec:e.loopEndSec,currentTime:e.currentTimeSec,noteStart:p,noteEnd:p+x,nominalDur:x,safeOffsetSec:M,sliceDurationSec:w,playbackRate:s.elasticRate,quality:l,tuning:e.tuning,minimumScheduleLeadSec:.006});c.push({noteStartSec:p,noteEndSec:p+x,sourceOffsetSec:M,sourceDurationSec:w,elastic:R}),d-=x,p+=x,f=0}if(d>.006)return null}return{version:pbe,mode:e.mode,quality:l,windowStartSec:e.windowStartSec,windowDurationSec:r,transportAnchorSec:e.transportAnchorSec,desiredLoopDurationSec:n,loopStartSec:e.loopStartSec,loopEndSec:e.loopEndSec,targetHz:o,rawTargetHz:a,anchorHz:i,playbackRate:s.elasticRate,nextSmoothedRootHz:o,nextSessionAnchorHz:i,stepSec:e.stepSec,minimumScheduleLeadSec:e.minimumScheduleLeadSec,crisis:e.crisis,impulse:e.impulse,routing:{masterRole:"rhythm",auxDomains:["forge"]},slices:c}}function oy(e){for(const t of e.plan.slices)c6({ctx:e.ctx,destination:e.destination,buffer:e.buffer,plan:t.elastic,noteEnd:t.noteEndSec,registerNode:e.registerNode,registerGrain:e.registerGrain,pressureSource:"root-follow-material-grain"})}const C3=new WeakMap,mM=new Set;function hbe(e,t,n){let r=C3.get(e);if(!r||r.forgeSend!==t||r.walze.disposed){if(r){r.walze.dispose();try{r.gain.disconnect()}catch{}mM.delete(r)}const a=e.createGain();a.gain.value=Math.max(1e-4,n),a.connect(t);const o=new HV(e,a);r={ctx:e,forgeSend:t,gain:a,walze:o},C3.set(e,r),mM.add(r)}return r.gain.gain.cancelScheduledValues(e.currentTime),r.gain.gain.setTargetAtTime(Math.max(1e-4,n),e.currentTime,.018),r.walze.drosselnWalzeBedOnly(),r.walze.setElasticGain(Math.max(1e-4,Math.min(.32,n*.92)),.038),r}function k3(e){if(!e.forgeSend)return;const t=hbe(e.ctx,e.forgeSend,e.volume);oy({ctx:e.ctx,destination:t.walze.getElasticDestination(),buffer:e.buffer,plan:e.plan,registerNode:e.registerNode})}function gbe(e,t,n){return Math.max(t,Math.min(n,e))}function vg(e){const t=e.loaded.baseHz&&e.loaded.baseHz>24?e.loaded.baseHz:(e.openMusicalPitch?220:e.fallbackHz??null),n=t?(e.openMusicalPitch?e.targetHz/t:gbe(e.targetHz/t,e.minRate??.125,e.maxRate??8)):1,r=e.loaded.tempoPitchLinked!==!1,a=!r&&(e.loaded.playbackDurationSec??null)!=null?Math.max(.02,e.loaded.playbackDurationSec):e.requestedDurationSec??e.loaded.buffer.duration/n,o=r?e.loaded.buffer.duration/n:Math.max(.02,a);return{playbackRate:n,naturalDurationSec:o,targetDurationSec:Math.max(.02,a),shouldLoop:!r}}function bbe(e){const{buffer:t,noteStart:n,noteDuration:r,segmentStart:a,segmentEnd:o,safeOffsetSec:i,sliceDurationSec:s,basePlaybackRate:l,localField:c,quality:d,mode:p,tuning:f=null}=e,b=Math.max(0,o-a);if(b<=1e-4||r<=.006||s<=.006)return null;const g=e.pitchCurves??[c,e.pitchEnvelope].map(B=>XF(B)).filter(B=>B!==null),y=i6({bufferDuration:t.duration,noteStart:n,noteDuration:r,safeOffsetSec:i,sliceDurationSec:s,basePlaybackRate:l,pitchCurves:g,quality:d,mode:p,tuning:f}),{grainDurOut:x,grainSpacing:A,jitterRatio:M,maxGrains:v,scheduleSpacing:w,sourceStart:R,sourceEnd:k}=y,I=k-R,E=Math.max(0,e.nextGrainIndex??0,Math.ceil((a-n-1e-7)/w)),F=(B,O,T,_)=>KF({buffer:t,requestedSec:B,minSec:O,maxSec:T,searchRadiusSec:_}),L=[];for(let B=E;L.length<v+1;B++){const O=n+B*w;if(O>=o-1e-7||O>=n+r-.003)break;const T={index:0,when:0,elasticRate:0,srcStart:0,actualGrainOut:0,bufferDurationArg:0};if(!_ne(y,B,T,F))break;L.push(T)}return{segmentDuration:b,grainDurOut:x,grainSpacing:A,jitterRatio:M,rawGrainCount:Math.ceil(b/w),maxGrains:v,grainCount:L.length,scheduleSpacing:w,sourceStart:R,sourceEnd:k,usableSlice:I,grains:L}}const NI=new WeakMap;function Sbe(e){const{ctx:t,destination:n,registerNode:r,buffer:a,noteStart:o,noteDuration:i,segmentStart:s,segmentEnd:l,safeOffsetSec:c,sliceDurationSec:d,basePlaybackRate:p,localField:f,trackPan:b,quality:g,mode:y,tuning:x=null}=e,A=e.sampleOwner?.tokenRef??n,M=e.sampleOwner?.tokenRef.current??null;let v=NI.get(A);(!v||v.ctx!==t||v.destination!==n||v.token!==M)&&(v={ctx:t,destination:n,token:M,sessions:new Map},NI.set(A,v));const w=v.sessions;for(const[T,_]of w)_.end<t.currentTime&&w.delete(T);const R=`${e.noteId??"sample"}@${o}`;let k=w.get(R);const I=k?.noteDuration??i;if(!k){const T=Yne([e.volumeEnvelope,f]);k={output:null,end:o+i+.05,tuning:x,quality:g,mode:y,pitchCurves:[f,e.pitchEnvelope].map(_=>XF(_)).filter(_=>_!==null),gainFields:T,gainAt:_=>Jne(T,_),gainCurve:new Float32Array($P.length),nextGrainIndex:0,noteDuration:i,buffer:a,pan:Me(b,-1,1)},w.set(R,k)}const E=i6({noteStart:o,noteDuration:I,safeOffsetSec:c,sliceDurationSec:d,bufferDuration:a.duration,basePlaybackRate:p,pitchCurves:k.pitchCurves,quality:k.quality,mode:k.mode,tuning:k.tuning}),F=bbe({buffer:a,noteStart:o,noteDuration:I,segmentStart:s,segmentEnd:l,safeOffsetSec:c,sliceDurationSec:d,basePlaybackRate:p,localField:f,pitchEnvelope:e.pitchEnvelope,pitchCurves:k.pitchCurves,nextGrainIndex:k.nextGrainIndex,quality:k.quality,mode:k.mode,tuning:k.tuning});if(!F||F.grains.length===0)return;if(!k.output){const T=t.createStereoPanner();T.pan.setValueAtTime(k.pan,s),T.connect(n),k.output=T,r({node:T,cleanupDelayMs:Math.max(300,(k.end-t.currentTime+.1)*1e3)})}const L=k.gainAt,B=k.gainCurve;let O=0;for(const T of F.grains){if(T.index<k.nextGrainIndex)continue;k.nextGrainIndex=T.index+1;if(T.when<t.currentTime+.006){fr("rfl-sample-late-grain-dropped",1);continue;}const _=t.createBufferSource();_.buffer=a,_.playbackRate.setValueAtTime(T.elasticRate,T.when);const G=t.createGain();zne(B,T,E,e.peak,e.fadeInSec,e.fadeOutSec,L),G.gain.setValueCurveAtTime(B,T.when,T.actualGrainOut),_.connect(G),G.connect(k.output),_.start(T.when,T.srcStart,T.bufferDurationArg),_.stop(T.when+T.actualGrainOut+.002);const j=Math.max(300,(T.when+T.actualGrainOut-t.currentTime+.1)*1e3);e.registerGrain?e.registerGrain({source:_,auxiliaries:[G],cleanupDelayMs:j}):(r({node:_}),r({node:G,cleanupDelayMs:j})),O+=1}O>0&&(ea("root-follow-sample-grain","buffer-source-start",O),ea("root-follow-sample-grain","gain-node-create",O))}function vbe(e){const{ctx:t,destination:n,registerNode:r,resolved:a,noteStart:o,noteDuration:i,baseFrequency:s,targetFrequency:l,trackPan:c,noteClass:d,materialAnchorHz:p=null,sampleOffsetSec:f=null,samplePlaybackDurationSec:b=null,localField:g=null,renderStart:y=null,renderEnd:x=null,granulationMode:A,granularQualityMode:M,granularTuning:v=null}=e,w=Math.max(o,t.currentTime,Number.isFinite(y??NaN)?Number(y):o),R=Math.min(o+i,Number.isFinite(x??NaN)?Number(x):o+i);if(R<=w+.004)return;const k=Math.max(1,p??a.baseHz??s),I=Number.isFinite(f??NaN)?Math.max(0,Number(f)):0,E=Me(I,0,Math.max(0,a.buffer.duration-.012)),F=Math.max(.006,a.buffer.duration-E),L=Number.isFinite(b??NaN)?Math.max(.006,Number(b)):null,B=Math.max(.006,Math.min(F,L??a.playbackDurationSec??F)),O=vg({loaded:a,targetHz:l,minRate:.125,maxRate:8,fallbackHz:k,requestedDurationSec:i}),T=Me(l/k,.125,8)||O.playbackRate,_=d==="material-fragment"?"fragment":M;Sbe({ctx:t,destination:n,registerNode:r,registerGrain:e.registerGrain,sampleOwner:e.sampleOwner,buffer:a.buffer,noteId:e.noteId,noteStart:o,noteDuration:i,segmentStart:w,segmentEnd:R,safeOffsetSec:E,sliceDurationSec:B,basePlaybackRate:e.materialPitchMode==="source-fixed"?1:T,peak:Math.max(0,e.peak??1),fadeInSec:e.fadeInSec??0,fadeOutSec:e.fadeOutSec??0,volumeEnvelope:a.volumeEnvelope,pitchEnvelope:a.pitchEnvelope,localField:g,trackPan:c,quality:_,mode:A,tuning:v})}function Abe(){const e=P.useRef(new Map),t=P.useRef(null),n=P.useRef(0),r=P.useRef(null),a=P.useRef(new Set),o=P.useRef(new Map);return{cacheRef:e,gainRef:t,tokenRef:n,timerRef:r,activeNodesRef:a,activeSynthVoicesRef:o}}// F3.56.49 WORK: RFL owns its retiring graph; a new gate never reuses the old bus.
function __f49HoldParam(param,time){
 /* RFL-SOFT: cancelAndHoldAtTime(ctx.currentTime) used to be called here. currentTime is BEHIND the audio thread's render position, so a running ramp was rewound by that difference: an audible
    gain step, measured as the click that appears exactly when the Root-Follow gate closes (8-10 clicks in 16 exits; none with this value-based hold; PCM measurement in docs/RFL_MESSUNG_2026-11-13.md).
    Reading the current value and holding it from `time` has no rewind (and is what Firefox, without cancelAndHoldAtTime, always did). */
 const value=param.value;param.cancelScheduledValues(time);param.setValueAtTime(value,time);
}
function __f49SetRFLVolume(refs,ctx,value){
 const bus=refs.gainRef.current;if(!bus||bus.context!==ctx||ctx.state==='closed')return;
 const target=Number.isFinite(value)?Math.max(0,value):0,at=ctx.currentTime;
 if(bus.__f49VolumeTarget===target)return;bus.__f49VolumeTarget=target;
 // Until the first audible window is planned, retain only the requested level.
 // An eager fade would already be partway open when the first sample/voice starts.
 if(bus.__f49BoundaryPending)return;
 __f49HoldParam(bus.gain,at);bus.gain.setTargetAtTime(target,at,.018);
}
// Root Follow: start the gate attack at the FIRST scheduled sound, not at graph construction.
// All subsequent slice/window scheduling and the independently retiring graph stay unchanged.
function __f49ArmRFLBoundaryAttack(refs,ctx,firstWindowStartSec){
 const bus=refs.gainRef.current;
 if(!bus||!bus.__f49BoundaryPending||bus.context!==ctx||ctx.state==='closed')return false;
 bus.__f49BoundaryPending=false;
 const now=ctx.currentTime;
 const start=Math.max(now,Number.isFinite(firstWindowStartSec)?firstWindowStartSec:now);
 const target=Math.max(0,Number(bus.__f49VolumeTarget)||0);
 bus.gain.cancelScheduledValues(now);
 bus.gain.setValueAtTime(0,now);
 if(start>now)bus.gain.setValueAtTime(0,start);
 bus.gain.linearRampToValueAtTime(target,start+.045);
 return true;
}
function __f49AllowRFLProbe(refs,ctx,kind){
 const now=ctx.currentTime,slots=refs.__f49ProbeTimes??(refs.__f49ProbeTimes=Object.create(null));
 const last=slots[kind];if(last!==undefined&&now>=last&&now-last<.25)return false;
 slots[kind]=now;return true;
}
/* RFL-SOFT: tunables of the soft stop (functions, so that probe builds can override them): grace before the gate closes, fade length, and whether the parallel paths (beds, Forge send) fade with the bus */
function __xenRflLeaveGraceMs(){return 150}
function __xenRflStopFadeSec(){return .06}
function __xenRflFadeParallel(){return true}
function __f49FadeAndRelease(bus,seconds,release,lead=0){
 const ctx=bus?.context;if(!bus||ctx.state!=='running'){release();return}
 /* ML-DRAG-CLICK-01 (lead): ctx.currentTime is BEHIND the audio thread's render position; a ramp that starts "now" has already run for that difference when it is rendered = a gain step (click).
    Callers that fade a bus that is sounding loudly pass a lead so that the ramp starts in the future. Default 0 = unchanged for every other caller. */
 const at=ctx.currentTime+lead;
 try{__f49HoldParam(bus.gain,at);bus.gain.linearRampToValueAtTime(0,at+seconds)}catch{release();return}
 const wallDeadline=Date.now()+300;
 const afterFade=()=>{if(ctx.state==='running'&&ctx.currentTime<at+seconds&&Date.now()<wallDeadline){setTimeout(afterFade,12);return}release()};
 setTimeout(afterFade,Math.ceil((seconds+lead+.012)*1000));
}
function __f49MaterialLevel(gain,ctx,value){
 if(gain.context!==ctx||ctx.state==='closed')return;
 const target=Number.isFinite(value)?Math.max(0,value):0,now=ctx.currentTime;
 if(gain.__f49StartAt>now){gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(0,now);gain.gain.setValueAtTime(0,gain.__f49StartAt);gain.gain.linearRampToValueAtTime(target,gain.__f49StartAt+.006);return}
 __xenSmoothMixParam(gain.gain,target,ctx);
}
function __f49StopRFL(refs){
 // Invalidate async renders before detaching anything. Stop the clock now, fade audio next.
 refs.tokenRef.current+=1;
 if(refs.timerRef.current!==null){window.clearTimeout(refs.timerRef.current);refs.timerRef.current=null}
 const bus=refs.gainRef.current,ctx=bus?.context;
 const nodes=refs.activeNodesRef.current,voices=refs.activeSynthVoicesRef.current;
 refs.gainRef.current=null;refs.activeNodesRef.current=new Set();refs.activeSynthVoicesRef.current=new Map();
 delete refs.__f49ProbeTimes;
 const janitor=I3.get(nodes);
 if(janitor){__xenRFLJanitorCancel(janitor);for(const record of janitor.records.values())record.cleaned=true;janitor.records.clear();I3.delete(nodes)}
 NI.delete(refs.tokenRef);
 const banks=s4.get(refs.tokenRef);s4.delete(refs.tokenRef);
 const residents=[];for(const job of WP)if(job.refs===refs){if(su.get(refs)===job)su.delete(refs);residents.push(job)}
 const beds=[];if(ctx)for(const bed of lM)if(bed.ctx===ctx){beds.push(bed);lM.delete(bed);if(xy.get(ctx)===bed)xy.delete(ctx)}
 const sends=[];if(ctx)for(const send of mM)if(send.ctx===ctx){sends.push(send);mM.delete(send);if(C3.get(ctx)===send)C3.delete(ctx)}
 // Native owners have their own generation protocol and must receive stop immediately.
 mbe();
 const retire=()=>{
  for(const node of nodes){try{if(typeof node.stop==='function')node.stop()}catch{}try{node.disconnect()}catch{}}
  nodes.clear();voices.clear();
  for(const job of residents)job.dispose();
  if(banks)for(const bank of banks.banks.values())bank.dispose();
  for(const bed of beds)bed.dispose();
  for(const send of sends){send.walze.dispose();try{send.gain.disconnect()}catch{}}
  try{bus?.__f49DCGuard?.disconnect()}catch{}try{bus?.disconnect()}catch{}
 };
 // A timer delay is a resource-release deadline, not an audio fade. Web Audio owns the ramp.
 const fadeSec=__xenRflStopFadeSec();
 /* RFL-SOFT: beds and the Forge send are parallel to the bus; they used to be cut by disconnect() when the 22 ms bus fade had ended. They now fade over the same time. */
 if(ctx&&bus&&__xenRflFadeParallel()){const at=ctx.currentTime,gains=[];for(const bed of beds)gains.push(bed.outputBus.gain);for(const send of sends){gains.push(send.gain.gain);gains.push(send.walze.outputBus.gain)}for(const g of gains){try{__f49HoldParam(g,at);g.linearRampToValueAtTime(0,at+fadeSec)}catch{}}}
 __f49FadeAndRelease(bus,fadeSec,retire);
}
function __f49RegisterRFLNode({refs,node,cleanupDelayMs=2000}){
 const owner=refs.activeNodesRef.current;owner.add(node);
 let janitor=I3.get(owner);if(!janitor){janitor={records:new Map(),timer:null};I3.set(owner,janitor)}
 const ctx=node.context,delay=Number.isFinite(cleanupDelayMs)?Math.max(0,cleanupDelayMs):2000;
 const record={refs,owner,source:node,nodes:[node],context:ctx,deadlineAudioSec:ctx.currentTime+delay/1000,cleaned:false};
 janitor.records.set(node,record);
 if(typeof node.start==='function')node.onended=()=>JV(janitor,record);
 ZV(janitor);
}
function __f49ReleaseJanitorRecord(janitor,record){
 if(record.cleaned)return;record.cleaned=true;janitor.records.delete(record.source);
 const owner=record.owner??record.refs.activeNodesRef.current;
 for(const node of record.nodes){owner.delete(node);try{node.disconnect()}catch{}}
}