'use strict';
// SONG-PARTS-REORDER-01: horizontal drag-and-drop rearrangement of Song Parts (swap vs insert-before / insert-after)
// plus real stereo/mono audio slice rearrangement with click-free micro-crossfades and UI/CSS wiring.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const extract=require('./helpers/extract_function.cjs');

const ROOT=path.join(__dirname,'..');
const EDIT_SRC=fs.readFileSync(path.join(ROOT,'src','rooms','00_song_parts_edit.js'),'utf8');
const LAB_SRC=require('./helpers/load_section.cjs').readLabRoom();
const CSS_SRC=fs.readFileSync(path.join(ROOT,'styles','post-oct','071-xen-wave-editor-w01-css.css'),'utf8');

const factory=new Function(extract(EDIT_SRC,'__xenSongPartsEditFactory')+'\nreturn __xenSongPartsEditFactory;')();
const E=factory(null);

// 120 BPM, 4/4: bar = 2s, beat/count = 0.5s, 40s total, 4 unequal parts: A(0-8), B(8-20), C(20-28), D(28-40)
const grid={segments:Array.from({length:81},(_,i)=>i*.5),bars:Array.from({length:21},(_,i)=>i*2),barSec:2,segmentsPerBar:4};
const total=40;
const makeParts=()=>E.normalize([
 {startSec:0,endSec:8,label:'A',segmentsPerBar:4,cuts:[4]},
 {startSec:8,endSec:20,label:'B',segmentsPerBar:4,cuts:[14]},
 {startSec:20,endSec:28,label:'C',segmentsPerBar:4},
 {startSec:28,endSec:40,label:'D',segmentsPerBar:4,cuts:[32,36]}
],grid,total);

test('reorderIndices: swap, insert-before, insert-after and self/invalid no-ops',()=>{
 assert.deepEqual(E.reorderIndices(4,0,2,'swap'),[2,1,0,3],'swap 0 <-> 2');
 assert.deepEqual(E.reorderIndices(4,3,1,'swap'),[0,3,2,1],'swap 3 <-> 1');
 assert.deepEqual(E.reorderIndices(4,1,1,'swap'),[0,1,2,3],'swap with self is no-op');
 assert.deepEqual(E.reorderIndices(4,0,2,'insert-before'),[1,0,2,3],'insert 0 before 2');
 assert.deepEqual(E.reorderIndices(4,0,2,'insert-after'),[1,2,0,3],'insert 0 after 2');
 assert.deepEqual(E.reorderIndices(4,3,0,'insert-before'),[3,0,1,2],'insert last before first');
 assert.deepEqual(E.reorderIndices(4,0,1,'insert-before'),[0,1,2,3],'insert 0 before 1 is no-op');
 assert.deepEqual(E.reorderIndices(4,2,1,'insert-after'),[0,1,2,3],'insert 2 after 1 is no-op');
 assert.deepEqual(E.reorderIndices(1,0,0,'swap'),[0],'single item stays unchanged');
});

