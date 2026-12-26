import * as T from "three";
import type { Maul } from "./maul";
import { onStage, type Stage } from "./mauler";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { flesh, lock, mapped, mouth, skull, type Cranium } from "./cadaver";
import { Stride } from "./stride";
import {
  Frame,
  SOLE,
  add,
  cast,
  coil,
  dice,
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
// máscara, grampeado sobre a própria cara esfolada: por baixo dele não há pele nem
// pálpebra, só músculo e dois olhos de gente que não piscam. O gravador de rolo
// enterrado no peito guarda as vozes que ele repete pela corneta do ombro. Na mão
// direita, a tesoura de tosquia; na esquerda, um bisturi amarrado em cada dedo.

const tones = flesh({ skin: 0x55504a, pale: 0x5a554c, livid: 0x2c2228, rot: 0x35362a, raw: 0x4e130c, meat: 0x430e09, gut: 0x4d2c22, white: 0x857b6c, iris: 0x33281c }),
  { skin: pale, livid: bruise, meat, raw, gut, bile, blood, clot, dry, bone, nail, pit, steel, iron, rust, leather, soaked, fat, wool: thread } = tones,
  face: Tone = { color: 0x6e655b, finish: [0, 0.52] },
  tan: Tone = { color: 0x3d2f24, finish: [0, 0.58] },
  sallow: Tone = { color: 0x544d33, finish: [0, 0.55] },
  ash: Tone = { color: 0x37353a, finish: [0, 0.6] },
  lips: Tone = { color: 0x35191a, finish: [0, 0.4] },
  hair: Tone = { color: 0x030302, channel: -4, finish: [0.7, 0.6] },
  brass: Tone = { color: 0x4d4020, channel: -1, finish: [0.6, 0.55] },
  rag: Tone = { color: 0x252523, channel: -4, finish: [0, 0.95] },
  ribbon: Tone = { color: 0x120d0a, channel: -1, finish: [0.3, 0.25] },
  /** O fundo do olho devolvendo a luz, como o de bicho no escuro. */
  shine: Tone = { color: 0x7f8f78, channel: 1 },
  dial: Tone = { color: 0x2f6a3e, channel: 3 };
/** O esfolado: a mesma cabeça, com músculo no lugar da pele. */
const flayed = { ...tones, skin: { color: 0x34100b, finish: [0, 0.42] }, pale: { color: 0x47241a, finish: [0, 0.38] }, livid: { color: 0x2c0a09, finish: [0, 0.3] }, rot: tones.clot } as typeof tones;
/** Em que ângulo da cabeça cada mecha nasce (0 é a testa). */
const MESH = [-0.95, -1.55, -2.2, -2.85, -3.5, -4.15];
/** Ponto do couro cabeludo onde o cabelo passa a cair solto. */
const strand = (a: number, y: number): V3 => [Math.sin(a) * 0.099 + 0.0035, 0.041 + y * 1.02, Math.cos(a) * 0.146 - 0.018];
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, 0.0093, 0.0118];

