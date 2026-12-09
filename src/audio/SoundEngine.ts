import { ClimaId, EfeitoId, Storyboard, TimingsData } from "@/lib/vocabulary";
import { Director, FPS } from "@/engine/Director";

const SR = 48000;

export interface MixOptions {
  voiceGain?: number;
  musicGain?: number;
  sfxGain?: number;
}

export interface MixResult {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
  wavBlob: Blob;
  lufs: number;
}

function makeNoise(samples: number, seed = 7): Float32Array {
  const out = new Float32Array(samples);
  let s = seed >>> 0;
  for (let i = 0; i < samples; i++) {
    s = (1664525 * s + 1013904223) >>> 0;
    out[i] = (s / 4294967296) * 2 - 1;
  }
  return out;
}

function onePoleLowPass(x: Float32Array, cutoffHz: number): Float32Array {
  const out = new Float32Array(x.length);
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SR;
  const alpha = dt / (rc + dt);
  let acc = 0;
  for (let i = 0; i < x.length; i++) {
    acc += alpha * (x[i] - acc);
    out[i] = acc;
  }
  return out;
}

function synthPluck(freq: number, durSec = 0.45): Float32Array {
  const n = Math.floor(durSec * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / (durSec * 0.35));
    let s = 0;
    for (let k = 1; k <= 5; k++) {
      s += (Math.pow(0.55, k - 1) * Math.sin(2 * Math.PI * freq * k * t)) / k;
    }
    out[i] = s * env * 0.5;
  }
  return out;
}

function synthWhoosh(durSec = 0.4): Float32Array {
  const n = Math.floor(durSec * SR);
  const nz = onePoleLowPass(makeNoise(n, 19), 1500);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const env = Math.pow(Math.sin((Math.PI * i) / n), 2);
    out[i] = nz[i] * env * 0.5;
  }
  return out;
}

function synthPop(f0 = 520): Float32Array {
  const n = Math.floor(0.14 * SR);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = f0 * (1 + 1.4 * Math.exp(-t * 45));
    phase += (2 * Math.PI * f) / SR;
    out[i] = Math.sin(phase) * Math.exp(-t * 28) * 0.65;
  }
  return out;
}

function synthExplosion(durSec = 1.1): Float32Array {
  const n = Math.floor(durSec * SR);
  const nz = onePoleLowPass(makeNoise(n, 33), 380);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = nz[i] * 2.2 * Math.min(1, t / 0.02) * Math.exp(-t / 0.32);
  }
  return out;
}

function synthRain(durSec: number): Float32Array {
  const n = Math.floor(durSec * SR);
  const nz = onePoleLowPass(makeNoise(n, 51), 2400);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fade = Math.min(1, t / 0.3) * Math.min(1, (durSec - t) / 0.3);
    out[i] = nz[i] * 0.16 * Math.max(0, fade);
  }
  return out;
}

function synthTing(): Float32Array {
  const n = Math.floor(0.9 * SR);
  const out = new Float32Array(n);
  const freqs = [1567, 2349, 3135];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    freqs.forEach((f, idx) => {
      s += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (4 + idx * 2));
    });
    out[i] = s * 0.25;
  }
  return out;
}

function mixInto(buf: Float32Array, sig: Float32Array, startSec: number, gain = 1) {
  const i0 = Math.max(0, Math.floor(startSec * SR));
  const end = Math.min(buf.length, i0 + sig.length);
  for (let i = i0; i < end; i++) {
    buf[i] += sig[i - i0] * gain;
  }
}

function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function biquad(x: Float32Array, b: number[], a: number[]): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    y[i] = v;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
  }
  return y;
}

/**
 * Loudness integrada ITU-R BS.1770 (K-weighting + gate absoluto/relativo).
 * Coeficientes padrão para 48 kHz. Retorna LUFS.
 */
function integratedLoudness(left: Float32Array, right: Float32Array, sampleRate: number): number {
  const shelfB = [1.53512485958697, -2.69169618940638, 1.19839281085285];
  const shelfA = [1, -1.69065929318241, 0.73248077421585];
  const hpB = [1, -2, 1];
  const hpA = [1, -1.99004745483398, 0.99007225036621];
  const l = biquad(biquad(left, shelfB, shelfA), hpB, hpA);
  const r = biquad(biquad(right, shelfB, shelfA), hpB, hpA);

  const block = Math.round(sampleRate * 0.4);
  const hop = Math.round(sampleRate * 0.1);
  if (left.length < block) return -70;
  const ms: number[] = [];
  for (let i = 0; i + block <= l.length; i += hop) {
    let sum = 0;
    for (let j = 0; j < block; j++) {
      sum += l[i + j] * l[i + j] + r[i + j] * r[i + j];
    }
    // BS.1770 soma a energia dos canais (não faz média): stereo idêntico = +3 dB.
    ms.push(sum / block);
  }
  if (!ms.length) return -70;
  const loud = (m: number) => -0.691 + 10 * Math.log10(m + 1e-12);
  const absolute = ms.filter((m) => loud(m) > -70);
  if (!absolute.length) return -70;
  const meanAbs = absolute.reduce((a, b) => a + b, 0) / absolute.length;
  const relative = loud(meanAbs) - 10;
  const gated = absolute.filter((m) => loud(m) > relative);
  const mean = (gated.length ? gated : absolute).reduce((a, b) => a + b, 0) / (gated.length || absolute.length);
  return loud(mean);
}

