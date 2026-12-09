import { NextRequest, NextResponse } from "next/server";
import {
  createSignedMediaUrl,
  getProject,
  isAllowedMedia,
  isSupabaseStorage,
} from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const file = req.nextUrl.searchParams.get("file") || "";
    if (!isAllowedMedia(file)) {
      return NextResponse.json({ error: "Arquivo de mídia inválido." }, { status: 400 });
    }

    const project = await getProject(slug);
    if (!project) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }

    if (!isSupabaseStorage()) {
      return NextResponse.json({
        url: `/api/projects/${project.slug}/media/${file}`,
        mode: "local",
      });
    }

    const url = await createSignedMediaUrl(project.slug, file);
    if (!url) {
      return NextResponse.json({ error: "Mídia não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ url, mode: "supabase" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar URL de mídia." },
      { status: 500 }
    );
  }
}
