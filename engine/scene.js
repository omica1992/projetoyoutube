// Camada genérica de cena: transforma um roteiro em cenas 3D usando as peças
// reutilizáveis do motor (stickrig, post, sets).
import * as THREE from 'three';

export const LOOKS = {
  day: { exp: 1.0, sat: 1.2, warm: 0.07, teal: 0.1, con: 1.22, mul: [1, 1, 1] },
  warm: { exp: 1.06, sat: 1.25, warm: 0.13, teal: 0.04, con: 1.18, mul: [1.02, 1, 0.98] },
  night: { exp: 0.74, sat: 1.1, warm: 0.02, teal: 0.3, con: 1.28, mul: [0.9, 0.95, 1.1] },
};

// Pares de cor do figurino (base + sombra) para montar o elenco sem modelo externo
const OUTFITS = [
  { jacket: '#ee7a10', jacket2: '#b85a08', details: ['buttons'], pattern: ['plaid', '#c95f06'], hat: 'cap', hatCol: '#e43a2a' },
  { jacket: '#8a5634', jacket2: '#5e3a22', details: ['buttons', 'belt'], pattern: ['pinstripe', '#c08a5a'] },
  { jacket: '#f2cf2c', jacket2: '#c9a516', details: ['collar'], pattern: ['dots', '#f39ac2'] },
  { jacket: '#2f3542', jacket2: '#1f2430', details: ['tie', 'vestBtn'], tieCol: '#c8352f', pattern: ['vest', '#252a35'] },
  { jacket: '#2fa36b', jacket2: '#23805a', details: ['polo'] },
  { jacket: '#3d5a9c', jacket2: '#2d4478', details: ['hoodie'], hat: 'cap', hatCol: '#e43a2a', capBack: true },
  { jacket: '#e5483a', jacket2: '#b02e24', details: ['belt', 'collar'] },
  { jacket: '#9a6ad6', jacket2: '#6e46a6', details: ['buttons', 'sash'] },
  { jacket: '#f27fb2', jacket2: '#c4558a', details: ['sash', 'belt'] },
  { jacket: '#3f8de0', jacket2: '#2a65a8', details: ['buttons'] },
];

export const BASE_RIG = {
  headCol: '#ffffff', headR: 0.3, bodyW: 0.82, headInk: 0.004, headInkClean: true,
  inkPx: 4.5, headLift: 0.78, headFwd: 0.55, flatHead: true, bodyInk: 0.02,
  headShape: 'rround', roundBottom: true, limbK: 0.6, head: 'ball',
  face: () => {}, rick: true, shoe: '#111', sole: '#111',
  armCol: '#3a2418', legCol: '#2b2230', shoeCol: '#3a2b26',
  flatCloth: true, noodle: true, mitten: true, style: 'tunic', civil: true,
};

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
}

/** Ficha aprovada no estúdio (pele, camisa, cabelo...) → opções do rig. */
function fichaParaRig(ficha) {
  const f = {};
  const cor = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  if (cor(ficha.camisa)) { f.jacket = ficha.camisa; f.jacket2 = shade(ficha.camisa, 0.78); }
  if (cor(ficha.pele)) f.headCol = ficha.pele;
  const cabelo = cor(ficha.corCabelo);
  if (cabelo && ficha.barba) f.beard = ficha.corCabelo;
  if (ficha.chapeu && ficha.chapeu !== 'nenhum') { f.hat = ficha.chapeu; f.hatCol = cor(ficha.corChapeu) || '#dc2626'; }
  if (ficha.oculos) f.glasses = true;
  return f;
}

/** Monta o elenco: cada ator do roteiro recebe figurino, fase de animação e id. */
export function buildCast(SR, cast) {
  return cast.map((actor, i) => {
    const outfit = OUTFITS[i % OUTFITS.length];
    const overrides = actor.cor ? { jacket: actor.cor, jacket2: shade(actor.cor, 0.78) } : {};
    const doAtor = actor.ficha ? fichaParaRig(actor.ficha) : {};
    const opts = { ...BASE_RIG, ...outfit, ...overrides, ...doAtor };
    if (actor.hat === false) delete opts.hat;
    const c = SR.build(opts);
    c.root.scale.setScalar(0.8);
    c.phase = i * 0.37;
    c.root.rotation.order = 'YXZ';
    c.actorId = actor.id;
    c.actorName = actor.nome || actor.id;
    return c;
  });
}

