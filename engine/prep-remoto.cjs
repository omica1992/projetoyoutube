// Prepara script.json + voz.wav no servidor a partir do Supabase.
const fs = require('fs');
const path = require('path');
const https = require('https');

const SUPA = 'https://rxkvqzkgpgyioveknlwg.supabase.co';
const SR = process.env.SR;
const SLUG = 'por-que-agua-fervendo-estilhaca-seu-para-brisa';
const ROOT = '/root/estudio-3d';

function get(url, headers) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers }, (r) => {
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => resolve({ status: r.statusCode, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

(async () => {
  const r = await get(`${SUPA}/rest/v1/projects?slug=eq.${SLUG}&select=*`, { apikey: SR, Authorization: `Bearer ${SR}` });
  const row = JSON.parse(r.body.toString())[0];
  if (!row) throw new Error('projeto não encontrado');

  const frases = (row.roteiro?.frases || []).filter((f) => f && String(f).trim());
  const PAL = 3;
  let cur = 0.2;
  const timing = row.tempos?.frases?.length
    ? row.tempos.frases
    : frases.map((t) => {
        const s = cur;
        const ws = t.split(/\s+/).filter(Boolean).map((w) => { const i = cur; cur += 1 / PAL; return { w, s: +i.toFixed(3), e: +cur.toFixed(3) }; });
        const e = cur; cur += 0.22; return { s, e, palavras: ws };
      });

  const CORES = ['#ee7a10', '#f2cf2c', '#2fa36b', '#3d5a9c', '#e5483a', '#9a6ad6'];
  const atores = row.storyboard?.elenco?.length ? row.storyboard.elenco : [{ id: 'p1', nome: 'P' }];
  const cast = atores.map((a, i) => ({ id: a.id, nome: a.nome, cor: CORES[i % CORES.length] }));
  const CAM = ['wide', 'close', 'medium', 'medium', 'close', 'low'];
  const lines = [], words = [];
  timing.forEach((t, i) => {
    const plano = row.storyboard?.planos?.find((p) => p.frase === i);
    const quem = (plano?.quem || [cast[i % cast.length].id]).filter((id) => cast.some((a) => a.id === id));
    lines.push({ i, text: frases[i] || '', start: +t.s.toFixed(3), end: +t.e.toFixed(3), quem: quem.length ? quem : [cast[0].id], mood: 'calm', camera: CAM[i % CAM.length] });
    (t.palavras || []).forEach((w) => words.push({ w: w.w, start: w.s, end: w.e, line: i }));
  });

  const dir = path.join(ROOT, '.data', 'projects', SLUG);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify({ slug: row.slug, titulo: row.titulo, look: 'day', set: 'office', captions: true, cast, lines, words, duracao: lines.length ? lines[lines.length - 1].end : 0 }, null, 2));
  console.log('linhas:', lines.length, 'duracao:', lines[lines.length - 1].end);

  const v = await get(`${SUPA}/storage/v1/object/studio-media/${SLUG}/voz.wav`, { apikey: SR, Authorization: `Bearer ${SR}` });
  if (v.status === 200) {
    fs.writeFileSync(path.join(dir, 'voz.wav'), v.body);
    console.log('voz.wav:', v.body.length, 'bytes');
  } else {
    console.log('sem voz no storage (', v.status, ')');
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
