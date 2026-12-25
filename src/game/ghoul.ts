import * as T from "three";
import { ghoulBones, type Ghoul } from "./ghoulBody";
import { statue } from "./quarry";
import { clothe } from "./sculpt";
import { bend, face, spirit, type Figure, type Haunt } from "./spirit";

const HEIGHT: Record<Ghoul, number> = {
    husk: 1.2,
    doctor: 1.09,
    hooded: 1.1,
    // Um dedo mais alta que a Kai: algo não fecha, e não se sabe o quê.
    double: 1.02,
  },
  ACCENT: Record<Ghoul, number> = {
    husk: 0x4b5a63,
    doctor: 0x5a5f63,
    hooded: 0x5d564a,
    double: 0x3a4a63,
  };
const THIGH = 0.425,
  SHIN = 0.41,
  TAU = Math.PI * 2;
/** Fração do ciclo em que cada mão ou pé do engatinhar bate no chão. */
export const CRAWL_BEATS = [0, 0.28, 0.5, 0.78] as const;

/** Adulto que assombra: o Seco, o Doutor, o Paciente ou a Cópia. */
export function ghoul(kind: Ghoul): Figure {
  const root = new T.Group(),
    rig = ghoulBones(kind),
    skin = spirit(ACCENT[kind]),
    robed = kind === "doctor" || kind === "hooded",
    stride = kind === "double" ? 1.7 : kind === "husk" ? 3.1 : 2;
  root.add(rig.pelvis);
  const mesh = clothe(root, rig.all, statue(kind), skin.material);
  mesh.castShadow = true;
  root.visible = false;
  root.scale.setScalar(HEIGHT[kind]);
  const sides = [
    [1, rig.armL, rig.foreL, rig.handL, rig.digL, 0.6],
    [-1, rig.armR, rig.foreR, rig.handR, rig.digR, 0],
  ] as const;
  const legs = [
    [1, 0, rig.thighL, rig.shinL, rig.footL],
    [-1, Math.PI, rig.thighR, rig.shinR, rig.footR],
  ] as const;

  /** De pé: parada, andando, correndo, espiando ou dando o bote. */
  function upright(h: Haunt) {
    const { run, calm } = h,
      t = h.age,
      p = (h.travel / stride) * TAU,
      still = 1 - Math.min(1, run * 2.4),
      sprint = Math.max(0, run - 0.45) / 0.55,
      lean = h.lean ?? 0,
      lunge = h.lunge ?? 0,
      fit = calm ? 0 : h.fit,
      jerk = fit * Math.sin(t * 89),
      breath = calm ? 0 : Math.sin(t * 1.7),
      sway = calm ? 0 : Math.sin(t * 0.9);
    let low = 0;
    for (const [s, phase, thigh, shin, foot] of legs) {
      const swing = Math.sin(p + phase),
        lift = Math.max(0, Math.cos(p + phase)),
        a = -run * (0.1 + 0.72 * swing) + still * s * 0.05,
        b = run * (0.2 + 1.3 * lift ** 1.4) + still * 0.06 + fit * 0.3;
      thigh.rotation.set(a, 0, s * 0.03 * still - lean * 0.05);
      shin.rotation.set(b, 0, 0);
      foot.rotation.set(
        -(a + b) * (1 - 0.5 * lift * run) +
          0.3 * run * Math.max(0, -swing) +
          0.1 * sprint,
        s * 0.12 * still,
        0,
      );
      low = Math.max(low, THIGH * Math.cos(a) + SHIN * Math.cos(a + b));
    }
    rig.pelvis.position.set(
      0.01 * sway * still + 0.02 * jerk,
      low + 0.115 + 0.05 * sprint * Math.abs(Math.cos(p + 0.5)),
      0,
    );
    const tilt = -0.13 * lean;
    rig.pelvis.rotation.set(
      0.07 * run + 0.22 * sprint,
      0.16 * run * Math.sin(p),
      0.04 * run * Math.cos(p) + tilt,
    );
    rig.spine.rotation.set(
      0.08 * still + 0.1 * sprint + 0.1 * lunge + 0.2 * fit,
      -0.12 * run * Math.sin(p),
      tilt * 1.4 + 0.12 * jerk,
    );
    const hunch =
      kind === "husk"
        ? 0.24
        : kind === "hooded"
          ? 0.16
          : kind === "doctor"
            ? 0.05
            : 0.02;
    rig.chest.rotation.set(
      hunch * (still + 0.4 * run) +
        0.1 * sprint +
        0.014 * breath +
        0.24 * lunge,
      -0.16 * run * Math.sin(p),
      tilt * 1.6 + 0.02 * sway * still - 0.03 * run * Math.cos(p),
    );
    const bent = hunch + 0.08 + 0.36 * sprint + 0.34 * lunge,
      loll = 0.05 * run * Math.sin(p * 2 + 0.7);
    // O pescoço gira mais do que devia quando o alvo está atrás.
    rig.neck.rotation.set(
      -bent * 0.42,
      h.gaze * 0.45,
      tilt * 1.4 + 0.14 * h.gape * (1 - lunge),
    );
    rig.head.rotation.set(
      -bent * 0.5 + 0.12 * still * (1 - h.gape) + 0.34 * fit * Math.sin(t * 67),
      h.gaze * 0.55,
      tilt * 1.2 +
        0.66 * h.gape * (1 - lunge) +
        loll +
        0.5 * jerk +
        (kind === "double" ? 0 : 0.09 * still),
    );
    const open = Math.min(1, h.gape + 0.4 * sprint + fit + lunge);
    if (kind === "hooded") {
      // O pano entra na boca quando ele puxa o ar.
      const pull = calm ? 0.3 : Math.max(0, Math.sin(t * 2.3)) ** 0.6;
      rig.jaw.position.z = 0.03 - 0.034 * pull * (1 - open) + 0.012 * open;
      rig.jaw.rotation.x = 0.2 * open;
    } else {
      rig.jaw.rotation.x = 0.06 + 0.62 * open;
      rig.jaw.position.y = 0.055 - 0.03 * open;
    }
    for (const [s, arm, fore, hand, dig, off] of sides) {
      const w = Math.sin(p + (s > 0 ? 0 : Math.PI)),
        loose = kind === "husk" ? 0.16 : 0.05;
      arm.rotation.set(
        run * 0.5 * w * (1 - 0.5 * sprint) +
          0.95 * sprint +
          still * (0.03 * sway - bent * 0.55),
        0,
        s * (0.07 + 0.1 * sprint + 0.05 * run) + 0.4 * fit * s,
      );
      fore.rotation.set(
        -0.14 - run * (0.3 + 0.25 * Math.max(0, w)) - loose * still - 0.7 * fit,
        0,
        0,
      );
      // Um tique nos dedos, de vez em quando.
      const tic = calm
        ? 0
        : Math.max(0, Math.sin(t * 2.1 + off * 7) - 0.86) * 5;
      hand.rotation.set(-0.1 + 0.3 * fit, 0, s * -0.06 - 0.1 * tic * s);
      dig.rotation.set(0, 0, s * -(0.16 + 0.55 * tic + 0.5 * fit));
    }
    // Barra do jaleco e da camisola, empurrada pelas coxas.
    if (robed) {
      const l = rig.thighL.rotation.x,
        r = rig.thighR.rotation.x;
      rig.hemF.rotation.x = Math.min(l, r, 0) * 0.85;
      rig.hemB.rotation.x = Math.max(l, r, 0) * 0.85 + 0.2 * sprint;
      rig.hemL.rotation.set(l * 0.5, 0, 0.03 * sway * still + 0.05 * run);
      rig.hemR.rotation.set(r * 0.5, 0, 0.03 * sway * still - 0.05 * run);
    }
    root.updateMatrixWorld(true);
    if (h.grip && lean) {
      // A mão do lado de fora agarra a quina; os dedos dão a volta.
      const [, arm, fore, hand, dig] = sides[lean > 0 ? 0 : 1],
        s = Math.sign(lean);
      bend(root, arm, fore, hand, h.grip, [s * 0.4, -0.8, -0.6]);
      // Palma na parede e os dedos apontados para o jogador, um pouco caídos.
      face(root, hand, -1.18, s * 0.1);
      dig.rotation.set(-0.06 * breath, 0, s * -(0.12 + 0.05 * breath));
    }
    if (lunge) {
      // As mãos vêm dos lados e fecham em volta da câmera.
      rig.face.getWorldPosition(at);
      root.worldToLocal(at);
      const claw = calm ? 0 : Math.sin(t * 41) * 0.012;
      for (const [s, arm, fore, hand, dig] of sides) {
        const wide = 0.62 - 0.36 * lunge;
        bend(
          root,
          arm,
          fore,
          hand,
          [
            at.x + s * wide,
            at.y - 0.32 + 0.2 * lunge + claw * s,
            at.z + 0.02 + 0.26 * lunge,
          ],
          [s, -0.5, -0.2],
        );
        hand.rotation.set(-0.9 * lunge, 0, s * 0.35);
        dig.rotation.set(0, 0, s * -(0.25 + 0.75 * lunge + claw * 6));
      }
    }
  }
  const at = new T.Vector3();

  /** Barriga no chão, cotovelos para cima, cabeça virada para trás. */
  function prone(h: Haunt) {
    const cycle = h.travel / 1.15,
      t = h.age,
      calm = h.calm,
      fit = calm ? 0 : h.fit,
      roll = 0.12 * h.run * Math.sin(cycle * TAU),
      bob = 0.022 * h.run * Math.sin(cycle * TAU * 2);
    rig.pelvis.position.set(
      0.04 * h.run * Math.sin(cycle * TAU),
      0.33 + bob,
      -0.3,
    );
    rig.pelvis.rotation.set(1.42, 0, roll);
    rig.spine.rotation.set(0.1, 0.1 * h.run * Math.sin(cycle * TAU), 0);
    rig.chest.rotation.set(-0.16, -0.14 * h.run * Math.sin(cycle * TAU), -roll);
    // A cabeça dobra para trás e acha o jogador; no estalo, tomba de lado.
    rig.neck.rotation.set(-0.62, 0, h.gaze * 0.4);
    rig.head.rotation.set(
      -0.78 + 0.2 * fit * Math.sin(t * 61),
      -h.gape * 0.9,
      h.gaze * 0.55 + 0.05 * Math.sin(t * 3),
    );
    const open = Math.min(1, h.gape + fit);
    rig.jaw.rotation.x = 0.12 + 0.6 * open;
    rig.jaw.position.y = 0.055 - 0.03 * open;
    root.updateMatrixWorld(true);
    const limbs = [
      [1, sides[0], 0.44, 0.5],
      [-1, legs[1], 0.4, -0.42],
      [-1, sides[1], 0.44, 0.5],
      [1, legs[0], 0.4, -0.42],
    ] as const;
    limbs.forEach(([s, limb, out, z], i) => {
      // 68% do ciclo apoiado, andando para trás; o resto, um bote rápido.
      const u = (((cycle - CRAWL_BEATS[i]) % 1) + 1) % 1,
        planted = u < 0.68,
        k = planted ? u / 0.68 : (u - 0.68) / 0.32,
        reach = 0.34 * h.run,
        dz = planted ? reach * (0.5 - k) : reach * (k * k * (3 - 2 * k) - 0.5),
        up = planted ? 0 : 0.13 * h.run * Math.sin(Math.PI * k);
      const goal = [s * out, 0.05 + up, z + dz] as const;
      if (i % 2) {
        const [, , thigh, shin, foot] = limb as (typeof legs)[number];
        bend(
          root,
          thigh,
          shin,
          foot,
          [goal[0], goal[1] + 0.04, goal[2]],
          [s, 0.9, -0.25],
        );
        foot.rotation.set(0.5, 0, 0);
      } else {
        const [, arm, fore, hand, dig] = limb as (typeof sides)[number];
        bend(root, arm, fore, hand, goal, [s * 0.9, 1, -0.2]);
        hand.rotation.set(-1.15, 0, 0);
        dig.rotation.set(-0.2, 0, s * (0.18 + (planted ? 0 : 0.4)));
      }
    });
  }

  function pose(h: Haunt) {
    skin.fade.value = h.fade;
    skin.pale.value = h.pale;
    skin.pulse[0] = 0.85 + 0.6 * h.gape + 0.8 * (h.lunge ?? 0);
    if (h.crawl) prone(h);
    else upright(h);
  }
  return {
    root,
    pose,
    face: rig.face,
    stride,
    ink: skin.ink,
    front: skin.front,
  };
}
