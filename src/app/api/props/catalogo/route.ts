import { NextRequest, NextResponse } from "next/server";
import { CATALOGO_OBJETOS, KITS_CENA, normalizarTexto } from "@/lib/kitsCena";
import { buscarModeloMint } from "@/lib/mintProps";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Catálogo de cena e objetos 3D realistas (Mint CC0).
 *
 * GET /api/props/catalogo            → kits + objetos disponíveis
 * GET /api/props/catalogo?q=carro    → objetos do catálogo que casam com "carro"
 * GET /api/props/catalogo?glb=carro  → busca modelos reais no Mint e devolve
 *                                      nome, categoria, tamanho e link do GLB
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const glb = (req.nextUrl.searchParams.get("glb") || "").trim();

  if (!q && !glb) {
    return NextResponse.json({
      kits: KITS_CENA.map((k) => ({ id: k.id, nome: k.nome, cenario: k.cenario, props: k.propsBase, shots: k.shots })),
      objetos: CATALOGO_OBJETOS.map((o) => ({
        id: o.id,
        nome: o.nome,
        categoria: o.categoria,
        consulta: o.consulta,
        altura: o.altura,
      })),
      total: CATALOGO_OBJETOS.length,
      fonte: "mint.gg/free-3d-models (CC0)",
    });
  }

  const alvo = normalizarTexto(q || glb);
  const objetos = CATALOGO_OBJETOS.filter((o) =>
    [o.id, o.nome, o.consulta, ...o.palavras].some((t) => normalizarTexto(t).includes(alvo))
  );

  if (!glb || !objetos.length) {
    return NextResponse.json({ objetos, modelos: [] });
  }

  const obj = objetos[0];
  try {
    const modelos = await buscarModeloMint(obj.consulta, {
      categoria: obj.categoria || undefined,
      estilo: "realistic",
      limite: 6,
      maxKb: 8_000,
      evitar: obj.evitar,
    });
    return NextResponse.json({
      objetos,
      modelos: modelos.map((m) => ({
        slug: m.slug,
        nome: m.name,
        categoria: m.category,
        estilo: m.style,
        tamanhoKb: Math.round((m.glbBytes || 0) / 1024),
        triangulos: m.triangles || null,
        pagina: m.url,
        glbUrl: m.downloadUrl,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { objetos, modelos: [], error: err instanceof Error ? err.message : "Falha ao buscar modelos." },
      { status: 502 }
    );
  }
}
