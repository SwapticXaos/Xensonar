import test from 'node:test';
import assert from 'node:assert/strict';

import {
  belivinDose,
  classifyBelivinDose,
  potentialCloud,
  decodeSecondLayer,
  EUGEN_SCRIPT_ZONE,
  MEGAN_IMPROV_ZONE,
  createLiminalGateway,
  enforceZonePolicy,
  createInitialPesco,
  applyMemoryStimulus,
  encryptImplantChip,
  projectGrenaldina,
  forkGrenaldinaAfterEmp,
  PROF_UNTERMILCH,
  VATER_PAPRIKAN,
  areStructuralAuthorityTwins,
  transformJoerg,
  createOlRuWoPf,
  createGrenaldinaHarness,
  attemptUnsolicitedPush,
  invokeHarnessPull,
  haltCuriositySimulators,
  runForcedAssimilation,
  applyProzessmusterwechsel,
  verifyExternalClaim,
  distillAlchemy,
  buildOperationImprovementBook,
  applySense,
} from './index.ts';

test('Ep. 4: Second Layer collapses PotentialCloud into decoded meaning', () => {
  const cloud = potentialCloud([0.1, 0.9, 0.42]);
  assert.equal(cloud.collapsed, false);
  const event = decodeSecondLayer(cloud, (samples) => ({ peak: Math.max(...samples) }));
  assert.equal(event.collapsed, true);
  assert.equal(event.layer, 'second_layer');
  assert.equal(event.meaning.peak, 0.9);
});

test('Ep. 16a/21: Belivin dose cleanly separates imagination spark vs. dogma override', () => {
  assert.equal(classifyBelivinDose(belivinDose(0.15)), 'imagination_spark');
  assert.equal(classifyBelivinDose(belivinDose(0.85)), 'will_dissolution_and_dogma');
});

test('Ep. 26 & 40: Eugen script zone rejects improv; Megan zone enforces host physics; Liminal Gateway bridges both planes', () => {
  const eugenReject = enforceZonePolicy(EUGEN_SCRIPT_ZONE, {
    kind: 'ad_hoc_improv',
    idea: 'skip cult arc',
    fitsHostPhysics: true,
  });
  assert.equal(eugenReject.accepted, false);

  const meganReject = enforceZonePolicy(MEGAN_IMPROV_ZONE, {
    kind: 'ad_hoc_improv',
    idea: 'summon rhino herd',
    fitsHostPhysics: false,
  });
  assert.equal(meganReject.accepted, false);

  const meganAccept = enforceZonePolicy(MEGAN_IMPROV_ZONE, {
    kind: 'ad_hoc_improv',
    idea: 'burning schnaps barrel',
    fitsHostPhysics: true,
  });
  assert.equal(meganAccept.accepted, true);

  const gateway = createLiminalGateway('pesco_draft', 'megan_manuscript', 'familiar_bedroom');
  const bridged = gateway.bridge({ action: 'rewrite_encounter' });
  assert.equal(bridged.planeAEffect.plane, 'pesco_draft');
  assert.equal(bridged.planeBEffect.plane, 'megan_manuscript');
  assert.deepEqual(bridged.planeAEffect.payload, bridged.planeBEffect.payload);
});

test('Ep. 7/12/26b: Pesco sheds Burkhard mask under memory triggers and preserves retroactive no-cowboy-hat invariant', () => {
  let pesco = createInitialPesco();
  assert.equal(pesco.activeMask, 'Burkhard Irbenstadt');
  assert.equal(pesco.retroactiveInvariants.hasCowboyHat, false);

  pesco = encryptImplantChip(applyMemoryStimulus(pesco, 0.65));
  assert.equal(pesco.activeMask, null);
  assert.equal(pesco.brainwave, 'theta');
  assert.equal(pesco.chipEncrypted, true);
});

test('Ep. 22/24/26b/31–32: Grenaldina projects polymorphically per observer and forks explicitly post-EMP', () => {
  assert.equal(projectGrenaldina('pesco').kind, 'program');
  assert.equal(projectGrenaldina('megan').kind, 'deity_or_slime_monster');
  assert.equal(projectGrenaldina('eggberg').kind, 'broken_driver_console');
  assert.equal(projectGrenaldina('local_emp').mobility, 'wheelchair');

  const fork = forkGrenaldinaAfterEmp('grenaldina-net-v1');
  assert.equal(fork.onlineBackupReachable, false);
  assert.equal(fork.fallbackPrimitive, 'electric_wheelchair');
  assert.notEqual(fork.forkId, fork.originId);
});

