# vox-video

Uma skill do **Claude Code** que transforma um tema em um **vídeo explicativo de colagem editorial**: fotos de arquivo recortadas como papel, retícula, fita adesiva, carimbos, círculos à mão, marca-texto, mapas com rotas, contadores e legendas sincronizadas palavra por palavra.

**Tudo de graça.** Sem API paga, sem chave, sem créditos.

![Trecho do vídeo de exemplo](docs/exemplo.gif)

```
TEMA → Roteiro → Narração → Imagens livres → Colagem animada → Trilha + mixagem → MP4
       (Claude)  (edge-tts   (Wikimedia      (Canvas +         (sintetizada,    (ffmpeg)
                  ou sua voz)  Commons)       Playwright)       −14 LUFS)
```

> Inspirado na linguagem visual dos explainers de colagem popularizados por canais como a Vox. Projeto independente, **sem afiliação** com a Vox Media. Não use a marca deles nos seus vídeos.

## Por que existe

Existem pipelines que fazem esse tipo de vídeo com geradores de imagem e vídeo por IA, mas custam **US$ 3–9 por minuto de vídeo**, e cada ajuste é pago de novo. Esta skill segue o caminho que os editores de verdade usam: material de arquivo + design gráfico animado. Ela faz tudo em código, no seu computador.

| | Pipelines com IA paga | vox-video |
|---|---|---|
| Custo por vídeo de 60 s | ~US$ 3–9 | **US$ 0** |
| Refazer uma cena | paga de novo | grátis |
| Textos na tela | desenhados pela IA (podem sair errados) | sempre corretos, animados |
| Sincronia com a fala | um clipe por bloco | cada elemento entra **na palavra falada** |
| Legendas | tempo estimado | tempo real de cada palavra |
| Imagens | ilustrações inventadas | fotos e gravuras reais de arquivo, com créditos automáticos |
| Movimento dentro da imagem | sim (nuvens, água) | não: câmera 2D, profundidade entre camadas e elementos entrando |

Funciona melhor em **temas reais** (história, ciência, economia, tecnologia, lugares). Em temas abstratos ou imaginados, que nunca foram fotografados, o vídeo depende mais de tipografia, gráficos e mapas.

## Instalação

Requisitos: [Claude Code](https://claude.com/claude-code) (CLI ou app desktop), Python 3.10+, Node 18+, ffmpeg.

### Opção 1: pelo app ou CLI, como plugin (recomendado)

No **app do Claude** (aba Code), abra **Plugins → Adicionar marketplace**, cole `WillamesVital/vox-video`, sincronize e instale o plugin **vox-video**.

No **terminal**:

```bash
claude plugin marketplace add WillamesVital/vox-video
claude plugin install vox-video@vox-video
```

### Opção 2: como skill avulsa

```bash
git clone https://github.com/WillamesVital/vox-video
cp -r vox-video/plugins/vox-video/skills/vox-video ~/.claude/skills/
```

### Depois de instalar (uma vez)

As dependências de Python e Node podem ser instaladas pelo próprio Claude no primeiro vídeo, porque a skill confere. Para instalar à mão, rode isto na pasta `kit/` da skill instalada:

```bash
npm install
npx playwright install chromium
python -m pip install --user edge-tts numpy pillow
# opcional, recorte de fundos complexos (IA local e gratuita):
python -m pip install --user "rembg[cpu]"
```

## Uso

Abra o Claude Code e peça:

> Faz um explainer de 60 segundos sobre por que o Brasil fala português.

O Claude carrega a skill e segue estes passos:

1. Escreve o roteiro em blocos curtos (gancho → contexto → explicação → reviravolta → final).
2. Gera a narração pt-BR grátis e mede o tempo de cada palavra.
3. Busca imagens livres no Wikimedia Commons e monta uma folha numerada para escolher.
4. Monta a colagem.
5. Confere quadros de prova.
6. Entrega o MP4 1920×1080 com legenda, trilha e o `creditos.txt` para a descrição.

Prefere a sua voz? Grave um arquivo por bloco do roteiro e a skill usa as gravações.

## Exemplo

`plugins/vox-video/skills/vox-video/kit/examples/qwerty/` tem um filme completo de 38 s ("Por que o teclado é QWERTY?"): roteiro, imagens, spec e créditos. Para renderizar:

```bash
cd kit/tools
python -P tts.py ../examples/qwerty        # gera a narração
python -P finalizar.py ../examples/qwerty  # trilha, mixagem e render → examples/qwerty/out/qwerty.mp4
```

![Folha de conferência do exemplo](docs/exemplo_qa.jpg)

## O que tem dentro

Tudo fica em `plugins/vox-video/skills/vox-video/`:

| Arquivo | Função |
|---|---|
| `SKILL.md` | fluxo completo que o Claude segue |
| `references/estilo.md` | roteiro (arco, frases, orçamento de palavras) e gramática visual da colagem |
| `references/camadas.md` | todas as camadas do motor e seus campos |
| `kit/engine/vox.js` | motor em Canvas 2D: papel, recortes com borda de adesivo, fotos com fita, retícula, títulos, rótulos, carimbos, marca-texto, círculos à mão, rotas, contadores, documentos, gráficos, transições, legendas |
| `kit/tools/tts.py` | narração edge-tts (ou sua gravação) + tempos por palavra |
| `kit/tools/imagens.py` | busca no Wikimedia Commons só com licenças livres, folha de escolha e créditos |
| `kit/tools/recorte.py` | remove o fundo (sem IA para fundos lisos, ou rembg) |
| `kit/tools/render.mjs` | captura quadro a quadro com Playwright e codifica com ffmpeg |
| `kit/tools/trilha.py`, `mix.py`, `finalizar.py` | trilha sintetizada, mixagem a −14 LUFS e render final |

## Licenças

- Código: MIT (`LICENSE`).
- Fonte Poppins: SIL Open Font License (`kit/engine/fonts/OFL.txt`).
- Imagens do exemplo: cada uma com a licença original do Wikimedia Commons, listada em `kit/examples/qwerty/creditos.txt` (domínio público e CC BY-SA 4.0).
- As vozes do edge-tts são um serviço online da Microsoft. Para uso comercial, confira os termos ou use a sua própria voz.
