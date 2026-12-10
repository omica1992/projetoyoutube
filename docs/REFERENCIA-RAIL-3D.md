# Referência 3D do trilho (`engine/main.js`)

O vídeo do ChatGPT/RicksClips que usamos como benchmark foi feito com a
**referência que já existia no projeto**: o filme 3D do trilho em `engine/`.

## O que é

- `engine/main.js` — filme de referência: personagens 3D rigados, mundo de
  dunas/trilho, trem a vapor, acampamento, câmera contínua e legendas.
- `engine/world.js` — mundo: trilho, dormentes, trem, carroça, cabana, potes,
  dunas, postes e nuvens.
- `engine/stickrig.js` — personagens 3D (Xbot/Mixamo) com cabeça branca,
  rosto desenhado, roupas e membros noodle.
- `engine/post.js` — ACES, bloom, DOF, SMAA e N8AO.
- `engine/film/lines.json` + `engine/film/words.json` — texto e tempos.

## Como renderizar a referência

```bash
cd engine
node render.cjs out/referencia.mp4 720 1280 30 --film
```

`--film` carrega `engine/index.html` + `engine/main.js` em vez do
`render-main.js` genérico (o que gerava a “sala verde”).

Para um still:

```bash
node render.cjs out/ref.mp4 720 1280 30 --film --still=2
```

## O que isso significa para o produto

- O motor bom não é o `public/cartoon-engine`; é o `engine/` do trilho.
- O `render-main.js` genérico (escritório) era o fallback errado e não deve
  ser usado para o estilo RicksClips.
- Para usar esse motor em histórias novas, precisamos de um **template de
  shots** (trilho/estrada/história) que receba roteiro + tempos, em vez do
  filme fixo em vietnamita.
- O `public/cartoon-engine` continua útil para cenários variados e cartões,
  mas o acabamento do trilho é o alvo.

## Próximo passo recomendado

1. Fazer um piloto de 30 s em português com o mundo do trilho e o elenco 3D.
2. Reaproveitar as regras de roteiro/estilo do `Xbruza/ricksclips-style-kit`
   (MIT) para o gancho, ritmo e QA.
3. Se o piloto passar, transformar em um modo “Cinemático 3D” no app, com
   template de shots e render no servidor (Chrome + ffmpeg).
