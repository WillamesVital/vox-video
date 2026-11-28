#!/usr/bin/env python3
"""Mixa voz + trilha e renderiza o filme:  python -P finalizar.py <pasta_do_filme> [--music trilha.mp3] [--bed 0.25] [--so-audio]

1. Sem --music: sintetiza uma trilha de documentário (tools/trilha.py), grátis, sem créditos.
   Com --music: usa a sua (YouTube Audio Library, Pixabay Music, Free Music Archive: confira a licença).
2. Mixa com tools/mix.py: voz intacta, trilha a `bed` × voz (0,25 = −12 dB), final em −14 LUFS → audio/mix.wav
3. Renderiza spec.js com o áudio → out/<pasta>.mp4 e faz uma folha de conferência (out/qa.jpg).
"""
import json, os, subprocess, sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
here = os.path.dirname(os.path.abspath(__file__))
a = sys.argv[1:]
if not a: print(__doc__); sys.exit(1)
proj = os.path.abspath(a[0]); o = lambda k, d=None: a[a.index(k) + 1] if k in a else d
T = json.load(open(os.path.join(proj, "tempos.json"), encoding="utf-8"))
total = T["total"] + 0.8
audio = os.path.join(proj, "audio")
music = o("--music")
if music: music = os.path.abspath(music)
else:
    music = os.path.join(audio, "trilha.wav")
    if not os.path.exists(music): subprocess.run([sys.executable, "-P", os.path.join(here, "trilha.py"), music, f"{total:.2f}"], check=True)
mix = os.path.join(audio, "mix.wav")
subprocess.run([sys.executable, "-P", os.path.join(here, "mix.py"), os.path.join(audio, "voz.wav"), music, mix, f"{total:.2f}", o("--bed", "0.25")], check=True)
if "--so-audio" in a: sys.exit(0)
out = os.path.join(proj, "out", os.path.basename(proj) + ".mp4")
subprocess.run(["node", os.path.join(here, "render.mjs"), os.path.join(proj, "spec.js"), "--out", out, "--audio", mix], check=True)
# folha de conferência: 12 quadros espalhados
qa = os.path.join(proj, "out", "qa.jpg")
fps_sel = 12 / total
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-vf", f"fps={fps_sel:.5f},scale=480:-1,tile=4x3", "-frames:v", "1", qa], check=True)
print("filme:", out); print("conferência:", qa)
