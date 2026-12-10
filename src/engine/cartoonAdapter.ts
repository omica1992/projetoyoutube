import { CENARIOS, ClimaId, Storyboard } from "@/lib/vocabulary";

type Dict = Record<string, any>;

const norm = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const INTERIORES = new Set([
  "casa",
  "escritorio",
  "laboratorio",
  "escola",
  "hospital",
  "cozinha",
  "salao",
  "academia",
  "oficina",
  "tribunal",
]);

const PRESETS: Array<{ rx: RegExp; cenario: string }> = [
  { rx: /praia|litoral|mar\b|porto|cais|promont|farol|navio|ilha|rocha|pedra/, cenario: "litoral" },
  { rx: /academia|treino|musculacao/, cenario: "academia" },
  { rx: /oficina|forja|engrenagem/, cenario: "oficina" },
  { rx: /tribunal|juri|juiz/, cenario: "tribunal" },
  { rx: /palacio|salao real|trono|reino/, cenario: "salao" },
  { rx: /vila|antiga|historica|medieval/, cenario: "vila" },
  { rx: /escola|sala de aula|colegio/, cenario: "escola" },
  { rx: /hospital|clinica|consultorio/, cenario: "hospital" },
  { rx: /cozinha|padaria|restaurante/, cenario: "cozinha" },
  { rx: /laboratorio|ciencia|quimica/, cenario: "laboratorio" },
  { rx: /escritorio|empresa|reuniao/, cenario: "escritorio" },
  { rx: /floresta|mata|selva|bosque/, cenario: "floresta" },
  { rx: /deserto|duna|areia/, cenario: "deserto" },
  { rx: /neve|gelo|montanha|alpine/, cenario: "neve" },
  { rx: /espaco|lua|marte|estelar|nave espacial|cratera/, cenario: "espaco" },
  { rx: /cidade|rua|predio|asfalto|metro|urbano/, cenario: "cidade" },
  { rx: /campo|fazenda|natureza|montanhas/, cenario: "campo" },
  { rx: /casa|apartamento|quarto|sala de estar/, cenario: "casa" },
];

