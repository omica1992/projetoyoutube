import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { makeStickRig } from './stickrig.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, fxAt, CENARIO, ELEMENTOS, overlayAt, SB, LUGARES } from './cena.js';
import { construir } from './cenarios.js';
import { M as EASE } from './motion.js';

// escala < 1 (celular): o 3D é desenhado com menos pixels; textos e legenda seguem o layout de 1080x1920 (W0, H0)
const ESC = Math.max(0.3, Math.min(1, Number(new URLSearchParams(location.search).get('escala')) || 1));
const W0 = 1080, H0 = 1920, W = Math.round(W0 * ESC / 8) * 8, H = Math.round(H0 * ESC / 8) * 8;
const LEVE = new URLSearchParams(location.search).get('leve') === '1';
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: LEVE ? 'default' : 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LEVE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(LEVE ? 1024 : 2048, LEVE ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = LEVE ? 1 : 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
const world = new THREE.Group(); scene.add(world);
// clouds: painted billboards far away (no fog, no ink)
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = Math.PI * (1.1 + r() * 0.8), d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
    m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  } }
// um conjunto 3D por lugar da história; só o lugar do plano atual fica visível
const SEMENTE = Number(SB.semente) || [...String(SB.titulo || CENARIO)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const SETS = LUGARES.map((lg, i) => {
  const g = new THREE.Group(); world.add(g);
  const set = construir(lg.cenario, { add, tbox, box, M, P, T, toon, texM, world: g, scene: g, rx, grad, waterNd, back: EASE.back, smooth: EASE.smooth, easeIn: EASE.easeIn },
    ELEMENTOS.filter((e) => (e.local || 0) === i), SEMENTE + i * 101, lg.cenario === 'livre' ? lg : null);
  set.grupo = g; g.visible = i === 0; return set;
});
let SET = SETS[0];
const usarLugar = (i) => { SET = SETS[i] || SETS[0]; SETS.forEach((s, k) => { s.grupo.visible = s === SET; }); for (const c of clouds) c.visible = !SET.interior; };
usarLugar(0);

// ---------- props GLB realistas (Mint CC0) ----------
// O adaptador manda os props com glbUrl; carregamos uma vez e colocamos na
// locação certa, com altura real em metros (carro ~1,45 m). Os modelos do Mint
// são PBR (textura + normal + metallicRoughness), então precisam de environment
// map; sem isso o metal fica preto e o objeto parece de brinquedo.
const ONDE_PROP = {
  fundo: [0, 0, -7], esquerda: [-1.9, 0, -3.6], direita: [1.9, 0, -3.6], longe: [0, 0, -14],
  mar: [3.4, 0, -9], centro: [0, 0, -4.4], 'fundo-esquerda': [-2.5, 0, -7],
  'fundo-direita': [2.5, 0, -7], perto: [1.5, 0, 1.4],
};
function ambientePbr() {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#dfe9f3');
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(60, 20, 10), new THREE.MeshBasicMaterial({ color: '#eaf3ff', side: THREE.BackSide }));
  const chao = new THREE.Mesh(new THREE.SphereGeometry(59, 20, 10), new THREE.MeshBasicMaterial({ color: '#8b7a5f', side: THREE.BackSide }));
  chao.position.y = -1.6;
  const sol = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  sol.position.set(20, 28, -14);
  env.add(ceu, chao, sol);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.02).texture;
  pm.dispose();
  return tex;
}
const PROPS = Array.isArray(SB.props) ? SB.props : [];
const PROPS_OBJS = [];
if (PROPS.length) {
  scene.environment = ambientePbr();
  const loader = new GLTFLoader();
  window.PROPS_OK = 0;
  for (const p of PROPS) {
    if (!p || !p.glbUrl) continue;
    try {
      const gltf = await loader.loadAsync(p.glbUrl);
      const obj = gltf.scene || (gltf.scenes && gltf.scenes[0]);
      if (!obj) continue;
      // giro em graus antes de medir (a caixa envolvente muda com a rotação)
      obj.rotation.y = ((Number(p.giro) || 0) * Math.PI) / 180;
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const h = Math.max(0.001, box.max.y - box.min.y);
      const alvo = Number(p.altura || p.escala || 1.6);
      obj.scale.setScalar(alvo / h);
      obj.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(obj);
      const c = b2.getCenter(new THREE.Vector3());
      const idx = Math.max(0, LUGARES.findIndex((l) => l.id === p.lugar));
      const pos = [...(ONDE_PROP[p.onde] || ONDE_PROP.fundo)];
      // objetos grandes (casa, navio, árvore) vão mais para o fundo para não
      // engolir o ator no quadro vertical
      if (alvo > 4) { pos[2] -= 4 + alvo * 0.35; pos[0] *= 1.25; }
      // se uma casa/prédio ocupa o fundo, o prop de fundo iria parar dentro
      // dela; nesse caso ele vai para a frente-direita, livre
      const construcaoNoFundo = ELEMENTOS.some(
        (e) =>
          (e.local || 0) === idx &&
          ["casa", "predio", "cabana", "palacio", "castelo"].includes(e.tipo) &&
          String(e.onde || "").startsWith("fundo")
      );
      if (construcaoNoFundo && String(p.onde || "").startsWith("fundo")) {
        pos[0] = 2.1;
        pos[2] = -3.9;
      }
      obj.position.set(pos[0] - c.x + (Number(p.dx) || 0), -b2.min.y + (pos[1] || 0), pos[2] - c.z + (Number(p.dz) || 0));
      obj.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = true; m.receiveShadow = true;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (mat.isMeshStandardMaterial) {
            // modelos "metal 1.0 sem mapa" ficam pretos; suaviza
            if (mat.metalness >= 0.95 && !mat.metalnessMap) mat.metalness = 0.55;
            mat.envMapIntensity = 0.75;
            mat.needsUpdate = true;
          }
        }
      });
      const set = SETS[idx] || SETS[0];
      (set && set.grupo ? set.grupo : scene).add(obj);
      PROPS_OBJS.push({ nome: p.nome || p.glbUrl, obj, onde: p.onde, lugar: p.lugar, cx: c.x, cz: c.z });
      window.PROPS_OK++;
      console.log('prop ok:', p.nome || p.glbUrl, alvo + 'm');
    } catch (e) {
      console.log('prop falhou:', p.nome || '', String((e && e.message) || e).slice(0, 120));
    }
  }
}

