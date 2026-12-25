import * as T from "three";
import { statue } from "./quarry";
import { clothe } from "./sculpt";
import { bend, spirit, type Figure, type Haunt } from "./spirit";
import { waifBones } from "./waifBody";

const STRIDE = 1.9,
  THIGH = 0.25,
  SHIN = 0.265;
export const WAIF_HEIGHT = 1.2;

/** A menina do coelho. */
export function waif(): Figure {
  const root = new T.Group(),
    rig = waifBones(),
    skin = spirit(0x4b5a63),
    { pulse } = skin,
    face = new T.Object3D(),
    at = new T.Vector3();
  root.add(rig.pelvis);
  const mesh = clothe(root, rig.all, statue("waif"), skin.material);
  mesh.castShadow = true;
  root.visible = false;
  face.position.set(0, 0.08, 0.09);
  rig.head.add(face);

  function pose(h: Haunt) {
    const { run, calm } = h,
      t = h.age,
      p = (h.travel / STRIDE) * Math.PI * 2,
      still = 1 - run,
      fit = calm ? 0 : h.fit,
      jerk = fit * Math.sin(t * 97),
      sway = calm ? 0 : Math.sin(t * 1.3);
    const lunge = h.lunge ?? 0;
    skin.fade.value = h.fade;
    skin.pale.value = h.pale;
    pulse[0] = 0.75 + 0.5 * h.gape + 0.8 * lunge;
    // Pernas: o joelho dobra quando a coxa vem para a frente. O quadril desce
    // até o pé de apoio tocar o chão, então nada flutua nem afunda.
    let low = 0;
    for (const [side, thigh, shin, foot] of [
      [0, rig.thighL, rig.shinL, rig.footL],
      [Math.PI, rig.thighR, rig.shinR, rig.footR],
    ] as const) {
      const swing = Math.sin(p + side),
        lift = Math.max(0, Math.cos(p + side)),
        a = run * (-0.12 - 0.66 * swing) + still * (side ? 0.05 : -0.03),
        b = run * (0.22 + 1.25 * lift ** 1.4) + still * 0.05 + fit * 0.35;
      thigh.rotation.x = a;
      thigh.rotation.z = (side ? -1 : 1) * 0.03 * still;
      shin.rotation.x = b;
      foot.rotation.x = -(a + b) * (1 - 0.55 * lift * run) + 0.32 * run * Math.max(0, -swing);
      // Pés para dentro, de criança.
      foot.rotation.y = (side ? 1 : -1) * 0.2 * still;
      low = Math.max(low, THIGH * Math.cos(a) + SHIN * Math.cos(a + b));
    }
    const hop = 0.035 * run * Math.abs(Math.cos(p + 0.5));
    rig.pelvis.position.set(0.014 * sway * still + 0.016 * jerk, low + 0.055 + 0.03 + 0.018 * run + hop, 0);
    rig.pelvis.rotation.set(0.1 * run, 0.2 * run * Math.sin(p), 0.05 * run * Math.cos(p) + 0.03 * still);
    rig.chest.rotation.set(
      0.2 * run + 0.13 * still + 0.25 * fit,
      -0.34 * run * Math.sin(p),
      0.07 * sway * still - 0.06 * run * Math.cos(p) + 0.2 * jerk,
    );
    // A cabeça encara o jogador o tempo todo, mesmo correndo de lado, e
    // balança como se o pescoço estivesse solto.
    const lean = 0.3 * run + 0.13 * still,
      loll = run * 0.17 * Math.sin(p * 2 + 0.7);
    rig.neck.rotation.set(-lean * 0.4, h.gaze * 0.42, 0);
    rig.head.rotation.set(
      0.16 * still - 0.1 * run + 0.06 * run * Math.cos(2 * p) - 0.2 * h.gape + 0.3 * fit * Math.sin(t * 71),
      h.gaze * 0.58 + 0.34 * run * Math.sin(p) * 0.5,
      0.1 * still * (1 - h.gape) + 0.92 * h.gape * (1 - lunge) + loll + 0.24 * run + 0.55 * jerk,
    );
    const open = Math.min(1, h.gape + 0.55 * run + fit + lunge);
    rig.jaw.rotation.x = 0.1 + (0.5 + 0.22 * lunge) * open;
    rig.jaw.position.y = 0.055 - (0.022 + 0.014 * lunge) * open;
    // Braço esquerdo à frente, tateando; o direito vai arrastado com o coelho.
    rig.armL.rotation.set(
      run * (-0.95 + 0.42 * Math.sin(p)) + still * 0.03,
      0,
      0.06 + 0.2 * run + 0.03 * sway * still + 0.5 * fit,
    );
    rig.foreL.rotation.x = -0.12 - run * (0.55 + 0.25 * Math.cos(p)) - 0.8 * fit;
    rig.handL.rotation.set(0.5 * run + 0.4 * fit, 0, -0.1);
    rig.armR.rotation.set(run * (0.78 + 0.26 * Math.sin(p + 0.6)) + still * 0.03, 0, -0.07 - 0.16 * run - 0.4 * fit);
    rig.foreR.rotation.x = -0.08 - run * (0.16 + 0.2 * Math.max(0, Math.sin(p + 1.2)));
    rig.toy.rotation.set(-run * (0.32 + 0.45 * Math.sin(p - 0.9)) + 0.07 * sway * still, 0, 0.16 * run * Math.cos(p));
    rig.toyEnd.rotation.set(-run * 0.6 * Math.sin(p - 1.8) + 0.05 * still * Math.sin(t * 1.3 - 0.7), 0, 0.2 * run * Math.cos(p - 1));
    // A camisola é empurrada pelas coxas e atrasa um pouco.
    const left = rig.thighL.rotation.x,
      right = rig.thighR.rotation.x;
    rig.hemF.rotation.x = Math.min(left, right, 0) * 0.92 - 0.02;
    rig.hemB.rotation.x = Math.max(left, right, 0) * 0.9 + 0.2 * run + 0.06 * run * Math.sin(2 * p);
    rig.hemL.rotation.set(left * 0.55, 0, 0.1 * run + 0.05 * run * Math.cos(2 * p) + 0.02 * sway * still);
    rig.hemR.rotation.set(right * 0.55, 0, -0.1 * run - 0.05 * run * Math.sin(2 * p) + 0.02 * sway * still);
    // Cabelo: pesado e molhado, voa para trás na corrida.
    const flow = Math.cos(h.gaze),
      drift = Math.sin(h.gaze);
    for (const [root2, tip, lag] of [
      [rig.hairB, rig.tipB, 0],
      [rig.hairL, rig.tipL, 0.8],
      [rig.hairR, rig.tipR, 1.7],
    ] as const) {
      const wave = Math.sin(2 * p - lag);
      root2.rotation.set(
        run * (0.42 + 0.16 * wave) * flow + lean * 0.35 + 0.02 * sway,
        0,
        -run * (0.42 + 0.16 * wave) * drift - rig.head.rotation.z * 0.8,
      );
      tip.rotation.set(
        run * (0.34 + 0.3 * Math.sin(2 * p - lag - 1)) * flow,
        0,
        -run * (0.34 + 0.3 * Math.sin(2 * p - lag - 1)) * drift + 0.04 * still * Math.sin(t * 1.1 - lag),
      );
    }
    rig.hairF.rotation.set(-0.1 * run * Math.sin(2 * p), 0, -rig.head.rotation.z * 0.45);
    if (!lunge) return;
    // O bote: os bracinhos vêm dos lados e agarram a câmera.
    root.updateMatrixWorld(true);
    root.worldToLocal(face.getWorldPosition(at));
    const claw = calm ? 0 : Math.sin(t * 43) * 0.01;
    for (const [s, arm, fore, hand] of [
      [1, rig.armL, rig.foreL, rig.handL],
      [-1, rig.armR, rig.foreR, rig.handR],
    ] as const) {
      bend(root, arm, fore, hand, [at.x + s * (0.4 - 0.2 * lunge), at.y - 0.2 + 0.1 * lunge + claw * s, at.z + 0.2 * lunge], [s, -0.6, -0.2]);
      hand.rotation.set(-0.8 * lunge, 0, s * 0.3);
    }
  }
  return { root, pose, face, stride: STRIDE, ink: skin.ink, front: skin.front };
}
