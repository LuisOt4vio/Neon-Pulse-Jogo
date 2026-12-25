import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";

// A criança dos corredores: camisola de hospital imunda, cabelo comprido e
// molhado, órbitas vazias e a boca rasgada até as bochechas. Arrasta um
// coelho de pano pela orelha. Medidas em metros, pés em y = 0.

const skin: Tone = { color: 0x474a43 },
  bruise: Tone = { color: 0x2b2529 },
  gown: Tone = { color: 0x45433a, channel: -4, finish: [0, 0.94] },
  filth: Tone = { color: 0x2a2419, channel: -4, finish: [0, 0.9] },
  soaked: Tone = { color: 0x240504, channel: -4, finish: [0, 0.42] },
  hair: Tone = { color: 0x080707, channel: -4, finish: [0.8, 0.42] },
  rag: Tone = { color: 0x43352b, channel: -4, finish: [0, 0.95] },
  blood: Tone = { color: 0x1f0302 },
  pit: Tone = { color: 0x040202 },
  tooth: Tone = { color: 0x7a6c4c },
  nail: Tone = { color: 0x17110e },
  glint: Tone = { color: 0xe9e2d0, channel: 1 };

// nome: [pai, x, y, z] em coordenadas do corpo de pé.
const PLAN = {
  pelvis: ["", 0, 0.6, 0],
  chest: ["pelvis", 0, 0.74, 0],
  neck: ["chest", 0, 0.92, -0.005],
  head: ["neck", 0, 0.975, 0],
  jaw: ["head", 0, 1.03, 0.02],
  armL: ["chest", 0.105, 0.872, 0],
  foreL: ["armL", 0.135, 0.71, -0.008],
  handL: ["foreL", 0.145, 0.56, 0.008],
  armR: ["chest", -0.105, 0.872, 0],
  foreR: ["armR", -0.135, 0.71, -0.008],
  handR: ["foreR", -0.145, 0.56, 0.008],
  thighL: ["pelvis", 0.052, 0.57, 0],
  shinL: ["thighL", 0.056, 0.32, 0.006],
  footL: ["shinL", 0.056, 0.055, -0.012],
  thighR: ["pelvis", -0.052, 0.57, 0],
  shinR: ["thighR", -0.056, 0.32, 0.006],
  footR: ["shinR", -0.056, 0.055, -0.012],
  hemF: ["pelvis", 0, 0.55, 0.05],
  hemB: ["pelvis", 0, 0.55, -0.05],
  hemL: ["pelvis", 0.06, 0.55, 0],
  hemR: ["pelvis", -0.06, 0.55, 0],
  hairB: ["head", 0, 1.0, -0.085],
  tipB: ["hairB", 0, 0.82, -0.1],
  hairL: ["head", 0.085, 1.0, 0.0],
  tipL: ["hairL", 0.09, 0.84, 0.02],
  hairR: ["head", -0.085, 1.0, 0.0],
  tipR: ["hairR", -0.09, 0.84, 0.02],
  hairF: ["head", 0.0, 1.06, 0.095],
  toy: ["handR", -0.147, 0.49, 0.014],
  toyEnd: ["toy", -0.147, 0.38, 0.014],
} as const;
export type WaifBone = keyof typeof PLAN;
export type WaifRig = Record<WaifBone, T.Group> & { all: T.Group[] };

export function waifBones(): WaifRig {
  const rig = { all: [] as T.Group[] } as WaifRig;
  for (const [name, [parent, x, y, z]] of Object.entries(PLAN) as [
    WaifBone,
    readonly [WaifBone | "", number, number, number],
  ][]) {
    const p = new T.Group(),
      from = parent ? PLAN[parent] : ["", 0, 0, 0];
    p.position.set(x - (from[1] as number), y - (from[2] as number), z - (from[3] as number));
    if (parent) rig[parent].add(p);
    rig[name] = p;
    rig.all.push(p);
  }
  return rig;
}

