/**
 * Material Forge (`js-019-xen-room-lab`) — Lazy Chunk Imports
 *
 * Pulls shared symbols from the lazily loaded `forge-engines` and
 * `forge-hearing-ui` chunks into the room-level scope before `lab.js` mounts.
 *
 * NOTE: This file executes outside `lab.js`'s main IIFE. Do not reference
 * identifiers declared inside `lab.js`'s IIFE here (verified by
 * `tests/room_scope_integrity.test.cjs`).
 */

// Offline DSP engines & Dual Donor persistence keys
const {
  __forgeGestaltToolsFactory,
  __F35634Key,
  __F35634LegacyKey,
} = __xenLoadChunk('forge-engines');

// Hearing UI components, donor routing, paired transfer methods & PCM measurement
const /** @type {import('../ts/forge/materialIntake').HearingUiChunk} */ {
  KK, $je, $K, Xk, Yk, C6e, xi, Id, ZK,
  __ForgeDonorRoutingF317,
  n$, Q6e, U6e, H_, J6e, Z6e, cGe, dGe, qE, q_, mGe, bx, vGe, AGe,
  tP, l$, c$, BGe, DGe, gA, qGe, J_, Z_, u$, d$, uS, WHe,
  __f35645PairedMethods,
  eVe, rVe, aVe, oVe, iVe, sVe, lVe, uVe, nP, KE, fy, hWe,
  observeForgePreviewPCM,
  forgePCMMeasurementWorker,
} = __xenLoadChunk('forge-hearing-ui');
