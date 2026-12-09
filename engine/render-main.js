// Motor de cena genérico (Estúdio 3D): carrega um roteiro de filme e renderiza
// cada fala com elenco, humor e enquadramento vindos do roteiro, em vez das
// cenas fixas do motor original.
//   index.html?w=1080&h=1920&proj=<slug>  → window.frame(t) devolve um JPEG dataURL
//   window.DUR                            → duração total em segundos
import * as THREE from 'three';
import { makeStickRig } from './stickrig.js';
import { makePost } from './post.js';
import { buildOffice } from './office.js';
import { LOOKS as LOOK_PRESETS, BASE_RIG, buildCast, buildShots } from './scene.js';

const Q = new URLSearchParams(location.search);
const WW = +(Q.get('w') || 1080), HH = +(Q.get('h') || 1920);
const PROJ = Q.get('proj') || '';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- roteiro ----------
const getJ = async (u) => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch { return null; } };
const scriptUrl = PROJ ? `/api/projects/${encodeURIComponent(PROJ)}/script.json` : './film/lines.json';
const SCRIPT = await getJ(scriptUrl);
if (!SCRIPT || !SCRIPT.lines?.length) {
  document.body.innerHTML = '<pre style="color:#f88;font:14px monospace;padding:20px">Roteiro não encontrado. Gere o roteiro e abra com ?proj=&lt;slug&gt;.</pre>';
  window.ready = false;
  throw new Error('sem roteiro');
}

const LINES = SCRIPT.lines || [];
const WORDS = SCRIPT.words || [];
const CASTDEF = SCRIPT.cast?.length ? SCRIPT.cast : [{ id: 'p1', nome: 'Protagonista' }];
const LOOK = SCRIPT.look || 'day';
const SET = SCRIPT.set || 'office';
const SHOW_CAPTIONS = SCRIPT.captions !== false;
const DUR = LINES[LINES.length - 1].end + 0.3;

const FL = LINES.map((l) => ({ start: l.start, end: l.end, text: l.text, words: [] }));
for (const w of WORDS) {
  let i = FL.findIndex((l) => w.start >= l.start - 0.06 && w.start < l.end + 0.06);
  if (i < 0) {
    let best = 0, bd = 1e9;
    FL.forEach((l, k) => { const d = Math.min(Math.abs(w.start - l.start), Math.abs(w.start - l.end)); if (d < bd) { bd = d; best = k; } });
    i = best;
  }
  FL[i].words.push({ w: w.w ?? w.word, t: w.start, e: w.end });
}

