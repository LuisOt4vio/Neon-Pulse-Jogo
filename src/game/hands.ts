import * as T from "three";
import { flesh, type Forge, type Point } from "./Forge";
import { goreKit, lumpy } from "./carcass";

// Mãos do Sentinel: carne inchada dentro do que restou da manopla. As duas
// usam o mesmo referencial: o punho fica em +Z, os dedos saem para -Z, o
// polegar fica em -Y e `m` diz para que lado de X estão as costas da mão.

const { skin, meat, rot, blood } = flesh;
const steel = 0x5a5850,
  shell = 0x2f3436,
  iron = 0x1d2022,
  nailed = 0x4f3d29;

/** Do centro do punho ao eixo do cabo. */
export const REACH = 0.33;
/** Direção do antebraço (cotovelo → punho) e distância até o punho. */
const along = (s: number) => new T.Vector3(s * 0.072, -0.518, 0.357).normalize();
const WRIST = 0.665;

// Dedo: tubo único que engrossa nas juntas e fecha numa ponta redonda.
function digit(
  g: Forge,
  p: T.Group,
  pts: Point[],
  radii: number[],
  color: number,
  seed: number,
) {
  const curve = new T.CatmullRomCurve3(
    pts.map((q) => new T.Vector3(...q)),
    false,
    "centripetal",
  );
  const rings = 34,
    around = 12;
  const geo = new T.TubeGeometry(curve, rings, 1, around, false);
  const pos = geo.attributes.position,
    center = new T.Vector3(),
    v = new T.Vector3();
  for (let j = 0; j <= rings; j++) {
    const u = j / rings;
    curve.getPointAt(u, center);
    const at = u * (radii.length - 1),
      i0 = Math.min(radii.length - 2, Math.floor(at));
    let r = T.MathUtils.lerp(radii[i0], radii[i0 + 1], at - i0);
    // A ponta fecha em meia esfera em vez de um corte reto.
    const left = (1 - u) * curve.getLength();
    if (left < r) r = Math.sqrt(Math.max(0, r * r - (r - left) ** 2));
    for (let i = 0; i <= around; i++) {
      const k = j * (around + 1) + i;
      v.fromBufferAttribute(pos, k)
        .sub(center)
        .multiplyScalar(Math.max(r, 0.001))
        .add(center);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.add(p, lumpy(geo, 0.007, 17, seed), color);
}

// Placa curva de metal ou unha: calota achatada apoiada sobre a carne.
function cap(
  g: Forge,
  p: T.Group,
  at: Point,
  size: Point,
  out: T.Vector3,
  color: number,
) {
  const geo = new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, 1.45)
    .scale(...size)
    .applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), out),
    )
    .translate(...at);
  g.add(p, geo, color);
}

function cuff(g: Forge, forearm: T.Group, s: number) {
  const d = along(s),
    at = (n: number) => d.clone().multiplyScalar(n).toArray() as Point;
  const { lump, drip } = goreKit(g, () => forearm, 0x77a1 + s);
  // Junta esférica: qualquer giro da mão continua preso ao braço.
  lump(forearm, at(WRIST), [0.185, 0.185, 0.185], meat, 0.014, 9);
  g.rod(forearm, at(0.57), at(0.665), 0.262, iron);
  g.rod(forearm, at(0.6), at(0.635), 0.285, steel);
  const u = new T.Vector3(1, 0, 0).cross(d).normalize(),
    w = d.clone().cross(u);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      dir = u
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(w, Math.sin(a));
    const q = d.clone().multiplyScalar(0.617);
    g.rod(
      forearm,
      q.clone().addScaledVector(dir, 0.24).toArray() as Point,
      q.clone().addScaledVector(dir, 0.296).toArray() as Point,
      0.022,
      iron,
    );
  }
  const low = at(0.66);
  drip(forearm, [low[0] + 0.12, low[1], low[2] + 0.12], 0.13, 0.013);
}

