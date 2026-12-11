// Gera a DIREÇÃO (formato V1.2 adaptado) do projeto do trator e envia para o
// storyboard do projeto. Rodar: node scripts/direcao-trator.cjs
const fs = require("fs");
const path = require("path");

const BASE = "https://projetoyoutube-v2.vercel.app";
const SLUG = "o-trator-que-so-liga-com-uma-colher";
const SB_FILE = path.join(__dirname, "..", "public", "videos", "proptest", "sb.json");
const OUT_FILE = path.join(__dirname, "..", "public", "videos", "proptest", "sb-direcao.json");
const DIR_FILE = path.join(__dirname, "..", "public", "videos", "proptest", "direcao.json");

const sb = JSON.parse(fs.readFileSync(SB_FILE, "utf8"));

// identidade: o rig agora usa gênero/cabelo/corpo da ficha
sb.elenco = (sb.elenco || []).map((a) => ({
  ...a,
  ficha: { ...(a.ficha || {}), genero: a.id === "nadia" ? "feminino" : "masculino" },
}));
// cenário: o milho e o celeiro que a fala nomeia
sb.elementos = [
  ...(sb.elementos || []).filter((e) => e.id === "arv1"),
  { id: "milho1", tipo: "milho", onde: [1.4, -3.6], escala: 0.6, lugar: "l1" },
  { id: "milho2", tipo: "milho", onde: [2.9, -3.9], escala: 0.6, lugar: "l1" },
  { id: "milho3", tipo: "milho", onde: [0.2, -4.1], escala: 0.6, lugar: "l1" },
  { id: "celeiro1", tipo: "celeiro", onde: [0, -16], escala: 0.45, lugar: "l1" },
];

// Cada estação é um plano curto preso a um trecho da fala. de/ate em quadros.
const P = (de, ate, o) => ({ de, ate, lugar: "l1", luz: "dourado", efeito: "nenhum", ...o });