test('reorderZone: horizontal 30%/40%/30% bands, outer edges, noop detection and neighbor indices',()=>{
 const items=[
  {index:0,left:100,right:200},
  {index:1,left:200,right:350},
  {index:2,left:350,right:450},
  {index:3,left:450,right:600}
 ];
 // Dragging part 0 onto middle of part 2 (350..450, width 100 -> middle 380..420) => swap
 const swap=E.reorderZone({items,pointerX:400,draggedIndex:0});
 assert.equal(swap.operation,'swap');
 assert.equal(swap.targetIndex,2);
 assert.equal(swap.noop,false);
 assert.deepEqual(swap.order,[2,1,0,3]);
 assert.equal(swap.insertX,400);

 // Dragging part 0 onto left 30% of part 2 (350..380) => insert-before part 2 (between 1 and 2)
 const insBefore=E.reorderZone({items,pointerX:365,draggedIndex:0});
 assert.equal(insBefore.operation,'insert-before');
 assert.equal(insBefore.targetIndex,2);
 assert.equal(insBefore.noop,false);
 assert.deepEqual(insBefore.order,[1,0,2,3]);
 assert.equal(insBefore.insertX,350);
 assert.equal(insBefore.leftNeighborIndex,1);
 assert.equal(insBefore.rightNeighborIndex,2);

 // Dragging part 0 onto right 30% of part 2 (420..450) => insert-after part 2 (between 2 and 3)
 const insAfter=E.reorderZone({items,pointerX:440,draggedIndex:0});
 assert.equal(insAfter.operation,'insert-after');
 assert.equal(insAfter.targetIndex,2);
 assert.equal(insAfter.noop,false);
 assert.deepEqual(insAfter.order,[1,2,0,3]);
 assert.equal(insAfter.insertX,450);
 assert.equal(insAfter.leftNeighborIndex,2);
 assert.equal(insAfter.rightNeighborIndex,3);

 // Past left edge of strip => insert-before first item
 const pastLeft=E.reorderZone({items,pointerX:50,draggedIndex:3});
 assert.equal(pastLeft.operation,'insert-before');
 assert.equal(pastLeft.targetIndex,0);
 assert.deepEqual(pastLeft.order,[3,0,1,2]);
 assert.equal(pastLeft.insertX,100);
 assert.equal(pastLeft.leftNeighborIndex,null);
 assert.equal(pastLeft.rightNeighborIndex,0);

 // Past right edge of strip => insert-after last item
 const pastRight=E.reorderZone({items,pointerX:650,draggedIndex:1});
 assert.equal(pastRight.operation,'insert-after');
 assert.equal(pastRight.targetIndex,3);
 assert.deepEqual(pastRight.order,[0,2,3,1]);
 assert.equal(pastRight.insertX,600);
 assert.equal(pastRight.leftNeighborIndex,3);
 assert.equal(pastRight.rightNeighborIndex,null);

 // Dragging part 0 onto left edge of adjacent part 1 => promoted smoothly to swap (no dead zone!)
 const adjRight=E.reorderZone({items,pointerX:210,draggedIndex:0});
 assert.equal(adjRight.operation,'swap');
 assert.equal(adjRight.targetIndex,1);
 assert.equal(adjRight.noop,false);
 assert.deepEqual(adjRight.order,[1,0,2,3]);

 // Dragging part 1 onto right edge of adjacent part 0 => promoted smoothly to swap (no dead zone!)
 const adjLeft=E.reorderZone({items,pointerX:190,draggedIndex:1});
 assert.equal(adjLeft.operation,'swap');
 assert.equal(adjLeft.targetIndex,0);
 assert.equal(adjLeft.noop,false);
 assert.deepEqual(adjLeft.order,[1,0,2,3]);

 // Wide block (400 px): insert edge band is capped at maxEdgePx (36 px), so 60 px in is cleanly swap
 const wideItems=[
  {index:0,left:0,right:100},
  {index:1,left:100,right:200},
  {index:2,left:200,right:600}
 ];
 const wideEdge=E.reorderZone({items:wideItems,pointerX:220,draggedIndex:0});
 assert.equal(wideEdge.operation,'insert-before','20 px into 400 px block is inside 36 px insert band');
 const wideMiddle=E.reorderZone({items:wideItems,pointerX:260,draggedIndex:0});
 assert.equal(wideMiddle.operation,'swap','60 px into 400 px block is swap (not stuck in 30% = 120 px edge)');

 // 2-part song: dragging part 0 anywhere onto part 1 always swaps cleanly
 const twoItems=[{index:0,left:0,right:200},{index:1,left:200,right:400}];
 assert.deepEqual(E.reorderZone({items:twoItems,pointerX:205,draggedIndex:0}).order,[1,0]);
 assert.deepEqual(E.reorderZone({items:twoItems,pointerX:300,draggedIndex:0}).order,[1,0]);
 assert.deepEqual(E.reorderZone({items:twoItems,pointerX:395,draggedIndex:0}).order,[1,0]);

 // Dragging part 1 onto itself => noop (safe cancel spot)
 const noopSelf=E.reorderZone({items,pointerX:275,draggedIndex:1});
 assert.equal(noopSelf.noop,true);
});