// diagnóstico: onde o prop caiu na tela (NDC -1..1) no último quadro renderizado
window.propDebug = () => PROPS_OBJS.map(({ nome, obj }) => {
  const v = new THREE.Vector3();
  obj.getWorldPosition(v);
  v.project(camera);
  return { nome, ndc: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)], pos: [+obj.position.x.toFixed(2), +obj.position.y.toFixed(2), +obj.position.z.toFixed(2)] };
});

// ---------- elenco 3D (stickrig) ----------
// O motor cartoon desenhava os atores como cards 2D. Aqui eles viram rigs 3D
// de verdade (Xbot + cabeça branca), mantendo cenário, props e legendas.
const SR = await makeStickRig(scene, './assets/rigs/Xbot.glb');
SR.setInkRes(W, H);
const BASE_RIG = { headCol: '#fbf7ef', headR: 0.3, bodyW: 0.82, headInk: 0, headInkClean: false, headBasic: true, capBack: true, inkPx: 0, headLift: 0.78, headFwd: 0.55, flatHead: true, bodyInk: 0, headShape: 'rround', roundBottom: true, limbK: 0.6, head: 'ball', face: () => {}, rick: true, shoe: '#111', sole: '#111', armCol: '#3a2418', legCol: '#2b2230', shoeCol: '#3a2b26', flatCloth: true, noodle: true, mitten: true };

// O stickrig já traz guarda-roupa (terno, jaleco, avental, chapéus, óculos,
// barba) e 7 clipes Mixamo. Mapeamos a ficha do storyboard para esse acervo
// em vez de inventar um boneco novo.
const HAT_3D = { bone: 'cap', chapeu: 'cap', cap: 'cap', boina: 'beret', bere: 'beret', panela: 'nonla', capacete: 'cap', cartola: 'cap', m1: 'm1', pith: 'pith', boonie: 'boonie', nonla: 'nonla', cap79: 'cap79' };
function opcoesAtor(f) {
  const detalhes = [];
  if (f.terno) detalhes.push('tie', 'vestBtn', 'hanky');
  else if (f.jaleco) detalhes.push('buttons', 'collar', 'pocket');
  else if (f.avental) detalhes.push('buttons', 'pocket');
  else if (f.vestido) detalhes.push('sash');
  else detalhes.push('buttons');
  const hat = f.chapeu && f.chapeu !== 'nenhum' ? HAT_3D[f.chapeu] || 'cap' : undefined;
  return {
    ...BASE_RIG,
    jacket: f.camisa || '#3b82f6',
    jacket2: f.calca || '#1e293b',
    shoe: f.sapato || '#111',
    sole: f.sapato || '#111',
    hat,
    hatCol: f.corChapeu || '#222',
    glasses: !!f.oculos,
    beard: f.barba ? '#2a1d14' : undefined,
    moust: !!f.bigode,
    details: detalhes,
    style: 'tunic',
    civil: true,
    bodyW: f.corpo === 'crianca' ? 0.72 : 0.82,
  };
}

const RIGS = {};
window.RIGS = RIGS;
for (const a of SB.elenco || []) {
  const rig = SR.build(opcoesAtor(a.ficha || {}), new THREE.Vector3(0, -50, 0), 0);
  rig.root.visible = false;
  rig.root.traverse((m) => { if (m.isMesh || m.isSkinnedMesh) { m.castShadow = true; m.receiveShadow = false; } });
  rig.crianca = a.ficha?.corpo === 'crianca';
  RIGS[a.id] = rig;
}

