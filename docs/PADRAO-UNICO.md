# PADRÃO ÚNICO — 2.5D (boneco 2D chapado em mundo 3D)

Síntese do melhor de todas as fontes analisadas. Sem inventar: cada número
abaixo vem de medição de referência. O RicksClips original é 2.5D em todas
elas (mromidev, animated-shorts-kit, Stick3D-Pack-v4, STYLE_BIBLE, checker).

Fontes: mromidev/claude-animated-shorts (MIT), thuann-vn/claude-3d-animated-shorts,
Beerwerd/ricks-clips-checker, animated-shorts-kit.zip, Stick3D-Pack-v4.zip,
2 docx (instruções do pack + pipeline de roteiro), engine/ do trilho,
docs/ESTILO-RICKSCLIPS.md e docs/DIRECAO-CENA.md deste repo.
Licenças: só reutilizar código do mromidev (MIT, com atribuição). Do resto,
usar números/regras/ideias, não o código (sem LICENSE visível).

## 1. PERSONAGEM — marionete chapada articulada (nunca Xbot full-3D)

Geometria (SHAPE_GUIDE medido, cabeça HW = largura da cabeça):
- cabeça ovo, h:w 1.00–1.15, mais larga logo abaixo do centro; shear 3–8°;
- corpo pêra/saco 0.75–0.9 HW, altura 1.3–1.9 cabeças, sem pescoço, cabeça sobrepõe o corpo;
- membros palito ~5% HW com afunilamento; mão bola ~12% HW; pé em cunha;
- contorno marrom-escuro quente 2.5–3.2% HW, mais pesado embaixo/na sombra;
- sobrancelha em cunha 6–7% HW (o maior sinal de "desenhado"), ângulo carrega o humor;
- olhos ovais pretos / pálpebras, espaçamento ~0.3 HW; boca pequena 10–15% HW, pode sair do centro;
- cabelo capacete com risca em V fora do centro + mechas pontudas (nunca scallop simétrico);
- chapéu oversized, torto 5–15°;
- sem nariz; rosto fica pequeno e com contraste alto.

Identidade (CHARACTERS.md + Stick3D Look):
- 1 shape signature por personagem (ovo/quadrado/pêra/feijão/redondo); dois vizinhos nunca partilham a família;
- roupa = identidade (terno/gravata, vestido com bolinhas, jaleco, macacão, boné); 16 expressões;
- cabelo: curto/escovado/bob/grisalho/longo/rabo; óculos/barba/boina/boné;
- altura: adulto ~3.5 cabeças; criança ~0.65; forte ~1.1–1.2 largura;
- cabeça #fdf9f6, tinta de cena a 20%, nunca tone-mapped (rosto sempre branco em qualquer luz).

Atuação (ACTION-LIBRARY + puppet.ts + rig.tsx):
- tudo função do quadro (determinístico, sem estado acumulado);
- walk: fase = distância (nunca desliza), bob 3–7%, lean 1–7° por passo, passo 9–12 quadros;
- braços: down/up/hold/point/head/chest/box/shrug + IK de mão (alvo em unidades de altura);
- mão que segura: prop grudado na mão (FaceGroup+hand), objeto segue a mão com bob;
- olhar: alvo (parceiro/prop/câmera), pupilas deslocam, rosto vira 3/4; sem alvo = repouso 3/4 (nunca de frente morto);
- piscar a cada 0.5–2.3s em 4 quadros + 1 a cada troca de expressão;
- respiração sempre ligada; secondary motion (gravata/cabelo) com atraso;
- reações de corpo inteiro: susto (antecipação → pula atrás → mãos na cabeça), nervoso (suor + pupila + corcunda, tremor SÓ no beat tenso), comemorar (pulo + confete), medo (encolhe);
- boca: visemas A/E/O ao falar; dente só em rage/grin/shock;
- billboards YAW-ONLY (nunca inclina com a câmera ou o pé afunda);
- sentar = quadril fixo 0.5m; carregar = objeto na mão + lean; empurrar = mãos no objeto.

## 2. MUNDO 3D — denso, com hierarquia

