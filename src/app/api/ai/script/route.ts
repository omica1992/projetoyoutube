import { NextRequest, NextResponse } from "next/server";
import { generateScript } from "@/lib/ai";
import { ESTILOS_VIDEO, EstiloVideoId, FORMATOS, FormatoId } from "@/lib/vocabulary";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      pedido?: string;
      duracaoAlvo?: number;
      modelo?: string;
      formato?: string;
      cenarioCustom?: string;
      estiloVideo?: string;
    };
    if (!body.pedido?.trim()) {
      return NextResponse.json({ error: "Informe o pedido do vídeo." }, { status: 400 });
    }

    const formato: FormatoId =
      body.formato && body.formato in FORMATOS ? (body.formato as FormatoId) : "automatico";
    const estiloVideo: EstiloVideoId =
      body.estiloVideo && body.estiloVideo in ESTILOS_VIDEO
        ? (body.estiloVideo as EstiloVideoId)
        : "estudio";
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
            const result = await generateScript(
              body.pedido!,
              body.duracaoAlvo || 30,
              body.modelo,
              formato,
              body.cenarioCustom || "",
              (step, total, label) => send("stage", { step, total, label }),
              estiloVideo
            );
            send("done", result);
          } catch (err) {
            send("error", {
              error: err instanceof Error ? err.message : "Falha ao gerar roteiro.",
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

    const result = await generateScript(
      body.pedido,
      body.duracaoAlvo || 30,
      body.modelo,
      formato,
      body.cenarioCustom || "",
      undefined,
      estiloVideo
    );
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar roteiro." },
      { status: 500 }
    );
  }
}
