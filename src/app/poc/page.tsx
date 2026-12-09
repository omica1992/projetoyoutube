"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";

const W = 1080;
const H = 1920;
const FPS = 30;

function waitFor<T>(fn: () => T | null | undefined, timeoutMs = 60000, intervalMs = 300): Promise<T> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      try {
        const value = fn();
        if (value) return resolve(value);
      } catch (err) {
        return reject(err instanceof Error ? err : new Error(String(err)));
      }
      if (Date.now() - started > timeoutMs) return reject(new Error("Tempo esgotado aguardando o motor."));
      window.setTimeout(tick, intervalMs);
    };
    tick();
  });
}

async function pickCodec(): Promise<string> {
  const candidates = [
    "avc1.640028",
    "avc1.640032",
    "avc1.640033",
    "avc1.640034",
    "avc1.4d002a",
    "avc1.4d0032",
    "avc1.420028",
    "avc1.42001f",
  ];
  for (const codec of candidates) {
    const support = await VideoEncoder.isConfigSupported({
      codec,
      width: W,
      height: H,
      bitrate: 16_000_000,
      framerate: FPS,
    });
    if (support.supported) return codec;
  }
  throw new Error("Nenhum perfil H.264 compatível com 1080x1920 foi encontrado neste navegador.");
}

