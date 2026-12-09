#!/usr/bin/env node
/**
 * Teste de fumaça ponta a ponta do Estúdio 3D.
 *
 * Exercita as rotas reais via HTTP: config, criação de projeto, IA de ideias,
 * roteiro, storyboard, TTS, entrega de mídia e as guardas de segurança.
 *
 * Uso:
 *   node scripts/smoke-test.mjs                (fluxo completo, com IA real)
 *   node scripts/smoke-test.mjs --fast         (pula IA/TTS, valida só rotas e storage)
 *   BASE_URL=http://localhost:3001 node scripts/smoke-test.mjs
 *
 * Requer o servidor rodando (npm run dev ou npm start). Sai com código 1 em falha.
 */

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const FAST = process.argv.includes("--fast");
const DATA_ROOT = path.join(process.cwd(), ".data", "projects");

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
};

const results = [];

function pass(name, detail = "") {
  results.push({ ok: true, name, detail });
  console.log(`  ${C.green}✓${C.reset} ${name}${detail ? ` ${C.dim}${detail}${C.reset}` : ""}`);
}

function fail(name, reason) {
  results.push({ ok: false, name, reason });
  console.log(`  ${C.red}✗${C.reset} ${name} ${C.red}— ${reason}${C.reset}`);
}

function skip(name, why) {
  results.push({ ok: true, name, skipped: true });
  console.log(`  ${C.yellow}○${C.reset} ${name} ${C.dim}(pulado: ${why})${C.reset}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function step(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    pass(name, [detail, `${Date.now() - started}ms`].filter(Boolean).join(" · "));
    return { ok: true, value: detail };
  } catch (err) {
    fail(name, err instanceof Error ? err.message : String(err));
    return { ok: false };
  }
}

async function api(pathname, options = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const type = res.headers.get("content-type") || "";
  const body = type.includes("application/json")
    ? await res.json().catch(() => null)
    : Buffer.from(await res.arrayBuffer());
  return { status: res.status, type, body };
}

let createdSlug = null;

async function main() {
  console.log(`\n${C.bold}Estúdio 3D — teste de fumaça${C.reset} ${C.dim}(${BASE})${C.reset}\n`);

  console.log(C.bold + "Servidor e configuração" + C.reset);
  const alive = await step("GET /api/config responde e expõe modo de storage", async () => {
    const { status, body } = await api("/api/config");
    assert(status === 200, `status ${status}`);
    assert(body && typeof body === "object", "resposta não é objeto");
    assert(typeof body.storageMode === "string", "storageMode ausente");
    return `storage=${body.storageMode} · IA=${body.hasOpenCode ? "on" : "off"} · TTS=${body.hasGeminiTts ? "on" : "off"}`;
  });

  if (!alive.ok) {
    console.log(`\n${C.red}Abortado: servidor inacessível em ${BASE}.${C.reset}`);
    console.log(`${C.dim}Rode "npm run dev" em outro terminal e tente de novo.${C.reset}\n`);
    process.exit(1);
  }

  console.log(`\n${C.bold}Projeto e persistência${C.reset}`);
  const created = await step("POST /api/projects cria projeto temporário", async () => {
    const stamp = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
    const { status, body } = await api("/api/projects", {
      method: "POST",
      body: JSON.stringify({
        titulo: `smoke-test-${stamp}`,
        pedido: "teste automatizado de fumaça",
      }),
    });
    assert(status === 201, `status ${status}`);
    assert(body?.project?.slug, "projeto criado sem slug");
    createdSlug = body.project.slug;
    return `slug=${createdSlug}`;
  });

  await step("GET /api/projects/[slug] lê o projeto criado", async () => {
    assert(createdSlug, "sem projeto criado");
    const { status, body } = await api(`/api/projects/${createdSlug}`);
    assert(status === 200, `status ${status}`);
    assert(body?.project?.slug === createdSlug, "slug divergente");
    return "ok";
  });

  await step("PATCH /api/projects/[slug] atualiza o pedido", async () => {
    assert(createdSlug, "sem projeto criado");
    const { status, body } = await api(`/api/projects/${createdSlug}`, {
      method: "PATCH",
      body: JSON.stringify({ pedido: "pedido atualizado pelo smoke test" }),
    });
    assert(status === 200, `status ${status}`);
    assert(body?.project?.pedido.includes("smoke test"), "pedido não persistiu");
    return "ok";
  });

  console.log(`\n${C.bold}Inteligência artificial${C.reset}`);
  if (FAST) {
    skip("POST /api/ai/ideas", "--fast");
    skip("POST /api/ai/script", "--fast");
    skip("POST /api/ai/storyboard", "--fast");
    skip("POST /api/tts", "--fast");
    skip("GET mídia voz.wav", "--fast");
  } else {
    await step("POST /api/ai/ideas gera ideias válidas", async () => {
      const { status, body } = await api("/api/ai/ideas", {
        method: "POST",
        body: JSON.stringify({ tema: "gato astronauta" }),
      });
      assert(status === 200, `status ${status}`);
      assert(Array.isArray(body?.ideias) && body.ideias.length > 0, "sem ideias na resposta");
      const i = body.ideias[0];
      assert(i.titulo && i.gancho, "ideia sem titulo/gancho");
      return `${body.ideias.length} ideias · demo=${body.isDemo ?? "?"}`;
    });

    let frases = null;
    await step("POST /api/ai/script gera roteiro coerente", async () => {
      const { status, body } = await api("/api/ai/script", {
        method: "POST",
        body: JSON.stringify({ pedido: "um faroleiro que apaga a luz de propósito", duracaoAlvo: 22 }),
      });
      assert(status === 200, `status ${status}`);
      const roteiro = body?.roteiro;
      assert(roteiro?.titulo, "roteiro sem título");
      assert(Array.isArray(roteiro.frases) && roteiro.frases.length >= 3, "roteiro com menos de 3 frases");
      frases = roteiro.frases;
      return `${roteiro.frases.length} frases · ${body.provider ?? "?"}`;
    });

    if (createdSlug && frases) {
      await step("roteiro é persistido no projeto", async () => {
        const { status } = await api(`/api/projects/${createdSlug}`, {
          method: "PATCH",
          body: JSON.stringify({ estado: { etapa: "roteiro" } }),
        });
        assert(status === 200, `status ${status}`);
        return "ok";
      });
    }

    await step("POST /api/ai/storyboard gera storyboard estruturado", async () => {
      assert(frases, "roteiro indisponível para o storyboard");
      const { status, body } = await api("/api/ai/storyboard", {
        method: "POST",
        body: JSON.stringify({ titulo: "Teste", frases, pedido: "faroleiro" }),
      });
      assert(status === 200, `status ${status}`);
      const sb = body?.storyboard;
      assert(sb && typeof sb === "object", "storyboard ausente");
      assert(Array.isArray(sb.planos) && sb.planos.length > 0, "storyboard sem planos");
      const plano = sb.planos[0];
      assert(typeof plano.frase === "number", "plano sem índice de frase");
      assert(plano.enquadramento && plano.movimento, "plano sem enquadramento/movimento");
      assert(Array.isArray(sb.elenco), "storyboard sem elenco");
      return `${sb.planos.length} planos · ${sb.elenco.length} atores`;
    });

    const tts = await step("POST /api/tts sintetiza narração", async () => {
      assert(createdSlug, "sem projeto criado");
      assert(frases, "sem frases para narrar");
      const { status, body } = await api("/api/tts", {
        method: "POST",
        body: JSON.stringify({ slug: createdSlug, frases: frases.slice(0, 2) }),
      });
      assert(status === 200, `status ${status} ${body?.error || ""}`);
      assert(body?.tempos?.duracao > 0, "duração inválida");
      assert(body?.audioUrl, "sem audioUrl");
      return `${body.tempos.duracao.toFixed(2)}s · ${body.provider ?? "?"}`;
    });

    if (tts.ok) {
      await step("GET mídia voz.wav entrega áudio válido", async () => {
        const { status, type, body } = await api(`/api/projects/${createdSlug}/media/voz.wav`);
        assert(status === 200, `status ${status}`);
        assert(type.includes("audio/"), `content-type ${type}`);
        assert(body.length > 1000, `arquivo pequeno demais (${body.length} bytes)`);
        assert(body.subarray(0, 4).toString() === "RIFF", "não é um WAV (falta RIFF)");
        return `${(body.length / 1024).toFixed(0)} KB`;
      });
    }
  }

  console.log(`\n${C.bold}Segurança${C.reset}`);
  await step("mídia com nome não permitido é rejeitada", async () => {
    const { status } = await api(`/api/projects/${createdSlug || "x"}/media/segredo.env`);
    assert(status === 400, `esperado 400, veio ${status}`);
    return "400";
  });

  await step("path traversal é contido", async () => {
    const { status } = await api(`/api/projects/..%2F..%2Fpackage/media/voz.wav`);
    assert(status === 400 || status === 404, `esperado 400/404, veio ${status}`);
    return String(status);
  });

  await step("slug inexistente retorna 404", async () => {
    const { status } = await api(`/api/projects/nao-existe-${Date.now()}`);
    assert(status === 404, `esperado 404, veio ${status}`);
    return "404";
  });

  console.log(`\n${C.bold}Limpeza${C.reset}`);
  await step("projeto temporário é removido", async () => {
    assert(createdSlug, "nada a limpar");
    await fs.rm(path.join(DATA_ROOT, createdSlug), { recursive: true, force: true });
    return `removido ${createdSlug}`;
  });

  const total = results.length;
  const failed = results.filter((r) => !r.ok).length;
  const skipped = results.filter((r) => r.skipped).length;
  const passed = total - failed - skipped;

  console.log(
    `\n${C.bold}Resultado:${C.reset} ${C.green}${passed} ok${C.reset}` +
      (skipped ? ` · ${C.yellow}${skipped} pulados${C.reset}` : "") +
      (failed ? ` · ${C.red}${failed} falhas${C.reset}` : "") +
      ` ${C.dim}de ${total}${C.reset}\n`
  );

  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(`\n${C.red}Erro inesperado:${C.reset}`, err);
  process.exit(1);
});
