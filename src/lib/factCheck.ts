/**
 * Verificação de fatos dos roteiros: extrai claims numéricas/científicas,
 * busca na web (Tavily com chave; DuckDuckGo HTML como fallback sem chave)
 * e a IA compara o que o roteiro afirma com o que as fontes dizem.
 */
import { getSecretEnv } from "./env";
import { FactoVerificado as Facto } from "./vocabulary";

interface ResultadoBusca {
  titulo: string;
  url: string;
  conteudo: string;
}

/** Busca web: Tavily se houver chave, senão DuckDuckGo HTML. */
async function buscarWeb(query: string): Promise<ResultadoBusca[]> {
  const tavilyKey = getSecretEnv("TAVILY_API_KEY");
  if (tavilyKey) {
    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: tavilyKey,
          query,
          max_results: 3,
          search_depth: "basic",
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { results?: ResultadoBusca[] };
        return (data.results || []).map((r) => ({ titulo: r.titulo || "", url: r.url, conteudo: r.conteudo || "" }));
      }
    } catch {
      // cai no fallback
    }
  }

  // Fallback: DuckDuckGo HTML (sem chave; frágil, mas funcional)
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const resultados: ResultadoBusca[] = [];
    const re = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) && resultados.length < 3) {
      const url = m[1].startsWith("http") ? m[1] : `https://${m[1]}`;
      const titulo = m[2].replace(/<[^>]+>/g, "").trim();
      const conteudo = m[3].replace(/<[^>]+>/g, "").trim().slice(0, 400);
      if (url && titulo) resultados.push({ titulo, url, conteudo });
    }
    return resultados;
  } catch {
    return [];
  }
}

/** Extrai trechos com números + unidades de uma lista de frases. */
export function extrairClaims(frases: string[]): string[] {
  const claims: string[] = [];
  const re = /\d+[.,]?\d*\s*(km\/h|km|mph|°C|°F|ºC|kPa|MPa|atm|bar|g\/cm³|kg\/m³|kg|g|toneladas|metros?|m\b|mm|cm|km²|milhões?|bilhões?|%|por cento|graus|anos|dias|horas|minutos?|segundos?|vezes)/gi;
  for (const frase of frases) {
    const nums = frase.match(re);
    if (nums && nums.length) {
      claims.push(frase);
    }
  }
  return claims.slice(0, 4); // máximo 4 claims por vídeo (custo de busca)
}

/** Verifica os claims: busca cada um e a IA julga. */
export async function verificarFatos(
  claims: string[],
  chamarIA: (prompt: string, sys: string) => Promise<string>
): Promise<Facto[]> {
  const sys =
    "Você é verificador científico. Compare a afirmação do roteiro com as fontes de busca. Seja rigoroso com números. Responda APENAS em JSON válido.";

  const resultados: Facto[] = [];
  for (const claim of claims) {
    try {
      const fontes = await buscarWeb(claim);
      if (!fontes.length) {
        resultados.push({ claim, numero: "", verdicto: "inverificado" });
        continue;
      }
      const contexto = fontes
        .map((f, i) => `[${i + 1}] ${f.titulo}\n${f.conteudo}\n(fonte: ${f.url})`)
        .join("\n\n");
      const prompt = `Afirmação do roteiro: "${claim}"

Fontes da web:
${contexto}

Julgue a afirmação. Responda exatamente no JSON:
{"verdicto": "correto" | "corrigido" | "inverificado", "correcao": "o valor correto, se divergiu (string vazia se correto)", "fonte": "URL da fonte que sustenta o veredito"}`;
      const raw = await chamarIA(prompt, sys);
      const parsed = JSON.parse(raw.replace(/```json?|```/g, "").trim());
      resultados.push({
        claim,
        numero: "",
        verdicto: ["correto", "corrigido", "inverificado"].includes(parsed.verdicto) ? parsed.verdicto : "inverificado",
        correcao: parsed.correcao || undefined,
        fonte: parsed.fonte || fontes[0]?.url,
      });
    } catch {
      resultados.push({ claim, numero: "", verdicto: "inverificado" });
    }
  }
  return resultados;
}
