# Spectral Forge rendering on Linux

Run the same XenSonar binary in both rendering modes from a terminal on the Linux desktop. Keep the XenSonar window visible and use the same display and scaling for the entire run. Close other XenSonar instances and finish builds before starting.

```sh
node native/desktop/tests/forge_paint_bench.cjs /absolute/path/to/XenSonar 3 both
```

Each round starts the app once per WebKit policy and reverses the order on alternating rounds. Each launch uses temporary application data. The runner checks the policy in the shell log and requires an accessible DRM render node for GPU mode. The reported policy is WebKit's requested mode. Consult the graphics driver or compositor tools to confirm hardware rendering if that distinction matters for the measurement. Run with `cpu` on a machine without a render node. An Xvfb CPU run is useful as a diagnostic and reflects its virtual display.

The runner emits JSON Lines to standard output. Saved runs can be compared when the viewport, canvas size and scale match. The probe exercises the same pointer path with and without a brush stroke, and verifies Undo and Redo.

| Field | Measurement |
|---|---|
| `idle`, `idleAfterStroke` | Animation frame pacing on the same canvas before and after the stroke |
| `hover`, `stroke` | Four synthetic moves per frame, first with no button and then with the brush down |
| `dispatchMs` | Synchronous processing of the four events |
| `waitToRafMs` | Time from returning from dispatch to the next animation frame callback |
| `timerMs` | Observed intervals for a 50 ms JavaScript timer |

Use the median and p95 from successive runs to assess changes. These timings describe processing and scheduling within the application. Measuring physical mouse-to-display latency requires external input and display instrumentation.