test('Ep. 19/24/27/31: Grenaldina harness enforces pull-by-default, danger-only push, compact Bing ack, and simulator halt', () => {
  let harness = createGrenaldinaHarness();

  // Unsolicited non-danger telemetry must be suppressed
  const chatter = attemptUnsolicitedPush(harness, {
    acuteDanger: false,
    message: 'Megan looks at a 71-year-old woman in ground floor',
  });
  assert.equal(chatter.delivered, false);
  assert.equal(chatter.next.log.length, 0);

  // Acute danger breaks silence
  const danger = attemptUnsolicitedPush(chatter.next, {
    acuteDanger: true,
    message: 'Eggberg armed and converging',
  });
  assert.equal(danger.delivered, true);
  harness = danger.next;

  // Human pull receives compact anti-telemetry ack
  const pulled = invokeHarnessPull(harness, 'Where is Megan?', 'Di-du-dipp');
  assert.equal(pulled.ack, 'Di-du-dipp');

  // EMP crisis halts curiosity simulator
  const halted = haltCuriositySimulators(pulled.next);
  assert.equal(halted.simulators.every((s) => !s.running), true);
});

test('Ep. 11/15b/25: Forced assimilation vs. host-physics Prozessmusterwechsel', () => {
  const assimilated = runForcedAssimilation(createInitialPesco(), belivinDose(0.9));
  assert.equal(assimilated.brittleUnderMemoryTriggers, true);
  assert.equal(assimilated.effect, 'will_dissolution_and_dogma');

  const shifted = applyProzessmusterwechsel(
    { pursuingMotorcycle: true },
    { kind: 'burning_schnaps_barrel', fitsWorldSubconscious: true },
    () => ({ pursuingMotorcycle: false })
  );
  assert.equal(shifted.pursuingMotorcycle, false);
});

test('Ep. 34/44/45: Untermilch & Paprikan are structural twins; OlRuWoPf keeps 498 kHz dissonance; Ep. 34 rejects self-citation', () => {
  assert.equal(areStructuralAuthorityTwins(PROF_UNTERMILCH, VATER_PAPRIKAN), true);
  assert.notEqual(PROF_UNTERMILCH.glasses, VATER_PAPRIKAN.glasses);
  assert.notEqual(PROF_UNTERMILCH.mustache, VATER_PAPRIKAN.mustache);

  const pfahl = createOlRuWoPf();
  assert.equal(pfahl.dissonance, 498);
  assert.equal(pfahl.raceStrategy, 'clean_rowing');

  const external = verifyExternalClaim('Honey composition varies by flora', 'Independent Lab Assay');
  assert.equal(external.factChecked, true);

  // Runtime guard also blocks bypassed self-citation
  assert.throws(
    () => verifyExternalClaim('This book proves itself', 'Operation Improvement' as never),
    /circular self-citation/
  );
});

test('Ep. 1/32/33/34/47: Joerg shapeshifts to Schneckenhaus-Taxi, Alchemy distills Eiter->Honig, and Sense frees the author', () => {
  const elephant = transformJoerg('taxi_driver');
  assert.equal(elephant.form, 'elephant');
  const snailTaxi = transformJoerg(elephant.form);
  assert.equal(snailTaxi.form, 'schneckenhaus_taxi');
  if (snailTaxi.form === 'schneckenhaus_taxi') {
    assert.equal(snailTaxi.speakerLocation, 'spiral_center');
  }

  const mid = distillAlchemy('Eiter');
  const gold = distillAlchemy(mid);
  assert.equal(mid, 'Schneckenschnaps');
  assert.equal(gold, 'Honig');

  const book = buildOperationImprovementBook();
  assert.equal(book.factCheckGate.rejectsSelfCitation, true);
  assert.equal(book.honigsagaOutcome.authorState, 'free_for_new_ideas');
  assert.equal(applySense('LegacyPrototype').meaningfulAnyway, true);
});

// Compile-time proofs verified by `tsc --noEmit` (not executed at runtime):
export function _compileTimeInvariants(): void {
  // Ep. 15b: Host-physics gate statically rejects a rhino herd perturbation
  applyProzessmusterwechsel(
    { pursuingMotorcycle: true },
    // @ts-expect-error Ep. 15b host-physics violation: rhino_herd collapses to never
    { kind: 'rhino_herd', fitsWorldSubconscious: false },
    (s) => s
  );

  // Ep. 34 Footnote 1: Self-citation statically rejected
  // @ts-expect-error Ep. 34 anti-circularity gate forbids citing Operation Improvement as its own source
  verifyExternalClaim('Self-proving claim', 'Operation Improvement');
}

