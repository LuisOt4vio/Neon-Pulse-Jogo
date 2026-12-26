import * as T from "three";
import type { Goal } from "./maul";
import type { Stage } from "./mauler";

// Arma pesada na mão direita: arrasta no chão, ergue, desce e nunca atravessa o
// piso. O punho fecha em volta do cabo, de lado para ele. Serve à marreta do
// Sentinel e à chave do Arconte.
export type Weapon = {
  /** Articulação da arma, filha do corpo: -Y é a ponta pesada. */
  grip: T.Group;
  /** Mão fechada, filha da arma. */
  fist: T.Group;
  forearm: T.Group;
  /** Centro do punho e direção do antebraço, no espaço do cotovelo. */
  wrist: T.Vector3;
  arm: T.Vector3;
  /** Do punho até o meio da mão, do cabo até a ponta e a folga da ponta. */
  reach: number;
  length: number;
  clear: number;
};
/** Golpe próprio do corpo: a arma sai do arrasto, passa por `via` e chega em `aim`. */
export type Heft = {
  aim: T.Vector3;
  via: T.Vector3;
  /** Quanto do caminho já foi feito, 0–1. */
  k: number;
  /** Pegada: 0 puxando atrás, 1 com o polegar para o lado da ponta pesada. */
  turn: number;
};
export type Swing = {
  heft?: Heft;
  t: number;
  drive: number;
  wind: number;
  snap: number;
  slam: number;
  attacking: boolean;
  /** Na cena da morte: para onde a ponta aponta. */
  tool?: Goal;
  /** Giro da arma em torno do próprio cabo. */
  twist?: number;
  stage?: Stage;
};

const handW = new T.Vector3(),
  wristW = new T.Vector3(),
  armW = new T.Vector3(),
  palmW = new T.Vector3(),
  aim = new T.Vector3(),
  pose = new T.Vector3(),
  fwd = new T.Vector3(),
  right = new T.Vector3(),
  side = new T.Vector3(),
  across = new T.Vector3(),
  upward = new T.Vector3(),
  want = new T.Vector3(),
  basis = new T.Matrix4(),
  turnW = new T.Quaternion(),
  bodyW = new T.Quaternion();

const legA = new T.Vector3(),
  legB = new T.Vector3(),
  bow = new T.Quaternion();
/** Um pedaço do arco entre duas direções. */
function lean(out: T.Vector3, from: T.Vector3, to: T.Vector3, k: number) {
  bow.setFromUnitVectors(from, to);
  return out.copy(from).applyQuaternion(turnW.identity().slerp(bow, k));
}
/** Arco de `from` até `to`, puxado por `via` no meio do caminho. */
export function arc(out: T.Vector3, from: T.Vector3, via: T.Vector3, to: T.Vector3, k: number) {
  lean(legA, from, via, k);
  lean(legB, via, to, k);
  return lean(out, legA, legB, k).normalize();
}

