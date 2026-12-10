// node cartoon-still.cjs <storyboard.json> <tempos.json> <out.jpg> [frame] [--serve=<dir>]
// Renderiza um quadro do motor cartoon (public/cartoon-engine) em still, sem
// passar pela UI. Útil para conferir props GLB reais (carro, árvore...) e câmera.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith('--')).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.join('=') || true];
  })
);

const SB_FILE = path.resolve(positional[0] || 'public/videos/proptest/storyboard.json');
const TM_FILE = path.resolve(positional[1] || 'public/videos/proptest/tempos.json');
const OUT = path.resolve(positional[2] || 'out/cartoon-still.jpg');
const FRAME = Number(positional[3] || 90);
const SERVE = path.resolve(flags.serve || path.join(__dirname, '..', 'public'));

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.css': 'text/css',
  '.wav': 'audio/wav', '.mp4': 'video/mp4', '.hdr': 'image/vnd.radiance',
};

const CHROME = process.env.CHROME ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe',
   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
   '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
   '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((f) => fs.existsSync(f));

(async () => {
  const srv = http.createServer((q, r) => {
    const urlPath = decodeURIComponent(q.url.split('?')[0]);
    const f = path.join(SERVE, urlPath);
    if (!f.startsWith(SERVE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, {
      'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*',
    });
    fs.createReadStream(f).pipe(r);
  }).listen(0);

  const port = srv.address().port;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: [
      '--headless=new',
      '--enable-unsafe-swiftshader',
      '--use-angle=d3d11',
      '--allow-file-access-from-files',
      ...(process.getuid && process.getuid() === 0 ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
    ],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920 });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (msg) => {
    const t = msg.text();
    if (msg.type() === 'error' || /prop (ok|falhou)|props:/.test(t)) console.log('console:', t);
  });

  const storyboard = JSON.parse(fs.readFileSync(SB_FILE, 'utf8'));
  const tempos = fs.existsSync(TM_FILE) ? JSON.parse(fs.readFileSync(TM_FILE, 'utf8')) : null;
  await page.evaluateOnNewDocument((sb, tm) => {
    window.STORYBOARD = sb;
    window.TEMPOS = tm;
  }, storyboard, tempos);

  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/cartoon-engine/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.ready === true || window.err', { timeout: 240000 });
  const erro = await page.evaluate(() => window.err || '');
  if (erro) throw new Error('Motor cartoon: ' + erro);

  const info = await page.evaluate((f) => {
    window.renderFrame(f);
    const c = document.getElementById('saida');
    return {
      total: window.TOTAL,
      propsOk: window.PROPS_OK || 0,
      debug: window.propDebug ? window.propDebug() : null,
      data: c.toDataURL('image/jpeg', 0.92),
    };
  }, FRAME);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(info.data.split(',')[1], 'base64'));
  console.log(JSON.stringify({ out: OUT, frame: FRAME, total: info.total, propsOk: info.propsOk, debug: info.debug, ms: Date.now() - t0 }));

  await browser.close();
  srv.close();
})().catch((e) => {
  console.error('FALHOU:', e.message);
  process.exit(1);
});
