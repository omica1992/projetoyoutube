import * as THREE from "three";
import {
  AtividadeId,
  CenarioId,
  CustomModel3D,
  ElementoTipo,
  Fenomeno3D,
  LugarDef,
  OndeId,
  SceneElement,
} from "@/lib/vocabulary";
import { mulberry32 } from "./math";
import {
  canvasToTexture,
  texAsphalt,
  texGrass,
  texGrid,
  texPlanks,
  texSand,
  texStone,
} from "./textures";

export interface BuiltElement {
  id: string;
  tipo: ElementoTipo;
  group: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  lightRef?: THREE.SpotLight | THREE.PointLight;
  beaconMesh?: THREE.Mesh;
  doorMesh?: THREE.Object3D;
}

export interface BuiltScenario {
  group: THREE.Group;
  elements: Map<string, BuiltElement>;
  isInterior: boolean;
  waterMesh?: THREE.Mesh;
  animate: (timeSec: number) => void;
}

const ONDE_POS: Record<OndeId, [number, number, number]> = {
  fundo: [0, 0, -9],
  esquerda: [-4.5, 0, -3.5],
  direita: [4.5, 0, -3.5],
  longe: [0, 0, -28],
  mar: [7, -0.1, -22],
  centro: [0, 0, -2.5],
  "fundo-esquerda": [-6, 0, -11],
  "fundo-direita": [6, 0, -11],
  perto: [2.2, 0, 1.2],
};

function toon(color: string, grad: THREE.DataTexture, map?: THREE.Texture) {
  return new THREE.MeshToonMaterial({ color, gradientMap: grad, map: map || null });
}

function setShadows(obj: THREE.Object3D, cast = true) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = true;
    }
  });
}

