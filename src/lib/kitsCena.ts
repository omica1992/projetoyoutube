/**
 * Catálogo de kits de cena + objetos realistas do Mint (CC0).
 *
 * A ideia é simples: a IA escreve a história e o sistema escolhe um kit de
 * cenário (estrada, cidade, floresta, laboratório...) e os objetos que a
 * história cita de verdade. Cada objeto do catálogo aponta para uma busca no
 * acervo CC0 do Mint (mint.gg/free-3d-models), que tem milhares de GLBs PBR
 * realistas — carro de verdade, não caixa de brinquedo.
 *
 * Regra de ouro: o motor só recebe props que existem no acervo. Se a busca
 * não achar, o objeto é ignorado em vez de virar uma caixa genérica.
 */
import type { CenarioId, LugarDef } from "./vocabulary";

export type OndeProp =
  | "centro"
  | "fundo"
  | "esquerda"
  | "direita"
  | "longe"
  | "perto"
  | "fundo-esquerda"
  | "fundo-direita"
  | "mar";

export interface ObjetoCatalogo {
  id: string;
  /** Nome exibido no storyboard. */
  nome: string;
  /** Palavras que disparam o objeto (pt + en), sem acento. */
  palavras: string[];
  /** Categoria do Mint; restringe a busca e evita homônimos. */
  categoria: string;
  /** Consulta em inglês usada no catálogo. */
  consulta: string;
  /** Altura real aproximada, em metros. */
  altura: number;
  /** Onde colocar por padrão. */
  onde: OndeProp;
  /** Rotação em graus (0 = encarando a câmera). */
  giro?: number;
  /** Regex de nomes ruins ("figurine", "toy", "chair" dentro de "barber chair"). */
  evitar?: string;
  /** Objetos genéricos que este substitui (ex.: bombeiro substitui caminhão). */
  substitui?: string[];
}

/**
 * Objetos que o motor sabe encenar bem. A lista é intencionalmente curta e
 * verificada: cada consulta abaixo retorna um GLB realista do Mint.
 */
