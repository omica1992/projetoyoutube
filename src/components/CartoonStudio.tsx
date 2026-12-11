"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Film,
  Loader2,
  Menu,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import CartoonScriptCard from "./CartoonScriptCard";
import StepStoryboard from "./StepStoryboard";
import StepVideo from "./StepVideo";
import { getMediaUrl } from "@/lib/mediaClient";
import { gerarNarracaoCompleta } from "@/lib/ttsClient";
import {
  ESTILOS_VIDEO,
  EstiloVideoId,
  normalizarEstiloVideo,
  FORMATOS,
  FormatoId,
  GeminiVoiceId,
  IdeaItem,
  ProjectData,
  ScriptData,
  Storyboard,
  TimingsData,
  VOZES_GEMINI,
} from "@/lib/vocabulary";

type Etapa = "ideia" | "roteiro" | "storyboard" | "video";

interface AppConfigStatus {
  hasOpenCode: boolean;
  openCodeKeyMask?: string;
  openCodeBaseUrl?: string;
  openCodeModel: string;
  openCodeModels?: string[];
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

interface ActiveTask {
  label: string;
  detail?: string;
  step?: number;
  total?: number;
}

async function consumeSse<T>(
  url: string,
  body: unknown,
  onStage: (p: StageProgress) => void
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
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
      if (eventName === "stage") onStage(parsed as StageProgress);
      else if (eventName === "error") throw new Error(parsed.error || "Erro durante a geração.");
      else if (eventName === "done") donePayload = parsed as T;
    }
  }
  if (!donePayload) throw new Error("Stream encerrado sem resposta final.");
  return donePayload;
}

const ESTRELAS =
  "M12 0C13.4 10.6 13.4 10.6 24 12C13.4 13.4 13.4 13.4 12 24C10.6 13.4 10.6 13.4 0 12C10.6 10.6 10.6 10.6 12 0Z";

const EXEMPLOS_POOL: Array<[string, string]> = [
  ["a faxineira da academia que humilhou o campeão de peso sem querer", "academia moderna com neon verde, racks de peso e espelhos"],
  ["o relojoeiro que atrasou todos os relógios da cidade em sete minutos e salvou o trem", "oficina antiga de relógios com engrenagens girando e lareira"],
  ["um faroleiro teimoso apaga o farol numa noite de tempestade", "promontório com farol antigo, mar revolto e pedras"],
  ["todo mundo joga água fervendo no para-brisa congelado até descobrir este truque", "rua coberta de neve no inverno com pinheiros e casas"],
  ["o entregador que atravessou a cidade em nove minutos porque o app calculou a rota errada", "avenida movimentada ao amanhecer com motos e prédios"],
  ["a professora que provou que o dever de casa era impossível usando uma régua e um espelho", "sala de aula antiga com lousa, carteiras e janelas grandes"],
  ["o cachorro que aprendeu a abrir a geladeira e virou sócio da família", "cozinha aconchegante com geladeira, azulejos e mesa posta"],
  ["o mecânico que consertou um trator com uma colher de sopa no meio da plantação", "oficina rural com trator, ferramentas e poeira no ar"],
  ["a cidade inteira parou porque um semáforo ficou verde para sempre", "cruzamento urbano movimentado com prédios, carros e faixas"],
  ["o astronauta que perdeu a chave de fenda no espaço e resolveu com fita adesiva", "estação espacial com painéis, cabos e janela para a Terra"],
  ["o padeiro que assou o pão mais caro do mundo por causa de um erro na receita", "padaria de bairro com forno a lenha, vitrine e farinha no ar"],
  ["a vaca que fugiu da fazenda e foi parar no meio do desfile da cidade", "rua de desfile com multidão, faixas e fazenda ao fundo"],
  ["o programador que consertou o site da prefeitura com uma linha de código e um café", "escritório noturno com monitores, café e luz azul"],
  ["a enfermeira que descobriu o diagnóstico certo olhando o sapato do paciente", "corredor de hospital com macas, luz fria e azulejos"],
  ["o pescador que fisgou um baú com uma carta de cem anos dentro", "cais de madeira ao pôr do sol com barco, mar e gaivotas"],
  ["o pedreiro que achou um túnel embaixo do banheiro da obra", "canteiro de obra com andaimes, brita e um buraco no chão"],
  ["o músico de metrô que virou atração de show depois de um vídeo de doze segundos", "estação de metrô movimentada com azulejos e luz fluorescente"],
  ["a bibliotecária que escondeu o livro mais perigoso da cidade atrás de um dicionário", "biblioteca antiga com estantes altas, escada e luz âmbar"],
  ["o taxista que sabia o nome de todos os passageiros antes de eles entrarem", "rua noturna com táxi amarelo, neblina e letreiros"],
  ["o menino que consertou o relógio da praça e a cidade ganhou uma hora de sol", "praça central com relógio antigo, árvores e bancos"],
];

