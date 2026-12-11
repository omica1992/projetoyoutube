export const CENARIOS = {
  livre: "Cenário sob medida (descrito por você)",
  cidade: "Rua com prédios urbanos",
  casa: "Sala de estar aconchegante",
  escritorio: "Escritório moderno",
  laboratorio: "Laboratório de ciência",
  escola: "Sala de aula",
  hospital: "Clínica ou hospital",
  cozinha: "Cozinha equipada",
  academia: "Academia de treino",
  oficina: "Oficina / forja com engrenagens",
  tribunal: "Tribunal / júri",
  salao: "Salão real / palácio",
  campo: "Campo verde e montanhas",
  vila: "Vila antiga / histórica",
  litoral: "Praia, mar e cais",
  floresta: "Floresta densa",
  deserto: "Deserto e dunas",
  neve: "Montanhas nevadas",
  espaco: "Superfície lunar e estrelas",
  palco: "Palco iluminado",
} as const;

export type CenarioId = keyof typeof CENARIOS;

export const FORMATOS = {
  automatico: "Automático",
  real: "História real",
  historia: "História com virada",
  voce: "Você dentro da situação",
  curiosidade: "Curiosidade curta",
  desafio: "Desafio com o público",
  ese: "E se…?",
  transformacao: "Transformação em dias",
  subestimado: "Subestimado que humilha",
  segredo_pro: "Truque genial vs método óbvio",
} as const;

export type FormatoId = keyof typeof FORMATOS;

/**
 * Presets de produção. O formato diz "que tipo de história"; o estilo diz
 * "qual vídeo estamos fazendo" (duração, ritmo, quantidade de planos e
 * ambição visual). O RicksClips é o alvo de 60–90 s com mundo 3D rico.
 */
export const ESTILOS_VIDEO = {
  ricksclips30: {
    nome: "RicksClips 30s",
    descricao:
      "História visual de 30 s, 10–14 planos, cenário 3D rico, elenco 3D, multidão e legenda palavra por palavra.",
    duracao: 30,
    palavrasPorSegundo: 2,
    planosMin: 10,
    planosMax: 14,
    estrutura:
      "gancho em ação (0–6 s) → contexto → deboche → virada → ciência com analogia → fecho que volta ao gancho",
  },
  ricksclips60: {
    nome: "RicksClips 60s",
    descricao:
      "História visual de 60 s, 15–20 planos, cenário 3D rico, multidão e legenda palavra por palavra.",
    duracao: 60,
    palavrasPorSegundo: 2,
    planosMin: 15,
    planosMax: 20,
    estrutura:
      "gancho em ação (0–8 s) → contexto → deboche → escalada → virada → ciência com analogia → fecho que volta ao gancho",
  },
  ricksclips90: {
    nome: "RicksClips 90s",
    descricao:
      "Versão longa: 90 s, 20–28 planos, vários cenários e figurantes, mesma qualidade visual dos demais.",
    duracao: 90,
    palavrasPorSegundo: 2,
    planosMin: 20,
    planosMax: 28,
    estrutura:
      "gancho em ação → contexto → deboche → evidência a favor do cético → desastre/virada → explicação com número real + analogia → fecho em loop",
  },
} as const;

export type EstiloVideoId = keyof typeof ESTILOS_VIDEO;

/**
 * Converte presets antigos (incluindo o extinto "estudio") para o padrão
 * RicksClips. Projetos salvos antes da mudança continuam abrindo.
 */
export function normalizarEstiloVideo(valor?: string | null): EstiloVideoId {
  if (valor === "estudio") return "ricksclips30";
  if (valor && valor in ESTILOS_VIDEO) return valor as EstiloVideoId;
  return "ricksclips60";
}

export interface IdeaItem {
  titulo: string;
  gancho: string;
  virada: string;
  formato: FormatoId;
  verdade?: "fato real" | "lenda" | "ficção";
}

export const ATIVIDADES = [
  "nenhuma",
  "tocar_piano",
  "tocar_violao",
  "boiar",
  "nadar",
  "remar",
  "correr_esteira",
  "pedalar",
  "assistir_tv",
  "discursar",
  "lavar_louca",
  "bater_vitamina",
  "varrer",
  "hackear",
  "usar_computador",
  "arremessar",
  "jogar_videogame",
  "cantar",
  "falar_celular",
  "usar_celular",
  "dormir",
  "cozinhar",
  "comer",
  "beber",
  "treinar",
  "correr",
  "pintar",
  "construir",
  "dirigir",
  "ensinar",
  "experimento",
  "observar_ceu",
  "plantar",
  "pescar",
  "ganhar_premio",
  "ficar_rico",
  "vender",
  "apaixonar",
  "fotografar",
  "ler",
  "estudar",
  "escrever",
  "ter_ideia",
  "falar",
] as const;

