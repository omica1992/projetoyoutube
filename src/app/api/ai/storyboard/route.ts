import { NextRequest, NextResponse } from "next/server";
import { generateStoryboard } from "@/lib/ai";
import { ESTILOS_VIDEO, EstiloVideoId } from "@/lib/vocabulary";
import { anexarPropsReais } from "@/lib/propsAuto";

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

    // Texto completo da história: título + pedido + falas. É dele que saem os
    // objetos 3D reais (carro, caminhão, árvore...) do catálogo CC0.
    const textoProps = [body.titulo?.trim(), body.pedido, ...frases].filter(Boolean).join(" ");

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
            if (body.slug) {
              send("stage", { step: 5, total: 5, label: "Escolhendo objetos 3D realistas (CC0)..." });
              const props = await anexarPropsReais(result.storyboard, body.slug, textoProps);
              if (props.adicionados) {
                send("stage", {
                  step: 5,
                  total: 5,
                  label: `${props.adicionados} objeto(s) 3D realistas: ${props.nomes.join(", ")}`,
                });
              }
            }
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

    // Objetos 3D realistas: lê o texto da história, escolhe o kit de cena e
    // baixa do Mint os GLBs PBR dos objetos citados (best-effort).
    if (body.slug) {
      try {
        await anexarPropsReais(result.storyboard, body.slug, textoProps);
      } catch {
        // props automáticos são best-effort
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar storyboard." },
      { status: 500 }
    );
  }
}
