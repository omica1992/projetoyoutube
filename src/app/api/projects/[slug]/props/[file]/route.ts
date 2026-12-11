import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const DATA_ROOT = path.join(process.cwd(), ".data", "projects");
const BUCKET = "studio-media";

/**
 * Serve os GLBs de props (modelos CC0 do Mint) do projeto.
 *
 * Em produção o arquivo fica no bucket privado `studio-media`; baixamos com a
 * service role e devolvemos pelo nosso domínio. Assim o motor 3D carrega o GLB
 * sem CORS e sem URL assinada expirando no meio do render.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string; file: string }> }
) {
  const { slug, file } = await context.params;
  if (!file.endsWith(".glb") || slug.includes("..") || file.includes("..") || file.includes("/")) {
    return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
  }

  const mediaBase = (process.env.MEDIA_SERVER_URL || "").replace(/\/+$/, "");
  if (mediaBase) {
    return NextResponse.redirect(`${mediaBase}/media/${slug}/props/${file}`);
  }

  const headers = {
    "Content-Type": "model/gltf-binary",
    "Cache-Control": "public, max-age=86400",
  };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    try {
      const sb = createClient(url, key, { auth: { persistSession: false } });
      const { data, error } = await sb.storage.from(BUCKET).download(`${slug}/props/${file}`);
      if (!error && data) {
        const buf = Buffer.from(await data.arrayBuffer());
        return new NextResponse(new Uint8Array(buf), {
          status: 200,
          headers: { ...headers, "Content-Length": String(buf.length) },
        });
      }
    } catch {
      // cai para o disco local
    }
  }

  try {
    const buf = await fs.readFile(path.join(DATA_ROOT, slug, "props", file));
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: { ...headers, "Content-Length": String(buf.length) },
    });
  } catch {
    return NextResponse.json({ error: "Prop não encontrada." }, { status: 404 });
  }
}
