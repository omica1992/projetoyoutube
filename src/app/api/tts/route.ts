import { NextRequest, NextResponse } from "next/server";
import { getProject, saveMedia, updateProject } from "@/lib/storage";
import { synthesizeNarration, TtsKeyError, TtsQuotaError } from "@/lib/tts";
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
    const usouFrasesDoCliente = Array.isArray(body.frases) && body.frases.length > 0;
    const frases = usouFrasesDoCliente
      ? body.frases!.map((f) => String(f).trim()).filter(Boolean)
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
    // função em 60s e a síntese com 8 frases passava disso). Manda as frases
    // atuais também: antes o worker lia só o roteiro salvo e narrava um texto
    // antigo/teste quando o usuário tinha acabado de editar.
    if (RENDER_WORKER_URL) {
      if (usouFrasesDoCliente) {
        await updateProject(slug, {
          roteiro: { ...(project.roteiro || { titulo: project.titulo }), frases },
        });
      }
      const r = await fetch(`${RENDER_WORKER_URL}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, voz, frases }),
      });
      const data = (await r.json().catch(() => ({}))) as { error?: string; status?: string };
      if (!r.ok && r.status !== 202) {
        return NextResponse.json(
          { error: data.error || `Servidor de narração respondeu HTTP ${r.status}.` },
          { status: 502 }
        );
      }

      // Só enfileira: a Vercel Hobby corta a função em 60s e a narração leva
      // ~100s. O cliente acompanha em GET (mesmo padrão do render).
      return NextResponse.json({
        ok: true,
        remoto: true,
        status: data.status || "gerando",
        mensagem: "Narração enfileirada no servidor. Acompanhe em GET /api/tts?slug=...",
      });
    }

    const { wavBuffer, tempos, provider } = await synthesizeNarration(frases, voz, pausa);
    await saveMedia(slug, "voz.wav", wavBuffer, "audio/wav");

    // O áudio tem de casar com o roteiro do projeto: se o cliente mandou as
    // frases atuais, salva também o roteiro para não ficar tempos de um texto
    // e storyboard de outro.
    const roteiroAtualizado = usouFrasesDoCliente
      ? { ...(project.roteiro || { titulo: project.titulo }), frases }
      : project.roteiro;

    const updated = await updateProject(slug, {
      roteiro: roteiroAtualizado,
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
    const status =
      err instanceof TtsKeyError
        ? 400
        : err instanceof TtsQuotaError || /quota/i.test(mensagem)
          ? 429
          : 500;
    return NextResponse.json({ error: mensagem }, { status });
  }
}

/** GET /api/tts?slug=... — status da narração no worker (modo nuvem). */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug")?.trim();
  if (!slug) {
    return NextResponse.json({ error: "Informe o slug do projeto." }, { status: 400 });
  }

  if (RENDER_WORKER_URL) {
    const st = (await fetch(`${RENDER_WORKER_URL}/tts/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .catch(() => ({}))) as { status?: string; error?: string; progresso?: string };
    return NextResponse.json(st);
  }

  const project = await getProject(slug);
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({
    status: project.tempos ? "ok" : "vazio",
    duracao: project.tempos?.duracao || 0,
  });
}
