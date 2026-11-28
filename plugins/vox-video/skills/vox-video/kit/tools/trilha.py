#!/usr/bin/env python3
"""Trilha de fundo sintetizada (grátis, sem créditos): python trilha.py saida.wav <duracao_s> [seed]
Clima de documentário curioso, como na referência: cordas suaves (pad), harpa/pizzicato em arpejo e
um pulso grave discreto. Lá menor, 88 BPM. Termina num acorde que se resolve no fim da cauda.
Para trilha melhor, use uma de banco gratuito (YouTube Audio Library, Pixabay Music) com --music no finalizar.py."""
import sys, wave
import sys as _s; _s.stdout.reconfigure(encoding="utf-8", errors="replace")
import numpy as np

SR = 48000
out, D = sys.argv[1], float(sys.argv[2])
rng = np.random.default_rng(int(sys.argv[3]) if len(sys.argv) > 3 else 3)
N = int(D * SR); t = np.arange(N) / SR
midi = lambda m: 440 * 2 ** ((m - 69) / 12)

def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))

BPM = 88; beat = 60 / BPM; bar = 4 * beat
prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
nbars = int(np.ceil(D / bar)) + 1

# pad de cordas: dente-de-serra desafinado, filtrado, ataque lento
pad = np.zeros(N)
for b in range(nbars):
    ch = prog[b % 4]; a0 = int(b * bar * SR); n = int(bar * 1.15 * SR)
    if a0 >= N: break
    n = min(n, N - a0); tt = np.arange(n) / SR
    env = np.minimum(1, tt / 0.9) * np.minimum(1, (bar * 1.15 - tt) / 0.5).clip(0)
    s = np.zeros(n)
    for m in ch + [ch[0] - 12]:
        for det in (-0.12, 0.0, 0.13):
            ph = 2 * np.pi * midi(m + det) * tt + rng.uniform(0, 6.28)
            s += 2 / np.pi * np.arctan(np.tan(ph / 2)) * 0.25  # serra suave
    pad[a0:a0 + n] += s * env
pad = lowpass(pad, 1100) * 0.18

# arpejo de harpa: oitavas, decaimento rápido
harp = np.zeros(N)
pattern = [0, 1, 2, 1, 0, 2, 1, 2]
for b in range(nbars):
    ch = prog[b % 4]
    for i, p in enumerate(pattern):
        t0 = b * bar + i * beat / 2
        if t0 >= D - 1.6: break
        f = midi(ch[p] + 12); n = int(1.2 * SR); a0 = int(t0 * SR); n = min(n, N - a0)
        tt = np.arange(n) / SR
        s = sum(np.sin(2 * np.pi * f * k * tt) / k ** 1.6 for k in (1, 2, 3, 4)) * np.exp(-tt * 4.5) * np.minimum(1, tt / 0.004)
        harp[a0:a0 + n] += s * (0.9 if i % 2 == 0 else 0.6)
harp *= 0.10

# pulso grave nas cabeças de compasso
low = np.zeros(N)
for b in range(nbars):
    t0 = b * bar
    if t0 >= D - 1.6: break
    f = midi(prog[b % 4][0] - 24); n = int(bar * SR); a0 = int(t0 * SR); n = min(n, N - a0); tt = np.arange(n) / SR
    low[a0:a0 + n] += np.sin(2 * np.pi * f * tt) * np.exp(-tt * 1.8) * np.minimum(1, tt / 0.01)
low *= 0.22

# acorde final resolvido nos últimos 1.6 s
fin = np.zeros(N); a0 = max(0, N - int(1.6 * SR)); tt = np.arange(N - a0) / SR
for m in [45, 57, 60, 64, 69]:
    fin[a0:] += np.sin(2 * np.pi * midi(m) * tt) * np.exp(-tt * 1.4) * 0.12
mus = pad + harp + low + fin
# reverb barato: ecos difusos
for d, g in [(0.083, 0.35), (0.131, 0.28), (0.197, 0.22), (0.293, 0.16)]:
    k = int(d * SR); mus[k:] += mus[:-k] * g * 0.5
mus /= np.abs(mus).max() + 1e-9; mus *= 0.8
with wave.open(out, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mus * 32767).astype(np.int16).tobytes())
print(out, f"{D:.2f}s")
