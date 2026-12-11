import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { getSecretEnv } from "./env";
import {
  ACOES,
  ACOES_ELEMENTO,
  ATIVIDADES,
  ActorDef,
  AcaoElementoId,
  AcaoId,
  AtividadeId,
  BeatTipo,
  CENARIOS,
  CLIMAS,
  CenarioId,
  ClimaId,
  CustomModel3D,
  EFEITOS,
  ELEMENTOS,
  ENQUADRAMENTOS,
  ESTILOS_VIDEO,
  ESTILOS_VISUAIS,
  EXPRESSOES,
  EfeitoId,
  EstiloVideoId,
  ElementoTipo,
  EnquadramentoId,
  EstiloVisualId,
  ExpressaoId,
  FENOMENO_TIPOS,
  Fenomeno3D,
  FenomenoTipo,
  FormatoId,
  IdeaItem,
  LUZES,
  LugarDef,
  LuzId,
  MOVIMENTOS,
  MovimentoId,
  OBJETOS,
  ONDES,
  ObjetoId,
  OndeId,
  PrimitivePart,
  SceneElement,
  ScriptData,
  ScriptPlan,
  Shot,
  Storyboard,
  FactoVerificado,
} from "./vocabulary";
import { extrairClaims, verificarFatos } from "./factCheck";

export const OPENCODE_PRESETS = [
  {
    id: "deepseek-v4.1-flash",
    nome: "Alto Volume (Recomendado)",
    badge: "Milhares/dia",
    descricao:
      "Excelente ritmo narrativo em pt-BR, JSON preciso e consumo muito baixo na cota do OpenCode Go.",
  },
  {
    id: "glm-5.3",
    nome: "Cota Estendida",
    badge: "Ultra subsidiado",
    descricao:
      "Altamente subsidiado no plano Go, ótimo em seguir regras rígidas de storyboard e direção visual.",
  },
  {
    id: "deepseek-v4-pro",
    nome: "Qualidade Máxima",
    badge: "Cinema Pro",
    descricao:
      "Máxima profundidade criativa para roteiros complexos e viradas surpreendentes.",
  },
] as const;

type ConcreteFormato = Exclude<FormatoId, "automatico">;

const RECEITAS_FORMATO: Record<
  ConcreteFormato,
  { nome: string; beats: BeatTipo[]; guia: string }
> = {
  real: {
    nome: "História real",
    beats: ["gancho", "contexto", "tensao", "acao", "virada", "fechamento"],
    guia: "Caso VERDADEIRO: 1) gancho = detalhe real mais estranho e específico (data, número, lugar); 2) quem duvidou ou zombou com fala curta entre aspas; 3) a aposta alta; 4) escalada em três passos reais; 5) clímax curtíssimo; 6) última frase revela o fato real ou motivo científico com comparação do dia a dia.",
  },
  historia: {
    nome: "História com virada",
    beats: ["gancho", "contexto", "acao", "tensao", "virada", "fechamento"],
    guia: "1) primeira frase = personagem faz algo estranho e específico, de preferência com fala misteriosa entre aspas; 2) deboche imediato; 3) descrição concreta do objeto/lugar; 4) antagonista arrogante parece vencer; 5) escalada em três passos concretos; 6) clímax em frase curtíssima; 7) última frase revela o motivo real com comparação do dia a dia e reinterpreta o gancho.",
  },
  voce: {
    nome: "Você dentro da situação",
    beats: ["gancho", "contexto", "acao", "tensao", "virada", "fechamento"],
    guia: "1) primeira frase = paradoxo dito como fato (regra absurda, trabalho impossível); 2) coloque o espectador dentro da cena em 2ª pessoa ('Imagine que você...', 'Então você...'); 3) um detalhe estranho cresce até ficar sinistro ou engraçado; 4) explicação real da brecha/lei/truque; 5) última frase curta e irônica.",
  },
  curiosidade: {
    nome: "Curiosidade curta",
    beats: ["gancho", "contexto", "acao", "virada", "fechamento"],
    guia: "1) gancho condicional e estranho ('Se você fizer X, pode acontecer Y'); 2) como se faz em passos visuais; 3) 'Agora vem a parte estranha:' e o que acontece; 4) a ciência em 1-2 frases com comparação do dia a dia; 5) última frase brinca com o gancho (callback).",
  },
  desafio: {
    nome: "Desafio com o público",
    beats: ["gancho", "contexto", "tensao", "virada", "fechamento"],
    guia: "1) primeira frase desafia o público ('Você consegue...?' / 'Nove em cada dez erram...'); 2) regras em frases curtas e visuais; 3) suspense com pista; 4) resposta com explicação curta e surpreendente; 5) termina mandando comentar se acertou.",
  },
  ese: {
    nome: "E se…?",
    beats: ["gancho", "contexto", "acao", "tensao", "virada", "fechamento"],
    guia: "1) personagem comum em situação engraçada; 2) a pergunta 'E se...?' aparece logo; 3) a mudança/poder chega e DÁ ERRADO antes de dar certo; 4) escalada em etapas (DIA 1, DIA 2...); 5) callback do começo transformado em vitória + pergunta ao público.",
  },
  transformacao: {
    nome: "Transformação em dias",
    beats: ["gancho", "contexto", "acao", "tensao", "virada", "fechamento"],
    guia: "1) ponto de partida ruim com humor; 2) anuncia desafio de X dias; 3) DIA 1 dá errado; 4) escalada com contador (DIA 7, DIA 15...), cada etapa com ação visível e objeto; 5) callback vencendo a cena da abertura + pergunta final ao público.",
  },
  subestimado: {
    nome: "Subestimado que humilha",
    beats: ["gancho", "contexto", "acao", "tensao", "virada", "fechamento"],
    guia: "1) pessoa aparentemente simples humilha arrogante sem querer num lugar específico; 2) fala curta de deboche do rival; 3) ela faz algo difícil com uma mão só; 4) rival tenta repetir e falha suando; 5) ela dobra a aposta com fala doce entre aspas; 6) clímax curtíssimo; 7) callback devolvendo a ferramenta do começo.",
  },
  segredo_pro: {
    nome: "Truque genial vs método óbvio",
    beats: ["gancho", "contexto", "acao", "tensao", "virada", "fechamento"],
    guia: "1) erro que todo mundo comete achando que está certo; 2) rival tenta do jeito óbvio e estraga tudo; 3) especialista calmo entra com objeto improvável; 4) deboche curto de quem assiste; 5) demonstração visual em dois passos; 6) explicação física simples; 7) fecho irônico que vira regra de ouro.",
  },
};

const ANGULOS_CRIATIVOS: Array<[string, string]> = [
  ["contraste de status", "contraste forte entre alguém simples/ignorado e uma autoridade vaidosa; use objetos concretos da profissão"],
  ["detalhe microscópico", "comece num detalhe minúsculo e estranho (um parafuso, uma gota, um atraso de 3 minutos) que desencadeia algo gigante"],
  ["aposta pública", "coloque uma aposta ou promessa em público onde todos assistem esperando o fracasso"],
  ["regra absurda real", "mostre uma regra ou costume aparentemente sem pé nem cabeça que esconde uma razão brilhante"],
  ["invenção improvisada", "o protagonista resolve um desastre usando uma ferramenta comum de um jeito que ninguém pensou"],
  ["ironia silenciosa", "diálogos afiados, curtos e irônicos; menos explicação falada e mais ação física que prova o ponto"],
];

const NOMES_POOL = [
  "Dona Cida", "Seu Lúcio", "Helena", "Capitão Vítor", "Mestre Artur", "Nádia", "Davi", "Ramiro",
  "Lívia", "Seu Adalberto", "Dona Neide", "Otávio", "Jurema", "Teodoro", "Glória", "Severino",
  "Marta", "Caetano", "Irene", "Dona Zuleide", "Baltazar", "Rosário", "Gaspar", "Iolanda",
  "Doutor Pacheco", "Benedito", "Celeste", "Seu Firmino", "Valquíria", "Aurélio", "Tobias", "Mirela",
];

function sortearAnguloENomes(): { anguloNome: string; anguloGuia: string; heroi: string; rival: string } {
  const [anguloNome, anguloGuia] = ANGULOS_CRIATIVOS[Math.floor(Math.random() * ANGULOS_CRIATIVOS.length)];
  const i1 = Math.floor(Math.random() * NOMES_POOL.length);
  let i2 = Math.floor(Math.random() * NOMES_POOL.length);
  if (i2 === i1) i2 = (i1 + 1) % NOMES_POOL.length;
  return { anguloNome, anguloGuia, heroi: NOMES_POOL[i1], rival: NOMES_POOL[i2] };
}

// O OpenCode Go exige o header x-opencode-session (um ID estável por conversa)
const sessionStore = new AsyncLocalStorage<string>();

function currentSessionId(): string {
  return sessionStore.getStore() || randomUUID();
}

function withSession<T>(fn: () => Promise<T>): Promise<T> {
  return sessionStore.run(randomUUID(), fn);
}

function getOpenCodeConfig() {
  return {
    apiKey: getSecretEnv("OPENCODE_API_KEY"),
    baseUrl: (getSecretEnv("OPENCODE_BASE_URL") || "https://opencode.ai/zen/go/v1").replace(/\/+$/, ""),
    model: getSecretEnv("OPENCODE_MODEL") || "deepseek-v4.1-flash",
  };
}

export function getOpenCodeBaseUrl(): string {
  return getOpenCodeConfig().baseUrl;
}

export function hasOpenCodeKey(): boolean {
  return Boolean(getOpenCodeConfig().apiKey);
}

export function getDefaultOpenCodeModel(): string {
  return getOpenCodeConfig().model;
}