function sortearExemplos(quantos = 4): Array<[string, string]> {
  const copia = [...EXEMPLOS_POOL];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, quantos);
}

/** No celular cabem 3 sugestões sem empurrar o compositor para fora da tela. */
function quantosExemplos(): number {
  if (typeof window === "undefined") return 4;
  return window.innerWidth < 860 ? 3 : 4;
}

function Logo({ hero = false }: { hero?: boolean }) {
  return (
    <span className={`logo${hero ? " logo-hero" : ""}`}>
      <span className="lc">e</span>
      <span className="la" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path fill="currentColor" d={ESTRELAS} />
        </svg>
      </span>
      stúdio 3D
    </span>
  );
}

export default function CartoonStudio() {
  const [config, setConfig] = useState<AppConfigStatus | null>(null);
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [slug, setSlug] = useState("");
  const [pedido, setPedido] = useState("");
  const [cenarioCustom, setCenarioCustom] = useState("");
  const [formato, setFormato] = useState<FormatoId>("automatico");
  const [estiloVideo, setEstiloVideo] = useState<EstiloVideoId>("ricksclips60");
  const [duracaoAlvo, setDuracaoAlvo] = useState(60);
  const [roteiro, setRoteiro] = useState<ScriptData | null>(null);
  const [storyboard, setStoryboard] = useState<Storyboard | null>(null);
  const [tempos, setTempos] = useState<TimingsData | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voz, setVoz] = useState<GeminiVoiceId>("Kore");
  const [modeloIA, setModeloIA] = useState("deepseek-v4.1-flash");
  const [providerVoz, setProviderVoz] = useState("");

  const [ideas, setIdeas] = useState<IdeaItem[] | null>(null);
  // Sugestões sorteadas no cliente (evita hydration mismatch): SSR usa as
  // quatro primeiras, o efeito troca por uma amostra aleatória do pool.
  const [exemplos, setExemplos] = useState<Array<[string, string]>>(() => EXEMPLOS_POOL.slice(0, 4));
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null);
  const [stageProgress, setStageProgress] = useState<StageProgress | null>(null);
  const [loadingScript, setLoadingScript] = useState(false);
  const [loadingStoryboard, setLoadingStoryboard] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [statusBanner, setStatusBanner] = useState("");
  const [errorBanner, setErrorBanner] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openCodeKeyInput, setOpenCodeKeyInput] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [saveKeysMsg, setSaveKeysMsg] = useState("");
  const [savingKeys, setSavingKeys] = useState(false);

  const queueRef = useRef<
    Array<{ label: string; fn: () => Promise<void>; resolve: () => void; reject: (e: unknown) => void }>
  >([]);
  const runningRef = useRef(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const conversaRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExemplos(sortearExemplos(quantosExemplos()));
  }, []);

  useEffect(() => {
    const link = document.createElement("link");
    link.id = "cartoon-estilo";
    link.rel = "stylesheet";
    link.href = "/app/estilo.css";
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, []);

  useEffect(() => {
    fetch("/api/config?models=1")
      .then((r) => r.json())
      .then((d: AppConfigStatus) => {
        setConfig(d);
        if (d.openCodeModel) setModeloIA(d.openCodeModel);
      })
      .catch(() => {});
    refreshProjects();
  }, []);

  useEffect(() => {
    const el = conversaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [roteiro, storyboard, ideas, activeTask, errorBanner]);

  async function refreshProjects() {
    try {
      const r = await fetch("/api/projects");
      const d = await r.json();
      if (Array.isArray(d.projects)) setProjects(d.projects);
    } catch {
      // ignora
    }
  }

  async function apagarProjeto(p: ProjectData) {
    if (!confirm(`Apagar "${p.titulo}"? A voz e o vídeo também vão. Não dá para desfazer.`)) return;
    try {
      const r = await fetch(`/api/projects/${encodeURIComponent(p.slug)}`, { method: "DELETE" });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.error || `Falhou (HTTP ${r.status}).`);
      }
      if (slug === p.slug) handleNewProject();
      refreshProjects();
      setStatusBanner(`"${p.titulo}" apagado.`);
    } catch (e) {
      setStatusBanner(e instanceof Error ? `Erro ao apagar: ${e.message}` : "Erro ao apagar.");
    }
  }

  async function apagarTudo() {
    if (!projects.length) return;
    if (!confirm(`Apagar TODOS os ${projects.length} projetos? A voz e os vídeos também vão. Não dá para desfazer.`)) return;
    try {
      const r = await fetch("/api/projects?tudo=sim", { method: "DELETE" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Falhou (HTTP ${r.status}).`);
      handleNewProject();
      refreshProjects();
      setStatusBanner(`${d.apagados} projeto(s) apagado(s).`);
    } catch (e) {
      setStatusBanner(e instanceof Error ? `Erro: ${e.message}` : "Erro ao apagar tudo.");
    }
  }

  async function pumpQueue() {
    if (runningRef.current) return;
    const next = queueRef.current.shift();
    if (!next) {
      setActiveTask(null);
      return;
    }
    runningRef.current = true;
    setQueuedCount(queueRef.current.length);
    setActiveTask({ label: next.label, detail: "Iniciando..." });
    setStageProgress(null);
    setErrorBanner("");
    try {
      await next.fn();
      next.resolve();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Falha na tarefa.");
      next.resolve();
    } finally {
      runningRef.current = false;
      setActiveTask(null);
      setStageProgress(null);
      void pumpQueue();
    }
  }

  function enqueueTask(label: string, fn: () => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
      queueRef.current.push({ label, fn, resolve, reject });
      setQueuedCount(queueRef.current.length);
      void pumpQueue();
    });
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

  async function handleGenerateIdeas() {
    const tema = pedido.trim() || "histórias reais curiosas com virada";
    setIdeas(null);
    await enqueueTask("Pensando em 10 ideias", async () => {
      const res = await fetch("/api/ai/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tema, formato, modelo: modeloIA }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao gerar ideias.");
      setIdeas(data.ideias || []);
      setStatusBanner(`${data.ideias?.length || 0} ideias geradas via ${data.provider}`);
    });
  }

  async function handleGenerateScript(pedidoTexto?: string) {
    const texto = (pedidoTexto ?? pedido).trim();
    if (!texto) {
      setErrorBanner("Descreva o vídeo que você quer.");
      return;
    }
    setPedido(texto);
    setIdeas(null);
    setLoadingScript(true);
    await enqueueTask("Escrevendo o roteiro", async () => {
      try {
        const data = await consumeSse<{ roteiro: ScriptData; provider: string }>(
          "/api/ai/script?stream=1",
          { pedido: texto, duracaoAlvo, modelo: modeloIA, formato, cenarioCustom, estiloVideo },
          (p) => {
            setStageProgress(p);
            setActiveTask((t) => (t ? { ...t, detail: p.label, step: p.step, total: p.total } : t));
          }
        );
        setRoteiro(data.roteiro);
        setStoryboard(null);
        setTempos(null);
        setAudioUrl(null);
        setStatusBanner(`Roteiro gerado via ${data.provider}`);
        await ensureProjectSaved(data.roteiro.titulo, texto, data.roteiro, null, "roteiro");
      } finally {
        setLoadingScript(false);
      }
    });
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
    setStoryboard(null);
    setTempos(null);
    setAudioUrl(null);
    setStatusBanner("Modo manual: edite as frases do seu roteiro.");
    await ensureProjectSaved(manualScript.titulo, pedido, manualScript, null, "roteiro");
  }

  async function handleGenerateStoryboard() {
    if (!roteiro) return;
    setLoadingStoryboard(true);
    await enqueueTask("Gerando storyboard", async () => {
      try {
        const sbData = await consumeSse<{ storyboard: Storyboard; provider: string }>(
          "/api/ai/storyboard?stream=1",
          {
            titulo: roteiro.titulo,
            frases: roteiro.frases,
            pedido,
            modelo: modeloIA,
            cenarioCustom,
            estiloVideo,
          },
          (p) => {
            setStageProgress(p);
            setActiveTask((t) => (t ? { ...t, detail: p.label, step: p.step, total: p.total } : t));
          }
        );
        setStoryboard(sbData.storyboard);
        const activeSlug = await ensureProjectSaved(
          roteiro.titulo,
          pedido,
          roteiro,
          sbData.storyboard,
          "storyboard"
        );
        if (activeSlug) {
          // objetos 3D realistas (Mint CC0): depois de salvar, porque o slug
          // do projeto só existe agora
          setActiveTask((t) => (t ? { ...t, detail: "Escolhendo objetos 3D realistas..." } : t));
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
              const pd = (await pr.json()) as { storyboard?: Storyboard; adicionados?: number };
              if (pd.storyboard) setStoryboard(pd.storyboard);
            }
          } catch {
            // sem props: o storyboard continua válido
          }

          setActiveTask((t) => (t ? { ...t, detail: "Sintetizando narração e alinhando tempos..." } : t));
          const r = await gerarNarracaoCompleta(activeSlug, roteiro.frases, voz, (fase) =>
            setActiveTask((t) => (t ? { ...t, detail: fase } : t))
          );
          setTempos(r.tempos as typeof tempos);
          setAudioUrl(r.audioUrl);
          setProviderVoz(r.provider);
        }
        setStatusBanner(`Storyboard (${sbData.provider}) pronto!`);
      } finally {
        setLoadingStoryboard(false);
      }
    });
  }

  async function handleGenerateVoiceOnly() {
    if (!roteiro) return;
    setLoadingVoice(true);
    await enqueueTask("Gerando narração", async () => {
      try {
        const activeSlug =
          slug || (await ensureProjectSaved(roteiro.titulo, pedido, roteiro, storyboard, "video"));
        setActiveTask((t) => (t ? { ...t, detail: "Chamando Google AI Studio TTS..." } : t));
        const r = await gerarNarracaoCompleta(activeSlug, roteiro.frases, voz, (fase) =>
          setActiveTask((t) => (t ? { ...t, detail: fase } : t))
        );
        setTempos(r.tempos as typeof tempos);
        setAudioUrl(r.audioUrl);
        setProviderVoz(r.provider);
        setStatusBanner(`Áudio atualizado (${r.provider})`);
      } finally {
        setLoadingVoice(false);
      }
    });
  }

  function handleOpenProject(p: ProjectData) {
    setSlug(p.slug);
    setPedido(p.pedido || "");
    setCenarioCustom(p.cenarioCustom || p.storyboard?.cenarioCustom || "");
    if (p.formato) setFormato(p.formato);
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
    const estiloSalvo = p.estado?.estiloVideo || p.roteiro?.estiloVideo;
    if (estiloSalvo) {
      const estilo = normalizarEstiloVideo(estiloSalvo);
      setEstiloVideo(estilo);
      setDuracaoAlvo(ESTILOS_VIDEO[estilo].duracao);
    }
    setIdeas(null);
    setErrorBanner("");
    setStatusBanner("");
  }

  function handleNewProject() {
    setSlug("");
    setPedido("");
    setCenarioCustom("");
    setFormato("automatico");
    setEstiloVideo("ricksclips60");
    setDuracaoAlvo(60);
    setRoteiro(null);
    setStoryboard(null);
    setTempos(null);
    setAudioUrl(null);
    setProviderVoz("");
    setIdeas(null);
    setStatusBanner("");
    setErrorBanner("");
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
          geminiKey: geminiKeyInput.trim() || undefined,
          openCodeModel: modeloIA,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar chaves.");
      setConfig(data);
      setOpenCodeKeyInput("");
      setGeminiKeyInput("");
      setSaveKeysMsg("Salvo em .env.local. Já vale para os próximos envios.");
    } catch (err) {
      setSaveKeysMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingKeys(false);
    }
  }

  const etapaNum = roteiro ? (storyboard ? (tempos ? 4 : 3) : 2) : 1;
  const busy =
    Boolean(activeTask) || queuedCount > 0 || loadingScript || loadingStoryboard || loadingVoice;

  const steps: Array<{ n: number; nome: string; dica: string }> = [
    { n: 1, nome: "Ideia", dica: "Escreva sua ideia ou peça 10 ideias à IA" },
    { n: 2, nome: "Roteiro", dica: "Revise e aprove o roteiro" },
    { n: 3, nome: "Storyboard", dica: "Ajuste cada cena antes de criar" },
    { n: 4, nome: "Vídeo", dica: "Voz, animação e MP4 prontos" },
  ];

  const renderStatusChips = () => (
    <>
      <span className={`chip ${config ? (config.hasOpenCode ? "ok" : "ruim") : ""}`} title="IA de roteiro">
        <i /> {config ? (config.hasOpenCode ? "IA pronta" : "IA demo") : "IA"}
      </span>
      <span className={`chip ${config ? (config.hasGeminiTts ? "ok" : "ruim") : ""}`} title="Voz TTS">
        <i /> {config ? (config.hasGeminiTts ? "Voz pronta" : "Voz demo") : "Voz"}
      </span>
      {activeTask && (
        <span className="chip ok" title={activeTask.detail}>
          <i /> {activeTask.label}
        </span>
      )}
      {queuedCount > 0 && <span className="chip">{queuedCount} na fila</span>}
    </>
  );

  const renderProjectItems = (closeDrawer = false) => (
    <div id="lista">
      {projects.length === 0 && (
        <div className="status-lat" style={{ padding: "8px" }}>
          Seus projetos aparecem aqui.
        </div>
      )}
      {projects.map((p) => {
        const pronto = Boolean(p.estado?.temVideo);
        const status = pronto
          ? "pronto"
          : p.storyboard
          ? "storyboard"
          : p.roteiro
          ? "roteiro"
          : "ideia";
        const open = () => {
          handleOpenProject(p);
          if (closeDrawer) setSidebarOpen(false);
        };
        return (
          <div
            key={p.slug}
            className={`item${p.slug === slug ? " ativo" : ""}`}
            onClick={open}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter") open();
            }}
          >
            <b>{p.titulo}</b>
            <small className={pronto ? "pronto" : ""}>{status}</small>
            <button
              type="button"
              className="item-apagar"
              title={`Apagar "${p.titulo}"`}
              aria-label={`Apagar ${p.titulo}`}
              onClick={(e) => {
                e.stopPropagation();
                apagarProjeto(p);
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className={`cartoon-page${!roteiro ? " inicio" : ""}`}
      style={{
        background: "var(--bg)",
        color: "var(--ink)",
        fontFamily: "var(--f-txt)",
      }}
    >
      <style>{`
        .cartoon-page .cartao .studio-surface {
          background: transparent !important;
          border-color: transparent !important;
          box-shadow: none !important;
          padding: 0 !important;
        }
        .cartoon-page .cartao .studio-surface + .studio-surface {
          border-top: 1px solid var(--line) !important;
          margin-top: 16px !important;
          padding-top: 16px !important;
        }
      `}</style>
      <header className="topo">
        <button
          type="button"
          className="btn icone menu-mobile"
          aria-label="Abrir meus vídeos"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen(true)}
        >
          <Menu size={18} />
        </button>
        <button className="logo" onClick={handleNewProject} aria-label="Início" style={{ border: 0, background: "transparent", padding: 0 }}>
          <Logo />
        </button>

        <nav className="etapas" aria-label="Etapas do vídeo">
          {steps.map((s, i) => (
            <React.Fragment key={s.n}>
              <div
                className={`etapa${etapaNum === s.n ? " on" : ""}${etapaNum > s.n ? " feita" : ""}`}
                title={s.dica}
              >
                <span className="n">
                  {etapaNum > s.n ? (
                    <Check size={12} strokeWidth={3.5} />
                  ) : (
                    s.n
                  )}
                </span>
                <span className="t">{s.nome}</span>
              </div>
              {i < steps.length - 1 && <span className={`liga${etapaNum > s.n ? " feita" : ""}`} />}
            </React.Fragment>
          ))}
        </nav>

        <div className="direita">
          <div className="status">{renderStatusChips()}</div>
          <button type="button" className="btn primario" onClick={handleNewProject}>
            Novo vídeo
          </button>
          <button
            type="button"
            className="btn icone"
            title="Configurações"
            aria-label="Configurações"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      <div className="app">
        {sidebarOpen && (
          <div className="gaveta-wrap">
            <aside className="gaveta" aria-label="Seus vídeos">
              <div className="gaveta-topo">
                <div className="rotulo">Seus vídeos</div>
                <button
                  type="button"
                  className="gaveta-fechar"
                  aria-label="Fechar menu"
                  onClick={() => setSidebarOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="gaveta-status">{renderStatusChips()}</div>
              {renderProjectItems(true)}
              <button
                type="button"
                className="btn primario"
                onClick={() => {
                  handleNewProject();
                  setSidebarOpen(false);
                }}
              >
                Novo vídeo
              </button>
              <button
                type="button"
                className="btn ver-tutorial meu-plano"
                onClick={() => {
                  setStatusBanner("Planos chegam na versão web.");
                  setSidebarOpen(false);
                }}
              >
                Meu plano
              </button>
              <button
                type="button"
                className="btn ver-tutorial"
                onClick={apagarTudo}
                disabled={projects.length === 0}
              >
                Apagar todos ({projects.length})
              </button>
            </aside>
            <button
              type="button"
              className="gaveta-fundo"
              aria-label="Fechar"
              onClick={() => setSidebarOpen(false)}
            />
          </div>
        )}

        <aside id="lateral" style={{ overflowY: "auto" }}>
          <div className="rotulo">Seus vídeos</div>
          {renderProjectItems(false)}
          <button type="button" className="btn ver-tutorial meu-plano" onClick={() => setStatusBanner("Planos chegam na versão web.")}>
            Meu plano
          </button>
          <button
            type="button"
            className="btn ver-tutorial"
            onClick={apagarTudo}
            disabled={projects.length === 0}
          >
            Apagar todos ({projects.length})
          </button>
          <div className="status-lat">IA, voz e render na GPU do seu navegador. Revise antes de publicar.</div>
        </aside>

        <main>
          <nav className="etapas-mobile" aria-label="Progresso do vídeo">
            {steps.map((s, i) => (
              <React.Fragment key={s.n}>
                <div className={`etapa${etapaNum === s.n ? " on" : ""}${etapaNum > s.n ? " feita" : ""}`}>
                  <span className="n">
                    {etapaNum > s.n ? <Check size={11} strokeWidth={3.5} /> : s.n}
                  </span>
                  <span className="t">{s.nome}</span>
                </div>
                {i < steps.length - 1 && <span className={`liga${etapaNum > s.n ? " feita" : ""}`} />}
              </React.Fragment>
            ))}
          </nav>
          <div id="conversa" ref={conversaRef}>
            {!roteiro && (
              <div className="msg">
                <div className="boasvindas">
                  <Logo hero />
                  <h1>Que história vamos animar hoje?</h1>
                  <p className="lead">
                    Descreva a ideia e, se quiser, o cenário com as suas palavras. Cada história ganha cenário,
                    elenco toon e direção própria no motor do Cartoon.
                  </p>
                  <div className="sugestoes">
                    {exemplos.map(([t, cen]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setPedido(t);
                          setCenarioCustom(cen);
                          document.querySelector<HTMLTextAreaElement>("#pedido")?.focus();
                        }}
                      >
                        {t}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setExemplos(sortearExemplos(quantosExemplos()))}
                      style={{ opacity: 0.65 }}
                      title="Sortear outras sugestões"
                    >
                      ↻ trocar sugestões
                    </button>
                  </div>
                </div>
              </div>
            )}

            {pedido && roteiro && (
              <div className="msg eu">
                <div className="bolha">{pedido}</div>
              </div>
            )}

            {ideas && (
              <div className="msg">
                <div className="cartao">
                  <h2>10 ideias</h2>
                  <p className="sub">Escolha uma e eu escrevo o roteiro.</p>
                  <div className="ideias">
                    {ideas.map((idea, i) => (
                      <div className="ideia" key={i}>
                        <div>
                          {idea.verdade && <span className="selo">{idea.verdade}</span>}
                          <span className="selo">{FORMATOS[idea.formato] || idea.formato}</span>
                        </div>
                        <b>{idea.titulo}</b>
                        <p>
                          <em>Gancho: </em>
                          {idea.gancho}
                        </p>
                        <p>
                          <em>Virada: </em>
                          {idea.virada}
                        </p>
                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          onClick={() => {
                            setFormato(idea.formato);
                            setIdeas(null);
                            handleGenerateScript(`${idea.titulo}. Gancho: ${idea.gancho} Virada: ${idea.virada}`);
                          }}
                        >
                          Usar esta
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="acoes">
                    <button type="button" className="btn" disabled={busy} onClick={handleGenerateIdeas}>
                      Outras 10
                    </button>
                  </div>
                </div>
              </div>
            )}

            {roteiro && (
              <div className="msg">
                <div className="cartao">
                  <CartoonScriptCard
                    roteiro={roteiro}
                    cenario={cenarioCustom}
                    onCenarioChange={setCenarioCustom}
                    onChange={(next) => {
                      setRoteiro(next);
                      if (slug) {
                        fetch(`/api/projects/${slug}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ titulo: next.titulo, roteiro: next, cenarioCustom }),
                        }).catch(() => {});
                      }
                    }}
                    onGenerateStoryboard={handleGenerateStoryboard}
                    loading={loadingStoryboard}
                    stageProgress={stageProgress}
                  />
                </div>
              </div>
            )}

            {storyboard && (
              <div className="msg">
                <div className="cartao">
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
                    onSelectFrame={() => {}}
                    onGoToVideo={() => videoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  />
                </div>
              </div>
            )}

            {storyboard && (
              <div className="msg" ref={videoRef}>
                <div className="cartao" id="video-card">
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
                    temVideo={Boolean(projects.find((p) => p.slug === slug)?.estado?.temVideo)}
                    savedAt={projects.find((p) => p.slug === slug)?.estado?.ultimaExportacao}
                    onVideoSaved={refreshProjects}
                  />
                </div>
              </div>
            )}

            {activeTask && (
              <div className="msg">
                <div className="cartao">
                  <h3 style={{ marginTop: 0 }}>Tarefa em andamento</h3>
                  <p style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Loader2 size={16} className="animate-spin" />
                    <b>{activeTask.label}</b>
                  </p>
                  {activeTask.detail && <p className="sub">{activeTask.detail}</p>}
                  {queuedCount > 0 && <p className="sub">{queuedCount} tarefa(s) na fila.</p>}
                  {activeTask.step && activeTask.total ? (
                    <div className="barra" style={{ marginTop: 12 }}>
                      <span style={{ width: `${Math.round((activeTask.step / activeTask.total) * 100)}%` }} />
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {errorBanner && (
              <div className="msg">
                <div className="cartao erro">{errorBanner}</div>
              </div>
            )}
          </div>

          <form
            id="compositor"
            onSubmit={(e) => {
              e.preventDefault();
              handleGenerateScript();
            }}
            autoComplete="off"
          >
            <div className="caixa">
              <textarea
                id="pedido"
                rows={2}
                value={pedido}
                onChange={(e) => setPedido(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Descreva o vídeo que você quer. Ex.: o entregador que atravessou a cidade em nove minutos por causa de uma rota errada"
              />
              <div className="linha-cenario">
                <input
                  type="text"
                  id="cenarioPedido"
                  maxLength={160}
                  value={cenarioCustom}
                  onChange={(e) => setCenarioCustom(e.target.value)}
                  placeholder="Cenário sob medida (opcional): oficina antiga de relógios com lareira, base em Marte com foguete…"
                />
              </div>
              <div className="linha">
                <div className="opcoes">
                  <label>
                    Formato{" "}
                    <select value={formato} onChange={(e) => setFormato(e.target.value as FormatoId)}>
                      {Object.entries(FORMATOS).map(([id, nome]) => (
                        <option key={id} value={id}>
                          {nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Estilo{" "}
                    <select
                      value={estiloVideo}
                      onChange={(e) => {
                        const id = e.target.value as EstiloVideoId;
                        setEstiloVideo(id);
                        setDuracaoAlvo(ESTILOS_VIDEO[id].duracao);
                      }}
                    >
                      {Object.entries(ESTILOS_VIDEO).map(([id, v]) => (
                        <option key={id} value={id}>
                          {v.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Duração{" "}
                    <select
                      value={duracaoAlvo}
                      disabled
                      onChange={(e) => setDuracaoAlvo(Number(e.target.value))}
                    >
                      {[30, 60, 90].map((s) => (
                        <option key={s} value={s}>
                          {s} s
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Voz{" "}
                    <select value={voz} onChange={(e) => setVoz(e.target.value as GeminiVoiceId)}>
                      {VOZES_GEMINI.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="botoes">
                  <button type="button" className="btn fantasma" disabled={busy} onClick={handleGenerateIdeas}>
                    <Sparkles size={15} /> 10 ideias
                  </button>
                  <button type="button" className="btn" disabled={busy} onClick={handleWriteManually}>
                    Eu escrevo o roteiro
                  </button>
                  <button type="submit" className="btn primario" disabled={busy}>
                    <Film size={15} /> IA escreve o roteiro
                  </button>
                </div>
                <p
                  style={{
                    flexBasis: "100%",
                    margin: "2px 0 0",
                    fontSize: 11,
                    lineHeight: 1.5,
                    color: "var(--mut)",
                  }}
                >
                  {ESTILOS_VIDEO[estiloVideo].nome}: {ESTILOS_VIDEO[estiloVideo].descricao}
                </p>
              </div>
            </div>
          </form>
        </main>
      </div>

      <div id="aviso" className={`aviso${statusBanner || errorBanner ? " on" : ""}`}>
        {errorBanner || statusBanner}
      </div>

      {settingsOpen && (
        <div
          className="modal"
          onClick={() => setSettingsOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.62)",
            display: "grid",
            placeItems: "center",
            zIndex: 50,
            padding: 20,
          }}
        >
          <div
            className="cartao"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "min(620px, 100%)", maxHeight: "90vh", overflow: "auto" }}
          >
            <h2>Configurações de IA e voz</h2>
            <p className="sub">
              As chaves ficam no servidor. Sem chave, o app entra em modo demonstração.
            </p>
            <form onSubmit={handleSaveKeys} style={{ display: "grid", gap: 12, marginTop: 16 }}>
              <label className="sub" style={{ display: "grid", gap: 6 }}>
                OpenCode API Key
                <input
                  type="password"
                  value={openCodeKeyInput}
                  onChange={(e) => setOpenCodeKeyInput(e.target.value)}
                  placeholder={config?.openCodeKeyMask || "sk-..."}
                  style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, padding: "9px 11px" }}
                />
              </label>
              <label className="sub" style={{ display: "grid", gap: 6 }}>
                Modelo de roteiro
                <select
                  value={modeloIA}
                  onChange={(e) => setModeloIA(e.target.value)}
                  style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, padding: "9px 11px" }}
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
              </label>
              <label className="sub" style={{ display: "grid", gap: 6 }}>
                Gemini API Key (TTS)
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder={config?.geminiKeyMask || "AIza..."}
                  style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, padding: "9px 11px" }}
                />
              </label>
              {saveKeysMsg && <p className="sub">{saveKeysMsg}</p>}
              <div className="acoes" style={{ marginTop: 4 }}>
                <button type="submit" className="btn primario" disabled={savingKeys}>
                  {savingKeys ? "Salvando..." : "Salvar"}
                </button>
                <button type="button" className="btn" onClick={() => setSettingsOpen(false)}>
                  Fechar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
