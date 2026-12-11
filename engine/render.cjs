// node render.cjs <out.mp4> [w] [h] [fps] [--proj=<slug>] [--still=<s>] [--dur=<s>]
// Orquestra: servidor estático local → Chrome headless → window.frame(t) → ffmpeg.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');

const ROOT = __dirname;
const ENGINE_ROOT = path.join(ROOT, '..');
const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith('--')).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.join('=') || true];
  })
);

const OUT = positional[0] || 'out/preview.mp4';
const OUT_ABS = path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT);
const W = positional[1] || '1080';
const H = positional[2] || '1920';
const FPS = positional[3] || '30';
const PROJ = flags.proj || '';
const STILLS = flags.still ? String(flags.still).split(',') : [];
const DUR_OVERRIDE = flags.dur ? String(flags.dur) : '';
// --film: renderiza o filme de referência do motor 3D (engine/main.js, mundo
// do trilho) em vez do render-main.js genérico. É a referência usada no vídeo
// do ChatGPT/RicksClips.
const FILM = Boolean(flags.film || flags.ref);
// --cartoon: renderiza com o motor cartoon completo (public/cartoon-engine, o mesmo do
// preview do estúdio: direção por palavra, cenários, props GLB, elenco). Lê o roteiro do
// motor em .data/projects/<slug>/motor.json ({storyboard, tempos}). --boneco=2d liga o
// boneco 2.5D chapado (cutout.js); sem a flag usa o rig stickrig.
const CARTOON = Boolean(flags.cartoon);
const BONECO = flags.boneco && flags.boneco !== true ? String(flags.boneco) : '';
const PUBLIC_ROOT = path.join(ENGINE_ROOT, 'public');
const APP_URL = (process.env.APP_URL || 'https://projetoyoutube-v2.vercel.app').replace(/\/+$/, '');
const MEDIA_DIR = process.env.MEDIA_DIR || path.join(ENGINE_ROOT, 'media');
const MOTOR_FPS = 30;
const FPS_OUT = CARTOON ? String(MOTOR_FPS) : FPS;

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.ktx2': 'image/ktx2', '.hdr': 'image/vnd.radiance',
  '.css': 'text/css', '.sql': 'text/plain', '.wav': 'audio/wav', '.mp4': 'video/mp4',
};

const CHROME = process.env.CHROME ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe',
   'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
   '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
   '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((f) => fs.existsSync(f));

const ANGLE = process.platform === 'win32' ? '--use-angle=d3d11'
  : process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=gl';

/** Resolve um binário do PATH (o spawn sem shell não acha "ffmpeg" no Windows). */
function which(bin) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : [''];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const ext of exts) {
      const f = path.join(dir, bin + ext);
      try { if (fs.existsSync(f)) return f; } catch {}
    }
  }
  return bin;
}

/** Serve o engine e os arquivos do projeto (roteiro/mídia por slug). */
function serveProjectScript(slug) {
  const projectFile = path.join(ENGINE_ROOT, '.data', 'projects', slug, 'script.json');
  if (!fs.existsSync(projectFile)) return null;
  return fs.readFileSync(projectFile);
}