- 15–20 props úteis por cena; chão/parede com textura (tábua/lajota/carpete/tijolo); janelas ou skyline onde couber; filetes de luz/glow/poeira;
- profundidade em 3 camadas (foreground + sujeito + fundo); objeto herói = o mais detalhado;
- uma cor dominante por cena + acento complementar; grade saturate(1.32) contrast(1.07);
- sol com sombras no quadro inteiro (sombra cobre ~23% do quadro); APENAS luzes reais dão glow;
- portas são buracos reais: personagem para, mão no maçaneta, porta abre para longe, ele atravessa;
- nada flutua/afunda (pé/chão ±2cm); multidão_'.$';_' fundo desfocado ~70% dos quadros;
- nosso Mint GLB para o herói (trator); procedural no mesmo estilo para o resto; mídia no VPS.

## 3. CÂMERA — takes contínuos, não cortes por frase

- take médio ~4.2s; ~1 hard cut por vídeo; resto dissolves de 3–6 quadros em troca de lugar/tempo;
- dentro do take: viajar entre sujeitos (push/pull + arco/pan), nunca cortar; push-in é o padrão (53%), pull-back é reveal (22%);
- moves de 0.6–1.5s, pico de velocidade a ~40%, ease sem parada dura; moves aterrissam NA palavra (substantivo/verbo);
- câmera em movimento 77% do tempo; parado = creep; shake SÓ em impacto real (<0.5s); punch-in por FOV;
- foreground wipe / whip só para esconder mudança de staging;
- nossa direcao.planos continua como autoria, mas compilada para takes (juntar os 19 cortes do trator em ~8 takes).

## 4. TIMELINE + ÁUDIO — a voz manda

- alinhamento forçado palavra a palavra (nunca chute); drift zero; duração do vídeo = duração do áudio;
- ritmo 3.3–3.8 palavras/s; legenda 1–3 palavras, branca extra-bold com contorno, ~70% da altura, pop por palavra;
- texto extra vive DENTRO do mundo (placa, jornal, etiqueta), não overlay;
- SFX esparso (<8/20s, -14dB + ducking), cama musical 10–15dB abaixo da voz; master -14 LUFS; voz sempre dominante;
- roteiro 800–900 chars (30–40s) ou 145–250 palavras (45–65s): gancho paradoxo na frase 1, escalada em 3–6 batidas, "Sabe por quê?", mecanismo + analogia do dia a dia, fecho irônico, sem CTA.

## 5. GATES — nenhum render com gate vermelho

Hard (bloqueiam): gente através de gente/parede/prop; mão fora do objeto que deveria segurar; pé fora do chão; câmera dentro de geometria ou <0.5m da cabeça; rosto cortado (salvo ECU marcado); sujeito escondido ≥5 quadros; foreground tapando o sujeito; objeto da palavra fora do quadro (picturePlan).
Soft (avisam): off-center, tamanho, pés cortados, headroom, legenda sobre rosto, sinal ilegível.
Regra: waiver só com motivo escrito do dono. Medido em v2→v3 real: 7.906 erros → 0.

## 6. WORKFLOW

1. roteiro (fórmula) → 2. voz + alinhamento → 3. beat sheet (3 ideias/cena, a mais inesperada que serve às palavras, ledger: vizinhas nunca repetem layout/câmera/transição/ação) → 4. diretor escreve shot list → 5. stills (contact sheet, gates) → 6. preview → 7. render → 8. mux → 9. contact sheet 1fps do MP4 assistido INTEIRO → 10. entrega + arquiva versão + melhorias no engine compartilhado.
- render local rápido; re-render parcial por cena; checks rodam antes de tudo (`render.command` pattern);
- time por função: personagens/mundo/luz/lógica/câmera donos de arquivos diferentes; judge dá nota 1–10 por round; dono decide (cartoon magic vale).

## 7. LUZ — método número→comparação→prompt

Medir 20 frames nossos vs 20 da referência (brilho, sombra, saturação, contraste, linha) e corrigir o maior gap, de novo a cada round. Lite: sol+sombra+cor (sem haze, sem sol estourado, rostos sem AO roxo). Full: + sombreamento facial que segue o sol + line weight pincel + sobrancelha cunha. Pôr-do-sol: laranja profundo + violeta, sem rosa lavado.