// Tabela portada do ia.py (LUGAR_RX): descrição livre -> peças do cenário do motor.
const LUGAR_RX: Array<{ rx: RegExp; spec: Dict }> = [
  { rx: /academia|musculac|treino|halter|maromb|crossfit|powerfit/, spec: { tipo: "interior", chao: "borracha", parede: "#242834", objetos: [{ tipo: "rack_peso", qtd: 2 }, { tipo: "esteira", qtd: 2 }, { tipo: "espelho", qtd: 2 }, { tipo: "neon", qtd: 1, texto: "TREINO PESADO" }] } },
  { rx: /oficina|forja|ferreiro|relojoeir|engrenag|mecanica|garagem/, spec: { tipo: "interior", chao: "madeira", parede: "#8a6d56", objetos: [{ tipo: "engrenagem", qtd: 3 }, { tipo: "bigorna", qtd: 1 }, { tipo: "bancada", qtd: 2 }, { tipo: "lareira", qtd: 1 }, { tipo: "relogio", qtd: 2 }] } },
  { rx: /\bservidor|hacker|data ?center|\bcyber|\bia\b|inteligencia artificial|computac/, spec: { tipo: "interior", chao: "metal", parede: "#171d2b", objetos: [{ tipo: "servidor", qtd: 4 }, { tipo: "computador", qtd: 2 }, { tipo: "neon", qtd: 1, texto: "SISTEMA ATIVO" }] } },
  { rx: /prisao|\bcadeia\b|\bcelas?\b|presidio|carcere|calabouco/, spec: { tipo: "interior", chao: "pedra", parede: "#4a4e58", objetos: [{ tipo: "celas", qtd: 2 }, { tipo: "cama", qtd: 1 }, { tipo: "banco", qtd: 1 }] } },
  { rx: /tribunal|julgamento|juiz|advogad|juri|audiencia/, spec: { tipo: "interior", chao: "xadrez", parede: "#9e866c", objetos: [{ tipo: "balcao", qtd: 1 }, { tipo: "mesa", qtd: 2 }, { tipo: "coluna", qtd: 2 }, { tipo: "cartaz", qtd: 1, texto: "JUSTICA" }] } },
  { rx: /igreja|catedral|templo|capela|mosteiro/, spec: { tipo: "interior", chao: "marmore", parede: "#c9bfb0", objetos: [{ tipo: "altar", qtd: 1 }, { tipo: "vitral", qtd: 3 }, { tipo: "banco", qtd: 6 }, { tipo: "coluna", qtd: 4 }] } },
  { rx: /\bmarte\b|espaco sideral|\bno espaco|\bplaneta|astronauta|\balien|foguete|\borbita|galaxia|\bna lua\b|\bpara a lua\b/, spec: { tipo: "exterior", chao: "cratera", horizonte: "espaco", objetos: [{ tipo: "domo_espacial", qtd: 1 }, { tipo: "foguete", qtd: 1 }, { tipo: "cratera_lunar", qtd: 4 }, { tipo: "pedra", qtd: 5 }] } },
  { rx: /ringue|\bluta\b|\blutador|\bboxe|\barena\b/, spec: { tipo: "exterior", chao: "asfalto", horizonte: "predios", objetos: [{ tipo: "ringue", qtd: 1 }, { tipo: "poste", qtd: 2 }, { tipo: "cartaz", qtd: 1, texto: "FINAL" }] } },
  { rx: /vulcao|\blava\b|erupcao/, spec: { tipo: "exterior", chao: "pedra", cor_chao: "#4f4340", horizonte: "vulcao", objetos: [{ tipo: "pedra", qtd: 7 }, { tipo: "fogueira", qtd: 2 }] } },
  { rx: /sala de aula|escola|professor|aluno|colegio|faculdade|universidade/, spec: { tipo: "interior", chao: "madeira", objetos: [{ tipo: "carteira", qtd: 6 }, { tipo: "quadro_negro", qtd: 1 }, { tipo: "relogio", qtd: 1 }, { tipo: "estante", qtd: 1 }] } },
  { rx: /hospital|clinica|medic|enfermeir|internad|cirurg|paciente/, spec: { tipo: "interior", chao: "azulejo", parede: "#d8ece8", objetos: [{ tipo: "maca", qtd: 1 }, { tipo: "monitor", qtd: 1 }, { tipo: "armario", qtd: 1 }, { tipo: "cartaz", qtd: 1, texto: "+" }] } },
  { rx: /laboratorio|cientista|experimento|quimic|pesquisa/, spec: { tipo: "interior", chao: "azulejo", parede: "#dfe8ee", objetos: [{ tipo: "bancada", qtd: 2 }, { tipo: "quadro_negro", qtd: 1, texto: "E = mc²" }, { tipo: "armario", qtd: 1 }, { tipo: "monitor", qtd: 1 }] } },
  { rx: /cozinha|restaurante|chef|cozinheir|padaria|confeitar/, spec: { tipo: "interior", chao: "azulejo", objetos: [{ tipo: "balcao", qtd: 2 }, { tipo: "fogao", qtd: 1 }, { tipo: "geladeira", qtd: 1 }, { tipo: "mesa", qtd: 1 }] } },
  { rx: /trono|palacio|imperador|\brei\b|rainha|corte real|castelo/, spec: { tipo: "interior", chao: "marmore", parede: "#c9b48a", objetos: [{ tipo: "trono", qtd: 1 }, { tipo: "coluna", qtd: 4 }, { tipo: "bandeira", qtd: 2 }, { tipo: "tapete", qtd: 1 }] } },
  { rx: /biblioteca|livraria/, spec: { tipo: "interior", chao: "madeira", objetos: [{ tipo: "estante", qtd: 5 }, { tipo: "mesa", qtd: 1 }, { tipo: "lampada", qtd: 2 }] } },
  { rx: /escritorio|empresa|chefe|reuniao|emprego|patrao/, spec: { tipo: "interior", chao: "carpete", objetos: [{ tipo: "computador", qtd: 3 }, { tipo: "cadeira", qtd: 2 }, { tipo: "cartaz", qtd: 1, texto: "META" }, { tipo: "planta", qtd: 2 }] } },
  { rx: /quarto|dormi|cama/, spec: { tipo: "interior", chao: "madeira", objetos: [{ tipo: "cama", qtd: 1 }, { tipo: "armario", qtd: 1 }, { tipo: "lampada", qtd: 1 }, { tipo: "tapete", qtd: 1 }] } },
  { rx: /\bcasa\b|sala de estar|familia|\bmae\b|\bpai\b|vizinh/, spec: { tipo: "interior", chao: "madeira", objetos: [{ tipo: "sofa", qtd: 1 }, { tipo: "televisao", qtd: 1 }, { tipo: "tapete", qtd: 1 }, { tipo: "estante", qtd: 1 }, { tipo: "planta", qtd: 1 }] } },
  { rx: /egito|farao|piramide|mumia/, spec: { tipo: "exterior", chao: "areia", horizonte: "dunas", objetos: [{ tipo: "piramide", qtd: 3 }, { tipo: "palmeira", qtd: 2 }, { tipo: "pedra", qtd: 4 }, { tipo: "estatua", qtd: 1 }] } },
  { rx: /deserto|dunas|saara|oasis|camelo|beduino|caravana/, spec: { tipo: "exterior", chao: "areia", horizonte: "dunas", objetos: [{ tipo: "cacto", qtd: 5 }, { tipo: "pedra", qtd: 4 }, { tipo: "palmeira", qtd: 1 }] } },
  { rx: /neve|gelo|polo|artico|antartid|inverno|esquimo/, spec: { tipo: "exterior", chao: "neve", horizonte: "neve", objetos: [{ tipo: "pinheiro", qtd: 8 }, { tipo: "monte_neve", qtd: 4 }, { tipo: "casa_pequena", qtd: 1 }] } },
  { rx: /acampa|barraca|trilha|escoteir/, spec: { tipo: "exterior", chao: "terra", horizonte: "floresta", objetos: [{ tipo: "barraca", qtd: 2 }, { tipo: "fogueira", qtd: 1 }, { tipo: "pinheiro", qtd: 6 }, { tipo: "tronco", qtd: 1 }] } },
  { rx: /floresta|selva|mata\b|bosque|amazon/, spec: { tipo: "exterior", chao: "grama", cor_chao: "#a8c08a", horizonte: "floresta", objetos: [{ tipo: "arvore", qtd: 10 }, { tipo: "arbusto", qtd: 6 }, { tipo: "cogumelo", qtd: 4 }, { tipo: "tronco", qtd: 1 }] } },
  { rx: /meio do (mar|oceano)|alto[- ]mar|boiand|\bboi(ou|ar|ava)\b|flutuando|a deriva|naufrag|\bpiscina|\blago\b/, spec: { tipo: "exterior", chao: "agua", horizonte: "mar", objetos: [{ tipo: "barco", qtd: 1 }, { tipo: "pedra", qtd: 2 }] } },
  { rx: /praia|\bmar\b|ilha|porto|navio|pirata|pescador|farol/, spec: { tipo: "exterior", chao: "areia", horizonte: "mar", objetos: [{ tipo: "palmeira", qtd: 3 }, { tipo: "pedra", qtd: 3 }, { tipo: "barco", qtd: 1 }] } },
  { rx: /fazenda|sitio|campo|agricult|vaca|plantac|colheita/, spec: { tipo: "exterior", chao: "grama", horizonte: "colinas", objetos: [{ tipo: "cerca", qtd: 3 }, { tipo: "casa", qtd: 1 }, { tipo: "moinho", qtd: 1 }, { tipo: "arvore", qtd: 4 }] } },
  { rx: /montanha|vulcao|escalad|alpinist/, spec: { tipo: "exterior", chao: "pedra", horizonte: "montanhas", objetos: [{ tipo: "pedra", qtd: 6 }, { tipo: "pinheiro", qtd: 5 }] } },
  { rx: /medieval|aldeia|vila\b|seculo|antig|romano|samurai|guerreiro/, spec: { tipo: "exterior", chao: "terra", horizonte: "colinas", objetos: [{ tipo: "casa", qtd: 5 }, { tipo: "poco", qtd: 1 }, { tipo: "carroca", qtd: 1 }, { tipo: "arvore", qtd: 3 }] } },
  { rx: /cidade|rua|avenida|bairro|metro|transito|predio|loja/, spec: { tipo: "exterior", chao: "calcada", horizonte: "predios", objetos: [{ tipo: "predio", qtd: 4 }, { tipo: "poste", qtd: 3 }, { tipo: "arvore", qtd: 2 }, { tipo: "carro", qtd: 1 }] } },
];

