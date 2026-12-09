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

  // Fallback: DuckDuckGo HTML (sem chave). Estrutura: <a class="result__a"
  // href="//duckduckgo.com/l/?uddg=<url encoded>">título</a> e, depois,
  // <a class="result__snippet">com o trecho</a>.
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const resultados: ResultadoBusca[] = [];
    // pega cada bloco de resultado e extrai por dentro
    const blocos = html.split('<div class="result ').slice(1);
    for (const bloco of blocos) {
      if (resultados.length >= 3) break;
      const mUrl = bloco.match(/class="result__a"[^>]*href="([^"]+)"/);
      const mTitulo = bloco.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/);
      const mSnippet = bloco.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
      if (!mUrl || !mTitulo) continue;
      // o href é um redirect: //duckduckgo.com/l/?uddg=<url-encoded>
      let url = mUrl[1];
      const mUddg = url.match(/uddg=([^&]+)/);
      if (mUddg) url = decodeURIComponent(mUddg[1]);
      if (!url.startsWith("http")) url = url.startsWith("//") ? `https:${url}` : `https://${url}`;
      const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim();
      const titulo = strip(mTitulo[1]);
      const conteudo = strip(mSnippet?.[1] || "").slice(0, 400);
      if (url.startsWith("http") && titulo) resultados.push({ titulo, url, conteudo });
    }
    return resultados;
  } catch {
    return [];
  }
}

/** Extrai trechos com números + unidades de uma lista de frases. */
export function extrairClaims(frases: string[]): string[] {
  const claims: string[] = [];
  const re = /\d+[.,]?\d*\s*(km\/h|km|mph|°C|°F|ºC|kPa|MPa|atm|bar|g\/cm³|kg\/m³|kg|g|toneladas|metros?|m\b|mm|cm|km²|milhões?|bilhões?|%|por cento|graus|quilopascais|quilogramas|anos|dias|horas|minutos?|segundos?|vezes)/gi;
  // frases com "treze vírgula seis" etc.: por extenso, pega qualquer frase com
  // "vírgula" entre palavras-número
  const temExtenso = /(\btrinta|\bquarenta|\bcinquenta|\bsessenta|\bsetenta|\boitenta|\bnoventa|\bcento|\bdoze|\btreze|\bquatorze|\bquinze)\s+e\s+\w+|\btreze\b|\bsetenta\b/i;
  for (const frase of frases) {
    const nums = frase.match(re);
    const extensoComUnidade = temExtenso.test(frase) && /(graus|quilopascais|quilogramas|metros|km|litros|°C|kPa)/i.test(frase);
    if ((nums && nums.length) || extensoComUnidade) {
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
      // Regra de segurança: um "correto"/"corrigido" só vale com URL real das
      // fontes buscadas. Sem fonte confiável, inverificado — nunca falso selo.
      const urlsValidas = fontes.map((f) => f.url);
      const fonteInformada = urlsValidas.find((u) => (parsed.fonte || "").includes(new URL(u).hostname));
      const verdictoBruto = ["correto", "corrigido", "inverificado"].includes(parsed.verdicto)
        ? parsed.verdicto
        : "inverificado";
      const verdictoFinal =
        verdictoBruto !== "inverificado" && fonteInformada ? verdictoBruto : "inverificado";
      resultados.push({
        claim,
        numero: "",
        verdicto: verdictoFinal,
        correcao: verdictoFinal === "corrigido" ? parsed.correcao || undefined : undefined,
        fonte: fonteInformada || undefined,
      });
    } catch {
      resultados.push({ claim, numero: "", verdicto: "inverificado" });
    }
  }
  return resultados;
}
