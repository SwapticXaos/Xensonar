# Hot / Cold Performance Contract: XenSonar Is an Instrument

Parts of XenSonar look like a desktop studio app (buttons, lists, sessions, archives), but during live performance it must behave like a **real-time game engine**: immediate, lean, and pre-scheduled.

The single most common cause of audio glitches is **Hot/Cold confusion** — letting administrative work (saving, validating, measuring, React re-rendering) creep into the live playback path, or allowing cold studio modules (Material Forge, archives, diagnostics) to stay active in the background while the Live Room is playing.

Every change should first be assigned to one of the four zones below.

---

## The Four Performance Zones

| Zone | Scope | Strict Rule |
| --- | --- | --- |
| **HOT · Audio Thread** | `AudioWorklet.process()`, Web Audio node graph, `AudioParam` automation | **Zero allocations and zero per-block messages.** Smooth parameter changes (`setTargetAtTime` / ramps); briefly duck large jumps instead of sweeping loudly. Create nodes lazily and connect muted; tear down zero-effect chains (mix = 0). |
| **HOT · Control** (Main thread, time-critical) | Drum / Bass / Myzel schedulers (25 ms tick, ≥ 0.32 s lookahead), note/hit triggers, slider → `AudioParam` | Work per tick must stay strictly proportional to events inside the lookahead window. **No React renders, no `localStorage`, no JSON serialization, no validation, no diagnostics beyond a counter.** Precompute derived values and invalidate only when their owner mutates. |
| **WARM · Main Room UI** | React UI updates, labels, canvas visuals | Controls write directly to audio first (≤ 1× per frame); React state and persistence commit only once the gesture settles. Visuals may drop frames; **audio must never drop frames**. |
| **COLD · Studio & Offline** | Material Forge (SpectralForge, Donor Workshop, Rich Transfer, Dual Donor), Package Station, Sessions/Archive, Wave Editor offline DSP, Export, Diagnostics | **Must sleep completely while Live Room is playing**: zero leaked timers, listeners, `requestAnimationFrame` loops, or live audio nodes. Load large buffers/chunks lazily on demand and run heavy synthesis in Web Workers or idle time. |

---

## Engineering Rules

1. **Zone first.** Identify the zone(s) touched before coding. For **HOT** paths, explicitly verify what runs per event, per tick, and per audio block.
2. **Measure, then remove.** Profiling instrumentation belongs in test/probe builds, not production delivery. Production builds carry at most opt-in, default-off diagnostics.
3. **One owner per value.** Never recompute the same derived quantity in multiple layers; cache at the owner and invalidate on mutation.
4. **Never optimize against musical freedom.** Never silently cap polyphony, length, resolution, or microtonal tuning, and never silently quantize. Make real technical limits explicit (e.g., 3.9 s echo clamp).
5. **Respect proven paths.** Only modify battle-tested live paths for a reproduced bug or explicit requirement. Wire new features cleanly into their proper zone from day one.
6. **Cold until played.** New studio features load and compute only on first interaction. Keep large subsystems inside the lazy payload architecture (`application/x-xensonar-room` / `-function`).
7. **Defaults visible, never mandatory.** 4/4, 12-EDO, and straight note values are fast starting points — ratios, free values, and microtonal fine-tuning must always stay manually reachable.
8. **Feel like an instrument.** Short paths, keyboard shortcuts, Undo support, no dead-end click mazes, and no forced hand-holding.
9. **Be honest about browser/audio limits.** Headless browser checks verify DOM, layout, JS exceptions, and DSP math, while real-time audio feel and hardware latency still require listening on actual audio hardware.

---

## Historical Context & Measured Baselines

- **Original source tree & reproducible build:** `src/` + `source-manifest.json` + `tools/build.cjs` produce a deterministic `index.html`. Live Room startup opens no WebSocket unless `?xnc…` parameters are passed, performs zero storage writes during playback, and produces zero long tasks.
- **Drum scheduler baseline:** ~0.2% CPU in Live Room (16 ticks/bar, sample-accurate bar-ratio scheduling).
- **Primary main-thread consumer in Live Room:** Canvas visuals — prioritize lossless caching (gradients, offscreen canvases, text metrics) with before/after measurements.
- **Observer & lifecycle discipline:** Keep `ResizeObserver`, `MutationObserver`, and `requestAnimationFrame` strictly scoped to mounted/visible surfaces, and always guard `.observe(target)` with `target instanceof Element`.
