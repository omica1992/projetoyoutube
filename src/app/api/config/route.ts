import { NextRequest, NextResponse } from "next/server";
import {
  OPENCODE_PRESETS,
  fetchOpenCodeModels,
  getDefaultOpenCodeModel,
  getOpenCodeBaseUrl,
  hasOpenCodeKey,
} from "@/lib/ai";
import { canEditLocalEnv, getSecretEnv, maskSecret, saveLocalEnvVars } from "@/lib/env";
import { getStorageMode } from "@/lib/storage";
import { getGeminiTtsModel, hasGeminiTtsKey } from "@/lib/tts";

export const runtime = "nodejs";

async function buildConfigPayload(includeModels = false) {
  const openCodeModels = includeModels ? await fetchOpenCodeModels() : undefined;
  return {
    hasOpenCode: hasOpenCodeKey(),
    openCodeKeyMask: maskSecret(getSecretEnv("OPENCODE_API_KEY")),
    openCodeBaseUrl: getOpenCodeBaseUrl(),
    openCodeModel: getDefaultOpenCodeModel(),
    openCodeModels,
    openCodePresets: OPENCODE_PRESETS,
    hasGeminiTts: hasGeminiTtsKey(),
    geminiKeyMask: maskSecret(getSecretEnv("GEMINI_API_KEY")),
    geminiTtsModel: getGeminiTtsModel(),
    storageMode: getStorageMode(),
    canEditLocalEnv: canEditLocalEnv(),
  };
}

export async function GET(req: NextRequest) {
  const includeModels = req.nextUrl.searchParams.get("models") === "1";
  return NextResponse.json(await buildConfigPayload(includeModels));
}

export async function POST(req: NextRequest) {
  if (!canEditLocalEnv()) {
    return NextResponse.json(
      { error: "Em produção na Vercel, configure as variáveis de ambiente no painel da Vercel." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      openCodeKey?: string;
      openCodeBaseUrl?: string;
      openCodeModel?: string;
      geminiKey?: string;
      geminiTtsModel?: string;
    };

    const updates: Record<string, string> = {};
    if (typeof body.openCodeKey === "string" && body.openCodeKey.trim()) {
      updates.OPENCODE_API_KEY = body.openCodeKey.trim();
    }
    if (typeof body.openCodeBaseUrl === "string" && body.openCodeBaseUrl.trim()) {
      updates.OPENCODE_BASE_URL = body.openCodeBaseUrl.trim();
    }
    if (typeof body.openCodeModel === "string" && body.openCodeModel.trim()) {
      updates.OPENCODE_MODEL = body.openCodeModel.trim();
    }
    if (typeof body.geminiKey === "string" && body.geminiKey.trim()) {
      updates.GEMINI_API_KEY = body.geminiKey.trim();
    }
    if (typeof body.geminiTtsModel === "string" && body.geminiTtsModel.trim()) {
      updates.GEMINI_TTS_MODEL = body.geminiTtsModel.trim();
    }

    saveLocalEnvVars(updates);
    return NextResponse.json(await buildConfigPayload(true));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao salvar configurações." },
      { status: 500 }
    );
  }
}
