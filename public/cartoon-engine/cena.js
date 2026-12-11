// Intérprete do storyboard: transforma videos/<v>/storyboard.json + tempos.json em funções puras do quadro.
// Exporta a mesma interface que o story.js da skill (SHOTS, TOTAL, shotAt, camAt, dofAt, lightFor, actorsAt, fxAt, worldAt)
// mais CENARIO, ELEMENTOS e overlayAt (textos na tela e legenda).
import { M as E, clamp, lerp, lerp3, ramp, idle, blinkAt, walk, q } from './motion.js';

const PARAM = new URLSearchParams(location.search);
const V = PARAM.get('v') || 'teste';
const sem = () => '?t=' + Date.now();
const carregar = async (arq) => { const r = await fetch(`../videos/${V}/${arq}${sem()}`); if (!r.ok) throw new Error(`não achei videos/${V}/${arq}`); return r.json(); };
export const SB = window.STORYBOARD || await carregar('storyboard.json');
const TM = window.TEMPOS || await carregar('tempos.json').catch(() => null);

export const FPS = 30;
const FR = TM ? TM.frases : (SB.planos || []).map((p, i) => ({ texto: p.fala || '', s: i * 3, e: i * 3 + 2.6, palavras: [] }));
export const TOTAL = TM ? TM.quadros : Math.round((FR.length * 3 + 0.5) * FPS);
export const CENARIO = SB.cenario || 'cidade';
// ---------- lugares da história (até 3): cada um é um cenário pronto ou um lugar montado a partir da descrição ----------
const INTERIORES_PRONTOS = ['casa', 'escritorio', 'laboratorio', 'escola', 'hospital', 'cozinha', 'salao', 'academia', 'oficina', 'tribunal'];
export const LUGARES = (Array.isArray(SB.lugares) && SB.lugares.length ? SB.lugares : [{ id: 'principal', cenario: CENARIO }]).slice(0, 3)
  .map((l, i) => ({ ...l, id: l.id || 'l' + i, cenario: l.cenario || (l.objetos || l.chao || l.tipo ? 'livre' : CENARIO) }));
export const interiorDe = (i) => { const l = LUGARES[i] || LUGARES[0]; return l.cenario === 'livre' ? l.tipo === 'interior' : INTERIORES_PRONTOS.includes(l.cenario); };
export const indiceLugar = (id) => Math.max(0, LUGARES.findIndex((l) => l.id === id));
const HEAD_Y = 1.72;        // altura dos olhos de um adulto (card de 2,25 m)
const CHEST_Y = 1.25;

// ---------- elenco: posições no palco (escalonadas em profundidade, regra do quadro vertical) ----------
const SLOTS = [[0, 0], [-1.3, -0.5], [1.3, 0.35], [-2.5, -1.0], [2.5, 0.75], [-3.6, 0.3], [3.6, -0.6]];
const ELENCO = (SB.elenco || []).map((a, i) => {
  const lugar = { esquerda: [-1.4, 0], direita: [1.4, 0], centro: [0, 0], fundo: [0.4, -2.2] }[a.lugar] || a.pos || SLOTS[i % SLOTS.length];
  const crianca = a.ficha?.corpo === 'crianca';
  return { ...a, i, seed: 3 + i * 7, x: lugar[0], z: lugar[1], s: a.escala || (crianca ? 0.74 : 1) };
});
const ATOR = Object.fromEntries(ELENCO.map((a) => [a.id, a]));

// ---------- elementos 3D do cenário ----------
const ONDE = { fundo: [0, 0, -9], esquerda: [-5, 0, -4], direita: [5, 0, -4], longe: [0, 0, -35], mar: [8, 0, -28], centro: [0, 0, -2.5],
  'fundo-esquerda': [-6, 0, -12], 'fundo-direita': [7, 0, -12], perto: [2.2, 0, 1.2], ceu: [0, 30, -60] };
export const ELEMENTOS = (SB.elementos || []).map((e, i) => {
  const p = Array.isArray(e.onde) ? [e.onde[0], 0, e.onde[1]] : (ONDE[e.onde] || ONDE.fundo);
  return { ...e, id: e.id || e.tipo + i, pos: [...p], giro: e.giro ?? (p[0] < 0 ? 0.4 : p[0] > 0 ? -0.4 : 0), local: indiceLugar(e.lugar) };
});
const ELEM = Object.fromEntries(ELEMENTOS.map((e) => [e.id, e]));
const ALTURA = { fenomeno: 12, vaso: 2.2, sino: 2.8, palacio: 10.4, castelo: 9.7, muralha: 5.2, carroca: 1.6, canhao: 1.4, trem: 3.7, espelho: 2.2, cofre: 1.4, farol: 14, navio: 8, carro: 1.8, arvore: 5, palmeira: 5.5, casa: 5.4, predio: 16, pedra: 1.8, fogueira: 1, mesa: 0.9, computador: 1.4, foguete: 8.4, placa: 2.5, quadro: 2.8, bau: 1, ponte: 3, estatua: 4.3, montanha: 20 };

// ---------- tempo: planos presos às frases e palavras ----------
const quadroDaPalavra = (fi, palavra) => {
  const F = FR[fi]; if (!F) return null;
  if (palavra === undefined || palavra === null || palavra === '') return null;
  const lista = F.palavras || [];
  if (typeof palavra === 'number') return lista[palavra] ? Math.round(lista[palavra].s * FPS) : null;
  const alvo = String(palavra).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const w = lista.find((x) => x.w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '').startsWith(alvo));
  return w ? Math.round(w.s * FPS) : null;
};
const BASE_PLANOS = (SB.direcao && Array.isArray(SB.direcao.planos) && SB.direcao.planos.length)
  ? SB.direcao.planos
  : (SB.planos || []);
const PLANOS = BASE_PLANOS.map((p, i) => ({ ...p, frase: p.frase ?? i, i, local: indiceLugar(p.lugar) }));
// fenômeno (tsunami, tornado, chuva de qualquer coisa…) aparece nos planos das frases que falam dele
for (const e of ELEMENTOS) if (e.tipo === 'fenomeno' && Array.isArray(e.frases)) e.planos = PLANOS.filter((p) => e.frases.includes(p.frase)).map((p) => p.i);
PLANOS.forEach((p, i) => {
  const F = FR[p.frase] || FR[FR.length - 1];
  const ini = quadroDaPalavra(p.frase, p.palavra);
  // direção nova: de/ate em quadros (estações presas à palavra); antigo: pela frase
  p.a = p.de != null ? Math.max(0, Math.round(Number(p.de))) : (i === 0 ? 0 : Math.max(0, (ini ?? Math.round(F.s * FPS)) - 3));
});
PLANOS.forEach((p, i) => {
  p.b = p.ate != null
    ? Math.min(TOTAL - 1, Math.round(Number(p.ate)) - 1)
    : (i < PLANOS.length - 1 ? PLANOS[i + 1].a - 1 : TOTAL - 1);
  p.id = 'p' + i;
});
export const SHOTS = PLANOS;

