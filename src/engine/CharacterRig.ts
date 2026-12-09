import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ActorDef, ActorFicha, ObjetoId } from "@/lib/vocabulary";

export interface StylizedCharacterRig {
  id: string;
  nome: string;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouth: THREE.Mesh;
  shoulderL: THREE.Group;
  forearmL: THREE.Group;
  shoulderR: THREE.Group;
  forearmR: THREE.Group;
  propSocket: THREE.Group;
  hipL: THREE.Group;
  shinL: THREE.Group;
  hipR: THREE.Group;
  shinR: THREE.Group;
  currentProp: ObjetoId | null;
  glbRoot?: THREE.Object3D;
  glbMixer?: THREE.AnimationMixer;
  glbDuration?: number;
  baseY: number;
  baseScale: number;
}

function toonMat(color: string, grad: THREE.DataTexture, extra?: THREE.MeshToonMaterialParameters) {
  return new THREE.MeshToonMaterial({ color, gradientMap: grad, ...extra });
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function buildHandProp(tipo: ObjetoId, grad: THREE.DataTexture): THREE.Group {
  const g = new THREE.Group();
  const metal = toonMat("#cbd5e1", grad);
  const dark = toonMat("#1e293b", grad);
  const wood = toonMat("#8b5a2b", grad);
  const gold = toonMat("#fbbf24", grad);
  const paper = toonMat("#f8fafc", grad);

  switch (tipo) {
    case "celular": {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.02), dark);
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.145, 0.022), toonMat("#38bdf8", grad));
      g.add(body, scr);
      break;
    }
    case "livro": {
      const cov = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.045), toonMat("#b91c1c", grad));
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.036), paper);
      pages.position.x = 0.015;
      g.add(cov, pages);
      break;
    }
    case "xicara": {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.11, 14), paper);
      const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 12), toonMat("#451a03", grad));
      coffee.position.y = 0.052;
      g.add(cup, coffee);
      break;
    }
    case "lupa": {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.16, 10), wood);
      handle.position.y = 0.06;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 10, 20), gold);
      ring.position.y = 0.2;
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.01, 18),
        toonMat("#bae6fd", grad, { transparent: true, opacity: 0.65 })
      );
      glass.rotation.x = Math.PI / 2;
      glass.position.y = 0.2;
      g.add(handle, ring, glass);
      break;
    }
    case "frasco": {
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.14, 14), toonMat("#22d3ee", grad));
      bottle.position.y = 0.07;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.06, 12), paper);
      neck.position.y = 0.16;
      g.add(bottle, neck);
      break;
    }
    case "dinheiro": {
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.09), toonMat("#16a34a", grad));
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.054, 0.094), paper);
      g.add(stack, band);
      break;
    }
    case "chave": {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 10), gold);
      shaft.position.y = 0.1;
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 8, 16), gold);
      bow.position.y = 0.22;
      g.add(shaft, bow);
      break;
    }
    case "lanterna": {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.2, 12), dark);
      body.rotation.x = Math.PI / 2;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.07, 14), gold);
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.12;
      g.add(body, head);
      break;
    }
    case "espada": {
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), wood);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.04), gold);
      guard.position.y = 0.07;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.016), metal);
      blade.position.y = 0.36;
      g.add(hilt, guard, blade);
      break;
    }
    case "microfone": {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.18, 10), dark);
      rod.position.y = 0.08;
      const mic = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), metal);
      mic.position.y = 0.19;
      g.add(rod, mic);
      break;
    }
    case "haltere": {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 10), metal);
      bar.rotation.z = Math.PI / 2;
      const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14), dark);
      w1.rotation.z = Math.PI / 2;
      w1.position.x = -0.12;
      const w2 = w1.clone();
      w2.position.x = 0.12;
      g.add(bar, w1, w2);
      break;
    }
    case "trofeu": {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), dark);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.045, 0.16, 14), gold);
      cup.position.y = 0.13;
      g.add(base, cup);
      break;
    }
    case "martelo": {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10), wood);
      stick.position.y = 0.14;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.065), metal);
      head.position.y = 0.27;
      g.add(stick, head);
      break;
    }
    case "flor": {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 8), toonMat("#15803d", grad));
      stem.position.y = 0.12;
      const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), toonMat("#f43f5e", grad));
      blossom.position.y = 0.25;
      g.add(stem, blossom);
      break;
    }
    case "caneta": {
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.2, 8), toonMat("#2563eb", grad));
      pen.position.y = 0.1;
      g.add(pen);
      break;
    }
    case "comida": {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.025, 16), paper);
      const food = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), toonMat("#ea580c", grad));
      food.position.y = 0.04;
      g.add(plate, food);
      break;
    }
    case "placa": {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), wood);
      stick.position.y = 0.14;
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.02), paper);
      board.position.y = 0.3;
      g.add(stick, board);
      break;
    }
    case "papel":
    default: {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.012), paper);
      sheet.position.y = 0.08;
      g.add(sheet);
      break;
    }
  }
  enableShadows(g);
  return g;
}

