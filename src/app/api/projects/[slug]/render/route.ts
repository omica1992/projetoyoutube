import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import { getProject, saveProject } from "@/lib/storage";
import { buildRenderScript } from "@/lib/renderScript";
import { toMotorStoryboard } from "@/engine/cartoonAdapter";

export const runtime = "nodejs";
export const maxDuration = 300;

const PROJECT_ROOT = process.cwd();
const ENGINE_DIR = path.join(PROJECT_ROOT, "engine");
const PROJECTS_DIR = path.join(PROJECT_ROOT, ".data", "projects");

/** Servidor do usuário que executa o motor (Chrome headless + ffmpeg). */
const RENDER_WORKER_URL = process.env.RENDER_WORKER_URL || "";

/**
 * Roteiro convertido para o motor cartoon completo (o mesmo do preview). O worker usa
 * esse payload para renderizar com o motor cartoon; sem storyboard/tempos devolve
 * undefined e o worker mantém o motor antigo.
 */
function motorPayload(project: { storyboard: Parameters<typeof toMotorStoryboard>[0] | null; tempos: unknown }) {
  if (!project.storyboard || !project.tempos) return undefined;
  try {
    return { storyboard: toMotorStoryboard(project.storyboard), tempos: project.tempos };
  } catch {
    return undefined;
  }
}

// Um render por vez no modo local: o motor abre um Chrome headless e usa a GPU.
let busy = false;

function runEngine(outPath: string, slug: string, w: number, h: number, fps: number, cartoon = false): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["render.cjs", outPath, String(w), String(h), String(fps), `--proj=${slug}`, ...(cartoon ? ["--cartoon"] : [])],
      { cwd: ENGINE_DIR }
    );
    let stderr = "";
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.slice(-600) || `Motor saiu com código ${code}.`));
    });
  });
}

/**
 * Renderiza o MP4 do projeto.
 * - Com RENDER_WORKER_URL: despacha para o worker do servidor (nuvem).
 * - Sem: roda o motor localmente (máquina com Chrome + ffmpeg).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  const project = await getProject(slug);
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }

  const script = buildRenderScript(project);
  if (!script) {
    return NextResponse.json({ error: "O projeto ainda não tem roteiro." }, { status: 400 });
  }

  const body = (await req.json().catch(() => ({}))) as { largura?: number; altura?: number; fps?: number };

  // --- modo nuvem: delega para o worker do servidor ---
  if (RENDER_WORKER_URL) {
    try {
      const r = await fetch(`${RENDER_WORKER_URL}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, motor: motorPayload(project) }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok && r.status !== 202) {
        throw new Error(data.error || `Worker respondeu HTTP ${r.status}.`);
      }
      return NextResponse.json({
        ok: true,
        remoto: true,
        status: data.status,
        started: data.started,
        mensagem: "Render enfileirado no servidor. Acompanhe em GET /api/projects/[slug]/render.",
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Falha ao acionar o servidor de render." },
        { status: 502 }
      );
    }
  }

  // --- modo local ---
  if (process.env.VERCEL && !RENDER_WORKER_URL) {
    return NextResponse.json(
      {
        error:
          "O render 3D não roda na Vercel (precisa de Chrome headless e ffmpeg). Rode localmente: cd engine && node render.cjs out/video.mp4 1080 1920 30 --proj=" +
          slug +
          " — depois baixe o MP4 da pasta out/.",
      },
      { status: 501 }
    );
  }

  if (busy) {
    return NextResponse.json(
      { error: "Já existe um render em andamento. Tente de novo em instantes." },
      { status: 429 }
    );
  }

  busy = true;
  const dir = path.join(PROJECTS_DIR, project.slug);
  const outPath = path.join(dir, "video.mp4");

  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "script.json"), JSON.stringify(script, null, 2));

    const motor = motorPayload(project);
    if (motor) await fs.writeFile(path.join(dir, "motor.json"), JSON.stringify(motor));

    const w = Math.min(1080, Math.max(360, body.largura || 1080));
    const h = Math.round((w * 1920) / 1080);
    const fps = Math.min(30, Math.max(24, body.fps || 30));

    await runEngine(outPath, project.slug, w, h, fps, !!motor);

    const stat = await fs.stat(outPath);
    const updated = await saveProject({
      ...project,
      estado: {
        ...project.estado,
        temVideo: true,
        ultimaExportacao: new Date().toISOString(),
      },
    });

    return NextResponse.json({
      ok: true,
      url: `/api/projects/${project.slug}/media/video.mp4?t=${Date.now()}`,
      bytes: stat.size,
      duracao: script.duracao,
      quadros: Math.round(script.duracao * fps),
      largura: w,
      altura: h,
      fps,
      estado: updated?.estado,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao renderizar." },
      { status: 500 }
    );
  } finally {
    busy = false;
  }
}

/**
 * GET: status do render.
 * - Nuvem: repassa o status do worker.
 * - Local: diagnóstico do motor nesta máquina.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  if (RENDER_WORKER_URL) {
    try {
      const r = await fetch(`${RENDER_WORKER_URL}/render/${encodeURIComponent(slug)}`);
      const data = await r.json().catch(() => ({}));
      return NextResponse.json(data, { status: r.ok ? 200 : 404 });
    } catch {
      return NextResponse.json({ error: "Servidor de render inacessível." }, { status: 502 });
    }
  }

  const project = await getProject(slug);
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }

  const script = buildRenderScript(project);
  const voice = await readMediaLocal(slug, "voz.wav");

  return NextResponse.json({
    slug,
    busy,
    temRoteiro: Boolean(script),
    linhas: script?.lines.length || 0,
    elenco: script?.cast.length || 0,
    duracao: script?.duracao || 0,
    temNarracao: Boolean(voice),
    engine: ENGINE_DIR,
  });
}

async function readMediaLocal(slug: string, fileName: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(PROJECTS_DIR, slug, fileName));
  } catch {
    return null;
  }
}
