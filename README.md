# Estúdio 3D

Estúdio web completo para criação de vídeos verticais animados (**1080×1920, 30 fps, MP4**) com motor **100% 3D em Three.js**, roteiro e storyboard estruturados com **OpenCode Go**, narração com **Google AI Studio (Gemini TTS)** e render cinematográfico via Chrome headless + ffmpeg.

## Fluxo do Estúdio
1. **Ideia**: descreva o tema ou gere 10 ideias com IA.
2. **Roteiro**: edite título e frases com contagem de palavras e duração estimada (~2 palavras/s).
3. **Storyboard**: ajuste cenário, clima, estilo visual, elenco 3D, planos de câmera, ações, expressões e iluminação.
4. **Vídeo**: sintetize a narração e exporte o MP4 `1080×1920` (30 fps) com o motor de cena 3D.

## Estilos de produção

Todo vídeo usa o mesmo padrão RicksClips: cenário 3D rico, elenco 3D, multidão,
legenda palavra por palavra e ritmo de ~2 palavras/s. O seletor **Estilo** define
apenas a duração:

- **RicksClips 30s**: 30 s, 10–14 planos.
- **RicksClips 60s**: 60 s, 15–20 planos.
- **RicksClips 90s**: 90 s, 20–28 planos.

O guia completo (fórmula de história, visual, QA e o que ainda falta) está em
[`docs/ESTILO-RICKSCLIPS.md`](docs/ESTILO-RICKSCLIPS.md).

## Catálogo de cenas e objetos 3D realistas

O storyboard escolhe automaticamente um **kit de cena** (estrada, cidade,
floresta, laboratório, fazenda...) e baixa do acervo CC0 do **Mint** os GLBs
PBR dos objetos citados na história — carro, caminhão, trem, vaca, árvore,
microscópio — com altura real em metros. São ~7.550 modelos `realistic` no
acervo, ~19 mil triângulos e ~2 MB por GLB.

- Catálogo e regras: `src/lib/kitsCena.ts`
- Busca/download: `src/lib/mintProps.ts`
- Pipeline no storyboard: `src/lib/propsAuto.ts`
- Documentação: [`docs/CATALOGO-KITS-3D.md`](docs/CATALOGO-KITS-3D.md)

Inspecione o acervo sem gerar vídeo:

```
GET /api/props/catalogo?q=carro&glb=1
```

## Mídia no servidor

Vídeo, narração, checagem e GLBs ficam no **VPS** (`/root/estudio-3d/media`),
servidos por HTTPS em `https://187-127-29-100.sslip.io/media/<slug>/...`.
O Supabase guarda só os projetos (JSON). Isso remove o limite de 50 MB do
bucket e deixa o vídeo com URL estável. Upload é direto do navegador para o
VPS com token HMAC; o worker grava a voz e o vídeo direto no disco.

- Arquitetura e operação: [`docs/MIDIA-SERVIDOR.md`](docs/MIDIA-SERVIDOR.md)
- Variáveis: `MEDIA_SERVER_URL`, `MEDIA_SECRET` (Vercel) e
  `MEDIA_DIR`, `MEDIA_PUBLIC_URL` (worker).

## Motor de render (`engine/`)

Os personagens são rigados com `stickrig.js` (cabeça branca chapada, corpo em pera, membros noodle e mãos em luva). A luz e o acabamento usam ACES, bloom, DOF e SMAA (`post.js`). O roteiro do projeto vira `script.json` e cada fala tem elenco, humor e enquadramento próprios (`scene.js`).

O render roda no servidor: `engine/render.cjs` abre o Chrome headless, chama `window.frame(t)` quadro a quadro, encoda com ffmpeg e adiciona a narração ao final. Ele divide os quadros em até 3 processos paralelos e concatena as partes.

Requisitos: Node 18+, Chrome/Chromium e `ffmpeg` no PATH.

```bash
cd engine && npm install
node render.cjs out/video.mp4 1080 1920 30 --proj=<slug>
```

> Em 4 núcleos, ~34 s de vídeo levam cerca de 2,5 min em 360p e ~15 min em 1080p. O gargalo é a GPU, então mais processos ajudam pouco.


## Como rodar localmente

1. Instale as dependências (caso ainda não tenha rodado):
```bash
npm install
```

2. Crie seu arquivo `.env.local` a partir do `.env.example`:
```bash
cp .env.example .env.local
```
Preencha no `.env.local`:
- `OPENCODE_API_KEY`: sua chave da OpenCode Go (`https://opencode.ai/zen/go/v1`)
- `GEMINI_API_KEY`: sua chave do Google AI Studio (`gemini-2.5-flash-preview-tts`)

> Sem chaves configuradas, o estúdio funciona em **Modo Demonstração** para roteiro/storyboard e o motor 3D continua renderizando, mas a narração real exige `GEMINI_API_KEY` — o app não grava áudio de teste como se fosse voz.

3. Inicie o servidor de desenvolvimento:
```bash
npm run dev
```
Acesse **http://localhost:3000**.

## Subindo na Vercel + Supabase

1. Crie um projeto no **Supabase** e execute `supabase/schema.sql` no SQL Editor (cria a tabela `projects` e o bucket público `studio-media`).
2. Na **Vercel**, importe o repositório e configure as mesmas variáveis do `.env.example` (incluindo `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`).
3. Faça o deploy. Todas as chaves ficam exclusivamente nas API Routes server-side.
