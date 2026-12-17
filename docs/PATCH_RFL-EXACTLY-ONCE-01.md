# RFL-EXACTLY-ONCE-01

Baseline b1002b67d63a40e25518f2f5d97e9f2c4946a443. Jye formerly admitted point events in [start-0.5ms,end+0.5ms), so adjacent windows share 1ms. Change only discrete note ownership to [start,end); elastic segments continue to use their existing overlap/clipping branch. No changes to native timeShift, clock, lookahead, tempo map, sound generation or live handoff.

Evidence: candidate factory run 49604052143 observed 86 duplicated score positions across 2610 expected positions (43 native, 13 desktop WebAudio, 30 Chromium), with no missing notes. This patch targets adjacent-window duplication, not arbitrary reentrant scheduling or a changed tempo-map epoch. Tests exercise actual Jye and routing functions, established tempo glide mapping, loop repeats, independent transport anchors, simultaneous notes, elastic segments, source and delivery bundle. Runtime acceptance: repeat established factory probe, require zero duplicates and no missing interior score occurrences under quiet and induced 25/50ms load. Do not mix separate native voice-coherence issue with this change.

Synchronous preflight used actual source with minimal test adapter: old 1/6, new 6/6. CI must run real node:test and verify the deterministic regenerated bundle matches byte-for-byte. The temporary rebuild workflow writes only this fix branch and removes itself after a successful build.
