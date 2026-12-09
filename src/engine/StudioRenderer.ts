import * as THREE from "three";
import { AtividadeId, Storyboard, TimingsData } from "@/lib/vocabulary";
import { applyCharacterAnimation } from "./Animations";
import { buildCharacterRig, setRigProp, StylizedCharacterRig } from "./CharacterRig";
import { Director, FPS } from "./Director";
import { ease, mulberry32 } from "./math";
import { Particles3D } from "./Particles3D";
import {
  buildActivityProp,
  buildCustomModel3D,
  buildFenomeno3D,
  buildScenario,
  BuiltElement,
  BuiltFenomeno3D,
  BuiltScenario,
} from "./Scenarios";
import { createToonGradient } from "./textures";

const W0 = 1080;
const H0 = 1920;

export class StudioRenderer {
  private readonly webglCanvas: HTMLCanvasElement;
  private readonly outputCanvas: HTMLCanvasElement;
  private readonly outCtx: CanvasRenderingContext2D;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly grad: THREE.DataTexture;

  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly cloudsGroup: THREE.Group;
  private readonly skyUniforms: {
    top: { value: THREE.Color };
    hor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    sunCol: { value: THREE.Color };
  };
  private readonly skyMesh: THREE.Mesh;

  private readonly rtColor: THREE.WebGLRenderTarget;
  private readonly rtNd: THREE.WebGLRenderTarget;
  private readonly postCam: THREE.OrthographicCamera;
  private readonly postScene: THREE.Scene;
  private readonly postUniforms: {
    tColor: { value: THREE.Texture };
    tNd: { value: THREE.Texture };
    res: { value: THREE.Vector2 };
    sat: { value: number };
    vig: { value: number };
    flash: { value: number };
  };
  private readonly ndMat: THREE.ShaderMaterial;

  private readonly raycaster = new THREE.Raycaster();
  private readonly particles: Particles3D;
  private scenarios: BuiltScenario[] = [];
  private activeScenarioIndex = 0;
  private activityProps = new Map<AtividadeId, THREE.Group>();
  private customModelGroups: THREE.Group[] = [];
  private fenomenosBuilt: Map<string, BuiltFenomeno3D> = new Map();
  private rigs = new Map<string, StylizedCharacterRig>();
  private director: Director | null = null;
  private width: number;
  private height: number;
  private disposed = false;