// ---------- rostos (biblioteca do motor do trem) ----------
const WH = SR.WH, INK = SR.INK, EX = 82, LW = 26;
const dots = (g, px = 0, py = 0, r = 1) => { g.fillStyle = INK; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * EX + px * 20, py * 20, 24 * r, 30 * r, 0, 0, 7); g.fill(); } };
const ringEyes = (g, pr = 22) => { for (const sd of [-1, 1]) { g.fillStyle = WH; g.strokeStyle = INK; g.lineWidth = 20; g.beginPath(); g.ellipse(sd * EX, -6, 68, 82, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#17141a'; g.beginPath(); g.arc(sd * EX, 0, pr, 0, 7); g.fill(); } };
const brows = (g, tilt = 0, y = -112, lw = 40) => { lw *= 0.85; g.strokeStyle = INK; g.lineWidth = lw; g.lineCap = 'round'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 125, y + tilt * 34); g.quadraticCurveTo(sd * 200, y - 16 - tilt * 2, sd * 275, y - tilt * 34); g.stroke(); } };
const mSmile = (g, w = 70, y = 205, d = 0.5) => { g.strokeStyle = INK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + w * d * 2, w, y); g.stroke(); };
const mFlat = (g, w = 55, y = 215) => { g.strokeStyle = INK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 8, w, y); g.stroke(); };
const mFrownS = g => { g.strokeStyle = INK; g.lineWidth = 15; g.beginPath(); g.moveTo(-22, 100); g.quadraticCurveTo(2, 84, 26, 102); g.stroke(); };
const mFrown = (g, w = 60, y = 225) => { g.strokeStyle = INK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 45, w, y); g.stroke(); };
const mOpen = (g, w = 80, h = 95, y = 185, tongue = true) => { w *= 0.75; h *= 0.8; g.fillStyle = '#5c1212'; g.strokeStyle = INK; g.lineWidth = 14; g.beginPath(); g.moveTo(-w, y - 10); g.quadraticCurveTo(0, y - 24, w, y - 10); g.quadraticCurveTo(w * 0.8, y + h, 0, y + h); g.quadraticCurveTo(-w * 0.8, y + h, -w, y - 10); g.fill(); g.stroke(); if (tongue) { g.save(); g.clip(); g.fillStyle = '#ef3b3b'; g.beginPath(); g.ellipse(0, y + h, w * 0.55, h * 0.45, 0, 0, 7); g.fill(); g.restore(); } };
const mO = (g, r = 30, y = 225) => { g.strokeStyle = INK; g.lineWidth = 24; g.beginPath(); g.ellipse(0, y, r, r * 1.2, 0, 0, 7); g.stroke(); };
const mWavy = (g, y = 225) => { g.strokeStyle = INK; g.lineWidth = 24; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(-72 + i * 24, y + (i % 2 ? -13 : 13)); g.stroke(); };
const happyEyes = g => { g.strokeStyle = INK; g.lineWidth = 30; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 55, 12); g.quadraticCurveTo(sd * EX, -58, sd * EX + 55, 12); g.stroke(); } };
const lidEyes = g => { for (const sd of [-1, 1]) { g.save(); g.beginPath(); g.rect(sd * EX - 60, -78, 120, 120); g.clip(); g.fillStyle = INK; g.beginPath(); g.ellipse(sd * EX + 3, -70, 27, 32, 0, 0, 7); g.fill(); g.restore(); g.strokeStyle = INK; g.lineWidth = 14; g.beginPath(); g.moveTo(sd * EX - 36, -78); g.quadraticCurveTo(sd * EX, -84, sd * EX + 38, -76); g.stroke(); } };
const sweat = g => { g.fillStyle = '#6cc3ff'; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(330, -200); g.quadraticCurveTo(372, -110, 330, -95); g.quadraticCurveTo(288, -110, 330, -200); g.fill(); g.stroke(); };
const FACES = {
  calm: g => { lidEyes(g); mFrownS(g); },
  talk: g => { dots(g); brows(g, 0.05); mOpen(g, 52, 62, 195, false); },
  wide: g => { ringEyes(g, 20); brows(g, -0.5, -150, 34); mO(g, 26, 235); },
  shout: g => { dots(g, 0, 0, 0.85); brows(g, 0.7, -108); mOpen(g, 95, 115, 175); },
  listen: g => { lidEyes(g); brows(g, 0.5, -84); mFlat(g, 34); },
  serious: g => { lidEyes(g); brows(g, 0.45, -88); mFlat(g, 50); },
  laugh: g => { happyEyes(g); brows(g, -0.25, -120, 34); mOpen(g, 90, 105, 165); },
  smug: g => { lidEyes(g); brows(g, 0.2, -86); g.strokeStyle = INK; g.lineWidth = LW; g.beginPath(); g.moveTo(-55, 205); g.quadraticCurveTo(10, 240, 75, 180); g.stroke(); },
  flat: g => { dots(g, 0, 0.2, 0.9); brows(g, -0.15); mFlat(g, 40); },
  pale: g => { ringEyes(g, 18); brows(g, -0.55, -152, 32); mWavy(g); sweat(g); },
  squint: g => { g.strokeStyle = INK; g.lineWidth = 30; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 55, 6); g.lineTo(sd * EX + 55, 0); g.stroke(); } brows(g, 0.4, -70); mFrown(g); },
  grin: g => { dots(g); brows(g, -0.2, -125); mSmile(g, 85, 190, 0.6); },
  sad: g => { lidEyes(g); brows(g, 0.7, -80); mFrown(g, 55, 225); },
};
const FACE_MAP = { neutro: 'calm', serio: 'serious', sorrindo: 'grin', feliz: 'grin', rindo: 'laugh', bravo: 'shout', triste: 'sad', assustado: 'pale', surpreso: 'wide', pensativo: 'listen', orgulhoso: 'smug', nervoso: 'pale', debochado: 'smug', teimoso: 'serious', desconfiado: 'squint', dormindo: 'flat', aliviado: 'calm', tonto: 'pale' };
function rosto(expr, boca) {
  const e = String(expr || 'neutro');
  const nome = boca ? (e === 'bravo' || e === 'gritar' ? 'shout' : 'talk') : FACE_MAP[e] || 'calm';
  return FACES[nome];
}

