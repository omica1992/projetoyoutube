# Direção de cena (formato RicksClips V1.2 adaptado)

Este documento define a camada de direção que faltava entre o roteiro e o motor.
Ela foi adaptada do formato aberto do projeto **RicksClips_Animation_Skill_V1.2**
(MIT, `dunghieu2510`) e da variante **ricksclips-animation-skill** (CC BY 4.0,
`NurMohammadDuari`). O motor, os assets e o render continuam nossos.

## Onde a direção fica

No próprio projeto, em `storyboard.direcao`:

```json
{
  "camera_idea": { "name": "...", "why": "...", "signature": "..." },
  "planos": [ ... ],
  "batidas": [ ... ],
  "picturePlan": [ ... ]
}
```

Se `storyboard.direcao.planos` existir, o motor usa essa lista no lugar de
`storyboard.planos`. Sem direção, tudo cai no comportamento antigo.

## 1. `planos` — a decupagem

Cada plano é uma estação curta presa a um trecho da fala. `de` e `ate` são
**quadros** (30 fps).

| Campo | O que é |
|---|---|
| `de`, `ate` | início e fim em quadros |
| `frase` | índice da frase do roteiro |
| `lugar` | id da locação (`l1`, `l2`...) |
| `enquadramento` | `close`, `medio`, `dois`, `aberto`, `panorama`, `detalhe`, `macro`, `baixo`... |
| `movimento` | `aproximar`, `afastar`, `lateral`, `orbitar`, `subir`, `descer` |
| `foco` | ator ou elemento que a câmera segue |
| `quem` | atores presentes no plano |
| `acao` | ação do foco (`erguer`, `limpar`, `bater`, `despejar`, `girar`, `tremer`...) |
| `acoes` | ações dos outros atores (`{ "nadia": "rir" }`) |
| `objetos` | objeto na mão (`{ "aurelio": "colher" }`) |
| `expressoes` | rosto (`orgulhoso`, `assustado`, `rindo`...) |
| `efeito` | `fumaca`, `poeira`, `confete`... |
| `luz` | `dourado`, `dia`, `noite`, `tempestade`... |
| `mostra` | o que o quadro precisa mostrar (usado no QA) |
| `cameraNota` | intenção da câmera em uma linha |

Exemplo real do trator:

```json
{
  "id": "s11",
  "de": 543, "ate": 591,
  "frase": 4,
  "lugar": "l1",
  "enquadramento": "medio",
  "movimento": "aproximar",
  "foco": "aurelio",
  "quem": ["aurelio"],
  "acao": "bater",
  "objetos": { "aurelio": "martelo" },
  "expressoes": { "aurelio": "serio" },
  "mostra": ["martelo", "parafuso"]
}
```

## 2. `batidas` — a atuação por tempo

Mudanças dentro do plano, em segundos. O motor aplica por cima do plano.

```json
{ "ator": "aurelio", "de": 18.1, "ate": 19.2,
  "acao": "bater", "mao": "martelo", "expr": "serio",
  "pos": [0.1, -0.6], "yaw": -1.2 }
```

Campos: `ator`, `de`, `ate`, `acao`, `mao`/`prop`, `expr`, `pos`, `yaw`.
Se não houver batida, vale o `acao` do plano.

## 3. `picturePlan` — o que o viewer vê em cada palavra

Uma linha para cada coisa/ação que a voz nomeia:

| Campo | O que é |
|---|---|
| `frase`, `palavra` | onde acontece |
| `mostra` | `CLOSE`, `IN SCENE` ou `NOT SHOWN` |
| `porque` | por que mostrar (twist, prova, piada, objeto que o herói toca) |
| `sentimento` | o que o personagem sente naquela palavra |
| `gag` | um efeito que nasce daquela história (opcional) |

Esse é o documento que impede “a voz diz X e o quadro mostra Y”.
Hoje ele é usado como QA de direção; o motor ainda não o aplica sozinho.

## 4. Como o motor consome

- `public/cartoon-engine/cena.js`
  - usa `SB.direcao.planos` quando existe;
  - `de`/`ate` viram `a`/`b` em quadros.
- `public/cartoon-engine/main.js`
  - `beatAt(id, f)` aplica `batidas` (ação, expressão, objeto, posição, yaw);
  - `planejar3D` encena o prop e escolhe a câmera de trabalho;
  - câmera de trabalho 3/4 do lado do trator, para o braço não sumir no corpo;
  - `close`/`macro`/`detalhe` não deslocam o olhar para o prop;
  - mão que trabalha é a do lado do prop (esquerda quando o trator está à esquerda).

## 5. Como gerar uma direção nova

`scripts/direcao-trator.cjs` é o exemplo completo:

1. lê `sb.json` + `tm.json`;
2. monta `planos`, `batidas` e `picturePlan`;
3. grava `public/videos/proptest/direcao.json`;
4. envia `storyboard.direcao` para o projeto via PATCH.

Para um vídeo novo, copie o script e troque a lista de planos. O motor não
precisa mudar.

## 6. Teste feito

Projeto: `o-trator-que-so-liga-com-uma-colher`.
Vídeo: `https://187-127-29-100.sslip.io/media/o-trator-que-so-liga-com-uma-colher/video.mp4`
34,4 s · 1080×1920 · 30 fps · 1032 quadros · 60,2 MB · voz Gemini · −14 LUFS.

## 7. O que ainda falta

- um autor de direção genérico (hoje o trator foi escrito à mão);
- aplicar o `picturePlan` como gate automático;
- mais capacidades de corpo (sentar, cair, carregar, exército);
- estações de câmera com `pos`/`aim`/`lens` livres, como no V1.2;
- QA de “o que a voz nomeia está no quadro” medido por quadro.
