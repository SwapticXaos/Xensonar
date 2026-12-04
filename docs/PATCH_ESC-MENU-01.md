# ESC-MENU-01 — Escape closes an open meter menu without stopping the editor

In the Wave Editor, Escape with the Taktometer/meter menu open stopped playback
and left the menu open. The editor key handler now ignores Escape while a
`[data-xwe-meter-menu]` is open (outside the dialog/paint UI), so the menu's own handler
closes it.

Tests brought in line with the AI Studio UI redesign (no code change needed):
- wave_loop_button / wave_loop_live / wave_playhead_clock / wave_taktometer_seek:
  merged Play/Loop transport button (right-click toggles mode).
- mtw01_delivery: export select is now "Export Format" (WAV + FLAC).
- wave_spectral_donor_follow: capture uses the Box shape of DNA Extract, then
  switches back to the DNA brush to reach its modes.
