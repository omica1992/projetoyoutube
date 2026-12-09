import * as THREE from "three";
import { EfeitoId } from "@/lib/vocabulary";
import { mulberry32 } from "./math";

export class Particles3D {
  public readonly group = new THREE.Group();
  private pool: THREE.Mesh[] = [];
  private activeCount = 0;

  constructor(private readonly grad: THREE.DataTexture) {
    const geo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.group.add(m);
      this.pool.push(m);
    }
  }

  public update(efeito: EfeitoId, timeSec: number, shotStartSec: number, center: THREE.Vector3) {
    for (const m of this.pool) m.visible = false;
    if (!efeito || efeito === "nenhum" || efeito === "tremor" || efeito === "flash") return;

    const age = Math.max(0, timeSec - shotStartSec);
    const rng = mulberry32(991);

    if (efeito === "chuva" || efeito === "raio") {
      this.activeCount = 65;
      for (let i = 0; i < this.activeCount; i++) {
        const m = this.pool[i];
        m.visible = true;
        const x = (rng() - 0.5) * 14 + center.x;
        const z = (rng() - 0.5) * 10 + center.z;
        const y = ((10 - (timeSec * 11 + rng() * 12)) % 10 + 10) % 10;
        m.position.set(x, y, z);
        m.scale.set(0.3, 4.5, 0.3);
        m.rotation.set(0, 0, 0.15);
        (m.material as THREE.MeshBasicMaterial).color.set("#bae6fd");
      }
      return;
    }

    if (efeito === "confete" || efeito === "folhas" || efeito === "estrelas") {
      const colors =
        efeito === "folhas"
          ? ["#22c55e", "#16a34a", "#eab308"]
          : efeito === "estrelas"
          ? ["#fde047", "#facc15", "#fef08a"]
          : ["#ef4444", "#3b82f6", "#eab308", "#22c55e", "#ec4899"];
      this.activeCount = 48;
      for (let i = 0; i < this.activeCount; i++) {
        const m = this.pool[i];
        m.visible = true;
        const x = center.x + (rng() - 0.5) * 7 + Math.sin(timeSec * 2 + i) * 0.4;
        const z = center.z + (rng() - 0.5) * 5;
        const y = ((6.5 - (timeSec * 1.8 + rng() * 6)) % 6.5 + 6.5) % 6.5;
        m.position.set(x, y, z);
        m.scale.set(1.4, 0.4, 1.4);
        m.rotation.set(timeSec * 3 + i, timeSec * 2, i);
        (m.material as THREE.MeshBasicMaterial).color.set(colors[i % colors.length]);
      }
      return;
    }

    if (efeito === "explosao" || efeito === "poeira" || efeito === "fumaca" || efeito === "splash") {
      const col =
        efeito === "explosao"
          ? "#f97316"
          : efeito === "splash"
          ? "#38bdf8"
          : "#cbd5e1";
      this.activeCount = 36;
      const spread = Math.min(3.5, 0.4 + age * (efeito === "explosao" ? 4.5 : 1.4));
      for (let i = 0; i < this.activeCount; i++) {
        const m = this.pool[i];
        m.visible = true;
        const ang = rng() * Math.PI * 2;
        const up = rng() * spread * 1.1;
        m.position.set(
          center.x + Math.cos(ang) * spread * (0.4 + rng() * 0.6),
          0.3 + up,
          center.z + Math.sin(ang) * spread * (0.4 + rng() * 0.6)
        );
        const s = Math.max(0.4, 2.2 - age * 0.6);
        m.scale.setScalar(s);
        m.rotation.set(age + i, i, 0);
        (m.material as THREE.MeshBasicMaterial).color.set(col);
      }
      return;
    }

    // Efeitos flutuantes acima da cabeça: coracoes, notas, zzz, interrogacao, exclamacao, suor
    const colMap: Partial<Record<EfeitoId, string>> = {
      coracoes: "#f43f5e",
      notas: "#a855f7",
      zzz: "#93c5fd",
      interrogacao: "#facc15",
      exclamacao: "#ef4444",
      suor: "#38bdf8",
    };
    const col = colMap[efeito] || "#fde047";
    this.activeCount = 6;
    for (let i = 0; i < this.activeCount; i++) {
      const m = this.pool[i];
      m.visible = true;
      const phase = (timeSec * 1.4 + i * 0.5) % 2.0;
      m.position.set(
        center.x + (i - 2.5) * 0.28 + Math.sin(timeSec * 3 + i) * 0.08,
        2.1 + phase * 0.65,
        center.z + 0.15
      );
      m.scale.set(1.5, 1.5, 1.5);
      m.rotation.set(0, timeSec * 2 + i, 0);
      (m.material as THREE.MeshBasicMaterial).color.set(col);
    }
  }
}
