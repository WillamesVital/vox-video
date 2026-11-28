---
name: vox-video
description: Faz vídeos explicativos no estilo editorial de colagem (linguagem dos explainers da Vox) 100% de graça e em código — roteiro em batidas, narração pt-BR grátis (edge-tts) ou gravada pelo usuário, imagens livres do Wikimedia Commons com créditos automáticos, recortes de papel com borda branca, retícula, fita, carimbos, marca-texto, mapas com rotas, contadores, gráficos e legendas queimadas sincronizadas palavra a palavra; trilha sintetizada e montagem com Canvas + Playwright + ffmpeg. Sem APIs pagas. Use quando o usuário pedir "explainer", "vídeo explicativo", "estilo Vox", "video essay", "documentário curto", "colagem animada", ou quiser transformar um tema/artigo em vídeo narrado com legenda.
---

# Explainer de colagem editorial — grátis

Tudo roda local e sem custo: o **motor** (`kit/engine/vox.js`) desenha cada quadro em Canvas a partir de um `spec.js`; `kit/tools/render.mjs` captura com Playwright e codifica com ffmpeg. Determinístico: o mesmo spec gera o mesmo vídeo.

**Ler antes de começar:** `references/estilo.md` (roteiro + gramática visual) e `references/camadas.md` (todas as camadas e campos do spec). Exemplo completo e aprovado: `kit/examples/qwerty/` (roteiro, imagens, spec, vídeo em `out/`).

**Regra de custo:** esta skill existe para ser grátis. Nunca usar geradores pagos (imagem, vídeo, música, voz) nem créditos de serviços pagos sem o usuário pedir explicitamente. Se um passo pedir algo pago, oferecer a alternativa grátis.

`K` = a pasta `kit/` ao lado deste SKILL.md. Rodar os scripts Python com `python -P` (não `-I`, que esconde pacotes instalados com `--user`).

**Instalação (uma vez, conferir antes do primeiro vídeo):**
- Python 3.10+ com `numpy` e `pillow`, mais `python -m pip install --user edge-tts`
- Node 18+: `cd K && npm install && npx playwright install chromium`
- `ffmpeg` no PATH
- Opcional: `python -m pip install --user "rembg[cpu]"` (recorte de fundos complexos)

## Fluxo

### 0. Brief — UMA pergunta por mensagem
Nunca mandar a lista de perguntas de uma vez. Fazer uma pergunta, esperar a resposta, depois a próxima. Usar a ferramenta de perguntas com opções clicáveis (AskUserQuestion) quando existir; senão, uma pergunta curta com as opções em linha. Pular o que o pedido já respondeu. Ordem:

1. **Tema:** "Você já tem um tema ou quer que eu sugira alguns?" Opções: *Tenho um tema* · *Sugira temas*.
   - *Tenho um tema* → pedir o tema em texto livre (e o ângulo/pergunta, se não vier claro).
   - *Sugira temas* → perguntar a área (opções: *História* · *Ciência e tecnologia* · *Dinheiro e economia* · *Brasil e atualidades*; "Outra" fica livre) e seguir **"Sugestão de temas"** abaixo.
2. **Duração:** *60 s (recomendado)* · *45 s* · *90 s* · *3 min*. Incluir a opção *Usar os padrões no resto* (60 s, horizontal, voz Antonio, amarelo) — se escolhida, pular direto ao roteiro.
3. **Formato:** *Horizontal 1920×1080 (YouTube)* · *Vertical 1080×1920 (Shorts/Reels)*.
4. **Voz:** *Antonio (masc.)* · *Francisca (fem.)* · *Thalita (fem.)* · *Vou gravar a minha*.
5. **Cor de destaque:** *Amarelo marca-texto* · *Vermelho* · *Ciano* · *Laranja* (sugerir a que combina com o tema).

Criar a pasta do filme em `./explainers/<slug>/` no diretório de trabalho (ou onde o usuário indicar).

### Sugestão de temas (quando o usuário pede)
1. Pesquisar na web (várias buscas no mesmo turno) o que está em alta **na área escolhida**: notícias da semana no Brasil, buscas em alta (Google Trends BR), perguntas que viralizaram, datas e aniversários próximos (centenários, efemérides do mês), e explainers que bombaram recentemente no YouTube.
2. Filtrar pelo que funciona NESTE formato:
   - responde a uma **pergunta concreta** ("por que…", "como…", "o que aconteceu com…");
   - tem **gancho surpreendente** para o 1º bloco;
   - tem **material de arquivo livre** (fotos, mapas, gravuras, documentos no Wikimedia Commons, NASA, Arquivo Nacional). Na dúvida, fazer 1 busca rápida com `imagens.py buscar` antes de sugerir;
   - cabe na duração escolhida com um fio condutor só.
3. Apresentar **6 sugestões**, cada uma com: título em forma de pergunta · gancho em uma frase · por que agora (com a fonte) · que imagens vão aparecer. Misturar 3 do momento e 3 atemporais.
4. Perguntar qual escolher (as 4 melhores como opções clicáveis; o usuário pode pedir outras). Então seguir para a pergunta 2.

