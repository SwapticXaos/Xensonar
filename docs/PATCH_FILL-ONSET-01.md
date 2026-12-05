# FILL-ONSET-01 — One-Shot Fills fire on the press

**Problem:** the Melodic and Drum Fills in the One-Shot rack felt slow and had a soft attack. A Fill is a rhythm event, so it has to start on the press, with no delay.

## Causes found

1. **Release instead of press.** The Fill button triggered on `onClick`, which fires when the mouse button is *released*. A normal press lasts about 80–150 ms, and that whole time was added before the sound.
2. **+4 ms scheduling offset.** `firePrepared` started each voice at `ctx.currentTime + 0.004`.
3. **Cold rack after library changes.** Changing material, drum or sample libraries deletes every prepared variant of that kind. This happens through:
   - `xensonar:material-updated` / `-registered` / `-deleted`;
   - `drum-config-*`;
   - `drum-pattern-playlist-updated`;
   - the starter materials' own registrations at startup.

   The Fill was only prepared again when the rack fingerprint changed, so the next press found no ready PCM and stayed silent ("Preparing … in background").
4. A tempo change also makes new variant keys (BPM is part of the key). The rack only prepared on assignment changes.

The rendered PCM itself was fine. Measured with the offline worker on a percussive test hit, the onset peak stays at full level (≈ 0.98) in both the direct and the granular path.

## Changes

- `src/myzel/01_effect_mapping.js`, the `__XenFillDock` button:
  - **`onPointerDown`** (left button, no Ctrl) triggers. `trigger()` calls `__XenOneShotAudio.trigger` synchronously, before any React state update. The status message follows afterwards.
  - `onClick` only fires for non-pointer activation (`event.detail === 0`, e.g. assistive tech), so a press never fires twice.
  - Right-click still opens the Fill settings.
  - `onPointerEnter` on the button and on the rack grid calls `prepare()` at the **current** live clock. A ready variant returns at once; a cold one renders before the hand reaches the button. This also covers tempo changes.
- `src/mix/03_quick_menu__before_eq-core.js`, in `__XenOneShotAudio`:
  - `firePrepared` starts at `ctx.currentTime`, with no added offset. Only the context's own output latency remains.
  - **`rewarmSoon()`:** after any invalidation of prepared variants, the assigned Fills of the active Session are rendered again right away. It is debounced by 60 ms, so a burst of events costs one pass.

Nothing was removed:
- the stale-sound guard in `trigger()`;
- the bar length;
- the PCM renderers;
- volume, pan and EQ;
- the 8-voice limit;
- the preview path.

## Test

`tests/e2e/fill_onset.cjs` runs in the real app with Live Room Power on and a starter material assigned as a Fill. It checks:
- Hovering prepares the Fill.
- The sound starts on mouse **down**, before release.
- Release does not fire a second time.
- `start − ctx.currentTime == 0`.
- Right-click opens the settings and makes no sound.
- A non-pointer click triggers exactly once.
- After `xensonar:material-updated`, the variant is dropped and becomes ready again without a hover.
