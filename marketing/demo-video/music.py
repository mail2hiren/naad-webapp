"""A calm, hopeful music bed for the demo video, synthesised here (no licence
questions): warm pad chords with a soft plucked arpeggio. Writes
build/audio/music.wav. Run with the Kokoro env:  <venv>/bin/python music.py [seconds]"""
import os, sys
import numpy as np
import soundfile as sf

SR = 48000
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 420.0
BPM = 76.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

# D major, I - vi - IV - V(sus), two bars each.
CHORDS = [
    [50, 57, 62, 66, 69, 76],   # Dmaj9-ish (D A D F# A E)
    [47, 54, 62, 66, 69, 74],   # Bm7
    [43, 55, 62, 66, 71, 74],   # Gmaj7
    [45, 52, 61, 64, 69, 71],   # A6sus
]
n = int(DUR * SR)
t = np.arange(n) / SR
L = np.zeros(n); R = np.zeros(n)

def env(length, a, r):
    e = np.ones(length)
    ai, ri = int(a * SR), int(r * SR)
    e[:ai] = np.linspace(0, 1, ai) ** 2
    e[-ri:] *= np.linspace(1, 0, ri) ** 2
    return e

seg = 2 * BAR
k = 0
start = 0.0
while start < DUR:
    chord = CHORDS[k % len(CHORDS)]
    a = int(start * SR); b = min(n, int((start + seg + 2.5) * SR))
    tt = np.arange(b - a) / SR
    e = env(b - a, 2.2, 2.6)
    for m in chord:
        f = hz(m)
        for side, det in ((L, -0.12), (R, 0.12)):
            w = (np.sin(2 * np.pi * (f + det) * tt) + 0.32 * np.sin(2 * np.pi * 2 * (f + det) * tt + 0.3)
                 + 0.12 * np.sin(2 * np.pi * 3 * (f - det) * tt))
            side[a:b] += w * e * (0.55 if m < 52 else 0.32)
    # Arpeggio: upper chord tones, eighth notes, soft bell.
    tones = [x + 12 for x in chord[2:]]
    for i in range(int(seg / (BEAT / 2))):
        if rng.random() < 0.28:
            continue
        s0 = start + i * BEAT / 2
        if s0 >= DUR: break
        m = tones[(i * 3 + k) % len(tones)]
        a2 = int(s0 * SR); b2 = min(n, a2 + int(1.6 * SR))
        t2 = np.arange(b2 - a2) / SR
        bell = (np.sin(2 * np.pi * hz(m) * t2) + 0.25 * np.sin(2 * np.pi * 2 * hz(m) * t2)) * np.exp(-t2 * 3.2) * 0.22
        pan = 0.5 + 0.35 * np.sin(i * 0.9)
        L[a2:b2] += bell * (1 - pan); R[a2:b2] += bell * pan
    start += seg; k += 1

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); acc = 0.0
    # vectorised one-pole via lfilter-free recursion in chunks
    from itertools import accumulate  # noqa: F401 (keeps numpy-only)
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y

try:
    from scipy.signal import lfilter  # optional, faster
    def lp(x, fc):
        a = np.exp(-2 * np.pi * fc / SR); return lfilter([1 - a], [1, -a], x)
except Exception:
    lp = lowpass

L, R = lp(L, 2600), lp(R, 2600)
# A little space: two short delays.
for d, g in ((0.11, 0.18), (0.23, 0.10)):
    s = int(d * SR)
    L[s:] += g * R[:-s]; R[s:] += g * L[:-s]
st = np.stack([L, R], axis=1)
st *= 10 ** (-18 / 20) / (np.sqrt(np.mean(st ** 2)) + 1e-9)
fade = int(2.0 * SR); st[:fade] *= np.linspace(0, 1, fade)[:, None]
st = np.clip(st, -0.98, 0.98)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build", "audio", "music.wav")
sf.write(out, st.astype(np.float32), SR)
print(out, f"{DUR:.0f}s")
