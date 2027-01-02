/* HOLOMORPH-01 · sounds: factory sounds and the user's own ones.
   Data owner: localStorage "xensonar.holomorph.sounds.v1" (see __xenSoundStore). Values are stored by name, so a later
   version can add regulators without touching old sounds. */
/** Named values, complete and in the order of the table. */
function holoNamed(/** @type {any} */ input) {
  const list = holoParams(input), /** @type {Record<string, number>} */ out = {};
  for (const p of HOLO_PARAMS) if (p[8] !== 'hidden') out[p[1]] = +list[p[0]].toPrecision(6);
  return out;
}
const HOLO_FACTORY_SOUNDS = HOLO_FACTORY.map(([name, hint, params]) => ({ id: 'factory:' + name, name, hint, params: holoNamed(params) }));
const __holoLibrary = __xenSoundStore({
  storage: 'xensonar.holomorph.sounds.v1', format: 'xensonar.holomorph', label: 'Holomorph', prefix: 'holomorph:',
  factory: () => HOLO_FACTORY_SOUNDS, clean: holoNamed
});
__holoLibrary.subscribe((listed) => { __holoHost.refresh(); if (listed) __XenHolomorph.refresh(); });
