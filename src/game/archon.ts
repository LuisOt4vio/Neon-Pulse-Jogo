import * as T from "three";
import { Clay, type Tone, type V3 } from "./sculpt";
import { eyeball, flesh, lock, mouth, skull, type Cranium } from "./cadaver";
import { Stride } from "./stride";
import {
  Frame,
  SOLE,
  add,
  band,
  coil,
  dice,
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

// Arconte: a Primeira. Morreu há tanto tempo que virou couro: um corpo colossal,
// seco, que cresceu para fora da armadura de latão. A coroa foi pregada no crânio;
// as órbitas estão vazias, e quem enxerga são os olhos dos outros, enterrados na
// testa. No peito aberto, os rostos das sessões anteriores cercam um coração que
// ainda queima por dentro. Na mão, a chave que tranca tudo: ele a arrasta.

const tones = flesh({ skin: 0x40362a, pale: 0x4c4232, livid: 0x241c1c, rot: 0x2f2d20, raw: 0x3f170e, meat: 0x34100a, gut: 0x43281c, fat: 0x4c3a1f, bone: 0x84744f, gum: 0x1f0f0c, tongue: 0x21100f, iris: 0x3a2e1c }),
  { skin: marble, pale: ivory, livid: bruise, meat, raw, gut, blood, clot, dry, bone, nail, pit, iron, steel, rust, cloth: rag, soaked, black: tar } = tones,
  hair: Tone = { color: 0x060505, channel: -4, finish: [0.7, 0.55] },
  gold: Tone = { color: 0x4f3c18, channel: -1, finish: [0.82, 0.46] },
  dull: Tone = { color: 0x2f2513, channel: -1, finish: [0.6, 0.68] },
  gaze: Tone = { color: 0xd98a1c, channel: 1 },
  ember: Tone = { color: 0xb8560c, channel: 5 },
  glow: Tone = { color: 0x7a3a08, channel: 6 };
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, 0.0055, 0.0142];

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
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    CORE = f.joint(CHEST, 0, 0.33, 0.06),
    HALO = f.joint(NECK, 0, 1.0, -0.14);
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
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
    TOE.push(f.joint(paw, s * 0.242, -1.5 + SOLE + 0.036, 0.185));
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
    clutch = placer(add(at, [0.05, 0, REACH]), new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0)))),
    RIGHT = palm(f, FIST, clutch, shut);

  // ── Cabelo, capa de pele, saia e tripas ─────────────────────────────────
  const locks = MESH.map((a, i) => ({
    a,
    l: [0.6, 0.82, 0.98, 1.1, 1.04, 0.9, 0.66][i],
    id: f.hang(HEAD, add(H, strand(a, 0.075)), [0.06, 0.04, 0.05], 1.02 + 0.07 * i, i * 1.3, Math.cos(a) > 0.2 ? 0.03 : 0.12, Math.cos(a) > 0.2 ? 0.02 : 0.04),
  }));
  const cape = [-0.33, -0.17, 0, 0.17, 0.33].map((x, i) => f.hang(CHEST, [x, 0.56 - Math.abs(x) * 0.1, -0.22 + Math.abs(x) * 0.25], [0.08, 0.04, 0.045], 0.85 + i * 0.09, i * 1.5, 0.35, 0.04));
  const skirt = Array.from({ length: 9 }, (_, i) => {
    const a = 0.45 + (i / 8) * (Math.PI * 2 - 0.9);
    return { a, id: f.hang(BODY, [Math.sin(a) * 0.23, -0.27, -0.05 + Math.cos(a) * 0.17], [0.09, 0.05, 0.05], 1 + (i % 4) * 0.12, i * 1.3, Math.cos(a) > 0.2 ? 0.1 : 0.4, 0.06) };
  });
  const ropes = ([[-0.035, 0.1, 0.3, 0.0275], [0.045, 0.09, 0.4, 0.024], [0.0, 0.12, 0.23, 0.021]] as const).map(([x, z, fall, r], i) => {
    const y = -0.08 - 0.03 * i,
      a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.05 + i * 0.25, i * 2, 0.3, 0.1),
      b = f.hang(a, [x * 1.2, y - fall, z + 0.05], [0.18, 0.1, 0.15], 1.15 + i * 0.25, i * 2 - 0.9, 0.4, 0.16);
    return { a, b, fall, r };
  });

  const face: Cranium = {
    head: HEAD,
    jaw: JAW,
    at: [0, 0.048, 0],
    hinge: HINGE,
    size: [1.2, 1.22, 1.18],
    tones,
    seed: 0x2ce9,
    eyes: ["hollow", "hollow"],
    spark: [gaze, gaze],
    gaunt: 0.78,
    chin: 0.018,
    nose: "bone",
    torn: 2,
    teeth: { long: 1.18, gone: 0.12, bent: 1.2 },
  };
  const wet = mouth(f, face, 0.1, [[-0.036, 0.3], [0.006, 0.46], [0.034, 0.26]]);

  /** Rachadura cheia de ouro, colada na pele. */
  const mend = (c: Clay, id: number, line: V3[], out: V3, r = 0.0028) => {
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
    const c = new Clay(f.from, true);
    // ── Tronco colossal: caixa de costelas forrada de couro ───────────────
    c.mass(CHEST, [0, 0.33, -0.08], [0.295, 0.32, 0.19], marble, { k: 0.1 });
    c.limb(CHEST, [[-0.37, 0.52, -0.06, 0.092], [-0.17, 0.6, -0.11, 0.115], [0.17, 0.6, -0.11, 0.115], [0.37, 0.52, -0.06, 0.092]], marble, { k: 0.08, smooth: 3 });
    c.limb(LOIN, [[0, 0.05, -0.08, 0.17], [0, -0.1, -0.07, 0.128], [0, -0.24, -0.05, 0.15]], marble, { k: 0.09, smooth: 3 });
    c.mass(BODY, [0, -0.3, -0.05], [0.215, 0.13, 0.15], marble, { k: 0.07 });
    for (const s of sides) {
      c.mass(CHEST, [s * 0.4, 0.51, -0.06], [0.085, 0.08, 0.09], marble, { k: 0.06 });
      // Clavícula, escápula e o osso da bacia furando a pele.
      c.limb(CHEST, [[s * 0.05, 0.56, 0.07, 0.02], [s * 0.2, 0.595, 0.055, 0.021], [s * 0.38, 0.585, -0.01, 0.026]], ivory, { k: 0.03, smooth: 3 });
      c.limb(CHEST, [[s * 0.28, 0.5, -0.235, 0.03], [s * 0.2, 0.28, -0.275, 0.034], [s * 0.13, 0.08, -0.235, 0.022]], ivory, { k: 0.05, smooth: 3 });
      c.limb(BODY, [[s * 0.1, -0.24, 0.07, 0.022], [s * 0.19, -0.2, 0.03, 0.028], [s * 0.215, -0.23, -0.07, 0.024]], ivory, { k: 0.04, smooth: 3 });
      for (let i = 0; i < 7; i++) c.limb(CHEST, [[s * 0.2, 0.47 - i * 0.068, 0.1 - i * 0.006, 0.012], [s * 0.285, 0.45 - i * 0.07, 0.0, 0.015], [s * 0.25, 0.47 - i * 0.07, -0.16, 0.013], [s * 0.08, 0.5 - i * 0.07, -0.255, 0.012]], i % 3 ? marble : ivory, { k: 0.03, smooth: 3 });
      // Músculo seco, em feixes, puxado do peito para o ombro.
      for (let i = 0; i < 5; i++) c.limb(CHEST, [[s * (0.17 + 0.012 * i), 0.3 + i * 0.04, 0.125 - i * 0.004, 0.012], [s * (0.25 + 0.012 * i), 0.4 + i * 0.028, 0.105 - i * 0.006, 0.017], [s * 0.36, 0.5 + i * 0.012, 0.03, 0.014]], i % 2 ? raw : marble, { k: 0.018, smooth: 3 });
      for (let i = 0; i < 4; i++) c.limb(LOIN, [[s * (0.09 + i * 0.026), 0.06, 0.075 - i * 0.035, 0.013], [s * (0.075 + i * 0.024), -0.08, 0.055 - i * 0.033, 0.012], [s * (0.09 + i * 0.03), -0.23, 0.075 - i * 0.036, 0.014]], i % 2 ? raw : marble, { k: 0.02, smooth: 3 });
      // Borda do buraco: couro arrebentado que encolheu para fora.
      for (let i = 0; i < 9; i++) {
        const y = 0.55 - i * 0.056,
          x = 0.172 + 0.022 * Math.sin(i * 1.9);
        c.limb(CHEST, [[s * (x + 0.03), y, 0.09, 0.016], [s * x, y - 0.012, 0.118, 0.0105], [s * (x - 0.008 - 0.014 * (i % 2)), y - 0.03, 0.14 + 0.012 * Math.sin(i * 2.7), 0.004]], i % 3 ? marble : raw, { k: 0.018, smooth: 2 });
      }
    }
    for (let i = 0; i < 12; i++) {
      const y = 0.62 - i * 0.075,
        z = -0.262 + 0.05 * Math.abs(y - 0.3);
      c.limb(y > 0 ? CHEST : LOIN, [[0, y, z, 0.027], [0.006 * ((i % 3) - 1), y - 0.026, z - 0.045, 0.0115]], ivory, { k: 0.03 });
    }
    // Peito escancarado e ventre rasgado.
    c.mass(CHEST, [0, 0.33, 0.14], [0.175, 0.24, 0.17], pit, { k: 0.02, cut: true });
    c.mass(LOIN, [0, -0.06, 0.13], [0.07, 0.13, 0.1], pit, { k: 0.02, cut: true });
    c.mass(CHEST, [0, 0.33, -0.02], [0.19, 0.24, 0.035], tar, { k: 0.03 });
    for (let i = 0; i < 10; i++) c.mass(LOIN, [Math.sin(i * 0.63) * 0.062, -0.06 + Math.cos(i * 0.63) * 0.115, 0.075], [0.02, 0.026, 0.026], i % 2 ? gut : raw, { k: 0.022 });
    for (const s of sides)
      for (let i = 0; i < 5; i++) {
        // Costelas quebradas para fora, segurando a carne aberta.
        const y = 0.5 - i * 0.085,
          cutAt = 0.16 + 0.055 * Math.abs(Math.sin(i * 2.3 + s));
        c.limb(CHEST, [[s * 0.12, y + 0.02, 0.0, 0.0125], [s * 0.172, y, 0.08, 0.0128], [s * 0.176, y - 0.012, 0.13, 0.0115], [s * (0.168 - 0.02 * (i % 2)), y - 0.026, cutAt, 0.0085]], bone, { k: 0.012, smooth: 3 });
        c.mass(CHEST, [s * (0.166 - 0.02 * (i % 2)), y - 0.027, cutAt + 0.004], [0.0045, 0.0045, 0.012], clot, { k: 0.002, cut: true });
      }
    c.limb(NECK, [[0, 0.58, -0.09, 0.105], [0, 0.7, -0.01, 0.066], [0, 0.8, 0.065, 0.068]], marble, { k: 0.06, smooth: 3 });
    for (const s of sides)
      for (let i = 0; i < 3; i++) c.limb(NECK, [[s * (0.03 + i * 0.05), 0.59, 0.05 - i * 0.045, 0.014], [s * (0.03 + i * 0.024), 0.7, 0.062 - i * 0.034, 0.0115], [s * (0.046 + i * 0.026), 0.8, 0.13 - i * 0.05, 0.013]], i === 1 ? raw : marble, { k: 0.014, smooth: 3 });
    for (let i = 0; i < 5; i++) c.limb(NECK, [[-0.022, 0.665 + i * 0.026, 0.055 + i * 0.012, 0.008], [0, 0.66 + i * 0.026, 0.068 + i * 0.013, 0.0095], [0.022, 0.665 + i * 0.026, 0.055 + i * 0.012, 0.008]], ivory, { k: 0.01, smooth: 2 });
    mend(c, CHEST, [[-0.36, 0.62, 0], [-0.28, 0.56, 0], [-0.22, 0.5, 0]], [-0.2, 0.7, 1]);
    mend(c, CHEST, [[0.28, 0.1, 0], [0.22, 0.18, 0], [0.25, 0.32, 0]], [0.7, 0, 1]);
    mend(c, CHEST, [[-0.25, 0.45, -0.3], [-0.1, 0.25, -0.3], [-0.16, 0.05, -0.3]], [0, 0, -1]);
    mend(c, CHEST, [[0.2, 0.5, -0.3], [0.13, 0.3, -0.3], [0.22, 0.12, -0.3]], [0, 0, -1]);
    c.stain(CHEST, [0, 0.32, 0.12], 0.19, clot, 0.6);
    c.stain(CHEST, [0.3, 0.3, 0.0], 0.13, bruise, 0.85);
    c.stain(CHEST, [-0.28, 0.2, -0.05], 0.14, tar, 0.75);
    c.stain(CHEST, [0.12, 0.45, -0.27], 0.14, tones.rot, 0.7);
    c.stain(CHEST, [-0.2, 0.1, -0.26], 0.12, bruise, 0.7);
    c.stain(LOIN, [0, -0.1, 0.12], 0.14, dry, 0.85);
    c.stain(BODY, [0, -0.33, 0.08], 0.2, dry, 0.9);
    c.stain(NECK, [0, 0.72, 0.07], 0.07, dry, 0.7);
    c.bake(0.0125, 0.0012, 17, 0.05);

    core(c);
    head(c);

    // ── Braços ────────────────────────────────────────────────────────────
    sides.forEach((s, i) => {
      c.limb(ARM[i], [[0, 0, 0, 0.082], [s * 0.035, -0.12, -0.008, 0.076], [s * 0.09, -0.34, -0.022, 0.054], [s * 0.13, -0.52, -0.03, 0.057]], marble, { k: 0.04, smooth: 4 });
      for (let n = 0; n < 5; n++) {
        // Cordões de músculo seco, do ombro ao cotovelo.
        const a = -1.1 + n * 0.62;
        c.limb(ARM[i], [[Math.sin(a) * 0.055, -0.02, Math.cos(a) * 0.062, 0.016], [s * 0.05 + Math.sin(a) * 0.058, -0.2, -0.012 + Math.cos(a) * 0.062, 0.021 - 0.002 * n], [s * 0.115 + Math.sin(a) * 0.034, -0.46, -0.026 + Math.cos(a) * 0.036, 0.0105]], n % 2 === i ? raw : marble, { k: 0.016, smooth: 3 });
      }
      c.mass(FORE[i], [0, 0.004, -0.03], [0.052, 0.058, 0.05], ivory, { k: 0.03 });
      c.limb(FORE[i], [[0, 0, 0, 0.054], [s * 0.005, -0.14, 0.032, 0.057], [s * 0.01, -0.34, 0.09, 0.041], [s * 0.015, -0.48, 0.13, 0.04]], marble, { k: 0.034, smooth: 3 });
      for (let n = 0; n < 4; n++) {
        const a = -0.9 + n * 0.62;
        c.limb(FORE[i], [[Math.sin(a) * 0.04, -0.05, 0.012 + Math.cos(a) * 0.045, 0.014], [Math.sin(a) * 0.044, -0.2, 0.05 + Math.cos(a) * 0.04, 0.0135], [Math.sin(a) * 0.022, -0.44, 0.12 + Math.cos(a) * 0.03, 0.0075]], n % 2 ? marble : ivory, { k: 0.014, smooth: 3 });
      }
      if (i) {
        c.mass(FORE[i], [0.045, -0.24, 0.085], [0.03, 0.12, 0.036], clot, { k: 0.018, cut: true });
        c.limb(FORE[i], [[0.026, -0.11, 0.055, 0.0165], [0.028, -0.24, 0.078, 0.0135], [0.018, -0.38, 0.112, 0.0165]], bone, { k: 0.01, smooth: 2 });
      }
      mend(c, ARM[i], [[s * 0.03, -0.05, 0.1], [s * 0.1, -0.2, 0.1], [s * 0.07, -0.42, 0.1]], [s * 0.3, 0, 1]);
      c.stain(ARM[i], [s * 0.12, -0.3, 0.02], 0.12, bruise, 0.9);
      c.stain(ARM[i], [s * 0.05, -0.1, 0.1], 0.09, i ? clot : tones.rot, 0.7);
      c.stain(FORE[i], [0, -0.42, 0.12], 0.13, i ? blood : tar, 0.85);
      // ── Pernas ──────────────────────────────────────────────────────────
      c.limb(LEG[i], [[0, 0.03, 0, 0.12], [s * 0.015, -0.2, 0.045, 0.094], [s * 0.04, -0.45, 0.095, 0.066], [s * 0.045, -0.59, 0.115, 0.068]], marble, { k: 0.05, smooth: 3 });
      for (let n = 0; n < 6; n++) {
        const a = -1.5 + n * 0.6;
        c.limb(LEG[i], [[Math.sin(a) * 0.085, -0.04, Math.cos(a) * 0.09, 0.02], [s * 0.02 + Math.sin(a) * 0.078, -0.28, 0.06 + Math.cos(a) * 0.076, 0.022], [s * 0.044 + Math.sin(a) * 0.04, -0.54, 0.11 + Math.cos(a) * 0.045, 0.0115]], n % 3 === i ? raw : marble, { k: 0.018, smooth: 3 });
      }
      c.mass(SHIN[i], [0, 0.004, 0.036], [0.054, 0.06, 0.044], ivory, { k: 0.034 });
      c.limb(SHIN[i], [[0, 0, 0, 0.058], [0, -0.17, -0.05, 0.062], [0, -0.4, -0.08, 0.042], [0, -0.6, -0.105, 0.044]], marble, { k: 0.04, smooth: 3 });
      // Canela: o osso na flor da pele e a panturrilha em cordas.
      c.limb(SHIN[i], [[0, -0.05, 0.05, 0.022], [0, -0.28, -0.012, 0.02], [0, -0.56, -0.068, 0.018]], ivory, { k: 0.022, smooth: 3 });
      for (const e of sides) c.limb(SHIN[i], [[e * 0.035, -0.04, -0.045, 0.018], [e * 0.034, -0.2, -0.098, 0.026], [e * 0.012, -0.5, -0.135, 0.0115]], e > 0 ? raw : marble, { k: 0.02, smooth: 3 });
      mend(c, SHIN[i], [[-0.02, -0.08, 0.1], [0.02, -0.25, 0.1], [-0.015, -0.45, 0.1]], [0, 0, 1]);
      mend(c, LEG[i], [[s * 0.06, -0.15, 0.2], [s * 0.02, -0.32, 0.2], [s * 0.07, -0.5, 0.2]], [s * 0.2, 0, 1]);
      c.stain(LEG[i], [s * 0.02, -0.2, 0.12], 0.15, dry, 0.8);
      c.stain(SHIN[i], [0, -0.35, -0.02], 0.13, bruise, 0.85);
      const id = PAW[i],
        o = add(f.place(id), [-f.place(TOE[i])[0], -f.place(TOE[i])[1], -f.place(TOE[i])[2]]),
        on = (x: number, y: number, z: number): V3 => [x + o[0], y + o[1], z + o[2]];
      c.limb(id, [[0, 0.03, 0, 0.055], [0, SOLE + 0.06, -0.04, 0.056]], marble, { k: 0.034 });
      c.limb(id, [[0, -0.01, 0.01, 0.056], [s * 0.004, SOLE + 0.066, 0.12, 0.051], [s * 0.012, SOLE + 0.042, 0.22, 0.044]], marble, { k: 0.036, smooth: 3 });
      for (let n = 0; n < 5; n++) {
        const x = s * (-0.054 + n * 0.028),
          l = 0.085 - n * 0.009;
        c.limb(TOE[i], [[...on(x, SOLE + 0.036, 0.205), 0.0215], [...on(x * 1.15, SOLE + 0.038, 0.215 + l * 0.5), 0.0178], [...on(x * 1.25, SOLE + 0.018, 0.215 + l), 0.0148]], n % 2 ? ivory : marble, { k: 0.008, smooth: 2 });
        c.limb(id, [[s * (-0.016 + n * 0.008), SOLE + 0.105, 0.05, 0.008], [x, SOLE + 0.066, 0.19, 0.0085]], marble, { k: 0.012 });
        // Unhas que continuaram crescendo.
        c.fang(TOE[i], [[...on(x * 1.25, SOLE + 0.028, 0.205 + l), 0.0112], [...on(x * 1.3, SOLE + 0.026, 0.236 + l), 0.0085], [...on(x * 1.38, SOLE + 0.008, 0.262 + l), 0.002]], nail, 6);
      }
      c.stain(TOE[i], on(0, SOLE + 0.03, 0.25), 0.11, tar, 0.8);
      c.stain(id, [0, SOLE + 0.03, 0.2], 0.1, dry, 0.75);
    });
    c.bake(0.0115, 0.0011, 23, 0.034);
    const skin = { skin: marble, dark: bruise, nail, blood: dry };
    hand(c, LEFT, f.from, claw, open, skin);
    hand(c, RIGHT, f.from, clutch, shut, { ...skin, dark: ivory });
    // Toco do pulso, para o punho girar sem abrir fresta.
    c.mass(FIST, [0.045, 0, REACH + 0.012], [0.052, 0.05, 0.055], marble, { k: 0.02 });
    c.stain(CLAW, [0, -0.26, 0.05], 0.14, tar, 0.8);
    c.bake(0.0078, 0.0008, 40, 0.017);

    // ── Panos, pele e tripas ──────────────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.07, -0.06], [s * 0.04, 0.0, 0.035], [-s * 0.035, -fall * 0.45, 0.08], [0.01, -fall, 0.05]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.06, -0.11, 0.0], [0, -0.23, 0.01], [-s * 0.06, -0.14, 0.035], [-s * 0.065, 0.0, 0.03]], r * 0.92, gut);
      c.limb(b, [[0, -0.24, 0.01, 0.014], [0.004, -0.4, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.16, 0.01], 0.08, clot, 0.75);
      c.stain(a, [0, -fall * 0.5, 0.05], 0.06, dry, 0.8);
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
    c.bake(0.0145, 0.0022, 22, 0.034);
    armour(c);
    key(c);
    wet.carve(c);
    return c.finish();
  }

  /** O peito: o coração que queima e quem veio antes, presos na mesma carne. */
  function core(c: Clay) {
    const others = [ivory, marble, { ...tones.skin, color: 0x3a2a20 }, ivory, tones.rot, marble];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52,
        x = Math.sin(a),
        y = Math.cos(a);
      visage(c, CHEST, [x * 0.118, 0.33 + y * 0.163, 0.04], [x * 0.22, y * 0.2, 1], 0.8, { skin: others[i], hollow: pit, blood: clot }, (i % 2 ? 0.28 : -0.22) + x * 0.2, 0.012);
      c.limb(CHEST, [[x * 0.05, 0.33 + y * 0.06, 0.01, 0.014], [x * 0.1, 0.33 + y * 0.12, 0.004, 0.016], [x * 0.15, 0.33 + y * 0.2, 0.01, 0.016]], raw, { k: 0.02 });
    }
    c.bake(0.0058, 0.0006, 44, 0.02);
    // Coração seco, partido em gretas por onde aparece a brasa.
    c.mass(CORE, [0.004, 0.008, 0.012], [0.044, 0.047, 0.036], clot, { k: 0.012 });
    c.mass(CORE, [-0.01, -0.03, 0.016], [0.031, 0.036, 0.029], meat, { k: 0.02 });
    c.mass(CORE, [0.026, 0.036, 0.006], [0.022, 0.02, 0.022], clot, { k: 0.014 });
    const rnd = dice(0x3c1d);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + rnd() * 0.5,
        w = (rnd() - 0.5) * 0.9,
        r = 0.0045 + 0.005 * rnd(),
        to = 0.2 + 0.7 * rnd();
      c.limb(CORE, [[Math.cos(a) * 0.15, Math.sin(a) * 0.19, -0.03, r], [Math.cos(a + w * 0.3) * 0.09, Math.sin(a + w * 0.3) * 0.11, -0.015, r * 1.2], [Math.cos(a) * 0.045, Math.sin(a) * 0.05, 0.02, r], [Math.cos(a + w) * 0.04 * to, Math.sin(a + w) * 0.045 * to, 0.05, r * 0.5]], i % 3 ? raw : gut, { k: 0.008, smooth: 3 });
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 0.93 + 0.4,
        b = a + 0.7 + 0.5 * rnd();
      c.limb(CORE, [[Math.cos(a) * 0.036, Math.sin(a) * 0.042 - 0.004, 0.036, 0.002], [Math.cos((a + b) / 2) * 0.018, Math.sin((a + b) / 2) * 0.02 - 0.004, 0.048, 0.0034], [Math.cos(b) * 0.034, Math.sin(b) * 0.04 - 0.004, 0.036, 0.0016]], pit, { k: 0.003, cut: true, smooth: 3 });
    }
    c.bake(0.0052, 0.0005, 48, 0.012);
    c.solid(CORE, knob([0.002, 0.002, 0.012], 0.0375, 0.041, 0.0325, 18), ember);
    c.solid(CORE, knob([-0.009, -0.028, 0.016], 0.026, 0.03, 0.0255, 16), glow);
  }

  function head(c: Clay) {
    const m = skull(c, {
        ...face,
        crown: (c, m) => {
          // Testa funda, rachada, com os olhos dos outros enterrados nela.
          for (const [x, y, z, r] of BROW) {
            const out: V3 = [x * 6, 0.45, 1];
            c.mass(HEAD, m.p(x, y, z), [r * 1.6, r * 1.34, r * 1.36], bruise, { k: 0.014 });
            c.mass(HEAD, add(m.p(x, y, z), [out[0] * r * 0.8, out[1] * r * 0.8, r * 1.15]), [r * 0.94, r * 0.46, r * 1.25], blood, { k: 0.0035, cut: true, turn: [-0.4, x * 5, x * 7] });
            c.stain(HEAD, m.p(x, y, z + 0.012), r * 2.1, bruise, 0.85);
          }
          for (const s of sides) for (let n = 0; n < 3; n++) c.limb(HEAD, [m.b(s * (0.052 + n * 0.012), 0.062 + n * 0.004, 0.1 - n * 0.013, 0.0014), m.b(s * (0.06 + n * 0.012), 0.1, 0.09 - n * 0.013, 0.0018), m.b(s * (0.056 + n * 0.014), 0.135, 0.072 - n * 0.012, 0.0012)], bruise, { k: 0.006, cut: true, smooth: 2 });
          for (let n = 0; n < 6; n++) c.stain(HEAD, m.p((n % 2 ? 1 : -1) * (0.03 + 0.012 * n), 0.155 - 0.006 * n, 0.07 - 0.01 * n), 0.03, n % 3 ? dry : tar, 0.7);
        },
      }),
      { p } = m;
    BROW.forEach(([x, y, z, r], i) => {
      eyeball(c, HEAD, p(x, y + 0.001, z), r, ([[0.1, -0.1, 1], [0.5, 0.2, 1], [-0.45, -0.25, 1], [0.3, -0.35, 1]] as V3[])[i], tones, 0.34 + 0.06 * i);
    });
    mend(c, HEAD, [p(0.076, 0.13, 0.08), p(0.082, 0.09, 0.08), p(0.08, 0.05, 0.08)], [0.6, 0.1, 1], 0.0022);
    mend(c, HEAD, [p(-0.05, -0.02, 0.12), p(-0.062, -0.036, 0.12), p(-0.075, -0.03, 0.12)], [-0.3, 0, 1], 0.002);
    // ── Cabelo comprido, encharcado, colado no couro que sobrou ───────────
    const wild = dice(0x7f21);
    for (let i = 0; i < 44; i++) {
      const a = -5.25 + (i / 43) * 4.2,
        sx = Math.sin(a),
        sz = Math.cos(a);
      lock(c, HEAD, [p(sx * 0.03, 0.189, sz * 0.045 - 0.03), p(sx * 0.082, 0.155, sz * 0.108 - 0.028), p(sx * 0.106, 0.09, sz * 0.138 - 0.026), p(sx * 0.109, 0.055, sz * 0.141 - 0.026)], hair, 700 + i, { n: 11, wide: 0.0145, thin: 0.0013, tip: 0.9 });
    }
    locks.forEach(({ a, id, l }, n) => {
      const [x0, y0, z0] = strand(a, 0.075);
      for (let i = 0; i < 6; i++) {
        const b = a + (i / 5 - 0.5) * 0.62,
          e = l * (0.74 + 0.3 * wild()),
          bend = (wild() - 0.5) * 0.06,
          q = strand(b, 0.1),
          x = q[0] - x0,
          z = q[2] - z0,
          front = Math.cos(b) > 0.2,
          ox = Math.sin(b),
          oz = Math.cos(b);
        // Na frente cai por fora dos ombros; atrás, colado nas costas.
        lock(c, id, [[x, q[1] - y0, z], [x + ox * 0.012, -0.09, z + oz * 0.012], [x + bend + (front ? ox * 0.05 : 0), -e * 0.5, z + (front ? 0.008 : -0.05)], [x - bend + (front ? ox * 0.03 : 0), -e, z + (front ? 0.02 : -0.075)]], hair, 900 + n * 10 + i, { n: 13, wide: 0.015, thin: 0.0013, tip: 0.35 });
      }
    });
    // Fios soltos colados no rosto molhado.
    for (const line of [[[0.05, 0.16, 0.09], [0.076, 0.09, 0.112], [0.084, 0.02, 0.1], [0.08, -0.06, 0.104], [0.086, -0.17, 0.1]], [[-0.06, 0.155, 0.085], [-0.082, 0.09, 0.1], [-0.09, 0.02, 0.094], [-0.083, -0.06, 0.1], [-0.09, -0.2, 0.09]]] as V3[][]) lock(c, HEAD, line.map(([x, y, z]) => p(x, y, z)), hair, 990 + Math.round(line[0][0] * 100), { n: 7, wide: 0.007, thin: 0.0011, tip: 0.5 });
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
    const ring = (geo: T.BufferGeometry) => geo.scale(1, 1.02, 1).rotateX(Math.PI / 2 - 0.14).translate(0, 0.196, -0.03);
    c.solid(HEAD, ring(new T.TorusGeometry(0.146, 0.0125, 8, 40)), gold);
    c.solid(HEAD, ring(new T.TorusGeometry(0.149, 0.0075, 6, 40).translate(0, 0, 0.02)), iron);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2,
        x = Math.sin(a),
        z = Math.cos(a),
        y = 0.196 + 0.02 * z,
        h = i % 2 ? 0.13 : 0.235 + 0.04 * Math.max(0, z);
      c.solid(HEAD, rod([x * 0.144, y - 0.035, z * 0.147 - 0.03], [x * 0.2, y + h, z * 0.205 - 0.045], 0.0105, 0.0012, 7), i % 3 ? steel : rust);
      c.solid(HEAD, rod([x * 0.143, y - 0.045, z * 0.146 - 0.03], [x * 0.143, y - 0.033, z * 0.146 - 0.03], 0.0165, 0.0165, 8), iron);
      // Onde o prego entrou, escorreu.
      if (z > 0.2) c.fang(HEAD, [[x * 0.139, y - 0.04, z * 0.145 - 0.027, 0.0042], [x * 0.137, y - 0.075, z * 0.146 - 0.025, 0.0034], [x * 0.133, y - 0.1 - 0.02 * (i % 2), z * 0.144 - 0.024, 0.001]], blood, 6);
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
  // Procissão: passos enormes e lentos, o peso todo de uma perna para a outra e a
  // cabeça sempre erguida. O braço da chave vai morto, puxado para trás.
  const stride = new Stride(f, rig, { chest: CHEST, loin: LOIN, leg: LEG, shin: SHIN, paw: PAW, toe: TOE }, {
    side: 0.235, ankle: -SOLE, ball: 0.2, heel: 0.1, lame: 1, limp: 0.22,
    lean: [0.02, 0.045, 0.13], chest: [0.03, 0.04, 0.12], prey: 0.12, low: [0.0, 0.01, 0.045],
    over: 0.07, roll: 0.13, hip: 0.15, shoulder: 0.2, jolt: 1.1, heave: 1.1, idle: 0.8, knee: 0.14, nod: 0.7,
    arms: [
      { hang: [0.05, 0.05, -0.05], out: [0.15, 0.17, 0.2], bend: [-0.18, -0.26, -0.55], swing: 0.3, late: 0.14, grope: 1 },
      { hang: [0.16, 0.22, 0.14], out: [0.1, 0.15, 0.15], bend: [-0.28, -0.3, -0.36], swing: 0.1 },
    ],
  });
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.42);
    const still = b.calm ? 0.3 : 1,
      free = b.kill ? 0 : 1,
      omen = b.kill ? b.kill.pose.gate : b.omen;
    neck.rotation.set(rig.head.rotation.x * 0.35 * free, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free);
    const breath = Math.sin(b.air);
    chest.scale.set(1 + 0.02 * breath, 1 + 0.008 * breath, 1 + 0.026 * breath);
    // A brasa bate devagar e incha antes da onda.
    const beat = (b.t * (0.75 + 0.7 * b.hunt + 1.3 * omen)) % 1,
      thump = Math.exp(-(((beat - 0.12) / 0.07) ** 2)) + 0.6 * Math.exp(-(((beat - 0.33) / 0.08) ** 2));
    core2.scale.setScalar(1 + 0.12 * thump + 0.45 * omen + 0.15 * b.snap);
    turnHalo += b.dt * (0.22 + 0.5 * b.hunt + 3.4 * omen) * (b.calm ? 0.5 : 1);
    halo.rotation.z = turnHalo;
    // As coxas empurram os panos que estão na frente delas.
    for (const { a, id } of skirt) {
      const i = Math.sin(a) > 0 ? 1 : 0,
        thigh = stride.thigh[i] * Math.min(1, Math.abs(Math.sin(a)) * 2.4),
        p = f.bones[id].rotation;
      if (Math.cos(a) > 0.05) p.x = Math.min(p.x, thigh * 0.92);
      else if (Math.cos(a) < -0.05) p.x = Math.max(p.x, thigh * 0.85);
      p.z += Math.sin(a) * 0.3 * Math.max(0, -thigh);
    }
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
    gaze: new T.Vector3(0, 0.05, 0.14),
    rooted: true,
    gait: stride.gait,
    walk: (b) => void stride.walk(b),
    tread: (b) => stride.tread(b),
    weapon: { grip: f.bones[GRIP], fist: f.bones[FIST], forearm: fore, wrist, arm: wrist.clone().normalize(), reach: REACH, length: LENGTH, clear: CLEAR },
    flex,
    settle,
  };
}
/** Em que ângulo da cabeça cada mecha nasce (0 é a testa). */
const MESH = [-1.12, -1.75, -2.4, -3.14, -3.88, -4.53, -5.16];
const strand = (a: number, y: number): V3 => [Math.sin(a) * 0.13, 0.048 + y * 1.22, Math.cos(a) * 0.166 - 0.031];
/** Olhos dos outros na testa: x, y, z do crânio-padrão e o raio. */
const BROW = [
  [0.006, 0.07, 0.106, 0.0165],
  [0.046, 0.082, 0.085, 0.0125],
  [-0.036, 0.09, 0.088, 0.0115],
  [0.016, 0.106, 0.086, 0.0092],
] as const;