const INTERIOR_PRESETS: Array<{ rx: RegExp; cenario: string }> = [
  { rx: /cozinha|padaria|restaurante/, cenario: "cozinha" },
  { rx: /laboratorio|ciencia|quimica/, cenario: "laboratorio" },
  { rx: /escritorio|empresa|reuniao/, cenario: "escritorio" },
  { rx: /escola|sala de aula|colegio/, cenario: "escola" },
  { rx: /hospital|clinica|consultorio/, cenario: "hospital" },
  { rx: /academia|treino|musculacao/, cenario: "academia" },
  { rx: /oficina|forja|engrenagem/, cenario: "oficina" },
  { rx: /tribunal|juri|juiz/, cenario: "tribunal" },
  { rx: /palacio|salao real|trono|reino/, cenario: "salao" },
];

const CLIMA_MAP: Record<string, ClimaId> = {
  misterio: "misterio",
  aventura: "aventura",
  comedia: "comedia",
  epico: "epico",
  calmo: "calmo",
  tensao: "tensao",
};

const ACOES = new Set([
  "parado", "falar", "apontar", "acenar", "comemorar", "pular", "rir", "debochar", "louco",
  "chorar", "pensar", "cruzar_bracos", "bravo", "assustar", "surpreso", "maos_cintura",
  "segurar", "mostrar", "dormir", "dancar", "tremer", "desanimar", "cair", "desmaiar",
  "andar", "correr", "entrar", "sair", "digitar", "rezar", "gritar",
]);

