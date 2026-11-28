#!/usr/bin/env python3
"""Mixagem travada:  python mix.py voice.mp3 trilha.wav saida.wav <duracao_total_s> [bed=0.25]
- A voz não é alterada (só recebe silêncio no fim até a duração total).
- Trilha com RMS (com gate) = bed x RMS da voz (0.25 = -12 dB).
  Fade-in de 0.3 s, fade-out nos últimos 1.2 s.
- Um ganho linear único leva a mixagem a -14 LUFS e um limitador segura picos em -1 dBTP."""
import subprocess, sys, wave
import sys as _s; _s.stdout.reconfigure(encoding="utf-8", errors="replace")
import numpy as np

SR = 48000
def load(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)

def gated_rms(x, win=0.05, gate_db=-40):
    n = int(win * SR); m = len(x) // n
    r = np.sqrt(np.mean(x[: m * n].reshape(m, n) ** 2, axis=1) + 1e-20)
    keep = r > r.max() * 10 ** (gate_db / 20)
    return float(np.sqrt(np.mean(r[keep] ** 2)))

voice, music = load(sys.argv[1]), load(sys.argv[2])
out, total = sys.argv[3], float(sys.argv[4])
bed = float(sys.argv[5]) if len(sys.argv) > 5 else 0.25
N = int(total * SR)
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]
if len(music) < N:  # repete a trilha se for curta
    music = np.tile(music, N // max(len(music), 1) + 1)
music = music[:N].copy()
fi, fo = int(0.3 * SR), int(1.2 * SR)
music[:fi] *= np.linspace(0, 1, fi); music[-fo:] *= np.linspace(1, 0, fo) ** 2
vr = gated_rms(voice)
music *= bed * vr / gated_rms(music)
mix = voice + music
db = lambda a: 20 * np.log10(max(a, 1e-12))
print(f"voz {db(vr):.1f} dBFS · trilha {db(gated_rms(music)) - db(vr):+.1f} dB em relação à voz")
pk = np.abs(mix).max()
if pk > 0.99: mix *= 0.99 / pk
tmp = out + ".raw.wav"
with wave.open(tmp, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
err = subprocess.run(["ffmpeg", "-i", tmp, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
I = float([l for l in err.splitlines() if l.strip().startswith("I:")][-1].split()[1])
g = -14 - I
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", f"volume={g:.2f}dB,alimiter=limit=0.891:attack=5:release=50:level=disabled",
                "-ar", "48000", "-ac", "2", out], check=True)
import os; os.remove(tmp)
print(f"{out}: {I:.1f} LUFS -> -14 LUFS ({g:+.1f} dB)")
