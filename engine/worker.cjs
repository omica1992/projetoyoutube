// Worker de render para o servidor: recebe POST /render {slug}, busca o
// roteiro no Supabase, roda o motor (Chrome headless + ffmpeg) e sobe o MP4
// no bucket studio-media. GET /health para o site checar.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { gerarNarracao } = require('./tts.cjs');

const PORT = +(process.env.PORT || 8080);
const ENGINE_ROOT = path.dirname(__dirname); // raiz do projeto (pai de engine/)
const OUT_ROOT = path.join(ENGINE_ROOT, 'out');
const SUPABASE_URL = process.env.SUPABASE_URL;      // https://xxxx.supabase.co
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

const ACTIVE = new Map(); // slug -> {started, status, videoUrl?, error?}
const TTS_ACTIVE = new Map(); // slug -> {started, status, progresso?, duracao?, error?}

function json(res, code, body) {
  const b = JSON.stringify(body);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(b) });
  res.end(b);
}

async function supabaseQuery(query) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`supabase rpc ${r.status}`);
  return r.json();
}

/** Busca project.json + voz.wav do Supabase e devolve {project, voicePath}. */
async function fetchProject(slug) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&select=*`, {
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
  });
  if (!r.ok) throw new Error(`projects lookup ${r.status}`);
  const rows = await r.json();
  if (!rows.length) throw new Error('Projeto não encontrado no Supabase.');
  const row = rows[0];
  const dir = path.join(OUT_ROOT, slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(row, null, 2));

  // voz.wav do storage (se existir)
  let voicePath = null;
  const v = await fetch(`${SUPABASE_URL}/storage/v1/object/studio-media/${slug}/voz.wav`, {
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
  });
  if (v.ok) {
    voicePath = path.join(dir, 'voz.wav');
    fs.writeFileSync(voicePath, Buffer.from(await v.arrayBuffer()));
  }

  // script.json no formato do motor (gerado no projeto)
  const script = buildScriptFromProject(row);
  if (!script) throw new Error('O projeto ainda não tem roteiro.');
  // salva no caminho que o render.cjs espera: <raiz>/.data/projects/<slug>/script.json
  const dataDir = path.join(ENGINE_ROOT, '.data', 'projects', slug);
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'script.json'), JSON.stringify(script, null, 2));
  if (voicePath) fs.copyFileSync(voicePath, path.join(dataDir, 'voz.wav'));
  return { project: row, voicePath, scriptPath: path.join(dataDir, 'script.json') };
}

function buildScriptFromProject(row) {
  // mesma transformação de src/lib/renderScript.ts, aqui em JS puro
  const frases = row.roteiro?.frases?.filter((f) => String(f).trim()) || [];
  if (!frases.length) return null;
  const CORES = ['#ee7a10', '#f2cf2c', '#2fa36b', '#3d5a9c', '#e5483a', '#9a6ad6', '#f27fb2', '#3f8de0'];
  const PALAVRAS_POR_SEGUNDO = 3;

  let cursor = 0.2;
  const timings = row.tempos?.frases?.length
    ? row.tempos.frases.map((f) => ({ s: f.s, e: f.e, palavras: f.palavras }))
    : frases.map((texto) => {
        const s = cursor;
        const palavras = texto.split(/\s+/).filter(Boolean).map((w) => {
          const inicio = cursor;
          cursor += 1 / PALAVRAS_POR_SEGUNDO;
          return { w, s: +inicio.toFixed(3), e: +cursor.toFixed(3) };
        });
        const e = cursor;
        cursor += 0.22;
        return { s, e, palavras };
      });

  const atoresSb = row.storyboard?.elenco || [];
  const cast = atoresSb.length
    ? atoresSb.map((a, i) => ({ id: a.id, nome: a.nome, cor: CORES[i % CORES.length] }))
    : [{ id: 'p1', nome: 'Protagonista', cor: CORES[0] }];

  const CAMERAS = ['wide', 'close', 'medium', 'medium', 'close', 'low', 'medium', 'close'];
  const HUMORES = { neutro: 'calm', feliz: 'happy', bravo: 'angry', raiva: 'angry', surpreso: 'surprised', serio: 'serious', assustado: 'surprised', desconfiado: 'squint', confiante: 'smug', preocupado: 'sad', curioso: 'listen' };

  const lines = [];
  const words = [];
  timings.forEach((t, i) => {
    const plano = row.storyboard?.planos?.find((p) => p.frase === i);
    const quem = plano?.quem?.length ? plano.quem : [cast[i % cast.length].id];
    const presentes = quem.filter((id) => cast.some((a) => a.id === id));
    lines.push({
      i, text: frases[i] || '',
      start: +t.s.toFixed(3), end: +t.e.toFixed(3),
      quem: presentes.length ? presentes : [cast[0].id],
      mood: HUMORES[(plano?.expressoes && Object.values(plano.expressoes)[0] || '').toLowerCase()] || 'calm',
      camera: CAMERAS[i % CAMERAS.length],
    });
    (t.palavras || []).forEach((p) => words.push({ w: p.w, start: p.s, end: p.e, line: i }));
  });

  return {
    slug: row.slug, titulo: row.titulo, look: 'day', set: 'office', captions: true,
    cast, lines, words, duracao: lines.length ? lines[lines.length - 1].end : 0,
  };
}

/** Marca o projeto como tendo vídeo (estado mesclado no banco). */
async function marcarTemVideo(slug) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&select=estado`, {
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
  });
  if (!r.ok) return;
  const rows = await r.json();
  const estado = { ...(rows[0]?.estado || {}), temVideo: true, ultimaExportacao: new Date().toISOString() };
  await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ estado }),
  }).catch(() => {});
}

