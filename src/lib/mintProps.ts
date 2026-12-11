/**
 * Integração com o catálogo CC0 do Mint (mint.gg/free-3d-models).
 *
 * O acervo tem ~9 mil modelos, quase todos PBR (~2 MB, ~19k triângulos), com
 * 7,5 mil no estilo "realistic". Buscamos por nome/categoria e priorizamos o
 * realismo: é o que troca o carro de brinquedo por um carro de verdade.
 *
 * O catálogo completo (6 MB) fica em memória por 24 h; o download do GLB é
 * direto do CDN do Mint.
 */
import fs from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { getSecretEnv } from "./env";
import { isServerStorage, uploadServerFile } from "./storage";

export interface MintModel {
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

export type EstiloModelo = "realistic" | "stylized" | "low-poly";

export interface BuscaOpcoes {
  /** Restringe a uma categoria do Mint (ex.: "Cars and road vehicles"). */
  categoria?: string;
  /** Estilo preferido; "realistic" por padrão. */
  estilo?: EstiloModelo;
  limite?: number;
  /** Tamanho máximo do GLB em KB (protege o render em CPU). */
  maxKb?: number;
  /** Regex de nomes a evitar (ex.: "figurine|toy"). */
  evitar?: string;
}

let catalogoCache: { data: MintModel[]; fetchedAt: number } | null = null;
const CACHE_MS = 24 * 60 * 60 * 1000;

async function carregarCatalogo(): Promise<MintModel[]> {
  if (catalogoCache && Date.now() - catalogoCache.fetchedAt < CACHE_MS) {
    return catalogoCache.data;
  }
  const res = await fetch("https://mint.gg/free-3d-models/catalog.json", {
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Catálogo Mint HTTP ${res.status}`);
  const json = (await res.json()) as { models?: MintModel[] } | MintModel[];
  const data = Array.isArray(json) ? json : json.models || [];
  catalogoCache = { data, fetchedAt: Date.now() };
  return data;
}

const STOP = new Set([
  "de", "da", "do", "com", "a", "o", "que", "e", "para", "em", "um", "uma",
  "the", "of", "and", "in", "on", "with", "sem", "por",
]);

function tokens(q: string): string[] {
  return q
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\W+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/**
 * Busca os modelos mais relevantes para a consulta em pt/en.
 * O substantivo principal da consulta precisa aparecer no nome do modelo —
 * isso evita "double bed" casar com "double-deck airliner".
 */
export async function buscarModeloMint(consulta: string, limiteOuOpcoes: number | BuscaOpcoes = 5): Promise<MintModel[]> {
  const opcoes: BuscaOpcoes =
    typeof limiteOuOpcoes === "number" ? { limite: limiteOuOpcoes } : limiteOuOpcoes;
  const limite = Math.max(1, opcoes.limite ?? 5);
  const maxKb = opcoes.maxKb ?? 8_000;
  const estilo = opcoes.estilo ?? "realistic";
  const evitar = opcoes.evitar ? new RegExp(opcoes.evitar, "i") : null;

  const catalogo = await carregarCatalogo();
  const termos = tokens(consulta);
  if (!termos.length) return [];
  const cabeca = termos[termos.length - 1];

  const pontuados = catalogo
    .map((m) => {
      const nome = m.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const cat = m.category.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const desc = (m.description || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

      // o substantivo principal tem que estar no nome: "car" acha "sedan car"
      if (!nome.includes(cabeca)) return { m, nota: -999 };

      let nota = 0;
      for (const t of termos) {
        if (nome.includes(t)) nota += 10;
        else if (cat.includes(t)) nota += 3;
        else if (desc.includes(t)) nota += 1;
      }
      if (opcoes.categoria && m.category === opcoes.categoria) nota += 8;
      if (estilo === "realistic") nota += m.style === "realistic" ? 5 : m.style === "stylized" ? 0 : -4;
      else if (estilo === "stylized") nota += m.style === "stylized" ? 5 : m.style === "realistic" ? 0 : -1;
      else nota += m.style === "low-poly" ? 5 : 0;

      if (/figurine|toy|model kit|miniature|anatomy|skeleton|statue|bust|cutaway|diorama/i.test(nome)) nota -= 12;
      if (evitar && evitar.test(nome)) nota -= 30;
      if (m.glbBytes > maxKb * 1024) nota -= 20;
      // triângulos demais pesam no render em CPU
      if (m.triangles && m.triangles > 120_000) nota -= 8;
      return { m, nota };
    })
    .filter((x) => x.nota >= 12)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, limite);

  return pontuados.map((x) => x.m);
}

/** Baixa o GLB de um modelo e valida o arquivo antes de usar. */
export async function baixarGlb(modelo: MintModel): Promise<Buffer> {
  const res = await fetch(modelo.downloadUrl, {
    redirect: "follow",
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`Download do GLB falhou (HTTP ${res.status}).`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 12 || buf.toString("ascii", 0, 4) !== "glTF") {
    throw new Error("O arquivo baixado não é um GLB válido.");
  }
  if (buf.length > 15_000_000) throw new Error("GLB grande demais para o render.");
  return buf;
}

/** Sobe o GLB para o bucket studio-media e devolve uma URL estável do nosso proxy. */
export async function subirGlb(slug: string, fileName: string, glb: Buffer): Promise<string | null> {
  if (isServerStorage()) {
    return uploadServerFile(slug, `props/${fileName}`, glb, "model/gltf-binary");
  }
  const url = getSecretEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = getSecretEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null; // modo local: grava no disco
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await sb.storage.from("studio-media").upload(`${slug}/props/${fileName}`, glb, {
    contentType: "model/gltf-binary",
    upsert: true,
  });
  if (error) throw new Error(`Upload GLB: ${error.message}`);
  // O bucket é privado: servimos o GLB pelo nosso próprio proxy, que assina
  // o acesso no servidor. Assim a URL do storyboard nunca expira.
  return `/api/projects/${encodeURIComponent(slug)}/props/${encodeURIComponent(fileName)}`;
}

/** Modo local: grava o GLB em .data/projects/<slug>/props/ */
export async function gravarGlbLocal(slug: string, fileName: string, glb: Buffer): Promise<string> {
  const dir = path.join(process.cwd(), ".data", "projects", slug, "props");
  await fs.mkdir(dir, { recursive: true });
  const dest = path.join(dir, fileName);
  await fs.writeFile(dest, glb);
  return `/api/projects/${slug}/props/${fileName}`;
}