/** Põe a arma na mão; devolve o quanto ela raspa no chão (0–1). */
export function wield(w: Weapon, root: T.Object3D, body: T.Object3D, s: Swing) {
  const { length, clear, reach: palm } = w,
    { t, drive, slam, tool, stage, heft } = s,
    wind = heft ? 0 : s.wind,
    snap = heft ? 0 : s.snap;
  // Tudo no espaço do mundo: o piso é y = 0. A ponta da arma fica sempre
  // deitada (eixo longo na horizontal) e nunca desce abaixo do chão.
  root.updateMatrixWorld(true);
  w.forearm.localToWorld(wristW.copy(w.wrist));
  armW.copy(w.arm).transformDirection(w.forearm.matrixWorld);
  handW.copy(wristW).addScaledVector(armW, palm);
  const yaw = root.rotation.y;
  fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
  right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const h = Math.max(0.05, handW.y - clear);
  const out = Math.sqrt(Math.max(0, length * length - h * h));
  // Andando, arrasta atrás; parado, descansa de lado e um pouco atrás.
  const moving = Math.min(1, drive * 1.4);
  const jitter = 0.04 * Math.sin(t * 23) * drive;
  aim
    .copy(right)
    .multiplyScalar(0.35 * (1 - drive) + 0.14 + jitter)
    .addScaledVector(fwd, T.MathUtils.lerp(-0.3, -1, moving))
    .normalize()
    .multiplyScalar(out);
  aim.y = -Math.min(h, length);
  aim.normalize();
  // Bote: prepara para cima e para trás, bate para a frente e para baixo.
  const lift = Math.min(1, wind * 1.5) * (1 - snap);
  pose
    .set(0, 1, 0)
    .addScaledVector(fwd, -0.45)
    .addScaledVector(right, 0.08)
    .normalize();
  aim.lerp(pose, lift).normalize();
  pose
    .set(0, -0.5 - 1.4 * slam, 0)
    .addScaledVector(fwd, 1)
    .addScaledVector(right, 0.05)
    .normalize();
  aim.lerp(pose, snap).normalize();
  if (tool && stage) {
    const { x, y, z } = tool,
      { dx, dz } = stage;
    pose.set(dx * z - dz * x, y, dz * z + dx * x).normalize();
    aim.lerp(pose, tool.w).normalize();
  }
  if (heft) arc(aim, pose.copy(aim), heft.via, heft.aim, heft.k);
  // Trava no piso: se a ponta fosse descer abaixo do chão, sobe o ângulo.
  // O punho fecha em volta do cabo: fica sempre de lado para ele, na
  // direção em que o antebraço chega. A segunda volta acerta a altura.
  // Cravada no piso, refaz a conta até a ponta encostar de verdade.
  want.copy(aim);
  for (let pass = 0; pass < (slam ? 5 : 2); pass++) {
    if (slam) aim.copy(want);
    const lowest = (clear - handW.y) / length;
    if (aim.y < lowest) {
      const y = Math.max(-1, Math.min(1, lowest));
      const flat = Math.hypot(aim.x, aim.z);
      const k = flat > 1e-4 ? Math.sqrt(1 - y * y) / flat : 0;
      aim.set(aim.x * k, y, aim.z * k);
      if (flat <= 1e-4) aim.addScaledVector(fwd, Math.sqrt(1 - y * y));
    }
    palmW.copy(armW).addScaledVector(fwd, 0.12);
    palmW.addScaledVector(aim, -palmW.dot(aim)).normalize();
    handW.copy(wristW).addScaledVector(palmW, palm);
  }
  // Base: Y do cabo = -aim; Z (eixo longo da ponta) na horizontal.
  upward.copy(aim).negate();
  side.set(0, 1, 0).cross(aim);
  if (side.lengthSq() < 1e-6) side.copy(right);
  side.normalize();
  across.crossVectors(upward, side).normalize();
  if (s.twist) {
    turnW.setFromAxisAngle(upward, s.twist);
    across.applyQuaternion(turnW);
    side.applyQuaternion(turnW);
  }
  basis.makeBasis(across, upward, side);
  turnW.setFromRotationMatrix(basis);
  body.getWorldQuaternion(bodyW);
  w.grip.quaternion.copy(bodyW.invert().multiply(turnW));
  body.worldToLocal(w.grip.position.copy(handW));
  w.fist.rotation.y = Math.atan2(-palmW.dot(across), -palmW.dot(side));
  // Arrastando, o cabo sai pelo lado do mindinho: polegar para a frente e
  // costas da mão para fora. Ao erguer, ele troca a pegada e o polegar
  // passa para o lado da ponta pesada.
  w.fist.rotation.z =
    Math.PI *
    (1 -
      (heft
        ? heft.turn
        : T.MathUtils.smoothstep(
            Math.max(lift, snap, tool ? tool.w : 0),
            0.15,
            0.5,
          )));
  const touching = handW.y - clear < length && !s.attacking ? 1 : 0;
  return touching * Math.min(1, drive * 1.3);
}
