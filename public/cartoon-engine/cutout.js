// Marge 2.5D chapada articulada — PADRÃO ÚNICO (boneco 2D em mundo 3D).
// Números do SHAPE_GUIDE medido (animated-shorts-kit) + puppet.ts (Stick3D):
// cabeça ovo h:w 1.0-1.15, corpo 0.75-0.9 HW, membros ~5% HW, mão bola 12% HW,
// contorno marrom 2.5-3.2% HW mais pesado embaixo, sobrancelha em cunha,
// cabelo capacete com risca em V, chapéu torto 5-15°, sem nariz.
// API de pose: {act, expr, arms, armK, ikL, ikR, gaze, talk, blink, walk, speed,
// flip, tilt, hunch, squash} — tudo função do quadro, sem estado acumulado.
// Yaw-only para a câmera (nunca deita com o pitch).
import * as THREE from './lib/three.module.js';

const INK = '#2a1612';
const TINTA_PELE = '#fbf7ef';
const TINTA_ROSTO = '#fdf9f6';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// contorno pincel: linha larga marrom embaixo, preenchimento por cima
const ink2 = (g, w) => { g.strokeStyle = INK; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; };
const plano = (w, h, t) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
  m.castShadow = true;
  // mesmo contrato dos cards antigos: no passe normal+depth escreve fundo só
  // onde a textura é opaca (silhueta real, sem caixa) e a sombra respeita o alpha
  m.userData.nd = new THREE.ShaderMaterial({
    uniforms: { map: { value: t } },
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }',
    side: THREE.DoubleSide,
  });
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.4 });
  return m;
};

