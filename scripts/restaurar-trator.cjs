// Restaura o storyboard COMPLETO do trator (o PATCH parcial de props havia
// zerado campos top-level). Base: sb.json íntegro + elenco/elementos/direcao.
const fs = require("fs");
const path = require("path");

const BASE = "https://projetoyoutube-v2.vercel.app";
const SLUG = "o-trator-que-so-liga-com-uma-colher";
const dir = path.join(__dirname, "..", "public", "videos", "proptest");

(async () => {
  const base = JSON.parse(fs.readFileSync(path.join(dir, "sb.json"), "utf8"));
  const direcao = JSON.parse(fs.readFileSync(path.join(dir, "direcao.json"), "utf8"));

  base.elenco = (base.elenco || []).map((a) => ({
    ...a,
    ficha: { ...(a.ficha || {}), genero: a.id === "nadia" ? "feminino" : "masculino" },
  }));
  base.elementos = [
    ...(base.elementos || []).filter((e) => e.id === "arv1"),
    { id: "milho1", tipo: "milho", onde: [1.4, -3.6], escala: 0.6, lugar: "l1" },
    { id: "milho2", tipo: "milho", onde: [2.9, -3.9], escala: 0.6, lugar: "l1" },
    { id: "milho3", tipo: "milho", onde: [0.2, -4.1], escala: 0.6, lugar: "l1" },
    { id: "celeiro1", tipo: "celeiro", onde: [0, -16], escala: 0.45, lugar: "l1" },
  ];
  base.props = [
    {
      nome: "Trator",
      onde: "fundo",
      lugar: "l1",
      altura: 3,
      glbUrl: "https://187-127-29-100.sslip.io/media/o-trator-que-so-liga-com-uma-colher/props/blue-farm-tractor.glb",
    },
  ];
  base.direcao = direcao;
  base.legenda = true;
  base.legendaEstilo = "palavra";

  const res = await fetch(`${BASE}/api/projects/${SLUG}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storyboard: base }),
  });
  if (!res.ok) throw new Error(`patch falhou: ${res.status} ${await res.text()}`);
  const out = await res.json();
  const sb = out.project.storyboard;
  console.log("legenda=", sb.legenda, "estilo=", sb.legendaEstilo);
  console.log("lugares=", (sb.lugares || []).map((l) => l.id + ":" + l.cenario).join(","));
  console.log("planos=", (sb.planos || []).length, "dir=", sb.direcao?.planos?.length);
  console.log("props=", (sb.props || []).map((p) => p.nome).join(","));
  console.log("elem=", (sb.elementos || []).map((e) => e.id).join(","));
  fs.writeFileSync(path.join(dir, "sb-direcao.json"), JSON.stringify(sb, null, 2));
  console.log("sb-direcao.json atualizado a partir do servidor");
})().catch((e) => { console.error("FALHOU:", e.message); process.exit(1); });
