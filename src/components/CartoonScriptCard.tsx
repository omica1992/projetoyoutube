"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { ScriptData } from "@/lib/vocabulary";

const PPS = 3.0;

interface StageProgress {
  step: number;
  total: number;
  label: string;
}

interface CartoonScriptCardProps {
  roteiro: ScriptData;
  cenario: string;
  onCenarioChange: (value: string) => void;
  onChange: (next: ScriptData) => void;
  onGenerateStoryboard: () => Promise<void>;
  loading: boolean;
  stageProgress?: StageProgress | null;
}

export default function CartoonScriptCard({
  roteiro,
  cenario,
  onCenarioChange,
  onChange,
  onGenerateStoryboard,
  loading,
  stageProgress,
}: CartoonScriptCardProps) {
  const frases = roteiro.frases || [];
  const totalPalavras = frases.join(" ").split(/\s+/).filter(Boolean).length;

  function updatePhrase(index: number, value: string) {
    const next = frases.map((f, i) => (i === index ? value : f));
    onChange({ ...roteiro, frases: next });
  }

  function addPhrase() {
    onChange({ ...roteiro, frases: [...frases, ""] });
  }

  function removePhrase(index: number) {
    if (frases.length <= 2) return;
    onChange({ ...roteiro, frases: frases.filter((_, i) => i !== index) });
  }

  return (
    <>
      <p className="sub">
        Roteiro · edite à vontade antes de aprovar. A primeira frase é o gancho.
      </p>
      <div className="aviso-ia">
        A IA pode cometer erros em fatos, nomes e datas. Revise o roteiro antes de publicar.
      </div>

      <input
        className="titulo-ed"
        type="text"
        value={roteiro.titulo || ""}
        onChange={(e) => onChange({ ...roteiro, titulo: e.target.value })}
        placeholder="Título do vídeo"
      />

      <h3>Cenário sob medida (descreva como quiser)</h3>
      <input
        className="campo cenario-ed"
        type="text"
        maxLength={160}
        value={cenario}
        onChange={(e) => onCenarioChange(e.target.value)}
        placeholder="Ex.: oficina antiga de relógios com lareira, academia neon com espelhos, base em Marte com foguete…"
      />

      <h3>Narração</h3>
      <div className="frases">
        {frases.map((frase, i) => (
          <div className="frase" key={i}>
            <textarea
              className="campo"
              rows={2}
              value={frase}
              onChange={(e) => updatePhrase(i, e.target.value)}
              placeholder={i === 0 ? "Frase de gancho…" : "Próxima frase…"}
            />
            <button
              type="button"
              className="x"
              title="Remover frase"
              onClick={() => removePhrase(i)}
              disabled={frases.length <= 2}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <button type="button" className="btn" style={{ marginTop: 8 }} onClick={addPhrase}>
        + frase
      </button>
      <div className="contagem">
        <b>{frases.filter((f) => f.trim()).length}</b> frases · <b>{totalPalavras}</b> palavras · cerca de{" "}
        <b>{Math.round(totalPalavras / PPS)} s</b> de narração
      </div>

      {loading && stageProgress && (
        <div style={{ marginTop: 14 }}>
          <div className="sub" style={{ marginBottom: 4 }}>
            <Loader2 size={14} className="inline animate-spin" /> {stageProgress.label}
          </div>
          <div className="barra">
            <i style={{ width: `${Math.round((stageProgress.step / stageProgress.total) * 100)}%` }} />
          </div>
        </div>
      )}

      <div className="acoes">
        <button
          type="button"
          className="btn primario"
          disabled={loading}
          onClick={() => void onGenerateStoryboard()}
        >
          {loading ? "Montando storyboard…" : "Gerar Storyboard 3D + Voz"}
        </button>
        <button type="button" className="btn" onClick={() => onChange({ ...roteiro, frases })}>
          Salvar
        </button>
      </div>
    </>
  );
}
