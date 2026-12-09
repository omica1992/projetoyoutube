# Deploy: Vercel + Supabase

## 1. Supabase
1. Crie o projeto no Supabase.
2. Rode `supabase/schema.sql` no SQL Editor. O bucket `studio-media` fica **privado**; o app usa URLs assinadas.
3. Em **Project Settings > API**, copie:
   - Project URL
   - `service_role` key (nunca exponha no browser)

## 2. Vercel
Importe o repositório e configure:

```env
OPENCODE_API_KEY=...
OPENCODE_BASE_URL=https://opencode.ai/zen/go/v1
OPENCODE_MODEL=deepseek-v4.1-flash

GEMINI_API_KEY=...
GEMINI_TTS_MODEL=gemini-2.5-flash-preview-tts

NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...

# opcional: protege o app com uma senha
STUDIO_PASSWORD=uma-senha-forte
```

## 3. Limites importantes

### Duração das funções
O roteiro leva ~120 s, o storyboard ~170 s e o TTS ~85 s. As rotas usam `maxDuration = 300`, o que funciona na **Vercel Pro**. Na **Hobby** o limite é 60 s: é preciso dividir a geração em chamadas menores ou rodar um worker separado (Railway/Fly/VPS) para IA/TTS.

### Upload de MP4
A Vercel limita request a **4,5 MB**. O app já usa upload direto para o Supabase via URL assinada (`/api/projects/[slug]/upload-url`), então o MP4 de ~60 MB não passa pela função da Vercel.

### Leitura de mídia
O app pede URL assinada em `/api/projects/[slug]/media-url?file=...`; o bucket não é público. Para links permanentes, aumente o `expiresIn` ou regenere a URL.

### Render
O render é **no navegador** (WebCodecs + GPU). Use Chrome/Edge desktop. Não há Chrome/ffmpeg na Vercel.

## 4. Banco
O schema atual é single-tenant (sem `user_id`). Para multiusuário:
- adicione `user_id uuid references auth.users(id)`;
- ative RLS em `projects`;
- troque o service role por cliente autenticado nas rotas;
- use `STUDIO_PASSWORD` apenas como proteção temporária.
