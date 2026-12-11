"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Clapperboard, Lightbulb, Loader2, PenLine, Sparkles } from "lucide-react";
import {
  ESTILOS_VIDEO,
  EstiloVideoId,
  FORMATOS,
  FormatoId,
  GeminiVoiceId,
  IdeaItem,
  VOZES_GEMINI,
} from "@/lib/vocabulary";

interface StageProgress {
  step: number;
  total: number;
  label: string;
}

interface StepIdeaProps {
  pedido: string;
  onPedidoChange: (v: string) => void;
  cenarioCustom: string;
  onCenarioCustomChange: (v: string) => void;
  formato: FormatoId;
  onFormatoChange: (f: FormatoId) => void;
  estiloVideo: EstiloVideoId;
  onEstiloVideoChange: (e: EstiloVideoId) => void;
  duracaoAlvo: number;
  onDuracaoChange: (d: number) => void;
  voz: GeminiVoiceId;
  onVozChange: (v: GeminiVoiceId) => void;
  onGenerateScript: () => Promise<void>;
  onWriteManually: () => void;
  loadingScript: boolean;
  stageProgress?: StageProgress | null;
  modeloIA?: string;
}

const SUGESTOES_POOL = [
  {
    tag: "Comédia · Neon",
    tagClass: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25",
    texto: "a faxineira da academia que humilhou o campeão de peso sem querer",
    cenario: "academia moderna com halteres e iluminação neon",
  },
  {
    tag: "Suspense · Vintage",
    tagClass: "text-amber-300 bg-amber-500/10 border-amber-500/25",
    texto: "o relojoeiro que atrasou todos os relógios da cidade em sete minutos e salvou o trem",
    cenario: "oficina antiga de relógios com lareira e mesa de madeira",
  },
  {
    tag: "Sci-Fi · Hackers",
    tagClass: "text-cyan-300 bg-cyan-500/10 border-cyan-500/25",
    texto: "colocaram um exército de inteligências artificiais hackers para disputar contra humanos",
    cenario: "sala de comando escura com computadores e telas brilhando",
  },
  {
    tag: "Mistério · Costa",
    tagClass: "text-violet-300 bg-violet-500/10 border-violet-500/25",
    texto: "um faroleiro solitário que apaga a luz do farol toda meia-noite para esconder um segredo",
    cenario: "penhasco à beira-mar com farol e tempestade",
  },
  {
    tag: "Corrida · Cidade",
    tagClass: "text-sky-300 bg-sky-500/10 border-sky-500/25",
    texto: "o entregador que atravessou a cidade em nove minutos porque o app calculou a rota errada",
    cenario: "avenida movimentada ao amanhecer com motos e prédios",
  },
  {
    tag: "Comédia · Casa",
    tagClass: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25",
    texto: "o cachorro que aprendeu a abrir a geladeira e virou sócio da família",
    cenario: "cozinha aconchegante com geladeira, azulejos e mesa posta",
  },
  {
    tag: "Escola · Reviravolta",
    tagClass: "text-blue-300 bg-blue-500/10 border-blue-500/25",
    texto: "a professora que provou que o dever de casa era impossível usando uma régua e um espelho",
    cenario: "sala de aula antiga com lousa, carteiras e janelas grandes",
  },
  {
    tag: "História real · Campo",
    tagClass: "text-rose-300 bg-rose-500/10 border-rose-500/25",
    texto: "o mecânico que consertou um trator com uma colher de sopa no meio da plantação",
    cenario: "oficina rural com trator, ferramentas e poeira no ar",
  },
  {
    tag: "Cidade · Absurdo",
    tagClass: "text-amber-300 bg-amber-500/10 border-amber-500/25",
    texto: "a cidade inteira parou porque um semáforo ficou verde para sempre",
    cenario: "cruzamento urbano movimentado com prédios, carros e faixas",
  },
  {
    tag: "Curiosidade · Padaria",
    tagClass: "text-orange-300 bg-orange-500/10 border-orange-500/25",
    texto: "o padeiro que assou o pão mais caro do mundo por causa de um erro na receita",
    cenario: "padaria de bairro com forno a lenha, vitrine e farinha no ar",
  },
  {
    tag: "Fazenda · Desfile",
    tagClass: "text-lime-300 bg-lime-500/10 border-lime-500/25",
    texto: "a vaca que fugiu da fazenda e foi parar no meio do desfile da cidade",
    cenario: "rua de desfile com multidão, faixas e fazenda ao fundo",
  },
  {
    tag: "Mistério · Mar",
    tagClass: "text-violet-300 bg-violet-500/10 border-violet-500/25",
    texto: "o pescador que fisgou um baú com uma carta de cem anos dentro",
    cenario: "cais de madeira ao pôr do sol com barco, mar e gaivotas",
  },
  {
    tag: "Obra · Descoberta",
    tagClass: "text-amber-300 bg-amber-500/10 border-amber-500/25",
    texto: "o pedreiro que achou um túnel embaixo do banheiro da obra",
    cenario: "canteiro de obra com andaimes, brita e um buraco no chão",
  },
  {
    tag: "Sci-Fi · Órbita",
    tagClass: "text-cyan-300 bg-cyan-500/10 border-cyan-500/25",
    texto: "o astronauta que perdeu a chave de fenda no espaço e resolveu com fita adesiva",
    cenario: "estação espacial com painéis, cabos e janela para a Terra",
  },
  {
    tag: "Biblioteca · Segredo",
    tagClass: "text-violet-300 bg-violet-500/10 border-violet-500/25",
    texto: "a bibliotecária que escondeu o livro mais perigoso da cidade atrás de um dicionário",
    cenario: "biblioteca antiga com estantes altas, escada e luz âmbar",
  },
  {
    tag: "Noite · Mistério",
    tagClass: "text-sky-300 bg-sky-500/10 border-sky-500/25",
    texto: "o taxista que sabia o nome de todos os passageiros antes de eles entrarem",
    cenario: "rua noturna com táxi amarelo, neblina e letreiros",
  },
];

