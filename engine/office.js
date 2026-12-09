// Set de escritório simples para o render genérico: chão, paredes, janela com
// luz, luminárias e alguns móveis. Sem assets externos — só geometria e materiais.
import * as THREE from 'three';

const CORES = {
  floor: ['#b98552', '#a8754a', '#c08e5c', '#a36f43'],
  paredeFundo: '#5f9a8c',
  paredeLado: '#c9a77c',
  teto: '#fbf8f2',
  rodape: '#8a6a4a',
};

function material(cor, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.75, metalness: 0, ...extra });
}

function chaoTextura() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = CORES.floor[i % 4];
    g.fillRect(0, i * 32, 256, 32);
    g.fillStyle = 'rgba(90,60,30,0.25)';
    g.fillRect(0, i * 32, 256, 2);
    g.fillRect((i * 97) % 256, i * 32, 2, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 5);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Monta o escritório centrado em (0, 0) e devolve o grupo.
 * As pessoas ficam por volta de z = 0 e a câmera olha do lado +z.
 */
export function buildOffice(scene, { largura = 18, profundidade = 15, altura = 4.2, chao = 0 } = {}) {
  const grupo = new THREE.Group();
  scene.add(grupo);

  const W = largura;
  const ZB = -profundidade / 2;
  const ZF = profundidade / 2;

  const caixa = (w, h, d, cor, x, y, z, o = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.mat || material(cor));
    m.position.set(x, y, z);
    m.castShadow = !!o.cast;
    m.receiveShadow = true;
    if (o.ink) {
      const contorno = new THREE.Mesh(
        m.geometry,
        new THREE.MeshBasicMaterial({ color: '#2a1612', side: THREE.BackSide })
      );
      contorno.scale.setScalar(1 + o.ink);
      m.add(contorno);
    }
    grupo.add(m);
    return m;
  };

  // chão de tábuas
  caixa(
    W, 0.1, ZF - ZB, '#ffffff', 0, chao - 0.05, (ZB + ZF) / 2,
    { mat: new THREE.MeshStandardMaterial({ map: chaoTextura(), roughness: 0.45, metalness: 0 }) }
  );

  // paredes e teto
  caixa(W, altura, 0.2, CORES.paredeFundo, 0, chao + altura / 2, ZB);
  for (const sx of [-1, 1]) caixa(0.2, altura, ZF - ZB, CORES.paredeLado, (sx * W) / 2, chao + altura / 2, (ZB + ZF) / 2);
  caixa(W, 0.1, ZF - ZB, CORES.teto, 0, chao + altura + 0.05, (ZB + ZF) / 2);
  caixa(W, 0.18, 0.06, CORES.rodape, 0, chao + 0.09, ZB + 0.12);

  // luminárias do teto
  for (const x of [-5, 0, 5]) {
    caixa(2.6, 0.06, 0.4, '#ffffff', x, chao + altura - 0.05, -1, {
      mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.5) }),
    });
    const luz = new THREE.PointLight('#ffe2b8', 6, 9, 1.6);
    luz.position.set(x, chao + altura - 0.6, -1);
    grupo.add(luz);
  }

  // janelas na parede do fundo, com "céu" chapado atrás
  for (const x of [-6.2, 3.2]) {
    caixa(2.4, 1.8, 0.05, '#ffffff', x, chao + 2.3, ZB + 0.12, {
      mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.75, 0.95) }),
    });
    caixa(2.6, 0.1, 0.12, '#f7f5f0', x, chao + 3.25, ZB + 0.15);
    caixa(2.6, 0.1, 0.12, '#f7f5f0', x, chao + 1.35, ZB + 0.15);
    caixa(0.08, 1.9, 0.12, '#f7f5f0', x, chao + 2.3, ZB + 0.15);
  }

  // lousa e porta
  caixa(3.4, 1.6, 0.06, '#ffffff', -2.2, chao + 2.4, ZB + 0.14, { ink: 0.02 });
  caixa(3.5, 0.08, 0.15, '#9aa3ad', -2.2, chao + 1.56, ZB + 0.2);
  caixa(1.1, 2.2, 0.06, '#8a6a4a', 6.6, chao + 1.1, ZB + 0.14, { ink: 0.02 });

  // mesa e cadeiras ao fundo, para dar profundidade
  caixa(2.6, 0.08, 1.2, '#d9b088', 0, chao + 0.74, -3.2, { cast: true });
  for (const [dx, dz] of [[-1.15, -0.5], [1.15, -0.5], [-1.15, 0.5], [1.15, 0.5]]) {
    caixa(0.08, 0.74, 0.08, '#8a6a4a', dx, chao + 0.37, -3.2 + dz);
  }
  caixa(0.9, 0.06, 0.9, '#2f3542', 0, chao + 0.45, -1.8, { cast: true });
  caixa(0.9, 0.5, 0.06, '#2f3542', 0, chao + 0.7, -2.22);

  // planta no canto
  caixa(0.5, 0.5, 0.5, '#c96a3a', 7.2, chao + 0.25, -2.4, { ink: 0.02 });
  const folhas = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 1),
    material('#4f8f4a', { roughness: 0.9 })
  );
  folhas.position.set(7.2, chao + 0.95, -2.4);
  folhas.castShadow = true;
  grupo.add(folhas);

  return grupo;
}
