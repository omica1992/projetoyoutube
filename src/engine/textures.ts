import * as THREE from "three";
import { mulberry32 } from "./math";

export function createToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    88, 88, 88, 255,
    178, 178, 178, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

export function canvasToTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function texPlanks(seed = 1): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  const r = mulberry32(seed);
  g.fillStyle = "#8c6239";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const y = i * 42.6;
    g.fillStyle = `rgb(${128 + Math.floor(r() * 24)}, ${86 + Math.floor(r() * 18)}, ${48 + Math.floor(r() * 12)})`;
    g.fillRect(0, y + 2, 256, 39);
    g.fillStyle = "rgba(35,20,10,0.35)";
    g.fillRect(0, y, 256, 3);
  }
  return c;
}

export function texStone(seed = 2): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  const r = mulberry32(seed);
  g.fillStyle = "#7b828e";
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const off = (row % 2) * 40;
    for (let col = -1; col < 4; col++) {
      const x = col * 86 + off;
      const v = 108 + Math.floor(r() * 34);
      g.fillStyle = `rgb(${v}, ${v + 4}, ${v + 12})`;
      g.fillRect(x + 3, y + 3, 80, 58);
    }
  }
  return c;
}

export function texGrass(seed = 3): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  const r = mulberry32(seed);
  g.fillStyle = "#4d8a3f";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = r() > 0.5 ? "#5a9c48" : "#3f7634";
    g.fillRect(r() * 252, r() * 252, 4 + r() * 8, 4 + r() * 8);
  }
  return c;
}

export function texSand(seed = 4): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  const r = mulberry32(seed);
  g.fillStyle = "#d9ba7b";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    g.fillStyle = r() > 0.5 ? "#e5ca8f" : "#c7a464";
    g.fillRect(r() * 250, r() * 250, 8 + r() * 14, 3 + r() * 4);
  }
  return c;
}

export function texAsphalt(seed = 5): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  const r = mulberry32(seed);
  g.fillStyle = "#343944";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 280; i++) {
    const v = 45 + Math.floor(r() * 28);
    g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    g.fillRect(r() * 254, r() * 254, 3, 3);
  }
  return c;
}

export function texGrid(bg = "#d8dee9", line = "#b8c2d4"): HTMLCanvasElement {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = line;
  g.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  return c;
}
