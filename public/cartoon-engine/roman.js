FACE.snore = { eye: ["dash", "dash"], brow: [0, -1], mouth: "o" };
FACE.stubborn = { eye: ["lid", "lid"], brow: [4, -3], mouth: "frown" };
FACE.squint = { eye: ["slit", "slit"], brow: [3, -2], mouth: "dash" };
FACE.sad = { eye: ["lid", "lid"], brow: [-5, 4], mouth: "frown" };
FACE.angry = { eye: ["slit", "slit"], brow: [7, -4], mouth: "teeth" };
FACE.think = { eye: ["dot", "lid"], brow: [-4, 1], mouth: "smirk" };
FACE.proud = { eye: ["lid", "lid"], brow: [-2, -3], mouth: "smile" };
FACE.scared = { eye: ["shock", "shock"], brow: [-6, 3], mouth: "wave" };

// ---------------- elenco genérico: ficha em português -> roupa do desenho ----------------
/** ficha: {pele, camisa, calca, sapato, cabelo: curto|longo|careca|bone, corCabelo, barba, bigode, oculos, gravata,
 *  jaleco|terno (cor), vestido, avental, listras, chapeu: capacete|coroa|chapeu|gorro|mago|chef|cartola, corChapeu,
 *  corpo: adulto|forte|crianca|idoso, objeto, epoca: romano|soldado_romano} */
const corOk = (c, padrao) => (typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c) ? c : padrao);
export const roupaDe = (f0 = {}) => {
  const f = { ...f0 };
  for (const [k, d] of [["pele", SKIN], ["camisa", "#4f7fb8"], ["calca", "#34405a"], ["corCabelo", "#3b2a20"], ["sapato", "#3a2a22"]]) if (k in f) f[k] = corOk(f[k], d);
  if (f.epoca === "soldado_romano") return { ...OUTFITS.legion };
  if (f.epoca === "romano") return { tunic: f.camisa || "#b8322f", skin: f.pele || SKIN, hair: f.corCabelo || "#3b2a20", toga: f.toga };
  const cab = f.cabelo || "curto";
  const O = {
    tunic: f.camisa || "#4f7fb8", pants: f.vestido ? null : (f.calca || "#34405a"), shoes: f.sapato || "#3a2a22", skin: f.pele || SKIN,
    hair: cab === "careca" || cab === "bone" ? null : (f.corCabelo || "#3b2a20"), hairLong: cab === "longo",
    cap: cab === "bone" ? (f.corChapeu || "#d9483b") : null, beard: f.barba ? (f.corCabelo || "#3b2a20") : null,
    moustache: f.bigode ? (f.corCabelo || "#3b2a20") : null, glasses: !!f.oculos, tie: f.gravata || null,
    coat: f.jaleco || f.terno || null, dress: f.vestido || null, apron: f.avental || null, stripes: f.listras || null,
    hat: f.chapeu || null, hatColor: f.corChapeu, stout: f.corpo === "forte", idoso: f.corpo === "idoso", prop: f.objeto || null,
  };
  if (O.idoso && O.hair) O.hair = "#e9e6df", O.brows = "#e9e6df";
  if (O.idoso && O.beard) O.beard = "#eeeae2";
  return O;
};
/** desenha uma pessoa a partir da ficha (opts = pose/expressão do quadro) */
export const pessoa = (p, ficha, opts = {}) => romanFront(p, roupaDe(ficha), opts);

// ---------------- Roman-era cast (our own designs), built on the Pen / blob / face helpers above ----------------
const STEEL = "#aeb6bf", BRASS = "#d9a845", LEATHER = "#7a4a2a";
export const OUTFITS = {
  legion: { tunic: "#b8322f", cape: "#8f2228", skin: SKIN, helmet: true, armor: true, spear: true, shield: true },
  old: { tunic: "#9c4a3c", cape: "#6e3330", skin: "#f3d6bb", helmet: "old", armor: true, spear: true, shield: false, beard: "#f4f1ea", brows: "#f4f1ea" },
  toga: { tunic: "#f1ead8", skin: "#f5c9a0", toga: "#6b3c8f", hair: "#3b2a20", stout: true },
  civA: { tunic: "#4f7fb8", skin: "#f5c9a0", hair: "#5a3b2a" },
  civB: { tunic: "#d9a441", skin: SKIN, hair: "#2b211c", dress: "#c25a7a" },
  civC: { tunic: "#5d8a3a", skin: "#c99067", hair: "#1e1714", stout: true },
  workA: { tunic: "#8a5d3b", skin: "#f5c9a0", cap: "#c2733a", apron: "#d8c9a6" },
  workB: { tunic: "#3f6a6f", skin: "#ecd0b6", cap: "#5b4a8a", moustache: "#4a3020" },
};

/** galea: iron bowl, brass brow band, cheek guards, transverse red crest */
const galea = (p, H, cx, hc, light, thick, ow, old, u) => {
  const crest = old ? "#8d4b3f" : "#d2372f", bowl = old ? "#8f8a7e" : STEEL;
  // crest (behind the bowl top)
  const cy0 = hc - H.b * 0.98;
  const cr = ellPts(cx, cy0, 0.66 * 2 * H.a, 0.42 * 2 * H.b, 180, 360, 0, 40);
  cr.push([cx + 0.66 * 2 * H.a * 0.98, cy0 + 4 * u], [cx - 0.66 * 2 * H.a * 0.98, cy0 + 4 * u]);
  const crP = [...ellPts(cx, cy0 + 2 * u, 0.62 * 2 * H.a, 0.36 * 2 * H.b, 180, 360, 0, 40)];
  p.shadedFill(crP, crest, mul(crest, [0.7, 0.62, 0.7]), light, 0.62 * 2 * H.a, 0.3);
  p.clip(crP, () => { for (let i = -9; i <= 9; i++) p.stroke([[cx + i * 7.4 * u, cy0], [cx + i * 9.4 * u, cy0 - 0.62 * H.b * Math.cos(i / 11)]], 1.4 * u, mul(crest, [0.62, 0.55, 0.62])); });
  if (old) p.clip(crP, () => { for (let i = 0; i < 6; i++) p.ell(cx + (i - 3) * 22 * u, cy0 - 18 * u - (i % 2) * 10 * u, 9 * u, 5 * u, "#6f6a5e", 0); });
  p.inkRing(crP, ow * 0.85, thick);
  p.poly(rrect(cx - 10 * u, cy0 - 6 * u, cx + 10 * u, cy0 + 6 * u, 3 * u), BRASS, 2 * u);
  // bowl: upper head cap
  const bandY = hc - H.b * 0.42;
  const bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  p.shadedFill(bp, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => {
    p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 4 * u, "#ffffff55");
    if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (3 + (i % 3) * 2) * u, (2 + (i % 2)) * u, "#8a4b22", 0);
  });
  p.inkRing(bp, ow * 0.9, thick);
  p.band([[cx - H.a * 1.04, bandY], [cx + H.a * 1.04, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
  for (const s of [-1, 1]) p.dot(cx + s * 0.55 * H.a, bandY, 2.2 * u, "#fff3c4");
};
const cheeks = (p, H, cx, hc, light, ow, old, u) => {
  const bowl = old ? "#8f8a7e" : STEEL;
  for (const s of [-1, 1]) {
    const x0 = cx + s * 0.78 * H.a, x1 = cx + s * 1.07 * H.a, y0 = hc - H.b * 0.42, y1 = hc + H.b * 0.48;
    const pts = [[x0, y0], [x1, y0], [x1 - s * 0.04 * H.a, y1 - 0.1 * H.b], [x0 + s * 0.06 * H.a, y1], [x0 - s * 0.05 * H.a, (y0 + y1) / 2]];
    p.shadedFill(pts, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, 0.2 * H.a, 0.3);
    p.poly(pts, null, ow * 0.8);
    p.dot((x0 + x1) / 2, (y0 + y1) / 2 - 0.05 * H.b, 2.2 * u, BRASS);
  }
};
const cobweb = (p, cx, cy, r, u) => {
  const g = p.g; g.save(); g.globalAlpha = 0.8;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); p.stroke([[cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], 1.1 * u, "#f2f2f2"); }
  for (let k = 1; k <= 4; k++) { const rr = r * k / 4.3, pts = []; for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } p.stroke(pts, 1 * u, "#f2f2f2"); }
  g.restore();
};

