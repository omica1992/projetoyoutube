import { NextRequest, NextResponse } from "next/server";
import {
  createSignedUploadUrl,
  getProject,
  getStorageMode,
  isAllowedMedia,
} from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const project = await getProject(slug);
    if (!project) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }

    const body = (await req.json().catch(() => ({}))) as { file?: string };
    const file = String(body.file || "");
    if (!isAllowedMedia(file)) {
      return NextResponse.json({ error: "Arquivo de mídia inválido." }, { status: 400 });
    }

    if (getStorageMode() === "local") {
      return NextResponse.json({
        mode: "local",
        url: `/api/projects/${project.slug}/media/${file}`,
      });
    }

    const signed = await createSignedUploadUrl(project.slug, file);
    return NextResponse.json({ mode: getStorageMode(), ...signed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao preparar upload." },
      { status: 500 }
    );
  }
}