export const CATALOGO_OBJETOS: ObjetoCatalogo[] = [
  // ---------- veículos ----------
  { id: "carro", nome: "Carro", palavras: ["carro", "carros", "automovel", "sedan", "car"], categoria: "Cars and road vehicles", consulta: "sedan car", altura: 1.45, onde: "direita" },
  { id: "suv", nome: "SUV", palavras: ["suv", "jipe", "crossover"], categoria: "Cars and road vehicles", consulta: "crossover suv", altura: 1.7, onde: "direita", substitui: ["carro"] },
  { id: "caminhao", nome: "Caminhonete", palavras: ["caminhonete", "pickup", "picape"], categoria: "Cars and road vehicles", consulta: "pickup truck", altura: 1.9, onde: "direita", substitui: ["carro"] },
  { id: "caminhao-bau", nome: "Caminhão", palavras: ["caminhao", "caminhoes", "truck"], categoria: "Cars and road vehicles", consulta: "box truck", altura: 2.9, onde: "direita", substitui: ["carro"] },
  { id: "onibus", nome: "Ônibus", palavras: ["onibus", "bus"], categoria: "Cars and road vehicles", consulta: "city bus", altura: 3.1, onde: "direita" },
  { id: "van", nome: "Van", palavras: ["van", "furgão", "furgao", "kombi"], categoria: "Cars and road vehicles", consulta: "cargo van", altura: 2.2, onde: "direita" },
  { id: "trem", nome: "Trem", palavras: ["trem", "locomotiva", "train", "locomotive"], categoria: "Trains and public transport", consulta: "steam locomotive", altura: 4.2, onde: "longe", giro: 90 },
  { id: "bicicleta", nome: "Bicicleta", palavras: ["bicicleta", "bike", "bicycle"], categoria: "Cars and road vehicles", consulta: "bicycle", altura: 1.1, onde: "esquerda" },
  { id: "moto", nome: "Moto", palavras: ["moto", "motocicleta", "motorcycle"], categoria: "Cars and road vehicles", consulta: "motorcycle", altura: 1.25, onde: "direita" },
  { id: "aviao", nome: "Avião", palavras: ["aviao", "avioes", "airplane", "plane"], categoria: "Aircraft and spacecraft", consulta: "single engine airplane", altura: 3.2, onde: "longe", giro: 90 },
  { id: "helicoptero", nome: "Helicóptero", palavras: ["helicoptero", "helicopter"], categoria: "Aircraft and spacecraft", consulta: "helicopter", altura: 3.6, onde: "longe" },
  { id: "barco", nome: "Barco", palavras: ["barco", "lancha", "boat"], categoria: "Boats and ships", consulta: "fishing boat", altura: 2.6, onde: "mar" },
  { id: "navio", nome: "Navio", palavras: ["navio", "navios", "ship"], categoria: "Boats and ships", consulta: "cargo ship", altura: 10, onde: "mar", substitui: ["barco"] },
  { id: "iate", nome: "Iate", palavras: ["iate", "yacht", "veleiro"], categoria: "Boats and ships", consulta: "sailing yacht", altura: 4, onde: "mar", substitui: ["barco"] },
  { id: "foguete", nome: "Foguete", palavras: ["foguete", "rocket"], categoria: "Space and astronomy", consulta: "launch rocket", altura: 8, onde: "longe" },
  { id: "bombeiro", nome: "Caminhão de bombeiros", palavras: ["bombeiro", "bombeiros", "fire truck"], categoria: "Cars and road vehicles", consulta: "fire truck", altura: 3.2, onde: "direita", substitui: ["caminhao-bau", "caminhao", "van"] },
  { id: "ambulancia", nome: "Ambulância", palavras: ["ambulancia", "ambulance"], categoria: "Cars and road vehicles", consulta: "ambulance", altura: 2.8, onde: "direita", substitui: ["carro", "van"] },
  { id: "policia", nome: "Viatura", palavras: ["viatura", "police car"], categoria: "Cars and road vehicles", consulta: "police car", altura: 1.5, onde: "direita", substitui: ["carro"] },

  // ---------- construções e cenário ----------
  { id: "casa", nome: "Casa", palavras: ["casa", "casas", "house"], categoria: "Buildings and architecture", consulta: "house", altura: 6, onde: "fundo" },
  { id: "cabana", nome: "Cabana", palavras: ["cabana", "chalé", "chale", "cabin"], categoria: "Buildings and architecture", consulta: "cabin", altura: 4, onde: "fundo", substitui: ["casa"] },
  { id: "predio", nome: "Prédio", palavras: ["predio", "predios", "arranha-ceu", "building"], categoria: "Buildings and architecture", consulta: "apartment building", altura: 15, onde: "fundo" },
  { id: "loja", nome: "Loja", palavras: ["loja", "lojas", "mercado", "store", "shop"], categoria: "Buildings and architecture", consulta: "storefront", altura: 6, onde: "fundo" },
  { id: "posto", nome: "Posto de gasolina", palavras: ["posto", "gasolina", "combustivel", "gas station"], categoria: "Buildings and architecture", consulta: "gas station", altura: 5, onde: "fundo" },
  { id: "arvore", nome: "Árvore", palavras: ["arvore", "arvores", "carvalho", "tree", "oak"], categoria: "Trees", consulta: "oak tree", altura: 7, onde: "esquerda" },
  { id: "pinheiro", nome: "Pinheiro", palavras: ["pinheiro", "pinheiros", "pine"], categoria: "Trees", consulta: "pine tree", altura: 8, onde: "esquerda", substitui: ["arvore"] },
  { id: "palmeira", nome: "Palmeira", palavras: ["palmeira", "palmeiras", "palm"], categoria: "Trees", consulta: "palm tree", altura: 6, onde: "direita", substitui: ["arvore"] },
  { id: "tenda", nome: "Barraca", palavras: ["barraca", "tenda", "tent"], categoria: "Camping and survival gear", consulta: "tent", altura: 2, onde: "centro" },
  { id: "fogueira", nome: "Fogueira", palavras: ["fogueira", "fogo de chao", "campfire"], categoria: "Camping and survival gear", consulta: "campfire", altura: 0.8, onde: "centro" },
  { id: "lanterna", nome: "Lanterna", palavras: ["lanterna", "lampião", "lampiao", "lantern"], categoria: "Camping and survival gear", consulta: "lantern", altura: 0.4, onde: "centro" },
  { id: "pedra", nome: "Pedra", palavras: ["pedra", "pedras", "rocha", "rochas", "boulder", "rock"], categoria: "Rocks and nature props", consulta: "boulder", altura: 2, onde: "esquerda" },
  { id: "poste", nome: "Poste de luz", palavras: ["poste", "postes", "lampião de rua", "street lamp", "streetlight"], categoria: "Street and city props", consulta: "street lamp", altura: 5, onde: "esquerda" },
  { id: "semaforo", nome: "Semáforo", palavras: ["semaforo", "traffic light"], categoria: "Street and city props", consulta: "traffic light", altura: 3.5, onde: "direita" },
  { id: "hidrante", nome: "Hidrante", palavras: ["hidrante", "hydrant"], categoria: "Street and city props", consulta: "fire hydrant", altura: 0.9, onde: "esquerda" },
  { id: "cone", nome: "Cone de trânsito", palavras: ["cone", "cones", "traffic cone"], categoria: "Construction and industrial", consulta: "traffic cone", altura: 0.7, onde: "centro", evitar: "container" },
  { id: "cerca", nome: "Cerca", palavras: ["cerca", "cercas", "fence"], categoria: "Garden and outdoor", consulta: "fence", altura: 2, onde: "fundo" },
  { id: "container", nome: "Contêiner", palavras: ["conteiner", "container"], categoria: "Construction and industrial", consulta: "shipping container", altura: 2.6, onde: "fundo" },
  { id: "barril", nome: "Barril", palavras: ["barril", "barris", "barril", "barrel"], categoria: "Garden and outdoor", consulta: "wooden barrel", altura: 1, onde: "esquerda", evitar: "chair|table|vase|planter" },
  { id: "caixa", nome: "Caixa", palavras: ["caixa", "caixas", "crate", "box"], categoria: "Construction and industrial", consulta: "wooden crate", altura: 0.8, onde: "esquerda" },

  // ---------- interiores ----------
  { id: "sofa", nome: "Sofá", palavras: ["sofa", "couch"], categoria: "Furniture", consulta: "sofa", altura: 1, onde: "centro" },
  { id: "mesa", nome: "Mesa", palavras: ["mesa", "mesas", "table"], categoria: "Furniture", consulta: "dining table", altura: 0.78, onde: "centro" },
  { id: "cadeira", nome: "Cadeira", palavras: ["cadeira", "cadeiras", "chair"], categoria: "Furniture", consulta: "office chair", altura: 1.1, onde: "centro", evitar: "barber|massage|gaming|wheelchair" },
  { id: "cama", nome: "Cama", palavras: ["cama", "camas", "bed"], categoria: "Furniture", consulta: "double bed", altura: 0.7, onde: "centro" },
  { id: "estante", nome: "Estante", palavras: ["estante", "estantes", "prateleira", "bookshelf"], categoria: "Furniture", consulta: "bookshelf", altura: 2, onde: "esquerda" },
  { id: "geladeira", nome: "Geladeira", palavras: ["geladeira", "refrigerador", "fridge", "refrigerator"], categoria: "Kitchen and tableware", consulta: "refrigerator", altura: 1.9, onde: "direita" },
  { id: "maquina-lavar", nome: "Máquina de lavar", palavras: ["maquina de lavar", "lavadora", "washing machine"], categoria: "Bathroom and household items", consulta: "washing machine", altura: 0.9, onde: "esquerda" },
  { id: "micro-ondas", nome: "Micro-ondas", palavras: ["micro-ondas", "microondas", "microwave"], categoria: "Kitchen and tableware", consulta: "microwave", altura: 0.35, onde: "centro" },
  { id: "cafeteira", nome: "Cafeteira", palavras: ["cafeteira", "coffee maker"], categoria: "Kitchen and tableware", consulta: "coffee maker", altura: 0.4, onde: "centro" },
  { id: "computador", nome: "Computador", palavras: ["computador", "monitor", "pc", "computer"], categoria: "Electronics and gadgets", consulta: "desktop computer monitor", altura: 0.5, onde: "centro" },
  { id: "microscopio", nome: "Microscópio", palavras: ["microscopio", "microscope"], categoria: "Medical and science lab", consulta: "laboratory microscope", altura: 0.5, onde: "centro" },
  { id: "livro", nome: "Livro", palavras: ["livro", "livros", "book"], categoria: "Office and school supplies", consulta: "hardcover book", altura: 0.3, onde: "centro" },
  { id: "planta", nome: "Planta", palavras: ["planta", "vaso", "plant"], categoria: "Plants and flowers", consulta: "potted plant", altura: 0.8, onde: "esquerda" },

  // ---------- animais ----------
  { id: "vaca", nome: "Vaca", palavras: ["vaca", "vacas", "boi", "bois", "cow"], categoria: "Farm animals", consulta: "cow", altura: 1.5, onde: "esquerda", evitar: "shed|girl|boy|head|statue|figurine|skull" },
  { id: "cavalo", nome: "Cavalo", palavras: ["cavalo", "cavalos", "horse"], categoria: "Farm animals", consulta: "horse", altura: 1.7, onde: "direita", evitar: "stable|cart|carriage|head|bust|statue|figurine|rocking|carousel" },
  { id: "cachorro", nome: "Cachorro", palavras: ["cachorro", "cao", "cachorros", "dog"], categoria: "Pets", consulta: "dog", altura: 0.7, onde: "centro", evitar: "hot dog|palace|house|robot|statue|figurine" },
  { id: "gato", nome: "Gato", palavras: ["gato", "gatos", "cat"], categoria: "Pets", consulta: "cat", altura: 0.35, onde: "centro", evitar: "figurine|statue|lucky|catering|catamaran" },
  { id: "galinha", nome: "Galinha", palavras: ["galinha", "galinhas", "frango", "chicken"], categoria: "Farm animals", consulta: "chicken", altura: 0.5, onde: "centro" },
  { id: "ovelha", nome: "Ovelha", palavras: ["ovelha", "ovelhas", "sheep"], categoria: "Farm animals", consulta: "sheep", altura: 1.1, onde: "esquerda" },
  { id: "porco", nome: "Porco", palavras: ["porco", "porcos", "pig"], categoria: "Farm animals", consulta: "pig", altura: 1, onde: "esquerda" },
  { id: "dinossauro", nome: "Dinossauro", palavras: ["dinossauro", "t-rex", "tiranossauro", "dinosaur"], categoria: "Dinosaurs and prehistoric animals", consulta: "tyrannosaurus rex", altura: 5, onde: "direita", evitar: "skeleton|skull|fossil|toy|figurine" },

  // ---------- máquinas ----------
  { id: "trator", nome: "Trator", palavras: ["trator", "tratores", "tractor"], categoria: "", consulta: "farm tractor", altura: 3, onde: "direita", substitui: ["carro"] },
  { id: "escavadeira", nome: "Escavadeira", palavras: ["escavadeira", "escavadeiras", "excavator"], categoria: "Construction and industrial", consulta: "excavator", altura: 3, onde: "direita" },
  { id: "turbina", nome: "Turbina eólica", palavras: ["turbina", "turbinas", "wind turbine"], categoria: "", consulta: "wind turbine", altura: 12, onde: "longe" },
  { id: "placa-solar", nome: "Placa solar", palavras: ["placa solar", "placas solares", "solar panel"], categoria: "", consulta: "solar panel", altura: 1.2, onde: "fundo" },
  { id: "satelite", nome: "Satélite", palavras: ["satelite", "satellite"], categoria: "Space and astronomy", consulta: "satellite", altura: 3, onde: "longe" },
  { id: "astronauta", nome: "Astronauta", palavras: ["astronauta", "astronaut"], categoria: "Generic characters, robots and creatures", consulta: "astronaut spacesuit", altura: 1.8, onde: "centro" },

  // ---------- banheiro ----------
  { id: "banheira", nome: "Banheira", palavras: ["banheira", "bathtub"], categoria: "Bathroom and household items", consulta: "bathtub", altura: 0.6, onde: "centro" },
  { id: "pia", nome: "Pia", palavras: ["pia", "lavatorio", "sink"], categoria: "Bathroom and household items", consulta: "bathroom sink", altura: 0.9, onde: "esquerda" },
  { id: "haltere", nome: "Haltere", palavras: ["haltere", "halteres", "peso", "dumbbell"], categoria: "Sports equipment", consulta: "dumbbell", altura: 0.4, onde: "centro" },
];