/** Converte o "camera" de cada fala num movimento de câmera (distância, fov, desvio). */
function cameraMovement(kind, u) {
  const k = (a, b) => a + (b - a) * u;
  switch (kind) {
    case 'close':
      return { dist: k(2.6, 2.2), fov: 34, dx: 0, dy: -0.02, dof: true, dofA: 0.024, alvoY: 1.32 };
    case 'wide':
      return { dist: k(7.8, 7.0), fov: 32, dx: 0, dy: 0.3, dof: false, alvoY: 1.15 };
    case 'low':
      return { dist: k(3.2, 2.7), fov: 42, dx: 0.28, dy: -0.5, dof: true, dofA: 0.014, alvoY: 1.22 };
    case 'high':
      return { dist: k(5.6, 4.9), fov: 34, dx: 0, dy: 1.1, dof: false, alvoY: 1.0 };
    case 'dutch':
      return { dist: k(3.0, 2.5), fov: 38, dx: 0.18, dy: 0, roll: 0.18, dof: true, dofA: 0.018, alvoY: 1.3 };
    case 'pan':
      return { dist: 4.6, fov: 34, dx: k(-1.1, 1.1), dy: 0.1, dof: false, alvoY: 1.25 };
    case 'medium':
    default:
      return { dist: k(4.3, 3.7), fov: 36, dx: 0, dy: 0.08, dof: true, dofA: 0.012, alvoY: 1.28 };
  }
}

/**
 * Uma cena por fala, com continuidade de câmera (estilo RicksClips):
 * - cada shot EMPURRA (pushIn 30-100%) em vez de ficar parado;
 * - o alvo e a distância do fim de um shot casam com o início do próximo,
 *   evitando cortes duros; uma transição (whip/blend) fica na virada;
 * - a câmera fica entre o peito e os olhos (≤10° olhando para baixo).
 */
export function buildShots({ lines, cast, place, face, idle, look, dof, clamp, V }) {
  const byId = Object.fromEntries(cast.map((c) => [c.actorId, c]));
  const shots = [];
  const ALTURA_LENSE = 1.35;   // peito/olhos de um personagem de ~1.45 m
  const OLHAR_Y = 1.28;

  lines.forEach((line, li) => {
    const named = (line.quem || []).map((id) => byId[id]).filter(Boolean);
    const onScreen = named.length ? named : cast.slice(0, 1);
    const camera = line.camera || 'medium';
    const mood = line.mood || 'calm';
    const base = cameraMovement(camera, 0);
    const fim = cameraMovement(camera, 1);

    // continuidade: o fim deste shot herda a distância do começo do próximo
    const prox = lines[li + 1] ? cameraMovement(lines[li + 1].camera || 'medium', 0) : fim;
    const distFim = (base.dist + fim.dist) / 2;

    shots.push({
      t0: line.start,
      fn: (t) => {
        const u = clamp((t - line.start) / Math.max(0.4, line.end - line.start));

        cast.forEach((c) => {
          const idx = onScreen.indexOf(c);
          if (idx < 0) { c.root.visible = false; return; }
          const x = onScreen.length === 1 ? 0 : (idx - (onScreen.length - 1) / 2) * 1.45;
          place(c, x, 0, onScreen.length === 1 ? 0.16 : Math.atan2(-x, 4));
          idle(c, t);
          face(c, mood);
        });

        // pushIn contínuo + deslize lateral pequeno para nunca congelar
        const dist = base.dist + (distFim - base.dist) * u;
        const dx = (base.dx + fim.dx) / 2 + Math.sin(u * Math.PI) * 0.12;
        const dy = base.dy + (fim.dy - base.dy) * u;

        look(V(dx, ALTURA_LENSE + dy, dist), V(0, OLHAR_Y, 0), base.fov, base.roll || 0);
        if (base.dof) dof(dist, base.dofA);
        else dof(0, 0);
      },
    });
  });

  // cobre o intervalo antes da primeira fala
  if (shots.length && shots[0].t0 > 0) shots.unshift({ t0: 0, fn: shots[0].fn });
  return shots;
}
