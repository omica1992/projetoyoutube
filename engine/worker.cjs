// Worker de render para o servidor: recebe POST /render {slug}, busca o
// roteiro no Supabase, roda o motor (Chrome headless + ffmpeg) e sobe o MP4
// no bucket studio-media. GET /health para o site checar.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { gerarNarracao } = require('./tts.cjs');

const PORT = +(process.env.PORT || 8080);
const ENGINE_ROOT = path.dirname(__dirname); // raiz do projeto (pai de engine/)
const OUT_ROOT = path.join(ENGINE_ROOT, 'out');
const MEDIA_DIR = process.env.MEDIA_DIR || path.join(ENGINE_ROOT, 'media');
const MEDIA_SECRET = process.env.MEDIA_SECRET || '';
const SUPABASE_URL = process.env.SUPABASE_URL;      // https://xxxx.supabase.co
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

const ACTIVE = new Map(); // slug -> {started, status, videoUrl?, error?}
const TTS_ACTIVE = new Map(); // slug -> {started, status, progresso?, duracao?, error?}
// slug -> {storyboard, tempos}: roteiro já convertido para o motor cartoon (enviado pelo app).
// Com ele o render usa o motor cartoon completo; sem ele, cai no motor antigo (office).
const MOTORES = new Map();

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

  // voz.wav: preferência para o disco do servidor (novo storage), Supabase como legado
  let voicePath = null;
  const localVoice = path.join(MEDIA_DIR, slug, 'voz.wav');
  if (fs.existsSync(localVoice)) {
    voicePath = path.join(dir, 'voz.wav');
    fs.copyFileSync(localVoice, voicePath);
  } else {
    const v = await fetch(`${SUPABASE_URL}/storage/v1/object/studio-media/${slug}/voz.wav`, {
      headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
    });
    if (v.ok) {
      voicePath = path.join(dir, 'voz.wav');
      fs.writeFileSync(voicePath, Buffer.from(await v.arrayBuffer()));
    }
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

const CORES = ['#ee7a10', '#f2cf2c', '#2fa36b', '#3d5a9c', '#e5483a', '#9a6ad6', '#f27fb2', '#3f8de0'];
const PALAVRAS_POR_SEGUNDO = 3;

/** Hue approximado (0-360) para checar se duas cores caem na mesma família. */
function hueDe(hex) {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return ((h * 60) + 360) % 360;
}

/** Elenco distinto: nenhum par de personagens na mesma família de cor. */
function elencoDistinto(cast) {
  const usadas = [];
  for (let i = 0; i < cast.length; i++) {
    let melhor = CORES[i % CORES.length];
    let melhorDist = -1;
    for (const cor of CORES) {
      const h = hueDe(cor);
      const dist = usadas.length
        ? Math.min(...usadas.map((u) => Math.min(Math.abs(u - h), 360 - Math.abs(u - h))))
        : 999;
      if (dist > melhorDist) { melhorDist = dist; melhor = cor; }
    }
    cast[i].cor = melhor;
    usadas.push(hueDe(melhor));
  }
  return cast;
}

// Expressão do storyboard (EXPRESSOES) → rosto que o motor sabe desenhar (FACES)
const HUMORES = {
  neutro: 'calm', serio: 'serious', sorrindo: 'happy', feliz: 'happy', rindo: 'laugh',
  bravo: 'angry', raiva: 'angry', triste: 'sad', assustado: 'surprised', surpreso: 'surprised',
  pensativo: 'flat', orgulhoso: 'smug', nervoso: 'pale', debochado: 'smug', teimoso: 'squint',
  desconfiado: 'squint', dormindo: 'calm', aliviado: 'happy', tonto: 'surprised',
  confiante: 'smug', preocupado: 'sad', curioso: 'listen',
};

function mapHumor(expressoes, atorId) {
  if (!expressoes) return 'calm';
  const valor = (atorId && expressoes[atorId]) || Object.values(expressoes)[0];
  if (!valor) return 'calm';
  return HUMORES[String(valor).toLowerCase()] || 'calm';
}

// Enquadramento do storyboard (ENQUADRAMENTOS) → câmera que o motor sabe mover
const CAMERAS_POR_ENQUADRAMENTO = {
  close: 'close', detalhe: 'close', macro: 'close',
  medio: 'medium', dois: 'medium',
  aberto: 'wide', panorama: 'wide',
  cima: 'high', baixo: 'low',
};

function mapCamera(enquadramento, movimento, indice, total) {
  const progresso = total > 1 ? indice / (total - 1) : 0.5;
  const enq = enquadramento && CAMERAS_POR_ENQUADRAMENTO[String(enquadramento).toLowerCase()];
  if (enq) return enq;
  if (movimento) {
    const m = String(movimento).toLowerCase();
    if (m.includes('orbit') || m.includes('lateral')) return 'pan';
    if (m.includes('dutch') || m.includes('inclin')) return 'dutch';
  }
  if (indice === 0) return 'wide';
  if (progresso > 0.75) return 'close';
  return 'medium';
}

function estimarTimings(frases) {
  let cursor = 0.2;
  return frases.map((texto) => {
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
}

/** Mesma lógica de src/lib/renderScript.ts — o motor tem de receber o que
 *  o storyboard aprovado definiu (enquadramento, movimento e expressão). */
function buildScriptFromProject(row) {
  const frases = (row.roteiro && row.roteiro.frases || []).map((f) => String(f).trim()).filter(Boolean);
  if (!frases.length) return null;

  const timings = row.tempos && row.tempos.frases && row.tempos.frases.length
    ? row.tempos.frases.map((f) => ({ s: f.s, e: f.e, palavras: f.palavras }))
    : estimarTimings(frases);

  const atoresSb = (row.storyboard && row.storyboard.elenco) || [];
  const castBruto = atoresSb.length
    ? atoresSb.map((a, i) => ({ id: a.id, nome: a.nome, cor: CORES[i % CORES.length], ficha: a.ficha }))
    : [{ id: 'p1', nome: 'Protagonista', cor: CORES[0] }];
  const cast = elencoDistinto(castBruto);

  const planos = (row.storyboard && row.storyboard.planos) || [];
  const lines = [];
  const words = [];
  timings.forEach((t, i) => {
    const plano = planos.find((p) => p.frase === i);
    const quem = plano && plano.quem && plano.quem.length ? plano.quem : [cast[i % cast.length].id];
    const presentes = quem.filter((id) => cast.some((a) => a.id === id));
    lines.push({
      i,
      text: frases[i] || '',
      start: +t.s.toFixed(3),
      end: +t.e.toFixed(3),
      quem: presentes.length ? presentes : [cast[0].id],
      mood: mapHumor(plano && plano.expressoes, presentes[0]),
      camera: mapCamera(plano && plano.enquadramento, plano && plano.movimento, i, frases.length),
    });
    (t.palavras || []).forEach((p) => words.push({ w: p.w, start: p.s, end: p.e, line: i }));
  });

  return {
    slug: row.slug, titulo: row.titulo, look: 'day', set: 'office', captions: true,
    cast, lines, words, duracao: lines.length ? lines[lines.length - 1].end : 0,
    props: (row.storyboard && row.storyboard.props) || [],
    cenarioCustom: row.storyboard && row.storyboard.cenarioCustom,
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

/** Grava voz.wav no disco do servidor + tempos no projeto do Supabase. */
async function salvarNarracao(slug, vozWav, tempos, provider, voz, frases) {
  const mediaDir = path.join(MEDIA_DIR, slug);
  fs.mkdirSync(mediaDir, { recursive: true });
  fs.writeFileSync(path.join(mediaDir, 'voz.wav'), vozWav);

  const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&select=estado,roteiro`, {
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
  });
  const rows = await r.json();
  const estado = { ...(rows[0]?.estado || {}), voz, providerVoz: provider, temAudio: true };
  const roteiro = Array.isArray(frases) && frases.length
    ? { ...(rows[0]?.roteiro || {}), frases }
    : undefined;
  const p = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(roteiro ? { tempos, estado, roteiro } : { tempos, estado }),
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
    const motor = MOTORES.get(slug);
    if (motor && motor.storyboard) {
      fs.writeFileSync(path.join(ENGINE_ROOT, '.data', 'projects', slug, 'motor.json'), JSON.stringify(motor));
    }

    st.status = 'renderizando';
    await new Promise((resolve, reject) => {
      const largura = process.env.RENDER_WIDTH || '1080';
      const fps = process.env.RENDER_FPS || '30';
      const args = ['render.cjs', path.join(OUT_ROOT, slug, 'video.mp4'), largura, String(Math.round((largura * 1920) / 1080)), fps, '--proj=' + slug, '--jobs=3'];
      if (motor && motor.storyboard) {
        args.push('--cartoon');
        if (process.env.RENDER_BONECO) args.push('--boneco=' + process.env.RENDER_BONECO);
      }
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
    let url;
    if (MEDIA_DIR) {
      const mediaDir = path.join(MEDIA_DIR, slug);
      fs.mkdirSync(mediaDir, { recursive: true });
      fs.copyFileSync(mp4Path, path.join(mediaDir, 'video.mp4'));
      const base = (process.env.MEDIA_PUBLIC_URL || '').replace(/\/+$/, '');
      url = base ? `${base}/media/${slug}/video.mp4` : `/media/${slug}/video.mp4`;
    } else {
      url = await uploadToSupabase(slug, 'video.mp4', mp4Path, 'video/mp4');
    }
    await marcarTemVideo(slug);
    st.videoUrl = url;
    st.finished = new Date().toISOString();
    st.status = 'ok';
    fs.rmSync(path.join(OUT_ROOT, slug), { recursive: true, force: true });
    fs.rmSync(path.join(ENGINE_ROOT, '.data', 'projects', slug), { recursive: true, force: true });
    MOTORES.delete(slug);
    if (voicePath) fs.rmSync(voicePath, { force: true });
  } catch (e) {
    st.status = 'erro';
    st.error = e instanceof Error ? e.message : String(e);
    // Não deixa o slug travado: um render que falha tem de poder ser retentado.
    setTimeout(() => ACTIVE.delete(slug), 10 * 60 * 1000).unref();
  }
}

/** Narração completa no servidor: sem o limite de 60s da função na Vercel. */
async function doTts(slug, voz, frasesRecebidas) {
  const st = TTS_ACTIVE.get(slug);
  try {
    st.status = 'gerando';
    const r = await fetch(`${SUPABASE_URL}/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&select=*`, {
      headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
    });
    if (!r.ok) throw new Error(`projects lookup ${r.status}`);
    const rows = await r.json();
    if (!rows.length) throw new Error('Projeto não encontrado no Supabase.');
    const doCliente = Array.isArray(frasesRecebidas)
      ? frasesRecebidas.map((f) => String(f).trim()).filter(Boolean)
      : [];
    const frases = doCliente.length
      ? doCliente
      : ((rows[0].roteiro && rows[0].roteiro.frases) || []).map((f) => String(f).trim()).filter(Boolean);
    if (!frases.length) throw new Error('O roteiro não possui frases para narrar.');

    // TTS usa uma pasta própria: antes ele usava out/<slug>, a mesma pasta do
    // render, e o cleanup da narração apagava os quadros de um render em curso.
    const dir = path.join(OUT_ROOT, '_tts', slug);
    fs.mkdirSync(dir, { recursive: true });
    const { tempos, provider } = await gerarNarracao(frases, voz, GEMINI_KEY, dir, (m) => {
      st.progresso = m;
      console.log(`[tts ${slug}] ${m}`);
    });
    st.status = 'salvando';
    const wav = fs.readFileSync(path.join(dir, 'voz.wav'));
    await salvarNarracao(slug, wav, tempos, provider, voz, frases);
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

const MEDIA_TYPES = { '.mp4': 'video/mp4', '.wav': 'audio/wav', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json' };

function mediaCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Media-Token, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
}

function mediaTokenOk(req, url, slug, file) {
  if (!MEDIA_SECRET) return false;
  const raw = String(req.headers['x-media-token'] || url.searchParams.get('token') || '');
  const [exp, sig] = raw.split('.');
  if (!exp || !sig || !Number.isFinite(+exp) || Date.now() > +exp) return false;
  const want = crypto.createHmac('sha256', MEDIA_SECRET).update(`${slug}/${file}/${exp}`).digest('base64url');
  try { return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want)); } catch { return false; }
}

/** Mídia do projeto no disco do servidor (vídeo, voz, checagem e GLBs). */
async function handleMedia(req, res, url) {
  mediaCors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const rel = decodeURIComponent(url.pathname.slice('/media/'.length));
  const parts = rel.split('/').filter(Boolean);
  if (!parts.length || parts.some((p) => p === '..' || p === '.' || !/^[A-Za-z0-9._-]+$/.test(p))) {
    return json(res, 400, { error: 'Caminho inválido.' });
  }
  const slug = parts[0];
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return json(res, 400, { error: 'Slug inválido.' });
  const file = parts.slice(1).join('/');
  if (!file) return json(res, 400, { error: 'Arquivo ausente.' });
  const dest = path.join(MEDIA_DIR, slug, ...parts.slice(1));

  if (req.method === 'PUT') {
    if (!mediaTokenOk(req, url, slug, file)) return json(res, 401, { error: 'Token inválido.' });
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    const tmp = `${dest}.tmp-${process.pid}-${Date.now()}`;
    await new Promise((resolve, reject) => {
      const out = fs.createWriteStream(tmp);
      req.pipe(out);
      out.on('finish', resolve);
      out.on('error', reject);
      req.on('error', reject);
    });
    await fs.promises.rename(tmp, dest);
    const size = (await fs.promises.stat(dest)).size;
    return json(res, 201, { ok: true, size });
  }
  if (req.method === 'DELETE') {
    if (!mediaTokenOk(req, url, slug, file)) return json(res, 401, { error: 'Token inválido.' });
    await fs.promises.unlink(dest).catch(() => {});
    return json(res, 200, { ok: true });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Método não permitido.' });

  let stat;
  try { stat = await fs.promises.stat(dest); } catch { return json(res, 404, { error: 'Arquivo não encontrado.' }); }
  if (!stat.isFile()) return json(res, 404, { error: 'Arquivo não encontrado.' });
  res.setHeader('Content-Type', MEDIA_TYPES[path.extname(dest).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(String(range));
    if (m) {
      let start = m[1] ? parseInt(m[1], 10) : 0;
      let end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
      if (!Number.isFinite(start) || start < 0) start = 0;
      if (!Number.isFinite(end) || end >= stat.size) end = stat.size - 1;
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
      res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(dest, { start, end }).pipe(res);
    }
  }
  res.writeHead(200, { 'Content-Length': stat.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(dest).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/media/')) {
    return handleMedia(req, res, url).catch((e) => json(res, 500, { error: e.message }));
  }
  if (req.method === 'GET' && url.pathname === '/health') {
    return json(res, 200, { ok: true, ativos: ACTIVE.size, naFila: FILA.length, rodando });
  }
  if (req.method === 'POST' && url.pathname === '/render') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        const { slug, motor } = JSON.parse(body || '{}');
        if (!slug) return json(res, 400, { error: 'Informe slug.' });
        if (motor && motor.storyboard) MOTORES.set(slug, motor); else MOTORES.delete(slug);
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
        const frases = Array.isArray(dados.frases) ? dados.frases : undefined;
        if (!slug) return json(res, 400, { error: 'Informe slug.' });
        if (!GEMINI_KEY) return json(res, 400, { error: 'GEMINI_API_KEY ausente no .env do servidor.' });
        const existente = TTS_ACTIVE.get(slug);
        if (existente && existente.status !== 'ok' && existente.status !== 'erro') {
          return json(res, 202, { ...existente });
        }
        const st = { started: new Date().toISOString(), status: 'gerando' };
        TTS_ACTIVE.set(slug, st);
        doTts(slug, voz, frases).catch(() => {});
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
