# Referência do spec (motor `kit/engine/vox.js`)

`spec.js` define `SPEC = { ... }`. Coordenadas `x`, `y` são frações da tela (0–1, centro da camada); `h` é fração da altura, `w` fração da largura; `size` de texto é em px numa tela de 1080 de altura; `rot` em graus.

## Topo do SPEC

| campo | padrão | o que faz |
|---|---|---|
| `w`, `h`, `fps` | 1920, 1080, 30 | formato (vertical: 1080×1920; aí use `h` menores nas camadas) |
| `palette` | `{paper:'#EFE6D2', ink:'#1E1B18', accent:'#C0392B', accent2:'#F4D03F'}` | UMA cor de destaque por filme (`accent`); `accent2` = destaque das legendas |
| `captions` | `{}` | `false` desliga. `{hl:['palavra',...], size:50, maxChars:34, margin:64, hlColor}` |
| `push` | 0.045 | zoom lento padrão de cada cena (câmera "respirando" sobre a colagem) |
| `boil` | 0.12 | tremor de stop-motion dos recortes (muda a cada 3 quadros). 0 desliga |
| `grain`, `vignette` | 0.6, 0.28 | textura final |
| `tr` | `'cut'` | transição padrão entre cenas |
| `tail` | 0.8 | segundos depois da última fala (escurece no fim; `fadeOut:false` desliga) |
| `tempos` | `'tempos.json'` | arquivo de tempos (gerado por `tts.py`); `false` = cenas com `dur` |

## Cena

`{ beat: 2, start: 'palavra' | segundos, tr: 'wipe', cam: {from:[z,x,y], to:[z,x,y], ease:'inout'}, layers: [...] }`

- `beat` = batida do roteiro. A cena começa no início da batida, ou em `start` (segundos dentro da batida ou **a palavra falada**). Dura até a próxima cena começar.
- Várias cenas podem ter o mesmo `beat` (cortes dentro da fala): use `start: 'palavra'`.
- `cam.from/to = [zoom, foco_x, foco_y]`. O foco vai para o centro da tela. Padrão: `[1,.5,.5] → [1.045,.5,.5]`.
- `tr`: `cut` · `wipe` (faixa da cor de destaque varre) · `push`/`slide` (empurra, `from:'left'`) · `zoom` (atravessa a cena anterior) · `fade`. Formato longo: `{type:'wipe', dur:.6, color}`.

## Campos comuns de camada

- `at`: quando entra (segundos desde o início da cena **ou a palavra falada**, ex. `at: 'Remington'`).
- `in`: `'drop'` (cai e assenta, padrão de foto/recorte/doc) · `'slide'` (`{type:'slide', from:'left'}`) · `'pop'` · `'fade'` · `'stamp'` · `'words'`/`'type'` (texto) · `'none'`.
- `out: {at, type:'fade'|'slide'|'pop', to:'left'}` — saída antes do fim da cena.
- `move: {x, y, h, w, rot, size, at, dur, ease}` — reposiciona (empurrar um recorte para o lado quando entra outro).
- `depth` (paralaxe): 0 = parado, 1 = acompanha a câmera. Padrões: `field` 0, `paper` .25, `image` .5, resto 1.
- `alpha`, `blend` (`'multiply'` para imprimir sobre o papel), `boil`.

## Camadas

| `fx` | campos | uso |
|---|---|---|
| `paper` | `color`, `seed` | fundo de papel envelhecido (manchas, fibras) |
| `field` | `color`, `inset`, `panel`, `tape`, `halftone` | **assinatura Vox**: campo de cor chapada com painel de papel colado por fita |
| `grid` | `color`, `step` | papel quadriculado / planta |
| `halftone` | `x,y,w,h`, `color`, `step`, `r`, `fade:'left'|'right'|'top'|'bottom'|'radial'` | campo de retícula (pontos) |
| `photo` | `src`, `x,y`, `h` ou `w`, `rot`, `tone:'bw'|'sepia'|'faded'`, `bw`, `halftone` (true/passo), `crop:[x,y,w,h]`, `aspect`, `frame`, `tape:false`, `caption` (manuscrito) | foto impressa com borda branca, sombra e fita |
| `cutout` | `src` (PNG transparente), `x,y,h|w`, `rot`, `border` (px, 9), `borderColor`, `bw`, `tone`, `halftone`, `tint`, `flip`, `shadow:false` | recorte de papel com borda de adesivo e sombra |
| `image` | `src`, `x,y,w,h` (canto sup. esq.), `fit:'cover'|'contain'`, `bw`, `tone`, `blend` | imagem chapada (mapa de fundo, textura) |
| `title` | `text`, `x,y`, `size`, `font`, `color`, `box` (fundo), `maxW`, `align`, `upper:false`, `stroke`, `shadow`, `in:'words'|'type'|'pop'` | título editorial (`cond` = Bahnschrift condensada em caixa alta) |
| `label` | `text`, `x,y`, `size`, `box` (cor, `null` sem caixa), `color`, `to:[x,y]` (linha de chamada com ponto) | etiqueta / rótulo apontando |
| `stamp` | `text`, `x,y`, `size`, `color`, `rot` | carimbo de tinta com falhas |
| `counter` | `from`, `to`, `x,y`, `size`, `prefix`, `suffix`, `decimals`, `sep` ('.' ou ''), `dur` | número que conta (anos, valores) |
| `highlight` | `x,y,w,h` (canto sup. esq.), `color`, `dur` | marca-texto que corre sobre algo |
| `scribble` | `x,y`, `rx`, `ry`, `color`, `width`, `dur` | círculo de caneta à mão |
| `line` | `pts:[[x,y],...]`, `curve`, `dash`, `arrow`, `dot`, `color`, `width`, `dur` | rota que se desenha (mapas), seta, ligação |
| `doc` | `x,y`, `w`, `h`, `rot`, `title`, `lines:[...]`, `size`, `font:'type'`, `hl:[{line, at, color}]` | documento/jornal datilografado com linhas destacadas na fala |
| `bars` | `x,y,w,h` (área), `data:[{l, v, c}]`, `max`, `focus` (índice em destaque), `prefix`, `suffix`, `stagger`, `dur` | gráfico de barras que cresce |
| `shape` | `shape:'circle'|'ring'|'triangle'|'rect'|'burst'`, `x,y`, `size`, `color`, `fill:'halftone'`, `ratio` | acentos geométricos (1–2 por quadro, no máximo) |
| `tape` | `x,y`, `w`, `rot`, `color` | fita adesiva solta |

Fontes: `cond` (Bahnschrift condensada), `sans` (Poppins ExtraBold, incluída), `serif` (Georgia itálico), `type` (Courier New), `hand` (Segoe Print), `impact`.

## Erros comuns

- Cena que começa vazia: a primeira camada visível deve entrar em `at: 0`–`0.3`; só os destaques esperam a palavra.
- `at: 'e'` casa com a palavra exata "e/E,"; se não achar exata, pega a primeira que **começa** com aquilo depois do início da cena. Use uma palavra rara e próxima.
- Imagens precisam estar dentro da pasta do filme (caminhos relativos ao spec).
- O console do render avisa `palavra não encontrada` e `imagem não encontrada`: leia sempre.
