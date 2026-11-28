// Render de um spec vox-video (Playwright → ffmpeg).
// Uso:
//   node render.mjs <pasta>/spec.js --out <pasta>/out/video.mp4 [--audio <pasta>/audio/mix.wav]
//   node render.mjs <pasta>/spec.js --stills 0.5,3,7.2 [--outdir <pasta>/stills]   (provas rápidas, PNG)
//   node render.mjs <pasta>/spec.js --out x.mp4 --from 4 --to 9                       (trecho)
//   node render.mjs <pasta>/spec.js --info                                            (tempos das cenas)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const engineDir = path.resolve(here, '../engine');
const args = process.argv.slice(2);
const spec = path.resolve(args[0] || '');
if (!args[0] || !fs.existsSync(spec)) { console.log('uso: node render.mjs <spec.js> --out arquivo.mp4 | --stills t1,t2 | --info'); process.exit(1); }
const opt = k => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : undefined; };
const flag = k => args.includes('--' + k);

// playwright: no kit, em PLAYWRIGHT_DIR, ou nos kits já instalados do usuário
let pw;
for (const base of [path.resolve(here, '..'), process.env.PLAYWRIGHT_DIR].filter(Boolean)) {
  try { pw = await import(pathToFileURL(createRequire(path.join(base, 'x.js')).resolve('playwright')).href); break; } catch { }
}
if (!pw) { console.log('playwright não encontrado: rode "npm i playwright" em ' + path.resolve(here, '..') + ' e "npx playwright install chromium"'); process.exit(1); }
const { chromium } = pw.default || pw;

const projDir = path.dirname(spec);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = u.startsWith('/proj/') ? path.join(projDir, u.slice(6)) : path.join(engineDir, u.replace(/^\/(engine\/)?/, ''));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b); });
}).listen(0);
const port = srv.address().port;

const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist'] });
const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
pg.on('console', m => console.log('[page]', m.text()));
pg.on('pageerror', e => console.log('[erro]', e.message));
await pg.goto(`http://localhost:${port}/engine/index.html?spec=/proj/${encodeURIComponent(path.basename(spec))}`);
await pg.waitForFunction(() => window.READY || window.err, null, { timeout: 90000 });
const err = await pg.evaluate(() => window.err); if (err) { console.log('erro no spec:', err); process.exit(1); }
const info = await pg.evaluate(() => ({ W, H, FPS, TOTAL, DURATION, SCENE_TIMES }));
await pg.setViewportSize({ width: info.W, height: info.H });
console.log(`spec ok: ${info.W}x${info.H} @${info.FPS} — ${info.DURATION.toFixed(2)} s, ${info.TOTAL} quadros, ${info.SCENE_TIMES.length} cenas`);
if (flag('info')) { for (const [i, a, b] of info.SCENE_TIMES) console.log(`  cena ${i}: ${a}–${b} s`); await browser.close(); srv.close(); process.exit(0); }
const grab = (f, mime = 'image/jpeg') => pg.evaluate(([f, mime]) => { window.renderFrame(f); return document.getElementById('c').toDataURL(mime, 0.94); }, [f, mime]).then(d => Buffer.from(d.split(',')[1], 'base64'));

if (opt('stills')) {
  const dir = path.resolve(opt('outdir') || path.join(projDir, 'stills')); fs.mkdirSync(dir, { recursive: true });
  for (const s of opt('stills').split(',')) { const f = Math.min(info.TOTAL - 1, Math.round(+s * info.FPS)); const out = path.join(dir, `still_${(+s).toFixed(2)}s.png`); fs.writeFileSync(out, await grab(f, 'image/png')); console.log(out); }
  await browser.close(); srv.close(); process.exit(0);
}

const out = path.resolve(opt('out') || path.join(projDir, 'out', 'video.mp4'));
fs.mkdirSync(path.dirname(out), { recursive: true });
const f0 = Math.round((+opt('from') || 0) * info.FPS), f1 = Math.min(info.TOTAL, opt('to') ? Math.round(+opt('to') * info.FPS) : info.TOTAL);
const silent = out.replace(/\.mp4$/i, '') + '.__video.mp4';
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(info.FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '10M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now();
for (let f = f0; f < f1; f++) {
  const buf = await grab(f);
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if ((f - f0) % 60 === 0) process.stdout.write(`\r  quadro ${f - f0}/${f1 - f0}`);
}
ff.stdin.end(); await new Promise(r => ff.on('close', r));
console.log(`\r  ${f1 - f0} quadros em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await browser.close(); srv.close();

if (!opt('audio')) { fs.renameSync(silent, out); console.log('ok (sem áudio):', out); process.exit(0); }
const dur = (f1 - f0) / info.FPS, off = f0 / info.FPS;
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-ss', String(off), '-i', path.resolve(opt('audio')), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `apad,atrim=0:${dur.toFixed(3)}`, '-c:a', 'aac', '-b:a', '192k', '-t', dur.toFixed(3), out], { stdio: 'inherit' });
if (r.status !== 0) { console.log('falha ao muxar; vídeo sem áudio em', silent); process.exit(1); }
fs.unlinkSync(silent); console.log('ok:', out);
