export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function ramp(v: number, a: number, b: number): number {
  if (a === b) return v >= b ? 1 : 0;
  return clamp((v - a) / (b - a), 0, 1);
}

export const ease = {
  smooth: (t: number) => {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  },
  in: (t: number) => {
    const x = clamp(t, 0, 1);
    return x * x;
  },
  out: (t: number) => {
    const x = clamp(t, 0, 1);
    return 1 - (1 - x) * (1 - x);
  },
  back: (t: number) => {
    const x = clamp(t, 0, 1);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  },
};