// ---------- rosto (12 expressões) ----------
const ROSTOS = {
  neutro: (g) => { olho(g, -1, 0); olho(g, 1, 0); boca(g, 0, 0); },
  serio: (g) => { olho(g, -1, 0); olho(g, 1, 0); boca(g, 0, 1); },
  sorrindo: (g) => { olho(g, -1, 0); olho(g, 1, 0); boca(g, 1, 0); },
  feliz: (g) => { olhoF(g, -1); olhoF(g, 1); boca(g, 2, 0); },
  rindo: (g) => { olhoF(g, -1); olhoF(g, 1); boca(g, 3, 0); },
  bravo: (g) => { olho(g, -1, 0); olho(g, 1, 0); boca(g, 0, 1); },
  triste: (g) => { olho(g, -1, 1); olho(g, 1, 1); boca(g, 0, -1); },
  assustado: (g) => { olhoA(g, -1); olhoA(g, 1); boca(g, 4, 0); },
  surpreso: (g) => { olhoA(g, -1); olhoA(g, 1); boca(g, 4, 0); },
  pensativo: (g) => { olho(g, -1, 1); olho(g, 1, 0); boca(g, 1, 2); },
  orgulhoso: (g) => { olho(g, -1, 0); olho(g, 1, 0); boca(g, 2, 2); },
  nervoso: (g) => { olho(g, -1, 0); olho(g, 1, 0); boca(g, 5, 0); },
};
// inclinação da cunha por expressão (desenhada DEPOIS do cabelo, senão some)
const SOBR_TILT = { neutro: 0, serio: -0.25, sorrindo: 0, feliz: 0, rindo: 0, bravo: -0.7, triste: 0.5, assustado: 0.6, surpreso: 0, pensativo: 0.15, orgulhoso: -0.35, nervoso: 0 };
const EX = 0.30; // metade da distância olho-olho em unidades de cabeça
function olhosBase(g, expr) {
  if (expr === 'feliz' || expr === 'rindo') { olhoF(g, -1); olhoF(g, 1); }
  else if (expr === 'assustado' || expr === 'surpreso') { olhoA(g, -1); olhoA(g, 1); }
  else if (expr === 'triste') { olho(g, -1, 1); olho(g, 1, 1); }
  else if (expr === 'pensativo') { olho(g, -1, 1); olho(g, 1, 0); }
  else { olho(g, -1, 0); olho(g, 1, 0); }
}
function olho(g, s, lid) {
  g.fillStyle = '#17141a';
  g.beginPath(); g.ellipse(s * EX, -0.02, 0.055, lid ? 0.045 : 0.075, 0, 0, 7); g.fill();
  if (lid) { g.strokeStyle = INK; g.lineWidth = 0.035; g.beginPath(); g.moveTo(s * EX - 0.07, -0.06); g.lineTo(s * EX + 0.07, -0.06); g.stroke(); }
}
function olhoF(g, s) { // feliz: arco
  g.strokeStyle = '#17141a'; g.lineWidth = 0.045; g.beginPath();
  g.moveTo(s * EX - 0.06, 0.0); g.quadraticCurveTo(s * EX, -0.09, s * EX + 0.06, 0.0); g.stroke();
}
function olhoA(g, s) { // arregalado: branco + pupila
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * EX, -0.02, 0.075, 0.095, 0, 0, 7); g.fill();
  ink2(g, 0.02); g.stroke();
  g.fillStyle = '#17141a'; g.beginPath(); g.arc(s * EX, -0.01, 0.032, 0, 7); g.fill();
}
function sobr(g, tilt) { // cunha: grossa dentro, ponta fora
  g.strokeStyle = INK; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.lineWidth = 0.075;
    g.beginPath(); g.moveTo(s * 0.10, -0.30 + tilt * 0.05);
    g.quadraticCurveTo(s * 0.22, -0.33 + tilt * 0.09, s * 0.34, -0.28 + tilt * 0.12); g.stroke();
  }
}
function boca(g, tipo, dy) {
  const y = 0.24 + dy * 0.02;
  g.strokeStyle = INK; g.fillStyle = '#7a2a22'; g.lineCap = 'round';
  if (tipo === 0) { g.lineWidth = 0.035; g.beginPath(); g.moveTo(-0.09, y); g.quadraticCurveTo(0, y + 0.05, 0.09, y); g.stroke(); }
  else if (tipo === 1) { g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.07, y); g.quadraticCurveTo(0.02, y + 0.04, 0.10, y - 0.01); g.stroke(); }
  else if (tipo === 2 || tipo === 3) { g.lineWidth = 0.035; g.beginPath(); g.moveTo(-0.10, y - 0.01); g.quadraticCurveTo(0, y + (tipo === 3 ? 0.16 : 0.11), 0.10, y - 0.01); g.quadraticCurveTo(0, y + 0.03, -0.10, y - 0.01); g.fill(); g.stroke(); }
  else if (tipo === 4) { g.lineWidth = 0.035; g.beginPath(); g.ellipse(0, y + 0.03, 0.055, 0.075, 0, 0, 7); g.fill(); g.stroke(); }
  else if (tipo === 5) { g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.10, y); g.lineTo(-0.03, y + 0.03); g.lineTo(0.04, y - 0.02); g.lineTo(0.10, y + 0.02); g.stroke(); }
}
function bocaFala(g, k) { // viseme simples por sílaba
  g.fillStyle = '#7a2a22'; g.strokeStyle = INK; g.lineWidth = 0.03;
  g.beginPath(); g.ellipse(0, 0.27, 0.045 + 0.02 * Math.abs(Math.sin(k * 2.4)), 0.05 + 0.035 * Math.abs(Math.cos(k * 1.7)), 0, 0, 7); g.fill(); g.stroke();
}