(async () => {
  const srv = http.createServer(async (q, r) => {
    const urlPath = decodeURIComponent(q.url.split('?')[0]);

    if (CARTOON) {
      // GLBs de props do projeto: disco do servidor de mídia, senão a API do app
      const mp = urlPath.match(/^\/api\/projects\/([^/]+)\/props\/([^/]+\.glb)$/);
      if (mp && !mp[1].includes('..') && !mp[2].includes('..')) {
        const local = path.join(MEDIA_DIR, mp[1], 'props', mp[2]);
        if (fs.existsSync(local)) {
          r.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Access-Control-Allow-Origin': '*' });
          return fs.createReadStream(local).pipe(r);
        }
      }
      if (urlPath.startsWith('/api/')) {
        try {
          const up = await fetch(APP_URL + q.url);
          const buf = Buffer.from(await up.arrayBuffer());
          r.writeHead(up.status, { 'Content-Type': up.headers.get('content-type') || 'application/octet-stream', 'Content-Length': String(buf.length), 'Access-Control-Allow-Origin': '*' });
          return r.end(buf);
        } catch (e) { r.writeHead(502); return r.end(String(e.message || e)); }
      }
      const fp = path.join(PUBLIC_ROOT, urlPath);
      if (!fp.startsWith(PUBLIC_ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
      return fs.createReadStream(fp).pipe(r);
    }

    // roteiro do projeto: /api/projects/<slug>/script.json
    const m = urlPath.match(/^\/api\/projects\/([^/]+)\/script\.json$/);
    if (m) {
      const buf = serveProjectScript(m[1]);
      if (!buf) { r.writeHead(404); return r.end('sem roteiro'); }
      r.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return r.end(buf);
    }

    const f = path.join(ROOT, urlPath);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  }).listen(0);

  const port = srv.address().port;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: [
      '--headless=new',
      '--enable-unsafe-swiftshader',
      '--enable-features=Vulkan',
      CARTOON && process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=swiftshader',
      '--allow-file-access-from-files',
      ...(!process.env.DISPLAY ? [] : []),
      ...(process.getuid?.() === 0 ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
    ],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') console.log('console:', msg.text()); });

  const query = `w=${W}&h=${H}${PROJ ? `&proj=${encodeURIComponent(PROJ)}` : ''}${DUR_OVERRIDE ? `&dur=${DUR_OVERRIDE}` : ''}`;
  if (CARTOON) {
    const motorFile = path.join(ENGINE_ROOT, '.data', 'projects', PROJ, 'motor.json');
    if (!PROJ || !fs.existsSync(motorFile)) throw new Error('Modo --cartoon exige --proj=<slug> com .data/projects/<slug>/motor.json.');
    const motor = JSON.parse(fs.readFileSync(motorFile, 'utf8').replace(/^\uFEFF/, ''));
    await page.setViewport({ width: 1080, height: 1920 });
    await page.evaluateOnNewDocument((sb, tm, boneco) => {
      window.STORYBOARD = sb;
      window.TEMPOS = tm;
      if (boneco) window.BONECO = boneco;
    }, motor.storyboard, motor.tempos || null, BONECO || null);
    await page.goto(`http://127.0.0.1:${port}/cartoon-engine/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.ready === true || window.err', { timeout: 420000 });
    const erroMotor = await page.evaluate(() => window.err || '');
    if (erroMotor) throw new Error('Motor cartoon: ' + erroMotor);
    // adapta a interface do motor cartoon (renderFrame/TOTAL/#saida) à deste script (frame(t)/DUR)
    await page.evaluate((fps) => {
      window.DUR = window.TOTAL / fps;
      window.frame = (t) => {
        window.renderFrame(Math.min(window.TOTAL - 1, Math.max(0, Math.round(t * fps))));
        return document.getElementById('saida').toDataURL('image/jpeg', 0.93);
      };
    }, MOTOR_FPS);
  } else {
    await page.goto(`http://127.0.0.1:${port}/${FILM ? "index.html" : "render.html"}?${query}`);
    await page.waitForFunction('window.ready === true || window.ready === false', { timeout: 420000 });
    const ready = await page.evaluate(() => window.ready);
    if (!ready) throw new Error('O motor não ficou pronto (roteiro ausente?).');
  }

  fs.mkdirSync(path.dirname(OUT_ABS), { recursive: true });

  if (STILLS.length) {
    for (const s of STILLS) {
      const d = await page.evaluate((t) => window.frame(t), +s);
      const dest = path.join(ROOT, path.dirname(OUT), `still-${s}.jpg`);
      fs.writeFileSync(dest, Buffer.from(d.split(',')[1], 'base64'));
      console.log('still', s, '→', dest);
    }
  } else if (flags.worker) {
    // Modo worker: renderiza só o seu intervalo de quadros e envia JPEG em
    // base64 pelo stdout, um por linha. O processo pai encoda e concatena.
    const dur = await page.evaluate(() => window.DUR);
    const total = Math.round(dur * +FPS_OUT);
    const from = +(flags.from || 0);
    const to = Math.min(total, +(flags.to || total));
    for (let f = from; f < to; f++) {
      const d = await page.evaluate((t) => window.frame(t), f / +FPS_OUT);
      process.stdout.write(d.split(',')[1] + '\n');
    }
    await browser.close();
    srv.close();
    return;
  } else {
    const dur = await page.evaluate(() => window.DUR);
    const n = Math.round(dur * +FPS_OUT);
    const t0 = Date.now();

    // Divide em processos Chrome independentes: cada um renderiza seu intervalo
    // e seu próprio ffmpeg encoda a parte. No fim, concatena na ordem.
    const cores = Math.max(1, Math.min(+(flags.jobs || 3), Math.max(1, os.cpus().length - 1)));
    const partes = Array.from({ length: cores }, (_, i) => path.join(path.dirname(OUT_ABS), `._parte${i}.mp4`));

    const lote = (i) => new Promise((resolve, reject) => {
      const from = Math.round((n * i) / cores);
      const to = Math.round((n * (i + 1)) / cores);
      const ff = spawn(which('ffmpeg'), [
        '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS_OUT, '-c:v', 'mjpeg', '-i', '-',
        ...(CARTOON && +W !== 1080 ? ['-vf', `scale=${W}:${H}`] : []),
        '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', partes[i],
      ]);
      ff.on('error', reject);
      const ffDone = new Promise((res) => ff.on('close', res));

      const proc = spawn(process.execPath, [
        'render.cjs', OUT, W, H, FPS, `--proj=${PROJ}`, `--worker=${i}`, `--from=${from}`, `--to=${to}`,
        ...(CARTOON ? ['--cartoon'] : []), ...(BONECO ? [`--boneco=${BONECO}`] : []),
      ], { cwd: ROOT });

      let buf = '';
      let fila = Promise.resolve();
      let erro = '';
      proc.stdout.on('data', (chunk) => {
        buf += chunk.toString();
        let k;
        while ((k = buf.indexOf('\n')) >= 0) {
          const linha = buf.slice(0, k);
          buf = buf.slice(k + 1);
          if (!linha) continue;
          fila = fila.then(async () => {
            if (!ff.stdin.write(Buffer.from(linha, 'base64'))) {
              await new Promise((res) => ff.stdin.once('drain', res));
            }
          });
        }
      });
      proc.stderr.on('data', (d) => {
        const t = d.toString();
        erro += t;
        if (t.trim()) console.log(`[lote ${i}]`, t.trim().split('\n')[0].slice(0, 160));
      });

      proc.on('close', (code) => {
        fila.then(() => {
          ff.stdin.end();
          ffDone.then(() => {
            if (code !== 0) reject(new Error(erro.slice(-300) || `lote ${i} falhou (${code})`));
            else resolve();
          });
        }).catch(reject);
      });
    });

    await Promise.all(Array.from({ length: cores }, (_, i) => lote(i)));

    // Concatena as partes na ordem dos índices
    const lista = path.join(path.dirname(OUT_ABS), '._lista.txt');
    fs.writeFileSync(lista, partes.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
    await new Promise((resolve, reject) => {
      const cat = spawn(which('ffmpeg'), ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', OUT_ABS]);
      cat.on('error', reject);
      cat.on('close', (code) => (code === 0 ? resolve() : reject(new Error('concat falhou'))));
    });
    partes.forEach((p) => { try { fs.unlinkSync(p); } catch {} });
    try { fs.unlinkSync(lista); } catch {}

    console.log(`\n${n} quadros em ${((Date.now() - t0) / 1000).toFixed(0)}s (${cores} processos) → ${OUT}`);

    // mux da narração: o motor gera só vídeo; a voz vem do projeto
    const voicePath = PROJ ? path.join(ENGINE_ROOT, '.data', 'projects', PROJ, 'voz.wav') : '';
    if (voicePath && fs.existsSync(voicePath)) {
      const finalPath = OUT_ABS;
      const tmpPath = finalPath.replace(/\.mp4$/, '.mux.mp4');
      await new Promise((resolve, reject) => {
        const mux = spawn(which('ffmpeg'), [
          '-v', 'error', '-y', '-i', finalPath, '-i', voicePath,
          '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', tmpPath,
        ]);
        mux.on('error', reject);
        mux.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg mux falhou'))));
      });
      fs.renameSync(tmpPath, finalPath);
      console.log('narração adicionada:', path.basename(voicePath));
    }
  }

  await browser.close();
  srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
