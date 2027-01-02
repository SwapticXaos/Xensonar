/* One master bypass for the live tuning/impulse grid. The historical stored
   key is retained so existing sessions and the RFL switch share one owner. */
/** @type {readonly any[]} */
const __xenEmptyGrid = Object.freeze([]);
const __xenMutedGridViews = new WeakMap();
const __xenMutedGridProperties = Object.fromEntries(Object.entries({
  gridOn:false,lockCursorToGrid:false,quantizeOn:false,gridTuning:'12edo',gridMode:'chromatic',
  manualGridMutedSteps:__xenEmptyGrid,manualGridStepOffsets:__xenEmptyGrid
}).map(([key,value])=>[key,{value,enumerable:true}]));
function __xenGridMuted(/** @type {Xen.LiveParams} */ params) {
  return params?.rootFollowImpulsRasterMuted === true;
}
/* PSY-SNAP-02: the lead voice (mouse, Wave Starter, Psy Lab note, arrows) has three levels: Scale (Snap on = open Grid tones, the muted
   steps of the scale are skipped), Grid (cursorSnapAll: Snap on, EVERY Grid line incl. muted ones) and Free (Snap off). The Keyboard stays on the
   open tones. Data owner: lockCursorToGrid (unchanged) + the optional boolean cursorSnapAll; old data without it = Scale. */
function __xenSnapMutedSteps(/** @type {Xen.LiveParams} */ params) {
  return params?.cursorSnapAll === true ? __xenEmptyGrid : (params?.manualGridMutedSteps ?? __xenEmptyGrid);
}
function __xenCursorSnapMode(/** @type {Xen.LiveParams} */ params) {
  return params?.lockCursorToGrid !== true ? 'free' : params.cursorSnapAll === true ? 'grid' : 'scale';
}
function __xenRightClickGridRootMode(/** @type {Xen.LiveParams} */ params) {
  const mode = params?.rightClickGridRootMode;
  return mode === 'all' || mode === 'free' ? mode : 'active';
}
function __xenRightClickSnapParams(/** @type {Xen.LiveParams} */ params) {
  const mode = __xenRightClickGridRootMode(params);
  if (mode === 'free') return { ...params, lockCursorToGrid: false, cursorSnapAll: false };
  if (mode === 'all') return { ...params, lockCursorToGrid: true, cursorSnapAll: true };
  return { ...params, lockCursorToGrid: true, cursorSnapAll: false };
}
function __xenLiveGridParams(/** @type {Xen.LiveParams} */ params) {
  if (!__xenGridMuted(params)) return params;
  let view = __xenMutedGridViews.get(params);
  if (!view) {
    // Read-only live view, never a persistence/export object. Inheritance keeps
    // continuously updated volumes/root values current without cloning every
    // audio/animation tick. The authored parameter object remains untouched.
    view = Object.freeze(Object.create(params,__xenMutedGridProperties));
    __xenMutedGridViews.set(params, view);
  }
  return view;
}