export async function fetchOpenCodeModels(): Promise<string[]> {
  const { apiKey, baseUrl, model } = getOpenCodeConfig();
  const presetIds = OPENCODE_PRESETS.map((p) => p.id);
  const defaults = Array.from(new Set([model, ...presetIds]));
  if (!apiKey) return defaults;
  try {
    const res = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}`, "x-opencode-session": currentSessionId() },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return defaults;
    const json = (await res.json()) as { data?: Array<{ id?: string }> };
    const ids = (json.data || []).map((m) => m.id).filter((id): id is string => Boolean(id));
    return ids.length ? Array.from(new Set([...defaults, ...ids])) : defaults;
  } catch {
    return defaults;
  }
}

async function postOpenCodeCompletion(
  baseUrl: string,
  apiKey: string,
  modelId: string,
  systemPrompt: string,
  prompt: string,
  useJsonFormat: boolean,
  temperature = 0.7
): Promise<Response> {
  const payload: Record<string, unknown> = {
    model: modelId,
    temperature,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: prompt },
    ],
  };
  if (useJsonFormat) {
    payload.response_format = { type: "json_object" };
  }
  return fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "x-opencode-session": currentSessionId(),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(180000),
  });
}

async function callOpenCodeChat(
  prompt: string,
  systemPrompt: string,
  modelOverride?: string,
  temperature = 0.7
): Promise<{ content: string; modelUsed: string }> {
  const { apiKey, baseUrl, model } = getOpenCodeConfig();
  if (!apiKey) {
    throw new Error("OPENCODE_API_KEY_MISSING");
  }
  const chosenModel = modelOverride?.trim() || model;
  let candidates = Array.from(
    new Set([chosenModel, "deepseek-v4.1-flash", "glm-5.3", "glm-5.2"])
  );

  let lastErr = "Falha ao consultar OpenCode Go.";
  let triedLiveModels = false;

  for (let idx = 0; idx < candidates.length; idx++) {
    const cand = candidates[idx];
    try {
      let res = await postOpenCodeCompletion(baseUrl, apiKey, cand, systemPrompt, prompt, true, temperature);
      if (res.status === 400) {
        res = await postOpenCodeCompletion(baseUrl, apiKey, cand, systemPrompt, prompt, false, temperature);
      }
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        lastErr = `OpenCode Go (${cand}) respondeu HTTP ${res.status}: ${txt.slice(0, 220)}`;
        if (res.status === 404 && !triedLiveModels) {
          triedLiveModels = true;
          const live = await fetchOpenCodeModels();
          candidates = Array.from(new Set([...candidates, ...live]));
        }
        if (res.status === 404 || res.status === 429 || res.status >= 500) {
          continue;
        }
        throw new Error(lastErr);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (content) {
        return { content, modelUsed: cand };
      }
      lastErr = `OpenCode Go (${cand}) retornou resposta vazia.`;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeoutOrNet =
        err instanceof Error &&
        (err.name === "TimeoutError" ||
          err.name === "AbortError" ||
          /timeout|aborted|fetch failed|ECONNRESET|ETIMEDOUT/i.test(msg));
      if (isTimeoutOrNet) {
        lastErr = `OpenCode Go (${cand}) excedeu o tempo limite (${msg}).`;
        continue;
      }
      throw err;
    }
  }
  throw new Error(lastErr);
}

function extractJsonObject<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const text = (fenced ? fenced[1] : raw).trim();

  // A OpenCode responde 200 com texto de erro ("An error occurred...") quando
  // bate rate limit ou o modelo falha. Falha cedo com a causa real.
  if (/^an error occurred/i.test(text) || /an error o[^a-z]/i.test(text.slice(0, 20))) {
    throw new Error(`OpenCode Go retornou um erro em vez de JSON: ${text.slice(0, 180)}`);
  }

  try {
    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(text.slice(firstBrace, lastBrace + 1)) as T;
    }
    const firstArr = text.indexOf("[");
    const lastArr = text.lastIndexOf("]");
    if (firstArr >= 0 && lastArr > firstArr) {
      return JSON.parse(text.slice(firstArr, lastArr + 1)) as T;
    }
    return JSON.parse(text) as T;
  } catch (err) {
    throw new Error(
      `A IA respondeu algo que não é JSON (começa com: "${text.slice(0, 60)}…"). Tentar de novo costuma resolver.`
    );
  }
}

function pick<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === "string" && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function sanitizeHex(c: unknown, fallback: string): string {
  return typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim() : fallback;
}

// ---------------- Extractors & Text Helpers ----------------

const OBJ_PATTERNS: Array<[RegExp, ObjetoId]> = [
  [/\b(celular|telefone|mensagem|whatsapp|ligac)/i, "celular"],
  [/\b(livro|diario|caderno|manual|pagina)/i, "livro"],
  [/\b(cafe|cha|xicara|caneca)/i, "xicara"],
  [/\b(lupa|pista|detetive|investiga)/i, "lupa"],
  [/\b(frasco|pocao|remedio|laboratorio|quimic)/i, "frasco"],
  [/\b(dinheiro|nota|fortuna|rico|milhao|dolar|real)/i, "dinheiro"],
  [/\b(chave|segredo|cofre|tranca)/i, "chave"],
  [/\b(lanterna|escuro|noite|feixe|farol)/i, "lanterna"],
  [/\b(espada|batalha|guerreiro|duelo)/i, "espada"],
  [/\b(microfone|cantar|palco|discurso|podcast)/i, "microfone"],
  [/\b(papel|carta|contrato|bilhete|receita)/i, "papel"],
  [/\b(comida|pao|bolo|jantar|almoco|lanche)/i, "comida"],
  [/\b(haltere|treino|peso|academia|forca)/i, "haltere"],
  [/\b(trofeu|premio|vitoria|campeao|medalha)/i, "trofeu"],
  [/\b(caneta|escrev|assinar)/i, "caneta"],
  [/\b(martelo|constru|consert|oficina)/i, "martelo"],
  [/\b(flor|paixao|presente|jardim)/i, "flor"],
];

const ACTIVITY_PATTERNS: Array<[RegExp, AtividadeId]> = [
  [/\b(computador|codigo|hack|sistema|teclado|program)/i, "usar_computador"],
  [/\b(carro|dirig|volante|estrada|motorista)/i, "dirigir"],
  [/\b(cozinh|receita|fogao|panela|bolo|chef)/i, "cozinhar"],
  [/\b(dormi|sono|cama|sonh|ronc)/i, "dormir"],
  [/\b(piano|tecla|melodia)/i, "tocar_piano"],
  [/\b(telescopio|estrelas|ceu|lua|planeta|observ)/i, "observar_ceu"],
  [/\b(laboratorio|experimento|frasco|cientista|formula)/i, "experimento"],
  [/\b(treino|academia|peso|haltere|muscul|campeao)/i, "treinar"],
  [/\b(estud|aula|prova|dever)/i, "estudar"],
  [/\b(livro|ler|lendo|biblioteca)/i, "ler"],
  [/\b(celular|ligou|mensagem|telefon)/i, "falar_celular"],
  [/\b(discurs|palanque|plateia|anunci)/i, "discursar"],
  [/\b(cantar|canta|show|palco|microfone)/i, "cantar"],
  [/\b(pintar|pincel|tela|cavalete|quadro)/i, "pintar"],
  [/\b(tv|televisao|sofa|assist)/i, "assistir_tv"],
  [/\b(escrev|carta|diario|assin)/i, "escrever"],
  [/\b(vend|loja|balcao|client|compr)/i, "vender"],
];

function inferObjectFromText(text: string): ObjetoId | null {
  const clean = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const [rx, obj] of OBJ_PATTERNS) {
    if (rx.test(clean)) return obj;
  }
  return null;
}

function inferActivityFromText(text: string): AtividadeId {
  const clean = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const [rx, act] of ACTIVITY_PATTERNS) {
    if (rx.test(clean)) return act;
  }
  return "nenhuma";
}

export function extrairTextoDeTempo(frase: string): string | undefined {
  const clean = frase.trim();
  const ano = clean.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
  if (ano) return ano[1];
  const dur = clean.match(/\b(\d+\s+(?:minutos?|horas?|segundos?|dias?|anos?|metros?|quilos?|kg|milh[õo]es?))\b/i);
  if (dur) return dur[1].toUpperCase().slice(0, 18);
  if (/meia-noite/i.test(clean)) return "MEIA-NOITE";
  return undefined;
}

function dividirSubtrechos(frase: string): string | undefined {
  const words = frase.trim().split(/\s+/).filter(Boolean);
  if (words.length < 11) return undefined;
  const rx = /,\s+(mas|até que|e de repente|quando|porém|então)\s+([a-zA-ZÀ-ÿ0-9-]+)/i;
  const m = frase.match(rx);
  if (!m) return undefined;
  const keyword = m[2].replace(/[^a-zA-ZÀ-ÿ0-9-]/g, "");
  return keyword.length >= 3 ? keyword : m[1];
}

export function detectarFormato(pedido: string): ConcreteFormato {
  const t = pedido.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\be se\b|\bse eu\b|e se /.test(t)) return "ese";
  if (/(desafio|teste|quiz|pergunta|adivinh|consegue)/.test(t)) return "desafio";
  if (/(\bdia\b|\bdias\b|transform|antes e depois|30 dias)/.test(t)) return "transformacao";
  if (/(humilh|subestim|faxineir|estagiari|novat|ninguem dava nada|duvidaram|campeao|fortao)/.test(t)) return "subestimado";
  if (/(truque|metodo|todo mundo erra|jeito certo|limpar|consertar|especialista|profissional|fervendo)/.test(t)) return "segredo_pro";
  if (/(\bvoce\b|imagine|proibid|ilegal|no japao|na china|\blei\b|\bleis\b|trabalho que ninguem)/.test(t)) return "voce";
  if (/(como funciona|curiosidade|ciencia|sabia|se voce|se alguem)/.test(t)) return "curiosidade";
  if (/(historia real|caso real|verdadeiro|\bem 1[0-9]{3}\b|\bem 20[0-9]{2}\b)/.test(t)) return "real";
  return "historia";
}

function limparFrase(f: string): string {
  return String(f || "")
    .replace(/^\s*\d+[\).\-\:]\s*/, "")
    .replace(/^["“”'«»]+|["“”'«»]+$/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function pontuarGancho(frase: string, pedido: string): number {
  const clean = limparFrase(frase);
  const words = clean.split(/\s+/).filter(Boolean);
  let score = 50;

  if (words.length >= 6 && words.length <= 13) score += 20;
  else if (words.length > 15 || words.length < 4) score -= 22;

  const low = clean.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/^(voce sabia|era uma vez|hoje eu vou|hoje vamos|neste video|ola pessoal)/.test(low)) {
    score -= 35;
  }
  if (/\d+/.test(low)) score += 12;
  if (/(ninguem|nunca|proibido|segredo|erro|impossivel|sem querer|de repente|parou|apagou|mudou)/.test(low)) {
    score += 15;
  }
  if (/[?!]/.test(clean)) score += 6;

  const pWords = pedido
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\W+/)
    .filter((w) => w.length >= 4);
  const hits = pWords.filter((kw) => low.includes(kw)).length;
  score += Math.min(18, hits * 6);

  return Math.max(0, Math.min(100, score));
}

// ---------------- Ideias ----------------

export type ProgressCallback = (step: number, total: number, label: string) => void;

export function generateIdeas(
  tema: string,
  model?: string,
  formato?: FormatoId
): Promise<{ ideias: IdeaItem[]; provider: string; isDemo: boolean }> {
  return withSession(() => generateIdeasImpl(tema, model, formato));
}

async function generateIdeasImpl(
  tema: string,
  model?: string,
  formato?: FormatoId
): Promise<{ ideias: IdeaItem[]; provider: string; isDemo: boolean }> {
  const cleanTema = tema.trim() || "histórias misteriosas e curiosas";
  const formatoFixo = formato && formato !== "automatico" && formato in RECEITAS_FORMATO ? (formato as ConcreteFormato) : null;

  if (hasOpenCodeKey()) {
    const guia = formatoFixo
      ? `TODAS as ideias devem seguir o formato '${RECEITAS_FORMATO[formatoFixo].nome}' (${RECEITAS_FORMATO[formatoFixo].guia}).`
      : `Varie os formatos entre as ideias (${Object.keys(RECEITAS_FORMATO).join(", ")}); não faça todas iguais.`;
    const sys =
      `Você cria 10 ideias de vídeos curtos virais animados 3D em português do Brasil.\n${guia}\nResponda APENAS em JSON válido.`;
    const prompt = `Tema: "${cleanTema}"
Gere exatamente 10 ideias diferentes entre si, com título curto (5 a 8 palavras), gancho (primeira frase estranha e específica), virada (o final que surpreende) e formato.
Responda exatamente no JSON:
{"ideias": [{"titulo": "...", "gancho": "...", "virada": "...", "formato": "${formatoFixo || "historia"}", "verdade": "ficção"}]}`;
    const { content: raw, modelUsed } = await callOpenCodeChat(prompt, sys, model, 0.9);
    const parsed = extractJsonObject<{ ideias?: Array<Partial<IdeaItem> | string> }>(raw);
    if (!Array.isArray(parsed.ideias) || parsed.ideias.length === 0) {
      throw new Error("A IA não retornou a lista de ideias em JSON válido.");
    }
    const ideias: IdeaItem[] = parsed.ideias.slice(0, 10).map((item) => {
      if (typeof item === "string") {
        return { titulo: item.slice(0, 48), gancho: item, virada: "Virada surpreendente", formato: formatoFixo || "historia", verdade: "ficção" };
      }
      return {
        titulo: String(item.titulo || cleanTema).trim(),
        gancho: String(item.gancho || item.titulo || "").trim(),
        virada: String(item.virada || "").trim(),
        formato: formatoFixo || (item.formato && item.formato in RECEITAS_FORMATO ? item.formato : "historia"),
        verdade: item.verdade === "fato real" || item.verdade === "lenda" ? item.verdade : "ficção",
      };
    });
    return {
      ideias,
      provider: `OpenCode Go (${modelUsed})`,
      isDemo: false,
    };
  }

  const base = cleanTema.replace(/\.$/, "");
  const demoList: IdeaItem[] = [
    { titulo: "O faroleiro da meia-noite", gancho: `Um faroleiro solitário que apaga a luz do farol toda meia-noite sobre ${base}`, virada: "Ele escondia uma passagem secreta para salvar navios da tempestade.", formato: formatoFixo || "historia", verdade: "ficção" },
    { titulo: "O erro impossível no laboratório", gancho: `Um cientista descobriu um erro impossível tentando resolver ${base}`, virada: "O erro era na verdade a descoberta que mudou tudo.", formato: formatoFixo || "curiosidade", verdade: "ficção" },
    { titulo: "A faxineira e o campeão", gancho: `A faxineira da academia humilhou o campeão de peso sem querer por causa de ${base}`, virada: "Ela ergueu o peso com uma mão só para passar o pano.", formato: formatoFixo || "subestimado", verdade: "ficção" },
    { titulo: "Sete minutos de atraso", gancho: `Um relojoeiro atrasou todos os relógios da cidade em sete minutos sobre ${base}`, virada: "Os sete minutos evitaram a colisão de dois trens.", formato: formatoFixo || "historia", verdade: "ficção" },
    { titulo: "Água fervendo no vidro", gancho: `Todo mundo comete esse erro com ${base} até ouvir o vidro trincar`, virada: "Um método simples de temperatura morna resolve em 5 segundos.", formato: formatoFixo || "segredo_pro", verdade: "ficção" },
    { titulo: "O desafio dos dez segundos", gancho: `Nove em cada dez pessoas erram esta pergunta sobre ${base}`, virada: "A resposta revela um truque de percepção.", formato: formatoFixo || "desafio", verdade: "ficção" },
    { titulo: "E se tudo desse certo?", gancho: `O cara mais azarado do escritório ganhou um poder ligado a ${base}`, virada: "No terceiro dia, o azar virou sua maior vantagem.", formato: formatoFixo || "ese", verdade: "ficção" },
    { titulo: "Trinta dias sem falhar", gancho: `Ele não conseguia dar dois passos até tentar ${base} por trinta dias`, virada: "No dia trinta, superou quem duvidava dele.", formato: formatoFixo || "transformacao", verdade: "ficção" },
    { titulo: "A regra proibida", gancho: `Imagine que você paga para enfrentar ${base} às seis da manhã`, virada: "Uma lei local explica por que há fila para isso.", formato: formatoFixo || "voce", verdade: "ficção" },
    { titulo: "O caso real de 1847", gancho: `Em mil oitocentos e quarenta e sete, alguém desafiou todos sobre ${base}`, virada: "Vinte anos depois, a ciência provou que ele estava certo.", formato: formatoFixo || "real", verdade: "lenda" },
  ];
  return {
    ideias: demoList,
    provider: "Modo Demonstração (sem OPENCODE_API_KEY)",
    isDemo: true,
  };
}

// ---------------- Roteiro em 4 Passadas ----------------

async function planejarHistoriaIA(
  pedido: string,
  formatoEfetivo: ConcreteFormato,
  cenarioCustom: string,
  angulo: { anguloNome: string; anguloGuia: string; heroi: string; rival: string },
  model?: string,
  estiloVideo: EstiloVideoId = "ricksclips60"
): Promise<{ titulo: string; plano: ScriptPlan; pontosChave: string[]; modelUsed: string }> {
  const receita = RECEITAS_FORMATO[formatoEfetivo];
  const preset = ESTILOS_VIDEO[estiloVideo] || ESTILOS_VIDEO.ricksclips60;
  const sys =
    "Você é showrunner de animações 3D curtas em português do Brasil. Crie planos narrativos concretos antes de escrever falas. Responda APENAS em JSON válido.";
  const prompt = `Planeje uma história visual 3D vertical baseada neste pedido:
"${pedido}"
Formato: ${receita.nome} — ${receita.guia}
Estilo de produção: ${preset.nome} — ${preset.descricao}
Estrutura obrigatória: ${preset.estrutura}
Exija cenário 3D rico (não fundo vazio), multidão de figurantes, objetos concretos e uma ação visual por frase.
Liste de 8 a 12 "pontosChave" (cenas visuais), não apenas 3.
Ângulo criativo (${angulo.anguloNome}): ${angulo.anguloGuia}
Sugestão de nomes (se ficção): ${angulo.heroi} (herói) e ${angulo.rival} (rival). Se for história real, use os nomes reais.
${cenarioCustom.trim() ? `Cenário desejado: "${cenarioCustom.trim()}"` : ""}

Responda exatamente no JSON:
{
  "titulo": "Título viral curto de 5 a 8 palavras ('Por que X…', 'O X que Y', 'Como um X parou Y')",
  "protagonista": "Nome e papel visual do personagem principal",
  "conflito": "O problema, enigma ou situação central em 1 frase",
  "pontosChave": ["cena visual 1", "cena visual 2", "cena visual 3"],
  "virada": "A revelação ou surpresa do clímax",
  "desfecho": "A recompensa final (motivo real ou callback com comparação do dia a dia)"
}`;
  const { content, modelUsed } = await callOpenCodeChat(prompt, sys, model, 0.78);
  const parsed = extractJsonObject<Partial<ScriptPlan> & { titulo?: string; pontosChave?: string[] }>(content);
  return {
    titulo: String(parsed.titulo || pedido.slice(0, 46)).trim(),
    plano: {
      protagonista: String(parsed.protagonista || angulo.heroi),
      conflito: String(parsed.conflito || pedido),
      virada: String(parsed.virada || "Uma descoberta inesperada muda tudo."),
      desfecho: String(parsed.desfecho || "O plano se revela perfeito no fim."),
    },
    pontosChave: Array.isArray(parsed.pontosChave) ? parsed.pontosChave.map(String) : [],
    modelUsed,
  };
}

async function narrarPlanoIA(
  pedido: string,
  plano: ScriptPlan,
  pontosChave: string[],
  formatoEfetivo: ConcreteFormato,
  targetPhrases: number,
  targetWords: number,
  cenarioCustom: string,
  model?: string
): Promise<{ frases: string[]; modelUsed: string }> {
  const receita = RECEITAS_FORMATO[formatoEfetivo];
  const sys =
    "Você é roteirista mestre de vídeos curtos 3D narrados em português do Brasil. Escreva frases visuais, diretas, faladas e ritmadas. Responda APENAS em JSON válido.";
  const prompt = `Transforme o plano abaixo em exatamente ${targetPhrases} frases narradas (total aproximado de ${targetWords} palavras, ~3 palavras/segundo).

Pedido: "${pedido}"
Formato: ${receita.nome} — ${receita.guia}
Protagonista: ${plano.protagonista}
Conflito: ${plano.conflito}
Pontos visuais: ${pontosChave.join(" | ")}
Virada: ${plano.virada}
Desfecho: ${plano.desfecho}
${cenarioCustom.trim() ? `Cenário: "${cenarioCustom.trim()}"` : ""}

Regras obrigatórias do estilo:
- Exatamente ${targetPhrases} frases (entre 7 e 14 palavras cada), em linguagem falada simples.
- Escreva números por extenso quando melhorarem a leitura em voz (ex.: "sete minutos", "mil oitocentos e quarenta e sete").
- Inclua 2 falas curtas e marcantes de personagens entre aspas (deboche, aviso ou resposta).
- Toda frase mostra uma AÇÃO CONCRETA e visível com um objeto do lugar (nada de frase abstrata ou descrição do vídeo como "a cena começa").
- O clímax deve ser uma frase curtíssima e visual.
- A explicação final usa uma comparação simples do dia a dia (ex.: "igual a...").
- Proibido começar com "Era uma vez", "Você sabia" ou "Hoje vamos".

Responda em JSON:
{"frases": ["frase 1", "frase 2", ...]}`;
  const { content, modelUsed } = await callOpenCodeChat(prompt, sys, model, 0.75);
  const parsed = extractJsonObject<{ frases?: string[] }>(content);
  const frases = Array.isArray(parsed.frases) ? parsed.frases.map(limparFrase).filter(Boolean) : [];
  if (frases.length < 3) throw new Error("Poucas frases retornadas");
  return { frases, modelUsed };
}

async function otimizarGanchoIA(
  fraseAtual: string,
  pedido: string,
  formatoEfetivo: ConcreteFormato,
  todasFrases: string[],
  model?: string
): Promise<{ gancho: string; nota: number }> {
  const notaOrig = pontuarGancho(fraseAtual, pedido);
  try {
    const sys =
      "Você é especialista em retenção nos primeiros 2 segundos de Shorts/Reels. Responda APENAS em JSON válido.";
    const prompt = `Escreva 4 opções de abertura (gancho de 1 frase curta, 8 a 15 palavras) para substituir ou superar esta frase inicial:
Atual: "${fraseAtual}"
Tema: "${pedido}"
Formato: ${RECEITAS_FORMATO[formatoEfetivo].nome}

Regras: mantenha os mesmos personagens da história (não invente nomes novos); dito como fato com um detalhe estranho e específico; sem clichês ("você sabia", "era uma vez"); não remova negações se existirem ("nunca", "ninguém", "impossível").
Responda em JSON:
{"opcoes": ["gancho 1", "gancho 2", "gancho 3", "gancho 4"]}`;
    const { content } = await callOpenCodeChat(prompt, sys, model, 0.85);
    const parsed = extractJsonObject<{ opcoes?: string[] }>(content);
    const negRx = /\b(impossivel|nunca|nao|ninguem|nenhum|nenhuma|jamais|proibid\w*)\b/i;
    const normOrig = fraseAtual.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const temNeg = negRx.test(normOrig);
    const restoNorm = (todasFrases.slice(1).join(" ") + " " + pedido)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const candidatos = [fraseAtual, ...(Array.isArray(parsed.opcoes) ? parsed.opcoes : [])]
      .map(limparFrase)
      .filter((c) => {
        if (!c || c.split(/\s+/).length < 5) return false;
        const cNorm = c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (temNeg && !negRx.test(cNorm)) return false;
        // Impede gancho que inventou nome próprio ausente no resto da história
        const nomes = c.match(/(?<=\s)[A-ZÀ-Ú][a-zà-ú]{2,}/g) || [];
        const ignorar = new Set(["dona", "seu", "senhor", "senhora", "doutor", "capitao", "mestre"]);
        for (const nm of nomes) {
          const nmLow = nm.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (!ignorar.has(nmLow) && !restoNorm.includes(nmLow)) return false;
        }
        return true;
      });

    let best = limparFrase(fraseAtual);
    let bestScore = notaOrig;
    for (const c of candidatos) {
      const s = pontuarGancho(c, pedido);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    return { gancho: best, nota: bestScore };
  } catch {
    return { gancho: limparFrase(fraseAtual), nota: notaOrig };
  }
}

function verificarCoerencia(frases: string[], pedido: string): boolean {
  if (frases.length < 4) return false;
  const vazias = new Set([
    "sobre", "historia", "pessoa", "quero", "video", "algum", "alguem",
    "porque", "depois", "muito", "entao", "quando", "estava", "propria", "proprio",
  ]);
  const clean = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const chaves = (clean(pedido).match(/[a-z]{4,}/g) || []).filter((w) => !vazias.has(w));
  const texto = clean(frases.join(" "));
  if (chaves.length > 0) {
    const hits = chaves.filter((kw) => texto.includes(kw.slice(0, 4))).length;
    if (hits < Math.max(1, Math.floor(chaves.length / 2))) return false;
  }
  return true;
}

async function revisarECalibrarIA(
  frases: string[],
  targetPhrases: number,
  targetWords: number,
  model?: string
): Promise<string[]> {
  const totalWords = frases.reduce((acc, f) => acc + f.split(/\s+/).filter(Boolean).length, 0);
  const diffRatio = Math.abs(totalWords - targetWords) / Math.max(1, targetWords);
  if (diffRatio <= 0.22 && frases.length === targetPhrases) {
    return frases;
  }
  try {
    const sys =
      "Você é editor de ritmo para vídeos narrados (3 palavras/segundo). Ajuste o tamanho das frases preservando o gancho inicial e a virada final. Responda APENAS em JSON válido.";
    const prompt = `Ajuste o roteiro abaixo para ter exatamente ${targetPhrases} frases e cerca de ${targetWords} palavras no total (atual: ${totalWords} palavras).
MANTENHA a frase 1 intacta: "${frases[0]}"
Frases atuais:
${frases.map((f, i) => `${i + 1}. ${f}`).join("\n")}

Responda em JSON:
{"frases": ["...", "..."]}`;
    const { content } = await callOpenCodeChat(prompt, sys, model, 0.5);
    const parsed = extractJsonObject<{ frases?: string[] }>(content);
    if (Array.isArray(parsed.frases) && parsed.frases.length >= 3) {
      const cleaned = parsed.frases.map(limparFrase).filter(Boolean);
      cleaned[0] = frases[0];
      return cleaned;
    }
  } catch {
    // mantém frases atuais
  }
  return frases;
}

export function generateScript(
  pedido: string,
  duracaoAlvo = 30,
  model?: string,
  formato: FormatoId = "automatico",
  cenarioCustom = "",
  onProgress?: ProgressCallback,
  estiloVideo: EstiloVideoId = "ricksclips60"
): Promise<{ roteiro: ScriptData; provider: string; isDemo: boolean }> {
  return withSession(() =>
    generateScriptImpl(pedido, duracaoAlvo, model, formato, cenarioCustom, onProgress, estiloVideo)
  );
}

async function generateScriptImpl(
  pedido: string,
  duracaoAlvo = 30,
  model?: string,
  formato: FormatoId = "automatico",
  cenarioCustom = "",
  onProgress?: ProgressCallback,
  estiloVideo: EstiloVideoId = "ricksclips60"
): Promise<{ roteiro: ScriptData; provider: string; isDemo: boolean }> {
  const cleanPedido = pedido.trim() || "Um faroleiro que apaga a luz do farol de propósito";
  // Formato desconhecido (ex.: projeto salvo com um preset já removido) volta
  // para a detecção automática em vez de quebrar a geração.
  const formatoEfetivo: ConcreteFormato =
    formato === "automatico" || !(formato in RECEITAS_FORMATO)
      ? detectarFormato(cleanPedido)
      : formato;
  const preset = ESTILOS_VIDEO[estiloVideo] || ESTILOS_VIDEO.ricksclips60;
  // A duração agora é sempre a do preset RicksClips (30/60/90 s), com o mesmo
  // padrão visual e o mesmo ritmo de narração para todos.
  const alvoSec = preset.duracao;
  const targetWords = Math.round(alvoSec * preset.palavrasPorSegundo);
  const targetPhrases = Math.max(8, Math.min(30, Math.round(targetWords / 10)));

  if (hasOpenCodeKey()) {
    const angulo = sortearAnguloENomes();
    onProgress?.(1, 4, `1/4 · Planejando história (${RECEITAS_FORMATO[formatoEfetivo].nome} · ${preset.nome})...`);
    const { titulo, plano, pontosChave, modelUsed } = await planejarHistoriaIA(
      cleanPedido,
      formatoEfetivo,
      cenarioCustom,
      angulo,
      model,
      estiloVideo
    );

    onProgress?.(2, 4, `2/4 · Escrevendo narração visual por beats (~${preset.palavrasPorSegundo} palavras/s)...`);
    let { frases: rawFrases } = await narrarPlanoIA(
      cleanPedido,
      plano,
      pontosChave,
      formatoEfetivo,
      targetPhrases,
      targetWords,
      cenarioCustom,
      modelUsed
    );

    if (!verificarCoerencia(rawFrases, cleanPedido)) {
      const retry = await narrarPlanoIA(
        cleanPedido,
        plano,
        pontosChave,
        formatoEfetivo,
        targetPhrases,
        targetWords,
        cenarioCustom,
        modelUsed
      );
      if (retry.frases.length >= rawFrases.length) {
        rawFrases = retry.frases;
      }
    }

    onProgress?.(3, 4, "3/4 · Laboratório de gancho (testando e pontuando 5 aberturas)...");
    const { gancho, nota } = await otimizarGanchoIA(
      rawFrases[0],
      cleanPedido,
      formatoEfetivo,
      rawFrases,
      modelUsed
    );
    rawFrases[0] = gancho;

    onProgress?.(4, 4, "4/4 · Revisando coerência e calibrando duração exata...");
    const frasesCalibradas = await revisarECalibrarIA(
      rawFrases,
      targetPhrases,
      targetWords,
      modelUsed
    );

    // Passo 5 — verificação de fatos na web. Extrai dos textos crus (antes da
    // calibração converter números para extenso) e das calibradas — o claim
    // verificado deve citar a frase como o público vai ler.
    let fatosVerificados: FactoVerificado[] | undefined;
    try {
      const cruas = extrairClaims(rawFrases);
      const calibradas = extrairClaims(frasesCalibradas);
      // une sem duplicar frases idênticas; prioriza as cruas (com dígitos)
      const claims = [...new Set([...cruas, ...calibradas])];
      if (claims.length) {
        onProgress?.(4, 4, "4/4 · Verificando fatos científicos na web...");
        fatosVerificados = await verificarFatos(claims, (prompt, sys) =>
          callOpenCodeChat(prompt, sys, modelUsed, 0.2).then((r) => r.content)
        );
      }
    } catch {
      // verificação é best-effort; nunca quebra a geração
    }

    return {
      roteiro: {
        titulo,
        frases: frasesCalibradas,
        formato: formatoEfetivo,
        estiloVideo,
        plano,
        ganchoNota: nota,
        ...(fatosVerificados?.length ? { fatosVerificados } : {}),
      },
      provider: `OpenCode Go (${modelUsed} · 4 passadas)`,
      isDemo: false,
    };
  }

  onProgress?.(1, 4, "1/4 · Modo demonstração: estruturando plano base...");
  onProgress?.(2, 4, "2/4 · Modo demonstração: preenchendo falas de exemplo...");
  onProgress?.(3, 4, "3/4 · Modo demonstração: pontuando abertura...");
  onProgress?.(4, 4, "4/4 · Modo demonstração: concluído (configure OPENCODE_API_KEY para IA real)...");

  const demoPlan: ScriptPlan = {
    protagonista: "Protagonista determinado no centro da ação",
    conflito: cleanPedido,
    virada: "Na hora decisiva, o verdadeiro motivo por trás de tudo é revelado.",
    desfecho: "O plano aparentemente impossível se encaixa com perfeição.",
  };

  const baseFrases = [
    `Ninguém entendia por que tudo parou exatamente à meia-noite naquele lugar.`,
    `Logo cedo, o protagonista pegou sua lanterna e examinou cada pista com atenção.`,
    `As marcas antigas nas paredes apontavam para um segredo escondido há anos.`,
    `Sem perder tempo, ele correu até o computador para testar sua teoria.`,
    `De repente, um sinal luminoso forte fez todo mundo olhar para cima.`,
    `Ele abriu o cofre com cuidado, mas encontrou um bilhete inesperado lá dentro.`,
    `Na hora decisiva, uma virada surpreendente mudou todo o rumo da história.`,
    `Enquanto o alarme tocava, a peça final do mistério finalmente apareceu.`,
    `A verdade estava bem diante dos olhos de quem soubesse observar.`,
    `No fim, o que parecia um erro grave era o plano perfeito.`,
    `E assim, ninguém nunca mais duvidou daquela descoberta incrível.`,
    `Bastou um ajuste de sete minutos para transformar tudo em segundos.`,
    `Cada detalhe daquela noite fazia sentido agora diante da plateia.`,
    `Tudo se encaixou no último instante como um relógio preciso.`,
  ].slice(0, targetPhrases);

  return {
    roteiro: {
      titulo: cleanPedido.slice(0, 46),
      frases: baseFrases,
      formato: formatoEfetivo,
      estiloVideo,
      plano: demoPlan,
      ganchoNota: pontuarGancho(baseFrases[0], cleanPedido),
    },
    provider: "Modo Demonstração (sem OPENCODE_API_KEY)",
    isDemo: true,
  };
}

// ---------------- Cenários & Modelador Procedural 3D ----------------

function inferScenarioFromText(text: string): CenarioId {
  const t = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/(farol|mar|praia|navio|ilha|oceano|porto)/.test(t)) return "litoral";
  if (/(laboratorio|cientista|experimento|formula|frasco|virus)/.test(t)) return "laboratorio";
  if (/(escritorio|reuniao|chefe|empresa|computador|contrato|hacker)/.test(t)) return "escritorio";
  if (/(escola|aula|professor|aluno|quadro|prova)/.test(t)) return "escola";
  if (/(hospital|medico|clinica|paciente|remedio)/.test(t)) return "hospital";
  if (/(cozinha|bolo|receita|chef|padaria|comida)/.test(t)) return "cozinha";
  if (/(floresta|mata|arvore|selva|trilha)/.test(t)) return "floresta";
  if (/(deserto|duna|areia|piramide|calor)/.test(t)) return "deserto";
  if (/(neve|gelo|montanha|inverno|frio)/.test(t)) return "neve";
  if (/(espaco|lua|foguete|planeta|astronauta|estrela|marte)/.test(t)) return "espaco";
  if (/(casa|sala|sofa|familia|quarto)/.test(t)) return "casa";
  if (/(palco|show|musica|cantor|plateia|academia)/.test(t)) return "palco";
  if (/(campo|fazenda|sitio|rio)/.test(t)) return "campo";
  return "cidade";
}

function buildCustomLugar(cenarioCustom: string, fallbackCenario: CenarioId): LugarDef {
  const t = cenarioCustom.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const isInterior = /(oficina|sala|quarto|cozinha|laboratorio|escritorio|academia|caverna|subterraneo|dentro|loja|galpao|castelo|biblioteca|comando)/.test(
    t
  );
  const isSpaceOrNight = /(marte|lua|espaco|noite|neon|escuro|comando)/.test(t);
  const corChao = /(marte|vermelh|vulcao)/.test(t)
    ? "#9a3412"
    : /(neve|gelo)/.test(t)
    ? "#e2e8f0"
    : /(neon|cyber|espaco|comando)/.test(t)
    ? "#1e1b4b"
    : isInterior
    ? "#7c5836"
    : "#4d8a3f";
  const corParede = isSpaceOrNight ? "#0f172a" : "#dfd3be";

  const objs: ElementoTipo[] = [];
  if (/(foguete|marte|lua)/.test(t)) objs.push("foguete");
  if (/(computador|hacker|neon|oficina|comando)/.test(t)) objs.push("computador");
  if (/(mesa|oficina|relogio|bancada)/.test(t)) objs.push("mesa");
  if (/(lareira|fogo|fogueira)/.test(t)) objs.push("fogueira");
  if (/(cofre|banco|tesouro)/.test(t)) objs.push("cofre");
  if (/(arvore|floresta|parque)/.test(t)) objs.push("arvore");
  if (/(castelo|medieval)/.test(t)) objs.push("castelo");
  if (objs.length === 0) objs.push(fallbackCenario === "litoral" ? "farol" : "mesa", "placa");

  return {
    id: "principal",
    nome: cenarioCustom.slice(0, 32) || CENARIOS[fallbackCenario],
    cenario: "livre",
    tipo: isInterior ? "interior" : "exterior",
    corChao,
    corParede,
    objetos: objs.slice(0, 4),
  };
}

function normalizarModelosCustom(rawList: unknown, lugarIds: Set<string>): CustomModel3D[] {
  if (!Array.isArray(rawList)) return [];
  const formas = ["box", "cylinder", "sphere", "cone", "torus"] as const;
  return rawList.slice(0, 3).map((m, idx) => {
    const obj = (m || {}) as Partial<CustomModel3D>;
    const rawParts = Array.isArray(obj.partes) ? obj.partes.slice(0, 10) : [];
    const partes: PrimitivePart[] = rawParts.map((pt) => {
      const p = (pt || {}) as Partial<PrimitivePart>;
      return {
        forma: pick(p.forma, formas, "box"),
        pos: [
          clampNum(p.pos?.[0], -3, 3, 0),
          clampNum(p.pos?.[1], 0, 5, 0.5),
          clampNum(p.pos?.[2], -3, 3, 0),
        ],
        escala: [
          clampNum(p.escala?.[0], 0.08, 4.5, 0.6),
          clampNum(p.escala?.[1], 0.08, 4.5, 0.6),
          clampNum(p.escala?.[2], 0.08, 4.5, 0.6),
        ],
        rot: p.rot
          ? [
              clampNum(p.rot[0], -3.14, 3.14, 0),
              clampNum(p.rot[1], -3.14, 3.14, 0),
              clampNum(p.rot[2], -3.14, 3.14, 0),
            ]
          : undefined,
        cor: sanitizeHex(p.cor, "#94a3b8"),
        emissivo: Boolean(p.emissivo),
      };
    });
    if (partes.length === 0) {
      partes.push({
        forma: "box",
        pos: [0, 0.7, 0],
        escala: [1, 1.4, 1],
        cor: "#60a5fa",
      });
    }
    return {
      id: String(obj.id || `modelo${idx + 1}`).toLowerCase().replace(/[^a-z0-9_-]/g, "") || `modelo${idx + 1}`,
      nome: String(obj.nome || `Objeto ${idx + 1}`).slice(0, 32),
      onde: pick(obj.onde, ONDES, idx === 0 ? "esquerda" : "direita") as OndeId,
      lugar: obj.lugar && lugarIds.has(obj.lugar) ? obj.lugar : undefined,
      partes,
    };
  });
}

function normalizarFenomenos(rawList: unknown, totalFrases: number): Fenomeno3D[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.slice(0, 2).map((f, idx) => {
    const obj = (f || {}) as Partial<Fenomeno3D>;
    const frasesValidas = Array.isArray(obj.frases)
      ? obj.frases.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < totalFrases)
      : [Math.max(0, totalFrases - 2)];
    return {
      id: String(obj.id || `fen${idx + 1}`).toLowerCase().replace(/[^a-z0-9_-]/g, "") || `fen${idx + 1}`,
      nome: String(obj.nome || "Fenômeno").slice(0, 28),
      tipo: pick(obj.tipo, FENOMENO_TIPOS, "nuvem_energia") as FenomenoTipo,
      cor: sanitizeHex(obj.cor, "#38bdf8"),
      corSecundaria: obj.corSecundaria ? sanitizeHex(obj.corSecundaria, "#a855f7") : undefined,
      frases: frasesValidas.length ? frasesValidas : [Math.max(0, totalFrases - 2)],
      onde: obj.onde ? (pick(obj.onde, ONDES, "centro") as OndeId) : "centro",
      lugar: typeof obj.lugar === "string" ? obj.lugar : undefined,
    };
  });
}

function inferDemoModelsAndFenomenos(
  fullText: string,
  totalFrases: number
): { modelosCustom: CustomModel3D[]; fenomenos: Fenomeno3D[] } {
  const t = fullText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const modelosCustom: CustomModel3D[] = [];
  const fenomenos: Fenomeno3D[] = [];

  if (/(relogio|tempo|maquina)/.test(t)) {
    modelosCustom.push({
      id: "relogio_gigante",
      nome: "Relógio de Engrenagens",
      onde: "esquerda",
      partes: [
        { forma: "box", pos: [0, 1.1, 0], escala: [1.0, 2.2, 0.5], cor: "#78350f" },
        { forma: "cylinder", pos: [0, 1.75, 0.28], escala: [0.42, 0.08, 0.42], rot: [1.57, 0, 0], cor: "#fef3c7", emissivo: true },
        { forma: "cylinder", pos: [0, 0.85, 0.28], escala: [0.16, 0.08, 0.16], rot: [1.57, 0, 0], cor: "#fbbf24" },
      ],
    });
  } else if (/(academia|haltere|peso|campeao)/.test(t)) {
    modelosCustom.push({
      id: "rack_pesos",
      nome: "Estação de Supino",
      onde: "direita",
      partes: [
        { forma: "box", pos: [0, 0.3, 0], escala: [1.5, 0.35, 0.55], cor: "#1e293b" },
        { forma: "cylinder", pos: [-0.6, 0.9, 0], escala: [0.07, 1.2, 0.07], cor: "#94a3b8" },
        { forma: "cylinder", pos: [0.6, 0.9, 0], escala: [0.07, 1.2, 0.07], cor: "#94a3b8" },
        { forma: "cylinder", pos: [0, 1.35, 0], escala: [0.05, 1.8, 0.05], rot: [0, 0, 1.57], cor: "#cbd5e1" },
      ],
    });
  }

  if (/(portal|energia|hacker|sinal|luz|laser)/.test(t)) {
    fenomenos.push({
      id: "portal_energia",
      nome: "Campo de Energia",
      tipo: /(hacker|sinal|laser)/.test(t) ? "feixe" : "portal",
      cor: "#38bdf8",
      corSecundaria: "#818cf8",
      frases: [Math.max(0, totalFrases - 2), Math.max(0, totalFrases - 1)],
      onde: "fundo",
    });
  } else if (/(onda|tsunami|mar|tempestade)/.test(t)) {
    fenomenos.push({
      id: "onda_mar",
      nome: "Onda Gigante",
      tipo: "onda",
      cor: "#0284c7",
      corSecundaria: "#bae6fd",
      frases: [Math.max(0, totalFrases - 2)],
      onde: "fundo",
    });
  }

  return { modelosCustom, fenomenos };
}

// ---------------- Storyboard Base + Regras + 5 Camadas IA ----------------

export function buildRuleBasedStoryboard(
  titulo: string,
  frases: string[],
  pedido = "",
  cenarioCustom = ""
): Storyboard {
  const fullText = `${titulo} ${pedido} ${cenarioCustom} ${frases.join(" ")}`;
  const inferred = inferScenarioFromText(fullText);
  const usesCustom = Boolean(cenarioCustom.trim());
  const cenario: CenarioId = usesCustom ? "livre" : inferred;
  const clima: ClimaId = /(misterio|segredo|sumiu|noite|farol|enigma)/i.test(fullText)
    ? "misterio"
    : /(rir|engracad|comedia|trapalh|humilhou)/i.test(fullText)
    ? "comedia"
    : "aventura";

  const lugares: LugarDef[] = usesCustom
    ? [buildCustomLugar(cenarioCustom, inferred)]
    : [{ id: "principal", nome: CENARIOS[inferred], cenario: inferred }];

  const elenco: ActorDef[] = [
    {
      id: "protagonista",
      nome: "Léo",
      lugar: "centro",
      ficha: {
        pele: "#f2c6a0",
        camisa: "#3b82f6",
        calca: "#1e293b",
        sapato: "#1f2937",
        cabelo: "curto",
        corCabelo: "#2c1d14",
        chapeu: inferred === "litoral" ? "gorro" : inferred === "cozinha" ? "chef" : "nenhum",
        jaleco: inferred === "laboratorio" || inferred === "hospital" ? "#f8fafc" : null,
        corpo: "adulto",
      },
    },
    {
      id: "parceiro",
      nome: "Clara",
      lugar: "direita",
      ficha: {
        pele: "#e0ac84",
        camisa: "#f59e0b",
        calca: "#334155",
        sapato: "#292524",
        cabelo: "longo",
        corCabelo: "#4a2c1d",
        oculos: inferred === "escritorio" || inferred === "laboratorio",
        corpo: "adulto",
      },
    },
  ];

  const defaultElement: SceneElement[] =
    inferred === "litoral"
      ? [{ id: "farol", tipo: "farol", onde: "fundo-esquerda" }, { id: "navio", tipo: "navio", onde: "mar" }]
      : inferred === "espaco"
      ? [{ id: "foguete", tipo: "foguete", onde: "fundo-direita" }, { id: "pedra", tipo: "pedra", onde: "esquerda" }]
      : inferred === "escritorio" || inferred === "laboratorio"
      ? [{ id: "mesa", tipo: "mesa", onde: "centro" }, { id: "pc", tipo: "computador", onde: "direita" }]
      : [{ id: "arvore", tipo: "arvore", onde: "fundo-esquerda" }, { id: "placa", tipo: "placa", onde: "direita" }];

  const enqs: EnquadramentoId[] = ["medio", "close", "dois", "aberto", "detalhe", "baixo"];
  const movs: MovimentoId[] = ["aproximar", "lateral", "orbitar", "afastar", "subir", "parado"];
  const { modelosCustom, fenomenos } = inferDemoModelsAndFenomenos(fullText, frases.length);

  const planos: Shot[] = [];
  frases.forEach((txt, idx) => {
    const isLast = idx === frases.length - 1;
    const isTurn = idx === Math.max(1, frases.length - 2);
    const obj = inferObjectFromText(txt);
    const atividade = inferActivityFromText(txt);
    const quem = idx % 3 === 2 ? ["protagonista", "parceiro"] : [idx % 4 === 3 ? "parceiro" : "protagonista"];
    const acao: AcaoId = isLast
      ? "comemorar"
      : isTurn
      ? "surpreso"
      : atividade === "usar_computador"
      ? "digitar"
      : obj
      ? "mostrar"
      : idx % 2 === 0
      ? "falar"
      : "apontar";
    const expr: ExpressaoId = isLast
      ? "feliz"
      : isTurn
      ? "surpreso"
      : clima === "misterio"
      ? "pensativo"
      : "sorrindo";
    const tempoTxt = extrairTextoDeTempo(txt);

    planos.push({
      frase: idx,
      beat: idx === 0 ? "gancho" : isTurn ? "virada" : isLast ? "fechamento" : "acao",
      enquadramento: isTurn ? "close" : enqs[idx % enqs.length],
      movimento: movs[idx % movs.length],
      foco: quem[0],
      quem,
      acao,
      expressoes: Object.fromEntries(quem.map((id) => [id, expr])),
      efeito: isTurn ? "exclamacao" : isLast ? "estrelas" : inferred === "litoral" && idx === 0 ? "chuva" : "nenhum",
      luz: clima === "misterio" ? (isLast ? "dourado" : "noite") : isTurn ? "quente" : "dia",
      lugar: lugares[0].id,
      atividade,
      texto: idx === 0 ? titulo.slice(0, 22) : tempoTxt || (isTurn ? "A VIRADA!" : undefined),
      textoPos: idx === 0 ? "topo" : "centro",
      textoEstilo: isTurn ? "impacto" : "selo",
      virada: isTurn,
      objeto: obj,
      eventos:
        isTurn && defaultElement[0]
          ? [{ elemento: defaultElement[0].id, acao: inferred === "litoral" ? "acender" : "balancar" }]
          : [],
    });

    // Sub-plano na palavra de contraste quando a frase tem virada interna
    const subPalavra = dividirSubtrechos(txt);
    if (subPalavra && planos.length < frases.length + 4) {
      planos.push({
        frase: idx,
        palavra: subPalavra,
        beat: "tensao",
        enquadramento: "close",
        movimento: "aproximar",
        foco: quem[0],
        quem,
        acao: "assustar",
        expressoes: { [quem[0]]: "surpreso" },
        efeito: "flash",
        luz: "quente",
        lugar: lugares[0].id,
        atividade,
        objeto: obj,
        virada: false,
      });
    }
  });

  for (let i = 1; i < planos.length; i++) {
    if (planos[i].enquadramento === planos[i - 1].enquadramento) {
      planos[i].enquadramento = enqs.find((e) => e !== planos[i - 1].enquadramento) || "close";
    }
  }

  return {
    titulo,
    cenario,
    cenarioCustom: cenarioCustom.trim() || undefined,
    lugares,
    modelosCustom,
    fenomenos,
    clima,
    estiloVisual: /(neon)/i.test(fullText) ? "neon" : clima === "misterio" ? "contraste" : "cinema",
    legenda: true,
    legendaEstilo: "palavra",
    seloLugar: (cenarioCustom.trim() || CENARIOS[inferred]).slice(0, 32).toUpperCase(),
    semente: Math.abs([...titulo].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 17)),
    elenco,
    elementos: defaultElement,
    planos,
  };
}

export function normalizeStoryboard(
  raw: Partial<Storyboard>,
  titulo: string,
  frases: string[],
  cenarioCustom = ""
): Storyboard {
  const base = buildRuleBasedStoryboard(titulo, frases, "", cenarioCustom);
  const cenarioKeys = Object.keys(CENARIOS) as CenarioId[];
  const climaKeys = Object.keys(CLIMAS) as ClimaId[];
  const estiloKeys = Object.keys(ESTILOS_VISUAIS) as EstiloVisualId[];

  const cenario = cenarioCustom.trim() ? "livre" : pick(raw.cenario, cenarioKeys, base.cenario);
  const clima = pick(raw.clima, climaKeys, base.clima);
  const estiloVisual = pick(raw.estiloVisual, estiloKeys, base.estiloVisual);

  const rawLugares = Array.isArray(raw.lugares) && raw.lugares.length ? raw.lugares.slice(0, 3) : base.lugares || [];
  const lugares: LugarDef[] = rawLugares.map((l, i) => ({
    id: String(l.id || `lugar${i + 1}`).toLowerCase().replace(/[^a-z0-9_-]/g, "") || `lugar${i + 1}`,
    nome: String(l.nome || `Cenário ${i + 1}`).slice(0, 40),
    cenario: pick(l.cenario, cenarioKeys, cenario),
    tipo: l.tipo === "interior" || l.tipo === "exterior" ? l.tipo : undefined,
    corChao: l.corChao ? sanitizeHex(l.corChao, "#4d8a3f") : undefined,
    corParede: l.corParede ? sanitizeHex(l.corParede, "#1e293b") : undefined,
    objetos: Array.isArray(l.objetos)
      ? l.objetos.map((o) => pick(o, ELEMENTOS, "mesa")).slice(0, 6)
      : undefined,
  }));
  if (lugares.length === 0) {
    lugares.push({ id: "principal", nome: CENARIOS[cenario], cenario });
  }
  const lugarIds = new Set(lugares.map((l) => l.id));

  const elencoRaw = Array.isArray(raw.elenco) && raw.elenco.length > 0 ? raw.elenco.slice(0, 4) : base.elenco;
  const posLugares: Array<"centro" | "esquerda" | "direita" | "fundo"> = ["centro", "direita", "esquerda", "fundo"];
  const elenco: ActorDef[] = elencoRaw.map((a, i) => ({
    id: String(a.id || `ator${i + 1}`).toLowerCase().replace(/[^a-z0-9_]/g, "") || `ator${i + 1}`,
    nome: String(a.nome || `Personagem ${i + 1}`),
    lugar: a.lugar && posLugares.includes(a.lugar) ? a.lugar : posLugares[i % posLugares.length],
    ficha: {
      pele: a.ficha?.pele || "#f2c6a0",
      camisa: a.ficha?.camisa || (i === 0 ? "#3b82f6" : "#f59e0b"),
      calca: a.ficha?.calca || "#1e293b",
      sapato: a.ficha?.sapato || "#111827",
      cabelo: a.ficha?.cabelo || "curto",
      corCabelo: a.ficha?.corCabelo || "#2c1d14",
      barba: Boolean(a.ficha?.barba),
      bigode: Boolean(a.ficha?.bigode),
      oculos: Boolean(a.ficha?.oculos),
      gravata: a.ficha?.gravata || null,
      jaleco: a.ficha?.jaleco || null,
      terno: a.ficha?.terno || null,
      vestido: a.ficha?.vestido || null,
      avental: a.ficha?.avental || null,
      chapeu: a.ficha?.chapeu || "nenhum",
      corChapeu: a.ficha?.corChapeu || "#dc2626",
      corpo: a.ficha?.corpo || "adulto",
      objeto: a.ficha?.objeto || null,
      glbUrl: a.ficha?.glbUrl || null,
    },
  }));
  const actorIds = new Set(elenco.map((a) => a.id));
  const defaultActor = elenco[0].id;

  const elementosRaw = Array.isArray(raw.elementos) ? raw.elementos.slice(0, 6) : base.elementos;
  const elementos: SceneElement[] = elementosRaw.map((e, i) => ({
    id: String(e.id || `${e.tipo || "elem"}${i}`).toLowerCase().replace(/[^a-z0-9_-]/g, ""),
    tipo: pick(e.tipo, ELEMENTOS, "arvore") as ElementoTipo,
    onde: pick(e.onde, ONDES, "fundo") as OndeId,
    lugar: typeof e.lugar === "string" ? e.lugar : undefined,
  }));
  const elemIds = new Set(elementos.map((e) => e.id));

  const rawPlanos = Array.isArray(raw.planos) && raw.planos.length ? raw.planos : base.planos;
  const planos: Shot[] = rawPlanos.map((p, idx) => {
    const fIdx = Math.max(0, Math.min(frases.length - 1, Number.isInteger(p.frase) ? p.frase : Math.min(idx, frases.length - 1)));
    const fraseTexto = frases[fIdx] || "";
    const quemList = Array.isArray(p.quem) ? p.quem.filter((id) => actorIds.has(id)) : [];
    const quem = quemList.length ? quemList : [defaultActor];
    const foco = p.foco && (actorIds.has(p.foco) || elemIds.has(p.foco)) ? p.foco : quem[0];

    const expressoes: Record<string, ExpressaoId> = {};
    for (const id of quem) {
      expressoes[id] = pick(p.expressoes?.[id], EXPRESSOES, "neutro");
    }

    const eventos = Array.isArray(p.eventos)
      ? p.eventos
          .filter((ev) => ev && elemIds.has(ev.elemento))
          .map((ev) => ({
            elemento: ev.elemento,
            acao: pick(ev.acao, ACOES_ELEMENTO, "balancar") as AcaoElementoId,
            palavra: ev.palavra ? String(ev.palavra) : undefined,
          }))
      : [];

    // Ações simultâneas por ator (o motor já sabe animar cada um diferente).
    const acoes: Record<string, AcaoId> = {};
    for (const [id, acao] of Object.entries(p.acoes || {})) {
      if (actorIds.has(id) && ACOES.includes(acao)) acoes[id] = acao;
    }

    const inferredObj = inferObjectFromText(fraseTexto);
    const objeto = p.objeto ? pick(p.objeto, OBJETOS, inferredObj || "papel") : inferredObj;

    // O motor do Cartoon lê `objetos[id]`, não `objeto`. Sem esta conversão a
    // mão fica vazia e o gesto "mostrar" acontece sem nada.
    const objetos: Record<string, ObjetoId> = {};
    for (const [id, obj] of Object.entries(p.objetos || {})) {
      if (actorIds.has(id) && OBJETOS.includes(obj as ObjetoId)) objetos[id] = obj as ObjetoId;
    }
    if (objeto) {
      const dono = actorIds.has(foco) ? foco : quem[0];
      if (dono && !objetos[dono]) objetos[dono] = objeto;
    }

    const textoPlaca: Record<string, string> = {};
    for (const [id, txt] of Object.entries(p.textoPlaca || {})) {
      if (actorIds.has(id) && String(txt).trim()) textoPlaca[id] = String(txt).trim().slice(0, 32);
    }
    const textoQuadro = p.textoQuadro ? String(p.textoQuadro).trim().slice(0, 48) : undefined;

    const inferredAct = inferActivityFromText(fraseTexto);
    const atividade = pick(p.atividade, ATIVIDADES, inferredAct);
    const lugar = p.lugar && lugarIds.has(p.lugar) ? p.lugar : lugares[0].id;
    const tempoTxt = extrairTextoDeTempo(fraseTexto);
    const acao = pick(p.acao, ACOES, objeto ? "segurar" : "falar") as AcaoId;

    return {
      frase: fIdx,
      palavra: p.palavra ? String(p.palavra).trim().slice(0, 24) : undefined,
      beat: p.beat,
      enquadramento: pick(p.enquadramento, ENQUADRAMENTOS, idx % 2 === 0 ? "medio" : "close") as EnquadramentoId,
      movimento: pick(p.movimento, MOVIMENTOS, "aproximar") as MovimentoId,
      foco,
      quem,
      acao,
      acoes: Object.keys(acoes).length ? acoes : undefined,
      expressoes,
      efeito: pick(p.efeito, EFEITOS, "nenhum") as EfeitoId,
      luz: pick(p.luz, LUZES, clima === "misterio" ? "noite" : "dia") as LuzId,
      lugar,
      atividade,
      texto: p.texto ? String(p.texto).slice(0, 32) : tempoTxt,
      textoPos: p.textoPos === "centro" ? "centro" : "topo",
      textoEstilo: p.textoEstilo === "impacto" || p.textoEstilo === "selo" ? p.textoEstilo : "padrao",
      virada: Boolean(p.virada),
      objeto,
      objetos: Object.keys(objetos).length ? objetos : undefined,
      mostrar: Boolean(p.mostrar) || acao === "mostrar",
      textoQuadro,
      textoPlaca: Object.keys(textoPlaca).length ? textoPlaca : undefined,
      eventos,
    };
  });

  // Garante que todas as frases tenham ao menos 1 plano
  const covered = new Set(planos.map((p) => p.frase));
  for (let i = 0; i < frases.length; i++) {
    if (!covered.has(i)) {
      const fallback = base.planos.find((bp) => bp.frase === i);
      if (fallback) planos.push(fallback);
    }
  }
  planos.sort((a, b) => a.frase - b.frase);

  // Nunca repetir o mesmo enquadramento em dois planos seguidos
  const fallbackEnqs: EnquadramentoId[] = ["medio", "close", "dois", "aberto", "detalhe", "baixo"];
  for (let i = 1; i < planos.length; i++) {
    if (planos[i].enquadramento === planos[i - 1].enquadramento) {
      planos[i].enquadramento = fallbackEnqs.find((e) => e !== planos[i - 1].enquadramento) || "close";
    }
  }

  const modelosCustom = raw.modelosCustom?.length
    ? normalizarModelosCustom(raw.modelosCustom, lugarIds)
    : base.modelosCustom;
  const fenomenos = raw.fenomenos?.length
    ? normalizarFenomenos(raw.fenomenos, frases.length)
    : base.fenomenos;

  return {
    titulo: String(raw.titulo || titulo),
    cenario,
    cenarioCustom: cenarioCustom.trim() || raw.cenarioCustom || undefined,
    lugares,
    modelosCustom,
    fenomenos,
    clima,
    estiloVisual,
    legenda: raw.legenda !== false,
    legendaEstilo: raw.legendaEstilo === "bloco" ? "bloco" : "palavra",
    seloLugar: raw.seloLugar
      ? String(raw.seloLugar).slice(0, 34)
      : (cenarioCustom.trim() || CENARIOS[cenario]).slice(0, 34).toUpperCase(),
    semente: typeof raw.semente === "number" ? raw.semente : base.semente,
    elenco,
    elementos,
    planos,
  };
}

// Elementos que o motor coloca naturalmente em interior/exterior. Serve para
// dar `lugar` a quem a IA esqueceu, em vez de o adaptador jogar tudo na
// primeira locação (freezer e caminhão paravam dentro da biblioteca).
const ELEMENTOS_INTERIOR = new Set<ElementoTipo>(["mesa", "computador", "bau", "cofre", "quadro", "espelho", "vaso"]);
const ELEMENTOS_INTERIOR_FIM = new Set<ElementoTipo>(["bau", "cofre", "espelho", "vaso"]);
const ELEMENTOS_EXTERIOR = new Set<ElementoTipo>([
  "predio", "carro", "pedra", "foguete", "placa", "arvore", "palmeira",
  "ponte", "estatua", "montanha", "navio", "farol", "trem", "carroca", "canhao",
  "palacio", "castelo", "muralha", "sino",
]);

const semAcento = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Etapa de QA/correção do storyboard: preenche `lugar` em elementos/modelos/
 * fenômenos, move eventos para a locação do plano e avisa quando o foco ou o
 * elenco não fecha. Não reescreve a história; corrige a geografia da cena.
 */
export function corrigirStoryboard(sb: Storyboard, frases: string[]): Storyboard {
  const lugares = sb.lugares?.length
    ? sb.lugares
    : [{ id: "principal", nome: sb.cenario, cenario: sb.cenario }];
  const ids = new Set(lugares.map((l) => l.id));
  const interiores = lugares.filter((l) => l.tipo === "interior");
  const exteriores = lugares.filter((l) => l.tipo !== "interior");
  const primeiroInterior = interiores[0]?.id || lugares[0].id;
  const ultimoInterior = interiores[interiores.length - 1]?.id || primeiroInterior;
  const primeiroExterior = exteriores[0]?.id || ultimoInterior;

  const avisos: string[] = [];
  const elementos = sb.elementos.map((e) => ({ ...e }));
  const modelos = (sb.modelosCustom || []).map((m) => ({ ...m }));
  const fenomenos = (sb.fenomenos || []).map((f) => ({ ...f }));
  const planos = sb.planos.map((p) => ({
    ...p,
    eventos: (p.eventos || []).map((ev) => ({ ...ev })),
  }));

  const valido = (lugar?: string) => Boolean(lugar && ids.has(lugar));
  const acharAlvo = (chave: string) =>
    elementos.find((e) => e.id === chave) ||
    elementos.find((e) => e.tipo === chave) ||
    modelos.find((m) => m.id === chave) ||
    fenomenos.find((f) => f.id === chave);

  const refsDoElemento = (id: string, tipo: string) =>
    planos.filter((p) =>
      (p.eventos || []).some((ev) => ev.elemento === id || ev.elemento === tipo)
    );

  const inferirElemento = (e: (typeof elementos)[number]): string => {
    const refs = refsDoElemento(e.id, e.tipo);
    if (refs[0] && valido(refs[0].lugar)) return refs[0].lugar!;
    if (ELEMENTOS_INTERIOR_FIM.has(e.tipo)) return ultimoInterior;
    if (ELEMENTOS_INTERIOR.has(e.tipo)) return primeiroInterior;
    if (ELEMENTOS_EXTERIOR.has(e.tipo)) return primeiroExterior;
    if (e.tipo === "fogueira") return primeiroInterior;
    return primeiroInterior;
  };

  const inferirModelo = (m: (typeof modelos)[number]): string => {
    const refs = planos.filter((p) =>
      (p.eventos || []).some((ev) => ev.elemento === m.id)
    );
    if (refs[0] && valido(refs[0].lugar)) return refs[0].lugar!;
    const t = semAcento(String(m.nome || ""));
    if (/congel|freezer|camara|restaur|gelo|frio/.test(t)) return ultimoInterior;
    if (/caminh|carro|onibus|trem|rua|patio|extern/.test(t)) return primeiroExterior;
    if (/fog|incend|chama/.test(t)) return primeiroInterior;
    return ultimoInterior;
  };

  const inferirFenomeno = (f: (typeof fenomenos)[number]): string => {
    const frasesDoFenomeno = Array.isArray(f.frases) ? f.frases : [];
    for (const fi of frasesDoFenomeno) {
      const p = planos.find((pl) => pl.frase === fi && valido(pl.lugar));
      if (p) return p.lugar!;
    }
    const t = semAcento(String(f.nome || f.tipo || ""));
    if (/fog|incend|chama/.test(t) || f.tipo === "fogo") return primeiroInterior;
    if (/luz|feixe|portal|energia|renasc/.test(t)) return ultimoInterior;
    return primeiroInterior;
  };

  for (const e of elementos) {
    if (valido(e.lugar)) continue;
    const antes = e.lugar;
    e.lugar = inferirElemento(e);
    avisos.push(
      `Elemento "${e.id}"${antes ? ` (${antes})` : ""} sem locação válida; colocado em "${e.lugar}".`
    );
  }
  for (const m of modelos) {
    if (valido(m.lugar)) continue;
    const antes = m.lugar;
    m.lugar = inferirModelo(m);
    avisos.push(
      `Modelo "${m.nome || m.id}"${antes ? ` (${antes})` : ""} sem locação válida; colocado em "${m.lugar}".`
    );
  }
  for (const f of fenomenos) {
    if (valido(f.lugar)) continue;
    f.lugar = inferirFenomeno(f);
    avisos.push(`Fenômeno "${f.nome || f.id}" sem locação válida; colocado em "${f.lugar}".`);
  }

  // Eventos: o alvo precisa existir e estar na mesma locação do plano.
  for (const p of planos) {
    p.eventos = (p.eventos || []).filter((ev) => {
      const alvo = acharAlvo(ev.elemento);
      if (!alvo) {
        avisos.push(`Plano ${p.frase + 1}: evento "${ev.acao}" aponta para "${ev.elemento}", que não existe. Removido.`);
        return false;
      }
      const alvoLugar = (alvo as { lugar?: string }).lugar;
      if (p.lugar && alvoLugar && alvoLugar !== p.lugar) {
        (alvo as { lugar?: string }).lugar = p.lugar;
        avisos.push(
          `Evento "${ev.acao}" movido de "${alvoLugar}" para "${p.lugar}" (locação do plano ${p.frase + 1}).`
        );
      }
      return true;
    });
  }

  // Foco em objeto: se o alvo ficou em outra locação, volta para o ator.
  const alvosDeFoco = new Map<string, { lugar?: string }>();
  for (const e of elementos) alvosDeFoco.set(e.id, e);
  for (const m of modelos) alvosDeFoco.set(m.id, m);
  for (const f of fenomenos) alvosDeFoco.set(f.id, f);
  for (const p of planos) {
    const alvo = alvosDeFoco.get(p.foco);
    if (alvo && p.lugar && alvo.lugar && alvo.lugar !== p.lugar) {
      const ator = (p.quem || [])[0];
      if (ator) {
        avisos.push(
          `Plano ${p.frase + 1}: foco "${p.foco}" estava em "${alvo.lugar}" e o plano em "${p.lugar}"; foco voltou para "${ator}".`
        );
        p.foco = ator;
      }
    }
  }

  // Elenco: evita duas pessoas com a mesma camisa (a distinção visual é o
  // principal sinal de identidade no cartoon).
  const camisas = new Map<string, string>();
  for (const a of sb.elenco || []) {
    const cor = String(a.ficha?.camisa || "").toLowerCase();
    if (!cor) continue;
    if (camisas.has(cor)) {
      avisos.push(`Elenco: "${a.nome}" usa a mesma camisa de "${camisas.get(cor)}"; troque a cor para diferenciar.`);
    } else {
      camisas.set(cor, a.nome);
    }
  }

  // Avisos de atividade: o normalizador já transforma inválida em "nenhuma";
  // avisa quando a frase pede uma ação que o motor não anima.
  for (const p of planos) {
    const txt = semAcento(frases[p.frase] || "");
    if (!p.atividade || p.atividade === "nenhuma") {
      if (/corrente|carregar caixa|passar caixa/.test(txt)) {
        avisos.push(`Plano ${p.frase + 1}: "corrente de braços" não existe no motor; use close de mãos passando livros.`);
      } else if (/secar|absorvente/.test(txt)) {
        avisos.push(`Plano ${p.frase + 1}: "secar página" não existe como atividade; use objeto papel + close.`);
      } else if (/congel|freezer|gelo/.test(txt)) {
        avisos.push(`Plano ${p.frase + 1}: congelamento não é atividade; aponte o foco para o modelo da câmara.`);
      }
    }
  }

  // Mesa solta no cenário só faz sentido se alguma atividade usa bancada.
  const usaMesa = planos.some((p) =>
    ["construir", "experimento", "cozinhar", "estudar", "escrever", "digitar"].includes(String(p.atividade))
  );
  for (const l of lugares) {
    const vistos = new Set<string>();
    l.objetos = (l.objetos || []).filter((o) => {
      if (vistos.has(o)) {
        avisos.push(`Lugar "${l.id}": objeto "${o}" repetido removido.`);
        return false;
      }
      vistos.add(o);
      if (!usaMesa && o === "mesa") return false;
      return true;
    });
  }
  if (!usaMesa) {
    for (let i = elementos.length - 1; i >= 0; i--) {
      if (elementos[i].tipo === "mesa") {
        avisos.push(`Elemento "mesa" removido: nenhuma atividade usa bancada.`);
        elementos.splice(i, 1);
      }
    }
    const restantes = new Set(elementos.map((e) => e.id));
    for (const p of planos) {
      p.eventos = (p.eventos || []).filter(
        (ev) => !ev.elemento || restantes.has(ev.elemento) || elementos.some((e) => e.tipo === ev.elemento)
      );
    }
  }

  // Foco em elemento removido (ex.: carro procedural apagado) volta para o ator.
  const alvosValidos = new Set([
    ...elementos.map((e) => e.id),
    ...modelos.map((m) => m.id),
    ...fenomenos.map((f) => f.id),
  ]);
  const elencoIds = new Set((sb.elenco || []).map((a) => a.id));
  for (const p of planos) {
    if (p.foco && !alvosValidos.has(p.foco) && !elencoIds.has(p.foco)) {
      const ator = (p.quem || [])[0] || sb.elenco?.[0]?.id;
      if (ator) {
        avisos.push(`Plano ${p.frase + 1}: foco "${p.foco}" não existe mais; voltou para "${ator}".`);
        p.foco = ator;
        if (p.enquadramento === "detalhe" || p.enquadramento === "macro") p.enquadramento = "medio";
      }
    }
  }

  // Ação e objeto concretos: o roteiro diz "ergue a colher", "limpa", "bate",
  // "despeja", "vira a chave"; o storyboard precisa refletir isso no rig.
  const OBJ_TXT: Array<[RegExp, string]> = [
    [/colher/, "colher"],
    [/pano|flanela/, "pano"],
    [/parafuso|solenoide/, "parafuso"],
    [/chave/, "chave"],
    [/garrafa|diesel|oleo/, "garrafa"],
    [/tablet|celular/, "celular"],
    [/martelo/, "martelo"],
    [/faca/, "faca"],
  ];
  const ACAO_TXT: Array<[RegExp, string]> = [
    [/ergue|levanta/, "erguer"],
    [/limpa/, "limpar"],
    [/bate|martela/, "bater"],
    [/despeja/, "despejar"],
    [/prende|vira|gira|aperta/, "girar"],
    [/treme|ronca|cospe/, "tremer"],
  ];
  for (const p of planos) {
    const txt = semAcento(frases[p.frase] || "");
    const ator = p.foco && elencoIds.has(p.foco) ? p.foco : (p.quem || [])[0];
    for (const [re, id] of OBJ_TXT) {
      if (!re.test(txt)) continue;
      const atual = ator ? p.objetos?.[ator] : p.objeto;
      if (ator && (!atual || atual === "faca") && atual !== id) {
        p.objetos = { ...(p.objetos || {}), [ator]: id as never };
        p.objeto = id as never;
        avisos.push(`Plano ${p.frase + 1}: objeto "${id}" definido pelo texto.`);
      }
      break;
    }
    const forte = [/limpa/, /bate|martela/, /despeja/, /prende|vira|gira|aperta/, /treme|ronca|cospe/].some((re) => re.test(txt));
    const trocavel = !p.acao || p.acao === "parado" || p.acao === "falar" || (forte && ["segurar", "mostrar", "surpreso"].includes(String(p.acao)));
    if (trocavel) {
      for (const [re, ac] of ACAO_TXT) {
        if (!re.test(txt)) continue;
        p.acao = ac as never;
        avisos.push(`Plano ${p.frase + 1}: ação "${ac}" definida pelo texto.`);
        break;
      }
    }
    if (/treme|ronca|cospe|fumaca/.test(txt)) p.efeito = "fumaca" as never;
  }

  // QA de enquadramento: detalhe/macro em ator corta a cabeça no motor 3D.
  const atoresIds = new Set((sb.elenco || []).map((a) => a.id));
  planos.forEach((p, i) => {
    if (atoresIds.has(p.foco) && (p.enquadramento === "detalhe" || p.enquadramento === "macro")) {
      avisos.push(
        `Plano ${i + 1}: ${p.enquadramento} no ator "${p.foco}" cortava a cabeça; trocado para plano médio.`
      );
      p.enquadramento = "medio";
    }
    if (p.atividade === "construir" && ["detalhe", "macro", "close"].includes(p.enquadramento)) {
      avisos.push(
        `Plano ${i + 1}: atividade "construir" em ${p.enquadramento} colocava a mesa na frente da câmera; virou plano médio.`
      );
      p.enquadramento = "medio";
      p.atividade = "nenhuma";
    }
  });

  // Gancho: se a primeira frase inteira cabe num único plano longo, corta no meio.
  const planosFrase0 = planos.filter((p) => p.frase === 0);
  const palavras0 = String(frases[0] || "").trim().split(/\s+/).filter(Boolean);
  if (planosFrase0.length === 1 && palavras0.length >= 7) {
    const base = planosFrase0[0];
    const meio = palavras0[Math.floor(palavras0.length / 2)].replace(/[^\p{L}\p{N}-]/gu, "");
    if (meio) {
      const novo = {
        ...base,
        palavra: meio,
        enquadramento: "panorama",
        movimento: "afastar",
        atividade: "nenhuma" as never,
        texto: undefined,
        eventos: [],
      };
      const idx = planos.indexOf(base);
      planos.splice(idx + 1, 0, novo as (typeof planos)[number]);
      avisos.push(`Gancho: frase 1 dividida em dois planos (corte em "${meio}") para não ficar parada.`);
    }
  }

  return { ...sb, lugares, elementos, modelosCustom: modelos, fenomenos, planos, avisos };
}

// ---------------- 5 Camadas IA do Storyboard ----------------

async function projetarLugaresIA(
  titulo: string,
  frases: string[],
  cenarioCustom: string,
  model?: string
): Promise<LugarDef[] | null> {
  try {
    const sys = "Você é arquiteto de cenários 3D para animações curtas. Responda APENAS em JSON válido.";
    const prompt = `Defina de 1 a 3 locações ("lugares") para esta história:
Título: "${titulo}"
${cenarioCustom.trim() ? `Cenário sob medida pedido: "${cenarioCustom.trim()}"` : ""}
Frases:
${frases.map((f, i) => `${i}: "${f}"`).join("\n")}

Cenários disponíveis: ${Object.keys(CENARIOS).join(", ")} (use "livre" quando houver cenário sob medida).
Objetos de cenário: ${ELEMENTOS.join(", ")}

Responda em JSON:
{"lugares": [{"id": "l1", "nome": "Nome curto", "cenario": "livre", "tipo": "interior", "corChao": "#334155", "corParede": "#0f172a", "objetos": ["mesa", "computador"]}]}`;
    const { content } = await callOpenCodeChat(prompt, sys, model, 0.5);
    const parsed = extractJsonObject<{ lugares?: LugarDef[] }>(content);
    return Array.isArray(parsed.lugares) && parsed.lugares.length ? parsed.lugares : null;
  } catch {
    return null;
  }
}

async function modelarObjetosIA(
  titulo: string,
  frases: string[],
  cenarioCustom: string,
  model?: string
): Promise<CustomModel3D[] | null> {
  try {
    const sys =
      "Você é modelador 3D procedural. Construa objetos especiais citados na história usando formas geométricas primitivas (box, cylinder, sphere, cone, torus). Responda APENAS em JSON válido.";
    const prompt = `Liste até 2 objetos 3D especiais que aparecem nesta história e não são simples itens de mão (ex.: máquina do tempo, portal, relógio gigante, troféu gigante, estação espacial, equipamento específico):
Título: "${titulo}"
Cenário: "${cenarioCustom}"
Frases: ${frases.join(" | ")}

Regras por objeto:
- 3 a 6 partes em "partes" usando forma: "box" | "cylinder" | "sphere" | "cone" | "torus"
- pos: [x, y, z] entre -2 e 2 (y >= 0)
- escala: [sx, sy, sz] entre 0.1 e 3.0
- onde: ${ONDES.join(", ")}

Responda em JSON (se nenhum objeto especial for necessário, retorne {"modelos": []}):
{"modelos": [{"id": "obj1", "nome": "Nome", "onde": "esquerda", "partes": [{"forma": "box", "pos": [0, 0.8, 0], "escala": [1, 1.6, 0.6], "cor": "#78350f", "emissivo": false}]}]}`;
    const { content } = await callOpenCodeChat(prompt, sys, model, 0.6);
    const parsed = extractJsonObject<{ modelos?: unknown[] }>(content);
    return Array.isArray(parsed.modelos) ? normalizarModelosCustom(parsed.modelos, new Set()) : null;
  } catch {
    return null;
  }
}

async function projetarFenomenosIA(
  titulo: string,
  frases: string[],
  model?: string
): Promise<Fenomeno3D[] | null> {
  try {
    const sys =
      "Você é diretor de efeitos especiais 3D (VFX). Responda APENAS em JSON válido.";
    const prompt = `Se a história descrever algum fenômeno visual grandioso (onda/tsunami, portal, tornado, feixe de luz, chuva de objetos, energia, explosão luminosa), crie até 2 fenômenos 3D ligados aos índices das frases (0 a ${frases.length - 1}).
Título: "${titulo}"
Frases:
${frases.map((f, i) => `${i}: "${f}"`).join("\n")}

Tipos permitidos: ${FENOMENO_TIPOS.join(", ")}
Se não houver fenômeno grandioso, retorne {"fenomenos": []}.
Responda em JSON:
{"fenomenos": [{"id": "f1", "nome": "Nome", "tipo": "portal", "cor": "#38bdf8", "corSecundaria": "#818cf8", "frases": [4, 5], "onde": "fundo"}]}`;
    const { content } = await callOpenCodeChat(prompt, sys, model, 0.5);
    const parsed = extractJsonObject<{ fenomenos?: unknown[] }>(content);
    return Array.isArray(parsed.fenomenos) ? normalizarFenomenos(parsed.fenomenos, frases.length) : null;
  } catch {
    return null;
  }
}

async function aplicarDirecaoIA(
  sb: Storyboard,
  frases: string[],
  model?: string
): Promise<Storyboard> {
  try {
    const sys =
      "Você é diretor de fotografia e montagem de animação 3D. Melhore o ritmo, sub-planos na palavra de virada, textos na tela e reações. Responda APENAS em JSON válido.";
    const prompt = `Revise os planos abaixo para deixar o vídeo mais cinematográfico e dinâmico.
Você pode:
1) Adicionar "palavra" em até 2 planos extras para cortar na palavra exata quando uma frase tiver mudança de emoção/virada.
2) Ajustar "enquadramento" (proibido repetir dois seguidos), "movimento", "efeito", "luz" e "texto" (curto, ex.: ano, número ou impacto).
3) Garantir "virada": true no clímax com evento no cenário.