// ---------- atividades: cada frase mostra literalmente o que diz ----------
// prop = objeto 3D junto do ator; dx/dz = posição relativa; mao = objeto na mão; L/R = pose animada (ciclo em s); fx = efeito
export const ATIVIDADES = {
  tocar_piano: { prop: 'piano', dz: 0.7, L: 'piano', R: 'piano', sentado: true, fx: 'notas', expr: 'smile_closed', ciclo: 1.1 },
  usar_computador: { prop: 'mesa_pc', dz: 0.72, L: 'digitar', R: 'digitar', sentado: true, expr: 'think', ciclo: 1 },
  hackear: { prop: 'mesa_hacker', dz: 0.72, L: 'digitar', R: 'digitar', sentado: true, expr: 'grin', ciclo: 0.7 },  // tela com código verde rolando
  boiar: { prop: 'agua', agua: true, deitado: true, expr: 'smile_closed', fx: 'splash' },  // deitado boiando na água
  nadar: { prop: 'agua', agua: true, deitado: true, expr: 'grin', fx: 'splash' },
  remar: { prop: 'canoa', sentado: true, alto: 0.02, mao: 'remo', R: 'pintar', L: 'hold', expr: 'stern', fx: 'splash', ciclo: 1 },
  pedalar: { prop: 'bicicleta', sentado: true, alto: 0.32, L: 'volante', R: 'volante', expr: 'grin', ciclo: 0.6 },
  assistir_tv: { prop: 'sofa_tv', dz: -0.12, mao: 'controle', R: 'point', sentado: true, expr: 'smile' },
  discursar: { prop: 'palanque', dz: 0.45, R: 'point', boca: true, expr: 'stern', ciclo: 1.5 },
  lavar_louca: { prop: 'pia', dz: 0.55, mao: 'prato', R: 'mexer', expr: 'neutral', ciclo: 1.2 },
  bater_vitamina: { prop: 'liquidificador', dz: 0.55, R: 'show', expr: 'grin' },
  correr_esteira: { prop: 'esteira_atv', acao: 'correr', alto: 0.18, expr: 'pained', fx: 'suor' },
  varrer: { mao: 'vassoura', R: 'mexer', L: 'hold', expr: 'smile_closed', fx: 'poeira', ciclo: 0.9 },
  jogar_videogame: { prop: 'sofa', dz: -0.12, mao: 'controle', L: 'digitar', R: 'digitar', sentado: true, expr: 'grin', ciclo: 0.8 },
  tocar_violao: { mao: 'violao', L: 'violao', R: 'violao', fx: 'notas', expr: 'smile_closed', ciclo: 0.9 },
  cantar: { prop: 'palco', dz: 0.25, mao: 'microfone', R: 'telefone', boca: true, fx: 'notas', expr: 'smile_closed', alto: 0.3 },
  falar_celular: { mao: 'celular', R: 'telefone', boca: true, expr: 'neutral' },
  usar_celular: { mao: 'celular', R: 'hold', expr: 'smile', ciclo: 2 },
  ler: { mao: 'livro', L: 'hold', R: 'hold', expr: 'think' },
  estudar: { prop: 'mesa', dz: 0.62, mao: 'livro', L: 'hold', R: 'hold', sentado: true, expr: 'think' },
  escrever: { prop: 'mesa', dz: 0.62, mao: 'caneta', R: 'escrever', sentado: true, expr: 'think', ciclo: 1 },
  cozinhar: { prop: 'fogao', dz: 0.55, mao: 'colher', R: 'mexer', fx: 'fumaca', expr: 'smile_closed', ciclo: 1.2 },
  comer: { mao: 'comida', R: 'comer', expr: 'grin', ciclo: 1.4 },
  beber: { mao: 'xicara', R: 'comer', expr: 'smile_closed', ciclo: 2.2 },
  treinar: { mao: 'haltere', R: 'peso', L: 'hip', fx: 'suor', expr: 'pained', ciclo: 1.3 },
  correr: { acao: 'correr', fx: 'poeira' },
  dormir: { prop: 'cama', lado: 'cama', deitado: true, expr: 'snore', fx: 'zzz' },
  pintar: { prop: 'cavalete', dx: 0.95, dz: 0.3, giro: -0.45, mao: 'pincel', R: 'pintar', expr: 'think', ciclo: 1.1 },
  construir: { prop: 'mesa', dz: 0.62, mao: 'martelo', R: 'martelo', fx: 'estrelas', expr: 'stern', ciclo: 0.7 },
  dirigir: { prop: 'carro', lado: 'carro', dz: 0.0, L: 'volante', R: 'volante', expr: 'smile', alto: 0.25, sentado: true, ciclo: 2 },
  ensinar: { prop: 'quadro', dx: -1.55, dz: -0.35, giro: 0.35, R: 'ensinar', boca: true, expr: 'smile', ciclo: 1.5 },
  experimento: { prop: 'bancada', dz: 0.6, mao: 'frasco', R: 'show', fx: 'fumaca', expr: 'shock' },
  vender: { prop: 'balcao', dz: 0.55, mao: 'dinheiro', R: 'show', expr: 'grin' },
  ficar_rico: { mao: 'dinheiro', L: 'up', R: 'up', fx: 'dinheiro', expr: 'relief_open' },
  observar_ceu: { prop: 'telescopio', dx: 1.0, dz: -0.15, R: 'olhar', L: 'hang', expr: 'shock' },
  plantar: { prop: 'horta', dz: 0.65, mao: 'regador', R: 'regar', expr: 'smile_closed' },
  pescar: { mao: 'vara', R: 'hold', expr: 'think' },
  ganhar_premio: { mao: 'trofeu', L: 'up', R: 'up', fx: 'confete', expr: 'relief_open' },
  apaixonar: { mao: 'flor', R: 'hold', fx: 'coracoes', expr: 'smile_closed' },
  fotografar: { mao: 'camera', R: 'hold', L: 'hold', expr: 'smile' },
  ter_ideia: { R: 'up', L: 'hang', fx: 'lampada', expr: 'shock' },
  arremessar: { mao: 'papel', R: 'martelo', expr: 'stern', ciclo: 0.9 },
  falar: { boca: true, R: 'point' },
};
const atvDe = (S) => { const a = S.atividade; if (!a) return null; const nome = typeof a === 'object' ? a.nome : a; const A = ATIVIDADES[nome]; if (!A) return null;
  const quem = (typeof a === 'object' && a.quem) || (ATOR[S.foco] ? S.foco : (S.quem || [])[0]) || ELENCO[0]?.id; return ATOR[quem] ? { ...A, nome, quem } : null; };
const A_agua = (S) => { const A = atvDe(S); return !!(A && A.agua); };
// elementos derivados: um objeto por (ator, tipo), visível só nos planos em que a atividade acontece
PLANOS.forEach((S) => {
  const A = atvDe(S); if (!A || !A.prop) return;
  const a = ATOR[A.quem], id = `atv-${A.quem}-${A.prop}-${S.local || 0}`;
  let e = ELEMENTOS.find((x) => x.id === id);
  if (!e) {
    let pos = [a.x + (A.dx || 0), 0, a.z + (A.dz || 0)];
    if (A.lado === 'cama') pos = [a.x + 0.35, 0, a.z - 0.2];
    e = { id, tipo: A.prop, pos, giro: A.giro || 0, planos: [], atividade: true, local: S.local || 0, texto: A.prop === 'quadro' ? (S.textoQuadro || '') : undefined };
    ELEMENTOS.push(e); ELEM[id] = e;
  }
  e.planos.push(S.i); S.atvElemento = id;
  // sentado sem assento próprio (piano, computador, mesa): ganha banco ou cadeira embaixo do quadril, nunca senta no ar
  if (A.sentado && !['sofa', 'carro', 'canoa', 'bicicleta', 'sofa_tv'].includes(A.prop)) {
    const tipo = A.prop === 'piano' ? 'banco' : 'cadeira', sid = `atv-${A.quem}-${tipo}-${S.local || 0}`;
    let b = ELEMENTOS.find((x) => x.id === sid);
    if (!b) { b = { id: sid, tipo, pos: [a.x, 0, a.z - 0.1], giro: 0, planos: [], atividade: true, local: S.local || 0 }; ELEMENTOS.push(b); ELEM[sid] = b; }
    b.planos.push(S.i);
  }
});
export const shotAt = (f) => PLANOS.find((s) => f >= s.a && f <= s.b) || PLANOS[PLANOS.length - 1];
/** quadro de início de uma ação: na palavra indicada (2 quadros antes) ou no começo do plano */
const inicio = (S, palavra, atraso = 4) => { const k = quadroDaPalavra(S.frase, palavra); return k !== null ? k - 2 : S.a + atraso; };