function buildElementMesh(tipo: ElementoTipo, grad: THREE.DataTexture): Omit<BuiltElement, "id" | "basePos" | "baseRot"> {
  const g = new THREE.Group();
  let lightRef: THREE.SpotLight | THREE.PointLight | undefined;
  let beaconMesh: THREE.Mesh | undefined;
  let doorMesh: THREE.Object3D | undefined;

  switch (tipo) {
    case "farol": {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 8.5, 16), toon("#f1f5f9", grad));
      base.position.y = 4.25;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.32, 2.2, 16), toon("#dc2626", grad));
      stripe.position.y = 4.6;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.3, 16), toon("#1e293b", grad));
      top.position.y = 9.0;
      beaconMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 12, 10),
        new THREE.MeshBasicMaterial({ color: "#fde047" })
      );
      beaconMesh.position.y = 9.1;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.2, 16), toon("#dc2626", grad));
      roof.position.y = 10.2;
      const light = new THREE.PointLight("#fde047", 8, 35);
      light.position.y = 9.1;
      lightRef = light;
      g.add(base, stripe, top, beaconMesh, roof, light);
      break;
    }
    case "navio": {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.3, 6.4), toon("#78350f", grad));
      hull.position.y = 0.65;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 2.4), toon("#f8fafc", grad));
      cabin.position.set(0, 1.9, -0.5);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.4, 10), toon("#92400e", grad));
      mast.position.set(0, 3.2, 1.1);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.5, 0.12), toon("#fef3c7", grad));
      sail.position.set(0, 3.5, 1.2);
      g.add(hull, cabin, mast, sail);
      break;
    }
    case "carro": {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, 4.1), toon("#ef4444", grad));
      body.position.y = 0.68;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 2.1), toon("#fee2e2", grad));
      cab.position.set(0, 1.38, -0.15);
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-1.25, 1.25]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14), toon("#111827", grad));
          w.rotation.z = Math.PI / 2;
          w.position.set(sx, 0.38, sz);
          g.add(w);
        }
      }
      g.add(body, cab);
      break;
    }
    case "arvore": {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.6, 10), toon("#78350f", grad));
      trunk.position.y = 1.3;
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 12), toon("#22c55e", grad));
      c1.position.y = 3.2;
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), toon("#16a34a", grad));
      c2.position.set(0.7, 2.8, 0.4);
      g.add(trunk, c1, c2);
      break;
    }
    case "palmeira": {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 4.2, 10), toon("#92400e", grad));
      trunk.position.y = 2.1;
      trunk.rotation.z = 0.08;
      g.add(trunk);
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 1.9), toon("#22c55e", grad));
        const ang = (i / 6) * Math.PI * 2;
        leaf.position.set(Math.sin(ang) * 0.9, 4.1, Math.cos(ang) * 0.9);
        leaf.rotation.y = ang;
        leaf.rotation.x = 0.25;
        g.add(leaf);
      }
      break;
    }
    case "casa": {
      const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 3.6), toon("#fef3c7", grad));
      walls.position.y = 1.4;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.8, 4), toon("#b91c1c", grad));
      roof.position.y = 3.7;
      roof.rotation.y = Math.PI / 4;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.14), toon("#78350f", grad));
      door.position.set(0, 0.92, 1.82);
      doorMesh = door;
      g.add(walls, roof, door);
      break;
    }
    case "predio": {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 13, 4.2), toon("#475569", grad));
      tower.position.y = 6.5;
      g.add(tower);
      for (let r = 0; r < 5; r++) {
        for (const c of [-1.1, 1.1]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.12), toon("#fde047", grad));
          win.position.set(c, 2 + r * 2.2, 2.12);
          g.add(win);
        }
      }
      break;
    }
    case "fogueira": {
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 8), toon("#78350f", grad));
        log.position.y = 0.1;
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i / 4) * Math.PI;
        g.add(log);
      }
      beaconMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.1, 10),
        new THREE.MeshBasicMaterial({ color: "#f97316" })
      );
      beaconMesh.position.y = 0.65;
      const fl = new THREE.PointLight("#fb923c", 6, 12);
      fl.position.y = 0.9;
      lightRef = fl;
      g.add(beaconMesh, fl);
      break;
    }
    case "mesa": {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.2), toon("#92400e", grad));
      top.position.y = 0.85;
      g.add(top);
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-0.48, 0.48]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), toon("#78350f", grad));
          leg.position.set(sx, 0.425, sz);
          g.add(leg);
        }
      }
      break;
    }
    case "computador": {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.3), toon("#334155", grad));
      stand.position.y = 0.94;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), toon("#0f172a", grad));
      screen.position.y = 1.32;
      beaconMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.5, 0.09),
        new THREE.MeshBasicMaterial({ color: "#38bdf8" })
      );
      beaconMesh.position.y = 1.32;
      g.add(stand, screen, beaconMesh);
      break;
    }
    case "foguete": {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 4.8, 16), toon("#f8fafc", grad));
      body.position.y = 2.8;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 16), toon("#ef4444", grad));
      nose.position.y = 6.1;
      for (let i = 0; i < 3; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.9), toon("#ef4444", grad));
        const a = (i / 3) * Math.PI * 2;
        fin.position.set(Math.sin(a) * 1.1, 0.8, Math.cos(a) * 1.1);
        fin.rotation.y = a;
        g.add(fin);
      }
      g.add(body, nose);
      break;
    }
    case "cofre":
    case "bau": {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.0, 1.0),
        toon(tipo === "cofre" ? "#475569" : "#92400e", grad)
      );
      box.position.y = 0.5;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 0.28, 1.02),
        toon(tipo === "cofre" ? "#64748b" : "#b45309", grad)
      );
      lid.position.y = 1.12;
      doorMesh = lid;
      const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), toon("#fbbf24", grad));
      lock.rotation.x = Math.PI / 2;
      lock.position.set(0, 0.65, 0.54);
      g.add(box, lid, lock);
      break;
    }
    case "placa": {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 8), toon("#78350f", grad));
      post.position.y = 1.0;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.1), toon("#fef3c7", grad));
      board.position.y = 1.95;
      g.add(post, board);
      break;
    }
    case "quadro": {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.7, 0.12), toon("#78350f", grad));
      frame.position.y = 1.9;
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.45, 0.14), toon("#14532d", grad));
      board.position.y = 1.9;
      g.add(frame, board);
      break;
    }
    case "castelo": {
      const keep = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.4, 4.4), toon("#94a3b8", grad));
      keep.position.y = 2.7;
      g.add(keep);
      for (const sx of [-2.5, 2.5]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 7.2, 14), toon("#cbd5e1", grad));
        tower.position.set(sx, 3.6, 1.8);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.0, 14), toon("#1d4ed8", grad));
        cap.position.set(sx, 8.2, 1.8);
        g.add(tower, cap);
      }
      break;
    }
    case "estatua": {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.5), toon("#94a3b8", grad));
      ped.position.y = 0.7;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.1, 12), toon("#e2e8f0", grad));
      body.position.y = 2.4;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), toon("#e2e8f0", grad));
      head.position.y = 3.75;
      g.add(ped, body, head);
      break;
    }
    case "ponte": {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 2.6), toon("#92400e", grad));
      deck.position.y = 0.8;
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.5, 0.15), toon("#78350f", grad));
      rail1.position.set(0, 1.25, 1.2);
      const rail2 = rail1.clone();
      rail2.position.z = -1.2;
      g.add(deck, rail1, rail2);
      break;
    }
    case "montanha": {
      const m1 = new THREE.Mesh(new THREE.ConeGeometry(7.5, 14, 7), toon("#64748b", grad));
      m1.position.y = 7;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.8, 7), toon("#f8fafc", grad));
      cap.position.y = 11.6;
      g.add(m1, cap);
      break;
    }
    case "pedra":
    default: {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), toon("#64748b", grad));
      rock.position.y = 0.85;
      rock.scale.set(1.3, 0.85, 1.0);
      g.add(rock);
      break;
    }
  }

  setShadows(g, true);
  return { tipo, group: g, lightRef, beaconMesh, doorMesh };
}