export function mimic(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.62, 0.12];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.06, -0.06, true),
    LOIN = f.joint(BODY, 0, -0.18, -0.04, true),
    NECK = f.joint(CHEST, 0, 0.44, -0.05, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    MASK = f.joint(HEAD, ...H, H),
    // Mechas em volta da cabeça, cada uma presa na altura da têmpora.
    LOCKS = MESH.map((a, i) => f.hang(MASK, add(H, strand(a, 0.1)), [0.05, 0.04, 0.06], 1.5, i * 1.3, 0.2, 0.05, H)),
    DECK = f.joint(CHEST, 0.015, 0.235, 0.075),
    REELS = [-1, 1].map((s) => f.joint(DECK, 0.015 + s * 0.041, 0.25, 0.104)),
    HORN = f.joint(CHEST, -0.2, 0.47, -0.11);
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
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
    TOE.push(f.joint(paw, s * 0.155, -1.485 + SOLE + 0.03, 0.13));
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
  const ropes = ([[0.01, -0.13, 0.085, 0.24, 0.026], [-0.035, -0.2, 0.08, 0.3, 0.0225]] as const).map(([x, y, z, fall, r], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.3 + i * 0.3, i * 2.1, 0.3, 0.1),
      b = f.hang(a, [x + 0.02 - i * 0.03, y - fall, z + 0.04], [0.18, 0.1, 0.15], 1.4 + i * 0.3, i * 2.1 - 0.9, 0.4, 0.16);
    return { a, b, fall, r };
  });
  const tapes = [-0.05, 0.03, 0.075].map((x, i) => f.hang(DECK, [x, 0.19, 0.105], [0.14, 0.2, 0.16], 1.9 + i * 0.35, i * 2.3, 0.4, 0.1));
  const faces = ([[-0.155, 0.02, 0.4], [0.06, 0.1, 2.2], [0.17, 0.0, 3.7]] as const).map(([x, z, p]) => f.hang(BODY, [x, -0.265, z], [0.1, 0.16, 0.08], 1.5, p, 0.4, 0.05));

  const under: Cranium = {
    head: HEAD,
    jaw: JAW,
    at: [0, 0.045, 0],
    hinge: HINGE,
    size: [0.9, 1.02, 0.98],
    tones: flayed,
    seed: 0x51ed,
    eyes: ["alive", "alive"],
    spark: [shine, shine],
    gaunt: 0.75,
    nose: "bone",
    torn: 2,
    teeth: { long: 1.05, gone: 0.05, bent: 0.8 },
  };
  const wet = mouth(f, under, 0.11, [[-0.034, 0.26], [0.002, 0.4], [0.03, 0.3]]);

  function carve() {
    const c = new Clay(f.from, true);
    // ── Tronco costurado ──────────────────────────────────────────────────
    c.mass(CHEST, [0, 0.21, -0.07], [0.19, 0.27, 0.13], pale, { k: 0.07 });
    c.limb(CHEST, [[-0.24, 0.43, -0.06, 0.068], [-0.1, 0.46, -0.09, 0.075], [0.1, 0.42, -0.09, 0.075], [0.24, 0.37, -0.06, 0.068]], pale, { k: 0.055, smooth: 3 });
    c.limb(LOIN, [[0, 0.02, -0.06, 0.125], [0.02, -0.12, -0.05, 0.112], [0, -0.24, -0.05, 0.12]], pale, { k: 0.07, smooth: 3 });
    c.mass(BODY, [0, -0.29, -0.05], [0.155, 0.11, 0.115], rag, { k: 0.04 });
    for (const s of sides) {
      const up = s < 0 ? 0.43 : 0.37;
      c.mass(CHEST, [s * 0.222, up + 0.012, -0.065], [0.056, 0.05, 0.062], s < 0 ? tan : pale, { k: 0.05 });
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
    // Cada remendo morreu de um jeito.
    c.stain(CHEST, [-0.1, 0.36, 0.05], 0.05, bruise, 0.6);
    c.stain(CHEST, [0.15, 0.12, 0.05], 0.06, tones.rot, 0.6);
    c.stain(CHEST, [0, 0.3, -0.2], 0.1, dry, 0.6);
    for (let i = 0; i < 9; i++) c.stain(LOIN, [0.05 * Math.sin(i * 2.4), 0.03 - i * 0.032, 0.075], 0.028, i % 2 ? clot : dry, 0.9);
    c.bake(0.0098, 0.001, 22, 0.036);

    head(c);
    mask(c);

    // ── Braços: cada pedaço de uma pessoa ─────────────────────────────────
    sides.forEach((s, i) => {
      const [top, low] = s < 0 ? [tan, pale] : [pale, sallow];
      c.limb(ARM[i], [[-s * 0.004, 0.008, 0, 0.047], [s * 0.02, -0.075, -0.004, 0.05], [s * 0.042, -0.17, -0.013, 0.041], [s * 0.08, -0.33, -0.03, 0.033]], top, { k: 0.024, smooth: 4 });
      // O osso do ombro aponta por baixo da pele.
      c.mass(ARM[i], [s * 0.022, 0.036, 0.004], [0.022, 0.014, 0.024], top, { k: 0.022 });
      c.limb(ARM[i], [[s * 0.012, -0.03, 0.036, 0.009], [s * 0.046, -0.17, 0.018, 0.011], [s * 0.074, -0.3, 0.0, 0.008]], top, { k: 0.018, smooth: 3 });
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
      const id = PAW[i],
        o = add(f.place(id), [-f.place(TOE[i])[0], -f.place(TOE[i])[1], -f.place(TOE[i])[2]]),
        on = (x: number, y: number, z: number): V3 => [x + o[0], y + o[1], z + o[2]],
        own = i ? tan : pale;
      c.limb(id, [[0, 0.02, 0, 0.032], [0, SOLE + 0.048, -0.032, 0.036]], own, { k: 0.024 });
      for (const e of [-1, 1]) c.mass(id, [e * 0.028, 0.004, -0.002], [0.016, 0.019, 0.018], own, { k: 0.015 });
      c.limb(id, [[0, -0.02, 0.01, 0.033], [s * 0.004, SOLE + 0.052, 0.09, 0.03], [s * 0.01, SOLE + 0.03, 0.155, 0.026]], own, { k: 0.026, smooth: 3 });
      for (let n = 0; n < 4; n++) c.limb(id, [[s * (-0.014 + n * 0.01), SOLE + 0.076, 0.05, 0.0055], [s * (-0.024 + n * 0.018), SOLE + 0.05, 0.15, 0.0058]], own, { k: 0.009 });
      // Dedos num osso próprio: dobram quando ele empurra o chão.
      for (let n = 0; n < 5; n++) {
        const x = s * (-0.034 + n * 0.018),
          l = 0.07 - n * 0.008;
        c.limb(TOE[i], [[...on(x, SOLE + 0.028, 0.15), 0.0145], [...on(x * 1.2, SOLE + 0.03, 0.165 + l * 0.5), 0.0125], [...on(x * 1.3, SOLE + 0.013, 0.165 + l), 0.0108]], own, { k: 0.006, smooth: 2 });
        c.solid(TOE[i], knob(on(x * 1.3, SOLE + 0.0215, 0.168 + l), 0.0072, 0.0024, 0.0085, 8), nail);
      }
      c.stain(TOE[i], on(0, SOLE + 0.02, 0.22), 0.08, dry, 0.85);
      c.stain(id, [0, SOLE + 0.02, 0.2], 0.08, blood, 0.85);
    });
    c.bake(0.0088, 0.0009, 28, 0.026);

    hand(c, LEFT, f.from, place[0], open, { skin: pale, dark: ash, nail, blood });
    hand(c, RIGHT, f.from, place[1], held, { skin: sallow, dark: tan, nail, blood });
    c.stain(HAND[0], [0, -0.2, 0.03], 0.12, dry, 0.7);
    c.bake(0.006, 0.0006, 46, 0.013);

    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.015, 0.06, -0.05], [s * 0.028, 0.0, 0.025], [-s * 0.025, -fall * 0.45, 0.055], [0.02 - i * 0.03, -fall, 0.04]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.045, -0.08, 0.0], [0, -0.16, 0.01], [-s * 0.045, -0.1, 0.025], [-s * 0.045, 0.0, 0.02]], r * 0.92, gut);
      c.limb(b, [[0, -0.17, 0.01, 0.011], [0.004, -0.29, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.1, 0.01], 0.06, clot, 0.75);
      c.stain(a, [0, -fall * 0.5, 0.05], 0.05, bile, 0.85);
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
    c.bake(0.0062, 0.0006, 40, 0.02);

    tools(c);
    wet.carve(c);
    return c.finish();
  }

  /** Debaixo do rosto roubado: a cara de alguém que foi esfolado vivo. */
  function head(c: Clay) {
    skull(c, {
      ...under,
      crown: (c, m) => {
        // Feixes de músculo: em volta dos olhos, da testa e do canto da boca.
        for (const s of sides) {
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + 0.2;
            c.limb(HEAD, [m.b(s * 0.0445 + Math.sin(a) * 0.029, Math.cos(a) * 0.0235, 0.112 - 0.34 * Math.max(0, s * Math.sin(a)) * 0.05, 0.0034), m.b(s * 0.0445 + Math.sin(a + 0.6) * 0.031, Math.cos(a + 0.6) * 0.0255, 0.111 - 0.34 * Math.max(0, s * Math.sin(a + 0.6)) * 0.05, 0.0034)], i % 3 ? raw : meat, { k: 0.004 });
          }
          for (let i = 0; i < 6; i++) c.limb(HEAD, [m.b(s * (0.01 + i * 0.012), 0.15 - i * 0.004, 0.066 - i * 0.004, 0.0036), m.b(s * (0.011 + i * 0.0125), 0.1, 0.104 - i * 0.004, 0.0044), m.b(s * (0.012 + i * 0.013), 0.046, 0.121 - i * 0.0075, 0.0034)], i % 2 ? raw : meat, { k: 0.0045, smooth: 3 });
          for (let i = 0; i < 3; i++) c.limb(HEAD, [m.b(s * (0.05 + i * 0.014), -0.03, 0.1 - i * 0.02, 0.0044), m.b(s * (0.051 + i * 0.01), -0.052, 0.094 - i * 0.017, 0.0052), m.b(s * (0.046 + i * 0.006), -0.074, 0.093 - i * 0.012, 0.0036)], i % 2 ? raw : fat, { k: 0.005, smooth: 3 });
        }
        c.stain(HEAD, m.p(0.03, 0.15, 0.0), 0.05, bone, 0.7);
        c.stain(HEAD, m.p(-0.06, 0.12, -0.06), 0.06, clot, 0.8);
        c.stain(HEAD, m.p(0, 0.02, 0.13), 0.018, bone, 0.6);
      },
    });
    // Mais dentes atrás dos dentes: os de quem ele já copiou.
    const m = mapped(under),
      rnd = dice(0x3c77);
    for (let row = 1; row < 3; row++)
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.24 + (rnd() - 0.5) * 0.12,
          q = m.p(Math.sin(a) * (0.047 - row * 0.008), -0.083 - 0.003 * row, 0.058 + Math.cos(a) * (0.056 - row * 0.016)),
          l = 0.013 + 0.012 * rnd();
        c.fang(HEAD, [[q[0], q[1] + 0.008, q[2], 0.0046], [q[0] + 0.002, q[1] - l * 0.6, q[2] - 0.003, 0.0042], [q[0] * 0.95, q[1] - l, q[2] - 0.006, 0.0018]], rnd() < 0.4 ? tones.brown : tones.tooth, 6);
      }
    // O queixo da Kai, preso com grampos na mandíbula em carne viva.
    for (const s of sides) {
      c.limb(JAW, [m.j(0, -0.171, 0.119, 0.0125), m.j(s * 0.03, -0.168, 0.109, 0.0125), m.j(s * 0.056, -0.15, 0.078, 0.0105), m.j(s * 0.072, -0.128, 0.048, 0.0075)], face, { k: 0.012, smooth: 4 });
      c.limb(JAW, [m.j(0, -0.154, 0.1265, 0.0066), m.j(s * 0.018, -0.1525, 0.122, 0.0062), m.j(s * 0.038, -0.146, 0.105, 0.0044), m.j(s * 0.052, -0.137, 0.082, 0.0026)], lips, { k: 0.006, smooth: 4 });
    }
    c.stain(JAW, m.jp(0.012, -0.165, 0.13), 0.018, dry, 0.9);
    c.stain(JAW, m.jp(-0.045, -0.15, 0.09), 0.026, bruise, 0.7);
    for (const s of sides) seam(c, JAW, [m.jp(s * 0.024, -0.184, 0.1), m.jp(s * 0.052, -0.166, 0.076), m.jp(s * 0.071, -0.14, 0.05)], [s * 0.7, -0.35, 0.7], steel, { n: 4, wide: 0.0105, r: 0.0015, gap: 0.05 });
    c.bake(0.0044, 0.0003, 60, 0.011);
  }

  /** O rosto da Kai, arrancado inteiro: pele fina, mole, um pouco fora do lugar. */
  function mask(c: Clay) {
    const m = mapped({ ...under, at: [0.0035, 0.041, 0.0055] }),
      { p, b } = m,
      q = (x: number, y: number, z: number): V3 => [x * under.size[0], y * under.size[1], z * under.size[2]];
    c.mass(MASK, p(0, 0.062, 0.022), q(0.1, 0.104, 0.115), face, { k: 0.04 });
    c.mass(MASK, p(0, -0.012, 0.04), q(0.092, 0.085, 0.092), face, { k: 0.04 });
    for (const s of sides) {
      c.mass(MASK, p(s * 0.049, -0.036, 0.09), q(0.034, 0.03, 0.032), face, { k: 0.034 });
      c.limb(MASK, [b(s * 0.014, 0.03, 0.13, 0.008), b(s * 0.046, 0.037, 0.122, 0.0085), b(s * 0.078, 0.028, 0.09, 0.009)], face, { k: 0.024, smooth: 3 });
      // Sobrancelha dela, fio por fio.
      const rnd = dice(s > 0 ? 71 : 93);
      for (let i = 0; i < 26; i++) {
        const u = i / 25,
          at = c.touch(MASK, p(s * (0.02 + 0.052 * u), 0.034 + 0.012 * Math.sin(u * 2.4) + 0.004 * (rnd() - 0.5), 0.2), p(s * (0.02 + 0.045 * u), 0.034, 0.02));
        c.solid(MASK, tube([at, add(at, [s * 0.004, 0.0015, 0.0008]), add(at, [s * 0.009, 0.0012 - 0.002 * u, -0.001 - 0.002 * u])], 0.0006, 3, 4), hair);
      }
    }
    // Nariz e boca de gente, sem nada por dentro para segurar.
    c.limb(MASK, [b(0, 0.03, 0.132, 0.006), b(0.001, 0.004, 0.1415, 0.0062), b(0.0024, -0.027, 0.157, 0.0088)], face, { k: 0.02, smooth: 3 });
    for (const s of sides) {
      c.mass(MASK, p(s * 0.0125 + 0.0018, -0.032, 0.1435), q(0.0082, 0.0074, 0.011), face, { k: 0.008 });
      c.mass(MASK, p(s * 0.0076 + 0.0018, -0.0405, 0.147), q(0.0042, 0.0046, 0.0074), pit, { k: 0.003, cut: true, turn: [0.5, 0, s * 0.3] });
      c.limb(MASK, [b(0, -0.0655, 0.1425, 0.0052), b(s * 0.0075, -0.0635, 0.141, 0.0056), b(s * 0.026, -0.069, 0.1295, 0.0046), b(s * 0.044, -0.0775, 0.108, 0.0022)], lips, { k: 0.007, smooth: 4 });
      c.limb(MASK, [b(s * 0.0028, -0.046, 0.146, 0.002), b(s * 0.0036, -0.06, 0.1455, 0.0022)], face, { k: 0.005 });
      c.limb(MASK, [b(s * 0.022, -0.034, 0.135, 0.0018), b(s * 0.041, -0.054, 0.118, 0.0024), b(s * 0.05, -0.074, 0.1, 0.0016)], bruise, { k: 0.011, cut: true, smooth: 2 });
    }
    // Só a pele: tira o recheio, a nuca e tudo abaixo da boca.
    c.mass(MASK, p(-0.0035, 0.049, 0.018), q(0.0955, 0.117, 0.109), meat, { k: 0.004, cut: true });
    c.mass(MASK, p(-0.0035, -0.012, 0.034), q(0.087, 0.09, 0.09), meat, { k: 0.004, cut: true });
    c.mass(MASK, p(0, 0.05, -0.17), q(0.34, 0.34, 0.166), meat, { k: 0.005, cut: true });
    c.mass(MASK, p(0, -0.176, 0.06), q(0.24, 0.1, 0.24), blood, { k: 0.004, cut: true, turn: [0.06, 0, 0.05] });
    for (let i = 0; i < 13; i++) {
      // A borda de baixo rasgou, não foi cortada.
      const a = -1.35 + i * 0.225,
        e = p(Math.sin(a) * 0.098, -0.08 - 0.006 * Math.sin(i * 2.7), 0.03 + Math.cos(a) * 0.108);
      if (Math.abs(a) > 0.42) c.mass(MASK, e, [0.0085, 0.006 + 0.007 * Math.abs(Math.sin(i * 1.7)), 0.013], blood, { k: 0.003, cut: true });
    }
    for (const s of sides) {
      // Os buracos dos olhos não batem direito com os olhos de baixo.
      c.mass(MASK, p(s * 0.0435, s > 0 ? -0.004 : 0.0, 0.135), q(0.0245, s > 0 ? 0.0142 : 0.0165, 0.06), blood, { k: 0.004, cut: true, turn: [0, s * 0.2, -s * 0.16] });
      c.stain(MASK, p(s * 0.044, -0.004, 0.125), 0.032, bruise, 0.8);
      c.limb(MASK, [b(s * 0.03, -0.023, 0.127, 0.0016), b(s * 0.046, -0.028, 0.123, 0.002), b(s * 0.064, -0.02, 0.106, 0.0014)], bruise, { k: 0.007, cut: true, smooth: 2 });
      // Escorreu dos olhos e secou.
      for (let n = 0; n < 6; n++) c.stain(MASK, p(s * (0.036 - n * 0.0014 + 0.002 * Math.sin(n * 2 + s)), -0.02 - n * 0.009, 0.13), 0.0062 - n * 0.0004, n % 2 ? dry : clot, 0.9);
      // Rugas onde os grampos puxam.
      for (let n = 0; n < 4; n++) c.limb(MASK, [b(s * (0.094 - n * 0.002), 0.09 - n * 0.045, 0.045, 0.0018), b(s * (0.078 - n * 0.002), 0.082 - n * 0.042, 0.082, 0.0014)], bruise, { k: 0.008, cut: true });
      seam(c, MASK, [p(s * 0.03, 0.155, 0.07), p(s * 0.076, 0.115, 0.05), p(s * 0.099, 0.05, 0.036), p(s * 0.092, -0.02, 0.04), p(s * 0.074, -0.066, 0.066)], [s, 0.15, 0.5], steel, { n: 9, wide: 0.0095, r: 0.0015, gap: 0.05 });
    }
    c.stain(MASK, p(0.05, 0.07, 0.11), 0.036, bruise, 0.6);
    c.stain(MASK, p(-0.03, 0.1, 0.1), 0.022, dry, 0.8);
    c.stain(MASK, p(-0.022, -0.068, 0.14), 0.014, dry, 0.85);
    c.stain(MASK, p(0.07, -0.03, 0.08), 0.03, tones.rot, 0.6);
    c.bake(0.0036, 0.0003, 70, 0.01);
    // Cabelo curto e reto da Kai: inteiro à esquerda, arrancado à direita.
    c.mass(MASK, p(-0.008, 0.075, -0.026), q(0.111, 0.119, 0.146), hair, { k: 0.02 });
    c.mass(MASK, p(-0.002, 0.066, -0.028), q(0.1, 0.113, 0.134), dry, { k: 0.004, cut: true });
    c.mass(MASK, p(0.108, 0.13, 0.0), q(0.052, 0.06, 0.08), raw, { k: 0.01, cut: true });
    c.mass(MASK, p(0, -0.03, 0.13), q(0.24, 0.135, 0.12), dry, { k: 0.006, cut: true });
    c.mass(MASK, p(0, -0.1, -0.03), q(0.3, 0.09, 0.3), dry, { k: 0.006, cut: true });
    c.bake(0.0054, 0.0012, 60, 0.02);
    const rnd = dice(0x9d3b);
    for (let i = 0; i < 74; i++) {
      const a = -4.5 + (i / 73) * 5.7,
        sx = Math.sin(a),
        sz = Math.cos(a),
        fringe = Math.abs(a) < 0.62,
        gone = a > 0.62 || a < -3.8;
      if (gone && i % 3) continue;
      const near = MESH.reduce((best, m, n) => (Math.abs(m - a) < Math.abs(MESH[best] - a) ? n : best), 0),
        w = 0.98 + 0.06 * rnd(),
        root: V3[] = [p(sx * 0.024 - 0.012, 0.19, sz * 0.04 - 0.028), p(sx * 0.08 * w, 0.162, sz * 0.112 - 0.026)],
        o = { n: 12, wide: 0.0125, thin: 0.00105, tip: 0.55 };
      if (fringe || gone) {
        const end = fringe ? 0.034 + 0.018 * rnd() : 0.02 + 0.06 * rnd();
        lock(c, MASK, [...root, p(sx * 0.109 * w, 0.1, sz * 0.147 - 0.022), p(sx * 0.111 * w, end, sz * 0.15 - 0.02)], hair, 300 + i, o);
        continue;
      }
      // Colado na cabeça até a têmpora; daí para baixo, solto.
      const end = -0.125 - 0.045 * rnd(),
        side = p(sx * 0.11 * w, 0.1, sz * 0.147 - 0.022);
      lock(c, MASK, [...root, side, p(sx * 0.112 * w, 0.07, sz * 0.149 - 0.021)], hair, 300 + i, { ...o, tip: 0.9 });
      lock(c, LOCKS[near], [p(sx * 0.106 * w, 0.118, sz * 0.142 - 0.022), p(sx * 0.112 * w, 0.03, sz * 0.15 - 0.021), p(sx * 0.108 * w, end, sz * 0.143 - 0.018)], hair, 500 + i, { ...o, n: 13, tip: 0.6 });
    }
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
    c.bake(0.0068, 0.0007, 40, 0.02);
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
  // Anda como quem aprendeu olhando: postura certa demais, braços que esquecem de
  // balançar e a cabeça parada no ar, cravada na Kai. Caçando, corre com a tesoura
  // na frente do corpo e o outro braço solto.
  const stride = new Stride(f, rig, { chest: CHEST, loin: LOIN, leg: LEG, shin: SHIN, paw: PAW, toe: TOE }, {
    side: 0.125, ankle: -SOLE, ball: 0.15, heel: 0.085, lame: 1, limp: 0.12,
    lean: [0, 0.02, 0.13], chest: [0.02, 0.0, 0.12], prey: 0.12, low: [0.01, 0.015, 0.04],
    over: 0.035, roll: 0.05, hip: 0.2, shoulder: 0.05, jolt: 0.45, heave: 0.7, idle: 0.25, knee: 0.06, nod: 0,
    arms: [
      { hang: [0.02, 0.02, 0.16], out: [0.07, 0.07, 0.12], bend: [-0.08, -0.1, -0.2], swing: 0.1, late: 0.26, grope: 1 },
      { hang: [0.02, -0.06, -0.5], out: [0.08, 0.08, 0.1], bend: [-0.14, -0.24, -0.95], swing: 0.06 },
    ],
  });
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.34);
    const free = b.kill ? 0 : 1;
    neck.rotation.set(rig.head.rotation.x * 0.35 * free, rig.head.rotation.y * 0.4 * free, rig.head.rotation.z * 0.5 * free);
    const breath = Math.sin(b.air);
    chest.scale.set(1 + 0.016 * breath, 1 + 0.006 * breath, 1 + 0.022 * breath);
    // Tesourada: abre devagar e fecha de uma vez, mais depressa na caça.
    const beat = (b.t * (0.42 + 0.55 * b.hunt)) % 1,
      snip = beat < 0.72 ? beat / 0.72 : Math.max(0, 1 - (beat - 0.72) / 0.05),
      want = b.kill ? 0.55 * b.kill.pose.gate : b.calm ? 0.1 + 0.05 * Math.sin(b.t) : 0.05 + (0.1 + 0.3 * b.hunt) * snip + 0.5 * b.wind - 0.6 * b.snap;
    gap += (Math.max(0.02, want) - gap) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 26));
    blades.forEach((p, i) => (p.rotation.x = (i ? -1 : 1) * gap));
    // Atordoado ele arria: a tesoura vai para a frente em vez de fincar no piso.
    rig.elbows[1].rotation.x -= 0.75 * stride.daze;
    wristR.rotation.set(-0.18 - 0.2 * b.hunt - 0.8 * stride.daze, 0, 0);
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
    rooted: true,
    gait: stride.gait,
    walk: (b) => void stride.walk(b),
    tread: (b) => stride.tread(b),
    flex,
    settle,
  };
}
const sub = (a: V3, b: V3): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
