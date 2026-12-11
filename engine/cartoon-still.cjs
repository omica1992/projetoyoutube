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
  const srv = http.createServer(async (q, r) => {
    const urlPath = decodeURIComponent(q.url.split('?')[0]);
    // proxy para a API de produção (props GLB e mídia do projeto)
    if (urlPath.startsWith("/api/")) {
      try {
        const up = await fetch("https://projetoyoutube-v2.vercel.app" + q.url);
        const buf = Buffer.from(await up.arrayBuffer());
        r.writeHead(up.status, {
          "Content-Type": up.headers.get("content-type") || "application/octet-stream",
          "Content-Length": String(buf.length),
          "Access-Control-Allow-Origin": "*",
        });
        return r.end(buf);
      } catch (e) {
        r.writeHead(502);
        return r.end(String(e.message || e));
      }
    }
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
    if (msg.type() === 'error' || /prop (ok|falhou)|props:|BBG|BBPRE/.test(t)) console.log('console:', t);
  });

  const storyboard = JSON.parse(fs.readFileSync(SB_FILE, 'utf8'));
  const tempos = fs.existsSync(TM_FILE) ? JSON.parse(fs.readFileSync(TM_FILE, 'utf8')) : null;
  await page.evaluateOnNewDocument((sb, tm, boneco) => {
    window.STORYBOARD = sb;
    window.TEMPOS = tm;
    if (boneco) window.BONECO = boneco;
  }, storyboard, tempos, flags.boneco || null);

  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/cartoon-engine/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.ready === true || window.err', { timeout: 240000 });
  const erro = await page.evaluate(() => window.err || '');
  if (erro) throw new Error('Motor cartoon: ' + erro);

  const seq = flags.seq ? String(flags.seq).split(',').map(Number) : null;
  const info = await page.evaluate((f, seq) => {
    if (seq) for (const sf of seq) window.renderFrame(sf);
    else window.renderFrame(f);
    const c = document.getElementById('saida');
    return {
      total: window.TOTAL,
      propsOk: window.PROPS_OK || 0,
      debug: window.propDebug ? window.propDebug() : null,
      data: c.toDataURL('image/jpeg', 0.92),
    };
  }, FRAME, seq);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(info.data.split(',')[1], 'base64'));
  console.log(JSON.stringify({ out: OUT, frame: FRAME, total: info.total, propsOk: info.propsOk, debug: info.debug, ms: Date.now() - t0 }));

  if (flags.hide) {
    const data = await page.evaluate((what, frame) => {
      for (const id in window.RIGS || {}) {
        const r = window.RIGS[id];
        if (what === "rig") r.root.visible = false;
        else if (what === "children") r.root.traverse((o) => { if (o !== r.root) o.visible = false; });
        else if (what === "head") r.head.traverse((o) => { o.visible = false; });
      }
      if (what === "cards") window.SEM_CARDS = true;
      if (what === "limbs") window.SEM_LIMBS = true;
      window.renderFrame(frame);
      return document.getElementById("saida").toDataURL("image/jpeg", 0.92);
    }, flags.hide, FRAME);
    const dest = OUT.replace(/\.jpg$/, `-hide-${flags.hide}.jpg`);
    fs.writeFileSync(dest, Buffer.from(data.split(",")[1], "base64"));
    console.log("hide", flags.hide, "->", dest);
  }

  if (flags.rigs) {
    const rigs = await page.evaluate(() => {
      const res = {};
      res._atores = (window.ATORES || []).map((a) => ({ x: a.x, z: a.z, o: (() => { try { return JSON.parse(a.key)[1]; } catch { return null; } })() }));
      for (const id in window.RIGS || {}) {
        const r = window.RIGS[id];
        res[id] = { visible: r.root.visible, pos: [r.root.position.x, r.root.position.y, r.root.position.z], scale: r.root.scale.x, mao: {}, bones: {} };
        for (const k in r._mao || {}) {
          const g = r._mao[k]; const v = g.getWorldPosition(g.position.clone());
          res[id].mao[k] = { vis: g.visible, p: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)], n: g.children.length, kids: g.children.map((m) => { const w = m.getWorldPosition(m.position.clone()); return { t: m.type, v: m.visible, l: m.position.toArray().map((n) => +n.toFixed(2)), p: [+w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2)], geo: m.geometry && m.geometry.type, col: m.material && m.material.color && m.material.color.getHexString() }; }) };
        }
        for (const b of ["Hips", "LeftArm", "LeftForeArm", "LeftHand", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot"]) {
          const bone = r.root.getObjectByName("mixamorig" + b) || r.root.getObjectByName("mixamorig:" + b);
          if (bone) { const v = bone.getWorldPosition(bone.position.clone()); res[id].bones[b] = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; }
        }
      }
      return res;
    });
    console.log("RIGS", JSON.stringify(rigs));
    const grandes = await page.evaluate(() => {
      const out = [];
      window.SCENE.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        o.geometry.computeBoundingSphere?.();
        const r = o.geometry.boundingSphere?.radius || 0;
        const s = o.getWorldScale(o.position.clone());
        const eff = r * Math.max(s.x, s.y, s.z);
        const v = o.getWorldPosition(o.position.clone());
        if (eff > 3) out.push({ r: +r.toFixed(2), s: [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)], eff: +eff.toFixed(1), y: +v.y.toFixed(1), x: +v.x.toFixed(1), z: +v.z.toFixed(1), type: o.type, mat: o.material?.type, color: o.material?.color?.getHexString?.() });
      });
      return out.slice(0, 20);
    });
    console.log("GRANDES", JSON.stringify(grandes));
    const raios = await page.evaluate(() => {
      const rc = new window.THREE.Raycaster();
      const out = {};
      for (const [nx, ny] of [[0, 0.55], [0, 0.35], [0, 0.75]]) {
        rc.setFromCamera(new window.THREE.Vector2(nx, ny), window.__CAM || window.SCENE.userData.cam);
        const hits = rc.intersectObjects(window.SCENE.children, true).slice(0, 4).map((h) => ({
          d: +h.distance.toFixed(2),
          type: h.object.type,
          mat: h.object.material?.type,
          color: h.object.material?.color?.getHexString?.(),
          scale: h.object.getWorldScale(new window.THREE.Vector3()).toArray().map((x) => +x.toFixed(2)),
        }));
        out[ny] = hits;
      }
      return out;
    });
    console.log("RAIOS", JSON.stringify(raios));
    const perto = await page.evaluate(() => {
      const out = [];
      window.SCENE.traverse((o) => {
        if (!o.visible || (!o.isMesh && !o.isLine && !o.isLineSegments)) return;
        const v = o.getWorldPosition(o.position.clone());
        if (Math.abs(v.x) < 1.2 && Math.abs(v.z) < 3 && v.y > -1 && v.y < 6) {
          out.push({ type: o.type, geo: o.geometry?.type, y: +v.y.toFixed(2), x: +v.x.toFixed(2), z: +v.z.toFixed(2), mat: o.material?.type, color: o.material?.color?.getHexString?.(), parent: o.parent?.type });
        }
      });
      return out.slice(0, 30);
    });
    console.log("PERTO", JSON.stringify(perto));
  }

  await browser.close();
  srv.close();
})().catch((e) => {
  console.error('FALHOU:', e.message);
  process.exit(1);
});