export default function PocPage() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const [totalFrames, setTotalFrames] = useState(0);
  const [status, setStatus] = useState("Carregando motor do Cartoon...");
  const [progress, setProgress] = useState(0);
  const [etaSec, setEtaSec] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [mp4Url, setMp4Url] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const iframe = iframeRef.current;
    if (!iframe) return;

    const check = async () => {
      try {
        setStatus("Aguardando o motor montar a cena...");
        const win = await waitFor(() => {
          const w = iframe.contentWindow as
            | (Window & { ready?: boolean; TOTAL?: number; err?: string; renderFrame?: (frame: number) => void })
            | null;
          if (w?.err) throw new Error(String(w.err));
          return w?.ready ? w : null;
        });
        if (cancelled) return;
        win.renderFrame?.(0);
        setReady(true);
        setTotalFrames(win.TOTAL || 0);
        setStatus(`Motor pronto. ${win.TOTAL || 0} quadros (${((win.TOTAL || 0) / FPS).toFixed(1)}s).`);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Falha ao carregar o motor.");
          setStatus("Falha ao carregar o motor.");
        }
      }
    };

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  async function render(seconds: number, frameLimit?: number) {
    setError(null);
    setMp4Url(null);
    setRendering(true);
    setProgress(0);
    setEtaSec(0);

    try {
      if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
        throw new Error("Este navegador não suporta WebCodecs. Use Chrome ou Edge atualizado.");
      }
      const iframe = iframeRef.current;
      const win = iframe?.contentWindow as (Window & { renderFrame?: (f: number) => void; TOTAL?: number }) | null;
      const doc = iframe?.contentDocument;
      const canvas = doc?.getElementById("saida") as HTMLCanvasElement | null;
      if (!win?.renderFrame || !canvas) throw new Error("O motor ainda não está pronto.");

      const frames = frameLimit
        ? Math.min(frameLimit, totalFrames || frameLimit)
        : Math.min(totalFrames || seconds * FPS, Math.round(seconds * FPS));
      const codec = await pickCodec();
      console.log("[poc] codec", codec, "frames", frames);
      setStatus(`Codificando ${frames} quadros com ${codec} em 1080x1920...`);
      await new Promise((r) => window.setTimeout(r, 0));

      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: { codec: "avc", width: W, height: H },
        fastStart: "in-memory",
      });

      let encodeError: Error | null = null;
      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (err) => {
          encodeError = err instanceof Error ? err : new Error(String(err));
        },
      });
      encoder.configure({
        codec,
        width: W,
        height: H,
        bitrate: 16_000_000,
        framerate: FPS,
        latencyMode: "quality",
      } as VideoEncoderConfig);

      const started = performance.now();
      for (let f = 0; f < frames; f++) {
        if (encodeError) throw encodeError;
        win.renderFrame(f);
        const videoFrame = new VideoFrame(canvas, {
          timestamp: Math.round((f / FPS) * 1_000_000),
          duration: Math.round(1_000_000 / FPS),
        });
        encoder.encode(videoFrame, { keyFrame: f % 60 === 0 });
        videoFrame.close();

        if (f < 3 || f % 10 === 0) {
          console.log("[poc] frame", f, "queue", encoder.encodeQueueSize);
        }
        let waited = 0;
        while (encoder.encodeQueueSize > 8) {
          await new Promise((r) => window.setTimeout(r, 8));
          waited += 8;
          if (waited === 4000) console.log("[poc] fila ainda cheia", encoder.encodeQueueSize);
          if (waited > 30000) throw new Error("A fila do encoder não drenou em 30s.");
        }

        if (f % 5 === 0 || f === frames - 1) {
          const elapsed = (performance.now() - started) / 1000;
          const rate = (f + 1) / Math.max(0.05, elapsed);
          setProgress(Math.round(((f + 1) / frames) * 100));
          setEtaSec(Math.max(0, Math.round((frames - f - 1) / rate)));
          await new Promise((r) => window.setTimeout(r, 0));
        }
      }

      console.log("[poc] flush...");
      await encoder.flush();
      console.log("[poc] flush ok, fechando encoder");
      encoder.close();
      muxer.finalize();
      console.log("[poc] muxer finalizado");

      const blob = new Blob([target.buffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      setMp4Url(url);
      setProgress(100);
      setStatus(
        `Pronto: ${frames} quadros, ${((performance.now() - started) / 1000).toFixed(1)}s de render, ` +
          `${(blob.size / 1024 / 1024).toFixed(1)} MB.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao renderizar.");
      setStatus("Falha no render.");
    } finally {
      setRendering(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#07080d] p-6 text-slate-200">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl font-bold text-white">POC · Motor Cartoon no navegador</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Este é o motor original do Cartoon rodando em um iframe isolado, em 1080×1920. O botão chama{" "}
          <code className="text-slate-200">window.renderFrame(f)</code> e codifica os quadros com WebCodecs (H.264
          High, 16 Mbps), sem JPEG e sem ffmpeg no meio.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
          <div>
            <div className="relative h-[480px] w-[270px] overflow-hidden rounded-2xl border border-white/15 bg-black">
              <iframe
                ref={iframeRef}
                src="/cartoon-engine/index.html?v=poc"
                title="Motor Cartoon"
                style={{
                  width: W,
                  height: H,
                  transform: "scale(0.25)",
                  transformOrigin: "top left",
                  border: 0,
                }}
              />
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-500">prévia reduzida · canvas real 1080×1920</p>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!ready || rendering}
                  onClick={() => render(3)}
                  className="rounded-xl bg-blue-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Renderizar 3s (90 quadros)
                </button>
                <button
                  type="button"
                  disabled={!ready || rendering}
                  onClick={() => render(0, 10)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Teste 10 quadros
                </button>
                <button
                  type="button"
                  disabled={!ready || rendering}
                  onClick={() => render(10)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Renderizar 10s (300 quadros)
                </button>
                <span className="font-mono text-xs text-slate-500">
                  {ready ? `${totalFrames} quadros disponíveis` : "motor carregando"}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-sm text-slate-300">{status}</p>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full bg-blue-500 transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="font-mono text-xs text-slate-500">
                  {progress}% {etaSec ? `· ~${etaSec}s restantes` : ""}
                </p>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">
                  {error}
                </div>
              )}

              {mp4Url && (
                <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                  <video src={mp4Url} controls className="max-h-[420px] rounded-lg bg-black" />
                  <a
                    href={mp4Url}
                    download="poc-cartoon.mp4"
                    className="inline-block rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
                  >
                    Baixar MP4 do POC
                  </a>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-sm text-slate-400">
              <p className="font-semibold text-slate-200">O que este POC valida</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>O motor original roda no navegador sem Playwright.</li>
                <li>Render em 1080×1920 direto no canvas, com a GPU do usuário.</li>
                <li>Export H.264 via WebCodecs, sem arquivos JPEG intermediários.</li>
                <li>Tempo de render e tamanho do MP4 para 3s/10s.</li>
                <li>Comparação visual lado a lado com o app original.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
