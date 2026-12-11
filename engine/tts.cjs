// Narração Gemini TTS no servidor: sem limite de 60s da Vercel e sem a pressa
// de cota que obrigava lotes grandes (4 chamadas paralelas estouravam o 429).
// Gera voz.wav + tempos por palavra a partir das frases do roteiro.
const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 24000;
const FPS = 30;

const MODELOS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];

function estimateWordWeights(words) {
  return words.map((w) => {
    const clean = w.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/gi, '');
    const base = Math.max(2, clean.length);
    const punctBonus = /[,;:]/.test(w) ? 2.5 : /[.!?]/.test(w) ? 3.5 : 0;
    return base + punctBonus;
  });
}

function speechSegments(pcm, sampleRate) {
  const threshold = 32767 * 0.015;
  const minSpeech = sampleRate * 0.045;
  const segments = [];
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
  const merged = [];
  for (const seg of segments) {
    const last = merged[merged.length - 1];
    if (last && seg.start - last.end < 0.08) last.end = seg.end;
    else merged.push(Object.assign({}, seg));
  }
  return merged;
}

function buildPhraseWordTimings(texto, startSec, endSec, pcm, sampleRate) {
  const words = texto.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const totalDur = Math.max(0.2, endSec - startSec);
  const weights = estimateWordWeights(words);
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;

  if (pcm && words.length > 1) {
    const segs = speechSegments(pcm, sampleRate || SAMPLE_RATE);
    if (segs.length > 1) {
      const speechDur = segs.reduce((a, s) => a + (s.end - s.start), 0) || 1;
      const groups = [];
      let cursorWord = 0;
      for (let i = 0; i < segs.length; i++) {
        const leftSegs = segs.length - i;
        const leftWords = words.length - cursorWord;
        const fraction = (segs[i].end - segs[i].start) / speechDur;
        let count = Math.round(words.length * fraction);
        count = Math.max(1, Math.min(count, leftWords - (leftSegs - 1)));
        groups.push({ from: cursorWord, to: cursorWord + count });
        cursorWord += count;
      }
      if (groups.length && groups[groups.length - 1].to < words.length) {
        groups[groups.length - 1].to = words.length;
      }
      const out = [];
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

function trimSilenceInt16(samples, thresholdRatio) {
  const threshold = Math.floor(32767 * (thresholdRatio || 0.012));
  let i0 = 0;
  while (i0 < samples.length && Math.abs(samples[i0]) <= threshold) i0++;
  let i1 = samples.length - 1;
  while (i1 > i0 && Math.abs(samples[i1]) <= threshold) i1--;
  if (i0 >= i1) return samples;
  const padStart = Math.max(0, i0 - Math.floor(0.02 * SAMPLE_RATE));
  const padEnd = Math.min(samples.length, i1 + Math.floor(0.06 * SAMPLE_RATE));
  return samples.slice(padStart, padEnd);
}

function encodeWavFromInt16(samples, sampleRate) {
  sampleRate = sampleRate || SAMPLE_RATE;
  const dataBytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) buffer.writeInt16LE(samples[i], 44 + i * 2);
  return buffer;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Uma frase num modelo com retry em 429 (respeita Retry-After). */
async function pedirFrase(frase, voz, modelo, apiKey, tentativa) {
  tentativa = tentativa || 0;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  // Só a frase do roteiro no conteúdo: instrução de estilo aqui também é
  // narrada pelo modelo ("Fale em português... para vídeo curto").
  const body = {
    contents: [{ parts: [{ text: frase }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz } } },
    },
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  });
  if (res.status === 429) {
    if (tentativa < 4) {
      const ra = Number(res.headers.get('retry-after'));
      const ms = Number.isFinite(ra) && ra > 0 ? Math.min(ra, 60) * 1000 : 4000 * Math.pow(2, tentativa);
      await esperar(ms);
      return pedirFrase(frase, voz, modelo, apiKey, tentativa + 1);
    }
    const e = new Error('quota');
    e.quota = true;
    throw e;
  }
  if (!res.ok) throw new Error(`Gemini TTS ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const b64 = json.candidates && json.candidates[0] && json.candidates[0].content &&
    json.candidates[0].content.parts && json.candidates[0].content.parts[0] &&
    json.candidates[0].content.parts[0].inlineData && json.candidates[0].content.parts[0].inlineData.data;
  if (!b64) throw new Error('Gemini TTS não retornou áudio.');
  const raw = Buffer.from(b64, 'base64');
  const count = Math.floor(raw.length / 2);
  const pcm = new Int16Array(count);
  for (let i = 0; i < count; i++) pcm[i] = raw.readInt16LE(i * 2);
  return trimSilenceInt16(pcm);
}

/** Tenta os modelos em sequência quando a cota de um estoura. */
async function sintetizarFrase(frase, voz, apiKey, indice) {
  const ordem = MODELOS.slice(indice % MODELOS.length).concat(MODELOS.slice(0, indice % MODELOS.length));
  let ultimo;
  for (const modelo of ordem) {
    try {
      return await pedirFrase(frase, voz, modelo, apiKey);
    } catch (e) {
      ultimo = e;
      if (!e.quota) throw e;
    }
  }
  throw ultimo || new Error('Falha no Gemini TTS.');
}

function edgeFallback(frases, voz, outDir, log) {
  const { execFileSync } = require('child_process');
  const py = process.env.EDGE_TTS_PY || 'python3';
  const script = path.join(__dirname, 'edge_tts.py');
  const input = path.join(outDir, 'edge-in.json');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(input, JSON.stringify({ frases, voz }));
  if (log) log('Gemini sem cota: gerando narração com Edge TTS...');
  execFileSync(py, [script, input, outDir], { stdio: 'inherit', timeout: 10 * 60 * 1000 });
  const tempos = JSON.parse(fs.readFileSync(path.join(outDir, 'tempos.json'), 'utf8'));
  return { tempos, provider: 'Microsoft Edge TTS (fallback de cota)' };
}

/**
 * Gera a narração completa e grava voz.wav + tempos.json no diretório dado.
 * Devolve { tempos, provider }.
 */
async function gerarNarracao(frases, voz, apiKey, outDir, log) {
  voz = voz || 'Kore';
  if (!apiKey) return edgeFallback(frases, voz, outDir, log);
  const pausaSec = 0.22;
  const pauseSamples = Math.floor(pausaSec * SAMPLE_RATE);
  const tailSamples = Math.floor(0.45 * SAMPLE_RATE);
  const chunks = [];
  const phraseTimings = [];
  let cursorSamples = Math.floor(0.15 * SAMPLE_RATE);
  chunks.push(new Int16Array(cursorSamples));

  // Lotes de 2, modelos alternados: mais que isso estoura a cota por minuto.
  const pcmList = [];
  const LOTE = 2;
  try {
    for (let base = 0; base < frases.length; base += LOTE) {
      const pedacos = frases.slice(base, base + LOTE).map((f) => String(f).trim());
      const resultados = await Promise.all(
        pedacos.map((texto, j) => (texto ? sintetizarFrase(texto, voz, apiKey, base + j) : Promise.resolve(null)))
      );
      resultados.forEach((pcm, j) => { pcmList[base + j] = pcm; });
      if (log) log(`narração: lote ${Math.floor(base / LOTE) + 1}/${Math.ceil(frases.length / LOTE)} pronto`);
    }
  } catch (e) {
    if (log) log(`Gemini TTS indisponível (${e.message}); usando Edge TTS...`);
    return edgeFallback(frases, voz, outDir, log);
  }

  let provider = `Google AI Studio (${MODELOS[0]} · ${voz})`;
  for (let i = 0; i < frases.length; i++) {
    const texto = String(frases[i]).trim();
    if (!texto) continue;
    const pcm = pcmList[i];
    if (!pcm) continue;
    chunks.push(pcm);
    cursorSamples += pcm.length;
    const s = Number(((cursorSamples - pcm.length) / SAMPLE_RATE).toFixed(3));
    const e = Number((cursorSamples / SAMPLE_RATE).toFixed(3));
    phraseTimings.push({ texto, s, e, palavras: buildPhraseWordTimings(texto, s, e, pcm, SAMPLE_RATE) });
    if (i < frases.length - 1 && pauseSamples > 0) {
      chunks.push(new Int16Array(pauseSamples));
      cursorSamples += pauseSamples;
    }
  }

  chunks.push(new Int16Array(tailSamples));
  cursorSamples += tailSamples;

  const fullPcm = new Int16Array(cursorSamples);
  let offset = 0;
  for (const ch of chunks) { fullPcm.set(ch, offset); offset += ch.length; }

  const duracao = Number((cursorSamples / SAMPLE_RATE).toFixed(3));
  const tempos = {
    duracao,
    quadros: Math.max(30, Math.round(duracao * FPS)),
    fps: FPS,
    frases: phraseTimings,
  };

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'voz.wav'), encodeWavFromInt16(fullPcm));
  fs.writeFileSync(path.join(outDir, 'tempos.json'), JSON.stringify(tempos, null, 2));
  return { tempos, provider };
}

module.exports = { gerarNarracao, MODELOS };
