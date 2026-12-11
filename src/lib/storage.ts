import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ProjectData } from "./vocabulary";

const DATA_ROOT = path.join(process.cwd(), ".data", "projects");
const BUCKET = "studio-media";

const mediaServer = () => (process.env.MEDIA_SERVER_URL || "").replace(/\/+$/, "");
const mediaSecret = () => process.env.MEDIA_SECRET || "";

export function getStorageMode(): "supabase" | "server" | "local" {
  if (mediaServer() && mediaSecret()) return "server";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? "supabase" : "local";
}

function tokenFor(relPath: string): string {
  const exp = Date.now() + 15 * 60 * 1000;
  const sig = crypto
    .createHmac("sha256", mediaSecret())
    .update(`${relPath}/${exp}`)
    .digest("base64url");
  return `${exp}.${sig}`;
}

/** Sobe um arquivo direto para o disco do servidor (vídeo, voz, GLB...). */
export async function uploadServerFile(
  slug: string,
  relPath: string,
  data: Buffer,
  contentType: string
): Promise<string> {
  const base = mediaServer();
  if (!base) throw new Error("MEDIA_SERVER_URL não configurado.");
  const safe = sanitizeSlug(slug);
  const full = `${safe}/${relPath.replace(/^\/+/, "")}`;
  const res = await fetch(`${base}/media/${full}`, {
    method: "PUT",
    headers: { "Content-Type": contentType, "X-Media-Token": tokenFor(full) },
    body: new Uint8Array(data),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Upload no servidor falhou (${res.status}): ${txt.slice(0, 160)}`);
  }
  return `${base}/media/${full}`;
}

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Em produção o disco é somente leitura: falha cedo e com mensagem clara. */
function assertPersistentStorage(): void {
  if (process.env.VERCEL && !getSupabaseAdmin() && !isServerStorage()) {
    throw new Error(
      "Storage não configurado: defina MEDIA_SERVER_URL/MEDIA_SECRET ou as chaves do Supabase."
    );
  }
}

// Serializa alterações do mesmo projeto no modo local (um processo Node).
const projectLocks = new Map<string, Promise<void>>();

async function withProjectLock<T>(slug: string, fn: () => Promise<T>): Promise<T> {
  const prev = projectLocks.get(slug) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const current = prev.then(() => gate);
  projectLocks.set(slug, current);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (projectLocks.get(slug) === current) projectLocks.delete(slug);
  }
}

export function sanitizeSlug(raw: string): string {
  const clean = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || "projeto-3d";
}

export async function generateUniqueSlug(title: string): Promise<string> {
  const base = sanitizeSlug(title);
  const existing = await listProjects();
  const used = new Set(existing.map((p) => p.slug));
  if (!used.has(base)) return base;
  let k = 2;
  while (used.has(`${base}-${k}`)) k++;
  return `${base}-${k}`;
}

async function ensureLocalDir(slug: string): Promise<string> {
  const safe = sanitizeSlug(slug);
  const dir = path.join(DATA_ROOT, safe);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function listProjects(): Promise<ProjectData[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("projects")
      .select("*")
      .order("updated_at", { ascending: false });
    if (!error && data) {
      return data.map((row) => ({
        slug: row.slug,
        titulo: row.titulo || row.slug,
        pedido: row.pedido || "",
        formato: row.estado?.formato,
        cenarioCustom: row.estado?.cenarioCustom,
        roteiro: row.roteiro ?? null,
        storyboard: row.storyboard ?? null,
        tempos: row.tempos ?? null,
        estado: row.estado ?? {},
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
  }

  try {
    await fs.mkdir(DATA_ROOT, { recursive: true });
    const entries = await fs.readdir(DATA_ROOT, { withFileTypes: true });
    const list: ProjectData[] = [];
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const p = await getProject(ent.name);
      if (p) list.push(p);
    }
    list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return list;
  } catch {
    return [];
  }
}

export async function getProject(slug: string): Promise<ProjectData | null> {
  const safe = sanitizeSlug(slug);
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb.from("projects").select("*").eq("slug", safe).maybeSingle();
    if (!error && data) {
      return {
        slug: data.slug,
        titulo: data.titulo || data.slug,
        pedido: data.pedido || "",
        formato: data.estado?.formato,
        cenarioCustom: data.estado?.cenarioCustom,
        roteiro: data.roteiro ?? null,
        storyboard: data.storyboard ?? null,
        tempos: data.tempos ?? null,
        estado: data.estado ?? {},
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    }
  }

  try {
    const filePath = path.join(DATA_ROOT, safe, "project.json");
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as ProjectData;
  } catch {
    return null;
  }
}

export async function saveProject(project: ProjectData): Promise<ProjectData> {
  assertPersistentStorage();
  const now = new Date().toISOString();
  const safe = sanitizeSlug(project.slug);
  const next: ProjectData = {
    ...project,
    slug: safe,
    createdAt: project.createdAt || now,
    updatedAt: now,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("projects").upsert(
      {
        slug: next.slug,
        titulo: next.titulo,
        pedido: next.pedido,
        roteiro: next.roteiro,
        storyboard: next.storyboard,
        tempos: next.tempos,
        estado: {
          ...next.estado,
          ...(next.formato ? { formato: next.formato } : {}),
          ...(next.cenarioCustom !== undefined ? { cenarioCustom: next.cenarioCustom } : {}),
        },
        updated_at: next.updatedAt,
      },
      { onConflict: "slug" }
    );
    if (error) {
      throw new Error(`Erro ao salvar projeto no Supabase: ${error.message}`);
    }
    return next;
  }

  const dir = await ensureLocalDir(safe);
  await fs.writeFile(path.join(dir, "project.json"), JSON.stringify(next, null, 2), "utf-8");
  return next;
}

/** Apaga o projeto e toda a mídia dele (voz, vídeo, checagem). */
export async function deleteProject(slug: string): Promise<boolean> {
  const safe = sanitizeSlug(slug);
  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb.from("projects").delete().eq("slug", safe);
    if (error) throw new Error(`Erro ao apagar projeto do Supabase: ${error.message}`);
    await sb.storage.from(BUCKET).remove([safe]);
    return true;
  }

  const dir = path.join(DATA_ROOT, safe);
  try {
    await fs.rm(dir, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

/** Apaga todos os projetos e a mídia de cada um. */
export async function deleteAllProjects(): Promise<number> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb.from("projects").select("slug");
    const slugs = (data || []).map((d) => d.slug);
    if (slugs.length) await sb.from("projects").delete().in("slug", slugs);
    if (slugs.length) await sb.storage.from(BUCKET).remove(slugs);
    return slugs.length;
  }

  let apagados = 0;
  try {
    const entradas = await fs.readdir(DATA_ROOT, { withFileTypes: true });
    for (const e of entradas) {
      if (e.isDirectory()) {
        await fs.rm(path.join(DATA_ROOT, e.name), { recursive: true, force: true });
        apagados++;
      }
    }
  } catch {
    // pasta não existe ainda: nada a apagar
  }
  return apagados;
}

export type ProjectPatch = Partial<Omit<ProjectData, "estado">> & {
  estado?: Partial<ProjectData["estado"]> & Record<string, unknown>;
};

/**
 * Atualiza só os campos enviados. No Supabase cada coluna é atualizada de forma
 * independente (e o estado é mesclado no banco), evitando que um autosave
 * sobrescreva o trabalho de outra chamada concorrente.
 */
export async function updateProject(slug: string, patch: ProjectPatch): Promise<ProjectData | null> {
  assertPersistentStorage();
  const safe = sanitizeSlug(slug);
  const sb = getSupabaseAdmin();

  if (sb) {
    const estadoPatch: Record<string, unknown> = { ...(patch.estado || {}) };
    if (patch.formato !== undefined) estadoPatch.formato = patch.formato;
    if (patch.cenarioCustom !== undefined) estadoPatch.cenarioCustom = patch.cenarioCustom;

    const fields: Record<string, unknown> = {};
    if (patch.titulo !== undefined) fields.titulo = patch.titulo;
    if (patch.pedido !== undefined) fields.pedido = patch.pedido;
    if (patch.roteiro !== undefined) fields.roteiro = patch.roteiro;
    if (patch.storyboard !== undefined) fields.storyboard = patch.storyboard;
    if (patch.tempos !== undefined) fields.tempos = patch.tempos;

    if (Object.keys(estadoPatch).length) {
      const { error } = await sb.rpc("merge_project_estado", {
        p_slug: safe,
        p_patch: estadoPatch,
      });
      if (error) {
        // Fallback caso a função ainda não exista no banco: mescla só a coluna estado.
        const { data } = await sb.from("projects").select("estado").eq("slug", safe).maybeSingle();
        if (data) {
          await sb
            .from("projects")
            .update({ estado: { ...(data.estado || {}), ...estadoPatch } })
            .eq("slug", safe);
        }
      }
    }

    if (Object.keys(fields).length) {
      const { error } = await sb.from("projects").update(fields).eq("slug", safe);
      if (error) throw new Error(`Erro ao atualizar projeto no Supabase: ${error.message}`);
    }

    return getProject(safe);
  }

  return withProjectLock(safe, async () => {
    const current = await getProject(safe);
    if (!current) return null;
    const next: ProjectData = {
      ...current,
      titulo: patch.titulo ?? current.titulo,
      pedido: patch.pedido ?? current.pedido,
      formato: patch.formato !== undefined ? patch.formato : current.formato,
      cenarioCustom: patch.cenarioCustom !== undefined ? patch.cenarioCustom : current.cenarioCustom,
      roteiro: patch.roteiro !== undefined ? patch.roteiro : current.roteiro,
      storyboard: patch.storyboard !== undefined ? patch.storyboard : current.storyboard,
      tempos: patch.tempos !== undefined ? patch.tempos : current.tempos,
      estado: (patch.estado ? { ...current.estado, ...patch.estado } : current.estado) as ProjectData["estado"],
      updatedAt: new Date().toISOString(),
    };
    const dir = await ensureLocalDir(safe);
    await fs.writeFile(path.join(dir, "project.json"), JSON.stringify(next, null, 2), "utf-8");
    return next;
  });
}

const ALLOWED_MEDIA = new Set(["voz.wav", "video.mp4", "checagem.jpg"]);

export function isAllowedMedia(fileName: string): boolean {
  return ALLOWED_MEDIA.has(fileName);
}

export function isSupabaseStorage(): boolean {
  return getStorageMode() === "supabase";
}

export function isServerStorage(): boolean {
  return getStorageMode() === "server";
}

/** URL assinada para o browser enviar o arquivo direto ao Supabase (sem passar pela Vercel). */
export async function createSignedUploadUrl(
  slug: string,
  fileName: string
): Promise<{ signedUrl: string; token: string; path: string }> {
  if (!ALLOWED_MEDIA.has(fileName)) throw new Error("Arquivo de mídia inválido.");
  const safe = sanitizeSlug(slug);
  if (isServerStorage()) {
    const full = `${safe}/${fileName}`;
    return { signedUrl: `${mediaServer()}/media/${full}`, token: tokenFor(full), path: full };
  }
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase não configurado.");
  const path = `${safe}/${fileName}`;
  const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(path, {
    upsert: true,
  });
  if (error || !data) {
    throw new Error(`Falha ao criar URL de upload: ${error?.message || "sem dados"}`);
  }
  return { signedUrl: data.signedUrl, token: data.token, path: data.path };
}

/** URL assinada de leitura (download/player) com validade limitada. */
export async function createSignedMediaUrl(
  slug: string,
  fileName: string,
  expiresIn = 3600
): Promise<string | null> {
  if (!ALLOWED_MEDIA.has(fileName)) return null;
  const safe = sanitizeSlug(slug);
  if (isServerStorage()) return `${mediaServer()}/media/${safe}/${fileName}`;
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(`${safe}/${fileName}`, expiresIn);
  if (error || !data) return null;
  return data.signedUrl;
}

export async function saveMedia(slug: string, fileName: string, data: Buffer, contentType: string): Promise<void> {
  assertPersistentStorage();
  if (!ALLOWED_MEDIA.has(fileName)) {
    throw new Error("Arquivo de mídia inválido.");
  }
  const safe = sanitizeSlug(slug);
  if (isServerStorage()) {
    await uploadServerFile(slug, fileName, data, contentType);
    return;
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    const storagePath = `${safe}/${fileName}`;
    const { error } = await sb.storage.from(BUCKET).upload(storagePath, data, {
      contentType,
      upsert: true,
    });
    if (error) {
      throw new Error(`Erro no upload para Supabase Storage: ${error.message}`);
    }
    return;
  }

  const dir = await ensureLocalDir(safe);
  await fs.writeFile(path.join(dir, fileName), data);
}

export async function readMedia(slug: string, fileName: string): Promise<Buffer | null> {
  if (!ALLOWED_MEDIA.has(fileName)) return null;
  const safe = sanitizeSlug(slug);
  if (isServerStorage()) {
    const r = await fetch(`${mediaServer()}/media/${safe}/${fileName}`).catch(() => null);
    if (r?.ok) return Buffer.from(await r.arrayBuffer());
    return null;
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb.storage.from(BUCKET).download(`${safe}/${fileName}`);
    if (!error && data) {
      const ab = await data.arrayBuffer();
      return Buffer.from(ab);
    }
  }

  try {
    return await fs.readFile(path.join(DATA_ROOT, safe, fileName));
  } catch {
    return null;
  }
}