const EXPRESSOES = new Set([
  "neutro", "serio", "sorrindo", "feliz", "rindo", "bravo", "triste", "assustado",
  "surpreso", "pensativo", "orgulhoso", "nervoso", "debochado", "teimoso", "desconfiado",
  "dormindo", "aliviado", "tonto",
]);

const EFEITOS = new Set([
  "nenhum", "tremor", "flash", "poeira", "explosao", "estrelas", "zzz", "chuva",
  "confete", "fumaca", "folhas", "interrogacao", "exclamacao", "coracoes", "suor",
  "notas", "raio", "splash",
]);

const ATIVIDADES = new Set([
  "tocar_piano", "tocar_violao", "boiar", "nadar", "remar", "correr_esteira", "pedalar",
  "assistir_tv", "discursar", "lavar_louca", "bater_vitamina", "varrer", "hackear",
  "usar_computador", "arremessar", "jogar_videogame", "cantar", "falar_celular",
  "usar_celular", "dormir", "cozinhar", "comer", "beber", "treinar", "correr", "pintar",
  "construir", "dirigir", "ensinar", "experimento", "observar_ceu", "plantar", "pescar",
  "ganhar_premio", "ficar_rico", "vender", "apaixonar", "fotografar", "ler", "estudar",
  "escrever", "ter_ideia", "falar", "nenhuma",
]);

const LUZES = new Set(["dia", "dourado", "noite", "interior", "tempestade", "tarde", "neon", "quente"]);

const GRANDES = new Set([
  "farol", "predio", "montanha", "castelo", "palacio", "muralha", "estatua", "navio",
  "foguete", "trem", "ponte",
]);

const INTERIORES_ELEMENTOS = new Set(["mesa", "computador", "bau", "cofre", "quadro", "espelho", "vaso"]);

const FORMA_MODELO: Record<string, string> = {
  box: "caixa",
  cylinder: "cilindro",
  sphere: "esfera",
  cone: "cone",
  torus: "anel",
};

const FORMA_FENOMENO: Record<string, string> = {
  onda: "onda",
  tornado: "funil",
  funil: "funil",
  agua_subindo: "agua_subindo",
  fogo: "fogo",
  meteoro: "meteoro",
  vulcao: "vulcao",
  portal: "coluna",
  feixe: "coluna",
  chuva_objetos: "meteoro",
  explosao_luz: "meteoro",
  nuvem_energia: "fogo",
};

function inferCenario(text: string): string | null {
  for (const p of PRESETS) if (p.rx.test(text)) return p.cenario;
  return null;
}

