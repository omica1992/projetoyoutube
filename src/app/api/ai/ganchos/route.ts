import { NextRequest, NextResponse } from "next/server";
import { gerarGanchos } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 120;

/** 5 variantes de gancho (método MrBeast) para um tema ou frase de roteiro. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { tema?: string; modelo?: string };
    if (!body.tema?.trim()) {
      return NextResponse.json({ error: "Informe o tema." }, { status: 400 });
    }
    const result = await gerarGanchos(body.tema, body.modelo);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao gerar ganchos." },
      { status: 500 }
    );
  }
}
