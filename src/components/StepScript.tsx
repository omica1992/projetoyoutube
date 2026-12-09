"use client";

import React from "react";
import { ArrowDown, ArrowUp, Clapperboard, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { FORMATOS, ScriptData } from "@/lib/vocabulary";

interface StageProgress {
  step: number;
  total: number;
  label: string;
}

interface StepScriptProps {
  roteiro: ScriptData;
  onChange: (next: ScriptData) => void;
  onGenerateStoryboard: () => Promise<void>;
  loadingStoryboard: boolean;
  stageProgress?: StageProgress | null;
}

export default function StepScript({
  roteiro,
  onChange,
  onGenerateStoryboard,
  loadingStoryboard,
  stageProgress,
}: StepScriptProps) {
  const totalWords = roteiro.frases.reduce(
    (acc, f) => acc + f.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  const estSeconds = Math.max(3, Math.round(totalWords / 3));

  const updatePhrase = (idx: number, text: string) => {
    const next = [...roteiro.frases];
    next[idx] = text;
    onChange({ ...roteiro, frases: next });
  };

  const addPhrase = () => {
    onChange({ ...roteiro, frases: [...roteiro.frases, "Nova cena da história."] });
  };

  const removePhrase = (idx: number) => {
    if (roteiro.frases.length <= 1) return;
    onChange({ ...roteiro, frases: roteiro.frases.filter((_, i) => i !== idx) });
  };

  const movePhrase = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= roteiro.frases.length) return;
    const next = [...roteiro.frases];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange({ ...roteiro, frases: next });
  };

  return (
    <div className="space-y-5">
      <div className="studio-surface rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">2. Roteiro Narrado</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Cada frase vira um plano 3D sincronizado palavra a palavra com a narração.
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-slate-300">
              {roteiro.frases.length} frases
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-slate-300">
              {totalWords} palavras
            </span>
            <span className="rounded-full border border-blue-500/30 bg-blue-500/15 px-3 py-1 font-semibold text-blue-300">
              ~{estSeconds}s
            </span>
          </div>
        </div>

        <div className="mt-5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Título do Vídeo
          </label>
          <input
            type="text"
            value={roteiro.titulo}
            onChange={(e) => onChange({ ...roteiro, titulo: e.target.value })}
            className="studio-input mt-1.5 w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
          />
        </div>

        {(roteiro.plano || roteiro.formato || roteiro.ganchoNota !== undefined) && (
          <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-blue-300">
                <Sparkles className="h-3.5 w-3.5" />
                Estrutura da História
                {roteiro.formato ? ` · ${FORMATOS[roteiro.formato] || roteiro.formato}` : ""}
              </span>
              {roteiro.ganchoNota !== undefined && (
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  Gancho {roteiro.ganchoNota}/100
                </span>
              )}
            </div>
            {roteiro.plano && (
              <div className="mt-2.5 grid gap-2 text-[11px] text-slate-300 sm:grid-cols-3">
                <div className="rounded-lg bg-black/35 p-2">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Protagonista
                  </span>
                  <span className="line-clamp-2">{roteiro.plano.protagonista}</span>
                </div>
                <div className="rounded-lg bg-black/35 p-2">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Conflito
                  </span>
                  <span className="line-clamp-2">{roteiro.plano.conflito}</span>
                </div>
                <div className="rounded-lg bg-black/35 p-2">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Virada
                  </span>
                  <span className="line-clamp-2">{roteiro.plano.virada}</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          {roteiro.frases.map((frase, i) => {
            const wc = frase.trim().split(/\s+/).filter(Boolean).length;
            return (
              <div
                key={i}
                className="group flex items-start gap-3 rounded-xl border border-white/[0.07] bg-black/35 p-3.5 transition hover:border-white/[0.14]"
              >
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-blue-500/25 bg-blue-500/10 font-mono text-xs font-bold text-blue-300">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="flex-1">
                  <textarea
                    rows={2}
                    value={frase}
                    onChange={(e) => updatePhrase(i, e.target.value)}
                    className="w-full resize-none rounded-lg border border-transparent bg-transparent p-1 text-sm leading-relaxed text-slate-100 focus:border-blue-500/40 focus:bg-black/40 focus:outline-none"
                  />
                  <span className="mt-1 block px-1 font-mono text-[10px] text-slate-500">
                    {wc} palavras · ~{Math.max(1.5, wc / 3).toFixed(1)}s
                  </span>
                </div>
                <div className="flex flex-col gap-1 opacity-75 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => movePhrase(i, -1)}
                    className="rounded-md p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
                    title="Subir"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePhrase(i, 1)}
                    className="rounded-md p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
                    title="Descer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhrase(i)}
                    className="rounded-md p-1 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                    title="Remover frase"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={addPhrase}
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-white/[0.18] hover:bg-white/[0.06]"
          >
            <Plus className="h-4 w-4" /> Adicionar Frase
          </button>

          <button
            type="button"
            disabled={loadingStoryboard || roteiro.frases.length === 0}
            onClick={onGenerateStoryboard}
            className="btn-cinema flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {loadingStoryboard ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Clapperboard className="h-4 w-4" />
            )}
            {loadingStoryboard ? "Montando Storyboard 3D + Voz..." : "Gerar Storyboard 3D + Voz →"}
          </button>
        </div>

        {loadingStoryboard && stageProgress && (
          <div className="mt-4 rounded-xl border border-blue-500/25 bg-blue-500/[0.08] p-3.5 text-xs">
            <div className="flex items-center justify-between text-blue-200">
              <span className="flex items-center gap-2 font-medium">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
                {stageProgress.label}
              </span>
              <span className="font-mono text-[10px] text-blue-300">
                {stageProgress.step}/{stageProgress.total}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
                style={{ width: `${Math.round((stageProgress.step / stageProgress.total) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
