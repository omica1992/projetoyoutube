"use client";

import { Storyboard, TimingsData } from "@/lib/vocabulary";
import { toMotorStoryboard } from "./cartoonAdapter";

type MotorWindow = Window & {
  ready?: boolean;
  err?: string;
  TOTAL?: number;
  renderFrame?: (frame: number) => void;
};

type MotorPayload = {
  storyboard: Record<string, unknown>;
  tempos: TimingsData | null;
};

const MOTOR_URL = "/cartoon-engine/view.html?v=20261211h";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Roda o motor original do Cartoon em um iframe isolado e expõe o canvas 1080x1920.
 * O storyboard/tempos viajam em iframe.name porque o cena.js lê window.STORYBOARD
 * antes de qualquer módulo terminar de carregar.
 */
export class CartoonRenderer {
  private iframe: HTMLIFrameElement | null = null;
  private totalFrames = 0;
  private canvas: HTMLCanvasElement | null = null;
  private container: HTMLElement | null = null;

  constructor(container?: HTMLElement | null) {
    this.container = container || null;
    if (typeof document === "undefined") {
      throw new Error("CartoonRenderer só funciona no navegador.");
    }
  }

  async load(storyboard: Storyboard, tempos: TimingsData | null): Promise<void> {
    this.dispose();

    const iframe = document.createElement("iframe");
    const payload: MotorPayload = { storyboard: toMotorStoryboard(storyboard), tempos };
    iframe.name = JSON.stringify(payload);
    iframe.src = MOTOR_URL;
    iframe.title = "Motor Cartoon";
    iframe.setAttribute("scrolling", "no");
    iframe.style.width = "1080px";
    iframe.style.height = "1920px";
    iframe.style.border = "0";
    iframe.style.display = "block";
    iframe.style.background = "#000";

    const parent = this.container || document.body;
    parent.appendChild(iframe);
    this.iframe = iframe;

    const started = Date.now();
    while (Date.now() - started < 180_000) {
      const win = iframe.contentWindow as MotorWindow | null;
      if (win?.err) {
        this.dispose();
        throw new Error(`Motor Cartoon: ${win.err}`);
      }
      if (win?.ready && win.renderFrame) {
        this.totalFrames = win.TOTAL || 0;
        this.canvas = iframe.contentDocument?.getElementById("saida") as HTMLCanvasElement | null;
        if (!this.canvas) {
          this.dispose();
          throw new Error("Motor Cartoon não criou o canvas de saída.");
        }
        return;
      }
      await delay(150);
    }

    this.dispose();
    throw new Error("Tempo esgotado aguardando o motor Cartoon.");
  }

  getTotalFrames(): number {
    return this.totalFrames;
  }

  getCanvas(): HTMLCanvasElement {
    if (!this.canvas) throw new Error("O motor Cartoon ainda não foi carregado.");
    return this.canvas;
  }

  renderFrame(frame: number): void {
    const win = this.iframe?.contentWindow as MotorWindow | null;
    if (!win?.renderFrame) throw new Error("O motor Cartoon não está pronto.");
    win.renderFrame(frame);
  }

  dispose(): void {
    if (this.iframe) {
      this.iframe.remove();
      this.iframe = null;
    }
    this.canvas = null;
    this.totalFrames = 0;
  }
}