Frases:
${frases.map((f, i) => `${i}: "${f}"`).join("\n")}
Elenco: ${sb.elenco.map((a) => a.id).join(", ")}
Elementos: ${sb.elementos.map((e) => e.id).join(", ")}
Planos atuais:
${JSON.stringify(sb.planos)}

Responda em JSON:
{"planos": [...]}`;
    const { content } = await callOpenCodeChat(prompt, sys, model, 0.55);
    const parsed = extractJsonObject<{ planos?: Shot[] }>(content);
    if (Array.isArray(parsed.planos) && parsed.planos.length >= frases.length) {
      return normalizeStoryboard({ ...sb, planos: parsed.planos }, sb.titulo, frases, sb.cenarioCustom || "");
    }
  } catch {
    // mantém storyboard base normalizado
  }
  return sb;
}

export function generateStoryboard(
  titulo: string,
  frases: string[],
  pedido = "",
  model?: string,
  cenarioCustom = "",
  onProgress?: ProgressCallback,
  estiloVideo: EstiloVideoId = "ricksclips60"
): Promise<{ storyboard: Storyboard; provider: string; isDemo: boolean }> {
  return withSession(() =>
    generateStoryboardImpl(titulo, frases, pedido, model, cenarioCustom, onProgress, estiloVideo)
  );
}

async function generateStoryboardImpl(
  titulo: string,
  frases: string[],
  pedido = "",
  model?: string,
  cenarioCustom = "",
  onProgress?: ProgressCallback,
  estiloVideo: EstiloVideoId = "ricksclips60"
): Promise<{ storyboard: Storyboard; provider: string; isDemo: boolean }> {
  const preset = ESTILOS_VIDEO[estiloVideo] || ESTILOS_VIDEO.ricksclips60;
  if (hasOpenCodeKey()) {
    const sys =
      "Você é diretor de fotografia e storyboard 3D. Use ESTRITAMENTE os valores permitidos do vocabulário. Responda APENAS com JSON válido.";

    onProgress?.(1, 5, "1/5 · Projetando locações 3D, modelos procedurais e fenômenos...");
    // Sequencial com pausa curta: as 3 chamadas em paralelo batiam o rate limit
    // do OpenCode Go e a resposta voltava como texto de erro (não JSON).
    const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const lugaresIA = await projetarLugaresIA(titulo, frases, cenarioCustom, model);
    const [modelosIA, fenomenosIA] = await Promise.all([
      espera(600).then(() => modelarObjetosIA(titulo, frases, cenarioCustom, model)),
      espera(1200).then(() => projetarFenomenosIA(titulo, frases, model)),
    ]);

    onProgress?.(2, 5, "2/5 · Montando elenco 3D e storyboard base...");
    const prompt = `Converta o roteiro abaixo em um storyboard JSON 3D completo.
