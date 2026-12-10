import { NextRequest, NextResponse } from "next/server";
import { deleteAllProjects, generateUniqueSlug, listProjects, saveProject } from "@/lib/storage";
import { ProjectData, ScriptData, Storyboard, TimingsData } from "@/lib/vocabulary";

export const runtime = "nodejs";

/** Apaga todos os projetos. Precisa ?tudo=sim para não disparar por acidente. */
export async function DELETE(req: NextRequest) {
  if (req.nextUrl.searchParams.get("tudo") !== "sim") {
    return NextResponse.json({ error: "Confirme com ?tudo=sim." }, { status: 400 });
  }
  try {
    const apagados = await deleteAllProjects();
    return NextResponse.json({ ok: true, apagados });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao apagar projetos." },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const projects = await listProjects();
    return NextResponse.json({ projects });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao listar projetos." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      titulo?: string;
      pedido?: string;
      formato?: ProjectData["formato"];
      cenarioCustom?: string;
      roteiro?: ScriptData | null;
      storyboard?: Storyboard | null;
      tempos?: TimingsData | null;
      estado?: ProjectData["estado"];
    };

    const titulo = body.titulo?.trim() || body.roteiro?.titulo?.trim() || body.pedido?.trim().slice(0, 48) || "Novo Vídeo 3D";
    const slug = await generateUniqueSlug(titulo);
    const now = new Date().toISOString();

    const project: ProjectData = {
      slug,
      titulo,
      pedido: body.pedido?.trim() || "",
      formato: body.formato,
      cenarioCustom: body.cenarioCustom,
      roteiro: body.roteiro ?? null,
      storyboard: body.storyboard ?? null,
      tempos: body.tempos ?? null,
      estado: {
        ...(body.estado || {}),
        etapa: body.storyboard ? "storyboard" : body.roteiro ? "roteiro" : "ideia",
      },
      createdAt: now,
      updatedAt: now,
    };

    const saved = await saveProject(project);
    return NextResponse.json({ project: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar projeto." },
      { status: 500 }
    );
  }
}
