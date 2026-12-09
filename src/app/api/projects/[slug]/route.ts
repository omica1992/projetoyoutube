import { NextRequest, NextResponse } from "next/server";
import { deleteProject, getProject, saveProject } from "@/lib/storage";
import { ProjectData } from "@/lib/vocabulary";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const project = await getProject(slug);
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ project });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const current = await getProject(slug);
    if (!current) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }
    const patch = (await req.json().catch(() => ({}))) as Partial<ProjectData>;
    const updated = await saveProject({
      ...current,
      titulo: patch.titulo ?? current.titulo,
      pedido: patch.pedido ?? current.pedido,
      formato: patch.formato ?? current.formato,
      cenarioCustom: patch.cenarioCustom !== undefined ? patch.cenarioCustom : current.cenarioCustom,
      roteiro: patch.roteiro !== undefined ? patch.roteiro : current.roteiro,
      storyboard: patch.storyboard !== undefined ? patch.storyboard : current.storyboard,
      tempos: patch.tempos !== undefined ? patch.tempos : current.tempos,
      estado: patch.estado ? { ...current.estado, ...patch.estado } : current.estado,
    });
    return NextResponse.json({ project: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao atualizar projeto." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const apagado = await deleteProject(slug);
    if (!apagado) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao apagar projeto." },
      { status: 500 }
    );
  }
}