Título: "${titulo}"
Pedido original: "${pedido}"
${cenarioCustom.trim() ? `Cenário sob medida pedido pelo usuário: "${cenarioCustom.trim()}"` : ""}
${lugaresIA ? `Locações já projetadas: ${JSON.stringify(lugaresIA)}` : ""}
Frases (índices 0 a ${frases.length - 1}):
${frases.map((f, i) => `${i}: "${f}"`).join("\n")}

Vocabulário permitido:
- cenario: ${Object.keys(CENARIOS).join(", ")}
- clima: ${Object.keys(CLIMAS).join(", ")}
- estiloVisual: ${Object.keys(ESTILOS_VISUAIS).join(", ")}
- enquadramento: ${ENQUADRAMENTOS.join(", ")}
- movimento: ${MOVIMENTOS.join(", ")}
- acao: ${ACOES.join(", ")}
- atividade (prop 3D automático): ${ATIVIDADES.join(", ")}
- expressao: ${EXPRESSOES.join(", ")}
- efeito: ${EFEITOS.join(", ")}
- luz: ${LUZES.join(", ")}
- elemento tipo: ${ELEMENTOS.join(", ")}
- elemento onde: ${ONDES.join(", ")}
- evento acao: ${ACOES_ELEMENTO.join(", ")}
- objeto na mao: ${OBJETOS.join(", ")}

