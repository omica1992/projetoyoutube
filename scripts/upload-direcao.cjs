const fs = require("fs");
const path = require("path");
const BASE = "https://projetoyoutube-v2.vercel.app";
const SLUG = "o-trator-que-so-liga-com-uma-colher";
const DIR = process.env.TEMP ? path.join(process.env.TEMP, "opencode") : __dirname;

async function subir(file, local, contentType) {
  const up = await fetch(`${BASE}/api/projects/${SLUG}/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file }),
  }).then((r) => r.json());
  if (!up.signedUrl) throw new Error("sem URL: " + JSON.stringify(up));
  const buf = fs.readFileSync(local);
  const headers = { "Content-Type": contentType };
  if (up.mode === "server" && up.token) headers["X-Media-Token"] = up.token;
  const put = await fetch(up.signedUrl, { method: "PUT", headers, body: buf });
  console.log(file, "PUT", put.status, put.ok ? "ok" : await put.text(), (buf.length / 1024 / 1024).toFixed(1) + "MB");
  return up.signedUrl;
}

(async () => {
  const video = await subir("video.mp4", path.join(DIR, "exp-direcao-final2", "poc-cartoon-audio.mp4"), "video/mp4");
  await subir("checagem.jpg", path.join(DIR, "entrega-final2", "contato.jpg"), "image/jpeg");
  const patch = await fetch(`${BASE}/api/projects/${SLUG}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ estado: { temVideo: true, etapa: "video" } }),
  });
  console.log("patch", patch.status);
  const head = await fetch(video, { method: "HEAD" });
  console.log("video", head.status, head.headers.get("content-length"), head.headers.get("content-type"));
  console.log("URL", video);
})().catch((e) => { console.error("FALHOU", e.message); process.exit(1); });
