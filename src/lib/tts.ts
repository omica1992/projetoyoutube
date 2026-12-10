import { getSecretEnv } from "./env";
import { GeminiVoiceId, PhraseTiming, TimingsData, WordTiming } from "./vocabulary";

const SAMPLE_RATE = 24000;
const FPS = 30;

/** Quota do Google esgotada — não adianta repetir na mesma hora. */
export class TtsQuotaError extends Error {
  constructor(message: string) {
    super(
      "A quota do Google AI Studio TTS acabou (HTTP 429). Espere o limite renovar (normalmente 1 minuto a 1 dia, conforme o plano) ou use outra chave GEMINI_API_KEY. Roteiro e vídeo continuam salvos.",
    );
    this.name = "TtsQuotaError";
    this.cause = message;
  }
}

export function hasGeminiTtsKey(): boolean {
  return Boolean(getSecretEnv("GEMINI_API_KEY"));
}

export function getGeminiTtsModel(): string {
  return getSecretEnv("GEMINI_TTS_MODEL") || "gemini-2.5-flash-preview-tts";
}

/** Cadeia de modelos: cada um tem limite de quota próprio no Google. */
function modelosTts(): string[] {
  const principal = getGeminiTtsModel();
  const alternativos = ["gemini-2.5-flash-preview-tts", "gemini-3.8-flash-tts", "gemini-2.5-pro-preview-tts"];
  return [principal, ...alternativos.filter((m) => m !== principal)];
}

function estimateWordWeights(words: string[]): number[] {
  return words.map((w) => {
    const clean = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "");
    const base = Math.max(2, clean.length);
    const punctBonus = /[,;:]/.test(w) ? 2.5 : /[.!?]/.test(w) ? 3.5 : 0;
    return base + punctBonus;
  });
}

function speechSegments(pcm: Int16Array, sampleRate: number): Array<{ start: number; end: number }> {
  const threshold = 32767 * 0.015;
  const minSpeech = sampleRate * 0.045;
  const segments: Array<{ start: number; end: number }> = [];
  let start = -1;
  for (let i = 0; i < pcm.length; i++) {
    const voiced = Math.abs(pcm[i]) > threshold;
    if (voiced && start < 0) start = i;
    if (!voiced && start >= 0) {
      if (i - start >= minSpeech) segments.push({ start: start / sampleRate, end: i / sampleRate });
      start = -1;
    }
  }
  if (start >= 0 && pcm.length - start >= minSpeech) {
    segments.push({ start: start / sampleRate, end: pcm.length / sampleRate });
  }
  // Junta microfones/ruídos curtos entre sílabas.
  const merged: Array<{ start: number; end: number }> = [];
  for (const seg of segments) {
    const last = merged[merged.length - 1];
    if (last && seg.start - last.end < 0.08) last.end = seg.end;
    else merged.push({ ...seg });
  }
  return merged;
}

function buildPhraseWordTimings(
  texto: string,
  startSec: number,
  endSec: number,
  pcm?: Int16Array,
  sampleRate = SAMPLE_RATE
): WordTiming[] {
  const words = texto.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const totalDur = Math.max(0.2, endSec - startSec);
  const weights = estimateWordWeights(words);
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;

  if (pcm && words.length > 1) {
    const segs = speechSegments(pcm, sampleRate);
    if (segs.length > 1) {
      const speechDur = segs.reduce((a, s) => a + (s.end - s.start), 0) || 1;
      const remainingWords = words.length;
      const groups: Array<{ from: number; to: number }> = [];
      let cursorWord = 0;
      for (let i = 0; i < segs.length; i++) {
        const leftSegs = segs.length - i;
        const leftWords = remainingWords - cursorWord;
        const fraction = (segs[i].end - segs[i].start) / speechDur;
        let count = Math.round(remainingWords * fraction);
        count = Math.max(1, Math.min(count, leftWords - (leftSegs - 1)));
        groups.push({ from: cursorWord, to: cursorWord + count });
        cursorWord += count;
      }
      if (groups.length && groups[groups.length - 1].to < words.length) {
        groups[groups.length - 1].to = words.length;
      }

      const out: WordTiming[] = [];
      for (let i = 0; i < segs.length && i < groups.length; i++) {
        const group = groups[i];
        const groupWords = words.slice(group.from, group.to);
        if (!groupWords.length) continue;
        const groupWeights = weights.slice(group.from, group.to);
        const groupSum = groupWeights.reduce((a, b) => a + b, 0) || 1;
        const segStart = startSec + segs[i].start;
        const segDur = Math.max(0.08, segs[i].end - segs[i].start);
        let cursor = segStart;
        groupWords.forEach((w, k) => {
          const dur = (groupWeights[k] / groupSum) * segDur;
          const s = Number(cursor.toFixed(3));
          const e = Number(Math.min(segStart + segDur, cursor + dur).toFixed(3));
          out.push({ w, s, e: Math.max(s + 0.05, e) });
          cursor += dur;
        });
      }
      if (out.length === words.length) return out;
    }
  }

  let cursor = startSec;
  return words.map((w, i) => {
    const wDur = (weights[i] / sumW) * totalDur;
    const s = Number(cursor.toFixed(3));
    const e = Number(Math.min(endSec, cursor + wDur).toFixed(3));
    cursor += wDur;
    return { w, s, e: Math.max(s + 0.05, e) };
  });
}

