// Exemplo vox-video: "Por que o teclado é QWERTY?" (≈38 s, 1920×1080)
// `beat` = batida do roteiro; `start`/`at` aceitam segundos ou uma PALAVRA da narração (sincroniza na fala).
SPEC = {
  w: 1920, h: 1080, fps: 30,
  palette: { paper: '#EFE6D2', ink: '#1E1B18', accent: '#C0392B', accent2: '#F4D03F' },
  captions: { hl: ['QWERTY', '1873', 'Milwaukee', 'Remington', 'enroscam', 'ficou.'] },
  scenes: [
    // 1 — gancho: o teclado e a ordem estranha das letras
    { beat: 1, cam: { from: [1, .5, .5], to: [1.06, .5, .46] }, layers: [
      { fx: 'field', color: '#C0392B' },
      { fx: 'photo', src: 'img/teclas.jpg', x: .5, y: .36, w: .6, rot: -2, tone: 'faded', crop: [0, .25, 1, .5] },
      ...['Q', 'W', 'E', 'R', 'T', 'Y'].map((l, i) => ({ fx: 'label', text: l, x: .29 + i * .084, y: .70, size: 92, box: '#1E1B18', color: '#EFE6D2', at: l, in: 'pop', rot: (i % 2 ? 2 : -2) })),
      { fx: 'scribble', x: .5, y: .70, rx: .3, ry: .1, at: 'Ninguém', dur: .7 },
      { fx: 'stamp', text: 'Por acaso?', x: .79, y: .18, size: 50, at: 'acaso', rot: 8 },
    ]},
    // 2 — a virada: "para entender por quê, volte a 1873"
    { beat: 2, tr: 'wipe', cam: { from: [1, .5, .5], to: [1.07, .42, .5] }, layers: [
      { fx: 'paper' },
      { fx: 'halftone', x: .6, y: 0, w: .4, h: 1, fade: 'left', color: 'rgba(192,57,43,0.55)', step: 18, r: 6 },
      { fx: 'photo', src: 'img/milwaukee.jpg', x: .34, y: .48, h: .74, rot: 2.5, tone: 'sepia', at: 0.3 },
      { fx: 'counter', from: 2026, to: 1873, sep: '', x: .76, y: .40, size: 210, at: 'voltar', dur: 1.3, color: '#1E1B18' },
      { fx: 'label', text: 'Estados Unidos', x: .76, y: .58, size: 40, at: 'Estados', box: '#C0392B' },
      { fx: 'label', text: 'Milwaukee', x: .52, y: .18, to: [.33, .42], size: 36, at: 'Milwaukee', in: 'fade' },
    ]},
    // 3 — o personagem e a venda
    { beat: 3, tr: 'push', cam: { from: [1.02, .5, .5], to: [1.07, .55, .5] }, layers: [
      { fx: 'paper' },
      { fx: 'shape', shape: 'circle', x: .27, y: .46, size: .62, color: '#C0392B', fill: 'halftone' },
      { fx: 'cutout', src: 'img/sholes.png', x: .27, y: .46, h: .62, at: 'Christopher' },
      { fx: 'label', text: 'Christopher Sholes', x: .27, y: .83, size: 36, at: 'Christopher' },
      { fx: 'cutout', src: 'img/maquina.png', x: .7, y: .5, h: .6, at: 'máquina', in: { type: 'drop', from: 'right' } },
      { fx: 'stamp', text: 'Remington', x: .74, y: .2, size: 58, at: 'Remington', rot: -6 },
    ]},
    // 3b — o problema: as hastes enroscam
    { beat: 3, start: 'problema', tr: 'zoom', cam: { from: [1, .5, .5], to: [1.12, .55, .62] }, layers: [
      { fx: 'paper', color: '#E9DFC8' },
      { fx: 'grid', color: 'rgba(40,70,120,0.13)' },
      { fx: 'photo', src: 'img/desenho.jpg', x: .5, y: .5, h: .78, rot: -1.5, in: 'none' },
      { fx: 'scribble', x: .6, y: .58, rx: .13, ry: .12, at: 'hastes', dur: .6 },
      { fx: 'label', text: 'Hastes', x: .82, y: .3, to: [.66, .52], size: 40, at: 'hastes', box: '#C0392B' },
      { fx: 'stamp', text: 'Enrosca!', x: .22, y: .25, size: 64, at: 'enroscam', rot: -10 },
    ]},
    // 4 — a solução: afastar os pares comuns
    { beat: 4, tr: 'wipe', cam: { from: [1, .5, .5], to: [1.05, .5, .5] }, layers: [
      { fx: 'field', color: '#1E1B18' },
      { fx: 'label', text: 'T', x: .44, y: .45, size: 170, box: '#EFE6D2', color: '#1E1B18', at: 'solução', in: 'pop', move: { x: .28, at: 'afastar', dur: .9 } },
      { fx: 'label', text: 'H', x: .56, y: .45, size: 170, box: '#C0392B', color: '#EFE6D2', at: 'solução', in: 'pop', move: { x: .72, at: 'afastar', dur: .9 } },
      { fx: 'line', pts: [[.33, .45], [.67, .45]], dash: true, width: 5, color: '#1E1B18', at: 'pares', dur: .7 },
      { fx: 'title', text: 'pares mais comuns', x: .5, y: .72, size: 72, at: 'pares', color: '#1E1B18' },
    ]},
    // 4b — o reframe final
    { beat: 4, start: 'Cento', tr: 'push', cam: { from: [1, .5, .5], to: [1.08, .5, .44] }, layers: [
      { fx: 'paper' },
      { fx: 'halftone', x: 0, y: .55, w: 1, h: .45, fade: 'top', color: 'rgba(30,27,24,0.35)', step: 16, r: 5 },
      { fx: 'counter', from: 0, to: 150, suffix: ' anos', x: .5, y: .25, size: 150, dur: 1.4, color: '#C0392B' },
      { fx: 'cutout', src: 'img/maquina.png', x: .3, y: .62, h: .42, bw: true, at: 'hastes', out: { at: 'teclado', type: 'fade' } },
      { fx: 'photo', src: 'img/teclas.jpg', x: .64, y: .64, w: .5, crop: [0, .25, 1, .5], at: 'teclado', rot: 2 },
      { fx: 'stamp', text: 'Ficou', x: .82, y: .46, size: 70, at: 'ficou', rot: -8 },
    ]},
  ],
};