// ---------- peças ----------
function texCabeca(ficha, expr, fala, t) {
  const S = 256, [c, g] = cv(S, S);
  const cx = S / 2, cy = S / 2, rx = S * 0.40, ry = S * 0.44;
  // cabelo atrás (massa)
  const hc = ficha.corCabelo || '#2c1d14';
  const cabelo = ficha.cabelo || 'curto';
  g.fillStyle = hc;
  if (cabelo === 'longo') { g.beginPath(); g.ellipse(cx, cy + ry * 0.55, rx * 1.02, ry * 1.05, 0, 0, 7); g.fill(); }
  else if (cabelo !== 'careca' && cabelo !== 'calvo') { g.beginPath(); g.ellipse(cx, cy - ry * 0.25, rx * 1.02, ry * 0.95, 0, 0, 7); g.fill(); }
  // cabeça ovo
  g.fillStyle = TINTA_ROSTO;
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill();
  ink2(g, S * 0.028); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.stroke();
  // cabelo frente: capacete com risca em V fora do centro
  if (cabelo !== 'careca' && cabelo !== 'calvo') {
    g.fillStyle = hc;
    g.beginPath();
    g.moveTo(cx - rx * 1.0, cy - ry * 0.15);
    g.quadraticCurveTo(cx - rx * 0.9, cy - ry * 1.02, cx, cy - ry * 1.0);
    g.quadraticCurveTo(cx + rx * 0.9, cy - ry * 0.98, cx + rx * 1.0, cy - ry * 0.1);
    g.quadraticCurveTo(cx + rx * 0.4, cy - ry * 0.42, cx - rx * 0.28, cy - ry * 0.38); // risca em V
    g.quadraticCurveTo(cx - rx * 0.1, cy - ry * 0.55, cx - rx * 0.3, cy - ry * 0.30);
    g.quadraticCurveTo(cx - rx * 0.7, cy - ry * 0.34, cx - rx * 1.0, cy - ry * 0.15);
    g.fill();
    ink2(g, S * 0.014);
    g.beginPath();
    g.moveTo(cx - rx * 1.0, cy - ry * 0.15);
    g.quadraticCurveTo(cx - rx * 0.9, cy - ry * 1.02, cx, cy - ry * 1.0);
    g.quadraticCurveTo(cx + rx * 0.9, cy - ry * 0.98, cx + rx * 1.0, cy - ry * 0.1);
    g.stroke();
    if (cabelo === 'longo') { // mechas laterais pontudas
      for (const s of [-1, 1]) {
        g.fillStyle = hc;
        g.beginPath();
        g.moveTo(cx + s * rx * 0.95, cy - ry * 0.1);
        g.lineTo(cx + s * rx * 1.05, cy + ry * 0.75);
        g.lineTo(cx + s * rx * 0.72, cy + ry * 0.55);
        g.closePath(); g.fill();
      }
    }
  }
  // rosto POR CIMA do cabelo da frente: a franja termina acima da sobrancelha,
  // os olhos/boca nunca ficam cobertos
  g.save(); g.translate(cx, cy + ry * 0.08); g.scale(rx * 2, rx * 2);
  if (fala) { bocaFala(g, t); olhosBase(g, expr); }
  else (ROSTOS[expr] || ROSTOS.neutro)(g);
  g.restore();
  // sobrancelha em cunha SEMPRE por último (antes do chapéu): nunca some
  g.save(); g.translate(cx, cy + ry * 0.08); g.scale(rx * 2, rx * 2);
  sobr(g, SOBR_TILT[expr] ?? 0);
  g.restore();
  // chapéu torto 5-15°
  const ch = ficha.chapeu;
  if (ch && ch !== 'nenhum') {
    g.save(); g.translate(cx, cy - ry * 0.95); g.rotate(-0.14);
    g.fillStyle = ficha.corChapeu || '#333';
    if (ch === 'bone' || ch === 'cap' || ch === 'chapeu') {
      g.beginPath(); g.ellipse(0, 0, rx * 0.95, ry * 0.34, 0, Math.PI, 0); g.fill();
      ink2(g, S * 0.02); g.stroke();
      g.beginPath(); g.ellipse(rx * 0.55, ry * 0.10, rx * 0.75, ry * 0.12, 0.1, 0, 7); g.fill(); g.stroke();
    } else { // boina/cartola genérica
      g.beginPath(); g.ellipse(-rx * 0.1, 0, rx * 0.9, ry * 0.26, 0, 0, 7); g.fill();
      ink2(g, S * 0.02); g.stroke();
    }
    g.restore();
  }
  return tex(c);
}
function texCorpo(ficha) {
  const S = 256, [c, g] = cv(S, S);
  const cx = S / 2, top = S * 0.06, bot = S * 0.96, w = S * 0.36;
  const fem = ficha.genero === 'feminino';
  const cor = ficha.camisa || '#3b82f6';
  g.fillStyle = cor;
  g.beginPath();
  if (fem) { // vestido linha A
    g.moveTo(cx - w * 0.62, top); g.lineTo(cx + w * 0.62, top);
    g.quadraticCurveTo(cx + w * 1.12, bot * 0.8, cx + w * 1.02, bot);
    g.lineTo(cx - w * 1.02, bot);
    g.quadraticCurveTo(cx - w * 1.12, bot * 0.8, cx - w * 0.62, top);
  } else { // saco com ombro firme
    g.moveTo(cx - w * 0.72, top + 8);
    g.quadraticCurveTo(cx - w, bot * 0.75, cx - w * 0.86, bot);
    g.quadraticCurveTo(cx, bot + 6, cx + w * 0.86, bot);
    g.quadraticCurveTo(cx + w, bot * 0.75, cx + w * 0.72, top + 8);
    g.quadraticCurveTo(cx, top - 6, cx - w * 0.72, top + 8);
  }
  g.closePath(); g.fill();
  ink2(g, S * 0.028); g.stroke();
  // detalhes: botões / bolso / gravata
  g.fillStyle = 'rgba(0,0,0,0.25)';
  const nB = fem ? 3 : 4;
  for (let i = 0; i < nB; i++) { g.beginPath(); g.arc(cx, top + (bot - top) * (0.25 + i * 0.18), 7, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < nB; i++) { g.beginPath(); g.arc(cx - 2, top + (bot - top) * (0.25 + i * 0.18) - 2, 2.5, 0, 7); g.fill(); }
  if (ficha.gravata) {
    g.fillStyle = ficha.gravata;
    g.beginPath(); g.moveTo(cx, top + 6); g.lineTo(cx + 12, top + 30); g.lineTo(cx, top + 74); g.lineTo(cx - 12, top + 30); g.closePath(); g.fill();
  }
  return tex(c);
}
function texMembro(cor, wPx, liso = true) {
  const S = 128, [c, g] = cv(32, S);
  g.strokeStyle = cor; g.lineCap = 'round';
  g.lineWidth = wPx;
  g.beginPath(); g.moveTo(16, 6); g.lineTo(16, S - 6); g.stroke();
  ink2(g, 3); g.globalAlpha = 0.9;
  g.beginPath(); g.moveTo(16, 6); g.lineTo(16, S - 6); g.stroke();
  g.globalAlpha = 1;
  return tex(c);
}
function texMao() {
  const [c, g] = cv(64, 64);
  g.fillStyle = TINTA_PELE;
  g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fill();
  ink2(g, 6); g.stroke();
  return tex(c);
}
function texPe(cor) {
  const [c, g] = cv(96, 48);
  g.fillStyle = cor || '#20202a';
  g.beginPath();
  g.moveTo(8, 34); g.lineTo(52, 30); g.quadraticCurveTo(88, 28, 88, 38); g.lineTo(88, 42); g.lineTo(8, 44); g.closePath();
  g.fill();
  ink2(g, 5); g.stroke();
  return tex(c);
}
// props chapados (sempre legíveis, sem lookAt)
function texProp(id) {
  const [c, g] = cv(128, 128);
  const B = (cor) => { g.fillStyle = cor; };
  ink2(g, 7);
  if (id === 'tablet') {
    B('#111827'); g.fillRect(14, 8, 100, 112);
    B('#60a5fa'); g.fillRect(22, 16, 84, 96);
  } else if (id === 'celular') {
    B('#111827'); g.fillRect(39, 14, 50, 100);
    B('#60a5fa'); g.fillRect(44, 22, 40, 84);
  } else if (id === 'martelo') {
    g.strokeStyle = '#8b5a2b'; g.lineWidth = 12; g.beginPath(); g.moveTo(64, 120); g.lineTo(64, 44); g.stroke();
    B('#6b7280'); g.fillRect(30, 16, 68, 28);
  } else if (id === 'pano') {
    B('#e5e7eb'); g.fillRect(24, 44, 80, 44);
    g.strokeStyle = '#9ca3af'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(28, 54 + i * 12); g.lineTo(100, 54 + i * 12); g.stroke(); }
  } else if (id === 'garrafa') {
    B('#d97706'); g.fillRect(48, 40, 32, 80);
    B('#92400e'); g.fillRect(56, 16, 16, 26);
  } else if (id === 'chave') {
    g.strokeStyle = '#b8bcc4'; g.lineWidth = 12; g.beginPath(); g.moveTo(64, 120); g.lineTo(64, 40); g.stroke();
    B('#b8bcc4'); g.fillRect(44, 12, 40, 22);
  } else if (id === 'colher') {
    g.strokeStyle = '#c7ccd4'; g.lineWidth = 10; g.beginPath(); g.moveTo(64, 122); g.lineTo(64, 48); g.stroke();
    B('#e8ecf1'); g.beginPath(); g.ellipse(64, 32, 20, 26, 0, 0, 7); g.fill();
  } else {
    B('#f59e0b'); g.fillRect(44, 44, 40, 40);
  }
  g.strokeRect(4, 4, 120, 120); // contorno garante leitura em qualquer fundo
  return tex(c);
}