// Punho fechado no cabo (eixo Y), com o polegar em -Y. Quem anima vira o punho
// conforme o uso: polegar do lado da cabeça para bater, do lado do pomo para
// arrastar.
function fistOn(g: Forge, fist: T.Group, m: number) {
  const { lump } = goreKit(g, () => fist, 0x3f157);
  const X = (x: number) => x * m;
  // Costas da mão, do punho até os nós dos dedos, e a base do polegar.
  lump(fist, [X(0.045), 0, 0.215], [0.175, 0.215, 0.145], rot, 0.022, 7);
  lump(fist, [X(0.135), 0, 0.07], [0.075, 0.235, 0.19], rot, 0.018, 7);
  // Quatro dedos dando a volta no cabo, com a ponta encostando na palma.
  for (let i = 0; i < 4; i++) {
    const y = -0.183 + i * 0.121,
      k = [0.98, 1.04, 1, 0.86][i],
      r = 0.066 * k,
      // O mindinho é mais curto e aperta mais o cabo.
      hug = i === 3 ? 0.9 : 1;
    const tone = i === 2 ? rot : skin;
    digit(
      g,
      fist,
      [
        [X(0.07), y * 0.5, 0.32],
        [X(0.165), y * 0.85, 0.16],
        [X(0.18), y, 0.02],
        [X(0.152), y, -0.092],
        [X(0.05), y * 0.99, -0.152 * hug],
        [X(-0.075), y * 0.98, -0.132 * hug],
        [X(-0.143), y * 0.97, -0.04],
        [X(-0.122), y * 0.96, 0.075],
      ],
      [r * 0.7, r * 0.8, r * 0.84, r * 1.2, r * 0.9, r * 1.12, r * 0.88, r * 0.78],
      tone,
      i * 7.3,
    );
    // Nó do dedo blindado; num deles a placa já caiu e a carne abriu.
    const out = new T.Vector3(X(0.72), 0, -0.7).normalize();
    if (i === 1)
      lump(fist, [X(0.185), y, -0.125], [0.045, 0.05, 0.04], meat, 0.01, 18);
    else
      cap(g, fist, [X(0.172), y, -0.112], [0.055, 0.05, 0.06], out, steel);
    cap(
      g,
      fist,
      [X(-0.012), y, -0.176 * hug],
      [0.062, 0.032, 0.05],
      new T.Vector3(X(-0.12), 0, -1).normalize(),
      i % 2 ? iron : shell,
    );
    // Unha rachada na última falange.
    cap(
      g,
      fist,
      [X(-0.166), y * 0.96, 0.045],
      [0.036 * k, 0.017, 0.052],
      new T.Vector3(X(-1), 0, 0.22).normalize(),
      nailed,
    );
  }
  // Polegar cruzado por cima do indicador e do médio.
  digit(
    g,
    fist,
    [
      [X(0.04), -0.08, 0.31],
      [X(-0.07), -0.17, 0.235],
      [X(-0.18), -0.195, 0.13],
      [X(-0.222), -0.14, 0.01],
      [X(-0.205), -0.08, -0.085],
    ],
    [0.1, 0.098, 0.076, 0.082, 0.058],
    skin,
    41,
  );
  cap(
    g,
    fist,
    [X(-0.262), -0.1, -0.045],
    [0.044, 0.019, 0.056],
    new T.Vector3(X(-0.97), 0.1, -0.24).normalize(),
    nailed,
  );
  // Chapa das costas da mão, parafusada na carne.
  cap(
    g,
    fist,
    [X(0.183), 0.005, 0.1],
    [0.185, 0.062, 0.125],
    new T.Vector3(X(1), 0, 0.3).normalize(),
    shell,
  );
  for (const y of [-0.1, 0.11])
    for (const z of [0.05, 0.15])
      g.rod(fist, [X(0.2), y, z], [X(0.248 - z * 0.12), y, z], 0.018, steel);
  lump(fist, [X(0.12), 0.18, 0.14], [0.06, 0.05, 0.07], blood, 0.012, 14);
}