/** Grava voz.wav + tempos no projeto do Supabase. */
async function salvarNarracao(slug, vozWav, tempos, provider, voz) {
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/studio-media/${slug}/voz.wav`, {
    method: 'POST',
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, 'Content-Type': 'audio/wav', 'x-upsert': 'true' },
    body: vozWav,
  });
  if (!up.ok) throw new Error(`upload voz.wav: ${up.status} ${(await up.text().catch(() => '')).slice(0, 120)}`);

  const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&select=estado`, {
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
  });
  const rows = await r.json();
  const estado = { ...(rows[0]?.estado || {}), voz, providerVoz: provider, temAudio: true };
  const p = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ tempos, estado }),
  });
  if (!p.ok) throw new Error(`patch projeto: ${p.status}`);
}

/** Sobe um arquivo para o bucket studio-media via Storage API. */
async function uploadToSupabase(slug, fileName, filePath, contentType) {
  const data = fs.readFileSync(filePath);
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/studio-media/${slug}/${fileName}`, {
    method: 'POST',
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, 'Content-Type': contentType, 'x-upsert': 'true' },
    body: data,
  });
  if (!r.ok && r.status !== 200) {
    const t = await r.text().catch(() => '');
    throw new Error(`upload ${fileName}: ${r.status} ${t.slice(0, 120)}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/studio-media/${slug}/${fileName}`;
}

async function doRender(slug) {
  const st = ACTIVE.get(slug);
  if (!st) return;
  try {
    st.status = 'preparando';
    const { voicePath } = await fetchProject(slug);

    st.status = 'renderizando';
    await new Promise((resolve, reject) => {
      const largura = process.env.RENDER_WIDTH || '1080';
      const fps = process.env.RENDER_FPS || '30';
      const args = ['render.cjs', path.join(OUT_ROOT, slug, 'video.mp4'), largura, String(Math.round((largura * 1920) / 1080)), fps, '--proj=' + slug, '--jobs=3'];
      // o render.cjs busca script.json via HTTP no servidor local; rodamos com
      // --proj apontando pro slug e deixamos o http server interno servir.
      const proc = spawn('node', args, { cwd: __dirname, env: { ...process.env, RENDER_LOCAL_ONLY: '1' } });
      let err = '';
      proc.stderr.on('data', (d) => { err += d; });
      proc.on('error', reject);
      proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-400) || `exit ${code}`))));
    });

    st.status = 'subindo';
    const mp4Path = path.join(OUT_ROOT, slug, 'video.mp4');
    const url = await uploadToSupabase(slug, 'video.mp4', mp4Path, 'video/mp4');
    await marcarTemVideo(slug);
    st.videoUrl = url;
    st.finished = new Date().toISOString();
    st.status = 'ok';
    fs.rmSync(path.join(OUT_ROOT, slug), { recursive: true, force: true });
    fs.rmSync(path.join(ENGINE_ROOT, '.data', 'projects', slug), { recursive: true, force: true });
    if (voicePath) fs.rmSync(voicePath, { force: true });
  } catch (e) {
    st.status = 'erro';
    st.error = e instanceof Error ? e.message : String(e);
    // Não deixa o slug travado: um render que falha tem de poder ser retentado.
    setTimeout(() => ACTIVE.delete(slug), 10 * 60 * 1000).unref();
  }
}

/** Narração completa no servidor: sem o limite de 60s da função na Vercel. */
async function doTts(slug, voz) {
  const st = TTS_ACTIVE.get(slug);
  try {
    st.status = 'gerando';
    const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&select=*`, {
      headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
    });
    if (!r.ok) throw new Error(`projects lookup ${r.status}`);
    const rows = await r.json();
    if (!rows.length) throw new Error('Projeto não encontrado no Supabase.');
    const frases = ((rows[0].roteiro && rows[0].roteiro.frases) || []).map((f) => String(f).trim()).filter(Boolean);
    if (!frases.length) throw new Error('O roteiro não possui frases para narrar.');

    const dir = path.join(OUT_ROOT, slug);
    fs.mkdirSync(dir, { recursive: true });
    const { tempos, provider } = await gerarNarracao(frases, voz, GEMINI_KEY, dir, (m) => {
      st.progresso = m;
      console.log(`[tts ${slug}] ${m}`);
    });
    st.status = 'salvando';
    const wav = fs.readFileSync(path.join(dir, 'voz.wav'));
    await salvarNarracao(slug, wav, tempos, provider, voz);
    fs.rmSync(dir, { recursive: true, force: true });
    st.status = 'ok';
    st.duracao = tempos.duracao;
    st.finished = new Date().toISOString();
  } catch (e) {
    st.status = 'erro';
    st.error = e instanceof Error ? e.message : String(e);
    setTimeout(() => TTS_ACTIVE.delete(slug), 10 * 60 * 1000).unref();
  }
}