// ---------- rig ----------
export function build(ficha = {}) {
  const fem = ficha.genero === 'feminino';
  const kid = ficha.corpo === 'crianca';
  const H = kid ? 1.30 : fem ? 1.66 : 1.76; // altura total
  const hc = H * 0.30; // cabeça ~30% (3.3 cabeças, estilo)
  const root = new THREE.Group();
  const G = (parent, x = 0, y = 0) => { const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g); return g; };
  const M = (parent, w, h, t, x = 0, y = 0) => { const m = plano(w, h, t); m.position.set(x, y, 0); parent.add(m); return m; };

  const corMembro = '#3a2418', corPerna = '#2b2230';
  const quadril = G(root, 0, H * 0.52);
  const pernas = {};
  for (const s of ['L', 'R']) {
    const sd = s === 'L' ? 1 : -1;
    const quadrilJ = G(quadril, sd * 0.09, H * 0.06);
    const coxa = M(quadrilJ, 0.055, H * 0.24, texMembro(corPerna, 10), 0, -H * 0.12);
    const joelho = G(quadrilJ, 0, -H * 0.24);
    const canela = M(joelho, 0.05, H * 0.22, texMembro(corPerna, 9), 0, -H * 0.11);
    const pe = G(joelho, 0, -H * 0.24);
    M(pe, 0.16, 0.08, texPe(ficha.sapato), 0.03, -0.02);
    pernas[s] = { quadrilJ, joelho, pe };
  }
  const troncoJ = G(quadril, 0, H * 0.06);
  const tronco = M(troncoJ, H * 0.30, H * 0.34, texCorpo(ficha), 0, H * 0.17);
  void tronco;
  const bracos = {};
  for (const s of ['L', 'R']) {
    const sd = s === 'L' ? 1 : -1;
    const ombro = G(troncoJ, sd * (H * 0.155), H * 0.30);
    const braco = M(ombro, 0.05, H * 0.20, texMembro(corMembro, 9), 0, -H * 0.10);
    void braco;
    const cotovelo = G(ombro, 0, -H * 0.20);
    const ante = M(cotovelo, 0.045, H * 0.18, texMembro(corMembro, 8), 0, -H * 0.09);
    void ante;
    const maoJ = G(cotovelo, 0, -H * 0.19);
    M(maoJ, 0.10, 0.10, texMao(), 0, -0.02);
    const propJ = G(maoJ, 0, -0.06);
    bracos[s] = { ombro, cotovelo, maoJ, propJ, prop: null, propId: null };
  }
  const pescoco = G(troncoJ, 0, H * 0.335);
  const cabecaJ = G(pescoco, 0, hc * 0.30);
  const cabeca = M(cabecaJ, hc * 0.78, hc * 0.86, texCabeca(ficha, 'neutro', false, 0), 0, hc * 0.05);
  const rig = {
    root, quadril, troncoJ, pernas, bracos, cabecaJ, cabeca, ficha, H, hc,
    _rosto: '', _tex: {},
    lado: 1,
  };
  return rig;
}