// Mão livre: pesada e meio fechada, com os dedos em duas articulações.
function looseHand(g: Forge, hand: T.Group, m: number) {
  const { lump } = goreKit(g, () => hand, 0x100513);
  const X = (x: number) => x * m;
  lump(hand, [X(0.01), 0, -0.09], [0.12, 0.19, 0.19], rot, 0.02, 7);
  lump(hand, [X(-0.02), 0.005, -0.22], [0.075, 0.23, 0.16], rot, 0.018, 7);
  cap(
    g,
    hand,
    [X(0.04), 0.005, -0.17],
    [0.18, 0.068, 0.125],
    new T.Vector3(X(1), 0, 0.08).normalize(),
    shell,
  );
  for (const y of [-0.09, 0.11])
    for (const z of [-0.22, -0.12])
      g.rod(hand, [X(0.06), y, z], [X(0.115), y, z], 0.018, steel);
  const knuckles = g.part(hand, [X(0.02), 0, -0.33]),
    tips = g.part(knuckles, [0, 0, -0.225]);
  for (let i = 0; i < 4; i++) {
    const y = -0.186 + i * 0.123,
      fan = (i - 1.5) * 0.022,
      k = [0.96, 1.06, 1, 0.82][i],
      r = 0.066 * k,
      reach = [-0.02, -0.035, -0.018, 0.03][i];
    // Tendão do punho até o nó.
    digit(
      g,
      hand,
      [
        [X(0.03), y * 0.45, 0.02],
        [X(0.05), y * 0.8, -0.14],
        [X(0.03), y, -0.3],
        [X(0.02), y, -0.35],
      ],
      [r * 0.7, r * 0.8, r * 0.9, r * 0.9],
      i === 1 ? rot : skin,
      i * 3.7 + 9,
    );
    const tone = i === 1 ? rot : skin;
    digit(
      g,
      knuckles,
      [
        [X(-0.005), y, 0.06],
        [0, y, -0.02],
        [X(0.012), y + fan * 0.5, -0.12],
        [0, y + fan, -0.225],
        [X(-0.012), y + fan, -0.262],
      ],
      [r * 0.95, r * 1.2, r * 0.8, r * 1.1, r * 0.9],
      tone,
      i * 5.1 + 3,
    );
    digit(
      g,
      tips,
      [
        [0, y + fan, 0.03],
        [X(0.004), y + fan, -0.04],
        [X(-0.012), y + fan * 1.3, -0.125],
        [X(-0.055), y + fan * 1.5, -0.215 + reach + 0.02],
      ],
      [r * 0.95, r * 1.06, r * 0.8, r * 0.7],
      tone,
      i * 5.1 + 17,
    );
    if (i === 2)
      lump(knuckles, [X(0.05), y, 0], [0.04, 0.052, 0.045], meat, 0.01, 18);
    else
      cap(
        g,
        knuckles,
        [X(0.035), y, 0],
        [0.06, 0.05, 0.064],
        new T.Vector3(X(0.92), 0, -0.38).normalize(),
        steel,
      );
    cap(
      g,
      knuckles,
      [X(0.045), y + fan * 0.6, -0.125],
      [0.042, 0.03, 0.062],
      new T.Vector3(X(1), 0, 0),
      i % 2 ? shell : iron,
    );
    cap(
      g,
      tips,
      [X(0.012 * k), y + fan * 1.45, -0.17 + reach],
      [0.05, 0.017, 0.037 * k],
      new T.Vector3(X(0.9), 0, -0.42).normalize(),
      nailed,
    );
  }
  // Polegar opositor, caído para a frente da palma.
  digit(
    g,
    hand,
    [
      [X(-0.04), -0.1, -0.06],
      [X(-0.085), -0.2, -0.15],
      [X(-0.115), -0.265, -0.26],
      [X(-0.14), -0.26, -0.37],
      [X(-0.165), -0.225, -0.44],
    ],
    [0.09, 0.086, 0.078, 0.076, 0.06],
    skin,
    29,
  );
  cap(
    g,
    hand,
    [X(-0.118), -0.283, -0.405],
    [0.04, 0.018, 0.054],
    new T.Vector3(X(0.35), -0.92, -0.18).normalize(),
    nailed,
  );
  return { knuckles, tips };
}

export function sentinelHands(g: Forge, elbows: T.Group[], grip: T.Group) {
  for (const [i, s] of [-1, 1].entries()) cuff(g, elbows[i], s);
  // elbows[1] é o braço +X: olhando para +Z, essa é a mão esquerda dele.
  const fist = g.part(grip);
  fistOn(g, fist, 1);
  const d = along(-1),
    free = g.part(elbows[0], d.clone().multiplyScalar(WRIST).toArray());
  // Polegar para a frente e costas da mão viradas para fora e para a frente.
  // O pulso cede: a mão pende para o chão em vez de seguir o antebraço.
  const hang = new T.Vector3(-0.1, -1, 0.14).normalize(),
    thumb = new T.Vector3(0, 0, 1).addScaledVector(hang, -hang.z).normalize(),
    y = thumb.negate(),
    z = hang.negate();
  free.quaternion
    .setFromRotationMatrix(
      new T.Matrix4().makeBasis(y.clone().cross(z), y, z),
    )
    .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 0.7));
  const loose = looseHand(g, free, -1);
  const arm = along(1);
  return {
    fist,
    /** Centro do punho e direção do antebraço, no espaço do cotovelo. */
    wrist: arm.clone().multiplyScalar(WRIST),
    arm,
    /** Fecha (1) ou abre (0) a mão livre. */
    curl(k: number) {
      // Sinal negativo: na mão direita a palma fica em +X.
      loose.knuckles.rotation.y = -0.1 - 1.2 * k;
      loose.tips.rotation.y = -0.2 - 1.4 * k;
    },
  };
}
