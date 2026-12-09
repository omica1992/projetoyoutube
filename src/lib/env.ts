import fs from "fs";
import path from "path";

const ENV_LOCAL_PATH = path.join(process.cwd(), ".env.local");

const ALLOWED_LOCAL_KEYS = new Set([
  "OPENCODE_API_KEY",
  "OPENCODE_BASE_URL",
  "OPENCODE_MODEL",
  "GEMINI_API_KEY",
  "GEMINI_TTS_MODEL",
]);

export function canEditLocalEnv(): boolean {
  return !process.env.VERCEL;
}

function parseEnvFile(content: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    map.set(key, val);
  }
  return map;
}

export function getSecretEnv(key: string): string {
  if (canEditLocalEnv()) {
    try {
      if (fs.existsSync(ENV_LOCAL_PATH)) {
        const content = fs.readFileSync(ENV_LOCAL_PATH, "utf-8");
        const parsed = parseEnvFile(content);
        if (parsed.has(key)) {
          return (parsed.get(key) || "").trim();
        }
      }
    } catch {
      // fallback para process.env
    }
  }
  return (process.env[key] || "").trim();
}

export function maskSecret(val: string): string {
  const v = val.trim();
  if (!v) return "";
  if (v.length <= 6) return "••••";
  return `••••${v.slice(-4)}`;
}

export function saveLocalEnvVars(updates: Record<string, string>): void {
  if (!canEditLocalEnv()) {
    throw new Error("Edição local de .env.local não é permitida na Vercel.");
  }

  const filteredEntries = Object.entries(updates).filter(
    ([k, v]) => ALLOWED_LOCAL_KEYS.has(k) && typeof v === "string"
  );

  let lines: string[] = [];
  if (fs.existsSync(ENV_LOCAL_PATH)) {
    lines = fs.readFileSync(ENV_LOCAL_PATH, "utf-8").split(/\r?\n/);
  }

  const pending = new Map(filteredEntries);
  const nextLines = lines.map((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) return rawLine;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) return rawLine;
    const key = trimmed.slice(0, eq).trim();
    if (!pending.has(key)) return rawLine;
    const val = (pending.get(key) || "").replace(/[\r\n]/g, "").trim();
    pending.delete(key);
    return `${key}=${val}`;
  });

  for (const [key, rawVal] of pending.entries()) {
    const val = rawVal.replace(/[\r\n]/g, "").trim();
    if (val) nextLines.push(`${key}=${val}`);
  }

  const out = nextLines.join("\n").replace(/\n+$/, "") + "\n";
  fs.writeFileSync(ENV_LOCAL_PATH, out, "utf-8");

  for (const [key, rawVal] of filteredEntries) {
    process.env[key] = rawVal.replace(/[\r\n]/g, "").trim();
  }
}