export function rosto(rig, expr, fala, t) {
  const chave = `${expr}|${fala ? 'f' : ''}`;
  if (rig._rosto === chave && rig._tex[chave]) {
    rig.cabeca.material.map = rig._tex[chave];
    rig.cabeca.material.needsUpdate = true;
    return;
  }
  rig._rosto = chave;
  if (!rig._tex[chave]) rig._tex[chave] = texCabeca(rig.ficha, expr, fala, t);
  rig.cabeca.material.map = rig._tex[chave];
  rig.cabeca.material.needsUpdate = true;
}

export function equipar(rig, sd, id) {
  const B = rig.bracos[sd];
  if (!B) return null;
  if (B.propId !== id) {
    if (B.prop) { B.propJ.remove(B.prop); B.prop = null; }
    if (id) {
      B.prop = plano(0.22, 0.22, texProp(id));
      B.prop.position.set(0, -0.04, 0.012);
      B.propJ.add(B.prop);
    }
    B.propId = id;
  }
  return B.prop;
}

// pose 2D no plano de frente (x = lado, y = altura), yaw-only para a câmera.
// o: {L,R,tipo de braço} + IK opcional {ikL:[x,y],ikR:[x,y]} em metros do centro.
export function posar(rig, camera, o = {}, f = 0) {
  const { root } = rig;
  const t = f / 30;
  const yawCam = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
  root.rotation.set(0, yawCam, 0);
  root.updateMatrixWorld(true);
  const H = rig.H;
  const gesto = (sd, tipo) => {
    const B = rig.bracos[sd];
    const s = sd === 'L' ? 1 : -1;
    let ex = s * 0.13, ey = H * 0.32, cot = 0.25; // pendente ao lado do corpo
    if (tipo === 'up') { ex = s * 0.30; ey = H * 0.95; cot = 0.15; }
    else if (tipo === 'show' || tipo === 'point') { ex = s * 0.26; ey = H * 0.72; cot = 0.1; }
    else if (tipo === 'hold') { ex = s * 0.16; ey = H * 0.55; cot = 0.5; }
    else if (tipo === 'hip') { ex = s * 0.24; ey = H * 0.58; cot = 1.1; }
    else if (tipo === 'belly') { ex = s * 0.10; ey = H * 0.55; cot = 0.9; }
    else if (tipo === 'wave') { ex = s * 0.30; ey = H * 0.90 + 0.06 * Math.sin(t * 9); cot = 0.15; }
    else if (tipo === 'talk') { ex = s * 0.22; ey = H * 0.62 + 0.04 * Math.sin(t * 5.2); cot = 0.4; }
    else if (tipo === 'work') { ex = s * 0.36; ey = H * 0.60; cot = 0.15; }
    const ik = sd === 'L' ? o.ikL : o.ikR;
    if (ik) { ex = ik[0]; ey = ik[1]; cot = 0.12; }
    // 2 ossos analíticos no plano — origem no ombro em espaço do root
    // (quadril 0.52H + troncoJ 0.06H + ombro 0.30H = 0.88H)
    const ox = s * H * 0.155, oy = H * 0.88;
    let dx = ex - ox, dy = ey - oy;
    const L1 = H * 0.20, L2 = H * 0.19 + 0.06;
    let d = Math.hypot(dx, dy);
    const maxD = L1 + L2 - 0.01;
    if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
    const base = Math.atan2(dx, -dy);
    const A = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    // vetor (0,-1) girado por θ dá (sinθ, -cosθ): θ = atan2(dx,-dy)
    B.ombro.rotation.z = base - s * A * 0.9;
    const B2 = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    // cotovelo dobra para o lado de fora (o IK analítico já mira a mão no alvo;
    // viés extra quebraria o alcance, então não entra aqui)
    B.cotovelo.rotation.z = s * (Math.PI - B2) * 0.95;
  };
  gesto('L', o.L || 'hang');
  gesto('R', o.R || 'hang');
  // pernas: passo plantado ou paradas com leve alternância
  const passo = (s, ph, amp) => {
    const P = rig.pernas[s];
    const a = Math.sin(ph) * 0.5 * amp, lift = Math.max(0, Math.sin(ph + Math.PI / 2)) * 0.06 * amp;
    P.quadrilJ.rotation.z = -a * 0.5;
    P.joelho.rotation.z = Math.max(0, -a) * 0.9 + lift * 4;
    P.pe.position.y = -H * 0.24 + lift;
  };
  if (o.andando) {
    passo('L', t * 9, 1); passo('R', t * 9 + Math.PI, 1);
    rig.quadril.position.y = H * 0.52 + Math.abs(Math.sin(t * 9)) * 0.02;
  } else {
    passo('L', 0.3, 0.12); passo('R', Math.PI + 0.3, 0.12);
    rig.quadril.position.y = H * 0.52;
  }
  // prop sempre legível: vertical na tela, não gira com o pulso
  for (const sd of ['L', 'R']) {
    const B = rig.bracos[sd];
    if (B.prop) B.prop.rotation.z = -(B.ombro.rotation.z + B.cotovelo.rotation.z);
  }
  // tronco: inclina no trabalho, torso de comédia no resto
  rig.troncoJ.rotation.x = o.inclinar || 0;
  rig.troncoJ.rotation.z = o.balanco || 0;
  rig.cabecaJ.rotation.y = (o.olhar || 0) * 0.4;
  root.updateMatrixWorld(true);
}
