/**
 * Integração com o catálogo CC0 do Mint (mint.gg/free-3d-models).
 * O catálogo completo (6MB) é cacheado em memória por 24h; a busca é por
 * nome/descrição/categoria com pontuação simples. Download direto do GLB.
 */
import fs from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { getSecretEnv } from "./env";

interface MintModel {
  slug: string;
  name: string;
  url: string;
  downloadUrl: string;
  description: string;
  category: string;
  style: string;
  glbBytes: number;
  triangles?: number;
  materials?: number;
  textures?: number;
  dimensions?: { w: number; h: number; d: number };
}

let catalogoCache: { data: MintModel[]; fetchedAt: number } | null = null;
const CACHE_MS = 24 * 60 * 60 * 1000;

async function carregarCatalogo(): Promise<MintModel[]> {
  if (catalogoCache && Date.now() - catalogoCache.fetchedAt < CACHE_MS) {
    return catalogoCache.data;
  }
  const res = await fetch("https://mint.gg/free-3d-models/catalog.json");
  if (!res.ok) throw new Error(`Catálogo Mint HTTP ${res.status}`);
  const json = (await res.json()) as { models?: MintModel[] } | MintModel[];
  const data = Array.isArray(json) ? json : json.models || [];
  catalogoCache = { data, fetchedAt: Date.now() };
  return data;
}

const STOP = new Set(["de", "da", "do", "com", "a", "o", "que", "e", "para", "em", "um", "uma", "the", "of", "and"]);
function tokens(q: string): string[] {
  return q
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/\W+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

/** Busca os modelos mais relevantes para a consulta em pt/en. */
export async function buscarModeloMint(consulta: string, limite = 5): Promise<MintModel[]> {
  const catalogo = await carregarCatalogo();
  const termos = tokens(consulta);
  if (!termos.length) return [];

  const pontuados = catalogo
    .map((m) => {
      const alvo = `${m.name} ${m.description} ${m.category}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      let nota = 0;
      for (const t of termos) {
        if (m.name.toLowerCase().includes(t)) nota += 6;
        else if (alvo.includes(t)) nota += 2;
      }
      // prefere low-poly (mais leve para render em CPU)
      if (m.style === "low-poly") nota += 1;
      if (m.glbBytes && m.glbBytes < 3_000_000) nota += 1;
      return { m, nota };
    })
    .filter((x) => x.nota >= 6)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, limite);

  return pontuados.map((x) => x.m);
}

/** Baixa o GLB de um modelo e devolve o buffer. */
export async function baixarGlb(modelo: MintModel): Promise<Buffer> {
  const res = await fetch(modelo.downloadUrl, { redirect: "follow" });
  if (!res.ok) throw new Error(`Download do GLB falhou (HTTP ${res.status}).`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error("GLB vazio.");
  return buf;
}

/** Sobe o GLB para o bucket studio-media do projeto. */
export async function subirGlb(slug: string, fileName: string, glb: Buffer): Promise<string | null> {
  const url = getSecretEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = getSecretEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null; // modo local: grava no disco
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await sb.storage.from("studio-media").upload(`${slug}/props/${fileName}`, glb, {
    contentType: "model/gltf-binary",
    upsert: true,
  });
  if (error) throw new Error(`Upload GLB: ${error.message}`);
  return `${url}/storage/v1/object/studio-media/${slug}/props/${fileName}`;
}

/** Modo local: grava o GLB em .data/projects/<slug>/props/ */
export async function gravarGlbLocal(slug: string, fileName: string, glb: Buffer): Promise<string> {
  const dir = path.join(process.cwd(), ".data", "projects", slug, "props");
  await fs.mkdir(dir, { recursive: true });
  const dest = path.join(dir, fileName);
  await fs.writeFile(dest, glb);
  return `/api/projects/${slug}/props/${fileName}`;
}

export type { MintModel };
