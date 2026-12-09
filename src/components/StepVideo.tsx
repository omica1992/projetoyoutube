"use client";

import React, { useEffect, useState } from "react";
import { Download, Film, Loader2, Mic, Volume2 } from "lucide-react";
import { getMediaUrl } from "@/lib/mediaClient";
import { GeminiVoiceId, Storyboard, TimingsData, VOZES_GEMINI } from "@/lib/vocabulary";

interface StepVideoProps {
  slug: string;
  storyboard: Storyboard;
  tempos: TimingsData | null;
  audioUrl: string | null;
  voz: GeminiVoiceId;
  onVozChange: (v: GeminiVoiceId) => void;
  onGenerateVoice: () => Promise<void>;
  loadingVoice: boolean;
  providerVoz?: string;
  savedAt?: string;
  temVideo?: boolean;
  onVideoSaved?: () => void;
}

export default function StepVideo({
  slug,
  storyboard,
  tempos,
  audioUrl,
  voz,
  onVozChange,
  onGenerateVoice,
  loadingVoice,
  providerVoz,
  savedAt,
  temVideo,
  onVideoSaved,
}: StepVideoProps) {
  const [voiceGain, setVoiceGain] = useState(1.0);
  const [musicGain, setMusicGain] = useState(0.22);
  const [sfxGain, setSfxGain] = useState(0.42);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [mp4Url, setMp4Url] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [exportStats, setExportStats] = useState<{ durationSec: number; frames: number; lufs: number } | null>(
    null
  );
  const [savedVideoLoading, setSavedVideoLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // Ao abrir um projeto que já tem MP4 salvo, mostra o último vídeo em vez de
  // começar vazio. Depende de slug/savedAt para recarregar depois de um novo export.
  useEffect(() => {
    if (!slug || !temVideo) return;

    setSavedVideoLoading(true);
    let alive = true;
    Promise.all([getMediaUrl(slug, "video.mp4"), getMediaUrl(slug, "checagem.jpg")])
      .then(([vid, sheet]) => {
        if (!alive || !vid) return;
        setMp4Url(vid);
        if (sheet) setSheetUrl(sheet);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setSavedVideoLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [slug, temVideo, savedAt]);

  async function handleExport() {
    setErrorMsg("");
    setExporting(true);
    const t0 = performance.now();

    try {
      // O render agora roda no servidor com o motor 3D novo (Chrome headless +
      // ffmpeg). O navegador só acompanha o tempo decorrido.
      const tick = setInterval(() => setElapsed(Math.round((performance.now() - t0) / 1000)), 500);

      const res = await fetch(`/api/projects/${encodeURIComponent(slug)}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ largura: 1080, fps: 30 }),
      });
      clearInterval(tick);

      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        duracao?: number;
        quadros?: number;
        largura?: number;
        altura?: number;
        fps?: number;
        bytes?: number;
        error?: string;
      };

      if (!res.ok || !data.url) {
        throw new Error(data.error || `O render falhou (HTTP ${res.status}).`);
      }

      setMp4Url(`${data.url}`);
      setSheetUrl(null);
      setExportStats({
        durationSec: data.duracao || 0,
        frames: data.quadros || 0,
        lufs: -14,
      });
      onVideoSaved?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao renderizar o vídeo.");
    } finally {
      setElapsed(0);
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Voz Gemini TTS */}
      <div className="studio-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
              <Mic className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">4. Narração, Mixagem & MP4 Final</h2>
              <p className="text-xs text-slate-400">
                Voz via Google AI Studio TTS + trilha/SFX procedurais em −14 LUFS + render 1080×1920.
              </p>
            </div>
          </div>
          {providerVoz && (
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 font-mono text-[10px] text-slate-300">
              {providerVoz}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 sm:min-w-[220px]">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Voz (Google AI Studio TTS)
            </label>
            <select
              value={voz}
              onChange={(e) => onVozChange(e.target.value as GeminiVoiceId)}
              className="studio-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            >
              {VOZES_GEMINI.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nome}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={loadingVoice}
            onClick={onGenerateVoice}
            className="flex items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/25 disabled:opacity-40"
          >
            {loadingVoice ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
            {audioUrl ? "Regerar Narração" : "Gerar Narração"}
          </button>
        </div>

        {audioUrl && (
          <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/40 p-3">
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}
      </div>

      {/* Console de Mixagem & Exportação */}
      <div className="studio-surface rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Volume2 className="h-4 w-4 text-blue-400" />
            Console de Mixagem Procedural
          </div>
          <span className="rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[10px] text-blue-300">
            Ducking · −14 LUFS
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="rounded-xl border border-white/[0.07] bg-black/35 p-3 text-xs text-slate-300">
            <div className="flex justify-between">
              <span>Voz</span>
              <span className="font-mono text-blue-300">{Math.round(voiceGain * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={voiceGain}
              onChange={(e) => setVoiceGain(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </label>
          <label className="rounded-xl border border-white/[0.07] bg-black/35 p-3 text-xs text-slate-300">
            <div className="flex justify-between">
              <span>Trilha Musical</span>
              <span className="font-mono text-indigo-300">{Math.round(musicGain * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.6}
              step={0.02}
              value={musicGain}
              onChange={(e) => setMusicGain(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </label>
          <label className="rounded-xl border border-white/[0.07] bg-black/35 p-3 text-xs text-slate-300">
            <div className="flex justify-between">
              <span>Efeitos (SFX)</span>
              <span className="font-mono text-emerald-300">{Math.round(sfxGain * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.0}
              step={0.05}
              value={sfxGain}
              onChange={(e) => setSfxGain(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </label>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <div className="font-mono text-[11px] text-slate-400">
            1080×1920 · H.264 · 30 fps · motor 3D
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="btn-cinema flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
            {exporting ? "Renderizando MP4..." : "Exportar MP4 1080×1920"}
          </button>
        </div>

        {exporting && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between font-mono text-[11px] text-slate-300">
              <span>Renderizando no motor 3D (Chrome headless + ffmpeg)...</span>
              <span>{elapsed}s</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full animate-pulse bg-gradient-to-r from-blue-500 to-indigo-500 transition-all"
                style={{ width: "100%" }}
              />
            </div>
            <p className="text-[11px] text-slate-500">
              O vídeo é renderizado no servidor. Pode levar alguns minutos em 1080×1920.
            </p>
          </div>
        )}

        {savedVideoLoading && !mp4Url && (
          <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Carregando o último vídeo exportado...
          </div>
        )}

        {mp4Url && (
          <div className="mt-5 space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-emerald-300">
                  {exportStats ? "Vídeo MP4 pronto!" : "Último vídeo exportado"}
                </h3>
                {exportStats ? (
                  <p className="font-mono text-[11px] text-slate-400">
                    {exportStats.durationSec}s ({exportStats.frames} quadros) · {exportStats.lufs} LUFS
                  </p>
                ) : (
                  tempos && (
                    <p className="font-mono text-[11px] text-slate-400">
                      {tempos.duracao}s ({tempos.quadros} quadros)
                    </p>
                  )
                )}
              </div>
              <a
                href={mp4Url}
                download={`${slug || "video-3d"}.mp4`}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <Download className="h-4 w-4" /> Baixar MP4
              </a>
            </div>

            <video
              controls
              src={mp4Url}
              className="mx-auto max-h-[380px] rounded-xl border border-white/[0.08] bg-black"
            />

            {sheetUrl && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-slate-400">Prancha de Checagem (32 quadros):</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sheetUrl}
                  alt="Prancha de checagem"
                  className="w-full rounded-lg border border-white/[0.08]"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