### 1. Roteiro → `roteiro.json`
Escrever seguindo o arco de `references/estilo.md` (gancho → virada "para entender…" → escada → complicação → fechamento que reinterpreta o gancho). Pesquisar os fatos na web antes; não inventar datas e números.
```json
{"voz": "pt-BR-AntonioNeural", "rate": "+5%", "gap": 0.4,
 "beats": [{"id": 1, "texto": "..."}, {"id": 2, "texto": "..."}]}
```
Mostrar o roteiro ao usuário e ajustar antes de gerar voz. Junto, listar em uma linha por batida a ideia visual (o que aparece, o que é destacado e em qual palavra).

### 2. Voz → `audio/voz.wav` + `tempos.json`
`python -P K/tools/tts.py <pasta>` — gera cada batida com edge-tts (grátis, sem chave, precisa de internet) e os tempos de cada palavra. Vozes: `pt-BR-AntonioNeural` (masc.), `pt-BR-FranciscaNeural`, `pt-BR-ThalitaMultilingualNeural` (fem.). Ouvir/checar o total impresso; se passar da duração, cortar texto (nunca acelerar além de `+10%`).
- **Voz gravada pelo usuário:** um arquivo por batida, `"arquivo": "gravacoes/b1.wav"` na batida. O script apara silêncios e estima os tempos das palavras pela duração.
- Regerar só algumas batidas: `--so 2,5`.
- A voz é o relógio do filme: todo corte e destaque vem de `tempos.json`. Nunca re-temporizar a voz para caber na imagem.

### 3. Imagens livres
`python -P K/tools/imagens.py buscar <pasta> "<termo em inglês>" --n 10` → baixa candidatas e gera `img/_busca/<termo>/contato.jpg`. **Abrir a folha com Read e escolher** (nitidez, fundo liso para recorte, sem marca d'água). Depois:
`python -P K/tools/imagens.py usar <pasta> "<termo>" <NN> <nome>` → `img/<nome>.jpg` + `creditos.json`.
- Recorte (para `cutout`): `python -P K/tools/recorte.py img/x.jpg img/x.png --modo claro` (fundo liso/claro, sem IA). Fundo complexo: `--modo ia` (rembg, grátis e local; pedir para instalar uma vez: `python -m pip install --user "rembg[cpu]"`). Conferir o PNG com Read.
- Se o Commons não tiver: fotos do próprio usuário, ou elementos desenhados pelo motor (títulos, contadores, gráficos, mapas com `line`, documentos `doc`). Não usar imagem com direitos sem licença.
- Ao final: `python -P K/tools/imagens.py creditos <pasta>` → `creditos.txt` para a descrição do vídeo (obrigatório para CC BY/BY-SA).

### 4. Spec → `<pasta>/spec.js`
Copiar a estrutura de `kit/examples/qwerty/spec.js`. Uma cena por batida (`beat: n`), e cenas extras dentro da batida com `start: 'palavra'`. Cada destaque entra **na palavra falada** (`at: 'palavra'`). Primeira camada visível de cada cena em `at: 0–0.3` (cena nunca começa vazia). `captions.hl` com 1 palavra-chave por trecho. Transições: alternar `wipe`, `push`, `zoom`, sem repetir a mesma 3 vezes seguidas.

### 5. Provas antes do render
`node K/tools/render.mjs <pasta>/spec.js --info` (tempos das cenas) e
`node K/tools/render.mjs <pasta>/spec.js --stills t1,t2,... --outdir <pasta>/stills` com 1–2 tempos por cena (logo depois do início e perto do fim), depois `python -P K/tools/folha.py <pasta>/stills` e olhar `folha.jpg` com Read. Conferir: cena vazia, texto cortado, legenda tampando algo importante, destaque fora do lugar, recorte com sujeira. Ler os avisos `palavra não encontrada` / `imagem não encontrada` no console.

### 6. Final
`python -P K/tools/finalizar.py <pasta>` → trilha sintetizada grátis (`tools/trilha.py`), mixagem com a trilha a 25 % da voz (−12 dB) e −14 LUFS, render com áudio em `out/<pasta>.mp4` e `out/qa.jpg`. Trilha própria: `--music arquivo.mp3` (YouTube Audio Library, Pixabay Music; conferir a licença). Render ≈ 3 s de máquina por 1 s de vídeo: para filmes acima de ~90 s, rodar em segundo plano.
Conferir `qa.jpg` com Read; checar quadros pretos: `ffmpeg -i out/x.mp4 -vf blackdetect=d=0.2:pix_th=0.1 -an -f null -` (só o fade final é esperado). Entregar com `SendUserFile` + o `creditos.txt`.

## Limites honestos
- Sem IA de imagem, cenas "inventadas" (algo que não existe em foto) viram tipografia, gráfico, mapa, documento ou recorte combinado. Temas abstratos pedem mais design de tipo e dados.
- edge-tts usa o serviço online da Microsoft (grátis, sem conta); para uso comercial pesado, a voz gravada pelo usuário é a opção mais segura.
- Bahnschrift (títulos) vem do Windows; no macOS/Linux os títulos caem para a fonte padrão do navegador (troque `FONTS.cond` em `vox.js` por uma condensada instalada, como Oswald).