export type AtividadeId = (typeof ATIVIDADES)[number];

export const CLIMAS = {
  misterio: "Mistério e suspense",
  aventura: "Aventura e ação",
  comedia: "Comédia leve",
  epico: "Épico cinematográfico",
  calmo: "Calmo e reflexivo",
  tensao: "Tensão e urgência",
} as const;

export type ClimaId = keyof typeof CLIMAS;

export const ESTILOS_VISUAIS = {
  cinema: "Cinema Clássico (quente + ouro)",
  neon: "Neon Noturno (azul + verde elétrico)",
  quente: "Sol Vibrante (verão + contraste)",
  contraste: "Alto Contraste (editorial dark)",
} as const;

export type EstiloVisualId = keyof typeof ESTILOS_VISUAIS;

export const ENQUADRAMENTOS = [
  "close",
  "medio",
  "dois",
  "aberto",
  "panorama",
  "detalhe",
  "macro",
  "cima",
  "baixo",
] as const;

export type EnquadramentoId = (typeof ENQUADRAMENTOS)[number];

export const MOVIMENTOS = [
  "aproximar",
  "afastar",
  "orbitar",
  "lateral",
  "subir",
  "descer",
  "parado",
] as const;

export type MovimentoId = (typeof MOVIMENTOS)[number];

export const ACOES = [
  "parado",
  "falar",
  "apontar",
  "acenar",
  "comemorar",
  "pular",
  "rir",
  "debochar",
  "louco",
  "chorar",
  "pensar",
  "cruzar_bracos",
  "bravo",
  "assustar",
  "surpreso",
  "maos_cintura",
  "segurar",
  "mostrar",
  "erguer",
  "limpar",
  "bater",
  "despejar",
  "girar",
  "apertar",
  "dormir",
  "dancar",
  "tremer",
  "desanimar",
  "cair",
  "desmaiar",
  "andar",
  "correr",
  "entrar",
  "sair",
  "digitar",
  "rezar",
  "gritar",
  "sentado",
] as const;

export type AcaoId = (typeof ACOES)[number];

export const EXPRESSOES = [
  "neutro",
  "serio",
  "sorrindo",
  "feliz",
  "rindo",
  "bravo",
  "triste",
  "assustado",
  "surpreso",
  "pensativo",
  "orgulhoso",
  "nervoso",
  "debochado",
  "teimoso",
  "desconfiado",
  "dormindo",
  "aliviado",
  "tonto",
  "proud",
  "pained",
] as const;

export type ExpressaoId = (typeof EXPRESSOES)[number];

export const EFEITOS = [
  "nenhum",
  "tremor",
  "flash",
  "poeira",
  "explosao",
  "estrelas",
  "zzz",
  "chuva",
  "confete",
  "fumaca",
  "folhas",
  "interrogacao",
  "exclamacao",
  "coracoes",
  "suor",
  "notas",
  "raio",
  "splash",
] as const;

export type EfeitoId = (typeof EFEITOS)[number];

export const LUZES = [
  "dia",
  "dourado",
  "noite",
  "interior",
  "tempestade",
  "tarde",
  "neon",
  "quente",
] as const;

export type LuzId = (typeof LUZES)[number];

export const ELEMENTOS = [
  "vaso",
  "sino",
  "palacio",
  "castelo",
  "muralha",
  "carroca",
  "canhao",
  "trem",
  "espelho",
  "cofre",
  "farol",
  "navio",
  "carro",
  "arvore",
  "palmeira",
  "casa",
  "predio",
  "pedra",
  "fogueira",
  "mesa",
  "computador",
  "foguete",
  "placa",
  "quadro",
  "bau",
  "ponte",
  "estatua",
  "montanha",
] as const;

export type ElementoTipo = (typeof ELEMENTOS)[number];

export const ACOES_ELEMENTO = [
  "aparecer",
  "sumir",
  "desabar",
  "balancar",
  "cair",
  "afundar",
  "tremer",
  "explodir",
  "subir",
  "mover",
  "girar",
  "apagar",
  "acender",
  "abrir",
] as const;

