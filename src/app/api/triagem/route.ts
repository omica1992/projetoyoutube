import { NextRequest, NextResponse } from "next/server";
import { getProject, listProjects, updateProject } from "@/lib/storage";
import { gerarGanchos } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Triagem editorial dos roteiros existentes pelo método MrBeast.
 * Com ?slug=... gera 5 ganchos novos para um projeto específico.
 * Sem parâmetro, lista todos os projetos com o gancho atual (frase 1)
 * e o primeiro plano para revisão manual ou re-geração.
 */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  const projects = await listProjects();

  if (slug) {
    const p = projects.find((x) => x.slug === slug);
    if (!p) return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    const frase1 = p.roteiro?.frases?.[0] || "";
    try {
      const { ganchos } = await gerarGanchos(`${p.titulo} — frase atual: "${frase1}"`);
      return NextResponse.json({
        slug,
        titulo: p.titulo,
        ganchoAtual: frase1,
        ganchosNovos: ganchos,
      });
    } catch (err) {
      return NextResponse.json(
        { slug, titulo: p.titulo, ganchoAtual: frase1, error: err instanceof Error ? err.message : "Falha na IA." },
        { status: 500 }
      );
    }
  }

  const triagem = projects.map((p) => ({
    slug: p.slug,
    titulo: p.titulo,
    ganchoAtual: p.roteiro?.frases?.[0]?.slice(0, 140) || "(sem roteiro)",
    temStoryboard: Boolean(p.storyboard),
    temVideo: Boolean(p.estado?.temVideo),
    tempos: p.tempos?.duracao || null,
    criadoEm: p.createdAt,
  }));

  return NextResponse.json({ total: triagem.length, projetos: triagem });
}

/** Aplica um gancho novo como frase 1 do roteiro do projeto. */
export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { slug?: string; gancho?: string };
    if (!body.slug?.trim() || !body.gancho?.trim()) {
      return NextResponse.json({ error: "Informe slug e gancho." }, { status: 400 });
    }
    const project = await getProject(body.slug);
    if (!project?.roteiro) {
      return NextResponse.json({ error: "Projeto sem roteiro." }, { status: 404 });
    }
    const frases = [...project.roteiro.frases];
    frases[0] = body.gancho.trim();
    const updated = await updateProject(body.slug, {
      roteiro: { ...project.roteiro, frases, titulo: project.roteiro.titulo },
    });
    if (!updated) {
      return NextResponse.json({ error: "Falha ao atualizar." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, ganchoNovo: frases[0] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao aplicar gancho." },
      { status: 500 }
    );
  }
}
