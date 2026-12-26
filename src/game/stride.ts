import * as T from "three";
import type { Beat, Frame, Rig } from "./beast";
import { Gait, type Build } from "./gait";
import { reach, type Limb } from "./mauler";

// Corpo em cima da marcha (gait.ts): põe o quadril, o tronco e os braços no ritmo
// das pisadas e dobra cada joelho o que falta para o pé ficar onde cravou. O que
// muda de um Firewall para outro é o jeito (Manner): quem é alto demais, quem finge
// ser gente e quem carrega ferro andam cada um do seu modo.

/** [parado, andando, correndo] */
type Trio = readonly [number, number, number];
export type ArmManner = {
  /** Para a frente (negativo), para fora e a dobra do cotovelo. */
  hang: Trio;
  out: Trio;
  bend: Trio;
  /** O quanto balança e o atraso do antebraço, em voltas. */
  swing: number;
  late?: number;
  /** De perto, caçando, estica para agarrar. */
  grope?: number;
};
export type Manner = Build & {
  /** Inclinação do quadril e do peito; `prey`: a mais, caçando. */
  lean: Trio;
  chest: Trio;
  prey: number;
  /** Desce um pouco para andar, em metros. */
  low: Trio;
  /** Passa o peso de um lado para o outro: metros e tombo do peito. */
  over: number;
  roll: number;
  /** Torção de quadril e ombros. */
  hip: number;
  shoulder: number;
  /** Peso solto: o quanto o impacto sacode o tronco. */
  jolt: number;
  /** Respiração no peito e balanço de quem está parado. */
  heave: number;
  idle: number;
  /** Joelho para fora. */
  knee: number;
  arms: readonly [ArmManner, ArmManner];
  /** O quanto a cabeça acompanha o tronco (0: fica cravada na Kai). */
  nod: number;
};

const { lerp } = T.MathUtils,
  trio = (t: Trio, going: number, run: number) => lerp(lerp(t[0], t[1], going), t[2], run),
  tau = Math.PI * 2;