export interface KitCena {
  id: string;
  nome: string;
  cenario: CenarioId;
  /** Palavras que identificam o kit no texto da história. */
  palavras: string[];
  /** Objetos de ambientação usados quando a história não cita nenhum. */
  propsBase: string[];
  /** Shots que funcionam bem nesse cenário (orientação para a IA/editor). */
  shots: string[];
}

export const KITS_CENA: KitCena[] = [
  {
    id: "estrada",
    nome: "Estrada / rodovia",
    cenario: "campo",
    palavras: ["estrada", "rodovia", "asfalto", "highway", "dirigindo", "dirigir", "viagem", "carro", "caminhao", "onibus", "moto", "acostamento"],
    propsBase: ["poste", "cerca"],
    shots: ["estabelecer a estrada", "lateral do veículo em movimento", "plano médio do motorista", "insert no painel/objeto", "contra-plano do horizonte"],
  },
  {
    id: "trilho",
    nome: "Ferrovia / trilho",
    cenario: "campo",
    palavras: ["trilho", "trilhos", "trem", "locomotiva", "estacao", "ferrovia", "vagao", "plataforma", "maquinista"],
    propsBase: ["trem", "poste"],
    shots: ["trilho sumindo no horizonte", "trem chegando de frente", "close no maquinista", "lateral do vagão", "plano aberto da estação"],
  },
  {
    id: "cidade",
    nome: "Rua / cidade",
    cenario: "cidade",
    palavras: ["cidade", "rua", "ruas", "centro", "predio", "predios", "calcada", "semaforo", "urbano", "loja", "avenida", "shopping", "metro"],
    propsBase: ["poste", "semaforo", "hidrante"],
    shots: ["estabelecer a rua", "plano médio na calçada", "insert no semáforo/placa", "passagem de carro no fundo", "contra-plano dos prédios"],
  },
  {
    id: "floresta",
    nome: "Floresta",
    cenario: "floresta",
    palavras: ["floresta", "mata", "bosque", "selva", "arvore", "arvores", "natureza", "trilha", "jungle", "forest"],
    propsBase: ["arvore", "pedra"],
    shots: ["estabelecer a mata", "plano médio entre as árvores", "insert em folhas/pegadas", "contra-plano da copa", "detalhe de animal"],
  },
  {
    id: "acampamento",
    nome: "Acampamento",
    cenario: "floresta",
    palavras: ["acampamento", "acampar", "barraca", "tenda", "fogueira", "camping", "expedicao", "trilha", "mochila"],
    propsBase: ["tenda", "fogueira"],
    shots: ["estabelecer o acampamento", "plano médio na fogueira", "insert na barraca", "contra-plano do céu noturno", "close no objeto"],
  },
  {
    id: "praia",
    nome: "Praia / litoral",
    cenario: "litoral",
    palavras: ["praia", "mar", "oceano", "litoral", "areia", "ilha", "costa", "barco", "navio", "pesca", "onda"],
    propsBase: ["barco", "palmeira"],
    shots: ["estabelecer o mar", "plano médio na areia", "insert no barco", "contra-plano do horizonte", "detalhe da água"],
  },
  {
    id: "casa",
    nome: "Casa / sala",
    cenario: "casa",
    palavras: ["casa", "sala", "apartamento", "sofa", "familia", "lar", "morar", "quarto", "vizinho"],
    propsBase: ["sofa", "estante"],
    shots: ["estabelecer a sala", "plano médio no sofá", "insert no objeto da história", "reação em close", "contra-plano da janela"],
  },
  {
    id: "cozinha",
    nome: "Cozinha",
    cenario: "cozinha",
    palavras: ["cozinha", "comida", "jantar", "almoco", "receita", "geladeira", "fogao", "panela", "chef", "cozinhar"],
    propsBase: ["geladeira", "mesa"],
    shots: ["estabelecer a cozinha", "plano médio no fogão", "insert no prato/objeto", "close nas mãos", "reação ao provar"],
  },
  {
    id: "laboratorio",
    nome: "Laboratório",
    cenario: "laboratorio",
    palavras: ["laboratorio", "ciencia", "cientista", "quimica", "experimento", "microscopio", "pesquisa", "vacina", "dna", "reagente"],
    propsBase: ["microscopio", "computador"],
    shots: ["estabelecer a bancada", "plano médio no cientista", "insert no microscópio/tubo", "close na reação", "contra-plano dos equipamentos"],
  },
  {
    id: "escola",
    nome: "Escola / sala de aula",
    cenario: "escola",
    palavras: ["escola", "sala de aula", "professor", "professora", "aluno", "alunos", "aula", "estudo", "prova", "colegio", "faculdade"],
    propsBase: ["mesa", "estante"],
    shots: ["estabelecer a sala", "plano médio no professor", "insert no quadro/livro", "reação dos alunos", "contra-plano da turma"],
  },
  {
    id: "hospital",
    nome: "Hospital / clínica",
    cenario: "hospital",
    palavras: ["hospital", "clinica", "medico", "medica", "paciente", "doente", "cirurgia", "enfermeira", "ambulancia", "emergencia", "consulta"],
    propsBase: ["computador", "pia"],
    shots: ["estabelecer o corredor", "plano médio no leito", "insert no monitor/objeto", "close no rosto do paciente", "contra-plano da equipe"],
  },
  {
    id: "escritorio",
    nome: "Escritório",
    cenario: "escritorio",
    palavras: ["escritorio", "trabalho", "empresa", "chefe", "reuniao", "computador", "planilha", "colega", "emprego", "demissao", "entrevista"],
    propsBase: ["computador", "cadeira"],
    shots: ["estabelecer o escritório", "plano médio na mesa", "insert na tela/documento", "reação em close", "contra-plano da equipe"],
  },
  {
    id: "fazenda",
    nome: "Fazenda / sítio",
    cenario: "campo",
    palavras: ["fazenda", "sitio", "roca", "campo", "boi", "bois", "vaca", "cavalo", "galinha", "plantar", "colheita", "celeiro", "agricultor"],
    propsBase: ["vaca", "cerca"],
    shots: ["estabelecer a fazenda", "plano médio no curral", "insert no animal/planta", "contra-plano do celeiro", "detalhe das mãos"],
  },
  {
    id: "deserto",
    nome: "Deserto / dunas",
    cenario: "deserto",
    palavras: ["deserto", "duna", "dunas", "areia", "calor", "oasis", "egito", "saara", "desert"],
    propsBase: ["pedra", "carro"],
    shots: ["estabelecer as dunas", "plano médio no calor", "insert no objeto perdido", "contra-plano do sol", "detalhe dos passos na areia"],
  },
  {
    id: "neve",
    nome: "Neve / montanha",
    cenario: "neve",
    palavras: ["neve", "inverno", "frio", "montanha", "gelo", "alaska", "antartida", "esqui", "nevasca"],
    propsBase: ["pinheiro", "cabana"],
    shots: ["estabelecer a montanha", "plano médio na neve", "insert na pegada", "contra-plano do céu branco", "detalhe do gelo"],
  },
  {
    id: "espaco",
    nome: "Espaço",
    cenario: "espaco",
    palavras: ["espaco", "lua", "marte", "nasa", "astronauta", "foguete", "satelite", "planeta", "universo", "orbita", "espacial"],
    propsBase: ["foguete", "satelite"],
    shots: ["estabelecer o planeta", "plano médio no astronauta", "insert no foguete", "contra-plano da Terra", "detalhe do satélite"],
  },
  {
    id: "obra",
    nome: "Obra / construção",
    cenario: "oficina",
    palavras: ["obra", "construcao", "canteiro", "engenheiro", "concreto", "guindaste", "escavadeira", "tijolo", "andaime", "pedreiro"],
    propsBase: ["cone", "container"],
    shots: ["estabelecer o canteiro", "plano médio no operário", "insert na máquina", "contra-plano do prédio", "detalhe das ferramentas"],
  },
  {
    id: "oficina",
    nome: "Oficina mecânica",
    cenario: "oficina",
    palavras: ["oficina", "mecanico", "consertar", "ferramenta", "motor", "pneu", "capo", "conserto", "garagem"],
    propsBase: ["carro", "barril"],
    shots: ["estabelecer a garagem", "plano médio no capô", "insert na ferramenta", "close nas mãos", "contra-plano do carro"],
  },
  {
    id: "academia",
    nome: "Academia",
    cenario: "academia",
    palavras: ["academia", "treino", "musculacao", "corrida", "exercicio", "haltere", "peso", "personal", "maratona"],
    propsBase: ["haltere"],
    shots: ["estabelecer a academia", "plano médio no treino", "insert no peso", "close no esforço", "contra-plano do espelho"],
  },
  {
    id: "vila",
    nome: "Vila / medieval",
    cenario: "vila",
    palavras: ["vila", "medieval", "reino", "aldeia", "castelo", "cavaleiro", "espada", "feiticeiro", "antigo", "seculo"],
    propsBase: ["barril", "caixa", "cavalo"],
    shots: ["estabelecer a vila", "plano médio na praça", "insert no objeto", "contra-plano do castelo", "detalhe das roupas"],
  },
  {
    id: "tribunal",
    nome: "Tribunal",
    cenario: "tribunal",
    palavras: ["tribunal", "julgamento", "juiz", "advogado", "crime", "juri", "testemunha", "condenado", "processo"],
    propsBase: ["mesa", "cadeira"],
    shots: ["estabelecer o tribunal", "plano médio no réu", "insert na prova", "close no juiz", "contra-plano do júri"],
  },
  {
    id: "salao",
    nome: "Salão / palácio",
    cenario: "salao",
    palavras: ["salao", "palacio", "rei", "rainha", "nobreza", "trono", "baile", "principe", "princesa", "coroa"],
    propsBase: ["cadeira"],
    shots: ["estabelecer o salão", "plano médio no trono", "insert na coroa", "contra-plano dos convidados", "detalhe do lustre"],
  },
  {
    id: "palco",
    nome: "Palco / show",
    cenario: "palco",
    palavras: ["palco", "show", "concerto", "teatro", "apresentacao", "musica", "banda", "cantor", "plateia", "microfone"],
    propsBase: [],
    shots: ["estabelecer o palco", "plano médio no artista", "insert no instrumento", "contra-plano da plateia", "close na reação"],
  },
];

