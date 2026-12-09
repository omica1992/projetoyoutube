import { NextRequest, NextResponse } from "next/server";
import { buscarModeloMint, baixarGlb, subirGlb, gravarGlbLocal, MintModel } from "@/lib/mintProps";
import { getProject, updateProject } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Busca um objeto 3D no catálogo CC0 do Mint, baixa o GLB e registra
 * no storyboard do projeto como modeloCustom.
 * Body: { slug, consulta, nome? } — nome é o label no storyboard.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      slug?: string;
      consulta?: string;
      nome?: string;
    };
    if (!body.slug?.trim() || !body.consulta?.trim()) {
      return NextResponse.json({ error: "Informe slug e consulta." }, { status: 400 });
    }

    const project = await getProject(body.slug);
    if (!project) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }

    const resultados: MintModel[] = await buscarModeloMint(body.consulta);
    if (!resultados.length) {
      return NextResponse.json(
        { error: `Nenhum modelo CC0 encontrado para "${body.consulta}".`, sugestoes: [] },
        { status: 404 }
      );
    }

    // melhor resultado + alternativas para o usuário escolher
    const alternativas = resultados.map((m) => ({
      slug: m.slug,
      nome: m.name,
      descricao: m.description,
      categoria: m.category,
      estilo: m.style,
      tamanhoKb: Math.round((m.glbBytes || 0) / 1024),
      url: m.url,
    }));

    const escolhido = resultados[0];
    const glb = await baixarGlb(escolhido);
    const fileName = `${escolhido.slug}.glb`;
    const propUrl = (await subirGlb(body.slug, fileName, glb)) || (await gravarGlbLocal(body.slug, fileName, glb));

    const nome = body.nome?.trim() || escolhido.name;
    const sbAtual = project.storyboard;
    const novoModelo = {
      id: `prop_${escolhido.slug.replace(/-/g, "_").slice(0, 24)}`,
      nome,
      onde: "fundo" as const,
      glbUrl: propUrl,
      fonte: `Mint CC0 (${escolhido.url})`,
      partes: [] as never[],
    };
    const modelosCustom = [...(sbAtual?.modelosCustom || []).filter((m) => m.nome !== nome), novoModelo];

    if (sbAtual) {
      await updateProject(body.slug, { storyboard: { ...sbAtual, modelosCustom } });
    }

    return NextResponse.json({
      ok: true,
      nome,
      glbUrl: propUrl,
      modelo: alternativas[0],
      alternativas: alternativas.slice(1),
      fonte: "mint.gg (CC0)",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao buscar objeto 3D." },
      { status: 500 }
    );
  }
}
