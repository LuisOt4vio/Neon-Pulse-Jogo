import * as T from "three";
import { Gait } from "./gait";
import { reach as plant, type Limb } from "./mauler";
import { arc, type Heft } from "./wield";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import {
  Frame,
  SOLE,
  add,
  chain,
  coil,
  dice,
  drool,
  hand,
  knob,
  palm,
  placer,
  plate,
  rod,
  seam,
  tube,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
} from "./beast";

// Sentinel: o primeiro que a CAI pôs para vigiar. Foi um homem enorme; hoje é um
// cadáver inchado que alguém abriu do pescoço ao umbigo, costurou às pressas e
// ligou de novo. Os pontos não aguentaram a barriga. No lugar de um olho há uma
// câmera de segurança aparafusada no osso; o outro ainda é dele e não vê nada. A
// mão direita foi amarrada ao martelo com arame farpado: ele não consegue largar.

const skin: Tone = { color: 0x4d473a, finish: [0, 0.6] },
  pale: Tone = { color: 0x595142, finish: [0, 0.56] },
  livid: Tone = { color: 0x35292e, finish: [0, 0.58] },
  rot: Tone = { color: 0x3b3c29, finish: [0, 0.52] },
  black: Tone = { color: 0x16110f, finish: [0, 0.6] },
  meat: Tone = { color: 0x4a100a, finish: [0, 0.3] },
  raw: Tone = { color: 0x54150d, finish: [0, 0.34] },
  gut: Tone = { color: 0x57372c, finish: [0, 0.22] },
  bile: Tone = { color: 0x3d2a24, finish: [0, 0.2] },
  tongue: Tone = { color: 0x2c1216, finish: [0, 0.24] },
  liver: Tone = { color: 0x260a07, finish: [0.6, 0.16] },
  fat: Tone = { color: 0x5c4622, finish: [0.1, 0.36] },
  blood: Tone = { color: 0x2a0303, finish: [0, 0.17] },
  clot: Tone = { color: 0x230403, finish: [0, 0.4] },
  dry: Tone = { color: 0x1d0403, finish: [0, 0.62] },
  pit: Tone = { color: 0x080202, finish: [0, 0.4] },
  bone: Tone = { color: 0x9a8a68, finish: [0.45, 0.5] },
  tooth: Tone = { color: 0x66542f, finish: [0.7, 0.3] },
  brown: Tone = { color: 0x43301a, finish: [0.6, 0.36] },
  gum: Tone = { color: 0x2b1210, finish: [0.3, 0.26] },
  nail: Tone = { color: 0x2c2217, finish: [0.6, 0.42] },
  milk: Tone = { color: 0x77705f, finish: [0.8, 0.1] },
  fog: Tone = { color: 0x5b5a4f, finish: [0.9, 0.09] },
  haze: Tone = { color: 0x35342e, finish: [1, 0.09] },
  slime: Tone = { color: 0x2b261b, channel: -1, finish: [0, 0.07] },
  steel: Tone = { color: 0x77736a, channel: -1, finish: [0.85, 0.42] },
  iron: Tone = { color: 0x35373a, channel: -1, finish: [0.7, 0.5] },
  worn: Tone = { color: 0x474139, channel: -1, finish: [0.5, 0.6] },
  rust: Tone = { color: 0x43251a, channel: -1, finish: [0.25, 0.85] },
  glass: Tone = { color: 0x05060a, channel: -1, finish: [0, 0.05] },
  leather: Tone = { color: 0x2a1c12, channel: -4, finish: [0, 0.62] },
  cloth: Tone = { color: 0x23231f, channel: -4, finish: [0, 0.95] },
  soaked: Tone = { color: 0x260605, channel: -4, finish: [0, 0.42] },
  wool: Tone = { color: 0x100d0b, channel: -4, finish: [0, 0.6] },
  spy: Tone = { color: 0xd01002, channel: 1 },
  halo: Tone = { color: 0x4a0401, channel: 2 };

/** Do punho ao meio da mão, do cabo ao centro da cabeça do martelo e a folga dela. */
const REACH = 0.132,
  LENGTH = 1.3,
  CLEAR = 0.185;
/** Onde a barriga está: dela saem o rasgo, as tripas e onde a baba pousa. */
const BELLY_AT: V3 = [0, -0.2, 0.16],
  BELLY: V3 = [0.54, 0.45, 0.47];

