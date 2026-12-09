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
  // Formatos editoriais MrBeast (retenção de 30s)
  paradoxo: "Paradoxo científico",
  escalada: "Escalada",
  comparacao: "Comparação",
  misterio: "Mistério",
  historica: "História real documentada",
} as const;

export type FormatoId = keyof typeof FORMATOS;

/** Presets editoriais MrBeast: gancho, progressão e payoff por formato. */
export const RECEITAS_BEAST: Record<
  string,
  { gancho: string; progressao: string; payoff: string; exemplo: string }
> = {
  paradoxo: {
    gancho: "Acontecimento que parece impossível, afirmado como fato, com consequência visível na cena.",
    progressao: "A dúvida cresce (evidência parece favorecer o cético) até a explicação virar inevitável.",
    payoff: "A explicação em uma linha com um número real, depois analogia do cotidiano. Fim abrupto.",
    exemplo: "Aço que flutua; o carro parou e o passageiro continuou avançando.",
  },
  escalada: {
    gancho: "O caso mais pequeno do desafio, mostrado já impressionando.",
    progressao: "Stair stepping: cada beat é uma escalada com stakes maiores; o penúltimo é quase o recorde.",
    payoff: "O recorde ou o limite físico, então corte seco. Nada depois do payoff.",
    exemplo: "Pressão de $1 → $10 → $100 → o recorde mundial esmagando a janela.",
  },
  comparacao: {
    gancho: "Dois cenários idênticos lado a lado, um resultado oposto — no primeiro frame.",
    progressao: "Alternância entre os dois até o porquê separá-los de vez.",
    payoff: "A única variável que importava, em uma linha. Fim abrupto.",
    exemplo: "Colher fria vs madeira no congelador; dois carros na mesma curva.",
  },
  misterio: {
    gancho: "O acontecimento estranho ocorre inteiro, sem explicar nada, antes de qualquer contexto.",
    progressao: "Pistas acumulam; cada pista elimina uma explicação óbvia.",
    payoff: "A causa revelada. Corte no instante em que fecha.",
    exemplo: "Trovão atrasado; sirene que muda de tom ao passar.",
  },
  historica: {
    gancho: "O momento mais extraordinário do acontecimento real, como se estivesse acontecendo agora.",
    progressao: "Reconstrução cronológica comprimida — começa no meio do caos, volta ao começo só se for necessário.",
    payoff: "O desfecho documentado com o dado real (data, nome, número). Fim abrupto.",
    exemplo: "Nagasaki; o faroleiro que apagou o farol de propósito.",
  },
};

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
  objeto?: ObjetoId | null;
  eventos?: SceneEvent[];
}

export interface Storyboard {
  titulo: string;
  cenario: CenarioId;
  cenarioCustom?: string;
  lugares?: LugarDef[];
  modelosCustom?: CustomModel3D[];
  /** Props GLB CC0 carregados direto pelo motor (motor: SCRIPT.props). */
  props?: Array<{ nome: string; glbUrl: string; onde: string }>;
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
