/**
 * Anexa objetos 3D realistas ao storyboard, sem intervenção do usuário.
 *
 * Lê o texto da história, escolhe os objetos citados (catálogo em kitsCena),
 * busca o GLB realista no Mint, sobe para o storage do projeto e registra em
 * `storyboard.props` com altura, lugar e posição. É best-effort: se o acervo
 * não tiver o objeto, ele simplesmente não entra — nada de caixa genérica.
 */
import type { Storyboard } from "./vocabulary";
import { propsParaTema } from "./kitsCena";
import { buscarModeloMint, baixarGlb, subirGlb, gravarGlbLocal } from "./mintProps";

const LIMITE_PROPS = 3;
const ORCAMENTO_MS = 75_000;

export interface ResultadoProps {
  adicionados: number;
  nomes: string[];
  kit?: string;
}

export async function anexarPropsReais(
  storyboard: Storyboard,
  slug: string,
  texto: string
): Promise<ResultadoProps> {
  const inicio = Date.now();
  const pedidos = propsParaTema(texto, storyboard.lugares, LIMITE_PROPS);
  if (!pedidos.length) return { adicionados: 0, nomes: [] };

  const atuais = Array.isArray(storyboard.props) ? [...storyboard.props] : [];
  const nomes = new Set(atuais.map((p) => p.nome.toLowerCase()));
  const novos: NonNullable<Storyboard["props"]> = [];

  for (const pedido of pedidos) {
    if (Date.now() - inicio > ORCAMENTO_MS) break;
    if (nomes.has(pedido.nome.toLowerCase())) continue;

    try {
      const candidatos = await buscarModeloMint(pedido.consulta, {
        categoria: pedido.categoria || undefined,
        estilo: "realistic",
        limite: 3,
        maxKb: 8_000,
        evitar: pedido.evitar,
      });
      if (!candidatos.length) continue;

      // tenta até 2 candidatos; se o download falhar, vai para o próximo
      for (const modelo of candidatos.slice(0, 2)) {
        try {
          const glb = await baixarGlb(modelo);
          const fileName = `${modelo.slug}.glb`;
          const glbUrl =
            (slug ? await subirGlb(slug, fileName, glb).catch(() => null) : null) ||
            (slug ? await gravarGlbLocal(slug, fileName, glb).catch(() => null) : null) ||
            modelo.downloadUrl;

          novos.push({
            nome: pedido.nome,
            glbUrl,
            onde: pedido.onde,
            altura: pedido.altura,
            lugar: pedido.lugar,
            giro: pedido.giro,
          });
          nomes.add(pedido.nome.toLowerCase());
          break;
        } catch {
          // tenta o próximo candidato
        }
      }
    } catch {
      // prop individual é best-effort
    }
  }

  if (novos.length) {
    // Um modelo procedural com o mesmo nome do objeto real vira duplicata
    // (ex.: trator de caixas vermelhas + trator GLB). O GLB ganha.
    if (Array.isArray(storyboard.modelosCustom)) {
      const nomes = novos.map((p) => p.nome.toLowerCase());
      storyboard.modelosCustom = storyboard.modelosCustom.filter((m) => {
        const n = (m.nome || "").toLowerCase();
        return !nomes.some((x) => n.includes(x) || x.includes(n));
      });
    }
    // mantém no máximo 4 props no total para o render não pesar
    storyboard.props = [...atuais, ...novos].slice(0, 4);
  }

  return { adicionados: novos.length, nomes: novos.map((p) => p.nome) };
}
