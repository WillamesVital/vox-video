#!/usr/bin/env python3
"""Recorta o fundo de uma foto/gravura para virar "recorte de papel" (PNG transparente).

  python -P recorte.py entrada.jpg saida.png [--modo ia|claro] [--crop x,y,w,h]

--modo ia     (padrão) usa rembg, IA local e gratuita. Instalar uma vez:  python -m pip install --user "rembg[cpu]"
              (baixa ~170 MB de modelo na primeira execução; depois roda offline)
--modo claro  sem IA: remove o fundo claro/liso ligado à borda (gravuras, objetos sobre papel branco)
--crop        recorta antes (frações 0–1 da imagem), ex.: --crop 0.2,0.1,0.5,0.8
A saída é aparada no contorno da figura. A borda branca de adesivo e a sombra são feitas pelo motor.
"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import numpy as np
from PIL import Image

a = sys.argv[1:]
if len(a) < 2: print(__doc__); sys.exit(1)
src, dst = a[0], a[1]
modo = a[a.index("--modo") + 1] if "--modo" in a else "ia"
im = Image.open(src).convert("RGB")
if "--crop" in a:
    x, y, w, h = [float(v) for v in a[a.index("--crop") + 1].split(",")]
    W, H = im.size; im = im.crop((int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)))

if modo == "ia":
    try:
        from rembg import remove
    except ImportError:
        print('rembg não instalado. Rode: python -m pip install --user "rembg[cpu]"   (ou use --modo claro)'); sys.exit(2)
    out = remove(im)
else:
    arr = np.asarray(im).astype(np.int16); H, W = arr.shape[:2]
    border = np.concatenate([arr[0], arr[-1], arr[:, 0], arr[:, -1]])
    bg = np.median(border, axis=0); tol = float(a[a.index("--tol") + 1]) if "--tol" in a else 38
    near = np.abs(arr - bg).sum(axis=2) < tol * 3 / 1.5
    reach = np.zeros_like(near); reach[0] = near[0]; reach[-1] = near[-1]; reach[:, 0] = near[:, 0]; reach[:, -1] = near[:, -1]
    while True:  # inunda a partir da borda só por pixels parecidos com o fundo
        nx = reach.copy(); nx[1:] |= reach[:-1]; nx[:-1] |= reach[1:]; nx[:, 1:] |= reach[:, :-1]; nx[:, :-1] |= reach[:, 1:]; nx &= near
        if nx.sum() == reach.sum(): break
        reach = nx
    alpha = Image.fromarray(np.where(reach, 0, 255).astype(np.uint8))
    from PIL import ImageFilter  # abertura: some com pontinhos soltos e serrilhado da borda
    alpha = alpha.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
    out = im.convert("RGBA"); out.putalpha(alpha)
bb = out.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
if bb: out = out.crop(bb)
out.save(dst); print(f"{dst}  {out.size[0]}x{out.size[1]}")