Regras importantes de direção cinematográfica:
1. Crie 1 a 3 personagens em "elenco" com IDs simples e cores hex harmoniosas na "ficha". Sempre preencha "genero" ("masculino" ou "feminino"), "cabelo" e "corCabelo"; personagens diferentes precisam de silhueta diferente.
2. Use as locações em "lugares" (ou crie até 3). Se houver cenário sob medida, use cenario: "livre".
3. Crie 2 a 4 "elementos" 3D relevantes para o cenário.
4. Crie planos para TODAS as frases (0..${frases.length - 1}), informando "lugar", "atividade" 3D e "objeto" na mão sempre que a frase sugerir ação física.
5. PROIBIDO repetir o mesmo "enquadramento" em dois planos consecutivos e varie o "movimento" de câmera.
6. Marque o clímax com "virada": true, contraste de "luz", "efeito" impactante e "eventos" no cenário.
7. Se a descrição corresponder a um cenário pronto do vocabulário (litoral, cidade, floresta, academia, oficina, etc.), use esse cenário; "livre" só para lugares que não existem na lista.
8. Elementos grandes (farol, prédio, montanha, navio, castelo, trem, muralha, palácio) devem ficar em "longe", "fundo", "fundo-esquerda", "fundo-direita" ou "mar". Nunca use "perto" para eles.
9. "foco" pode ser um ID de "quem" ou um ID de "elementos". Use foco em elemento apenas com "detalhe" ou "macro" (ex.: a chave, o carro, o farol). "quem" só pode conter IDs do elenco. Use "dois" apenas quando dois personagens interagem.
10. "close" é rosto; para objeto use "detalhe" ou "macro". Não coloque um objeto gigante na frente de um close.
11. "texto" na tela deve ser curto: no máximo 2 palavras ou um número/ano. Nunca invente uma frase inteira. "textoQuadro" escreve na lousa (atividade "ensinar"); "textoPlaca" é o texto da placa na mão do ator.
12. Use "objeto" para o objeto na mão do foco; "mostrar": true quando o personagem ergue esse objeto para a câmera. Para reações diferentes no mesmo plano, use "acoes": { "idDoAtor": "acao" } (o "acao" do plano vale para quem não estiver em "acoes"). Use no máximo 1 evento por plano e referencie apenas elementos existentes em "elementos".
13. Todo "elemento", "modeloCustom" e "fenomeno" precisa de "lugar": o id da locação onde ele existe. Eventos só podem referenciar objetos da mesma locação do plano (freezer na câmara, caminhão na rua, fogo na biblioteca).
14. Estilo ${preset.nome}: ${preset.descricao}
- Use ${preset.planosMin} a ${preset.planosMax} planos, com cenário 3D rico e multidão de figurantes.
- Cada frase precisa de uma ação visual concreta; evite planos só de rosto falando.
- Varie câmera, luz e lugar; use 2 a 3 locações.