// ---------- luz ----------
export const LIGHTS = {
  dia: { lp: [0.22, 1.08], la: 0.42, lcol: '#fff0d6', bthr: 0.94, bloom: 0.9, glow: 1.9, cardTop: '#fffaf2', cardBot: '#d6cabb', rimCol: '#fff1d2', rimAmt: 0.5, rimDir: [-0.55, 0.85], az: 120, el: 48, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 60, fogFar: 700,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 14 },
  dourado: { lp: [0.18, 0.95], la: 0.55, lcol: '#ffcf8f', bthr: 0.90, bloom: 1.05, glow: 2.1, cardTop: '#fff0d8', cardBot: '#d2ad86', rimCol: '#ffd59a', rimAmt: 0.62, rimDir: [-0.7, 0.7], az: 60, el: 11, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 50, fogFar: 600,
    skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e', glint: '#ffe2a8', vig: 0.26, shadowExt: 14 },
  noite: { lp: [0.7, 0.9], la: 0.6, lcol: '#ffc98a', bthr: 0.82, bloom: 1.15, glow: 2.3, cardTop: '#dfe6ff', cardBot: '#7a86b8', rimCol: '#ffd8a0', rimAmt: 0.65, rimDir: [0.6, 0.8], az: 110, el: 38, sky: '#4a5a9a', ground: '#2a2a40', hemi: 0.75, sun: '#a9bfff', sunI: 1.1, fog: '#1f2a4a', fogNear: 30, fogFar: 380,
    skyTop: '#0b1430', skyHor: '#2a3a6e', sunDisc: '#e8eeff', sunSize: 0.0016, sat: 0.95, gain: '#dfe6ff', lift: '#05070f', waterDeep: '#0f1f3a', waterShal: '#2a4470', glint: '#cfe0ff', vig: 0.34, shadowExt: 14, noite: true },
  interior: { lp: [0.25, 1.0], la: 0.48, lcol: '#ffe2b8', bthr: 0.92, bloom: 0.95, glow: 2.0, cardTop: '#fff6ea', cardBot: '#d2c2ae', rimCol: '#ffe6c2', rimAmt: 0.55, rimDir: [-0.6, 0.8], az: 95, el: 52, sky: '#fff4e2', ground: '#8a7a68', hemi: 1.2, sun: '#fff0d8', sunI: 1.9, fog: '#e8dccb', fogNear: 40, fogFar: 300,
    skyTop: '#bcd4ee', skyHor: '#dceaf8', sat: 1.08, vig: 0.24, shadowExt: 10 },
  tempestade: { lp: [0.5, 1.1], la: 0.25, lcol: '#cfd8ff', bthr: 0.97, bloom: 0.7, glow: 1.4, cardTop: '#e6eaf2', cardBot: '#8a90a2', rimCol: '#dfe6ff', rimAmt: 0.4, rimDir: [-0.5, 0.85], az: 100, el: 40, sky: '#5a6070', ground: '#3a3a44', hemi: 0.85, sun: '#c8d0e0', sunI: 0.9, fog: '#4a5060', fogNear: 25, fogFar: 260,
    skyTop: '#22262f', skyHor: '#5a6272', sat: 0.8, gain: '#e4e8f0', waterDeep: '#1d2b38', waterShal: '#3d5262', glint: '#b8c4d0', vig: 0.36, shadowExt: 14, noite: true },
  tarde: { lp: [0.2, 1.0], la: 0.5, lcol: '#ffd9a8', bthr: 0.92, bloom: 1.0, glow: 2.0, cardTop: '#fff3e2', cardBot: '#d6b896', rimCol: '#ffe0b0', rimAmt: 0.58, rimDir: [-0.65, 0.75], az: 80, el: 24, sky: '#b4b8d8', ground: '#7a6450', hemi: 1.05, sun: '#ffd9a0', sunI: 2.6, fog: '#f2cfae', fogNear: 55, fogFar: 650,
    skyTop: '#5a8ad0', skyHor: '#f6d2a8', sat: 1.1, gain: '#fff6ea', waterDeep: '#33628a', waterShal: '#8ab4c4', glint: '#fff0d0', vig: 0.22, shadowExt: 14 },
  neon: { lp: [0.5, 0.92], la: 0.62, lcol: '#6af5ff', bthr: 0.80, bloom: 1.18, glow: 2.35, cardTop: '#eaf4ff', cardBot: '#7c84bd', rimCol: '#39ff6a', rimAmt: 0.68, rimDir: [0.65, 0.75], az: 115, el: 40, sky: '#3c4c8f', ground: '#1f2238', hemi: 0.95, sun: '#9ad0ff', sunI: 1.45, fog: '#171d34', fogNear: 28, fogFar: 320,
    skyTop: '#080d22', skyHor: '#1e2c5e', sunDisc: '#98e2ff', sunSize: 0.0014, sat: 1.18, gain: '#e8f1ff', lift: '#060814', waterDeep: '#0d1b36', waterShal: '#245885', glint: '#7ef9ff', vig: 0.34, shadowExt: 12, noite: true },
  quente: { lp: [0.22, 1.02], la: 0.54, lcol: '#ffdca8', bthr: 0.86, bloom: 1.04, glow: 2.05, cardTop: '#fff8ec', cardBot: '#d9bfa0', rimCol: '#ffdfad', rimAmt: 0.6, rimDir: [-0.6, 0.8], az: 215, el: 34, sky: '#fff2dc', ground: '#b89a78', hemi: 1.32, sun: '#ffe8c4', sunI: 2.75, fog: '#f2e4cf', fogNear: 35, fogFar: 420,
    skyTop: '#3e84de', skyHor: '#d6e9fb', sat: 1.16, gain: '#fffaf2', lift: '#0f0b08', waterDeep: '#2b6b8e', waterShal: '#62b2c8', glint: '#fff8ea', vig: 0.26, shadowExt: 13 },
};
export const lightFor = (S, f) => {
  const est = SB.estiloVisual || 'cinema';
  const luzPadrao = interiorDe(S.local || 0) ? (est === 'neon' ? 'neon' : 'interior') : (est === 'neon' ? 'noite' : est === 'quente' ? 'quente' : 'dia');
  const L = { ...(LIGHTS[S.luz] || (interiorDe(S.local || 0) ? null : LIGHTS[SB.luz]) || LIGHTS[luzPadrao]) };
  if (est === 'contraste') { L.sat = (L.sat || 1.1) * 1.08; L.vig = Math.max(L.vig || 0.24, 0.32); L.rimAmt = Math.max(L.rimAmt || 0.55, 0.68); }
  if (S.luz === 'tempestade' || SB.luz === 'tempestade') { const k = (f * 7919) % 97; if (k < 2) { L.gain = '#ffffff'; L.hemi = 2.4; } }
  return L;
};

// ---------- deslocamento do ator no plano (a câmera acompanha) ----------
const acaoDe = (S, id) => { const a = (S.acoes && S.acoes[id]) || (S.foco === id && S.acao) || null; return typeof a === 'object' && a ? a.acao : a; };
const posAtor = (a, S, f) => {
  const ac = acaoDe(S, a.id); let x = a.x, chao = 0;
  if (ac === 'andar' || ac === 'correr') { const w_ = walk(f, S.a, 1.1 * (ac === 'correr' ? 2.4 : 1), 0.7); x = a.x - 3 + Math.min(w_.dist, 3); }
  if (ac === 'entrar') x = lerp(a.x - 4.5, a.x, E.easeOut(clamp((f - S.a) / 30)));
  if (ac === 'sair') x = lerp(a.x, a.x + 5, E.easeIn(clamp((f - S.a - 6) / 36)));
  if (ac === 'cair' || ac === 'desmaiar') chao = E.smooth(clamp((f - S.a - 4) / 16));
  return { x, chao };
};

// ---------- câmera ----------
const alvoDe = (S, f) => {
  const foco = S.foco;
  const nq = (S.quem || ELENCO.map((a) => a.id)).filter((id) => ATOR[id]).length;
  if (foco && ATOR[foco] && !(['dois', 'aberto'].includes(S.enquadramento) && nq > 2)) { const a = ATOR[foco], pa = posAtor(a, S, f ?? S.a); return { tipo: 'ator', a, chao: pa.chao, p: [lerp(a.x, pa.x, 0.85), HEAD_Y * a.s, a.z] }; }
  if (foco && ELEM[foco]) { const e = ELEM[foco]; const h = e.tipo === 'modelo' ? Math.max(2, e.altura || 4) : e.tipo === 'fenomeno' ? ({ pequeno: 6, medio: 11, gigante: 20 }[e.fen?.tamanho] || 11) : (ALTURA[e.tipo] || 3) * (e.escala || 1); return { tipo: 'elem', e, p: [e.pos[0], h * 0.55, e.pos[2]], h }; }
  const quem = (S.quem || ELENCO.map((a) => a.id)).map((id) => ATOR[id]).filter(Boolean);
  if (quem.length) { const x = quem.reduce((s, a) => s + a.x, 0) / quem.length, z = quem.reduce((s, a) => s + a.z, 0) / quem.length; return { tipo: 'grupo', p: [x, CHEST_Y, z], n: quem.length, larg: Math.max(...quem.map((a) => a.x)) - Math.min(...quem.map((a) => a.x)) }; }
  return { tipo: 'nada', p: [0, CHEST_Y, -2] };
};
const ANG = [0, 16, -14, 22, -20, 8, -8];
const ENQ = {
  close: { d: 2.9, fov: 32, dy: 0.02, look: 'head', cinf: 12 },
  medio: { d: 3.7, fov: 36, dy: 0.05, look: 'chest', cinf: 9 },
  dois: { d: 5.0, fov: 38, dy: 0.1, look: 'chest', cinf: 7 },
  aberto: { d: 9, fov: 40, dy: 1.2, look: 'low', cinf: 3 },
  panorama: { d: 18, fov: 42, dy: 5.5, look: 'low', cinf: 0 },
  detalhe: { d: 1.35, fov: 30, dy: 0.15, look: 'hand', cinf: 14 },
  macro: { d: 2, fov: 30, dy: -0.35, look: 'head', cinf: 16 },
  cima: { d: 5.5, fov: 40, dy: 5.2, look: 'low', cinf: 0 },
  baixo: { d: 3.2, fov: 40, dy: -1.1, look: 'head', cinf: 6 },
};
const MOV_PADRAO = ['aproximar', 'lateral', 'orbitar', 'afastar', 'aproximar', 'subir'];
/** câmera no fim e no começo de cada plano (sem transição) */
const camPlano = (S, f) => {
  const enq = ENQ[S.enquadramento] || ENQ[S.i === 0 ? 'close' : 'medio'];
  const T = alvoDe(S, f);
  let d = enq.d, look = [...T.p];
  const A_ = atvDe(S), comAtv = A_ && T.tipo === 'ator' && T.a.id === A_.quem && S.enquadramento !== 'close'; let camAtv = null;
  if (comAtv) {
    const e = S.atvElemento && ELEM[S.atvElemento];
    if (e) { const C = CAM_PROP[e.tipo] || CAM_PROP.padrao; look = [(T.a.x + e.pos[0]) / 2 + (C.lx || 0), C.ly, (T.a.z + e.pos[2]) / 2]; d = C.d; camAtv = C; }
    else { look = [T.a.x + 0.15, 1.3, T.a.z]; d = Math.max(d, 3.2); }
    if (S.enquadramento === 'detalhe') { d = 1.9; look[1] = A_.sentado ? 1.05 : 1.25; }
  }
  if (T.tipo === 'elem') { // enquadrar o elemento inteiro: distância pela altura e pelo campo de visão
    const caber = { close: 1.3, detalhe: 0.7, macro: 0.55, medio: 1.8, dois: 2.0, aberto: 2.6, panorama: 4.5, cima: 3, baixo: 1.6 }[S.enquadramento] || 2.2;
    d = Math.max(enq.d, T.h * caber / (2 * Math.tan(enq.fov * Math.PI / 360))); look = [...T.p]; }
  if (T.tipo === 'grupo' && T.n > 1) d = Math.max(d, (T.larg + 1.6) / (2 * Math.tan((enq.fov * 0.5625 / 2) * Math.PI / 180)));
  if (T.tipo === 'ator' && !comAtv) {
    const s = T.a.s;
    if (enq.look === 'head') look[1] = HEAD_Y * s - 0.18;
    else if (enq.look === 'chest') look[1] = CHEST_Y * s + 0.1;
    else if (enq.look === 'hand') look = [T.a.x + 0.35, 1.25 * s, T.a.z + 0.1];
    else look[1] = 1.1;
    if (T.chao) { look[1] = lerp(look[1], 0.45, T.chao); d = Math.max(d, lerp(d, 3.4, T.chao)); }
    if (S.enquadramento === 'dois') { const outro = ELENCO.filter((a) => a !== T.a).sort((a, b) => Math.abs(a.x - T.a.x) - Math.abs(b.x - T.a.x))[0]; if (outro) { look[0] = (T.a.x + outro.x) / 2; look[2] = (T.a.z + outro.z) / 2; d = Math.max(d, Math.abs(T.a.x - outro.x) + 3.2); } }
  } else if (enq.look === 'low' && T.tipo !== 'elem') look[1] = 1.1;
  const t = E.smooth(ramp(f, S.a, S.b + 1));
  const mov = S.movimento || (S.virada ? 'aproximar' : S.i === PLANOS.length - 1 ? 'afastar' : MOV_PADRAO[S.i % MOV_PADRAO.length]);
  let ang = (S.angulo ?? (camAtv ? camAtv.ang * (camAtv.fixo ? 1 : (S.i % 2 ? -1 : 1)) : ANG[S.i % ANG.length])) * Math.PI / 180, dd = d, dy = camAtv ? camAtv.dy : enq.dy, lat = 0, roll = 0;
  switch (mov) {
    case 'aproximar': dd = d * lerp(1.14, 0.9, t); break;
    case 'afastar': dd = d * lerp(0.88, 1.18, t); dy += t * 0.4; break;
    case 'orbitar': ang += lerp(-0.2, 0.2, t); break;
    case 'lateral': lat = lerp(-0.45, 0.45, t) * Math.max(1, d / 4); break;
    case 'subir': dy += lerp(-0.3, 1.2, t) * Math.max(1, d / 5); break;
    case 'descer': dy += lerp(1.0, -0.2, t) * Math.max(1, d / 5); break;
    default: dd = d * lerp(1.02, 0.98, t);
  }
  if (T.chao) { // corpo deitado: mira o meio do corpo, para o lado em que caiu
    const lado = acaoDe(S, T.a.id) === 'desmaiar' ? -1 : 1, k = 0.95 * T.a.s * T.chao * lado;
    look[0] += Math.cos(ang) * k; look[2] -= Math.sin(ang) * k; }
  if (S.virada) { const tv = E.easeOut(ramp(f, S.a, S.a + 24)); dd = d * lerp(1.25, 0.82, tv); roll = lerp(0, 4.5, tv); }
  const pos = [look[0] + Math.sin(ang) * dd + Math.cos(ang) * lat, look[1] + dy, look[2] + Math.cos(ang) * dd - Math.sin(ang) * lat];
  if (pos[1] < 0.35) pos[1] = 0.35;
  return { pos, look, fov: camAtv ? camAtv.fov : enq.fov, roll: roll + (S.inclinar || 0), cinf: camAtv ? 5 : enq.cinf };
};
// câmera de cada objeto de atividade (quadro vertical é estreito: objetos largos pedem câmera em diagonal e mais longe)
const CAM_PROP = {
  padrao: { d: 4.6, ang: 26, dy: 0.45, fov: 40, ly: 1.15 },
  piano: { d: 4.3, ang: 28, dy: 0.35, fov: 40, ly: 1.15 }, mesa_pc: { d: 4.4, ang: 26, dy: 0.5, fov: 40, ly: 1.1, fixo: true }, mesa: { d: 4.3, ang: 24, dy: 0.5, fov: 40, ly: 1.1 },
  fogao: { d: 4.4, ang: 26, dy: 0.5, fov: 40, ly: 1.2 }, bancada: { d: 4.6, ang: 26, dy: 0.5, fov: 40, ly: 1.2 }, balcao: { d: 4.6, ang: 26, dy: 0.5, fov: 40, ly: 1.2 },
  cama: { d: 5.0, ang: 18, dy: 1.6, fov: 40, ly: 0.75, lx: 0.3 }, sofa: { d: 4.6, ang: 18, dy: 0.4, fov: 40, ly: 1.0 }, cavalete: { d: 4.4, ang: 14, dy: 0.3, fov: 40, ly: 1.35 },
  carro: { d: 6.2, ang: 22, dy: 0.7, fov: 40, ly: 1.2 }, quadro: { d: 5.2, ang: 14, dy: 0.3, fov: 40, ly: 1.5 }, telescopio: { d: 4.2, ang: 16, dy: 0.3, fov: 40, ly: 1.4 },
  horta: { d: 4.4, ang: 22, dy: 0.8, fov: 40, ly: 0.9 }, palco: { d: 4.6, ang: 12, dy: 0.2, fov: 40, ly: 1.5 },
};
const TRANS = 10; // quadros de deslize entre planos (câmera contínua, sem corte seco)
export const camAt = (f) => {
  const S = shotAt(f);
  let c = camPlano(S, f);
  const prev = PLANOS[S.i - 1];
  if (prev && !S.corte && f < S.a + TRANS) {
    const p = camPlano(prev, prev.b), t = E.smooth((f - S.a) / TRANS);
    c = { pos: lerp3(p.pos, c.pos, t), look: lerp3(p.look, c.look, t), fov: lerp(p.fov, c.fov, t), roll: lerp(p.roll, c.roll, t), cinf: lerp(p.cinf, c.cinf, t) };
  }
  // tremor de impacto (7 quadros) e flash
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 5) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 5); c.look = [c.look[0], c.look[1] + s * 2, c.look[2] + s]; c.roll = (c.roll || 0) + s * 8; } }
  c.flash = 0;
  for (const fl of FLASHES) { const d = f - fl.f; if (d >= 0 && d < fl.n) c.flash = Math.max(c.flash, fl.a * (1 - d / fl.n)); }
  c.shadowAt = c.look;
  return c;
};
const KICKS = [], FLASHES = [];
PLANOS.forEach((S) => {
  const efs = [].concat(S.efeito || [], S.efeitos || []);
  if (efs.includes('explosao') || S.virada) KICKS.push({ f: inicio(S, S.palavraEfeito, 2), a: efs.includes('explosao') ? 0.035 : 0.018 });
  else if (efs.includes('tremor')) KICKS.push({ f: inicio(S, S.palavraEfeito, 2), a: 0.015 });
  if (efs.includes('flash') || S.corte || S.saltoTempo) FLASHES.push({ f: S.a, n: 6, a: 0.85 });
  for (const ev of S.eventos || []) if (['explodir', 'cair', 'desabar'].includes(ev.acao)) KICKS.push({ f: inicio(S, ev.palavra, 2) + 8, a: 0.02 });
});