test('rearrangePlan: unequal parts keep exact durations, shift internal cuts, remap grid & keyChroma',()=>{
 const parts=makeParts();
 // Create a synthetic keyChroma with 40 1-sec bins where each part has a unique signature pitch class
 const chromaV=new Array(40*12).fill(0);
 for(let sec=0;sec<40;sec++){
  const pc=sec<8?0:sec<20?4:sec<28?7:11;
  chromaV[sec*12+pc]=1;
 }
 const keyChroma={version:2,hopSec:1,v:chromaV,cents:Array.from({length:40},(_,i)=>i)};

 // Swap A(8s) and D(12s): new order [3,1,2,0] => D(0-12), B(12-24), C(24-32), A(32-40)
 const plan=E.rearrangePlan(parts,[3,1,2,0],grid,total,keyChroma);
 assert.ok(plan);
 assert.deepEqual(plan.parts.map(p=>[p.label,p.startSec,p.endSec,p.bars]),[
  ['D',0,12,6],
  ['B',12,24,6],
  ['C',24,32,4],
  ['A',32,40,4]
 ]);
 // Internal cuts shifted accurately:
 // D had cuts [32,36] (at +4, +8 inside D) -> now [4,8]
 assert.deepEqual(plan.parts[0].cuts,[4,8]);
 // B had cut [14] (+6 inside B) -> now [18]
 assert.deepEqual(plan.parts[1].cuts,[18]);
 // A had cut [4] (+4 inside A) -> now [36]
 assert.deepEqual(plan.parts[3].cuts,[36]);

 // Grid bars remain sorted, cover [0..40] with closing line preserved
 assert.equal(plan.grid.bars[0],0);
 assert.equal(plan.grid.bars[plan.grid.bars.length-1],40);
 assert.ok(plan.grid.bars.every((t,i,arr)=>i===0||t>arr[i-1]));

 // Chroma bins followed the moved parts
 assert.equal(plan.keyChroma.cents[2],30);
 assert.equal(plan.keyChroma.v[2*12+11],1,'t=2s now belongs to D (pc 11)');
 assert.equal(plan.keyChroma.v[15*12+4],1,'t=15s now belongs to B (pc 4)');
 assert.equal(plan.keyChroma.v[26*12+7],1,'t=26s now belongs to C (pc 7)');
 assert.equal(plan.keyChroma.v[35*12+0],1,'t=35s now belongs to A (pc 0)');
});

test('rearrangeAudio: preserves stereo frame count, moves content accurately, skips fade on contiguous seams, crossfades non-contiguous seams cleanly',()=>{
 const sr=10000; // 10 kHz for crisp fast exact math (4 ms crossfade = 40 frames)
 const parts=E.normalize([
  {startSec:0,endSec:1,label:'A',segmentsPerBar:4},
  {startSec:1,endSec:2.5,label:'B',segmentsPerBar:4},
  {startSec:2.5,endSec:3.5,label:'C',segmentsPerBar:4},
  {startSec:3.5,endSec:5,label:'D',segmentsPerBar:4}
 ],null,5);
 const totalFrames=5*sr;
 const chL=new Float32Array(totalFrames),chR=new Float32Array(totalFrames);
 // Fill each part with distinct constant DC values (L positive, R negative) so seams and moves are exact
 const fill=(a,b,vL,vR)=>{for(let i=a*sr;i<b*sr;i++){chL[i]=vL;chR[i]=vR}};
 fill(0,1,0.1,-0.1);    // A
 fill(1,2.5,0.4,-0.4);  // B
 fill(2.5,3.5,0.7,-0.7);// C
 fill(3.5,5,0.95,-0.95);// D

 // Move D before B: order [0, 3, 1, 2] -> A(0..1), D(1..2.5), B(2.5..4), C(4..5)
 // Notice B -> C (oldIndex 1 -> 2) is CONTIGUOUS so seam at 4.0s must NOT be altered!
 const plan=E.rearrangePlan(parts,[0,3,1,2],null,5,null);
 const out=E.rearrangeAudio([chL,chR],sr,plan.slices,4);
 assert.ok(out);
 assert.equal(out.frames,totalFrames);
 assert.equal(out.channels.length,2);
 assert.equal(out.channels[0].length,totalFrames);
 assert.equal(out.channels[1].length,totalFrames);

 // Check interiors (well away from 4 ms seams)
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`expected ${a} ≈ ${b}`);
 near(out.channels[0][Math.round(0.5*sr)],0.1);   // A still at 0.5s
 near(out.channels[1][Math.round(0.5*sr)],-0.1);
 near(out.channels[0][Math.round(1.75*sr)],0.95); // D now at 1.0..2.5s
 near(out.channels[1][Math.round(1.75*sr)],-0.95);
 near(out.channels[0][Math.round(3.25*sr)],0.4);  // B now at 2.5..4.0s
 near(out.channels[0][Math.round(4.5*sr)],0.7);   // C now at 4.0..5.0s

 // Contiguous seam between B (oldIndex 1) and C (oldIndex 2) at frame 40000: bit-identical, zero fade
 const seamBC=4*sr;
 near(out.channels[0][seamBC-1],0.4);
 near(out.channels[0][seamBC],0.7);

 // Non-contiguous seam between A (0.1) and D (0.95) at frame 10000: smoothly blended, no NaN/Inf/spikes
 const seamAD=1*sr;
 for(let i=seamAD-50;i<seamAD+50;i++){
  const v=out.channels[0][i];
  assert.ok(Number.isFinite(v)&&v>=0&&v<=1.01,`clean sample at seamAD[${i}]: ${v}`);
 }
 // Right before seamAD, sample should be blended upward from 0.1 toward D's pre-roll (0.7)
 assert.ok(out.channels[0][seamAD-1]>0.15&&out.channels[0][seamAD-1]<0.65,'left of non-contiguous seam is crossfaded');
 // Verify no NaN/Inf across entire output
 for(const ch of out.channels){
  for(let i=0;i<ch.length;i++)assert.ok(Number.isFinite(ch[i]));
 }
});