export class Stride {
  readonly gait: Gait;
  /** 0–1: atordoado; 0–1: mão esticada para a Kai. */
  daze = 0;
  grope = 0;
  /** Inclinação de cada coxa: negativa é para a frente. */
  readonly thigh = [0, 0];
  private readonly rig: Rig;
  private readonly m: Manner;
  private readonly chest: T.Group;
  private readonly loin?: T.Group;
  private readonly legs: (Limb & { hip: T.Vector3; paw: T.Group; toe?: T.Group })[];
  private readonly headAt: T.Vector3;
  /** A cabeça já é filha do pescoço, e não do corpo. */
  private readonly carried: boolean;
  private readonly ankle = new T.Vector3();
  private readonly held = new T.Quaternion();
  private readonly rootQ = new T.Quaternion();
  private readonly tilt = new T.Euler(0, 0, 0, "YXZ");
  constructor(f: Frame, rig: Rig, ids: { chest: number; loin?: number; leg: number[]; shin: number[]; paw: number[]; toe?: number[] }, m: Manner) {
    this.rig = rig;
    this.m = m;
    this.gait = new Gait(m);
    this.chest = f.bones[ids.chest];
    this.loin = ids.loin === undefined ? undefined : f.bones[ids.loin];
    this.headAt = rig.head.position.clone().sub(this.chest.position);
    this.carried = rig.head.parent !== rig.body;
    this.legs = ids.leg.map((leg, i) => ({
      joints: [f.bones[leg], f.bones[ids.shin[i]]],
      tip: f.bones[ids.paw[i]].position.clone(),
      bend: new T.Vector3(),
      hip: new T.Vector3(...f.place(leg)),
      paw: f.bones[ids.paw[i]],
      toe: ids.toe && f.bones[ids.toe[i]],
    }));
  }
  /** Tronco e braços: depois dele cada corpo soma os próprios gestos. */
  walk(b: Beat) {
    const { gait, m, rig, chest } = this,
      { body, arms, elbows, head } = rig,
      g = gait.sway(),
      { going, run } = gait,
      soft = b.calm ? 0.55 : 1,
      still = (1 - going) * soft,
      // Na morte quem manda é o roteiro.
      free = b.kill ? 1 - b.kill.pose.face.w : 1;
    this.daze += ((b.stunned && !b.kill ? 1 : 0) - this.daze) * (1 - Math.exp(-b.dt * 6));
    this.grope += (b.hunt * T.MathUtils.smoothstep(b.near, 0.25, 0.75) - this.grope) * (1 - Math.exp(-b.dt * 5));
    const { daze, grope } = this,
      shake = daze * soft * (0.5 * Math.sin(b.t * 31) + 0.5 * Math.sin(b.t * 47)),
      lean = Math.sin(b.t * 0.57 + 0.5 * Math.sin(b.t * 0.21)) * m.idle * still * free,
      heave = (Math.sin(b.air) + 0.25 * Math.sin(b.air * 2)) * m.heave * still * free;
    body.position.set(
      m.over * g.over * (1 - 0.5 * run) + 0.1 * lean + 0.012 * shake,
      g.y * soft - trio(m.low, going, run) * free - 0.03 * Math.abs(lean) + 0.008 * heave - 0.42 * daze - 0.05 * b.snap + 0.03 * b.wind,
      0.05 * b.hunt * free - 0.08 * daze - 0.12 * b.wind + 0.16 * b.snap,
    );
    body.rotation.set(
      trio(m.lean, going, run) * free + 0.25 * m.prey * b.hunt * free + 0.025 * g.dip * soft + 0.22 * daze - 0.4 * m.jolt * gait.jolt - 0.1 * b.wind + 0.2 * b.snap,
      m.hip * g.hip * soft + b.turn * 0.12 * free,
      0.05 * g.over * soft - 0.07 * lean - b.turn * 0.1 * free,
    );
    chest.rotation.set(
      (trio(m.chest, going, run) + 0.75 * m.prey * b.hunt - 0.05 * g.dip * soft - 1.3 * m.jolt * gait.jolt - 0.035 * heave) * free + 0.32 * daze - 0.26 * b.wind + 0.34 * b.snap,
      (m.shoulder * (1 + 0.35 * run) * g.shoulder * soft - 0.1 * g.hip + b.turn * 0.18 + 0.07 * Math.sin(b.t * 0.41) * still) * free,
      (-m.roll * (1 - 0.35 * run) * g.over * soft + 0.13 * lean - b.turn * 0.08 + 0.02 * shake) * free,
    );
    this.loin?.rotation.set(chest.rotation.x * 0.3, chest.rotation.y * 0.3, chest.rotation.z * 0.35);
    // A cabeça vai na ponta do tronco; quando é filha dele, desconta o giro para
    // continuar olhando em frente.
    if (this.carried) {
      head.rotation.x -= 0.85 * chest.rotation.x;
      head.rotation.y -= 0.85 * chest.rotation.y;
      head.rotation.z -= (1 - 0.4 * m.nod) * chest.rotation.z;
    } else head.position.copy(this.headAt).applyEuler(chest.rotation).add(chest.position);
    head.rotation.x += (2 * m.jolt * gait.jolt + 0.05 * g.dip) * m.nod * soft * free + 0.5 * daze;
    head.rotation.z += (0.09 * g.over * soft * m.nod + 0.04 * shake) * free + 0.2 * daze;
    // Braços: pêndulos, com o cotovelo chegando depois.
    m.arms.forEach((a, i) => {
      const s = i ? 1 : -1,
        amp = a.swing * going * soft * (1 + 0.45 * run),
        swing = -s * Math.cos(tau * (gait.phase - 0.05)) * amp,
        late = -s * Math.cos(tau * (gait.phase - 0.05 - (a.late ?? 0.12))) * amp,
        claw = grope * (a.grope ?? 0) * (0.86 + 0.14 * Math.sin(b.t * 3.1 + i * 2)) * (1 - daze) * free;
      arms[i].rotation.set(
        lerp(trio(a.hang, going, run) + swing - 0.1 * lean, -1.12 + 0.2 * swing, claw) + 0.1 * daze - 0.55 * b.wind - 0.5 * b.snap,
        s * lerp(-0.1 * run, -0.24, claw) + s * 0.2 * b.wind,
        s * lerp(trio(a.out, going, run) - 0.05 * s * g.over - 0.7 * m.jolt * gait.jolt, 0.2, claw) + s * 0.2 * b.wind,
      );
      elbows[i].rotation.set(lerp(trio(a.bend, going, run) + 0.5 * late, -0.42 + 0.14 * Math.sin(b.t * 2.3 + i), claw) - 0.3 * b.wind, 0, 0);
    });
    return { ...g, soft, still, free, lean, heave };
  }
  /** Pernas: cada pé vai para onde a marcha o cravou, e o joelho dobra o que falta. */
  tread(b: Beat) {
    const { root } = b,
      { gait, m, ankle, held, rootQ, tilt, daze } = this,
      squat = b.kill?.pose.planted ? b.kill.pose.face.w : 0;
    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(rootQ);
    const { x: bx, y: by, z: bz } = this.rig.body.position;
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1,
        foot = gait.feet[i],
        kneel = i === m.lame ? 0 : daze;
      for (const j of leg.joints) j.quaternion.identity();
      ankle.set(
        lerp(foot.x, s * (m.side + 0.1), squat) + s * 0.1 * (daze - kneel),
        foot.y + 0.12 * kneel - 1.52,
        lerp(foot.z, 0.1, squat) - 0.58 * kneel + 0.22 * (daze - kneel),
      );
      // Quanto mais a perna encolhe, mais o joelho abre para fora.
      const long = Math.hypot(ankle.x - leg.hip.x - bx, ankle.y - leg.hip.y - by, ankle.z - leg.hip.z - bz),
        most = leg.joints[1].position.length() + leg.tip.length(),
        fold = T.MathUtils.smoothstep(most - long, 0.08, 0.44) * T.MathUtils.smoothstep(ankle.z + 0.25, 0, 0.35);
      leg.bend.set(s * (m.knee + 0.7 * fold + 1.2 * squat), 0.1, 1);
      reach(leg, root.localToWorld(ankle), 1);
      ankle.copy(leg.joints[1].position).applyQuaternion(leg.joints[0].quaternion);
      this.thigh[i] = Math.atan2(-ankle.z, -ankle.y);
      leg.paw.parent!.getWorldQuaternion(held).invert();
      leg.paw.quaternion.copy(held.multiply(rootQ)).multiply(held.setFromEuler(tilt.set(foot.pitch + 0.95 * kneel, foot.yaw + s * 0.3 * squat, 0)));
      if (leg.toe) leg.toe.rotation.x = foot.toe - 0.8 * kneel;
    });
  }
}