// ---------- objetos na mão (3D) ----------
const toonMat = (c) => new THREE.MeshToonMaterial({ color: c });
function criarObjetoMao(id) {
  const g = new THREE.Group();
  const add = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, toonMat(color));
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 12);
  const sph = (r) => new THREE.SphereGeometry(r, 14, 10);
  if (id === 'colher') {
    add(cyl(0.008, 0.008, 0.16), '#c7ccd4', 0, 0.08, 0);
    const s = add(sph(0.035), '#dfe3e8', 0, 0.17, 0); s.scale.set(1, 0.35, 0.7);
  } else if (id === 'faca') {
    add(box(0.018, 0.02, 0.12), '#8b5a2b', 0, 0.06, 0);
    add(box(0.012, 0.03, 0.14), '#cfd4da', 0, 0.06, 0.12);
  } else if (id === 'chave') {
    add(cyl(0.011, 0.011, 0.14), '#b8bcc4', 0, 0.07, 0);
    add(box(0.05, 0.012, 0.02), '#b8bcc4', 0, 0.14, 0);
    add(box(0.02, 0.012, 0.05), '#b8bcc4', 0.02, 0.14, 0);
  } else if (id === 'garrafa') {
    add(cyl(0.035, 0.04, 0.14), '#d97706', 0, 0.07, 0);
    add(cyl(0.012, 0.02, 0.05), '#92400e', 0, 0.16, 0);
    add(cyl(0.014, 0.014, 0.02), '#111827', 0, 0.19, 0);
  } else if (id === 'celular') {
    add(box(0.075, 0.14, 0.012), '#111827', 0, 0.07, 0);
    add(box(0.065, 0.12, 0.002), '#60a5fa', 0, 0.07, 0.008);
  } else if (id === 'martelo') {
    add(cyl(0.012, 0.012, 0.18), '#8b5a2b', 0, 0.09, 0);
    add(box(0.08, 0.035, 0.035), '#6b7280', 0, 0.18, 0);
  } else if (id === 'pano') {
    add(box(0.12, 0.012, 0.1), '#e5e7eb', 0, 0.02, 0);
  } else if (id === 'parafuso') {
    add(cyl(0.012, 0.012, 0.05), '#9ca3af', 0, 0.025, 0);
    add(cyl(0.02, 0.02, 0.01), '#6b7280', 0, 0.05, 0);
  } else {
    add(box(0.05, 0.05, 0.05), '#f59e0b', 0, 0.03, 0);
  }
  g.position.set(0, 0.07, 0.07);
  g.rotation.set(-0.9, 0, 0.2);
  g.scale.setScalar(1.25);
  return g;
}
function equiparMao(rig, id) {
  if (!rig._mao) rig._mao = {};
  if (!rig._mao[id]) {
    const hand = rig.bone('RightHand') || rig.bone('LeftHand');
    if (!hand) return null;
    const g = criarObjetoMao(id);
    hand.add(g);
    rig._mao[id] = g;
  }
  for (const k in rig._mao) rig._mao[k].visible = k === id;
  return rig._mao[id];
}

// ---------- fumaça do motor (quando o trator treme) ----------
const smokeTex = P.tex(P.radial('230,230,230', 0.7));
const SMOKE = [];
for (let i = 0; i < 7; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false }));
  s.visible = false; scene.add(s); SMOKE.push(s);
}

