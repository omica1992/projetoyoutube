# Catálogo de cenas e objetos 3D realistas

Este é o catálogo que transforma o texto da história em **objetos 3D de verdade**
no palco. Ele existe para resolver o problema do "carro de brinquedo": em vez de
uma caixa procedural, o motor carrega um GLB PBR do acervo CC0 do
**[Mint](https://mint.gg/free-3d-models)**.

## O acervo

| Métrica | Valor |
|---|---|
| Modelos no Mint | ~9.250 |
| Modelos no estilo `realistic` | ~7.550 |
| Peso típico de um GLB | 1–3 MB |
| Triângulos típicos | ~19 mil |
| Materiais | PBR com baseColor + metallicRoughness + normal |
| Licença | CC0 (uso livre, inclusive comercial) |

O catálogo completo fica em cache de 24 h no servidor
(`src/lib/mintProps.ts`). O download é direto do CDN do Mint e o GLB é
revalidado (magic `glTF`, tamanho máximo) antes de entrar no projeto.

## Duas camadas

1. **Kits de cena** (`KITS_CENA` em `src/lib/kitsCena.ts`): reconhecem o tema
   da história e sabem qual cenário do motor usar, quais objetos de ambientação
   colocar e quais shots funcionam.
2. **Catálogo de objetos** (`CATALOGO_OBJETOS`): 68 objetos que o motor sabe
   encenar, cada um com palavras-gatilho, categoria do Mint, consulta em inglês
   e **altura real em metros**.

Exemplos de altura usados na escala:

| Objeto | Altura |
|---|---|
| Carro sedan | 1,45 m |
| Caminhonete | 1,90 m |
| Caminhão baú | 2,90 m |
| Ônibus | 3,10 m |
| Trem / locomotiva | 4,20 m |
| Casa | 6,00 m |
| Árvore (carvalho) | 7,00 m |
| Vaca | 1,50 m |
| Cavalo | 1,70 m |
| Cachorro | 0,70 m |
| Xícara/microscópio | 0,50 m |

## Kits disponíveis

| Kit | Cenário do motor | Props de ambientação |
|---|---|---|
| Estrada / rodovia | campo | poste, cerca |
| Ferrovia / trilho | campo | trem, poste |
| Rua / cidade | cidade | poste, semáforo, hidrante |
| Floresta | floresta | árvore, pedra |
| Acampamento | floresta | barraca, fogueira |
| Praia / litoral | litoral | barco, palmeira |
| Casa / sala | casa | sofá, estante |
| Cozinha | cozinha | geladeira, mesa |
| Laboratório | laboratorio | microscópio, computador |
| Escola / sala de aula | escola | mesa, estante |
| Hospital / clínica | hospital | computador, pia |
| Escritório | escritorio | computador, cadeira |
| Fazenda / sítio | campo | vaca, cerca |
| Deserto / dunas | deserto | pedra, carro |
| Neve / montanha | neve | pinheiro, cabana |
| Espaço | espaco | foguete, satélite |
| Obra / construção | oficina | cone, contêiner |
| Oficina mecânica | oficina | carro, barril |
| Academia | academia | haltere |
| Vila / medieval | vila | barril, caixa, cavalo |
| Tribunal | tribunal | mesa, cadeira |
| Salão / palácio | salao | cadeira |
| Palco / show | palco | — |

> O motor do cartoon não tem um cenário de trilho próprio; o kit usa `campo` e
> posiciona a locomotiva ao fundo. O trilho "de cinema" continua no motor de
> referência `engine/main.js`.

## Como a escolha acontece

`propsParaTema(texto, lugares)`:

1. normaliza o texto (sem acento, minúsculo);
2. procura as palavras-gatilho de cada objeto no texto da história;
3. ordena pela ordem em que aparecem e guarda no máximo **3 objetos**;
4. resolve conflitos (ex.: "caminhão do bombeiro" vira só o caminhão de
   bombeiros; "chalé" não duplica "casa");
5. completa com a ambientação do kit quando o texto cita menos de 3 objetos;
6. distribui as posições (`direita`, `esquerda`, `centro`, `fundo`...) sem
   sobrepor;
7. escolhe o lugar do storyboard cujo cenário combina com o kit.

Se o Mint não tiver o objeto, ele **não entra** — nada de caixa genérica.

## Fluxo no servidor

```
POST /api/ai/storyboard (SSE)
  → generateStoryboard()
  → anexarPropsReais()
      → propsParaTema()
      → buscarModeloMint(consulta, { categoria, estilo: "realistic" })
      → baixarGlb() (valida GLB)
      → upload no bucket studio-media
      → storyboard.props = [{ nome, glbUrl, onde, altura, lugar, giro }]
```

O GLB é servido por `/api/projects/<slug>/props/<arquivo>.glb` (proxy do bucket
privado), então a URL não expira e não tem CORS.

## Como o motor desenha

Em `public/cartoon-engine/main.js`:

- gera um **environment map** (PMREM) uma vez — sem ele o metal dos carros fica
  preto e o objeto parece de brinquedo;
- normaliza cada GLB pela **altura em metros**;
- aplica `giro` antes de medir a caixa envolvente;
- assenta o objeto no chão (`-boundingBox.min.y`);
- posiciona em um ponto visível do quadro vertical;
- objetos com mais de 4 m vão mais para o fundo para não engolir o ator;
- liga sombra e `envMapIntensity` nos materiais PBR.

## Como adicionar um objeto

Em `src/lib/kitsCena.ts`:

```ts
{
  id: "guindaste",
  nome: "Guindaste",
  palavras: ["guindaste", "crane"],
  categoria: "Construction and industrial",
  consulta: "crane",
  altura: 8,
  onde: "fundo",
  evitar: "toy|figurine",
  substitui: ["escavadeira"],
}
```

Depois valide a consulta:

```
GET /api/props/catalogo?q=guindaste&glb=1
```

O retorno traz os 6 melhores GLBs reais do Mint. Se o topo não for o objeto
certo, ajuste `consulta`, `categoria` ou `evitar`.

## Testar um still sem Gemini

```bash
node engine/cartoon-still.cjs public/videos/proptest/storyboard.json \
  public/videos/proptest/tempos.json out/proptest.jpg 120
```

O script sobe um servidor estático de `public/`, injeta o storyboard no motor,
renderiza o quadro e grava o JPG. Ele imprime `propsOk` e a posição NDC de cada
prop (`propDebug`), útil para saber se o objeto caiu dentro do quadro.

## Limitações

- Os GLBs são **estáticos** (sem animação de rig). Para personagens, o rig
  cartoon continua sendo o do motor.
- Máximo de 4 props por projeto, 3 escolhidos automaticamente.
- Objetos muito específicos (uma pessoa histórica, uma máquina inexistente no
  Mint) ainda precisam de modelagem própria.
- O estilo realista contrasta com o traço de papel do cenário; a calibração
  atual puxa os props para o fundo e suaviza o metal para conviver melhor.
