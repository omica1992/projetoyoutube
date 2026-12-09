"use client";

import React, { useEffect, useRef, useState } from "react";
import { CartoonRenderer } from "@/engine/CartoonRenderer";
import { ProjectData } from "@/lib/vocabulary";

const SLUG = "por-que-gloria-apagou-o-farol";

export default function PocAdapterPage() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<CartoonRenderer | null>(null);
  const [status, setStatus] = useState("Carregando projeto...");
  const [error, setError] = useState<string | null>(null);
  const [frame, setFrame] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetch(`/api/projects/${SLUG}`);
        if (!res.ok) throw new Error("Projeto não encontrado.");
        const data = (await res.json()) as { project: ProjectData };
        const p = data.project;
        if (!p.storyboard) throw new Error("Projeto sem storyboard.");
        if (!hostRef.current) throw new Error("Host não montado.");

        setStatus("Montando motor e aplicando o adaptador...");
        const renderer = new CartoonRenderer(hostRef.current);
        rendererRef.current = renderer;
        await renderer.load(p.storyboard, p.tempos);
        if (cancelled) return;
        setTotal(renderer.getTotalFrames());
        setStatus("Motor pronto. Renderizando frame 0...");
        renderer.renderFrame(0);
        if (cancelled) return;
        setFrame(0);
        setStatus(`Adaptador OK · ${renderer.getTotalFrames()} quadros.`);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Falha no POC.");
          setStatus("Falha.");
        }
      }
    }
    run();
    return () => {
      cancelled = true;
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  function show(f: number) {
    const r = rendererRef.current;
    if (!r) return;
    setStatus(`Renderizando frame ${f}...`);
    const t0 = performance.now();
    r.renderFrame(f);
    setFrame(f);
    setStatus(`Frame ${f} em ${((performance.now() - t0) / 1000).toFixed(2)}s · ${total} quadros.`);
  }

  return (
    <main className="min-h-screen bg-[#07080d] p-6 text-slate-200">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl font-bold text-white">POC · Adaptador + motor Cartoon</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          O storyboard do Estúdio 3D é convertido para o dialeto do motor do Cartoon (cenários prontos,
          <code className="mx-1 text-slate-200">chao</code>/<code className="mx-1 text-slate-200">horizonte</code>,
          posições de elementos e <code className="mx-1 text-slate-200">posTexto</code>).
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
          <div>
            <div className="relative h-[480px] w-[270px] overflow-hidden rounded-2xl border border-white/15 bg-black">
              <div
                ref={hostRef}
                style={{
                  width: 1080,
                  height: 1920,
                  transform: "scale(0.25)",
                  transformOrigin: "top left",
                }}
              />
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-500">iframe real 1080×1920 · preview 25%</p>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-sm text-slate-300">{status}</p>
              {error && (
                <div className="mt-3 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">
                  {error}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {[0, 30, 60, 90, 180, 300].map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={!total}
                    onClick={() => show(f)}
                    className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    Frame {f}
                  </button>
                ))}
              </div>
              <p className="mt-3 font-mono text-xs text-slate-500">frame atual {frame} / {total}</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-sm text-slate-400">
              <p className="font-semibold text-slate-200">O que este teste valida</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Storyboard novo → dialeto do motor, sem editar o motor.</li>
                <li>Cenário “promontório com farol” vira o preset <code>litoral</code>.</li>
                <li>Elementos grandes vão para longe; pedra não fica gigante na câmera.</li>
                <li>Texto usa <code>posTexto</code>/<code>estiloTexto</code> do motor.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