export function buildCharacterRig(def: ActorDef, grad: THREE.DataTexture): StylizedCharacterRig {
  const f: ActorFicha = def.ficha || {};
  const isChild = f.corpo === "crianca";
  const isStrong = f.corpo === "forte";
  const isOld = f.corpo === "idoso";

  const skinCol = f.pele || "#f2c6a0";
  const shirtCol = f.jaleco || f.terno || f.vestido || f.camisa || "#3b82f6";
  const pantsCol = f.vestido || f.calca || "#1e293b";
  const shoeCol = f.sapato || "#111827";
  const hairCol = isOld ? "#e5e7eb" : f.corCabelo || "#2c1d14";

  const skinMat = toonMat(skinCol, grad);
  const shirtMat = toonMat(shirtCol, grad);
  const pantsMat = toonMat(pantsCol, grad);
  const shoeMat = toonMat(shoeCol, grad);
  const hairMat = toonMat(hairCol, grad);
  const darkMat = toonMat("#111827", grad);
  const whiteMat = toonMat("#ffffff", grad);

  const root = new THREE.Group();
  const baseScale = isChild ? 0.76 : 1.0;
  root.scale.setScalar(baseScale);

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.86, 0);
  root.add(pelvis);

  const torsoW = isStrong ? 0.56 : 0.44;
  const torsoD = isStrong ? 0.3 : 0.25;
  const torso = new THREE.Group();
  pelvis.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.54, torsoD), shirtMat);
  chestMesh.position.y = 0.27;
  torso.add(chestMesh);

  const hipsMesh = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.94, 0.16, torsoD * 0.95), pantsMat);
  hipsMesh.position.y = -0.03;
  pelvis.add(hipsMesh);

  if (f.avental) {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.82, 0.48, 0.04), toonMat(f.avental, grad));
    apron.position.set(0, 0.18, torsoD / 2 + 0.015);
    torso.add(apron);
  }
  if (f.gravata) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.03), toonMat(f.gravata, grad));
    tie.position.set(0, 0.32, torsoD / 2 + 0.015);
    torso.add(tie);
  }

  // Pescoço e cabeça 3D estilizada
  const neck = new THREE.Group();
  neck.position.set(0, 0.56, 0);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.25, 0);
  neck.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), skinMat);
  headMesh.scale.set(0.95, 1.06, 0.94);
  head.add(headMesh);

  // Orelhas
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
    ear.position.set(s * 0.22, -0.01, -0.01);
    head.add(ear);
  }

  // Nariz estilizado
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), skinMat);
  nose.position.set(0, -0.01, 0.22);
  head.add(nose);

  // Olhos, pálpebras e sobrancelhas
  const eyeGeo = new THREE.SphereGeometry(0.042, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.023, 10, 8);
  const eyeL = new THREE.Mesh(eyeGeo, whiteMat);
  eyeL.position.set(-0.085, 0.045, 0.195);
  const pupilL = new THREE.Mesh(pupilGeo, darkMat);
  pupilL.position.set(0, 0, 0.026);
  eyeL.add(pupilL);

  const eyeR = new THREE.Mesh(eyeGeo, whiteMat);
  eyeR.position.set(0.085, 0.045, 0.195);
  const pupilR = new THREE.Mesh(pupilGeo, darkMat);
  pupilR.position.set(0, 0, 0.026);
  eyeR.add(pupilR);
  head.add(eyeL, eyeR);

  const lidGeo = new THREE.BoxGeometry(0.095, 0.09, 0.05);
  const eyelidL = new THREE.Mesh(lidGeo, skinMat);
  eyelidL.position.set(-0.085, 0.09, 0.21);
  eyelidL.scale.y = 0.01;
  const eyelidR = new THREE.Mesh(lidGeo, skinMat);
  eyelidR.position.set(0.085, 0.09, 0.21);
  eyelidR.scale.y = 0.01;
  head.add(eyelidL, eyelidR);

  const browGeo = new THREE.BoxGeometry(0.095, 0.024, 0.03);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.085, 0.12, 0.21);
  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.085, 0.12, 0.21);
  head.add(browL, browR);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.035), toonMat("#7f1d1d", grad));
  mouth.position.set(0, -0.095, 0.21);
  head.add(mouth);

  // Óculos
  if (f.oculos) {
    const rimMat = toonMat("#0f172a", grad);
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 8, 18), rimMat);
      ring.position.set(s * 0.085, 0.045, 0.232);
      head.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.01, 0.01), rimMat);
    bridge.position.set(0, 0.05, 0.232);
    head.add(bridge);
  }

  // Barba / bigode
  if (f.barba) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hairMat);
    beard.position.set(0, -0.04, 0.03);
    beard.scale.set(0.95, 1.0, 0.96);
    head.add(beard);
  }
  if (f.bigode) {
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.04), hairMat);
    stache.position.set(0, -0.058, 0.215);
    head.add(stache);
  }

  // Cabelo
  if (f.cabelo !== "careca") {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    cap.position.set(0, 0.03, -0.01);
    head.add(cap);
    if (f.cabelo === "longo") {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.2), hairMat);
      backHair.position.set(0, -0.1, -0.14);
      head.add(backHair);
    }
  }

  // Chapéus
  const hatCol = f.corChapeu || "#dc2626";
  const hatMat = toonMat(hatCol, grad);
  if (f.cabelo === "bone" || f.chapeu === "chapeu") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hatMat);
    dome.position.y = 0.05;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 18), hatMat);
    brim.position.set(0, 0.06, f.cabelo === "bone" ? 0.08 : 0);
    head.add(dome, brim);
  } else if (f.chapeu === "gorro") {
    const beanie = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.22, 16), hatMat);
    beanie.position.y = 0.16;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), whiteMat);
    pom.position.y = 0.29;
    head.add(beanie, pom);
  } else if (f.chapeu === "cartola") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.025, 18), darkMat);
    brim.position.y = 0.14;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.28, 16), darkMat);
    top.position.y = 0.29;
    head.add(brim, top);
  } else if (f.chapeu === "coroa") {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.13, 8), toonMat("#facc15", grad));
    crown.position.y = 0.21;
    head.add(crown);
  } else if (f.chapeu === "chef") {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 16), whiteMat);
    band.position.y = 0.18;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), whiteMat);
    puff.position.y = 0.29;
    head.add(band, puff);
  } else if (f.chapeu === "capacete") {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.275, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), toonMat("#eab308", grad));
    helm.position.y = 0.04;
    head.add(helm);
  } else if (f.chapeu === "mago") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 18), toonMat("#4338ca", grad));
    brim.position.y = 0.14;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 16), toonMat("#4338ca", grad));
    cone.position.y = 0.36;
    head.add(brim, cone);
  }

  // Braços articulados
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (torsoW / 2 + 0.08), 0.48, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.28, 12), shirtMat);
    upper.position.y = -0.14;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.28, 0);
    shoulder.add(forearm);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.26, 12), skinMat);
    lower.position.y = -0.13;
    forearm.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), skinMat);
    hand.position.y = -0.27;
    forearm.add(hand);

    return { shoulder, forearm };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const propSocket = new THREE.Group();
  propSocket.position.set(0, -0.28, 0.05);
  rightArm.forearm.add(propSocket);

  // Pernas articuladas
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * (torsoW * 0.27), -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.075, 0.4, 12), pantsMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.4, 0);
    hip.add(shin);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.36, 12), pantsMat);
    calf.position.y = -0.18;
    shin.add(calf);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
    foot.position.set(0, -0.37, 0.05);
    shin.add(foot);

    return { hip, shin };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  enableShadows(root);

  const rig: StylizedCharacterRig = {
    id: def.id,
    nome: def.nome,
    root,
    pelvis,
    torso,
    neck,
    head,
    eyeL,
    eyeR,
    eyelidL,
    eyelidR,
    browL,
    browR,
    mouth,
    shoulderL: leftArm.shoulder,
    forearmL: leftArm.forearm,
    shoulderR: rightArm.shoulder,
    forearmR: rightArm.forearm,
    propSocket,
    hipL: leftLeg.hip,
    shinL: leftLeg.shin,
    hipR: rightLeg.hip,
    shinR: rightLeg.shin,
    currentProp: null,
    baseY: 0,
    baseScale,
  };

  if (f.glbUrl) {
    loadGlbIntoRig(rig, f.glbUrl).catch(() => {
      // mantém rig procedural se o GLB falhar
    });
  }

  return rig;
}

export async function loadGlbIntoRig(rig: StylizedCharacterRig, url: string): Promise<void> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.01 ? 1.8 / size.y : 1;
  model.scale.setScalar(scale);

  box.setFromObject(model);
  const center = new THREE.Vector3();
  box.getCenter(center);
  model.position.set(-center.x, -box.min.y, -center.z);
  enableShadows(model);

  rig.pelvis.visible = false;
  rig.glbRoot = model;
  rig.root.add(model);

  if (gltf.animations && gltf.animations.length > 0) {
    const mixer = new THREE.AnimationMixer(model);
    const clip = gltf.animations[0];
    mixer.clipAction(clip).play();
    rig.glbMixer = mixer;
    rig.glbDuration = clip.duration || 1;
  }
}

export function setRigProp(rig: StylizedCharacterRig, prop: ObjetoId | null, grad: THREE.DataTexture) {
  if (rig.currentProp === prop) return;
  rig.currentProp = prop;
  while (rig.propSocket.children.length > 0) {
    rig.propSocket.remove(rig.propSocket.children[0]);
  }
  if (prop) {
    rig.propSocket.add(buildHandProp(prop, grad));
  }
}
