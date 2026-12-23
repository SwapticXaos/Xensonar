"""Require a 440 Hz tone at the host sink, independently of the app report."""
import array
import math
import sys
from pathlib import Path

sample_rate = 48_000
frames = sample_rate // 10
pcm = array.array("h")
raw = Path(sys.argv[1]).read_bytes()
pcm.frombytes(raw[:len(raw) // 2 * 2])
if sys.byteorder != "little":
    pcm.byteswap()

cosine = [math.cos(2 * math.pi * 440 * i / sample_rate) for i in range(frames)]
sine = [math.sin(2 * math.pi * 440 * i / sample_rate) for i in range(frames)]
peak = 0.0
for channel in (0, 1):
    samples = pcm[channel::2]
    for start in range(0, len(samples) - frames + 1, frames):
        block = samples[start:start + frames]
        real = sum(x * y for x, y in zip(block, cosine))
        imaginary = sum(x * y for x, y in zip(block, sine))
        peak = max(peak, 2 * math.hypot(real, imaginary) / (32_768 * frames))
print(f"440 Hz amplitude measured at host sink: {peak:.4f}")
if peak < 0.01:
    sys.exit("Host sink did not receive the expected Snap playback tone")