function trimSilenceInt16(samples: Int16Array, thresholdRatio = 0.012): Int16Array {
  const threshold = Math.floor(32767 * thresholdRatio);
  let i0 = 0;
  while (i0 < samples.length && Math.abs(samples[i0]) <= threshold) i0++;
  let i1 = samples.length - 1;
  while (i1 > i0 && Math.abs(samples[i1]) <= threshold) i1--;
  if (i0 >= i1) return samples;
  const padStart = Math.max(0, i0 - Math.floor(0.02 * SAMPLE_RATE));
  const padEnd = Math.min(samples.length, i1 + Math.floor(0.06 * SAMPLE_RATE));
  return samples.slice(padStart, padEnd);
}

function encodeWavFromInt16(samples: Int16Array, sampleRate = SAMPLE_RATE): Buffer {
  const dataBytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    buffer.writeInt16LE(samples[i], 44 + i * 2);
  }
  return buffer;
}

/** Um pedido a um modelo específico, já com retry em 429/5xx. */
async function pedirGemini(model: string, frase: string, voz: GeminiVoiceId): Promise<Int16Array> {
  const apiKey = getSecretEnv("GEMINI_API_KEY");
  if (!apiKey) throw new Error("GEMINI_API_KEY_MISSING");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    contents: [
      {
        parts: [
          {
            text: `Fale em português do Brasil com entonação natural, clara e envolvente para vídeo curto: ${frase}`,
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voz,
          },
        },
      },
    },
  };

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90000),
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        if (res.status === 429) {
          // Quota: espera o que o Google mandar (Retry-After) antes de desistir.
          const retryAfter = Number(res.headers.get("retry-after"));
          if (attempt < 2) {
            const espera = Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter, 20) * 1000
              : 2500 * Math.pow(2, attempt);
            await new Promise((r) => setTimeout(r, espera));
            continue;
          }
          throw new TtsQuotaError(msg);
        }
        if (res.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 1500 * Math.pow(2, attempt)));
          continue;
        }
        throw new Error(`Gemini TTS respondeu ${res.status}: ${msg.slice(0, 300)}`);
      }
      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ inlineData?: { data?: string } }> };
        }>;
      };
      const b64 = json.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) throw new Error("Gemini TTS não retornou áudio.");
      const rawBuf = Buffer.from(b64, "base64");
      const count = Math.floor(rawBuf.length / 2);
      const pcm = new Int16Array(count);
      for (let i = 0; i < count; i++) {
        pcm[i] = rawBuf.readInt16LE(i * 2);
      }
      return trimSilenceInt16(pcm);
    } catch (err) {
      if (err instanceof TtsQuotaError) throw err;
      lastErr = err;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1200 * Math.pow(2, attempt)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Falha no Gemini TTS.");
}

/** Tenta o modelo principal e, se a quota dele estourar, os alternativos. */
async function synthesizeGeminiPhrase(frase: string, voz: GeminiVoiceId): Promise<Int16Array> {
  const modelos = modelosTts();
  let ultimoErro: unknown;
  for (const model of modelos) {
    try {
      return await pedirGemini(model, frase, voz);
    } catch (err) {
      ultimoErro = err;
      if (!(err instanceof TtsQuotaError)) throw err;
    }
  }
  throw ultimoErro instanceof Error ? ultimoErro : new Error("Falha no Gemini TTS.");
}

