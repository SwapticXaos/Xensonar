# KEY-ATTACK-01 — the first hit of a key is no longer lost when the page is briefly busy (+ TOUCH-01)

## Finding (measured, Chromium, real app, default Live Room sound)
- Every Live Room key or Wave Starter request goes through the direct-input gate (`DW`, `src/audio/03_recorder.js`).
- That gate dropped any request older than 20 ms, counted from the key event's own timestamp.
- The Nodal surface (`src/nodal/12_surface_runtime.js`) dropped a request older than 24 ms. It also pushed a first hit that was only slightly late to the **next Hold step**, about 1/24 bar later.
- A single heavy frame or a GC pause is enough to exceed that. Without Hold the note was lost. With Hold the key came in one or two steps late, about 100–190 ms.

Simulated main-thread load, first sound after the key event (10 keys each):

| load per frame | before | after |
|---|---|---|
| 0 ms | 8 on time, 2 at ~100 ms | all 7–14 ms |
| 25 ms | 7 on time, 3 at 100–193 ms | all 8–11 ms |
| 40 ms | 2 on time, 8 at 100–196 ms | all 8–11 ms |

## Change
- The **first hit** of a key or Wave Starter is dropped only after a real freeze, over 250 ms.
- A first hit that is only slightly late (up to half a step, at most 60 ms) plays at once instead of on the next Hold step.
- **Later Hold pulses keep the old bounds** (20 / 24 ms and next-step snapping). For them a late step sounds worse than a missing one.
- No new audio nodes, no extra work per note. Only the start time and the drop decision change.

## Checked (targeted, by blast radius)
- The load simulation above.
- Passing: `thunder_one_clock`, `hwkeyboard_touch`, `nodal_hold_stale_clock`.
- `live_tempo_hold` (a measurement test) fails 2 of 3 runs on this machine both with and without the change. The doubled steps (6–9) and the deviations are in the same range, so the failures are machine noise, not this change.

## Psy Lab (examined, nothing to fix)
- Key to note message takes 0–3 ms. The engine starts within one audio block, also under load.
- Audible delay comes from each preset's own attack. Example, time to −6 dB of the peak:

| preset | time |
|---|---|
| Glass Kalimba / Acid Zap | 0 ms |
| Liquid Bell | 14 ms |
| Breath Flute | 90 ms |
| Velvet Choir | 310 ms |
| Nebula Cloud | 835 ms |

## TOUCH-01: hardware-keyboard touch (MIDI only; computer keys unchanged)
- The velocity curve now runs in decibels. Half force sounds about half as loud: −8 dB instead of −5 dB at the default setting. Softest and loudest are unchanged.
- The touch also sets brightness through the cutoff factor of the voice's existing tone filter, so it adds no audio node.
- A new "Brightness" slider in the hardware keyboard dialog controls it. 0 = off; the default 50 % gives 0.64× to 1.12× cutoff, neutral at 80 % force.
