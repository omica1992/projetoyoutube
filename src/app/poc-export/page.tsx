"use client";

import React, { useEffect, useState } from "react";
import { checkWebCodecsSupport, exportProjectToMp4, ExportProgress } from "@/audio/Mp4Exporter";
import { renderMixAudio } from "@/audio/SoundEngine";
import { ProjectData } from "@/lib/vocabulary";

const SLUG_PADRAO = "por-que-gloria-apagou-o-farol";

export default function PocExportPage() {
  const [status, setStatus] = useState("Pronto para testar o export com áudio.");
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [mp4Url, setMp4Url] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ size: number; frames: number; sec: number; lufs: number } | null>(null);

  // Exportação por URL: /poc-export?slug=<projeto>. Sem slug, usa o projeto POC.
  const slugDaUrl = () => {
    if (typeof window === "undefined") return SLUG_PADRAO;
    return new URLSearchParams(window.location.search).get("slug")?.trim() || SLUG_PADRAO;
  };

  // Estado exposto para automação (Puppeteer) acompanhar sem depender do DOM.
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__pocExport = {
      busy,
      status,
      error,
      stats,
      mp4Url,
      slug: slugDaUrl(),
    };
  }, [busy, status, error, stats, mp4Url]);

  async function run(full = false) {
    const slug = slugDaUrl();
    setBusy(true);
    setError(null);
    setMp4Url(null);
    setSheetUrl(null);
    setProgress(null);
    const t0 = performance.now();
    try {
      const check = checkWebCodecsSupport();
      if (!check.supported) throw new Error(check.reason);

      setStatus("Carregando projeto e voz...");
      const res = await fetch(`/api/projects/${slug}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Projeto não encontrado.");
      const { project } = (await res.json()) as { project: ProjectData };
      if (!project.storyboard) throw new Error("Projeto sem storyboard.");

      let voice: ArrayBuffer | null = null;
      const voiceRes = await fetch(`/api/projects/${slug}/media/voz.wav?t=${Date.now()}`, { cache: "no-store" });
      if (voiceRes.ok) voice = await voiceRes.arrayBuffer();

      setStatus("Mixando áudio e preparando o motor...");
      const mix = await renderMixAudio(project.storyboard, project.tempos, voice);

      setStatus(full ? "Renderizando o vídeo completo com o motor Cartoon..." : "Renderizando 3s com o motor Cartoon...");
      const result = await exportProjectToMp4(
        project.storyboard,
        project.tempos,
        mix,
        (p) => {
          setProgress(p);
          setStatus(
            p.phase === "render"
              ? `Quadro ${p.frame}/${p.totalFrames} · ~${p.etaSec}s`
              : p.phase === "audio"
              ? "Codificando AAC..."
              : "Finalizando MP4..."
          );
        },
        full ? { engine: "cartoon" } : { engine: "cartoon", maxFrames: 90 }
      );

      setMp4Url(URL.createObjectURL(result.mp4Blob));
      setSheetUrl(URL.createObjectURL(result.contactSheetBlob));
      setStats({
        size: result.mp4Blob.size,
        frames: result.frames,
        sec: result.durationSec,
        lufs: result.lufs,
      });
      setStatus(`Pronto em ${((performance.now() - t0) / 1000).toFixed(1)}s.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no export.");
      setStatus("Falha no export.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#07080d] p-6 text-slate-200">
      <div className="mx-auto max-w-3xl space-y-5">
        <h1 className="text-2xl font-bold text-white">POC · Export Cartoon + áudio</h1>
        <p className="text-sm text-slate-400">
          Renderiza 3s (90 quadros) com o motor do Cartoon, mixa a voz Gemini e codifica H.264 + AAC via WebCodecs.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(false)}
            className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Rodando..." : "Exportar 3s com áudio"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(true)}
            className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            Exportar completo (34s)
          </button>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-sm text-slate-300">{status}</p>
          {progress && (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-blue-500" style={{ width: `${progress.percent}%` }} />
              </div>
              <p className="mt-1 font-mono text-xs text-slate-500">{progress.percent}%</p>
            </div>
          )}
          {error && (
            <div className="mt-3 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">
              {error}
            </div>
          )}
          {stats && (
            <p className="mt-2 font-mono text-xs text-slate-400">
              {stats.frames} quadros · {stats.sec}s · {(stats.size / 1024 / 1024).toFixed(1)} MB · {stats.lufs} LUFS
            </p>
          )}
        </div>

        {mp4Url && (
          <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4">
            <video src={mp4Url} controls className="max-h-[480px] rounded-lg bg-black" />
            <a
              href={mp4Url}
              download="poc-cartoon-audio.mp4"
              className="inline-block rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
            >
              Baixar MP4 com áudio
            </a>
            {sheetUrl && <img src={sheetUrl} alt="Prancha" className="w-full rounded-lg border border-white/10" />}
          </div>
        )}
      </div>
    </main>
  );
}
