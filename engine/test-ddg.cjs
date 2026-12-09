// Testa o parser DDG isolado com o HTML real salvo
const fs = require('fs');
const html = fs.readFileSync(process.env.TEMP + '/ddg.html', 'utf8');

const resultados = [];
const blocos = html.split('<div class="result ').slice(1);
for (const bloco of blocos) {
  if (resultados.length >= 3) break;
  const mUrl = bloco.match(/class="result__a"[^>]*href="([^"]+)"/);
  const mTitulo = bloco.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/);
  const mSnippet = bloco.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
  if (!mUrl || !mTitulo) continue;
  let url = mUrl[1];
  const mUddg = url.match(/uddg=([^&]+)/);
  if (mUddg) url = decodeURIComponent(mUddg[1]);
  if (!url.startsWith('http')) url = url.startsWith('//') ? `https:${url}` : `https://${url}`;
  const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
  const titulo = strip(mTitulo[1]);
  const conteudo = strip(mSnippet?.[1] || '').slice(0, 400);
  if (url.startsWith('http') && titulo) resultados.push({ titulo, url, conteudo: conteudo.slice(0, 120) });
}
console.log('resultados:', resultados.length);
resultados.forEach((r) => console.log('-', r.titulo, '|', r.url.slice(0, 60), '|', r.conteudo.slice(0, 80)));
