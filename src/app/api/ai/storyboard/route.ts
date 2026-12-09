import { NextRequest, NextResponse } from "next/server";
import { generateStoryboard } from "@/lib/ai";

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
    };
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
              (step, total, label) => send("stage", { step, total, label })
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
      body.cenarioCustom || ""
    );
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar storyboard." },
      { status: 500 }
    );
  }
}