Formato JSON:
{
  "cenario": "litoral",
  "lugares": [{ "id": "l1", "nome": "Farol da Costa", "cenario": "litoral" }],
  "clima": "misterio",
  "estiloVisual": "cinema",
  "legenda": true,
  "legendaEstilo": "palavra",
  "seloLugar": "FAROL DA COSTA",
  "elenco": [
    { "id": "leo", "nome": "Léo", "lugar": "centro", "ficha": { "genero": "masculino", "pele": "#f2c6a0", "camisa": "#2f4a7a", "calca": "#1f2937", "cabelo": "curto", "corCabelo": "#2c1d14", "chapeu": "nenhum", "corpo": "adulto" } }
  ],
  "elementos": [
    { "id": "farol1", "tipo": "farol", "onde": "fundo-esquerda", "lugar": "l1" }
  ],
  "planos": [
    {
      "frase": 0,
      "lugar": "l1",
      "enquadramento": "medio",
      "movimento": "aproximar",
      "foco": "leo",
      "quem": ["leo"],
      "acao": "falar",
      "acoes": {},
      "atividade": "nenhuma",
      "expressoes": { "leo": "serio" },
      "efeito": "nenhum",
      "luz": "noite",
      "texto": "1850",
      "textoPos": "topo",
      "textoEstilo": "selo",
      "virada": false,
      "objeto": null,
      "mostrar": false,
      "textoQuadro": "",
      "textoPlaca": {},
      "eventos": []
    }
  ]
}`;
    const { content: raw, modelUsed } = await callOpenCodeChat(prompt, sys, model);
    const parsed = extractJsonObject<Partial<Storyboard>>(raw);

    onProgress?.(3, 5, "3/5 · Normalizando vocabulário, objetos e atividades 3D...");
    const baseSb = normalizeStoryboard(
      {
        ...parsed,
        lugares: lugaresIA || parsed.lugares,
        modelosCustom: modelosIA || parsed.modelosCustom,
        fenomenos: fenomenosIA || parsed.fenomenos,
      },
      titulo,
      frases,
      cenarioCustom
    );
    baseSb.estiloVideo = estiloVideo;

    onProgress?.(4, 5, "4/5 · Passe do Diretor (ritmo, sub-planos por palavra e clímax)...");
    const directedSb = await aplicarDirecaoIA(baseSb, frases, modelUsed);

    onProgress?.(5, 5, "5/5 · QA de locação, eventos e elenco...");
    const finalSb = corrigirStoryboard(directedSb, frases);
    return {
      storyboard: finalSb,
      provider: `OpenCode Go (${modelUsed} · 5 camadas + QA)`,
      isDemo: false,
    };
  }

  onProgress?.(1, 5, "1/5 · Modo demonstração: montando cenário por regras...");
  onProgress?.(2, 5, "2/5 · Modo demonstração: gerando elenco e planos...");
  onProgress?.(3, 5, "3/5 · Modo demonstração: inferindo objetos e atividades...");
  onProgress?.(4, 5, "4/5 · Modo demonstração: ajustando enquadramentos...");
  onProgress?.(5, 5, "5/5 · Storyboard de demonstração pronto...");

  const demo = buildRuleBasedStoryboard(titulo, frases, pedido, cenarioCustom);
  demo.estiloVideo = estiloVideo;
  return {
    storyboard: corrigirStoryboard(demo, frases),
    provider: "Modo Demonstração (sem OPENCODE_API_KEY)",
    isDemo: true,
  };
}
