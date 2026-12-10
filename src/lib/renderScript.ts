import { ProjectData } from "./vocabulary";

/** Formato que o motor de cena (engine/render-main.js) consome. */
export interface RenderLine {
  i: number;
  text: string;
  start: number;
  end: number;
  quem: string[];
  mood: string;
  camera: string;
}

export interface RenderWord {
  w: string;
  start: number;
  end: number;
  line: number;
}

export interface RenderActor {
  id: string;
  nome: string;
  cor?: string;
  ficha?: Record<string, unknown>;
}

export interface RenderScript {
  slug: string;
  titulo: string;
  look: "day" | "warm" | "night";
  set: "office";
  captions: boolean;
  cast: RenderActor[];
  lines: RenderLine[];
  words: RenderWord[];
  duracao: number;
  props: unknown[];
  cenarioCustom?: string;
}

const CORES = ["#ee7a10", "#f2cf2c", "#2fa36b", "#3d5a9c", "#e5483a", "#9a6ad6", "#f27fb2", "#3f8de0"];

/** Hue approximado (0-360) para checar se duas cores caem na mesma família. */
function hueDe(hex: string): number {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return ((h * 60) + 360) % 360;
}

/**
 * Distinctness (regra do cartoon-short-kit): dois personagens não podem
 * dividir mais de 1 entre silhueta-visual (aqui: cor principal). A cor é o
 * maior sinal de identidade no nosso elenco; varre a paleta em ordem até
 * achar uma cor fora da família de quem já usa.
 */
function elencoDistinto(cast: RenderActor[]): RenderActor[] {
  const usadas: number[] = [];
  for (let i = 0; i < cast.length; i++) {
    let melhor = CORES[i % CORES.length];
    let melhorDist = -1;
    for (const cor of CORES) {
      const h = hueDe(cor);
      const d = usadas.length
        ? Math.min(...usadas.map((u) => Math.min(Math.abs(u - h), 360 - Math.abs(u - h))))
        : 999;
      if (d > melhorDist) { melhorDist = d; melhor = cor; }
    }
    cast[i].cor = melhor;
    usadas.push(hueDe(melhor));
  }
  return cast;
}

const PALAVRAS_POR_SEGUNDO = 3;

/** Estima o tempo de cada palavra quando o projeto ainda não tem narração. */
function estimarTimings(frases: string[]): { s: number; e: number; palavras: { w: string; s: number; e: number }[] }[] {
  let cursor = 0.2;
  return frases.map((texto) => {
    const palavras = texto.split(/\s+/).filter(Boolean);
    const durPorPalavra = 1 / PALAVRAS_POR_SEGUNDO;
    const s = cursor;
    const lista = palavras.map((w) => {
      const inicio = cursor;
      cursor += durPorPalavra;
      return { w, s: +inicio.toFixed(3), e: +cursor.toFixed(3) };
    });
    const e = cursor;
    cursor += 0.22;
    return { s, e, palavras: lista };
  });
}

/**
 * Converte um projeto do estúdio no roteiro que o motor 3D renderiza.
 * Prefere os tempos reais da narração; sem eles, estima por palavras/segundo.
 */
export function buildRenderScript(project: ProjectData): RenderScript | null {
  const frases = project.roteiro?.frases?.filter((f) => f.trim()) || [];
  if (!frases.length) return null;

  const tempos = project.tempos?.frases?.length ? project.tempos.frases : null;
  const timings = tempos
    ? tempos.map((f) => ({ s: f.s, e: f.e, palavras: f.palavras }))
    : estimarTimings(frases);

  // Elenco: usa os atores do storyboard quando existem; senão, um protagonista
  const atoresSb = project.storyboard?.elenco || [];
  const castBruto: RenderActor[] = atoresSb.length
    ? atoresSb.map((a, i) => ({ id: a.id, nome: a.nome, cor: CORES[i % CORES.length], ficha: a.ficha as Record<string, unknown> | undefined }))
    : [{ id: "p1", nome: "Protagonista", cor: CORES[0] }];
  const cast = elencoDistinto(castBruto);

  const lines: RenderLine[] = [];
  const words: RenderWord[] = [];

  timings.forEach((t, i) => {
    const texto = frases[i] || "";
    const plano = project.storyboard?.planos?.find((p) => p.frase === i);

    // quem está em quadro: o "quem" do plano, senão alterna os atores
    const quem = plano?.quem?.length ? plano.quem : [cast[i % cast.length].id];
    const presentes = quem.filter((id) => cast.some((a) => a.id === id));

    lines.push({
      i,
      text: texto,
      start: +t.s.toFixed(3),
      end: +t.e.toFixed(3),
      quem: presentes.length ? presentes : [cast[0].id],
      mood: mapHumor(plano?.expressoes, presentes[0]),
      camera: mapCamera(plano?.enquadramento, plano?.movimento, i, frases.length),
    });

    t.palavras.forEach((p) => {
      words.push({ w: p.w, start: p.s, end: p.e, line: i });
    });
  });

  const duracao = lines.length ? lines[lines.length - 1].end : 0;

  return {
    slug: project.slug,
    titulo: project.titulo,
    look: "day",
    set: "office",
    captions: true,
    cast,
    lines,
    words,
    duracao,
    props: project.storyboard?.props || [],
    cenarioCustom: project.storyboard?.cenarioCustom,
  };
}

/** Expressão do storyboard (EXPRESSOES) → rosto que o motor sabe desenhar (FACES). */
const HUMORES: Record<string, string> = {
  neutro: "calm",
  serio: "serious",
  sorrindo: "happy",
  feliz: "happy",
  rindo: "laugh",
  bravo: "angry",
  raiva: "angry",
  triste: "sad",
  assustado: "surprised",
  surpreso: "surprised",
  pensativo: "flat",
  orgulhoso: "smug",
  nervoso: "pale",
  debochado: "smug",
  teimoso: "squint",
  desconfiado: "squint",
  dormindo: "calm",
  aliviado: "happy",
  tonto: "surprised",
  confiante: "smug",
  preocupado: "sad",
  curioso: "listen",
};

function mapHumor(expressoes: Record<string, string> | undefined, atorId?: string): string {
  if (!expressoes) return "calm";
  const valor = (atorId && expressoes[atorId]) || Object.values(expressoes)[0];
  if (!valor) return "calm";
  return HUMORES[valor.toLowerCase()] || "calm";
}

/** Enquadramento do storyboard (ENQUADRAMENTOS) → câmera que o motor sabe mover. */
const CAMERAS_POR_ENQUADRAMENTO: Record<string, string> = {
  close: "close",
  detalhe: "close",
  macro: "close",
  medio: "medium",
  dois: "medium",
  aberto: "wide",
  panorama: "wide",
  cima: "high",
  baixo: "low",
};

function mapCamera(enquadramento?: string, movimento?: string, indice = 0, total = 1): string {
  // Abre largo, aproxima no meio, fecha no clímax
  const progresso = total > 1 ? indice / (total - 1) : 0.5;
  const enq = enquadramento && CAMERAS_POR_ENQUADRAMENTO[enquadramento.toLowerCase()];
  if (enq) return enq;
  if (movimento) {
    const m = movimento.toLowerCase();
    if (m.includes("orbit") || m.includes("lateral")) return "pan";
    if (m.includes("dutch") || m.includes("inclin")) return "dutch";
  }
  if (indice === 0) return "wide";
  if (progresso > 0.75) return "close";
  return "medium";
}