// Fila serial: 8 GB de RAM não sustentam 3 Chrome+ffmpeg ao mesmo tempo
// (o OOM matava o serviço no meio do render). Um vídeo por vez.
const FILA = [];
let rodando = false;

async function processarFila() {
  if (rodando) return;
  rodando = true;
  try {
    while (FILA.length) {
      const slug = FILA.shift();
      const st = ACTIVE.get(slug);
      if (!st || st.status !== 'na-fila') continue;
      try {
        await doRender(slug);
      } catch (e) {
        st.status = 'erro';
        st.error = e instanceof Error ? e.message : String(e);
        setTimeout(() => ACTIVE.delete(slug), 10 * 60 * 1000).unref();
      }
    }
  } finally {
    rodando = false;
  }
}

function enfileirar(slug, st) {
  if (!FILA.includes(slug)) FILA.push(slug);
  st.fila = FILA.length;
  processarFila().catch(() => {});
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/health') {
    return json(res, 200, { ok: true, ativos: ACTIVE.size, naFila: FILA.length, rodando });
  }
  if (req.method === 'POST' && url.pathname === '/render') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        const { slug } = JSON.parse(body || '{}');
        if (!slug) return json(res, 400, { error: 'Informe slug.' });
        const existente = ACTIVE.get(slug);
        // "ok" é terminal: um novo POST significa "exportar de novo".
        if (existente && existente.status !== 'ok' && existente.status !== 'erro') {
          return json(res, 202, { ...existente });
        }
        const st = { started: new Date().toISOString(), status: 'na-fila' };
        ACTIVE.set(slug, st);
        enfileirar(slug, st);
        return json(res, 202, st);
      } catch (e) {
        return json(res, 400, { error: e.message });
      }
    });
    return;
  }
  if (req.method === 'GET' && url.pathname.startsWith('/render/')) {
    const slug = url.pathname.split('/')[2];
    const st = ACTIVE.get(slug);
    if (!st) return json(res, 404, { error: 'Nenhum render para esse slug. Dispare POST /render.' });
    const posicao = FILA.indexOf(slug);
    return json(res, 200, posicao >= 0 ? { ...st, fila: posicao + 1 } : st);
  }
  if (req.method === 'POST' && url.pathname === '/tts') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        const dados = JSON.parse(body || '{}');
        const slug = dados.slug;
        const voz = dados.voz || 'Kore';
        if (!slug) return json(res, 400, { error: 'Informe slug.' });
        if (!GEMINI_KEY) return json(res, 400, { error: 'GEMINI_API_KEY ausente no .env do servidor.' });
        const existente = TTS_ACTIVE.get(slug);
        if (existente && existente.status !== 'ok' && existente.status !== 'erro') {
          return json(res, 202, { ...existente });
        }
        const st = { started: new Date().toISOString(), status: 'gerando' };
        TTS_ACTIVE.set(slug, st);
        doTts(slug, voz).catch(() => {});
        return json(res, 202, st);
      } catch (e) {
        return json(res, 400, { error: e.message });
      }
    });
    return;
  }
  if (req.method === 'GET' && url.pathname.startsWith('/tts/')) {
    const slug = url.pathname.split('/')[2];
    const st = TTS_ACTIVE.get(slug);
    if (!st) return json(res, 404, { error: 'Nenhuma narração para esse slug. Dispare POST /tts.' });
    return json(res, 200, st);
  }
  res.writeHead(404); res.end();
});

server.listen(PORT, () => console.log(`worker de render na porta ${PORT}`));
