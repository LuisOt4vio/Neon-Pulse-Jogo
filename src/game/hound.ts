import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { eyeball, flesh, skull, type Cranium } from "./cadaver";
import { Crawl } from "./crawl";
import {
  Frame,
  SOLE,
  add,
  coil,
  dice,
  drool,
  hand,
  knob,
  palm,
  placer,
  plod,
  splay,
  tube,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
} from "./beast";

// Interceptor: um cão de caça morto de fome e remontado com gente. Pele de sarna
// colada no osso, o focinho esfolado até a gengiva, braços humanos no lugar das
// patas da frente e pés humanos que só pisam na ponta dos dedos. Um dos olhos é de
// pessoa. Do lado direito a parede do peito caiu, e quem ele engoliu continua lá
// dentro, com a cabeça entre as costelas, mexendo a boca junto com o rosnado.

const tones = flesh({ skin: 0x2f2922, pale: 0x3f372c, livid: 0x211a1b, rot: 0x2a2b1e, raw: 0x35110b, meat: 0x270a07, gut: 0x4a2a20, gum: 0x25100f, tongue: 0x3a181a, white: 0x82796a, bone: 0x5f5340 }),
  { skin: hide, pale, livid, rot, black, meat, raw, gut, bile, tongue: lick, blood, clot, dry, pit, bone, tooth, brown, gum, nail, slime, steel, iron, rust, wool: fur } = tones,
  corpse = flesh({ skin: 0x5c5648, pale: 0x665f50, livid: 0x3c3436, rot: 0x4a4836 }),
  man = corpse.skin,
  ember: Tone = { color: 0xe01c06, channel: 1 };

/** Onde a cabeça se prende ao corpo. */
export const HOUND_HEAD = [0, -0.25, 0.88] as const;
/** Encurta tudo o que passa dos olhos: focinho de cão, não de jacaré. */
const near = (z: number) => (z <= 0.17 ? z : 0.17 + (z - 0.17) * 0.77);
/** Altura do jarrete: o pé de trás só encosta a ponta. */
const HOCK = 0.27;
/** Do piso ao pulso: a mão anda arqueada, na ponta dos dedos. */
const WRIST = 0.15;