function inferInteriorCenario(text: string): string | null {
  for (const p of INTERIOR_PRESETS) if (p.rx.test(text)) return p.cenario;
  return null;
}

function specFromText(text: string): Dict | null {
  for (const item of LUGAR_RX) if (item.rx.test(text)) return item.spec;
  return null;
}

function inferChao(l: Dict, text: string): string {
  const t = norm([l.nome, text, ...(l.objetos || [])].join(" "));
  if (l.tipo === "interior") {
    if (/cozinha|hospital|laborat|banheiro/.test(t)) return "azulejo";
    if (/salao|palacio|tribunal|igreja/.test(t)) return "marmore";
    if (/academia/.test(t)) return "borracha";
    if (/escritorio/.test(t)) return "carpete";
    return "madeira";
  }
  if (/praia|litoral|mar\b|porto|cais|promont|farol|navio|rocha|pedra/.test(t)) {
    return /promont|rocha|pedra/.test(t) ? "pedra" : "areia";
  }
  if (/deserto|duna/.test(t)) return "areia";
  if (/neve|gelo|montanha/.test(t)) return "neve";
  if (/cidade|rua|predio|asfalto/.test(t)) return "asfalto";
  if (/espaco|lua|marte|cratera/.test(t)) return "cratera";
  return "grama";
}

function inferHorizonte(l: Dict, text: string): string | undefined {
  if (l.tipo === "interior") return undefined;
  const t = norm([l.nome, text, ...(l.objetos || [])].join(" "));
  if (/praia|litoral|mar\b|porto|cais|promont|farol|navio|rocha|pedra/.test(t)) return "mar";
  if (/deserto|duna/.test(t)) return "dunas";
  if (/neve|gelo|montanha/.test(t)) return "neve";
  if (/cidade|rua|predio|asfalto/.test(t)) return "predios";
  if (/floresta|mata|selva/.test(t)) return "floresta";
  if (/espaco|lua|marte|cratera/.test(t)) return "espaco";
  return "montanhas";
}

function decorar(l: Dict, text: string, usados: Set<string>): Array<{ tipo: string; qtd: number }> {
  const t = norm([l.nome, text, ...(l.objetos || [])].join(" "));
  const out: Array<{ tipo: string; qtd: number }> = [];
  const add = (tipo: string, qtd = 1) => {
    const tt = tipo === "navio" ? "barco" : tipo;
    if (GRANDES.has(tipo) && usados.has(tipo)) return;
    const found = out.find((o) => o.tipo === tt);
    if (found) {
      found.qtd = Math.max(found.qtd, qtd);
      return;
    }
    out.push({ tipo: tt, qtd });
  };

  for (const tipo of l.objetos || []) {
    if (typeof tipo !== "string") continue;
    if (l.tipo === "interior" && GRANDES.has(tipo)) continue;
    add(tipo, 1);
  }

  if (l.tipo === "interior") {
    add("planta", 1);
    add("lampada", 1);
    add("tapete", 1);
  } else if (/praia|litoral|mar\b|porto|cais|promont|farol|navio|rocha|pedra/.test(t)) {
    add("pedra", 6);
    add("arbusto", 2);
    add("cerca", 1);
  } else if (/cidade|rua|predio|asfalto/.test(t)) {
    add("poste", 2);
    add("banco", 1);
    add("arvore", 2);
  } else if (/floresta|mata|selva/.test(t)) {
    add("arvore", 5);
    add("arbusto", 3);
    add("pedra", 2);
  } else if (/deserto|duna/.test(t)) {
    add("cacto", 2);
    add("pedra", 3);
  } else if (/neve|gelo|montanha/.test(t)) {
    add("pinheiro", 4);
    add("monte_neve", 3);
  } else {
    add("arvore", 2);
    add("arbusto", 2);
  }
  return out;
}