function buildMusicBed(clima: ClimaId, durSec: number): Float32Array {
  const total = Math.floor(durSec * SR);
  const buf = new Float32Array(total);
  const scales: Record<ClimaId, number[]> = {
    misterio: [57, 60, 63, 64, 67],
    tensao: [52, 55, 58, 60, 63],
    aventura: [60, 62, 64, 67, 69, 72],
    epico: [55, 59, 62, 67, 71],
    comedia: [60, 64, 67, 69, 72, 74],
    calmo: [57, 60, 64, 67, 71],
  };
  const sc = scales[clima] || scales.aventura;
  const stepSec = clima === "calmo" ? 0.55 : clima === "misterio" ? 0.45 : 0.34;
  let step = 0;
  for (let t = 0; t < durSec - 0.2; t += stepSec) {
    const note = sc[(step * 3 + (step % 2)) % sc.length];
    mixInto(buf, synthPluck(midiToHz(note), stepSec * 1.4), t, 0.36);
    if (step % 4 === 0) {
      mixInto(buf, synthPluck(midiToHz(sc[0] - 12), stepSec * 2.4), t, 0.45);
    }
    step++;
  }
  return buf;
}

function sfxForEffect(ef: EfeitoId, durSec: number): Float32Array | null {
  switch (ef) {
    case "chuva":
    case "raio":
      return synthRain(Math.min(4, durSec));
    case "explosao":
    case "tremor":
      return synthExplosion(1.0);
    case "estrelas":
    case "confete":
    case "coracoes":
    case "notas":
      return synthTing();
    case "exclamacao":
    case "interrogacao":
    case "flash":
      return synthPop(560);
    case "poeira":
    case "fumaca":
    case "splash":
      return synthWhoosh(0.45);
    default:
      return null;
  }
}

async function decodeAudioToMono48k(audioBytes: ArrayBuffer): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: SR });
  try {
    const decoded = await ctx.decodeAudioData(audioBytes.slice(0));
    const len = Math.floor(decoded.duration * SR);
    const out = new Float32Array(len);
    const ch0 = decoded.getChannelData(0);
    if (decoded.sampleRate === SR) {
      out.set(ch0.subarray(0, len));
    } else {
      const ratio = decoded.sampleRate / SR;
      for (let i = 0; i < len; i++) {
        const idx = i * ratio;
        const i0 = Math.floor(idx);
        const i1 = Math.min(ch0.length - 1, i0 + 1);
        const frac = idx - i0;
        out[i] = ch0[i0] * (1 - frac) + ch0[i1] * frac;
      }
    }
    return out;
  } finally {
    await ctx.close().catch(() => {});
  }
}

function encodeStereoWav(left: Float32Array, right: Float32Array): Blob {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 4);
  const v = new DataView(buf);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + n * 4, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, SR, true);
  v.setUint32(28, SR * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  writeStr(36, "data");
  v.setUint32(40, n * 4, true);

  let pos = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    v.setInt16(pos, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    v.setInt16(pos + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    pos += 4;
  }
  return new Blob([buf], { type: "audio/wav" });
}

export async function renderMixAudio(
  storyboard: Storyboard,
  tempos: TimingsData | null,
  voiceArrayBuffer: ArrayBuffer | null,
  opts: MixOptions = {}
): Promise<MixResult> {
  const director = new Director(storyboard, tempos);
  const durSec = director.totalFrames / FPS;
  const totalSamples = Math.max(SR, Math.floor(durSec * SR));

  const voice = new Float32Array(totalSamples);
  if (voiceArrayBuffer) {
    const decoded = await decodeAudioToMono48k(voiceArrayBuffer);
    voice.set(decoded.subarray(0, Math.min(decoded.length, totalSamples)));
  }

  const music = buildMusicBed(storyboard.clima, durSec);
  const sfx = new Float32Array(totalSamples);

  // Whoosh leve nas viradas e SFX por efeito dos planos
  for (const shot of director.shots) {
    const t0 = shot.startFrame / FPS;
    const dur = Math.max(0.5, (shot.endFrame - shot.startFrame) / FPS);
    if (shot.virada) {
      mixInto(sfx, synthWhoosh(0.42), Math.max(0, t0 - 0.12), 0.7);
    }
    const efSig = sfxForEffect(shot.efeito, dur);
    if (efSig) {
      mixInto(sfx, efSig, t0, 0.75);
    }
  }

  // Ducking da música pela envoltória da voz
  const vg = opts.voiceGain ?? 1.0;
  const mg = opts.musicGain ?? 0.22;
  const sg = opts.sfxGain ?? 0.42;

  const mix = new Float32Array(totalSamples);
  let env = 0;
  for (let i = 0; i < totalSamples; i++) {
    const absV = Math.abs(voice[i]);
    env = absV > env ? env * 0.92 + absV * 0.08 : env * 0.9992 + absV * 0.0008;
    const duck = 1 - Math.min(0.68, env * 4.5);
    mix[i] = voice[i] * vg + music[i] * mg * duck + sfx[i] * sg;
  }

  // Normalização para -14 LUFS (BS.1770) + limitador em -1 dBFS (0.891)
  const currentLufs = integratedLoudness(mix, mix, SR);
  const gainDb = Math.max(-12, Math.min(18, -14.0 - currentLufs));
  const linearGain = Math.pow(10, gainDb / 20);

  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const limit = 0.891;

  for (let i = 0; i < totalSamples; i++) {
    let s = mix[i] * linearGain;
    if (Math.abs(s) > limit) {
      s = Math.sign(s) * (limit + (1 - limit) * Math.tanh((Math.abs(s) - limit) / (1 - limit)));
    }
    left[i] = s;
    right[i] = s;
  }
  const finalLufs = Number(integratedLoudness(left, right, SR).toFixed(1));

  return {
    left,
    right,
    sampleRate: SR,
    durationSec: durSec,
    wavBlob: encodeStereoWav(left, right),
    lufs: finalLufs,
  };
}