export type AcaoElementoId = (typeof ACOES_ELEMENTO)[number];

export const ONDES = [
  "fundo",
  "esquerda",
  "direita",
  "longe",
  "mar",
  "centro",
  "fundo-esquerda",
  "fundo-direita",
  "perto",
] as const;

export type OndeId = (typeof ONDES)[number];

export const OBJETOS = [
  "celular",
  "tablet",
  "livro",
  "xicara",
  "placa",
  "lupa",
  "frasco",
  "dinheiro",
  "chave",
  "lanterna",
  "espada",
  "microfone",
  "papel",
  "comida",
  "bola",
  "haltere",
  "pincel",
  "copo_leite",
  "copo",
  "copo_agua",
  "copo_suco",
  "copo_vinho",
  "remedio",
  "seringa",
  "garrafa",
  "carta",
  "mapa",
  "relogio",
  "vela",
  "maleta",
  "prato",
  "faca",
  "colher",
  "pano",
  "parafuso",
  "moeda",
  "camera",
  "trofeu",
  "caneta",
  "martelo",
  "flor",
] as const;

export type ObjetoId = (typeof OBJETOS)[number];

export const VOZES_GEMINI = [
  { id: "Kore", nome: "Kore (Clara / Firme)" },
  { id: "Puck", nome: "Puck (Animado / Dinâmico)" },
  { id: "Charon", nome: "Charon (Grave / Narrativo)" },
  { id: "Aoede", nome: "Aoede (Suave / Expressiva)" },
  { id: "Fenrir", nome: "Fenrir (Intenso / Épico)" },
  { id: "Leda", nome: "Leda (Jovem / Leve)" },
  { id: "Orus", nome: "Orus (Direto / Documental)" },
  { id: "Zephyr", nome: "Zephyr (Caloroso / Conversacional)" },
] as const;

export type GeminiVoiceId = (typeof VOZES_GEMINI)[number]["id"];

export interface ActorFicha {
  pele?: string;
  genero?: "masculino" | "feminino";
  camisa?: string;
  calca?: string;
  sapato?: string;
  cabelo?: "curto" | "longo" | "careca" | "bone";
  corCabelo?: string;
  barba?: boolean;
  bigode?: boolean;
  oculos?: boolean;
  gravata?: string | null;
  jaleco?: string | null;
  terno?: string | null;
  vestido?: string | null;
  avental?: string | null;
  chapeu?: "nenhum" | "gorro" | "cartola" | "coroa" | "capacete" | "chef" | "mago" | "chapeu";
  corChapeu?: string;
  corpo?: "adulto" | "forte" | "crianca" | "idoso";
  objeto?: ObjetoId | null;
  glbUrl?: string | null;
}

export interface ActorDef {
  id: string;
  nome: string;
  lugar?: "esquerda" | "direita" | "centro" | "fundo";
  ficha: ActorFicha;
}

export interface SceneElement {
  id: string;
  tipo: ElementoTipo;
  onde: OndeId;
  /** Locação onde o elemento existe. Sem isso o adaptador cai na primeira. */
  lugar?: string;
}

export interface SceneEvent {
  elemento: string;
  acao: AcaoElementoId;
  palavra?: string;
}

export interface LugarDef {
  id: string;
  nome: string;
  cenario: CenarioId;
  tipo?: "interior" | "exterior";
  corChao?: string;
  corParede?: string;
  objetos?: ElementoTipo[];
}

export interface PrimitivePart {
  forma: "box" | "cylinder" | "sphere" | "cone" | "torus";
  pos: [number, number, number];
  escala: [number, number, number];
  rot?: [number, number, number];
  cor: string;
  emissivo?: boolean;
}

export interface CustomModel3D {
  id: string;
  nome: string;
  onde: OndeId;
  lugar?: string;
  partes: PrimitivePart[];
  /** GLB CC0 externo (Mint.gg) que substitui as partes procedurais. */
  glbUrl?: string;
  fonte?: string;
}

export const FENOMENO_TIPOS = [
  "onda",
  "tornado",
  "funil",
  "agua_subindo",
  "fogo",
  "meteoro",
  "vulcao",
  "portal",
  "feixe",
  "chuva_objetos",
  "nuvem_energia",
  "explosao_luz",
] as const;

