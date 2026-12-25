import * as T from "three";
import { Clay, type Tone, type V3 } from "./sculpt";
import {
  Frame,
  SOLE,
  add,
  band,
  coil,
  dice,
  drool,
  droop,
  hand,
  knob,
  palm,
  placer,
  rod,
  tube,
  visage,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
} from "./beast";

// Arconte: a Primeira. O corpo colossal cresceu para fora da armadura dourada, a
// pele morta rachou como mármore e foi remendada com ouro. O rosto é o da Kai,
// do tamanho de um escudo, com olhos demais e a boca rasgada de orelha a orelha.
// No peito aberto, os rostos das outras sessões cercam a brasa. Na mão, a chave
// que tranca tudo: ele a arrasta como uma maça.

const marble: Tone = { color: 0x4d4b49 },
  ivory: Tone = { color: 0x65615a },
  bruise: Tone = { color: 0x24212b },
  meat: Tone = { color: 0x340c08 },
  raw: Tone = { color: 0x48130c },
  gut: Tone = { color: 0x45190f },
  blood: Tone = { color: 0x1b0302 },
  tar: Tone = { color: 0x070505 },
  bone: Tone = { color: 0x786b50 },
  tooth: Tone = { color: 0x8a7850 },
  nail: Tone = { color: 0x14100c },
  pit: Tone = { color: 0x060202 },
  hair: Tone = { color: 0x050405, channel: -4, finish: [0, 0.55] },
  slime: Tone = { color: 0x4d4634, channel: -1, finish: [0.45, 0.07] },
  gold: Tone = { color: 0x6d5118, channel: -1, finish: [0.86, 0.36] },
  dull: Tone = { color: 0x3f2f12, channel: -1, finish: [0.6, 0.62] },
  iron: Tone = { color: 0x26292b, channel: -1, finish: [0.55, 0.55] },
  steel: Tone = { color: 0x66625a, channel: -1, finish: [0.72, 0.4] },
  rust: Tone = { color: 0x3a1c0f, channel: -1, finish: [0.22, 0.86] },
  rag: Tone = { color: 0x2b2822, channel: -4, finish: [0, 0.95] },
  soaked: Tone = { color: 0x1f0403, channel: -4, finish: [0, 0.42] },
  gaze: Tone = { color: 0xe9b338, channel: 1 },
  minor: Tone = { color: 0xd99a26, channel: 3 },
  third: Tone = { color: 0xd99a26, channel: 4 },
  ember: Tone = { color: 0xe29a22, channel: 5 },
  glow: Tone = { color: 0xb96f12, channel: 6 };

/** Do punho à ponta da chave, a folga da ponta e do punho ao meio da mão. */
const LENGTH = 1.24,
  CLEAR = 0.075,
  REACH = 0.135;

