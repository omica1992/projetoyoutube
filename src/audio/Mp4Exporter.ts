import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { FPS } from "@/engine/Director";
import { CartoonRenderer } from "@/engine/CartoonRenderer";
import { StudioRenderer } from "@/engine/StudioRenderer";
import { Storyboard, TimingsData } from "@/lib/vocabulary";
import { MixResult } from "./SoundEngine";

export interface ExportProgress {
  frame: number;
  totalFrames: number;
  percent: number;
  etaSec: number;
  phase: "render" | "audio" | "finalize";
}

export interface ExportResult {
  mp4Blob: Blob;
  contactSheetBlob: Blob;
  frames: number;
  durationSec: number;
  lufs: number;
}

export interface ExportOptions {
  engine?: "studio" | "cartoon";
  /** Limite de quadros para testes/POC; em produção fica indefinido. */
  maxFrames?: number;
}

interface FrameRenderer {
  load(storyboard: Storyboard, tempos: TimingsData | null): void | Promise<void>;
  getTotalFrames(): number;
  renderFrame(frame: number): void;
  getCanvas(): HTMLCanvasElement;
  dispose(): void;
}

export function checkWebCodecsSupport(): { supported: boolean; reason?: string } {
  if (typeof window === "undefined") return { supported: false, reason: "Somente no navegador." };
  if (!window.isSecureContext) {
    return {
      supported: false,
      reason:
        "O export no navegador exige um contexto seguro (http://localhost:3000 ou HTTPS). Pelo IP da rede (http://192.168...) o WebCodecs fica bloqueado.",
    };
  }
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
    return {
      supported: false,
      reason: "Seu navegador não suporta WebCodecs VideoEncoder. Use Chrome ou Edge atualizado.",
    };
  }
  return { supported: true };
}

async function pickSupportedVideoCodec(width: number, height: number): Promise<string> {
  const candidates = [
    "avc1.640028",
    "avc1.640032",
    "avc1.640033",
    "avc1.640034",
    "avc1.4d002a",
    "avc1.4d0032",
    "avc1.420028",
    "avc1.42001f",
  ];
  for (const codec of candidates) {
    const res = await VideoEncoder.isConfigSupported({
      codec,
      width,
      height,
      bitrate: 16_000_000,
      framerate: FPS,
    });
    if (res.supported) return codec;
  }
  return "avc1.42001f";
}

