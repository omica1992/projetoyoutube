import { NextRequest, NextResponse } from "next/server";
import { getProject, updateProject } from "@/lib/storage";
import { anexarPropsReais } from "@/lib/propsAuto";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Anexa objetos 3D realistas (Mint CC0) a um projeto já salvo.
 *
 * Chamado depois que o storyboard foi gerado e o projeto persistido, porque o
 * slug só existe nesse momento. Devolve o storyboard atualizado para a UI.
 *
 * Body: { slug, texto? }
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { slug?: string; texto?: string };
    if (!body.slug?.trim()) {
      return NextResponse.json({ error: "Informe o slug do projeto." }, { status: 400 });
    }

    const project = await getProject(body.slug);
    if (!project?.storyboard) {
      return NextResponse.json({ error: "Storyboard não encontrado." }, { status: 404 });
    }

    const texto =
      body.texto?.trim() ||
      [project.roteiro?.titulo, project.storyboard.titulo, ...(project.roteiro?.frases || [])]
        .filter(Boolean)
        .join(" ");

    const resultado = await anexarPropsReais(project.storyboard, project.slug, texto);

    if (resultado.adicionados) {
      await updateProject(project.slug, { storyboard: project.storyboard });
    }

    return NextResponse.json({
      ok: true,
      adicionados: resultado.adicionados,
      nomes: resultado.nomes,
      storyboard: project.storyboard,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao anexar objetos 3D." },
      { status: 500 }
    );
  }
}