export function buildActivityProp(atividade: AtividadeId, grad: THREE.DataTexture): THREE.Group | null {
  if (!atividade || atividade === "nenhuma") return null;
  const g = new THREE.Group();
  const wood = toon("#78350f", grad);
  const dark = toon("#1e293b", grad);
  const metal = toon("#94a3b8", grad);
  const white = toon("#f8fafc", grad);

  switch (atividade) {
    case "usar_computador":
    case "estudar":
    case "escrever": {
      const desk = buildElementMesh("mesa", grad).group;
      g.add(desk);
      if (atividade === "usar_computador") {
        const pc = buildElementMesh("computador", grad).group;
        g.add(pc);
      } else {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.34), toon("#dc2626", grad));
        book.position.set(0, 0.96, 0);
        g.add(book);
      }
      g.position.set(0, 0, 0.68);
      break;
    }
    case "dirigir": {
      const car = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.5), toon("#ef4444", grad));
      car.position.y = 0.42;
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 16), dark);
      wheel.position.set(0, 0.92, 0.42);
      wheel.rotation.x = 0.5;
      g.add(car, wheel);
      break;
    }
    case "cozinhar": {
      const stove = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 0.8), white);
      stove.position.y = 0.46;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.22, 12), metal);
      pot.position.set(0, 1.03, 0);
      g.add(stove, pot);
      g.position.set(0, 0, 0.62);
      break;
    }
    case "dormir": {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 2.2), wood);
      bed.position.y = 0.21;
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.2, 2.05), toon("#93c5fd", grad));
      mattress.position.y = 0.52;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.42), white);
      pillow.position.set(0, 0.66, -0.72);
      g.add(bed, mattress, pillow);
      break;
    }
    case "tocar_piano": {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.15, 0.65), dark);
      body.position.y = 0.58;
      const keys = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.28), white);
      keys.position.set(0, 0.85, 0.34);
      g.add(body, keys);
      g.position.set(0, 0, 0.72);
      break;
    }
    case "discursar": {
      const podium = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.12, 0.65), wood);
      podium.position.y = 0.56;
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8), metal);
      mic.position.set(0, 1.25, -0.1);
      mic.rotation.x = -0.35;
      g.add(podium, mic);
      g.position.set(0, 0, 0.55);
      break;
    }
    case "cantar": {
      const stage = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.15, 0.25, 18), toon("#312e81", grad));
      stage.position.y = 0.125;
      g.add(stage);
      break;
    }
    case "experimento": {
      const bench = buildElementMesh("mesa", grad).group;
      const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.26, 12), toon("#22d3ee", grad));
      flask.position.set(-0.2, 1.04, 0);
      const flask2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.22, 12), toon("#a855f7", grad));
      flask2.position.set(0.22, 1.02, 0);
      g.add(bench, flask, flask2);
      g.position.set(0, 0, 0.68);
      break;
    }
    case "observar_ceu": {
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8), dark);
      leg1.position.y = 0.62;
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.95, 12), white);
      scope.position.set(0, 1.32, 0);
      scope.rotation.x = 0.65;
      g.add(leg1, scope);
      g.position.set(0.55, 0, 0.45);
      break;
    }
    case "assistir_tv": {
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 0.85), toon("#475569", grad));
      sofa.position.y = 0.28;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 0.24), toon("#334155", grad));
      back.position.set(0, 0.72, -0.3);
      g.add(sofa, back);
      g.position.set(0, 0, -0.1);
      break;
    }
    case "pintar": {
      const easel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.08), wood);
      easel.position.y = 0.88;
      const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.06), white);
      canvas.position.set(0, 1.25, -0.04);
      g.add(easel, canvas);
      g.position.set(0.75, 0, 0.45);
      g.rotation.y = -0.5;
      break;
    }
    case "vender": {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.96, 0.75), toon("#b45309", grad));
      counter.position.y = 0.48;
      g.add(counter);
      g.position.set(0, 0, 0.65);
      break;
    }
    default:
      return null;
  }

  setShadows(g, true);
  return g;
}

