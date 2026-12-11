# Mídia no servidor (vídeo, voz e GLBs)

O Supabase continua guardando **os projetos** (JSON), mas os arquivos grandes
(vídeo, narração, checagem e GLBs) agora ficam no **VPS**, servidos por HTTPS.
Isso remove o limite de 50 MB do bucket e deixa o vídeo com URL estável.

## Endereço público

```
https://187-127-29-100.sslip.io/media/<slug>/<arquivo>
```

- `video.mp4`, `voz.wav`, `checagem.jpg` na raiz do projeto;
- `props/<modelo>.glb` para os objetos do Mint.

O hostname `187-127-29-100.sslip.io` resolve para o IP do VPS (sslip.io) e o
certificado é Let's Encrypt via Certbot (renovação automática).

## Fluxo

1. **Upload do navegador**: `POST /api/projects/<slug>/upload-url` devolve
   `{ mode: "server", signedUrl, token }`. O browser faz `PUT` direto no VPS
   com o header `X-Media-Token` (sem passar pela Vercel).
2. **Leitura**: `media-url` devolve a URL pública do VPS. `voz.wav` e
   `checagem.jpg` são pequenos e passam pelo proxy da Vercel; `video.mp4`
   redireciona para o VPS (suporta `Range` para o player).
3. **Narração**: o worker grava `voz.wav` direto em
   `/root/estudio-3d/media/<slug>/` e atualiza `tempos`/`estado` no Supabase.
4. **Props**: `mintProps` sobe o GLB para `/media/<slug>/props/` e devolve a
   URL do VPS; o motor 3D busca com CORS liberado.

## Segurança

- `GET` é público (URLs por slug, sem listagem).
- `PUT`/`DELETE` exigem token HMAC:
  `HMAC_SHA256(MEDIA_SECRET, "<slug>/<arquivo>/<exp>")`, validade de 15 min.
- Nginx libera CORS para `GET, HEAD, PUT, OPTIONS` e os headers
  `Content-Type`, `X-Media-Token`, `Range`.

## Variáveis

Na **Vercel** (produção):

```
MEDIA_SERVER_URL=https://187-127-29-100.sslip.io
MEDIA_SECRET=<segredo de 64 hex>
```

No **worker** (`/root/estudio-3d/engine/.env`):

```
MEDIA_DIR=/root/estudio-3d/media
MEDIA_PUBLIC_URL=https://187-127-29-100.sslip.io
MEDIA_SECRET=<o mesmo segredo>
```

`MEDIA_SERVER_URL` + `MEDIA_SECRET` ativam o modo `server` no `storage.ts`.
Sem eles, o app volta para Supabase/local.

## Operação

- Nginx: `/etc/nginx/sites-available/media` (proxy `/media/` e `/health`).
- Certificado: `certbot --nginx -d 187-127-29-100.sslip.io` (timer renova).
- Worker: `systemctl restart render-worker`.
- Disco: `/root/estudio-3d/media` (57 GB livres no VPS).
- Backup: `tar czf media-$(date +%F).tgz /root/estudio-3d/media`.

## Migração feita

O projeto `por-que-uma-colher-salvou-o-trator` foi migrado do Supabase para o
VPS (vídeo, voz, checagem e o GLB do trator). Novos projetos já nascem no
servidor.
