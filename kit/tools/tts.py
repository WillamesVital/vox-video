#!/usr/bin/env python3
"""Narração grátis + tempos por palavra:  python -P tts.py <pasta_do_filme> [--voz pt-BR-AntonioNeural] [--rate +0%]

Lê <pasta>/roteiro.json:
  {"voz": "pt-BR-AntonioNeural", "rate": "+4%", "gap": 0.45,
   "beats": [{"id": 1, "texto": "..."}, {"id": 2, "texto": "...", "arquivo": "gravacoes/b2.wav"}]}

- Sem "arquivo": gera a fala com edge-tts (vozes neurais da Microsoft, sem chave e sem custo; precisa de internet).
- Com "arquivo": usa a SUA gravação daquela batida (wav/mp3/m4a); os tempos das palavras são estimados
  pela duração, distribuídos pelo número de letras (bom o bastante para legenda por trechos).
- Escreve audio/vo/beat_NN.mp3|wav, audio/voz.wav (batidas em sequência com `gap` s de respiro)
  e tempos.json (início/fim de cada batida e de cada palavra, em segundos do filme).
Vozes pt-BR boas: pt-BR-AntonioNeural (masc.), pt-BR-FranciscaNeural (fem.), pt-BR-ThalitaMultilingualNeural (fem.).
Listar todas: python -m edge_tts --list-voices | findstr pt-BR
"""
import asyncio, json, os, re, subprocess, sys, unicodedata, wave
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import numpy as np

SR = 48000
args = sys.argv[1:]
if not args: print(__doc__); sys.exit(1)
proj = os.path.abspath(args[0])
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
R = json.load(open(os.path.join(proj, "roteiro.json"), encoding="utf-8"))
VOZ = opt("--voz", R.get("voz", "pt-BR-AntonioNeural"))
RATE = opt("--rate", R.get("rate", "+0%"))
GAP = float(R.get("gap", 0.45))
only = {int(x) for x in opt("--so", "").split(",") if x}  # regenerar só algumas batidas

def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return re.sub(r"[^a-z0-9%]", "", "".join(c for c in s if unicodedata.category(c) != "Mn"))

def decode(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)

async def speak(text, out):
    import edge_tts
    com = edge_tts.Communicate(text, VOZ, rate=RATE, boundary="WordBoundary")
    marks = []
    with open(out, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                marks.append((ch["text"], ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7))
    return marks

def align(text, marks):
    """Casa as palavras do texto (com pontuação) com as marcas do TTS (sem pontuação)."""
    toks = text.split(); out = []; k = 0
    for tok in toks:
        n = norm(tok)
        if not n:  # só pontuação: gruda na palavra anterior
            if out: out[-1]["w"] += " " + tok
            continue
        j = k
        while j < len(marks) and j < k + 4 and not (norm(marks[j][0]) and (n.startswith(norm(marks[j][0])) or norm(marks[j][0]).startswith(n))): j += 1
        if j < len(marks) and j < k + 4: m = marks[j]; k = j + 1
        else:  # número lido por extenso etc.: estima entre vizinhos
            prev = out[-1]["t1"] if out else 0.0
            nxt = marks[k][1] if k < len(marks) else prev + 0.4
            m = (tok, prev, max(prev + 0.15, nxt))
        out.append({"w": tok, "t0": m[1], "t1": m[2]})
    return out

def spread(text, dur):
    """Gravação própria: distribui as palavras pela duração falada (sem silêncio nas pontas)."""
    toks = text.split(); L = [max(2, len(norm(t))) + (6 if re.search(r"[.,;:!?]$", t) else 0) for t in toks]
    tot = sum(L); t = 0.0; out = []
    for tok, l in zip(toks, L):
        d = dur * l / tot; out.append({"w": tok, "t0": t, "t1": t + d * 0.92}); t += d
    return out

def speech_bounds(x, thr_db=-38):
    win = int(0.02 * SR); m = len(x) // win
    if m == 0: return 0.0, len(x) / SR
    r = np.sqrt(np.mean(x[: m * win].reshape(m, win) ** 2, axis=1) + 1e-12)
    on = np.where(r > r.max() * 10 ** (thr_db / 20))[0]
    return (on[0] * win / SR, (on[-1] + 1) * win / SR) if len(on) else (0.0, len(x) / SR)

vo_dir = os.path.join(proj, "audio", "vo"); os.makedirs(vo_dir, exist_ok=True)
old = {}
tp = os.path.join(proj, "tempos.json")
if only and os.path.exists(tp):
    old = {b["id"]: b for b in json.load(open(tp, encoding="utf-8"))["beats"]}

pieces, beats, t = [], [], 0.0
for b in R["beats"]:
    bid, text = int(b["id"]), b["texto"].strip()
    if b.get("arquivo"):
        src = os.path.join(proj, b["arquivo"]); x = decode(src)
        a, z = speech_bounds(x); x = x[max(0, int((a - 0.05) * SR)): int((z + 0.1) * SR)]
        words = [{**w, "t0": w["t0"] + 0.05, "t1": w["t1"] + 0.05} for w in spread(text, z - a)]
        fonte = "gravação"
    else:
        out = os.path.join(vo_dir, f"beat_{bid:02d}.mp3"); cache = out + ".json"
        if only and bid not in only and os.path.exists(cache) and os.path.exists(out):
            marks = json.load(open(cache, encoding="utf-8"))
        else:
            marks = asyncio.run(speak(text, out)); json.dump(marks, open(cache, "w", encoding="utf-8"), ensure_ascii=False)
        x = decode(out); words = align(text, marks); fonte = VOZ
    dur = len(x) / SR
    words = [{"w": w["w"], "t0": round(t + w["t0"], 3), "t1": round(t + min(w["t1"], dur), 3)} for w in words]
    beats.append({"id": bid, "t0": round(t, 3), "t1": round(t + dur, 3), "texto": text, "words": words})
    print(f"batida {bid:2d}: {dur:5.2f} s  ({len(words)} palavras, {fonte})")
    pieces += [x, np.zeros(int(GAP * SR))]; t += dur + GAP

voz = np.concatenate(pieces)
with wave.open(os.path.join(proj, "audio", "voz.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(voz, -1, 1) * 32767).astype(np.int16).tobytes())
total = round(len(voz) / SR, 3)
json.dump({"voz": VOZ, "gap": GAP, "total": total, "beats": beats}, open(tp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
wpm = sum(len(b["words"]) for b in beats) / (total / 60)
print(f"total {total:.2f} s · {wpm:.0f} palavras/min · audio/voz.wav + tempos.json")
