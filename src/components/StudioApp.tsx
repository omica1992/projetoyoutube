"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Cpu,
  Film,
  KeyRound,
  Menu,
  Save,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import {
  ESTILOS_VIDEO,
  EstiloVideoId,
  FormatoId,
  GeminiVoiceId,
  ProjectData,
  ScriptData,
  Storyboard,
  TimingsData,
} from "@/lib/vocabulary";
import StepIdea from "./StepIdea";
import StepScript from "./StepScript";
import StepStoryboard from "./StepStoryboard";
import StepVideo from "./StepVideo";
import StudioViewport from "./StudioViewport";
import { getMediaUrl } from "@/lib/mediaClient";
import { gerarNarracaoCompleta } from "@/lib/ttsClient";

type Etapa = "ideia" | "roteiro" | "storyboard" | "video";

interface OpenCodePreset {
  id: string;
  nome: string;
  badge: string;
  descricao: string;
}

interface AppConfigStatus {
  hasOpenCode: boolean;
  openCodeKeyMask?: string;
  openCodeBaseUrl?: string;
  openCodeModel: string;
  openCodeModels?: string[];
  openCodePresets?: OpenCodePreset[];
  hasGeminiTts: boolean;
  geminiKeyMask?: string;
  geminiTtsModel: string;
  storageMode: "supabase" | "local";
  canEditLocalEnv?: boolean;
}

interface StageProgress {
  step: number;
  total: number;
  label: string;
}

function getProjectStageLabel(p: ProjectData): string {
  if (p.estado?.temVideo) return "vídeo pronto";
  if (p.storyboard) return "storyboard";
  if (p.roteiro) return "roteiro";
  return p.estado?.etapa || "ideia";
}

function PrismLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 21.5V12M12 12L20.5 7.4M12 12L3.5 7.4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

async function consumeSse<T>(
  url: string,
  body: unknown,
  onStage: (p: StageProgress) => void
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || `Erro HTTP ${res.status}`);
  }

  const ctype = res.headers.get("content-type") || "";
  if (!ctype.includes("text/event-stream") || !res.body) {
    return (await res.json()) as T;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let donePayload: T | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() || "";

    for (const chunk of chunks) {
      let eventName = "message";
      let dataLine = "";
      for (const line of chunk.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventName === "stage") {
        onStage(parsed as StageProgress);
      } else if (eventName === "error") {
        throw new Error(parsed.error || "Erro durante a geração.");
      } else if (eventName === "done") {
        donePayload = parsed as T;
      }
    }
  }

  if (!donePayload) throw new Error("Stream encerrado sem resposta final.");
  return donePayload;
}