const atores3D = (lista, camera, f, S) => {
  const ids = ((S.quem && S.quem.length ? S.quem : (SB.elenco || []).map((a) => a.id)) || []).filter((id) => RIGS[id]);
  const principais = lista.filter((a) => !a.peq && (a.order || 2) < 5);
  principais.forEach((a, i) => {
    const id = ids[i]; const rig = RIGS[id]; if (!rig) return;
    const { root } = rig;
    root.visible = true;
    if (root.parent !== SET.grupo) SET.grupo.add(root);
    root.position.set(a.x, a.y || 0, a.z);
    root.scale.setScalar((a.s || 1) * 1.22 * (rig.crianca ? 0.82 : 1));
    root.rotation.set(0, Math.atan2(camera.position.x - a.x, camera.position.z - a.z), 0);
    root.rotation.z = a.roll || 0;
    let o = null; try { o = JSON.parse(a.key)[1]; } catch {}
    const q = new THREE.Quaternion(); root.getWorldQuaternion(q);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const clip = o && o.andar > 1.6 ? 'run' : o && (o.andar || o.entrar || o.sair) ? 'walk' : o && o.expr === 'triste' ? 'sad_pose' : 'idle';
    const acao = (S.acoes && S.acoes[id]) || (S.foco === id ? S.acao : '') || '';
    const t = f / 30;
    SR.clipAt(rig, clip, t + ((a.seed || 0) % 7) * 0.37);
    if (clip === 'idle') {
      SR.rotWorld(rig.bone('LeftArm'), fwd, 0.5);
      SR.rotWorld(rig.bone('RightArm'), fwd, -0.5);
      SR.rotWorld(rig.bone('LeftForeArm'), fwd, -0.3);
      SR.rotWorld(rig.bone('RightForeArm'), fwd, 0.3);
      const braco = (lado, tipo) => {
        if (!tipo || tipo === 'hang') return;
        const arm = rig.bone(lado + 'Arm'), fore = rig.bone(lado + 'ForeArm'), hand = rig.bone(lado + 'Hand');
        const s = lado === 'Left' ? 1 : -1;
        const p = new THREE.Vector3(); arm.getWorldPosition(p);
        const alvo = new THREE.Vector3();
        const set = (x, y, z) => alvo.set(p.x + x * s, p.y + y, p.z + z);
        if (tipo === 'up') set(0, 0.9, 0.1);
        else if (tipo === 'show' || tipo === 'point') set(0, 0.45, 1.0);
        else if (tipo === 'hold') set(0, -0.1, 0.9);
        else if (tipo === 'despejar') set(0, -0.05, 0.95);
        else if (tipo === 'hip') set(0.25, -0.65, 0.2);
        else if (tipo === 'cross') set(-0.45, 0.0, 0.5);
        else if (tipo === 'mexer') set(0.35 * Math.sin(t * 9), -0.2, 0.95);
        else if (tipo === 'martelo') set(0, 0.1 + 0.35 * Math.sin(t * 10), 0.85);
        else if (tipo === 'volante') set(0.2 * Math.sin(t * 12), 0.0, 0.9);
        else if (tipo === 'wave') set(0, 1.0, 0.2);
        else if (tipo === 'cheek') set(0.35, 0.6, 0.3);
        else if (tipo === 'chin') set(0.1, 0.45, 0.35);
        else if (tipo === 'temple') set(0.3, 0.8, 0.2);
        else if (tipo === 'face') set(0.2, 0.7, 0.35);
        else if (tipo === 'belly') set(0.15, 0.1, 0.4);
        else return;
        SR.aim(arm, fore, alvo);
        SR.aim(fore, hand, alvo);
      };
      braco('Left', o && o.L);
      braco('Right', o && o.R);
    }

    const propId = (o && o.prop) || (S.objetos && S.objetos[id]) || null;
    if (propId) {
      const g = equiparMao(rig, propId);
      if (g && acao === 'despejar') g.rotation.z = -0.9 + 0.15 * Math.sin(t * 4);
    } else if (rig._mao) {
      for (const k in rig._mao) rig._mao[k].visible = false;
    }
    SR.updateLimbs(rig);
    const TM = window.TEMPOS;
    const fr = TM && TM.frases ? TM.frases[S.frase] : null;
    const tAgora = f / 30;
    const falando = !!(fr && fr.palavras && fr.palavras.some((w) => tAgora >= w.s && tAgora < w.e));
    const chave = `${o && (o.boca || falando) ? 'fala|' : ''}${(o && o.expr) || 'neutro'}`;
    if (rig._rosto !== chave) {
      rig._rosto = chave;
      const tex = SR.faceTex(rosto((o && o.expr) || 'neutro', !!(o && o.boca) || falando));
      rig.faceMesh.material.map = tex;
      rig.faceMesh.material.needsUpdate = true;
    }
  });
  const ativos = new Set(ids.slice(0, principais.length));
  for (const id in RIGS) if (!ativos.has(id)) RIGS[id].root.visible = false;

  // O objeto principal (o trator, o carro...) acompanha o ator em cena para
  // não sair do quadro nos planos fechados. Os demais ficam fixos.
  const prop = PROPS_OBJS[0];
  if (prop && principais.length) {
    const alvo = principais.find((a, i) => ids[i] === S.foco) || principais[0];
    const lado = prop.onde === 'esquerda' ? -0.6 : prop.onde === 'direita' ? 0.6 : 0.3;
    prop.obj.position.x = alvo.x + lado - (prop.cx || 0);
    prop.obj.position.z = (alvo.z || 0) - 3.1 - (prop.cz || 0);
  }

  // Motor tremendo/fumegando: o roteiro pede, o prop precisa reagir.
  const efeito = String(S.efeito || '');
  const textoFrase = String((window.TEMPOS && window.TEMPOS.frases && window.TEMPOS.frases[S.frase] || {}).texto || '');
  const tremendo = /fumaca|tremor|tremer/.test(efeito) || /treme|ronca|cospe|fumaca/.test(textoFrase);
  if (prop) {
    if (tremendo) {
      prop.obj.position.x += Math.sin(f * 2.3) * 0.035;
      prop.obj.rotation.z = Math.sin(f * 3.1) * 0.012;
    } else {
      prop.obj.rotation.z = 0;
    }
  }
  SMOKE.forEach((s, i) => {
    s.visible = !!(tremendo && prop);
    if (!s.visible) return;
    const u = (((f / 30) * 0.8 + i / 7) % 1 + 1) % 1;
    s.position.set(
      prop.obj.position.x + Math.sin(i * 2.1) * 0.15 + u * 0.4,
      2.35 + u * 1.8,
      prop.obj.position.z - 0.1 + Math.cos(i * 1.7) * 0.2
    );
    s.material.opacity = 0.4 * (1 - u);
    s.scale.setScalar(0.35 + u * 0.75);
  });
};

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
const cardU = { top: { value: new THREE.Color('#ffffff') }, bot: { value: new THREE.Color('#ffffff') }, rimDir: { value: new THREE.Vector2(-0.6, 0.8) }, rimCol: { value: new THREE.Color('#fff2d6') }, rimAmt: { value: 0.5 } };
class Card {
  constructor(peq = false) {
    // efeitos (gotas, confete, símbolos) usam textura pequena: 70 cartões grandes estouravam a memória da GPU integrada
    this.W = peq ? 240 : CW; this.H = peq ? 400 : CH;
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    if (!peq) this.mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { cTop: cardU.top, cBot: cardU.bot, rimDir: cardU.rimDir, rimCol: cardU.rimCol, rimAmt: cardU.rimAmt });
      sh.fragmentShader = 'uniform vec3 cTop; uniform vec3 cBot; uniform vec2 rimDir; uniform vec3 rimCol; uniform float rimAmt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= mix(cBot, cTop, smoothstep(0.05, 0.8, vMapUv.y));
        { float lum = dot(diffuseColor.rgb, vec3(.33));
          float o1 = 1. - texture2D(map, vMapUv + rimDir * vec2(.026, .016)).a, o2 = 1. - texture2D(map, vMapUv + rimDir * vec2(.04, .024)).a;
          float rim = max(o1, o2 * .6) * step(.16, lum); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55 + rimCol * .75, rim * rimAmt); }`); };
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.W, this.H); g.setTransform(this.W / 600, 0, 0, this.H / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = [], cardsP = [];
const getCard = (i) => cards[i] || (cards[i] = new Card());
const getCardP = (i) => cardsP[i] || (cardsP[i] = new Card(true));

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: LEVE ? 0 : 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 },
  lp: { value: new THREE.Vector2(0.3, 1.05) }, la: { value: 0.4 }, lcol: { value: new THREE.Color('#fff2dc') } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res, lp; uniform float px, sat, vig, flash, la; uniform vec3 fogCol, lift, gain, lcol; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float dl = length((vUv - lp) * vec2(1., .62)); float lk = 1. - smoothstep(0., 1.05, dl);
    c *= mix(vec3(1. - la * .42), vec3(1.) + la * .3 * lcol, lk);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const RT = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const rtQa = RT(W / 4, H / 4), rtQb = RT(W / 4, H / 4), rtEa = RT(W / 8, H / 8), rtEb = RT(W / 8, H / 8), rtDa = RT(W / 4, H / 4), rtDb = RT(W / 4, H / 4);
const brightU = { src: { value: null }, thr: { value: 0.8 } };
const brightScene = fs(new THREE.ShaderMaterial({ uniforms: brightU, vertexShader: VS, fragmentShader: `uniform sampler2D src; uniform float thr; varying vec2 vUv;
  void main(){ vec2 t = vec2(.5) / vec2(${W / 4}., ${H / 4}.); vec3 c = .25*(texture2D(src, vUv+vec2(-t.x,-t.y)).rgb + texture2D(src, vUv+vec2(t.x,-t.y)).rgb + texture2D(src, vUv+vec2(-t.x,t.y)).rgb + texture2D(src, vUv+t).rgb);
    float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(thr, thr + .35, l), 1.); }` }));
const blurU = { src: { value: null }, dir: { value: new THREE.Vector2() }, nd: { value: rtNd.texture }, focus: { value: 5 }, cinf: { value: 0 }, dof: { value: 0 } };
const blurScene = fs(new THREE.ShaderMaterial({ uniforms: blurU, vertexShader: VS, fragmentShader: `uniform sampler2D src, nd; uniform vec2 dir; uniform float focus, cinf, dof; varying vec2 vUv;
  float amt(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return clamp(abs(k) * cinf / 11., 0., 1.); }
  void main(){ float o[5]; o[0]=0.; o[1]=1.4; o[2]=3.3; o[3]=5.2; o[4]=7.1; float w[5]; w[0]=.20; w[1]=.30; w[2]=.17; w[3]=.07; w[4]=.02;
    vec3 acc = vec3(0.); float ws = 0.;
    for (int i = -4; i <= 4; i++) { int k = i < 0 ? -i : i; vec2 uv = vUv + dir * o[k] * (i < 0 ? -1. : 1.);
      float wk = w[k]; if (dof > .5) wk *= .03 + amt(uv); acc += texture2D(src, uv).rgb * wk; ws += wk; }
    gl_FragColor = vec4(acc / max(ws, 1e-4), 1.); }` }));
const copiaMat = new THREE.MeshBasicMaterial({ map: null }), copiaScene = fs(copiaMat);
const finU = { src: { value: rtInk.texture }, dofT: { value: rtDb.texture }, bq: { value: rtQb.texture }, be: { value: rtEb.texture }, nd: { value: rtNd.texture },
  focus: { value: 5 }, cinf: { value: 0 }, bloom: { value: 1 }, glow: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: finU, vertexShader: VS, fragmentShader: `uniform sampler2D src, dofT, bq, be, nd; uniform float focus, cinf, bloom, glow; varying vec2 vUv;
  void main(){ float d = texture2D(nd, vUv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; float a = smoothstep(.05, 1., clamp(abs(k) * cinf / 11., 0., 1.));
    vec3 c = mix(texture2D(src, vUv).rgb, texture2D(dofT, vUv).rgb, cinf > .5 ? a : 0.);
    c += texture2D(bq, vUv).rgb * bloom * .42 + texture2D(be, vUv).rgb * glow * .32;
    gl_FragColor = linearToOutputTexel(vec4(c, 1.)); }` }));
dofScene.children[0].material.toneMapped = false;
const passe = (sc, alvo) => { renderer.setRenderTarget(alvo); renderer.render(sc, fsCam); };
const borrar = (src, a, b, w, h, spread, dof) => {
  blurU.dof.value = dof ? 1 : 0;
  blurU.src.value = src; blurU.dir.value.set(spread / w, 0); passe(blurScene, a);
  blurU.src.value = a.texture; blurU.dir.value.set(0, spread / h); passe(blurScene, b);
};
const copiar = (src, alvo) => { copiaMat.map = src; copiaMat.needsUpdate = true; passe(copiaScene, alvo); };

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  cardU.top.value.set(L.cardTop || '#ffffff'); cardU.bot.value.set(L.cardBot || '#d8d2e0'); cardU.rimCol.value.set(L.rimCol || '#fff2d6');
  cardU.rimAmt.value = L.rimAmt ?? 0.45; cardU.rimDir.value.set(...(L.rimDir || [-0.6, 0.8]));
  SET.luz(L, !!L.noite);
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function drawActors(list, cam) {
  [...cards, ...cardsP].forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  let ig = 0, ip = 0;
  list.forEach((a, i) => {
    if (!a.peq && (a.order || 2) < 5) return; // ator agora é rig 3D
    const c = a.peq ? getCardP(ip++) : getCard(ig++);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < 0.6) { const k = 1 - Math.min(0.6, Math.max(0, a.y)); c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? 0) + 0.02, a.z); c.blob.scale.set(0.95 * s * k, 0.6 * s * k, 1); }
  });
}

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

// ---------- câmera nunca dentro de objetos ----------
// Uma linha do ponto que a câmera olha até a câmera: se um objeto do cenário estiver no caminho (vela, casco, parede, pedra),
// a câmera chega para frente, antes dele. O objeto que o próprio plano mostra não conta. A correção é suavizada entre quadros
// vizinhos, para a câmera ir se aproximando aos poucos em vez de pular.
const rcCam = new THREE.Raycaster(), vLook = new THREE.Vector3(), vDir = new THREE.Vector3();
const ELEM_IDS = new Set(ELEMENTOS.map((e) => e.id));
let obstCache = { chave: '', lista: [] }, quadroObst = -1;
function obstaculos(focoId) {
  const chave = SETS.indexOf(SET) + '|' + (focoId || '') + '|' + quadroObst; // refeita a cada quadro: objetos aparecem e somem entre os planos
  if (obstCache.chave === chave) return obstCache.lista;
  const lista = [];
  SET.grupo.traverseVisible((o) => {
    if (!o.isMesh || o.userData.ndSkip || o.userData.sky || o.userData.feixe) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m && m.transparent && (m.opacity ?? 1) < 0.6) return;
    for (let p = o; p; p = p.parent) if (focoId && p.userData.elemId === focoId) return;
    lista.push(o);
  });
  obstCache = { chave, lista }; return lista;
}
const focoDoPlano = (S) => (S.foco && ELEM_IDS.has(S.foco) ? S.foco : (S.atvElemento && ELEM_IDS.has(S.atvElemento) ? S.atvElemento : null));
function folgaCam(C, S) { // fração da distância olhar→câmera que está livre (1 = nada no caminho)
  vLook.set(...C.look); vDir.set(C.pos[0] - C.look[0], C.pos[1] - C.look[1], C.pos[2] - C.look[2]);
  const L = vDir.length(); if (L < 1.2) return 1; vDir.divideScalar(L);
  rcCam.set(vLook, vDir); rcCam.near = Math.max(1.2, L * 0.4); rcCam.far = L + 0.4; // o que está colado no assunto (prédio, ilha, mesa) não conta: só o caminho até a câmera
  const hit = rcCam.intersectObjects(obstaculos(focoDoPlano(S)), false)[0];
  return hit ? Math.min(1, Math.max(1.2, hit.distance - 0.45) / L) : 1;
}
function camSemObstaculo(f, C, S) {
  if (window.SEM_GUARDA) return C; // só para comparar antes/depois nos testes
  let k = 1;
  for (let df = -12; df <= 12; df += 3) { // olha os quadros vizinhos do mesmo lugar: a aproximação começa antes e termina depois
    const ff = f + df; if (ff < 0 || ff >= TOTAL) continue;
    const Sf = df ? shotAt(ff) : S; if ((Sf.local || 0) !== (S.local || 0)) continue;
    k = Math.min(k, folgaCam(df ? camAt(ff) : C, Sf) + Math.abs(df) * 0.035);
  }
  if (k >= 0.999) return C;
  const pos = C.look.map((l, i) => l + (C.pos[i] - l) * k); if (pos[1] < 0.35) pos[1] = 0.35;
  return { ...C, pos };
}

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f);
  usarLugar(S.local || 0);
  const W_ = worldAt(f); SET.anim(f, W_); quadroObst = f; // o cenário do quadro primeiro (o que está visível), depois a câmera confere o caminho
  const C = camSemObstaculo(f, camAt(f), S);
  // O rig 3D tem profundidade; a câmera do motor 2D ficava colada no ator.
  // Afasta a câmera do alvo e sobe um pouco o olhar para a cabeça não colar no topo.
  C.look[1] += 0.18;
  C.pos = [
    C.look[0] + (C.pos[0] - C.look[0]) * 1.75,
    C.look[1] + (C.pos[1] - C.look[1]) * 1.75,
    C.look[2] + (C.pos[2] - C.look[2]) * 1.75,
  ];
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  const atores = actorsAt(f, T);
  drawActors([...atores, ...fxAt(f, T)], camera);
  atores3D(atores, camera, f, S);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = { ...dofAt(f), focus: Math.hypot(C.pos[0] - C.look[0], C.pos[1] - C.look[1], C.pos[2] - C.look[2]) }; // foco na distância real (a câmera pode ter chegado para frente)
  inkU.px.value = Math.max(1.2, 2.5 * ESC); inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  inkU.lp.value.set(...(L.lp || [0.3, 1.05])); inkU.la.value = L.la ?? 0.4; inkU.lcol.value.set(L.lcol || '#fff2dc');
  passe(inkScene, rtInk);
  // bloom suave: brilho -> 1/4 (perto) e 1/8 (halo largo), gaussiano contínuo
  brightU.src.value = rtInk.texture; brightU.thr.value = L.bthr ?? 0.8; passe(brightScene, rtQa);
  borrar(rtQa.texture, rtQb, rtQa, W / 4, H / 4, 1.2, false); if (!LEVE) borrar(rtQa.texture, rtQb, rtQa, W / 4, H / 4, 2.0, false); copiar(rtQa.texture, rtQb);
  borrar(rtQa.texture, rtEb, rtEa, W / 8, H / 8, 1.8, false); if (!LEVE) borrar(rtEa.texture, rtEb, rtEa, W / 8, H / 8, 3.0, false); copiar(rtEa.texture, rtEb);
  // desfoque de fundo (o personagem em foco não vaza para o fundo)
  blurU.focus.value = D.focus; blurU.cinf.value = D.cinf;
  borrar(rtInk.texture, rtDa, rtDb, W / 4, H / 4, 1.2, true); if (!LEVE) borrar(rtDb.texture, rtDa, rtDb, W / 4, H / 4, 1.5, true);
  finU.focus.value = D.focus; finU.cinf.value = D.cinf; finU.bloom.value = L.bloom ?? 0.9; finU.glow.value = L.glow ?? 1.5;
  passe(dofScene, null);
  compor(f);
  return true;
};

// ---------- camada 2D: texto na tela + legenda (por cima do quadro final) ----------
const saida = document.getElementById('saida'), sg = saida.getContext('2d');
saida.width = W; saida.height = H;
const contorno = (txt, x, y, tam, cor = '#ffffff', borda = 0.16) => {
  sg.font = `900 ${tam}px "Arial Black", Arial`; sg.lineJoin = 'round'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
  sg.lineWidth = tam * borda; sg.strokeStyle = '#241726'; sg.strokeText(txt, x, y); sg.fillStyle = cor; sg.fillText(txt, x, y);
};
function compor(f) {
  sg.setTransform(W / W0, 0, 0, H / H0, 0, 0); sg.drawImage(canvas, 0, 0, W0, H0);
  const O = overlayAt(f);
  const corDestaque = { neon: '#39ff6a', contraste: '#4f8fff', quente: '#1fae4b', cinema: '#ffd23a' }[O.estiloVisual] || '#ffd23a';
  if (O.seloLugar) {
    const { txt, k, total } = O.seloLugar;
    const ent = EASE.smooth(Math.min(1, k / 10)), sai = EASE.smooth(Math.min(1, (total - k) / 12)), a = Math.min(ent, sai);
    if (a > 0.02) {
      sg.save(); sg.globalAlpha = a * 0.94;
      const rot = String(txt).toUpperCase().slice(0, 34);
      sg.font = '800 34px "Arial Black", Arial';
      const w = Math.min(880, sg.measureText(rot).width + 78), h = 66, x = W0 / 2 - w / 2, y = 118 + (1 - ent) * -18;
      sg.fillStyle = 'rgba(12, 14, 22, 0.84)'; sg.strokeStyle = corDestaque; sg.lineWidth = 4;
      sg.beginPath(); sg.roundRect(x, y, w, h, 33); sg.fill(); sg.stroke();
      sg.fillStyle = corDestaque; sg.beginPath(); sg.arc(x + 28, y + h / 2, 8, 0, 7); sg.fill();
      sg.fillStyle = '#f5f7fa'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText(rot, W0 / 2 + 10, y + h / 2 + 2);
      sg.restore();
    }
  }
  for (const t of O.textos) {
    const k = Math.min(1, Math.max(0, t.k / 9)), s = EASE.back(k), y = t.pos === 'centro' ? H0 * 0.42 : H0 * 0.17;
    if (k <= 0) continue;
    sg.save(); sg.translate(W0 / 2, y); sg.scale(s, s); sg.rotate(t.estilo === 'impacto' ? -0.035 : -0.018);
    const linhas = String(t.txt).toUpperCase().split('|');
    if (t.estilo === 'selo' && linhas.length === 1 && linhas[0].length <= 18) {
      let tam = 104; sg.font = `900 ${tam}px "Arial Black", Arial`;
      let lw = sg.measureText(linhas[0]).width;
      if (lw > 820) { tam = Math.floor(tam * 820 / lw); sg.font = `900 ${tam}px "Arial Black", Arial`; lw = sg.measureText(linhas[0]).width; }
      const pw = lw + 92, ph = tam + 48;
      sg.fillStyle = 'rgba(14, 16, 24, 0.88)'; sg.strokeStyle = corDestaque; sg.lineWidth = 8;
      sg.beginPath(); sg.roundRect(-pw / 2, -ph / 2, pw, ph, 26); sg.fill(); sg.stroke();
      contorno(linhas[0], 0, 4, tam, corDestaque, 0.14);
    } else {
      linhas.forEach((l, i) => { let tam = 140; sg.font = `900 ${tam}px "Arial Black", Arial`; const w = sg.measureText(l).width; if (w > 940) tam = Math.floor(tam * 940 / w); contorno(l, 0, (i - (linhas.length - 1) / 2) * tam * 1.15, tam, t.estilo === 'impacto' ? corDestaque : '#ffffff'); });
    }
    sg.restore();
  }
  if (O.legenda && O.legenda.estilo === 'palavra') {
    // estilo da referência: uma palavra por vez, grande, no meio da tela, com um pulinho ao entrar
    const w = O.legenda.palavra.toUpperCase().replace(/["“”]/g, ''), k = Math.min(1, Math.max(0, (O.legenda.desde + 1) / 4));
    let tam = 92; sg.font = `900 ${tam}px "Arial Black", Arial`; const lw = sg.measureText(w).width; if (lw > 900) tam = Math.floor(tam * 900 / lw);
    sg.save(); sg.translate(W0 / 2, H0 * 0.7); const sc = 0.86 + 0.14 * EASE.back(k); sg.scale(sc, sc); contorno(w, 0, 0, tam, corDestaque, 0.2); sg.restore();
  } else if (O.legenda) {
    let tam = 66; const y = H0 * 0.8; sg.font = `900 ${tam}px "Arial Black", Arial`;
    const ws = O.legenda.palavras.map((w) => w.toUpperCase());
    let larg = ws.map((w) => sg.measureText(w + ' ').width), tot = larg.reduce((a, b) => a + b, 0);
    if (tot > 940) { tam = Math.floor(tam * 940 / tot); sg.font = `900 ${tam}px "Arial Black", Arial`; larg = ws.map((w) => sg.measureText(w + ' ').width); tot = larg.reduce((a, b) => a + b, 0); }
    let x = W0 / 2 - tot / 2;
    ws.forEach((w, i) => { const cx = x + larg[i] / 2 - sg.measureText(' ').width / 2; contorno(w, cx, y, tam, i === O.legenda.ativa ? corDestaque : '#ffffff', 0.2); x += larg[i]; });
  }
}
window.TOTAL = TOTAL;
window.ready = true;
// diagnóstico (testes): quanto da linha olhar→câmera está livre no quadro f, sem suavizar (1 = livre)
window.folgaCamera = (f) => { const S = shotAt(f); usarLugar(S.local || 0); SET.anim(f, worldAt(f)); quadroObst = f; return folgaCam(camAt(f), S); };
window.objetoNoCaminho = (f) => { // diagnóstico: o que está entre o olhar e a câmera
  const S = shotAt(f), C = camAt(f); usarLugar(S.local || 0); SET.anim(f, worldAt(f)); quadroObst = f;
  vLook.set(...C.look); vDir.set(C.pos[0] - C.look[0], C.pos[1] - C.look[1], C.pos[2] - C.look[2]); const L = vDir.length(); vDir.divideScalar(L);
  rcCam.set(vLook, vDir); rcCam.near = Math.max(1.2, L * 0.4); rcCam.far = L + 0.4; // o que está colado no assunto (prédio, ilha, mesa) não conta: só o caminho até a câmera
  const h = rcCam.intersectObjects(obstaculos(focoDoPlano(S)), false)[0]; if (!h) return null;
  const cadeia = []; for (let p = h.object; p && cadeia.length < 4; p = p.parent) cadeia.push(p.userData.elemId || p.name || p.type);
  return { dist: +h.distance.toFixed(2), L: +L.toFixed(2), geo: h.object.geometry.type, tam: h.object.geometry.boundingSphere ? +h.object.geometry.boundingSphere.radius.toFixed(1) : null, cadeia: cadeia.join('<'), foco: S.foco, enq: S.enquadramento };
};
