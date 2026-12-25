import * as T from "three";
import type { Goal, Maul } from "./maul";

/** O reto em que a morte acontece: onde a Kai está e para onde ela olha. */
export interface Stage {
  x: number;
  z: number;
  /** Direção da frente dela, no mundo. */
  dx: number;
  dz: number;
}

/** Ponto da cena para o mundo. */
export function onStage(
  s: Stage,
  p: { x: number; y: number; z: number },
  out: T.Vector3,
) {
  return out.set(
    s.x - s.dz * p.x + s.dx * p.z,
    p.y,
    s.z + s.dx * p.x + s.dz * p.z,
  );
}

export interface Limb {
  /** Do ombro para a ponta: uma peça só ou braço e antebraço. */
  joints: T.Object3D[];
  /** Ponta (palma, pata ou gume) no espaço da última junta. */
  tip: T.Vector3;
  /** Para onde o cotovelo dobra, no espaço do corpo. */
  bend: T.Vector3;
}

const from = new T.Vector3(),
  to = new T.Vector3(),
  shoulder = new T.Vector3(),
  elbow = new T.Vector3(),
  way = new T.Vector3(),
  out = new T.Vector3(),
  turn = new T.Quaternion(),
  parent = new T.Quaternion(),
  inverse = new T.Quaternion(),
  rest = [new T.Quaternion(), new T.Quaternion()];

/** Gira a junta para que o ponto `now` passe a apontar para `goal`. */
function point(j: T.Object3D, now: T.Vector3, goal: T.Vector3) {
  shoulder.setFromMatrixPosition(j.matrixWorld);
  from.copy(now).sub(shoulder);
  to.copy(goal).sub(shoulder);
  if (from.lengthSq() < 1e-8 || to.lengthSq() < 1e-8) return;
  // Giro no mundo, trazido para o espaço de quem segura a junta.
  turn.setFromUnitVectors(from.normalize(), to.normalize());
  j.parent!.getWorldQuaternion(parent);
  j.quaternion.premultiply(
    turn.premultiply(inverse.copy(parent).invert()).multiply(parent),
  );
  j.updateWorldMatrix(false, true);
}

/**
 * Leva a ponta do membro até o alvo. Com duas peças a conta é exata (triângulo
 * ombro, cotovelo e mão); fora do alcance, o membro estica na direção dele.
 */
export function reach(
  { joints, tip, bend }: Limb,
  target: T.Vector3,
  w: number,
) {
  if (w <= 0) return;
  const [upper, lower] = joints;
  joints.forEach((j, i) => rest[i].copy(j.quaternion));
  upper.updateWorldMatrix(true, true);
  if (lower) {
    shoulder.setFromMatrixPosition(upper.matrixWorld);
    way.copy(target).sub(shoulder);
    const a = lower.position.length(),
      b = tip.length(),
      d = T.MathUtils.clamp(way.length(), Math.abs(a - b) + 0.01, a + b - 0.01),
      along = (a * a - b * b + d * d) / (2 * d),
      wide = Math.sqrt(Math.max(0, a * a - along * along));
    way.normalize();
    out.copy(bend).transformDirection(upper.parent!.matrixWorld);
    out.addScaledVector(way, -out.dot(way)).normalize();
    elbow.copy(shoulder).addScaledVector(way, along).addScaledVector(out, wide);
    point(upper, way.setFromMatrixPosition(lower.matrixWorld), elbow);
  }
  const last = lower ?? upper;
  point(last, last.localToWorld(way.copy(tip)), target);
  if (w < 1) {
    joints.forEach((j, i) => {
      turn.copy(j.quaternion);
      j.quaternion.copy(rest[i]).slerp(turn, w);
    });
    upper.updateWorldMatrix(false, true);
  }
}

export interface Rig {
  root: T.Object3D;
  body: T.Object3D;
  head: T.Object3D;
  /** Quem vira para encarar: a cabeça ou, no Vigia, o corpo todo. */
  neck: T.Object3D;
  jaw: T.Object3D;
  /** Membro à direita e à esquerda de quem está de frente para ele. */
  limbs: { right: Limb; left: Limb };
}

const goal = new T.Vector3(),
  eyes = new T.Vector3(),
  spot = new T.Vector3(),
  glare = new T.Euler(0, 0, 0, "YXZ");

/** Vira o rosto para os olhos da Kai e soma o gesto do roteiro. */
function gaze(rig: Rig, pose: Maul, stage: Stage) {
  const { neck } = rig;
  onStage(stage, pose.cam, eyes);
  neck.parent!.updateWorldMatrix(true, false);
  neck.parent!.worldToLocal(spot.copy(eyes)).sub(neck.position);
  const limit = T.MathUtils.clamp;
  glare.set(
    limit(-Math.atan2(spot.y, Math.hypot(spot.x, spot.z)), -0.9, 1) +
      pose.head.x,
    limit(Math.atan2(spot.x, spot.z), -0.9, 0.9) + pose.head.y,
    pose.head.z,
  );
  neck.quaternion.setFromEuler(glare);
}

/**
 * Corpo, rosto e boca na pose do roteiro. Roda dentro do animate() do Firewall,
 * antes das mãos, para a marreta e os dedos já partirem do lugar certo.
 */
export function brace(rig: Rig, pose: Maul, stage: Stage) {
  const { root, body, head, jaw } = rig;
  body.rotation.x += pose.foe.lean;
  jaw.rotation.x = pose.jaw;
  gaze(rig, pose, stage);
  if (pose.face.w > 0) {
    // O corpo inteiro vai junto: o rosto para onde o roteiro manda.
    head.updateWorldMatrix(true, false);
    spot.setFromMatrixPosition(head.matrixWorld);
    onStage(stage, pose.face, goal).sub(spot).multiplyScalar(pose.face.w);
    // Com os pés no chão quem desce é o corpo: as pernas dobram.
    if (pose.planted) {
      body.position.y += T.MathUtils.clamp(goal.y, -0.95, 0.02);
      goal.y = 0;
    }
    root.position.add(goal);
    gaze(rig, pose, stage);
  }
  root.updateMatrixWorld(true);
}

const grab = (limb: Limb, g: Goal, stage: Stage) =>
  reach(limb, onStage(stage, g, goal), g.w);
/** Mãos, patas ou foices no alvo. */
export function seize(rig: Rig, pose: Maul, stage: Stage) {
  grab(rig.limbs.right, pose.right, stage);
  grab(rig.limbs.left, pose.left, stage);
}