export type FenomenoTipo = (typeof FENOMENO_TIPOS)[number];

export interface Fenomeno3D {
  id: string;
  nome: string;
  tipo: FenomenoTipo;
  cor: string;
  corSecundaria?: string;
  frases: number[];
  onde?: OndeId;
  lugar?: string;
}

export type BeatTipo = "gancho" | "contexto" | "acao" | "tensao" | "virada" | "fechamento";

export interface Shot {
  frase: number;
  palavra?: string;
  beat?: BeatTipo;
  enquadramento: EnquadramentoId;
  movimento: MovimentoId;
  foco: string;
  quem: string[];
  acao: AcaoId;
  acoes?: Record<string, AcaoId>;
  expressoes: Record<string, ExpressaoId>;
  efeito: EfeitoId;
  luz: LuzId;
  lugar?: string;
  atividade?: AtividadeId;
  texto?: string;
  textoPos?: "topo" | "centro";
  textoEstilo?: "padrao" | "impacto" | "selo";
  virada?: boolean;
  /** Objeto principal do plano (atalho: vira `objetos[foco]` no normalizador). */
  objeto?: ObjetoId | null;
  /** Objeto na mão de cada ator do plano. */
  objetos?: Record<string, ObjetoId>;
  /** Gesto de erguer/mostrar o objeto na mão. */
  mostrar?: boolean;
  /** Texto escrito no quadro-negro quando a atividade usa um quadro. */
  textoQuadro?: string;
  /** Texto escrito na placa/objeto na mão de cada ator. */
  textoPlaca?: Record<string, string>;
  eventos?: SceneEvent[];
}

export interface Storyboard {
  titulo: string;
  cenario: CenarioId;
  cenarioCustom?: string;
  lugares?: LugarDef[];
  modelosCustom?: CustomModel3D[];
  /** Props GLB realistas (Mint CC0) carregados direto pelo motor (motor: SCRIPT.props). */
  props?: Array<{
    nome: string;
    glbUrl: string;
    onde: string;
    /** Altura real do objeto em metros (carro ~1,45 m). */
    altura?: number;
    /** Lugar do storyboard onde o objeto aparece. */
    lugar?: string;
    /** Rotação em graus. */
    giro?: number;
  }>;
  fenomenos?: Fenomeno3D[];
  clima: ClimaId;
  estiloVisual: EstiloVisualId;
  legenda: boolean;
  legendaEstilo?: "bloco" | "palavra";
  seloLugar?: string;
  semente?: number;
  elenco: ActorDef[];
  elementos: SceneElement[];
  planos: Shot[];
  estiloVideo?: EstiloVideoId;
  /** Avisos da etapa de QA/correção (locação, evento, atividade). */
  avisos?: string[];
}

export interface ScriptPlan {
  protagonista: string;
  conflito: string;
  virada: string;
  desfecho: string;
}

export interface FactoVerificado {
  claim: string;
  numero: string;
  verdicto: "correto" | "corrigido" | "inverificado";
  correcao?: string;
  fonte?: string;
}

export interface ScriptData {
  titulo: string;
  frases: string[];
  formato?: FormatoId;
  estiloVideo?: EstiloVideoId;
  plano?: ScriptPlan;
  ganchoNota?: number;
  /** Checagem científica dos números do roteiro (best-effort na web). */
  fatosVerificados?: FactoVerificado[];
}

export interface WordTiming {
  w: string;
  s: number;
  e: number;
}

export interface PhraseTiming {
  texto: string;
  s: number;
  e: number;
  palavras: WordTiming[];
}

export interface TimingsData {
  duracao: number;
  quadros: number;
  fps: number;
  frases: PhraseTiming[];
}

export interface ProjectState {
  voz?: GeminiVoiceId;
  modeloIA?: string;
  etapa?: "ideia" | "roteiro" | "storyboard" | "video";
  estiloVideo?: EstiloVideoId;
  providerIA?: string;
  providerVoz?: string;
  temAudio?: boolean;
  temVideo?: boolean;
  ultimaExportacao?: string;
  lufs?: number;
}

export interface ProjectData {
  slug: string;
  titulo: string;
  pedido: string;
  formato?: FormatoId;
  cenarioCustom?: string;
  roteiro: ScriptData | null;
  storyboard: Storyboard | null;
  tempos: TimingsData | null;
  estado: ProjectState;
  createdAt: string;
  updatedAt: string;
}