function mapLugar(l: Dict, text: string, i: number): Dict {
  // Não usa "objetos" aqui: um farol decorando uma sala não pode transformar a sala em praia.
  const localText = norm([l.nome, l.cenarioCustom].filter((x) => typeof x === "string").join(" "));
  const spec = l.cenario === "livre" ? specFromText(localText) : null;
  const interior = l.tipo
    ? l.tipo === "interior"
    : spec?.tipo
    ? spec.tipo === "interior"
    : INTERIORES.has(l.cenario);
  const preset = l.cenario === "livre"
    ? (interior ? inferInteriorCenario(localText) : inferCenario(localText))
    : l.cenario;
  const cenario = preset || l.cenario || "livre";
  const livre = cenario === "livre";
  return {
    ...l,
    id: l.id || `l${i}`,
    cenario,
    tipo: interior ? "interior" : "exterior",
    descricao: l.descricao || l.nome || CENARIOS[cenario as keyof typeof CENARIOS] || cenario,
    ...(livre
      ? {
          chao: spec?.chao || inferChao({ ...l, tipo: interior ? "interior" : "exterior" }, localText || text),
          horizonte:
            spec?.horizonte || inferHorizonte({ ...l, tipo: interior ? "interior" : "exterior" }, localText || text),
          cor_chao: spec?.cor_chao || l.corChao,
          parede: spec?.parede || l.corParede,
          janelas: interior,
          objetos:
            spec?.objetos ||
            decorar({ ...l, tipo: interior ? "interior" : "exterior" }, localText || text, new Set()),
        }
      : {}),
  };
}

function mapElemento(e: Dict, lugares: Dict[], usados: Set<string>): Dict {
  const out: Dict = { ...e, id: e.id || `${e.tipo}-elemento` };
  const interior = lugares.find((l) => l.tipo === "interior");
  const exterior = lugares.find((l) => l.tipo !== "interior") || lugares[0];

  if (!out.lugar) {
    out.lugar = INTERIORES_ELEMENTOS.has(out.tipo) && interior ? interior.id : exterior?.id;
  }

  if (GRANDES.has(out.tipo)) {
    if (out.tipo === "navio") {
      out.onde = "mar";
    } else if (["perto", "esquerda", "direita", "centro", "fundo-esquerda", "fundo-direita"].includes(out.onde)) {
      out.onde = "longe";
    }
  }

  if (out.tipo === "pedra" && out.onde === "perto") out.onde = "fundo";

  // Evita farol de 14 m colado na câmera em cenários de praia.
  if (out.tipo === "farol") {
    out.onde = "longe";
    out.escala = Math.min(out.escala || 1, 0.9);
  }

  if (out.tipo === "arvore" || out.tipo === "palmeira") {
    if (out.onde === "perto" || out.onde === "centro") out.onde = "fundo";
  }

  usados.add(out.tipo);
  return out;
}

function mapPlano(p: Dict, lugares: Dict[]): Dict {
  const lugarIds = new Set(lugares.map((l) => l.id));
  const acao = ACOES.has(p.acao) ? p.acao : "parado";
  const expressoes: Dict = {};
  for (const [k, v] of Object.entries(p.expressoes || {})) {
    expressoes[k] = EXPRESSOES.has(String(v)) ? v : "neutro";
  }

  // Compatibilidade: projetos antigos guardam só `objeto` (singular). O motor
  // do Cartoon lê `objetos[id]`; sem esta conversão a mão fica vazia.
  const objetos: Dict = { ...(p.objetos || {}) };
  if (p.objeto && !objetos[p.foco]) {
    const dono = Array.isArray(p.quem) && p.quem.includes(p.foco) ? p.foco : p.quem?.[0];
    if (dono) objetos[dono] = p.objeto;
  }

  return {
    ...p,
    lugar: lugarIds.has(p.lugar) ? p.lugar : lugares[0]?.id,
    acao,
    expressoes,
    objetos: Object.keys(objetos).length ? objetos : undefined,
    mostrar: Boolean(p.mostrar) || acao === "mostrar",
    efeito: EFEITOS.has(p.efeito) ? p.efeito : "nenhum",
    luz: LUZES.has(p.luz) ? p.luz : "dia",
    atividade: ATIVIDADES.has(p.atividade) ? p.atividade : "nenhuma",
    // O motor do Cartoon usa posTexto/estiloTexto; o Estúdio usa textoPos/textoEstilo.
    posTexto: p.posTexto || p.textoPos || "topo",
    estiloTexto: p.estiloTexto || p.textoEstilo || (p.virada ? "impacto" : "selo"),
  };
}