function synthesizeDemoPhrase(frase: string): Int16Array {
  const words = frase.trim().split(/\s+/).filter(Boolean);
  const durSec = Math.max(1.8, words.length / 2.9);
  const count = Math.floor(durSec * SAMPLE_RATE);
  const pcm = new Int16Array(count);
  // Tom bem sutil apenas para validar o pipeline de áudio quando sem chave Gemini
  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.sin((Math.PI * i) / count) * 0.04;
    const wave = Math.sin(2 * Math.PI * 220 * t) * 0.5 + Math.sin(2 * Math.PI * 330 * t) * 0.3;
    pcm[i] = Math.round(wave * env * 32767);
  }
  return pcm;
}

export async function synthesizeNarration(
  frases: string[],
  voz: GeminiVoiceId = "Kore",
  pausaSec = 0.22
): Promise<{ wavBuffer: Buffer; tempos: TimingsData; provider: string }> {
  const useGemini = hasGeminiTtsKey();
  const pauseSamples = Math.max(0, Math.floor(pausaSec * SAMPLE_RATE));
  const tailSamples = Math.floor(0.45 * SAMPLE_RATE);
  const chunks: Int16Array[] = [];
  const phraseTimings: PhraseTiming[] = [];

  let cursorSamples = Math.floor(0.15 * SAMPLE_RATE);
  chunks.push(new Int16Array(cursorSamples));

  const providerLabel = useGemini ? `Google AI Studio (${modelosTts()[0]} · ${voz})` : "Modo Demonstração (áudio guia)";

  // Lotes de 2 com rotação de modelo: 4 chamadas simultâneas ao mesmo modelo
  // estouram a cota por minuto (HTTP 429) e o modelo antigo levava ~70s por
  // frase — os lotes estouravam o limite de 60s da função na Vercel.
  const pcmList: (Int16Array | null)[] = [];
  const LOTE = 2;
  const MODELOS = modelosTts();
  for (let base = 0; base < frases.length; base += LOTE) {
    const pedacos = frases.slice(base, base + LOTE).map((f) => f.trim());
    // Sem fallback silencioso: se uma frase falhar, a narração inteira falha.
    // Antes, a frase virava um bipe de demonstração e o vídeo saía com áudio
    // errado sem ninguém perceber.
    const resultados = await Promise.all(
      pedacos.map(async (texto, j) => {
        const idx = base + j;
        if (!texto) return null;
        if (!useGemini) return synthesizeDemoPhrase(texto);
        try {
          const modelo = MODELOS[(idx % MODELOS.length)];
          return await pedirGemini(modelo, texto, voz);
        } catch (err) {
          if (!(err instanceof TtsQuotaError)) throw err;
          // Cota do modelo deste índice estourou: tenta os demais.
          return await synthesizeGeminiPhrase(texto, voz);
        }
      })
    );
    for (let j = 0; j < pedacos.length; j++) {
      pcmList[base + j] = resultados[j];
    }
  }

for (let i = 0; i < frases.length; i++) {
    const texto = frases[i].trim();
    if (!texto) continue;

    const pcm = pcmList[i];
    if (!pcm) continue;
    chunks.push(pcm);
    cursorSamples += pcm.length;
    const s = Number(((cursorSamples - pcm.length) / SAMPLE_RATE).toFixed(3));
    const e = Number((cursorSamples / SAMPLE_RATE).toFixed(3));

    phraseTimings.push({
      texto,
      s,
      e,
      palavras: buildPhraseWordTimings(texto, s, e, pcm, SAMPLE_RATE),
    });

    if (i < frases.length - 1 && pauseSamples > 0) {
      chunks.push(new Int16Array(pauseSamples));
      cursorSamples += pauseSamples;
    }
  }

  chunks.push(new Int16Array(tailSamples));
  cursorSamples += tailSamples;

  const fullPcm = new Int16Array(cursorSamples);
  let offset = 0;
  for (const ch of chunks) {
    fullPcm.set(ch, offset);
    offset += ch.length;
  }

  const duracao = Number((cursorSamples / SAMPLE_RATE).toFixed(3));
  const quadros = Math.max(30, Math.round(duracao * FPS));

  return {
    wavBuffer: encodeWavFromInt16(fullPcm),
    tempos: {
      duracao,
      quadros,
      fps: FPS,
      frases: phraseTimings,
    },
    provider: providerLabel,
  };
}