/** chapéus extras: bone já existe (cap); aqui capacete de obra, coroa, chapéu de aba, gorro, chapéu de mago, chef */
const chapeu = (p, O, H, cx, hc, light, thick, ow, u) => {
  const top = hc - H.b, k = O.hatColor;
  if (O.hat === "capacete") {
    const c = k || "#f2c230", d = ellPts(cx, hc - 0.38 * H.b, H.a * 1.08, H.b * 0.78, 180, 360, 0, 40);
    p.shadedFill(d, c, mul(c, [0.7, 0.66, 0.6]), light, H.a, 0.4); p.inkRing(d, ow * 0.9, thick);
    p.band([[cx - H.a * 1.3, hc - 0.38 * H.b], [cx + H.a * 1.3, hc - 0.38 * H.b]], c, 9 * u, 2 * u, "round");
    p.band([[cx, hc - 1.1 * H.b], [cx, hc - 0.45 * H.b]], mul(c, [0.85, 0.82, 0.8]), 8 * u, 1.5 * u);
  } else if (O.hat === "coroa") {
    const c = k || "#e8b93a", y0 = top + 0.18 * H.b, w = H.a * 0.8, pts = [[cx - w, y0], [cx - w, y0 - 30 * u]];
    for (let i = 0; i < 5; i++) { const x = cx - w + (i + 0.5) * (2 * w / 5); pts.push([x, y0 - 14 * u], [x + w / 5, y0 - 34 * u]); }
    pts.push([cx + w, y0]);
    p.shadedFill(pts, c, mul(c, [0.7, 0.6, 0.5]), light, w, 0.4); p.poly(pts, null, ow * 0.8);
    for (const s of [-1, 0, 1]) p.ell(cx + s * w * 0.55, y0 - 9 * u, 4 * u, 4 * u, s ? "#3c7ad9" : "#d93c4a", 1.2 * u);
  } else if (O.hat === "chapeu") {
    const c = k || "#6b4a32", yb = top + 0.3 * H.b;
    const crown = [[cx - H.a * 0.72, yb], [cx - H.a * 0.62, yb - 0.5 * H.b], [cx, yb - 0.6 * H.b], [cx + H.a * 0.62, yb - 0.5 * H.b], [cx + H.a * 0.72, yb]];
    p.shadedFill(crown, c, mul(c, [0.65, 0.65, 0.7]), light, H.a, 0.4); p.poly(crown, null, ow * 0.9);
    p.band([[cx - H.a * 0.72, yb - 6 * u], [cx + H.a * 0.72, yb - 6 * u]], mul(c, [0.5, 0.5, 0.55]), 8 * u, 0);
    p.ell(cx, yb + 2 * u, H.a * 1.35, 0.13 * H.b, c, ow * 0.8);
  } else if (O.hat === "gorro") {
    const c = k || "#c0392b", yb = hc - 0.6 * H.b, d = ellPts(cx, yb, H.a * 0.98, H.b * 0.62, 180, 360, 0, 40);
    p.shadedFill(d, c, mul(c, [0.7, 0.66, 0.7]), light, H.a, 0.4); p.inkRing(d, ow * 0.9, thick);
    p.band([[cx - H.a * 0.98, yb], [cx + H.a * 0.98, yb]], mul(c, [0.85, 0.85, 0.85]), 13 * u, 1.6 * u, "round");
    p.ell(cx, yb - H.b * 0.66, 9 * u, 9 * u, mul(c, [1.1, 1.1, 1.1]), 1.6 * u);
  } else if (O.hat === "mago") {
    const c = k || "#4b3a8f", yb = top + 0.3 * H.b, pts = [[cx - H.a * 0.9, yb], [cx + 12 * u, yb - 1.6 * H.b], [cx + H.a * 0.9, yb]];
    p.shadedFill(pts, c, mul(c, [0.65, 0.65, 0.75]), light, H.a, 0.4); p.poly(pts, null, ow * 0.9);
    p.ell(cx, yb, H.a * 1.4, 0.14 * H.b, c, ow * 0.8);
    for (const [a, b] of [[-10, 0.7], [8, 1.05], [-2, 1.3]]) p.dot(cx + a * u, yb - b * H.b * 0.8, 3 * u, "#f2d36b");
  } else if (O.hat === "chef") {
    const c = "#f2f2ee", yb = top + 0.28 * H.b;
    p.poly([[cx - H.a * 0.7, yb], [cx + H.a * 0.7, yb], [cx + H.a * 0.7, yb - 0.3 * H.b], [cx - H.a * 0.7, yb - 0.3 * H.b]], c, ow * 0.8);
    for (const s of [-1, 0, 1]) p.ell(cx + s * H.a * 0.45, yb - 0.55 * H.b, H.a * 0.4, H.b * 0.35, c, ow * 0.8);
  }
};