export function carveWaif(rig: WaifRig) {
  const names = Object.keys(PLAN) as WaifBone[],
    id = Object.fromEntries(names.map((n, i) => [n, i])) as Record<WaifBone, number>;
  void rig;
  // Todas as medidas abaixo estão no espaço do corpo inteiro.
  const c = new Clay(names.map((): V3 => [0, 0, 0]));
  let seed = 0x2a6d;
  const rnd = () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647;

  // ── Camisola ────────────────────────────────────────────────────────────
  c.limb(id.chest, [[0, 0.865, -0.004, 0.066], [0, 0.78, 0, 0.082], [0, 0.72, 0, 0.082]], gown, { k: 0.05 });
  c.limb(id.pelvis, [[0, 0.68, 0, 0.084], [0, 0.57, 0, 0.1]], gown, { k: 0.05 });
  for (const s of [-1, 1]) {
    const arm = s > 0 ? id.armL : id.armR;
    c.limb(id.chest, [[s * 0.04, 0.89, -0.004, 0.04], [s * 0.095, 0.872, 0, 0.038]], gown, { k: 0.03 });
    c.limb(arm, [[s * 0.1, 0.872, 0, 0.04], [s * 0.122, 0.79, -0.004, 0.042], [s * 0.134, 0.735, -0.008, 0.047]], gown, { k: 0.02, smooth: 2 });
    c.mass(arm, [s * 0.137, 0.715, -0.008], [0.036, 0.026, 0.036], pit, { k: 0.008, cut: true });
  }
  for (const [bone, x, z] of [[id.hemF, 0, 1], [id.hemB, 0, -1], [id.hemL, 1, 0], [id.hemR, -1, 0]] as const)
    c.limb(bone, [[x * 0.035, 0.56, z * 0.035, 0.085], [x * 0.058, 0.42, z * 0.058, 0.09], [x * 0.092, 0.2, z * 0.092, 0.094]], gown, { k: 0.07 });
  // Pregas caindo da cintura e a barra esfarrapada.
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2 + rnd() * 0.16,
      sx = Math.sin(a),
      sz = Math.cos(a),
      bone = Math.abs(sx) > Math.abs(sz) ? (sx > 0 ? id.hemL : id.hemR) : sz > 0 ? id.hemF : id.hemB;
    c.limb(bone, [[sx * 0.096, 0.74, sz * 0.096, 0.002], [sx * 0.125, 0.58, sz * 0.125, 0.007], [sx * 0.15, 0.44, sz * 0.15, 0.011], [sx * 0.19, 0.18, sz * 0.19, 0.02]], filth, { k: 0.03, cut: true, smooth: 2 });
    if (i % 2) c.mass(bone, [sx * 0.165, 0.235, sz * 0.165], [0.028, 0.035 + rnd() * 0.085, 0.034], filth, { k: 0.008, cut: true });
  }
  c.mass(id.pelvis, [0, 0.17, 0], [0.3, 0.075, 0.3], filth, { k: 0.01, cut: true });
  c.limb(id.pelvis, [[0, 0.44, 0, 0.07], [0, 0.2, 0, 0.158]], pit, { k: 0.01, cut: true });
  c.stain(id.chest, [0.02, 0.85, 0.08], 0.075, soaked, 0.95);
  c.stain(id.chest, [0, 0.75, 0.09], 0.06, soaked, 0.9);
  c.stain(id.hemF, [0.06, 0.32, 0.12], 0.1, soaked, 0.9);
  c.stain(id.hemB, [-0.04, 0.33, -0.13], 0.12, filth, 0.9);
  c.stain(id.hemR, [-0.14, 0.36, 0], 0.1, filth, 0.85);
  c.stain(id.hemL, [0.12, 0.5, 0.03], 0.07, filth, 0.8);
  c.stain(id.chest, [-0.05, 0.8, -0.07], 0.08, filth, 0.8);
  c.bake(0.0125, 0.0035, 24, 0.045);

  // ── Pescoço, braços e pernas: pele e osso ───────────────────────────────
  c.limb(id.neck, [[0, 0.88, -0.004, 0.032], [0, 0.94, -0.004, 0.025], [0, 0.985, 0.0, 0.03]], skin, { k: 0.02, smooth: 2 });
  c.stain(id.neck, [0, 0.99, 0.022], 0.042, pit, 1);
  for (const s of [-1, 1]) {
    c.limb(id.neck, [[s * 0.02, 0.9, 0.022, 0.008], [s * 0.026, 0.97, 0.004, 0.008]], skin, { k: 0.012 });
    const [arm, fore, hand, thigh, shin, foot] = (
      s > 0
        ? ["armL", "foreL", "handL", "thighL", "shinL", "footL"]
        : ["armR", "foreR", "handR", "thighR", "shinR", "footR"]
    ).map((n) => id[n as WaifBone]);
    c.limb(arm, [[s * 0.12, 0.8, -0.004, 0.022], [s * 0.135, 0.71, -0.008, 0.0215]], skin, { k: 0.015 });
    c.limb(fore, [[s * 0.135, 0.71, -0.008, 0.0215], [s * 0.139, 0.66, -0.002, 0.02], [s * 0.145, 0.565, 0.008, 0.0125]], skin, { k: 0.015, smooth: 2 });
    c.mass(hand, [s * 0.146, 0.532, 0.012], [0.0105, 0.026, 0.022], bruise, { k: 0.014 });
    for (let f = 0; f < 4; f++) {
      const z = -0.004 + f * 0.0115,
        l = [0.043, 0.054, 0.056, 0.048][f],
        curl = s < 0 ? 0.02 : 0.008;
      c.limb(hand, [[s * 0.147, 0.514, z, 0.0062], [s * (0.147 + 0.004), 0.514 - l * 0.55, z * 1.15, 0.0055], [s * (0.147 - curl), 0.514 - l, z * 1.3, 0.0046]], bruise, { k: 0.004, smooth: 2 });
      c.fang(hand, [[s * (0.147 - curl), 0.517 - l, z * 1.3, 0.0042], [s * (0.147 - curl * 1.4), 0.498 - l, z * 1.35, 0.0008]], nail, 5);
    }
    c.limb(hand, [[s * 0.142, 0.545, 0.028, 0.0068], [s * 0.138, 0.512, 0.042, 0.0055]], bruise, { k: 0.008 });
    c.limb(thigh, [[s * 0.052, 0.56, 0, 0.044], [s * 0.055, 0.42, 0.006, 0.037], [s * 0.056, 0.32, 0.006, 0.0285]], skin, { k: 0.02, smooth: 2 });
    c.mass(shin, [s * 0.056, 0.322, 0.014], [0.026, 0.028, 0.024], skin, { k: 0.015 });
    c.limb(shin, [[s * 0.056, 0.32, 0.004, 0.027], [s * 0.057, 0.23, -0.012, 0.0285], [s * 0.056, 0.12, -0.012, 0.0185], [s * 0.056, 0.055, -0.012, 0.0185]], skin, { k: 0.015, smooth: 2 });
    c.limb(foot, [[s * 0.056, 0.06, -0.014, 0.02], [s * 0.056, 0.026, -0.022, 0.0225]], skin, { k: 0.015 });
    c.limb(foot, [[s * 0.056, 0.045, 0.0, 0.021], [s * 0.059, 0.026, 0.05, 0.0175], [s * 0.062, 0.018, 0.085, 0.0145]], skin, { k: 0.02, smooth: 2 });
    for (let f = 0; f < 5; f++)
      c.limb(foot, [[s * (0.043 + f * 0.0095), 0.013, 0.085, 0.0085], [s * (0.043 + f * 0.0105), 0.009, 0.112 - f * 0.005, 0.0072]], f % 2 ? bruise : skin, { k: 0.005 });
    c.stain(foot, [s * 0.056, 0.012, 0.05], 0.06, blood, 0.9);
    c.stain(shin, [s * 0.056, 0.3, 0.03], 0.034, s > 0 ? blood : bruise, 0.9);
    c.stain(shin, [s * 0.06, 0.16, 0.0], 0.04, bruise, 0.85);
    c.stain(fore, [s * 0.14, 0.62, 0.01], 0.036, s > 0 ? blood : bruise, 0.9);
    c.stain(arm, [s * 0.13, 0.72, 0], 0.03, bruise, 0.8);
  }
  c.bake(0.0072, 0.0012, 50, 0.016);

  // ── Cabeça ──────────────────────────────────────────────────────────────
  c.mass(id.head, [0, 1.082, -0.004], [0.083, 0.094, 0.092], skin, { k: 0.03 });
  c.mass(id.head, [0, 1.035, 0.028], [0.063, 0.05, 0.056], skin, { k: 0.03 });
  for (const s of [-1, 1]) {
    c.limb(id.head, [[s * 0.012, 1.088, 0.086, 0.009], [s * 0.04, 1.096, 0.075, 0.011], [s * 0.066, 1.08, 0.048, 0.01]], skin, { k: 0.016, smooth: 2 });
    c.limb(id.head, [[s * 0.062, 1.045, 0.036, 0.014], [s * 0.044, 1.034, 0.066, 0.013]], skin, { k: 0.016 });
    c.limb(id.jaw, [[s * 0.056, 1.01, 0.012, 0.014], [s * 0.04, 0.976, 0.046, 0.014], [0, 0.962, 0.066, 0.015]], skin, { k: 0.016, smooth: 2 });
  }
  c.limb(id.head, [[0, 1.078, 0.088, 0.0065], [0, 1.045, 0.1, 0.0095]], skin, { k: 0.014 });
  c.mass(id.jaw, [0, 0.975, 0.04], [0.036, 0.018, 0.034], skin, { k: 0.02 });
  for (const s of [-1, 1]) {
    // Órbitas ocas: o preto escorre pelo rosto.
    c.mass(id.head, [s * 0.033, 1.066, 0.086], [0.0225, 0.0195, 0.036], pit, { k: 0.012, cut: true, turn: [0, 0, s * -0.2] });
    c.limb(id.head, [[s * 0.034, 1.05, 0.09, 0.004], [s * 0.038, 1.02, 0.082, 0.0025]], pit, { k: 0.006, cut: true });
    c.stain(id.head, [s * 0.034, 1.045, 0.082], 0.021, pit, 0.8);
    // Boca rasgada até a bochecha.
    c.limb(id.head, [[0, 0.998, 0.092, 0.0085], [s * 0.022, 1.001, 0.088, 0.0085], [s * 0.044, 1.01, 0.066, 0.0075], [s * 0.062, 1.024, 0.036, 0.005]], blood, { k: 0.005, cut: true, smooth: 3 });
  }
  c.mass(id.head, [0, 0.999, 0.078], [0.034, 0.0165, 0.05], pit, { k: 0.008, cut: true });
  c.stain(id.jaw, [0, 0.968, 0.075], 0.036, blood, 0.95);
  c.stain(id.head, [0.03, 1.13, 0.06], 0.03, bruise, 0.8);
  c.stain(id.head, [-0.055, 1.02, 0.05], 0.03, bruise, 0.9);
  c.bake(0.006, 0.0012, 60, 0.012);
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4,
      x = u * 0.03,
      z = 0.088 - u * u * 0.018;
    if (i === 2) continue;
    c.fang(id.head, [[x, 1.013, z - 0.004, 0.0036], [x * 1.02, 1.0 - rnd() * 0.004, z, 0.0016]], tooth, 5);
    c.fang(id.jaw, [[x * 0.9, 0.976, z - 0.012, 0.0034], [x * 0.92, 0.989 + rnd() * 0.004, z - 0.01, 0.0014]], tooth, 5);
  }
  for (const s of [-1, 1])
    c.solid(id.head, new T.SphereGeometry(0.0048, 10, 8).translate(s * 0.033, 1.066, 0.069), glint);

  // ── Cabelo molhado, em mechas ───────────────────────────────────────────
  c.mass(id.head, [0, 1.098, -0.02], [0.094, 0.094, 0.094], hair, { k: 0.02 });
  const lock = (up: number, down: number, a: number, end: V3, r = 0.0125) => {
    const x = Math.sin(a),
      z = Math.cos(a),
      top: Bead = [x * 0.045, 1.18, -0.012 + z * 0.045, r * 0.8],
      side: Bead = [x * 0.099, 1.1, -0.01 + z * 0.099, r],
      low: Bead = [x * 0.1 + (end[0] - x * 0.1) * 0.35, 0.99, z * 0.098 + (end[2] - z * 0.098) * 0.35, r];
    const mid: Bead = [(low[0] + end[0]) / 2, (0.99 + end[1]) / 2, (low[2] + end[2]) / 2, r * 0.8];
    c.limb(id.head, [top, side, low], hair, { k: 0.012, smooth: 3 });
    c.limb(up, [low, mid], hair, { k: 0.01 });
    c.limb(down, [mid, [...end, 0.0022]], hair, { k: 0.01 });
  };
  for (let i = 0; i < 13; i++) {
    const a = Math.PI + (i / 12 - 0.5) * 2.1;
    lock(id.hairB, id.tipB, a, [Math.sin(a) * 0.115 + (rnd() - 0.5) * 0.03, 0.66 + rnd() * 0.1, Math.cos(a) * 0.115], 0.0145);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const a = s * (0.75 + i * 0.22);
      lock(s > 0 ? id.hairL : id.hairR, s > 0 ? id.tipL : id.tipR, a, [Math.sin(a) * 0.105 + (rnd() - 0.5) * 0.02, 0.7 + rnd() * 0.12, Math.cos(a) * 0.112 + 0.01], 0.0115);
    }
  // Franja grudada no rosto, cobrindo metade de um olho.
  for (const [a, x, y] of [[-0.42, -0.044, 1.0], [-0.24, -0.03, 1.035], [0.5, 0.058, 0.985], [0.36, 0.05, 1.04]] as const)
    c.limb(id.head, [[Math.sin(a) * 0.05, 1.182, 0.035, 0.009], [Math.sin(a) * 0.096, 1.125, 0.075, 0.009], [x * 0.92, 1.075, 0.086, 0.0065]], hair, { k: 0.01, smooth: 3 }).limb(id.hairF, [[x * 0.92, 1.075, 0.086, 0.0065], [x * 1.02, (1.075 + y) / 2, 0.087, 0.005], [x * 1.1, y - 0.03, 0.078, 0.0016]], hair, { k: 0.008, smooth: 2 });
  c.bake(0.0085, 0.0015, 60, 0.03);

  // ── Coelho de pano, pendurado pela orelha ───────────────────────────────
  const tx = -0.147,
    tz = 0.014;
  c.limb(id.toy, [[tx, 0.51, tz, 0.0075], [tx, 0.45, tz, 0.011], [tx - 0.004, 0.41, tz, 0.0085]], rag, { k: 0.008, smooth: 2 });
  c.mass(id.toyEnd, [tx, 0.385, tz], [0.027, 0.029, 0.025], rag, { k: 0.012 });
  c.limb(id.toyEnd, [[tx + 0.014, 0.4, tz, 0.008], [tx + 0.036, 0.38, tz, 0.0095], [tx + 0.043, 0.345, tz, 0.007]], rag, { k: 0.008 });
  c.limb(id.toyEnd, [[tx, 0.36, tz, 0.02], [tx, 0.31, tz, 0.029], [tx, 0.285, tz, 0.027]], rag, { k: 0.015 });
  for (const s of [-1, 1]) {
    c.limb(id.toyEnd, [[tx + s * 0.02, 0.34, tz, 0.009], [tx + s * 0.047, 0.295, tz + 0.006, 0.0095]], rag, { k: 0.01 });
    c.limb(id.toyEnd, [[tx + s * 0.014, 0.28, tz, 0.012], [tx + s * 0.023, 0.225, tz + 0.006, 0.012]], rag, { k: 0.01 });
    c.solid(id.toyEnd, new T.SphereGeometry(0.0055, 8, 6).translate(tx + s * 0.011, 0.39, tz + 0.023), s > 0 ? nail : tooth);
  }
  c.stain(id.toyEnd, [tx, 0.31, tz + 0.03], 0.035, soaked, 0.95);
  c.bake(0.0078, 0.0015, 60, 0.012);
  return c.finish();
}
