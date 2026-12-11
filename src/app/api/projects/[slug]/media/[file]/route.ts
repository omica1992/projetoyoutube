import { NextRequest, NextResponse } from "next/server";
import {
  createSignedMediaUrl,
  getProject,
  getStorageMode,
  readMedia,
  saveMedia,
  saveProject,
} from "@/lib/storage";

export const runtime = "nodejs";

const MIME: Record<string, string> = {
  "voz.wav": "audio/wav",
  "video.mp4": "video/mp4",
  "checagem.jpg": "image/jpeg",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string; file: string }> }
) {
  const { slug, file } = await context.params;
  const contentType = MIME[file];
  if (!contentType) {
    return NextResponse.json({ error: "Arquivo não permitido." }, { status: 400 });
  }
  if (getStorageMode() !== "local" && file !== "video.mp4") {
    const buf = await readMedia(slug, file);
    if (!buf) return NextResponse.json({ error: "Mídia não encontrada." }, { status: 404 });
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buf.length),
        "Cache-Control": "no-store",
      },
    });
  }
  if (getStorageMode() !== "local") {
    const url = await createSignedMediaUrl(slug, file);
    if (url) {
      const res = NextResponse.redirect(url);
      res.headers.set("Access-Control-Allow-Origin", "*");
      return res;
    }
  }
  const buf = await readMedia(slug, file);
  if (!buf) {
    return NextResponse.json({ error: "Mídia não encontrada." }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buf.length),
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string; file: string }> }
) {
  try {
    const { slug, file } = await context.params;
    const contentType = MIME[file];
    if (!contentType) {
      return NextResponse.json({ error: "Arquivo não permitido." }, { status: 400 });
    }
    const project = await getProject(slug);
    if (!project) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }

    const ab = await req.arrayBuffer();
    const buf = Buffer.from(ab);
    if (!buf.length) {
      return NextResponse.json({ error: "Arquivo vazio." }, { status: 400 });
    }

    await saveMedia(slug, file, buf, contentType);
    if (file === "video.mp4") {
      await saveProject({
        ...project,
        estado: {
          ...project.estado,
          temVideo: true,
          ultimaExportacao: new Date().toISOString(),
        },
      });
    }

    return NextResponse.json({
      ok: true,
      url: `/api/projects/${project.slug}/media/${file}?t=${Date.now()}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao salvar mídia." },
      { status: 500 }
    );
  }
}