export default function StudioApp() {
  const [etapa, setEtapa] = useState<Etapa>("ideia");
  const [config, setConfig] = useState<AppConfigStatus | null>(null);
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [slug, setSlug] = useState("");
  const [pedido, setPedido] = useState("");
  const [cenarioCustom, setCenarioCustom] = useState("");
  const [formato, setFormato] = useState<FormatoId>("automatico");
  const [duracaoAlvo, setDuracaoAlvo] = useState(30);
  const [estiloVideo, setEstiloVideo] = useState<EstiloVideoId>("estudio");
  const [roteiro, setRoteiro] = useState<ScriptData | null>(null);
  const [storyboard, setStoryboard] = useState<Storyboard | null>(null);
  const [tempos, setTempos] = useState<TimingsData | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voz, setVoz] = useState<GeminiVoiceId>("Kore");
  const [modeloIA, setModeloIA] = useState<string>("deepseek-v4.1-flash");
  const [providerVoz, setProviderVoz] = useState<string>("");
  const [currentFrame, setCurrentFrame] = useState(0);

  const [loadingScript, setLoadingScript] = useState(false);
  const [loadingStoryboard, setLoadingStoryboard] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [stageProgress, setStageProgress] = useState<StageProgress | null>(null);
  const [statusBanner, setStatusBanner] = useState("");
  const [errorBanner, setErrorBanner] = useState("");

  // Campos locais do modal de chaves
  const [openCodeKeyInput, setOpenCodeKeyInput] = useState("");
  const [openCodeBaseUrlInput, setOpenCodeBaseUrlInput] = useState("https://opencode.ai/zen/go/v1");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [savingKeys, setSavingKeys] = useState(false);
  const [saveKeysMsg, setSaveKeysMsg] = useState("");

  useEffect(() => {
    fetch("/api/config?models=1")
      .then((r) => r.json())
      .then((d: AppConfigStatus) => {
        setConfig(d);
        if (d.openCodeModel) setModeloIA(d.openCodeModel);
        if (d.openCodeBaseUrl) setOpenCodeBaseUrlInput(d.openCodeBaseUrl);
      })
      .catch(() => {});

    refreshProjects();
  }, []);

  async function refreshProjects() {
    try {
      const r = await fetch("/api/projects");
      const d = await r.json();
      if (Array.isArray(d.projects)) setProjects(d.projects);
    } catch {
      // ignora
    }
  }

  async function handleSaveKeys(e: React.FormEvent) {
    e.preventDefault();
    setSavingKeys(true);
    setSaveKeysMsg("");
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openCodeKey: openCodeKeyInput.trim() || undefined,
          openCodeBaseUrl: openCodeBaseUrlInput.trim() || undefined,
          openCodeModel: modeloIA,
          geminiKey: geminiKeyInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar chaves");
      setConfig(data);
      setOpenCodeKeyInput("");
      setGeminiKeyInput("");
      setSaveKeysMsg("Salvo em .env.local com sucesso! Já ativo para os próximos envios.");
    } catch (err) {
      setSaveKeysMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingKeys(false);
    }
  }

  async function ensureProjectSaved(
    nextTitle: string,
    nextPedido: string,
    nextRoteiro: ScriptData | null,
    nextStoryboard: Storyboard | null,
    nextEtapa: Etapa
  ): Promise<string> {
    if (!slug) {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: nextTitle,
          pedido: nextPedido,
          formato,
          cenarioCustom,
          roteiro: nextRoteiro,
          storyboard: nextStoryboard,
          estado: { estiloVideo },
        }),
      });
      const data = await res.json();
      if (data.project?.slug) {
        setSlug(data.project.slug);
        refreshProjects();
        return data.project.slug;
      }
      return "";
    }

    await fetch(`/api/projects/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titulo: nextTitle,
        pedido: nextPedido,
        formato,
        cenarioCustom,
        roteiro: nextRoteiro,
        storyboard: nextStoryboard,
        estado: { etapa: nextEtapa, modeloIA, voz, estiloVideo },
      }),
    }).catch(() => {});
    refreshProjects();
    return slug;
  }

  async function handleGenerateScript() {
    setLoadingScript(true);
    setStatusBanner("");
    setErrorBanner("");
    setStageProgress({ step: 1, total: 4, label: "1/4 · Iniciando planejamento da história..." });
    try {
      const data = await consumeSse<{ roteiro: ScriptData; provider: string; isDemo?: boolean }>(
        "/api/ai/script?stream=1",
        { pedido, duracaoAlvo, modelo: modeloIA, formato, cenarioCustom, estiloVideo },
        (p) => setStageProgress(p)
      );
      setRoteiro(data.roteiro);
      setStatusBanner(`Roteiro gerado via ${data.provider}`);
      await ensureProjectSaved(data.roteiro.titulo, pedido, data.roteiro, storyboard, "roteiro");
      setEtapa("roteiro");
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Erro ao gerar roteiro.");
    } finally {
      setLoadingScript(false);
      setStageProgress(null);
    }
  }

  async function handleWriteManually() {
    setErrorBanner("");
    const tituloBase = pedido.trim() ? pedido.trim().slice(0, 48) : "Minha História 3D";
    const manualScript: ScriptData = {
      titulo: tituloBase,
      estiloVideo,
      frases: [
        pedido.trim() || "Escreva aqui a primeira frase de gancho do seu vídeo.",
        "Desenvolva o conflito ou a curiosidade principal desta cena.",
        "Feche com a virada surpreendente ou conclusão da história.",
      ],
    };
    setRoteiro(manualScript);
    setStatusBanner("Modo manual: edite as frases do seu roteiro.");
    await ensureProjectSaved(manualScript.titulo, pedido, manualScript, storyboard, "roteiro");
    setEtapa("roteiro");
  }

  async function handleGenerateStoryboard() {
    if (!roteiro) return;
    setLoadingStoryboard(true);
    setStatusBanner("");
    setErrorBanner("");
    setStageProgress({
      step: 1,
      total: 5,
      label: "1/5 · Projetando locações 3D, modelos procedurais e fenômenos...",
    });
    try {
      const sbData = await consumeSse<{ storyboard: Storyboard; provider: string; isDemo?: boolean }>(
        "/api/ai/storyboard?stream=1",
        {
          titulo: roteiro.titulo,
          frases: roteiro.frases,
          pedido,
          modelo: modeloIA,
          cenarioCustom,
          estiloVideo,
        },
        (p) => setStageProgress(p)
      );

      setStoryboard(sbData.storyboard);
      const activeSlug = await ensureProjectSaved(
        roteiro.titulo,
        pedido,
        roteiro,
        sbData.storyboard,
        "storyboard"
      );

      // Objetos 3D realistas (Mint CC0): feito depois de salvar porque o slug
      // do projeto só existe agora. O servidor baixa os GLBs, sobe no storage
      // e devolve o storyboard com os props já escalados.
      if (activeSlug) {
        setStageProgress({
          step: 5,
          total: 5,
          label: "5/5 · Escolhendo objetos 3D realistas (carro, árvore, animal...)",
        });
        try {
          const pr = await fetch("/api/props/aplicar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slug: activeSlug,
              texto: [roteiro.titulo, pedido, ...roteiro.frases].filter(Boolean).join(" "),
            }),
          });
          if (pr.ok) {
            const pd = (await pr.json()) as {
              storyboard?: Storyboard;
              adicionados?: number;
              nomes?: string[];
            };
            if (pd.storyboard) setStoryboard(pd.storyboard);
            if (pd.adicionados) {
              setStatusBanner(
                `Storyboard pronto + ${pd.adicionados} objeto(s) 3D realistas: ${(pd.nomes || []).join(", ")}`
              );
            }
          }
        } catch {
          // sem props: o storyboard continua válido
        }
      }

      if (activeSlug) {
        setStageProgress({
          step: 5,
          total: 5,
          label: "5/5 · Sintetizando narração e alinhando tempos por palavra...",
        });
        const r = await gerarNarracaoCompleta(activeSlug, roteiro.frases, voz, (fase) =>
          setStageProgress((p) => (p ? { ...p, label: fase } : p))
        );
        setTempos(r.tempos as typeof tempos);
        setAudioUrl(r.audioUrl);
        setProviderVoz(r.provider);
      }

      setCurrentFrame(0);
      setStatusBanner(`Storyboard (${sbData.provider}) pronto!`);
      setEtapa("storyboard");
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Erro ao gerar storyboard.");
    } finally {
      setLoadingStoryboard(false);
      setStageProgress(null);
    }
  }

  async function handleGenerateVoiceOnly() {
    if (!roteiro) return;
    setLoadingVoice(true);
    setErrorBanner("");
    try {
      const activeSlug =
        slug || (await ensureProjectSaved(roteiro.titulo, pedido, roteiro, storyboard, etapa));
      const r = await gerarNarracaoCompleta(activeSlug, roteiro.frases, voz);
      setTempos(r.tempos as typeof tempos);
      setAudioUrl(r.audioUrl);
      setProviderVoz(r.provider);
      setStatusBanner(`Áudio atualizado (${r.provider})`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Erro ao gerar narração.");
    } finally {
      setLoadingVoice(false);
    }
  }

  function handleEstiloVideoChange(next: EstiloVideoId) {
    setEstiloVideo(next);
    if (next !== "estudio") setDuracaoAlvo(ESTILOS_VIDEO[next].duracao);
  }

  function handleOpenProject(p: ProjectData) {
    setSlug(p.slug);
    setPedido(p.pedido || "");
    setCenarioCustom(p.cenarioCustom || p.storyboard?.cenarioCustom || "");
    if (p.formato) setFormato(p.formato);
    const estiloSalvo = p.estado?.estiloVideo || p.roteiro?.estiloVideo;
    if (estiloSalvo && estiloSalvo in ESTILOS_VIDEO) {
      setEstiloVideo(estiloSalvo as EstiloVideoId);
      if (estiloSalvo !== "estudio") {
        setDuracaoAlvo(ESTILOS_VIDEO[estiloSalvo as EstiloVideoId].duracao);
      }
    }
    setRoteiro(p.roteiro);
    setStoryboard(p.storyboard);
    setTempos(p.tempos);
    setAudioUrl(null);
    if (p.estado?.temAudio) {
      getMediaUrl(p.slug, "voz.wav").then((url) => {
        if (url) setAudioUrl(url);
      });
    }
    setProviderVoz(p.estado?.providerVoz || "");
    if (p.estado?.voz) setVoz(p.estado.voz);
    setCurrentFrame(0);
    setSidebarOpen(false);
    setErrorBanner("");
    if (p.estado?.temVideo && p.storyboard) setEtapa("video");
    else if (p.storyboard) setEtapa("storyboard");
    else if (p.roteiro) setEtapa("roteiro");
    else setEtapa("ideia");
  }

  function handleNewProject() {
    setSlug("");
    setPedido("");
    setCenarioCustom("");
    setFormato("automatico");
    setRoteiro(null);
    setStoryboard(null);
    setTempos(null);
    setAudioUrl(null);
    setCurrentFrame(0);
    setEtapa("ideia");
    setStatusBanner("");
    setErrorBanner("");
    setSidebarOpen(false);
  }

  const activeProject = slug ? projects.find((p) => p.slug === slug) : undefined;

  // A lista pode ficar defasada logo após um export; busca direto no servidor
  // quando o slug ativo não está nela.
  const [loadedProject, setLoadedProject] = useState<ProjectData | null>(null);
  useEffect(() => {
    if (!slug || activeProject) return;
    let cancelled = false;
    fetch(`/api/projects/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.project) setLoadedProject(d.project);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug, activeProject]);

  const currentProject = activeProject ?? (loadedProject?.slug === slug ? loadedProject : undefined);

  const steps: Array<{ id: Etapa; num: number; label: string; enabled: boolean; done: boolean }> = [
    { id: "ideia", num: 1, label: "Ideia", enabled: true, done: Boolean(roteiro) },
    { id: "roteiro", num: 2, label: "Roteiro", enabled: Boolean(roteiro), done: Boolean(storyboard) },
    { id: "storyboard", num: 3, label: "Storyboard", enabled: Boolean(storyboard), done: Boolean(tempos) },
    { id: "video", num: 4, label: "Vídeo", enabled: Boolean(storyboard), done: false },
  ];

  const missingKeys: string[] = [];
  if (config && !config.hasOpenCode) missingKeys.push("OpenCode Go (roteiro/direção IA)");
  if (config && !config.hasGeminiTts) missingKeys.push("Google AI Studio TTS (voz)");

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#0a0d15] to-[#05070b] p-4">
      <div>
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Seus Vídeos
          </span>
          <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
            {projects.length}
          </span>
        </div>

        <button
          type="button"
          onClick={handleNewProject}
          className="btn-cinema mb-3 flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white sm:hidden"
        >
          Novo vídeo <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <div className="max-h-[calc(100vh-250px)] space-y-1.5 overflow-y-auto pr-1">
          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.02] p-4 text-center">
              <Film className="mx-auto h-4 w-4 text-slate-600" />
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                Seus projetos aparecem aqui automaticamente.
              </p>
            </div>
          ) : (
            projects.map((p) => {
              const active = p.slug === slug;
              return (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => handleOpenProject(p)}
                  className={`group relative flex w-full flex-col rounded-xl border px-3 py-2.5 text-left transition-all duration-150 hover:translate-x-0.5 ${
                    active
                      ? "border-blue-500/45 bg-gradient-to-r from-blue-500/15 to-indigo-500/[0.05] text-white shadow-[0_8px_20px_-10px_rgba(59,130,246,0.45)]"
                      : "border-transparent text-slate-300 hover:border-white/[0.07] hover:bg-white/[0.03]"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-blue-400 to-indigo-500 shadow-[0_0_10px_rgba(96,165,250,0.9)]" />
                  )}
                  <p className="truncate text-xs font-semibold">{p.titulo || p.slug}</p>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">{getProjectStageLabel(p)}</span>
                    <span className="text-[10px] text-blue-400 opacity-0 transition group-hover:opacity-100">
                      Abrir →
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Card de status no rodapé */}
      <button
        type="button"
        onClick={() => setShowSettings(true)}
        className="w-full rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 text-left text-[11px] shadow-inner transition hover:border-blue-400/40"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">IA Roteiro</span>
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  config?.hasOpenCode
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                    : "bg-amber-400"
                }`}
              />
              {config?.hasOpenCode ? "OpenCode Go" : "Demo (configurar)"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Voz TTS</span>
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  config?.hasGeminiTts
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                    : "bg-amber-400"
                }`}
              />
              {config?.hasGeminiTts ? "Google Studio" : "Demo (configurar)"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Storage</span>
            <span className="font-mono text-[10px] text-blue-300">
              {config?.storageMode === "supabase" ? "Supabase" : "Local"}
            </span>
          </div>
        </div>
      </button>
    </div>
  );

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-studio-bg text-slate-100">
      {/* Orbs aurora cinematográficos ao fundo */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-aurora-1 absolute -left-24 -top-28 h-[420px] w-[420px] rounded-full bg-blue-600/[0.14] blur-[110px]" />
        <div className="animate-aurora-2 absolute -right-24 top-12 h-[380px] w-[380px] rounded-full bg-indigo-600/[0.12] blur-[110px]" />
      </div>

      {/* Topbar glassmorphism */}
      <header className="sticky top-0 z-30 h-14 border-b border-white/[0.07] bg-[#050609]/80 backdrop-blur-xl">
        <div className="flex h-full items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 hover:text-white lg:hidden"
              title="Menu de vídeos"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white shadow-[0_0_20px_-2px_rgba(79,70,229,0.65)]">
                <PrismLogo className="h-4 w-4" />
              </div>
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate text-sm font-extrabold tracking-tight text-white">Estúdio 3D</h1>
                <span className="hidden rounded-md border border-blue-400/30 bg-blue-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-300 sm:inline">
                  WEBGL
                </span>
              </div>
            </div>
          </div>

          {/* Stepper central */}
          <nav className="hidden items-center gap-1 md:flex">
            {steps.map((s, idx) => {
              const isActive = etapa === s.id;
              return (
                <React.Fragment key={s.id}>
                  <button
                    type="button"
                    disabled={!s.enabled}
                    onClick={() => setEtapa(s.id)}
                    className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                      isActive
                        ? "bg-white/[0.09] text-white ring-1 ring-blue-400/50 shadow-[0_0_20px_-6px_rgba(59,130,246,0.5)]"
                        : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 disabled:opacity-35 disabled:hover:bg-transparent"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        isActive
                          ? "bg-gradient-to-br from-blue-500 to-indigo-500 text-white shadow-sm"
                          : s.done
                          ? "bg-blue-500/20 text-blue-300"
                          : "bg-white/[0.07] text-slate-400"
                      }`}
                    >
                      {s.done && !isActive ? <Check className="h-2.5 w-2.5" /> : s.num}
                    </span>
                    {s.label}
                  </button>
                  {idx < steps.length - 1 && (
                    <span
                      className={`h-px w-5 transition-colors ${
                        s.done ? "bg-gradient-to-r from-blue-500/60 to-indigo-500/60" : "bg-white/[0.08]"
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Ações à direita */}
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-[11px] text-violet-200 sm:flex">
              <Film className="h-3 w-3" />
              Estilo: {ESTILOS_VIDEO[estiloVideo].nome}
            </span>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="hidden items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-[11px] text-slate-300 transition hover:border-blue-400/40 hover:bg-white/[0.06] sm:flex"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  config?.hasOpenCode
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                    : "bg-amber-400"
                }`}
              />
              <Sparkles className="h-3 w-3 text-blue-400" />
              <span>{config?.hasOpenCode ? modeloIA : "Modo Demo"}</span>
            </button>

            <button
              type="button"
              onClick={handleNewProject}
              className="btn-cinema hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white sm:flex"
            >
              Novo vídeo <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 transition hover:border-white/[0.2] hover:text-white"
              title="Configurações"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="h-px w-full bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />
      </header>

      {/* Navegação de etapas para telas pequenas */}
      <nav className="sticky top-14 z-20 flex items-center gap-1 overflow-x-auto border-b border-white/[0.06] bg-[#050609]/90 px-3 py-2 backdrop-blur-xl md:hidden">
        {steps.map((s, idx) => {
          const isActive = etapa === s.id;
          return (
            <React.Fragment key={s.id}>
              <button
                type="button"
                disabled={!s.enabled}
                onClick={() => {
                  setEtapa(s.id);
                  setSidebarOpen(false);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium transition ${
                  isActive
                    ? "bg-white/[0.1] text-white ring-1 ring-blue-400/50"
                    : "text-slate-400 disabled:opacity-35"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full font-mono text-[9px] font-bold ${
                    isActive
                      ? "bg-gradient-to-br from-blue-500 to-indigo-500 text-white"
                      : s.done
                      ? "bg-blue-500/20 text-blue-300"
                      : "bg-white/[0.07] text-slate-400"
                  }`}
                >
                  {s.done && !isActive ? <Check className="h-2.5 w-2.5" /> : s.num}
                </span>
                {s.label}
              </button>
              {idx < steps.length - 1 && (
                <span className={`h-px w-3 shrink-0 ${s.done ? "bg-blue-500/50" : "bg-white/[0.08]"}`} />
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Banner de aviso quando em Modo Demonstração (sem chaves) */}
      {missingKeys.length > 0 && (
        <div className="relative z-20 flex flex-wrap items-center justify-center gap-3 border-b border-amber-500/25 bg-amber-500/[0.08] px-4 py-2 text-xs text-amber-200 backdrop-blur">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            <strong>Modo Demonstração ativo:</strong> falta configurar {missingKeys.join(" e ")}. O roteiro usa exemplos fixos e a narração real só é gerada com a chave do Google AI Studio.
          </span>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-0.5 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/35"
          >
            Configurar Chaves →
          </button>
        </div>
      )}

      {/* Banner de erro real da API */}
      {errorBanner && (
        <div className="relative z-20 flex flex-wrap items-center justify-center gap-3 border-b border-red-500/35 bg-red-950/60 px-4 py-2 text-xs text-red-200 backdrop-blur">
          <span>
            <strong>Erro da API:</strong> {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="rounded-full border border-red-400/40 bg-red-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-red-100 hover:bg-red-500/35"
          >
            Conferir Chaves / Modelo
          </button>
        </div>
      )}

      {statusBanner && !errorBanner && (
        <div className="relative z-20 border-b border-blue-500/20 bg-blue-500/[0.08] px-4 py-1.5 text-center text-xs text-blue-200 backdrop-blur">
          {statusBanner}
        </div>
      )}

      {/* Corpo com Sidebar à esquerda + Área Principal */}
      <div className="relative z-10 flex flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-white/[0.06] lg:block">
          {sidebarContent}
        </aside>

        {sidebarOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-[82vw] max-w-[320px] border-r border-white/[0.08] bg-studio-sidebar shadow-2xl">
              {sidebarContent}
            </div>
            <button
              type="button"
              aria-label="Fechar menu"
              className="flex-1 bg-black/70 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
          </div>
        )}

        <main className="studio-atmosphere flex-1 overflow-y-auto px-3 py-4 sm:px-8 sm:py-6">
          {etapa === "ideia" ? (
            <div className="flex items-start justify-center sm:min-h-[calc(100vh-140px)] sm:items-center">
              <div className="w-full">
                <StepIdea
                  pedido={pedido}
                  onPedidoChange={setPedido}
                  cenarioCustom={cenarioCustom}
                  onCenarioCustomChange={setCenarioCustom}
                  formato={formato}
                  onFormatoChange={setFormato}
                  estiloVideo={estiloVideo}
                  onEstiloVideoChange={handleEstiloVideoChange}
                  duracaoAlvo={duracaoAlvo}
                  onDuracaoChange={setDuracaoAlvo}
                  voz={voz}
                  onVozChange={setVoz}
                  onGenerateScript={handleGenerateScript}
                  onWriteManually={handleWriteManually}
                  loadingScript={loadingScript}
                  stageProgress={stageProgress}
                  modeloIA={modeloIA}
                />
              </div>
            </div>
          ) : (
            <div className="animate-fade-up mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1fr_340px]">
              <div>
                {etapa === "roteiro" && roteiro && (
                  <StepScript
                    roteiro={roteiro}
                    onChange={(next) => {
                      setRoteiro(next);
                      if (slug) {
                        fetch(`/api/projects/${slug}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ titulo: next.titulo, roteiro: next }),
                        }).catch(() => {});
                      }
                    }}
                    onGenerateStoryboard={handleGenerateStoryboard}
                    loadingStoryboard={loadingStoryboard}
                    stageProgress={stageProgress}
                  />
                )}

                {etapa === "storyboard" && storyboard && (
                  <StepStoryboard
                    storyboard={storyboard}
                    tempos={tempos}
                    frases={roteiro?.frases || []}
                    onChange={(next) => {
                      setStoryboard(next);
                      if (slug) {
                        fetch(`/api/projects/${slug}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ storyboard: next }),
                        }).catch(() => {});
                      }
                    }}
                    onSelectFrame={setCurrentFrame}
                    onGoToVideo={() => setEtapa("video")}
                  />
                )}

                {etapa === "video" && storyboard && (
                  <StepVideo
                    slug={slug}
                    storyboard={storyboard}
                    tempos={tempos}
                    audioUrl={audioUrl}
                    voz={voz}
                    onVozChange={setVoz}
                    onGenerateVoice={handleGenerateVoiceOnly}
                    loadingVoice={loadingVoice}
                    providerVoz={providerVoz}
                    temVideo={Boolean(currentProject?.estado?.temVideo)}
                    savedAt={currentProject?.estado?.ultimaExportacao}
                    onVideoSaved={refreshProjects}
                  />
                )}
              </div>

              <aside className="lg:sticky lg:top-20 lg:self-start">
                <StudioViewport
                  storyboard={storyboard}
                  tempos={tempos}
                  audioUrl={audioUrl}
                  currentFrame={currentFrame}
                  onFrameChange={setCurrentFrame}
                />
              </aside>
            </div>
          )}
        </main>
      </div>

      {/* Modal Configurações com Presets + Formulário Seguro de Chaves Locais */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="studio-rim max-h-[90vh] w-full max-w-lg animate-fade-up overflow-y-auto">
            <div className="studio-rim-inner p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-blue-400" />
                  <h3 className="text-sm font-bold text-white">Configurações de IA (OpenCode Go) & Voz</h3>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4 text-xs">
                {config?.canEditLocalEnv && (
                  <form
                    onSubmit={handleSaveKeys}
                    className="space-y-3 rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-4"
                  >
                    <div className="flex items-center gap-2 font-semibold text-blue-200">
                      <KeyRound className="h-4 w-4 text-blue-400" />
                      Conectar Chaves Locais (.env.local)
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      Salvas localmente em <code>.env.local</code> e usadas apenas pelo servidor (nunca enviadas para fora).
                    </p>

                    <div>
                      <label className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span>OPENCODE_API_KEY</span>
                        {config.openCodeKeyMask && (
                          <span className="font-mono text-emerald-400">Atual: {config.openCodeKeyMask}</span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={openCodeKeyInput}
                        onChange={(e) => setOpenCodeKeyInput(e.target.value)}
                        placeholder={
                          config.hasOpenCode
                            ? "Deixe vazio para manter a chave atual ou cole uma nova"
                            : "Cole sua chave do OpenCode Go"
                        }
                        className="studio-input mt-1 w-full rounded-lg px-3 py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        OPENCODE_BASE_URL
                      </label>
                      <input
                        type="text"
                        value={openCodeBaseUrlInput}
                        onChange={(e) => setOpenCodeBaseUrlInput(e.target.value)}
                        className="studio-input mt-1 w-full rounded-lg px-3 py-2 font-mono text-[11px]"
                      />
                    </div>

                    <div>
                      <label className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span>GEMINI_API_KEY (Google AI Studio TTS)</span>
                        {config.geminiKeyMask && (
                          <span className="font-mono text-emerald-400">Atual: {config.geminiKeyMask}</span>
                        )}
                      </label>
                      <input
                        type="password"
                        value={geminiKeyInput}
                        onChange={(e) => setGeminiKeyInput(e.target.value)}
                        placeholder={
                          config.hasGeminiTts
                            ? "Deixe vazio para manter a chave atual ou cole uma nova"
                            : "Cole sua chave do Google AI Studio (AIza...)"
                        }
                        className="studio-input mt-1 w-full rounded-lg px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={savingKeys}
                        className="btn-cinema flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingKeys ? "Salvando..." : "Salvar Chaves no .env.local"}
                      </button>
                      {saveKeysMsg && <span className="text-[11px] text-emerald-300">{saveKeysMsg}</span>}
                    </div>
                  </form>
                )}

                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Perfis Recomendados (OpenCode Go)
                  </span>
                  <div className="mt-2 space-y-2">
                    {(config?.openCodePresets || []).map((preset) => {
                      const active = modeloIA === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setModeloIA(preset.id)}
                          className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                            active
                              ? "border-blue-500/60 bg-blue-500/15 shadow-[0_0_24px_-10px_rgba(59,130,246,0.5)]"
                              : "border-white/[0.08] bg-black/35 hover:border-white/[0.18]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">{preset.nome}</span>
                              <span className="rounded-full border border-blue-400/30 bg-blue-500/15 px-2 py-0.5 font-mono text-[10px] text-blue-300">
                                {preset.badge}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                              {preset.descricao}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-slate-300">{preset.id}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Todos os Modelos Disponíveis na Conta
                  </label>
                  <select
                    value={modeloIA}
                    onChange={(e) => setModeloIA(e.target.value)}
                    className="studio-input mt-1.5 w-full rounded-xl px-3 py-2.5 text-xs"
                  >
                    {(config?.openCodeModels?.length
                      ? config.openCodeModels
                      : ["deepseek-v4.1-flash", "glm-5.3", "deepseek-v4-pro"]
                    ).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
