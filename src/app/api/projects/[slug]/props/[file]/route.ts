import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";

const DATA_ROOT = path.join(process.cwd(), ".data", "projects");

/** Serve os GLBs de props gravados no modo local (.data/projects/<slug>/props/). */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string; file: string }> }
) {
  const { slug, file } = await context.params;
  if (!file.endsWith(".glb") || slug.includes("..") || file.includes("..") || file.includes("/")) {
    return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
  }
  try {
    const buf = await fs.readFile(path.join(DATA_ROOT, slug, "props", file));
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "model/gltf-binary",
        "Content-Length": String(buf.length),
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Prop não encontrada." }, { status: 404 });
  }
}