/** objeto segurado na mão (2D, mesmo traço) */
const objetoMao = (p, kind, x, y, u, light, thick, txt) => {
  const g = p.g;
  switch (kind) {
    case "celular": p.poly(rrect(x - 9 * u, y - 30 * u, x + 9 * u, y + 4 * u, 3 * u), "#2b2d3a", 2.4 * u); p.poly(rrect(x - 6.5 * u, y - 27 * u, x + 6.5 * u, y + 1 * u, 2 * u), "#7fc8ff", 0); break;
    case "livro": p.poly(rrect(x - 18 * u, y - 26 * u, x + 18 * u, y + 4 * u, 2 * u), "#b5482e", 2.4 * u); p.stroke([[x, y - 26 * u], [x, y + 4 * u]], 2 * u); break;
    case "xicara": p.poly(rrect(x - 11 * u, y - 18 * u, x + 9 * u, y + 4 * u, 3 * u), "#f2efe8", 2.4 * u); p.arc(x + 11 * u, y - 7 * u, 6 * u, 6 * u, -90, 90, 2.4 * u); p.stroke([[x - 4 * u, y - 24 * u], [x - 1 * u, y - 34 * u]], 1.6 * u, "#ffffffaa"); break;
    case "placa": {
      p.stroke([[x, y + 10 * u], [x, y - 70 * u]], 4 * u, "#7a5434");
      p.poly(rrect(x - 46 * u, y - 112 * u, x + 46 * u, y - 62 * u, 4 * u), "#f4ecd8", 2.6 * u);
      if (txt) { g.save(); g.font = `900 ${Math.round(17 * u)}px Arial Black, Arial`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(String(txt).toUpperCase().slice(0, 12), x, y - 87 * u); g.restore(); }
      break;
    }
    case "lupa": p.stroke([[x, y], [x + 10 * u, y - 16 * u]], 4 * u, "#6b4a32"); p.ell(x + 18 * u, y - 30 * u, 14 * u, 14 * u, "#cfe9ff88", 3 * u); break;
    // copos: o líquido mostra o que a frase disse (leite branco, caldo/café marrom, água azul, suco laranja, vinho)
    case "copo_leite": case "copo": case "copo_agua": case "copo_suco": case "copo_vinho": {
      const liq = { copo_leite: "#f4f2ec", copo: "#7a4a26", copo_agua: "#9fd3f2", copo_suco: "#f0a43a", copo_vinho: "#8a1f3a" }[kind];
      const cp = [[x - 12 * u, y - 34 * u], [x + 12 * u, y - 34 * u], [x + 9 * u, y + 4 * u], [x - 9 * u, y + 4 * u]];
      p.poly([[x - 11.2 * u, y - 24 * u], [x + 11.2 * u, y - 24 * u], [x + 9 * u, y + 4 * u], [x - 9 * u, y + 4 * u]], liq, 0);
      p.poly(cp, "#dff1ff44", 2.4 * u); p.stroke([[x - 8 * u, y - 30 * u], [x - 6 * u, y - 2 * u]], 2 * u, "#ffffff88"); break;
    }
    case "remedio": p.poly(rrect(x - 10 * u, y - 26 * u, x + 10 * u, y + 4 * u, 3 * u), "#f2a33a", 2.4 * u); p.poly(rrect(x - 12 * u, y - 34 * u, x + 12 * u, y - 25 * u, 2 * u), "#f4f2ec", 2.2 * u);
      p.poly(rrect(x - 8 * u, y - 18 * u, x + 8 * u, y - 6 * u, 1 * u), "#f4f2ec", 0); p.ell(x + 22 * u, y - 4 * u, 6 * u, 3.5 * u, "#e05a7a", 1.6 * u); break;
    case "seringa": p.poly(rrect(x - 4 * u, y - 30 * u, x + 4 * u, y + 2 * u, 1.5 * u), "#dff1ff", 2 * u); p.poly(rrect(x - 3 * u, y - 18 * u, x + 3 * u, y + 1 * u, 1 * u), "#e05a7a", 0);
      p.stroke([[x, y - 30 * u], [x, y - 44 * u]], 1.2 * u, "#9aa3ad"); p.stroke([[x - 8 * u, y + 2 * u], [x + 8 * u, y + 2 * u]], 2.4 * u); break;
    case "garrafa": p.poly([[x - 4 * u, y - 44 * u], [x + 4 * u, y - 44 * u], [x + 4 * u, y - 30 * u], [x + 10 * u, y - 22 * u], [x + 10 * u, y + 4 * u], [x - 10 * u, y + 4 * u], [x - 10 * u, y - 22 * u], [x - 4 * u, y - 30 * u]], "#4f8a5a", 2.4 * u);
      p.poly(rrect(x - 10 * u, y - 16 * u, x + 10 * u, y - 4 * u, 0), "#f2e6c8", 1.4 * u); break;
    case "carta": p.poly(rrect(x - 20 * u, y - 22 * u, x + 20 * u, y + 4 * u, 1.5 * u), "#f4efe2", 2.2 * u); p.stroke([[x - 20 * u, y - 22 * u], [x, y - 8 * u], [x + 20 * u, y - 22 * u]], 1.8 * u); p.ell(x, y - 8 * u, 3.5 * u, 3.5 * u, "#c0392b", 0); break;
    case "mapa": p.poly([[x - 24 * u, y - 30 * u], [x - 8 * u, y - 26 * u], [x + 8 * u, y - 30 * u], [x + 24 * u, y - 26 * u], [x + 24 * u, y + 6 * u], [x + 8 * u, y + 2 * u], [x - 8 * u, y + 6 * u], [x - 24 * u, y + 2 * u]], "#e9d9a8", 2.2 * u);
      p.stroke([[x - 16 * u, y - 16 * u], [x - 2 * u, y - 8 * u], [x + 10 * u, y - 14 * u]], 1.6 * u, "#c0392b"); p.stroke([[x + 12 * u, y - 18 * u], [x + 16 * u, y - 10 * u]], 1.8 * u, "#c0392b"); break;
    case "relogio": p.ell(x, y - 14 * u, 15 * u, 15 * u, "#f4f2ec", 2.6 * u); p.stroke([[x, y - 14 * u], [x, y - 24 * u]], 2 * u); p.stroke([[x, y - 14 * u], [x + 7 * u, y - 10 * u]], 2 * u); p.ell(x, y - 31 * u, 4 * u, 3 * u, "#d9a420", 1.4 * u); break;
    case "vela": p.poly(rrect(x - 5 * u, y - 26 * u, x + 5 * u, y + 4 * u, 1.5 * u), "#f4efe2", 2 * u); p.ell(x, y - 33 * u, 4 * u, 7 * u, "#ffcf4a", 0); p.ell(x, y - 31 * u, 2 * u, 4 * u, "#fff6c8", 0); break;
    case "maleta": p.poly(rrect(x - 22 * u, y - 18 * u, x + 22 * u, y + 8 * u, 3 * u), "#6b4a32", 2.4 * u); p.arc(x, y - 18 * u, 8 * u, 6 * u, 180, 360, 2.4 * u); p.stroke([[x - 22 * u, y - 6 * u], [x + 22 * u, y - 6 * u]], 1.6 * u); break;
    case "prato": p.ell(x, y - 6 * u, 22 * u, 7 * u, "#f4f2ec", 2.2 * u); p.ell(x, y - 9 * u, 11 * u, 5 * u, "#e0a24a", 1.4 * u); break;
    case "faca": p.stroke([[x, y + 6 * u], [x + 2 * u, y - 8 * u]], 4 * u, "#3a2a20"); p.poly([[x - 1 * u, y - 8 * u], [x + 5 * u, y - 8 * u], [x + 4 * u, y - 40 * u]], "#cfd6de", 1.6 * u); break;
    case "moeda": p.ell(x, y - 12 * u, 13 * u, 13 * u, "#f2c230", 2.4 * u); p.ell(x, y - 12 * u, 8 * u, 8 * u, null, 1.4 * u); break;
    case "frasco": p.poly([[x - 5 * u, y - 34 * u], [x + 5 * u, y - 34 * u], [x + 5 * u, y - 22 * u], [x + 14 * u, y + 2 * u], [x - 14 * u, y + 2 * u], [x - 5 * u, y - 22 * u]], "#9be38f", 2.4 * u); break;
    case "dinheiro": p.poly(rrect(x - 20 * u, y - 14 * u, x + 20 * u, y + 6 * u, 2 * u), "#7cc46a", 2.2 * u); p.ell(x, y - 4 * u, 6 * u, 6 * u, "#5aa04a", 1.4 * u); break;
    case "chave": p.stroke([[x - 4 * u, y + 6 * u], [x + 12 * u, y - 30 * u]], 4.5 * u, "#9aa3ad"); p.ell(x + 14 * u, y - 34 * u, 8 * u, 6 * u, null, 4 * u); break;
    case "lanterna": p.poly(rrect(x - 6 * u, y - 22 * u, x + 6 * u, y + 8 * u, 2 * u), "#3a3d48", 2.2 * u); p.poly([[x - 8 * u, y - 22 * u], [x + 8 * u, y - 22 * u], [x + 22 * u, y - 70 * u], [x - 22 * u, y - 70 * u]], "#fff3b066", 0); break;
    case "espada": p.stroke([[x, y + 12 * u], [x + 4 * u, y - 90 * u]], 5 * u, "#cfd6de"); p.stroke([[x - 12 * u, y - 4 * u], [x + 12 * u, y - 4 * u]], 4 * u, "#b08a4a"); break;
    case "microfone": p.stroke([[x, y + 6 * u], [x + 2 * u, y - 20 * u]], 4.5 * u, "#2b2d3a"); p.ell(x + 3 * u, y - 26 * u, 7 * u, 8 * u, "#9aa3ad", 2.2 * u); break;
    case "papel": p.poly([[x - 16 * u, y - 30 * u], [x + 14 * u, y - 32 * u], [x + 16 * u, y + 6 * u], [x - 14 * u, y + 8 * u]], "#f7f4ea", 2 * u); for (let i = 0; i < 3; i++) p.stroke([[x - 9 * u, y - 20 * u + i * 8 * u], [x + 9 * u, y - 21 * u + i * 8 * u]], 1.4 * u, "#9a9aa8"); break;
    case "comida": p.ell(x, y - 8 * u, 16 * u, 10 * u, "#e0a24a", 2.2 * u); p.ell(x - 4 * u, y - 12 * u, 5 * u, 3 * u, "#f3d27a", 0); break;
    case "bola": p.ell(x, y - 14 * u, 16 * u, 16 * u, "#f4f1ea", 2.4 * u); p.ell(x, y - 14 * u, 5 * u, 5 * u, INK, 0); break;
    case "haltere": p.stroke([[x - 22 * u, y - 6 * u], [x + 22 * u, y - 6 * u]], 4 * u, "#9aa3ad"); for (const s of [-1, 1]) p.poly(rrect(x + s * 26 * u - 6 * u, y - 20 * u, x + s * 26 * u + 6 * u, y + 8 * u, 2 * u), "#3a3d48", 2 * u); break;
    case "pincel": p.stroke([[x, y + 8 * u], [x + 6 * u, y - 30 * u]], 4 * u, "#c98a3a"); p.stroke([[x + 6 * u, y - 30 * u], [x + 8 * u, y - 42 * u]], 6 * u, "#3c7ad9"); break;
    case "violao": { g.save(); g.translate(x - 30 * u, y - 4 * u); g.rotate(-0.55);
      p.ell(0, 0, 26 * u, 22 * u, "#c9843c", 2.6 * u); p.ell(-16 * u, 0, 18 * u, 17 * u, "#c9843c", 2.6 * u); p.ell(-4 * u, 0, 6 * u, 6 * u, "#3a2414", 0);
      p.stroke([[-4 * u, 0], [-80 * u, 0]], 6 * u, "#6b4426"); p.poly(rrect(-92 * u, -6 * u, -78 * u, 6 * u, 2 * u), "#6b4426", 1.6 * u); g.restore(); break; }
    case "martelo": p.stroke([[x, y + 6 * u], [x + 4 * u, y - 34 * u]], 4.5 * u, "#8a5a34"); p.poly(rrect(x - 12 * u, y - 46 * u, x + 20 * u, y - 32 * u, 2 * u), "#6a6e76", 2 * u); break;
    case "colher": p.stroke([[x, y + 4 * u], [x - 2 * u, y + 40 * u]], 3.5 * u, "#9a6a3a"); break;
    case "trofeu": p.poly([[x - 16 * u, y - 46 * u], [x + 16 * u, y - 46 * u], [x + 10 * u, y - 22 * u], [x - 10 * u, y - 22 * u]], "#f2c230", 2.4 * u); p.stroke([[x, y - 22 * u], [x, y - 6 * u]], 4 * u, "#d9a420"); p.poly(rrect(x - 12 * u, y - 8 * u, x + 12 * u, y + 2 * u, 2 * u), "#7a5434", 2 * u); break;
    case "regador": p.poly(rrect(x - 4 * u, y - 18 * u, x + 22 * u, y + 4 * u, 4 * u), "#4f9a5a", 2.4 * u); p.stroke([[x + 22 * u, y - 6 * u], [x + 40 * u, y - 18 * u]], 3.5 * u, "#4f9a5a"); for (let i = 0; i < 4; i++) p.dot(x + 44 * u + i * 3 * u, y - 10 * u + i * 9 * u, 2.4 * u, "#7fc8ff"); break;
    case "vara": p.stroke([[x, y + 6 * u], [x + 60 * u, y - 90 * u]], 3 * u, "#7a5434"); p.stroke([[x + 60 * u, y - 90 * u], [x + 64 * u, y + 40 * u]], 1 * u, "#dddddd"); break;
    case "flor": p.stroke([[x, y + 4 * u], [x + 2 * u, y - 28 * u]], 2.5 * u, "#4f8a3a"); for (let i = 0; i < 5; i++) p.ell(x + 2 * u + Math.cos(i * 1.256) * 7 * u, y - 32 * u + Math.sin(i * 1.256) * 7 * u, 6 * u, 6 * u, "#ff6b8a", 1.4 * u); p.ell(x + 2 * u, y - 32 * u, 4 * u, 4 * u, "#ffd23a", 1.2 * u); break;
    case "controle": p.poly(rrect(x - 16 * u, y - 10 * u, x + 16 * u, y + 6 * u, 6 * u), "#2b2d3a", 2.2 * u); p.dot(x + 8 * u, y - 3 * u, 2.2 * u, "#e05a7a"); p.dot(x - 8 * u, y - 3 * u, 2.2 * u, "#7fc8ff"); break;
    case "caneta": p.stroke([[x, y + 2 * u], [x + 6 * u, y - 22 * u]], 3 * u, "#3c7ad9"); break;
    case "camera": p.poly(rrect(x - 18 * u, y - 18 * u, x + 18 * u, y + 6 * u, 3 * u), "#2b2d3a", 2.2 * u); p.ell(x, y - 6 * u, 8 * u, 8 * u, "#7fc8ff", 2 * u); break;
    case "raquete": p.stroke([[x, y + 6 * u], [x + 6 * u, y - 20 * u]], 3.5 * u, "#7a5434"); p.ell(x + 10 * u, y - 36 * u, 12 * u, 16 * u, "#f2efe6", 2.4 * u); break;
    default: break;
  }
};

