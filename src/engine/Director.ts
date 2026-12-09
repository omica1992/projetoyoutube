import {
  AcaoElementoId,
  ActorDef,
  AtividadeId,
  EfeitoId,
  EnquadramentoId,
  EstiloVisualId,
  ExpressaoId,
  Fenomeno3D,
  LugarDef,
  LuzId,
  MovimentoId,
  ObjetoId,
  Shot,
  Storyboard,
  TimingsData,
} from "@/lib/vocabulary";
import { clamp, ease, lerp, lerp3 } from "./math";

export const FPS = 30;

export interface ShotWindow extends Shot {
  index: number;
  startFrame: number;
  endFrame: number;
}

export interface CameraState {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
  roll: number;
  flash: number;
}

export interface LightState {
  skyTop: string;
  skyHor: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunAzimuth: number;
  sunElevation: number;
  sat: number;
  vignette: number;
  noite: boolean;
}

export interface OverlayState {
  estiloVisual: EstiloVisualId;
  seloLugar?: { texto: string; progress: number };
  textoTela?: { texto: string; pos: "topo" | "centro"; estilo: "padrao" | "impacto" | "selo"; k: number };
  legenda?: {
    estilo: "palavra" | "bloco";
    palavras: string[];
    ativa: number;
    palavraAtual: string;
    sinceWordFrames: number;
  };
}

const SLOTS: Record<string, [number, number]> = {
  centro: [0, 0],
  esquerda: [-1.45, -0.2],
  direita: [1.45, 0.15],
  fundo: [0.3, -2.3],
};

export class Director {
  public readonly totalFrames: number;
  public readonly shots: ShotWindow[] = [];
  public readonly lugares: LugarDef[];
  private actorPos = new Map<string, [number, number]>();

  constructor(
    public readonly sb: Storyboard,
    public readonly tempos: TimingsData | null
  ) {
    this.lugares =
      Array.isArray(sb.lugares) && sb.lugares.length > 0
        ? sb.lugares.slice(0, 3)
        : [{ id: "principal", nome: sb.seloLugar || sb.cenario, cenario: sb.cenario }];
    const phrases = tempos?.frases || (sb.planos || []).map((_, i) => ({ texto: "", s: i * 3, e: i * 3 + 2.7, palavras: [] }));
    this.totalFrames = tempos?.quadros || Math.max(30, Math.round((phrases.length * 3 + 0.5) * FPS));

    const planos = sb.planos || [];
    const normWord = (w: string) =>
      w
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

    const findWordStartFrame = (phraseIdx: number, palavra?: string): number | null => {
      if (!palavra) return null;
      const fr = phrases[phraseIdx];
      if (!fr || !fr.palavras?.length) return null;
      const target = normWord(palavra);
      if (!target) return null;
      const hit = fr.palavras.find((pw) => normWord(pw.w).startsWith(target));
      return hit ? Math.max(0, Math.round(hit.s * FPS) - 3) : null;
    };

    planos.forEach((p, i) => {
      const f = phrases[p.frase] || phrases[phrases.length - 1];
      const baseStart = i === 0 ? 0 : Math.max(0, Math.round((f?.s ?? i * 3) * FPS) - 3);
      const wordStart = findWordStartFrame(p.frase, p.palavra);
      let startFrame = wordStart ?? baseStart;
      if (i > 0) {
        const prev = this.shots[i - 1];
        if (p.palavra && wordStart === null) {
          // Estimativa caso ainda não haja tempos.json gerado
          const durFrames = Math.max(24, Math.round(((f?.e ?? baseStart / FPS + 2.6) - (f?.s ?? baseStart / FPS)) * FPS));
          startFrame = prev.startFrame + Math.floor(durFrames * 0.5);
        }
        startFrame = Math.min(this.totalFrames - 8, Math.max(prev.startFrame + 12, startFrame));
      }
      this.shots.push({
        ...p,
        index: i,
        startFrame,
        endFrame: this.totalFrames - 1,
      });
    });

    for (let i = 0; i < this.shots.length - 1; i++) {
      this.shots[i].endFrame = Math.max(this.shots[i].startFrame, this.shots[i + 1].startFrame - 1);
    }

    (sb.elenco || []).forEach((a: ActorDef, idx: number) => {
      const fallback: [number, number] = idx === 0 ? [0, 0] : idx === 1 ? [1.45, 0.15] : [-1.45, -0.2];
      this.actorPos.set(a.id, (a.lugar && SLOTS[a.lugar]) || fallback);
    });
  }

