# SEND-MT-01 — Send menu: global Mask | Full Track scope

- The bottom "Send Full Track to Multitrack" button is removed. Its CSS gave it a doubled icon.
- The Send popover has a **Mask | Full Track** toggle. Mask is the default. The toggle applies to every target: Stable Loop, Pink Track, Root Follow, Multitrack, Save as Sample, Donor Library and Carrier.
- With Full Track, the meter keeps the mask's tempo, because bars are scaled fractionally. For example, 6.56 bars at 13.1 s gives 120 BPM. Guide markers are dropped.
- Length gates are now checked against the chosen scope:
  - Save as Sample ≤ 5 s.
  - Donor Library ≤ 8 s.
  - Pink Track ≤ 64 bars, the Melodic Loop limit `__xenMaxPatternBars`.
  - Stable Loop, Root Follow, Carrier and Multitrack have no limit.
