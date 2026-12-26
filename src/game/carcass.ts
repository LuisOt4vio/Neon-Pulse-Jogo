import * as T from "three";

// Baba: fios que esticam entre as arcadas e escorrem da boca dos Firewalls.
type Web = { pivot: T.Group; tip: T.Vector3 };
/** Fio que escorre da boca. */
export type Leak = {
  pivot: T.Group;
  /** A gota da ponta, solta do fio para não esticar junto. */
  bead: T.Group;
  /** Para fora da boca, no espaço da mandíbula: o fio nunca volta para dentro. */
  out: T.Vector3;
  length: number;
  rate: number;
  clock: number;
  lag: T.Vector3;
  seen: number;
};
/** Elipsoide do próprio corpo onde um fio comprido encosta. */
type Lap = { body: T.Group; at: T.Vector3; size: T.Vector3 };
export type Spit = {
  /** Comprimento dos fios na montagem: a escala os leva ao tamanho certo. */
  span: number;
  webs: Web[];
  leaks: Leak[];
  lap?: Lap;
};
const tipW = new T.Vector3(),
  hangW = new T.Vector3(),
  DOWN = new T.Vector3(0, -1, 0),
  wayW = new T.Vector3(),
  jawQ = new T.Quaternion(),
  hangQ = new T.Quaternion(),
  lapO = new T.Vector3(),
  lapD = new T.Vector3(),
  lapM = new T.Matrix4();
/** Quanto cabe entre a boca e a barriga, do ponto `from` na direção `way`. */
function clearance(lap: Lap, from: T.Vector3, way: T.Vector3) {
  lapO.copy(from).applyMatrix4(lapM).sub(lap.at).divide(lap.size);
  lapD.copy(from).add(way).applyMatrix4(lapM).sub(lap.at).divide(lap.size);
  lapD.sub(lapO);
  const inside = lapO.lengthSq() - 1;
  if (inside <= 0) return 0;
  const a = lapD.lengthSq(),
    b = lapO.dot(lapD),
    root = b * b - a * inside;
  return b >= 0 || root <= 0 ? Infinity : (-b - Math.sqrt(root)) / a;
}
/** Parte do ciclo em que o fio se rompe e a gota cai. */
const SNAP = 0.8;
// Estica a baba entre as arcadas conforme a mandíbula abre e faz a do lábio
// alongar, balançar e pingar. Só mexe em escala e rotação: nada é alocado por quadro.
export function slobber(
  spit: Spit,
  jaw: T.Group,
  t: number,
  voice: number,
  floor = -Infinity,
) {
  const c = Math.cos(jaw.rotation.x),
    s = Math.sin(jaw.rotation.x);
  for (const { pivot, tip } of spit.webs) {
    // Ponta da arcada de baixo no espaço da cabeça (dobradiça em X).
    tipW.set(
      jaw.position.x + tip.x,
      jaw.position.y + tip.y * c - tip.z * s,
      jaw.position.z + tip.y * s + tip.z * c,
    );
    const dy = tipW.y - pivot.position.y,
      dz = tipW.z - pivot.position.z,
      length = Math.hypot(dy, dz);
    pivot.rotation.x = Math.atan2(-dz, -dy);
    pivot.scale.set(1, Math.max(0.01, length) / spit.span, 1);
  }
  jaw.getWorldQuaternion(jawQ).invert();
  const size = jaw.matrixWorld.getMaxScaleOnAxis();
  if (spit.lap) lapM.copy(spit.lap.body.matrixWorld).invert();
  for (const d of spit.leaks) {
    const dt = T.MathUtils.clamp(t - d.seen, 0, 0.1);
    d.seen = t;
    d.clock = (d.clock + dt * d.rate * (1 + 1.4 * voice)) % 1;
    // Pêndulo barato: a ponta persegue o lugar de onde a boca acabou de sair.
    tipW.copy(d.pivot.position).applyMatrix4(jaw.matrixWorld);
    if (d.lag.distanceToSquared(tipW) > 0.5) d.lag.copy(tipW);
    d.lag.lerp(tipW, 1 - Math.exp(-dt * 5.5));
    hangW.copy(d.lag).sub(tipW).multiplyScalar(3.4).clampLength(0, 0.5);
    hangW.add(DOWN).normalize();
    const whole = d.clock < SNAP;
    const grown = Math.min(1, d.clock / SNAP);
    const full = d.length * (1 + 0.5 * voice);
    const back = whole ? 1 : Math.max(0, 1 - (d.clock - SNAP) / 0.05);
    let room = tipW.y - floor - 0.02;
    hangW.applyQuaternion(jawQ);
    // Cabeça para trás ou arrancada: o fio encosta no queixo, sem atravessar.
    const inward = hangW.dot(d.out);
    if (inward < 0.02) hangW.addScaledVector(d.out, 0.02 - inward).normalize();
    if (spit.lap) {
      wayW.copy(hangW).transformDirection(jaw.matrixWorld);
      room = Math.min(room, clearance(spit.lap, tipW, wayW) - 0.02);
    }
    room = Math.max(0.004, room / size);
    const length = Math.min(
      room,
      full * (0.22 + 0.78 * (whole ? grown ** 1.7 : back)),
    );
    d.pivot.quaternion.copy(hangQ.setFromUnitVectors(DOWN, hangW));
    d.pivot.scale.y = length / spit.span;
    // A gota engorda na ponta e, rompido o fio, despenca até o chão.
    const fall = whole ? 0 : (d.clock - SNAP) / d.rate;
    const drop = (whole ? length : full) + 4.9 * fall * fall;
    d.bead.position.copy(d.pivot.position).addScaledVector(hangW, drop);
    d.bead.scale.setScalar(
      drop >= room && !whole ? 0.001 : 0.35 + 0.85 * grown,
    );
  }
}