/** front-facing Roman-era character. opts: expr, blink, look, facing, seed, L/R arm poses, tilt, headTilt, bob, nohelmet, light */
export const romanFront = (p, key, opts = {}) => {
  const O = typeof key === "string" ? OUTFITS[key] : key;
  const { expr = "neutral", blink = 0, look = 0, facing = 0, seed = 3, L = "hang", R = O.spear ? "spear" : "hang", tilt = 0, headTilt = 0,
    bob = 0, nohelmet = false, light = rad(-120), web = false, step = 0, sentado = false, ph = 0, boca = false } = opts;
  const lid = lidOf(blink), skin = O.skin ?? SKIN;
  const H = headBlob(seed, 118, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const torsoL = O.stout ? 1.12 : 1.08, legsL = 1.38, sole = 975;
  const torsoBot = sole - (sentado ? 0.62 : 1) * legsL * HH - bob * HH, chin = torsoBot - torsoL * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u, cx = 300;
  const legCol = O.pants ? mix(O.pants, INK, 0.3) : mix(O.tunic, INK, 0.62), armCol = mix(O.coat || O.tunic, INK, O.coat ? 0.25 : 0.5);
  const helmet = !!O.helmet && !nohelmet, old = O.helmet === "old";
  p.rot = null;
  // ---- cape behind everything ----
  if (O.cape) {
    const cp = [[cx - 0.48 * W, chin + 0.08 * HH], [cx + 0.48 * W, chin + 0.08 * HH], [cx + 0.62 * W, sole - 0.55 * HH], [cx + 0.2 * W, sole - 0.45 * HH], [cx - 0.2 * W, sole - 0.5 * HH], [cx - 0.62 * W, sole - 0.55 * HH]];
    p.gradFill(cp, O.cape, mul(O.cape, [0.6, 0.6, 0.7]), light); p.inkRing(cp, ow * 0.8, thick);
  }
  // ---- cabelo comprido: atrás do corpo, até os ombros ----
  if (O.hairLong && O.hair && !(!!O.helmet && !nohelmet)) {
    // gira junto com a cabeça (mesma rotação usada no desenho da cabeça), senão o cabelo se descola quando ela inclina
    const [hpx, hpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]), Ahl = tilt + headTilt;
    p.rot = Ahl ? [rad(Ahl), cx, chin, hpx - cx, hpy - chin] : null;
    const hl = blobPts(cx, hc + 0.2 * HH, { ...H, a: H.a * 1.1, b: H.b * 1.22, nBot: 3.4, seed: seed + 5 });
    p.shadedFill(hl, O.hair, mul(O.hair, [0.7, 0.7, 0.78]), light, H.a, 0.3); p.inkRing(hl, ow * 0.85, thick);
    p.rot = null;
  }
  // ---- legs ----
  const dress = !!O.dress;
  for (const side of [-1, 1]) {
    const up = Math.max(0, Math.sin(Math.PI * 2 * (step + (side > 0 ? 0.5 : 0)))) * 30 * (step ? 1 : 0);
    const hx = cx + side * 16 * u, fx = cx + side * (sentado ? 30 : 22) * u, fy = sole - 4 * u - up;
    if (sentado) p.stroke(curve([hx, hipY], [hx + side * 16 * u, hipY + 0.12 * HH], [fx, fy]), 5.8 * u, legCol);
    else p.stroke(curve([hx, hipY], [(hx + fx) / 2 + side * 2 * u, (hipY + fy) / 2], [fx, fy]), 5.8 * u, legCol);
    const sandal = O.shoes || (O.helmet ? LEATHER : "#5a3b2a");
    p.stroke([[fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u]], 7.5 * u + 3, INK);
    p.stroke([[fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u]], 7.5 * u, sandal);
    if (O.helmet) for (let k = 1; k <= 3; k++) p.stroke([[fx - 4 * u, fy - k * 0.07 * HH], [fx + 4 * u, fy - k * 0.07 * HH - 2 * u]], 2 * u, LEATHER);
  }
  // ---- upper body ----
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  const T = { a: (0.4 * W) / 1.06 * (O.stout ? 1.12 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: O.stout ? 0.17 : 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const S = (side) => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const arm = (side, pose) => {
    const s = S(side), X = (k) => tcx + side * (T.a * 1.1 + k * u);
    switch (pose) {
      case "spear": return { pts: [s, [X(6), s[1] + 0.42 * HH], [X(10), s[1] + 0.2 * HH]], front: false };
      case "point": return { pts: [s, [X(28), s[1] - 0.02 * HH], [X(62), s[1] - 0.1 * HH]], front: false, finger: true };
      case "up": return { pts: [s, [X(14), s[1] - 0.3 * HH], [X(22), s[1] - 0.75 * HH]], front: false };
      case "wave": return { pts: [s, [X(16), s[1] - 0.2 * HH], [X(30 + 10 * Math.sin(opts.wv || 0)), s[1] - 0.62 * HH]], front: false };
      case "hip": return { pts: [s, [X(22), s[1] + 0.3 * HH], [tcx + side * T.a * 0.95, torsoBot - 0.3 * HH]], front: false };
      case "belly": return { pts: [s, [X(8), s[1] + 0.45 * HH], [tcx + side * 0.25 * T.a, torsoBot - 0.35 * HH]], front: true };
      case "temple": return { pts: [s, [X(26), s[1] + 0.05 * HH], [cx + side * (H.a + 16 * u), hc - 0.1 * HH]], front: false, swirl: true };
      case "lift": return { pts: [s, [X(20), s[1] - 0.25 * HH], [X(4), s[1] - 0.82 * HH]], front: false };
      case "shield": return { pts: [s, [X(4), s[1] + 0.4 * HH], [tcx + side * 0.6 * T.a, torsoBot - 0.1 * HH]], front: true };
      case "cross": return { pts: [s, [X(2), s[1] + 0.38 * HH], [tcx - side * 0.45 * T.a, s[1] + 0.32 * HH]], front: true };
      case "reach": { const lf = (opts.lift || 0) * 0.62 * HH; return { pts: [s, [X(42), s[1] - 0.12 * HH - lf * 0.6], [X(82), s[1] - 0.5 * HH - lf]], front: false }; }
      case "cheek": return { pts: [s, [X(16), s[1] + 0.05 * HH], [cx + side * (H.a + 2 * u), hc + 0.25 * H.b]], front: false };
      case "thumb": return { pts: [s, [X(20), s[1] + 0.12 * HH], [X(44), s[1] - 0.12 * HH]], front: false, thumb: true };
      case "piano": { const k = Math.sin(Math.PI * 2 * (ph * 2 + (side > 0 ? 0.25 : 0))); return { pts: [s, [X(8), s[1] + 0.36 * HH], [tcx + side * 0.75 * T.a, s[1] + 0.44 * HH - k * 6 * u]], front: true }; }
      case "digitar": { const k = Math.sin(Math.PI * 2 * (ph * 3 + (side > 0 ? 0.5 : 0))); return { pts: [s, [X(6), s[1] + 0.38 * HH], [tcx + side * 0.5 * T.a, s[1] + 0.42 * HH - Math.max(0, k) * 5 * u]], front: true }; }
      case "violao": { const k = Math.sin(Math.PI * 2 * ph * 2); return side > 0 ? { pts: [s, [X(4), s[1] + 0.3 * HH], [tcx + 0.1 * T.a + k * 6 * u, torsoBot - 0.32 * HH + k * 8 * u]], front: true } : { pts: [s, [X(14), s[1] + 0.2 * HH], [tcx - 1.3 * T.a, s[1] + 0.15 * HH]], front: true }; }
      case "martelo": { const k = 0.5 + 0.5 * Math.sin(Math.PI * 2 * ph * 1.5); return { pts: [s, [X(18), s[1] + 0.1 * HH - k * 0.25 * HH], [X(14 + 10 * k), s[1] - 0.15 * HH - k * 0.45 * HH + (1 - k) * 0.5 * HH]], front: false }; }
      case "mexer": { const a = Math.PI * 2 * ph * 1.5; return { pts: [s, [X(8), s[1] + 0.36 * HH], [tcx + side * 0.6 * T.a + Math.cos(a) * 8 * u, s[1] + 0.46 * HH + Math.sin(a) * 4 * u]], front: true }; }
      case "pintar": { const a = Math.sin(Math.PI * 2 * ph); return { pts: [s, [X(22), s[1] - 0.05 * HH], [X(40 + 8 * a), s[1] - 0.2 * HH + a * 0.15 * HH]], front: false }; }
      case "escrever": { const k = Math.sin(Math.PI * 2 * ph * 3); return { pts: [s, [X(6), s[1] + 0.38 * HH], [tcx + side * 0.3 * T.a + k * 6 * u, s[1] + 0.46 * HH]], front: true }; }
      case "comer": { const k = 0.5 + 0.5 * Math.sin(Math.PI * 2 * ph * 1.2); return { pts: [s, [X(12), s[1] + 0.32 * HH - k * 0.1 * HH], [cx + side * (0.2 * H.a + (1 - k) * 30 * u), hc + 0.75 * H.b + (1 - k) * 0.4 * HH]], front: true }; }
      case "telefone": return { pts: [s, [X(16), s[1] + 0.1 * HH], [cx + side * (H.a + 4 * u), hc + 0.1 * H.b]], front: false };
      case "peso": { const k = 0.5 + 0.5 * Math.sin(Math.PI * 2 * ph * 1.2); return { pts: [s, [X(16), s[1] + 0.1 * HH - k * 0.2 * HH], [X(12), s[1] + 0.45 * HH - k * 0.95 * HH]], front: false }; }
      case "volante": { const k = Math.sin(Math.PI * 2 * ph * 0.5) * 4; return { pts: [s, [X(6), s[1] + 0.3 * HH], [tcx + side * 0.45 * T.a, s[1] + 0.32 * HH + side * k * u]], front: true }; }
      case "olhar": return { pts: [s, [X(12), s[1] + 0.05 * HH], [cx + side * 0.1 * H.a, hc - 0.45 * H.b]], front: true };
      case "ensinar": { const a = Math.sin(Math.PI * 2 * ph * 0.8); return { pts: [s, [X(26), s[1] - 0.04 * HH], [X(58), s[1] - 0.3 * HH + a * 0.1 * HH]], front: false, finger: true }; }
      case "regar": return { pts: [s, [X(20), s[1] + 0.2 * HH], [X(40), s[1] + 0.28 * HH]], front: false };
      case "hold": return { pts: [s, [X(10), s[1] + 0.42 * HH], [tcx + side * 0.55 * T.a, s[1] + 0.3 * HH]], front: true };
      case "show": return { pts: [s, [X(24), s[1] - 0.1 * HH], [X(30), s[1] - 0.5 * HH]], front: false };
      case "face": return { pts: [s, [X(10), s[1] + 0.2 * HH], [cx + side * 0.35 * H.a, hc + 0.2 * H.b]], front: true };
      case "chin": return { pts: [s, [X(12), s[1] + 0.3 * HH], [cx + side * 0.1 * H.a, hc + 0.95 * H.b]], front: true };
      case "run": { const k = Math.sin(Math.PI * 2 * (step + (side > 0 ? 0 : 0.5))); return { pts: [s, [X(10 + 12 * k), s[1] + 0.3 * HH], [X(16 + 26 * k), s[1] + 0.12 * HH]], front: k < 0 }; }
      default: return { pts: [s, [X(4), s[1] + 0.48 * HH], [X(3), chin + 1.04 * HH]], front: false };
    }
  };
  const arms = [arm(-1, L), arm(1, R)];
  const drawArm = (a) => {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
    const [hx, hy] = a.pts[2];
    p.dot(hx, hy, 5.5 * u);
    if (a.finger) { const dx = a.pts[2][0] - a.pts[1][0], dy = a.pts[2][1] - a.pts[1][1], l = Math.hypot(dx, dy); p.stroke([[hx, hy], [hx + dx / l * 14 * u, hy + dy / l * 14 * u]], 2.6 * u); }
    if (a.thumb) p.stroke([[hx, hy], [hx + Math.sign(hx - cx) * 6 * u, hy - 12 * u]], 2.6 * u);
  };
  // spear behind
  if (O.spear && R === "spear") {
    const [hx, hy] = arms[1].pts[2], s0 = [hx + 2 * u, sole - 2 * u], s1 = [hx - 3 * u, 70];
    p.band([s0, s1], old ? "#6d5236" : "#8a5a34", 4.2 * u, 1.4 * u, "round");
    const tip = [[s1[0] - 7 * u, s1[1] + 6 * u], [s1[0], s1[1] - 34 * u], [s1[0] + 7 * u, s1[1] + 6 * u], [s1[0], s1[1] + 14 * u]];
    p.poly(tip, old ? "#8b7c6a" : "#c9cfd6", 2 * u);
    if (web) cobweb(p, s1[0] - 2 * u, s1[1] + 60 * u, 70 * u, u);
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso
  if (dress) {
    const D = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(cx, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, O.dress, mul(O.dress, SH_CLOTH), light); p.inkRing(dp, ow, thick);
  }
  // skirt / pteruges below the torso
  if (!dress && !O.pants) {
    const sk = [[tcx - 0.92 * T.a, torsoBot - 0.2 * HH], [tcx + 0.92 * T.a, torsoBot - 0.2 * HH], [tcx + 1.0 * T.a, torsoBot + 0.3 * HH], [tcx - 1.0 * T.a, torsoBot + 0.3 * HH]];
    p.gradFill(sk, O.tunic, mul(O.tunic, SH_CLOTH), light); p.poly(sk, null, ow * 0.8);
    if (O.armor) for (let i = -3; i <= 3; i++) { const x = tcx + i * 0.27 * T.a, st = [[x - 9 * u, torsoBot - 0.05 * HH], [x + 9 * u, torsoBot - 0.05 * HH], [x + 9 * u, torsoBot + 0.22 * HH], [x - 9 * u, torsoBot + 0.22 * HH]]; p.poly(st, old ? "#5e4632" : LEATHER, 1.6 * u); }
  }
  p.gradFill(tp, O.tunic, mul(O.tunic, SH_CLOTH), light);
  p.clip(tp, () => {
    if (O.armor) {
      const top = chin - 0.1 * HH, bot = torsoBot - 0.25 * HH, n = 5;
      for (let i = 0; i < n; i++) {
        const y0 = top + (bot - top) * i / n, y1 = top + (bot - top) * (i + 1) / n;
        const c = old ? (i % 2 ? "#8d8679" : "#9a9384") : (i % 2 ? "#a7b0ba" : "#bcc4cc");
        p.poly([[tcx - 1.5 * T.a, y0], [tcx + 1.5 * T.a, y0 + 3 * u], [tcx + 1.5 * T.a, y1 + 3 * u], [tcx - 1.5 * T.a, y1]], c, 1.8 * u);
      }
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.2 * HH], [tcx + 1.4 * T.a, torsoBot - 0.2 * HH]], LEATHER, 0.08 * HH, 1.5 * u);
      for (let i = -2; i <= 2; i++) p.dot(tcx + i * 0.3 * T.a, torsoBot - 0.2 * HH, 2.4 * u, BRASS);
      if (old) for (let i = 0; i < 5; i++) p.ell(tcx + Math.sin(i * 1.7) * 0.7 * T.a, top + (bot - top) * ((i * 0.31) % 1), 6 * u, 3 * u, "#8a4b22", 0);
    } else if (O.pants || O.coat) { // roupa moderna
      if (O.pants && !O.coat) p.band([[tcx - 1.4 * T.a, torsoBot - 0.1 * HH], [tcx + 1.4 * T.a, torsoBot - 0.1 * HH]], O.belt || mix(O.pants, INK, 0.45), 0.05 * HH, 1.2 * u);
      if (O.stripes) for (let i = 0; i < 4; i++) p.band([[tcx - 1.4 * T.a, chin + (0.2 + i * 0.22) * HH], [tcx + 1.4 * T.a, chin + (0.2 + i * 0.22) * HH]], O.stripes, 0.07 * HH, 0);
      if (O.logo) p.ell(tcx + 0.3 * T.a, chin + 0.35 * HH, 9 * u, 9 * u, O.logo, 1.4 * u);
      if (O.tie) {
        const ty = chin + 0.04 * HH;
        p.poly([[tcx - 6 * u, ty], [tcx + 6 * u, ty], [tcx + 3 * u, ty + 9 * u], [tcx - 3 * u, ty + 9 * u]], O.tie, 1.2 * u);
        p.poly([[tcx - 4 * u, ty + 9 * u], [tcx + 4 * u, ty + 9 * u], [tcx + 7 * u, ty + 0.62 * HH], [tcx, ty + 0.7 * HH], [tcx - 7 * u, ty + 0.62 * HH]], O.tie, 1.4 * u);
      }
      if (O.coat) for (const s of [-1, 1]) {
        const x0 = tcx + s * (O.tie ? 0.22 : 0.16) * T.a;
        const pn = [[x0, chin - 0.05 * HH], [tcx + s * 1.6 * T.a, chin - 0.05 * HH], [tcx + s * 1.6 * T.a, torsoBot + 0.1 * HH], [x0 + s * 0.04 * T.a, torsoBot + 0.1 * HH]];
        p.gradFill(pn, O.coat, mul(O.coat, SH_CLOTH), light); p.stroke([[x0, chin], [x0 + s * 0.04 * T.a, torsoBot]], 2.2 * u);
        p.stroke([[x0, chin], [x0 + s * 0.28 * T.a, chin + 0.3 * HH]], 1.8 * u);
      }
      if (!O.tie) p.stroke([[tcx - 0.2 * T.a, chin + 0.02 * HH], [tcx, chin + 0.16 * HH], [tcx + 0.2 * T.a, chin + 0.02 * HH]], 2 * u);
      if (O.apron) p.poly([[tcx - 0.6 * T.a, chin + 0.12 * HH], [tcx + 0.6 * T.a, chin + 0.12 * HH], [tcx + 0.7 * T.a, torsoBot + 0.25 * HH], [tcx - 0.7 * T.a, torsoBot + 0.25 * HH]], O.apron, 1.6 * u);
    } else {
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.24 * HH], [tcx + 1.4 * T.a, torsoBot - 0.24 * HH]], O.apron ? "#5a3b2a" : "#e2c27a", 0.05 * HH, 1.2 * u);
      if (O.toga) p.band([[tcx - 1.0 * T.a, chin - 0.1 * HH], [tcx + 1.1 * T.a, torsoBot - 0.1 * HH]], O.toga, 0.16 * HH, 1.6 * u);
      if (O.apron) p.poly([[tcx - 0.55 * T.a, torsoBot - 0.2 * HH], [tcx + 0.55 * T.a, torsoBot - 0.2 * HH], [tcx + 0.6 * T.a, torsoBot + 0.2 * HH], [tcx - 0.6 * T.a, torsoBot + 0.2 * HH]], O.apron, 1.6 * u);
      p.stroke([[tcx - 0.2 * T.a, chin + 0.02 * HH], [tcx, chin + 0.16 * HH], [tcx + 0.2 * T.a, chin + 0.02 * HH]], 2 * u);
    }
  });
  p.inkRing(tp, ow, thick);
  if (O.armor) for (const s of [-1, 1]) { // shoulder plates
    const sp = ellPts(tcx + s * 0.72 * T.a, chin + 0.1 * HH, 0.42 * T.a, 0.13 * HH, 180, 360, s * 8, 20);
    p.poly(sp, old ? "#9a9384" : "#c5ccd3", 1.8 * u);
  }
  if (O.moss) {/* reserved */}
  for (const a of arms) if (a.front) drawArm(a);
  const prop = opts.prop ?? O.prop;
  // objeto na mão: se a mão está na altura do rosto (beber, mostrar, telefone), ele é desenhado depois da cabeça, na frente dela
  const desenharProp = () => { const [hx, hy] = arms[1].pts[2]; objetoMao(p, prop, hx, hy, u, light, thick, opts.propText || O.propText); p.dot(hx, hy, 5.5 * u); };
  const propNaFrente = prop && arms[1].pts[2][1] < chin + 0.25 * HH;
  if (prop && !propNaFrente) desenharProp();
  // shield in front, held by the left hand
  if (O.shield && L === "shield") {
    const sx = tcx - 0.55 * T.a, sy = torsoBot + 0.05 * HH, sw = 0.36 * W, sh = 0.78 * HH;
    const sp = rrect(sx - sw, sy - sh, sx + sw, sy + sh, 8 * u);
    p.gradFill(sp, "#c0302c", "#7d1d22", light);
    p.clip(sp, () => {
      p.band([[sx - sw, sy], [sx + sw, sy]], BRASS, 6 * u, 1.2 * u);
      p.band([[sx, sy - sh], [sx, sy + sh]], BRASS, 6 * u, 1.2 * u);
      for (const s of [-1, 1]) { p.stroke([[sx + s * 12 * u, sy - 14 * u], [sx + s * 34 * u, sy - 46 * u], [sx + s * 22 * u, sy - 44 * u], [sx + s * 46 * u, sy - 74 * u]], 3.5 * u, BRASS); p.stroke([[sx + s * 12 * u, sy + 14 * u], [sx + s * 34 * u, sy + 46 * u], [sx + s * 22 * u, sy + 44 * u], [sx + s * 46 * u, sy + 74 * u]], 3.5 * u, BRASS); }
      p.stroke(ellPts(sx - sw * 0.5, sy - sh * 0.7, sw * 0.3, sh * 0.1, 200, 320, 0, 10), 3 * u, "#ffffff44");
    });
    p.ell(sx, sy, 13 * u, 13 * u, "#e6c068", 2.2 * u);
    p.inkRing(sp, ow, thick);
  }
  // ---- head ----
  const [cpx, cpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]);
  const Ah = tilt + headTilt;
  p.rot = Ah ? [rad(Ah), cx, chin, cpx - cx, cpy - chin] : null;
  if (helmet) galea(p, H, cx, hc, light, thick, ow, old, u);
  const hp = blobPts(cx, hc, H);
  if (O.hair && !helmet) { const hb = blobPts(cx, hc - 0.03 * HH, { ...H, a: H.a * 1.04, b: H.b * 1.05 }); p.poly(hb, O.hair, 0); }
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (helmet) {
    const bandY = hc - H.b * 0.42, bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
    p.shadedFill(bp, old ? "#8f8a7e" : STEEL, mul(old ? "#8f8a7e" : STEEL, [0.62, 0.64, 0.72]), light, H.a, 0.4);
    p.clip(bp, () => { p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 5 * u, "#ffffff66");
      if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
    p.poly(bp, null, ow * 0.9);
    p.band([[cx - H.a * 1.05, bandY], [cx + H.a * 1.05, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
    p.poly(rrect(cx - 4 * u, bandY - 0.55 * H.b, cx + 4 * u, bandY - 3 * u, 2 * u), old ? "#a88a4a" : BRASS, 1.5 * u);
    cheeks(p, H, cx, hc, light, ow, old, u);
  } else if (O.cap) hatOn(p, { hat: "cap", cap: O.cap, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.hat === "cartola") hatOn(p, { hat: "tophat", jacket: O.coat || O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.hair) hatOn(p, { hat: "hair", hair: O.hair, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  if (O.hat && O.hat !== "cartola") chapeu(p, O, H, cx, hc, light, thick, ow, u);
  if (O.idoso && !O.hair && !helmet) for (const s of [-1, 1]) p.ell(cx + s * 0.9 * H.a, hc - 0.1 * H.b, 0.22 * H.a, 0.3 * H.b, "#eeeae2", 3 * u);
  if (O.helmet && nohelmet) { // bald old head with white side tufts
    for (const s of [-1, 1]) p.ell(cx + s * 0.9 * H.a, hc - 0.1 * H.b, 0.22 * H.a, 0.3 * H.b, "#f4f1ea", 3 * u);
  }
  if (O.beard) {
    const bd = blobPts(cx + 6 * u * facing, hc + 0.85 * H.b, { a: 0.62 * H.a, b: 0.75 * H.b, nTop: 2.4, nBot: 1.6, egg: -0.35, asym: 0, rot: 0, noise: 0.02, seed: seed + 4 });
    p.shadedFill(bd, O.beard, mul(O.beard, [0.86, 0.86, 0.92]), light, 0.6 * H.a, 0.3);
    p.clip(bd, () => { for (let i = -3; i <= 3; i++) p.stroke([[cx + i * 9 * u, hc + 0.45 * H.b], [cx + i * 7 * u, hc + 1.35 * H.b]], 1.2 * u, "#c9c4bb"); });
    p.inkRing(bd, ow * 0.8, thick);
  }
  let exprF = expr;
  if (boca && FACE[expr]) { exprF = expr + "_" + boca; if (!FACE[exprF]) FACE[exprF] = { ...FACE[expr], mouth: boca }; }
  faceFront(p, cx, hc, W, exprF, facing, look, lid, helmet, skin, O.beard ? O.beard : O.moustache, !!O.stout);
  if (O.brows) for (const s of [-1, 1]) p.ell(cx + 7 * u * facing + s * 14 * u, hc - 20 * u, 11 * u, 5 * u, O.brows, 2 * u);
  if (O.glasses) { // óculos redondos sobre os olhos (olhos em fx ± 13u, hc)
    const gx = cx + 7 * u * facing;
    for (const s of [-1, 1]) { p.ell(gx + s * 13 * u, hc, 10.5 * u, 9.5 * u, "#ffffff33", 2.8 * u); }
    p.stroke([[gx - 2.5 * u, hc - 1 * u], [gx + 2.5 * u, hc - 1 * u]], 2.4 * u);
  }
  if (opts.tears) for (const s of [-1, 1]) { // lágrimas escorrendo
    const k = (opts.tears + (s > 0 ? 0.5 : 0)) % 1;
    p.ell(cx + 7 * u * facing + s * 14 * u, hc + 8 * u + k * 40 * u, 3.5 * u, 5.5 * u, "#9fd4ff", 1.6 * u);
  }
  if (O.beard) { // re-draw the mouth over the beard for open mouths
    if (expr === "shock" || expr === "snore") p.ell(cx + 8 * u * facing, hc + 22 * u, 6 * u, 7 * u, "#5a1e28", 2 * u);
  }
  p.rot = null;
  if (propNaFrente) desenharProp();
  if (arms.some((a) => a.swirl)) { // cuckoo swirl next to the temple
    const a = arms.find((x) => x.swirl), [hx, hy] = a.pts[2], ph = opts.swirl || 0, pts = [];
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 4 + ph, r = (4 + i * 0.7) * u; pts.push([hx + Math.cos(t) * r, hy - 40 * u + Math.sin(t) * r]); }
    p.stroke(pts, 3 * u, "#ffffff"); p.stroke(pts, 1.4 * u, INK);
  }
};

/** loose helmet prop card (lifted off the old soldier) */
export const helmetCard = (p) => {
  const H = headBlob(3, 118, 0), u = 2 * H.a / 100, hc = 560, light = rad(-120), thick = thickAngle(light), ow = 5 * u;
  galea(p, H, 300, hc, light, thick, ow, true, u);
  const bandY = hc - H.b * 0.42, bp = ellPts(300, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  // dark inside visible from below
  p.ell(300, bandY, H.a * 1.05, 0.12 * H.b, "#2a221e", 0);
  p.shadedFill(bp, "#8f8a7e", mul("#8f8a7e", [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => { for (let i = 0; i < 9; i++) p.ell(300 + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
  p.poly(bp, null, ow * 0.9);
  p.band([[300 - H.a * 1.05, bandY], [300 + H.a * 1.05, bandY]], "#a88a4a", 7 * u, 1.8 * u, "round");
  cheeks(p, H, 300, hc, light, ow, true, u);
};

/** ZZZ for the sleeping guard */
export const fxZ = (p, t) => {
  const g = p.g; g.save(); g.font = "900 120px Arial Black, Arial"; g.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1, x = 220 + i * 70 + Math.sin(k * 6) * 20, y = 700 - k * 500, s = 0.5 + k * 0.7;
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - k) * 2.5);
    g.lineWidth = 16; g.strokeStyle = INK; g.strokeText("Z", 0, 0); g.fillStyle = "#ffffff"; g.fillText("Z", 0, 0); g.restore();
  }
  g.restore();
};
/** falling leaf */
export const fxLeaf = (p, col) => { p.poly([[300, 380], [420, 470], [300, 620], [180, 470]], col, 14); p.stroke([[300, 400], [300, 600]], 8); };
/** dust cloud puff (k 0..1 growth) */
export const fxDust = (p, k, col = "#e8dcc4") => {
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 1 - k * k);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = 90 + 150 * k; p.ell(300 + Math.cos(a) * r, 520 + Math.sin(a) * r * 0.6, 120 + 60 * k, 100 + 50 * k, col, 12); }
  p.ell(300, 520, 170 + 110 * k, 140 + 80 * k, col, 0);
  g.restore();
};
export const fxDrip = (p) => p.ell(300, 500, 40, 64, "#9fd4ff", 10);
export const fxWood = (p, seed) => { p.poly([[200, 420], [400, 400], [420, 560], [230, 600]], "#5b3d22", 14); p.stroke([[240, 450], [380, 440]], 6, "#3a2614"); p.ell(330, 520, 26, 18, "#4d7a32", 0); };

export const headCenter = (seed = 3) => { const H = headBlob(seed, 118, 0), HH = 2 * H.b; return 975 - 1.38 * HH - 1.08 * HH - H.b; };
