import { NextRequest, NextResponse } from "next/server";
import { getProject } from "@/lib/storage";
import { buildRenderScript } from "@/lib/renderScript";

export const runtime = "nodejs";

/** Roteiro no formato que o motor 3D consome (lido por engine/render-main.js). */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const project = await getProject(slug);
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }

  const script = buildRenderScript(project);
  if (!script) {
    return NextResponse.json({ error: "O projeto ainda não tem roteiro." }, { status: 400 });
  }

  return NextResponse.json(script);
}
