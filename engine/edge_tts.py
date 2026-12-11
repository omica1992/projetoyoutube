# Fallback de narração do worker: Edge TTS (voz neural pt-BR) no lugar do Gemini
# quando a cota gratuita estoura. Gera voz.wav + tempos.json no mesmo formato.
import asyncio
import json
import os
import subprocess
import sys
import wave

import edge_tts

SR = 24000
FPS = 30
PAUSA = 0.22
VOZES = {
    "Kore": "pt-BR-FranciscaNeural",
    "Puck": "pt-BR-AntonioNeural",
    "Charon": "pt-BR-AntonioNeural",
    "Aoede": "pt-BR-FranciscaNeural",
    "Fenrir": "pt-BR-AntonioNeural",
    "Leda": "pt-BR-FranciscaNeural",
    "Orus": "pt-BR-AntonioNeural",
    "Zephyr": "pt-BR-FranciscaNeural",
}


def mp3_para_pcm(mp3_path):
    p = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", mp3_path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
        capture_output=True,
        check=True,
    )
    return p.stdout


async def sintetizar(frase, idx, voz, rate, tmp):
    mp3 = os.path.join(tmp, f"frase-{idx}.mp3")
    com = edge_tts.Communicate(frase, voz, rate=rate, boundary="WordBoundary")
    palavras = []
    with open(mp3, "wb") as f:
        async for ev in com.stream():
            if ev["type"] == "audio":
                f.write(ev["data"])
            elif ev["type"] == "WordBoundary":
                palavras.append(
                    {
                        "w": ev["text"],
                        "offs": ev["offset"] / 10_000_000,
                        "dur": ev["duration"] / 10_000_000,
                    }
                )
    return mp3, palavras


async def main():
    entrada, out_dir = sys.argv[1], sys.argv[2]
    with open(entrada, encoding="utf-8") as f:
        dados = json.load(f)
    frases = [str(x).strip() for x in dados.get("frases", []) if str(x).strip()]
    voz = VOZES.get(dados.get("voz") or "Kore", "pt-BR-FranciscaNeural")
    rate = os.environ.get("EDGE_RATE", "-4%")
    os.makedirs(out_dir, exist_ok=True)

    pcm_total = bytearray()
    tempos_frases = []
    cursor = 0.0
    for i, frase in enumerate(frases):
        mp3, palavras = await sintetizar(frase, i, voz, rate, out_dir)
        pcm = mp3_para_pcm(mp3)
        dur = len(pcm) / 2 / SR
        inicio = cursor
        fim = inicio + dur
        cursor = fim + PAUSA
        pcm_total.extend(pcm)
        pcm_total.extend(b"\x00\x00" * int(SR * PAUSA))
        tempos_frases.append(
            {
                "texto": frase,
                "s": round(inicio, 3),
                "e": round(fim, 3),
                "palavras": [
                    {
                        "w": p["w"],
                        "s": round(inicio + p["offs"], 3),
                        "e": round(inicio + p["offs"] + p["dur"], 3),
                    }
                    for p in palavras
                ],
            }
        )
        print(f"edge: frase {i+1}/{len(frases)} {dur:.2f}s", flush=True)

    duracao = round(max(0.0, cursor - PAUSA), 3)
    with wave.open(os.path.join(out_dir, "voz.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(pcm_total))

    tempos = {
        "duracao": duracao,
        "quadros": max(30, round(duracao * FPS)),
        "fps": FPS,
        "frases": tempos_frases,
    }
    with open(os.path.join(out_dir, "tempos.json"), "w", encoding="utf-8") as f:
        json.dump(tempos, f, ensure_ascii=False, indent=1)
    print(f"edge ok: {duracao}s / {tempos['quadros']} quadros", flush=True)


asyncio.run(main())
