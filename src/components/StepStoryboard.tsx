"use client";

import React, { useEffect, useState } from "react";
import { Box, Camera, RefreshCw, Sparkles, Upload, Users } from "lucide-react";
import { CartoonRenderer } from "@/engine/CartoonRenderer";
import { Director } from "@/engine/Director";
import { StudioRenderer } from "@/engine/StudioRenderer";
import {
  ACOES,
  ACOES_ELEMENTO,
  ATIVIDADES,
  ActorDef,
  CENARIOS,
  CLIMAS,
  CenarioId,
  ClimaId,
  EFEITOS,
  ENQUADRAMENTOS,
  ESTILOS_VISUAIS,
  EXPRESSOES,
  EstiloVisualId,
  LUZES,
  MOVIMENTOS,
  OBJETOS,
  Shot,
  Storyboard,
  TimingsData,
} from "@/lib/vocabulary";

interface StepStoryboardProps {
  storyboard: Storyboard;
  tempos: TimingsData | null;
  frases: string[];
  onChange: (next: Storyboard) => void;
  onSelectFrame: (frame: number) => void;
  onGoToVideo: () => void;
}

export default function StepStoryboard({
  storyboard,
  tempos,
  frases,
  onChange,
  onSelectFrame,
  onGoToVideo,
}: StepStoryboardProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [renderingThumbs, setRenderingThumbs] = useState(false);

  const dir = new Director(storyboard, tempos);
  const selectedShot = storyboard.planos[selectedIdx] || storyboard.planos[0];

  const generateThumbnails = async () => {
    setRenderingThumbs(true);
    const host = document.createElement("div");
    host.style.cssText =
      "position:fixed;left:-20000px;top:0;width:1080px;height:1920px;opacity:0;pointer-events:none;overflow:hidden";
    document.body.appendChild(host);
    const motor = new CartoonRenderer(host);
    try {
      await motor.load(storyboard, tempos);
      const list = dir.shots.map((s) => {
        const mid = Math.floor((s.startFrame + s.endFrame) / 2);
        motor.renderFrame(mid);
        return motor.getCanvas().toDataURL("image/jpeg", 0.72);
      });
      setThumbs(list);
    } catch {
      // fallback: motor 3D interno, caso o motor Cartoon não carregue
      const offscreen = new StudioRenderer(undefined, 0.25);
      try {
        offscreen.load(storyboard, tempos);
        setThumbs(
          dir.shots.map((s) => {
            const mid = Math.floor((s.startFrame + s.endFrame) / 2);
            return offscreen.renderDataUrl(mid, 0.72);
          })
        );
      } finally {
        offscreen.dispose();
      }
    } finally {
      motor.dispose();
      host.remove();
      setRenderingThumbs(false);
    }
  };

  useEffect(() => {
    generateThumbnails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyboard.cenario, storyboard.estiloVisual, storyboard.planos.length]);

  const updateShot = (idx: number, patch: Partial<Shot>) => {
    const planos = storyboard.planos.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChange({ ...storyboard, planos });
  };

  const updateActor = (idx: number, patch: Partial<ActorDef> & { ficha?: Partial<ActorDef["ficha"]> }) => {
    const elenco = storyboard.elenco.map((a, i) =>
      i === idx ? { ...a, ...patch, ficha: { ...a.ficha, ...(patch.ficha || {}) } } : a
    );
    onChange({ ...storyboard, elenco });
  };

  const handleGlbUpload = (actorIdx: number, file: File | undefined) => {
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    updateActor(actorIdx, { ficha: { glbUrl: blobUrl } });
  };

  return (
    <div className="space-y-5">
      {/* Configurações globais da cena 3D */}
      <div className="studio-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">3. Storyboard & Direção 3D</h2>
            <p className="text-xs text-slate-400">
              Ajuste câmeras, iluminação, atividades 3D e modelos do elenco em cada plano.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={generateThumbnails}
              disabled={renderingThumbs}
              className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/[0.18]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${renderingThumbs ? "animate-spin" : ""}`} />
              Atualizar Prévias
            </button>
            <button
              type="button"
              onClick={onGoToVideo}
              className="btn-cinema rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              Exportar Vídeo →
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Cenário 3D</label>
            <select
              value={storyboard.cenario}
              onChange={(e) => onChange({ ...storyboard, cenario: e.target.value as CenarioId })}
              className="studio-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
            >
              {Object.entries(CENARIOS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Clima (Trilha)
            </label>
            <select
              value={storyboard.clima}
              onChange={(e) => onChange({ ...storyboard, clima: e.target.value as ClimaId })}
              className="studio-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
            >
              {Object.entries(CLIMAS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Estilo Visual
            </label>
            <select
              value={storyboard.estiloVisual}
              onChange={(e) => onChange({ ...storyboard, estiloVisual: e.target.value as EstiloVisualId })}
              className="studio-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
            >
              {Object.entries(ESTILOS_VISUAIS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Legenda</label>
            <select
              value={!storyboard.legenda ? "off" : storyboard.legendaEstilo || "palavra"}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "off") onChange({ ...storyboard, legenda: false });
                else onChange({ ...storyboard, legenda: true, legendaEstilo: v as "palavra" | "bloco" });
              }}
              className="studio-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
            >
              <option value="palavra">1 palavra destaque</option>
              <option value="bloco">Bloco dinâmico</option>
              <option value="off">Sem legenda</option>
            </select>
          </div>
        </div>

        {(storyboard.cenarioCustom ||
          (storyboard.lugares && storyboard.lugares.length > 0) ||
          (storyboard.modelosCustom && storyboard.modelosCustom.length > 0) ||
          (storyboard.fenomenos && storyboard.fenomenos.length > 0)) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-slate-400">
            {storyboard.cenarioCustom && (
              <span className="rounded-lg border border-blue-500/25 bg-blue-500/10 px-2.5 py-1 text-blue-200">
                Sob medida: {storyboard.cenarioCustom}
              </span>
            )}
            {storyboard.lugares?.map((l) => (
              <span key={l.id} className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1">
                Locação: <strong className="text-slate-200">{l.nome}</strong> ({l.cenario})
              </span>
            ))}
            {storyboard.modelosCustom && storyboard.modelosCustom.length > 0 && (
              <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-violet-200">
                +{storyboard.modelosCustom.length} modelo(s) 3D procedural(is)
              </span>
            )}
            {storyboard.fenomenos && storyboard.fenomenos.length > 0 && (
              <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-cyan-200">
                +{storyboard.fenomenos.length} fenômeno(s) 3D
              </span>
            )}
          </div>
        )}
      </div>

      {storyboard.avisos && storyboard.avisos.length > 0 && (
        <div className="studio-surface rounded-2xl border border-amber-500/25 bg-amber-500/[0.04] p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            QA do storyboard · {storyboard.avisos.length} ajuste(s) automático(s)
          </p>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-300">
            {storyboard.avisos.slice(0, 6).map((a, i) => (
              <li key={i} className="flex gap-1.5">
                <span className="text-amber-400">•</span>
                <span>{a}</span>
              </li>
            ))}
            {storyboard.avisos.length > 6 && (
              <li className="text-slate-500">+ {storyboard.avisos.length - 6} ajuste(s)...</li>
            )}
          </ul>
          <p className="mt-2 text-[10px] text-slate-500">
            O sistema já aplicou as correções de locação, evento e foco. Revise as correções criativas
            (atividade/objeto) antes de exportar.
          </p>
        </div>
      )}

      {storyboard.props && storyboard.props.length > 0 && (
        <div className="studio-surface rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.03] p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Objetos 3D reais (Mint CC0) — {storyboard.props.length}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {storyboard.props.map((p, i) => (
              <span
                key={`${p.nome}-${i}`}
                className="rounded-full border border-emerald-400/20 bg-black/30 px-2.5 py-1 text-[11px] text-slate-200"
                title={p.glbUrl}
              >
                {p.nome}
                {p.altura ? <span className="text-slate-500"> · {p.altura} m</span> : null}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            Modelos PBR realistas escolhidos a partir das palavras da história, com escala em metros.
          </p>
        </div>
      )}

      {/* Elenco 3D */}
      <div className="studio-surface rounded-2xl p-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Users className="h-4 w-4 text-blue-400" />
          Elenco 3D Rigado (personalize ou importe .GLB)
        </div>
        <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
          {storyboard.elenco.map((ator, idx) => (
            <div
              key={ator.id}
              className="rounded-xl border border-white/[0.07] bg-black/35 p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={ator.nome}
                  onChange={(e) => updateActor(idx, { nome: e.target.value })}
                  className="studio-input min-w-0 flex-1 rounded-lg px-2.5 py-1 font-semibold sm:w-36 sm:flex-none"
                />
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition hover:bg-indigo-500/25">
                  <Upload className="h-3 w-3" />
                  {ator.ficha.glbUrl ? "GLB ativo" : "Importar .GLB"}
                  <input
                    type="file"
                    accept=".glb,.gltf"
                    className="hidden"
                    onChange={(e) => handleGlbUpload(idx, e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  Camisa
                  <input
                    type="color"
                    value={ator.ficha.camisa || "#3b82f6"}
                    onChange={(e) => updateActor(idx, { ficha: { camisa: e.target.value } })}
                    className="h-5 w-6 cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  Pele
                  <input
                    type="color"
                    value={ator.ficha.pele || "#f2c6a0"}
                    onChange={(e) => updateActor(idx, { ficha: { pele: e.target.value } })}
                    className="h-5 w-6 cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                </label>
                <select
                  value={ator.ficha.chapeu || "nenhum"}
                  onChange={(e) =>
                    updateActor(idx, {
                      ficha: { chapeu: e.target.value as ActorDef["ficha"]["chapeu"] },
                    })
                  }
                  className="studio-input rounded-lg px-2 py-1 text-[11px]"
                >
                  {["nenhum", "gorro", "cartola", "coroa", "capacete", "chef", "mago", "chapeu"].map((h) => (
                    <option key={h} value={h}>
                      Chapéu: {h}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(ator.ficha.oculos)}
                    onChange={(e) => updateActor(idx, { ficha: { oculos: e.target.checked } })}
                    className="accent-blue-500"
                  />
                  Óculos
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Timeline visual de planos + Inspetor */}
      <div className="studio-surface rounded-2xl p-5">
        <div className="mb-3.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Camera className="h-4 w-4 text-blue-400" />
          Timeline de Planos (selecione para editar e visualizar no palco 3D)
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2">
          {storyboard.planos.map((plano, idx) => {
            const shotWin = dir.shots[idx];
            const isSel = idx === selectedIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  if (shotWin) onSelectFrame(Math.floor((shotWin.startFrame + shotWin.endFrame) / 2));
                }}
                className={`group flex w-28 shrink-0 flex-col overflow-hidden rounded-xl border text-left transition-all duration-200 ${
                  isSel
                    ? "scale-[1.02] border-blue-400 bg-blue-500/10 ring-2 ring-blue-500/45 shadow-[0_14px_30px_-10px_rgba(59,130,246,0.45)]"
                    : "border-white/[0.08] bg-black/45 hover:-translate-y-0.5 hover:border-white/[0.22]"
                }`}
              >
                <div className="relative aspect-[9/16] w-full bg-black">
                  {thumbs[idx] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbs[idx]} alt={`Plano ${idx + 1}`} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center font-mono text-[10px] text-slate-500">
                      Plano {idx + 1}
                    </div>
                  )}
                  <div className="absolute left-1.5 right-1.5 top-1.5 flex items-center justify-between rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white backdrop-blur-md">
                    <span className="text-blue-300">#{idx + 1}</span>
                    <span className="truncate">{plano.enquadramento}</span>
                  </div>
                </div>
                <div className="p-2">
                  {plano.palavra && (
                    <span className="mb-1 inline-block rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[9px] text-indigo-300">
                      corte: &ldquo;{plano.palavra}&rdquo;
                    </span>
                  )}
                  <p className="line-clamp-2 text-[10px] leading-snug text-slate-300">
                    {frases[plano.frase] || `Frase ${plano.frase + 1}`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Inspetor detalhado do plano selecionado */}
        {selectedShot && (
          <div className="mt-4 rounded-xl border border-white/[0.08] bg-black/40 p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <span className="text-xs font-semibold text-blue-300">
                Plano #{selectedIdx + 1}: &ldquo;{frases[selectedShot.frase] || ""}&rdquo;
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(selectedShot.virada)}
                  onChange={(e) => updateShot(selectedIdx, { virada: e.target.checked })}
                  className="accent-blue-500"
                />
                <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                Plano de Virada
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Enquadramento
                </label>
                <select
                  value={selectedShot.enquadramento}
                  onChange={(e) =>
                    updateShot(selectedIdx, { enquadramento: e.target.value as Shot["enquadramento"] })
                  }
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {ENQUADRAMENTOS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Movimento de Câmera
                </label>
                <select
                  value={selectedShot.movimento}
                  onChange={(e) => updateShot(selectedIdx, { movimento: e.target.value as Shot["movimento"] })}
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {MOVIMENTOS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Foco Principal
                </label>
                <select
                  value={selectedShot.foco}
                  onChange={(e) => updateShot(selectedIdx, { foco: e.target.value })}
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {storyboard.elenco.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ação 3D</label>
                <select
                  value={selectedShot.acao}
                  onChange={(e) => updateShot(selectedIdx, { acao: e.target.value as Shot["acao"] })}
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {ACOES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Expressão</label>
                <select
                  value={selectedShot.expressoes?.[selectedShot.foco] || "neutro"}
                  onChange={(e) =>
                    updateShot(selectedIdx, {
                      expressoes: {
                        ...selectedShot.expressoes,
                        [selectedShot.foco]: e.target.value as Shot["expressoes"][string],
                      },
                    })
                  }
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {EXPRESSOES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Iluminação
                </label>
                <select
                  value={selectedShot.luz}
                  onChange={(e) => updateShot(selectedIdx, { luz: e.target.value as Shot["luz"] })}
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {LUZES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Efeito 3D</label>
                <select
                  value={selectedShot.efeito}
                  onChange={(e) => updateShot(selectedIdx, { efeito: e.target.value as Shot["efeito"] })}
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {EFEITOS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Objeto na Mão
                </label>
                <select
                  value={selectedShot.objeto || ""}
                  onChange={(e) =>
                    updateShot(selectedIdx, {
                      objeto: (e.target.value || null) as Shot["objeto"],
                    })
                  }
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="">Nenhum</option>
                  {OBJETOS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Atividade 3D (prop)
                </label>
                <select
                  value={selectedShot.atividade || "nenhuma"}
                  onChange={(e) =>
                    updateShot(selectedIdx, { atividade: e.target.value as Shot["atividade"] })
                  }
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {ATIVIDADES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Texto na Tela
                </label>
                <input
                  type="text"
                  value={selectedShot.texto || ""}
                  onChange={(e) => updateShot(selectedIdx, { texto: e.target.value || undefined })}
                  placeholder="Ex.: A VIRADA!"
                  className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>

              {storyboard.lugares && storyboard.lugares.length > 0 && (
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Locação (Lugar)
                  </label>
                  <select
                    value={selectedShot.lugar || storyboard.lugares[0].id}
                    onChange={(e) => updateShot(selectedIdx, { lugar: e.target.value })}
                    className="studio-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    {storyboard.lugares.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {storyboard.elementos.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-xs">
                <Box className="h-3.5 w-3.5 text-blue-400" />
                <span className="text-slate-400">Evento no cenário:</span>
                <select
                  value={selectedShot.eventos?.[0]?.elemento || ""}
                  onChange={(e) => {
                    const el = e.target.value;
                    updateShot(selectedIdx, {
                      eventos: el ? [{ elemento: el, acao: selectedShot.eventos?.[0]?.acao || "balancar" }] : [],
                    });
                  }}
                  className="studio-input rounded-lg px-2.5 py-1 text-xs"
                >
                  <option value="">Nenhum elemento</option>
                  {storyboard.elementos.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.id} ({el.tipo})
                    </option>
                  ))}
                </select>

                {selectedShot.eventos?.[0]?.elemento && (
                  <select
                    value={selectedShot.eventos[0].acao}
                    onChange={(e) =>
                      updateShot(selectedIdx, {
                        eventos: [
                          {
                            elemento: selectedShot.eventos![0].elemento,
                            acao: e.target.value as (typeof ACOES_ELEMENTO)[number],
                          },
                        ],
                      })
                    }
                    className="studio-input rounded-lg px-2.5 py-1 text-xs"
                  >
                    {ACOES_ELEMENTO.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