export function archon(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.86, 0.12];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.14, -0.08, true),
    LOIN = f.joint(BODY, 0, -0.16, -0.05, true),
    NECK = f.joint(CHEST, 0, 0.62, -0.04, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, 0, H[1] - 0.045, H[2] + 0.02),
    CORE = f.joint(CHEST, 0, 0.33, 0.06),
    HALO = f.joint(NECK, 0, 1.0, -0.14);
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [];
  for (const s of sides) {
    const leg = f.joint(BODY, s * 0.19, -0.3, -0.04),
      shin = f.joint(leg, s * 0.235, -0.89, 0.075),
      paw = f.joint(shin, s * 0.235, -1.5, -0.03),
      arm = f.joint(CHEST, s * 0.44, 0.5, -0.05),
      fore = f.joint(arm, s * 0.57, -0.02, -0.08);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    ARM.push(arm);
    FORE.push(fore);
    rig.legs.push(f.bones[leg]);
    rig.shins.push(f.bones[shin]);
    rig.paws.push(f.bones[paw]);
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  }
  const WRISTS: V3[] = sides.map((s) => [s * 0.585, -0.5, 0.05]),
    CLAW = f.joint(FORE[0], ...WRISTS[0]);
  const open: Grasp = { size: 1.95, bend: [0.22, 0.36, 0.32], long: 1.45, fan: 0.17, nail: 2.1, fat: 1.05, thumb: [0.5, 0.3] },
    shut: Grasp = { size: 1.95, bend: [1.15, 1.35, 0.85], long: 1.15, fan: 0.02, nail: 0.8, fat: 1.1, thumb: [1.25, 0.95] };
  const turn = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3(0, 0.15, 1).normalize(), new T.Vector3(0, 1, -0.15).normalize(), new T.Vector3(-1, 0, 0)),
    ),
    loose = placer(WRISTS[0], turn),
    claw = (x: number, y: number, z: number): V3 => {
      const p = loose(x, y, z);
      return [2 * WRISTS[0][0] - p[0], p[1], p[2]];
    },
    LEFT = palm(f, CLAW, claw, open);
  // ── A chave: -Y é o palhetão, e o punho fecha em volta da haste. Nasce longe
  // do corpo para a pele não se misturar com ele.
  const at: V3 = [1.8, 0, 0],
    GRIP = f.joint(BODY, ...at),
    FIST = f.joint(GRIP, ...at),
    lock = placer(add(at, [0.05, 0, REACH]), new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0)))),
    RIGHT = palm(f, FIST, lock, shut);

  // ── Cabelo, capa de pele, saia e tripas ─────────────────────────────────
  const locks = ([[-0.135, 0.02, 0.04, 0.72, 0.2], [0.135, 0.02, 0.04, 0.66, 1.4], [-0.1, 0.02, -0.1, 0.95, 2.3], [0.0, 0.02, -0.13, 1.05, 3.1], [0.1, 0.02, -0.1, 0.9, 4]] as const).map(([x, y, z, l, p], i) => ({
    id: f.hang(HEAD, add(H, [x, y, z]), [0.07, 0.05, 0.07], 1.05, p, i < 2 ? 0.2 : 0.3, i < 2 ? Infinity : 0.03),
    l,
    x,
    z,
  }));
  const cape = [-0.33, -0.17, 0, 0.17, 0.33].map((x, i) => f.hang(CHEST, [x, 0.56 - Math.abs(x) * 0.1, -0.22 + Math.abs(x) * 0.25], [0.08, 0.04, 0.045], 0.85 + i * 0.09, i * 1.5, 0.35, 0.04));
  const skirt = Array.from({ length: 9 }, (_, i) => {
    const a = 0.45 + (i / 8) * (Math.PI * 2 - 0.9);
    return { a, id: f.hang(BODY, [Math.sin(a) * 0.23, -0.27, -0.05 + Math.cos(a) * 0.17], [0.09, 0.05, 0.05], 1 + (i % 4) * 0.12, i * 1.3, Math.cos(a) > 0.2 ? 0.1 : 0.4, 0.06) };
  });
  const ropes = ([[-0.05, 0.13, 0.32, 0.045], [0.06, 0.12, 0.42, 0.04], [0.0, 0.15, 0.25, 0.036]] as const).map(([x, z, fall, r], i) => {
    const y = -0.08 - 0.03 * i,
      a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.05 + i * 0.25, i * 2, 0.3, 0.1),
      b = f.hang(a, [x * 1.2, y - fall, z + 0.05], [0.18, 0.1, 0.15], 1.15 + i * 0.25, i * 2 - 0.9, 0.4, 0.16);
    return { a, b, fall, r };
  });

  const lip = (x: number): V3 => add(H, [x, -0.108 - 0.4 * x * x, 0.15 - 2.4 * x * x]);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [-0.06, -0.03, 0.005, 0.035, 0.066].map((x) => ({ from: add(H, [x, -0.055, 0.14 - 2.6 * x * x]), to: add(H, [x * 0.95, -0.095, 0.134 - 2.6 * x * x]) })),
    ([[-0.055, 0.32], [-0.018, 0.46], [0.02, 0.3], [0.058, 0.4]] as const).map(([x, length]) => {
      const p = lip(x);
      return { at: add(p, [0, -0.04, 0.002]), run: [add(p, [0, 0.022, -0.018]), add(p, [0, 0.01, 0.002]), add(p, [0, -0.014, 0.008])], out: [0, 0, 1] as V3, length };
    }),
    { slime, blood },
    0.6,
  );

  /** Rachadura cheia de ouro, colada na pele. */
  const mend = (c: Clay, id: number, line: V3[], out: V3, r = 0.0042) => {
    const o = new T.Vector3(out[0], out[1], out[2]).normalize().multiplyScalar(0.12).toArray(),
      back: V3 = [-o[0], -o[1], -o[2]],
      curve = new T.CatmullRomCurve3(line.map(([x, y, z]) => new T.Vector3(x, y, z))),
      rnd = dice(Math.round(1e4 * Math.abs(line[0][0] + line[0][1] * 3 + r)) + 7),
      hits: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const p = curve.getPointAt(i / 14).toArray(),
        q: V3 = [p[0] + (rnd() - 0.5) * r * 5, p[1] + (rnd() - 0.5) * r * 5, p[2]];
      hits.push(c.touch(id, add(q, o), add(q, back)));
    }
    c.solid(id, tube(hits, r, 5, 30), gold);
  };

  function carve() {
    const c = new Clay(f.from);
    // ── Tronco colossal ───────────────────────────────────────────────────
    c.mass(CHEST, [0, 0.33, -0.08], [0.31, 0.33, 0.2], marble, { k: 0.1 });
    c.limb(CHEST, [[-0.4, 0.52, -0.05, 0.12], [-0.18, 0.6, -0.1, 0.13], [0.18, 0.6, -0.1, 0.13], [0.4, 0.52, -0.05, 0.12]], marble, { k: 0.08, smooth: 3 });
    c.limb(LOIN, [[0, 0.04, -0.07, 0.19], [0, -0.12, -0.05, 0.165], [0, -0.24, -0.05, 0.18]], marble, { k: 0.09, smooth: 3 });
    c.mass(BODY, [0, -0.3, -0.05], [0.24, 0.15, 0.17], marble, { k: 0.08 });
    for (const s of sides) {
      c.mass(CHEST, [s * 0.43, 0.5, -0.05], [0.125, 0.13, 0.13], ivory, { k: 0.06 });
      c.limb(CHEST, [[s * 0.25, 0.42, -0.24, 0.05], [s * 0.2, 0.22, -0.27, 0.06], [s * 0.1, 0.0, -0.22, 0.04]], ivory, { k: 0.07, smooth: 3 });
      // Carne transbordando pela borda da armadura.
      for (let i = 0; i < 6; i++) c.mass(CHEST, [s * (0.17 + 0.03 * Math.sin(i * 1.3)), 0.52 - i * 0.078, 0.115 - 0.004 * i], [0.05, 0.046, 0.044], i % 3 === 1 ? raw : i % 3 ? meat : marble, { k: 0.04 });
    }
    for (let i = 0; i < 12; i++) {
      const y = 0.62 - i * 0.075;
      c.limb(y > 0 ? CHEST : LOIN, [[0, y, -0.25 + 0.05 * Math.abs(y - 0.3), 0.036], [0.006 * ((i % 3) - 1), y - 0.03, -0.32 + 0.08 * Math.abs(y - 0.3), 0.014]], bone, { k: 0.032 });
    }
    // Peito escancarado e ventre rasgado.
    c.mass(CHEST, [0, 0.33, 0.14], [0.185, 0.245, 0.17], pit, { k: 0.04, cut: true });
    c.mass(LOIN, [0, -0.06, 0.13], [0.085, 0.13, 0.1], pit, { k: 0.035, cut: true });
    c.mass(CHEST, [0, 0.33, -0.02], [0.19, 0.24, 0.035], meat, { k: 0.03 });
    for (let i = 0; i < 10; i++) c.mass(LOIN, [Math.sin(i * 0.63) * 0.08, -0.06 + Math.cos(i * 0.63) * 0.12, 0.08], [0.036, 0.036, 0.038], i % 2 ? gut : raw, { k: 0.03 });
    for (const s of sides)
      for (let i = 0; i < 5; i++) {
        // Costelas quebradas para fora, segurando a carne aberta.
        const y = 0.5 - i * 0.085;
        c.limb(CHEST, [[s * 0.1, y + 0.02, 0.0, 0.017], [s * 0.165, y, 0.09, 0.0165], [s * 0.17, y - 0.018, 0.17, 0.013], [s * (0.13 + 0.02 * (i % 2)), y - 0.03, 0.225, 0.006]], bone, { k: 0.016, smooth: 3 });
      }
    c.limb(NECK, [[0, 0.58, -0.09, 0.12], [0, 0.7, -0.01, 0.085], [0, 0.8, 0.07, 0.085]], marble, { k: 0.06, smooth: 3 });
    for (const s of sides) for (let i = 0; i < 2; i++) c.limb(NECK, [[s * (0.04 + i * 0.06), 0.6, 0.05 - i * 0.05, 0.02], [s * (0.035 + i * 0.03), 0.7, 0.075 - i * 0.04, 0.015], [s * (0.05 + i * 0.03), 0.8, 0.14 - i * 0.05, 0.018]], i ? ivory : raw, { k: 0.022, smooth: 3 });
    mend(c, CHEST, [[-0.4, 0.62, 0], [-0.28, 0.56, 0], [-0.2, 0.5, 0]], [-0.2, 0.7, 1]);
    mend(c, CHEST, [[0.3, 0.1, 0], [0.22, 0.18, 0], [0.24, 0.32, 0]], [0.7, 0, 1]);
    mend(c, CHEST, [[-0.25, 0.45, -0.3], [-0.1, 0.25, -0.3], [-0.16, 0.05, -0.3]], [0, 0, -1]);
    mend(c, CHEST, [[0.2, 0.5, -0.3], [0.13, 0.3, -0.3], [0.22, 0.12, -0.3]], [0, 0, -1]);
    mend(c, LOIN, [[-0.17, 0.0, 0.1], [-0.12, -0.14, 0.1], [-0.17, -0.25, 0.1]], [-0.4, 0, 1]);
    c.stain(CHEST, [0, 0.32, 0.12], 0.2, blood, 0.6);
    c.stain(CHEST, [0.3, 0.3, 0.0], 0.13, bruise, 0.85);
    c.stain(CHEST, [-0.28, 0.2, -0.05], 0.14, bruise, 0.85);
    c.stain(LOIN, [0, -0.1, 0.12], 0.16, blood, 0.85);
    c.stain(BODY, [0, -0.33, 0.08], 0.2, blood, 0.9);
    c.stain(NECK, [0, 0.7, 0.07], 0.08, tar, 0.8);
    c.bake(0.0155, 0.004, 17, 0.05);

    core(c);
    skull(c);

    // ── Braços ────────────────────────────────────────────────────────────
    sides.forEach((s, i) => {
      c.limb(ARM[i], [[0, 0, 0, 0.115], [s * 0.05, -0.18, -0.01, 0.1], [s * 0.11, -0.4, -0.025, 0.074], [s * 0.13, -0.52, -0.03, 0.074]], marble, { k: 0.04, smooth: 3 });
      c.limb(ARM[i], [[s * 0.02, -0.08, 0.075, 0.045], [s * 0.07, -0.24, 0.062, 0.056], [s * 0.12, -0.46, 0.01, 0.024]], i ? raw : ivory, { k: 0.034, smooth: 3 });
      c.mass(FORE[i], [0, 0, -0.02], [0.074, 0.08, 0.08], ivory, { k: 0.03 });
      c.limb(FORE[i], [[0, 0, 0, 0.07], [s * 0.005, -0.16, 0.035, 0.078], [s * 0.01, -0.34, 0.09, 0.056], [s * 0.015, -0.48, 0.13, 0.049]], marble, { k: 0.034, smooth: 3 });
      if (i) {
        c.mass(FORE[i], [0.045, -0.24, 0.085], [0.034, 0.13, 0.04], blood, { k: 0.024, cut: true });
        c.limb(FORE[i], [[0.026, -0.11, 0.055, 0.019], [0.028, -0.24, 0.078, 0.016], [0.018, -0.38, 0.112, 0.019]], bone, { k: 0.012, smooth: 2 });
      }
      mend(c, ARM[i], [[s * 0.03, -0.05, 0.1], [s * 0.1, -0.2, 0.1], [s * 0.07, -0.42, 0.1]], [s * 0.3, 0, 1]);
      c.stain(ARM[i], [s * 0.12, -0.3, 0.02], 0.12, bruise, 0.9);
      c.stain(ARM[i], [s * 0.05, -0.1, 0.1], 0.09, blood, 0.7);
      c.stain(FORE[i], [0, -0.42, 0.12], 0.13, blood, 0.9);
      // ── Pernas ──────────────────────────────────────────────────────────
      c.limb(LEG[i], [[0, 0.03, 0, 0.145], [s * 0.015, -0.2, 0.045, 0.12], [s * 0.04, -0.45, 0.095, 0.088], [s * 0.045, -0.59, 0.115, 0.086]], marble, { k: 0.05, smooth: 3 });
      c.limb(LEG[i], [[-s * 0.03, -0.1, 0.1, 0.05], [s * 0.01, -0.3, 0.14, 0.05], [s * 0.04, -0.52, 0.17, 0.028]], i ? ivory : raw, { k: 0.036, smooth: 3 });
      c.mass(SHIN[i], [0, 0, 0.03], [0.074, 0.084, 0.066], bone, { k: 0.034 });
      c.limb(SHIN[i], [[0, 0, 0, 0.076], [0, -0.17, -0.05, 0.084], [0, -0.4, -0.08, 0.054], [0, -0.6, -0.105, 0.054]], marble, { k: 0.04, smooth: 3 });
      mend(c, SHIN[i], [[-0.02, -0.08, 0.1], [0.02, -0.25, 0.1], [-0.015, -0.45, 0.1]], [0, 0, 1]);
      mend(c, LEG[i], [[s * 0.06, -0.15, 0.2], [s * 0.02, -0.32, 0.2], [s * 0.07, -0.5, 0.2]], [s * 0.2, 0, 1]);
      c.stain(LEG[i], [s * 0.02, -0.2, 0.12], 0.15, blood, 0.85);
      c.stain(SHIN[i], [0, -0.35, -0.02], 0.13, bruise, 0.85);
      const id = PAW[i];
      c.limb(id, [[0, 0.03, 0, 0.055], [0, SOLE + 0.06, -0.04, 0.056]], marble, { k: 0.034 });
      c.limb(id, [[0, -0.01, 0.01, 0.056], [s * 0.004, SOLE + 0.066, 0.12, 0.051], [s * 0.012, SOLE + 0.042, 0.22, 0.044]], marble, { k: 0.036, smooth: 3 });
      for (let n = 0; n < 5; n++) {
        const x = s * (-0.054 + n * 0.028),
          l = 0.085 - n * 0.009;
        c.limb(id, [[x, SOLE + 0.036, 0.215, 0.0235], [x * 1.15, SOLE + 0.038, 0.215 + l * 0.5, 0.0205], [x * 1.25, SOLE + 0.018, 0.215 + l, 0.0165]], n % 2 ? ivory : marble, { k: 0.01, smooth: 2 });
        c.fang(id, [[x * 1.25, SOLE + 0.026, 0.205 + l, 0.0125], [x * 1.3, SOLE + 0.01, 0.255 + l, 0.002]], nail, 6);
      }
      c.stain(id, [0, SOLE + 0.03, 0.24], 0.13, blood, 0.85);
    });
    c.bake(0.0145, 0.0032, 23, 0.034);
    const tones = { skin: marble, dark: bruise, nail, blood };
    hand(c, LEFT, f.from, claw, open, tones);
    hand(c, RIGHT, f.from, lock, shut, { ...tones, dark: ivory });
    // Toco do pulso, para o punho girar sem abrir fresta.
    c.mass(FIST, [0.045, 0, REACH + 0.012], [0.052, 0.05, 0.055], marble, { k: 0.02 });
    c.bake(0.0086, 0.0017, 40, 0.017);

    // ── Panos, pele e tripas ──────────────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.07, -0.06], [s * 0.04, 0.0, 0.035], [-s * 0.035, -fall * 0.45, 0.08], [0.01, -fall, 0.05]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.06, -0.11, 0.0], [0, -0.23, 0.01], [-s * 0.06, -0.14, 0.035], [-s * 0.065, 0.0, 0.03]], r * 0.92, gut);
      c.limb(b, [[0, -0.24, 0.01, 0.014], [0.004, -0.4, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.16, 0.01], 0.08, blood, 0.75);
    });
    skirt.forEach(({ a, id }, i) => {
      const l = 0.62 + 0.2 * Math.abs(Math.sin(i * 2.3)),
        x = Math.cos(a),
        z = -Math.sin(a),
        ox = Math.sin(a),
        oz = Math.cos(a);
      for (let n = -1; n <= 1; n++) {
        const w = n * 0.058;
        c.limb(id, [[x * w, 0.03, z * w, 0.03], [x * w * 1.15 + ox * 0.045, -l * 0.35, z * w * 1.15 + oz * 0.045, 0.0215], [x * w * 1.1 + ox * 0.05, -l * 0.72, z * w * 1.1 + oz * 0.05, 0.0175], [x * w * 0.8 + ox * 0.045, -l * (1 - 0.09 * Math.abs(n + (i % 3) - 1)), z * w * 0.8 + oz * 0.045, 0.007]], n === (i % 3) - 1 ? soaked : i % 3 ? rag : marble, { k: 0.034, smooth: 3 });
      }
      c.stain(id, [ox * 0.04, -l * 0.9, oz * 0.04], 0.2, soaked, 0.95);
    });
    cape.forEach((id, i) => {
      // Uma capa de peles emendadas.
      const l = [1.0, 1.22, 1.34, 1.18, 0.94][i];
      for (let n = -1; n <= 1; n += 0.5)
        c.limb(id, [[n * 0.055, 0.04, 0.02, 0.034], [n * 0.074, -l * 0.3, -0.05 + 0.01 * n * (i % 2 ? 1 : -1), 0.0265], [n * 0.08, -l * 0.7, -0.1 - 0.012 * n * (i % 2 ? 1 : -1), 0.0235], [n * 0.07 + 0.01, -l * (1 - 0.08 * Math.abs(n + (i % 3) - 1)), -0.1, 0.007]], (i + 2 * n + 3) % 3 === 0 ? raw : (i + 2 * n) % 2 ? marble : ivory, { k: 0.04, smooth: 3 });
      c.stain(id, [0, -l * 0.95, -0.1], 0.26, blood, 0.95);
      c.stain(id, [0.03, -l * 0.4, -0.06], 0.13, bruise, 0.85);
    });
    c.bake(0.0162, 0.0036, 22, 0.034);
    armour(c);
    key(c);
    wet.carve(c);
    return c.finish();
  }

  /** O peito: a brasa e quem veio antes, presos na mesma carne. */
  function core(c: Clay) {
    const tones = [ivory, marble, { color: 0x4a3527 }, ivory, { color: 0x5a4a33 }, marble];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52,
        x = Math.sin(a),
        y = Math.cos(a);
      visage(c, CHEST, [x * 0.118, 0.33 + y * 0.163, 0.045], [x * 0.22, y * 0.2, 1], 0.8, { skin: tones[i], hollow: pit, blood }, (i % 2 ? 0.28 : -0.22) + x * 0.2, 0.012);
      c.limb(CHEST, [[x * 0.05, 0.33 + y * 0.06, 0.01, 0.02], [x * 0.1, 0.33 + y * 0.12, 0.004, 0.022], [x * 0.15, 0.33 + y * 0.2, 0.01, 0.022]], raw, { k: 0.02 });
    }
    c.bake(0.0068, 0.001, 44, 0.02);
    c.mass(CORE, [0, 0, 0], [0.05, 0.056, 0.04], meat, { k: 0.01 });
    // Artérias agarradas nele, cada uma por um caminho.
    const rnd = dice(0x3c1d);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + rnd() * 0.5,
        w = (rnd() - 0.5) * 0.9,
        r = 0.006 + 0.006 * rnd(),
        to = 0.2 + 0.7 * rnd();
      c.limb(CORE, [[Math.cos(a) * 0.15, Math.sin(a) * 0.19, -0.03, r], [Math.cos(a + w * 0.3) * 0.09, Math.sin(a + w * 0.3) * 0.11, -0.015, r * 1.3], [Math.cos(a) * 0.05, Math.sin(a) * 0.056, 0.022, r * 1.1], [Math.cos(a + w) * 0.046 * to, Math.sin(a + w) * 0.052 * to, 0.054, r * 0.5]], i % 3 ? raw : gut, { k: 0.01, smooth: 3 });
    }
    c.bake(0.0072, 0.0014, 48, 0.012);
    c.solid(CORE, knob([0, 0, 0.016], 0.05, 0.056, 0.04, 18), ember);
    c.solid(CHEST, knob([0, 0.33, -0.005], 0.135, 0.18, 0.018, 18), glow);
  }

  function skull(c: Clay) {
    c.mass(HEAD, [0, 0.08, -0.02], [0.13, 0.15, 0.15], marble, { k: 0.05 });
    c.mass(HEAD, [0, 0.02, 0.06], [0.108, 0.12, 0.095], ivory, { k: 0.05 });
    for (const s of sides) {
      c.mass(HEAD, [s * 0.058, -0.004, 0.118], [0.044, 0.038, 0.034], ivory, { k: 0.036 });
      c.limb(HEAD, [[s * 0.022, 0.092, 0.148, 0.006], [s * 0.058, 0.1, 0.136, 0.007], [s * 0.09, 0.084, 0.104, 0.006]], ivory, { k: 0.03, smooth: 3 });
      // Olhos de boneca, amendoados; por baixo, mais dois.
      c.mass(HEAD, [s * 0.05, 0.054, 0.156], [0.029, 0.018, 0.04], pit, { k: 0.007, cut: true, turn: [0, s * 0.2, s * 0.14] });
      c.mass(HEAD, [s * 0.082, 0.012, 0.142], [0.0165, 0.0105, 0.034], pit, { k: 0.005, cut: true, turn: [0, s * 0.35, s * 0.35] });
      c.mass(HEAD, [s * 0.0095, 0.008, 0.166], [0.0085, 0.0075, 0.009], ivory, { k: 0.01 });
      // Bochecha rasgada até a orelha, com o músculo aparecendo.
      for (let i = 0; i < 4; i++) c.limb(HEAD, [[s * (0.118 - i * 0.009), -0.012 - i * 0.004, 0.012 + i * 0.026, 0.014], [s * (0.112 - i * 0.009), -0.055, 0.018 + i * 0.027, 0.0125]], i % 2 ? raw : meat, { k: 0.012 });
      c.limb(HEAD, [[0, -0.044, 0.164, 0.012], [s * 0.032, -0.049, 0.154, 0.0125], [s * 0.07, -0.056, 0.122, 0.0115], [s * 0.098, -0.046, 0.07, 0.0115]], raw, { k: 0.011, smooth: 3 });
      c.limb(HEAD, [[s * 0.13, 0.05, -0.03, 0.014], [s * 0.146, 0.02, -0.045, 0.015], [s * 0.13, -0.02, -0.03, 0.011]], marble, { k: 0.016, smooth: 3 });
    }
    c.limb(HEAD, [[0, 0.084, 0.152, 0.006], [0, 0.048, 0.16, 0.0068], [0, 0.014, 0.172, 0.0095]], ivory, { k: 0.028, smooth: 3 });
    for (const [x, y, z, r] of BROW) c.mass(HEAD, [x, y, z + 0.028], [r * 1.5, r * 1.02, 0.036], pit, { k: 0.006, cut: true, turn: [-0.35, x * 3, x * 4 + 0.15] });
    c.mass(HEAD, [0, -0.085, 0.07], [0.08, 0.036, 0.11], pit, { k: 0.014, cut: true });
    mend(c, HEAD, [[0.092, 0.17, 0.08], [0.1, 0.13, 0.08], [0.09, 0.1, 0.08]], [0.5, 0.25, 1], 0.0032);
    mend(c, HEAD, [[0.03, 0.022, 0.15], [0.042, -0.006, 0.15], [0.034, -0.035, 0.15]], [0.15, 0, 1], 0.003);
    mend(c, HEAD, [[-0.095, 0.16, 0.08], [-0.083, 0.13, 0.08], [-0.095, 0.1, 0.08]], [-0.5, 0.25, 1], 0.0032);
    mend(c, HEAD, [[-0.03, 0.02, 0.15], [-0.05, -0.012, 0.15], [-0.04, -0.034, 0.15]], [-0.15, 0, 1], 0.003);
    // Lágrimas de piche.
    for (const s of sides) for (const [x, y, r] of [[0.046, 0.03, 0.013], [0.044, 0.012, 0.011], [0.046, -0.008, 0.0115], [0.044, -0.028, 0.012]] as const) c.stain(HEAD, [s * x, y, 0.155], r, tar, 0.95);
    c.stain(HEAD, [0.05, 0.058, 0.15], 0.036, bruise, 0.7);
    c.stain(HEAD, [-0.05, 0.058, 0.15], 0.036, bruise, 0.7);
    c.stain(HEAD, [0, 0.13, 0.14], 0.05, blood, 0.6);
    c.stain(HEAD, [0.1, 0.0, 0.08], 0.04, blood, 0.85);
    c.stain(HEAD, [-0.1, 0.0, 0.08], 0.04, blood, 0.85);
    c.bake(0.0068, 0.0014, 44, 0.015);
    // ── Mandíbula enorme, solta dos dois lados ────────────────────────────
    for (const s of sides) {
      c.limb(JAW, [[s * 0.112, 0.024, -0.03, 0.021], [s * 0.106, -0.035, 0.005, 0.023], [s * 0.076, -0.068, 0.08, 0.0215], [0, -0.084, 0.13, 0.022]], ivory, { k: 0.016, smooth: 3 });
      c.limb(JAW, [[s * 0.1, -0.002, 0.03, 0.0125], [s * 0.074, -0.036, 0.092, 0.0125], [s * 0.036, -0.047, 0.128, 0.0125], [0, -0.05, 0.138, 0.013]], raw, { k: 0.011, smooth: 3 });
      for (let i = 0; i < 4; i++) c.limb(JAW, [[s * (0.11 - i * 0.008), 0.026, 0.0 + i * 0.024, 0.0055], [s * (0.104 - i * 0.008), -0.028, 0.008 + i * 0.027, 0.01]], i % 2 ? raw : meat, { k: 0.012 });
      mend(c, JAW, [[s * 0.03, -0.055, 0.14], [s * 0.045, -0.08, 0.14], [s * 0.03, -0.1, 0.14]], [s * 0.3, -0.2, 1], 0.003);
    }
    c.mass(JAW, [0, -0.096, 0.115], [0.044, 0.034, 0.032], ivory, { k: 0.02 });
    c.mass(JAW, [0, -0.058, 0.05], [0.074, 0.016, 0.075], meat, { k: 0.02 });
    c.limb(JAW, [[0, -0.048, 0.0, 0.028], [0.004, -0.032, 0.06, 0.025], [0.012, -0.034, 0.12, 0.015]], gut, { k: 0.012, smooth: 3 });
    c.stain(JAW, [0.0, -0.085, 0.14], 0.05, blood, 0.85);
    c.bake(0.0068, 0.0014, 44, 0.013);
    const rnd = dice(0x2ce9);
    for (const row of [0, 1])
      for (const lower of [false, true])
        for (let i = -9; i <= 9; i++) {
          if (rnd() < 0.08) continue;
          const u = i / 9,
            a = u * 1.42,
            x = Math.sin(a) * (0.086 - row * 0.016),
            z = (lower ? 0.052 : 0.072) + Math.cos(a) * (0.074 - row * 0.016),
            l = (0.034 + rnd() * 0.026) * (Math.abs(i) === 3 ? 1.4 : 1) * (1 - 0.3 * Math.abs(u)),
            y = lower ? -0.05 + 0.05 * u * u : -0.052 + 0.012 * u * u,
            d = lower ? 1 : -1,
            lean = (rnd() - 0.5) * 0.014;
          c.fang(lower ? JAW : HEAD, [[x, y - d * 0.01, z, 0.0072], [x + lean * 0.4, y + d * l * 0.55, z + 0.005, 0.006], [x + lean, y + d * l, z - 0.004, 0.001]], rnd() < 0.16 ? gold : rnd() < 0.2 ? nail : tooth, 7);
        }
    for (const s of sides) {
      c.solid(HEAD, knob([s * 0.049, 0.054, 0.1255], 0.0265, 0.0265, 0.0265, 18), gaze);
      c.solid(HEAD, knob([s * 0.05, 0.054, 0.1512], 0.0068, 0.0094, 0.003, 12), pit);
      c.solid(HEAD, knob([s * 0.08, 0.012, 0.119], 0.0155, 0.0155, 0.0155, 14), minor);
      c.solid(HEAD, knob([s * 0.086, 0.012, 0.1332], 0.0036, 0.0056, 0.0022, 9), pit);
    }
    BROW.forEach(([x, y, z, r], i) => {
      c.solid(HEAD, knob([x, y, z], r, r, r, 14), i ? minor : third);
      const n = new T.Vector3(x * 2, 0.35, 1).normalize();
      c.solid(HEAD, knob([x + n.x * r * 0.94, y + n.y * r * 0.94, z + n.z * r * 0.94], r * 0.22, r * 0.4, r * 0.16, 9), pit);
    });
    // ── Cabelo comprido da Kai, encharcado ────────────────────────────────
    c.mass(HEAD, [0, 0.115, -0.045], [0.142, 0.13, 0.145], hair, { k: 0.02 });
    for (const s of sides) c.limb(HEAD, [[0, 0.235, 0.01, 0.018], [s * 0.062, 0.215, 0.05, 0.021], [s * 0.118, 0.14, 0.06, 0.02], [s * 0.14, 0.03, 0.04, 0.022]], hair, { k: 0.02, smooth: 4 });
    c.bake(0.0095, 0.003, 60, 0.02);
    const wild = dice(0x7f21);
    locks.forEach(({ id, l, x, z }, n) => {
      const front = n < 2;
      for (let i = 0; i < (front ? 6 : 8); i++) {
        const w = (i / (front ? 5 : 7) - 0.5) * (front ? 0.075 : 0.12),
          a = Math.atan2(x, z),
          dx = Math.cos(a) * w,
          dz = -Math.sin(a) * w,
          e = l * (0.72 + 0.32 * wild()),
          bend = (wild() - 0.5) * 0.05;
        // Cai por fora dos ombros na frente e colado nas costas atrás.
        c.limb(id, [[dx * 0.9, 0.08, dz * 0.9, 0.02], [dx + Math.sin(a) * 0.012, -0.08, dz + Math.cos(a) * 0.012, 0.0165], [dx * 1.2 + bend + (front ? Math.sign(x) * 0.055 : 0), -e * 0.5, dz * 1.2 + (front ? 0.045 : -0.09), 0.0135], [dx * 1.3 - bend + (front ? Math.sign(x) * 0.05 : 0), -e, dz * 1.3 + (front ? 0.075 : -0.12), 0.003]], hair, { k: 0.011, smooth: 4 });
      }
    });
    c.bake(0.0098, 0.0026, 60, 0.02);
    // Fios soltos colados no rosto molhado, sem tapar os olhos.
    for (const line of [[[-0.04, 0.2, 0.1], [-0.022, 0.13, 0.156], [0.004, 0.06, 0.178], [0.02, -0.01, 0.182], [0.016, -0.12, 0.178]], [[0.06, 0.2, 0.09], [0.09, 0.13, 0.13], [0.104, 0.05, 0.122], [0.094, -0.04, 0.128], [0.1, -0.16, 0.12]], [[-0.075, 0.19, 0.085], [-0.098, 0.12, 0.118], [-0.108, 0.04, 0.112], [-0.1, -0.06, 0.118], [-0.108, -0.2, 0.1]]] as V3[][]) c.solid(HEAD, tube(line, 0.0026, 6, 26), hair);
  }

  /** Armadura rachada, coroa de pregos e auréola de chaves. */
  function armour(c: Clay) {
    for (const [i, s] of sides.entries()) {
      // Couraça de lâminas, estourada na frente: as pontas dobraram para fora.
      for (let n = 0; n < 6; n++) {
        const y = 0.545 - n * 0.082,
          q = Math.sqrt(1 - ((y - 0.33) / 0.42) ** 2),
          from = 0.62 + 0.1 * Math.sin(n * 2.1 + i * 1.3);
        c.solid(CHEST, band(y, 0.1, s * from, s * (2.35 - 0.1 * (n % 2)), 0.315 * q + 0.022 - 0.002 * n, 0.205 * q + 0.022, 0.009, 0.035 + 0.035 * Math.abs(Math.sin(n * 1.7 + i)), 0.02).translate(0, 0, -0.08), n % 3 === 1 ? dull : gold);
        for (const a of [from + 0.32, from + 1.1]) c.solid(CHEST, knob([Math.sin(s * a) * (0.315 * q + 0.034), y - 0.005, Math.cos(a) * (0.205 * q + 0.034) - 0.08], 0.0105, 0.0105, 0.0105, 7), iron);
      }
      // Ombreiras em três lâminas, com a borda virada.
      for (let n = 0; n < 3; n++) {
        const dome = new T.SphereGeometry(1, 26, 8, 0, Math.PI * 2, n ? 0.95 : 0, n ? 0.52 : 1.4),
          w = 0.158 + 0.006 * n,
          pose = (geo: T.BufferGeometry) => geo.scale(w, 0.115, w * 1.08).rotateZ(-s * (0.42 + 0.24 * n)).translate(s * (0.005 + 0.03 * n), 0.012 - 0.06 * n, 0),
          edge = n ? 1.47 : 1.4;
        c.solid(ARM[i], pose(dome), n % 2 ? dull : gold);
        c.solid(ARM[i], pose(new T.TorusGeometry(Math.sin(edge), 0.055, 6, 34).rotateX(Math.PI / 2).translate(0, Math.cos(edge), 0)), n % 2 ? gold : dull);
      }
    }
    for (const [i, s] of sides.entries()) {
      for (let n = 0; n < 5; n++) {
        const a = -0.9 + n * 0.45;
        c.solid(ARM[i], rod([s * 0.03 + s * 0.02 * n, 0.13, Math.sin(a) * 0.1], [s * (0.07 + 0.035 * n), 0.27 + 0.05 * (n % 2), Math.sin(a) * 0.17], 0.0125, 0.0015, 7), n % 2 ? rust : steel);
        c.solid(ARM[i], knob([s * (0.03 + 0.02 * n), 0.135, Math.sin(a) * 0.1], 0.019, 0.011, 0.019, 7), iron);
      }
      // Braçadeira estourada.
      for (const [y, z, r] of [[-0.12, 0.028, 0.092], [-0.3, 0.078, 0.079], [-0.42, 0.112, 0.066]] as const) c.solid(FORE[i], new T.TorusGeometry(r, 0.0165, 7, 26, 5.2).rotateX(Math.PI / 2 - 0.25).rotateY(i ? 2 : 0.6).translate(s * 0.008, y, z), y === -0.3 ? dull : gold);
      for (let n = 0; n < 4; n++) c.solid(FORE[i], rod([s * (0.055 - n * 0.004), -0.14 - n * 0.075, 0.03 + n * 0.022], [s * (0.15 - 0.01 * n), -0.11 - n * 0.075, 0.0 + n * 0.022], 0.0115, 0.0015, 6), steel);
    }
    // Gorjeira e cinto com as chaves menores.
    c.solid(NECK, new T.TorusGeometry(0.125, 0.021, 8, 32).scale(1.05, 0.95, 1).rotateX(Math.PI / 2 - 0.5).translate(0, 0.655, -0.02), gold);
    c.solid(BODY, new T.TorusGeometry(0.245, 0.024, 8, 44).rotateX(Math.PI / 2).scale(1.02, 1.4, 0.78).translate(0, -0.235, -0.05), dull);
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4;
      small(c, BODY, [Math.sin(a) * 0.255, -0.26, -0.05 + Math.cos(a) * 0.2], new T.Vector3(Math.sin(a) * 0.1, -1, Math.cos(a) * 0.1), 0.13 + 0.03 * (i % 3), i % 2 ? rust : gold);
    }
    // Coroa: aro de ferro pregado no crânio, pregos do tamanho de punhais.
    const ring = (geo: T.BufferGeometry) => geo.scale(1, 1.02, 1).rotateX(Math.PI / 2 - 0.14).translate(0, 0.2, -0.015);
    c.solid(HEAD, ring(new T.TorusGeometry(0.146, 0.0125, 8, 40)), gold);
    c.solid(HEAD, ring(new T.TorusGeometry(0.149, 0.0075, 6, 40).translate(0, 0, 0.02)), iron);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2,
        x = Math.sin(a),
        z = Math.cos(a),
        y = 0.2 + 0.02 * z,
        h = i % 2 ? 0.13 : 0.235 + 0.04 * Math.max(0, z);
      c.solid(HEAD, rod([x * 0.144, y - 0.035, z * 0.147 - 0.015], [x * 0.2, y + h, z * 0.205 - 0.03], 0.0105, 0.0012, 7), i % 3 ? steel : rust);
      c.solid(HEAD, rod([x * 0.143, y - 0.045, z * 0.146 - 0.015], [x * 0.143, y - 0.033, z * 0.146 - 0.015], 0.0165, 0.0165, 8), iron);
      // Onde o prego entrou, escorreu.
      if (z > 0.2) c.fang(HEAD, [[x * 0.139, y - 0.04, z * 0.145 - 0.012, 0.0062], [x * 0.139, y - 0.075, z * 0.147 - 0.01, 0.0045], [x * 0.137, y - 0.1 - 0.02 * (i % 2), z * 0.147 - 0.008, 0.0012]], blood, 6);
    }
    // Auréola: um sol de chaves girando devagar atrás da cabeça.
    c.solid(HALO, new T.TorusGeometry(0.36, 0.0125, 8, 72), gold);
    c.solid(HALO, new T.TorusGeometry(0.325, 0.0062, 6, 64), dull);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2,
        d = new T.Vector3(Math.cos(a), Math.sin(a), 0);
      small(c, HALO, [d.x * 0.345, d.y * 0.345, 0], d, i % 2 ? 0.15 : 0.22, i % 4 === 3 ? rust : gold);
    }
    for (const s of sides) c.solid(NECK, tube([[s * 0.07, 0.62, -0.16], [s * 0.12, 0.76, -0.21], [s * 0.16, 0.86, -0.19]], 0.0095, 7), iron);
    c.solid(NECK, rod([0, 0.6, -0.2], [0, 1.0, -0.165], 0.014), iron);
    c.solid(NECK, knob([0, 1.0, -0.155], 0.035, 0.035, 0.02, 12), dull);
    for (let i = 0; i < 3; i++) c.solid(HALO, rod([0, 0, 0], [Math.cos(i * 2.094 + 0.5) * 0.36, Math.sin(i * 2.094 + 0.5) * 0.36, 0], 0.0062), dull);
  }

  /** Chave comum: argola, haste e dentes, apontada para `dir`. */
  function small(c: Clay, id: number, p: V3, dir: T.Vector3, l: number, tone: Tone) {
    const d = dir.clone().normalize(),
      side = new T.Vector3(-d.y, d.x, 0).normalize(),
      q = (k: number, w = 0): V3 => [p[0] + d.x * k + side.x * w, p[1] + d.y * k + side.y * w, p[2] + d.z * k + side.z * w];
    c.solid(id, new T.TorusGeometry(0.0155, 0.0038, 5, 14).translate(...(q(0.012) as [number, number, number])), tone);
    c.solid(id, rod(q(0.026), q(l), 0.0044, 0.0044, 6), tone);
    for (const k of [0.72, 0.9]) c.solid(id, rod(q(l * k), q(l * k, 0.024), 0.0044, 0.0044, 5), tone);
  }

  /** A chave-maça: um metro e meio de ferro com o palhetão sujo de gente. */
  function key(c: Clay) {
    const o = GRIP;
    c.solid(o, rod([0, 0.24, 0], [0, -LENGTH - 0.03, 0], 0.0235, 0.027, 12), iron);
    for (const y of [0.13, -0.13, -0.17, -0.72, -0.76]) c.solid(o, rod([0, y - 0.012, 0], [0, y + 0.012, 0], 0.036, 0.036, 14), gold);
    // Cabo enrolado em couro e cabelo.
    for (let i = 0; i < 11; i++) c.solid(o, new T.TorusGeometry(0.0255, 0.0085, 5, 14).rotateX(Math.PI / 2 + 0.15).translate(0, 0.095 - i * 0.0185, 0), i % 4 ? rag : soaked);
    // Argola em trevo, com um olho no meio.
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 6 + (i * Math.PI * 2) / 3;
      c.solid(o, new T.TorusGeometry(0.066, 0.0165, 8, 24).rotateY(Math.PI / 2).translate(0, 0.335 + Math.sin(a) * 0.075, Math.cos(a) * 0.075), gold);
    }
    c.solid(o, knob([0, 0.335, 0], 0.034, 0.034, 0.034, 14), glow);
    c.solid(o, knob([0.031, 0.335, 0], 0.006, 0.013, 0.013, 9), pit);
    // Palhetão: três blocos com cortes, dos dois lados da haste.
    const block = (y: number, z: number, h: number, w: number, t: number, tone: Tone) => c.solid(o, new T.BoxGeometry(t, h, w).translate(0, y, z), tone);
    block(-LENGTH + 0.06, 0.135, 0.1, 0.24, 0.062, iron);
    block(-LENGTH + 0.06, 0.262, 0.17, 0.05, 0.068, rust);
    block(-LENGTH + 0.21, 0.12, 0.075, 0.2, 0.062, iron);
    block(-LENGTH + 0.225, 0.225, 0.1, 0.045, 0.068, steel);
    block(-LENGTH + 0.06, -0.085, 0.13, 0.13, 0.062, iron);
    block(-LENGTH + 0.2, -0.065, 0.055, 0.1, 0.062, rust);
    c.solid(o, rod([0, -LENGTH - 0.06, 0], [0, -LENGTH + 0.005, 0], 0.033, 0.04, 12), gold);
    for (const [y, z] of [[-LENGTH + 0.06, 0.1], [-LENGTH + 0.06, 0.19], [-LENGTH + 0.21, 0.1]] as const) for (const x of sides) c.solid(o, knob([x * 0.032, y, z], 0.0085, 0.015, 0.015, 8), gold);
    // O que ficou preso nos dentes.
    const y = -LENGTH + 0.14;
    c.mass(o, [0, y, 0.2], [0.043, 0.04, 0.05], meat, { k: 0.02 });
    c.mass(o, [0.012, y - 0.13, 0.25], [0.034, 0.034, 0.045], raw, { k: 0.02 });
    c.limb(o, [[0.02, y, 0.21, 0.025], [0.034, y - 0.07, 0.24, 0.018], [0.036, y - 0.15, 0.3, 0.005]], raw, { k: 0.02, smooth: 3 });
    for (let i = 0; i < 6; i++) c.limb(o, [[0.018, y + 0.01, 0.16 + i * 0.018, 0.006], [0.036, y - 0.05 - 0.01 * i, 0.17 + i * 0.024, 0.0045], [0.034, y - 0.13 - 0.015 * (i % 3), 0.18 + i * 0.028, 0.002]], hair, { k: 0.006, smooth: 3 });
    c.stain(o, [0, y - 0.02, 0.2], 0.07, blood, 0.8);
    c.bake(0.0092, 0.0024, 36, 0.02);
  }

  const chest = f.bones[CHEST],
    neck = f.bones[NECK],
    core2 = f.bones[CORE],
    halo = f.bones[HALO],
    claws = f.bones[CLAW],
    fore = f.bones[FORE[1]],
    elbow = f.place(FORE[1]),
    wrist = new T.Vector3(WRISTS[1][0] - elbow[0], WRISTS[1][1] - elbow[1], WRISTS[1][2] - elbow[2]);
  const strands = locks.map(({ id }) => f.bones[id]);
  let turnHalo = 0;
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.42);
    const still = b.calm ? 0.3 : 1,
      free = b.kill ? 0 : 1,
      omen = b.kill ? b.kill.pose.gate : b.omen;
    neck.rotation.set(rig.head.rotation.x * 0.35 * free, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free);
    const breath = Math.sin(b.t * (1.05 + 1.1 * b.hunt));
    chest.scale.set(1 + 0.02 * breath, 1 + 0.008 * breath, 1 + 0.026 * breath);
    // A brasa bate devagar e incha antes da onda.
    const beat = (b.t * (0.75 + 0.7 * b.hunt + 1.3 * omen)) % 1,
      thump = Math.exp(-(((beat - 0.12) / 0.07) ** 2)) + 0.6 * Math.exp(-(((beat - 0.33) / 0.08) ** 2));
    core2.scale.setScalar(1 + 0.12 * thump + 0.45 * omen + 0.15 * b.snap);
    turnHalo += b.dt * (0.22 + 0.5 * b.hunt + 3.4 * omen) * (b.calm ? 0.5 : 1);
    halo.rotation.z = turnHalo;
    const k = T.MathUtils.clamp(0.3 + 0.08 * Math.sin(b.t * 0.9) - 0.4 * b.hunt - 0.3 * b.wind + 0.7 * b.snap - (b.kill ? 0.3 : 0), -0.25, 1.1);
    f.bones[LEFT.knuckle].rotation.z = 0.7 * k;
    f.bones[LEFT.tip].rotation.z = 0.9 * k;
    f.bones[LEFT.thumb].rotation.z = 0.4 * k;
    claws.rotation.x = 0.1 - 0.3 * b.hunt + 0.05 * Math.sin(b.t * 1.3) * still;
  }
  const settle = () => droop(strands);
  const from0 = f.place(FORE[0]),
    grabs = claw(0, -0.16, 0.04);
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: new T.Vector3(grabs[0] - from0[0], grabs[1] - from0[1], grabs[2] - from0[2]), bend: new T.Vector3(-1, -0.35, -0.3) },
      right: { joints: [f.bones[ARM[1]], fore], tip: wrist.clone().addScaledVector(wrist.clone().normalize(), REACH), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(0, 0.054, 0.17),
    weapon: { grip: f.bones[GRIP], fist: f.bones[FIST], forearm: fore, wrist, arm: wrist.clone().normalize(), reach: REACH, length: LENGTH, clear: CLEAR },
    flex,
    settle,
  };
}
/** Olhos a mais na testa: x, y, z e raio. */
const BROW = [
  [0.0, 0.128, 0.121, 0.019],
  [0.046, 0.138, 0.107, 0.0125],
  [-0.043, 0.128, 0.113, 0.0115],
] as const;