  public shotAt(frame: number): ShotWindow {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      if (frame >= this.shots[i].startFrame) return this.shots[i];
    }
    return this.shots[0];
  }

  public getActorBasePos(actorId: string): [number, number] {
    return this.actorPos.get(actorId) || [0, 0];
  }

  public camAt(frame: number): CameraState {
    const s = this.shotAt(frame);
    const span = Math.max(1, s.endFrame - s.startFrame);
    const u = ease.smooth(clamp((frame - s.startFrame) / span, 0, 1));

    const [ax, az] = this.getActorBasePos(s.foco);
    let look: [number, number, number] = [ax, 1.38, az];
    let dist = 3.6;
    let height = 1.55;
    let angle = 0.12;
    let fov = 40;

    const enq: EnquadramentoId = s.enquadramento || "medio";
    if (enq === "close") {
      look = [ax, 1.62, az];
      dist = 1.85;
      height = 1.66;
      fov = 36;
    } else if (enq === "detalhe") {
      look = [ax + 0.2, 1.15, az + 0.1];
      dist = 1.55;
      height = 1.25;
      fov = 34;
    } else if (enq === "dois") {
      look = [0, 1.38, 0];
      dist = 4.6;
      height = 1.62;
      fov = 42;
    } else if (enq === "aberto") {
      look = [0, 1.3, -1.5];
      dist = 7.4;
      height = 2.2;
      fov = 45;
    } else if (enq === "panorama") {
      look = [0, 2.0, -4.0];
      dist = 11.5;
      height = 4.0;
      fov = 48;
    } else if (enq === "cima") {
      look = [ax, 1.2, az];
      dist = 4.8;
      height = 4.4;
      fov = 42;
    } else if (enq === "baixo") {
      look = [ax, 1.48, az];
      dist = 3.1;
      height = 0.55;
      fov = 42;
    }

    const mov: MovimentoId = s.movimento || "parado";
    let d0 = dist;
    let d1 = dist;
    let a0 = angle;
    let a1 = angle;
    let h0 = height;
    let h1 = height;

    if (mov === "aproximar") d1 = dist * 0.78;
    else if (mov === "afastar") d1 = dist * 1.22;
    else if (mov === "orbitar") {
      a0 = -0.35;
      a1 = 0.35;
    } else if (mov === "lateral") {
      a0 = -0.22;
      a1 = 0.22;
    } else if (mov === "subir") h1 = height + 0.75;
    else if (mov === "descer") h1 = Math.max(0.5, height - 0.6);

    const dCur = lerp(d0, d1, u);
    const aCur = lerp(a0, a1, u);
    const hCur = lerp(h0, h1, u);

    const t = frame / FPS;
    // Micro-handheld sutil + tremor quando efeito === "tremor"
    const shake = s.efeito === "tremor" ? 0.14 : 0.014;
    const jx = Math.sin(t * 21) * shake;
    const jy = Math.cos(t * 17) * shake * 0.7;

    const pos: [number, number, number] = [
      look[0] + Math.sin(aCur) * dCur + jx,
      hCur + jy,
      look[2] + Math.cos(aCur) * dCur,
    ];

    const flashFrames = frame - s.startFrame;
    const flash = s.efeito === "flash" && flashFrames < 6 ? (1 - flashFrames / 6) * 0.85 : 0;

    return {
      pos,
      look: lerp3(look, look, 1),
      fov,
      roll: s.virada ? Math.sin(u * Math.PI) * 2.2 : 0,
      flash,
    };
  }

  public lightFor(shot: ShotWindow): LightState {
    const l: LuzId = shot.luz || "dia";
    const estilo = this.sb.estiloVisual || "cinema";
    const satBoost = estilo === "quente" ? 1.22 : estilo === "contraste" ? 0.96 : 1.08;

    const presets: Record<LuzId, Omit<LightState, "sat" | "vignette">> = {
      dia: {
        skyTop: "#38bdf8",
        skyHor: "#bae6fd",
        fog: "#dbeafe",
        fogNear: 25,
        fogFar: 95,
        hemiSky: "#e0f2fe",
        hemiGround: "#86efac",
        hemiIntensity: 1.05,
        sunColor: "#fffbeb",
        sunIntensity: 1.85,
        sunAzimuth: 35,
        sunElevation: 52,
        noite: false,
      },
      dourado: {
        skyTop: "#7c3aed",
        skyHor: "#fb923c",
        fog: "#fdba74",
        fogNear: 20,
        fogFar: 85,
        hemiSky: "#fed7aa",
        hemiGround: "#78350f",
        hemiIntensity: 0.9,
        sunColor: "#fbbf24",
        sunIntensity: 2.1,
        sunAzimuth: 18,
        sunElevation: 18,
        noite: false,
      },
      tarde: {
        skyTop: "#2563eb",
        skyHor: "#f97316",
        fog: "#fed7aa",
        fogNear: 24,
        fogFar: 90,
        hemiSky: "#fde68a",
        hemiGround: "#475569",
        hemiIntensity: 0.95,
        sunColor: "#fdba74",
        sunIntensity: 1.75,
        sunAzimuth: -25,
        sunElevation: 24,
        noite: false,
      },
      noite: {
        skyTop: "#020617",
        skyHor: "#1e293b",
        fog: "#0f172a",
        fogNear: 18,
        fogFar: 70,
        hemiSky: "#334155",
        hemiGround: "#0f172a",
        hemiIntensity: 0.65,
        sunColor: "#93c5fd",
        sunIntensity: 1.05,
        sunAzimuth: 45,
        sunElevation: 42,
        noite: true,
      },
      tempestade: {
        skyTop: "#1e293b",
        skyHor: "#475569",
        fog: "#334155",
        fogNear: 14,
        fogFar: 60,
        hemiSky: "#64748b",
        hemiGround: "#1e293b",
        hemiIntensity: 0.72,
        sunColor: "#cbd5e1",
        sunIntensity: 0.9,
        sunAzimuth: 60,
        sunElevation: 34,
        noite: true,
      },
      interior: {
        skyTop: "#1e293b",
        skyHor: "#334155",
        fog: "#1e293b",
        fogNear: 22,
        fogFar: 75,
        hemiSky: "#fef3c7",
        hemiGround: "#78716c",
        hemiIntensity: 1.15,
        sunColor: "#fffbeb",
        sunIntensity: 1.5,
        sunAzimuth: 25,
        sunElevation: 55,
        noite: false,
      },
      neon: {
        skyTop: "#090d16",
        skyHor: "#1e1b4b",
        fog: "#1e1b4b",
        fogNear: 16,
        fogFar: 68,
        hemiSky: "#38bdf8",
        hemiGround: "#a855f7",
        hemiIntensity: 0.95,
        sunColor: "#22d3ee",
        sunIntensity: 1.4,
        sunAzimuth: -35,
        sunElevation: 38,
        noite: true,
      },
      quente: {
        skyTop: "#0284c7",
        skyHor: "#fde047",
        fog: "#fef08a",
        fogNear: 26,
        fogFar: 95,
        hemiSky: "#fef9c3",
        hemiGround: "#f59e0b",
        hemiIntensity: 1.15,
        sunColor: "#fef08a",
        sunIntensity: 2.1,
        sunAzimuth: 40,
        sunElevation: 46,
        noite: false,
      },
    };

    const p = presets[l] || presets.dia;
    return {
      ...p,
      sat: satBoost,
      vignette: estilo === "contraste" ? 0.36 : 0.2,
    };
  }

  public isActorSpeaking(frame: number, actorId: string): boolean {
    const s = this.shotAt(frame);
    if (s.foco !== actorId && !s.quem.includes(actorId)) return false;
    if (!this.tempos) return (frame % 14) < 9;
    const t = frame / FPS;
    const fr = this.tempos.frases[s.frase];
    if (!fr) return false;
    return fr.palavras.some((w) => t >= w.s && t <= w.e);
  }

  public lugarIndexAt(frame: number): number {
    const s = this.shotAt(frame);
    if (!s.lugar) return 0;
    const idx = this.lugares.findIndex((l) => l.id === s.lugar);
    return idx >= 0 ? idx : 0;
  }

  public actorStateAt(frame: number, actorId: string): {
    visible: boolean;
    acao: Shot["acao"];
    expressao: ExpressaoId;
    objeto: ObjetoId | null;
    atividade: AtividadeId;
    speaking: boolean;
  } {
    const s = this.shotAt(frame);
    const visible = s.quem.includes(actorId);
    const actorDef = this.sb.elenco.find((a) => a.id === actorId);
    const atividade: AtividadeId = s.foco === actorId && s.atividade ? s.atividade : "nenhuma";
    let acao = s.acoes?.[actorId] || s.acao || "parado";
    let objeto: ObjetoId | null =
      s.foco === actorId ? s.objeto ?? actorDef?.ficha?.objeto ?? null : actorDef?.ficha?.objeto ?? null;

    if (atividade === "usar_computador" && acao === "parado") acao = "digitar";
    else if (atividade === "dormir") acao = "dormir";
    else if (atividade === "treinar" && !objeto) objeto = "haltere";
    else if (atividade === "ler" && !objeto) objeto = "livro";
    else if (atividade === "falar_celular" && !objeto) objeto = "celular";
    else if (atividade === "cantar" && !objeto) objeto = "microfone";
    else if (atividade === "escrever" && !objeto) objeto = "caneta";

    return {
      visible,
      acao,
      expressao: s.expressoes?.[actorId] || "neutro",
      objeto,
      atividade,
      speaking: this.isActorSpeaking(frame, actorId),
    };
  }

  public activeFenomenosAt(frame: number): Array<{ fen: Fenomeno3D; progress: number }> {
    const s = this.shotAt(frame);
    const list = this.sb.fenomenos || [];
    const span = Math.max(1, s.endFrame - s.startFrame);
    const p = clamp((frame - s.startFrame) / span, 0, 1);
    return list
      .filter((fen) => Array.isArray(fen.frases) && fen.frases.includes(s.frase))
      .map((fen) => ({ fen, progress: p }));
  }

  public activeElementEvents(frame: number): Array<{ elemento: string; acao: AcaoElementoId; progress: number }> {
    const s = this.shotAt(frame);
    const list = s.eventos || [];
    const span = Math.max(1, s.endFrame - s.startFrame);
    const p = clamp((frame - s.startFrame) / span, 0, 1);
    return list.map((ev) => ({
      elemento: ev.elemento,
      acao: ev.acao,
      progress: p,
    }));
  }

  public overlayAt(frame: number): OverlayState {
    const s = this.shotAt(frame);
    const k = frame - s.startFrame;
    const total = Math.max(1, s.endFrame - s.startFrame);

    let seloLugar: OverlayState["seloLugar"] | undefined;
    if (this.sb.seloLugar && frame < 75) {
      seloLugar = { texto: this.sb.seloLugar, progress: clamp(frame / 12, 0, 1) };
    }

    let textoTela: OverlayState["textoTela"] | undefined;
    if (s.texto) {
      textoTela = {
        texto: s.texto,
        pos: s.textoPos || "topo",
        estilo: s.textoEstilo || "selo",
        k,
      };
    }

    let legenda: OverlayState["legenda"] | undefined;
    if (this.sb.legenda !== false) {
      const fr = this.tempos?.frases?.[s.frase];
      if (fr && fr.palavras.length > 0) {
        const t = frame / FPS;
        let activeIdx = fr.palavras.findIndex((w) => t >= w.s && t <= w.e);
        if (activeIdx === -1) {
          activeIdx = fr.palavras.findIndex((w) => t < w.s);
          if (activeIdx === -1) activeIdx = fr.palavras.length - 1;
        }
        const activeWord = fr.palavras[activeIdx];
        const sinceWordFrames = Math.max(0, Math.round((t - activeWord.s) * FPS));
        // Agrupa em janelas de 4 palavras para legenda em bloco
        const blockStart = Math.floor(activeIdx / 4) * 4;
        const block = fr.palavras.slice(blockStart, blockStart + 4).map((w) => w.w);
        legenda = {
          estilo: this.sb.legendaEstilo === "bloco" ? "bloco" : "palavra",
          palavras: block,
          ativa: activeIdx - blockStart,
          palavraAtual: activeWord.w,
          sinceWordFrames,
        };
      } else if (total > 0) {
        legenda = undefined;
      }
    }

    return {
      estiloVisual: this.sb.estiloVisual || "cinema",
      seloLugar,
      textoTela,
      legenda,
    };
  }
}