export async function exportProjectToMp4(
  storyboard: Storyboard,
  tempos: TimingsData | null,
  mix: MixResult,
  onProgress?: (p: ExportProgress) => void,
  options: ExportOptions = {}
): Promise<ExportResult> {
  const check = checkWebCodecsSupport();
  if (!check.supported) {
    throw new Error(check.reason);
  }

  const width = 1080;
  const height = 1920;
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-20000px;top:0;width:1080px;height:1920px;opacity:0;pointer-events:none;overflow:hidden";
  document.body.appendChild(host);

  const renderer: FrameRenderer =
    options.engine === "cartoon" ? new CartoonRenderer(host) : new StudioRenderer(undefined, 1);
  await renderer.load(storyboard, tempos);

  const totalFrames = Math.min(renderer.getTotalFrames(), options.maxFrames ?? Number.POSITIVE_INFINITY);
  if (totalFrames < 1) throw new Error("Nenhum quadro para renderizar.");
  const codec = await pickSupportedVideoCodec(width, height);
  const canEncodeAudio = typeof AudioEncoder !== "undefined";
  const audioSamples = Math.min(mix.left.length, Math.ceil((totalFrames / FPS) * mix.sampleRate));
  const audioLeft = mix.left.subarray(0, audioSamples);
  const audioRight = mix.right.subarray(0, audioSamples);

  let audioConfigOk = false;
  if (canEncodeAudio) {
    try {
      const support = await AudioEncoder.isConfigSupported({
        codec: "mp4a.40.2",
        sampleRate: mix.sampleRate,
        numberOfChannels: 2,
        bitrate: 192_000,
      });
      audioConfigOk = Boolean(support.supported);
    } catch {
      audioConfigOk = false;
    }
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: "avc",
      width,
      height,
    },
    audio: audioConfigOk
      ? {
          codec: "aac",
          sampleRate: mix.sampleRate,
          numberOfChannels: 2,
        }
      : undefined,
    fastStart: "in-memory",
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec,
    width,
    height,
    bitrate: 16_000_000,
    framerate: FPS,
    latencyMode: "quality",
  } as VideoEncoderConfig);

  // Canvas para montar prancha de checagem (8x4 = 32 quadros)
  const cols = 8;
  const rows = 4;
  const sheetCount = cols * rows;
  const tw = 135;
  const th = 240;
  const sheetCanvas = document.createElement("canvas");
  sheetCanvas.width = cols * tw;
  sheetCanvas.height = rows * th;
  const sheetCtx = sheetCanvas.getContext("2d")!;
  sheetCtx.fillStyle = "#090b10";
  sheetCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

  const sheetIndices = new Set<number>();
  for (let i = 0; i < sheetCount; i++) {
    sheetIndices.add(Math.min(totalFrames - 1, Math.floor((i / sheetCount) * totalFrames)));
  }

  const canvas = renderer.getCanvas();
  const tStart = performance.now();
  let sheetCursor = 0;

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (encodeError) throw encodeError;

      while (videoEncoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 8));
      }

      renderer.renderFrame(f);

      if (sheetIndices.has(f) && sheetCursor < sheetCount) {
        const cx = (sheetCursor % cols) * tw;
        const cy = Math.floor(sheetCursor / cols) * th;
        sheetCtx.drawImage(canvas, cx, cy, tw, th);
        sheetCursor++;
      }

      const timestampUs = Math.round((f / FPS) * 1_000_000);
      const durationUs = Math.round((1 / FPS) * 1_000_000);
      const vf = new VideoFrame(canvas, { timestamp: timestampUs, duration: durationUs });
      videoEncoder.encode(vf, { keyFrame: f % 60 === 0 });
      vf.close();

      if (f % 5 === 0 || f === totalFrames - 1) {
        const elapsed = (performance.now() - tStart) / 1000;
        const rate = (f + 1) / Math.max(0.05, elapsed);
        const etaSec = Math.max(0, Math.round((totalFrames - f - 1) / rate));
        onProgress?.({
          frame: f + 1,
          totalFrames,
          percent: Math.round(((f + 1) / totalFrames) * 90),
          etaSec,
          phase: "render",
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress?.({
      frame: totalFrames,
      totalFrames,
      percent: 92,
      etaSec: 2,
      phase: "audio",
    });

    if (audioConfigOk) {
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encodeError = err instanceof Error ? err : new Error(String(err));
        },
      });
      audioEncoder.configure({
        codec: "mp4a.40.2",
        sampleRate: mix.sampleRate,
        numberOfChannels: 2,
        bitrate: 192_000,
      });

      const chunkSize = 1024;
      const totalSamples = audioLeft.length;
      for (let off = 0; off < totalSamples; off += chunkSize) {
        const len = Math.min(chunkSize, totalSamples - off);
        const planar = new Float32Array(len * 2);
        planar.set(audioLeft.subarray(off, off + len), 0);
        planar.set(audioRight.subarray(off, off + len), len);

        const audioData = new AudioData({
          format: "f32-planar",
          sampleRate: mix.sampleRate,
          numberOfFrames: len,
          numberOfChannels: 2,
          timestamp: Math.round((off / mix.sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
    }

    onProgress?.({
      frame: totalFrames,
      totalFrames,
      percent: 97,
      etaSec: 1,
      phase: "finalize",
    });

    await videoEncoder.flush();
    videoEncoder.close();
    if (encodeError) throw encodeError;

    muxer.finalize();

    const contactSheetBlob = await new Promise<Blob>((resolve) =>
      sheetCanvas.toBlob((b) => resolve(b || new Blob()), "image/jpeg", 0.88)
    );

    const mp4Blob = new Blob([target.buffer], { type: "video/mp4" });
    onProgress?.({
      frame: totalFrames,
      totalFrames,
      percent: 100,
      etaSec: 0,
      phase: "finalize",
    });

    return {
      mp4Blob,
      contactSheetBlob,
      frames: totalFrames,
      durationSec: Number((totalFrames / FPS).toFixed(2)),
      lufs: mix.lufs,
    };
  } finally {
    renderer.dispose();
    host.remove();
  }
}
