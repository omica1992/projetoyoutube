import { NextRequest, NextResponse } from "next/server";
import { generateStoryboard } from "@/lib/ai";
import { ESTILOS_VIDEO, EstiloVideoId } from "@/lib/vocabulary";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      titulo?: string;
      frases?: string[];
      pedido?: string;
      modelo?: string;
      cenarioCustom?: string;
      slug?: string;
      estiloVideo?: string;
    };
    const estiloVideo: EstiloVideoId =
      body.estiloVideo && body.estiloVideo in ESTILOS_VIDEO
        ? (body.estiloVideo as EstiloVideoId)
        : "estudio";
    const frases = Array.isArray(body.frases)
      ? body.frases.map((f) => String(f).trim()).filter(Boolean)
      : [];
    if (!frases.length) {
      return NextResponse.json({ error: "Envie ao menos uma frase no roteiro." }, { status: 400 });
    }

    const wantStream =
      req.nextUrl.searchParams.get("stream") === "1" ||
      (req.headers.get("accept") || "").includes("text/event-stream");

    if (wantStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (event: string, data: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          };
          try {
            const result = await generateStoryboard(
              body.titulo?.trim() || "História 3D",
              frases,
              body.pedido || "",
              body.modelo,
              body.cenarioCustom || "",
              (step, total, label) => send("stage", { step, total, label }),
              estiloVideo
            );
            send("done", result);
          } catch (err) {
            send("error", {
              error: err instanceof Error ? err.message : "Falha ao gerar storyboard.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const result = await generateStoryboard(
      body.titulo?.trim() || "História 3D",
      frases,
      body.pedido || "",
      body.modelo,
      body.cenarioCustom || "",
      undefined,
      estiloVideo
    );

    // Props automáticos: extrai objetos citados nas frases e busca GLB CC0
    // no Mint para o objeto-herói (best-effort; nunca quebra o storyboard).
    try {
      const { buscarModeloMint, baixarGlb, subirGlb, gravarGlbLocal } = await import("@/lib/mintProps");
      const texto = frases.join(" ").toLowerCase();
      const CANDIDATOS = [
        ["tanque", "tank"],
        ["carro", "car"],
        ["caminhão", "truck"],
        ["ambulância", "ambulance"],
        ["trem", "locomotiva", "train"],
        ["avião", "airplane", "plane"],
        ["barco", "navio", "boat", "ship"],
        ["foguete", "cohete", "rocket"],
        ["astronauta", "astronaut"],
        ["laboratório", "laboratory"],
        ["farol", "lighthouse"],
        ["cadeira", "chair"],
        ["mesa", "table"],
        ["computador", "computer"],
        ["teclado", "keyboard"],
        ["livro", "book"],
        ["cafeteira", "coffee machine"],
        ["microscópio", "microscope"],
        ["capacete", "helmet"],
        ["bicicleta", "bicycle"],
        ["moto", "motorcycle"],
        ["colher", "spoon"],
        ["cama", "bed"],
        ["árvore", "tree"],
      ] as const;
      const achados: string[] = [];
      for (const termos of CANDIDATOS) {
        if (termos.some((t) => texto.includes(t))) {
          achados.push(termos[termos.length - 1]); // termo em inglês para busca
          if (achados.length >= 3) break; // máx 3 props por vídeo
        }
      }
      if (achados.length && body.slug) {
        const project = await (await import("@/lib/storage")).getProject(body.slug);
        if (project) {
          const propsNovos: Array<{ nome: string; glbUrl: string; onde: string }> = [];
          for (const termo of achados.slice(0, 2)) {
            try {
              const modelos = await buscarModeloMint(termo);
              if (!modelos.length) continue;
              const glb = await baixarGlb(modelos[0]);
              const fileName = `${modelos[0].slug}.glb`;
              const glbUrl =
                (await subirGlb(body.slug, fileName, glb)) ||
                (await gravarGlbLocal(body.slug, fileName, glb));
              propsNovos.push({ nome: modelos[0].name, glbUrl, onde: "fundo" });
            } catch {
              // prop individual é best-effort
            }
          }
          if (propsNovos.length) {
            const sb = result.storyboard;
            sb.props = propsNovos as never;
            if (Array.isArray(sb.modelosCustom)) {
              sb.modelosCustom.push(
                ...propsNovos.map((p) => ({
                  id: `prop_${p.nome.toLowerCase().replace(/\W+/g, "_").slice(0, 20)}`,
                  nome: p.nome,
                  onde: "fundo" as const,
                  partes: [] as never[],
                  glbUrl: p.glbUrl,
                  fonte: "mint.gg (CC0)",
                }))
              );
            }
          }
        }
      }
    } catch {
      // props automáticos são best-effort
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar storyboard." },
      { status: 500 }
    );
  }
}