export function sentinel(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.69, 0.4],
    HINGE: V3 = [0, -0.035, 0.012];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.2, -0.08, true),
    LOIN = f.joint(BODY, 0, -0.16, -0.06, true),
    PAUNCH = f.joint(LOIN, 0, -0.02, 0.0, true),
    NECK = f.joint(CHEST, 0, 0.6, 0.12, true),
    HEAD = f.adopt(rig.head, BODY, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE));
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [];
  for (const s of sides) {
    const leg = f.joint(BODY, s * 0.235, -0.36, -0.04),
      shin = f.joint(leg, s * 0.285, -0.91, 0.08),
      paw = f.joint(shin, s * 0.285, -1.47, -0.02),
      toe = f.joint(paw, s * 0.29, -1.47 + SOLE + 0.03, 0.185),
      arm = f.joint(CHEST, s * 0.6, 0.55, -0.03),
      fore = f.joint(arm, s * 0.765, -0.06, -0.07);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    TOE.push(toe);
    ARM.push(arm);
    FORE.push(fore);
    rig.legs.push(f.bones[leg]);
    rig.shins.push(f.bones[shin]);
    rig.paws.push(f.bones[paw]);
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  }
  // Mão livre: grande, gorda e aberta, de quem vai pegar pelo rosto.
  const WRIST: V3[] = sides.map((s) => [s * 0.785, -0.65, 0.1]),
    CLAW = f.joint(FORE[0], ...WRIST[0]);
  const open: Grasp = { size: 1.72, bend: [0.26, 0.42, 0.36], long: 1.2, fan: 0.13, nail: 0.62, fat: 1.24, thumb: [0.55, 0.35] },
    shut: Grasp = { size: 1.86, bend: [1.15, 1.35, 0.85], long: 1.12, fan: 0.02, nail: 0.42, fat: 1.2, thumb: [1.25, 0.95] };
  const turn = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3(0, 0.15, 1).normalize(), new T.Vector3(0, 1, -0.15).normalize(), new T.Vector3(-1, 0, 0)),
    ),
    loose = placer(WRIST[0], turn),
    claw = (x: number, y: number, z: number): V3 => {
      const p = loose(x, y, z);
      return [2 * WRIST[0][0] - p[0], p[1], p[2]];
    },
    LEFT = palm(f, CLAW, claw, open);
  // O martelo nasce longe do corpo, para a pele não se misturar com ele.
  const at: V3 = [2, 0, 0],
    GRIP = f.joint(BODY, ...at),
    FIST = f.joint(GRIP, ...at),
    lock = placer(
      add(at, [0.05, 0, REACH]),
      new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0))),
    ),
    RIGHT = palm(f, FIST, lock, shut);

  // ── O que balança: tripas, avental e correntes ──────────────
  const ropes = (
    [
      [-0.055, -0.42, 0.56, 0.44, 0.034],
      [0.07, -0.43, 0.55, 0.3, 0.031],
      [0.01, -0.4, 0.58, 0.2, 0.027],
      [-0.12, -0.38, 0.52, 0.13, 0.025],
    ] as const
  ).map(([x, y, z, fall, r], i) => {
    const a = f.hang(PAUNCH, [x, y, z], [0.08, 0.05, 0.08], 1 + i * 0.22, i * 1.9, 0.26, 0.1),
      b = f.hang(a, [x * 1.1, y - fall, z + 0.03], [0.16, 0.09, 0.14], 1.1 + i * 0.22, i * 1.9 - 0.9, 0.36, 0.14);
    return { a, b, fall, r };
  });
  const apron = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2,
      front = Math.cos(a) > 0.3;
    return { a, front, id: f.hang(BODY, [Math.sin(a) * 0.37, -0.45, -0.03 + Math.cos(a) * 0.3], [0.07, 0.04, 0.04], 0.9 + (i % 4) * 0.12, i * 1.3, front ? 0.08 : 0.32, 0.05) };
  });
  const hooks = (
    [
      [0.36, 0.7, 0.13, 4],
      [-0.42, 0.33, 0.25, 6],
    ] as const
  ).map(([x, y, z, n], i) => {
    const ids: number[] = [];
    for (let j = 0; j < n; j++)
      ids.push(f.hang(j ? ids[j - 1] : CHEST, [x, y - j * 0.088, z], [0.12, 0.06, 0.1], 1.9 + i * 0.3, i * 1.7 - j * 0.5, j ? 0.12 : 0.3, j ? Infinity : 0.03));
    return ids;
  });

  // ── Boca: baba grossa e as tiras de carne que ainda prendem a mandíbula ─
  const at0 = (x: number, y: number, z: number): V3 => add(H, [x, y, z]);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [-0.041, -0.022, 0.004, 0.027, 0.045].map((x) => ({ from: at0(x, -0.104, 0.12 - 14 * x * x), to: at0(x * 0.95, -0.118, 0.116 - 14 * x * x) })),
    (
      [
        [-0.038, 0.28],
        [-0.012, 0.44],
        [0.018, 0.32],
        [0.042, 0.24],
      ] as const
    ).map(([x, length]) => {
      const z = 0.139 - 9 * x * x;
      return { at: at0(x, -0.166, z + 0.004), run: [at0(x, -0.121, z - 0.022), at0(x, -0.127, z - 0.006), at0(x, -0.146, z + 0.004)], out: [0, 0, 1] as V3, length };
    }),
    { slime, blood },
    0.3,
  );
  const jawAt = f.place(JAW);
  const sinews = (
    [
      [-1, 0.046, 0.0046],
      [-1, 0.07, 0.0026],
      [1, 0.034, 0.0052],
      [1, 0.05, 0.0024],
      [1, 0.072, 0.0034],
    ] as const
  ).map(([s, z, r]) => {
    const from = at0(s * (0.071 - 0.2 * (z - 0.03)), s > 0 ? -0.062 : -0.102, z),
      to = at0(s * (0.076 - 0.2 * (z - 0.03)), -0.142, z + 0.002),
      id = f.joint(HEAD, ...from);
    wet.spit.webs.push({ pivot: f.bones[id], tip: new T.Vector3(to[0] - jawAt[0], to[1] - jawAt[1], to[2] - jawAt[2]) });
    return { id, r };
  });

  /** Quanto a barriga avança neste ponto. */
  const front = (x: number, y: number) =>
    BELLY_AT[2] + BELLY[2] * Math.sqrt(Math.max(0.02, 1 - ((x - BELLY_AT[0]) / BELLY[0]) ** 2 - ((y - BELLY_AT[1]) / BELLY[1]) ** 2));
  /** Contorno do rasgo: ângulo → ponto, com `out` para fora dele. */
  const tear = (a: number, out = 0): V3 => {
    const u = Math.cos(a),
      y = -0.13 + 0.36 * u,
      w = 0.128 + 0.03 * Math.sin(a * 3 + 1) + 0.016 * Math.sin(a * 7) - 0.045 * u,
      x = Math.sin(a) * (w + out),
      yy = y + u * out;
    // Acima da barriga quem manda é o peito.
    return [x, yy, Math.max(front(x, yy), 0.235 - 0.1 * Math.max(0, yy - 0.16))];
  };

  function carve() {
    const c = new Clay(f.from);
    trunk(c);
    entrails(c);
    skull(c);
    limbs(c);
    rags(c);
    irons(c);
    hammer(c);
    wet.carve(c);
    for (const { id, r } of sinews)
      c.fang(id, [[0, 0.012, -0.006, r * 2.6], [0.002, -0.03, 0.003, r * 1.2], [-0.001, -0.09, 0.001, r * 0.6], [0.001, -0.16, 0.002, r * 0.8], [0, -0.214, -0.006, r * 2.6]], meat, 7);
    return c.finish();
  }

  /** Braços: na mesma massa do tronco, para o ombro não ter emenda. */
  function reach(c: Clay) {
    sides.forEach((s, i) => {
      // ── Braços: osso grosso, músculo de estivador e pele sobrando ───────
      c.limb(ARM[i], [[0, 0, 0, 0.15], [s * 0.05, -0.17, 0.0, 0.142], [s * 0.115, -0.4, -0.028, 0.105], [s * 0.155, -0.54, -0.038, 0.1]], skin, { k: 0.05, smooth: 3 });
      c.limb(ARM[i], [[s * 0.02, -0.12, 0.09, 0.06], [s * 0.07, -0.26, 0.085, 0.078], [s * 0.13, -0.45, 0.03, 0.035]], pale, { k: 0.045, smooth: 3 });
      c.limb(ARM[i], [[s * 0.03, -0.18, -0.09, 0.055], [s * 0.09, -0.34, -0.115, 0.066], [s * 0.15, -0.5, -0.085, 0.04]], skin, { k: 0.045, smooth: 3 });
      c.mass(FORE[i], [s * 0.004, 0.004, -0.03], [0.088, 0.09, 0.09], skin, { k: 0.04 });
      c.limb(FORE[i], [[0, 0, 0, 0.095], [s * 0.014, -0.14, 0.035, 0.112], [s * 0.016, -0.34, 0.095, 0.082], [s * 0.02, -0.52, 0.145, 0.064]], skin, { k: 0.045, smooth: 3 });
      c.limb(FORE[i], [[s * 0.055, -0.04, 0.03, 0.045], [s * 0.066, -0.17, 0.07, 0.052], [s * 0.045, -0.36, 0.12, 0.03]], pale, { k: 0.04, smooth: 3 });
      if (i) {
        // Braço do martelo: o antebraço abriu de tanto esforço.
        c.mass(FORE[i], [0.03, -0.24, 0.15], [0.042, 0.13, 0.05], blood, { k: 0.018, cut: true, turn: [-0.28, 0, 0] });
        for (let n = 0; n < 4; n++) c.limb(FORE[i], [[-0.012 + n * 0.024, -0.11, 0.105, 0.012], [-0.006 + n * 0.022, -0.24, 0.128 - 0.004 * n, 0.0145], [0.004 + n * 0.014, -0.37, 0.165, 0.0095]], n % 2 ? raw : meat, { k: 0.006, smooth: 3 });
      } else {
        // Correia de maca que cortou até o osso.
        c.limb(FORE[i], Array.from({ length: 11 }, (_, n): Bead => [0.0 + Math.cos((n / 10) * 6.283) * 0.084, -0.43, 0.118 + Math.sin((n / 10) * 6.283) * 0.08, 0.013]), blood, { k: 0.014, cut: true });
      }
      c.stain(ARM[i], [s * 0.1, -0.22, 0.09], 0.14, livid, 0.7);
      c.stain(ARM[i], [s * 0.14, -0.45, -0.08], 0.12, rot, 0.6);
      c.stain(FORE[i], [s * 0.02, -0.1, 0.1], 0.1, i ? dry : livid, 0.75);
      c.stain(FORE[i], [0, -0.47, 0.13], 0.13, clot, 0.92);
    });
  }

  const straps: { at: V3; side: V3 }[][] = [];
  function trunk(c: Clay) {
    // ── Massa do tronco: ossos largos por baixo de gordura morta ──────────
    c.mass(CHEST, [0, 0.33, -0.08], [0.47, 0.38, 0.3], skin, { k: 0.1 });
    c.limb(CHEST, [[-0.58, 0.58, -0.05, 0.15], [-0.33, 0.73, -0.12, 0.18], [0.0, 0.78, -0.17, 0.19], [0.33, 0.72, -0.11, 0.175], [0.58, 0.58, -0.05, 0.15]], skin, { k: 0.1, smooth: 3 });
    // Corcunda torta: a coluna cedeu com o peso da cabeça.
    c.mass(CHEST, [-0.05, 0.83, -0.24], [0.32, 0.2, 0.2], skin, { k: 0.1 });
    c.mass(CHEST, [0, 0.6, 0.06], [0.3, 0.17, 0.2], skin, { k: 0.1 });
    c.mass(LOIN, [0, -0.1, -0.07], [0.45, 0.32, 0.3], skin, { k: 0.12 });
    c.mass(BODY, [0, -0.4, -0.06], [0.39, 0.2, 0.27], skin, { k: 0.1 });
    c.mass(PAUNCH, BELLY_AT, BELLY, pale, { k: 0.08 });
    c.mass(PAUNCH, [0, -0.44, 0.2], [0.44, 0.19, 0.33], skin, { k: 0.045 });
    for (const s of sides) {
      // Peito murcho e caído, dobras das costelas e banha dos flancos.
      c.mass(CHEST, [s * 0.25, 0.34, 0.12], [0.25, 0.2, 0.13], skin, { k: 0.09, turn: [0.2, 0, s * 0.2] });
      c.limb(CHEST, [[s * 0.07, 0.24, 0.25, 0.035], [s * 0.2, 0.185, 0.255, 0.058], [s * 0.34, 0.2, 0.19, 0.06], [s * 0.45, 0.27, 0.07, 0.04]], skin, { k: 0.04, smooth: 3 });
      c.limb(LOIN, [[s * 0.2, 0.02, 0.28, 0.06], [s * 0.42, 0.03, 0.1, 0.1], [s * 0.4, 0.06, -0.16, 0.085], [s * 0.14, 0.05, -0.31, 0.05]], skin, { k: 0.04, smooth: 3 });
      c.limb(LOIN, [[s * 0.4, -0.16, 0.18, 0.09], [s * 0.45, -0.14, -0.02, 0.115], [s * 0.36, -0.13, -0.2, 0.085], [s * 0.12, -0.14, -0.3, 0.045]], skin, { k: 0.035, smooth: 3 });
      c.limb(BODY, [[s * 0.36, -0.33, 0.12, 0.08], [s * 0.4, -0.31, -0.06, 0.1], [s * 0.22, -0.34, -0.25, 0.09]], skin, { k: 0.04, smooth: 3 });
      // Clavículas e ombros.
      c.limb(CHEST, [[s * 0.07, 0.49, 0.235, 0.022], [s * 0.26, 0.57, 0.175, 0.022], [s * 0.5, 0.63, 0.03, 0.045]], pale, { k: 0.07, smooth: 3 });
      c.mass(CHEST, [s * 0.585, 0.53, -0.04], [0.17, 0.18, 0.185], skin, { k: 0.08 });
      c.limb(CHEST, [[s * 0.3, 0.5, -0.32, 0.07], [s * 0.36, 0.28, -0.32, 0.075], [s * 0.2, 0.1, -0.32, 0.06]], skin, { k: 0.07, smooth: 3 });
    }
    for (let i = 0; i < 9; i++) {
      const y = 0.8 - i * 0.1;
      c.mass(y > 0.05 ? CHEST : LOIN, [0.012 * Math.sin(i * 1.7) - 0.03 * Math.max(0, y), y, -0.352 - 0.045 * Math.max(0, y - 0.5)], [0.03, 0.04, 0.05], skin, { k: 0.075 });
    }
    reach(c);
    // ── Pescoço: não tem; a cabeça sai do meio dos ombros em dobras ───────
    c.limb(NECK, [[0, 0.6, 0.04, 0.2], [0, 0.65, 0.17, 0.165], [0, 0.68, 0.28, 0.12], [0, 0.69, 0.35, 0.095]], skin, { k: 0.06, smooth: 3 });
    for (let i = 0; i < 3; i++)
      c.limb(NECK, [-1, -0.6, 0, 0.6, 1].map((u): Bead => [u * (0.18 - i * 0.024), 0.49 + i * 0.036 + 0.07 * u * u, 0.27 + i * 0.028 - 0.16 * u * u, 0.032 - i * 0.003]), i % 2 ? pale : skin, { k: 0.018, smooth: 3 });
    // ── O corte: abre do esterno para baixo ───────────────────────────────
    c.mass(PAUNCH, [0, -0.13, 0.5], [0.115, 0.35, 0.36], pit, { k: 0.02, cut: true });
    c.mass(PAUNCH, [0.02, -0.26, 0.55], [0.135, 0.22, 0.3], pit, { k: 0.02, cut: true });
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        p = tear(a, 0.012),
        q = tear(b, 0.012),
        m = tear(a, -0.012),
        deep = tear(a, -0.02),
        fold = 0.011 + 0.005 * Math.sin(i * 1.3) + 0.004 * Math.sin(i * 2.9);
      // Pele virada para fora, sebo em grumos e, por dentro, o músculo.
      c.limb(PAUNCH, [[p[0], p[1], p[2] + 0.002, fold], [q[0], q[1], q[2] + 0.002, fold]], i % 7 === 2 ? livid : pale, { k: 0.02 });
      c.mass(PAUNCH, [m[0], m[1], m[2] - 0.017], [0.017 + 0.006 * Math.sin(i * 2.1), 0.017, 0.017 + 0.005 * Math.cos(i * 1.7)], fat, { k: 0.007 });
      c.mass(PAUNCH, [deep[0], deep[1], deep[2] - 0.052], [0.023, 0.025, 0.027], i % 3 ? raw : meat, { k: 0.018 });
    }
    // Rasgos que correm a partir das pontas.
    for (const [a, l, w] of [[0.42, 0.13, 0.011], [2.5, 0.16, 0.012], [3.7, 0.12, 0.01], [5.2, 0.1, 0.009]] as const) {
      const from = tear(a, 0.0),
        to = tear(a + 0.1, l);
      c.limb(PAUNCH, [[from[0], from[1], from[2] + 0.004, w * 1.7], [(from[0] + to[0]) / 2 + 0.008, (from[1] + to[1]) / 2, front((from[0] + to[0]) / 2, (from[1] + to[1]) / 2) + 0.006, w], [to[0], to[1], to[2] + 0.008, 0.003]], raw, { k: 0.012, cut: true, smooth: 2 });
    }
    // Costelas de baixo, partidas e abertas.
    for (const s of sides)
      for (let i = 0; i < 3; i++) {
        const y = 0.2 - i * 0.055,
          w = 0.12 + i * 0.012;
        c.limb(CHEST, [[s * (w + 0.05), y + 0.03, 0.16, 0.017], [s * w, y + 0.012, 0.225, 0.016], [s * (w - 0.045), y - 0.006, 0.268 + 0.012 * i, 0.013], [s * (w - 0.075 + 0.01 * i), y - 0.012, 0.285 + 0.02 * i, 0.007]], bone, { k: 0.01, smooth: 3 });
      }
    // ── Autópsia: o corte em Y, com pontos grossos que ainda seguram ──────
    const thread = { n: 9, wide: 0.021, r: 0.0036, gap: 0.16 };
    for (const s of sides) {
      const line: V3[] = [[s * 0.46, 0.55, 0.14], [s * 0.32, 0.47, 0.22], [s * 0.17, 0.38, 0.27], [s * 0.05, 0.28, 0.28]],
        skinAt = line.map((p) => c.touch(CHEST, add(p, [0, 0.05, 0.2]), add(p, [0, -0.05, -0.2])));
      c.limb(CHEST, skinAt.map((p): Bead => [p[0], p[1], p[2] + 0.002, 0.0085]), blood, { k: 0.012, cut: true, smooth: 3 });
      seam(c, CHEST, line, [0, 0.25, 1], wool, thread);
    }
    // ── Livores, podridão e sangue ────────────────────────────────────────
    c.stain(PAUNCH, [0.3, -0.42, 0.34], 0.24, livid, 0.85);
    c.stain(PAUNCH, [-0.34, -0.36, 0.3], 0.2, livid, 0.8);
    c.stain(PAUNCH, [0.36, -0.08, 0.4], 0.17, rot, 0.75);
    c.stain(PAUNCH, [-0.33, -0.02, 0.42], 0.13, rot, 0.6);
    c.stain(LOIN, [0.44, -0.1, 0.0], 0.18, livid, 0.7);
    c.stain(LOIN, [-0.42, 0.0, 0.1], 0.13, rot, 0.6);
    c.stain(CHEST, [-0.44, 0.44, 0.08], 0.15, livid, 0.65);
    c.stain(CHEST, [0.2, 0.62, -0.28], 0.2, livid, 0.7);
    c.stain(CHEST, [-0.25, 0.3, -0.34], 0.2, rot, 0.6);
    for (const [x, y, r] of [[-0.1, -0.5, 0.17], [0.12, -0.52, 0.16], [0.0, 0.2, 0.09], [0.16, -0.24, 0.1], [-0.17, -0.2, 0.09]] as const) c.stain(PAUNCH, [x, y, front(x, y) + 0.01], r, clot, 0.92);
    c.stain(NECK, [0.02, 0.56, 0.36], 0.14, clot, 0.9);
    c.stain(CHEST, [0.03, 0.42, 0.26], 0.19, dry, 0.92);
    c.stain(CHEST, [0.0, 0.24, 0.3], 0.17, clot, 0.85);
    c.stain(CHEST, [0.12, 0.33, 0.27], 0.09, clot, 0.8);
    c.stain(LOIN, [0, -0.2, -0.38], 0.3, livid, 0.7);
    c.stain(CHEST, [0.42, 0.7, -0.16], 0.18, rot, 0.6);
    c.stain(CHEST, [-0.24, 0.93, -0.12], 0.16, dry, 0.85);
    // Correias do antigo colete da segurança: só sobraram as costas e os ombros.
    for (const path of [
      [[-0.36, 0.86, 0.03], [-0.38, 0.72, 0.13], [-0.41, 0.52, 0.18], [-0.45, 0.32, 0.17], [-0.48, 0.14, 0.05]],
      [[-0.36, 0.86, 0.03], [-0.34, 0.88, -0.14], [-0.24, 0.72, -0.38], [0.0, 0.44, -0.4], [0.28, 0.14, -0.36], [0.44, 0.02, -0.2]],
      [[0.36, 0.84, 0.05], [0.34, 0.86, -0.14], [0.24, 0.7, -0.38], [0.0, 0.44, -0.4], [-0.28, 0.14, -0.36], [-0.44, 0.02, -0.2]],
    ] as V3[][]) {
      const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
      straps.push(line.getPoints(28).map((p, n) => {
        const d = new T.Vector3(p.x * 0.6, Math.max(0, p.y - 0.5) * 1.2, p.z + 0.08).normalize().multiplyScalar(0.24);
        const hit = c.touch(CHEST, [p.x + d.x, p.y + d.y, p.z + d.z], [p.x - d.x, p.y - d.y, p.z - d.z]);
        const side = d.clone().cross(line.getTangent(n / 28)).setLength(0.02);
        return { at: hit, side: side.toArray() };
      }));
    }
    // Junta justa: de braço erguido, o flanco não pode ir atrás dele.
    c.bake(0.0148, 0.0012, 14, 0.026);
  }

  function entrails(c: Clay) {
    // ── Dentro dele: o que não cabe mais empurra para fora ────────────────
    const rnd = dice(0x51f1);
    c.mass(PAUNCH, [-0.055, 0.06, 0.36], [0.085, 0.075, 0.1], liver, { k: 0.02, turn: [0, 0, 0.4] });
    c.mass(PAUNCH, [0.075, 0.045, 0.38], [0.06, 0.055, 0.08], meat, { k: 0.02 });
    // Voltas soltas, cada uma para um lado, umas por cima das outras.
    for (let i = 0; i < 15; i++) {
      const u = i / 14,
        cy = 0.03 - 0.37 * u + 0.03 * (rnd() - 0.5),
        cx = (rnd() - 0.5) * 0.15 * (0.6 + u),
        spin = rnd() * Math.PI,
        long = 0.075 + 0.045 * rnd(),
        r = 0.021 + 0.015 * rnd(),
        deep = -0.062 + 0.05 * rnd() + (i % 3 === 0 ? 0.02 : 0);
      coil(c, PAUNCH, [-1.2, -0.75, -0.2, 0.35, 0.85, 1.2].map((v, j): V3 => {
        const bow = 0.034 * Math.sin(v * 2.6 + i),
          x = cx + Math.cos(spin) * v * long - Math.sin(spin) * bow,
          y = cy + Math.sin(spin) * v * long * 0.75 + Math.cos(spin) * bow;
        return [x, y, front(cx, cy) + deep - 0.065 * v * v + 0.012 * Math.sin(j * 2 + i)];
      }), r, [gut, bile, gut, raw, gut][i % 5], 0.005);
    }
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - 0.5) * 0.12,
        y = -0.02 - 0.28 * rnd();
      for (let n = 0; n < 5; n++) c.mass(PAUNCH, [x + (rnd() - 0.5) * 0.04, y + (rnd() - 0.5) * 0.04, front(x, y) - 0.05 + 0.014 * rnd()], [0.008 + 0.007 * rnd(), 0.008 + 0.005 * rnd(), 0.01], i % 3 ? fat : liver, { k: 0.01 });
    }
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.03, 0.1, -0.1], [s * 0.016, 0.04, -0.01], [s * 0.034, -0.05, 0.03], [-s * 0.022, -fall * 0.55, 0.04], [0.006, -fall, 0.03]], r, i % 3 === 2 ? bile : gut, 0.005);
      if (i % 2) {
        // Alça inteira.
        coil(c, b, [[0, 0, 0], [s * 0.034, -0.08, 0.0], [s * 0.012, -0.17, 0.01], [-s * 0.034, -0.13, 0.03], [-s * 0.03, 0.02, 0.03]], r * 0.92, gut, 0.005);
        c.limb(b, [[-s * 0.03, -0.01, 0.024, 0.006], [-s * 0.004, -0.05, 0.016, 0.004], [s * 0.028, -0.05, 0.006, 0.006]], fat, { k: 0.016 });
      } else {
        // Ponta rasgada, escorrendo.
        coil(c, b, [[0, 0, 0], [-s * 0.018, -0.07, 0.012], [s * 0.014, -0.15, 0.004], [0, -0.21, 0.01]], r * 0.86, bile, 0.005);
        c.mass(b, [0, -0.218, 0.01], [r * 0.62, 0.02, r * 0.62], pit, { k: 0.006, cut: true });
        c.limb(b, [[r * 0.6, -0.2, 0.012, 0.008], [r * 0.7, -0.27, 0.014, 0.0035], [r * 0.6, -0.33, 0.012, 0.002]], blood, { k: 0.01 });
      }
      c.stain(b, [0, -0.17, 0.01], 0.09, blood, 0.85);
      c.stain(a, [0, -fall * 0.4, 0.04], 0.07, i % 2 ? livid : blood, 0.7);
    });
    c.stain(PAUNCH, [0.03, -0.3, front(0, -0.3)], 0.1, clot, 0.8);
    c.stain(PAUNCH, [-0.05, -0.08, front(0, -0.08)], 0.06, livid, 0.7);
    c.bake(0.0098, 0.0007, 40, 0.02);
  }

  /** Um dente de gente: coroa de cantos gastos, mais larga embaixo. */
  function crown(at: V3, w: number, h: number, d: number, yaw: number, lean: number) {
    const geo = new T.BoxGeometry(1, 1, 1, 3, 3, 3),
      p = geo.attributes.position,
      v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const round = 0.5 / Math.max(1e-4, Math.pow(Math.abs(v.x) ** 4 + Math.abs(v.y) ** 4 + Math.abs(v.z) ** 4, 0.25)),
        edge = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * 2;
      v.multiplyScalar(1 + (round * 1.0 - 1) * edge * 0.8);
      const root = 1 - 0.2 * (0.5 + v.y);
      p.setXYZ(i, v.x * w * root, v.y * h, v.z * d * (1.15 - 0.3 * (0.5 - v.y)));
    }
    geo.rotateZ(lean).rotateY(yaw).translate(at[0], at[1], at[2]);
    geo.computeVertexNormals();
    return geo;
  }

  function skull(c: Clay) {
    // ── Crânio: a pele secou em cima do osso ──────────────────────────────
    c.mass(HEAD, [0, 0.08, -0.034], [0.101, 0.106, 0.134], skin, { k: 0.05 });
    c.mass(HEAD, [0, 0.058, 0.044], [0.09, 0.076, 0.078], skin, { k: 0.045 });
    c.mass(HEAD, [0, -0.034, 0.046], [0.062, 0.068, 0.07], skin, { k: 0.034 });
    c.mass(HEAD, [0, -0.03, -0.07], [0.094, 0.08, 0.09], skin, { k: 0.05 });
    for (const s of sides) {
      // Sobrancelha pesada, caída para o meio, e a maçã do rosto saltada no osso.
      c.limb(HEAD, [[s * 0.012, 0.024, 0.119, 0.015], [s * 0.046, 0.036, 0.112, 0.0185], [s * 0.084, 0.03, 0.074, 0.019], [s * 0.096, 0.004, 0.038, 0.014]], skin, { k: 0.026, smooth: 3 });
      c.limb(HEAD, [[s * 0.03, -0.036, 0.106, 0.013], [s * 0.064, -0.032, 0.088, 0.0185], [s * 0.09, -0.018, 0.044, 0.016], [s * 0.098, -0.002, -0.01, 0.014]], pale, { k: 0.026, smooth: 3 });
      c.mass(HEAD, [s * 0.122, 0.054, 0.036], [0.028, 0.036, 0.046], skin, { k: 0.036, cut: true });
      // Bochecha: do lado inteiro, pele murcha; do outro, só o músculo.
      c.mass(HEAD, [s * 0.066, -0.066, 0.02], [0.03, 0.054, 0.046], s > 0 ? meat : skin, { k: 0.026 });
      c.mass(HEAD, [s * 0.1, -0.06, 0.05], [0.022, 0.03, 0.044], livid, { k: 0.034, cut: true });
      // Órbita funda.
      c.mass(HEAD, [s * 0.044, 0.0, 0.14], [0.029, 0.0205, 0.05], livid, { k: 0.018, cut: true, turn: [0, s * 0.25, -s * 0.24] });
      for (let i = 0; i < 2; i++) c.limb(HEAD, [[s * 0.006, 0.07 + i * 0.026, 0.126 - i * 0.006, 0.0018], [s * 0.04, 0.08 + i * 0.022, 0.112 - i * 0.004, 0.002], [s * 0.068, 0.074 + i * 0.02, 0.086 - i * 0.002, 0.0012]], livid, { k: 0.008, cut: true, smooth: 2 });
      c.limb(HEAD, [[s * 0.004, 0.052, 0.13, 0.0024], [s * 0.009, 0.02, 0.137, 0.0032]], livid, { k: 0.008, cut: true });
    }
    // Nariz: cortado fora. Sobraram a ponta do osso e o buraco em forma de pera.
    c.limb(HEAD, [[0, 0.026, 0.12, 0.012], [0.001, 0.006, 0.127, 0.0105], [0.001, -0.004, 0.13, 0.0075]], skin, { k: 0.016, smooth: 3 });
    for (const s of sides) {
      c.limb(HEAD, [[s * 0.004, -0.01, 0.134, 0.0064], [s * 0.0092, -0.034, 0.128, 0.0098]], raw, { k: 0.006, cut: true });
      c.limb(HEAD, [[s * 0.0044, -0.014, 0.125, 0.0052], [s * 0.0088, -0.034, 0.119, 0.0078]], pit, { k: 0.004, cut: true });
      // O que restou da cartilagem.
      c.limb(HEAD, [[s * 0.0125, -0.014, 0.119, 0.0036], [s * 0.0195, -0.031, 0.117, 0.0042], [s * 0.017, -0.045, 0.118, 0.0034]], raw, { k: 0.01, smooth: 2 });
    }
    c.limb(HEAD, [[0, -0.01, 0.124, 0.0018], [0.0008, -0.042, 0.123, 0.0022]], bone, { k: 0.003 });
    // ── Sem lábios: a arcada inteira, gengiva e raiz à mostra ─────────────
    c.mass(HEAD, [0, -0.112, 0.07], [0.054, 0.034, 0.09], pit, { k: 0.007, cut: true });
    // Do lado da carne viva o rasgo sobe até a dobradiça.
    c.mass(HEAD, [0.066, -0.094, 0.06], [0.03, 0.03, 0.056], pit, { k: 0.008, cut: true });
    c.mass(HEAD, [-0.058, -0.104, 0.07], [0.024, 0.024, 0.04], pit, { k: 0.008, cut: true });
    const arch = (a: number, r: number, y: number, back: number): V3 => [Math.sin(a) * 0.0505, y, back + Math.cos(a) * 0.059 + r];
    for (let i = -7; i < 7; i++) {
      const p = arch(i * 0.193, 0, -0.077, 0.06),
        q = arch((i + 1) * 0.193, 0, -0.077, 0.06);
      c.limb(HEAD, [[p[0], p[1], p[2] - 0.006, 0.0088], [q[0], q[1], q[2] - 0.006, 0.0088]], gum, { k: 0.008 });
      // Raiz de cada dente marcando a gengiva.
      const g = arch((i + 0.5) * 0.193, 0.002, -0.076, 0.06);
      c.limb(HEAD, [[g[0], g[1] + 0.012, g[2] - 0.006, 0.0026], [g[0], g[1] - 0.006, g[2] - 0.001, 0.0046]], gum, { k: 0.004 });
    }
    for (let i = 0; i < 11; i++) {
      // A pele acaba em farrapos por cima da gengiva.
      const u = (i + 0.5) / 11,
        x = -0.054 + u * 0.112,
        z = 0.119 - 9.5 * x * x,
        y = -0.057 - 5 * Math.max(0, -x) ** 2,
        l = 0.006 + 0.012 * Math.abs(Math.sin(i * 2.4));
      c.limb(HEAD, [[x, y + 0.006, z - 0.002, 0.0056], [x + 0.003 * Math.sin(i * 3), y - l * 0.5, z + 0.002, 0.0034], [x + 0.004 * Math.sin(i * 3), y - l, z + 0.001, 0.0014]], i % 3 === 1 ? raw : skin, { k: 0.008 });
    }
    // Pálpebras murchas do olho morto; por baixo, a pele despencou.
    c.limb(HEAD, [[0.021, -0.001, 0.117, 0.0042], [0.044, 0.0085, 0.1225, 0.0056], [0.068, 0.004, 0.103, 0.0044]], livid, { k: 0.009, smooth: 3 });
    c.limb(HEAD, [[0.0215, -0.006, 0.116, 0.0036], [0.044, -0.0175, 0.117, 0.0048], [0.068, -0.005, 0.101, 0.0038]], livid, { k: 0.008, smooth: 3 });
    c.limb(HEAD, [[0.023, -0.0035, 0.1165, 0.0014], [0.044, -0.0128, 0.1205, 0.0016], [0.066, -0.003, 0.1045, 0.0014]], raw, { k: 0.0025, smooth: 3 });
    // Carne inchada onde a câmera foi enfiada.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2;
      c.mass(HEAD, [-0.044 + Math.sin(a) * 0.0215, 0.001 + Math.cos(a) * 0.0195, 0.117 - 0.012 * Math.max(0, -Math.sin(a))], [0.0078 + 0.0022 * Math.sin(i * 2.3), 0.0072, 0.0088 + 0.002 * Math.cos(i * 1.9)], i % 3 ? raw : livid, { k: 0.01 });
    }
    // Orelhas: só os tocos. Por um deles entra o fio.
    for (const s of sides) for (let i = 0; i < 5; i++) c.mass(HEAD, [s * (0.104 + 0.002 * Math.sin(i * 2)), 0.016 - i * 0.01, -0.012 + 0.006 * Math.sin(i * 2)], [0.0085, 0.0075, 0.0085], i % 2 ? raw : livid, { k: 0.007 });
    for (const s of sides) c.mass(HEAD, [s * 0.114, -0.004, -0.006], [0.01, 0.0075, 0.006], pit, { k: 0.004, cut: true });
    // Couro cabeludo aberto e grampeado.
    const cut: V3[] = [[-0.1, 0.105, 0.025], [-0.05, 0.128, 0.09], [0.02, 0.135, 0.1], [0.075, 0.135, 0.04]],
      cutAt = cut.map((p) => c.touch(HEAD, add(p, [p[0] * 0.6, 0.06, p[2] * 0.6]), [0, 0.04, 0]));
    c.limb(HEAD, cutAt.map((p): Bead => [p[0], p[1], p[2], 0.0052]), blood, { k: 0.006, cut: true, smooth: 3 });
    seam(c, HEAD, cut, [0, 0.55, 0.8], steel, { n: 13, wide: 0.0078, r: 0.0013, gap: 0.08 });
    // Cabelo ralo, colado de gordura.
    const rnd = dice(0x2b1d);
    for (let i = 0; i < 46; i++) {
      const a = -2.0 + (i / 45) * 4.0 + (rnd() - 0.5) * 0.3,
        away = Math.PI + a,
        path: V3[] = [];
      let bend = (rnd() - 0.5) * 0.5;
      for (let j = 0; j < 7; j++) {
        const down = 0.35 + j * (0.24 + 0.05 * rnd()),
          b = away + bend * j * 0.2,
          d = new T.Vector3(Math.sin(b) * Math.sin(down), Math.cos(down), Math.cos(b) * Math.sin(down) * 1.2);
        bend += (rnd() - 0.5) * 0.25;
        const hit = c.touch(HEAD, [d.x * 0.24, 0.05 + d.y * 0.24, -0.02 + d.z * 0.26], [0, 0.04, -0.02]);
        path.push(add(hit, [d.x * 0.001, d.y * 0.001, d.z * 0.001]));
        if (hit[1] < -0.02 - 0.05 * rnd()) break;
      }
      if (path.length > 2) c.solid(HEAD, tube(path, 0.0008 + 0.0007 * rnd(), 4, path.length * 3), wool);
    }
    c.stain(HEAD, [-0.05, -0.03, 0.13], 0.036, blood, 0.9);
    c.stain(HEAD, [-0.058, -0.052, 0.115], 0.024, blood, 0.95);
    c.stain(HEAD, [0.01, 0.12, 0.09], 0.045, dry, 0.8);
    c.stain(HEAD, [0.03, 0.075, 0.125], 0.02, dry, 0.75);
    c.stain(HEAD, [0.045, 0.0, 0.13], 0.034, livid, 0.85);
    c.stain(HEAD, [-0.045, 0.005, 0.13], 0.042, dry, 0.7);
    c.stain(HEAD, [0.0, -0.03, 0.14], 0.024, blood, 0.8);
    c.stain(HEAD, [0.08, -0.06, 0.06], 0.04, blood, 0.75);
    c.stain(HEAD, [-0.09, 0.06, 0.03], 0.05, livid, 0.55);
    c.stain(HEAD, [0.1, 0.08, -0.03], 0.06, rot, 0.6);
    c.bake(0.0049, 0.0004, 60, 0.014);

    // ── Mandíbula solta, papada e língua ──────────────────────────────────
    const j = (x: number, y: number, z: number, r: number): Bead => [x - HINGE[0], y - HINGE[1], z - HINGE[2], r],
      jv = (x: number, y: number, z: number): V3 => [x - HINGE[0], y - HINGE[1], z - HINGE[2]];
    for (const s of sides) {
      c.limb(JAW, [j(s * 0.091, -0.036, 0.004, 0.0115), j(s * 0.089, -0.092, 0.01, 0.0145), j(s * 0.071, -0.142, 0.054, 0.0145), j(s * 0.036, -0.16, 0.104, 0.0145), j(0, -0.163, 0.117, 0.0155)], s > 0 ? bone : skin, { k: 0.011, smooth: 3 });
      // Do lado sem pele, o músculo ainda agarra no osso.
      c.limb(JAW, [j(s * 0.084, -0.07, 0.012, 0.011), j(s * 0.08, -0.118, 0.036, 0.0125), j(s * 0.064, -0.15, 0.066, 0.009)], s > 0 ? meat : skin, { k: 0.012, smooth: 3 });
      c.mass(JAW, jv(s * 0.045, -0.172, 0.05), [0.038, 0.02, 0.046], s > 0 ? raw : livid, { k: 0.022 });
    }
    c.mass(JAW, jv(0, -0.178, 0.105), [0.026, 0.016, 0.018], livid, { k: 0.014 });
    for (let i = -7; i < 7; i++) {
      const p = arch(i * 0.193, 0, -0.142, 0.057),
        q = arch((i + 1) * 0.193, 0, -0.142, 0.057);
      c.limb(JAW, [j(p[0] * 0.95, p[1], p[2] - 0.005, 0.0088), j(q[0] * 0.95, q[1], q[2] - 0.005, 0.0088)], gum, { k: 0.007 });
      const g = arch((i + 0.5) * 0.193, 0.001, -0.143, 0.057);
      c.limb(JAW, [j(g[0] * 0.95, g[1] - 0.01, g[2] - 0.003, 0.0026), j(g[0] * 0.95, g[1] + 0.007, g[2], 0.0042)], gum, { k: 0.003 });
    }
    // Pele do queixo, rasgada na borda.
    c.limb(JAW, [j(-0.02, -0.156, 0.116, 0.0056), j(-0.022, -0.176, 0.122, 0.005), j(-0.018, -0.198, 0.118, 0.0022)], livid, { k: 0.008, smooth: 2 });
    c.mass(JAW, jv(0, -0.138, 0.05), [0.042, 0.011, 0.05], meat, { k: 0.014 });
    c.limb(JAW, [j(0, -0.13, 0.02, 0.0165), j(0.004, -0.122, 0.06, 0.017), j(0.009, -0.124, 0.09, 0.0135), j(0.012, -0.129, 0.103, 0.0085)], tongue, { k: 0.008, smooth: 3 });
    c.stain(JAW, jv(0, -0.16, 0.13), 0.046, blood, 0.9);
    c.stain(JAW, jv(-0.05, -0.17, 0.07), 0.05, livid, 0.7);
    c.stain(JAW, jv(0.07, -0.15, 0.05), 0.045, blood, 0.7);
    c.bake(0.0049, 0.0004, 60, 0.011);
    // ── Dentes de gente, gastos e manchados ───────────────────────────────
    for (const lower of [false, true])
      for (let i = -7; i < 7; i++) {
        const gone = lower ? i === 3 || i === -5 : i === -3 || i === 4;
        if (gone) continue;
        const a = (i + 0.5) * 0.193,
          far = Math.abs(i + 0.5),
          w = far < 1 ? 0.0122 : far < 5 ? 0.0112 : 0.0118,
          h = (far > 2 && far < 3 ? 0.031 : 0.0265) * (0.8 + 0.35 * rnd()),
          p = arch(a, 0.001, (lower ? -0.139 : -0.079) + (lower ? 0.5 : -0.5) * h, lower ? 0.057 : 0.06);
        const geo = crown([0, 0, 0], w, h, far > 4 ? 0.011 : 0.0074, 0, (rnd() - 0.5) * 0.14);
        if (lower) geo.rotateX(Math.PI);
        geo.rotateY(a * 0.92 + (rnd() - 0.5) * 0.2).translate(...((lower ? jv(p[0] * 0.95, p[1], p[2]) : p) as [number, number, number]));
        c.solid(lower ? JAW : HEAD, geo, rnd() < 0.36 ? brown : tooth);
      }
    // ── Olho morto: leitoso, meio coberto, parado um pouco para o lado ────
    c.solid(HEAD, knob([0.044, -0.004, 0.0985], 0.0186, 0.0184, 0.0184, 22), milk);
    c.solid(HEAD, knob([0.0452, -0.0042, 0.1149], 0.0072, 0.0072, 0.0028, 16), fog);
    c.solid(HEAD, knob([0.0454, -0.0042, 0.1174], 0.0036, 0.0036, 0.0008, 12), haze);
    // ── Olho novo: câmera de segurança parafusada na órbita ───────────────
    const lens = (geo: T.BufferGeometry) => geo.scale(0.6, 0.6, 0.62).rotateY(-0.16).rotateX(0.02).translate(-0.0445, 0.001, 0.113),
      axis = (z0: number, z1: number, r0: number, r1: number, n = 26) => lens(new T.CylinderGeometry(r1, r0, z1 - z0, n).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2));
    c.solid(HEAD, axis(-0.014, 0.012, 0.0265, 0.0262), iron);
    c.solid(HEAD, axis(0.011, 0.0165, 0.0305, 0.0295), rust);
    c.solid(HEAD, axis(0.0165, 0.032, 0.0222, 0.0212), iron);
    c.solid(HEAD, lens(new T.TorusGeometry(0.0205, 0.0026, 8, 28).translate(0, 0, 0.032)), iron);
    c.solid(HEAD, lens(new T.TorusGeometry(0.0225, 0.0011, 6, 26).translate(0, 0, 0.0245)), rust);
    c.solid(HEAD, lens(new T.SphereGeometry(0.0195, 20, 10, 0, Math.PI * 2, 0, 1.2).rotateX(Math.PI / 2).scale(1, 1, 0.55).translate(0, 0, 0.0225)), glass);
    c.solid(HEAD, lens(new T.TorusGeometry(0.0098, 0.0013, 6, 24).translate(0, 0, 0.0335)), halo);
    c.solid(HEAD, lens(knob([0, 0, 0.0332], 0.0056, 0.0056, 0.0022, 14)), spy);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      c.solid(HEAD, lens(rod([Math.sin(a) * 0.0262, Math.cos(a) * 0.0262, 0.014], [Math.sin(a) * 0.0262, Math.cos(a) * 0.0262, 0.0188], 0.0031, 0.0029, 6)), i % 3 ? steel : rust);
    }
    // O fio sai da câmera, some na têmpora e volta atrás da orelha.
    c.solid(HEAD, tube([[-0.062, 0.006, 0.112], [-0.084, 0.018, 0.092], [-0.104, 0.024, 0.052], [-0.108, 0.018, 0.012], [-0.108, 0.002, -0.012]], 0.0032, 7), wool);
    c.solid(HEAD, tube([[-0.104, -0.006, -0.01], [-0.12, -0.03, -0.03], [-0.108, -0.075, -0.06], [-0.075, -0.13, -0.08]], 0.0044, 7), wool);
    for (const [x, y, z] of [[-0.094, 0.022, 0.074], [-0.107, 0.022, 0.034]] as const) c.solid(HEAD, tube([[x + 0.004, y + 0.009, z], [x - 0.0045, y + 0.007, z], [x - 0.0045, y - 0.007, z], [x + 0.004, y - 0.009, z]], 0.0013, 5, 8), steel);
  }

  function limbs(c: Clay) {
    sides.forEach((s, i) => {
      // ── Pernas: calça encharcada, pés inchados ──────────────────────────
      c.limb(LEG[i], [[0, 0.03, 0, 0.19], [s * 0.012, -0.18, 0.05, 0.172], [s * 0.04, -0.42, 0.1, 0.128], [s * 0.05, -0.55, 0.12, 0.122]], cloth, { k: 0.06, smooth: 3 });
      c.limb(SHIN[i], [[0, 0, 0, 0.12], [0, -0.13, -0.045, 0.122], [0, -0.28, -0.07, 0.108], [0, -0.36, -0.08, 0.112]], cloth, { k: 0.04, smooth: 3 });
      // Dobras do pano: anéis tortos acima e abaixo do joelho.
      for (const [id, y, z, r, t] of [[LEG[i], -0.44, 0.105, 0.124, 0.12], [LEG[i], -0.36, 0.09, 0.136, -0.1], [SHIN[i], -0.06, -0.015, 0.122, -0.12], [SHIN[i], -0.19, -0.05, 0.116, 0.1], [SHIN[i], -0.33, -0.075, 0.112, -0.08]] as const) {
        const x = id === LEG[i] ? s * 0.042 : 0;
        c.limb(id, Array.from({ length: 13 }, (_, n): Bead => [x + Math.cos((n / 12) * 6.283) * r, y + Math.sin((n / 12) * 6.283 + 0.7) * t * 0.35, z + Math.sin((n / 12) * 6.283) * r, 0.013 + 0.007 * Math.sin(n * 2.1 + i)]), n5(id) ? soaked : cloth, { k: 0.022 });
      }
      // Joelho: a patela gorda rasgou o pano e aparece em carne viva.
      c.mass(SHIN[i], [0, 0.012, 0.082], [0.078, 0.086, 0.062], i ? pale : skin, { k: 0.03 });
      c.mass(SHIN[i], [s * 0.006, 0.006, 0.128], [0.045, 0.052, 0.026], i ? skin : raw, { k: 0.02 });
      c.limb(SHIN[i], [[-0.055, -0.062, 0.088, 0.018], [0, -0.078, 0.108, 0.02], [0.055, -0.062, 0.088, 0.018]], livid, { k: 0.02, smooth: 2 });
      c.stain(SHIN[i], [0, 0.0, 0.13], i ? 0.07 : 0.095, i ? livid : clot, 0.85);
      c.stain(LEG[i], [-s * 0.06, -0.12, 0.17], 0.24, soaked, 0.9);
      c.stain(SHIN[i], [0, -0.3, 0.0], 0.16, soaked, 0.8);
      c.limb(SHIN[i], [[0, -0.3, -0.07, 0.084], [0, -0.44, -0.085, 0.068], [0, -0.55, -0.1, 0.068]], skin, { k: 0.02, smooth: 3 });
      c.stain(SHIN[i], [0, -0.5, -0.06], 0.13, livid, 0.9);
      const id = PAW[i];
      c.limb(id, [[0, 0.03, 0, 0.068], [0, SOLE + 0.066, -0.045, 0.064]], skin, { k: 0.034 });
      c.limb(id, [[0, 0.0, 0.01, 0.066], [s * 0.004, SOLE + 0.07, 0.12, 0.058], [s * 0.014, SOLE + 0.046, 0.215, 0.05]], livid, { k: 0.036, smooth: 3 });
      c.limb(id, [[-s * 0.04, SOLE + 0.04, 0.1, 0.038], [-s * 0.045, SOLE + 0.036, 0.2, 0.036]], skin, { k: 0.03 });
      // Dedos num osso próprio: dobram quando ele empurra o chão.
      const o = add(f.place(id), [-f.place(TOE[i])[0], -f.place(TOE[i])[1], -f.place(TOE[i])[2]]),
        on = (x: number, y: number, z: number): V3 => [x + o[0], y + o[1], z + o[2]];
      for (let n = 0; n < 5; n++) {
        const x = s * (-0.062 + n * 0.033),
          l = 0.078 - n * 0.01,
          r = n ? 0.0215 : 0.029;
        c.limb(TOE[i], [[...on(x, SOLE + 0.036, 0.2 - n * 0.006), r], [...on(x * 1.08, SOLE + 0.034, 0.22 + l * 0.6), r * 0.94], [...on(x * 1.1, SOLE + r * 0.86, 0.22 + l), r * 0.82]], n % 2 ? livid : black, { k: 0.007, smooth: 2 });
        c.solid(TOE[i], knob(on(x * 1.1, SOLE + r * 1.55, 0.226 + l), r * 0.62, r * 0.18, r * 0.72, 8), nail);
      }
      c.stain(id, [0, SOLE + 0.03, 0.26], 0.13, clot, 0.8);
      c.stain(TOE[i], on(0, SOLE + 0.03, 0.26), 0.13, clot, 0.8);
    });
    c.bake(0.0142, 0.0011, 16, 0.036);
    hand(c, LEFT, f.from, claw, open, { skin: pale, dark: skin, nail, blood });
    hand(c, RIGHT, f.from, lock, shut, { skin: pale, dark: livid, nail, blood });
    c.mass(CLAW, [0, 0.01, 0.0], [0.062, 0.05, 0.058], skin, { k: 0.026 });
    c.stain(CLAW, [0, -0.17, 0.03], 0.13, black, 0.85);
    c.stain(CLAW, [0, -0.05, 0], 0.09, dry, 0.75);
    c.stain(CLAW, [0, 0.03, 0.03], 0.06, clot, 0.8);
    // Algema de contenção: ele arrancou a corrente, não a argola.
    const cuff = (geo: T.BufferGeometry) => geo.rotateX(-0.27).translate(-0.02, -0.522, 0.147);
    c.solid(FORE[0], cuff(new T.CylinderGeometry(0.0895, 0.0905, 0.062, 22, 1, true)), worn);
    for (const y of [-0.031, 0.031]) c.solid(FORE[0], cuff(new T.TorusGeometry(0.0895, 0.0075, 7, 26).rotateX(Math.PI / 2).translate(0, y, 0)), rust);
    c.solid(FORE[0], cuff(new T.BoxGeometry(0.03, 0.05, 0.03).translate(-0.098, 0, 0)), iron);
    c.solid(FORE[0], cuff(new T.TorusGeometry(0.018, 0.0052, 6, 16).translate(-0.124, -0.008, 0)), rust);
    // Faixa podre no punho do martelo, por cima da emenda do pulso.
    for (let n = 0; n < 7; n++) {
      const y = -0.6 + n * 0.024,
        z = 0.168 - n * 0.0068,
        r = 0.07 + n * 0.0016;
      c.limb(FORE[1], Array.from({ length: 13 }, (_, j): Bead => {
        const a = (j / 12) * Math.PI * 2;
        return [0.02 + Math.cos(a) * r, y + 0.013 * Math.sin(a + n * 1.4), z + Math.sin(a) * r, 0.0128 + 0.002 * Math.sin(j * 1.7 + n)];
      }), n % 3 === 1 ? soaked : cloth, { k: 0.007 });
    }
    c.stain(FORE[1], [0.05, -0.55, 0.2], 0.08, soaked, 0.9);
    // Toco do pulso, para o punho girar sem abrir fresta.
    c.mass(FIST, [0.045, 0, REACH + 0.012], [0.064, 0.06, 0.068], skin, { k: 0.026 });
    c.stain(FIST, [0.03, 0, REACH * 0.6], 0.09, clot, 0.85);
    c.bake(0.0076, 0.0006, 50, 0.016);
  }
  /** Metade das dobras fica escura de sangue. */
  const n5 = (id: number) => id % 2 === 0;

  function rags(c: Clay) {
    // ── Avental de couro de açougueiro, em tiras ──────────────────────────
    apron.forEach(({ a, front: ahead, id }, i) => {
      const l = (ahead ? 0.33 : 0.54) + 0.17 * Math.abs(Math.sin(i * 2.3)),
        x = Math.cos(a),
        z = -Math.sin(a),
        ox = Math.sin(a),
        oz = Math.cos(a),
        out = ahead ? 0.02 : 0.035;
      for (let n = -2; n <= 2; n++) {
        const w = n * 0.044,
          wave = 0.007 * Math.sin(n * 1.1 + i),
          end = l * (1 - 0.05 * Math.abs(n + (i % 3) - 1) - 0.08 * Math.abs(Math.sin(n * 2.7 + i * 1.9)));
        c.limb(id, [[x * w, 0.05, z * w, 0.024], [x * w * 1.12 + ox * (out + wave), -l * (0.3 + 0.07 * Math.sin(i * 2.6)), z * w * 1.12 + oz * (out + wave), 0.022], [x * w * 1.12 + ox * (out - wave), -l * (0.68 + 0.09 * Math.sin(i * 1.7 + 1)), z * w * 1.12 + oz * (out - wave), 0.02], [x * w + ox * out, -end, z * w + oz * out, 0.013]], leather, { k: 0.036 });
      }
      c.stain(id, [ox * out, -l * 0.95, oz * out], 0.2, soaked, 0.9);
      if (ahead) c.stain(id, [ox * out, -l * 0.35, oz * out], 0.24, soaked, 0.95);
    });
    // Cinta que segura o avental, cavando a banha.
    c.limb(BODY, Array.from({ length: 25 }, (_, i): Bead => [Math.sin((i / 24) * 6.283) * 0.4, -0.43 + 0.02 * Math.cos((i / 24) * 6.283), -0.03 + Math.cos((i / 24) * 6.283) * 0.31, 0.024]), leather, { k: 0.012 });
    c.bake(0.0148, 0.0014, 22, 0.034);
  }

  function irons(c: Clay) {
    for (const line of straps)
      for (const u of [-1, 0, 1]) c.limb(CHEST, line.map(({ at: p, side: q }): Bead => [p[0] + q[0] * u, p[1] + q[1] * u, p[2] + q[2] * u, 0.0125]), leather, { k: 0.014 });
    c.bake(0.0112, 0.001, 30, 0.03);
    c.solid(CHEST, new T.BoxGeometry(0.062, 0.05, 0.016, 2, 2, 1).rotateX(-0.18).rotateY(-0.3).translate(...add(straps[0][15].at, [0, 0, 0.012])), rust);
    c.solid(CHEST, new T.TorusGeometry(0.036, 0.007, 7, 20).translate(0.0, 0.44, straps[1][15].at[2] - 0.012), steel);
    // ── A serra que alguém cravou nele e ninguém tirou ────────────────────
    const teeth: [number, number][] = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2,
        b = ((i + 0.72) / 30) * Math.PI * 2,
        broken = i % 11 === 4;
      teeth.push([Math.cos(a) * 0.27, Math.sin(a) * 0.27], [Math.cos(b) * (broken ? 0.272 : 0.308), Math.sin(b) * (broken ? 0.272 : 0.308)]);
    }
    const blade = (geo: T.BufferGeometry) => geo.rotateY(0.62).rotateZ(0.3).translate(-0.27, 1.0, -0.18);
    c.solid(CHEST, blade(plate(teeth, 0.011, 0.002)), worn);
    c.solid(CHEST, blade(new T.CylinderGeometry(0.052, 0.052, 0.022, 20).rotateX(Math.PI / 2)), iron);
    c.solid(CHEST, blade(new T.CylinderGeometry(0.021, 0.021, 0.034, 6).rotateX(Math.PI / 2)), rust);
    // Carne que fechou em volta da lâmina.
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 4,
        p = new T.Vector3(u * 0.21, -0.155 - 0.035 * (1 - u * u), 0).applyEuler(new T.Euler(0, 0.62, 0)).applyAxisAngle(new T.Vector3(0, 0, 1), 0.3);
      for (const d of [-1, 1]) c.mass(CHEST, [-0.27 + p.x + d * 0.02, 1.0 + p.y, -0.18 + p.z + d * 0.022], [0.032, 0.026 + 0.008 * Math.sin(i * 2), 0.028], i % 3 === 1 ? livid : raw, { k: 0.02 });
    }
    c.stain(CHEST, [-0.27, 0.83, -0.1], 0.1, clot, 0.7);
    c.bake(0.0102, 0.0008, 40, 0.03);
    // ── Ganchos de açougue ainda presos, com o resto da corrente ──────────
    hooks.forEach((ids, i) => {
      const [x, y, z] = f.place(ids[0]);
      c.fang(CHEST, [[x, y + 0.02, z + 0.008, 0.0088], [x + 0.004, y + 0.055, z + 0.012, 0.0092], [x + 0.008, y + 0.08, z - 0.018, 0.0088], [x + 0.006, y + 0.055, z - 0.052, 0.0076], [x, y + 0.02, z - 0.06, 0.004]], steel, 8);
      c.solid(CHEST, new T.TorusGeometry(0.017, 0.0055, 6, 16).translate(x, y + 0.008, z + 0.006), rust);
      for (let n = 0; n < 6; n++) c.mass(CHEST, [x + 0.014 * Math.sin(n * 1.05), y + 0.052 + 0.012 * Math.cos(n * 1.05), z - 0.052], [0.012, 0.011, 0.013], n % 2 ? raw : blood, { k: 0.01 });
      chain(c, ids, 0.088, 0.0165, steel, rust);
      if (i) c.solid(ids[ids.length - 1], new T.TorusGeometry(0.03, 0.0075, 7, 18).translate(0, -0.028, 0), rust);
    });
    c.bake(0.0072, 0.0006, 50, 0.02);
  }

  function hammer(c: Clay) {
    const o = GRIP,
      L = LENGTH,
      rnd = dice(0x77aa);
    // ── Marreta de demolição: cano de ferro e um bloco forjado ────────────
    c.solid(o, rod([0, 0.36, 0], [0, -L + 0.1, 0], 0.0265, 0.0265, 14), steel);
    c.solid(o, rod([0, 0.375, 0], [0, 0.345, 0], 0.034, 0.034, 14), rust);
    c.solid(o, rod([0, -L + 0.27, 0], [0, -L + 0.12, 0], 0.041, 0.046, 12), iron);
    for (const y of [0.24, 0.15]) c.solid(o, new T.TorusGeometry(0.041, 0.0055, 6, 18).rotateX(Math.PI / 2).translate(0, -L + y, 0), rust);
    // Cabo enrolado em lona velha.
    const wrap: V3[] = [];
    for (let i = 0; i <= 96; i++) wrap.push([Math.cos(i * 0.72) * 0.0275, 0.27 - i * 0.0062, Math.sin(i * 0.72) * 0.0275]);
    c.solid(o, tube(wrap, 0.0108, 6, 300), cloth);
    // Cabeça: oito faces, quinas mastigadas e bocas achatadas de tanto bater.
    const half = 0.25,
      ring: readonly (readonly [number, number])[] = [[-half, 0.88], [-half + 0.012, 1.1], [-half + 0.05, 1.05], [-half + 0.085, 0.86], [-0.08, 0.84], [0.08, 0.84], [half - 0.085, 0.86], [half - 0.05, 1.05], [half - 0.012, 1.1], [half, 0.88]],
      pos: number[] = [],
      index: number[] = [],
      around = 24;
    ring.forEach(([z, k]) => {
      for (let i = 0; i < around; i++) {
        const a = (i / around) * Math.PI * 2 + Math.PI / 8,
          flat = Math.cos(Math.PI / 8) / Math.cos(((a - Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8),
          r = 0.118 * k * Math.min(flat, 1.055) * (1 + (rnd() - 0.5) * (Math.abs(z) > 0.15 ? 0.05 : 0.012));
        pos.push(Math.cos(a) * r, -L + Math.sin(a) * r, z + (Math.abs(z) > 0.2 ? (rnd() - 0.5) * 0.008 : 0));
      }
    });
    for (let j = 0; j < ring.length - 1; j++)
      for (let i = 0; i < around; i++) {
        const a = j * around + i,
          b = j * around + ((i + 1) % around);
        index.push(a, b, b + around, a, b + around, a + around);
      }
    for (const [j, flip] of [[0, true], [ring.length - 1, false]] as const) {
      const mid = pos.length / 3;
      pos.push(0, -L, ring[j][0] + (flip ? -0.006 : 0.006));
      for (let i = 0; i < around; i++) {
        const a = j * around + i,
          b = j * around + ((i + 1) % around);
        index.push(mid, ...(flip ? [b, a] : [a, b]));
      }
    }
    let block = new T.BufferGeometry();
    block.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    block.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    block.setIndex(index);
    // Quinas vivas: cada face com a própria normal.
    block = block.toNonIndexed();
    block.computeVertexNormals();
    block.setIndex(Array.from({ length: block.attributes.position.count }, (_, i) => i));
    c.solid(o, block, steel);
    // Vergalhões soldados por cima: improvisado para abrir porta e gente.
    for (const [x, z] of [[-0.05, -0.17], [0.055, -0.13], [0.0, -0.205]] as const) c.fang(o, [[x, -L - 0.09, z, 0.0105], [x * 1.1, -L - 0.135, z - 0.004, 0.0095], [x * 1.2, -L - 0.172, z - 0.012, 0.002]], rust, 7);
    // O que ficou grudado: couro cabeludo, carne e cabelo.
    c.mass(o, [0.01, -L + 0.02, half + 0.002], [0.085, 0.07, 0.013], blood, { k: 0.02 });
    c.mass(o, [-0.04, -L - 0.04, half + 0.006], [0.045, 0.035, 0.014], meat, { k: 0.02 });
    c.mass(o, [0.035, -L + 0.05, half + 0.008], [0.036, 0.028, 0.01], skin, { k: 0.016 });
    c.limb(o, [[0.06, -L - 0.03, half - 0.01, 0.018], [0.09, -L - 0.07, half - 0.05, 0.015], [0.1, -L - 0.1, half - 0.07, 0.008]], raw, { k: 0.02 });
    c.mass(o, [0.0, -L - 0.1, 0.1], [0.07, 0.016, 0.1], blood, { k: 0.02 });
    c.bake(0.0072, 0.0007, 60, 0.02);
    for (let i = 0; i < 16; i++) {
      const x = 0.02 + rnd() * 0.05,
        y = -L + 0.03 + rnd() * 0.05;
      c.solid(o, tube([[x, y, half + 0.012], [x + (rnd() - 0.5) * 0.03, y - 0.05, half + 0.02 + rnd() * 0.012], [x + (rnd() - 0.5) * 0.06, y - 0.1 - rnd() * 0.05, half + 0.006], [x + (rnd() - 0.5) * 0.08, y - 0.16 - rnd() * 0.05, half + 0.012]], 0.0011, 4, 12), wool);
    }
    // ── Arame farpado: a mão e o cabo viraram uma peça só ─────────────────
    const wire: V3[] = [];
    for (let i = 0; i <= 90; i++) {
      const a = i * 0.36,
        u = i / 90,
        near = Math.exp(-(((u - 0.5) / 0.24) ** 4)),
        r = 0.034 + 0.05 * near + 0.004 * Math.sin(i * 1.7);
      wire.push([Math.cos(a) * r + 0.008 * near, 0.17 - 0.34 * u, Math.sin(a) * r * 0.95 + 0.012 * near]);
    }
    const curve = new T.CatmullRomCurve3(wire.map((p) => new T.Vector3(...p)));
    c.solid(o, tube(wire, 0.0026, 5, 260), rust);
    for (let i = 0; i < 24; i++) {
      const p = curve.getPointAt((i + 0.5) / 24),
        d = new T.Vector3(p.x, 0, p.z).normalize(),
        t = curve.getTangentAt((i + 0.5) / 24);
      for (const k of [-1, 1]) {
        const q = d.clone().multiplyScalar(0.7).addScaledVector(t, 0.5 * k).add(new T.Vector3(0, k * 0.6, 0)).normalize().multiplyScalar(0.0155);
        c.solid(o, rod([p.x - q.x * 0.4, p.y - q.y * 0.4, p.z - q.z * 0.4], [p.x + q.x, p.y + q.y, p.z + q.z], 0.0019, 0.0004, 5), rust);
      }
    }
  }

  const chest = f.bones[CHEST],
    paunch = f.bones[PAUNCH],
    neck = f.bones[NECK],
    claws = f.bones[CLAW],
    fore = f.bones[FORE[1]],
    paunchAt = paunch.position.clone();
  const wrist = new T.Vector3(...add(WRIST[1], [-f.place(FORE[1])[0], -f.place(FORE[1])[1], -f.place(FORE[1])[2]]));
  let sag = 0,
    speed = 0,
    before = 0,
    daze = 0,
    grope = 0;

  // ── Marcha: um cadáver de duzentos quilos que não sente dor. Arrasta a perna
  // de um lado, joga o peso de uma para a outra e o tronco chega atrasado ─────
  const gait = new Gait({ side: 0.285, ankle: -SOLE, ball: 0.19, heel: 0.1, lame: 1, limp: 0.6 }),
    legs = sides.map((s, i) => ({
      joints: [f.bones[LEG[i]], f.bones[SHIN[i]]],
      tip: f.bones[PAW[i]].position.clone(),
      bend: new T.Vector3(s * 0.2, 0.1, 1),
    })),
    loin = f.bones[LOIN],
    headAt = rig.head.position.clone(),
    crane = headAt.clone().sub(chest.position),
    ankle = new T.Vector3(),
    knee = new T.Vector3(),
    /** Inclinação de cada coxa: negativa é para a frente. */
    legLean = [0, 0],
    held = new T.Quaternion(),
    rootQ = new T.Quaternion(),
    tilt = new T.Euler(0, 0, 0, "YXZ");
  function walk(b: Beat) {
    const g = gait.sway(),
      { going, run } = gait,
      { body, arms, elbows } = rig,
      soft = b.calm ? 0.55 : 1,
      still = (1 - going) * soft,
      /** Na morte, agachado sobre ela, quem manda é o roteiro. */
      free = b.kill?.pose.planted ? 1 - b.kill.pose.face.w : 1,
      // Golpe: joga o peito para trás e desce com o corpo inteiro.
      { lift, blow, loose } = b.hew ?? idle,
      wind = T.MathUtils.smootherstep(lift, 0, 1) * (1 - T.MathUtils.smoothstep(blow, 0, 0.55)),
      // Quanto mais baixo o alvo, mais ele se dobra.
      snap =
        T.MathUtils.smoothstep(blow, 0.1, 1) *
        (1 - T.MathUtils.smootherstep(loose, 0, 0.8)) *
        (1 - 0.5 * T.MathUtils.smoothstep(b.hew?.mark.y ?? 0, 0.3, 1.5)),
      // Parado, o peso passa de uma perna para a outra, devagar.
      lean = Math.sin(b.t * 0.62 + 0.5 * Math.sin(b.t * 0.23)) * still * free,
      // Enche o peito inteiro, ombros junto, e solta de uma vez.
      heave = (Math.sin(b.air) + 0.25 * Math.sin(b.air * 2)) * still * free;
    daze += ((b.stunned && !b.kill ? 1 : 0) - daze) * (1 - Math.exp(-b.dt * 6));
    grope += (b.hunt * T.MathUtils.smoothstep(b.near, 0.25, 0.75) - grope) * (1 - Math.exp(-b.dt * 5));
    const shake = daze * soft * (0.5 * Math.sin(b.t * 31) + 0.5 * Math.sin(b.t * 47)),
      hang = 1 - daze;
    body.position.set(
      0.085 * g.over * (1 - 0.5 * run) + 0.1 * lean + 0.012 * shake,
      g.y * soft - 0.03 * Math.abs(lean) + 0.008 * heave - 0.045 * b.hunt + 0.02 * wind - 0.2 * snap - 0.44 * daze + 0.02 * shock,
      0.06 * b.hunt - 0.1 * wind + 0.16 * snap - 0.1 * daze,
    );
    body.rotation.set(
      0.05 + 0.055 * going + 0.1 * run + 0.05 * b.hunt + 0.025 * g.dip * soft - 0.13 * wind + 0.26 * snap + 0.24 * daze - 0.5 * gait.jolt,
      (0.17 + 0.05 * run) * g.hip * soft + b.turn * 0.12 - 0.16 * wind + 0.12 * snap,
      // O quadril cai do lado da perna que está no ar.
      0.05 * g.over * soft - 0.07 * lean - b.turn * 0.1,
    );
    // Tronco: torce ao contrário do quadril, tomba para a perna de apoio e
    // despenca um pouco a cada pisada. O martelo puxa o ombro dele para baixo.
    chest.rotation.set(
      (0.03 + 0.05 * going + 0.1 * run + 0.07 * b.hunt - 0.05 * g.dip * soft - 1.5 * gait.jolt + 0.3 * daze - 0.035 * heave) * free - 0.36 * wind + 0.46 * snap - 0.09 * shock,
      ((0.3 + 0.1 * run) * g.shoulder * soft - 0.1 * g.hip + b.turn * 0.18 + 0.08 * Math.sin(b.t * 0.41) * still) * free - 0.26 * wind + 0.2 * snap,
      (-0.17 * (1 - 0.35 * run) * g.over * soft - 0.05 + 0.13 * lean - b.turn * 0.08 + 0.02 * shake) * free - 0.06 * wind,
    );
    loin.rotation.set(chest.rotation.x * 0.3, chest.rotation.y * 0.3, chest.rotation.z * 0.35);
    // A cabeça vai na ponta do tronco, embora não seja filha dele.
    rig.head.position.copy(crane).applyEuler(chest.rotation).add(chest.position);
    rig.head.rotation.x += (2.1 * gait.jolt + 0.05 * g.dip) * soft * free + 0.55 * daze;
    rig.head.rotation.z += (0.09 * g.over * soft + 0.04 * shake) * free + 0.2 * daze;
    // Braço livre: pêndulo pesado, com o cotovelo chegando depois; de perto ele
    // se estica para agarrar.
    const swing = Math.cos(Math.PI * 2 * (gait.phase - 0.05)) * going * soft,
      late = Math.cos(Math.PI * 2 * (gait.phase - 0.17)) * going * soft,
      claw = grope * (0.86 + 0.14 * Math.sin(b.t * 3.1)) * hang;
    arms[0].rotation.set(
      T.MathUtils.lerp(0.06 + (0.42 + 0.2 * run) * swing - 0.1 * run - 0.1 * lean, -1.12 + 0.16 * swing, claw) + 0.1 * daze,
      T.MathUtils.lerp(0.1 * run, 0.24, claw),
      T.MathUtils.lerp(-0.1 - 0.1 * going - 0.12 * run - 0.05 * g.over + 0.7 * gait.jolt, -0.2, claw),
    );
    elbows[0].rotation.set(T.MathUtils.lerp(-0.16 - 0.16 * going - 0.42 * run + (0.2 + 0.16 * run) * late, -0.42 + 0.14 * Math.sin(b.t * 2.3), claw), 0, 0);
    // Braço do martelo: esticado para trás pelo peso. No golpe quem manda é hew().
    arms[1].rotation.set(
      0.16 + 0.06 * going - 0.06 * run - 0.13 * swing * (1 - run * 0.5) + 0.15 * daze,
      -0.1 * going,
      0.1 + 0.06 * going,
    );
    elbows[1].rotation.set(-0.26 - 0.04 * going - 0.08 * b.hunt + 0.08 * late, 0, 0);
    // O tranco volta pelo cabo quando a marreta bate.
    if (blow > 0.97 && struck <= 0.97) shock = 1;
    struck = blow;
    shock *= Math.exp(-b.dt * 11);
  }
  // ── Golpe de duas mãos ─────────────────────────────────────────────────
  // A marreta sai de trás dele, sobe pelas costas e passa por cima da cabeça; as
  // mãos vão na frente e a cabeça de ferro chega depois, como num machado.
  const idle = { lift: 0, blow: 0, loose: 0 },
    /** Alcance confortável dos ombros às mãos no fim do golpe. */
    ARMS = 1,
    /** Do ombro ao meio da mão que segura a marreta, e ao pulso da mão livre. */
    wielder: Limb = { joints: [f.bones[ARM[1]], fore], tip: wrist.clone().addScaledVector(wrist.clone().normalize(), REACH), bend: new T.Vector3() },
    helper: Limb = { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: claws.position.clone(), bend: new T.Vector3() },
    heft: Heft = { aim: new T.Vector3(), via: new T.Vector3(), k: 0, turn: 0 },
    [hang, high, over, hit, hold, goal, top, sky, down, along, across] = Array.from({ length: 11 }, () => new T.Vector3()),
    /** Eixos da mão livre em repouso: indicador, costas dos dedos e palma. */
    flat = new T.Matrix4().makeBasis(new T.Vector3(0, 0.15, 1).normalize(), new T.Vector3(0, 1, -0.15).normalize(), new T.Vector3(1, 0, 0)).transpose(),
    grasp = new T.Matrix4(),
    grip = new T.Quaternion(),
    free = [new T.Quaternion(), new T.Quaternion()],
    /** Ponto e direção no espaço do peito, levados para o mundo. */
    spot = (out: T.Vector3, x: number, y: number, z: number) => chest.localToWorld(out.set(x, y, z)),
    way = (out: T.Vector3, x: number, y: number, z: number) => out.set(x, y, z).transformDirection(chest.matrixWorld),
    /** Curva de três pontos. */
    glide = (out: T.Vector3, a: T.Vector3, via: T.Vector3, z: T.Vector3, k: number) =>
      out.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(via, 2 * k * (1 - k)).addScaledVector(z, k * k);
  let shock = 0,
    struck = 0;
  function hew(b: Beat) {
    const h = b.hew;
    if (!h) return;
    const { smoothstep, smootherstep } = T.MathUtils,
      up = smootherstep(h.lift, 0, 1),
      back = 1 - smootherstep(h.loose, 0, 1);
    b.root.updateMatrixWorld(true);
    // De onde a mão sairia se ele só estivesse arrastando.
    fore.localToWorld(hang.copy(wielder.tip));
    spot(high, 0.12, 1, 0.18);
    way(top, 0.3, -0.28, -0.91);
    // O golpe acaba de braço esticado: se o alvo está perto, as mãos descem e o
    // cabo aponta para ele, em vez de recuarem para dentro do peito.
    spot(hit, 0.72 - 0.6 * h.both, 0.3, 0.12);
    along.copy(h.mark).sub(hit);
    const far = along.length();
    along.divideScalar(far);
    const fwd = Math.max(0.1, far > LENGTH + ARMS ? far - LENGTH : (ARMS ** 2 - LENGTH ** 2 + far ** 2) / (2 * far));
    across.set(0, -1, 0).addScaledVector(along, along.y).normalize();
    hit.addScaledVector(along, fwd).addScaledVector(across, Math.sqrt(Math.max(0, ARMS ** 2 - fwd ** 2)));
    down.copy(h.mark).sub(hit).normalize();
    hit.copy(h.mark).addScaledVector(down, -LENGTH);
    let reach = 0;
    if (h.loose > 0) {
      // Arranca do piso e puxa de volta, varrendo o chão pelo lado.
      glide(goal, hang, spot(over, 0.85, -0.1, 0.75), hit, back);
      heft.aim.copy(down);
      way(heft.via, 0.93, -0.35, 0.1);
      heft.k = back;
      heft.turn = 1 - smoothstep(h.loose, 0.4, 0.65);
      reach = -0.1;
    } else if (h.blow > 0) {
      glide(goal, high, spot(over, 0.16, 0.86, 1), hit, 1 - (1 - h.blow) ** 1.35);
      sky.set(Math.cos(b.root.rotation.y) * 0.5, 1, -Math.sin(b.root.rotation.y) * 0.5).normalize();
      arc(heft.aim, top, sky, down, h.blow ** 1.2);
      heft.via.copy(heft.aim);
      heft.k = heft.turn = 1;
      reach = h.blow;
    } else {
      glide(goal, hang, spot(over, 1, 0.5, 0.5), high, up);
      heft.aim.copy(top);
      way(heft.via, 0.75, -0.35, -0.55);
      heft.k = up;
      heft.turn = b.kill ? 1 : smoothstep(h.lift, 0.45, 0.72);
    }
    wielder.bend.set(1, 0.3 - 0.35 * reach, 0.4 * (1 - reach) - 0.15);
    plant(wielder, goal, 1);
    return heft;
  }
  /** A mão livre fecha na ponta do cabo, atrás da outra. */
  function clasp(b: Beat) {
    const both = b.hew?.both ?? 0;
    if (both <= 0) return;
    const pole = f.bones[GRIP],
      [upper, lower] = helper.joints;
    pole.updateWorldMatrix(true, false);
    pole.localToWorld(hold.set(0, 0.255, 0));
    along.set(0, -1, 0).transformDirection(pole.matrixWorld);
    helper.bend.set(-1, 0.3 - 0.35 * b.hew!.blow, 0.4 * (1 - b.hew!.blow) - 0.15);
    helper.joints.forEach((j, i) => free[i].copy(j.quaternion));
    upper.updateWorldMatrix(true, true);
    for (let i = 0; i < 3; i++) {
      // Dedos de lado para o cabo, na direção em que o antebraço chega.
      down.copy(hold).sub(sky.setFromMatrixPosition((i ? lower : upper).matrixWorld));
      down.addScaledVector(along, -down.dot(along)).normalize();
      across.crossVectors(along, down);
      plant(helper, goal.copy(hold).addScaledVector(down, -0.925 * REACH).addScaledVector(across, -0.046), 1);
    }
    grasp.makeBasis(along, down.negate(), across).multiply(flat);
    grip.setFromRotationMatrix(grasp);
    lower.getWorldQuaternion(held).invert();
    claws.quaternion.slerp(held.multiply(grip), both);
    // Vai e volta do cabo aos poucos.
    helper.joints.forEach((j, i) => j.quaternion.slerpQuaternions(free[i], held.copy(j.quaternion), both));
    const { lerp } = T.MathUtils;
    f.bones[LEFT.knuckle].rotation.z = lerp(f.bones[LEFT.knuckle].rotation.z, 0.95, both);
    f.bones[LEFT.tip].rotation.z = lerp(f.bones[LEFT.tip].rotation.z, 1.2, both);
    f.bones[LEFT.thumb].rotation.z = lerp(f.bones[LEFT.thumb].rotation.z, 0.7, both);
  }
  /** Pernas: cada pé vai para onde a marcha o cravou, e o joelho dobra o que falta. */
  function tread(b: Beat) {
    const { root } = b,
      squat = b.kill?.pose.planted ? b.kill.pose.face.w : 0;
    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(rootQ);
    sides.forEach((s, i) => {
      const foot = gait.feet[i],
        leg = legs[i],
        paw = f.bones[PAW[i]],
        // Atordoado, cai com um joelho no chão.
        kneel = i === 0 ? daze : 0;
      for (const j of leg.joints) j.quaternion.identity();
      ankle.set(
        T.MathUtils.lerp(foot.x, s * 0.4, squat) + s * 0.12 * (daze - kneel),
        foot.y + 0.145 * kneel - 1.52,
        T.MathUtils.lerp(foot.z, 0.1, squat) - 0.62 * kneel + 0.24 * (daze - kneel),
      );
      // Quanto mais a perna encolhe, mais o joelho abre para fora: a coxa passa ao
      // lado da barriga, e não por dentro dela.
      const hip = f.place(LEG[i]),
        long = Math.hypot(ankle.x - hip[0] - rig.body.position.x, ankle.y - hip[1] - rig.body.position.y, ankle.z - hip[2] - rig.body.position.z),
        fold = T.MathUtils.smoothstep(1.02 - long, 0, 0.36) * T.MathUtils.smoothstep(ankle.z + 0.25, 0, 0.35);
      leg.bend.set(s * (0.18 + 1.25 * fold + 1.5 * squat), 0.1, 1);
      plant(leg, root.localToWorld(ankle), 1);
      knee.copy(leg.joints[1].position).applyQuaternion(leg.joints[0].quaternion);
      legLean[i] = Math.atan2(-knee.z, -knee.y);
      paw.parent!.getWorldQuaternion(held).invert();
      paw.quaternion.copy(held.multiply(rootQ)).multiply(held.setFromEuler(tilt.set(foot.pitch + 0.95 * kneel, foot.yaw + s * 0.3 * squat, 0)));
      f.bones[TOE[i]].rotation.x = foot.toe - 0.8 * kneel;
    });
  }
  /** O que está pendurado e não cabe mais até o piso deita nele, para a frente. */
  function lie(bone: T.Object3D, long: number, floor: number, yaw: number) {
    bone.updateWorldMatrix(true, false);
    const y = knee.setFromMatrixPosition(bone.matrixWorld).y;
    if (y - floor > long) return;
    ankle.set(0, -long, 0).applyMatrix4(bone.matrixWorld).sub(knee);
    const lean = Math.atan2(ankle.x * Math.sin(yaw) + ankle.z * Math.cos(yaw), -ankle.y),
      need = Math.acos(T.MathUtils.clamp((y - floor) / long, -0.1, 1));
    if (need > lean) bone.rotation.x -= (need - lean) * T.MathUtils.smoothstep(need, 0, 0.3);
  }
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.22);
    const free = b.kill ? 0 : 1,
      still = b.calm ? 0.35 : 1;
    // O pescoço não sustenta a cabeça: ela tomba e volta aos trancos.
    if (free) rig.head.rotation.z += 0.1 + 0.05 * Math.sin(b.t * 0.53) * still;
    neck.rotation.set(rig.head.rotation.x * 0.3 * free, rig.head.rotation.y * 0.4 * free, rig.head.rotation.z * 0.3 * free);
    // Respira fundo e falha no meio, como quem está se afogando.
    const air = Math.sin(b.air) + 0.22 * Math.sin(b.air * 6.3) * Math.max(0, Math.cos(b.air));
    chest.scale.set(1 + 0.014 * air, 1 + 0.008 * air, 1 + 0.026 * air);
    // A barriga chega atrasada em cada passo: uma mola pesada.
    const push = rig.body.position.y;
    const h = Math.min(b.dt, 0.034);
    speed += (-160 * sag - 7.5 * speed) * h - (push - before) * 7;
    before = push;
    sag = T.MathUtils.clamp(sag + speed * h, -0.045, 0.03);
    const squat = b.kill?.pose.planted ? b.kill.pose.face.w : 0;
    paunch.position.set(paunchAt.x, paunchAt.y + sag + 0.05 * squat, paunchAt.z);
    // Ela também joga de lado, sempre um tempo depois do quadril.
    const slosh = Math.PI * 2 * (gait.phase - 0.16);
    paunch.position.x += 0.022 * Math.sin(slosh) * gait.going;
    paunch.rotation.set(-sag * 1.4, 0.1 * Math.cos(slosh) * gait.going, -0.06 * Math.sin(slosh) * gait.going);
    // As coxas empurram as tiras do avental que estão na frente delas.
    for (const { a, id } of apron) {
      const i = Math.sin(a) > 0 ? 1 : 0,
        side = Math.min(1, Math.abs(Math.sin(a)) * 2.4),
        thigh = legLean[i] * side,
        ahead = Math.cos(a);
      if (ahead > 0.05) f.bones[id].rotation.x = Math.min(f.bones[id].rotation.x, thigh * 0.92);
      else if (ahead < -0.05) f.bones[id].rotation.x = Math.max(f.bones[id].rotation.x, thigh * 0.85);
      f.bones[id].rotation.z += Math.sin(a) * 0.3 * Math.max(0, -thigh);
    }
    paunch.scale.setScalar(1 + 0.012 * air - 0.02 * b.snap);
    // De joelhos as tripas chegam ao piso.
    if (!b.kill)
      for (const { a, b: end, fall, r } of ropes) {
        lie(f.bones[a], fall, b.floor + r, b.root.rotation.y);
        lie(f.bones[end], 0.24, b.floor + r, b.root.rotation.y);
      }
    const k = T.MathUtils.clamp(0.28 + 0.07 * Math.sin(b.t * 1.2) * still - 0.42 * b.hunt - 0.3 * b.wind + 0.75 * b.snap - (b.kill ? 0.35 : 0), -0.3, 1.1);
    f.bones[LEFT.knuckle].rotation.z = 0.75 * k;
    f.bones[LEFT.tip].rotation.z = 0.95 * k;
    f.bones[LEFT.thumb].rotation.z = 0.4 * k;
    claws.rotation.set(0.12 - 0.3 * b.hunt + 0.05 * Math.sin(b.t * 1.4) * still, 0, 0);
  }
  const from0 = f.place(FORE[0]),
    grabs = claw(0, -0.15, 0.04);
  return {
    carve,
    bones: f.bones,
    // Com a cabeça baixa o queixo fica por cima da barriga: a baba pousa nela.
    spit: { ...wet.spit, lap: { body: rig.body, at: new T.Vector3(...BELLY_AT), size: new T.Vector3(BELLY[0] + 0.03, BELLY[1] + 0.05, BELLY[2] + 0.03) } },
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: new T.Vector3(grabs[0] - from0[0], grabs[1] - from0[1], grabs[2] - from0[2]), bend: new T.Vector3(-1, -0.35, -0.3) },
      right: { joints: [f.bones[ARM[1]], fore], tip: wrist.clone().addScaledVector(wrist.clone().normalize(), REACH), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(-0.045, 0.007, 0.16),
    weapon: { grip: f.bones[GRIP], fist: f.bones[FIST], forearm: fore, wrist, arm: wrist.clone().normalize(), reach: REACH, length: LENGTH, clear: CLEAR },
    rooted: true,
    gait,
    walk,
    hew,
    tread,
    flex,
    settle: clasp,
  };
}
