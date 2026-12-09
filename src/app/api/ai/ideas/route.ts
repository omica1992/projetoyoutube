import { NextRequest, NextResponse } from "next/server";
import { generateIdeas } from "@/lib/ai";
import { FORMATOS, FormatoId } from "@/lib/vocabulary";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      tema?: string;
      modelo?: string;
      formato?: string;
    };
    const formato: FormatoId | undefined =
      body.formato && body.formato in FORMATOS ? (body.formato as FormatoId) : undefined;
    const result = await generateIdeas(body.tema || "", body.modelo, formato);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar ideias." },
      { status: 500 }
    );
  }
}