// ---------- lente ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const c = camAt(f); return { focus: dist(c.pos, c.look), cinf: c.cinf ?? 0, near: 1 }; };

// ---------- mundo: estado dos elementos ----------
export const worldAt = (f) => {
  const W = { elementos: {} };
  const S0 = shotAt(f);
  for (const e of ELEMENTOS) if (e.planos) {
    const dentro = e.planos.includes(S0.i), antes = e.planos.includes(S0.i - 1);
    W.elementos[e.id] = { visivel: dentro, entrada: dentro && !antes ? (f - S0.a) / 9 : 1, prog: clamp((f - S0.a) / Math.max(1, S0.b - S0.a)) };
  }
  for (const S of PLANOS) for (const ev of S.eventos || []) {
    const id = ev.elemento && (ELEM[ev.elemento] ? ev.elemento : ELEMENTOS.find((e) => e.tipo === ev.elemento)?.id); if (!id) continue;
    const f0 = inicio(S, ev.palavra, 4), dur = Math.round((ev.duracao || (ev.acao === 'afundar' ? 2.2 : ev.acao === 'subir' ? 2.5 : ev.acao === 'desabar' ? 1.4 : ev.acao === 'balancar' ? 3 : 1)) * FPS);
    const st = (W.elementos[id] ||= {});
    const t = clamp((f - f0) / dur);
    switch (ev.acao) {
      case 'apagar': if (f >= f0) st.luz = 0; else if (st.luz === undefined) st.luz = 1; break;
      case 'acender': if (f >= f0) st.luz = 1; else if (st.luz === undefined) st.luz = 0; break;
      case 'aparecer': st.aparecer = f >= f0 ? t : 0; break;
      default: if (f >= f0) st[ev.acao] = t; else if (st[ev.acao] === undefined) st[ev.acao] = 0;
    }
  }
  return W;
};