export function buildScenario(
  cenario: CenarioId,
  elementos: SceneElement[],
  seed: number,
  grad: THREE.DataTexture,
  lugarDef?: LugarDef
): BuiltScenario {
  const group = new THREE.Group();
  const r = mulberry32(seed || 17);
  const isCustom = cenario === "livre" || Boolean(lugarDef && lugarDef.cenario === "livre");
  const isInterior = isCustom
    ? lugarDef?.tipo === "interior"
    : ["casa", "escritorio", "laboratorio", "escola", "hospital", "cozinha", "palco"].includes(cenario);
  let waterMesh: THREE.Mesh | undefined;

  // Chão principal
  let groundTex = canvasToTexture(texGrass(seed), 24, 24);
  let groundColor = lugarDef?.corChao || "#ffffff";
  if (isCustom) {
    groundTex = isInterior
      ? canvasToTexture(texPlanks(seed), 16, 16)
      : canvasToTexture(texGrid("#cbd5e1", "#94a3b8"), 20, 20);
  } else if (cenario === "cidade") groundTex = canvasToTexture(texAsphalt(seed), 24, 24);
  else if (cenario === "litoral" || cenario === "deserto") groundTex = canvasToTexture(texSand(seed), 24, 24);
  else if (cenario === "neve") {
    groundTex = canvasToTexture(texGrid("#eef2ff", "#dbeafe"), 24, 24);
    groundColor = "#f8fafc";
  } else if (cenario === "espaco") {
    groundTex = canvasToTexture(texStone(seed), 24, 24);
    groundColor = "#64748b";
  } else if (isInterior) {
    groundTex =
      cenario === "casa" || cenario === "palco"
        ? canvasToTexture(texPlanks(seed), 16, 16)
        : canvasToTexture(texGrid("#cbd5e1", "#94a3b8"), 18, 18);
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), toon(groundColor, grad, groundTex));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Paredes para interiores
  if (isInterior) {
    const wallColor =
      lugarDef?.corParede ||
      (cenario === "palco"
        ? "#1e1b4b"
        : cenario === "laboratorio" || cenario === "hospital"
        ? "#e2e8f0"
        : "#f1e8d6");
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 0.4), toon(wallColor, grad));
    backWall.position.set(0, 4.5, -8.5);
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 18), toon(wallColor, grad));
    leftWall.position.set(-10.5, 4.5, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = 10.5;
    group.add(backWall, leftWall, rightWall);
  }

  // Objetos automáticos do cenário sob medida (livre)
  if (isCustom && lugarDef?.objetos?.length) {
    const positions: [number, number][] = [
      [-4.2, -4.5],
      [4.2, -4.5],
      [0, -6.5],
      [-6.2, -7.5],
    ];
    lugarDef.objetos.forEach((tipo, idx) => {
      const m = buildElementMesh(tipo, grad).group;
      const [px, pz] = positions[idx % positions.length];
      m.position.set(px, 0, pz);
      group.add(m);
    });
  }

  // Mar para litoral
  if (cenario === "litoral") {
    waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 90),
      toon("#0284c7", grad, undefined)
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 0.04, -56);
    waterMesh.receiveShadow = true;
    group.add(waterMesh);
  }

  // Decoração procedural do cenário (prédios, árvores, montanhas ao fundo)
  if (cenario === "cidade") {
    for (let i = 0; i < 12; i++) {
      const h = 7 + r() * 14;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(3.6 + r() * 2.2, h, 3.6 + r() * 2),
        toon(i % 2 === 0 ? "#475569" : "#334155", grad)
      );
      const side = i % 2 === 0 ? -1 : 1;
      b.position.set(side * (9 + r() * 8), h / 2, -6 - i * 3.5);
      setShadows(b);
      group.add(b);
    }
  } else if (cenario === "floresta" || cenario === "campo") {
    const count = cenario === "floresta" ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const tree = buildElementMesh("arvore", grad).group;
      const side = i % 2 === 0 ? -1 : 1;
      tree.position.set(side * (6 + r() * 14), 0, -4 - r() * 24);
      tree.scale.setScalar(0.8 + r() * 0.6);
      group.add(tree);
    }
  } else if (cenario === "neve" || cenario === "deserto") {
    for (let i = 0; i < 6; i++) {
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(6 + r() * 5, 8 + r() * 9, 6),
        toon(cenario === "neve" ? "#e2e8f0" : "#d97706", grad)
      );
      peak.position.set(-28 + i * 11, 4, -26 - r() * 14);
      group.add(peak);
    }
  }

  // Elementos do storyboard
  const elementsMap = new Map<string, BuiltElement>();
  for (const el of elementos) {
    const built = buildElementMesh(el.tipo, grad);
    const coords = ONDE_POS[el.onde] || ONDE_POS.fundo;
    built.group.position.set(coords[0], coords[1], coords[2]);
    const rotY = coords[0] < 0 ? 0.35 : coords[0] > 0 ? -0.35 : 0;
    built.group.rotation.y = rotY;
    group.add(built.group);

    elementsMap.set(el.id, {
      ...built,
      id: el.id,
      basePos: built.group.position.clone(),
      baseRot: built.group.rotation.clone(),
    });
  }

  return {
    group,
    elements: elementsMap,
    isInterior,
    waterMesh,
    animate: (timeSec: number) => {
      if (waterMesh) {
        waterMesh.position.y = 0.04 + Math.sin(timeSec * 1.8) * 0.05;
      }
    },
  };
}

