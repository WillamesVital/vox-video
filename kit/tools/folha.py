#!/usr/bin/env python3
"""Folha de provas:  python -P folha.py <pasta_stills> [colunas=2]  → <pasta>/folha.jpg (ordem por tempo)."""
import os, re, sys
from PIL import Image
d = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 2
fs = sorted([f for f in os.listdir(d) if f.startswith("still_") and f.endswith(".png")], key=lambda f: float(re.findall(r"[\d.]+", f)[0].rstrip(".")))
ims = [Image.open(os.path.join(d, f)).convert("RGB") for f in fs]; w = 800; ims = [i.resize((w, int(i.height * w / i.width))) for i in ims]
h = ims[0].height; rows = (len(ims) + cols - 1) // cols; sheet = Image.new("RGB", (cols * w, rows * h), "#111")
for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * w, (k // cols) * h))
sheet.save(os.path.join(d, "folha.jpg"), quality=86); print(os.path.join(d, "folha.jpg"), "·", ", ".join(fs))