// ---------- renderer ----------
const canvas = document.createElement('canvas');
canvas.width = WW; canvas.height = HH;
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setSize(WW, HH, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, WW / HH, 0.03, 6000);
const hemi = new THREE.HemisphereLight('#fff3e2', '#b89a78', 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d4', 3.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ---------- motor de personagens ----------
const SR = await makeStickRig(scene);
const CAST = buildCast(SR, CASTDEF, THREE);
CAST.forEach((c) => scene.add(c.root));

// ---------- faces (mesmo desenho do motor original) ----------
const WH = '#ffffff', IK = '#2a1612', LW = 26, EX = 150;
const lidEyes = (g) => { for (const sd of [-1, 1]) { g.fillStyle = IK; g.beginPath(); g.ellipse(sd * EX, 0, 62, 46, sd * 0.1, 0, Math.PI * 2); g.fill(); g.fillStyle = WH; g.beginPath(); g.arc(sd * EX - 18, -14, 13, 0, Math.PI * 2); g.fill(); } };
const dots = (g, px = 0, py = 0, r = 1) => { g.fillStyle = IK; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * EX + px * 20, py * 20, 24 * r, 30 * r, 0, 0, 7); g.fill(); } };
const ringEyes = (g, pr = 22) => { for (const sd of [-1, 1]) { g.fillStyle = WH; g.strokeStyle = IK; g.lineWidth = 20; g.beginPath(); g.ellipse(sd * EX, -6, 68, 82, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = IK; g.beginPath(); g.arc(sd * EX, 0, pr, 0, 7); g.fill(); } };
const brows = (g, tilt = 0, y = -112, lw = 40) => { g.strokeStyle = IK; g.lineWidth = lw; g.lineCap = 'round'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 125, y + tilt * 34); g.quadraticCurveTo(sd * 200, y - 16 - tilt * 2, sd * 275, y - tilt * 34); g.stroke(); } };
const mFlat = (g, w = 55, y = 215) => { g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 8, w, y); g.stroke(); };
const mFrown = (g, w = 60, y = 225) => { g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 45, w, y); g.stroke(); };
const mSmile = (g, w = 70, y = 205, d = 0.5) => { g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + w * d * 2, w, y); g.stroke(); };
const mOpen = (g, w = 80, h = 95, y = 185) => { w *= 0.75; h *= 0.8; g.fillStyle = '#5c1212'; g.strokeStyle = IK; g.lineWidth = 14; g.beginPath(); g.moveTo(-w, y - 10); g.quadraticCurveTo(0, y - 24, w, y - 10); g.quadraticCurveTo(w * 0.8, y + h, 0, y + h); g.quadraticCurveTo(-w * 0.8, y + h, -w, y - 10); g.fill(); g.stroke(); };
const mO = (g, r = 30, y = 225) => { g.strokeStyle = IK; g.lineWidth = 24; g.beginPath(); g.ellipse(0, y, r, r * 1.2, 0, 0, 7); g.stroke(); };
const mWavy = (g, y = 225) => { g.strokeStyle = IK; g.lineWidth = 24; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(-72 + i * 24, y + (i % 2 ? -13 : 13)); g.stroke(); };
const happyEyes = (g) => { g.strokeStyle = IK; g.lineWidth = 30; g.lineCap = 'round'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * EX, 20, 52, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } };
const FACES = {
  calm: (g) => { lidEyes(g); mFrown(g, 45, 220); },
  happy: (g) => { lidEyes(g); mSmile(g, 80, 200, 0.6); },
  sad: (g) => { dots(g); brows(g, -0.5, -120, 34); mFrown(g, 55, 230); },
  angry: (g) => { dots(g); brows(g, 0.7, -100); mFlat(g, 55); },
  surprised: (g) => { ringEyes(g, 20); brows(g, -0.5, -150, 34); mO(g, 26, 235); },
  squint: (g) => { g.strokeStyle = IK; g.lineWidth = 30; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 55, 6); g.lineTo(sd * EX + 55, 0); g.stroke(); } brows(g, 0.4, -70); mFrown(g); },
  smug: (g) => { lidEyes(g); brows(g, 0.2, -86); g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-55, 205); g.quadraticCurveTo(10, 240, 75, 180); g.stroke(); },
  serious: (g) => { lidEyes(g); brows(g, 0.45, -88); mFlat(g, 50); },
  listen: (g) => { lidEyes(g); brows(g, 0.5, -84); mFlat(g, 34); },
  wide: (g) => { ringEyes(g, 20); brows(g, -0.5, -150, 34); mO(g, 26, 235); },
  pale: (g) => { ringEyes(g, 18); brows(g, -0.55, -152, 32); mWavy(g); },
  flat: (g) => { dots(g, 0, 0.2, 0.9); brows(g, -0.15); mFlat(g, 40); },
  talk: (g) => { dots(g); brows(g, 0.05); mOpen(g, 52, 62, 195); },
  laugh: (g) => { happyEyes(g); brows(g, -0.25, -120, 34); mOpen(g, 90, 105, 165); },
};
const FT = {};
for (const k in FACES) FT[k] = SR.faceTex((g) => FACES[k](g), false, true);
function setFace(c, mood) {
  const tex = FT[mood] || FT.calm;
  if (c.faceMesh) c.faceMesh.material.map = tex;
}

// ---------- post ----------
const post = makePost({ renderer, scene, camera, W: WW, H: HH, RAYS_GLSL: '' });
function setLook(n) {
  const l = LOOK_PRESETS[n] || LOOK_PRESETS.day;
  renderer.toneMappingExposure = l.exp;
  post.grade.uniforms.uSat.value = l.sat;
  post.grade.uniforms.uWarm.value = l.warm;
  post.grade.uniforms.uTeal.value = l.teal;
  post.grade.uniforms.uCon.value = l.con;
  post.grade.uniforms.uVig.value = 0.82;
  if (l.mul) post.grade.uniforms.uMul.value.set(...l.mul);
}
setLook(LOOK);

// ---------- ambiente ----------
const OFFICE = buildOffice(scene, { chao: 0 });
const FLOOR = 0;

// ---------- props 3D do projeto (GLBs CC0 do Mint) ----------
// O roteiro carrega modelosCustom: [{ nome, glbUrl, onde }]; o motor baixa
// cada GLB e posiciona na cena conforme "onde" (centro/fundo/esquerda/direita).
const PROPS = SCRIPT.props || [];
const PROP_POS = {
  centro: [0, 0, -2.2],
  fundo: [0, 0, -5.5],
  esquerda: [-3.2, 0, -3.5],
  direita: [3.2, 0, -3.5],
  mesa: [0, 0.78, -2.0],
};
const PROPS_PRONTOS = [];
try {
  if (PROPS.length) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    for (const p of PROPS) {
      try {
        const gltf = await loader.loadAsync(p.glbUrl);
        const obj = gltf.scene;
        // normaliza altura para ~0.8m e centraliza no chão
        const box = new THREE.Box3().setFromObject(obj);
        const h = box.max.y - box.min.y || 1;
        const k = Math.min(0.85 / h, 1.6);
        obj.scale.setScalar(k);
        obj.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(obj);
        const c = box2.getCenter(new THREE.Vector3());
        const [px, py, pz] = PROP_POS[p.onde || 'fundo'] || PROP_POS.fundo;
        obj.position.set(px - c.x * k, py - box2.min.y * k, pz - c.z * k);
        obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        scene.add(obj);
        PROPS_PRONTOS.push({ nome: p.nome, obj });
      } catch (e) {
        console.log('prop falhou:', p.nome, String(e.message || e).slice(0, 80));
      }
    }
  }
} catch (e) {
  console.log('props: erro no carregamento', String(e.message || e).slice(0, 80));
}
for (const c of CAST) { c.root.position.set(0, FLOOR, 0); c.root.rotation.order = 'YXZ'; }