function sortearSugestoes(quantas = 4) {
  const copia = [...SUGESTOES_POOL];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, quantas);
}

function HeroEmblem() {
  return (
    <div className="relative mx-auto mb-5 hidden h-16 w-16 items-center justify-center animate-float-slow sm:flex">
      <div className="animate-pulse-glow absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500/45 to-violet-600/45 blur-xl" />
      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-br from-blue-500 via-indigo-600 to-violet-600 text-white shadow-[0_14px_34px_-6px_rgba(79,70,229,0.75)]">
        <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
          <path
            d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M12 21.5V12M12 12L20.5 7.4M12 12L3.5 7.4" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

export default function StepIdea({
  pedido,
  onPedidoChange,
  cenarioCustom,
  onCenarioCustomChange,
  formato,
  onFormatoChange,
  estiloVideo,
  onEstiloVideoChange,
  duracaoAlvo,
  onDuracaoChange,
  voz,
  onVozChange,
  onGenerateScript,
  onWriteManually,
  loadingScript,
  stageProgress,
  modeloIA,
}: StepIdeaProps) {
  const [ideias, setIdeias] = useState<IdeaItem[]>([]);
  const [loadingIdeias, setLoadingIdeias] = useState(false);
  const [sugestoes, setSugestoes] = useState(() => SUGESTOES_POOL.slice(0, 4));

  useEffect(() => {
    setSugestoes(sortearSugestoes());
  }, []);
  const [providerMsg, setProviderMsg] = useState("");
  const [ideiasErro, setIdeiasErro] = useState("");

  async function handleGenerateIdeas() {
    setLoadingIdeias(true);
    setIdeiasErro("");
    try {
      const res = await fetch("/api/ai/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tema: pedido || "histórias virais e curiosas",
          modelo: modeloIA,
          formato,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Erro HTTP ${res.status}`);
      if (Array.isArray(data.ideias)) {
        setIdeias(data.ideias);
        setProviderMsg(data.provider || "");
      }
    } catch (err) {
      setIdeiasErro(err instanceof Error ? err.message : "Falha ao gerar ideias.");
    } finally {
      setLoadingIdeias(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center py-2 animate-fade-up">
      {/* Hero Cinematográfico */}
      <div className="text-center">
        <HeroEmblem />

        <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-500/[0.08] px-3.5 py-1 text-[11px] font-medium text-blue-300 shadow-[0_0_24px_-8px_rgba(59,130,246,0.5)]">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.9)]" />
          Estúdio 3D · Vertical 1080×1920
        </div>

        <h2 className="mt-3 bg-gradient-to-b from-white via-blue-50 to-indigo-300/90 bg-clip-text text-[26px] font-extrabold leading-tight tracking-tight text-transparent sm:mt-4 sm:text-5xl sm:leading-[1.1]">
          Que história 3D vamos animar hoje?
        </h2>
        <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-slate-400">
          Descreva a ideia e, se quiser, o cenário com as suas palavras. Cada história ganha cenário 3D sob
          medida, personagens rigados e direção própria.
        </p>
      </div>

      {/* sugestões sorteadas com badges temáticas */}
      <div className="mt-7 flex w-full items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Sugestões rápidas
        </span>
        <button
          type="button"
          onClick={() => setSugestoes(sortearSugestoes())}
          className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-slate-400 transition hover:border-white/25 hover:text-white"
        >
          <Sparkles className="h-3 w-3" /> Trocar
        </button>
      </div>
      <div className="mt-2.5 grid w-full gap-2.5 sm:grid-cols-2">
        {sugestoes.map((item) => (
          <button
            key={item.texto}
            type="button"
            onClick={() => {
              onPedidoChange(item.texto);
              onCenarioCustomChange(item.cenario);
            }}
            className="group flex flex-col items-start gap-2 rounded-xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.015] p-3.5 text-left shadow-[0_10px_28px_-16px_rgba(0,0,0,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/45 hover:from-blue-500/[0.09] hover:to-indigo-500/[0.03] hover:shadow-[0_14px_32px_-12px_rgba(59,130,246,0.3)]"
          >
            <div className="flex w-full items-center justify-between">
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${item.tagClass}`}
              >
                {item.tag}
              </span>
              <Sparkles className="h-3.5 w-3.5 text-slate-500 transition group-hover:text-blue-400" />
            </div>
            <span className="text-xs leading-relaxed text-slate-300 transition group-hover:text-white">
              {item.texto}
            </span>
          </button>
        ))}
      </div>

      {/* Composer Unificado com Rim-Light Especular */}
      <div className="studio-rim mt-7 w-full">
        <div className="studio-rim-inner p-5">
          <textarea
            value={pedido}
            onChange={(e) => onPedidoChange(e.target.value)}
            rows={3}
            placeholder="Descreva o vídeo que você quer. Ex.: o entregador que atravessou a cidade em nove minutos por causa de uma rota errada"
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-white placeholder:text-slate-500 focus:outline-none"
          />

          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-black/45 px-3.5 py-2.5 shadow-inner focus-within:border-blue-500/45">
            <Clapperboard className="h-3.5 w-3.5 shrink-0 text-blue-400/80" />
            <input
              type="text"
              value={cenarioCustom}
              onChange={(e) => onCenarioCustomChange(e.target.value)}
              placeholder="Cenário sob medida (opcional): ex.: oficina antiga de relógios com lareira, base em Marte com foguete, academia neon..."
              className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          {/* Barra de opções e ações */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Formato
                </span>
                <select
                  value={formato}
                  onChange={(e) => onFormatoChange(e.target.value as FormatoId)}
                  className="studio-input rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {Object.entries(FORMATOS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Estilo
                </span>
                <select
                  value={estiloVideo}
                  onChange={(e) => onEstiloVideoChange(e.target.value as EstiloVideoId)}
                  className="studio-input rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {Object.entries(ESTILOS_VIDEO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.nome}
                    </option>
                  ))}
                </select>
              </label>

              {/* Duração em pílulas táteis */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Duração
                </span>
                <div className="flex items-center rounded-lg border border-white/[0.08] bg-black/50 p-0.5">
                  {[30, 60, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled
                      onClick={() => onDuracaoChange(d)}
                      className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition ${
                        duracaoAlvo === d
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      } disabled:cursor-not-allowed disabled:opacity-45`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Voz</span>
                <select
                  value={voz}
                  onChange={(e) => onVozChange(e.target.value as GeminiVoiceId)}
                  className="studio-input max-w-[160px] truncate rounded-lg px-2.5 py-1.5 text-xs"
                >
                  {VOZES_GEMINI.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nome}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="mt-2 rounded-lg border border-violet-500/25 bg-violet-500/[0.06] px-3 py-2 text-[11px] leading-relaxed text-violet-200">
              <strong>{ESTILOS_VIDEO[estiloVideo].nome}:</strong>{" "}
              {ESTILOS_VIDEO[estiloVideo].descricao} Estrutura: {ESTILOS_VIDEO[estiloVideo].estrutura}.
            </p>

            <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
              <button
                type="button"
                disabled={loadingIdeias}
                onClick={handleGenerateIdeas}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:border-white/[0.2] hover:bg-white/[0.07] disabled:opacity-40 sm:justify-start sm:py-2"
              >
                {loadingIdeias ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Lightbulb className="h-3.5 w-3.5 text-blue-400" />
                )}
                10 ideias
              </button>

              <button
                type="button"
                onClick={onWriteManually}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-white/[0.2] hover:bg-white/[0.09] sm:justify-start sm:py-2"
              >
                <PenLine className="h-3.5 w-3.5" />
                Eu escrevo o roteiro
              </button>

              <button
                type="button"
                disabled={!pedido.trim() || loadingScript}
                onClick={onGenerateScript}
                className="btn-cinema flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40 sm:py-2"
              >
                {loadingScript ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {loadingScript ? "Gerando roteiro..." : "IA escreve o roteiro"}
                {!loadingScript && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {loadingScript && stageProgress && (
            <div className="mt-3.5 rounded-xl border border-blue-500/25 bg-blue-500/[0.08] p-3 text-xs">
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

      {ideiasErro && (
        <div className="mt-4 w-full rounded-xl border border-red-500/35 bg-red-950/50 p-3 text-xs text-red-200">
          <strong>Erro ao gerar ideias:</strong> {ideiasErro}
        </div>
      )}

      {/* Lista das 10 ideias */}
      {ideias.length > 0 && (
        <div className="studio-surface mt-6 w-full animate-fade-up rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">10 Ideias Geradas (clique para aplicar)</span>
            {providerMsg && <span className="font-mono text-[10px] text-slate-400">{providerMsg}</span>}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {ideias.map((ideia, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onPedidoChange(`${ideia.titulo}: ${ideia.gancho} (${ideia.virada})`);
                  if (ideia.formato && ideia.formato in FORMATOS) {
                    onFormatoChange(ideia.formato);
                  }
                }}
                className="flex flex-col gap-1.5 rounded-xl border border-white/[0.07] bg-black/40 p-3.5 text-left text-xs leading-relaxed text-slate-200 transition hover:-translate-y-0.5 hover:border-blue-500/50 hover:bg-blue-500/[0.08]"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    <span className="mr-1.5 font-mono text-[11px] font-bold text-blue-400">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {ideia.titulo}
                  </span>
                  <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[9px] text-slate-400">
                    {FORMATOS[ideia.formato] || ideia.formato}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">{ideia.gancho}</p>
                {ideia.virada && (
                  <p className="text-[10px] text-blue-300/85">Virada: {ideia.virada}</p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
