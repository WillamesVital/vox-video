# Estilo explainer editorial (linguagem Vox) — escrita e gramática visual

Emular as propriedades gerais do formato (colagem editorial, narração explicativa), nunca copiar vídeos, vinhetas, logotipo ou marca da Vox. Não usar o nome "Vox" na tela nem na descrição como se fosse produção deles.

## 1. Roteiro

**Arco (sempre o mesmo até dominar):**
1. **Gancho (1 batida):** um fato concreto e estranho, ou uma pergunta. Nunca "neste vídeo vamos falar de…". Começar dentro da história.
2. **A virada para o contexto (1 batida):** "Para entender por quê, você precisa voltar a…" / "Mas essa não é a história toda." É a frase-assinatura do gênero.
3. **Explicação em escada (50–70 % das batidas):** um fio condutor só, passo a passo. Cada batida deixa a pessoa um pouco mais esperta que a anterior. Números, comparações com escalas conhecidas ("uma área do tamanho de Sergipe"), nomes próprios em vez de categorias.
4. **Complicação (1–2 batidas):** a tensão, o custo, a ironia. "Mas tudo isso dependia de uma coisa frágil…"
5. **Fechamento que reinterpreta o gancho (1–2):** voltar à imagem do início com outro sentido. A última frase precisa ser citável.

**Frases:**
- Presente histórico ("Em 1873, Sholes vende…").
- "Você" com moderação e de propósito.
- Concreto > abstrato: "dois milhões de pessoas", não "uma população enorme".
- Variar o ritmo: frase longa, depois uma de três palavras. Ela bate.
- Números como devem ser FALADOS quando a TTS puder errar ("cento e cinquenta anos"); anos em algarismos funcionam ("1873").
- Uma ideia por batida. Se a frase traz um segundo conceito, quebre a batida.

**Orçamento** (edge-tts com `rate +4–6%` ≈ 130–145 palavras/min):

| duração | batidas | palavras/batida | total |
|---|---|---|---|
| 40–60 s | 5–7 | 18–30 | ~110–140 |
| 90 s | 9–11 | 20–30 | ~210 |
| 3 min | 16–20 | 25–35 | ~420 |

Roteiro longo demais é a causa nº 1 de filme apertado. Corte antes de gerar a voz.

## 2. Visual: colagem editorial

Lê-se como **revista impressa**, não como filme. Se o quadro pudesse ser um still de cinema, está errado; se pudesse ser uma página de revista, está certo.

- **Recortes de papel:** pessoas e objetos de foto de arquivo com borda branca de adesivo e sombra suave (`cutout`). Fotos inteiras como fotografias impressas com moldura e fita (`photo`).
- **Fundo:** papel envelhecido (`paper`), às vezes um campo de cor chapada com o painel de papel colado por cima (`field`, a abertura clássica).
- **Retícula:** pontos de impressão como sombra, preenchimento ou textura (`halftone`, `shape fill:'halftone'`, `photo halftone:true`).
- **Fita e alfinete:** fita nos cantos das fotos e painéis.
- **Acentos geométricos** na cor de destaque: círculo, triângulo, anel. **No máximo 1–2 por quadro.**
- **Paleta limitada:** creme + tinta escura + UMA cor de destaque por filme, que nunca muda. Fotos de arquivo em `tone:'bw'`, `'sepia'` ou `'faded'` para não brigar com a paleta.
- **Tipografia:** condensada em caixa alta para títulos e rótulos (`cond`), carimbo para ênfase (`stamp`), datilografada para documentos (`doc`), manuscrita para anotações (`scribble`, `caption`).
- **Anotação = explicação:** círculo à mão, marca-texto sobre o documento, linha de chamada com rótulo, rota que se desenha no mapa. É assim que a imagem "aponta" para o que a voz diz.

**Adaptar a matéria-prima ao tema, não a gramática:**
- história antiga → gravuras, mapas antigos, selos;
- economia → notas de dinheiro, gráficos, recortes de jornal;
- ciência/espaço → fotos da NASA (domínio público), plantas técnicas (`grid`);
- Brasil → Arquivo Nacional, Biblioteca Nacional (Brasiliana), fotos do Commons.

A borda branca, a retícula, a fita e a cor única ficam constantes: elas SÃO o estilo.

## 3. Movimento

O quadro é um objeto desenhado; o movimento é **uma câmera explorando a colagem + um detalhe vivo**.

| Fazer | Não fazer |
|---|---|
| zoom lento 2D (3–8 % na cena) | órbita, perspectiva 3D |
| paralaxe leve entre camadas (`depth`) | elementos voando sem motivo |
| recorte que desliza da borda e assenta (`drop`, `slide`) | balanço ocioso (idle wobble) |
| destaque que aparece **na palavra falada** (`at:'palavra'`) | tudo entrando ao mesmo tempo |
| corte numa pausa real da fala | corte no meio de uma palavra |

Ritmo: uma ideia nova na tela a cada 2–4 s. Uma cena por batida, e uma segunda cena (`start:'palavra'`) quando a batida muda de assunto no meio.

## 4. Legendas

Queimadas no vídeo pelo motor: Poppins ExtraBold branca com contorno preto grosso, embaixo e no centro, até 2 linhas e ~34 caracteres, cortadas em pausas e pontuação, sincronizadas palavra por palavra pelos tempos do edge-tts. Uma palavra-chave por trecho na cor de destaque 2 (`captions.hl`).