  constructor(outputCanvas?: HTMLCanvasElement, scale = 1) {
    const s = Math.max(0.25, Math.min(1, scale));
    this.width = Math.round((W0 * s) / 4) * 4;
    this.height = Math.round((H0 * s) / 4) * 4;

    this.webglCanvas = document.createElement("canvas");
    this.outputCanvas = outputCanvas || document.createElement("canvas");
    this.outputCanvas.width = this.width;
    this.outputCanvas.height = this.height;
    this.outCtx = this.outputCanvas.getContext("2d")!;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.webglCanvas,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog("#dbeafe", 25, 95);
    this.camera = new THREE.PerspectiveCamera(40, this.width / this.height, 0.1, 400);
    this.grad = createToonGradient();

    // Sky Dome
    this.skyUniforms = {
      top: { value: new THREE.Color("#38bdf8") },
      hor: { value: new THREE.Color("#bae6fd") },
      sunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      sunCol: { value: new THREE.Color("#fffbeb") },
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(220, 24, 14),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; varying vec3 vP;
          void main(){
            float h = clamp(vP.y, 0.0, 1.0);
            vec3 c = mix(hor, top, pow(h, 0.55));
            float s = max(dot(normalize(vP), normalize(sunDir)), 0.0);
            c += sunCol * (smoothstep(0.994, 0.998, s) + 0.25 * pow(s, 18.0));
            gl_FragColor = vec4(c, 1.0);
          }`,
      })
    );
    this.skyMesh.userData.isSky = true;
    this.scene.add(this.skyMesh);

    this.hemi = new THREE.HemisphereLight("#e0f2fe", "#86efac", 1.05);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight("#fffbeb", 1.85);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(scale >= 0.75 ? 2048 : 1024, scale >= 0.75 ? 2048 : 1024);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.camera.left = -16;
    this.sun.shadow.camera.right = 16;
    this.sun.shadow.camera.top = 16;
    this.sun.shadow.camera.bottom = -16;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 90;
    this.scene.add(this.sun, this.sun.target);

    // Rim light (recorte cinematográfico para destacar personagens 3D)
    this.rimLight = new THREE.DirectionalLight("#fff2dc", 0.75);
    this.rimLight.position.set(-6, 7, -10);
    this.scene.add(this.rimLight, this.rimLight.target);

    // Nuvens 3D estilizadas para exteriores
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, fog: false });
    const rng = mulberry32(90);
    for (let i = 0; i < 10; i++) {
      const cluster = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.4 + b * 0.6, 10, 8), cloudMat);
        puff.position.set((b - 1) * 2.2, b === 1 ? 0.6 : 0, 0);
        puff.scale.set(1.3, 0.75, 0.9);
        cluster.add(puff);
      }
      const ang = Math.PI * (0.9 + rng() * 1.2);
      const dist = 55 + rng() * 35;
      cluster.position.set(Math.cos(ang) * dist, 18 + rng() * 12, Math.sin(ang) * dist);
      cluster.userData.baseX = cluster.position.x;
      this.cloudsGroup.add(cluster);
    }
    this.scene.add(this.cloudsGroup);

    this.particles = new Particles3D(this.grad);
    this.scene.add(this.particles.group);

    // Render targets & pós-processamento cel-shading (contorno por normal/profundidade + grading)
    this.rtColor = new THREE.WebGLRenderTarget(this.width, this.height, {
      samples: scale >= 0.75 ? 2 : 0,
      type: THREE.HalfFloatType,
    });
    this.rtNd = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });

    this.ndMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n * 0.5 + 0.5, vD); }`,
      side: THREE.DoubleSide,
    });

    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postUniforms = {
      tColor: { value: this.rtColor.texture },
      tNd: { value: this.rtNd.texture },
      res: { value: new THREE.Vector2(this.width, this.height) },
      sat: { value: 1.08 },
      vig: { value: 0.22 },
      flash: { value: 0 },
    };
    this.postScene = new THREE.Scene();
    this.postScene.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: this.postUniforms,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
          fragmentShader: `uniform sampler2D tColor, tNd; uniform vec2 res; uniform float sat, vig, flash; varying vec2 vUv;
            float edge(vec2 uv){
              vec4 c = texture2D(tNd, uv);
              if (dot(c.rgb, c.rgb) < 0.01) return 0.0;
              float d = max(c.a, 0.1);
              vec3 n = c.rgb * 2.0 - 1.0;
              float e = 0.0;
              float r = clamp(7.0 / d, 0.7, 1.5);
              for (int i = 0; i < 8; i++){
                float a = float(i) * 0.785398;
                vec2 o = vec2(cos(a), sin(a)) * r / res;
                vec4 s = texture2D(tNd, uv + o);
                float ds = dot(s.rgb, s.rgb) < 0.01 ? 1000.0 : s.a;
                vec3 ns = s.rgb * 2.0 - 1.0;
                e = max(e, smoothstep(0.015, 0.04, (ds - d) / d));
                if (abs(ds - d) / d < 0.05) e = max(e, smoothstep(0.84, 0.65, dot(n, ns)) * 0.75);
              }
              return e * (1.0 - smoothstep(45.0, 110.0, d));
            }
            void main(){
              vec3 col = texture2D(tColor, vUv).rgb;
              float e = edge(vUv);
              col = mix(col, vec3(0.03, 0.03, 0.05), e * 0.85);
              float lum = dot(col, vec3(0.299, 0.587, 0.114));
              col = mix(vec3(lum), col, sat);
              vec2 q = vUv - 0.5;
              col *= 1.0 - vig * dot(q, q) * 2.2;
              col = mix(col, vec3(1.0), flash);
              gl_FragColor = vec4(col, 1.0);
            }`,
        })
      )
    );
  }

  public load(storyboard: Storyboard, tempos: TimingsData | null) {
    if (this.disposed) return;

    for (const sc of this.scenarios) {
      this.scene.remove(sc.group);
    }
    this.scenarios = [];
    for (const cm of this.customModelGroups) {
      this.scene.remove(cm);
    }
    this.customModelGroups = [];
    for (const fb of this.fenomenosBuilt.values()) {
      this.scene.remove(fb.group);
    }
    this.fenomenosBuilt.clear();
    for (const prop of this.activityProps.values()) {
      this.scene.remove(prop);
    }
    this.activityProps.clear();
    for (const rig of this.rigs.values()) {
      this.scene.remove(rig.root);
    }
    this.rigs.clear();

    this.director = new Director(storyboard, tempos);
    const seedBase = storyboard.semente || 17;
    this.scenarios = this.director.lugares.map((lugar, i) => {
      const built = buildScenario(
        lugar.cenario,
        storyboard.elementos || [],
        seedBase + i * 101,
        this.grad,
        lugar
      );
      built.group.visible = i === 0;
      this.scene.add(built.group);
      return built;
    });
    this.activeScenarioIndex = 0;

    // Modelos 3D procedurais sob medida
    for (const mod of storyboard.modelosCustom || []) {
      const meshGroup = buildCustomModel3D(mod, this.grad);
      const targetIdx = mod.lugar
        ? Math.max(0, this.director.lugares.findIndex((l) => l.id === mod.lugar))
        : 0;
      const targetScenario = this.scenarios[targetIdx] || this.scenarios[0];
      if (targetScenario) {
        targetScenario.group.add(meshGroup);
      } else {
        this.scene.add(meshGroup);
        this.customModelGroups.push(meshGroup);
      }
    }

    // Fenômenos 3D dinâmicos
    for (const fen of storyboard.fenomenos || []) {
      const builtFen = buildFenomeno3D(fen, this.grad);
      this.scene.add(builtFen.group);
      this.fenomenosBuilt.set(fen.id, builtFen);
    }

    for (const actor of storyboard.elenco || []) {
      const rig = buildCharacterRig(actor, this.grad);
      const [x, z] = this.director.getActorBasePos(actor.id);
      rig.root.position.set(x, 0, z);
      this.scene.add(rig.root);
      this.rigs.set(actor.id, rig);
    }
  }

  private getActiveScenario(): BuiltScenario | null {
    return this.scenarios[this.activeScenarioIndex] || this.scenarios[0] || null;
  }

  public getTotalFrames(): number {
    return this.director?.totalFrames || 90;
  }

  private applyCameraObstacleGuard(pos: [number, number, number], look: [number, number, number]): [number, number, number] {
    const active = this.getActiveScenario();
    if (!active) return pos;
    const vLook = new THREE.Vector3(...look);
    const vPos = new THREE.Vector3(...pos);
    const dir = vPos.clone().sub(vLook);
    const len = dir.length();
    if (len < 1.3) return pos;
    dir.divideScalar(len);
    this.raycaster.set(vLook, dir);
    this.raycaster.near = Math.max(1.0, len * 0.35);
    this.raycaster.far = len;
    const hits = this.raycaster.intersectObjects(active.group.children, true);
    if (hits.length > 0 && hits[0].distance < len - 0.35) {
      const safeDist = Math.max(1.2, hits[0].distance - 0.35);
      const clamped = vLook.addScaledVector(dir, safeDist);
      return [clamped.x, Math.max(0.4, clamped.y), clamped.z];
    }
    return pos;
  }

  private applyElementEvents(frame: number) {
    const active = this.getActiveScenario();
    if (!active || !this.director) return;
    // Reset base transforms
    for (const el of active.elements.values()) {
      el.group.visible = true;
      el.group.position.copy(el.basePos);
      el.group.rotation.copy(el.baseRot);
      el.group.scale.setScalar(1);
      if (el.lightRef) el.lightRef.intensity = 6;
    }

    const events = this.director.activeElementEvents(frame);
    for (const ev of events) {
      const el: BuiltElement | undefined = active.elements.get(ev.elemento);
      if (!el) continue;
      const p = ev.progress;
      switch (ev.acao) {
        case "aparecer":
          el.group.scale.setScalar(ease.back(Math.min(1, p * 2)));
          break;
        case "sumir":
          el.group.visible = p < 0.4;
          break;
        case "balancar":
          el.group.rotation.z = Math.sin(p * Math.PI * 6) * 0.14;
          break;
        case "tremer":
          el.group.position.x = el.basePos.x + Math.sin(p * 40) * 0.12;
          break;
        case "cair":
        case "desabar":
          el.group.rotation.x = Math.min(1.2, p * 1.6);
          el.group.position.y = Math.max(-0.5, el.basePos.y - p * 1.2);
          break;
        case "subir":
          el.group.position.y = el.basePos.y + p * 6.0;
          break;
        case "girar":
          el.group.rotation.y = el.baseRot.y + p * Math.PI * 2;
          break;
        case "apagar":
          if (el.lightRef) el.lightRef.intensity = 0;
          if (el.beaconMesh) (el.beaconMesh.material as THREE.MeshBasicMaterial).color.set("#334155");
          break;
        case "acender":
          if (el.lightRef) el.lightRef.intensity = 16;
          if (el.beaconMesh) (el.beaconMesh.material as THREE.MeshBasicMaterial).color.set("#fef08a");
          break;
        case "abrir":
          if (el.doorMesh) el.doorMesh.rotation.y = -p * 1.3;
          break;
        case "explodir":
          el.group.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.35);
          break;
        default:
          el.group.position.x = el.basePos.x + Math.sin(p * Math.PI) * 1.5;
      }
    }
  }

  public renderFrame(frame: number) {
    if (this.disposed || !this.director) return;
    const f = Math.max(0, Math.min(this.director.totalFrames - 1, Math.round(frame)));
    const t = f / FPS;

    const shot = this.director.shotAt(f);
    this.activeScenarioIndex = this.director.lugarIndexAt(f);
    this.scenarios.forEach((sc, idx) => {
      sc.group.visible = idx === this.activeScenarioIndex;
    });
    const activeSc = this.getActiveScenario();

    const camRaw = this.director.camAt(f);
    const safePos = this.applyCameraObstacleGuard(camRaw.pos, camRaw.look);
    const light = this.director.lightFor(shot);

    // Luz, rim light, céu e nuvens
    this.skyUniforms.top.value.set(light.skyTop);
    this.skyUniforms.hor.value.set(light.skyHor);
    this.skyUniforms.sunCol.value.set(light.sunColor);
    this.hemi.color.set(light.hemiSky);
    this.hemi.groundColor.set(light.hemiGround);
    this.hemi.intensity = light.hemiIntensity;
    this.sun.color.set(light.sunColor);
    this.sun.intensity = light.sunIntensity;
    this.rimLight.color.set(light.noite ? "#60a5fa" : "#fff2dc");
    this.rimLight.intensity = light.noite ? 1.15 : 0.7;
    this.rimLight.target.position.set(...camRaw.look);
    (this.scene.fog as THREE.Fog).color.set(light.fog);
    (this.scene.fog as THREE.Fog).near = light.fogNear;
    (this.scene.fog as THREE.Fog).far = light.fogFar;

    this.cloudsGroup.visible = !activeSc?.isInterior;
    if (this.cloudsGroup.visible) {
      this.cloudsGroup.children.forEach((cl, idx) => {
        cl.position.x = (cl.userData.baseX || 0) + Math.sin(t * 0.08 + idx) * 4;
      });
    }

    const az = (light.sunAzimuth * Math.PI) / 180;
    const el = (light.sunElevation * Math.PI) / 180;
    const sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    this.skyUniforms.sunDir.value.copy(sunDir);
    this.sun.position.copy(sunDir).multiplyScalar(32);
    this.sun.target.position.set(...camRaw.look);

    // Câmera
    this.camera.position.set(...safePos);
    this.camera.lookAt(...camRaw.look);
    this.camera.rotateZ((camRaw.roll * Math.PI) / 180);
    this.camera.fov = camRaw.fov;
    this.camera.updateProjectionMatrix();
    this.skyMesh.position.copy(this.camera.position);

    // Cenário, fenômenos 3D e eventos
    activeSc?.animate(t);
    this.applyElementEvents(f);
    for (const fb of this.fenomenosBuilt.values()) {
      fb.group.visible = false;
    }
    for (const activeFen of this.director.activeFenomenosAt(f)) {
      const fb = this.fenomenosBuilt.get(activeFen.fen.id);
      if (fb) {
        fb.group.visible = true;
        fb.animate(t, activeFen.progress);
      }
    }

    // Oculta props de atividade antes de atualizar personagens
    for (const prop of this.activityProps.values()) {
      prop.visible = false;
    }

    // Personagens 3D rigados
    let focusPos = new THREE.Vector3(0, 0, 0);
    for (const [id, rig] of this.rigs.entries()) {
      const st = this.director.actorStateAt(f, id);
      rig.root.visible = st.visible;
      if (!st.visible) continue;
      setRigProp(rig, st.objeto, this.grad);
      applyCharacterAnimation(rig, {
        timeSec: t,
        seed: id.length * 7 + 3,
        acao: st.acao,
        expressao: st.expressao,
        speaking: st.speaking,
      });
      // Olha levemente em direção à câmera
      const dx = safePos[0] - rig.root.position.x;
      const dz = safePos[2] - rig.root.position.z;
      rig.root.rotation.y = Math.atan2(dx, dz) * 0.45;
      if (shot.foco === id) focusPos.copy(rig.root.position);

      if (st.atividade && st.atividade !== "nenhuma") {
        let prop = this.activityProps.get(st.atividade);
        if (!prop) {
          const builtProp = buildActivityProp(st.atividade, this.grad);
          if (builtProp) {
            this.activityProps.set(st.atividade, builtProp);
            this.scene.add(builtProp);
            prop = builtProp;
          }
        }
        if (prop) {
          prop.visible = true;
          prop.position.set(rig.root.position.x, 0, rig.root.position.z + 0.65);
        }
      }
    }

    // Partículas 3D
    this.particles.update(shot.efeito, t, shot.startFrame / FPS, focusPos);

    // Pass A: Cor
    this.renderer.setRenderTarget(this.rtColor);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    // Pass B: Normal + Depth (para contorno toon)
    const savedFog = this.scene.fog;
    this.scene.fog = null;
    this.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        m.userData._mat0 = m.material;
        if (m.userData.isSky) {
          m.userData._vis0 = m.visible;
          m.visible = false;
        } else {
          m.material = this.ndMat;
        }
      }
    });
    this.renderer.setRenderTarget(this.rtNd);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    this.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = o as THREE.Mesh;
        if (m.userData._mat0) m.material = m.userData._mat0;
        if (m.userData._vis0 !== undefined) {
          m.visible = m.userData._vis0;
          delete m.userData._vis0;
        }
      }
    });
    this.scene.fog = savedFog;

    // Pass C: Pós-processamento na tela WebGL
    this.postUniforms.sat.value = light.sat;
    this.postUniforms.vig.value = light.vignette;
    this.postUniforms.flash.value = camRaw.flash;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);

    // Pass D: Composição 2D (títulos, selos, legenda broadcast)
    this.compose2D(f);
  }

  private drawOutlinedText(txt: string, x: number, y: number, size: number, color: string, strokeRatio = 0.18) {
    const g = this.outCtx;
    g.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    g.lineJoin = "round";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = size * strokeRatio;
    g.strokeStyle = "#111827";
    g.strokeText(txt, x, y);
    g.fillStyle = color;
    g.fillText(txt, x, y);
  }

  private compose2D(frame: number) {
    if (!this.director) return;
    const g = this.outCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.webglCanvas, 0, 0, this.width, this.height);

    // Escala lógica de 1080x1920
    g.setTransform(this.width / W0, 0, 0, this.height / H0, 0, 0);
    const ov = this.director.overlayAt(frame);
    const accentMap: Record<string, string> = {
      neon: "#39ff6a",
      contraste: "#60a5fa",
      quente: "#22c55e",
      cinema: "#ffd23a",
    };
    const accent = accentMap[ov.estiloVisual] || "#ffd23a";

    if (ov.seloLugar) {
      const a = ease.smooth(ov.seloLugar.progress);
      g.save();
      g.globalAlpha = a * 0.92;
      const rot = ov.seloLugar.texto.toUpperCase().slice(0, 32);
      g.font = '800 32px "Arial Black", sans-serif';
      const w = Math.min(880, g.measureText(rot).width + 76);
      const h = 62;
      const x = W0 / 2 - w / 2;
      const y = 110 + (1 - a) * -16;
      g.fillStyle = "rgba(15, 23, 42, 0.86)";
      g.strokeStyle = accent;
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(x, y, w, h, 31);
      g.fill();
      g.stroke();
      g.fillStyle = accent;
      g.beginPath();
      g.arc(x + 28, y + h / 2, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#f8fafc";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(rot, W0 / 2 + 10, y + h / 2 + 2);
      g.restore();
    }

    if (ov.textoTela) {
      const { texto, pos, estilo, k } = ov.textoTela;
      const s = ease.back(Math.min(1, k / 9));
      if (s > 0.02) {
        const y = pos === "centro" ? H0 * 0.42 : H0 * 0.19;
        g.save();
        g.translate(W0 / 2, y);
        g.scale(s, s);
        g.rotate(estilo === "impacto" ? -0.035 : -0.015);
        const upper = texto.toUpperCase();
        if (estilo === "selo" && upper.length <= 20) {
          let tam = 92;
          g.font = `900 ${tam}px "Arial Black", sans-serif`;
          let lw = g.measureText(upper).width;
          if (lw > 800) {
            tam = Math.floor((tam * 800) / lw);
            g.font = `900 ${tam}px "Arial Black", sans-serif`;
            lw = g.measureText(upper).width;
          }
          const pw = lw + 84;
          const ph = tam + 44;
          g.fillStyle = "rgba(15, 23, 42, 0.88)";
          g.strokeStyle = accent;
          g.lineWidth = 7;
          g.beginPath();
          g.roundRect(-pw / 2, -ph / 2, pw, ph, 24);
          g.fill();
          g.stroke();
          this.drawOutlinedText(upper, 0, 3, tam, accent, 0.14);
        } else {
          let tam = 122;
          g.font = `900 ${tam}px "Arial Black", sans-serif`;
          const lw = g.measureText(upper).width;
          if (lw > 920) tam = Math.floor((tam * 920) / lw);
          this.drawOutlinedText(upper, 0, 0, tam, estilo === "impacto" ? accent : "#ffffff");
        }
        g.restore();
      }
    }

    if (ov.legenda) {
      if (ov.legenda.estilo === "palavra") {
        const w = ov.legenda.palavraAtual.toUpperCase().replace(/["“”]/g, "");
        const k = Math.min(1, (ov.legenda.sinceWordFrames + 1) / 4);
        let tam = 94;
        g.font = `900 ${tam}px "Arial Black", sans-serif`;
        const lw = g.measureText(w).width;
        if (lw > 900) tam = Math.floor((tam * 900) / lw);
        g.save();
        g.translate(W0 / 2, H0 * 0.76);
        const sc = 0.85 + 0.15 * ease.back(k);
        g.scale(sc, sc);
        this.drawOutlinedText(w, 0, 0, tam, accent, 0.22);
        g.restore();
      } else {
        let tam = 66;
        const y = H0 * 0.8;
        g.font = `900 ${tam}px "Arial Black", sans-serif`;
        const ws = ov.legenda.palavras.map((p) => p.toUpperCase());
        let widths = ws.map((w) => g.measureText(w + " ").width);
        let totalW = widths.reduce((a, b) => a + b, 0);
        if (totalW > 920) {
          tam = Math.floor((tam * 920) / totalW);
          g.font = `900 ${tam}px "Arial Black", sans-serif`;
          widths = ws.map((w) => g.measureText(w + " ").width);
          totalW = widths.reduce((a, b) => a + b, 0);
        }
        let x = W0 / 2 - totalW / 2;
        ws.forEach((w, i) => {
          const cx = x + widths[i] / 2 - g.measureText(" ").width / 2;
          this.drawOutlinedText(w, cx, y, tam, i === ov.legenda!.ativa ? accent : "#ffffff", 0.2);
          x += widths[i];
        });
      }
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.outputCanvas;
  }

  public renderDataUrl(frame: number, quality = 0.82): string {
    this.renderFrame(frame);
    return this.outputCanvas.toDataURL("image/jpeg", quality);
  }

  public dispose() {
    this.disposed = true;
    this.rtColor.dispose();
    this.rtNd.dispose();
    this.grad.dispose();
    this.ndMat.dispose();
    this.renderer.dispose();
  }
}
