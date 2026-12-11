// Sonda o motor EM PRODUÇÃO com o storyboard adaptado: renderiza 0..F e
// despeja window.__frameDebug (plano/ação/objetos + mão de cada rig).
const fs = require("fs");
const path = require("path");
const puppeteer = require("C:/Users/Michel Alves/Documents/Novo 3D Projeto/engine/node_modules/puppeteer-core");

const DIR = "C:\\Users\\Michel Alves\\AppData\\Local\\Temp\\opencode";
const FRAME = Number(process.argv[2] || 430);
const MOTOR = "https://projetoyoutube-v2.vercel.app/cartoon-engine/view.html?v=20261211h";

(async () => {
  const sb = JSON.parse(fs.readFileSync(path.join(DIR, "sb-adapted.json"), "utf8"));
  const tm = JSON.parse(fs.readFileSync(path.join(DIR, "tm-prod.json"), "utf8"));
  const browser = await puppeteer.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--headless=new", "--enable-unsafe-swiftshader", "--use-angle=d3d11", "--allow-file-access-from-files"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920 });
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await page.evaluateOnNewDocument((sb, tm) => {
    window.name = JSON.stringify({ storyboard: sb, tempos: tm });
  }, sb, tm);
  await page.goto(MOTOR, { waitUntil: "domcontentloaded" });
  await page.waitForFunction("window.ready === true || window.err", { timeout: 240000 });
  const erro = await page.evaluate(() => window.err || "");
  if (erro) throw new Error("Motor: " + erro);
  const dbg = await page.evaluate((f) => {
    for (let i = 0; i <= f; i++) window.renderFrame(i);
    const c = document.getElementById("saida");
    const extra = { note: "ver window.__frameDebug.tablet (ndc + hits)" };
    return { dbg: window.__frameDebug || null, extra, shot: c.toDataURL("image/jpeg", 0.92) };
  }, FRAME);
  console.log(JSON.stringify(dbg.dbg, null, 1));
  console.log("EXTRA", JSON.stringify(dbg.extra));
  fs.writeFileSync(path.join(DIR, "probe-430.jpg"), Buffer.from(dbg.shot.split(",")[1], "base64"));
  console.log("shot salvo em probe-430.jpg");
  await browser.close();
})().catch((e) => { console.error("FALHOU:", e.message); process.exit(1); });