export function hound(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [...HOUND_HEAD],
    J: V3 = [0, -0.085, 0.07];
  const BODY = 0,
    NECK = f.joint(BODY, 0, 0.06, 0.62),
    HEAD = f.adopt(rig.head, BODY, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, J)),
    LOIN = f.joint(BODY, 0, 0.1, -0.12, true),
    HIPS = f.joint(LOIN, 0, 0.08, -0.5, true);
  const sides = [-1, 1] as const;
  // Ordem das patas: esquerda da frente, de trás, direita da frente, de trás.
  type Leg = { s: number; rear: boolean; up: number; low: number; foot: number; hip: V3; knee: V3; end: V3 };
  const legs = sides.flatMap((s) =>
    [false, true].map((rear): Leg => {
      const hip: V3 = rear ? [s * 0.13, 0.0, -0.68] : [s * 0.185, -0.03, 0.5],
        knee: V3 = rear ? [s * 0.185, -0.42, -0.42] : [s * 0.275, -0.47, 0.25],
        end: V3 = rear ? [s * 0.165, -0.86, -0.86] : [s * 0.25, -1.07, 0.45],
        up = f.joint(rear ? HIPS : BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...end);
      rig.legs.push(f.bones[up]);
      rig.shins.push(f.bones[low]);
      rig.paws.push(f.bones[foot]);
      return { s, rear, up, low, foot, hip, knee, end };
    }),
  );
  const TOES = legs.map(({ rear, foot, end, s }) => (rear ? f.joint(foot, end[0] + s * 0.004, end[1] - 0.232, end[2] + 0.075) : -1));
  const TAIL = [f.adopt(rig.tail, HIPS, 0, 0.1, -0.83)];
  for (let i = 1; i < 6; i++) TAIL.push(f.joint(TAIL[i - 1], 0, 0.1 - 0.035 * i, -0.83 - 0.135 * i));
  // Quem ficou preso no peito: a cabeça sai de lado, com a própria mandíbula.
  const INNER: V3 = [0.058, -0.1, 0.25],
    size: V3 = [0.72, 0.76, 0.74],
    hinge: V3 = [0, -0.0266, 0.0089],
    MAN = f.joint(BODY, ...INNER),
    CHIN = f.joint(MAN, ...add(INNER, hinge));
  f.bones[MAN].rotation.set(0.12, 1.38, -0.3, "YXZ");
  const flat: Grasp = { size: 1.5, bend: [0.06, 0.3, 0.26], long: 1.42, fan: 0.2, nail: 1.35, fat: 0.86, thumb: [0.4, 0.3] };
  const soles = legs.map(({ s, end }) => {
    // Palma no piso, dedos para a frente e um pouco para fora.
    const y = new T.Vector3(s * 0.3, -0.12, 1).normalize().negate(),
      z = new T.Vector3(0, -1, 0).addScaledVector(y, y.y).normalize(),
      x = new T.Vector3().crossVectors(y, z);
    return placer(end, new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), -s);
  });
  const palms = legs.map(({ rear, foot }, i) => (rear ? null : palm(f, foot, soles[i], flat)));
  const claws = palms.map((p, i) => p && splay(f, p, soles[i], flat));
  const ropes = ([[-0.03, -0.04, -0.16, 0.24, 0.023], [0.035, -0.03, -0.26, 0.17, 0.02], [0.0, -0.02, -0.07, 0.13, 0.018]] as const).map(([x, y, z, fall, r], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.12, 0.08, 0.1], 1.5 + i * 0.31, i * 1.9, 0.26),
      b = f.hang(a, [x * 1.2, y - fall, z], [0.22, 0.1, 0.18], 1.5 + i * 0.31, i * 1.9 - 0.9, 0.36);
    return { a, b, fall, r };
  });
  // O braço de quem está lá dentro escapou por baixo das costelas.
  const LIMP = [f.hang(BODY, [0.15, -0.28, 0.12], [0.1, 0.07, 0.06], 1.27, 0.6, 0.2)];
  LIMP.push(f.hang(LIMP[0], [0.185, -0.5, 0.1], [0.18, 0.1, 0.09], 1.27, -0.3, 0.32));
  LIMP.push(f.hang(LIMP[1], [0.18, -0.71, 0.13], [0.26, 0.2, 0.16], 1.27, -1.1, 0.4));
  const TONGUE = [f.hang(JAW, add(add(H, J), [0.024, -0.012, near(0.405) - 0.07]), [0.16, 0.08, 0.13], 2.1, 0.4, 0.3)];
  TONGUE.push(f.hang(TONGUE[0], add(f.place(TONGUE[0]), [0.008, -0.062, 0.02]), [0.28, 0.12, 0.2], 2.1, -0.6, 0.45));

  /** Meia largura da gengiva de cima em cada ponto do focinho. */
  const arch = (z: number) => (z < 0.36 ? T.MathUtils.mapLinear(z, 0.16, 0.36, 0.056, 0.037) : z < 0.42 ? 0.037 : 0.037 * Math.sqrt(Math.max(0, 1 - ((z - 0.42) / 0.048) ** 2)));
  const wet = drool(
    f,
    HEAD,
    JAW,
    ([[-1, 0.4], [1, 0.36], [-1, 0.31], [1, 0.27], [1, 0.43]] as const).map(([s, z]) => ({ from: add(H, [s * arch(z), -0.06, near(z)]), to: add(add(H, J), [s * arch(z) * 0.92, 0.0, near(z - 0.005) - 0.07]) })),
    ([[1, 0.13, 0.13], [-1, 0.19, 0.17], [1, 0.27, 0.15]] as const).map(([s, z, length]) => {
      const x = arch(z + 0.075) + 0.012,
        p = (dx: number, y: number): V3 => add(add(H, J), [s * (x + dx), y, near(z + 0.07) - 0.07]);
      return { at: p(-0.007, -0.061), run: [p(-0.02, -0.004), p(-0.003, -0.017), p(0.001, -0.04)], out: [s, 0, 0] as V3, length };
    }),
    { slime, blood },
    0.22,
  );

  /** Ponto da parede das costelas: 0 é a coluna, π o esterno. */
  const rib = (s: number, i: number, a: number, lift = 0): V3 => {
    const z = 0.57 - i * 0.082,
      w = Math.sqrt(Math.max(0.12, 1 - ((z - 0.3) / 0.5) ** 2));
    return [s * Math.sin(a) * (0.182 * w + lift), -0.075 + Math.cos(a) * (0.265 * w + lift), z - 0.085 * Math.sin(a * 0.9) - 0.022 * a];
  };
  const back = (z: number) => 0.235 - 0.12 * Math.abs(z - 0.4) ** 1.2 - (z < -0.6 ? 0.25 * (-0.6 - z) : 0);

  function carve() {
    const c = new Clay(f.from, true),
      rnd = dice(0x1f3d);
    // ── Tronco: peito fundo e estreito, cintura chupada ───────────────────
    c.mass(BODY, [0, -0.075, 0.29], [0.172, 0.262, 0.4], hide, { k: 0.08 });
    c.limb(BODY, [[0, 0.13, 0.6, 0.075], [0, 0.17, 0.4, 0.07], [0, 0.15, 0.12, 0.058], [0, 0.12, -0.06, 0.05]], hide, { k: 0.07, smooth: 3 });
    c.limb(BODY, [[0, -0.2, 0.62, 0.04], [0, -0.33, 0.45, 0.028], [0, -0.33, 0.2, 0.024], [0, -0.24, -0.02, 0.022]], pale, { k: 0.04, smooth: 3 });
    c.limb(LOIN, [[0, 0.02, 0.0, 0.125], [0, 0.05, -0.18, 0.082], [0, 0.045, -0.36, 0.078], [0, 0.03, -0.5, 0.1]], hide, { k: 0.08, smooth: 3 });
    c.mass(HIPS, [0, 0.02, -0.66], [0.112, 0.105, 0.17], hide, { k: 0.07 });
    for (const s of sides) {
      // Escápula de lâmina e a bacia furando o couro.
      c.limb(BODY, [[s * 0.055, 0.225, 0.3, 0.014], [s * 0.115, 0.17, 0.38, 0.02], [s * 0.165, 0.06, 0.47, 0.026], [s * 0.185, -0.03, 0.5, 0.048]], pale, { k: 0.032, smooth: 3 });
      c.limb(BODY, [[s * 0.075, 0.2, 0.22, 0.022], [s * 0.15, 0.08, 0.32, 0.036], [s * 0.19, -0.04, 0.44, 0.034]], hide, { k: 0.045, smooth: 3 });
      c.limb(BODY, [[s * 0.075, 0.18, 0.5, 0.026], [s * 0.145, 0.07, 0.56, 0.036], [s * 0.18, -0.05, 0.55, 0.038]], hide, { k: 0.045, smooth: 3 });
      c.limb(BODY, [[s * 0.03, -0.25, 0.56, 0.04], [s * 0.11, -0.16, 0.6, 0.045], [s * 0.175, -0.06, 0.54, 0.05]], s > 0 ? raw : hide, { k: 0.036, smooth: 3 });
      c.limb(HIPS, [[s * 0.035, 0.14, -0.48, 0.016], [s * 0.1, 0.12, -0.53, 0.022], [s * 0.12, 0.04, -0.64, 0.026], [s * 0.07, 0.03, -0.82, 0.024]], pale, { k: 0.03, smooth: 3 });
      for (let i = 0; i < 4; i++) c.limb(LOIN, [[s * (0.05 + i * 0.022), 0.11 - i * 0.045, 0.02, 0.014], [s * (0.045 + i * 0.014), 0.1 - i * 0.03, -0.2, 0.012], [s * (0.05 + i * 0.016), 0.09 - i * 0.03, -0.46, 0.015]], i % 2 ? hide : pale, { k: 0.022, smooth: 3 });
    }
    // Lado esquerdo: cada costela aparece, a pele afunda entre uma e outra.
    for (let i = 0; i < 9; i++) {
      const line = (lift: number, r: number, shift = 0) => [0.3, 0.7, 1.15, 1.6, 2.05, 2.5].map((a, n): Bead => [...rib(-1, i + shift, a, lift), r * (n > 4 ? 0.8 : 1)]);
      c.limb(BODY, line(-0.004, 0.0125), i % 3 ? hide : pale, { k: 0.012, smooth: 2 });
      if (i < 8) c.limb(BODY, line(0.009, 0.0085, 0.5), livid, { k: 0.018, cut: true, smooth: 2 });
    }
    // Lado direito: a parede do peito foi arrancada.
    c.mass(BODY, [0.17, -0.1, 0.24], [0.135, 0.185, 0.26], pit, { k: 0.018, cut: true });
    c.mass(BODY, [-0.02, -0.11, 0.22], [0.045, 0.16, 0.24], clot, { k: 0.03 });
    for (let i = 0; i < 13; i++) {
      // Couro que encolheu em volta do buraco.
      const a = (i / 13) * Math.PI * 2,
        y = -0.1 + Math.cos(a) * 0.19,
        z = 0.24 + Math.sin(a) * 0.262,
        x = 0.182 * Math.sqrt(Math.max(0.1, 1 - ((y + 0.075) / 0.27) ** 2 - ((z - 0.3) / 0.52) ** 2));
      c.limb(BODY, [[x, y + Math.cos(a) * 0.02, z + Math.sin(a) * 0.02, 0.017], [x + 0.012, y - Math.cos(a) * 0.012, z - Math.sin(a) * 0.012, 0.0085], [x + 0.006, y - Math.cos(a) * (0.03 + 0.02 * rnd()), z - Math.sin(a) * 0.04, 0.003]], i % 3 ? raw : hide, { k: 0.016, smooth: 2 });
    }
    for (let i = 0; i < 9; i++) {
      const line = [0.3, 0.7, 1.15, 1.6, 2.05, 2.5].map((a): Bead => [...rib(1, i, a, 0.004), 0.0102]);
      if (i === 3 || i === 4 || i === 6) {
        // Quebradas: por ali a cabeça passou.
        c.limb(BODY, line.slice(0, i === 4 ? 2 : 3), bone, { k: 0.008, smooth: 3 });
        c.limb(BODY, line.slice(i === 6 ? 3 : 4), bone, { k: 0.008, smooth: 3 });
      } else c.limb(BODY, line, bone, { k: 0.008, smooth: 3 });
      if (i < 8) for (const a of [0.45, 0.8 + 0.3 * rnd(), 2.1 + 0.2 * rnd()]) c.limb(BODY, [[...rib(1, i, a, 0.002), 0.008], [...rib(1, i + 0.5, a + 0.12, -0.01), 0.0036], [...rib(1, i + 1, a + 0.06, 0.002), 0.008]], i % 2 ? raw : meat, { k: 0.012, smooth: 3 });
    }
    // Ventre aberto, vazio, com o que sobrou pendurado.
    c.mass(LOIN, [0, -0.06, -0.14], [0.055, 0.07, 0.16], pit, { k: 0.018, cut: true });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.limb(LOIN, [[Math.sin(a) * 0.068, -0.025 - 0.015 * Math.abs(Math.cos(a)), -0.14 + Math.cos(a) * 0.175, 0.014], [Math.sin(a) * 0.058, -0.06 - 0.03 * rnd(), -0.14 + Math.cos(a) * 0.15, 0.005]], i % 3 ? raw : hide, { k: 0.016 });
    }
    // Espinha: cada vértebra empurra o couro, algumas já saíram.
    for (let i = 0; i < 17; i++) {
      const z = 0.6 - i * 0.083,
        y = back(z),
        id = z > -0.08 ? BODY : z > -0.48 ? LOIN : HIPS,
        bare = i === 3 || i === 7 || i === 8 || i === 13,
        h = 0.012 + 0.014 * Math.max(0, 1 - Math.abs(z - 0.42) * 2.4) + 0.006 * rnd();
      c.limb(id, [[0, y - 0.02, z, 0.024], [0.004 * ((i % 3) - 1), y + h, z - 0.02, bare ? 0.0095 : 0.0135]], bare ? bone : pale, { k: 0.02 });
      for (const s of sides) c.limb(id, [[0, y - 0.022, z, 0.014], [s * 0.05, y - 0.03, z - 0.012, 0.009]], hide, { k: 0.018 });
      if (bare) c.stain(id, [0, y, z + 0.03], 0.045, i % 2 ? meat : clot, 0.85);
    }
    // ── Pescoço ───────────────────────────────────────────────────────────
    c.limb(NECK, [[0, 0.02, -0.06, 0.115], [0, -0.07, 0.08, 0.092], [0, -0.19, 0.2, 0.076]], hide, { k: 0.07, smooth: 3 });
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        const a = 0.3 + i * 0.62;
        c.limb(NECK, [[s * Math.sin(a) * 0.1, 0.02 + Math.cos(a) * 0.095, -0.06, 0.018], [s * Math.sin(a) * 0.084, -0.07 + Math.cos(a) * 0.078, 0.08, 0.0145], [s * Math.sin(a) * 0.068, -0.185 + Math.cos(a) * 0.062, 0.2, 0.012]], i % 2 ? raw : hide, { k: 0.014, smooth: 3 });
      }
    c.limb(HEAD, [[0, 0.06, -0.12, 0.074], [0, 0.05, 0.0, 0.07]], hide, { k: 0.05 });
    // Feridas, sarna e livores.
    for (const [id, x, y, z, r, tone, w] of [
      [BODY, -0.17, 0.08, 0.22, 0.09, raw, 0.75],
      [BODY, -0.16, -0.16, 0.08, 0.08, rot, 0.8],
      [BODY, -0.18, -0.06, 0.5, 0.07, clot, 0.7],
      [BODY, 0.12, 0.13, 0.42, 0.09, clot, 0.7],
      [BODY, 0, -0.32, 0.42, 0.13, dry, 0.8],
      [BODY, -0.09, 0.18, 0.08, 0.08, livid, 0.8],
      [HIPS, -0.11, 0.04, -0.62, 0.08, livid, 0.8],
      [HIPS, 0.1, 0.03, -0.72, 0.08, raw, 0.7],
      [LOIN, 0, -0.04, -0.14, 0.13, blood, 0.75],
      [LOIN, 0.07, 0.07, -0.28, 0.06, rot, 0.8],
      [NECK, 0, -0.15, 0.1, 0.1, clot, 0.85],
      [NECK, 0.07, 0.03, 0.06, 0.06, raw, 0.8],
    ] as const) c.stain(id, [x, y, z], r, tone, w);
    mange(c, rnd);
    c.bake(0.0096, 0.0012, 20, 0.032);

    limbs(c);
    // ── Rabo: pele fina que acaba antes do osso ───────────────────────────
    TAIL.forEach((id, i) => {
      const r = 0.026 - i * 0.0032,
        skinned = i < 3;
      for (let n = 0; n < 4; n++) {
        const z = -n * 0.034,
          y = -0.0088 * n;
        c.mass(id, [0, y, z], [r * 0.72, r * 0.72, 0.0155], skinned && n % 3 ? pale : bone, { k: 0.007 });
        c.limb(id, [[0, y, z, r * 0.4], [0, y + r * 1.05, z - 0.014, 0.0028]], bone, { k: 0.006 });
      }
      if (skinned) c.limb(id, [[0, 0, 0.01, r], [0, -0.018, -0.07, r * 0.82], [0, -0.035, -0.135, r * (i === 2 ? 0.45 : 0.85)]], hide, { k: 0.008, smooth: 2 });
      else c.limb(id, [[0.004, 0, 0, r * 0.4], [-0.003, -0.035, -0.135, r * 0.32]], raw, { k: 0.006 });
      c.stain(id, [0, 0, -0.06], 0.04, i > 1 ? clot : livid, 0.7);
    });
    c.bake(0.0062, 0.0006, 40, 0.014);

    // ── Tripas e o braço pendurado ────────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[0, 0.06, 0], [s * 0.026, 0.0, 0.02], [-s * 0.024, -fall * 0.5, 0.015], [0, -fall, 0]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.03, -0.05, -0.01], [0, -0.105, 0.0], [-s * 0.032, -0.065, 0.025], [-s * 0.034, 0.01, 0.026]], r * 0.92, gut);
      c.limb(b, [[0, -0.11, 0, 0.008], [0.003, -0.2, 0, 0.002]], blood, { k: 0.008 });
      c.stain(b, [0, -0.08, 0], 0.045, clot, 0.75);
      c.stain(a, [0, -fall * 0.5, 0], 0.04, bile, 0.8);
    });
    c.limb(LIMP[0], [[-0.05, 0.09, 0.03, 0.036], [0, 0, 0, 0.033], [0.022, -0.11, -0.012, 0.029], [0.035, -0.22, -0.02, 0.024]], man, { k: 0.016, smooth: 3 });
    c.limb(LIMP[1], [[0, 0, 0, 0.025], [-0.001, -0.08, 0.01, 0.027], [-0.005, -0.21, 0.03, 0.0165]], man, { k: 0.016, smooth: 3 });
    c.mass(LIMP[2], [0, -0.038, 0.004], [0.0125, 0.038, 0.027], man, { k: 0.014 });
    for (let n = 0; n < 4; n++) {
      const z = -0.02 + n * 0.0138,
        l = [0.062, 0.074, 0.07, 0.054][n];
      c.limb(LIMP[2], [[0, -0.066, z, 0.0074], [0.011, -0.066 - l * 0.5, z * 1.2, 0.0066], [0.002, -0.066 - l, z * 1.25, 0.0054]], n % 2 ? man : corpse.livid, { k: 0.004, smooth: 2 });
      c.solid(LIMP[2], knob([0.005, -0.064 - l, z * 1.25], 0.0022, 0.0062, 0.0042, 7), nail);
    }
    c.limb(LIMP[2], [[0, -0.02, 0.024, 0.0085], [0.009, -0.06, 0.044, 0.0062]], man, { k: 0.008 });
    c.stain(LIMP[0], [0, 0.0, 0], 0.09, blood, 0.85);
    c.stain(LIMP[1], [0, -0.06, 0.03], 0.05, corpse.livid, 0.9);
    c.stain(LIMP[2], [0, -0.12, 0], 0.05, dry, 0.85);
    c.bake(0.0068, 0.0006, 34, 0.018);

    muzzle(c, rnd);
    const inside: Cranium = { head: MAN, jaw: CHIN, at: [0, 0, 0], hinge, size, tones: corpse, seed: 0x77e1, eyes: ["dead", "sewn"], gaunt: 0.85, nose: "whole", lips: true, ears: "whole", teeth: { long: 0.95, gone: 0.3, bent: 0.8 } };
    skull(c, inside);
    irons(c);
    wet.carve(c);
    return c.finish();
  }

  /** Pelo ralo, em tufos, onde a sarna ainda não comeu. */
  function mange(c: Clay, rnd: () => number) {
    const tuft = (id: number, at: V3, out: V3, spread: number, n: number, long: number) => {
      const up = new T.Vector3(...out).normalize().multiplyScalar(0.13);
      for (let i = 0; i < n; i++) {
        const p: V3 = [at[0] + (rnd() - 0.5) * spread, at[1] + (rnd() - 0.5) * spread * 0.6, at[2] + (rnd() - 0.5) * spread * 1.6],
          q = c.touch(id, add(p, up.toArray()), add(p, up.clone().negate().toArray())),
          l = long * (0.6 + 0.7 * rnd()),
          x = (rnd() - 0.5) * 0.5;
        c.solid(id, tube([q, [q[0] + up.x * 0.06 + x * l * 0.3, q[1] + up.y * 0.06 - 0.1 * l, q[2] - l * 0.5], [q[0] + up.x * 0.05 + x * l * 0.6, q[1] + up.y * 0.04 - 0.35 * l, q[2] - l]], 0.0011, 3, 3), fur);
      }
    };
    for (let i = 0; i < 9; i++) {
      const z = 0.56 - i * 0.075;
      for (const s of sides) if (rnd() < 0.8) tuft(BODY, [s * (0.03 + 0.05 * rnd()), back(z) - 0.02, z], [s * 0.6, 1, 0], 0.07, 34, 0.055);
    }
    for (let i = 0; i < 4; i++) tuft(LOIN, [(i % 2 ? 1 : -1) * 0.04, back(-0.16 - i * 0.09) - 0.02, -0.16 - i * 0.09], [i % 2 ? 0.7 : -0.7, 1, 0], 0.06, 26, 0.045);
    for (const s of sides) {
      tuft(BODY, [s * 0.15, 0.0, 0.46], [s, 0.2, 0], 0.08, 26, 0.04);
      tuft(HIPS, [s * 0.1, 0.05, -0.6], [s, 0.4, 0], 0.08, 28, 0.045);
      tuft(NECK, [s * 0.05, 0.05, 0.0], [s * 0.6, 1, 0.3], 0.08, 40, 0.06);
    }
  }

  function limbs(c: Clay) {
    legs.forEach(({ s, rear, up, low, foot, hip, knee, end }, n) => {
      const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
        d: V3 = [end[0] - knee[0], end[1] - knee[1], end[2] - knee[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r],
        bare = n === 0 || n === 3,
        spot = (v: V3, k: number, x = 0, y = 0, z = 0): V3 => [v[0] * k + x, v[1] * k + y, v[2] * k + z];
      if (!rear) {
        // Braço humano, comprido demais: ombro, bíceps e tríceps secos.
        c.limb(up, [on(u, 0, 0.052), on(u, 0.28, 0.04), on(u, 0.66, 0.028), on(u, 1, 0.029)], hide, { k: 0.03, smooth: 4 });
        c.limb(up, [on(u, 0.05, 0.02, s * 0.02, 0.0, 0.036), on(u, 0.42, 0.027, s * 0.006, 0, 0.034), on(u, 0.86, 0.011, 0, 0, 0.024)], bare ? raw : pale, { k: 0.016, smooth: 3 });
        c.limb(up, [on(u, 0.08, 0.02, s * 0.012, 0, -0.036), on(u, 0.45, 0.025, s * 0.01, 0, -0.03), on(u, 0.92, 0.012, 0, 0, -0.024)], bare ? meat : hide, { k: 0.016, smooth: 3 });
        // Cotovelo pontudo.
        c.limb(low, [[0, 0.012, 0.004, 0.028], [0, 0.026, -0.034, 0.013]], bone, { k: 0.016 });
        c.limb(low, [on(d, 0, 0.029), on(d, 0.2, 0.03), on(d, 0.55, 0.02), on(d, 0.88, 0.0175), on(d, 1, 0.023)], bare ? meat : hide, { k: 0.026, smooth: 4 });
        for (const [x, z, tone] of [[-0.018, 0.022, 0], [0.012, 0.026, 1], [0.024, -0.002, 0], [-0.01, -0.024, 1]] as const) c.limb(low, [on(d, 0.06, 0.0125, x, 0, z), on(d, 0.42, 0.0115, x * 0.85, 0, z * 0.95), on(d, 0.96, 0.005, x * 0.7, 0, z * 0.75)], bare ? (tone ? raw : bone) : tone ? pale : hide, { k: 0.009, smooth: 3 });
        c.stain(low, spot(d, 0.1, 0, 0, 0.03), 0.07, clot, 0.8);
        c.stain(up, spot(u, 0.5, s * 0.03), 0.09, livid, 0.75);
        c.stain(low, spot(d, 0.92), 0.09, dry, 0.8);
      } else {
        c.limb(up, [on(u, 0, 0.07), on(u, 0.3, 0.054), on(u, 0.7, 0.034), on(u, 1, 0.032)], hide, { k: 0.05, smooth: 4 });
        c.limb(up, [on(u, 0.02, 0.028, s * 0.03, 0.0, 0.05), on(u, 0.45, 0.032, s * 0.018, 0, 0.044), on(u, 0.94, 0.012, 0, 0, 0.03)], bare ? raw : pale, { k: 0.018, smooth: 3 });
        c.limb(up, [on(u, 0.05, 0.03, s * 0.02, 0, -0.055), on(u, 0.5, 0.028, s * 0.012, 0, -0.045), on(u, 0.98, 0.01, 0, 0, -0.03)], bare ? meat : hide, { k: 0.018, smooth: 3 });
        c.mass(low, [0, 0.006, 0.026], [0.021, 0.028, 0.015], pale, { k: 0.02 });
        c.stain(low, [0, 0, 0.02], 0.05, bare ? clot : rot, 0.8);
        c.limb(low, [on(d, 0, 0.029), on(d, 0.22, 0.031), on(d, 0.55, 0.019), on(d, 1, 0.0175)], bare ? meat : hide, { k: 0.026, smooth: 4 });
        // Tíbia na flor da pele e o tendão de Aquiles solto atrás.
        c.limb(low, [on(d, 0.06, 0.012, 0, 0.012, 0.018), on(d, 0.5, 0.01, 0, 0.014, 0.012), on(d, 0.97, 0.0095, 0, 0.008, 0.008)], bone, { k: 0.01, smooth: 3 });
        c.limb(low, [on(d, 0.3, 0.012, 0, -0.024, -0.018), on(d, 0.65, 0.006, 0, -0.03, -0.022), on(d, 1.04, 0.0075, 0, -0.006, -0.026)], bare ? raw : pale, { k: 0.01, smooth: 3 });
        c.stain(up, spot(u, 0.35, s * 0.05), 0.09, bare ? clot : livid, 0.75);
        c.stain(low, spot(d, 0.3), 0.07, rot, 0.7);
        // Pé humano esticado: o calcanhar no ar, só os dedos no piso.
        const floor = -HOCK,
          t = TOES[n],
          o = add(f.place(foot), [-f.place(t)[0], -f.place(t)[1], -f.place(t)[2]]),
          q = (x: number, y: number, z: number, r: number): Bead => [x + o[0], y + o[1], z + o[2], r];
        c.limb(foot, [[0, 0.004, -0.012, 0.024], [0, 0.014, -0.046, 0.017]], bone, { k: 0.018 });
        c.limb(foot, [[0, 0, 0, 0.024], [s * 0.002, -0.1, 0.028, 0.0225], [s * 0.004, floor + 0.045, 0.072, 0.025]], hide, { k: 0.02, smooth: 3 });
        for (let i = 0; i < 4; i++) c.limb(foot, [[(i - 1.5) * 0.008, -0.02, 0.018, 0.0045], [(i - 1.5) * 0.013, -0.13, 0.05, 0.0055], [(i - 1.5) * 0.019, floor + 0.046, 0.092, 0.008]], i % 2 ? pale : bone, { k: 0.007, smooth: 2 });
        c.mass(foot, [s * 0.004, floor + 0.03, 0.078], [0.043, 0.024, 0.034], hide, { k: 0.016 });
        for (let i = 0; i < 5; i++) {
          const x = s * (-0.034 + i * 0.0172),
            l = 0.085 - i * 0.007;
          c.limb(t, [q(x, floor + 0.028, 0.09, 0.0125), q(x * 1.2, floor + 0.036, 0.09 + l * 0.45, 0.0108), q(x * 1.35, floor + 0.012, 0.09 + l, 0.0092)], i % 2 ? hide : livid, { k: 0.006, smooth: 2 });
          c.fang(t, [q(x * 1.35, floor + 0.017, 0.084 + l, 0.0072), q(x * 1.4, floor + 0.012, 0.104 + l, 0.0052), q(x * 1.45, floor + 0.002, 0.12 + l, 0.001)], nail, 6);
        }
        c.stain(t, q(0, floor + 0.01, 0.15, 0).slice(0, 3) as unknown as V3, 0.06, dry, 0.8);
      }
    });
    c.bake(0.0084, 0.0009, 28, 0.024);
    legs.forEach(({ rear }, i) => {
      if (rear) return;
      hand(c, palms[i]!, f.from, soles[i], flat, { skin: hide, dark: livid, nail, blood: dry });
    });
    c.bake(0.0064, 0.0006, 44, 0.013);
  }

  /** Crânio de cachorro: o couro acaba no meio do focinho. */
  function muzzle(clay: Clay, rnd: () => number) {
    const c = snub(clay);
    c.mass(HEAD, [0, 0.068, 0.02], [0.079, 0.08, 0.125], hide, { k: 0.04 });
    c.mass(HEAD, [0, 0.088, 0.135], [0.05, 0.032, 0.05], hide, { k: 0.035 });
    c.limb(HEAD, [[0, 0.122, 0.135, 0.009], [0, 0.152, 0.03, 0.0105], [0, 0.118, -0.08, 0.015]], pale, { k: 0.034, smooth: 3 });
    c.limb(HEAD, [[0, 0.04, 0.16, 0.054], [0, 0.018, 0.25, 0.042], [0, 0.008, 0.35, 0.0345], [0, 0.002, 0.44, 0.0285]], hide, { k: 0.03, smooth: 4 });
    for (const s of sides) {
      const own = s > 0 ? livid : hide;
      c.limb(HEAD, [[s * 0.044, -0.016, 0.17, 0.03], [s * 0.034, -0.02, 0.28, 0.0225], [s * 0.024, -0.02, 0.4, 0.0185]], s > 0 ? meat : hide, { k: 0.02, smooth: 3 });
      // Têmpora: músculo de morder; por fora passa a arcada de osso.
      c.mass(HEAD, [s * 0.054, 0.078, 0.03], [0.027, 0.046, 0.085], own, { k: 0.034 });
      for (let i = 0; i < 4; i++) c.limb(HEAD, [[s * (0.05 + i * 0.006), 0.13 - i * 0.012, -0.03 + i * 0.034, 0.005], [s * (0.08 + i * 0.002), 0.085, 0.02 + i * 0.016, 0.006], [s * 0.084, 0.03, 0.045 + i * 0.006, 0.005]], s > 0 && i % 2 ? meat : own, { k: 0.01, smooth: 2 });
      c.mass(HEAD, [s * 0.086, 0.044, 0.085], [0.011, 0.02, 0.028], livid, { k: 0.02, cut: true });
      c.limb(HEAD, [[s * 0.046, -0.002, 0.205, 0.0105], [s * 0.082, 0.004, 0.148, 0.0125], [s * 0.1, 0.01, 0.075, 0.0115], [s * 0.086, 0.012, -0.004, 0.0105]], s > 0 ? bone : pale, { k: 0.015, smooth: 4 });
      c.limb(HEAD, [[s * 0.088, 0.002, 0.05, 0.02], [s * 0.084, -0.05, 0.062, 0.021], [s * 0.072, -0.088, 0.072, 0.014]], s > 0 ? meat : hide, { k: 0.016, smooth: 3 });
      c.limb(HEAD, [[s * 0.012, 0.072, 0.2, 0.0095], [s * 0.044, 0.09, 0.176, 0.0115], [s * 0.071, 0.082, 0.13, 0.0095], [s * 0.066, 0.1, 0.07, 0.008]], hide, { k: 0.026, smooth: 3 });
      // Órbitas voltadas para a frente, como as de quem caça.
      c.mass(HEAD, [s * 0.06, 0.044, 0.192], [0.0265, 0.0215, 0.044], livid, { k: 0.01, cut: true, turn: [0, s * 0.5, s * 0.35] });
      if (s > 0) c.mass(HEAD, [0.052, 0.046, 0.16], [0.02, 0.0175, 0.045], pit, { k: 0.005, cut: true, turn: [0, 0.4, 0.3] });
      // Rosnado: o focinho enruga e puxa o lábio para longe dos dentes.
      for (let i = 0; i < 5; i++) c.limb(HEAD, [[s * 0.008, 0.052 - i * 0.0048, 0.225 + i * 0.03, 0.0016], [s * 0.026, 0.038 - i * 0.0045, 0.235 + i * 0.028, 0.0026], [s * 0.044 - s * i * 0.0025, 0.008 - i * 0.003, 0.215 + i * 0.026, 0.0016]], livid, { k: 0.008, cut: true, smooth: 2 });
      // Gengiva com a raiz de cada dente.
      const line: Bead[] = [];
      for (let i = 0; i <= 12; i++) {
        const z = 0.17 + (i / 12) * 0.294;
        line.push([s * arch(z), -0.043, z, 0.0092]);
      }
      c.limb(HEAD, line, gum, { k: 0.008 });
      for (let i = 0; i < 11; i++) {
        // Borda do couro, em farrapos.
        const z = 0.15 + i * 0.027,
          x = arch(z) + 0.006,
          l = 0.008 + 0.016 * rnd();
        c.limb(HEAD, [[s * x, -0.014, z, 0.0082], [s * (x + 0.004), -0.024 - l * 0.4, z + 0.004, 0.0046], [s * (x + 0.002), -0.026 - l, z + 0.006 * Math.sin(i * 2), 0.0014]], i % 3 === 1 ? raw : s > 0 ? livid : hide, { k: 0.008, smooth: 2 });
      }
    }
    // Ponte do nariz roída até o osso; a trufa ficou.
    c.limb(HEAD, [[0, 0.05, 0.255, 0.012], [0, 0.036, 0.33, 0.0115], [0, 0.026, 0.41, 0.01]], bone, { k: 0.012, smooth: 3 });
    c.mass(HEAD, [0, 0.011, 0.468], [0.0235, 0.0185, 0.0165], black, { k: 0.008 });
    for (const s of sides) {
      c.mass(HEAD, [s * 0.0095, 0.012, 0.483], [0.0056, 0.0066, 0.013], pit, { k: 0.003, cut: true });
      c.limb(HEAD, [[s * 0.012, 0.008, 0.483, 0.002], [s * 0.022, 0.005, 0.472, 0.0016]], pit, { k: 0.002, cut: true });
    }
    c.limb(HEAD, [[0, 0.004, 0.486, 0.0014], [0, -0.022, 0.474, 0.0018]], pit, { k: 0.002, cut: true });
    c.mass(HEAD, [0, -0.082, 0.3], [0.031, 0.034, 0.19], pit, { k: 0.008, cut: true });
    // Céu da boca em gomos.
    for (let i = 0; i < 7; i++) c.limb(HEAD, [[-0.024, -0.049, 0.22 + i * 0.03, 0.0026], [0, -0.0455, 0.228 + i * 0.03, 0.0032], [0.024, -0.049, 0.22 + i * 0.03, 0.0026]], i % 2 ? raw : gum, { k: 0.009, smooth: 2 });
    // Orelhas: uma em pé, rasgada; da outra sobrou a base mastigada.
    c.limb(HEAD, [[-0.052, 0.115, -0.018, 0.026], [-0.082, 0.18, -0.05, 0.023], [-0.1, 0.235, -0.1, 0.009]], hide, { k: 0.022, smooth: 3 });
    c.limb(HEAD, [[-0.056, 0.13, 0.008, 0.017], [-0.088, 0.188, -0.022, 0.0165], [-0.108, 0.24, -0.076, 0.007]], livid, { k: 0.007, cut: true, smooth: 3 });
    for (const [y, z] of [[0.21, -0.07], [0.175, -0.035]] as const) c.mass(HEAD, [-0.112, y, z], [0.02, 0.007, 0.02], dry, { k: 0.004, cut: true, turn: [0, 0, 0.5] });
    for (let i = 0; i < 6; i++) c.limb(HEAD, [[0.05 + 0.008 * Math.sin(i), 0.108, -0.012 - i * 0.006, 0.0125], [0.068 + 0.012 * Math.sin(i * 1.7), 0.135 + 0.014 * rnd(), -0.02 - i * 0.009, 0.0046]], i % 2 ? raw : hide, { k: 0.01 });
    // Pálpebras do olho de gente.
    const L = (x: number, y: number, z: number, r: number): Bead => [-x, y, z, r];
    c.limb(HEAD, [L(0.034, 0.034, 0.197, 0.0036), L(0.052, 0.061, 0.196, 0.0042), L(0.074, 0.05, 0.171, 0.0036)], livid, { k: 0.007, smooth: 3 });
    c.limb(HEAD, [L(0.034, 0.032, 0.197, 0.0034), L(0.055, 0.0265, 0.19, 0.0042), L(0.075, 0.045, 0.17, 0.0034)], livid, { k: 0.007, smooth: 3 });
    c.limb(HEAD, [L(0.036, 0.034, 0.1985, 0.0013), L(0.055, 0.031, 0.1925, 0.0014), L(0.073, 0.0455, 0.173, 0.0013)], raw, { k: 0.002, smooth: 3 });
    for (const [x, y, z, r, tone, w] of [
      [-0.055, 0.045, 0.19, 0.03, livid, 0.85],
      [0.055, 0.045, 0.19, 0.032, clot, 0.9],
      [0.06, 0.0, 0.2, 0.034, blood, 0.8],
      [0.0, 0.03, 0.36, 0.03, raw, 0.8],
      [0.012, 0.01, 0.42, 0.024, clot, 0.8],
      [-0.035, 0.0, 0.33, 0.03, raw, 0.75],
      [-0.03, 0.01, 0.42, 0.024, dry, 0.75],
      [0.05, 0.1, 0.05, 0.05, clot, 0.75],
      [-0.03, 0.12, 0.04, 0.04, rot, 0.75],
      [-0.1, 0.23, -0.09, 0.035, dry, 0.9],
      [0.095, 0.01, 0.06, 0.03, dry, 0.6],
    ] as const) c.stain(HEAD, [x, y, z], r, tone, w);
    for (let i = 0; i < 150; i++) {
      // Pelo curto no que sobrou da testa e da nuca.
      const a = (rnd() - 0.5) * 2.3 - 0.25,
        z = 0.13 - 0.22 * rnd(),
        q = c.touch(HEAD, [Math.sin(a) * 0.2, 0.05 + Math.cos(a) * 0.2, z], [0, 0.04, z]),
        l = 0.018 + 0.016 * rnd();
      c.solid(HEAD, tube([q, [q[0] + Math.sin(a) * 0.006, q[1] + Math.cos(a) * 0.006, q[2] - l * 0.5], [q[0] + Math.sin(a) * 0.006, q[1] + Math.cos(a) * 0.003 - 0.002, q[2] - l]], 0.0008, 3, 3), fur);
    }
    c.bake(0.0046, 0.0004, 56, 0.012);

    // ── Mandíbula ─────────────────────────────────────────────────────────
    const low = (z: number) => arch(z + 0.075) * 0.9;
    for (const s of sides) {
      const bare = s > 0;
      c.limb(JAW, [[s * 0.08, 0.055, -0.004, 0.0095], [s * 0.078, 0.0, 0.005, 0.0145], [s * 0.066, -0.042, 0.06, 0.0165], [s * 0.044, -0.046, 0.19, 0.0145], [s * 0.026, -0.04, 0.3, 0.0135], [0, -0.034, 0.362, 0.0135]], bare ? bone : hide, { k: 0.012, smooth: 4 });
      c.limb(JAW, [[s * 0.082, 0.03, 0.02, 0.013], [s * 0.078, -0.022, 0.034, 0.018], [s * 0.066, -0.046, 0.07, 0.011]], bare ? meat : hide, { k: 0.014, smooth: 3 });
      const line: Bead[] = [];
      for (let i = 0; i <= 11; i++) {
        const z = 0.09 + (i / 11) * 0.298;
        line.push([s * low(z), -0.021, z, 0.0088]);
      }
      c.limb(JAW, line, gum, { k: 0.008 });
      if (bare) for (let i = 0; i < 5; i++) c.limb(JAW, [[0.07 - i * 0.006, -0.032, 0.07 + i * 0.05, 0.007], [0.058 - i * 0.006, -0.055, 0.09 + i * 0.05, 0.0045]], raw, { k: 0.008 });
      c.stain(JAW, [s * 0.05, -0.045, 0.2], 0.05, bare ? clot : livid, 0.7);
      if (bare) for (const [y, z, r, tone] of [[-0.01, 0.0, 0.03, clot], [-0.055, 0.09, 0.03, dry], [-0.02, 0.13, 0.022, blood], [-0.055, 0.28, 0.035, rot]] as const) c.stain(JAW, [0.06 - z * 0.08, y, z], r, tone, 0.75);
    }
    c.mass(JAW, [0, -0.045, 0.17], [0.045, 0.012, 0.17], meat, { k: 0.014 });
    // Língua larga e roxa, que cai pelo lado.
    for (const x of [-0.011, 0.011]) {
      c.limb(JAW, [[x, -0.03, 0.03, 0.0165], [x * 1.1, -0.018, 0.16, 0.0155], [x * 1.1 + 0.008, -0.002, 0.27, 0.0125], [x + 0.022, -0.004, 0.33, 0.0105]], lick, { k: 0.01, smooth: 4 });
      c.limb(TONGUE[0], [[x - 0.004, 0.008, -0.012, 0.0108], [x, 0.0, 0.012, 0.0102], [x + 0.008, -0.062, 0.02, 0.0098]], lick, { k: 0.01, smooth: 3 });
      c.limb(TONGUE[1], [[x, 0, 0, 0.0098], [x * 0.9 + 0.003, -0.04, 0.003, 0.0088], [x * 0.3, -0.076, 0.008, 0.005]], lick, { k: 0.01, smooth: 3 });
    }
    c.stain(TONGUE[1], [0, -0.07, 0], 0.03, dry, 0.7);
    c.stain(JAW, [0.0, -0.04, 0.35], 0.045, clot, 0.8);
    c.bake(0.0046, 0.0004, 56, 0.01);

    // ── Dentes de cão ─────────────────────────────────────────────────────
    const hue = () => (rnd() < 0.34 ? brown : tooth);
    for (const lower of [false, true])
      for (const s of sides) {
        const id = lower ? JAW : HEAD,
          d = lower ? 1 : -1,
          y0 = lower ? -0.021 : -0.043,
          at = (z: number): V3 => [s * (lower ? low(z) : arch(z)), y0, z],
          cz = lower ? 0.352 : 0.418;
        for (let i = 0; i < 3; i++) {
          if (rnd() < 0.12) continue;
          const x = s * (0.0055 + i * 0.0088) * (lower ? 0.85 : 1),
            z = (lower ? 0.386 : 0.463) - i * i * 0.0026,
            l = (0.0135 + i * 0.0025) * (0.85 + 0.3 * rnd());
          c.fang(id, [[x, y0 - d * 0.006, z, 0.0044], [x, y0 + d * l * 0.6, z + 0.002, 0.004], [x, y0 + d * l, z, 0.0016]], hue(), 7);
        }
        // Presas curvas: as de baixo passam na frente das de cima.
        const l = (lower ? 0.049 : 0.058) * (0.92 + 0.14 * rnd()),
          [x, , z] = at(cz);
        c.fang(id, [[x, y0 - d * 0.012, z - 0.006, 0.0092], [x * 1.06, y0 + d * l * 0.32, z + 0.004, 0.0088], [x * 1.12, y0 + d * l * 0.72, z + 0.003, 0.0058], [x * 1.1, y0 + d * l, z - 0.006, 0.001]], tooth, 10);
        c.limb(id, [[x, y0, z - 0.004, 0.0118], [x * 1.05, y0 + d * 0.007, z, 0.0105]], gum, { k: 0.004 });
        // Pré-molares e o carniceiro, cada um com três pontas.
        const row = lower ? ([[0.31, 0.011, 0.012], [0.282, 0.016, 0.017], [0.25, 0.019, 0.019], [0.212, 0.027, 0.025], [0.175, 0.016, 0.018]] as const) : ([[0.382, 0.012, 0.012], [0.354, 0.017, 0.017], [0.322, 0.02, 0.019], [0.284, 0.03, 0.026], [0.246, 0.017, 0.02]] as const);
        for (const [z, h, w] of row) {
          if (rnd() < 0.1) continue;
          const [x] = at(z),
            tone = hue();
          for (const [dz, k] of [[0.02, 1], [0.32, 0.55], [-0.3, 0.62]] as const) {
            const geo = new T.ConeGeometry(w * (k === 1 ? 0.36 : 0.24), h * k + 0.008, 7).scale(0.55, 1, 1);
            if (!lower) geo.rotateX(Math.PI);
            c.solid(id, geo.rotateZ((rnd() - 0.5) * 0.14).translate(x, y0 + d * (h * k * 0.5 - 0.002), z + dz * w), tone);
          }
        }
      }
    c.bake(0.0036, 0.0003, 70, 0.006);
    // ── Olhos ─────────────────────────────────────────────────────────────
    eyeball(clay, HEAD, [-0.0535, 0.0435, 0.1765], 0.0178, [-0.28, 0.02, 1], tones, 0.3, 0.46);
    c.solid(HEAD, knob([0.0535, 0.045, 0.158], 0.0048, 0.0048, 0.004, 12), ember);
    c.solid(HEAD, new T.TorusGeometry(0.0072, 0.0018, 6, 16).rotateY(0.4).translate(0.0532, 0.045, 0.1575), iron);
  }

  /** O mesmo barro, com o que passa dos olhos empurrado para trás. */
  function snub(c: Clay): Pick<Clay, "limb" | "mass" | "stain" | "touch" | "fang" | "solid" | "bake"> {
    const at = (id: number, z: number) => (id === HEAD ? near(z) : id === JAW ? near(z + J[2]) - J[2] : z),
      row = (id: number, beads: Bead[]) => beads.map(([x, y, z, r]): Bead => [x, y, at(id, z), r]);
    return {
      limb: (id, beads, tone, o) => c.limb(id, row(id, beads), tone, o),
      mass: (id, [x, y, z], [a, b, d], tone, o) => c.mass(id, [x, y, at(id, z)], [a, b, at(id, z + d / 2) - at(id, z - d / 2)], tone, o),
      stain: (id, [x, y, z], r, tone, amount) => c.stain(id, [x, y, at(id, z)], r, tone, amount),
      touch: (id, from, to) => c.touch(id, from, to),
      fang: (id, beads, tone, around) => c.fang(id, row(id, beads), tone, around),
      solid: (id, geo, tone) => {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, at(id, p.getZ(i)));
        return c.solid(id, geo, tone);
      },
      bake: (...a) => c.bake(...a),
    };
  }

  function irons(clay: Clay) {
    const c = snub(clay);
    // Coleira de contenção: os pinos entram na carne.
    const collar = (g: T.BufferGeometry) => g.rotateX(0.95).translate(0, -0.082, 0.09);
    c.solid(NECK, collar(new T.TorusGeometry(0.094, 0.0125, 9, 34)), iron);
    c.solid(NECK, collar(new T.TorusGeometry(0.098, 0.0065, 6, 34).translate(0, 0, 0.014)), rust);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      c.solid(NECK, collar(new T.CylinderGeometry(0.0034, 0.0062, 0.05, 7).translate(0, 0.102, 0).rotateZ(a)), i % 3 ? steel : rust);
      c.solid(NECK, collar(knob([0, 0.125, 0], 0.0072, 0.005, 0.0072, 6).rotateZ(a) as T.BufferGeometry), iron);
    }
    // Corrente arrebentada.
    for (let i = 0; i < 7; i++) c.solid(NECK, new T.TorusGeometry(0.0145, 0.0038, 6, 12).scale(0.72, 1.2, 1).rotateY(i % 2 ? 1.5 : 0.1).translate(-0.03 + i * 0.002, -0.205 - i * 0.026, 0.045 + i * 0.002), i % 3 === 1 ? rust : steel);
    // Focinheira de arame: arrebentou e a carne fechou por cima.
    c.solid(HEAD, new T.TorusGeometry(0.0475, 0.0026, 6, 26, Math.PI * 1.15).scale(1, 0.96, 1).rotateZ(-0.24).translate(0, 0.0, 0.315), rust);
    c.solid(HEAD, tube([[0.004, 0.047, 0.315], [0.003, 0.062, 0.25], [0.004, 0.098, 0.19], [0.006, 0.136, 0.1], [0.005, 0.158, 0.02]], 0.0026, 5, 20), rust);
    // Cabo do sensor, da órbita vazia até a espinha.
    c.solid(HEAD, tube([[0.056, 0.05, 0.155], [0.085, 0.09, 0.13], [0.078, 0.128, 0.05], [0.05, 0.13, -0.05], [0.03, 0.12, -0.13]], 0.0036, 6, 26), black);
    c.solid(BODY, tube([[0.035, 0.24, 0.6], [0.05, 0.255, 0.42], [0.042, 0.225, 0.2], [0.05, 0.19, 0.02]], 0.0045, 6, 26), black);
  }

  // ── Marcha: rasteja baixo quando procura e galopa quando acha ───────────
  const gait = new Crawl({
      legs: legs.map(({ s, rear, end }, i) => ({
        x: end[0] - s * 0.02,
        z: end[2] - 0.47 + (rear ? 0.14 : -0.02),
        walk: [0.75, 0, 0.25, 0.5][i],
        run: [0.88, 0.38, 0, 0.5][i],
        ...(rear ? { ankle: HOCK, ball: 0.075 } : { ankle: WRIST, ball: 0.15 }),
      })),
      ankle: -SOLE,
      ball: 0.11,
      heel: 0.03,
      sweep: [0.4, 0.19, 0.98],
      duty: [0.78, 0.52, 0.31],
      fast: [2.6, 4.4],
      lift: 0.1,
      push: 0.62,
      weight: 0.55,
    }),
    struts = legs.map(({ s, rear, up, low, foot, end, knee }) => ({
      joints: [f.bones[up], f.bones[low]],
      tip: new T.Vector3(end[0] - knee[0], end[1] - knee[1], end[2] - knee[2]),
      bend: new T.Vector3(s * (rear ? 0.12 : 0.28), 0.1, rear ? 1 : -1),
      foot: f.bones[foot],
    })),
    neck = f.bones[NECK],
    loin = f.bones[LOIN],
    hips = f.bones[HIPS],
    man0 = f.bones[MAN],
    chin = f.bones[CHIN],
    spine = TAIL.map((id) => f.bones[id]),
    crane = new T.Vector3(...H).sub(neck.position),
    tongue = f.bones[TONGUE[0]];
  let daze = 0,
    bend = 0,
    rise = 0;
  function walk(b: Beat) {
    const { body, head } = rig,
      { run, going, jolt } = gait,
      soft = b.calm ? 0.6 : 1,
      free = b.kill ? 1 - b.kill.pose.face.w : 1,
      still = (1 - going) * soft,
      pace = 1 - run,
      // Galope: a garupa entra por baixo, as costas esticam, o peito despenca.
      gather = gait.beat(0.46) * run,
      fall = gait.beat(0.2) * run,
      idle = Math.sin(b.t * 0.7 + 0.6 * Math.sin(b.t * 0.23)) * still,
      pant = Math.sin(b.air * 1.9);
    daze += ((b.stunned && !b.kill ? 1 : 0) - daze) * (1 - Math.exp(-b.dt * 6));
    bend += (b.turn - bend) * (1 - Math.exp(-b.dt * 6));
    const shake = daze * (0.5 * Math.sin(b.t * 31) + 0.5 * Math.sin(b.t * 47));
    // Procurando, o peito quase encosta no chão.
    const low = 0.05 * going * pace + 0.075 * b.alert * (1 - b.hunt) + 0.05 * b.hunt * (1 - run);
    body.position.set(
      (0.028 * gait.beat(0.3) * pace + 0.03 * idle) * soft + 0.012 * shake,
      -0.4 - low - 0.03 * run + (-0.014 * gait.beat(0.1, 2) * pace + 0.05 * -Math.cos(4 * Math.PI * (gait.phase - 0.2)) * run * going) * soft + jolt + 0.006 * pant * still - 0.34 * daze,
      -0.47 + 0.05 * gather + 0.06 * b.hunt - 0.1 * b.wind + 0.12 * b.snap,
    );
    body.rotation.set(
      (0.05 * b.alert + 0.13 * fall + 0.022 * gait.beat(0.05, 2) * pace) * soft + 0.24 * daze - 0.12 * b.wind + 0.1 * b.snap,
      (0.07 * gait.beat(0.05) * pace * soft + bend * 0.2) * free,
      (0.06 * gait.beat(0.3) * pace * soft - bend * 0.14 + 0.03 * idle) * free + 0.3 * daze + 0.02 * shake,
    );
    // A coluna ondula de lado andando e dobra para cima e para baixo correndo.
    loin.rotation.set(-0.27 * gather - 0.05 * b.hunt * pace + 0.1 * daze, (-0.15 * gait.beat(0.05) * pace * soft - bend * 0.3) * free, -0.07 * gait.beat(0.3) * pace * soft);
    hips.rotation.set(-0.3 * gather + 0.04 * pant * still * 0.3, (-0.1 * gait.beat(0.02) * pace * soft - bend * 0.25) * free, 0.09 * gait.beat(0.55) * pace * soft);
    loin.scale.set(1 + 0.03 * pant + 0.05 * b.voice, 1 + 0.02 * pant, 1);
    if (!b.kill) {
      // Cravada na Kai: a cabeça compensa o que o corpo faz e sobe perto dela.
      const up = b.calm ? 0.3 : 0.22 + 0.2 * b.alert + 0.62 * b.near * b.alert - 0.3 * daze;
      rise += (up - rise) * (1 - Math.exp(-b.dt * 5));
      head.rotation.x += 0.9 * -body.rotation.x + 0.1 * b.alert + 0.045 * gait.beat(0.12, 2) * soft - 0.12 * run + 0.25 * daze - 0.5 * rise * (0.4 + b.near);
      head.rotation.y -= 0.8 * body.rotation.y;
      head.rotation.z += -0.7 * body.rotation.z + 0.3 * daze + 0.05 * shake;
    }
  }
  function flex(b: Beat) {
    const { head, jaw } = rig;
    head.scale.setScalar(1.24);
    neck.rotation.set(head.rotation.x * 0.45 + 0.1 * gait.beat(0.3) * gait.run - (b.kill ? 0 : rise), head.rotation.y * 0.5, head.rotation.z * 0.4);
    // A cabeça vai na ponta do pescoço, embora não seja filha dele.
    head.position.copy(crane).applyEuler(neck.rotation).add(neck.position);
    if (b.kill) head.position.lerp(rest, b.kill.pose.face.w);
    // A língua encolhe antes de encostar no piso (posição do quadro anterior).
    tongue.scale.y = T.MathUtils.clamp((tongue.matrixWorld.elements[13] - b.floor - 0.05) / 0.2, 0.25, 1);
    // Ele fala junto: o que está preso no peito repete o rosnado, sem som.
    const mumble = 0.12 + 0.05 * Math.sin(b.t * 1.7) + 0.34 * b.voice + 0.09 * b.hunt * (0.5 + 0.5 * Math.sin(b.t * 9.1));
    chin.rotation.x = mumble + 0.15 * Math.max(0, jaw.rotation.x - 0.3);
    man0.rotation.set(0.12 + 0.05 * Math.sin(b.t * 0.9), 1.38 + 0.06 * Math.sin(b.t * 0.6 + 1) + 0.12 * b.turn, -0.3 + 0.06 * Math.sin(b.t * 0.47));
    // Rabo entre as pernas, duro; levanta quando corre.
    const lift = 0.42 * gait.run + 0.2 * b.hunt;
    spine.forEach((p, i) => {
      const lag = b.t * (1.3 + 1.6 * b.hunt) - i * 0.7;
      p.rotation.set((i ? 0.02 : -0.55) + lift * (i ? 0.12 : 1) + 0.05 * Math.sin(lag * 0.8) + 0.1 * gait.beat(0.4 + i * 0.05) * gait.run, (0.09 * Math.sin(lag) + 0.05 * gait.beat(0.1 + i * 0.06) * (1 - gait.run)) * (b.calm ? 0.6 : 1), 0);
    });
  }
  const rest = new T.Vector3(...H);
  const front = (i: 0 | 1) => {
    const { up, low, s } = legs[i * 2];
    return { joints: [f.bones[up], f.bones[low]], tip: struts[i * 2].tip, bend: new T.Vector3(s, 0.35, 0) };
  };
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: { left: front(0), right: front(1) },
    gaze: new T.Vector3(0, 0.008, near(0.485)),
    rooted: true,
    gait,
    walk,
    tread(b) {
      plod(struts, gait.feet, b.root, !!b.kill);
      TOES.forEach((id, i) => {
        // Os dedos ficam no piso enquanto o resto do pé, ou da mão, já subiu.
        const foot = gait.feet[i];
        if (claws[i]) claws[i](foot);
        else f.bones[id].rotation.x = -foot.pitch * (foot.down ? 1 : 0.62);
      });
    },
    flex,
  };
}
