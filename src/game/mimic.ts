import * as T from "three";
import type { Maul } from "./maul";
import { onStage, type Stage } from "./mauler";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import {
  Frame,
  SOLE,
  add,
  cast,
  coil,
  dice,
  drool,
  droop,
  fingerAt,
  hand,
  knob,
  palm,
  patch,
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

// Mímico: um corpo costurado com a pele dos outros. Usa o rosto da Kai como
// máscara, grampeado sobre uma goela em pé, cheia de dentes. O gravador de rolo
// enterrado no peito guarda as vozes que ele repete pela corneta do ombro. Na mão
// direita, a tesoura de tosquia; na esquerda, um bisturi amarrado em cada dedo.

const pale: Tone = { color: 0x5d5750 },
  face: Tone = { color: 0x7d7168 },
  tan: Tone = { color: 0x3b2c22 },
  sallow: Tone = { color: 0x565036 },
  ash: Tone = { color: 0x35323a },
  bruise: Tone = { color: 0x261d26 },
  meat: Tone = { color: 0x360d09 },
  raw: Tone = { color: 0x48130d },
  gut: Tone = { color: 0x45190f },
  blood: Tone = { color: 0x1f0302 },
  bone: Tone = { color: 0x74674d },
  tooth: Tone = { color: 0x8a7850 },
  nail: Tone = { color: 0x17120e },
  pit: Tone = { color: 0x060202 },
  lips: Tone = { color: 0x3d1518 },
  hair: Tone = { color: 0x050405, channel: -4, finish: [0, 0.6] },
  slime: Tone = { color: 0x4d4634, channel: -1, finish: [0.45, 0.07] },
  steel: Tone = { color: 0x6b675e, channel: -1, finish: [0.72, 0.38] },
  iron: Tone = { color: 0x2b2f31, channel: -1, finish: [0.5, 0.6] },
  rust: Tone = { color: 0x3f1e10, channel: -1, finish: [0.2, 0.86] },
  brass: Tone = { color: 0x5b4a22, channel: -1, finish: [0.6, 0.5] },
  thread: Tone = { color: 0x0f0b0a, channel: -4, finish: [0, 0.7] },
  leather: Tone = { color: 0x1a120c, channel: -4, finish: [0, 0.6] },
  rag: Tone = { color: 0x2a2a28, channel: -4, finish: [0, 0.95] },
  soaked: Tone = { color: 0x220504, channel: -4, finish: [0, 0.42] },
  ribbon: Tone = { color: 0x120d0a, channel: -1, finish: [0.3, 0.25] },
  green: Tone = { color: 0x6fd08a, channel: 1 },
  dial: Tone = { color: 0x4fae6c, channel: 3 };

export function mimic(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.62, 0.12];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.06, -0.06, true),
    LOIN = f.joint(BODY, 0, -0.18, -0.04, true),
    NECK = f.joint(CHEST, 0, 0.44, -0.05, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, H[0], H[1] - 0.03, H[2] + 0.02),
    MASK = f.joint(HEAD, ...H, H),
    LOCKS = ([[-0.085, 0.05, 0.03, 0.3], [-0.03, 0.05, -0.09, 1.9], [0.08, 0.05, -0.02, 3.1]] as const).map(([x, y, z, p]) => f.hang(MASK, add(H, [x, y, z]), [0.07, 0.05, 0.08], 1.5, p, 0.25, 0.05, H)),
    DECK = f.joint(CHEST, 0.015, 0.235, 0.075),
    REELS = [-1, 1].map((s) => f.joint(DECK, 0.015 + s * 0.041, 0.25, 0.104)),
    HORN = f.joint(CHEST, -0.2, 0.47, -0.11);
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [],
    HAND: number[] = [];
  for (const s of sides) {
    const leg = f.joint(BODY, s * 0.12, -0.28, -0.04),
      shin = f.joint(leg, s * 0.15, -0.88, 0.07),
      paw = f.joint(shin, s * 0.15, -1.485, -0.03),
      // Ombro esquerdo mais alto: o corpo foi montado torto.
      up = s < 0 ? 0.43 : 0.37,
      arm = f.joint(CHEST, s * 0.255, up, -0.06),
      fore = f.joint(arm, s * 0.35, up - 0.45, -0.1),
      wrist = f.joint(fore, s * 0.36, up - 0.86, 0.03);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    ARM.push(arm);
    FORE.push(fore);
    HAND.push(wrist);
    rig.legs.push(f.bones[leg]);
    rig.shins.push(f.bones[shin]);
    rig.paws.push(f.bones[paw]);
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  }
  const open: Grasp = { size: 1.45, bend: [0.22, 0.34, 0.26], long: 1.45, fan: 0.17, nail: 0.4, fat: 0.88, thumb: [0.5, 0.3] },
    held: Grasp = { size: 1.45, bend: [0.75, 1.2, 0.8], long: 1.15, fan: 0.02, nail: 0.8, fat: 0.95, thumb: [0.9, 0.5] };
  // Palmas para as coxas, polegares para a frente.
  const turn = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, 0.22, 1).normalize(), new T.Vector3(0, 1, -0.22).normalize(), new T.Vector3(-1, 0, 0)),
  );
  const place = sides.map((s, i) => {
    const o = f.place(HAND[i]),
      to = placer(o, turn);
    return s > 0
      ? to
      : (x: number, y: number, z: number): V3 => {
          const p = to(x, y, z);
          return [2 * o[0] - p[0], p[1], p[2]];
        };
  });
  const LEFT = palm(f, HAND[0], place[0], open),
    RIGHT = palm(f, HAND[1], place[1], held);
  // Eixo da tesoura: logo abaixo da ponta dos dedos.
  const PIVOT: V3 = [0.012, -0.3, 0.045],
    BLADES = [0, 1].map(() => f.joint(HAND[1], ...place[1](...PIVOT)));
  // Tripas forçando a costura da barriga e a fita que vaza do gravador.
  const ropes = ([[0.01, -0.13, 0.085, 0.24, 0.032], [-0.035, -0.2, 0.08, 0.3, 0.028]] as const).map(([x, y, z, fall, r], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.3 + i * 0.3, i * 2.1, 0.3, 0.1),
      b = f.hang(a, [x + 0.02 - i * 0.03, y - fall, z + 0.04], [0.18, 0.1, 0.15], 1.4 + i * 0.3, i * 2.1 - 0.9, 0.4, 0.16);
    return { a, b, fall, r };
  });
  const tapes = [-0.05, 0.03, 0.075].map((x, i) => f.hang(DECK, [x, 0.19, 0.105], [0.14, 0.2, 0.16], 1.9 + i * 0.35, i * 2.3, 0.4, 0.1));
  const faces = ([[-0.155, 0.02, 0.4], [0.06, 0.1, 2.2], [0.17, 0.0, 3.7]] as const).map(([x, z, p]) => f.hang(BODY, [x, -0.265, z], [0.1, 0.16, 0.08], 1.5, p, 0.4, 0.05));

  const lip = (x: number): V3 => add(H, [x, -0.083 - 0.6 * x * x, 0.135 - 3.4 * x * x]);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [-0.036, -0.012, 0.018, 0.04].map((x) => ({ from: add(H, [x, -0.04, 0.115 - 3 * x * x]), to: add(H, [x * 0.95, -0.075, 0.113 - 3 * x * x]) })),
    ([[-0.034, 0.26], [0.0, 0.4], [0.03, 0.3]] as const).map(([x, length]) => {
      const p = lip(x);
      return { at: add(p, [0, -0.036, 0.002]), run: [add(p, [0, 0.02, -0.018]), add(p, [0, 0.01, 0.002]), add(p, [0, -0.014, 0.007])], out: [0, 0, 1] as V3, length };
    }),
    { slime, blood },
    0.48,
  );

  function carve() {
    const c = new Clay(f.from);
    // ── Tronco costurado ──────────────────────────────────────────────────
    c.mass(CHEST, [0, 0.21, -0.07], [0.19, 0.27, 0.13], pale, { k: 0.07 });
    c.limb(CHEST, [[-0.24, 0.43, -0.06, 0.068], [-0.1, 0.46, -0.09, 0.075], [0.1, 0.42, -0.09, 0.075], [0.24, 0.37, -0.06, 0.068]], pale, { k: 0.055, smooth: 3 });
    c.limb(LOIN, [[0, 0.02, -0.06, 0.125], [0.02, -0.12, -0.05, 0.112], [0, -0.24, -0.05, 0.12]], pale, { k: 0.07, smooth: 3 });
    c.mass(BODY, [0, -0.29, -0.05], [0.155, 0.11, 0.115], rag, { k: 0.04 });
    for (const s of sides) {
      const up = s < 0 ? 0.43 : 0.37;
      c.mass(CHEST, [s * 0.25, up, -0.06], [0.072, 0.08, 0.08], s < 0 ? tan : pale, { k: 0.04 });
      c.limb(CHEST, [[s * 0.03, 0.43, 0.02, 0.016], [s * 0.13, up + 0.045, 0.02, 0.017], [s * 0.24, up + 0.04, -0.03, 0.026]], pale, { k: 0.03, smooth: 3 });
      for (let i = 0; i < 5; i++)
        c.limb(CHEST, [[s * 0.05, 0.3 - i * 0.055, 0.05 - i * 0.003, 0.009], [s * 0.13, 0.285 - i * 0.055, 0.025, 0.012], [s * 0.185, 0.3 - i * 0.055, -0.06, 0.012]], pale, { k: 0.028, smooth: 3 });
    }
    for (let i = 0; i < 10; i++) {
      const y = 0.46 - i * 0.07;
      c.limb(y > 0 ? CHEST : LOIN, [[0, y, -0.175, 0.026], [0.004 * ((i % 3) - 1), y - 0.024, -0.222 + 0.03 * Math.abs(y - 0.2), 0.012]], bone, { k: 0.024 });
    }
    // Barriga: um corte de cima a baixo que a linha mal segura.
    c.mass(LOIN, [0.0, -0.1, 0.075], [0.04, 0.15, 0.07], pit, { k: 0.022, cut: true });
    for (let i = 0; i < 8; i++) c.mass(LOIN, [0.012 * (i % 2 ? 1 : -1), -0.22 + i * 0.034, 0.048], [0.026, 0.024, 0.03], i % 3 ? gut : raw, { k: 0.014 });
    for (const s of sides) c.limb(LOIN, [[s * 0.02, 0.05, 0.066, 0.01], [s * 0.05, -0.08, 0.07, 0.014], [s * 0.03, -0.24, 0.066, 0.012]], raw, { k: 0.02, smooth: 3 });
    seam(c, LOIN, [[0, 0.04, 0.08], [0.003, -0.09, 0.085], [0, -0.235, 0.08]], [0, 0.05, 1], thread, { n: 7, wide: 0.066, r: 0.0042 });
    // Pele de outras pessoas por cima da dele.
    patch(c, CHEST, [-0.1, 0.36, 0.04], [-0.35, 0.3, 1], [0.1, 0.085, 0.05], tan, thread, { turn: 0.4 });
    patch(c, CHEST, [0.125, 0.12, 0.0], [0.8, 0, 1], [0.1, 0.12, 0.05], sallow, thread, { turn: -0.3 });
    patch(c, LOIN, [-0.115, -0.06, 0.0], [-0.9, 0, 1], [0.08, 0.115, 0.045], ash, thread, { turn: 0.2 });
    patch(c, CHEST, [-0.09, 0.26, -0.18], [-0.3, 0.1, -1], [0.115, 0.15, 0.05], sallow, thread, { turn: 0.5 });
    patch(c, CHEST, [0.1, 0.34, -0.18], [0.3, 0.25, -1], [0.11, 0.105, 0.05], tan, thread, { turn: -0.5 });
    patch(c, LOIN, [0.05, -0.06, -0.15], [0.2, 0, -1], [0.11, 0.12, 0.05], ash, thread, { turn: 0.1 });
    // Pescoço emendado no meio.
    c.limb(NECK, [[0, 0.42, -0.07, 0.075], [0.004, 0.52, 0.0, 0.055], [0, 0.6, 0.075, 0.058]], pale, { k: 0.045, smooth: 3 });
    for (const s of sides) c.limb(NECK, [[s * 0.03, 0.43, 0.03, 0.013], [s * 0.032, 0.52, 0.05, 0.01], [s * 0.045, 0.6, 0.11, 0.012]], s > 0 ? raw : pale, { k: 0.015, smooth: 3 });
    seam(c, NECK, [[-0.05, 0.5, 0.05], [0, 0.49, 0.07], [0.05, 0.5, 0.05]], [0, 0.1, 1], thread, { n: 7, wide: 0.014 });
    c.stain(NECK, [0, 0.49, 0.05], 0.05, blood, 0.95);
    c.stain(CHEST, [0.02, 0.2, 0.07], 0.12, blood, 0.95);
    c.stain(LOIN, [0, -0.12, 0.07], 0.1, blood, 0.8);
    c.stain(BODY, [0, -0.32, 0.06], 0.16, soaked, 0.95);
    c.stain(CHEST, [0.18, 0.28, -0.1], 0.1, bruise, 0.85);
    c.bake(0.0112, 0.0034, 22, 0.036);

    skull(c);
    mask(c);

    // ── Braços: cada pedaço de uma pessoa ─────────────────────────────────
    sides.forEach((s, i) => {
      const [top, low] = s < 0 ? [tan, pale] : [pale, sallow];
      c.limb(ARM[i], [[0, 0, 0, 0.06], [s * 0.035, -0.15, -0.012, 0.05], [s * 0.08, -0.33, -0.03, 0.037]], top, { k: 0.02, smooth: 3 });
      c.limb(ARM[i], [[s * 0.082, -0.33, -0.03, 0.039], [s * 0.095, -0.45, -0.04, 0.041]], low, { k: 0.006, smooth: 2 });
      seam(c, ARM[i], [[s * 0.045, -0.335, 0.01], [s * 0.082, -0.33, 0.015], [s * 0.12, -0.335, 0.0]], [0, 0, 1], thread, { n: 5, wide: 0.014, gap: 0.06 });
      c.stain(ARM[i], [s * 0.08, -0.34, 0.0], 0.055, blood, 0.85);
      c.mass(FORE[i], [0, 0, -0.014], [0.042, 0.046, 0.046], low, { k: 0.018 });
      c.limb(FORE[i], [[0, 0, 0, 0.04], [s * 0.004, -0.13, 0.034, 0.042], [s * 0.006, -0.28, 0.085, 0.03], [s * 0.01, -0.39, 0.12, 0.027]], low, { k: 0.02, smooth: 3 });
      for (const e of [-0.018, 0.018]) c.limb(FORE[i], [[e, -0.08, 0.05, 0.012], [e * 0.7, -0.26, 0.105, 0.0085], [e * 0.6, -0.39, 0.14, 0.008]], low, { k: 0.012, smooth: 2 });
      if (s < 0) {
        c.mass(FORE[i], [0.03, -0.2, 0.08], [0.022, 0.1, 0.03], blood, { k: 0.016, cut: true });
        c.limb(FORE[i], [[0.016, -0.1, 0.05, 0.012], [0.014, -0.2, 0.075, 0.01], [0.008, -0.31, 0.105, 0.012]], bone, { k: 0.008, smooth: 2 });
      }
      c.stain(FORE[i], [0, -0.36, 0.12], 0.075, blood, 0.9);
      c.stain(FORE[i], [0, -0.08, 0.04], 0.05, bruise, 0.8);
      // ── Pernas com o que sobrou da calça ────────────────────────────────
      c.limb(LEG[i], [[0, 0.02, 0, 0.09], [s * 0.012, -0.2, 0.04, 0.07], [s * 0.026, -0.44, 0.09, 0.05], [s * 0.03, -0.6, 0.11, 0.05]], i ? pale : sallow, { k: 0.035, smooth: 3 });
      const hem = s > 0 ? 0.52 : 0.33;
      for (let n = 0; n < 7; n++) {
        const a = (n / 7) * Math.PI * 2,
          x = Math.sin(a),
          z = Math.cos(a),
          l = hem * (0.86 + 0.2 * Math.abs(Math.sin(n * 2.7 + i)));
        c.limb(LEG[i], [[x * 0.06, 0.0, z * 0.06, 0.042], [s * 0.012 + x * 0.055, -l * 0.5, 0.045 + z * 0.055, 0.031], [s * 0.022 + x * 0.05, -l * 0.88, 0.085 + z * 0.052, 0.0165], [s * 0.026 + x * 0.052, -l, 0.095 + z * 0.054, 0.006]], n % 3 ? rag : soaked, { k: 0.018, smooth: 2 });
      }
      c.mass(SHIN[i], [0, 0, 0.02], [0.046, 0.052, 0.042], i ? pale : bone, { k: 0.02 });
      c.limb(SHIN[i], [[0, 0, 0, 0.044], [0, -0.17, -0.05, 0.048], [0, -0.4, -0.075, 0.029], [0, -0.59, -0.1, 0.031]], i ? tan : pale, { k: 0.025, smooth: 3 });
      c.limb(SHIN[i], [[0, -0.04, 0.032, 0.016], [0, -0.3, -0.028, 0.0145], [0, -0.55, -0.075, 0.015]], i ? tan : pale, { k: 0.016, smooth: 3 });
      seam(c, SHIN[i], [[-0.045, -0.1, 0.0], [0, -0.11, 0.02], [0.045, -0.1, 0.0]], [0, 0, 1], thread, { n: 5, wide: 0.015, gap: 0.07 });
      c.stain(SHIN[i], [0, -0.1, 0.02], 0.06, blood, 0.9);
      c.stain(SHIN[i], [0, -0.42, -0.05], 0.09, bruise, 0.85);
      const id = PAW[i];
      c.limb(id, [[0, 0.02, 0, 0.032], [0, SOLE + 0.048, -0.03, 0.035]], i ? tan : pale, { k: 0.024 });
      c.limb(id, [[0, -0.02, 0.01, 0.034], [s * 0.004, SOLE + 0.052, 0.09, 0.032], [s * 0.01, SOLE + 0.028, 0.17, 0.028]], i ? tan : pale, { k: 0.026, smooth: 3 });
      for (let n = 0; n < 5; n++) {
        const x = s * (-0.034 + n * 0.018),
          l = 0.07 - n * 0.008;
        c.limb(id, [[x, SOLE + 0.026, 0.165, 0.0155], [x * 1.2, SOLE + 0.03, 0.165 + l * 0.5, 0.0135], [x * 1.3, SOLE + 0.013, 0.165 + l, 0.0115]], i ? tan : pale, { k: 0.007, smooth: 2 });
        c.fang(id, [[x * 1.3, SOLE + 0.018, 0.158 + l, 0.0085], [x * 1.35, SOLE + 0.008, 0.185 + l, 0.0015]], nail, 6);
      }
      c.stain(id, [0, SOLE + 0.02, 0.2], 0.08, blood, 0.85);
    });
    c.bake(0.0104, 0.0026, 28, 0.026);

    hand(c, LEFT, f.from, place[0], open, { skin: pale, dark: ash, nail, blood });
    hand(c, RIGHT, f.from, place[1], held, { skin: sallow, dark: tan, nail, blood });
    c.bake(0.0062, 0.0013, 46, 0.013);

    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.015, 0.06, -0.05], [s * 0.028, 0.0, 0.025], [-s * 0.025, -fall * 0.45, 0.055], [0.02 - i * 0.03, -fall, 0.04]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.045, -0.08, 0.0], [0, -0.16, 0.01], [-s * 0.045, -0.1, 0.025], [-s * 0.045, 0.0, 0.02]], r * 0.92, gut);
      c.limb(b, [[0, -0.17, 0.01, 0.011], [0.004, -0.29, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.1, 0.01], 0.06, blood, 0.75);
    });
    // Rostos pendurados no cinto, um de cada pessoa.
    faces.forEach((id, i) => {
      const tone = [tan, face, sallow][i];
      c.mass(id, [0, -0.095, 0.0], [0.056, 0.078, 0.036], tone, { k: 0.012 });
      c.limb(id, [[0, -0.075, 0.034, 0.005], [0, -0.1, 0.041, 0.0085]], tone, { k: 0.012 });
      c.limb(id, [[-0.04, -0.045, 0.02, 0.008], [0, -0.055, 0.032, 0.007], [0.04, -0.045, 0.02, 0.008]], tone, { k: 0.012, smooth: 2 });
      // A pele estica até o prego de onde pende.
      c.limb(id, [[0.0, 0.0, 0, 0.007], [0.012, -0.03, 0, 0.018]], tone, { k: 0.016 });
      c.mass(id, [0, -0.095, -0.022], [0.049, 0.071, 0.04], blood, { k: 0.006, cut: true });
      for (const s of sides) c.mass(id, [s * 0.021, -0.072, 0.03], [0.0115, 0.0085, 0.03], pit, { k: 0.005, cut: true, turn: [0, 0, s * 0.35] });
      c.mass(id, [0.002, -0.135, 0.03], [0.0175, 0.0085 + 0.006 * i, 0.04], pit, { k: 0.005, cut: true });
      c.stain(id, [0, -0.16, 0.015], 0.035, blood, 0.95);
      c.stain(id, [0.03, -0.05, 0.02], 0.025, bruise, 0.9);
    });
    c.bake(0.0072, 0.0016, 40, 0.02);

    tools(c);
    wet.carve(c);
    return c.finish();
  }

  /** Debaixo do rosto roubado: músculo e uma goela em pé. */
  function skull(c: Clay) {
    c.mass(HEAD, [0, 0.075, -0.015], [0.096, 0.122, 0.112], raw, { k: 0.04 });
    c.mass(HEAD, [0, 0.01, 0.055], [0.076, 0.085, 0.062], meat, { k: 0.04 });
    for (const s of sides) {
      for (let i = 0; i < 6; i++) {
        const y = 0.12 - i * 0.03;
        c.limb(HEAD, [[s * 0.03, y + 0.012, 0.1 - 0.004 * i, 0.008], [s * 0.068, y, 0.072, 0.0105], [s * 0.096, y + 0.01, -0.005, 0.009]], i % 2 ? raw : meat, { k: 0.008, smooth: 3 });
      }
      c.limb(HEAD, [[s * 0.09, 0.02, 0.0, 0.018], [s * 0.084, -0.03, 0.02, 0.018]], meat, { k: 0.016 });
      c.limb(HEAD, [[s * 0.1, 0.035, -0.03, 0.01], [s * 0.112, 0.012, -0.04, 0.011], [s * 0.1, -0.016, -0.03, 0.008]], raw, { k: 0.01, smooth: 3 });
    }
    c.mass(HEAD, [0, 0.01, 0.105], [0.034, 0.1, 0.075], pit, { k: 0.014, cut: true });
    c.mass(HEAD, [0, -0.045, 0.075], [0.052, 0.05, 0.075], pit, { k: 0.014, cut: true });
    for (const s of sides) c.mass(HEAD, [s * 0.046, 0.052, 0.112], [0.0205, 0.0195, 0.03], pit, { k: 0.008, cut: true });
    c.stain(HEAD, [0, 0.16, 0.02], 0.08, blood, 0.8);
    c.stain(HEAD, [0.05, 0.1, -0.07], 0.07, bone, 0.8);
    c.bake(0.0058, 0.0016, 50, 0.014);
    // Mandíbula em carne viva, com o queixo da Kai grampeado por cima.
    for (const s of sides) {
      c.limb(JAW, [[s * 0.084, 0.012, -0.03, 0.016], [s * 0.078, -0.03, 0.0, 0.017], [s * 0.054, -0.055, 0.055, 0.0155], [0, -0.066, 0.09, 0.016]], meat, { k: 0.014, smooth: 3 });
      c.limb(JAW, [[s * 0.066, -0.034, 0.04, 0.013], [s * 0.044, -0.046, 0.082, 0.016], [0, -0.06, 0.1, 0.021]], face, { k: 0.01, smooth: 3 });
      c.limb(JAW, [[s * 0.05, -0.026, 0.066, 0.008], [s * 0.028, -0.03, 0.098, 0.0105], [0, -0.034, 0.108, 0.0115]], lips, { k: 0.008, smooth: 3 });
      seam(c, JAW, [[s * 0.03, -0.075, 0.075], [s * 0.055, -0.056, 0.055], [s * 0.074, -0.03, 0.03]], [s * 0.8, -0.2, 0.7], steel, { n: 4, wide: 0.013, r: 0.0022, gap: 0.05 });
    }
    c.mass(JAW, [0, -0.052, 0.04], [0.05, 0.014, 0.05], meat, { k: 0.016 });
    c.limb(JAW, [[0, -0.045, 0.0, 0.018], [0.003, -0.032, 0.05, 0.016], [0.01, -0.034, 0.088, 0.01]], gut, { k: 0.01, smooth: 3 });
    c.stain(JAW, [0.01, -0.055, 0.108], 0.03, blood, 0.9);
    c.bake(0.0056, 0.0012, 50, 0.011);
    // Duas voltas de dentes, todos apontando para o meio.
    const rnd = dice(0x51ed);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i <= 22; i++) {
        const a = -2.15 + (i / 22) * 4.3,
          x = Math.sin(a) * (0.046 - 0.014 * Math.max(0, Math.cos(a)) - row * 0.004),
          y = 0.005 + Math.cos(a) * 0.09,
          z = 0.108 - row * 0.026 - 0.3 * Math.abs(x),
          beside = y > 0.022 && y < 0.084,
          l = (0.021 + rnd() * 0.017) * (y < -0.02 ? 1.15 : beside ? 0.75 : 1 - 0.45 * Math.max(0, Math.cos(a)) ** 4);
        // Nada de dente na frente dos olhos: ali só as voltas de dentro.
        if (rnd() < 0.1 || (beside && !row)) continue;
        const dx = -Math.sin(a) * l,
          dy = -Math.cos(a) * l * 0.85;
        c.fang(HEAD, [[x - dx * 0.25, y - dy * 0.25, z - 0.004, 0.0054], [x + dx * 0.55, y + dy * 0.55, z + 0.004, 0.0046], [x + dx, y + dy, z - 0.002, 0.0009]], rnd() < 0.25 ? nail : tooth, 6);
      }
    for (let i = -6; i <= 6; i++) {
      if (rnd() < 0.1) continue;
      const u = i / 6,
        a = u * 1.3,
        x = Math.sin(a) * 0.05,
        z = 0.034 + Math.cos(a) * 0.055,
        l = 0.022 + rnd() * 0.014;
      c.fang(JAW, [[x, -0.038, z, 0.0054], [x * 0.98, -0.038 + l * 0.6, z + 0.002, 0.005], [x * 0.9, -0.038 + l, z - 0.003, 0.0012]], rnd() < 0.25 ? nail : tooth, 6);
    }
    for (const s of sides) {
      c.solid(HEAD, knob([s * 0.043, 0.051, 0.0885], 0.0195, 0.0195, 0.0195, 16), green);
      c.solid(HEAD, knob([s * 0.0425, 0.051, 0.1068], 0.005, 0.0072, 0.0024, 10), pit);
    }
  }

  /** O rosto da Kai, arrancado inteiro: pele fina, sem nada atrás dos olhos. */
  function mask(c: Clay) {
    c.mass(MASK, [0, 0.045, 0.03], [0.096, 0.132, 0.106], face, { k: 0.03 });
    for (const s of sides) {
      c.mass(MASK, [s * 0.044, 0.006, 0.096], [0.034, 0.03, 0.03], face, { k: 0.03 });
      c.limb(MASK, [[s * 0.02, 0.08, 0.124, 0.004], [s * 0.05, 0.086, 0.112, 0.0045], [s * 0.074, 0.074, 0.088, 0.004]], face, { k: 0.026, smooth: 3 });
      c.limb(MASK, [[0, -0.024, 0.138, 0.0085], [s * 0.02, -0.027, 0.132, 0.0085], [s * 0.044, -0.03, 0.112, 0.006]], lips, { k: 0.008, smooth: 3 });
      c.mass(MASK, [s * 0.0092, 0.0125, 0.1335], [0.0058, 0.0048, 0.0066], face, { k: 0.007 });
    }
    c.limb(MASK, [[0, 0.07, 0.126, 0.0036], [0.0008, 0.042, 0.1318, 0.0042], [0, 0.0185, 0.1375, 0.0058]], face, { k: 0.017, smooth: 3 });
    for (const s of sides) c.mass(MASK, [s * 0.0066, 0.0085, 0.1395], [0.0032, 0.0034, 0.0062], blood, { k: 0.002, cut: true });
    c.mass(MASK, [0, 0.045, 0.012], [0.085, 0.121, 0.105], meat, { k: 0.006, cut: true });
    c.mass(MASK, [0, 0.05, -0.15], [0.32, 0.32, 0.172], meat, { k: 0.006, cut: true });
    // A borda de baixo rasga na linha da boca, de orelha a orelha.
    c.mass(MASK, [0, -0.152, 0.06], [0.24, 0.114, 0.24], blood, { k: 0.006, cut: true, turn: [0.12, 0, 0.05] });
    for (const s of sides) {
      c.mass(MASK, [s * 0.041, 0.05, 0.12], [0.0215, 0.0125, 0.05], blood, { k: 0.005, cut: true, turn: [0, 0, s * 0.14] });
      c.stain(MASK, [s * 0.041, 0.05, 0.125], 0.028, bruise, 0.75);
      // Escorreu dos olhos e secou.
      for (const [dx, y] of [[-0.006, 0.028], [-0.004, 0.012], [0, -0.004]] as const) c.stain(MASK, [s * (0.043 + dx), y, 0.125], 0.0105, blood, 0.95);
      seam(c, MASK, [[s * 0.05, 0.155, 0.075], [s * 0.084, 0.1, 0.055], [s * 0.093, 0.04, 0.04], [s * 0.083, -0.01, 0.05]], [s, 0.2, 0.5], steel, { n: 6, wide: 0.012, r: 0.0022, gap: 0.05 });
    }
    c.stain(MASK, [0.05, 0.1, 0.11], 0.03, bruise, 0.6);
    c.stain(MASK, [-0.03, -0.02, 0.13], 0.02, blood, 0.9);
    c.bake(0.0052, 0.0008, 50, 0.01);
    // Cabelo curto e reto da Kai: inteiro à esquerda, arrancado à direita.
    c.mass(MASK, [-0.012, 0.105, -0.01], [0.108, 0.1, 0.122], hair, { k: 0.02 });
    c.mass(MASK, [0.0, 0.075, -0.018], [0.099, 0.126, 0.115], blood, { k: 0.008, cut: true });
    c.mass(MASK, [0.1, 0.12, 0.0], [0.05, 0.055, 0.075], raw, { k: 0.014, cut: true });
    c.mass(MASK, [0, -0.03, 0.09], [0.2, 0.115, 0.07], blood, { k: 0.01, cut: true });
    const rnd = dice(0x9d3b);
    for (let i = 0; i < 34; i++) {
      const a = -3.5 + (i / 33) * 4.6,
        sx = Math.sin(a),
        sz = Math.cos(a),
        fringe = sz > 0.62,
        torn = a > 0.5 || a < -3.25;
      if (torn && i % 3) continue;
      const end = fringe ? 0.078 + 0.012 * rnd() : torn ? -0.02 + 0.06 * rnd() : -0.095 - 0.03 * rnd(),
        id = fringe ? MASK : LOCKS[sx < -0.5 ? 0 : sx > 0.4 ? 2 : 1],
        w = 1.02 + 0.1 * rnd();
      // A raiz é da máscara; o comprido balança no osso da mecha.
      c.limb(MASK, [[sx * 0.05 - 0.01, 0.195, sz * 0.055 - 0.012, 0.014], [sx * 0.098 * w - 0.006, 0.145, sz * 0.112 - 0.01, 0.0125], [sx * 0.112 * w - 0.004, 0.095, sz * 0.126 - 0.01, 0.0105]], hair, { k: 0.009, smooth: 3 });
      c.limb(id, [[sx * 0.112 * w - 0.004, 0.097, sz * 0.126 - 0.01, 0.0105], [sx * 0.116 * w, (0.095 + end) / 2, sz * 0.128 - 0.008, 0.0085], [sx * 0.11 * w, end, sz * 0.122 - 0.006, 0.003]], hair, { k: 0.007, smooth: 2 });
    }
    c.stain(MASK, [0.075, 0.13, 0.02], 0.04, blood, 0.95);
    c.bake(0.0062, 0.002, 60, 0.02);
  }

  /** Gravador, corneta, tesoura e bisturis. */
  function tools(c: Clay) {
    // Gravador de rolo afundado no esterno.
    c.solid(DECK, new T.BoxGeometry(0.19, 0.125, 0.06).translate(0, 0, -0.008), iron);
    c.solid(DECK, new T.BoxGeometry(0.202, 0.137, 0.014).translate(0, 0, 0.012), rust);
    c.solid(DECK, new T.BoxGeometry(0.17, 0.108, 0.01).translate(0, 0, 0.0195), iron);
    for (const x of [-0.05, -0.025, 0, 0.025]) c.solid(DECK, new T.BoxGeometry(0.017, 0.012, 0.014).translate(x, -0.044, 0.026), x ? steel : rust);
    c.solid(DECK, knob([0.062, -0.042, 0.026], 0.0095, 0.0095, 0.006, 12), dial);
    for (const [x, y] of [[-0.09, 0.057], [0.09, 0.057], [-0.09, -0.057], [0.09, -0.057]] as const) c.solid(DECK, knob([x, y, 0.02], 0.007, 0.007, 0.004), steel);
    REELS.forEach((id, i) => {
      const s = i ? 1 : -1;
      c.solid(id, new T.CylinderGeometry(0.036 - i * 0.008, 0.036 - i * 0.008, 0.008, 22).rotateX(Math.PI / 2), ribbon);
      for (const z of [-0.005, 0.006]) c.solid(id, new T.TorusGeometry(0.0375, 0.0022, 5, 26).translate(0, 0, z), steel);
      for (let n = 0; n < 3; n++) {
        const a = (n / 3) * Math.PI * 2 + s;
        c.solid(id, rod([0, 0, 0.0065], [Math.cos(a) * 0.037, Math.sin(a) * 0.037, 0.0065], 0.0038, 0.0038, 5), steel);
      }
      c.solid(id, knob([0, 0, 0.006], 0.0095, 0.0095, 0.007, 10), brass);
    });
    // A fita arrebentada escorre pelo peito.
    tapes.forEach((id, i) => {
      const l = [0.42, 0.3, 0.54][i];
      for (let n = 0; n < 3; n++) {
        const s = n - 1;
        c.solid(id, tube([[0, 0, 0], [0.018 * s, -l * 0.2, 0.02 + 0.006 * n], [-0.028 * s, -l * 0.45, 0.012], [0.03 * s + 0.01, -l * 0.7, 0.018], [0.012 * s, -l * (0.9 + 0.1 * n), 0.008]], 0.0026, 4, 18), ribbon);
      }
    });
    // Corneta de alto-falante parafusada no ombro.
    const bell = new T.LatheGeometry([[0.012, -0.11], [0.014, -0.06], [0.026, -0.005], [0.052, 0.045], [0.088, 0.075], [0.094, 0.078], [0.086, 0.071], [0.047, 0.036], [0.02, -0.01], [0.008, -0.06]].map(([r, y]) => new T.Vector2(r, y)), 24);
    bell.rotateX(Math.PI / 2 - 0.12).rotateY(-0.28).translate(0, 0.09, 0.04);
    c.solid(HORN, bell, brass);
    c.solid(HORN, tube([[0.02, 0.08, -0.06], [0.03, 0.06, -0.1], [0.05, -0.03, -0.075], [0.07, -0.08, -0.02]], 0.0135, 8), iron);
    c.solid(HORN, rod([0.0, -0.02, 0.02], [0.0, 0.075, 0.03], 0.009), rust);
    c.solid(HORN, new T.TorusGeometry(0.027, 0.006, 6, 18).rotateX(0.12).rotateY(-0.28).translate(0, 0.09, 0.034), rust);
    // Fio grosso do gravador até a corneta, por baixo da pele.
    c.solid(CHEST, tube([[-0.07, 0.29, 0.07], [-0.12, 0.35, 0.065], [-0.17, 0.44, 0.02], [-0.165, 0.49, -0.08]], 0.0085, 7), thread);
    // Cinto de corda.
    c.solid(BODY, new T.TorusGeometry(0.15, 0.0135, 6, 40).rotateX(Math.PI / 2).scale(1.08, 1.5, 0.84).translate(0, -0.25, -0.045), leather);
    faces.forEach((id) => c.solid(id, tube([[0, 0.02, 0.0], [0, 0.0, 0.012], [0, -0.012, 0.002]], 0.0034, 5, 8), steel));

    // Bisturis amarrados na ponta dos dedos.
    for (let n = 0; n < 4; n++) {
      const [d, e] = ([2, 3] as const).map((j) => fingerAt(open, n, j)),
        way = new T.Vector3(e[0] - d[0], e[1] - d[1], e[2] - d[2]).normalize(),
        to = (l: number, w = 0): V3 => [e[0] + way.x * l + w, e[1] + way.y * l, e[2] + way.z * l + 0.004],
        o = f.place(LEFT.tip),
        l = 0.125 - 0.012 * Math.abs(n - 1.4);
      const at = (p: V3): V3 => {
        const q = place[0](...p);
        return [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
      };
      c.solid(LEFT.tip, rod(at(to(-0.035)), at(to(0.03)), 0.0062, 0.0058, 7), steel);
      const blade = plate([[-0.0075, 0], [0.0075, 0], [0.0085, -l * 0.5], [0.003, -l * 0.88], [-0.0055, -l], [-0.0075, -l * 0.6]], 0.0032);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), way);
      blade.applyQuaternion(q).translate(...(to(0.026) as [number, number, number]));
      c.solid(LEFT.tip, cast(blade, place[0], o), steel);
      for (const s of [-0.018, -0.006, 0.006]) c.solid(LEFT.tip, knob(at(to(s)), 0.0145, 0.0062, 0.0145, 8), n % 2 ? leather : soaked);
    }

    // Tesoura de tosquia: cada lâmina com o próprio anel, cruzadas no eixo.
    BLADES.forEach((id, i) => {
      const s = i ? 1 : -1,
        o = f.place(id),
        z = PIVOT[2] + s * 0.0055,
        put = (geo: T.BufferGeometry, tone: Tone) => c.solid(id, cast(geo, place[1], o), tone),
        x = PIVOT[0],
        y = PIVOT[1];
      const L = 0.6;
      put(plate([[x - s * 0.018, y + 0.05], [x + s * 0.014, y + 0.045], [x + s * 0.03, y - 0.04], [x + s * 0.036, y - L * 0.35], [x + s * 0.024, y - L * 0.72], [x - s * 0.002, y - L], [x - s * 0.007, y - L * 0.7], [x - s * 0.008, y - 0.05]] as [number, number][], 0.0085, 0.0026).translate(0, 0, z), iron);
      // Fio amolado e dentado.
      const edge: [number, number][] = [[x + s * 0.004, y - 0.05]];
      for (let n = 0; n <= 12; n++) edge.push([x - s * (0.0105 + (n % 2) * 0.004), y - 0.06 - (L * 0.9 - 0.06) * (n / 12)]);
      edge.push([x - s * 0.002, y - L * 1.0], [x + s * 0.008, y - L * 0.7]);
      put(plate(edge, 0.0052, 0.0014).translate(0, 0, z), steel);
      // Cabo torto até o anel dos dedos.
      const ring: V3 = i ? [-0.012, -0.125, 0.052] : [0.052, -0.105, 0.05];
      put(tube([[x - s * 0.002, y + 0.03, z], [x - s * 0.03, y + 0.09, z], [ring[0] - s * 0.0, ring[1] - 0.045, ring[2]]], 0.0125, 8), rust);
      put(new T.TorusGeometry(0.036, 0.0085, 7, 22).scale(i ? 1.35 : 0.85, 1, 1).translate(...(ring as [number, number, number])), rust);
      if (i) put(knob([x, y, PIVOT[2]], 0.0165, 0.0165, 0.0155, 10), steel);
    });
    // Pele e sangue presos no fio.
    const o = f.place(BLADES[0]);
    for (const [y, r, l] of [[-0.12, 0.012, 0.07], [-0.3, 0.014, 0.1], [-0.47, 0.01, 0.06]] as const) {
      const a = place[1](PIVOT[0] + 0.0, PIVOT[1] + y, PIVOT[2]);
      const at: Bead[] = [[a[0] - o[0], a[1] - o[1], a[2] - o[2], r], [a[0] - o[0] + 0.004, a[1] - o[1] - l * 0.5, a[2] - o[2] + 0.004, r * 0.6], [a[0] - o[0], a[1] - o[1] - l, a[2] - o[2], 0.003]];
      c.limb(BLADES[0], at, y === -0.3 ? pale : raw, { k: 0.01, smooth: 2 });
    }
    c.bake(0.007, 0.002, 40, 0.02);
  }

  const wristL = f.bones[HAND[0]],
    wristR = f.bones[HAND[1]],
    neck = f.bones[NECK],
    chest = f.bones[CHEST],
    horn = f.bones[HORN],
    veil = f.bones[MASK],
    locks = LOCKS.map((id) => f.bones[id]),
    blades = BLADES.map((id) => f.bones[id]),
    reels = REELS.map((id) => f.bones[id]),
    veilAt = veil.position.clone(),
    grabbed = new T.Vector3(),
    turned = new T.Quaternion(),
    base = new T.Quaternion();
  // Onde a mão esquerda segura a máscara.
  const to = new T.Vector3(),
    from = new T.Vector3(),
    over = new T.Vector3(),
    side = new T.Vector3(),
    frame = new T.Matrix4(),
    // Do eixo das lâminas (para baixo) e do pino da tesoura para o punho.
    rested = (() => {
      const down = new T.Vector3(...sub(place[1](PIVOT[0], PIVOT[1] - 0.42, PIVOT[2]), place[1](0, 0, PIVOT[2]))).normalize(),
        pin = new T.Vector3(1, 0, 0);
      pin.addScaledVector(down, -pin.dot(down)).normalize();
      return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(pin, new T.Vector3().crossVectors(down, pin), down)).invert();
    })();
  const pinch = new T.Vector3(...sub(place[0](0.02, -0.17, 0.07), f.place(HAND[0])));
  let gap = 0.12,
    spin = 0;
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.34);
    const free = b.kill ? 0 : 1;
    neck.rotation.set(rig.head.rotation.x * 0.35 * free, rig.head.rotation.y * 0.4 * free, rig.head.rotation.z * 0.5 * free);
    const breath = Math.sin(b.t * (1.7 + 1.9 * b.hunt));
    chest.scale.set(1 + 0.016 * breath, 1 + 0.006 * breath, 1 + 0.022 * breath);
    // Tesourada: abre devagar e fecha de uma vez, mais depressa na caça.
    const beat = (b.t * (0.42 + 0.55 * b.hunt)) % 1,
      snip = beat < 0.72 ? beat / 0.72 : Math.max(0, 1 - (beat - 0.72) / 0.05),
      want = b.kill ? 0.55 * b.kill.pose.gate : b.calm ? 0.1 + 0.05 * Math.sin(b.t) : 0.05 + (0.1 + 0.3 * b.hunt) * snip + 0.5 * b.wind - 0.6 * b.snap;
    gap += (Math.max(0.02, want) - gap) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 26));
    blades.forEach((p, i) => (p.rotation.x = (i ? -1 : 1) * gap));
    wristR.rotation.set(-0.18 - 0.2 * b.hunt, 0, 0);
    const k = T.MathUtils.clamp(0.25 + 0.1 * Math.sin(b.t * 1.4) - 0.3 * b.hunt - 0.2 * b.wind + 0.6 * b.snap, -0.2, 1);
    f.bones[LEFT.knuckle].rotation.z = 0.7 * k;
    f.bones[LEFT.tip].rotation.z = 0.8 * k;
    f.bones[LEFT.thumb].rotation.z = 0.35 * k;
    wristL.rotation.x = 0.1 - 0.3 * b.hunt;
    // Rolos: giram com a voz e enroscam quando ele se cala.
    spin += b.dt * (0.9 + 9 * b.voice + 2.2 * b.hunt);
    reels[0].rotation.z = spin;
    reels[1].rotation.z = spin * 1.25;
    horn.rotation.set(0.05 * b.voice * Math.sin(b.t * 47), 0.25 * rig.head.rotation.y, 0.04 * b.voice * Math.sin(b.t * 61));
  }
  /** Vira o punho: lâminas na horizontal, uma de cada lado do pescoço dela. */
  function snare(pose: Maul, stage: Stage) {
    wristR.updateWorldMatrix(true, false);
    onStage(stage, { x: pose.cam.x, y: pose.cam.y - 0.1, z: pose.cam.z - 0.1 }, to);
    to.sub(from.setFromMatrixPosition(wristR.matrixWorld)).normalize();
    over.set(0, 1, 0).addScaledVector(to, -to.y).normalize();
    frame.makeBasis(over, side.crossVectors(to, over), to);
    turned.setFromRotationMatrix(frame).multiply(rested);
    wristR.parent!.getWorldQuaternion(base).invert();
    wristR.quaternion.slerp(base.multiply(turned), pose.right.w);
  }
  function settle(b: Beat) {
    // A máscara escorrega um pouco quando a boca abre demais.
    const loose = Math.max(0, rig.jaw.rotation.x - 0.35);
    veil.position.copy(veilAt);
    veil.position.y -= 0.012 * loose;
    veil.position.z += 0.01 * loose;
    veil.rotation.set(-0.1 * loose, 0, 0.05 * Math.sin(b.t * 0.9) * (b.calm ? 0.3 : 1) + 0.07 * loose);
    const off = b.kill?.pose.mask ?? 0;
    if (off > 0) {
      // Vai junto com a mão que a arranca.
      wristL.updateWorldMatrix(true, false);
      rig.head.updateWorldMatrix(true, false);
      rig.head.worldToLocal(wristL.localToWorld(grabbed.copy(pinch)));
      veil.position.lerp(grabbed, off);
      wristL.getWorldQuaternion(turned);
      rig.head.getWorldQuaternion(base).invert();
      veil.quaternion.slerp(base.multiply(turned), off * 0.7);
    }
    if (b.kill && b.kill.pose.right.w > 0) snare(b.kill.pose, b.kill.stage);
    droop(locks);
  }
  const elbow = (i: number) => f.place(FORE[i]);
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: new T.Vector3(...sub(place[0](0, -0.16, 0.03), elbow(0))), bend: new T.Vector3(-1, -0.35, -0.3) },
      // A direita alcança com o punho; quem aponta a tesoura é `snare`.
      right: { joints: [f.bones[ARM[1]], f.bones[FORE[1]]], tip: new T.Vector3(...sub(f.place(HAND[1]), elbow(1))), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(0, 0.052, 0.13),
    flex,
    settle,
  };
}
const sub = (a: V3, b: V3): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
