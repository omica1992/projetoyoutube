# Estilo RicksClips — guia de produção do estúdio

Este documento consolida o que estava nas skills
`claude-3d-animated-shorts` e `shorts-animados-3d` e define como o app
deve se comportar nos presets `ricksclips60` e `ricksclips90`.

## Referência

- Canal: RicksClips (`@RicksClips3000`).
- Linguagem: personagens de cabeça branca, corpo de pera, braços e pernas de
  palito, contorno de nanquim, mundo 3D iluminado, legenda palavra por palavra.
- História: fato estranho ou paradoxo dito como fato → contexto → deboche de
  um cético → evidência inicial favorece o cético → desastre/virada → ciência
  em uma linha com número real + analogia do dia a dia → fecho que volta ao
  gancho.
- Duração: 45–90 s. Ritmo: 3,3–4,1 palavras/s (alvo 3,8).
- Visual: cenário 3D rico, vários objetos e figurantes, câmera sempre em
  movimento, legenda uma palavra por vez, branca com contorno escuro.

## Presets do app

| Preset | Duração | Palavras/s | Planos | Uso |
|---|---|---|---|---|
| `estudio` | 30 s | 3,0 | 8–10 | formato antigo, rápido |
| `ricksclips60` | 60 s | 3,8 | 15–20 | shorts de história/curiosidade |
| `ricksclips90` | 90 s | 3,8 | 20–28 | versão longa, vários cenários |

O preset define a duração e o ritmo; o formato (`real`, `historia`,
`curiosidade`…) define os beats narrativos. Os dois se combinam.

## O que o gerador precisa exigir

1. **Gancho em ação nos primeiros 8 s.** Nada de “hoje vamos falar sobre”.
2. **Cenário 3D rico**, não fundo vazio: trilhos, estação, floresta, cidade,
   oficina, laboratório. Cada locação precisa de objetos de cena.
3. **Multidão**: o motor tem `multidao`; use figurantes além do elenco
   principal.
4. **15–28 planos**, cada frase com uma ação visível. Proibido plano de rosto
   falando por 6 s.
5. **Câmera variando**: close, médio, aberto, detalhe, travelling, grua.
6. **Objeto na mão e foco em objeto** quando a frase pede (livro, chave,
   caminhão, freezer).
7. **Locação de cada elemento/modelo/fenômeno**: nada de freezer na biblioteca.
8. **Duração real**: depois do TTS, comparar `tempos.duracao` com a meta; se
   passar de 15%, encurtar o texto ou aumentar o ritmo da voz.
9. **Elenco distinto**: no máximo uma pessoa por cor de camisa; usar chapéu,
   avental, óculos, terno e capacete.
10. **QA**: rodar `corrigirStoryboard` e mostrar os avisos no editor.

## O que o app já faz

- `ESTILOS_VIDEO` em `src/lib/vocabulary.ts`;
- preset no seletor de estilo da etapa Ideia;
- `generateScript` usa duração, palavras/s e número de planos do preset;
- `generateStoryboard` recebe o estilo e pede cenário rico/multidão;
- `corrigirStoryboard` valida locação, evento, foco e elenco;
- painel “QA do storyboard” na etapa Storyboard.

## O que ainda falta para chegar no nível do canal

- assets 3D mais detalhados (trilhos, estação, floresta, multidão);
- pós-processamento completo (SMAA, N8AO, ACES) no motor cartoon;
- animações específicas para “corrente”, “secagem”, “congelamento”;
- voz e sound design mais trabalhados;
- comparar quadros com um short de referência antes de publicar.

## Regra de ouro

Não opinar, medir. Se um quadro não mostra a ação que a frase diz, o plano
está errado — mesmo que o texto esteja bonito.
