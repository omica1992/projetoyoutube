"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { CartoonRenderer } from "@/engine/CartoonRenderer";
import { Director, FPS } from "@/engine/Director";
import { Storyboard, TimingsData } from "@/lib/vocabulary";

interface StudioViewportProps {
  storyboard: Storyboard | null;
  tempos: TimingsData | null;
  audioUrl: string | null;
  currentFrame: number;
  onFrameChange: (frame: number) => void;
}

export default function StudioViewport({
  storyboard,
  tempos,
  audioUrl,
  currentFrame,
  onFrameChange,
}: StudioViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<CartoonRenderer | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const frameRef = useRef(currentFrame);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState("");

  frameRef.current = currentFrame;

  const totalFrames = storyboard ? new Director(storyboard, tempos).totalFrames : 90;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !storyboard) return;

    let cancelled = false;
    const renderer = new CartoonRenderer(host);
    rendererRef.current = renderer;
    setEngineReady(false);
    setEngineError("");

    renderer
      .load(storyboard, tempos)
      .then(() => {
        if (cancelled) return;
        setEngineReady(true);
        renderer.renderFrame(frameRef.current);
      })
      .catch((err) => {
        if (cancelled) return;
        setEngineError(err instanceof Error ? err.message : "Falha ao carregar o motor Cartoon.");
      });

    return () => {
      cancelled = true;
      renderer.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
  }, [storyboard, tempos]);

  useEffect(() => {
    const r = rendererRef.current;
    if (!r || !storyboard || !engineReady) return;
    r.renderFrame(currentFrame);
  }, [currentFrame, storyboard, engineReady]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audioRef.current?.pause();
      return;
    }

    const startTime = performance.now();
    const startFrame = frameRef.current >= totalFrames - 1 ? 0 : frameRef.current;

    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = startFrame / FPS;
      audioRef.current.muted = muted;
      audioRef.current.play().catch(() => {});
    }

    const tick = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const nextF = startFrame + Math.floor(elapsedSec * FPS);
      if (nextF >= totalFrames) {
        onFrameChange(0);
        setPlaying(false);
        return;
      }
      onFrameChange(nextF);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, totalFrames, audioUrl, muted, onFrameChange]);

  const activeShotInfo = (() => {
    if (!storyboard) return null;
    const dir = new Director(storyboard, tempos);
    const s = dir.shotAt(currentFrame);
    return {
      index: s.index + 1,
      total: dir.shots.length,
      enq: s.enquadramento,
      acao: s.acao,
    };
  })();

  const curSec = (currentFrame / FPS).toFixed(1);
  const totSec = (totalFrames / FPS).toFixed(1);

  return (
    <div className="studio-rim">
      <div className="studio-rim-inner flex flex-col items-center gap-3.5 p-4">
        <div className="flex w-full items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-blue-400">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.9)]" />
            Live 3D · 30 FPS
          </span>
          {activeShotInfo ? (
            <span className="rounded-md border border-white/[0.08] bg-black/50 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              P{activeShotInfo.index}/{activeShotInfo.total} · {activeShotInfo.enq} · {activeShotInfo.acao}
            </span>
          ) : (
            <span className="text-slate-500">Aguardando cena</span>
          )}
        </div>

        <div className="relative flex w-full max-w-[220px] items-center justify-center aspect-[9/16] sm:max-w-[290px]">
          <div className="animate-pulse-glow pointer-events-none absolute -inset-2 rounded-3xl bg-gradient-to-b from-blue-500/20 via-indigo-500/15 to-violet-600/20 blur-xl" />
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.14] bg-black shadow-[0_24px_55px_-14px_rgba(0,0,0,0.95)]">
            <div className="relative h-[480px] w-[270px] shrink-0 origin-top-left scale-[0.76] overflow-hidden sm:scale-100">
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
            {!storyboard && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
                <p className="font-semibold text-slate-200">Motor Cartoon pronto</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Gere o storyboard para visualizar a prévia 9:16 aqui.
                </p>
              </div>
            )}
            {storyboard && !engineReady && !engineError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/70 text-center text-xs text-slate-300">
                Montando motor Cartoon…
              </div>
            )}
            {engineError && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-4 text-center text-[11px] text-red-300">
                {engineError}
              </div>
            )}
          </div>
        </div>

        {audioUrl && <audio ref={audioRef} src={audioUrl} preload="auto" />}

        <div className="flex w-full flex-col gap-2.5">
          <input
            type="range"
            min={0}
            max={Math.max(1, totalFrames - 1)}
            value={Math.min(currentFrame, totalFrames - 1)}
            onChange={(e) => {
              setPlaying(false);
              onFrameChange(Number(e.target.value));
            }}
            disabled={!storyboard}
            className="h-1.5 w-full cursor-pointer"
          />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!storyboard}
                onClick={() => setPlaying((p) => !p)}
                className="btn-cinema flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "Pausar" : "Tocar"}
              </button>

              <button
                type="button"
                disabled={!storyboard}
                onClick={() => {
                  setPlaying(false);
                  onFrameChange(0);
                }}
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 transition hover:border-white/[0.2] hover:text-white disabled:opacity-40"
                title="Voltar ao início"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 transition hover:border-white/[0.2] hover:text-white"
                title={muted ? "Ativar som" : "Silenciar"}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>

            <span className="font-mono text-xs text-slate-400">
              {curSec}s / {totSec}s
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