const planos = [
  // frase 0 — "Aurélio ergue a colher: ela canta ou dorme."
  P(0, 42, { frase: 0, enquadramento: "close", movimento: "aproximar", foco: "aurelio", quem: ["aurelio"], acao: "erguer", objetos: { aurelio: "colher" }, expressoes: { aurelio: "orgulhoso" }, mostra: ["colher"], cameraNota: "contra-plongée baixo, a colher sobe contra o céu" }),
  P(42, 78, { frase: 0, enquadramento: "close", movimento: "lateral", foco: "aurelio", quem: ["aurelio"], acao: "erguer", objetos: { aurelio: "colher" }, expressoes: { aurelio: "orgulhoso" }, mostra: ["colher"], cameraNota: "insert da colher girando na mão" }),
  P(78, 132, { frase: 0, enquadramento: "macro", movimento: "afastar", foco: "aurelio", quem: ["aurelio"], acao: "falar", objetos: { aurelio: "colher" }, expressoes: { aurelio: "orgulhoso" }, mostra: ["colher"], cameraNota: "rosto e colher no mesmo quadro" }),
  // frase 1 — "Nádia ri: doze toneladas e um talher? Piada."
  P(132, 195, { frase: 1, enquadramento: "dois", movimento: "lateral", foco: "nadia", quem: ["aurelio", "nadia"], acao: "rir", acoes: { aurelio: "falar" }, expressoes: { nadia: "rindo", aurelio: "serio" }, mostra: ["trator", "talher"], cameraNota: "os dois de perfil, o trator atrás" }),
  P(195, 273, { frase: 1, enquadramento: "close", movimento: "aproximar", foco: "nadia", quem: ["nadia", "aurelio"], acao: "rir", acoes: { aurelio: "falar" }, expressoes: { nadia: "rindo" }, mostra: ["talher"], cameraNota: "close na risada, ombro do Aurélio no quadro" }),
  // frase 2 — "Pneus afundam no milho; celeiro e caminhão esperam."
  P(273, 300, { frase: 2, enquadramento: "aberto", movimento: "lateral", foco: "aurelio", quem: ["aurelio"], acao: "andar", efeito: "poeira", expressoes: { aurelio: "serio" }, mostra: ["trator", "milho"], cameraNota: "câmera viaja com ele até o trator", camera: { pos: [-1.0, 1.7, 9.0], aim: [-1.0, 1.2, -1.5], fov: 50 } }),
  P(300, 399, { frase: 2, enquadramento: "medio", movimento: "aproximar", foco: "aurelio", quem: ["aurelio"], acao: "andar", efeito: "poeira", expressoes: { aurelio: "serio" }, mostra: ["trator", "pneus", "milho"], cameraNota: "chega no trator, pneu afundado em primeiro plano", camera: { pos: [0.8, 1.6, 6.2], aim: [0.8, 1.1, -2.0], fov: 40 } }),
  // frase 3 — "Nádia mostra o tablet e chama o guincho."
  P(399, 447, { frase: 3, enquadramento: "close", movimento: "aproximar", foco: "nadia", quem: ["nadia"], acao: "mostrar", objetos: { nadia: "tablet" }, expressoes: { nadia: "proud" }, mostra: ["tablet"], cameraNota: "tablet na altura do rosto" }),
  P(447, 495, { frase: 3, enquadramento: "close", movimento: "lateral", foco: "nadia", quem: ["nadia"], acao: "mostrar", objetos: { nadia: "tablet" }, expressoes: { nadia: "proud" }, mostra: ["tablet", "guincho"], cameraNota: "insert do tablet, o guincho aparece no fundo" }),
  // frase 4 — "Aurélio limpa a colher e bate no parafuso."
  P(495, 543, { frase: 4, enquadramento: "medio", movimento: "lateral", foco: "aurelio", quem: ["aurelio"], acao: "limpar", objetos: { aurelio: "pano" }, expressoes: { aurelio: "pensativo" }, mostra: ["pano", "motor"], cameraNota: "mão com pano no motor, corpo inclinado" }),
  P(543, 591, { frase: 4, enquadramento: "medio", movimento: "aproximar", foco: "aurelio", quem: ["aurelio"], acao: "bater", objetos: { aurelio: "martelo" }, expressoes: { aurelio: "serio" }, mostra: ["martelo", "parafuso"], cameraNota: "martelada no parafuso, trator tremendo" }),
  // frase 5 — "Ele despeja diesel, prende colher e vira a chave."
  P(591, 642, { frase: 5, enquadramento: "medio", movimento: "aproximar", foco: "aurelio", quem: ["aurelio"], acao: "despejar", objetos: { aurelio: "garrafa" }, expressoes: { aurelio: "pensativo" }, mostra: ["garrafa", "diesel"], cameraNota: "garrafa inclinada sobre o tanque" }),
  P(642, 687, { frase: 5, enquadramento: "medio", movimento: "lateral", foco: "aurelio", quem: ["aurelio"], acao: "girar", objetos: { aurelio: "chave" }, expressoes: { aurelio: "serio" }, mostra: ["chave", "colher"], cameraNota: "chave girando, corpo de perfil" }),
  P(687, 732, { frase: 5, enquadramento: "close", movimento: "aproximar", foco: "aurelio", quem: ["aurelio"], acao: "girar", objetos: { aurelio: "chave" }, expressoes: { aurelio: "pained" }, mostra: ["chave"], cameraNota: "esforço no rosto, mão girando" }),
  // frase 6 — "O trator treme, cospe fumaça e ronca."
  P(732, 795, { frase: 6, enquadramento: "dois", movimento: "lateral", foco: "aurelio", quem: ["aurelio", "nadia"], acao: "tremer", acoes: { nadia: "assustar" }, efeito: "fumaca", expressoes: { aurelio: "assustado", nadia: "assustado" }, mostra: ["trator", "fumaça"], cameraNota: "os dois recuam, trator tremendo" }),
  P(795, 861, { frase: 6, enquadramento: "baixo", movimento: "subir", foco: "aurelio", quem: ["aurelio", "nadia"], acao: "tremer", acoes: { nadia: "assustar" }, efeito: "fumaca", expressoes: { aurelio: "assustado", nadia: "assustado" }, mostra: ["fumaça", "trator"], cameraNota: "contra-plongée, fumaça subindo" }),
  // frase 7 — "A colher travou o solenoide aberto, igual clipe; volta pra sopa."
  P(861, 924, { frase: 7, enquadramento: "close", movimento: "aproximar", foco: "aurelio", quem: ["aurelio"], acao: "mostrar", objetos: { aurelio: "colher" }, expressoes: { aurelio: "orgulhoso" }, mostra: ["colher", "solenoide"], cameraNota: "insert da colher presa no solenoide" }),
  P(924, 978, { frase: 7, enquadramento: "dois", movimento: "lateral", foco: "aurelio", quem: ["aurelio", "nadia"], acao: "mostrar", acoes: { nadia: "comemorar" }, objetos: { aurelio: "colher" }, expressoes: { aurelio: "orgulhoso", nadia: "feliz" }, mostra: ["colher", "trator"], cameraNota: "os dois com a colher no meio" }),
  P(978, 1032, { frase: 7, enquadramento: "medio", movimento: "afastar", foco: "aurelio", quem: ["aurelio", "nadia"], acao: "comemorar", acoes: { nadia: "acenar" }, objetos: { aurelio: "colher" }, expressoes: { aurelio: "feliz", nadia: "sorrindo" }, mostra: ["colher", "trator"], cameraNota: "fecho: mesma altura do plano 1, agora com o trator ligado" }),
].map((p, i) => ({ id: `s${i + 1}`, ...p }));

