/** Cliente de narração: enfileira no servidor e acompanha o status. */

export interface ResultadoTts {
  tempos: unknown;
  audioUrl: string;
  provider: string;
}

export async function gerarNarracaoCompleta(
  slug: string,
  frases: string[],
  voz: string,
  onFase?: (fase: string) => void
): Promise<ResultadoTts> {
  const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug, frases, voz }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    remoto?: boolean;
    tempos?: unknown;
    audioUrl?: string;
    provider?: string;
    error?: string;
  };

  if (!res.ok) throw new Error(data.error || `Falha ao gerar narração (HTTP ${res.status}).`);

  // Modo local: a resposta já vem pronta.
  if (!data.remoto) {
    return { tempos: data.tempos, audioUrl: data.audioUrl || "", provider: data.provider || "" };
  }

  const t0 = Date.now();
  onFase?.("Narração na fila do servidor...");
  for (;;) {
    await esperar(4000);
    const st = (await fetch(`/api/tts?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .catch(() => ({}))) as {
      status?: string;
      error?: string;
      progresso?: string;
      duracao?: number;
    };

    if (st.status === "erro") {
      throw new Error(`A narração falhou no servidor: ${st.error || "sem detalhe."}`);
    }
    if (st.status === "ok") {
      onFase?.("Narração pronta.");
      const atualizado = (await fetch(`/api/projects/${encodeURIComponent(slug)}`)
        .then((r) => r.json())
        .catch(() => ({}))) as {
        tempos?: unknown;
        estado?: { providerVoz?: string };
      };
      return {
        tempos: atualizado.tempos,
        audioUrl: `/api/projects/${encodeURIComponent(slug)}/media/voz.wav?t=${Date.now()}`,
        provider: atualizado.estado?.providerVoz || "Google AI Studio (servidor)",
      };
    }
    if (st.progresso) onFase?.(st.progresso);
    if (Date.now() - t0 > 10 * 60 * 1000) {
      throw new Error("A narração não terminou em 10 minutos. Verifique o worker no servidor.");
    }
  }
}
