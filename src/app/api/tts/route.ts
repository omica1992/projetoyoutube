import { NextRequest, NextResponse } from "next/server";
import { getProject, saveMedia, updateProject } from "@/lib/storage";
import { synthesizeNarration, TtsQuotaError } from "@/lib/tts";
import { GeminiVoiceId, VOZES_GEMINI } from "@/lib/vocabulary";

export const runtime = "nodejs";
export const maxDuration = 300;

const VALID_VOICES = new Set(VOZES_GEMINI.map((v) => v.id));

const RENDER_WORKER_URL = process.env.RENDER_WORKER_URL || "";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      slug?: string;
      frases?: string[];
      voz?: string;
      pausa?: number;
    };

    const slug = body.slug?.trim();
    if (!slug) {
      return NextResponse.json({ error: "Informe o slug do projeto." }, { status: 400 });
    }

    const project = await getProject(slug);
    if (!project) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }

    const frasesRoteiro = project.roteiro?.frases || [];
    const frases =
      Array.isArray(body.frases) && body.frases.length
        ? body.frases.map((f) => String(f).trim()).filter(Boolean)
        : frasesRoteiro;

    if (!frases.length) {
      return NextResponse.json({ error: "O roteiro não possui frases para narrar." }, { status: 400 });
    }

    // Guarda: nunca gravar tempos menores que o roteiro do projeto — um teste
    // com 1 frase apagaria os timings das 8 frases reais (aconteceu no ar).
    if (frasesRoteiro.length > 0 && frases.length < frasesRoteiro.length) {
      return NextResponse.json(
        {
          error: `Recusado: a narração pedida tem ${frases.length} frase(s) mas o roteiro tem ${frasesRoteiro.length}. Passe todas as frases (ou nenhuma para usar o roteiro).`,
        },
        { status: 400 }
      );
    }

    const voz: GeminiVoiceId = VALID_VOICES.has(body.voz as GeminiVoiceId)
      ? (body.voz as GeminiVoiceId)
      : "Kore";
    const pausa = typeof body.pausa === "number" ? Math.max(0.05, Math.min(1.0, body.pausa)) : 0.22;

    // Modo nuvem: o worker do servidor gera a narração (a Vercel Hobby corta a
    // função em 60s e a síntese com 8 frases passava disso).
    if (RENDER_WORKER_URL) {
      const r = await fetch(`${RENDER_WORKER_URL}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, voz }),
      });
      const data = (await r.json().catch(() => ({}))) as { error?: string; status?: string };
      if (!r.ok && r.status !== 202) {
        return NextResponse.json(
          { error: data.error || `Servidor de narração respondeu HTTP ${r.status}.` },
          { status: 502 }
        );
      }

      // Acompanha até o worker gravar o áudio no projeto.
      const t0 = Date.now();
      for (;;) {
        await new Promise((res) => setTimeout(res, 3000));
        const st = (await fetch(`${RENDER_WORKER_URL}/tts/${encodeURIComponent(slug)}`)
          .then((x) => x.json())
          .catch(() => ({}))) as { status?: string; error?: string; progresso?: string };
        if (st.status === "erro") {
          return NextResponse.json(
            { error: `A narração falhou no servidor: ${st.error || "sem detalhe."}` },
            { status: 500 }
          );
        }
        if (st.status === "ok") break;
        if (Date.now() - t0 > 8 * 60 * 1000) {
          return NextResponse.json(
            { error: "A narração não terminou em 8 minutos. Verifique o worker no servidor." },
            { status: 504 }
          );
        }
      }

      const atualizado = await getProject(slug);
      if (!atualizado) {
        return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
      }
      return NextResponse.json({
        tempos: atualizado.tempos,
        audioUrl: `/api/projects/${slug}/media/voz.wav?t=${Date.now()}`,
        provider: atualizado.estado?.providerVoz || "Google AI Studio (servidor)",
      });
    }

    const { wavBuffer, tempos, provider } = await synthesizeNarration(frases, voz, pausa);
    await saveMedia(slug, "voz.wav", wavBuffer, "audio/wav");

    const updated = await updateProject(slug, {
      tempos,
      estado: {
        voz,
        providerVoz: provider,
        temAudio: true,
      },
    });
    if (!updated) {
      return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    }

    return NextResponse.json({
      tempos: updated.tempos,
      audioUrl: `/api/projects/${updated.slug}/media/voz.wav?t=${Date.now()}`,
      provider,
    });
  } catch (err) {
    const mensagem = err instanceof Error ? err.message : "Falha ao gerar voz.";
    const status = err instanceof TtsQuotaError || /quota/i.test(mensagem) ? 429 : 500;
    return NextResponse.json({ error: mensagem }, { status });
  }
}
