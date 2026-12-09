"use client";

import React, { useState } from "react";
import { renderMixAudio } from "@/audio/SoundEngine";
import { ProjectData } from "@/lib/vocabulary";

const SLUG = "por-que-gloria-apagou-o-farol";

export default function POCAudioPage() {
  const [status, setStatus] = useState("Clique para medir o mix.");
  const [lufs, setLufs] = useState<number | null>(null);
  const [wavUrl, setWavUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${SLUG}`);
      const { project } = (await res.json()) as { project: ProjectData };
      if (!project.storyboard) throw new Error("Sem storyboard.");
      const voiceRes = await fetch(`/api/projects/${SLUG}/media/voz.wav`);
      const voice = voiceRes.ok ? await voiceRes.arrayBuffer() : null;
      const mix = await renderMixAudio(project.storyboard, project.tempos, voice);
      setLufs(mix.lufs);
      setWavUrl(URL.createObjectURL(mix.wavBlob));
      setStatus(`Mix pronto: ${mix.durationSec.toFixed(2)}s, ${mix.lufs} LUFS.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ padding: 32, fontFamily: "system-ui", background: "#0a0a0a", color: "#eee", minHeight: "100vh" }}>
      <h1>POC · Loudness do mix</h1>
      <p>Mede o áudio do projeto da Glória com K-weighting (BS.1770) e mostra o LUFS final.</p>
      <button onClick={run} disabled={busy} style={{ padding: "10px 18px", borderRadius: 10, background: "#3B82F6", color: "#fff", border: 0 }}>
        {busy ? "Medindo..." : "Medir mix"}
      </button>
      <p style={{ marginTop: 16 }}>{status}</p>
      {lufs !== null && (
        <p style={{ fontSize: 32, fontWeight: 700, color: Math.abs(lufs + 14) < 1 ? "#6ee7a8" : "#ffb86b" }}>
          {lufs} LUFS (alvo −14)
        </p>
      )}
      {wavUrl && (
        <a href={wavUrl} download="mix-14lufs.wav" style={{ display: "inline-block", marginTop: 12, color: "#7FB0FF" }}>
          Baixar WAV do mix
        </a>
      )}
      {error && <p style={{ color: "#ff8a8a" }}>{error}</p>}
    </main>
  );
}