function resetScene() {
  scene.background = new THREE.Color('#f3e9d6');
  for (const c of CAST) { c.root.visible = true; c.root.position.set(0, FLOOR, 0); c.root.rotation.set(0, 0, 0); }
}

// ---------- helpers ----------
function place(c, x, z, ry = 0, y) {
  c.root.visible = true;
  c.root.rotation.set(0, ry, 0);
  c.root.position.set(x, y ?? FLOOR, z);
  c.root.updateMatrixWorld(true);
}
// Micro-movimento contínuo (estilo RicksClips): respiração, peso balançando,
// cabeça em deriva — determinístico a partir de t, então stills e export batem.
function microMotion(c, t) {
  const p = c.phase || 0;
  const resp = Math.sin((t * (Math.PI * 2)) / 3.6 + p) * 0.006;             // ciclo 3.6 s
  const peso = Math.sin((t * Math.PI * 2) / 5.3 + p * 1.7) * 0.004
             + Math.sin((t * Math.PI * 2) / 2.3 + p * 2.9) * 0.002;         // dois períodos
  const cabeca = Math.sin((t * Math.PI * 2) / 7.1 + p * 3.1) * 0.02;        // deriva lenta
  const spine = c.bone?.('Spine1'), head = c.bone?.('Head');
  if (spine) spine.position.y += resp + peso;
  if (head) head.rotation.y += cabeca * 0.5;
}
function idle(c, t) {
  try { SR.clipAt(c, 'idle', t + c.phase * 3); } catch {}
  try { microMotion(c, t); } catch {}
}
let focus = V(0, 1.2, 0);
function look(p, tg, fov = 45, roll = 0) {
  camera.position.copy(p);
  camera.up.set(0, 1, 0);
  camera.lookAt(tg);
  if (roll) camera.rotateZ(roll);
  camera.fov = fov;
  camera.aspect = WW / HH;
  camera.updateProjectionMatrix();
  focus = tg.clone();
}
const dof = (dist, a = 0.01) => {
  post.bokeh.enabled = true;
  post.bokeh.uniforms.focus.value = dist;
  post.bokeh.uniforms.aperture.value = a;
};

// ---------- cenas ----------
const SHOTS = buildShots({ lines: LINES, cast: CAST, place, face: setFace, idle, look, dof, clamp, lerp, eio, V });
const shotAt = (t) => { let s = SHOTS[0]; for (const x of SHOTS) { if (t >= x.t0) s = x; else break; } return s; };

// ---------- legenda ----------
const out2 = document.createElement('canvas');
out2.width = WW; out2.height = HH;
const g2 = out2.getContext('2d');
function captionAt(t) {
  const line = FL.find((l) => t >= l.start && t <= l.end + 0.1);
  if (!line) return '';
  const w = line.words.find((x) => t >= x.t && t < x.e + 0.12);
  return w ? w.w : line.words.length ? line.words[line.words.length - 1].w : '';
}
function drawCaption(text) {
  if (!text) return;
  const fs = Math.round(HH * 0.05);
  g2.font = `900 ${fs}px "Anton", "Inter", system-ui, sans-serif`;
  g2.textAlign = 'center';
  g2.textBaseline = 'middle';
  const x = WW / 2, y = HH * 0.855;
  g2.lineWidth = fs * 0.24;
  g2.strokeStyle = '#0a0a0a';
  g2.lineJoin = 'round';
  g2.strokeText(text, x, y);
  g2.fillStyle = '#ffffff';
  g2.fillText(text, x, y);
}

// ---------- render ----------
function render(t) {
  resetScene();
  shotAt(t).fn(t);
  CAST.forEach((c) => { try { SR.updateLimbs(c); } catch {} });
  post.render();
  g2.clearRect(0, 0, WW, HH);
  g2.drawImage(canvas, 0, 0);
  if (SHOW_CAPTIONS) drawCaption(captionAt(t));
  return out2.toDataURL('image/jpeg', 0.92);
}

window.DUR = Math.min(DUR, +(Q.get('dur') || 1e9));
window.frame = render;
window.FL = FL;
window.ready = true;

// ---------- revisão do elenco ----------
if (Q.has('viewer')) {
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  document.body.style.overflow = 'hidden';
  CAST.forEach((c, i) => { place(c, (i - (CAST.length - 1) / 2) * 1.3, 0); setFace(c, 'calm'); idle(c, 0); });
  look(V(0, 1.5, 5.5), V(0, 1.2, 0), 40);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.2, 0);
  const loop = () => { controls.update(); post.render(); requestAnimationFrame(loop); };
  loop();
}
