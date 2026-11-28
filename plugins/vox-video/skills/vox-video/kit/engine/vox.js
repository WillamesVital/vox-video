// vox-video — motor de colagem editorial em Canvas 2D (estilo explainer Vox), 100% em código.
// Um SPEC descreve cenas (planos) com camadas; os tempos vêm de tempos.json (gerado por tts.py).
// Determinístico: o mesmo spec gera sempre os mesmos quadros.
(function () {
  'use strict';
  const V = {};
  let W = 1920, H = 1080, FPS = 30, S, ctx, cv, TEMPOS = null, WORDS = [], SCENES = [], DUR = 0;
  const IMG = {}, CACHE = {};
  let BASE = '/proj/';

  // ---------- utilidades ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const E = {
    lin: t => t,
    in: t => t * t * t,
    out: t => 1 - Math.pow(1 - t, 3),
    inout: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    quint: t => 1 - Math.pow(1 - t, 5),
    expo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  };
  const prog = (t, at, dur) => clamp((t - at) / Math.max(dur, 1e-6), 0, 1);
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]/g, '');
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  // paleta e fontes
  let PAL;
  const FONTS = {
    cond: { family: 'Bahnschrift', weight: 700, stretch: 'condensed' },   // títulos editoriais
    sans: { family: 'Poppins', weight: 800 },                              // legendas, números
    serif: { family: 'Georgia', weight: 700, style: 'italic' },
    type: { family: '"Courier New"', weight: 700 },                        // documento datilografado
    hand: { family: '"Segoe Print"', weight: 700 },                        // anotação à mão
    impact: { family: 'Impact', weight: 400 },
  };
  function setFont(c, kind, px) {
    const f = FONTS[kind] || FONTS.cond;
    c.font = `${f.style || 'normal'} ${f.weight} ${px}px ${f.family}`;
    try { c.fontStretch = f.stretch || 'normal'; } catch (e) { }
  }

  // ---------- tempos ----------
  function wordTime(word, after = 0, beat) {
    const n = norm(word);
    const pool = beat ? WORDS.filter(w => w.beat === beat) : WORDS;
    const aft = pool.filter(w => w.t0 >= after - 0.05);
    const hit = aft.find(w => norm(w.w) === n) || aft.find(w => norm(w.w).startsWith(n)) || pool.find(w => norm(w.w) === n) || pool.find(w => norm(w.w).startsWith(n));
    if (!hit) { console.log('palavra não encontrada nos tempos: "' + word + '"'); return null; }
    return hit.t0;
  }
  function beatOf(id) { return TEMPOS && TEMPOS.beats.find(b => b.id === id); }

  function buildTimeline() {
    let t = 0;
    SCENES = S.scenes.map((sc, i) => {
      let t0;
      if (sc.beat && TEMPOS) {
        const b = beatOf(sc.beat); if (!b) throw new Error('cena ' + i + ': batida ' + sc.beat + ' não existe em tempos.json');
        if (typeof sc.start === 'string') { const wt = wordTime(sc.start, b.t0, sc.beat); t0 = wt == null ? b.t0 : wt; }
        else t0 = b.t0 + (sc.start || 0);
      } else if (sc.t0 != null) t0 = sc.t0;
      else t0 = t;
      if (i === 0) t0 = 0;
      t = t0 + (sc.dur || 0);
      return { ...sc, i, t0 };
    });
    SCENES.sort((a, b) => a.t0 - b.t0);
    const tail = S.tail != null ? S.tail : 0.8;
    DUR = S.duration || (TEMPOS ? TEMPOS.total + tail : t);
    SCENES.forEach((sc, i) => { sc.t1 = i + 1 < SCENES.length ? SCENES[i + 1].t0 : DUR; });
    // resolver `at` por palavra (relativo ao início da cena)
    for (const sc of SCENES) for (const L of sc.layers || []) {
      L._at = resolveAt(L.at, sc);
      if (L.out) L.out._at = resolveAt(L.out.at, sc, sc.t1 - sc.t0 - 0.35);
      if (L.move) L.move._at = resolveAt(L.move.at, sc);
      if (L.hl) L.hl.forEach(h => (h._at = resolveAt(h.at, sc)));
    }
  }
  function resolveAt(at, sc, dflt = 0) {
    if (at == null) return dflt;
    if (typeof at === 'number') return at;
    const wt = wordTime(at, sc.t0); return wt == null ? dflt : Math.max(0, wt - sc.t0);
  }

  // ---------- texturas pré-calculadas ----------
  function paperTex(color, seed = 7) {
    const key = 'paper' + color + seed; if (CACHE[key]) return CACHE[key];
    const w = Math.round(W * 1.4), h = Math.round(H * 1.4), c = mk(w, h), g = c.getContext('2d'), r = rng(seed);
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { // manchas suaves
      const x = r() * w, y = r() * h, rad = 80 + r() * 420, d = r() < .5;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, d ? 'rgba(120,90,50,0.05)' : 'rgba(255,255,245,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.lineWidth = 1; // fibras
    for (let i = 0; i < 2200; i++) { const x = r() * w, y = r() * h, a = r() * Math.PI, l = 4 + r() * 18; g.strokeStyle = `rgba(${r() < .5 ? '90,70,40' : '255,255,250'},${0.05 + r() * 0.07})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const id = g.getImageData(0, 0, w, h), d = id.data; // grão fino fixo
    for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
    return (CACHE[key] = c);
  }
  function grainFrames() {
    if (CACHE.grain) return CACHE.grain;
    const out = [], r = rng(99);
    for (let k = 0; k < 4; k++) {
      const c = mk(W / 2, H / 2), g = c.getContext('2d'), id = g.createImageData(c.width, c.height), d = id.data;
      for (let i = 0; i < d.length; i += 4) { const v = r() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 20; }
      g.putImageData(id, 0, 0); out.push(c);
    }
    return (CACHE.grain = out);
  }

  // processa uma imagem: tom (p&b/sépia), retícula, borda de adesivo, sombra.  Tudo em cache.
  function treated(L, kind) {
    const im = IMG[L.src]; if (!im) return null;
    const key = [kind, L.src, L.bw, L.tone, L.halftone, L.border, L.frame, L.shadow, L.crop && L.crop.join(','), L.aspect, L.tint].join('|');
    if (CACHE[key]) return CACHE[key];
    // 1) recorte da fonte
    let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
    if (L.crop) { sx = L.crop[0] * sw; sy = L.crop[1] * sh; sw *= L.crop[2]; sh *= L.crop[3]; }
    if (L.aspect) { const a = sw / sh; if (a > L.aspect) { const nw = sh * L.aspect; sx += (sw - nw) / 2; sw = nw; } else { const nh = sw / L.aspect; sy += (sh - nh) / 2; sh = nh; } }
    const maxS = 1400, sc = Math.min(1, maxS / Math.max(sw, sh));
    const iw = Math.round(sw * sc), ih = Math.round(sh * sc);
    let base = mk(iw, ih), b = base.getContext('2d');
    const filt = [];
    if (L.bw || L.tone === 'bw') filt.push('grayscale(1) contrast(1.15)');
    if (L.tone === 'sepia') filt.push('sepia(0.75) contrast(1.05)');
    if (L.tone === 'faded') filt.push('saturate(0.6) contrast(0.95) brightness(1.04)');
    b.filter = filt.join(' ') || 'none';
    b.drawImage(im, sx, sy, sw, sh, 0, 0, iw, ih); b.filter = 'none';
    if (L.tint) { b.globalCompositeOperation = 'multiply'; b.fillStyle = L.tint; b.fillRect(0, 0, iw, ih); b.globalCompositeOperation = 'destination-in'; b.drawImage(im, sx, sy, sw, sh, 0, 0, iw, ih); b.globalCompositeOperation = 'source-over'; }
    if (L.halftone) { // retícula: pontos de tinta com raio pela escuridão
      const step = typeof L.halftone === 'number' ? L.halftone : 7;
      const src = b.getImageData(0, 0, iw, ih).data, ht = mk(iw, ih), h = ht.getContext('2d');
      h.fillStyle = PAL.ink;
      for (let y = step / 2; y < ih; y += step) for (let x = (Math.round(y / step) % 2) * step / 2; x < iw; x += step) {
        const p = (Math.floor(y) * iw + Math.floor(x)) * 4; if (src[p + 3] < 40) continue;
        const lum = (src[p] * .3 + src[p + 1] * .59 + src[p + 2] * .11) / 255, rad = (1 - lum) * step * 0.62;
        if (rad > 0.35) { h.beginPath(); h.arc(x, y, rad, 0, 7); h.fill(); }
      }
      const paper = mk(iw, ih), pg = paper.getContext('2d'); // fundo papel dentro da silhueta
      pg.drawImage(base, 0, 0); pg.globalCompositeOperation = 'source-in'; pg.fillStyle = PAL.paper; pg.fillRect(0, 0, iw, ih); pg.globalCompositeOperation = 'source-over'; pg.drawImage(ht, 0, 0);
      base = paper;
    }
    // 2) moldura (foto) ou borda de adesivo (recorte)
    const bd = kind === 'photo' ? (L.frame != null ? L.frame : Math.round(Math.max(iw, ih) * 0.035)) : (L.border != null ? L.border : 9);
    const pad = bd + 40, out = mk(iw + pad * 2, ih + pad * 2), o = out.getContext('2d');
    const body = mk(iw + bd * 2, ih + bd * 2), g = body.getContext('2d');
    if (kind === 'photo') {
      g.fillStyle = L.frameColor || '#F7F3EA'; g.fillRect(0, 0, body.width, body.height);
      g.drawImage(base, bd, bd);
      g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 1; g.strokeRect(bd, bd, iw, ih);
    } else if (bd > 0) {
      const sil = mk(iw, ih), s = sil.getContext('2d'); s.drawImage(base, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = L.borderColor || '#FFFFFF'; s.fillRect(0, 0, iw, ih);
      for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; g.drawImage(sil, bd + Math.cos(t) * bd, bd + Math.sin(t) * bd); }
      g.drawImage(sil, bd, bd); g.drawImage(base, bd, bd);
    } else g.drawImage(base, bd, bd);
    if (L.shadow !== false) { o.shadowColor = 'rgba(30,20,10,0.38)'; o.shadowBlur = 22; o.shadowOffsetX = 7; o.shadowOffsetY = 10; }
    o.drawImage(body, pad - bd, pad - bd);
    const res = { c: out, iw, ih, pad };
    return (CACHE[key] = res);
  }

  // ---------- câmera ----------
  function camAt(sc, lt) {
    const c = sc.cam || {}, d = sc.t1 - sc.t0;
    const a = c.from || [1, 0.5, 0.5], b = c.to || [S.push != null ? 1 + S.push : 1.045, a[1], a[2]];
    const e = E[c.ease || 'inout'](clamp(lt / Math.max(d + 0.4, 0.1), 0, 1));
    return [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
  }
  function applyCam(c, cam, depth) {
    const z = 1 + (cam[0] - 1) * depth, fx = (cam[1] - 0.5) * depth, fy = (cam[2] - 0.5) * depth;
    c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2 - fx * W, -H / 2 - fy * H);
  }

  // ---------- entradas / saídas ----------
  const DEF_IN = { cutout: 'drop', photo: 'drop', doc: 'drop', title: 'words', label: 'fade', shape: 'pop', tape: 'fade', counter: 'fade', image: 'none', paper: 'none', field: 'none', grid: 'none', halftone: 'fade', bars: 'none', line: 'none', highlight: 'none', scribble: 'none', stamp: 'stamp', arrow: 'none' };
  // devolve {a, dx, dy, s, r} para o estado da camada no tempo local lt
  function envelope(L, lt) {
    const st = { a: 1, dx: 0, dy: 0, s: 1, r: 0 };
    const spec = L.in === false ? { type: 'none' } : typeof L.in === 'string' ? { type: L.in } : (L.in || {});
    const type = spec.type || DEF_IN[L.fx] || 'fade', dur = spec.dur || (type === 'drop' ? 0.55 : type === 'stamp' ? 0.32 : 0.4);
    const p = prog(lt, L._at, dur);
    if (lt < L._at && type !== 'none') st.a = 0;
    const from = spec.from || 'bottom', dist = spec.dist || 0.12;
    const dir = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }[from] || [0, 1];
    switch (type) {
      case 'fade': st.a = E.out(p); break;
      case 'slide': { const e = E.quint(p); st.dx = dir[0] * (1 - e) * W * dist * 4; st.dy = dir[1] * (1 - e) * H * dist * 4; st.a = p > 0 ? 1 : 0; break; }
      case 'drop': { const e = E.back(p); st.dy = dir[1] * (1 - e) * H * dist + dir[0] * 0; st.dx = dir[0] * (1 - e) * W * dist; st.s = lerp(1.08, 1, E.out(p)); st.r = (1 - E.out(p)) * (hash(L.src || L.text || '') % 2 ? 3 : -3); st.a = clamp(p * 4, 0, 1); break; }
      case 'pop': { st.s = Math.max(0.0001, E.back(p)); st.a = clamp(p * 3, 0, 1); break; }
      case 'stamp': { st.s = lerp(1.6, 1, E.expo(p)); st.a = clamp(p * 2.5, 0, 1); break; }
      default: break;
    }
    if (L.out) {
      const q = prog(lt, L.out._at, L.out.dur || 0.35), ot = L.out.type || 'fade';
      if (ot === 'fade') st.a *= 1 - E.out(q);
      else if (ot === 'slide') { const od = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }[L.out.to || 'left']; const e = E.in(q); st.dx += od[0] * e * W * 0.6; st.dy += od[1] * e * H * 0.6; }
      else if (ot === 'pop') st.s *= 1 - E.in(q);
    }
    return st;
  }
  function moved(L, lt) { // reposicionamento (nudge) opcional
    let x = L.x != null ? L.x : 0.5, y = L.y != null ? L.y : 0.5, h = L.h, w = L.w, rot = L.rot || 0, size = L.size;
    if (L.move) {
      const m = L.move, e = E[m.ease || 'inout'](prog(lt, m._at, m.dur || 0.8));
      if (m.x != null) x = lerp(x, m.x, e); if (m.y != null) y = lerp(y, m.y, e);
      if (m.h != null && h != null) h = lerp(h, m.h, e); if (m.w != null && w != null) w = lerp(w, m.w, e);
      if (m.rot != null) rot = lerp(rot, m.rot, e); if (m.size != null && size != null) size = lerp(size, m.size, e);
    }
    return { x, y, h, w, rot, size };
  }
  function boil(L, f) { // tremor de stop-motion: muda a cada 3 quadros
    const amt = L.boil != null ? L.boil : (S.boil != null ? S.boil : 0.12); if (!amt) return [0, 0, 0];
    const r = rng(hash((L.src || L.text || L.fx) + Math.floor(f / 3)));
    return [(r() - .5) * amt * 2.2, (r() - .5) * amt * 2.2, (r() - .5) * amt];
  }

  // ---------- desenho das camadas ----------
  const D = {};
  D.paper = (c, L) => { const t = paperTex(L.color || PAL.paper, L.seed || 7); c.drawImage(t, (W - t.width) / 2, (H - t.height) / 2); };
  D.field = (c, L, lt) => {
    c.fillStyle = L.color || PAL.accent; c.fillRect(-W * .3, -H * .3, W * 1.6, H * 1.6);
    if (L.halftone !== false) dotsRect(c, -W * .3, -H * .3, W * 1.6, H * 1.6, 'rgba(0,0,0,0.10)', 14, 3.2);
    const ins = L.inset != null ? L.inset : 0.055, x = W * ins, y = H * ins * 1.4, w = W - 2 * x, h = H - 2 * y;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
    const t = paperTex(L.panel || PAL.paper, 11); c.beginPath(); c.rect(x, y, w, h); c.fillStyle = PAL.paper; c.fill(); c.restore();
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(t, (W - t.width) / 2, (H - t.height) / 2); c.restore();
    if (L.tape !== false) { tape(c, x + 30, y + 8, 160, -32); tape(c, x + w - 30, y + 8, 160, 32); }
  };
  D.image = (c, L, lt) => {
    const im = IMG[L.src]; if (!im) return;
    const x = (L.x != null ? L.x : 0) * W, y = (L.y != null ? L.y : 0) * H, w = (L.w != null ? L.w : 1) * W, h = (L.h != null ? L.h : 1) * H;
    const ar = im.naturalWidth / im.naturalHeight; let dw = w, dh = h;
    if ((L.fit || 'cover') === 'cover') { if (w / h > ar) dh = w / ar; else dw = h * ar; } else { if (w / h > ar) dw = h * ar; else dh = w / ar; }
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.filter = [L.bw ? 'grayscale(1) contrast(1.1)' : '', L.tone === 'sepia' ? 'sepia(.7)' : ''].join(' ').trim() || 'none';
    if (L.blend) c.globalCompositeOperation = L.blend;
    c.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); c.restore();
  };
  function placeTreated(c, L, lt, kind) {
    const t = treated(L, kind); if (!t) return;
    const m = moved(L, lt);
    const boxH = m.h != null ? m.h * H : (m.w != null ? m.w * W * t.ih / t.iw : H * 0.5);
    const k = boxH / t.ih, dw = t.c.width * k, dh = t.c.height * k;
    c.translate(m.x * W, m.y * H); c.rotate(m.rot * Math.PI / 180); if (L.flip) c.scale(-1, 1);
    c.drawImage(t.c, -dw / 2, -dh / 2, dw, dh);
    if (kind === 'photo' && L.tape !== false) { const tw = Math.min(dw * 0.32, 170); tape(c, -dw / 2 + t.pad * k + 10, -dh / 2 + t.pad * k + 2, tw, -38); tape(c, dw / 2 - t.pad * k - 10, -dh / 2 + t.pad * k + 2, tw, 38); }
    if (L.caption) { setFont(c, 'hand', Math.round(26 * (L.capSize || 1))); c.fillStyle = PAL.ink; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(L.caption, 0, dh / 2 - t.pad * k + 8); }
  }
  D.cutout = (c, L, lt) => placeTreated(c, L, lt, 'cutout');
  D.photo = (c, L, lt) => placeTreated(c, L, lt, 'photo');

  function tape(c, x, y, w, ang, color) {
    c.save(); c.translate(x, y); c.rotate((ang || 0) * Math.PI / 180);
    const h = w * 0.28, r = rng(hash('tape' + x + y)); c.beginPath(); c.moveTo(-w / 2, -h / 2);
    for (let i = 0; i <= 6; i++) c.lineTo(-w / 2 + w * i / 6, -h / 2 + (r() - .5) * 3);
    for (let i = 0; i <= 5; i++) c.lineTo(w / 2 + (i % 2 ? 4 : -2), -h / 2 + h * i / 5);
    for (let i = 6; i >= 0; i--) c.lineTo(-w / 2 + w * i / 6, h / 2 + (r() - .5) * 3);
    for (let i = 5; i >= 0; i--) c.lineTo(-w / 2 + (i % 2 ? -4 : 2), -h / 2 + h * i / 5);
    c.closePath(); c.fillStyle = color || 'rgba(236,226,196,0.78)'; c.shadowColor = 'rgba(0,0,0,0.12)'; c.shadowBlur = 4; c.fill(); c.restore();
  }
  D.tape = (c, L, lt) => { const m = moved(L, lt); tape(c, m.x * W, m.y * H, (L.w || 0.09) * W, m.rot || 0, L.color); };

  function dotsRect(c, x, y, w, h, color, step, rad, fade) {
    c.fillStyle = color;
    for (let yy = y; yy < y + h; yy += step) for (let xx = x + ((Math.round((yy - y) / step) % 2) * step) / 2; xx < x + w; xx += step) {
      let k = 1; if (fade === 'left') k = (xx - x) / w; else if (fade === 'right') k = 1 - (xx - x) / w; else if (fade === 'top') k = (yy - y) / h; else if (fade === 'bottom') k = 1 - (yy - y) / h; else if (fade === 'radial') k = 1 - Math.hypot((xx - x) / w - .5, (yy - y) / h - .5) * 2;
      const rr = rad * clamp(k, 0, 1); if (rr > 0.3) { c.beginPath(); c.arc(xx, yy, rr, 0, 7); c.fill(); }
    }
  }
  D.halftone = (c, L) => dotsRect(c, (L.x || 0) * W, (L.y || 0) * H, (L.w != null ? L.w : 1) * W, (L.h != null ? L.h : 1) * H, L.color || PAL.accent, L.step || 16, L.r || 5, L.fade);
  D.grid = (c, L) => { c.strokeStyle = L.color || 'rgba(40,70,120,0.18)'; c.lineWidth = 1.2; const st = (L.step || 0.04) * W; for (let x = -W * .2; x < W * 1.2; x += st) { c.beginPath(); c.moveTo(x, -H * .2); c.lineTo(x, H * 1.2); c.stroke(); } for (let y = -H * .2; y < H * 1.2; y += st) { c.beginPath(); c.moveTo(-W * .2, y); c.lineTo(W * 1.2, y); c.stroke(); } };

  D.shape = (c, L, lt) => {
    const m = moved(L, lt), s = (m.size || 0.12) * H, col = L.color || PAL.accent;
    c.translate(m.x * W, m.y * H); c.rotate(m.rot * Math.PI / 180);
    const path = () => {
      c.beginPath();
      if (L.shape === 'triangle') { c.moveTo(0, -s / 2); c.lineTo(s / 2, s / 2.3); c.lineTo(-s / 2, s / 2.3); c.closePath(); }
      else if (L.shape === 'rect') c.rect(-s / 2, -s * (L.ratio || 1) / 2, s, s * (L.ratio || 1));
      else if (L.shape === 'burst') { for (let i = 0; i < 24; i++) { const r = i % 2 ? s * .36 : s * .5, a = i / 24 * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
      else c.arc(0, 0, s / 2, 0, Math.PI * 2);
    };
    if (L.shape === 'ring') { c.beginPath(); c.arc(0, 0, s / 2, 0, 7); c.strokeStyle = col; c.lineWidth = s * 0.12; c.stroke(); return; }
    if (L.fill === 'halftone') { c.save(); path(); c.clip(); dotsRect(c, -s / 2, -s / 2, s, s, col, Math.max(6, s / 14), Math.max(2, s / 34)); c.restore(); }
    else { path(); c.fillStyle = col; c.fill(); }
  };

  // texto com quebra
  function wrap(c, text, maxW) {
    const out = []; for (const para of String(text).split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out;
  }
  D.title = (c, L, lt) => {
    const m = moved(L, lt), px = Math.round((m.size || 90) * H / 1080), font = L.font || 'cond';
    setFont(c, font, px); const text = L.upper === false ? L.text : (font === 'cond' || font === 'impact' ? String(L.text).toUpperCase() : L.text);
    const lines = wrap(c, text, (L.maxW || 0.8) * W), lh = px * (L.lineH || 1.02), align = L.align || 'center';
    c.translate(m.x * W, m.y * H); c.rotate(m.rot * Math.PI / 180); c.textAlign = align; c.textBaseline = 'middle';
    const spec = typeof L.in === 'string' ? { type: L.in } : (L.in || {}), type = spec.type || 'words';
    const words = text.split(/\s+/), totalW = words.length, per = spec.per || 0.09;
    let wi = 0, ci = 0; const y0 = -(lines.length - 1) * lh / 2;
    const shownChars = Math.floor(Math.max(0, lt - L._at) * (spec.cps || 28));
    lines.forEach((ln, li) => {
      const y = y0 + li * lh, lw = c.measureText(ln).width, x0 = align === 'center' ? -lw / 2 : align === 'right' ? -lw : 0;
      if (L.box) { c.fillStyle = L.box; const padx = px * .28; c.fillRect(x0 - padx, y - lh * .5, lw + padx * 2, lh * .98); }
      if (type === 'words' || type === 'type') { // palavra a palavra / letra a letra
        let x = x0; c.textAlign = 'left'; const sp = c.measureText(' ').width || px * 0.25;
        for (const w of ln.split(' ')) {
          const ww = c.measureText(w).width + sp;
          if (type === 'type') { const shown = clamp(shownChars - ci, 0, w.length); drawTxt(c, L, w.slice(0, shown), x, y, 1); ci += w.length + 1; }
          else { const p = prog(lt, L._at + wi * per, 0.28); if (p > 0) { const s = lerp(0.6, 1, E.back(p)); c.save(); c.translate(x + ww / 2, y); c.scale(s, s); drawTxt(c, L, w, -ww / 2, 0, clamp(p * 3, 0, 1)); c.restore(); } }
          x += ww; wi++;
        }
        c.textAlign = align;
      } else drawTxt(c, L, ln, 0, y, 1);
    });
  };
  function drawTxt(c, L, s, x, y, a) {
    if (!s || a <= 0) return; c.save(); c.globalAlpha *= a;
    if (L.stroke) { c.lineJoin = 'round'; c.lineWidth = L.stroke; c.strokeStyle = L.strokeColor || PAL.ink; c.strokeText(s, x, y); }
    if (L.shadow) { c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowOffsetY = 4; c.shadowBlur = 8; }
    c.fillStyle = L.color || PAL.ink; c.fillText(s, x, y); c.restore();
  }

  D.label = (c, L, lt) => {
    const m = moved(L, lt), px = Math.round((m.size || 30) * H / 1080);
    if (L.to) { const p = E.out(prog(lt, L._at, 0.45)); const x1 = m.x * W, y1 = m.y * H, x2 = L.to[0] * W, y2 = L.to[1] * H; c.strokeStyle = L.lineColor || PAL.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(x1, y1); c.lineTo(lerp(x1, x2, p), lerp(y1, y2, p)); c.stroke(); if (p >= 1) { c.fillStyle = L.lineColor || PAL.ink; c.beginPath(); c.arc(x2, y2, 7, 0, 7); c.fill(); } }
    setFont(c, L.font || 'cond', px); const txt = (L.upper === false ? L.text : String(L.text).toUpperCase()), tw = c.measureText(txt).width;
    c.translate(m.x * W, m.y * H); c.rotate(m.rot * Math.PI / 180); c.textAlign = 'center'; c.textBaseline = 'middle';
    const bx = L.box === undefined ? PAL.ink : L.box; if (bx) { c.fillStyle = bx; c.fillRect(-tw / 2 - px * .45, -px * .62, tw + px * .9, px * 1.24); }
    c.fillStyle = L.color || (bx ? PAL.paper : PAL.ink); c.fillText(txt, 0, px * 0.04);
  };

  D.stamp = (c, L, lt) => { // carimbo de tinta
    const m = moved(L, lt), px = Math.round((m.size || 54) * H / 1080), col = L.color || PAL.accent;
    c.translate(m.x * W, m.y * H); c.rotate((m.rot || -8) * Math.PI / 180); setFont(c, 'impact', px);
    const txt = String(L.text).toUpperCase(), tw = c.measureText(txt).width;
    c.strokeStyle = col; c.lineWidth = px * .09; c.strokeRect(-tw / 2 - px * .35, -px * .75, tw + px * .7, px * 1.5);
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, px * .05);
    c.globalCompositeOperation = 'destination-out'; const r = rng(hash(txt)); // falhas da tinta
    for (let i = 0; i < 90; i++) { c.globalAlpha = 0.25 + r() * .5; c.beginPath(); c.arc((r() - .5) * (tw + px), (r() - .5) * px * 1.5, r() * px * .07, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  };

  D.highlight = (c, L, lt) => { // marca-texto que corre da esquerda para a direita
    const p = E.out(prog(lt, L._at, L.dur || 0.5)); if (p <= 0) return;
    const x = L.x * W, y = L.y * H, w = L.w * W * p, h = (L.h || 0.05) * H;
    c.globalCompositeOperation = 'multiply'; c.fillStyle = L.color || '#F4D03F';
    c.beginPath(); c.moveTo(x, y + h * .1); c.lineTo(x + w, y); c.lineTo(x + w - h * .1, y + h); c.lineTo(x + h * .1, y + h * .95); c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-over';
  };
  D.scribble = (c, L, lt) => { // círculo de caneta à mão
    const p = E.inout(prog(lt, L._at, L.dur || 0.6)); if (p <= 0) return;
    const cx = L.x * W, cy = L.y * H, rx = (L.rx || 0.1) * W, ry = (L.ry || 0.07) * H, r = rng(hash('sc' + L.x + L.y));
    c.strokeStyle = L.color || PAL.accent; c.lineWidth = L.width || 6; c.lineCap = 'round'; c.beginPath();
    const turns = 1.15, n = 80;
    for (let i = 0; i <= n * p; i++) { const t = i / n * turns * Math.PI * 2 - 2.2, j = 1 + Math.sin(i * .3 + r() * .5) * .025 + i / n * .06; const x = cx + Math.cos(t) * rx * j, y = cy + Math.sin(t) * ry * j; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  };
  function polyLen(P) { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; }
  D.line = (c, L, lt) => { // caminho que se desenha (rotas em mapa, setas)
    const P = (L.pts || []).map(p => [p[0] * W, p[1] * H]); if (P.length < 2) return;
    let pts = P;
    if (L.curve) { pts = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 16; k++) { const t = k / 16, t2 = t * t, t3 = t2 * t; pts.push([0.5 * (2 * b[0] + (-a[0] + d[0]) * t + (2 * a[0] - 5 * b[0] + 4 * d[0] - e[0]) * t2 + (-a[0] + 3 * b[0] - 3 * d[0] + e[0]) * t3), 0.5 * (2 * b[1] + (-a[1] + d[1]) * t + (2 * a[1] - 5 * b[1] + 4 * d[1] - e[1]) * t2 + (-a[1] + 3 * b[1] - 3 * d[1] + e[1]) * t3)]); } } pts.push(P[P.length - 1]); }
    const total = polyLen(pts), p = E.inout(prog(lt, L._at, L.dur || 1.2)); if (p <= 0) return;
    let left = total * p; c.strokeStyle = L.color || PAL.accent; c.lineWidth = L.width || 6; c.lineCap = 'round'; c.lineJoin = 'round';
    if (L.dash) c.setLineDash(L.dash === true ? [14, 12] : L.dash);
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); let last = pts[0], ang = 0;
    for (let i = 1; i < pts.length && left > 0; i++) { const seg = Math.hypot(pts[i][0] - last[0], pts[i][1] - last[1]); const k = Math.min(1, left / seg); const x = lerp(last[0], pts[i][0], k), y = lerp(last[1], pts[i][1], k); ang = Math.atan2(pts[i][1] - last[1], pts[i][0] - last[0]); c.lineTo(x, y); left -= seg; if (k < 1) { last = [x, y]; break; } last = pts[i]; }
    c.stroke(); c.setLineDash([]);
    if (L.arrow !== false && L.arrow) { const s = (L.width || 6) * 3.2; c.save(); c.translate(last[0], last[1]); c.rotate(ang); c.fillStyle = L.color || PAL.accent; c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * .6, -s * .7); c.lineTo(-s * .6, s * .7); c.closePath(); c.fill(); c.restore(); }
    if (L.dot) { c.fillStyle = L.color || PAL.accent; c.beginPath(); c.arc(P[0][0], P[0][1], (L.width || 6) * 1.6, 0, 7); c.fill(); if (p >= 1) { c.beginPath(); c.arc(last[0], last[1], (L.width || 6) * 1.6, 0, 7); c.fill(); } }
  };
  D.counter = (c, L, lt) => {
    const m = moved(L, lt), p = E.out(prog(lt, L._at, L.dur || 1.4)), v = lerp(L.from || 0, L.to, p);
    const n = v.toFixed(L.decimals || 0).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, L.sep != null ? L.sep : '.');
    const px = Math.round((m.size || 140) * H / 1080); setFont(c, L.font || 'cond', px);
    c.translate(m.x * W, m.y * H); c.rotate(m.rot * Math.PI / 180); c.textAlign = L.align || 'center'; c.textBaseline = 'middle';
    drawTxt(c, L, (L.prefix || '') + n + (L.suffix || ''), 0, 0, 1);
  };
  D.doc = (c, L, lt) => { // documento/recorte de jornal com linhas datilografadas e destaque
    const m = moved(L, lt), w = (m.w || 0.34) * W, h = (L.h || 0.6) * H, px = Math.round((L.size || 24) * H / 1080);
    c.translate(m.x * W, m.y * H); c.rotate(m.rot * Math.PI / 180);
    c.save(); c.shadowColor = 'rgba(30,20,10,0.35)'; c.shadowBlur = 22; c.shadowOffsetX = 6; c.shadowOffsetY = 10; c.fillStyle = L.paper || '#F6F0E2'; c.fillRect(-w / 2, -h / 2, w, h); c.restore();
    c.save(); c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); c.globalAlpha = .55; const t = paperTex('#F3EBD8', 21); c.drawImage(t, -w / 2 - 50, -h / 2 - 50); c.restore();
    let y = -h / 2 + px * 2.2; const x = -w / 2 + px * 1.6, maxW = w - px * 3.2;
    if (L.title) { setFont(c, L.titleFont || 'serif', Math.round(px * 1.7)); c.fillStyle = PAL.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; for (const ln of wrap(c, L.title, maxW)) { c.fillText(ln, x, y); y += px * 2; } c.fillRect(x, y - px * .9, maxW, 2); y += px * .9; }
    setFont(c, L.font || 'type', px); c.textAlign = 'left';
    const lines = []; (L.lines || []).forEach((s, i) => wrap(c, s, maxW).forEach(ln => lines.push({ ln, src: i })));
    lines.forEach((o, i) => {
      const hl = (L.hl || []).find(hh => hh.line === o.src);
      if (hl) { const p = E.out(prog(lt, hl._at, hl.dur || 0.45)); if (p > 0) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = hl.color || '#F4D03F'; c.fillRect(x - 4, y - px * .95, (c.measureText(o.ln).width + 8) * p, px * 1.25); c.restore(); } }
      c.fillStyle = L.textColor || '#2A2622'; c.fillText(o.ln, x, y); y += px * 1.55;
    });
  };
  D.bars = (c, L, lt) => { // gráfico de barras que cresce
    const x = L.x * W, y = L.y * H, w = L.w * W, h = L.h * H, data = L.data || [], n = data.length, max = L.max || Math.max(...data.map(d => d.v));
    const gap = w / n * 0.28, bw = w / n - gap, px = Math.round((L.size || 30) * H / 1080);
    c.strokeStyle = PAL.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 10, y + h); c.lineTo(x + w, y + h); c.stroke();
    data.forEach((d, i) => {
      const p = E.out(prog(lt, L._at + i * (L.stagger != null ? L.stagger : 0.18), L.dur || 0.9)), bh = h * d.v / max * p, bx = x + i * (bw + gap) + gap / 2;
      c.fillStyle = d.c || (i === (L.focus != null ? L.focus : n - 1) ? PAL.accent : PAL.ink); c.fillRect(bx, y + h - bh, bw, bh);
      if (L.halftone !== false) { c.save(); c.beginPath(); c.rect(bx, y + h - bh, bw, bh); c.clip(); dotsRect(c, bx, y + h - bh, bw, bh, 'rgba(255,255,255,0.14)', 10, 2.6); c.restore(); }
      setFont(c, 'cond', px); c.textAlign = 'center'; c.fillStyle = PAL.ink; c.textBaseline = 'top'; c.fillText(String(d.l).toUpperCase(), bx + bw / 2, y + h + 12);
      if (p > 0.05) { c.textBaseline = 'bottom'; const val = (d.v * p).toFixed(L.decimals || 0).replace('.', ','); c.fillText((L.prefix || '') + val + (L.suffix || ''), bx + bw / 2, y + h - bh - 8); }
    });
  };

  // ---------- cena ----------
  function drawScene(c, sc, lt, f) {
    const cam = camAt(sc, lt);
    const layers = sc.layers || [];
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i], fn = D[L.fx]; if (!fn) { if (f === 0) console.log('camada desconhecida: ' + L.fx); continue; }
      const env = envelope(L, lt); if (env.a <= 0.001) continue;
      const depth = L.depth != null ? L.depth : ({ paper: 0.25, field: 0, grid: 0.3, image: 0.5 }[L.fx] ?? 1);
      c.save(); applyCam(c, cam, depth);
      c.globalAlpha = env.a * (L.alpha != null ? L.alpha : 1);
      if (L.blend) c.globalCompositeOperation = L.blend;
      // entrada: deslocamento + escala/rotação em torno do ponto da camada
      const ox = (L.x != null ? L.x : 0.5) * W, oy = (L.y != null ? L.y : 0.5) * H;
      const bo = ['cutout', 'photo', 'doc', 'title', 'label', 'shape', 'stamp'].includes(L.fx) ? boil(L, f) : [0, 0, 0];
      c.translate(env.dx + bo[0], env.dy + bo[1]);
      if (env.s !== 1 || env.r || bo[2]) { c.translate(ox, oy); c.scale(env.s, env.s); c.rotate((env.r + bo[2]) * Math.PI / 180); c.translate(-ox, -oy); }
      fn(c, L, lt, f);
      c.restore();
    }
  }

  function transition(c, prev, sc, t, f) {
    const tr = typeof sc.tr === 'string' ? { type: sc.tr } : (sc.tr || { type: S.tr || 'cut' });
    const dur = tr.dur || ({ push: 0.55, wipe: 0.6, zoom: 0.5, fade: 0.4, slide: 0.55 }[tr.type] || 0);
    const lt = t - sc.t0, p = dur ? clamp(lt / dur, 0, 1) : 1;
    if (!prev || tr.type === 'cut' || p >= 1) { drawScene(c, sc, lt, f); return; }
    const plt = t - prev.t0;
    if (tr.type === 'push' || tr.type === 'slide') { const e = E.inout(p), d = tr.from === 'left' ? -1 : 1; c.save(); c.translate(-d * W * e, 0); drawScene(c, prev, plt, f); c.restore(); c.save(); c.translate(d * W * (1 - e), 0); drawScene(c, sc, lt, f); c.restore(); }
    else if (tr.type === 'wipe') { // faixa da cor de destaque varre a tela
      const e = E.inout(p), bar = W * 0.12, xe = lerp(-bar, W + bar, e);
      drawScene(c, prev, plt, f);
      c.save(); c.beginPath(); c.rect(0, 0, Math.max(0, xe - bar), H); c.clip(); drawScene(c, sc, lt, f); c.restore();
      c.fillStyle = tr.color || PAL.accent; c.fillRect(xe - bar, 0, bar, H); dotsRect(c, xe - bar, 0, bar, H, 'rgba(0,0,0,0.12)', 14, 3.2);
    }
    else if (tr.type === 'zoom') { // passa "através" da cena anterior
      const e = E.in(p); c.save(); c.translate(W / 2, H / 2); c.scale(1 + e * 1.8, 1 + e * 1.8); c.translate(-W / 2, -H / 2); drawScene(c, prev, plt, f); c.restore();
      c.save(); c.globalAlpha = E.out(p); c.translate(W / 2, H / 2); const s = lerp(0.7, 1, E.out(p)); c.scale(s, s); c.translate(-W / 2, -H / 2); drawScene(c, sc, lt, f); c.restore();
    }
    else { drawScene(c, prev, plt, f); c.save(); c.globalAlpha = E.inout(p); drawScene(c, sc, lt, f); c.restore(); }
  }

  // ---------- legendas (overlay, fora da câmera) ----------
  let CAPS = [];
  function buildCaptions() {
    const cfg = S.captions === false ? null : (S.captions || {}); if (!cfg || !WORDS.length) return;
    const maxC = cfg.maxChars || 34, hl = (cfg.hl || []).map(norm);
    let cur = [];
    const flush = () => { if (cur.length) CAPS.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, words: cur.map(w => ({ ...w, hl: hl.includes(norm(w.w)) })) }); cur = []; };
    WORDS.forEach((w, i) => {
      const len = cur.map(x => x.w).join(' ').length + w.w.length + 1;
      if (cur.length && (len > maxC || w.beat !== cur[0].beat || w.t0 - cur[cur.length - 1].t1 > 0.45)) flush();
      cur.push(w);
      if (/[.!?;:]$/.test(w.w) || (/,$/.test(w.w) && cur.join(' ').length > maxC * 0.5)) flush();
    });
    flush();
    CAPS.forEach((cp, i) => { const nx = CAPS[i + 1]; cp.t1 = nx && nx.t0 - cp.t1 < 0.9 ? nx.t0 : cp.t1 + 0.45; });
  }
  function drawCaptions(c, t) {
    const cp = CAPS.find(k => t >= k.t0 && t < k.t1); if (!cp) return;
    const cfg = S.captions || {}, px = Math.round((cfg.size || 50) * H / 1080);
    c.save(); c.font = `800 ${px}px Poppins`; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const txt = cp.words.map(w => w.w);
    // até 2 linhas equilibradas
    let lines = [cp.words];
    const mw = arr => arr.reduce((a, s) => a + c.measureText(s).width, 0) + px * 0.4 * (arr.length - 1);
    const full = mw(txt);
    if (full > W * 0.62 && cp.words.length > 2) { let best = 1, bd = 1e9; for (let k = 1; k < cp.words.length; k++) { const a = mw(txt.slice(0, k)), b = mw(txt.slice(k)); if (Math.abs(a - b) < bd) { bd = Math.abs(a - b); best = k; } } lines = [cp.words.slice(0, best), cp.words.slice(best)]; }
    const lh = px * 1.18, yb = H - (cfg.margin || 64) * H / 1080 - (lines.length - 1) * lh;
    lines.forEach((ln, li) => {
      const sp = px * 0.4, lw = ln.reduce((a, w) => a + c.measureText(w.w).width, 0) + sp * (ln.length - 1); let x = W / 2 - lw / 2; const y = yb + li * lh;
      for (const w of ln) {
        const ww = c.measureText(w.w).width + sp;
        c.lineWidth = px * 0.2; c.strokeStyle = '#000'; c.strokeText(w.w, x, y);
        c.fillStyle = w.hl ? (cfg.hlColor || PAL.accent2 || '#F4D03F') : '#FFFFFF'; c.fillText(w.w, x, y);
        x += ww;
      }
    });
    c.restore();
  }

  function post(c, f) {
    const g = grainFrames()[Math.floor(f / 4) % 4];
    c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = S.grain != null ? S.grain : 0.6; c.drawImage(g, 0, 0, W, H); c.restore();
    if (S.vignette !== 0) { const v = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(20,12,4,${S.vignette != null ? S.vignette : 0.28})`); c.fillStyle = v; c.fillRect(0, 0, W, H); }
  }

  function renderFrame(f) {
    const t = f / FPS;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PAL.paper; ctx.fillRect(0, 0, W, H);
    let k = SCENES.findIndex(s => t >= s.t0 && t < s.t1); if (k < 0) k = SCENES.length - 1;
    transition(ctx, SCENES[k - 1], SCENES[k], t, f);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    post(ctx, f);
    drawCaptions(ctx, t);
    if (S.fadeOut !== false && t > DUR - 0.6) { ctx.fillStyle = `rgba(0,0,0,${clamp((t - (DUR - 0.6)) / 0.6, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
  }

  V.boot = async function (base) {
    BASE = base; S = window.SPEC; if (!S) throw new Error('o spec não definiu SPEC');
    W = S.w || 1920; H = S.h || 1080; FPS = S.fps || 30;
    PAL = Object.assign({ paper: '#EFE6D2', ink: '#1E1B18', accent: '#C0392B', accent2: '#F4D03F' }, S.palette || {});
    cv = document.getElementById('c'); cv.width = W; cv.height = H; ctx = cv.getContext('2d');
    try { const ff = new FontFace('Poppins', 'url(fonts/Poppins-ExtraBold.ttf)', { weight: '800' }); await ff.load(); document.fonts.add(ff); } catch (e) { console.log('fonte Poppins falhou: ' + e); }
    await Promise.all(['700 40px Bahnschrift', 'italic 700 40px Georgia', '700 40px "Courier New"', '700 40px "Segoe Print"', '40px Impact'].map(s => document.fonts.load(s).catch(() => 0)));
    const tf = S.tempos === false ? null : (S.tempos || 'tempos.json');
    if (tf) { const r = await fetch(BASE + tf); if (r.ok) TEMPOS = await r.json(); else if (S.tempos) throw new Error('não achei ' + tf); }
    if (TEMPOS) WORDS = TEMPOS.beats.flatMap(b => b.words.map(w => ({ ...w, beat: b.id })));
    const srcs = new Set(); S.scenes.forEach(sc => (sc.layers || []).forEach(L => L.src && srcs.add(L.src)));
    await Promise.all([...srcs].map(src => new Promise(res => { const im = new Image(); im.onload = () => { IMG[src] = im; res(); }; im.onerror = () => { console.log('imagem não encontrada: ' + src); res(); }; im.src = BASE + src; })));
    buildTimeline(); buildCaptions();
    window.W = W; window.H = H; window.FPS = FPS; window.DURATION = DUR; window.TOTAL = Math.ceil(DUR * FPS);
    window.SCENE_TIMES = SCENES.map(s => [s.i, +s.t0.toFixed(2), +s.t1.toFixed(2)]);
    window.renderFrame = renderFrame;
    renderFrame(0); window.READY = true;
  };
  window.VOX = V;
})();
