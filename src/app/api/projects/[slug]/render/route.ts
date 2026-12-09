import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import { getProject, readMedia, saveProject } from "@/lib/storage";
import { buildRenderScript } from "@/lib/renderScript";

export const runtime = "nodejs";
export const maxDuration = 300;

const PROJECT_ROOT = process.cwd();
const ENGINE_DIR = path.join(PROJECT_ROOT, "engine");
const PROJECTS_DIR = path.join(PROJECT_ROOT, ".data", "projects");

// Um render por vez: o motor abre um Chrome headless e usa a GPU.
let busy = false;

function runEngine(outPath: string, slug: string, w: number, h: number, fps: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["render.cjs", outPath, String(w), String(h), String(fps), `--proj=${slug}`],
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

/** Renderiza o MP4 do projeto com o motor 3D (Chrome headless + ffmpeg). */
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

  // O motor (Chrome headless + ffmpeg + assets locais) não existe na Vercel.
  if (process.env.VERCEL) {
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

    const body = (await req.json().catch(() => ({}))) as { largura?: number; altura?: number; fps?: number };
    const w = Math.min(1080, Math.max(360, body.largura || 1080));
    const h = Math.round((w * 1920) / 1080);
    const fps = Math.min(30, Math.max(24, body.fps || 30));

    await runEngine(outPath, project.slug, w, h, fps);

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

/** Diagnóstico: o motor consegue rodar nesta máquina? */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const project = await getProject(slug);
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }

  const script = buildRenderScript(project);
  const voice = await readMedia(slug, "voz.wav");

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