function mapModeloCustom(m: Dict, lugares: Dict[]): Dict | null {
  const partes = (m.partes || []).slice(0, 24).map((p: Dict) => ({
    forma: FORMA_MODELO[p.forma] || "caixa",
    tam: p.escala || [1, 1, 1],
    pos: p.pos || [0, 0, 0],
    rot: p.rot || [0, 0, 0],
    cor: p.cor || "#9aa3ad",
    brilho: Boolean(p.emissivo),
    transparente: Boolean(p.transparente),
  }));
  if (!partes.length) return null;
  const altura = Math.max(
    2,
    ...partes.map((p: Dict) => Number(p.pos?.[1] || 0) + Number(p.tam?.[1] || 1))
  );
  return {
    id: m.id || `modelo-${norm(m.nome).slice(0, 16) || "custom"}`,
    tipo: "modelo",
    nome: m.nome,
    onde: m.onde || "fundo",
    lugar: m.lugar || lugares[0]?.id,
    partes,
    altura,
  };
}

function mapFenomenoCustom(f: Dict, lugares: Dict[]): Dict | null {
  const forma = FORMA_FENOMENO[f.tipo];
  if (!forma) return null;
  return {
    id: f.id || `fenomeno-${norm(f.nome).slice(0, 16) || "custom"}`,
    tipo: "fenomeno",
    nome: f.nome,
    onde: f.onde || "fundo",
    lugar: f.lugar || lugares[0]?.id,
    frases: Array.isArray(f.frases) ? f.frases : [],
    fen: {
      forma,
      cor: f.cor || "#5a8fc0",
      cor2: f.corSecundaria || f.cor || "#9aa3ad",
      tamanho: "medio",
      movimento: "parado",
      peca: "bolha",
      quantidade: 24,
    },
  };
}

/**
 * Converte o storyboard do Estúdio 3D para o dialeto que o motor do Cartoon entende.
 * O motor é mais rico em cenários prontos; quando a descrição bate com um cenário
 * conhecido, usamos o cenário pronto em vez de montar um "livre" genérico.
 */
export function toMotorStoryboard(sb: Storyboard): Record<string, unknown> {
  const copy: Dict = structuredClone(sb);
  const texto = norm([
    copy.cenarioCustom,
    copy.titulo,
    ...(copy.lugares || []).map((l: Dict) => [l.nome, ...(l.objetos || [])].join(" ")),
  ].join(" "));

  const lugaresBase: Dict[] = copy.lugares?.length
    ? copy.lugares
    : [{ id: "principal", nome: CENARIOS[copy.cenario as keyof typeof CENARIOS] || copy.cenario, cenario: copy.cenario }];

  const lugares = lugaresBase.map((l, i) => mapLugar(l, texto, i));
  const usados = new Set<string>();
  const elementos = (copy.elementos || []).map((e: Dict) => mapElemento(e, lugares, usados));

  // Modelos e fenômenos gerados pela IA entram como elementos do motor.
  // Se o nome do modelo já cita um elemento da cena (farol, navio...), não duplica.
  for (const m of copy.modelosCustom || []) {
    const nome = norm(m.nome);
    const duplicado = [...usados].some((t) => t.length > 3 && nome.includes(t));
    if (duplicado) continue;
    const el = mapModeloCustom(m, lugares);
    if (el) {
      elementos.push(el);
      usados.add("modelo");
    }
  }
  for (const f of copy.fenomenos || []) {
    const el = mapFenomenoCustom(f, lugares);
    if (el) elementos.push(el);
  }

  const planos = (copy.planos || []).map((p: Dict) => mapPlano(p, lugares));

  // Eventos que apontam para elementos que não existem mais são removidos.
  const ids = new Set(elementos.map((e: Dict) => e.id));
  for (const plano of planos) {
    if (Array.isArray(plano.eventos)) {
      plano.eventos = plano.eventos.filter((ev: Dict) => !ev.elemento || ids.has(ev.elemento));
    }
  }

  return {
    ...copy,
    cenario: lugares[0]?.cenario || copy.cenario || "cidade",
    lugares,
    elementos,
    planos,
    clima: CLIMA_MAP[copy.clima] || copy.clima || "misterio",
    // O motor não desenha esses dois ainda; ficam no projeto para a UI.
    modelosCustom: copy.modelosCustom,
    fenomenos: copy.fenomenos,
  };
}