// ---------- atores ----------
const EXPR = { neutro: 'neutral', serio: 'stern', sério: 'stern', sorrindo: 'smile_closed', feliz: 'grin', rindo: 'laugh', bravo: 'angry', raiva: 'angry',
  triste: 'sad', chorando: 'sad', assustado: 'scared', medo: 'scared', surpreso: 'shock', chocado: 'shock', pensativo: 'think', orgulhoso: 'proud',
  nervoso: 'nervous', debochado: 'smile', confiante: 'smile', teimoso: 'stubborn', desconfiado: 'squint', dormindo: 'snore', aliviado: 'relief',
  tonto: 'dazed', dor: 'pained', assobiando: 'whistle', animado: 'relief_open' };
const exprDe = (x) => EXPR[x] || x || 'neutral';
/** pose de uma ação no quadro f (t0 = início da ação) */
const ACOES = {
  parado: () => ({}),
  falar: (k) => ({ R: 'point', headTilt: 2.5 * Math.sin(k * 0.45), boca: true }),
  apontar: (k) => ({ R: k >= 0 ? 'point' : 'hang', expr: 'stern', dy: k >= 0 && k < 6 ? 0.02 * Math.sin(k / 6 * Math.PI) : 0 }),
  acenar: (k) => ({ R: 'wave', wv: k * 0.5, expr: 'grin' }),
  comemorar: (k) => ({ L: 'up', R: 'up', expr: 'relief_open', dy: 0.16 * Math.abs(Math.sin(k * 0.32)) }),
  pular: (k) => { const t = k / 18; return { L: t > 0.2 && t < 0.9 ? 'up' : 'hang', R: t > 0.2 && t < 0.9 ? 'up' : 'hang', expr: 'grin', dy: t < 0 ? 0 : t < 0.2 ? -0.05 * Math.sin(t / 0.2 * Math.PI) : t < 1 ? 0.55 * Math.sin((t - 0.2) / 0.8 * Math.PI) : 0 }; },
  rir: (k) => ({ L: 'belly', R: 'belly', expr: 'laugh', tilt: 4 * Math.sin(k * 0.55), dy: 0.03 * Math.abs(Math.sin(k * 0.55)) }),
  debochar: (k) => ({ L: 'point', R: 'belly', expr: 'laugh', tilt: -3 + 3 * Math.sin(k * 0.5), dy: 0.02 * Math.abs(Math.sin(k * 0.5)), boca: true }),
  louco: (k) => ({ R: 'temple', swirl: (k * 0.35) % 6.283, expr: 'grin' }),
  chorar: (k) => ({ R: 'face', expr: 'sad', tears: (k * 0.04) % 1, dy: -0.01 * Math.abs(Math.sin(k * 0.3)) }),
  pensar: (k) => ({ R: 'chin', expr: 'think', headTilt: 4 + 2 * Math.sin(k * 0.08) }),
  cruzar_bracos: () => ({ L: 'cross', R: 'cross', expr: 'stubborn' }),
  bravo: (k) => ({ L: 'hip', R: 'point', expr: 'angry', headTilt: 3 * Math.sin(k * 0.5), boca: true }),
  assustar: (k) => ({ L: 'cheek', R: 'cheek', expr: 'scared', dy: k >= 0 && k < 8 ? 0.12 * Math.sin(k / 8 * Math.PI) : 0 }),
  surpreso: (k) => ({ L: 'up', R: 'up', expr: 'shock', dy: k >= 0 && k < 7 ? 0.1 * Math.sin(k / 7 * Math.PI) : 0 }),
  maos_cintura: () => ({ L: 'hip', R: 'hip', expr: 'proud' }),
  segurar: () => ({ R: 'hold' }),
  mostrar: (k) => ({ R: k >= 0 ? 'show' : 'hold', expr: 'proud', dy: k >= 0 && k < 6 ? 0.03 * Math.sin(k / 6 * Math.PI) : 0 }),
  erguer: (k) => ({ R: k >= 0 ? 'show' : 'hold', expr: 'proud', dy: k >= 0 && k < 8 ? 0.04 * Math.sin(k / 8 * Math.PI) : 0 }),
  limpar: (k) => ({ R: 'mexer', L: 'hold', expr: 'think', headTilt: 2 * Math.sin(k * 0.5), tilt: 2 * Math.sin(k * 0.4) }),
  bater: (k) => ({ R: 'martelo', L: 'hold', expr: 'stern', dy: 0.02 * Math.abs(Math.sin(k * 0.9)) }),
  despejar: (k) => ({ R: 'despejar', L: 'hold', expr: 'think', tilt: 3 * Math.sin(k * 0.25) }),
  girar: (k) => ({ R: 'volante', L: 'hold', expr: 'pained', tilt: 2 * Math.sin(k * 0.7) }),
  apertar: (k) => ({ R: 'martelo', L: 'hold', expr: 'pained', dy: 0.02 * Math.abs(Math.sin(k * 1.1)) }),
  dormir: (k) => ({ expr: 'snore', blink: 1, headTilt: 8 + 2 * Math.sin(k * 0.06), dy: -0.01 }),
  dancar: (k) => ({ L: Math.sin(k * 0.3) > 0 ? 'up' : 'hip', R: Math.sin(k * 0.3) > 0 ? 'hip' : 'up', expr: 'grin', tilt: 6 * Math.sin(k * 0.3), dy: 0.05 * Math.abs(Math.sin(k * 0.3)) }),
  tremer: (k) => ({ L: 'cross', R: 'cross', expr: 'scared', dx: 0.004 * Math.sin(k * 2.5) }),
  desanimar: (k) => ({ expr: 'sad', headTilt: -6, dy: -0.03 }),
  cair: (k) => { const t = clamp(k / 12); return { expr: 'dazed', roll: -E.easeIn(t) * 1.45, dy: -E.easeIn(t) * 0.05, L: 'up', R: 'up' }; },
  desmaiar: (k) => { const t = clamp(k / 16); return { expr: 'dazed', roll: E.easeIn(t) * 1.45, dy: 0 }; },
  andar: () => ({ andar: 1 }), correr: () => ({ andar: 2.4, R: 'run', L: 'run' }), entrar: () => ({ entrar: 1 }), sair: () => ({ sair: 1 }),
  olhar: () => ({}),
  digitar: (k) => ({ L: 'hold', R: 'hold', headTilt: 2 * Math.sin(k * 0.9), expr: 'think' }),
  rezar: () => ({ L: 'cross', R: 'cross', expr: 'sad', blink: 1 }),
  gritar: (k) => ({ L: 'up', R: 'up', expr: 'angry', boca: true }),
};
const R_ = (T, ficha, o, pos, extra = {}) => ({ key: JSON.stringify([ficha, o]), draw: (p) => T.pessoa(p, ficha, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const CORES_MULT = ['#c0392b', '#3c7ad9', '#e2a23a', '#4f9a5a', '#8a5ac9', '#2a9d8f', '#d9603b', '#7a5434', '#5a6fd9', '#b5482e'];
const PELES_MULT = ['#ffe2c2', '#f5c9a0', '#c99067', '#8d5a3b'];
const multidao = (S, f, T, tint) => {
  const tipo = S.multidao; if (!tipo) return [];
  const out = [], n = tipo === 'exercito' ? 22 : 16;
  for (let i = 0; i < n; i++) {
    const r1 = (i * 0.6180339) % 1, r2 = (i * 0.4142136 + 0.3) % 1, seed = 101 + i * 13;
    const fila = Math.floor(i / 6), x = (r1 - 0.5) * (7 + fila * 3), z = -2.6 - fila * 1.6 - r2 * 0.8;
    const ficha = tipo === 'exercito' ? { epoca: 'soldado_romano' } : { camisa: CORES_MULT[i % CORES_MULT.length], calca: '#34405a', pele: PELES_MULT[(i * 3) % 4], cabelo: ['curto', 'longo', 'careca', 'bone'][i % 4], corCabelo: ['#3b2a20', '#1e1714', '#6a3b22', '#c8913a'][i % 4], vestido: i % 5 === 1 ? CORES_MULT[(i + 3) % 10] : undefined };
    const k = f - S.a + i * 3;
    const pose = (ACOES[{ rir: 'rir', comemorar: 'comemorar', assustar: 'assustar', bravo: 'bravo', normal: 'parado', exercito: 'parado' }[tipo] || 'parado'])(k);
    const id_ = idle(f, seed);
    const o = { seed, expr: pose.expr || (tipo === 'exercito' ? 'stern' : 'neutral'), blink: blinkAt(f, seed), L: pose.L || 'hang', R: pose.R || 'hang',
      tilt: q((pose.tilt || 0) + id_.tilt, 0), headTilt: q(id_.headTilt, 0), facing: x > 0 ? -1 : 1, look: q(x > 0 ? -0.4 : 0.4, 1) };
    out.push({ key: JSON.stringify(['m', ficha, o]), draw: (p) => T.pessoa(p, ficha, o), x, y: (pose.dy || 0) * 0.6, z, s: 0.92 + (i % 3) * 0.05, tint, peq: true, order: 1 });
  }
  return out;
};
const presentes = (S) => (S.quem || ELENCO.map((a) => a.id)).filter((id) => ATOR[id]);
export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = { dourado: '#ffe2c8', noite: '#c8d2ff', tempestade: '#d0d6e2', tarde: '#fff0dc' }[S.luz || SB.luz] || '#ffffff';
  const quem = presentes(S), prevQuem = S.i > 0 ? presentes(PLANOS[S.i - 1]) : [];
  for (const id of quem) {
    const a = ATOR[id];
    const acaoTxt = (S.acoes && S.acoes[id]) || (S.foco === id && S.acao) || null;
    const nomeAcao = typeof acaoTxt === 'object' && acaoTxt ? acaoTxt.acao : acaoTxt;
    const palavraAcao = typeof acaoTxt === 'object' && acaoTxt ? acaoTxt.palavra : S.palavraAcao;
    const t0 = inicio(S, palavraAcao, 3), k = f - t0;
    const A = atvDe(S), comA = A && A.quem === id;
    let pose = (ACOES[(comA && A.acao) || nomeAcao] || ACOES.parado)(k);
    if (comA && S.reagir && nomeAcao) pose = { ...(ACOES[nomeAcao] || ACOES.parado)(k), mantem: true };
    else if (comA) {
      const ph = q(((f - S.a) / (30 * (A.ciclo || 1))) % 1, 2);
      pose = { ...pose, L: A.L || pose.L, R: A.R || pose.R, expr: A.expr || pose.expr, ph, sentado: !!A.sentado, boca: A.boca || pose.boca, deitado: A.deitado, alto: A.alto };
    }
    // a boca mexe enquanto as palavras da frase são ditas (sílabas a cada 3 quadros)
    let boca = false;
    if (pose.boca) { const ws = FR[S.frase]?.palavras || []; const dentro = ws.some((w) => f >= w.s * FPS && f < w.e * FPS - 1); if (dentro) boca = (Math.floor(f / 3) % 2) ? 'o' : 'O'; }
    const id_ = idle(f, a.seed);
    const exprPlano = S.expressoes && S.expressoes[id] ? exprDe(S.expressoes[id]) : null;
    let expr = exprPlano || (k >= 0 ? pose.expr : null) || exprDe(a.expressao) || 'neutral';
    // cabeça acompanha as sílabas tônicas da frase quando o personagem está em foco
    let nod = 0;
    if (S.foco === id) for (const w of (FR[S.frase]?.palavras || [])) { const d = f - Math.round(w.s * FPS) + 1; if (d >= 0 && d < 6 && w.w.length > 4) nod = Math.max(nod, Math.sin(d / 6 * Math.PI)); }
    let x = a.x, z = a.z, y = 0, step = 0;
    const dur = S.b - S.a;
    if (pose.andar) { const w_ = walk(f, S.a, 1.1 * pose.andar, 0.7); const dist_ = Math.min(w_.dist, 3); x = a.x - 3 + dist_; step = dist_ < 3 ? q(w_.phase, 2) : 0; }
    if (pose.entrar) { const t = clamp((f - S.a) / 30); x = lerp(a.x - 4.5, a.x, E.easeOut(t)); step = t < 1 ? q(((f - S.a) / 20) % 1, 2) : 0; }
    if (pose.sair) { const t = clamp((f - t0) / 36); x = lerp(a.x, a.x + 5, E.easeIn(t)); step = t > 0 && t < 1 ? q(((f - t0) / 18) % 1, 2) : 0; }
    // pop ao surgir num plano em que não estava (antecipação → passa do ponto → assenta)
    let s = a.s; if (!prevQuem.includes(id) && S.i > 0 && !pose.entrar) s *= E.back(clamp((f - S.a) / 9));
    // olhar: para o foco ou para o centro do grupo
    const alvoX = S.foco && ATOR[S.foco] && S.foco !== id ? ATOR[S.foco].x : 0;
    const facing = Math.abs(alvoX - x) < 0.2 ? 0 : alvoX > x ? 1 : -1;
    const o = {
      seed: a.seed, expr, blink: pose.blink ?? blinkAt(f, a.seed), look: q(facing * 0.5, 1), facing,
      L: pose.L || a.L || 'hang', R: pose.R || a.R || (S.objetos && S.objetos[id] ? (S.mostrar ? 'show' : 'hold') : a.ficha?.objeto ? 'hold' : 'hang'),
      tilt: q((pose.tilt || 0) + id_.tilt, 1), headTilt: q((pose.headTilt || 0) + id_.headTilt + nod * 3, 1), bob: q(id_.bob * 2 + nod * 0.006, 3),
      step, wv: pose.wv !== undefined ? q(pose.wv, 1) : undefined, swirl: pose.swirl !== undefined ? q(pose.swirl, 1) : undefined,
      tears: pose.tears !== undefined ? q(pose.tears, 2) : undefined,
      prop: (S.objetos && S.objetos[id]) || (comA && A.mao) || (comA ? undefined : a.ficha?.objeto) || undefined, propText: (S.textoPlaca && S.textoPlaca[id]) || a.ficha?.textoPlaca,
      sentado: pose.sentado || undefined, ph: pose.ph, boca: boca || undefined,
    };
    if (o.prop === 'placa') o.R = 'show';
    y = (pose.dy || 0) * a.s; x = posAtor(a, S, f).x + (pose.dx || 0);
    let roll = pose.roll || 0, blob = undefined;
    if (pose.alto) y += pose.alto;
    if (pose.deitado && A_agua(S)) { // boiando: deitado na superfície da água, balançando devagar
      x += 0.95 * s; y = 0.3 + Math.sin(f * 0.07) * 0.05; roll = Math.PI / 2 + Math.sin(f * 0.05) * 0.04; s *= 0.9; blob = false; o.L = 'up'; o.R = 'up'; }
    else if (pose.deitado) { // deitado EM CIMA do colchão (topo do cobertor a 0,72 m), cabeça no travesseiro (x - 0,9), corpo inteiro dentro da cama
      const e = ELEM[S.atvElemento]; x = (e ? e.pos[0] : x) + 0.95; z = (e ? e.pos[2] : z) + 0.12; y = 0.93; s *= 0.88; roll = Math.PI / 2; blob = false; o.L = 'hang'; o.R = 'hang'; }
    out.push(R_(T, a.ficha || {}, o, [x, y, z], { tint, s, roll, ground: 0, order: 2 + a.i % 3, ...(blob === false ? { blob: false } : {}) }));
  }
  out.push(...multidao(S, f, T, tint));
  return out;
};

// ---------- efeitos 2D ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 6, peq: s < 1.2, ...extra });
const simbolo = (p, ch, cor) => { const g = p.g; g.save(); g.font = '900 420px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#241726'; g.strokeText(ch, 300, 520); g.fillStyle = cor; g.fillText(ch, 300, 520); g.restore(); };
const coracao = (p, cor) => { const g = p.g; g.save(); g.translate(300, 520); g.beginPath(); g.moveTo(0, 120); g.bezierCurveTo(-260, -60, -120, -260, 0, -110); g.bezierCurveTo(120, -260, 260, -60, 0, 120); g.closePath(); g.fillStyle = cor; g.fill(); g.lineWidth = 26; g.strokeStyle = '#241726'; g.stroke(); g.restore(); };
const lampada = (p) => { const g = p.g; g.save(); g.translate(300, 480); g.beginPath(); g.arc(0, -40, 150, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(60, 150); g.lineTo(-60, 150); g.closePath(); g.fillStyle = '#ffe66b'; g.fill(); g.lineWidth = 24; g.strokeStyle = '#241726'; g.stroke();
  g.fillStyle = '#9aa3ad'; g.fillRect(-62, 150, 124, 70); g.strokeRect(-62, 150, 124, 70); g.strokeStyle = '#ffe66b'; g.lineWidth = 18; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.45; g.beginPath(); g.moveTo(Math.cos(a) * 200, -40 + Math.sin(a) * 200); g.lineTo(Math.cos(a) * 260, -40 + Math.sin(a) * 260); g.stroke(); } g.restore(); };
const notaDinheiro = (p) => { p.poly([[120, 400], [480, 400], [480, 600], [120, 600]], '#7cc46a', 14); p.ell(300, 500, 50, 50, '#5aa04a', 8); };
const alvoFx = (S, f) => { const T = alvoDe(S, f); if (T.tipo === 'ator') return [T.a.x, HEAD_Y * T.a.s, T.a.z]; return T.p; };
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  const Aa = atvDe(S);
  const efs = [].concat(S.efeito || [], S.efeitos || [], Aa && Aa.fx ? [Aa.fx] : []).filter((e, i, l) => e && e !== 'nenhum' && l.indexOf(e) === i);
  const k0 = inicio(S, S.palavraEfeito, 2), k = f - k0;
  const [ax, ay, az] = alvoFx(S, f);
  for (const ef of efs) {
    switch (ef) {
      case 'zzz': { const t = q(((f - S.a) / 50) % 1, 2); out.push(FX('z' + t, (p) => T.fxZ(p, t), [ax + 0.15, ay + 0.35, az + 0.1], 0.55)); break; }
      case 'interrogacao': case 'exclamacao': { if (k < 0) break; const t = clamp(k / 8), ch = ef === 'interrogacao' ? '?' : '!'; out.push(FX(ef, (p) => simbolo(p, ch, ch === '?' ? '#7fc8ff' : '#ffd23a'), [ax + 0.35, ay + 0.55 + 0.05 * Math.sin(f * 0.2), az + 0.1], 0.45 * E.back(t))); break; }
      case 'coracoes': for (let i = 0; i < 4; i++) { const t = ((f - S.a) * 0.02 + i / 4) % 1; out.push(FX('cor', (p) => coracao(p, '#ff5a7a'), [ax - 0.5 + i * 0.33, ay + 0.2 + t * 1.2, az + 0.2], 0.22 * (1 - t * 0.5), { alpha: 1 - t })); } break;
      case 'estrelas': { if (k < 0) break; const t = q((k / 20) % 1, 2); out.push(FX('st' + t, (p) => { p.g.translate(0, 200); T.fxStars(p, t); }, [ax, ay + 0.3, az + 0.15], 0.5)); break; }
      case 'suor': { const t = q((((f - S.a) / 24) % 1), 2); out.push(FX('suor', (p) => T.fxDrip(p), [ax + 0.38, ay + 0.15 - t * 0.3, az + 0.1], 0.1)); break; }
      case 'poeira': case 'explosao': { if (k < 0) break; const t = q(clamp(k / 24), 2); if (t >= 1) break; const big = ef === 'explosao';
        if (big && k < 10) out.push(FX('bst' + q(k / 10, 1), (p) => T.fxBurst(p, k / 10, '#ffd36a'), [ax, ay - 0.4, az + 0.6], 2.2));
        // poeira fica no chão, aos pés e atrás do personagem (nunca na frente da câmera); explosão continua grande
        [[0, 0], [-0.45, -0.1], [0.5, -0.25]].forEach(([dx, dz], i) => out.push(FX('dust' + t, (p) => T.fxDust(p, t, big ? '#f2c08a' : '#e8dcc4'), [ax + dx, big ? ay - 0.6 : 0, az + dz - (big ? -0.4 : 0.3)], (big ? 2.2 : 0.42) + i * (big ? 0.3 : 0.08), big ? {} : { alpha: 0.85 }))); break; }
      case 'lampada': { if (k < 0) break; const t = clamp(k / 8); out.push(FX('lamp', (p) => lampada(p), [ax + 0.42, ay + 0.02 + 0.03 * Math.sin(f * 0.2), az + 0.15], 0.3 * E.back(t))); break; }
      case 'dinheiro': for (let i = 0; i < 14; i++) { const t = ((f - S.a) * 0.016 + i / 14) % 1; out.push(FX('nota' + (i % 2), (p) => notaDinheiro(p), [ax - 1.4 + (i * 0.41) % 2.8, ay + 1.6 - t * 3, az + 0.3 + (i % 3) * 0.25], 0.2, { roll: q(t * 6 + i, 1) })); } break;
      case 'fumaca': if (Aa && S.atvElemento && ELEM[S.atvElemento]) { const e = ELEM[S.atvElemento]; for (let i = 0; i < 4; i++) { const t = ((f - S.a) * 0.015 + i / 4) % 1; out.push(FX('fum' + q(t, 1), (p) => T.fxDust(p, t * 0.5, '#e8e8ee'), [e.pos[0] + 0.45 + t * 0.5, 1.25 + t * 1.2, e.pos[2] + 0.1], 0.22 + t * 0.5, { alpha: 0.8 * (1 - t) })); } break; }
        for (let i = 0; i < 4; i++) { const t = ((f - S.a) * 0.012 + i / 4) % 1; out.push(FX('fum' + q(t, 1), (p) => T.fxDust(p, t * 0.6, '#9a9aa6'), [ax + Math.sin(i * 2) * 0.4, ay + t * 3, az - 0.5], 1.2 + t * 1.5, { alpha: 1 - t })); } break;
      case 'confete': for (let i = 0; i < 18; i++) { const t = ((f - S.a) * 0.018 + i / 18) % 1, cols = ['#ff5a7a', '#ffd23a', '#7fc8ff', '#7ee08f', '#c49bff']; out.push(FX('cf' + (i % 5), (p) => T.fxLeaf(p, cols[i % 5]), [ax - 1.6 + (i * 0.37) % 3.2, ay + 1.8 - t * 3, az + 0.3 + (i % 3) * 0.3], 0.08, { roll: q(t * 9 + i, 1) })); } break;
      case 'folhas': for (let i = 0; i < 9; i++) { const t = ((f - S.a) * 0.012 + i / 9) % 1, cols = ['#d9822b', '#c4452c', '#e6b13a']; out.push(FX('lf' + i % 3, (p) => T.fxLeaf(p, cols[i % 3]), [ax - 2.5 + t * 5, ay + 1.5 - t * 2.5 + Math.sin(t * 9 + i) * 0.2, az - 0.8 + i * 0.25], 0.12, { roll: q(t * 8 + i, 1) })); } break;
      case 'chuva': { const c = camAt(f); for (let i = 0; i < 40; i++) { const t = ((f * 0.09 + i * 0.137) % 1); const px = c.look[0] + ((i * 1.731) % 8) - 4, pz = c.look[2] + ((i * 2.379) % 6) - 2; out.push(FX('rain', (p) => { p.stroke([[300, 100], [290, 900]], 26, '#cfe0ff'); }, [px, 6 - t * 7, pz], 0.12, { alpha: 0.55, roll: 0.15 })); } break; }
      case 'notas': for (let i = 0; i < 3; i++) { const t = ((f - S.a) * 0.02 + i / 3) % 1; out.push(FX('nt' + i, (p) => { p.g.translate(0, 120); T.fxNote(p, i % 2); }, [ax + 0.3 + Math.sin(t * 6) * 0.2, ay + t * 1.0, az + 0.1], 0.3, { alpha: 1 - t })); } break;
      case 'raio': if (k >= 0 && k < 5) out.push(FX('bst', (p) => T.fxBurst(p, 0.5, '#ffffff', 12, 60, 290), [ax, ay + 0.3, az + 0.3], 1.6)); break;
      case 'splash': { if (k < 0) break; const t = q(clamp(k / 18), 2); if (t < 1) out.push(FX('spl' + t, (p) => { p.g.translate(0, 130); p.g.scale(0.75, 0.75); T.fxSplash(p, t); }, [ax, 0, az + 0.5], 2.6)); break; }
    }
  }
  // efeitos ligados a eventos dos elementos (afundar = espirro d'água, explodir = clarão, cair = poeira)
  for (const P_ of PLANOS) for (const ev of P_.eventos || []) {
    const e = ELEM[ev.elemento] || ELEMENTOS.find((x) => x.tipo === ev.elemento); if (!e) continue;
    const kk = f - inicio(P_, ev.palavra, 4), h = (ALTURA[e.tipo] || 3) * (e.escala || 1);
    if (ev.acao === 'afundar' && kk >= 0 && kk < 40) { const t = q(kk / 40, 2); out.push(FX('spe' + t, (p) => { p.g.translate(0, 130); p.g.scale(0.75, 0.75); T.fxSplash(p, t); }, [e.pos[0], 0, e.pos[2] + 1], h * 0.9)); }
    if (ev.acao === 'explodir' && kk >= 0 && kk < 30) { const t = q(kk / 30, 2); out.push(FX('ex' + t, (p) => T.fxDust(p, t, '#ffb35a'), [e.pos[0], h * 0.3, e.pos[2] + 1], h * 1.2)); if (kk < 8) out.push(FX('exb', (p) => T.fxBurst(p, kk / 8, '#fff2a8'), [e.pos[0], h * 0.2, e.pos[2] + 1.2], h * 1.4)); }
    if (ev.acao === 'desabar' && kk >= 0 && kk < 50) { const t = q(kk / 50, 2); [[0, 0], [-0.4, 0.2], [0.45, -0.1]].forEach(([dx, dz], i) => out.push(FX('dsb' + t, (p) => T.fxDust(p, Math.min(1, t * 1.3 - i * 0.1), '#e8dcc4'), [e.pos[0] + dx * h, 0.3, e.pos[2] + 1 + dz * h], h * (0.6 + i * 0.15)))); }
    if (ev.acao === 'cair' && kk >= 22 && kk < 46) { const t = q((kk - 22) / 24, 2); out.push(FX('cdu' + t, (p) => T.fxDust(p, t, '#e8dcc4'), [e.pos[0] - h * 0.5, 0.2, e.pos[2] + 0.5], h * 0.5)); }
  }
  return out;
};

// ---------- texto na tela, selos criativos e legenda (desenhados por cima do quadro) ----------
export const overlayAt = (f) => {
  const S = shotAt(f), o = { textos: [], seloLugar: null, estiloVisual: SB.estiloVisual || 'cinema' };
  if (S.texto) o.textos.push({ txt: S.texto, k: f - S.a, pos: S.posTexto || 'topo', estilo: S.estiloTexto || (S.virada ? 'impacto' : 'selo') });
  // quando a história muda para um lugar descrito sob medida, mostra um selo discreto de localização nos primeiros 2,2 s (estilo editorial)
  const lg = LUGARES[S.local || 0];
  const prevLocal = S.i > 0 ? PLANOS[S.i - 1].local : -1;
  if (lg && lg.descricao && S.local !== prevLocal && !S.texto && (f - S.a) < 66 && S.i > 0) {
    o.seloLugar = { txt: lg.descricao, k: f - S.a, total: 66 };
  }
  if (SB.legenda !== false) {
    const t = f / FPS, F = FR.find((x) => t >= x.s - 0.05 && t <= x.e + 0.15);
    if (F && F.palavras?.length) {
      // janela de até 4 palavras em torno da palavra falada
      const ws = F.palavras; let i = ws.findIndex((w) => t < w.e); if (i < 0) i = ws.length - 1;
      const g0 = Math.floor(i / 4) * 4, grupo = ws.slice(g0, g0 + 4);
      o.legenda = { palavras: grupo.map((w) => w.w), ativa: i - g0, estilo: SB.legendaEstilo || 'embaixo', palavra: ws[i].w, desde: Math.round(f - ws[i].s * FPS) };
    }
  }
  return o;
};