export function buildCustomModel3D(model: CustomModel3D, grad: THREE.DataTexture): THREE.Group {
  const g = new THREE.Group();
  let hasEmissive = false;

  for (const part of model.partes || []) {
    let geo: THREE.BufferGeometry;
    switch (part.forma) {
      case "cylinder":
        geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
        break;
      case "sphere":
        geo = new THREE.SphereGeometry(0.5, 14, 12);
        break;
      case "cone":
        geo = new THREE.ConeGeometry(0.5, 1, 14);
        break;
      case "torus":
        geo = new THREE.TorusGeometry(0.45, 0.14, 10, 20);
        break;
      case "box":
      default:
        geo = new THREE.BoxGeometry(1, 1, 1);
        break;
    }

    const mat = part.emissivo
      ? new THREE.MeshBasicMaterial({ color: part.cor || "#38bdf8" })
      : toon(part.cor || "#94a3b8", grad);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(part.pos[0], part.pos[1], part.pos[2]);
    mesh.scale.set(part.escala[0], part.escala[1], part.escala[2]);
    if (part.rot) mesh.rotation.set(part.rot[0], part.rot[1], part.rot[2]);
    mesh.castShadow = !part.emissivo;
    mesh.receiveShadow = true;
    g.add(mesh);

    if (part.emissivo && !hasEmissive) {
      hasEmissive = true;
      const glow = new THREE.PointLight(part.cor || "#38bdf8", 4, 10);
      glow.position.set(part.pos[0], part.pos[1], part.pos[2] + 0.3);
      g.add(glow);
    }
  }

  // Apoia a base do modelo em y = 0
  const box = new THREE.Box3().setFromObject(g);
  if (Number.isFinite(box.min.y)) {
    g.position.y -= box.min.y;
  }

  const wrapper = new THREE.Group();
  wrapper.add(g);
  const coords = ONDE_POS[model.onde] || ONDE_POS.esquerda;
  wrapper.position.set(coords[0], coords[1], coords[2]);
  return wrapper;
}

export interface BuiltFenomeno3D {
  fen: Fenomeno3D;
  group: THREE.Group;
  animate: (timeSec: number, progress: number) => void;
}