const ONDE_ROTACAO: OndeProp[] = ["direita", "esquerda", "centro", "fundo", "fundo-direita", "fundo-esquerda", "perto"];

/** Remove acentos e pontuação para comparar palavras. */
export function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Procura a palavra como palavra inteira (aceita plural simples em s/es). */
function acharPalavra(texto: string, palavra: string): number {
  const alvo = normalizarTexto(palavra);
  if (!alvo) return -1;
  const re = new RegExp(`\\b${escaparRegex(alvo)}(?:s|es)?\\b`);
  const m = re.exec(texto);
  return m ? m.index : -1;
}

/** Escolhe o kit de cena mais provável para o texto da história. */
export function resolverKit(texto: string): KitCena {
  const alvo = normalizarTexto(texto);
  let melhor: KitCena = KITS_CENA[0];
  let melhorNota = -1;
  for (const kit of KITS_CENA) {
    let nota = 0;
    for (const p of kit.palavras) {
      const i = acharPalavra(alvo, p);
      if (i >= 0) nota += 10 + Math.min(6, normalizarTexto(p).length / 3);
    }
    if (nota > melhorNota) {
      melhorNota = nota;
      melhor = kit;
    }
  }
  return melhor;
}

/** Kit mais próximo de um cenário do motor (fallback). */
export function kitDoCenario(cenario: string): KitCena | undefined {
  return KITS_CENA.find((k) => k.cenario === cenario);
}

