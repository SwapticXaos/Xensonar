# ROOM-BOOT-01 + ROOM-AWAY-01 — remembered room and the Song session

Since the AI Studio update (acc4842) the app reopens the last room after a reload. The Song
session (drum beat, tempo, sources) is restored by the Live Room, so a reload in the Material
Forge left the shared drum machine (Melodic Loop) on the default beat until the Live Room was
opened. Saved data was not lost, but what you heard and edited there was the wrong beat.

- ROOM-BOOT-01 (`src/rhythm/02_bass_and_rack.js`): boot in the Live Room, and as soon as the
  session is restored (`__XenMainRoomSessionBridge.bootDone()`, a few frames, <1 s; fallback 5 s)
  hop to the remembered room. A room chosen by hand in that moment wins.
- ROOM-AWAY-01 (`src/sessions/v2-session-store.js`, older bug): every Working Session write
  failed while the Live Room was closed ("Song mixer is not ready to capture"), so drum edits in the
  Melodic Loop were lost on reload/close unless the Live Room was opened again first. While it is
  closed, the Live Room's own part (room settings, song mix) is taken from the last Working
  Session (it cannot change while closed); drums, takes etc. are captured fresh.

Test: `tests/e2e/room_boot_away.cjs`; long_bars_play_save is green again.
Also: the Melodic Loop e2e tests picked `canvas.last()`, which is now the overview's new canvas;
they address the note grid directly (7 tests green again).

## Follow-up: remaining long-standing reds (CI-GREEN-02)
- MT-PLAYHEAD-02 (`src/post-oct/032-xen-room-multitrack.js`): the AI Studio perf pass measures the
  playhead height only when the track count changes; lanes that change height (automation, zoom)
  left the line short. It is now also re-measured every 30 frames.
- Tests followed the AI Studio changes (no behaviour change): Multitrack playhead moves via
  `transform` (mt_end_and_navseek, multitrack_playhead_navseek); the meta drag ghost is English
  ("COPY", meta_copy_root_follow); the grid layer caches its static lines offscreen, so the
  edgeLines check compares real pixels (room5_grid_layer_equivalence); forge_playhead_smoothness
  waits for the header instead of a fixed 1.8 s (red on the slower CI machine).