test('UI & CSS wiring: SongPartsStrip exposes hardened horizontal drag handlers, visual drop markers, HUD, Undo & styles',()=>{
 const meterAndParts=fs.readFileSync(path.join(ROOT,'src','rooms','02_lab_meter_and_parts.js'),'utf8');
 assert.match(meterAndParts,/const startPartDrag=\(p,event\)=>\{/);
 assert.match(meterAndParts,/E\.reorderZone\(\{items,pointerX:ev\.clientX,draggedIndex:dragIdx,insertBandRatio:\.30,maxEdgePx:36\}\)/);
 assert.match(meterAndParts,/draggable:false/);
 assert.match(meterAndParts,/onDragStart:event=>event\.preventDefault\(\)/);
 assert.match(meterAndParts,/window\.addEventListener\('pointermove',onMove,true\)/);
 assert.match(meterAndParts,/function __xenSongPartsLoadRevSnap\(/);
 assert.match(LAB_SRC,/const\s+samePcm\s*=\s*nextDoc\s*===\s*doc\s*\|\|\s*nextDoc\.revision\s*===\s*doc\.revision;/);
 assert.match(meterAndParts,/data-xwe-song-drag-hud/);
 assert.match(meterAndParts,/data-xwe-song-insert-marker/);
 assert.match(meterAndParts,/data-xwe-song-swap-badge/);
 assert.match(meterAndParts,/data-xwe-song-undo/);
 assert.match(LAB_SRC,/const\s+__songPartsReorder\s*=/);
 assert.match(LAB_SRC,/const\s+__songPartsUndo\s*=/);
 assert.match(LAB_SRC,/onReorderParts:\s*__songPartsReorder\s*,\s*(?:on[A-Za-z]+:\s*__songParts[A-Za-z]+\s*,\s*)*onUndoReorder:\s*__songPartsUndo\s*,\s*canUndoReorder:\s*__songPartsCanUndo/);
 for(const cls of [
  'body.xwe-song-part-dragging',
  '.xwe-song-strip.is-part-dragging',
  '.xwe-song-strip.is-part-dragging .xwe-song-handle',
  '.xwe-song-part.is-draggable',
  '.xwe-song-part.is-drag-source',
  '.xwe-song-part.is-swap-target',
  '.xwe-song-part.is-insert-neighbor-left',
  '.xwe-song-part.is-insert-neighbor-right',
  '.xwe-song-swap-badge',
  '.xwe-song-insert-marker',
  '.xwe-song-drag-hud'
 ]){
  assert.ok(CSS_SRC.includes(cls),`CSS missing ${cls}`);
 }
});

for(const [op,bins] of [['duplicatePartPlan',7],['deletePartPlan',3]]){
 test(op+' preserves chroma and cents in a 400 ms tail',()=>{
  const parts=[{label:'A',startSec:0,endSec:2},{label:'B',startSec:2,endSec:4.4}];
  const tl={version:2,hopSec:1,v:Array(60).fill(0),cents:[0,0,0,0,17]};
  tl.v[48]=255;
  const {keyChroma:k}=E[op](parts,0,null,4.4,tl);
  assert.equal(k.v.length,12*bins);
  assert.equal(k.v[12*(bins-1)],255);
  assert.equal(k.cents[bins-1],17);
 });
}

test('rearrange samples inside the last partial bin',()=>{
 const parts=[{label:'A',startSec:0,endSec:1.95},{label:'B',startSec:1.95,endSec:4.4}];
 const tl={version:2,hopSec:1,v:Array(60).fill(0),cents:[0,17,-20,0,0]};
 assert.equal(E.rearrangePlan(parts,[1,0],null,4.4,tl).keyChroma.cents[4],17);
});
