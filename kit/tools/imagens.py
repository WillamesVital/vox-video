#!/usr/bin/env python3
"""Imagens livres do Wikimedia Commons (domínio público / CC), com créditos automáticos.

  python -P imagens.py buscar <pasta_do_filme> "<termo em inglês>" [--n 10] [--largura 1600]
      baixa candidatas para img/_busca/<termo>/NN.jpg e monta contato.jpg (folha numerada para escolher)
  python -P imagens.py usar <pasta_do_filme> "<termo>" <NN> <nome>
      copia a escolhida para img/<nome>.jpg e registra autor/licença/link em creditos.json
  python -P imagens.py creditos <pasta_do_filme>
      escreve creditos.txt (para a descrição do vídeo)

Só aceita licenças livres (domínio público, CC0, CC BY, CC BY-SA). CC BY e BY-SA exigem crédito:
o creditos.txt já sai pronto para colar na descrição.
Dica: termos em inglês rendem muito mais ("Sholes typewriter 1873", "Chang'an map", "Rio de Janeiro 1900").
"""
import json, os, re, shutil, sys, time, urllib.error, urllib.parse, urllib.request
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
from PIL import Image, ImageDraw, ImageFont

UA = {"User-Agent": "vox-video/1.0 (local video tool)"}
API = "https://commons.wikimedia.org/w/api.php"
FREE = re.compile(r"(public domain|^pd\b|pd-|cc0|cc[- ]by(?![- ]?nc)(?![- ]?nd))", re.I)

def get(url, tries=5):
    """GET com pausa entre pedidos e espera progressiva no 429 (o Commons limita robôs)."""
    for k in range(tries):
        time.sleep(0.8)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == tries - 1: raise
            time.sleep(5 * (k + 1))
def clean(html):
    import html as H
    s = H.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip())
    h = len(s) // 2
    return s[:h] if len(s) % 2 == 0 and s[:h] == s[h:] else s  # "Unknown authorUnknown author"
def slug(s): return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")[:40]

def buscar(proj, termo, n=10, largura=1600):
    q = {"action": "query", "format": "json", "generator": "search", "gsrsearch": f"{termo} filetype:bitmap",
         "gsrnamespace": 6, "gsrlimit": min(50, n * 3), "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": largura}
    data = json.loads(get(API + "?" + urllib.parse.urlencode(q)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    d = os.path.join(proj, "img", "_busca", slug(termo)); os.makedirs(d, exist_ok=True)
    lista = []
    for p in pages:
        if len(lista) >= n: break
        ii = (p.get("imageinfo") or [{}])[0]; md = ii.get("extmetadata", {})
        lic = clean(md.get("LicenseShortName", {}).get("value", ""))
        if not FREE.search(lic) or ii.get("mime") not in ("image/jpeg", "image/png", "image/tiff", "image/webp"): continue
        if min(ii.get("width", 0), ii.get("height", 0)) < 500: continue
        url = ii.get("thumburl") or ii.get("url")
        k = len(lista) + 1; dst = os.path.join(d, f"{k:02d}.jpg")
        try:
            raw = get(url); tmp = dst + ".tmp"; open(tmp, "wb").write(raw)
            Image.open(tmp).convert("RGB").save(dst, quality=92); os.remove(tmp)
        except Exception as e:
            print("  falhou:", p["title"], e); continue
        lista.append({"n": k, "arquivo": dst, "titulo": p["title"], "pagina": ii.get("descriptionurl"), "licenca": lic,
                      "autor": clean(md.get("Artist", {}).get("value", "")) or "desconhecido",
                      "descricao": clean(md.get("ImageDescription", {}).get("value", ""))[:160], "w": ii.get("width"), "h": ii.get("height")})
        print(f"  {k:02d}  {lic:14s} {p['title'][5:80]}")
    json.dump(lista, open(os.path.join(d, "busca.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if lista: contato(d, lista)
    print(f"{len(lista)} imagens em {d}" + (f"\nfolha: {os.path.join(d, 'contato.jpg')}" if lista else "  (tente outro termo, em inglês)"))

def contato(d, lista, cw=360, ch=260, cols=4):
    rows = (len(lista) + cols - 1) // cols; sheet = Image.new("RGB", (cols * cw, rows * ch), "#222")
    dr = ImageDraw.Draw(sheet)
    try: font = ImageFont.truetype("arialbd.ttf", 30)
    except Exception: font = ImageFont.load_default()
    for i, it in enumerate(lista):
        im = Image.open(it["arquivo"]); im.thumbnail((cw - 10, ch - 10))
        x, y = (i % cols) * cw, (i // cols) * ch; sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2))
        dr.rectangle([x + 4, y + 4, x + 56, y + 42], fill="#C0392B"); dr.text((x + 10, y + 6), f"{it['n']:02d}", fill="white", font=font)
    sheet.save(os.path.join(d, "contato.jpg"), quality=88)

def usar(proj, termo, n, nome):
    d = os.path.join(proj, "img", "_busca", slug(termo)); lista = json.load(open(os.path.join(d, "busca.json"), encoding="utf-8"))
    it = next(x for x in lista if x["n"] == int(n)); dst = os.path.join(proj, "img", nome + ".jpg")
    shutil.copy(it["arquivo"], dst)
    cp = os.path.join(proj, "creditos.json"); cr = json.load(open(cp, encoding="utf-8")) if os.path.exists(cp) else {}
    cr[f"img/{nome}.jpg"] = {k: it[k] for k in ("titulo", "autor", "licenca", "pagina")}
    json.dump(cr, open(cp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"img/{nome}.jpg  ←  {it['titulo']}  ({it['licenca']}, {it['autor']})")

def creditos(proj):
    cr = json.load(open(os.path.join(proj, "creditos.json"), encoding="utf-8"))
    lines = ["Imagens (Wikimedia Commons):"] + [f"- {v['titulo'][5:]} — {v['autor']} — {v['licenca']} — {v['pagina']}" for v in cr.values()]
    open(os.path.join(proj, "creditos.txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n"); print("\n".join(lines))

if __name__ == "__main__":
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    o = lambda k, dft: int(a[a.index(k) + 1]) if k in a else dft
    if a[0] == "buscar": buscar(os.path.abspath(a[1]), a[2], o("--n", 10), o("--largura", 1600))
    elif a[0] == "usar": usar(os.path.abspath(a[1]), a[2], a[3], a[4])
    elif a[0] == "creditos": creditos(os.path.abspath(a[1]))
    else: print(__doc__)