export interface PropPedido {
  nome: string;
  consulta: string;
  categoria: string;
  altura: number;
  onde: OndeProp;
  giro?: number;
  evitar?: string;
  lugar?: string;
  origem: "texto" | "kit";
}

function lugarDoKit(kit: KitCena, lugares?: LugarDef[]): string | undefined {
  if (!lugares || !lugares.length) return undefined;
  const igual = lugares.find((l) => l.cenario === kit.cenario);
  return (igual || lugares[0]).id;
}

/**
 * Monta os props de uma história: primeiro os objetos citados no texto, depois
 * a ambientação do kit. Máximo de `limite` props para não pesar o render.
 */
export function propsParaTema(texto: string, lugares?: LugarDef[], limite = 3): PropPedido[] {
  const alvo = normalizarTexto(texto);
  const kit = resolverKit(texto);

  // 1) objetos citados, na ordem em que aparecem no texto
  const achados: Array<{ obj: ObjetoCatalogo; pos: number; palavra: string }> = [];
  for (const obj of CATALOGO_OBJETOS) {
    let melhorPos = -1;
    let melhorPalavra = "";
    for (const palavra of obj.palavras) {
      const pos = acharPalavra(alvo, palavra);
      if (pos >= 0 && (melhorPos < 0 || pos < melhorPos || (pos === melhorPos && palavra.length > melhorPalavra.length))) {
        melhorPos = pos;
        melhorPalavra = palavra;
      }
    }
    if (melhorPos >= 0) achados.push({ obj, pos: melhorPos, palavra: melhorPalavra });
  }
  achados.sort((a, b) => a.pos - b.pos || b.palavra.length - a.palavra.length);

  const escolhidos: ObjetoCatalogo[] = [];
  for (const a of achados) {
    // ignora objeto cuja menção já está dentro de outra palavra maior (ex.: "carro" em "carro-policia")
    const sobreposto = escolhidos.some((e) =>
      e.palavras.some((p) => {
        const i = acharPalavra(alvo, p);
        return i >= 0 && a.pos >= i && a.pos < i + p.length;
      })
    );
    if (sobreposto) continue;
    escolhidos.push(a.obj);
    if (escolhidos.length >= limite) break;
  }

  // "caminhão do bombeiro" não deve virar caminhão + caminhão de bombeiros
  const suprimidos = new Set<string>();
  for (const e of escolhidos) for (const id of e.substitui || []) suprimidos.add(id);
  let selecionados = escolhidos.filter((e) => !suprimidos.has(e.id));

  // 2) completa com a ambientação do kit
  if (selecionados.length < limite) {
    for (const id of kit.propsBase) {
      if (suprimidos.has(id)) continue;
      const obj = CATALOGO_OBJETOS.find((o) => o.id === id);
      if (!obj || selecionados.some((e) => e.id === obj.id)) continue;
      selecionados.push(obj);
      if (selecionados.length >= limite) break;
    }
  }

  const usados = new Set<string>();
  const lugar = lugarDoKit(kit, lugares);
  const citados = new Set(achados.map((a) => a.obj.id));
  return selecionados.map((obj) => {
    let onde = obj.onde;
    if (usados.has(onde)) onde = ONDE_ROTACAO.find((o) => !usados.has(o)) || onde;
    usados.add(onde);
    return {
      nome: obj.nome,
      consulta: obj.consulta,
      categoria: obj.categoria,
      altura: obj.altura,
      onde,
      giro: obj.giro,
      evitar: obj.evitar,
      lugar,
      origem: citados.has(obj.id) ? "texto" : "kit",
    };
  });
}

/** Lista enxuta do catálogo para exibir na UI. */
export function catalogoResumo(): Array<{ id: string; nome: string; altura: number; categoria: string }> {
  return CATALOGO_OBJETOS.map((o) => ({ id: o.id, nome: o.nome, altura: o.altura, categoria: o.categoria }));
}