export function buildFenomeno3D(fen: Fenomeno3D, grad: THREE.DataTexture): BuiltFenomeno3D {
  const group = new THREE.Group();
  const coords = ONDE_POS[fen.onde || "fundo"] || ONDE_POS.fundo;
  group.position.set(coords[0], coords[1], coords[2]);
  const col1 = fen.cor || "#38bdf8";
  const col2 = fen.corSecundaria || "#818cf8";
  const children: THREE.Object3D[] = [];

  if (fen.tipo === "onda") {
    const wave = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 16, 16, 1, false, 0, Math.PI),
      toon(col1, grad)
    );
    wave.rotation.z = Math.PI / 2;
    wave.position.y = 2.6;
    const foam = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 1.4), toon(col2, grad));
    foam.position.set(0, 5.2, 1.2);
    group.add(wave, foam);
    children.push(wave, foam);
  } else if (fen.tipo === "portal") {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.22, 12, 32),
      new THREE.MeshBasicMaterial({ color: col1 })
    );
    ring.position.y = 2.4;
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(1.9, 24),
      new THREE.MeshBasicMaterial({ color: col2, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    core.position.y = 2.4;
    const light = new THREE.PointLight(col1, 8, 18);
    light.position.set(0, 2.4, 0.8);
    group.add(ring, core, light);
    children.push(ring, core);
  } else if (fen.tipo === "tornado") {
    for (let i = 0; i < 7; i++) {
      const r = 0.4 + i * 0.35;
      const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 8, 18), toon(i % 2 === 0 ? col1 : col2, grad));
      torus.rotation.x = Math.PI / 2;
      torus.position.y = 0.5 + i * 0.9;
      group.add(torus);
      children.push(torus);
    }
  } else if (fen.tipo === "feixe") {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.1, 14, 16),
      new THREE.MeshBasicMaterial({ color: col1, transparent: true, opacity: 0.7 })
    );
    beam.position.y = 7;
    const light = new THREE.PointLight(col1, 10, 20);
    light.position.y = 2.5;
    group.add(beam, light);
    children.push(beam);
  } else if (fen.tipo === "chuva_objetos") {
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), toon(i % 2 === 0 ? col1 : col2, grad));
      m.position.set(((i % 4) - 1.5) * 2.1, 1 + (i % 5) * 1.4, -1 + Math.floor(i / 4) * 1.2);
      group.add(m);
      children.push(m);
    }
  } else if (fen.tipo === "explosao_luz") {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 16, 14),
      new THREE.MeshBasicMaterial({ color: col1, transparent: true, opacity: 0.85 })
    );
    orb.position.y = 2.0;
    const light = new THREE.PointLight(col1, 14, 24);
    light.position.y = 2.0;
    group.add(orb, light);
    children.push(orb);
  } else {
    // nuvem_energia
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 10, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? col1 : col2, transparent: true, opacity: 0.85 })
      );
      const a = (i / 8) * Math.PI * 2;
      s.position.set(Math.cos(a) * 1.8, 1.8 + (i % 3) * 0.4, Math.sin(a) * 1.8);
      group.add(s);
      children.push(s);
    }
  }

  group.visible = false;

  return {
    fen,
    group,
    animate: (timeSec: number, progress: number) => {
      if (fen.tipo === "portal") {
        children[0].rotation.z = timeSec * 2.5;
        const pulse = 0.92 + Math.sin(timeSec * 6) * 0.1;
        children[1].scale.setScalar(pulse);
      } else if (fen.tipo === "tornado") {
        children.forEach((c, idx) => {
          c.position.x = Math.sin(timeSec * 5 + idx) * 0.35;
          c.rotation.z = timeSec * 4 + idx;
        });
      } else if (fen.tipo === "onda") {
        group.position.z = coords[2] + progress * 6;
        group.position.y = Math.sin(timeSec * 3) * 0.25;
      } else if (fen.tipo === "feixe") {
        const s = 0.8 + Math.sin(timeSec * 12) * 0.22;
        children[0].scale.set(s, 1, s);
      } else if (fen.tipo === "chuva_objetos") {
        children.forEach((c, idx) => {
          c.position.y = ((8 - ((timeSec * 5 + idx * 0.9) % 8)) % 8) + 0.3;
          c.rotation.x = timeSec * 3 + idx;
          c.rotation.y = timeSec * 2 + idx;
        });
      } else if (fen.tipo === "explosao_luz") {
        const sc = 0.5 + Math.sin(progress * Math.PI) * 2.4;
        children[0].scale.setScalar(Math.max(0.3, sc));
      } else {
        group.rotation.y = timeSec * 1.8;
        children.forEach((c, idx) => {
          c.position.y = 1.6 + Math.sin(timeSec * 4 + idx) * 0.45;
        });
      }
    },
  };
}
