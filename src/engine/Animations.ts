import { AcaoId, ExpressaoId } from "@/lib/vocabulary";
import { StylizedCharacterRig } from "./CharacterRig";

export interface CharacterAnimParams {
  timeSec: number;
  seed: number;
  acao: AcaoId;
  expressao: ExpressaoId;
  speaking: boolean;
}

function resetPose(rig: StylizedCharacterRig) {
  rig.pelvis.position.set(0, 0.86, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.shoulderL.rotation.set(0, 0, 0.12);
  rig.forearmL.rotation.set(-0.2, 0, 0);
  rig.shoulderR.rotation.set(0, 0, -0.12);
  rig.forearmR.rotation.set(-0.2, 0, 0);
  rig.hipL.rotation.set(0, 0, 0);
  rig.shinL.rotation.set(0, 0, 0);
  rig.hipR.rotation.set(0, 0, 0);
  rig.shinR.rotation.set(0, 0, 0);
}

export function applyCharacterAnimation(rig: StylizedCharacterRig, p: CharacterAnimParams) {
  const t = p.timeSec;

  if (rig.glbMixer && rig.glbDuration) {
    rig.glbMixer.setTime(t % rig.glbDuration);
    return;
  }
  if (rig.glbRoot) {
    rig.glbRoot.position.y = Math.abs(Math.sin(t * 2.4)) * 0.03;
    rig.glbRoot.rotation.y = Math.sin(t * 1.4) * 0.08;
    return;
  }

  resetPose(rig);

  // Respiração idle
  const breath = Math.sin(t * 2.1 + p.seed) * 0.018;
  rig.torso.rotation.x = breath;
  rig.head.rotation.y = Math.sin(t * 0.9 + p.seed) * 0.06;

  switch (p.acao) {
    case "falar": {
      rig.shoulderR.rotation.set(-0.7, 0.15, -0.25 + Math.sin(t * 5) * 0.15);
      rig.forearmR.rotation.x = -0.8 + Math.sin(t * 7) * 0.2;
      rig.shoulderL.rotation.x = -0.35 + Math.cos(t * 4) * 0.1;
      rig.head.rotation.x = Math.sin(t * 4.5) * 0.08;
      break;
    }
    case "apontar": {
      rig.shoulderR.rotation.set(-1.35, -0.15, -0.1);
      rig.forearmR.rotation.x = -0.1;
      rig.torso.rotation.y = -0.18;
      break;
    }
    case "acenar": {
      rig.shoulderR.rotation.set(-0.2, 0, -2.55 + Math.sin(t * 9) * 0.35);
      rig.forearmR.rotation.z = -0.35 + Math.cos(t * 9) * 0.3;
      break;
    }
    case "comemorar":
    case "pular": {
      const jump = Math.abs(Math.sin(t * 5.5));
      rig.pelvis.position.y = 0.86 + jump * 0.36;
      rig.shoulderL.rotation.set(-0.2, 0, 2.5 + Math.sin(t * 8) * 0.2);
      rig.shoulderR.rotation.set(-0.2, 0, -2.5 - Math.sin(t * 8) * 0.2);
      rig.hipL.rotation.x = -jump * 0.35;
      rig.hipR.rotation.x = -jump * 0.35;
      break;
    }
    case "rir":
    case "dancar": {
      rig.pelvis.position.y = 0.84 + Math.abs(Math.sin(t * 6)) * 0.08;
      rig.torso.rotation.z = Math.sin(t * 6) * 0.16;
      rig.shoulderL.rotation.set(-0.8, 0, 0.4 + Math.sin(t * 6) * 0.35);
      rig.shoulderR.rotation.set(-0.8, 0, -0.4 + Math.sin(t * 6) * 0.35);
      rig.head.rotation.x = -0.15 + Math.sin(t * 10) * 0.08;
      break;
    }
    case "chorar":
    case "desanimar": {
      rig.torso.rotation.x = 0.3;
      rig.head.rotation.x = 0.32;
      rig.shoulderL.rotation.set(-1.1, 0.4, 0.2);
      rig.forearmL.rotation.x = -1.2;
      rig.shoulderR.rotation.set(-1.1, -0.4, -0.2);
      rig.forearmR.rotation.x = -1.2;
      break;
    }
    case "pensar": {
      rig.shoulderR.rotation.set(-1.05, -0.35, -0.1);
      rig.forearmR.rotation.x = -1.35;
      rig.head.rotation.set(0.1, 0.22, -0.12);
      break;
    }
    case "cruzar_bracos": {
      rig.shoulderL.rotation.set(-0.75, 0.6, 0.2);
      rig.forearmL.rotation.set(-1.2, 0.8, 0);
      rig.shoulderR.rotation.set(-0.75, -0.6, -0.2);
      rig.forearmR.rotation.set(-1.2, -0.8, 0);
      break;
    }
    case "bravo":
    case "gritar": {
      rig.torso.rotation.x = -0.12;
      rig.shoulderL.rotation.set(-0.6, 0, 0.65);
      rig.shoulderR.rotation.set(-0.6, 0, -0.65);
      rig.head.rotation.x = -0.1;
      break;
    }
    case "assustar":
    case "surpreso": {
      rig.torso.rotation.x = -0.22;
      rig.pelvis.position.y = 0.92;
      rig.shoulderL.rotation.set(-1.4, 0, 0.6);
      rig.shoulderR.rotation.set(-1.4, 0, -0.6);
      break;
    }
    case "segurar":
    case "mostrar": {
      rig.shoulderR.rotation.set(-1.0, 0.15, -0.15);
      rig.forearmR.rotation.x = -0.45;
      break;
    }
    case "dormir": {
      rig.pelvis.position.set(0, 0.32, 0);
      rig.pelvis.rotation.x = -Math.PI / 2.2;
      rig.head.rotation.z = 0.25;
      break;
    }
    case "tremer": {
      rig.pelvis.position.x = Math.sin(t * 42) * 0.04;
      rig.torso.rotation.z = Math.cos(t * 36) * 0.06;
      rig.shoulderL.rotation.x = -0.6;
      rig.shoulderR.rotation.x = -0.6;
      break;
    }
    case "cair": {
      rig.pelvis.position.set(0, 0.28, 0.15);
      rig.pelvis.rotation.x = 1.35;
      rig.shoulderL.rotation.z = 1.1;
      rig.shoulderR.rotation.z = -1.1;
      break;
    }
    case "andar":
    case "correr": {
      const freq = p.acao === "correr" ? 10 : 5.5;
      const amp = p.acao === "correr" ? 0.78 : 0.45;
      const sw = Math.sin(t * freq) * amp;
      rig.hipL.rotation.x = sw;
      rig.hipR.rotation.x = -sw;
      rig.shinL.rotation.x = Math.max(0, -sw * 0.8);
      rig.shinR.rotation.x = Math.max(0, sw * 0.8);
      rig.shoulderL.rotation.x = -sw * 0.8;
      rig.shoulderR.rotation.x = sw * 0.8;
      rig.pelvis.position.y = 0.86 + Math.abs(Math.cos(t * freq)) * (p.acao === "correr" ? 0.12 : 0.04);
      break;
    }
    case "digitar":
    case "sentado": {
      rig.pelvis.position.y = 0.56;
      rig.hipL.rotation.x = -1.45;
      rig.hipR.rotation.x = -1.45;
      rig.shinL.rotation.x = 1.35;
      rig.shinR.rotation.x = 1.35;
      if (p.acao === "digitar") {
        rig.shoulderL.rotation.x = -0.85;
        rig.shoulderR.rotation.x = -0.85;
        rig.forearmL.rotation.x = -0.6 + Math.sin(t * 16) * 0.12;
        rig.forearmR.rotation.x = -0.6 + Math.cos(t * 16) * 0.12;
      }
      break;
    }
    case "parado":
    default:
      break;
  }

  // Se está segurando algum objeto na mão e a ação não levantou o braço direito, ajusta leve postura
  if (rig.currentProp && p.acao === "parado") {
    rig.shoulderR.rotation.set(-0.75, 0.1, -0.15);
    rig.forearmR.rotation.x = -0.5;
  }

  // Piscar determinístico
  const blinkCycle = (t * 0.8 + p.seed * 0.37) % 3.6;
  const isBlinking = blinkCycle > 3.45 || p.expressao === "dormindo";
  const lidScale = isBlinking ? 1.0 : 0.02;
  rig.eyelidL.scale.y = lidScale;
  rig.eyelidR.scale.y = lidScale;

  // Expressão facial
  rig.browL.position.y = 0.12;
  rig.browR.position.y = 0.12;
  rig.browL.rotation.z = 0;
  rig.browR.rotation.z = 0;
  rig.eyeL.scale.setScalar(1);
  rig.eyeR.scale.setScalar(1);

  switch (p.expressao) {
    case "bravo":
      rig.browL.rotation.z = -0.35;
      rig.browR.rotation.z = 0.35;
      rig.browL.position.y = 0.1;
      rig.browR.position.y = 0.1;
      break;
    case "triste":
    case "nervoso":
      rig.browL.rotation.z = 0.28;
      rig.browR.rotation.z = -0.28;
      break;
    case "surpreso":
    case "assustado":
      rig.browL.position.y = 0.15;
      rig.browR.position.y = 0.15;
      rig.eyeL.scale.setScalar(1.25);
      rig.eyeR.scale.setScalar(1.25);
      break;
    case "pensativo":
      rig.browL.position.y = 0.14;
      rig.browR.position.y = 0.1;
      break;
    default:
      break;
  }

  // Boca / Lip-sync
  if (p.speaking) {
    const mouthOpen = 0.4 + Math.abs(Math.sin(t * 18 + p.seed)) * 1.9;
    rig.mouth.scale.set(0.95, mouthOpen, 1);
  } else if (p.expressao === "feliz" || p.expressao === "sorrindo" || p.expressao === "rindo") {
    rig.mouth.scale.set(1.3, p.expressao === "rindo" ? 1.8 : 0.9, 1);
  } else if (p.expressao === "surpreso" || p.expressao === "assustado") {
    rig.mouth.scale.set(0.75, 2.0, 1);
  } else {
    rig.mouth.scale.set(0.95, 0.55, 1);
  }
}
