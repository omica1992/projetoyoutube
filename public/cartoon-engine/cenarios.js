// Cenários e elementos do projeto Cartoon.
// Convenção: o palco fica na origem (chão y = 0), os personagens ficam ao longo de x,
// a câmera fica do lado +z olhando para -z. O fundo de cada cenário fica em -z.
import * as THREE from './lib/three.module.js';

export const INTERIORES = ['casa', 'escritorio', 'laboratorio', 'escola', 'hospital', 'cozinha', 'salao', 'academia', 'oficina', 'tribunal'];
export function construir(nome, K, ELEMENTOS = [], semente = 0, spec = null) {
  const { add, tbox, box, M, P, T, toon, texM, world, scene, rx } = K;
  const anims = [];            // funções (f, W) chamadas a cada quadro
  const extra = { interior: false, agua: null };
  // semente do vídeo: cada vídeo monta o cenário com layout, cores e objetos diferentes (antes todo vídeo de "cidade" era igual)
  const r = P.rng(nome.length * 97 + 13 + (semente >>> 0) * 7919);
  const pick = (lista) => lista[Math.floor(r() * lista.length)];
  const lado = r() < 0.5 ? 1 : -1;  // espelha a mobília de um vídeo para outro
  const Mt = (c, rpx = 1, rpy = 1) => texM(c, rpx, rpy);

  // ---------- peças reutilizáveis ----------
  const chao = (mat, w = 400, d = 400, y = 0) => { const g = add(new THREE.PlaneGeometry(w, d), mat, 0, y, 0, world, { cast: false }); g.rotation.x = -Math.PI / 2; return g; };
  const colinas = (n = 14, cor1 = M.hill, cor2 = M.hillFar, raio = 170) => {
    for (let i = 0; i < n; i++) { const a = Math.PI * (1.05 + r() * 0.9), d = raio + r() * 150; const h = add(new THREE.SphereGeometry(40 + r() * 40, 20, 10), i % 2 ? cor1 : cor2, Math.cos(a) * d, -14, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.45 + r() * 0.3; }
  };
  const montanhas = (n = 10) => {
    for (let i = 0; i < n; i++) { const a = Math.PI * (1.0 + r()), d = 520 + r() * 200, hh = 120 + r() * 120, rr = 110 + r() * 70; const g = new THREE.Group(); g.position.set(Math.cos(a) * d, -5, Math.sin(a) * d); world.add(g); add(new THREE.ConeGeometry(rr, hh, 7), M.mount, 0, hh / 2, 0, g, { cast: false }); add(new THREE.ConeGeometry(rr * 0.3, hh * 0.3, 7), M.snow, 0, hh * 0.86, 0, g, { cast: false }); }
  };
  const arvore = (x, z, h = 5, tipo = r() < 0.5 ? 'redonda' : 'cipreste', parent = world) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    if (tipo === 'cipreste') { add(new THREE.CylinderGeometry(0.15, 0.2, 1, 6), M.trunk, 0, 0.5, 0, g); const c = add(new THREE.SphereGeometry(1, 10, 10), M.cypress, 0, 0.9 + h / 2, 0, g); c.scale.set(0.95, h / 2, 0.95); }
    else if (tipo === 'palmeira') { const t = add(new THREE.CylinderGeometry(0.16, 0.24, h, 7), M.trunk, 0, h / 2, 0, g); t.rotation.z = 0.12; for (let i = 0; i < 6; i++) { const f = add(new THREE.ConeGeometry(0.35, 2.6, 4), M.pine, 0.3 + Math.cos(i) * 0.9, h + 0.1, Math.sin(i) * 0.9, g); f.rotation.set(Math.sin(i) * 1.2, 0, -Math.cos(i) * 1.2); } }
    else { add(new THREE.CylinderGeometry(0.2, 0.3, h * 0.55, 6), M.trunk, 0, h * 0.27, 0, g); const c = add(new THREE.SphereGeometry(1, 12, 9), M.pine, 0, h * 0.7, 0, g); c.scale.set(h * 0.38, h * 0.34, h * 0.38); }
    return g;
  };
  const casaTelhado = (x, z, w, d, h, rot, mat = M.plaster, parent = world) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; parent.add(g);
    add(tbox(w, h, d, 2), mat, 0, h / 2, 0, g);
    const rf = add(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, 1.8, 4), M.roof, 0, h + 0.9, 0, g); rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414);
    add(box(1.1, 2.4, 0.1), M.door, 0, 1.2, d / 2 + 0.03, g, { cast: false });
    for (const s of [-1, 1]) add(box(0.8, 0.9, 0.1), M.window, s * w * 0.3, h * 0.62, d / 2 + 0.03, g, { cast: false });
    return g;
  };
  const janelasLuz = []; // janelas que acendem à noite
  const MJan = new THREE.MeshBasicMaterial({ color: '#2b2430' });
  const predio = (x, z, w, d, h, corMat, parent = world) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    add(tbox(w, h, d, 3), corMat, 0, h / 2, 0, g);
    add(tbox(w + 0.3, 0.35, d + 0.3, 2), M.marbleTop, 0, h + 0.17, 0, g);
    const cols = Math.max(2, Math.floor(w / 1.8)), rows = Math.max(1, Math.floor((h - 1.5) / 2.4));
    for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) {
      const jx = -w / 2 + (k + 0.5) * w / cols, jy = 3.2 + i * 2.4; if (jy > h - 0.8) continue;
      const m = add(box(0.95, 1.25, 0.06), MJan, jx, jy, d / 2 + 0.03, g, { cast: false }); m.userData.acesa = r() < 0.55; janelasLuz.push(m);
    }
    add(box(1.6, 2.6, 0.08), M.door, 0, 1.3, d / 2 + 0.04, g, { cast: false });
    return g;
  };
  const poste = (x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g); add(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 8), M.iron, 0, 2.3, 0, g); add(box(0.9, 0.08, 0.08), M.iron, 0.4, 4.55, 0, g); const l = add(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff4cf' }), 0.82, 4.42, 0, g, { cast: false }); l.userData.ndSkip = false; return g; };
  const mesa = (x, z, w = 1.8, d = 0.9, h = 0.85, mat = M.wood, parent = world) => { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g); add(tbox(w, 0.08, d, 1), mat, 0, h, 0, g); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(0.07, h, 0.07), M.iron, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08), g); return g; };
  const computador = (x, y, z, parent = world) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); add(box(0.75, 0.48, 0.05), toon({ color: '#2b2d3a' }), 0, 0.42, 0, g); add(box(0.66, 0.38, 0.01), new THREE.MeshBasicMaterial({ color: '#8fd0ff' }), 0, 0.43, 0.03, g, { cast: false }); add(box(0.08, 0.18, 0.08), M.iron, 0, 0.09, -0.02, g); add(box(0.5, 0.02, 0.18), toon({ color: '#3a3d48' }), 0, 0.01, 0.25, g); return g; };
  const vaso = (x, z, h = 1.0) => { const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g); add(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 10), toon({ color: '#c46a3c' }), 0, 0.2, 0, g); const f = add(new THREE.SphereGeometry(0.45, 10, 8), M.bush, 0, 0.4 + h * 0.4, 0, g); f.scale.y = h; return g; };
  const quadroParede = (x, y, z, w, h, canvas, parent = world, rotY = 0) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ gradientMap: K.grad, map: P.tex(canvas) }), x, y, z, parent, { cast: false }); m.rotation.y = rotY; return m; };
  const estante = (x, z, rotY = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; world.add(g); add(tbox(1.6, 2.2, 0.4, 1), M.wood, 0, 1.1, 0, g); const cores = ['#b5482e', '#3c7ad9', '#e2b13a', '#4f8a3a', '#8a3fb8']; for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) add(box(0.14, 0.38 + r() * 0.1, 0.3), toon({ color: cores[(i + k) % 5] }), -0.6 + k * 0.19, 0.3 + i * 0.5, 0.06, g); return g; };
  const salaParedes = (corParede, piso, w = 14, d = 10, h = 4.2) => {
    extra.interior = true;
    chao(piso, w, d + 14, 0).position.z = 3;
    const pw = Mt(P.parede(5, corParede), w / 3, h / 3);
    add(tbox(w, h, 0.3, 3), pw, 0, h / 2, -d / 2, world);
    for (const s of [-1, 1]) add(tbox(0.3, h, d + 12, 3), pw, s * w / 2, h / 2, 1, world);
    add(tbox(w, 0.18, 0.06, 1), M.wood, 0, 0.09, -d / 2 + 0.18, world, { cast: false });
    // céu escuro/sólido atrás (fora da sala ninguém vê)
    return { w, d, h };
  };
  const janelaParede = (x, y, z, w = 2.4, h = 1.8) => { // janela com vista clara (sem iluminação: parece luz de fora)
    const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
    const vista = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#cfe6ff' }), 0, 0, 0.17, g, { cast: false });
    vista.userData.vista = true; janelasLuz.push(vista);
    add(box(w + 0.2, 0.12, 0.12), M.wood, 0, h / 2, 0.2, g); add(box(w + 0.2, 0.12, 0.22), M.wood, 0, -h / 2, 0.24, g);
    for (const s of [-1, 0, 1]) add(box(0.1, h, 0.12), M.wood, s * w / 2, 0, 0.2, g);
    add(box(w, 0.06, 0.08), M.wood, 0, 0.1, 0.2, g);
    return g;
  };

    // MODELADOR: objeto que não existe na biblioteca vira um conjunto de formas descrito pela IA
    // (ilha, robô gigante, nave, estátua de dragão…). Medidas em metros; o objeto nasce com a base no chão (y = 0) e o centro em x = z = 0.
  const modelar = (o) => {
      const gm = new THREE.Group(); let raio = 0.6, alt = 0.5;
      const hx_ = (c) => corEstilo(c);
      for (const pt of (o.partes || []).slice(0, 24)) {
        const [w, h, d] = (pt.tam || [1, 1, 1]).map((v) => Math.max(0.05, Math.min(80, Number(v) || 1)));
        const [x, y, z] = (pt.pos || [0, 0, 0]).map((v) => Math.max(-80, Math.min(80, Number(v) || 0)));
        const mat = pt.transparente ? toon({ color: hx_(pt.cor), transparent: true, opacity: 0.45, side: THREE.DoubleSide }) : matEstilo(pt.cor, Math.max(w, h, d), Math.round(x * 7 + z * 3 + w * 11));
        let geo;
        switch (pt.forma) {
          case 'cilindro': geo = new THREE.CylinderGeometry(w / 2, w / 2, h, 20); break;
          case 'cone': geo = new THREE.ConeGeometry(w / 2, h, 20); break;
          case 'esfera': geo = new THREE.SphereGeometry(0.5, 20, 14); break;
          case 'anel': geo = new THREE.TorusGeometry(w / 2, Math.max(0.03, Math.min(w, h) / 8), 10, 28); break;
          case 'placa': geo = new THREE.BoxGeometry(w, 0.04, d); break;
          default: geo = tbox(w, h, d, 2);  // caixa com a textura em escala de mundo, como as peças do cenário
        }
        const m = add(geo, mat, x, y, z, gm, { cast: pt.transparente !== true });
        if (pt.forma === 'esfera') m.scale.set(w, h, d);
        const rt = (pt.rot || [0, 0, 0]).map((v) => (Number(v) || 0) * Math.PI / 180); m.rotation.set(rt[0], rt[1], rt[2]);
        if (pt.brilho) { m.material = new THREE.MeshBasicMaterial({ color: corEstilo(pt.cor, true) }); m.userData.ndSkip = false; }
        raio = Math.max(raio, Math.hypot(x, z) + Math.max(w, d) / 2); alt = Math.max(alt, y + h / 2);
      }
      return { gm, raio, alt };
    };

  // ---------- ESTILO DO CARTOON: tudo o que a IA cria passa por aqui (cor da paleta + textura pintada) ----------
  // nada de branco estourado, preto puro ou neon chapado; superfícies grandes ganham a textura pintada do material.
  const hexHsl = (hex) => { const n = parseInt(hex.slice(1), 16), R_ = (n >> 16 & 255) / 255, G_ = (n >> 8 & 255) / 255, B_ = (n & 255) / 255; const mx = Math.max(R_, G_, B_), mn = Math.min(R_, G_, B_), l = (mx + mn) / 2; let h = 0, sa = 0;
    if (mx !== mn) { const d = mx - mn; sa = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === R_ ? (G_ - B_) / d + (G_ < B_ ? 6 : 0) : mx === G_ ? (B_ - R_) / d + 2 : (R_ - G_) / d + 4; h *= 60; }
    return [h, sa * 100, l * 100]; };
  const hslHex = (h, sa, l) => '#' + new THREE.Color().setHSL(h / 360, sa / 100, l / 100).getHexString();
  const corEstilo = (hex, brilho = false) => {
    if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return '#9aa3ad';
    let [h, sa, l] = hexHsl(hex);
    if (brilho) { sa = Math.min(sa, 88); l = Math.max(48, Math.min(72, l)); }
    else { sa = Math.min(sa, 66); l = Math.max(20, Math.min(84, l)); }
    return hslHex(h, sa, l);
  };
  const matEstilo = (hex, tamanho = 1, semente_ = 1) => {
    const c = corEstilo(hex), [h, sa, l] = hexHsl(c);
    if (tamanho < 1.6) return toon({ color: c });  // peça pequena: cor lisa com o sombreamento toon
    const rp = Math.max(1, Math.round(tamanho / 3));
    if (h >= 28 && h <= 58 && sa >= 22 && l >= 55) return Mt(P.areia(37 + semente_ % 5), rp, rp);                       // areia / terra clara
    if (h >= 70 && h <= 165 && sa >= 22) { const g = M.grass.clone(); g.map = M.grass.map.clone(); g.map.repeat.set(rp, rp); g.map.needsUpdate = true; g.color = new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.35); return g; }
    if (h >= 12 && h <= 42 && l < 46 && sa >= 20) return Mt(P.planks(3 + semente_ % 5), rp, rp);                         // marrom escuro = madeira
    return toon({ color: c });  // objeto fabricado (metal, plástico, pintura): cor lisa com sombreamento toon, como carro e foguete
  };

  // ---------- água (litoral, lago) ----------
  const fazerAgua = (w, d, x, z) => {
    const U = { t: { value: 0 }, deep: { value: new THREE.Color('#2f6f8f') }, shal: { value: new THREE.Color('#5fa8bf') }, glint: { value: new THREE.Color('#e9f6ff') } };
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U }, fog: true,
      vertexShader: `#include <fog_pars_vertex>
        varying vec3 vW; uniform float t; void main(){ vec3 p = position; vec4 w = modelMatrix*vec4(p,1.); w.y += sin(w.x*.35 + t*1.3)*.06 + sin(w.z*.5 - t)*.05; vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `#include <fog_pars_fragment>
        uniform float t; uniform vec3 deep, shal, glint; varying vec3 vW;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec2 p = vW.xz*vec2(.18,.3) + vec2(t*.08, t*.05);
          float n = noise(p)*.6 + noise(p*2.3+7.)*.4; vec3 c = mix(deep, shal, .3 + .45*n);
          float streak = smoothstep(.74,.8, noise(vW.xz*vec2(.5,.9) + vec2(t*.2, 0.)));
          c = mix(c, glint, streak*.7); gl_FragColor = vec4(c,1.);
          #include <fog_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 80, 40), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.05, z);
    m.userData.nd = K.waterNd; m.receiveShadow = false; scene.add(m);
    extra.agua = U; anims.push((f) => { U.t.value = f / 30; });
    return m;
  };

  // ================= CENÁRIOS =================
  switch (nome) {
    case 'cidade': {
      chao(Mt(P.calcada(22), 100, 100), 400, 400);                             // calçada sob o palco
      const rua = add(new THREE.PlaneGeometry(400, 9), Mt(P.asfalto(21), 60, 1.4), 0, 0.02, -8.5, world, { cast: false }); rua.rotation.x = -Math.PI / 2;
      for (let x = -60; x < 60; x += 4) { const f = add(new THREE.PlaneGeometry(1.8, 0.18), toon({ color: '#f2e6b4' }), x, 0.03, -8.5, world, { cast: false }); f.rotation.x = -Math.PI / 2; }
      add(tbox(400, 0.18, 0.3, 2), M.marbleTop, 0, 0.09, -3.9, world, { cast: false }); add(tbox(400, 0.18, 0.3, 2), M.marbleTop, 0, 0.09, -13.1, world, { cast: false });
      const cores = [M.plaster, M.plaster2, Mt(P.tijolo(23), 1, 1), Mt(P.parede(24, [30, 45, 70]), 1, 1), Mt(P.parede(29, [200, 25, 72]), 1, 1), Mt(P.tijolo(31, 25), 1, 1)];
      let x = -40; while (x < 40) { const w = 5 + r() * 4, h = 7 + r() * 12; predio(x + w / 2, -17 - r() * 1.5, w, 6, h, cores[Math.floor(r() * cores.length)]); x += w + 0.3; }
      x = -40; while (x < 40) { const w = 6 + r() * 5, h = 14 + r() * 22; predio(x + w / 2, -32 - r() * 6, w, 8, h, cores[Math.floor(r() * cores.length)]); x += w + 1; }
      for (const px of [-9, 0.5, 10]) poste(px, -3.3);
      for (const px of [-5, 6]) { arvore(px, -3.2, 3.6, 'redonda'); add(tbox(1.1, 0.25, 1.1, 1), M.stone, px, 0.12, -3.2, world); }
      for (const px of [-14, 14]) { predio(px + Math.sign(px) * 3, 1.5, 6, 6, 10 + r() * 6, cores[Math.floor(r() * cores.length)]).rotation.y = Math.sign(px) * Math.PI / 2; }
      colinas(8); montanhas(6);
      break;
    }
    case 'casa': {
      const S = salaParedes(pick([[35, 45, 80], [200, 30, 82], [120, 22, 78], [15, 40, 84], [265, 18, 82], [50, 35, 86]]), Mt(P.planks(3 + Math.floor(r() * 5)), 3, 3), 14, 9);
      M.plank.map.rotation = Math.PI / 2;
      janelaParede(-3 * lado, 2.2, -S.d / 2, 2.6, 1.9); janelaParede(3.4 * lado, 2.2, -S.d / 2, 1.6, 1.9);
      // sofá (cor e lado mudam a cada vídeo)
      const sofa = new THREE.Group(); sofa.position.set(-0.3 * lado, 0, -3.4); world.add(sofa); const cs = toon({ color: pick(['#7a5ac9', '#c0503b', '#3f7a6a', '#d99a3a', '#4a6fb5', '#8a8f99']) });
      add(tbox(3.4, 0.5, 1.0, 1), cs, 0, 0.35, 0, sofa); add(tbox(3.4, 0.9, 0.25, 1), cs, 0, 0.9, -0.42, sofa); for (const s of [-1, 1]) add(tbox(0.3, 0.7, 1.0, 1), cs, s * 1.7, 0.55, 0, sofa);
      const tapete = add(new THREE.PlaneGeometry(4.5, 3), Mt(P.carpete(27 + Math.floor(r() * 9), [pick([10, 30, 200, 340, 120]), 45, 55]), 1, 1), 0, 0.012, -1.5, world, { cast: false }); tapete.rotation.x = -Math.PI / 2;
      mesa(0, -1.8, 1.4, 0.7, 0.45);
      add(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), M.iron, 3.6 * lado, 0.9, -3.6, world); add(new THREE.ConeGeometry(0.35, 0.4, 10, 1, true), toon({ color: '#f2e2b0', side: THREE.DoubleSide }), 3.6 * lado, 1.9, -3.6, world);
      estante(-5.6 * lado, -2.5, Math.PI / 2 * lado); vaso(5.5 * lado, -3.8, 1.3); if (r() < 0.6) vaso(-5.4 * lado, 1.5, 1.0);
      quadroParede(0.3, 2.7, -S.d / 2 + 0.17, 1.4, 1.0, P.marble(3 + Math.floor(r() * 9)));
      add(box(1.2, 2.5, 0.1), M.door, 5.0 * lado, 1.25, -S.d / 2 + 0.17, world, { cast: false });
      break;
    }
    case 'escritorio': {
      const S = salaParedes(pick([[210, 15, 85], [30, 20, 86], [160, 15, 84], [0, 0, 88]]), Mt(P.carpete(30, [pick([215, 0, 150, 30]), 18, 45]), 4, 4), 16, 10);
      for (const jx of [-5, -1.6, 1.8, 5.2]) janelaParede(jx, 2.3, -S.d / 2, 2.6, 1.6);
      const corMesa = toon({ color: pick(['#d9d2c4', '#8a6a4a', '#f2f2ee', '#3a3d48']) });
      for (const [mx, mz] of [[-3.5, -3.2], [3.5, -3.2], [-5.5, 0.2], [5.5, 0.2]]) { if (r() < 0.15) continue; mesa(mx, mz, 2, 0.9, 0.85, corMesa); computador(mx, 0.89, mz - 0.15); const cad = add(tbox(0.55, 0.1, 0.55, 1), toon({ color: '#2b2d3a' }), mx, 0.5, mz + 0.7, world); add(tbox(0.55, 0.6, 0.08, 1), toon({ color: '#2b2d3a' }), mx, 0.85, mz + 0.98, world); }
      quadroParede(0, 2.5, -S.d / 2 + 0.17, 2.2, 1.2, P.placaTexto(pick(['META', 'FOCO', 'VENDAS', 'EQUIPE', '2026', 'LUCRO']), '#f7f7f2', pick(['#3c7ad9', '#c0392b', '#2a9d8f', '#d9822b'])));
      vaso(-7.2, -4.3, 1.4); vaso(7.2, -4.3, 1.4); estante(7.6 * lado, -1.5, -Math.PI / 2 * lado);
      break;
    }
    case 'laboratorio': {
      const S = salaParedes([180, 18, 86], Mt(P.azulejo(25, [pick([190, 150, 60, 210]), 15, 88]), 6, 6), 14, 10);
      const azul = Mt(P.azulejo(32, [185, 25, 80]), 5, 1.4);
      add(tbox(14, 1.6, 0.06, 2), azul, 0, 0.8, -S.d / 2 + 0.17, world, { cast: false });
      quadroParede(-2.5 * lado, 2.6, -S.d / 2 + 0.17, 3.2, 1.6, P.quadroNegro(pick(['E = mc²', 'H₂O', 'DNA', 'C₆H₁₂O₆', 'F = m·a', '?!'])));
      janelaParede(3.6, 2.5, -S.d / 2, 2.0, 1.4);
      const cores = ['#7ee08f', '#ff7aa8', '#7fc8ff', '#f2d36b', '#c49bff'];
      for (const bx of [-4, 0, 4]) {
        mesa(bx, -3.4, 2.6, 0.9, 0.95, toon({ color: '#eceff2' }));
        for (let i = 0; i < 4; i++) { const c = cores[(i + bx + 8) % 5]; const fr = add(new THREE.CylinderGeometry(0.09, 0.14, 0.32, 10), toon({ color: c, transparent: true, opacity: 0.9 }), bx - 0.9 + i * 0.6, 1.15, -3.4 + (i % 2) * 0.2, world); fr.castShadow = false; add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), toon({ color: '#dfe9f0' }), bx - 0.9 + i * 0.6, 1.38, -3.4 + (i % 2) * 0.2, world); }
      }
      const maq = new THREE.Group(); maq.position.set(-5.8, 0, -1); world.add(maq); add(tbox(1.2, 2.2, 1.2, 1), toon({ color: '#9aa3ad' }), 0, 1.1, 0, maq);
      const luzes = []; for (let i = 0; i < 6; i++) luzes.push(add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: cores[i % 5] }), 0.62, 1.2 + (i % 3) * 0.25, -0.3 + Math.floor(i / 3) * 0.4, maq, { cast: false }));
      anims.push((f) => luzes.forEach((l, i) => { l.visible = ((f / 8 + i * 1.7) | 0) % 3 !== 0; }));
      estante(6.2, -2, -Math.PI / 2);
      break;
    }
    case 'campo': {
      const g = M.grass.clone(); g.map = M.grass.map.clone(); g.map.repeat.set(60, 60); g.map.needsUpdate = true; chao(g, 600, 600);
      const trilha = add(new THREE.PlaneGeometry(2.6, 300), Mt(P.dirt(7), 1, 60), 2.5, 0.02, -60, world, { cast: false }); trilha.rotation.x = -Math.PI / 2; trilha.rotation.z = 0.08;
      for (let i = 0; i < 46; i++) { const ax = (r() - 0.5) * 120, az = -6 - r() * 90; if (Math.abs(ax - 2.5) < 3) continue; arvore(ax, az, 4 + r() * 4); }
      for (let i = 0; i < 18; i++) add(new THREE.SphereGeometry(0.6 + r() * 0.6, 10, 8), M.bush, (r() - 0.5) * 30, 0.25, -3 - r() * 14, world).scale.y = 0.7;
      for (let x = -14; x < -3; x += 2.2) { add(tbox(0.14, 1.1, 0.14, 1), M.beam, x, 0.55, -4.5, world); } add(tbox(11, 0.12, 0.08, 2), M.beam, -8.5, 0.85, -4.5, world); add(tbox(11, 0.12, 0.08, 2), M.beam, -8.5, 0.45, -4.5, world);
      casaTelhado(-12, -16, 6, 5, 3.6, 0.25);
      colinas(16); montanhas(12);
      break;
    }
    case 'vila': {
      chao(Mt(P.dirt(7), 40, 40), 400, 400);
      const praca = add(new THREE.CircleGeometry(9, 40), Mt(P.stone(4, 36, 14, 66, 96, 48), 6, 6), 0, 0.015, -2, world, { cast: false }); praca.rotation.x = -Math.PI / 2;
      const pp = [[-9, -12, 0.3], [-2, -15, 0], [5.5, -13, -0.2], [12, -9, -0.6], [-14, -5, 0.9], [14, -2, -1.1], [-17, 3, 1.4], [17, 5, -1.5]];
      pp.forEach(([x, z, rr], i) => casaTelhado(x, z, 4.5 + r() * 2, 4 + r() * 2, 3.4 + r() * 2, rr, i % 2 ? M.plaster : M.plaster2));
      const poco = new THREE.Group(); poco.position.set(-4.5, 0, -5.5); world.add(poco); add(new THREE.CylinderGeometry(0.9, 0.95, 0.9, 16, 1, true), M.stone, 0, 0.45, 0, poco); for (const s of [-1, 1]) add(tbox(0.15, 1.9, 0.15, 1), M.beam, s * 0.8, 0.95, 0, poco); add(new THREE.ConeGeometry(1.3, 0.7, 4), M.roof, 0, 2.2, 0, poco).rotation.y = Math.PI / 4;
      for (let i = 0; i < 20; i++) { const a = r() * Math.PI + Math.PI, d = 24 + r() * 40; arvore(Math.cos(a) * d, Math.sin(a) * d, 5 + r() * 3, r() < 0.6 ? 'cipreste' : 'redonda'); }
      colinas(14); montanhas(10);
      break;
    }
    case 'litoral': {
      // a praia vai de z = -6 para a frente; atrás é mar
      const ar = Mt(P.areia(26), 40, 20); const praia = chao(ar, 400, 200); praia.position.z = 94;
      fazerAgua(900, 700, 0, -356);
      const borda = add(new THREE.PlaneGeometry(400, 1.2), toon({ color: '#f4f1ea' }), 0, 0.01, -6.2, world, { cast: false }); borda.rotation.x = -Math.PI / 2;
      for (let i = 0; i < 14; i++) { const p = add(new THREE.DodecahedronGeometry(0.6 + r() * 1.4, 0), M.stone, (r() - 0.5) * 60, 0.2, -7 - r() * 30, world); p.scale.y = 0.6; p.rotation.y = r() * 6; }
      const pier = new THREE.Group(); pier.position.set(-9, 0, -6); world.add(pier); add(tbox(2.4, 0.2, 18, 1), Mt(P.planks(5), 1, 6), 0, 0.6, -9, pier); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), M.beam, s * 1.1, -0.3, -1 - i * 3.2, pier);
      for (const px of [8, 12, -15]) arvore(px, -2 - r() * 3, 5, 'palmeira');
      colinas(6, M.hill, M.hillFar, 420); montanhas(5);
      break;
    }
    // ---------- cenários novos (2026-11-30): mais lugares para as histórias ----------
    case 'escola': {
      const S = salaParedes(pick([[95, 25, 80], [40, 45, 84], [200, 25, 84], [15, 30, 86]]), Mt(P.planks(11 + Math.floor(r() * 4)), 3, 3), 16, 10);
      quadroParede(0, 2.45, -S.d / 2 + 0.17, 5.2, 1.8, P.quadroNegro(pick(['2 + 2 = ?', 'A B C', 'HISTÓRIA', 'x² = 9', 'PROVA HOJE', 'CIÊNCIAS'])));
      add(tbox(5.6, 0.12, 0.25, 1), M.wood, 0, 1.48, -S.d / 2 + 0.3, world);
      for (const jx of [-6.3, 6.3]) janelaParede(jx, 2.4, -S.d / 2, 2.0, 1.6);
      const relogio = add(new THREE.CircleGeometry(0.32, 24), toon({ color: '#f7f4ea' }), 3.6 * lado, 3.4, -S.d / 2 + 0.18, world, { cast: false });
      add(box(0.03, 0.22, 0.02), M.iron, 3.6 * lado, 3.46, -S.d / 2 + 0.2, world, { cast: false });
      const corCart = toon({ color: pick(['#c8913a', '#8a5a3a', '#4f7fb8', '#5d8a3a']) });
      const carteira = (x, z) => { mesa(x, z, 0.9, 0.55, 0.72, corCart); const c = add(tbox(0.45, 0.07, 0.42, 1), toon({ color: '#3a3f52' }), x, 0.42, z + 0.5, world); add(tbox(0.45, 0.45, 0.06, 1), toon({ color: '#3a3f52' }), x, 0.68, z + 0.7, world); };
      for (const z of [-2.6, -0.9]) for (const x of [-5.6, -3.4, 3.4, 5.6]) carteira(x, z);
      mesa(-4.6 * lado, -4.0, 1.8, 0.8, 0.85, M.wood); add(new THREE.SphereGeometry(0.22, 14, 10), toon({ color: '#3c7ad9' }), -4.2 * lado, 1.1, -4.0, world);
      estante(7.6 * lado, -1.8, -Math.PI / 2 * lado);
      break;
    }
    case 'hospital': {
      const S = salaParedes(pick([[175, 20, 88], [200, 15, 90], [140, 15, 88]]), Mt(P.azulejo(33, [180, 8, 90]), 6, 6), 14, 10);
      add(tbox(14, 0.18, 0.06, 1), toon({ color: pick(['#2a9d8f', '#3c7ad9', '#7ab8a8']) }), 0, 1.1, -S.d / 2 + 0.17, world, { cast: false });
      janelaParede(-3.6 * lado, 2.4, -S.d / 2, 2.2, 1.5);
      quadroParede(0.6 * lado, 2.9, -S.d / 2 + 0.17, 0.9, 0.9, P.placaTexto('+', '#ffffff', '#c0392b'));
      const leito = new THREE.Group(); leito.position.set(3.8 * lado, 0, -3.1); world.add(leito); const cinza = toon({ color: '#c9d0d6' });
      add(tbox(2.3, 0.12, 1.1, 1), cinza, 0, 0.62, 0, leito); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(0.06, 0.62, 0.06), M.iron, sx * 1.05, 0.31, sz * 0.48, leito);
      add(tbox(2.2, 0.16, 1.05, 1), toon({ color: '#f7f7f4' }), 0, 0.76, 0, leito); add(tbox(1.3, 0.1, 1.08, 1), toon({ color: '#9fc8e8' }), 0.4, 0.86, 0, leito); add(tbox(0.12, 0.9, 1.1, 1), cinza, -1.15, 0.95, 0, leito);
      const mon = new THREE.Group(); mon.position.set(5.6 * lado, 0, -3.6); world.add(mon); add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), M.iron, 0, 0.8, 0, mon);
      add(box(0.7, 0.5, 0.12), toon({ color: '#2b2d3a' }), 0, 1.7, 0, mon); const tela = add(box(0.58, 0.38, 0.02), new THREE.MeshBasicMaterial({ color: '#0f2a1e' }), 0, 1.7, 0.07, mon, { cast: false });
      const linha = add(box(0.5, 0.025, 0.01), new THREE.MeshBasicMaterial({ color: '#5cff8a' }), 0, 1.7, 0.085, mon, { cast: false });
      anims.push((f) => { linha.position.y = 1.7 + (((f % 24) < 3) ? 0.09 : 0); });
      const cort = add(new THREE.PlaneGeometry(2.4, 2.6), toon({ color: pick(['#9fd4c8', '#bcd4ee', '#e8d9b0']), side: THREE.DoubleSide }), -5.9 * lado, 1.4, -1.6, world, { cast: false }); cort.rotation.y = Math.PI / 2;
      add(tbox(1.0, 1.9, 0.6, 1), toon({ color: '#eef1f4' }), -5.9 * lado, 0.95, -4.2, world);
      break;
    }
    case 'cozinha': {
      const S = salaParedes(pick([[40, 50, 86], [10, 40, 86], [190, 30, 86], [100, 25, 84]]), Mt(P.azulejo(34, [pick([30, 0, 200]), 12, 82]), 6, 6), 14, 9);
      add(tbox(14, 1.3, 0.06, 2), Mt(P.azulejo(35, [pick([190, 10, 45, 150]), 35, 75]), 7, 1.3), 0, 1.6, -S.d / 2 + 0.17, world, { cast: false });
      const balcao = toon({ color: pick(['#f2efe6', '#7a5434', '#3a3d48', '#c9d0d6']) });
      add(tbox(9, 0.9, 0.7, 1), balcao, -1.5 * lado, 0.45, -S.d / 2 + 0.55, world); add(tbox(9.1, 0.06, 0.76, 1), M.marbleTop, -1.5 * lado, 0.93, -S.d / 2 + 0.55, world);
      add(tbox(1.2, 0.05, 0.6, 1), toon({ color: '#2b2d3a' }), 1.5 * lado, 0.97, -S.d / 2 + 0.55, world);
      for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.2, 0.18, 0.24, 14), toon({ color: pick(['#9aa3ad', '#c0503b', '#2b2d3a']) }), 1.1 * lado + i * 0.45, 1.1, -S.d / 2 + 0.55, world);
      add(tbox(1.1, 2.3, 0.8, 1), toon({ color: '#eef1f4' }), 5.6 * lado, 1.15, -S.d / 2 + 0.6, world); add(box(0.05, 0.6, 0.05), M.iron, 5.15 * lado, 1.5, -S.d / 2 + 1.02, world);
      add(tbox(4, 0.08, 0.35, 1), M.wood, -2.5 * lado, 2.7, -S.d / 2 + 0.35, world);
      for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.12, 0.1, 0.28, 10), toon({ color: pick(['#e05a7a', '#ffd23a', '#7fc8ff', '#7ee08f', '#f2efe6']) }), -4.1 * lado + i * 0.75, 2.88, -S.d / 2 + 0.35, world);
      janelaParede(-5.2 * lado, 2.5, -S.d / 2, 1.6, 1.2);
      mesa(0.5 * lado, -1.4, 1.6, 0.9, 0.78, M.wood);
      break;
    }
    case 'deserto': {
      chao(Mt(P.areia(37 + Math.floor(r() * 5)), 60, 60), 600, 600);
      const dun1 = toon({ color: '#e6c38a' }), dun2 = toon({ color: '#d4ab6e' });
      for (let i = 0; i < 16; i++) { const a = Math.PI * (1.02 + r() * 0.96), d = 40 + r() * 160; const h = add(new THREE.SphereGeometry(18 + r() * 22, 20, 10), i % 2 ? dun1 : dun2, Math.cos(a) * d, -8, Math.sin(a) * d, world, { cast: false }); h.scale.set(1.6, 0.35 + r() * 0.2, 1); }
      if (r() < 0.75) { const pd = toon({ color: '#dcb57a' }); for (let i = 0; i < 3; i++) { const hh = 22 - i * 6, p = add(new THREE.ConeGeometry(hh * 0.95, hh, 4), pd, (-30 + i * 26) * lado, hh / 2 - 0.5, -95 - i * 22, world, { cast: false }); p.rotation.y = Math.PI / 4; } }
      const verde = toon({ color: '#4f8a4a' });
      const cacto = (x, z, h = 2.4) => { const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g); add(new THREE.CylinderGeometry(0.28, 0.32, h, 10), verde, 0, h / 2, 0, g); add(new THREE.SphereGeometry(0.28, 10, 8), verde, 0, h, 0, g);
        for (const s of [-1, 1]) { if (r() < 0.3) continue; add(new THREE.CylinderGeometry(0.17, 0.17, 0.7, 8), verde, s * 0.45, h * 0.5, 0, g).rotation.z = Math.PI / 2; add(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 8), verde, s * 0.78, h * 0.5 + 0.42, 0, g); } };
      for (let i = 0; i < 7; i++) { const x = (r() < 0.5 ? -1 : 1) * (3.5 + r() * 12), z = -3 - r() * 22; cacto(x, z, 1.8 + r() * 1.8); }
      for (let i = 0; i < 10; i++) { const p = add(new THREE.DodecahedronGeometry(0.4 + r() * 0.9, 0), toon({ color: '#b08a5a' }), (r() - 0.5) * 50, 0.15, -4 - r() * 30, world); p.scale.y = 0.55; }
      montanhas(5);
      break;
    }
    case 'neve': {
      chao(toon({ color: '#eef3f8' }), 600, 600);
      const neve = toon({ color: '#f7fafc' }), pinho = toon({ color: pick(['#2f5a44', '#3f6b4a', '#2a4f3a']) });
      for (let i = 0; i < 14; i++) { const a = Math.PI * (1.05 + r() * 0.9), d = 60 + r() * 160; const h = add(new THREE.SphereGeometry(30 + r() * 30, 20, 10), neve, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.4 + r() * 0.3; }
      const pinheiro = (x, z, h) => { const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g); add(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 6), M.trunk, 0, 0.45, 0, g);
        for (let k = 0; k < 3; k++) { add(new THREE.ConeGeometry(h * (0.34 - k * 0.08), h * 0.42, 9), pinho, 0, 0.8 + k * h * 0.24, 0, g); add(new THREE.ConeGeometry(h * (0.2 - k * 0.05), h * 0.16, 9), neve, 0, 0.8 + k * h * 0.24 + h * 0.15, 0, g); } };
      for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 120, z = -5 - r() * 80; if (Math.abs(x) < 3.5 && z > -9) continue; pinheiro(x, z, 3 + r() * 4); }
      if (r() < 0.6) { const cab = casaTelhado(-11 * lado, -14, 5, 4.5, 3, 0.3 * lado, toon({ color: '#7a5434' })); add(tbox(5.4, 0.3, 5, 1), neve, 0, 4.0, 0, cab); }
      montanhas(12);
      break;
    }
    case 'floresta': {
      const g = M.grass.clone(); g.map = M.grass.map.clone(); g.map.repeat.set(60, 60); g.map.needsUpdate = true; g.color = new THREE.Color('#b8c8a0'); chao(g, 600, 600);
      const trilha = add(new THREE.PlaneGeometry(2.2, 300), Mt(P.dirt(7), 1, 60), 0.6 * lado, 0.02, -60, world, { cast: false }); trilha.rotation.x = -Math.PI / 2; trilha.rotation.z = 0.05 * lado;
      for (let i = 0; i < 80; i++) { const ax = (r() - 0.5) * 90, az = -3 - r() * 70; if (Math.abs(ax - 0.6 * lado) < 2.6) continue; if (Math.abs(ax) < 4.5 && az > -6) continue; arvore(ax, az, 5 + r() * 6, r() < 0.4 ? 'cipreste' : 'redonda'); }
      for (let i = 0; i < 26; i++) add(new THREE.SphereGeometry(0.5 + r() * 0.7, 10, 8), M.bush, (r() - 0.5) * 26, 0.25, -2 - r() * 16, world).scale.y = 0.7;
      const cogu = (x, z) => { add(new THREE.CylinderGeometry(0.06, 0.08, 0.25, 8), toon({ color: '#f2efe6' }), x, 0.12, z, world); add(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon({ color: '#c0392b' }), x, 0.24, z, world); };
      for (let i = 0; i < 8; i++) cogu((r() - 0.5) * 12, -1.5 - r() * 6);
      const tronco = add(new THREE.CylinderGeometry(0.35, 0.4, 3.2, 10), M.trunk, -4 * lado, 0.35, -3.5, world); tronco.rotation.z = Math.PI / 2; tronco.rotation.y = 0.4;
      colinas(14, toon({ color: '#4f7a3a' }), toon({ color: '#5f8a4a' })); montanhas(8);
      break;
    }
    case 'salao': {
      const S = salaParedes(pick([[40, 30, 76], [350, 30, 70], [210, 20, 74]]), Mt(P.marble(12 + Math.floor(r() * 6)), 4, 4), 18, 12, 6);
      const tapete = add(new THREE.PlaneGeometry(2.6, 16), toon({ color: pick(['#9a2230', '#2f3f8a', '#6b3c8f']) }), 0, 0.015, -1, world, { cast: false }); tapete.rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) for (const z of [-5, -2, 1]) { add(new THREE.CylinderGeometry(0.45, 0.5, 6, 14), M.marble, s * 5.6, 3, z, world); add(tbox(1.2, 0.3, 1.2, 1), M.marbleTop, s * 5.6, 0.15, z, world); }
      const trono = new THREE.Group(); trono.position.set(0, 0, -S.d / 2 + 1.2); world.add(trono); const ouro = toon({ color: '#c8a050' }), almo = toon({ color: '#9a2230' });
      add(tbox(3, 0.3, 2, 1), M.marbleTop, 0, 0.15, 0, trono); add(tbox(2.2, 0.3, 1.5, 1), M.marbleTop, 0, 0.45, 0, trono);
      add(tbox(1.3, 0.5, 0.9, 1), ouro, 0, 0.85, 0, trono); add(tbox(1.3, 2.0, 0.2, 1), ouro, 0, 1.9, -0.4, trono); add(tbox(1.0, 0.12, 0.7, 1), almo, 0, 1.12, 0.05, trono);
      add(new THREE.SphereGeometry(0.18, 12, 10), ouro, 0, 3.0, -0.4, trono);
      for (const s of [-1, 1]) { const b = add(new THREE.PlaneGeometry(1.3, 3.4), toon({ color: pick(['#9a2230', '#2f3f8a']), side: THREE.DoubleSide }), s * 3.2, 3.6, -S.d / 2 + 0.2, world, { cast: false }); add(new THREE.CircleGeometry(0.3, 16), ouro, s * 3.2, 4.2, -S.d / 2 + 0.22, world, { cast: false }); }
      for (const jx of [-7.2, 7.2]) janelaParede(jx, 3.6, -S.d / 2, 1.4, 2.6);
      break;
    }
    case 'academia': {
      const S = salaParedes(pick([[215, 16, 22], [150, 14, 20], [230, 18, 24]]), Mt(P.borrachaAcademia(41 + Math.floor(r() * 5)), 8, 6), 16, 10, 4.5);
      // janelões com luz lá fora + letreiro neon criativo (estilo PowerFit)
      for (const jx of [-5.2, 5.2]) janelaParede(jx, 2.5, -S.d / 2, 2.8, 2.0);
      quadroParede(0, 3.35, -S.d / 2 + 0.17, 4.4, 1.25, P.letreiroNeon(pick(['TREINO PESADO', 'SUPERACAO', 'FORCA TOTAL', 'SEM DESCULPA']), '#39ff6a', '#11151d'));
      // espelho lateral com luzes de camarim
      const esp = add(new THREE.PlaneGeometry(8.5, 1.7), new THREE.MeshBasicMaterial({ color: '#cfe0ee' }), 7.82 * lado, 1.55, -0.5, world, { cast: false }); esp.rotation.y = -Math.PI / 2 * lado;
      for (let z = -4.2; z <= 3.2; z += 1.05) { const b = add(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3d1' }), 7.75 * lado, 2.48, z, world, { cast: false }); b.userData.ndSkip = true; }
      // racks de agachamento e bancos
      const ferro = toon({ color: '#2b2d34' }), aco = toon({ color: '#b9bfc8' }), bancoCor = toon({ color: pick(['#c8352a', '#2563eb', '#1fae4b']) });
      for (const rx_ of [-3.4, 3.4]) {
        const rk = new THREE.Group(); rk.position.set(rx_, 0, -3.7); world.add(rk);
        for (const sx of [-0.6, 0.6]) for (const sz of [-0.5, 0.5]) add(box(0.08, 2.35, 0.08), ferro, sx, 1.18, sz, rk);
        add(box(1.3, 0.08, 0.08), ferro, 0, 2.32, -0.5, rk); add(box(1.3, 0.08, 0.08), ferro, 0, 2.32, 0.5, rk);
        const br = add(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 10), aco, 0, 1.35, 0.52, rk); br.rotation.z = Math.PI / 2;
        for (const s of [-1, 1]) { const an = add(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), toon({ color: '#d8392b' }), s * 0.78, 1.35, 0.52, rk); an.rotation.z = Math.PI / 2; }
      }
      for (const bx of [-5.5 * lado, 5.2 * lado]) { const b = new THREE.Group(); b.position.set(bx, 0, -1.1); world.add(b); add(tbox(0.38, 0.1, 1.25, 1), bancoCor, 0, 0.45, 0, b); for (const sz of [-0.45, 0.45]) add(box(0.1, 0.42, 0.1), ferro, 0, 0.21, sz, b); }
      break;
    }
    case 'oficina': {
      const S = salaParedes(pick([[28, 35, 72], [18, 38, 68], [38, 28, 74]]), Mt(P.planks(6 + Math.floor(r() * 4)), 4, 4), 15, 10, 4.4);
      add(tbox(15, 1.4, 0.08, 2), Mt(P.tijolo(23, 14), 4, 1.2), 0, 0.7, -S.d / 2 + 0.18, world, { cast: false });
      janelaParede(-4.2 * lado, 2.5, -S.d / 2, 2.0, 1.5);
      // engrenagens girando na parede + bancadas de invenção
      const bronze = toon({ color: '#c89b48' }), cobre = toon({ color: '#b5633c' });
      for (let i = 0; i < 4; i++) {
        const eg = new THREE.Group(); eg.position.set((-1.8 + i * 1.45) * lado, 2.55 + (i % 2) * 0.45, -S.d / 2 + 0.24); world.add(eg);
        const raio = 0.42 + (i % 2) * 0.16;
        add(new THREE.CylinderGeometry(raio, raio, 0.08, 18), i % 2 ? bronze : cobre, 0, 0, 0, eg).rotation.x = Math.PI / 2;
        for (let k = 0; k < 8; k++) { const d = add(box(0.12, 0.18, 0.08), i % 2 ? bronze : cobre, Math.cos(k * Math.PI / 4) * (raio + 0.06), Math.sin(k * Math.PI / 4) * (raio + 0.06), 0, eg); d.rotation.z = k * Math.PI / 4; }
        anims.push((f) => { eg.rotation.z = f * 0.025 * (i % 2 ? -1 : 1); });
      }
      mesa(-3.5, -3.3, 2.4, 0.9, 0.9, M.wood); mesa(3.5, -3.3, 2.4, 0.9, 0.9, M.wood);
      const big = new THREE.Group(); big.position.set(4.6 * lado, 0, -1.4); world.add(big);
      add(tbox(0.8, 0.55, 0.8, 1), M.beam, 0, 0.28, 0, big); add(tbox(0.95, 0.32, 0.42, 1), M.iron, 0, 0.72, 0, big); add(new THREE.ConeGeometry(0.2, 0.5, 10), M.iron, 0.62, 0.72, 0, big).rotation.z = -Math.PI / 2;
      estante(-6.6 * lado, -2.0, Math.PI / 2 * lado);
      break;
    }
    case 'tribunal': {
      const S = salaParedes(pick([[32, 32, 76], [22, 28, 72]]), Mt(P.xadrezPiso(45, '#efeae0', '#3a3532'), 5, 5), 16, 11, 5.2);
      const mogno = toon({ color: '#5c3824' }), ouro = toon({ color: '#d4ab50' });
      // púlpito alto do juiz ao fundo + colunas clássicas + bancadas
      add(tbox(4.2, 1.45, 1.3, 1), mogno, 0, 0.72, -S.d / 2 + 1.3, world); add(tbox(4.4, 0.12, 1.45, 1), ouro, 0, 1.48, -S.d / 2 + 1.3, world);
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.38, 0.44, 5.0, 14), M.marble, s * 5.8, 2.5, -S.d / 2 + 0.6, world);
        mesa(s * 3.8, -1.8, 2.2, 0.85, 0.82, mogno);
      }
      quadroParede(0, 3.4, -S.d / 2 + 0.18, 2.4, 1.1, P.placaTexto('JUSTICA', '#f5eedc', '#5c3824'));
      break;
    }
    case 'espaco': {
      chao(Mt(P.cratera(43 + Math.floor(r() * 6), pick([14, 215, 32, 265]), 42, 42), 36, 36), 600, 600);
      const rocha = toon({ color: pick(['#9e563c', '#7a8499', '#b57b4c', '#6e6488']) });
      for (let i = 0; i < 18; i++) { const a = Math.PI * (1.02 + r() * 0.96), d = 16 + r() * 90; const p = add(new THREE.DodecahedronGeometry(0.8 + r() * 2.6, 0), rocha, Math.cos(a) * d, 0.4, Math.sin(a) * d, world); p.scale.y = 0.65; p.rotation.set(r() * 2, r() * 4, 0); }
      // planeta gigante com anéis no céu de fundo + domo espacial
      const plan = new THREE.Group(); plan.position.set(-38 * lado, 54, -180); world.add(plan);
      add(new THREE.SphereGeometry(22, 24, 18), new THREE.MeshBasicMaterial({ color: pick(['#5c8ef2', '#e27d5f', '#a779e9']), fog: false }), 0, 0, 0, plan, { cast: false }).userData.ndSkip = true;
      const anel = add(new THREE.RingGeometry(28, 40, 40), new THREE.MeshBasicMaterial({ color: '#f3d9a4', side: THREE.DoubleSide, transparent: true, opacity: 0.65, fog: false }), 0, 0, 0, plan, { cast: false });
      anel.rotation.x = 1.18; anel.rotation.y = 0.35; anel.userData.ndSkip = true;
      const domo = new THREE.Group(); domo.position.set(11 * lado, 0, -18); world.add(domo);
      add(new THREE.CylinderGeometry(4.6, 5.0, 0.7, 20), toon({ color: '#cfd6e0' }), 0, 0.35, 0, domo);
      add(new THREE.SphereGeometry(4.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), toon({ color: '#8fd0ff', transparent: true, opacity: 0.55 }), 0, 0.7, 0, domo, { cast: false });
      montanhas(8);
      break;
    }
    case 'livre': break; // montado pelo montador abaixo, a partir da descrição do lugar
    default: { // palco neutro
      chao(M.grass); colinas(10); montanhas(8);
    }
  }
  // fundo do chão para não ver o vazio no horizonte (exteriores)
  if (!extra.interior && nome !== 'litoral' && !(nome === 'livre' && (spec?.tipo === 'interior' || spec?.horizonte === 'mar' || spec?.chao === 'agua'))) { const fd = add(new THREE.PlaneGeometry(4000, 4000), M.hillFar, 0, -0.5, 0, world, { cast: false }); fd.rotation.x = -Math.PI / 2; }

  // ================= ELEMENTOS =================
  const els = {};
  const MLuz = new THREE.MeshBasicMaterial({ color: '#fff2b0' });
  const construtores = {
    farol: (g) => {
      add(new THREE.CylinderGeometry(1.4, 2.2, 12, 16), toon({ color: '#f2efe8' }), 0, 6, 0, g);
      for (const y of [3, 7]) add(new THREE.CylinderGeometry(1.4 + (12 - y) * 0.065, 1.4 + (12 - y) * 0.068, 1.6, 16), M.red, 0, y, 0, g);
      add(new THREE.CylinderGeometry(1.8, 1.8, 0.3, 16), M.iron, 0, 12.1, 0, g);
      const luz = add(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 12), MLuz, 0, 13.0, 0, g, { cast: false }); luz.userData.luz = true;
      add(new THREE.ConeGeometry(1.4, 1.3, 12), M.red, 0, 14.4, 0, g);
      const feixe = add(new THREE.ConeGeometry(3.5, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }), 0, 13, 0, g, { cast: false });
      feixe.geometry.translate(0, -20, 0); feixe.rotation.z = Math.PI / 2; feixe.userData.feixe = true; feixe.userData.ndSkip = true;
      add(new THREE.CylinderGeometry(4, 5, 1.4, 10), M.stone, 0, 0.3, 0, g);
      return { altura: 14 };
    },
    navio: (g) => {
      const casco = new THREE.Shape(); casco.moveTo(-5, 1.6); casco.lineTo(5.6, 1.6); casco.lineTo(4.4, -0.6); casco.lineTo(-4.2, -0.6); casco.closePath();
      const c = add(new THREE.ExtrudeGeometry(casco, { depth: 2.6, bevelEnabled: false }), [M.wood, Mt(P.planks(9), 0.4, 0.4)], 0, 0, -1.3, g);
      add(tbox(10, 0.15, 2.4, 1), M.plank, 0.3, 1.6, 0, g);
      for (const mx of [-2, 1.6]) { add(new THREE.CylinderGeometry(0.1, 0.12, 7, 8), M.wood, mx, 5, 0, g); const v = add(new THREE.PlaneGeometry(2.8, 3.2), toon({ color: '#f2ede0', side: THREE.DoubleSide }), mx, 5.2, 0.12, g); v.rotation.y = 0.15; }
      const band = add(new THREE.PlaneGeometry(1.0, 0.6), toon({ color: '#1e1b22', side: THREE.DoubleSide }), 1.6, 8.6, 0.45, g, { cast: false });
      return { altura: 8 };
    },
    carro: (g) => {
      const cor = toon({ color: '#d9483b' });
      add(tbox(3.8, 0.75, 1.7, 1), cor, 0, 0.75, 0, g);
      add(tbox(2.1, 0.08, 1.55, 1), cor, -0.2, 1.78, 0, g);  // teto
      for (const cx of [-1.2, 0.8]) for (const s of [-1, 1]) add(tbox(0.1, 0.66, 0.08, 1), cor, cx, 1.44, s * 0.74, g);  // colunas
      const vidro = new THREE.MeshBasicMaterial({ color: '#9fd0ee', transparent: true, opacity: 0.22, depthWrite: false });
      for (const s of [-1, 1]) add(box(1.9, 0.6, 0.02), vidro, -0.2, 1.45, s * 0.79, g, { cast: false });
      const vol = add(new THREE.TorusGeometry(0.16, 0.025, 6, 16), toon({ color: '#22222a' }), 0.45, 1.35, 0.15, g); vol.rotation.y = Math.PI / 2;
      for (const wx of [-1.2, 1.2]) for (const s of [-1, 1]) { const w = add(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14), toon({ color: '#22222a' }), wx, 0.38, s * 0.8, g); w.rotation.x = Math.PI / 2; }
      for (const s of [-1, 1]) add(box(0.05, 0.18, 0.3), MLuz, 1.92, 0.85, s * 0.55, g, { cast: false });
      return { altura: 1.8 };
    },
    arvore: (g) => { arvore(0, 0, 5, 'redonda', g); return { altura: 5 }; },
    palmeira: (g) => { arvore(0, 0, 5, 'palmeira', g); return { altura: 5.5 }; },
    casa: (g) => { casaTelhado(0, 0, 5, 4.5, 3.6, 0, M.plaster, g); return { altura: 5.4 }; },
    predio: (g) => { predio(0, 0, 6, 6, 16, M.plaster2, g); return { altura: 16 }; },
    pedra: (g) => { const p = add(new THREE.DodecahedronGeometry(1.4, 0), M.stone, 0, 0.8, 0, g); p.scale.y = 0.7; return { altura: 1.8 }; },
    fogueira: (g) => {
      for (let i = 0; i < 5; i++) { const l = add(new THREE.CylinderGeometry(0.08, 0.08, 1, 6), M.wood, 0, 0.12, 0, g); l.rotation.set(Math.PI / 2, i * 1.25, 0); }
      const fogo = []; for (let i = 0; i < 3; i++) { const m = add(new THREE.ConeGeometry(0.3 - i * 0.07, 0.9 - i * 0.2, 8), new THREE.MeshBasicMaterial({ color: ['#ff8a2a', '#ffc23a', '#fff2a8'][i] }), 0, 0.5 - i * 0.05, 0, g, { cast: false }); fogo.push(m); }
      g.userData.fogo = fogo; return { altura: 1 };
    },
    mesa: (g) => { mesa(0, 0, 1.8, 0.9, 0.85, M.wood, g); return { altura: 0.9 }; },
    computador: (g) => { mesa(0, 0, 1.6, 0.8, 0.85, toon({ color: '#d9d2c4' }), g); computador(0, 0.89, -0.1, g); return { altura: 1.4 }; },
    foguete: (g) => {
      add(new THREE.CylinderGeometry(0.8, 0.9, 6, 16), toon({ color: '#eef0f2' }), 0, 3.6, 0, g); add(new THREE.ConeGeometry(0.8, 1.8, 16), M.red, 0, 7.5, 0, g);
      add(new THREE.CircleGeometry(0.35, 16), new THREE.MeshBasicMaterial({ color: '#7fc8ff' }), 0, 5, 0.86, g, { cast: false });
      for (let i = 0; i < 3; i++) { const a = add(tbox(0.12, 1.4, 1.0, 1), M.red, Math.cos(i * 2.09) * 0.9, 1.1, Math.sin(i * 2.09) * 0.9, g); a.rotation.y = -i * 2.09; }
      const chama = add(new THREE.ConeGeometry(0.6, 2.2, 10), new THREE.MeshBasicMaterial({ color: '#ffb23a' }), 0, -0.4, 0, g, { cast: false }); chama.rotation.x = Math.PI; chama.visible = false; g.userData.chama = chama;
      return { altura: 8.4 };
    },
    placa: (g, e) => { add(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), M.wood, 0, 1.1, 0, g); const pl = add(new THREE.PlaneGeometry(2.0, 0.75), new THREE.MeshToonMaterial({ gradientMap: K.grad, map: P.tex(P.placaTexto(e.texto || '')) }), 0, 2.1, 0.05, g); add(tbox(2.1, 0.85, 0.06, 1), M.wood, 0, 2.1, 0, g); return { altura: 2.5 }; },
    milho: (g) => {
      const stalk = toon({ color: '#5f8f3a' }), leaf = toon({ color: '#6fa844', side: THREE.DoubleSide }), cob = toon({ color: '#e8c35a' });
      for (let i = 0; i < 7; i++) {
        const a = i * 1.047, rr = 0.35 + (i % 3) * 0.28, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        add(new THREE.CylinderGeometry(0.045, 0.06, 1.8, 7), stalk, x, 0.9, z, g);
        for (let k = 0; k < 3; k++) { const l = add(new THREE.PlaneGeometry(0.16, 0.65), leaf, x, 0.9 + k * 0.35, z, g); l.rotation.set(0.5, a + k * 2.1, 0.35); }
        const c = add(new THREE.SphereGeometry(0.07, 8, 6), cob, x * 1.05, 1.35, z * 1.05, g); c.scale.set(1, 2.2, 1);
      }
      // lama na base: é o que o pneu afunda
      add(new THREE.CylinderGeometry(1.0, 1.15, 0.10, 18), toon({ color: '#4a3520', roughness: 1 }), 0, 0.05, 0, g, { cast: false });
      return { altura: 2.2 };
    },
    celeiro: (g) => {
      const wood = toon({ color: '#8a4a3a' }), roof = toon({ color: '#4a3020' });
      add(tbox(6, 3.4, 4.5, 1), wood, 0, 1.7, 0, g);
      const r = add(new THREE.ConeGeometry(4.4, 2.0, 4), roof, 0, 4.4, 0, g); r.rotation.y = Math.PI / 4; r.scale.set(1.2, 1, 1.0);
      add(box(1.8, 2.4, 0.1), toon({ color: '#3a2418' }), 0, 1.2, 2.3, g, { cast: false });
      return { altura: 5.6 };
    },
    quadro: (g, e) => { add(tbox(3.3, 1.8, 0.1, 1), M.wood, 0, 1.9, 0, g); add(new THREE.PlaneGeometry(3.1, 1.6), new THREE.MeshToonMaterial({ gradientMap: K.grad, map: P.tex(P.quadroNegro(e.texto || '')) }), 0, 1.9, 0.06, g); for (const s of [-1, 1]) add(tbox(0.08, 1.0, 0.08, 1), M.wood, s * 1.4, 0.5, 0, g); return { altura: 2.8 }; },
    bau: (g) => { add(tbox(1.2, 0.7, 0.8, 1), M.wood, 0, 0.35, 0, g); const t = add(tbox(1.25, 0.25, 0.85, 1), M.wood, 0, 0.8, 0, g); add(tbox(1.26, 0.1, 0.1, 1), M.bronze, 0, 0.55, 0.4, g); g.userData.tampa = t; return { altura: 1 }; },
    ponte: (g) => { add(tbox(12, 0.3, 3, 1), M.plank, 0, 2, 0, g); for (const x of [-5, 0, 5]) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.25, 0.25, 2.2, 8), M.rot, x, 0.9, s * 1.3, g); return { altura: 3 }; },
    estatua: (g) => { add(tbox(1.6, 1.2, 1.6, 1), M.marble, 0, 0.6, 0, g); const c = add(new THREE.CylinderGeometry(0.45, 0.55, 2.2, 10), M.marble, 0, 2.3, 0, g); add(new THREE.SphereGeometry(0.5, 12, 10), M.marble, 0, 3.8, 0, g); return { altura: 4.3 }; },
    montanha: (g) => { add(new THREE.ConeGeometry(14, 20, 8), M.mount, 0, 10, 0, g); add(new THREE.ConeGeometry(4.5, 6, 8), M.snow, 0, 17.5, 0, g); return { altura: 20 }; },
    // ---------- objetos de histórias (substantivos do roteiro) ----------
    vaso: (g) => { const br = toon({ color: '#b08a4a' }); const v = add(new THREE.SphereGeometry(0.75, 20, 14), br, 0, 0.95, 0, g); v.scale.set(1, 1.15, 1); add(new THREE.CylinderGeometry(0.42, 0.55, 0.35, 18), br, 0, 1.9, 0, g); add(new THREE.CylinderGeometry(0.5, 0.42, 0.12, 18), br, 0, 2.1, 0, g); add(new THREE.CylinderGeometry(0.5, 0.6, 0.2, 18), toon({ color: '#8a6a3a' }), 0, 0.1, 0, g); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const d = add(new THREE.ConeGeometry(0.1, 0.45, 6), toon({ color: '#7a9a5a' }), Math.cos(a) * 0.78, 1.45, Math.sin(a) * 0.78, g); d.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4); add(new THREE.SphereGeometry(0.06, 8, 6), toon({ color: '#e8c35a' }), Math.cos(a) * 0.95, 1.3, Math.sin(a) * 0.95, g); } return { altura: 2.2 }; },
    sino: (g) => { for (const s of [-1, 1]) add(tbox(0.15, 2.6, 0.15, 1), M.beam, s * 0.8, 1.3, 0, g); add(tbox(1.9, 0.15, 0.2, 1), M.beam, 0, 2.6, 0, g); const sb = new THREE.Group(); sb.position.set(0, 2.5, 0); g.add(sb); add(new THREE.CylinderGeometry(0.25, 0.55, 0.8, 18, 1, true), toon({ color: '#c8a050', side: THREE.DoubleSide }), 0, -0.45, 0, sb); add(new THREE.SphereGeometry(0.1, 8, 6), M.iron, 0, -0.85, 0, sb); g.userData.balanca = sb; return { altura: 2.8 }; },
    palacio: (g) => { add(tbox(12, 1.0, 7, 2), M.marbleTop, 0, 0.5, 0, g); add(tbox(10, 6, 5.5, 2), M.plaster, 0, 4, -0.3, g); for (let i = 0; i < 7; i++) add(new THREE.CylinderGeometry(0.35, 0.4, 6, 12), M.marble, -4.5 + i * 1.5, 4, 2.9, g); add(tbox(11, 0.8, 6.6, 2), M.marbleTop, 0, 7.4, 0, g); const tp = add(new THREE.ConeGeometry(6.6, 2.6, 4), M.roof, 0, 9.1, 0, g); tp.rotation.y = Math.PI / 4; tp.scale.set(1.15, 1, 0.75); add(box(1.6, 3.2, 0.1), M.door, 0, 2.6, 2.55, g, { cast: false }); return { altura: 10.4 }; },
    castelo: (g) => { const pd = M.stone; add(tbox(8, 5, 6, 2.4), pd, 0, 2.5, 0, g); for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { add(new THREE.CylinderGeometry(1.1, 1.2, 7.5, 12), pd, x, 3.75, z, g); add(new THREE.ConeGeometry(1.35, 2.2, 12), M.roof, x, 8.6, z, g); } for (let i = -3; i <= 3; i++) add(tbox(0.6, 0.6, 0.6, 1), pd, i * 1.15, 5.3, 3, g); add(box(1.8, 2.8, 0.1), M.door, 0, 1.4, 3.05, g, { cast: false }); return { altura: 9.7 }; },
    muralha: (g) => { add(tbox(16, 4.5, 1.6, 2.4), M.stone, 0, 2.25, 0, g); for (let i = -7; i <= 7; i += 1.4) add(tbox(0.7, 0.7, 1.6, 1), M.stone, i, 4.85, 0, g); add(box(3, 3.4, 0.2), M.door, 0, 1.7, 0.82, g, { cast: false }); return { altura: 5.2 }; },
    carroca: (g) => { add(tbox(2.4, 0.5, 1.3, 1), M.wood, 0, 0.85, 0, g); for (const s of [-1, 1]) add(tbox(2.4, 0.45, 0.08, 1), M.beam, 0, 1.3, s * 0.62, g); for (const x of [-0.8, 0.8]) for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(0.45, 0.07, 6, 16), M.beam, x, 0.5, s * 0.72, g); add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), M.beam, x, 0.5, s * 0.72, g).rotation.z = Math.PI / 2; } add(tbox(1.6, 0.08, 0.08, 1), M.beam, 1.9, 0.75, 0, g); return { altura: 1.6 }; },
    canhao: (g) => { const c = add(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 16), toon({ color: '#2b2d33' }), 0.3, 0.95, 0, g); c.rotation.z = Math.PI / 2 - 0.25; for (const s of [-1, 1]) { const r = add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16), M.wood, -0.2, 0.5, s * 0.45, g); r.rotation.x = Math.PI / 2; } add(tbox(1.2, 0.3, 0.7, 1), M.wood, -0.3, 0.55, 0, g); return { altura: 1.4 }; },
    trem: (g) => { const v = toon({ color: '#2f4a3a' }); add(tbox(5, 1.6, 1.8, 1), v, 0, 1.4, 0, g); add(new THREE.CylinderGeometry(0.85, 0.85, 3.2, 16), v, 0.8, 1.9, 0, g).rotation.z = Math.PI / 2; add(tbox(1.6, 2.4, 1.9, 1), toon({ color: '#7a2f2f' }), -1.8, 2.3, 0, g); add(new THREE.CylinderGeometry(0.25, 0.35, 1.0, 12), toon({ color: '#1e1e22' }), 1.8, 3.2, 0, g); const farol = add(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), new THREE.MeshBasicMaterial({ color: '#fff2b0' }), 2.42, 2.0, 0, g, { cast: false }); farol.rotation.z = Math.PI / 2; for (const x of [-1.8, -0.6, 0.6, 1.8]) for (const s of [-1, 1]) { const r = add(new THREE.CylinderGeometry(0.42, 0.42, 0.15, 14), toon({ color: '#3a3a40' }), x, 0.45, s * 0.92, g); r.rotation.x = Math.PI / 2; } for (const s of [-1, 1]) add(tbox(30, 0.1, 0.1, 1), M.iron, 0, 0.05, s * 0.75, g, { cast: false }); for (let x = -14; x <= 14; x += 0.8) add(tbox(0.2, 0.06, 2.0, 1), M.beam, x, 0.02, 0, g, { cast: false }); return { altura: 3.7 }; },
    espelho: (g) => { add(tbox(1.1, 2.0, 0.08, 1), M.wood, 0, 1.2, 0, g); add(new THREE.PlaneGeometry(0.9, 1.8), new THREE.MeshBasicMaterial({ color: '#cfe6ff' }), 0, 1.2, 0.05, g, { cast: false }); for (const s of [-1, 1]) add(tbox(0.06, 0.6, 0.4, 1), M.wood, s * 0.45, 0.2, -0.15, g); return { altura: 2.2 }; },
    cofre: (g) => { add(tbox(1.2, 1.4, 1.0, 1), toon({ color: '#4a5058' }), 0, 0.7, 0, g); const p = add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), toon({ color: '#c8a050' }), 0.15, 0.8, 0.52, g); p.rotation.x = Math.PI / 2; add(tbox(0.08, 0.3, 0.06, 1), toon({ color: '#c8a050' }), -0.35, 0.8, 0.52, g); return { altura: 1.4 }; },
    // ---------- objetos de atividade (ficam junto do personagem) ----------
    piano: (g) => { // piano de armário baixo, visto de frente: o personagem fica atrás, sentado, com a cabeça acima do tampo
      const preto = toon({ color: '#24212a' });
      add(tbox(1.5, 0.62, 0.5, 1), preto, 0, 0.42, -0.05, g); add(tbox(1.5, 0.2, 0.26, 1), preto, 0, 0.83, -0.2, g);
      add(tbox(1.42, 0.05, 0.28, 1), toon({ color: '#f4f2ec' }), 0, 0.76, 0.1, g);
      for (let i = 0; i < 10; i++) add(box(0.05, 0.03, 0.16), preto, -0.62 + i * 0.137, 0.79, 0.07, g, { cast: false });
      for (const s of [-1, 1]) add(box(0.07, 0.5, 0.07), preto, s * 0.68, 0.25, 0.18, g);
      return { altura: 1.2, sentado: true };
    },
    modelo: (g, e) => { const { gm, alt } = modelar(e); g.add(gm); return { altura: alt }; },  // objeto modelado pela IA (robô, nave, estátua…)
    mesa_hacker: (g) => { mesa(0, 0, 1.6, 0.75, 0.8, toon({ color: '#2b2d3a' }), g);
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const cx = cv.getContext('2d'); const tx = P.tex(cv);
      const mon = new THREE.Group(); mon.position.set(-0.55, 0.84, 0.05); mon.rotation.y = 0.75; g.add(mon);
      add(box(0.9, 0.56, 0.02), new THREE.MeshBasicMaterial({ map: tx }), 0, 0.42, 0.03, mon, { cast: false }); add(box(0.98, 0.64, 0.05), toon({ color: '#1e1f26' }), 0, 0.42, 0, mon); add(box(0.08, 0.2, 0.08), M.iron, 0, 0.1, -0.02, mon);
      add(box(0.6, 0.03, 0.2), toon({ color: '#3a3d48' }), 0.1, 0.84, 0.3, g);
      const linhas = Array.from({ length: 40 }, (_, i) => Array.from({ length: 6 + (i * 7) % 14 }, (_, k) => '01{}<>=/$#;'[(i * 13 + k * 7) % 11]).join(''));
      g.userData.tela = (f) => { cx.fillStyle = '#04110a'; cx.fillRect(0, 0, 256, 160); cx.font = 'bold 15px monospace'; for (let i = 0; i < 9; i++) { const l = linhas[(i + Math.floor(f / 4)) % linhas.length]; cx.fillStyle = i === 8 ? '#b6ffcb' : '#39ff6a'; cx.fillText(l, 10 + (i % 3) * 6, 18 + i * 17); } tx.needsUpdate = true; };
      return { altura: 1.5, sentado: true }; },
    agua: (g) => { const m = add(new THREE.CircleGeometry(7, 40), toon({ color: '#3f8fb5' }), 0, 0.03, 0, g, { cast: false }); m.rotation.x = -Math.PI / 2;
      const aneis = []; for (let i = 0; i < 3; i++) { const a_ = add(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: '#cfeefa', transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.05, 0, g, { cast: false }); a_.rotation.x = -Math.PI / 2; aneis.push(a_); }
      g.userData.aneis = aneis; return { altura: 0.1 }; },
    // ---------- FENÔMENO montado pela descrição da IA (tsunami, tornado, chuva de qualquer coisa, fogo, meteoro…) ----------
    // e.fen = { forma, cor, cor2, tamanho: pequeno|medio|gigante, movimento, peca, quantidade }. Nada aqui é um fenômeno pronto:
    // são formas que se combinam; a IA escolhe a forma, as cores, o tamanho e o movimento a partir do que a história diz.
    fenomeno: (g, e) => {
      const F = e.fen || {}; const T = { pequeno: 0.55, medio: 1, gigante: 1.8 }[F.tamanho] || 1;
      const hx = (c, d) => corEstilo((typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? c : d);
      const rr = P.rng(String(e.id || 'f').length * 131 + 7);
      const um = (a, b) => a + rr() * (b - a);
      let anima = () => {}; let altura = 8;
      const particulas = (n, peca, c1, area, mov) => {
        const geo = peca === 'floco' ? new THREE.OctahedronGeometry(0.13, 0) : peca === 'cubo' ? new THREE.BoxGeometry(0.42, 0.22, 0.04) : peca === 'folha' ? new THREE.PlaneGeometry(0.42, 0.24)
          : peca === 'gota' ? new THREE.CylinderGeometry(0.025, 0.025, 0.6, 4) : new THREE.SphereGeometry(0.26, 10, 8);
        const m = toon({ color: c1, side: THREE.DoubleSide }); const arr = [];
        for (let i = 0; i < n; i++) { const p = add(geo, m, 0, 0, 0, g, { cast: false }); p.userData.b = [um(-area[0], area[0]), um(0, area[1]), um(area[3], area[2])]; p.userData.v = um(0.6, 1.4); p.userData.ph = um(0, 6.28); arr.push(p); }
        const H = area[1];
        return (f) => arr.forEach((p) => { const [bx, by, bz] = p.userData.b, v = p.userData.v, ph = p.userData.ph;
          if (mov === 'subir') p.position.set(bx + Math.sin(f * 0.03 + ph) * 0.4, (by + f * 0.035 * v) % H, bz);
          else if (mov === 'soprar') { const A = area[0]; p.position.set(((bx + A + f * 0.07 * v) % (2 * A) + 2 * A) % (2 * A) - A, (by - f * 0.03 * v % H + H) % H, bz); }  // vento de lado, sem sair da cena
          else if (mov === 'girar') { const a = f * 0.03 * v + ph, rd = 3 + Math.abs(bx) * 0.4; p.position.set(Math.cos(a) * rd, by * 0.6 + 2 + Math.sin(f * 0.05 + ph), bz * 0.3 - 6 + Math.sin(a) * rd * 0.5); }
          else p.position.set(bx + Math.sin(f * 0.02 + ph) * 0.2, H - ((H - by + f * 0.06 * v) % H), bz);
          p.rotation.set(f * 0.05 * v + ph, f * 0.03 + ph, 0); });
      };
      switch (F.forma) {
        case 'onda': { // parede de água que avança para a câmera, com a crista enrolando e espuma
          const H = 14 * T, W = 110; altura = H;
          const sh = new THREE.Shape(); sh.moveTo(-9, 0); sh.lineTo(4, 0); sh.quadraticCurveTo(2, H * 0.45, 4.5, H * 0.82); sh.quadraticCurveTo(3, H * 1.02, 0.5, H); sh.quadraticCurveTo(-3, H * 0.95, -6, H * 0.6); sh.lineTo(-9, H * 0.25);
          const onda = new THREE.Group(); g.add(onda);
          const m = add(new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false }), toon({ color: hx(F.cor, '#2f7fb0') }), W / 2, 0, 0, onda, { cast: false }); m.rotation.y = -Math.PI / 2;
          const espuma = add(new THREE.BoxGeometry(W, H * 0.06, 2.6), toon({ color: '#eef7fb' }), 0, H * 0.98, 1.6, onda, { cast: false });
          const spray = []; for (let i = 0; i < 60; i++) spray.push(add(new THREE.SphereGeometry(um(0.2, 0.6) * T, 8, 6), toon({ color: '#e6f4fa' }), um(-W / 2, W / 2), H * um(0.85, 1.15), um(1, 5), onda, { cast: false }));
          anima = (f, s) => { const p = s.prog ?? 0.5; onda.position.z = p * 16; onda.scale.y = 0.75 + 0.25 * Math.min(1, p * 2); spray.forEach((sp, i) => { sp.position.y = H * (0.95 + 0.12 * Math.sin(f * 0.2 + i)); }); espuma.position.y = H * (0.97 + 0.02 * Math.sin(f * 0.3)); };
          break;
        }
        case 'funil': { // tornado / redemoinho: anéis girando, balançando, arrastando detritos
          const H = 20 * T; altura = H; const corF = hx(F.cor, '#8a8f99');
          const fun = new THREE.Group(); g.add(fun); const aneis = [];
          for (let i = 0; i < 9; i++) { const y0 = i * H / 9, rB = (0.6 + i * 0.75) * T, rT = (0.6 + (i + 1) * 0.75) * T;
            const a = add(new THREE.CylinderGeometry(rT, rB, H / 9 + 0.05, 20, 1, true), toon({ color: i % 2 ? corF : hx(F.cor2, '#6f747e'), transparent: true, opacity: 0.82, side: THREE.DoubleSide }), 0, y0 + H / 18, 0, fun, { cast: false }); aneis.push(a); }
          const detr = []; for (let i = 0; i < 46; i++) detr.push(add(new THREE.BoxGeometry(um(0.2, 0.7), um(0.1, 0.4), um(0.2, 0.6)), toon({ color: ['#6a4a32', '#9aa3ad', '#c0503b', '#3f6b36'][i % 4] }), 0, 0, 0, fun));
          anima = (f, s) => { const p = s.prog ?? 0.5; fun.position.x = F.movimento === 'parado' ? 0 : -6 + p * 12; aneis.forEach((a, i) => { a.rotation.y = f * (0.12 + i * 0.02); a.position.x = Math.sin(f * 0.04 + i * 0.5) * i * 0.18 * T; });
            detr.forEach((d, i) => { const h = (i / detr.length) * H * 0.9, ang = f * (0.15 + (i % 5) * 0.02) + i, rd = (1 + h / H * 6) * T; d.position.set(Math.cos(ang) * rd + Math.sin(f * 0.04) * h * 0.02, h, Math.sin(ang) * rd); d.rotation.set(f * 0.1 + i, f * 0.07, 0); }); };
          break;
        }
        case 'agua_subindo': { // enchente: a água sobe e cobre o chão
          const nivel = { pequeno: 0.5, medio: 1.1, gigante: 2.4 }[F.tamanho] || 1.1; altura = nivel;
          const agua = add(new THREE.PlaneGeometry(160, 160), toon({ color: hx(F.cor, '#7a6a4a'), transparent: true, opacity: 0.88 }), 0, 0, 0, g, { cast: false }); agua.rotation.x = -Math.PI / 2;
          const bolhas = []; for (let i = 0; i < 30; i++) { const b = add(new THREE.RingGeometry(0.5, 0.6, 24), new THREE.MeshBasicMaterial({ color: '#e8f0f2', transparent: true, opacity: 0.5, depthWrite: false }), um(-14, 14), 0, um(-20, 4), g, { cast: false }); b.rotation.x = -Math.PI / 2; bolhas.push(b); }
          anima = (f, s) => { const y = -0.2 + Math.min(1, (s.prog ?? 0.5) * 1.6) * nivel; agua.position.y = y + Math.sin(f * 0.05) * 0.03; bolhas.forEach((b, i) => { const t = ((f * 0.01) + i / 30) % 1; b.position.y = y + 0.02; b.scale.setScalar(0.4 + t * 3); b.material.opacity = 0.5 * (1 - t); }); };
          break;
        }
        case 'fogo': { // incêndio: várias chamas tremendo e fumaça subindo
          const chamas = []; altura = 4 * T;
          for (let i = 0; i < 14; i++) { const x = um(-12, 12), z = um(-16, -3), s_ = um(0.8, 1.8) * T;
            for (let k = 0; k < 3; k++) { const c = add(new THREE.ConeGeometry((0.9 - k * 0.22) * s_, (2.4 - k * 0.6) * s_, 8), new THREE.MeshBasicMaterial({ color: ['#ff5a1f', '#ffb23a', '#fff2a8'][k] }), x, (1.1 - k * 0.15) * s_, z + k * 0.05, g, { cast: false }); c.userData.ph = rr() * 6; chamas.push(c); } }
          const fum = particulas(Math.min(80, F.quantidade || 50), 'bola', hx(F.cor2, '#5a5a60'), [12, 18, -2, -18], 'subir');
          anima = (f) => { chamas.forEach((c) => { c.scale.set(1 + Math.sin(f * 0.6 + c.userData.ph) * 0.12, 1 + Math.sin(f * 0.8 + c.userData.ph * 2) * 0.25, 1); }); fum(f); };
          break;
        }
        case 'meteoro': { // algo grande cai do céu com rastro e explode no chão
          const R = 1.4 * T; altura = 6 * T; const corM = hx(F.cor, '#ff7a2a');
          const met = new THREE.Group(); g.add(met);
          add(new THREE.SphereGeometry(R, 16, 12), new THREE.MeshBasicMaterial({ color: corM }), 0, 0, 0, met, { cast: false });
          const rastro = add(new THREE.ConeGeometry(R * 0.9, R * 9, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.55, depthWrite: false }), 0, R * 4.5, 0, met, { cast: false });
          met.rotation.z = -0.55;
          const flash = add(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0.8, depthWrite: false }), 0, 0, 0, g, { cast: false });
          const pedras = []; for (let i = 0; i < 24; i++) pedras.push(add(new THREE.DodecahedronGeometry(um(0.2, 0.6) * T, 0), toon({ color: '#5a4a40' }), 0, 0, 0, g));
          anima = (f, s) => { const p = s.prog ?? 0.5, q = Math.min(1, p / 0.7); met.visible = p < 0.7; met.position.set(30 * (1 - q), 50 * (1 - q), -20 * (1 - q));
            const k = Math.max(0, (p - 0.7) / 0.3); flash.visible = k > 0; flash.scale.setScalar(0.1 + k * 9 * T); flash.material.opacity = 0.85 * (1 - k);
            pedras.forEach((pd, i) => { const a = i * 2.4, v = 3 + (i % 5); pd.visible = k > 0; pd.position.set(Math.cos(a) * v * k * T, Math.max(0, v * k * 2 - 9 * k * k) * T, Math.sin(a) * v * k * T); }); };
          break;
        }
        case 'vulcao': { // montanha que solta lava e fumaça
          const H = 14 * T; altura = H;
          add(new THREE.ConeGeometry(16 * T, H, 12, 1, true), toon({ color: hx(F.cor2, '#5a4a40') }), 0, H / 2, 0, g);
          add(new THREE.CylinderGeometry(2.4 * T, 2.4 * T, 0.3, 14), new THREE.MeshBasicMaterial({ color: '#ff5a1f' }), 0, H - 0.1, 0, g, { cast: false });
          const lava = []; for (let i = 0; i < 50; i++) lava.push(add(new THREE.SphereGeometry(um(0.25, 0.7) * T, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff5a1f', '#ffb23a', '#ff8a2a'][i % 3] }), 0, 0, 0, g, { cast: false }));
          const fum = []; for (let i = 0; i < 26; i++) fum.push(add(new THREE.SphereGeometry(um(1.2, 2.6) * T, 10, 8), toon({ color: '#4a4a50', transparent: true, opacity: 0.85 }), 0, 0, 0, g, { cast: false }));
          anima = (f, s) => { const p = s.prog ?? 0.5;
            lava.forEach((l, i) => { const t = ((f * 0.012 + i / 50) % 1), a = i * 2.39, v = (4 + (i % 7)) * T; l.position.set(Math.cos(a) * v * t, H + (v * 2.4 * t - 12 * T * t * t), Math.sin(a) * v * t * 0.6); l.visible = p > 0.1; });
            fum.forEach((m, i) => { const t = ((f * 0.006 + i / 26) % 1); m.position.set(Math.sin(i) * 3 * T * t, H + t * 26 * T, Math.cos(i) * 2 * T * t); m.scale.setScalar(0.5 + t * 1.6); }); };
          break;
        }
        case 'coluna': { // coluna que cresce do chão (fumaça, luz, água, energia)
          const H = 28 * T; altura = H;
          const col = add(new THREE.CylinderGeometry(1.6 * T, 2.4 * T, 1, 18, 1, true), toon({ color: hx(F.cor, '#9ad8ff'), transparent: true, opacity: 0.75, side: THREE.DoubleSide }), 0, 0.5, 0, g, { cast: false });
          const top = particulas(Math.min(70, F.quantidade || 40), F.peca || 'bola', hx(F.cor2, hx(F.cor, '#9ad8ff')), [4, 6, 2, -2], 'subir');
          anima = (f, s) => { const h = Math.max(0.1, Math.min(1, (s.prog ?? 0.5) * 1.5)) * H; col.scale.y = h; col.position.y = h / 2; col.rotation.y = f * 0.05; top(f); };
          break;
        }
        case 'nuvem_tempestade': { // nuvem escura com raios
          altura = 20; const nv = toon({ color: hx(F.cor, '#3a3e4a') });
          for (let i = 0; i < 16; i++) { const b = add(new THREE.SphereGeometry(um(3, 6) * T, 12, 10), nv, um(-22, 22), um(16, 22), um(-30, -14), g, { cast: false }); b.scale.y = 0.6; }
          const raios = []; for (let i = 0; i < 3; i++) { const pts = []; let x = um(-14, 14), y = 16; while (y > 0) { pts.push(new THREE.Vector3(x, y, -16)); x += um(-1.5, 1.5); y -= um(1.5, 3); } pts.push(new THREE.Vector3(x, 0, -16));
            const r = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.12, 5), new THREE.MeshBasicMaterial({ color: hx(F.cor2, '#fff6b0') }), 0, 0, 0, g, { cast: false }); raios.push(r); }
          const chuva = particulas(Math.min(160, F.quantidade || 120), 'gota', '#bcd4ee', [16, 18, 4, -24], 'cair');
          anima = (f) => { raios.forEach((r, i) => { r.visible = ((f + i * 23) % 70) < 4; }); chuva(f); };
          break;
        }
        case 'explosao': { // bola de fogo crescendo e detritos voando
          altura = 6 * T;
          const bola = add(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: hx(F.cor, '#ff8a2a'), transparent: true, opacity: 0.9, depthWrite: false }), 0, 1, 0, g, { cast: false });
          const nucleo = add(new THREE.SphereGeometry(0.6, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff2a8', transparent: true, opacity: 0.95, depthWrite: false }), 0, 1, 0, g, { cast: false });
          const det = []; for (let i = 0; i < 30; i++) det.push(add(new THREE.BoxGeometry(um(0.2, 0.5), um(0.2, 0.5), um(0.2, 0.5)), toon({ color: '#3a3238' }), 0, 0, 0, g));
          anima = (f, s) => { const k = Math.min(1, (s.prog ?? 0.5) * 1.4); bola.scale.setScalar(0.2 + k * 6 * T); bola.material.opacity = 0.9 * (1 - k * 0.8); nucleo.scale.setScalar(0.2 + k * 3 * T); nucleo.material.opacity = 0.95 * (1 - k);
            det.forEach((d, i) => { const a = i * 2.4, v = (4 + (i % 6)) * T; d.position.set(Math.cos(a) * v * k, 1 + Math.max(0, v * 1.5 * k - 6 * k * k), Math.sin(a) * v * k * 0.6); d.rotation.set(f * 0.2 + i, f * 0.1, 0); }); };
          break;
        }
        default: { // particulas: chuva de qualquer coisa, neve, folhas, enxame, dinheiro…
          altura = 10;
          anima = particulas(Math.max(40, Math.min(220, (F.quantidade || 120) * 1.3)), F.peca || 'bola', hx(F.cor, '#bcd4ee'), [9, 12, 6, -14], F.movimento || 'cair');
        }
      }
      g.userData.anima = anima;
      return { altura };
    },
    canoa: (g) => { const m = add(new THREE.CircleGeometry(6, 40), toon({ color: '#3f8fb5' }), 0, 0.03, 0, g, { cast: false }); m.rotation.x = -Math.PI / 2;
      // casco visto de lado (perfil de canoa) e o vão escuro por dentro, com a pessoa sentada no meio
      const perfil = new THREE.Shape(); perfil.moveTo(-1.7, 0.58); perfil.quadraticCurveTo(0, 0.5, 1.7, 0.58); perfil.quadraticCurveTo(1.3, 0.12, 0.9, 0.06); perfil.lineTo(-0.9, 0.06); perfil.quadraticCurveTo(-1.3, 0.12, -1.7, 0.58);
      const casco = add(new THREE.ExtrudeGeometry(perfil, { depth: 0.72, bevelEnabled: false }), toon({ color: '#b5642e' }), 0, 0, -0.36, g);
      const dentro = add(new THREE.PlaneGeometry(2.9, 0.6), toon({ color: '#5a3018' }), 0, 0.5, 0, g, { cast: false }); dentro.rotation.x = -Math.PI / 2;
      add(tbox(0.12, 0.04, 0.72, 1), M.wood, 0.5, 0.52, 0, g);
      return { altura: 0.7, sentado: true }; },
    bicicleta: (g) => { const preto = toon({ color: '#2b2d3a' }), cor = toon({ color: '#d9483b' });
      for (const x of [-0.62, 0.62]) { const r_ = add(new THREE.TorusGeometry(0.36, 0.04, 8, 24), preto, x, 0.38, 0, g); }
      for (const [x1, y1, x2, y2] of [[-0.62, 0.38, 0, 0.42], [0, 0.42, 0.45, 0.85], [-0.62, 0.38, -0.1, 0.8], [-0.1, 0.8, 0.45, 0.85], [0.45, 0.85, 0.62, 0.38], [0, 0.42, -0.1, 0.8]]) {
        const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy); const b_ = add(new THREE.CylinderGeometry(0.03, 0.03, l, 6), cor, (x1 + x2) / 2, (y1 + y2) / 2, 0, g); b_.rotation.z = -Math.atan2(dx, dy); }
      add(tbox(0.25, 0.05, 0.12, 1), preto, -0.1, 0.84, 0, g); add(tbox(0.05, 0.05, 0.5, 1), preto, 0.45, 0.9, 0, g);
      return { altura: 1, sentado: true }; },
    sofa_tv: (g) => { const cs = toon({ color: '#5a6fb5' }); add(tbox(2.4, 0.5, 0.9, 1), cs, 0, 0.3, 0, g); add(tbox(2.4, 0.8, 0.25, 1), cs, 0, 0.8, -0.4, g); for (const s of [-1, 1]) add(tbox(0.25, 0.65, 0.9, 1), cs, s * 1.2, 0.5, 0, g);
      const tv = new THREE.Group(); tv.position.set(1.45, 0, 0.75); tv.rotation.y = -0.85; tv.scale.setScalar(0.85); g.add(tv); add(tbox(1.3, 0.45, 0.45, 1), M.wood, 0, 0.22, 0, tv);
      add(box(1.4, 0.82, 0.08), toon({ color: '#1e1e24' }), 0, 0.92, 0, tv); const tela = add(box(1.26, 0.7, 0.01), new THREE.MeshBasicMaterial({ color: '#7fb0e8' }), 0, 0.92, 0.05, tv, { cast: false });
      g.userData.tv = tela; return { altura: 1.2, sentado: true }; },
    palanque: (g) => { add(tbox(0.9, 1.1, 0.6, 1), toon({ color: '#6b4a32' }), 0, 0.55, 0, g); add(tbox(1.0, 0.06, 0.7, 1), M.wood, 0, 1.12, -0.03, g);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), M.iron, 0, 1.3, 0.12, g).rotation.x = -0.5; add(new THREE.SphereGeometry(0.05, 10, 8), toon({ color: '#2b2d3a' }), 0, 1.48, 0.22, g);
      add(new THREE.CircleGeometry(0.22, 24), toon({ color: '#f2c230' }), 0, 0.7, 0.31, g, { cast: false }); return { altura: 1.5 }; },
    pia: (g) => { add(tbox(1.6, 0.9, 0.65, 1), toon({ color: '#eef1f4' }), 0, 0.45, 0, g); add(tbox(1.7, 0.06, 0.72, 1), M.marbleTop, 0, 0.92, 0, g);
      add(tbox(0.7, 0.04, 0.4, 1), toon({ color: '#9aa3ad' }), 0, 0.95, 0.02, g, { cast: false }); add(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), M.iron, 0, 1.08, -0.22, g); add(box(0.04, 0.04, 0.2), M.iron, 0, 1.22, -0.13, g);
      for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), toon({ color: '#f4f2ec' }), 0.55, 0.97 + i * 0.03, 0.05, g); return { altura: 1.3 }; },
    liquidificador: (g) => { add(tbox(1.6, 0.9, 0.6, 1), M.wood, 0, 0.45, 0, g); add(tbox(1.7, 0.06, 0.7, 1), M.marbleTop, 0, 0.92, 0, g);
      add(tbox(0.26, 0.16, 0.26, 1), toon({ color: '#2b2d3a' }), 0.35, 1.03, 0, g); const copo = add(new THREE.CylinderGeometry(0.13, 0.1, 0.38, 14), toon({ color: '#dff1ff', transparent: true, opacity: 0.55 }), 0.35, 1.3, 0, g, { cast: false });
      const suco = add(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 14), toon({ color: pick(['#e05a7a', '#7ee08f', '#f0a43a', '#c49bff']) }), 0.35, 1.24, 0, g, { cast: false }); add(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14), toon({ color: '#2b2d3a' }), 0.35, 1.5, 0, g);
      g.userData.batendo = suco; for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.08, 10, 8), toon({ color: ['#ffd23a', '#e05a7a', '#7ee08f'][i] }), -0.3 + i * 0.18, 1.0, 0.1, g); return { altura: 1.5 }; },
    esteira_atv: (g) => { const cinza = toon({ color: '#3a3d48' }); add(tbox(0.9, 0.16, 2.0, 1), cinza, 0, 0.08, 0, g); const cinta = add(tbox(0.72, 0.02, 1.8, 1), toon({ color: '#1e1f26' }), 0, 0.17, 0, g, { cast: false });
      for (const s of [-1, 1]) { const b_ = add(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8), M.iron, s * 0.38, 0.72, -0.85, g); b_.rotation.x = 0.25; }
      add(tbox(0.85, 0.32, 0.1, 1), cinza, 0, 1.35, -1.0, g); add(box(0.5, 0.18, 0.01), new THREE.MeshBasicMaterial({ color: '#7ee08f' }), 0, 1.36, -0.94, g, { cast: false });
      return { altura: 1.5 }; },
    mesa_pc: (g) => { mesa(0, 0, 1.5, 0.7, 0.8, toon({ color: '#d9d2c4' }), g); const pc = computador(-0.5, 0.84, 0.05, g); pc.rotation.y = 0.75; return { altura: 1.4, sentado: true }; },
    fogao: (g) => {
      add(tbox(1.3, 0.9, 0.7, 1), toon({ color: '#e8e8ea' }), 0, 0.45, 0, g); add(tbox(1.3, 0.05, 0.7, 1), toon({ color: '#2b2d3a' }), 0, 0.92, 0, g);
      add(box(0.9, 0.5, 0.02), toon({ color: '#3a3d48' }), 0, 0.42, 0.36, g, { cast: false });
      const panela = add(new THREE.CylinderGeometry(0.22, 0.2, 0.25, 16), toon({ color: '#9aa3ad' }), 0.38, 1.07, 0.05, g);
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), toon({ color: '#e0a24a' }), 0.38, 1.19, 0.05, g, { cast: false });
      return { altura: 1.2, fumaca: [0.15, 1.3, 0] };
    },
    cavalete: (g) => {
      for (const s of [-1, 1]) { const p = add(tbox(0.06, 2.0, 0.06, 1), M.wood, s * 0.35, 1.0, 0, g); p.rotation.z = -s * 0.12; }
      const t = add(tbox(1.0, 0.8, 0.04, 1), toon({ color: '#f7f4ea' }), 0, 1.45, 0.06, g);
      const cores = ['#3c7ad9', '#e05a7a', '#ffd23a', '#4f9a5a']; const manchas = [];
      for (let i = 0; i < 6; i++) manchas.push(add(new THREE.CircleGeometry(0.1 + (i % 3) * 0.05, 12), toon({ color: cores[i % 4] }), -0.3 + (i % 3) * 0.3, 1.3 + Math.floor(i / 3) * 0.3, 0.085, g, { cast: false }));
      g.userData.manchas = manchas; return { altura: 2 };
    },
    telescopio: (g) => { const tb = add(new THREE.CylinderGeometry(0.16, 0.08, 1.4, 12), toon({ color: '#3c4a7a' }), 0, 1.7, 0, g); tb.rotation.z = -0.9; for (let i = 0; i < 3; i++) { const p = add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), M.iron, Math.cos(i * 2.1) * 0.25, 0.78, Math.sin(i * 2.1) * 0.25, g); p.rotation.set(Math.sin(i * 2.1) * 0.35, 0, -Math.cos(i * 2.1) * 0.35); } return { altura: 1.9 }; },
    balcao: (g) => { add(tbox(2.0, 1.0, 0.6, 1), M.wood, 0, 0.5, 0, g); add(tbox(2.1, 0.06, 0.7, 1), M.marbleTop, 0, 1.03, 0, g); const cx_ = add(tbox(0.45, 0.3, 0.35, 1), toon({ color: '#3a3d48' }), 0.55, 1.2, 0, g); add(box(0.3, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: '#7ee08f' }), 0.55, 1.3, 0.18, g, { cast: false }); for (let i = 0; i < 3; i++) add(tbox(0.25, 0.3, 0.25, 1), toon({ color: ['#e05a7a', '#ffd23a', '#7fc8ff'][i] }), -0.7 + i * 0.3, 1.21, 0, g); return { altura: 1.4 }; },
    bancada: (g) => { mesa(0, 0, 2.0, 0.8, 0.92, toon({ color: '#eceff2' }), g); const cores = ['#7ee08f', '#ff7aa8', '#7fc8ff', '#f2d36b']; for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.08, 0.13, 0.32, 10), toon({ color: cores[i], transparent: true, opacity: 0.92 }), -0.6 + i * 0.4, 1.12, 0.05, g, { cast: false }); return { altura: 1.3, fumaca: [0.2, 1.4, 0.05] }; },
    palco: (g) => { add(tbox(3, 0.3, 2, 1), M.wood, 0, 0.15, -0.3, g); add(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), M.iron, -0.95, 1.05, 0.1, g); add(new THREE.SphereGeometry(0.06, 8, 6), toon({ color: '#2b2d3a' }), -0.95, 1.82, 0.1, g); for (const s of [-1, 1]) add(tbox(0.5, 0.8, 0.4, 1), toon({ color: '#2b2d3a' }), s * 1.4, 0.7, -0.8, g); return { altura: 2 }; },
    horta: (g) => { add(tbox(2.2, 0.3, 0.8, 1), M.wood, 0, 0.15, 0, g); add(tbox(2.1, 0.05, 0.7, 1), Mt(P.dirt(7), 1, 1), 0, 0.31, 0, g, { cast: false }); const pl = []; for (let i = 0; i < 6; i++) { const b = add(new THREE.SphereGeometry(0.16, 8, 6), M.bush, -0.85 + i * 0.34, 0.42, (i % 2) * 0.2 - 0.1, g); pl.push(b); } g.userData.cresce = pl; return { altura: 0.8 }; },
    banco: (g) => { const w = toon({ color: '#5a3b2a' }); add(tbox(0.9, 0.08, 0.42, 1), w, 0, 0.44, 0, g); for (const sx of [-0.38, 0.38]) for (const sz of [-0.16, 0.16]) add(tbox(0.06, 0.42, 0.06, 1), w, sx, 0.21, sz, g); return { altura: 0.5 }; },
    cadeira: (g) => { const w = toon({ color: '#3a3f52' }); add(tbox(0.52, 0.08, 0.48, 1), w, 0, 0.44, 0, g); add(tbox(0.52, 0.62, 0.07, 1), w, 0, 0.78, -0.22, g); for (const sx of [-0.22, 0.22]) for (const sz of [-0.19, 0.19]) add(tbox(0.05, 0.42, 0.05, 1), w, sx, 0.21, sz, g); return { altura: 1.1 }; },
    sofa: (g) => { const cs = toon({ color: '#7a5ac9' }); add(tbox(2.4, 0.5, 0.9, 1), cs, 0, 0.3, 0, g); add(tbox(2.4, 0.8, 0.25, 1), cs, 0, 0.8, -0.4, g); for (const s of [-1, 1]) add(tbox(0.25, 0.65, 0.9, 1), cs, s * 1.2, 0.5, 0, g); return { altura: 1.2, sentado: true }; },
    cama: (g) => { add(tbox(2.4, 0.45, 1.2, 1), M.wood, 0, 0.22, 0, g); add(tbox(2.3, 0.18, 1.15, 1), toon({ color: '#f2efe6' }), 0, 0.53, 0, g); add(tbox(1.5, 0.14, 1.18, 1), toon({ color: '#5a7ac9' }), 0.38, 0.65, 0, g); add(tbox(0.45, 0.16, 0.7, 1), toon({ color: '#ffffff' }), -0.9, 0.7, 0, g); add(tbox(0.12, 1.1, 1.2, 1), M.wood, -1.2, 0.55, 0, g); return { altura: 1.1 }; },
  };
  // ================= MONTADOR DE CENÁRIO (lugar descrito pela IA a partir do roteiro) =================
  // spec = { tipo: 'interior'|'exterior', chao, cor_chao, parede, horizonte, janelas, objetos: [{ tipo, qtd, texto }] }
  // Nada aqui é um cenário pronto: o lugar é montado com peças, na quantidade e arrumação que a descrição pedir.
  if (nome === 'livre') {
    const L = spec || {};
    const hexOk = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
    const hsl = (hex) => { const n = parseInt(hex.slice(1), 16), R = (n >> 16 & 255) / 255, G = (n >> 8 & 255) / 255, B = (n & 255) / 255; const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2; let h = 0, sat = 0;
      if (mx !== mn) { const d = mx - mn; sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === R ? (G - B) / d + (G < B ? 6 : 0) : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; h *= 60; }
      return [Math.round(h), Math.round(sat * 100), Math.round(l * 100)]; };
    const interior = L.tipo === 'interior';
    const tingir = (m, cor) => { if (hexOk(cor)) { m.color = new THREE.Color(corEstilo(cor)).lerp(new THREE.Color('#ffffff'), 0.25); } return m; };
    const CHAO = {
      grama: () => { const g = M.grass.clone(); g.map = M.grass.map.clone(); g.map.repeat.set(60, 60); g.map.needsUpdate = true; return g; },
      areia: () => Mt(P.areia(37 + Math.floor(r() * 5)), 60, 60), terra: () => Mt(P.dirt(7), 40, 40), pedra: () => Mt(P.stone(4 + Math.floor(r() * 4), 30, 10, 62, 96, 48), 40, 40),
      calcada: () => Mt(P.calcada(22), 100, 100), asfalto: () => Mt(P.asfalto(21), 60, 60), neve: () => Mt(P.neve(42), 30, 30),
      madeira: () => Mt(P.planks(3 + Math.floor(r() * 5)), 3, 3), azulejo: () => Mt(P.azulejo(33, [pick([180, 30, 200, 120]), 10, 88]), 6, 6),
      carpete: () => Mt(P.carpete(30, [pick([215, 0, 150, 30, 270]), 25, 45]), 4, 4), marmore: () => Mt(P.marble(12 + Math.floor(r() * 6)), 4, 4),
      borracha: () => Mt(P.borrachaAcademia(41), 8, 6), cratera: () => Mt(P.cratera(43, 16, 48, 44), 36, 36), metal: () => Mt(P.gradeMetal(44), 8, 8), xadrez: () => Mt(P.xadrezPiso(45), 5, 5),
    };
    const tipoChao = CHAO[L.chao] ? L.chao : (interior ? 'madeira' : (L.chao === 'agua' ? 'areia' : 'grama'));
    const matChao = tingir(CHAO[tipoChao](), L.cor_chao);
    // ---------- base: sala ou terreno aberto ----------
    let S = null;
    if (interior) {
      S = salaParedes(hexOk(L.parede) ? hsl(corEstilo(L.parede)) : pick([[35, 45, 82], [200, 25, 84], [120, 20, 80], [15, 35, 85], [265, 18, 82], [45, 30, 76]]), matChao, 16, 11);
      if (L.janelas !== false) { const nj = 1 + Math.floor(r() * 2); for (let i = 0; i < nj; i++) janelaParede((i ? -6.2 : 6.2) * lado, 2.4, -S.d / 2, 1.8 + r() * 0.5, 1.6); }  // janelas nas pontas: o meio da parede fica para lousa, cartaz, quadro
    } else {
      const soAgua = L.chao === 'agua';
      const mar = L.horizonte === 'mar' && !soAgua;
      if (soAgua) { fazerAgua(1400, 1400, 0, -200); }
      else { const piso = chao(matChao, 400, mar ? 200 : 600); if (mar) piso.position.z = 94; }
      if (mar) { fazerAgua(900, 700, 0, -356); const borda = add(new THREE.PlaneGeometry(400, 1.2), toon({ color: '#f4f1ea' }), 0, 0.01, -6.2, world, { cast: false }); borda.rotation.x = -Math.PI / 2; }
    }
    // ---------- horizonte ----------
    if (!interior) {
      const hz = L.horizonte;
      if (hz === 'montanhas') { colinas(8); montanhas(12); }
      else if (hz === 'dunas') { const d1 = toon({ color: '#e6c38a' }), d2 = toon({ color: '#d4ab6e' }); for (let i = 0; i < 16; i++) { const a = Math.PI * (1.02 + r() * 0.96), d = 40 + r() * 160; const h = add(new THREE.SphereGeometry(18 + r() * 22, 20, 10), i % 2 ? d1 : d2, Math.cos(a) * d, -8, Math.sin(a) * d, world, { cast: false }); h.scale.set(1.6, 0.35 + r() * 0.2, 1); } montanhas(4); }
      else if (hz === 'predios') { const cores = [M.plaster, M.plaster2, Mt(P.tijolo(23), 1, 1), Mt(P.parede(24, [30, 45, 70]), 1, 1), Mt(P.parede(29, [200, 25, 72]), 1, 1)]; let x = -60; while (x < 60) { const w = 6 + r() * 6, h = 12 + r() * 30; predio(x + w / 2, -40 - r() * 20, w, 8, h, pick(cores)); x += w + 1.5; } colinas(6); }
      else if (hz === 'floresta') { for (let i = 0; i < 60; i++) { const a = Math.PI * (1.05 + r() * 0.9), d = 30 + r() * 60; arvore(Math.cos(a) * d, Math.sin(a) * d, 6 + r() * 6, r() < 0.5 ? 'cipreste' : 'redonda'); } colinas(10); montanhas(6); }
      else if (hz === 'neve') { const nv = toon({ color: '#f7fafc' }); for (let i = 0; i < 14; i++) { const a = Math.PI * (1.05 + r() * 0.9), d = 60 + r() * 160; const h = add(new THREE.SphereGeometry(30 + r() * 30, 20, 10), nv, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.4 + r() * 0.3; } montanhas(10); }
      else if (hz === 'mar') { colinas(4, M.hill, M.hillFar, 420); montanhas(4); }
      else if (hz === 'espaco') {
        const plan = new THREE.Group(); plan.position.set(-36 * lado, 52, -175); world.add(plan);
        add(new THREE.SphereGeometry(20, 24, 18), new THREE.MeshBasicMaterial({ color: pick(['#5c8ef2', '#e27d5f', '#a779e9']), fog: false }), 0, 0, 0, plan, { cast: false }).userData.ndSkip = true;
        const an = add(new THREE.RingGeometry(26, 37, 36), new THREE.MeshBasicMaterial({ color: '#f3d9a4', side: THREE.DoubleSide, transparent: true, opacity: 0.65, fog: false }), 0, 0, 0, plan, { cast: false });
        an.rotation.x = 1.18; an.rotation.y = 0.35; an.userData.ndSkip = true; montanhas(6);
      }
      else if (hz === 'vulcao') {
        const vg = new THREE.Group(); vg.position.set(18 * lado, -4, -260); world.add(vg);
        add(new THREE.ConeGeometry(95, 155, 9), toon({ color: '#4a3d3c' }), 0, 77, 0, vg, { cast: false });
        add(new THREE.ConeGeometry(28, 34, 9), new THREE.MeshBasicMaterial({ color: '#ff6a2a' }), 0, 142, 0, vg, { cast: false });
        colinas(8, toon({ color: '#5c4b44' }), toon({ color: '#453936' }));
      }
      else if (hz !== 'nada') { colinas(12); montanhas(8); }
    }
    // ---------- biblioteca de peças ----------
    const verde = toon({ color: '#4f8a4a' }), branco = toon({ color: '#eef1f4' }), ouro = toon({ color: '#c8a050' });
    const grupo = (x, z, rotY = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; world.add(g); return g; };
    const viaElemento = (tipo) => (x, z, o) => { const g = grupo(x, z, o.rot); const f = construtores[tipo]; if (f) f(g, o); return g; };
    const PECAS = {
      // ----- exterior -----
      arvore: { c: 'lado', f: (x, z) => arvore(x, z, 4 + r() * 4, 'redonda') }, pinheiro: { c: 'lado', f: (x, z) => { const g = grupo(x, z), h = 3 + r() * 4, pn = toon({ color: '#2f5a44' }); add(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 6), M.trunk, 0, 0.45, 0, g); for (let k = 0; k < 3; k++) add(new THREE.ConeGeometry(h * (0.34 - k * 0.08), h * 0.42, 9), pn, 0, 0.8 + k * h * 0.24, 0, g); } },
      palmeira: { c: 'lado', f: (x, z) => arvore(x, z, 5, 'palmeira') },
      cacto: { c: 'lado', f: (x, z) => { const g = grupo(x, z), h = 1.8 + r() * 1.6; add(new THREE.CylinderGeometry(0.28, 0.32, h, 10), verde, 0, h / 2, 0, g); add(new THREE.SphereGeometry(0.28, 10, 8), verde, 0, h, 0, g); for (const s of [-1, 1]) { if (r() < 0.3) continue; add(new THREE.CylinderGeometry(0.17, 0.17, 0.7, 8), verde, s * 0.45, h * 0.5, 0, g).rotation.z = Math.PI / 2; add(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 8), verde, s * 0.78, h * 0.5 + 0.42, 0, g); } } },
      arbusto: { c: 'perto', f: (x, z) => { add(new THREE.SphereGeometry(0.6 + r() * 0.6, 10, 8), M.bush, x, 0.25, z, world).scale.y = 0.7; } },
      flores: { c: 'perto', f: (x, z) => { for (let i = 0; i < 6; i++) { const fx = x + (r() - 0.5) * 1.4, fz = z + (r() - 0.5) * 1.0; add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), verde, fx, 0.17, fz, world); add(new THREE.SphereGeometry(0.09, 8, 6), toon({ color: pick(['#e05a7a', '#ffd23a', '#f2f2ee', '#8a5ac9']) }), fx, 0.38, fz, world); } } },
      pedra: { c: 'perto', f: (x, z) => { const p = add(new THREE.DodecahedronGeometry(0.5 + r() * 1.0, 0), M.stone, x, 0.25, z, world); p.scale.y = 0.6; p.rotation.y = r() * 6; } },
      cogumelo: { c: 'perto', f: (x, z) => { add(new THREE.CylinderGeometry(0.06, 0.08, 0.25, 8), toon({ color: '#f2efe6' }), x, 0.12, z, world); add(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon({ color: '#c0392b' }), x, 0.24, z, world); } },
      tronco: { c: 'perto', f: (x, z) => { const t = add(new THREE.CylinderGeometry(0.35, 0.4, 3, 10), M.trunk, x, 0.35, z, world); t.rotation.z = Math.PI / 2; t.rotation.y = r() * 3; } },
      casa: { c: 'fundo', f: (x, z) => casaTelhado(x, z, 4.5 + r() * 2, 4 + r() * 2, 3.4 + r() * 2, (r() - 0.5) * 0.8, r() < 0.5 ? M.plaster : M.plaster2) },
      predio: { c: 'fundo', f: (x, z) => predio(x, z, 5 + r() * 4, 6, 8 + r() * 14, pick([M.plaster, M.plaster2, Mt(P.tijolo(23), 1, 1)])) },
      poste: { c: 'lado', f: (x, z) => poste(x, z) },
      banco: { c: 'perto', f: viaElemento('banco') }, placa: { c: 'perto', f: viaElemento('placa') }, carro: { c: 'lado', f: viaElemento('carro') },
      fogueira: { c: 'perto', f: viaElemento('fogueira') }, carroca: { c: 'lado', f: viaElemento('carroca') }, estatua: { c: 'fundo', f: viaElemento('estatua') },
      castelo: { c: 'longe', f: viaElemento('castelo') }, palacio: { c: 'longe', f: viaElemento('palacio') }, farol: { c: 'longe', f: viaElemento('farol') }, muralha: { c: 'fundo', f: viaElemento('muralha') },
      ponte: { c: 'fundo', f: viaElemento('ponte') }, barco: { c: 'longe', f: viaElemento('navio') }, foguete: { c: 'fundo', f: viaElemento('foguete') }, trem: { c: 'fundo', f: viaElemento('trem') },
      cerca: { c: 'lado', f: (x, z) => { const g = grupo(x, z, (r() - 0.5) * 0.6); for (let i = 0; i < 5; i++) add(tbox(0.14, 1.1, 0.14, 1), M.beam, -2.2 + i * 1.1, 0.55, 0, g); for (const y of [0.45, 0.85]) add(tbox(4.8, 0.12, 0.08, 2), M.beam, 0, y, 0, g); } },
      barraca: { c: 'lado', f: (x, z) => { const g = grupo(x, z, (r() - 0.5) * 0.8); const t = add(new THREE.ConeGeometry(1.8, 2.2, 4), toon({ color: pick(['#c0503b', '#d9a441', '#4f7fb8', '#8a7a5a']) }), 0, 1.1, 0, g); t.rotation.y = Math.PI / 4; add(box(0.7, 1.1, 0.05), toon({ color: '#2b2430' }), 0, 0.55, 1.05, g, { cast: false }); } },
      piramide: { c: 'longe', f: (x, z) => { const hh = 18 + r() * 10, p = add(new THREE.ConeGeometry(hh * 0.95, hh, 4), toon({ color: '#dcb57a' }), x, hh / 2 - 0.5, z, world, { cast: false }); p.rotation.y = Math.PI / 4; } },
      moinho: { c: 'fundo', f: (x, z) => { const g = grupo(x, z); add(new THREE.CylinderGeometry(1.2, 1.8, 7, 10), M.plaster, 0, 3.5, 0, g); add(new THREE.ConeGeometry(1.6, 1.8, 10), M.roof, 0, 7.9, 0, g); const pa = new THREE.Group(); pa.position.set(0, 6.4, 1.5); g.add(pa); for (let i = 0; i < 4; i++) { const b = add(box(0.5, 4, 0.06), M.beam, 0, 2, 0, pa); b.position.set(Math.sin(i * Math.PI / 2) * 2, Math.cos(i * Math.PI / 2) * 2, 0); b.rotation.z = -i * Math.PI / 2; } anims.push((f) => { pa.rotation.z = f * 0.02; }); } },
      torre: { c: 'fundo', f: (x, z) => { const g = grupo(x, z); add(new THREE.CylinderGeometry(1.4, 1.6, 10, 12), M.stone, 0, 5, 0, g); add(new THREE.ConeGeometry(1.8, 2.6, 12), M.roof, 0, 11.3, 0, g); } },
      poco: { c: 'lado', f: (x, z) => { const g = grupo(x, z); add(new THREE.CylinderGeometry(0.9, 0.95, 0.9, 16, 1, true), M.stone, 0, 0.45, 0, g); for (const s of [-1, 1]) add(tbox(0.15, 1.9, 0.15, 1), M.beam, s * 0.8, 0.95, 0, g); add(new THREE.ConeGeometry(1.3, 0.7, 4), M.roof, 0, 2.2, 0, g).rotation.y = Math.PI / 4; } },
      monte_neve: { c: 'lado', f: (x, z) => { const h = add(new THREE.SphereGeometry(1 + r(), 12, 8), toon({ color: '#f7fafc' }), x, 0, z, world); h.scale.y = 0.5; } },
      montanha: { c: 'longe', f: viaElemento('montanha') }, casa_pequena: { c: 'fundo', f: (x, z) => casaTelhado(x, z, 3.5, 3.2, 2.6, (r() - 0.5) * 0.8) },
      // ----- interior (e as duas coisas) -----
      mesa: { c: 'sala', f: (x, z) => mesa(x, z, 1.6 + r() * 0.6, 0.9, 0.85, pick([M.wood, toon({ color: '#d9d2c4' })])) },
      cadeira: { c: 'sala', f: viaElemento('cadeira') }, sofa: { c: 'parede', f: viaElemento('sofa') }, cama: { c: 'parede', f: viaElemento('cama') },
      estante: { c: 'parede', f: (x, z, o) => estante(x, z, o.rot || 0) }, computador: { c: 'sala', f: viaElemento('computador') }, piano: { c: 'parede', f: viaElemento('piano') },
      balcao: { c: 'parede', f: viaElemento('balcao') }, fogao: { c: 'parede', f: viaElemento('fogao') }, bancada: { c: 'parede', f: viaElemento('bancada') },
      cofre: { c: 'parede', f: viaElemento('cofre') }, bau: { c: 'sala', f: viaElemento('bau') }, espelho: { c: 'parede', f: viaElemento('espelho') },
      planta: { c: 'canto', f: (x, z) => vaso(x, z, 1 + r() * 0.5) },
      lampada: { c: 'canto', f: (x, z) => { add(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), M.iron, x, 0.9, z, world); add(new THREE.ConeGeometry(0.35, 0.4, 10, 1, true), toon({ color: '#f2e2b0', side: THREE.DoubleSide }), x, 1.9, z, world); } },
      geladeira: { c: 'parede', f: (x, z) => { add(tbox(1.0, 2.2, 0.75, 1), branco, x, 1.1, z, world); add(box(0.05, 0.6, 0.05), M.iron, x - 0.4, 1.4, z + 0.4, world); } },
      armario: { c: 'parede', f: (x, z) => { add(tbox(1.4, 2.1, 0.6, 1), pick([M.wood, branco, toon({ color: '#5a6a8a' })]), x, 1.05, z, world); add(box(0.02, 1.9, 0.02), M.iron, x, 1.05, z + 0.31, world); } },
      maca: { c: 'parede', f: (x, z) => { const g = grupo(x, z); const cz = toon({ color: '#c9d0d6' }); add(tbox(2.2, 0.12, 1.0, 1), cz, 0, 0.62, 0, g); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(0.06, 0.62, 0.06), M.iron, sx, 0.31, sz * 0.44, g); add(tbox(2.1, 0.16, 0.95, 1), toon({ color: '#f7f7f4' }), 0, 0.76, 0, g); add(tbox(1.2, 0.1, 0.98, 1), toon({ color: '#9fc8e8' }), 0.4, 0.86, 0, g); } },
      monitor: { c: 'canto', f: (x, z) => { add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), M.iron, x, 0.8, z, world); add(box(0.7, 0.5, 0.12), toon({ color: '#2b2d3a' }), x, 1.7, z, world); const l = add(box(0.5, 0.025, 0.01), new THREE.MeshBasicMaterial({ color: '#5cff8a' }), x, 1.7, z + 0.07, world, { cast: false }); anims.push((f) => { l.position.y = 1.7 + (((f % 24) < 3) ? 0.09 : 0); }); } },
      televisao: { c: 'parede', f: (x, z) => { add(tbox(1.6, 0.5, 0.5, 1), M.wood, x, 0.25, z, world); add(box(1.5, 0.9, 0.08), toon({ color: '#1e1e24' }), x, 1.05, z, world); add(box(1.35, 0.76, 0.01), new THREE.MeshBasicMaterial({ color: '#7fb0e8' }), x, 1.05, z + 0.05, world, { cast: false }); } },
      trono: { c: 'centro_fundo', f: (x, z) => { const g = grupo(x, z); const al = toon({ color: '#9a2230' }); add(tbox(2.2, 0.3, 1.5, 1), M.marbleTop, 0, 0.15, 0, g); add(tbox(1.3, 0.5, 0.9, 1), ouro, 0, 0.55, 0, g); add(tbox(1.3, 2.0, 0.2, 1), ouro, 0, 1.6, -0.4, g); add(tbox(1.0, 0.12, 0.7, 1), al, 0, 0.82, 0.05, g); } },
      coluna: { c: 'lado_sala', f: (x, z) => { add(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 14), M.marble, x, 2.1, z, world); add(tbox(1.1, 0.25, 1.1, 1), M.marbleTop, x, 0.12, z, world); } },
      carteira: { c: 'sala', f: (x, z) => { mesa(x, z, 0.9, 0.55, 0.72, toon({ color: '#c8913a' })); add(tbox(0.45, 0.07, 0.42, 1), toon({ color: '#3a3f52' }), x, 0.42, z + 0.5, world); add(tbox(0.45, 0.45, 0.06, 1), toon({ color: '#3a3f52' }), x, 0.68, z + 0.7, world); } },
      caixa: { c: 'perto', f: (x, z) => { const s = 0.5 + r() * 0.4; add(tbox(s, s, s, 1), toon({ color: '#b08a5a' }), x, s / 2, z, world).rotation.y = r(); } },
      barril: { c: 'perto', f: (x, z) => { add(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 14), M.wood, x, 0.48, z, world); for (const y of [0.2, 0.76]) add(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14), M.iron, x, y, z, world); } },
      tapete: { c: 'chao', f: (x, z) => { const t = add(new THREE.PlaneGeometry(4 + r() * 2, 2.6 + r()), Mt(P.carpete(27 + Math.floor(r() * 9), [pick([10, 30, 200, 340, 120]), 45, 55]), 1, 1), x, 0.012, z, world, { cast: false }); t.rotation.x = -Math.PI / 2; } },
      // ----- na parede (interior) -----
      quadro: { c: 'na_parede', f: (x, y, z, o) => quadroParede(x, y, z, 1.4, 1.0, P.marble(3 + Math.floor(r() * 9))) },
      quadro_negro: { c: 'na_parede', f: (x, y, z, o) => quadroParede(x, y, z, 4, 1.6, P.quadroNegro(String(o.texto || '').slice(0, 16))) },
      cartaz: { c: 'na_parede', f: (x, y, z, o) => quadroParede(x, y, z, 2, 1.1, P.placaTexto(String(o.texto || '').slice(0, 14).toUpperCase(), '#f7f7f2', pick(['#3c7ad9', '#c0392b', '#2a9d8f']))) },
      neon: { c: 'na_parede', f: (x, y, z, o) => quadroParede(x, y + 0.35, z, 3.4, 1.05, P.letreiroNeon(String(o.texto || 'ESTUDIO').slice(0, 18), pick(['#39ff6a', '#4f8fff', '#ff5a9a', '#ffd23a']), '#121622')) },
      relogio: { c: 'na_parede', f: (x, y, z) => { add(new THREE.CircleGeometry(0.32, 24), toon({ color: '#f7f4ea' }), x, y + 0.6, z, world, { cast: false }); add(box(0.03, 0.22, 0.02), M.iron, x, y + 0.66, z + 0.02, world, { cast: false }); } },
      bandeira: { c: 'na_parede', f: (x, y, z) => { add(new THREE.PlaneGeometry(1.2, 2.6), toon({ color: pick(['#9a2230', '#2f3f8a', '#2a6a3a']), side: THREE.DoubleSide }), x, y + 0.4, z, world, { cast: false }); } },
      engrenagem: { c: 'na_parede', f: (x, y, z) => { const eg = new THREE.Group(); eg.position.set(x, y + 0.2, z + 0.04); world.add(eg); const br = toon({ color: pick(['#c89b48', '#b5633c']) }); add(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 18), br, 0, 0, 0, eg).rotation.x = Math.PI / 2; for (let k = 0; k < 8; k++) { const d = add(box(0.14, 0.22, 0.08), br, Math.cos(k * Math.PI / 4) * 0.62, Math.sin(k * Math.PI / 4) * 0.62, 0, eg); d.rotation.z = k * Math.PI / 4; } anims.push((f) => { eg.rotation.z = f * 0.025; }); } },
      rack_peso: { c: 'parede', f: (x, z) => { const g = grupo(x, z), fe = toon({ color: '#2b2d34' }); for (const sx of [-0.6, 0.6]) for (const sz of [-0.45, 0.45]) add(box(0.08, 2.3, 0.08), fe, sx, 1.15, sz, g); add(box(1.3, 0.08, 0.08), fe, 0, 2.26, -0.45, g); const br = add(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 10), M.iron, 0, 1.3, 0.46, g); br.rotation.z = Math.PI / 2; for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 16), M.red, s * 0.74, 1.3, 0.46, g).rotation.z = Math.PI / 2; } },
      esteira: { c: 'sala', f: (x, z) => { const g = grupo(x, z), fe = toon({ color: '#2b2d34' }); add(tbox(0.8, 0.14, 1.8, 1), fe, 0, 0.1, 0, g); add(box(0.62, 0.03, 1.55), toon({ color: '#1b1d22' }), 0, 0.18, 0.05, g); for (const sx of [-0.34, 0.34]) add(box(0.06, 1.15, 0.06), fe, sx, 0.65, -0.78, g); add(tbox(0.76, 0.28, 0.35, 1), fe, 0, 1.22, -0.76, g); } },
      bigorna: { c: 'sala', f: (x, z) => { const g = grupo(x, z); add(tbox(0.75, 0.5, 0.75, 1), M.beam, 0, 0.25, 0, g); add(tbox(0.92, 0.3, 0.4, 1), M.iron, 0, 0.65, 0, g); add(new THREE.ConeGeometry(0.18, 0.46, 10), M.iron, 0.58, 0.65, 0, g).rotation.z = -Math.PI / 2; } },
      lareira: { c: 'parede', f: (x, z) => { const g = grupo(x, z); add(tbox(2.2, 1.9, 0.75, 1.5), Mt(P.tijolo(23, 12), 1.5, 1.5), 0, 0.95, 0, g); add(box(1.1, 0.95, 0.5), toon({ color: '#1a1518' }), 0, 0.48, 0.16, g); add(new THREE.ConeGeometry(0.28, 0.65, 8), new THREE.MeshBasicMaterial({ color: '#ff9234' }), 0, 0.35, 0.2, g, { cast: false }); } },
      servidor: { c: 'parede', f: (x, z) => { const g = grupo(x, z); add(tbox(1.0, 2.25, 0.8, 1), toon({ color: '#1d222e' }), 0, 1.12, 0, g); const leds = []; for (let i = 0; i < 8; i++) leds.push(add(box(0.65, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#39ff6a' : '#4f8fff' }), 0, 0.45 + i * 0.21, 0.41, g, { cast: false })); anims.push((f) => leds.forEach((l, k) => { l.visible = ((f / 6 + k * 1.9) | 0) % 4 !== 0; })); } },
      celas: { c: 'parede', f: (x, z) => { const g = grupo(x, z); for (let i = -4; i <= 4; i++) add(new THREE.CylinderGeometry(0.035, 0.035, 2.8, 8), M.iron, i * 0.28, 1.4, 0, g); add(box(2.5, 0.08, 0.08), M.iron, 0, 2.75, 0, g); add(box(2.5, 0.08, 0.08), M.iron, 0, 1.35, 0, g); } },
      ringue: { c: 'fundo', f: (x, z) => { const g = grupo(x, z); add(tbox(5.4, 0.55, 5.4, 2), toon({ color: '#2b3448' }), 0, 0.28, 0, g); for (const sx of [-2.5, 2.5]) for (const sz of [-2.5, 2.5]) add(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 8), M.red, sx, 1.25, sz, g); for (const y of [0.95, 1.28, 1.6]) { add(box(5.0, 0.04, 0.04), branco, 0, y, 2.5, g); add(box(5.0, 0.04, 0.04), branco, 0, y, -2.5, g); } } },
      domo_espacial: { c: 'fundo', f: (x, z) => { const g = grupo(x, z); add(new THREE.CylinderGeometry(3.8, 4.2, 0.6, 18), toon({ color: '#cfd6e0' }), 0, 0.3, 0, g); add(new THREE.SphereGeometry(3.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon({ color: '#8fd0ff', transparent: true, opacity: 0.55 }), 0, 0.6, 0, g, { cast: false }); } },
      cratera_lunar: { c: 'perto', f: (x, z) => { const g = grupo(x, z); const an = add(new THREE.TorusGeometry(1.1, 0.24, 8, 20), M.stone, 0, 0.08, 0, g); an.rotation.x = Math.PI / 2; } },
      altar: { c: 'centro_fundo', f: (x, z) => { const g = grupo(x, z); add(tbox(2.6, 0.35, 1.4, 1), M.marbleTop, 0, 0.18, 0, g); add(tbox(1.8, 0.95, 0.95, 1), M.marble, 0, 0.82, 0, g); add(tbox(2.0, 0.12, 1.1, 1), ouro, 0, 1.34, 0, g); } },
      vitral: { c: 'na_parede', f: (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y + 0.15, z + 0.03); world.add(g); add(new THREE.PlaneGeometry(1.5, 2.4), new THREE.MeshBasicMaterial({ color: pick(['#5c9eff', '#f2a444', '#c96ef7']) }), 0, 0, 0, g, { cast: false }); add(box(1.6, 0.1, 0.08), M.iron, 0, 0, 0.02, g); add(box(0.1, 2.5, 0.08), M.iron, 0, 0, 0.02, g); } },
    };
    // ---------- arrumação: cada peça vai para uma vaga livre, longe do centro do palco ----------
    const ocupado = [];
    const livreEm = (x, z, raio) => ocupado.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > raio + or);
    const vaga = (classe) => {
      for (let t = 0; t < 14; t++) {
        let x, z, raio = 1.2, rot = 0;
        const sx = r() < 0.5 ? -1 : 1;
        if (interior) {
          const w = S.w, d = S.d;
          if (classe === 'parede') { x = (r() - 0.5) * (w - 3); z = -d / 2 + 0.7; if (Math.abs(x) < 1.6) continue; }
          else if (classe === 'centro_fundo') { x = 0; z = -d / 2 + 1.4; }
          else if (classe === 'canto') { x = sx * (w / 2 - 0.9); z = -d / 2 + 0.9 + r() * 4; raio = 0.6; }
          else if (classe === 'lado_sala') { x = sx * (w / 2 - 1.6); z = -d / 2 + 1.5 + r() * (d - 3); }
          else if (classe === 'chao') { x = (r() - 0.5) * 3; z = -1.5 - r(); raio = 0.1; }
          else { x = sx * (2.6 + r() * (w / 2 - 3.6)); z = -d / 2 + 1.6 + r() * (d / 2 - 0.5); }  // sala / perto / lado
          if (classe === 'parede' && Math.abs(x) > w / 2 - 1.2) continue;
        } else {
          if (classe === 'longe') { x = (r() - 0.5) * 140; z = -60 - r() * 80; raio = 12; }
          else if (classe === 'fundo') { x = sx * (3 + r() * 22); z = -12 - r() * 22; raio = 4; }
          else if (classe === 'perto') { x = sx * (2.4 + r() * 6); z = -1 - r() * 6; raio = 0.6; }
          else { x = sx * (3.6 + r() * 10); z = -2.5 - r() * 14; raio = 1.4; }  // lado
          if (L.horizonte === 'mar' && z < -6 && classe !== 'longe' && L.chao !== 'agua') continue;  // nada no mar
        }
        if (livreEm(x, z, raio)) { ocupado.push([x, z, raio]); return { x, z, rot: interior && classe === 'lado_sala' ? 0 : rot }; }
      }
      return null;
    };
    // espaço reservado para os elementos da história (objetos modelados, fenômenos): o lugar dele e um corredor livre até a câmera
    for (const e of ELEMENTOS) { if (!e.pos) continue; const [ex, , ez] = e.pos; const rd = e.tipo === 'modelo' ? 4 : 2.5;
      ocupado.push([ex, ez, rd]); for (let z = ez + 4; z < 2; z += 3) ocupado.push([ex * (z / ez), z, 2.2]); }
    const objs = (Array.isArray(L.objetos) ? L.objetos : []).slice(0, 14);
    let naParede = 0;
    for (const o of objs) {
      if (o.tipo === 'modelo') {  // objeto modelado pela IA: vai para o centro (sob o elenco), o fundo, o lado ou longe
        const { gm, raio, alt } = modelar(o); world.add(gm);
        const onde = o.onde || (raio > 6 ? 'longe' : raio > 2 ? 'fundo' : 'lado');
        if (onde === 'centro') { gm.position.set(0, 0, -1); ocupado.push([0, -1, raio]); continue; }
        let v = null; for (let t = 0; t < 10 && !v; t++) { const c = onde === 'perto' ? 'perto' : onde; const vv = vaga(c === 'longe' || c === 'fundo' || c === 'perto' || c === 'lado' ? c : 'fundo'); if (vv) v = vv; }
        if (v) { gm.position.set(v.x, 0, v.z); if (raio > 4 && onde !== 'longe') gm.position.z = Math.min(gm.position.z, -raio - 3); gm.rotation.y = (r() - 0.5) * 0.6; }
        else gm.position.set((r() - 0.5) * 20, 0, -20 - raio);
        continue;
      }
      const peca = PECAS[o.tipo]; if (!peca) continue;
      const qtd = Math.max(1, Math.min(o.qtd || 1, peca.c === 'longe' ? 3 : peca.c === 'fundo' ? 6 : 12));
      for (let i = 0; i < qtd; i++) {
        if (peca.c === 'na_parede') {
          if (!interior) continue;
          const px = [0, -3.6, 3.6, -1.8, 1.8][naParede++ % 5];
          peca.f(px * lado, 2.6, -S.d / 2 + 0.17, o); continue;
        }
        const v = vaga(peca.c); if (!v) break;
        peca.f(v.x, v.z, { ...o, rot: v.rot });
      }
    }
    // um lugar sem nada fica vazio: completa com o básico do tipo de lugar
    if (!objs.length) { if (interior) { PECAS.mesa.f(-3 * lado, -3); PECAS.estante.f(5 * lado, -4.6, {}); PECAS.planta.f(-6.5, -4.5); } else for (let i = 0; i < 10; i++) { const v = vaga('lado'); if (v) PECAS.arvore.f(v.x, v.z); } }
    extra.interior = interior;
  }
  for (const e of ELEMENTOS) {
    const fazer = construtores[e.tipo]; if (!fazer) { console.log('elemento desconhecido: ' + e.tipo); continue; }
    const pivo = new THREE.Group(); pivo.position.set(e.pos[0], e.pos[1] || 0, e.pos[2]); world.add(pivo); pivo.userData.elemId = e.id;
    const g = new THREE.Group(); pivo.add(g); g.rotation.y = e.giro || 0; const info = fazer(g, e) || {};
    if (e.escala) pivo.scale.setScalar(e.escala);
    els[e.id] = { pivo, g, e, base: pivo.position.clone(), ...info };
    { // monte de escombros escondido, aparece quando o elemento desaba ou explode
      const esc = new THREE.Group(); esc.position.copy(pivo.position); esc.visible = false; world.add(esc);
      const h = info.altura || 3, larg = Math.max(1.2, h * 0.8), rr = P.rng(e.id.length * 31 + 7), pedras = [];
      for (let i = 0; i < 26; i++) {
        const t = rr() * 0.9 + 0.1, w = (0.25 + rr() * 0.6) * Math.max(1, h / 6);
        const pd = add(new THREE.DodecahedronGeometry(w, 0), i % 3 ? M.stone : M.plaster, (rr() - 0.5) * larg * 1.6, w * 0.5 * t, (rr() - 0.5) * larg, esc);
        pd.rotation.set(rr() * 3, rr() * 3, rr() * 3); pd.userData.y0 = pd.position.y; pedras.push(pd);
      }
      for (let i = 0; i < 6; i++) { const v = add(tbox(larg * (0.3 + rr() * 0.4), 0.25, 0.4, 1), M.beam, (rr() - 0.5) * larg, 0.2 + rr() * 0.5, (rr() - 0.5) * larg * 0.6, esc); v.rotation.set(rr() * 0.6, rr() * 3, rr() * 0.8); }
      els[e.id].escombros = esc;
    }
  }
  // estado de cada elemento no quadro: {aparecer, sumir, cair, afundar, tremer, explodir, subir, mover, girar, luz, abrir}
  anims.push((f, W) => {
    for (const id in els) {
      const o = els[id], s = (W.elementos && W.elementos[id]) || {}, pv = o.pivo;
      pv.position.copy(o.base); pv.rotation.set(0, 0, 0);
      const esc = (o.e.escala || 1) * (s.aparecer !== undefined ? K.back(s.aparecer) : 1) * (s.sumir !== undefined ? 1 - K.smooth(s.sumir) : 1) * (s.explodir ? 1 + s.explodir * 0.6 : 1);
      const ent = s.entrada !== undefined ? K.back(Math.min(1, s.entrada)) : 1;
      pv.scale.setScalar(Math.max(0.0001, esc * ent)); pv.visible = esc > 0.002 && !(s.explodir >= 1) && s.visivel !== false;
      if (o.g.userData.manchas) o.g.userData.manchas.forEach((m, i) => { m.visible = (s.prog ?? 1) * 6 > i; });
      if (o.g.userData.cresce) o.g.userData.cresce.forEach((m, i) => { const k = 0.35 + 0.9 * Math.min(1, Math.max(0, (s.prog ?? 1) * 1.4 - i * 0.08)); m.scale.set(k, k * 1.3, k); });
      if (s.cair) { const t = K.easeIn(s.cair); pv.rotation.z = -t * Math.PI / 2 * 0.98; }
      if (s.desabar) { const t = K.easeIn(Math.min(1, s.desabar)); pv.scale.y *= 1 - t * 0.85; pv.rotation.z = t * 0.12; pv.rotation.x = -t * 0.08; if (t > 0.92) pv.visible = false; }
      if (o.escombros) { const k = Math.max(s.desabar || 0, s.explodir || 0); o.escombros.visible = k > 0.45; o.escombros.scale.setScalar(Math.min(1, (k - 0.45) / 0.4) * (o.e.escala || 1) + 0.001); }
      if (o.g.userData.balanca) o.g.userData.balanca.rotation.z = s.balancar ? Math.sin(f * 0.35) * 0.5 * (1 - Math.min(1, s.balancar) * 0.5) : 0;
      if (s.afundar) { const t = s.afundar; pv.position.y -= t * t * (o.altura || 4) * 1.1; pv.rotation.z = t * 0.5; pv.rotation.x = t * 0.25; }
      if (s.tremer) { pv.position.x += Math.sin(f * 2.3) * 0.08 * s.tremer; pv.rotation.z += Math.sin(f * 3.1) * 0.02 * s.tremer; }
      if (s.subir) { const t = s.subir; pv.position.y += t * t * 60; }
      if (s.mover) pv.position.x += K.smooth(s.mover) * (o.e.distancia || 12);
      if (s.girar) pv.rotation.y = s.girar * Math.PI * 2;
      if (o.e.tipo === 'navio' || o.e.flutua) { pv.position.y += Math.sin(f * 0.08) * 0.12; pv.rotation.z += Math.sin(f * 0.06) * 0.03; }
      const acesa = s.luz !== undefined ? s.luz > 0.5 : (o.e.luz ?? true);
      o.g.traverse((m) => { if (m.userData.luz) m.material = acesa ? MLuz : M.iron; if (m.userData.feixe) { m.visible = acesa; m.rotation.y = f * 0.035; } });
      if (o.g.userData.fogo) o.g.userData.fogo.forEach((m, i) => { m.scale.set(1 + Math.sin(f * 0.7 + i) * 0.15, 1 + Math.sin(f * 0.9 + i * 2) * 0.25, 1); m.visible = s.luz === undefined || s.luz > 0.5; });
      if (o.g.userData.chama) o.g.userData.chama.visible = !!s.subir || s.luz > 0.5;
      if (o.g.userData.tampa) o.g.userData.tampa.rotation.x = -(s.abrir || 0) * 1.6;
      if (o.g.userData.tela && pv.visible) o.g.userData.tela(f);
      if (o.g.userData.anima && pv.visible) o.g.userData.anima(f, s);
      if (o.g.userData.batendo) { o.g.userData.batendo.rotation.y = f * 0.9; o.g.userData.batendo.scale.y = 1 + Math.sin(f * 1.7) * 0.08; }
      if (o.g.userData.aneis) o.g.userData.aneis.forEach((a_, i) => { const t = ((f * 0.012) + i / 3) % 1; a_.scale.setScalar(0.6 + t * 5); a_.material.opacity = 0.55 * (1 - t); });
    }
  });

  return {
    interior: extra.interior,
    elementos: els,
    luz(L, noite) { // aplicado a cada quadro: janelas acendem à noite, água acompanha a luz
      const vistaCor = new THREE.Color(L.skyHor || '#cfe6ff');
      for (const m of janelasLuz) {
        if (m.userData.vista) { m.material.color.copy(vistaCor); continue; }
        m.material = noite && m.userData.acesa ? MLuzJanela : MJan;
      }
      if (extra.agua) { extra.agua.deep.value.set(L.waterDeep || '#2c6c8c'); extra.agua.shal.value.set(L.waterShal || '#5aaec4'); extra.agua.glint.value.set(L.glint || '#effaff'); }
    },
    anim(f, W) { for (const a of anims) a(f, W); },
  };
}
const MLuzJanela = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