// Batidas de performance (opcional): mudam ação/expressão/objeto dentro do plano.
// O motor usa quando existir; aqui só exemplificamos o formato e amarramos o
// "bate" do martelo à palavra.
const batidas = [
  { ator: "aurelio", de: 543 / 30, ate: 560 / 30, acao: "bater", mao: "martelo", expr: "serio" },
  { ator: "aurelio", de: 861 / 30, ate: 924 / 30, acao: "mostrar", mao: "colher", expr: "orgulhoso" },
];

const picturePlan = [
  { frase: 0, palavra: "ergue", mostra: "CLOSE", porque: "é o gancho: a colher precisa parecer absurda contra o céu", sentimento: "orgulhoso, como se fosse uma ferramenta de precisão", gag: "" },
  { frase: 0, palavra: "colher", mostra: "CLOSE", porque: "o objeto do título; o viewer precisa reconhecer a colher", sentimento: "deadpan", gag: "a colher brilha como chave inglesa" },
  { frase: 1, palavra: "doze", mostra: "IN SCENE", porque: "o número só funciona se o trator estiver no quadro", sentimento: "deboche", gag: "" },
  { frase: 1, palavra: "talher", mostra: "CLOSE", porque: "é a piada: talher x trator", sentimento: "rindo da cara dele", gag: "" },
  { frase: 2, palavra: "pneus", mostra: "CLOSE", porque: "a consequência física da história", sentimento: "preocupação", gag: "milho até o eixo" },
  { frase: 3, palavra: "tablet", mostra: "CLOSE", porque: "é a solução que ela acredita ter", sentimento: "confiante", gag: "" },
  { frase: 4, palavra: "limpa", mostra: "CLOSE", porque: "primeira tentativa real de conserto", sentimento: "concentração", gag: "" },
  { frase: 4, palavra: "parafuso", mostra: "CLOSE", porque: "o alvo da martelada", sentimento: "esforço", gag: "" },
  { frase: 5, palavra: "diesel", mostra: "CLOSE", porque: "o combustível é a virada", sentimento: "esperança", gag: "" },
  { frase: 5, palavra: "chave", mostra: "CLOSE", porque: "o gesto que prende a colher", sentimento: "tensão", gag: "" },
  { frase: 6, palavra: "fumaça", mostra: "CLOSE", porque: "o trator finalmente reage", sentimento: "susto", gag: "fumaça em forma de interrogação" },
  { frase: 7, palavra: "solenoide", mostra: "CLOSE", porque: "a explicação técnica precisa ser vista", sentimento: "orgulho", gag: "a colher como clipe" },
];

const camera_idea = {
  name: "O olhar do mecânico",
  why: "A câmera começa na colher, desce para o trator e passa a trabalhar ao lado das mãos; no fim volta para a colher, agora presa no motor.",
  signature: "O último plano repete o enquadramento do primeiro, mas com o trator ligado ao fundo.",
};

const direcao = { camera_idea, planos, batidas, picturePlan };

(async () => {
  fs.writeFileSync(DIR_FILE, JSON.stringify(direcao, null, 2));
  const res = await fetch(`${BASE}/api/projects/${SLUG}?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`projeto não encontrado: ${res.status}`);
  const { project } = await res.json();
  const storyboard = { ...project.storyboard, elenco: sb.elenco, elementos: sb.elementos, direcao };
  const patch = await fetch(`${BASE}/api/projects/${SLUG}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storyboard }),
  });
  if (!patch.ok) throw new Error(`patch falhou: ${patch.status} ${await patch.text()}`);
  const out = await patch.json();
  fs.writeFileSync(OUT_FILE, JSON.stringify(out.project.storyboard, null, 2));
  console.log(`direção salva: ${DIR_FILE}`);
  console.log(`storyboard com direção: ${OUT_FILE}`);
  planos.forEach((p) => console.log(`${p.id} f${p.frase} ${p.de}-${p.ate} ${p.enquadramento}/${p.movimento} ${p.foco} ${p.acao || ""} ${JSON.stringify(p.objetos || {})}`));
})().catch((e) => { console.error("FALHOU:", e.message); process.exit(1); });
