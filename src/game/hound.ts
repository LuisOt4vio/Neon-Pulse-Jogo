import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import type { Spit } from "./carcass";
import type { Beast, Beat, Rig } from "./beast";

// Interceptor: um cão de caça montado com o que sobrou de cobaias. Corre
// sobre braços e pernas humanos compridos demais, o crânio rasgou a pele do
// rosto e virou focinho, as costelas abriram e ainda há alguém preso lá
// dentro. Tudo é uma malha só, esticada sobre as articulações que a animação
// dos Firewalls já move.

const skin: Tone = { color: 0x38332a },
  livid: Tone = { color: 0x31272a },
  corpse: Tone = { color: 0x6f6654 },
  meat: Tone = { color: 0x300b07 },
  raw: Tone = { color: 0x3f110b },
  gut: Tone = { color: 0x552a22 },
  blood: Tone = { color: 0x1f0302 },
  bone: Tone = { color: 0x6b5f49 },
  tooth: Tone = { color: 0x8d7950 },
  pit: Tone = { color: 0x0a0303 },
  nail: Tone = { color: 0x1c1410 },
  // Lisa e molhada: brilha onde a luz pega e some no resto, como baba.
  slime: Tone = { color: 0x857a5e, channel: -1, finish: [0.28, 0.16] },
  iron: Tone = { color: 0x2f3436, channel: -1, finish: [0.45, 0.6] },
  steel: Tone = { color: 0x5a5850, channel: -1, finish: [0.62, 0.5] },
  rust: Tone = { color: 0x33190f, channel: -1, finish: [0.16, 0.9] },
  // Olhos por igual, sem anel nem pupila: brasa acesa no fundo da órbita.
  ember: Tone = { color: 0xf0400f, channel: 1 };

/** Onde a cabeça se prende ao corpo. */
export const HOUND_HEAD = [0, -0.25, 0.88] as const;
/** Altura do piso no espaço de cada pata. */
export const HOUND_SOLE = -0.105;

export function hound(rig: Rig): Beast {
  const { body, head, jaw, tail, legs, shins, paws, sway } = rig;
  const bones: T.Group[] = [],
    origins: V3[] = [],
    where = new Map<T.Object3D, number>();
  const bind = (p: T.Group) => {
    const up = p === body ? undefined : where.get(p.parent!)!;
    const o: V3 =
      up === undefined
        ? [0, 0, 0]
        : [
            origins[up][0] + p.position.x,
            origins[up][1] + p.position.y,
            origins[up][2] + p.position.z,
          ];
    where.set(p, bones.push(p) - 1);
    origins.push(o);
    return bones.length - 1;
  };
  const joint = (parent: T.Group, x: number, y: number, z: number) => {
    const p = new T.Group();
    p.position.set(x, y, z);
    parent.add(p);
    return p;
  };

  // ── Articulações ──────────────────────────────────────────────────────
  jaw.position.set(0, -0.085, 0.07);
  tail.position.set(0, 0.07, -0.84);
  for (const s of [-1, 1])
    for (const rear of [false, true]) {
      const leg = joint(body, s * (rear ? 0.25 : 0.35), rear ? -0.04 : 0, rear ? -0.68 : 0.5),
        shin = rear
          ? joint(leg, s * 0.13, -0.44, 0.31)
          : joint(leg, s * 0.2, -0.47, -0.28),
        paw = rear
          ? joint(shin, s * 0.02, -0.57, -0.3)
          : joint(shin, -s * 0.06, -0.55, 0.32);
      legs.push(leg);
      shins.push(shin);
      paws.push(paw);
    }
  const BODY = bind(body),
    HEAD = bind(head),
    JAW = bind(jaw);
  const LEG = legs.map(bind),
    SHIN = shins.map(bind),
    PAW = paws.map(bind);
  const spineTail = [tail];
  for (let i = 1; i < 5; i++) spineTail.push(joint(spineTail[i - 1], 0, 0.02 - i * 0.012, -0.2));
  const TAIL = spineTail.map(bind);
  const neck = joint(body, 0, 0.06, 0.66),
    loin = joint(body, 0, 0.04, -0.3);
  const NECK = bind(neck),
    LOIN = bind(loin);
  // Tripas em dois tempos: a ponta chega depois.
  const ropes = [
    { at: [-0.05, -0.2, 0.0], fall: 0.27, r: 0.047 },
    { at: [0.06, -0.19, -0.12], fall: 0.21, r: 0.041 },
    { at: [-0.01, -0.17, -0.24], fall: 0.24, r: 0.036 },
  ].map(({ at, fall, r }, i) => {
    const a = sway(loin, [at[0], at[1], at[2] + 0.1], 0.16, 0.1, 0.12, 1.5 + i * 0.31, i * 1.9, 0.3),
      b = sway(a, [0.02 - i * 0.02, -fall, 0], 0.26, 0.1, 0.2, 1.5 + i * 0.31, i * 1.9 - 0.9, 0.42);
    return { a: bind(a), b: bind(b), fall, r };
  });
  // O braço de quem ficou preso dentro das costelas.
  const limpA = sway(body, [0.2, -0.25, 0.2], 0.12, 0.08, 0.07, 1.27, 0.6, 0.2),
    limpB = sway(limpA, [0.07, -0.27, -0.02], 0.2, 0.12, 0.1, 1.27, -0.3, 0.34),
    limpC = sway(limpB, [0, -0.24, 0.03], 0.3, 0.2, 0.16, 1.27, -1.1, 0.4);
  const LIMP = [limpA, limpB, limpC].map(bind);
  const tongue = sway(jaw, [0.035, -0.028, 0.36], 0.2, 0.1, 0.16, 2.1, 0.4, 0.4),
    lick = sway(tongue, [0.012, -0.07, 0.035], 0.32, 0.14, 0.24, 2.1, -0.6, 0.6);
  const TONGUE = [tongue, lick].map(bind);
  // Baba: fios entre as arcadas e a que escorre pelos cantos da boca.
  const SPAN = 0.2,
    spit: Spit = { span: SPAN, webs: [], leaks: [] };
  const WEB = [-0.075, -0.045, 0.02, 0.058, 0.082].map((x, i) => {
    const z = 0.45 - Math.abs(x) * 2.9,
      pivot = joint(head, x, -0.1, z);
    spit.webs.push({ pivot, tip: new T.Vector3(x * 0.94, -0.005, z - 0.08) });
    return { id: bind(pivot), i };
  });
  /** Lado de fora da mandíbula na altura `z` do focinho. */
  const lip = (z: number) =>
    z < 0.18
      ? T.MathUtils.mapLinear(z, 0.05, 0.18, 0.13, 0.108)
      : z < 0.31
        ? T.MathUtils.mapLinear(z, 0.18, 0.31, 0.108, 0.08)
        : T.MathUtils.mapLinear(z, 0.31, 0.38, 0.08, 0.044);
  const LEAK = (
    [
      [1, 0.085, 0.22],
      [-1, 0.13, 0.28],
      [1, 0.2, 0.2],
      [-1, 0.255, 0.24],
      [1, 0.32, 0.25],
    ] as const
  ).map(([s, z, length], i) => {
    const pivot = joint(jaw, s * (lip(z) + 0.003), -0.076, z),
      bead = joint(jaw, pivot.position.x, pivot.position.y, z);
    spit.leaks.push({
      pivot,
      bead,
      out: new T.Vector3(s, 0, 0),
      length,
      rate: 0.13 + ((i * 0.37) % 1) * 0.08,
      clock: (i * 0.31) % 1,
      lag: new T.Vector3(),
      seen: 0,
    });
    return { id: bind(pivot), drop: bind(bead), s, z, i };
  });

  function carve() {
    const c = new Clay(origins);
    const rib = (s: number, i: number, a: number, lift = 0): V3 => {
      const z = 0.6 - i * 0.1,
        w = Math.sqrt(Math.max(0.1, 1 - ((z - 0.3) / 0.56) ** 2));
      return [
        s * Math.sin(a) * (0.29 * w + lift),
        -0.07 + Math.cos(a) * (0.33 * w + lift),
        z - 0.1 * Math.sin(a * 0.9) - 0.03 * a,
      ];
    };

    // ── Tronco ──────────────────────────────────────────────────────────
    c.mass(BODY, [0, -0.07, 0.3], [0.285, 0.33, 0.44], skin, { k: 0.08 });
    c.limb(NECK, [[0, 0.04, -0.12, 0.2], [0, -0.03, 0.08, 0.165]], skin, { k: 0.12 });
    c.limb(HEAD, [[0, 0.06, -0.14, 0.15], [0, 0.04, 0.0, 0.125]], skin, { k: 0.1 });
    c.limb(BODY, [[0, 0.16, 0.62, 0.12], [0, 0.23, 0.42, 0.14], [0, 0.19, 0.12, 0.11], [0, 0.13, -0.1, 0.09]], skin, { k: 0.1, smooth: 3 });
    // Cintura chupada: pele colada na coluna.
    c.limb(LOIN, [[0, -0.1, 0.26, 0.17], [0, -0.03, 0.02, 0.115], [0, -0.03, -0.24, 0.13]], skin, { k: 0.12, smooth: 3 });
    c.mass(BODY, [0, 0, -0.67], [0.2, 0.17, 0.24], skin, { k: 0.1 });
    for (const s of [-1, 1]) {
      // Escápulas saltadas e bacia furando a pele.
      c.limb(BODY, [[s * 0.13, 0.33, 0.24, 0.032], [s * 0.24, 0.25, 0.36, 0.05], [s * 0.35, 0.02, 0.5, 0.09]], skin, { k: 0.05, smooth: 3 });
      c.limb(BODY, [[s * 0.08, 0.17, -0.5, 0.03], [s * 0.19, 0.11, -0.56, 0.045], [s * 0.2, 0.0, -0.72, 0.06]], skin, { k: 0.05, smooth: 3 });
      // Peitoral rasgado descendo para o braço.
      c.limb(BODY, [[s * 0.05, -0.3, 0.6, 0.07], [s * 0.2, -0.16, 0.62, 0.09], [s * 0.34, -0.02, 0.52, 0.1]], s > 0 ? meat : skin, { k: 0.05, smooth: 3 });
      // Tendões do pescoço, esticados até o crânio.
      for (let i = 0; i < 4; i++) {
        const a = 0.35 + i * 0.62;
        c.limb(BODY, [[s * Math.sin(a) * 0.2, 0.08 + Math.cos(a) * 0.19, 0.6, 0.026], [s * Math.sin(a) * 0.17, 0.02 + Math.cos(a) * 0.16, 0.72, 0.022]], i % 2 ? raw : skin, { k: 0.025 });
        c.limb(HEAD, [[s * Math.sin(a) * 0.17, 0.27 + Math.cos(a) * 0.16, -0.16, 0.022], [s * Math.sin(a) * 0.125, 0.06 + Math.cos(a) * 0.11, 0.0, 0.018]], i % 2 ? raw : skin, { k: 0.025 });
      }
    }
    for (let i = 0; i < 4; i++) {
      const z = -0.1 + i * 0.075,
        y = 0.3 - i * 0.05;
      c.mass(NECK, [0, y - 0.012, z], [0.038, 0.034, 0.03], bone, { k: 0.02 });
      c.limb(NECK, [[0, y, z, 0.022], [0.01 * (i % 2 ? 1 : -1), y + 0.075 - i * 0.008, z - 0.05, 0.008]], bone, { k: 0.015 });
      for (const s of [-1, 1])
        c.limb(NECK, [[s * 0.03, y - 0.01, z, 0.018], [s * 0.13, y - 0.075, z + 0.01, 0.024], [s * 0.18, y - 0.18, z + 0.02, 0.02]], i % 2 ? skin : raw, { k: 0.022, smooth: 2 });
      c.stain(NECK, [0, y, z + 0.035], 0.06, i % 2 ? blood : meat, 0.85);
    }
    // Lado esquerdo: costelas marcando a pele esticada.
    for (let i = 0; i < 7; i++) {
      const line = (lift: number, r: number, shift = 0) =>
        [0.35, 0.75, 1.2, 1.65, 2.1, 2.5].map((a, n): Bead => [...rib(-1, i + shift, a, lift), r * (n > 4 ? 0.8 : 1)]);
      c.limb(BODY, line(-0.004, 0.024), skin, { k: 0.02, smooth: 2 });
      c.limb(BODY, line(0.012, 0.016, 0.5), livid, { k: 0.03, cut: true, smooth: 2 });
    }
    // Lado direito: a parede do peito foi arrancada.
    c.mass(BODY, [0.25, -0.1, 0.26], [0.17, 0.23, 0.3], pit, { k: 0.035, cut: true });
    c.mass(BODY, [0.05, -0.12, 0.24], [0.05, 0.2, 0.27], blood, { k: 0.04 });
    // Rosto de quem está lá dentro, gritando entre as costelas.
    c.mass(BODY, [0.135, -0.07, 0.27], [0.075, 0.12, 0.085], corpse, { k: 0.02 });
    c.mass(BODY, [0.175, -0.155, 0.27], [0.045, 0.05, 0.05], corpse, { k: 0.03 });
    c.limb(BODY, [[0.2, -0.045, 0.27, 0.01], [0.224, -0.085, 0.27, 0.016]], corpse, { k: 0.02 });
    for (const z of [0.235, 0.305]) {
      c.mass(BODY, [0.21, -0.045, z], [0.03, 0.019, 0.022], pit, { k: 0.012, cut: true });
      c.limb(BODY, [[0.196, -0.018, z - 0.025, 0.01], [0.203, -0.014, z + 0.02, 0.011]], corpse, { k: 0.015 });
    }
    c.mass(BODY, [0.22, -0.142, 0.27], [0.035, 0.035, 0.024], pit, { k: 0.012, cut: true });
    for (let i = 0; i < 7; i++) {
      const line = [0.3, 0.7, 1.15, 1.6, 2.05, 2.5].map((a): Bead => [...rib(1, i, a, 0.012), 0.019]);
      // Duas costelas quebradas: pontas soltas no ar.
      if (i === 2 || i === 4) {
        c.limb(BODY, line.slice(0, 3), bone, { k: 0.014, smooth: 3 });
        c.limb(BODY, line.slice(4), bone, { k: 0.014, smooth: 3 });
      } else c.limb(BODY, line, bone, { k: 0.014, smooth: 3 });
    }
    // Restos de músculo pendurados de uma costela à outra.
    for (const [i, a] of [[0, 0.9], [1, 1.9], [3, 0.75], [3, 2.0], [5, 1.0], [5, 1.7]] as const)
      c.limb(BODY, [[...rib(1, i, a, 0.012), 0.012], [...rib(1, i + 0.5, a + 0.2, -0.015), 0.006], [...rib(1, i + 1, a + 0.1, 0.012), 0.013]], raw, { k: 0.025, smooth: 3 });
    // Barriga aberta.
    c.mass(LOIN, [0, -0.16, 0.12], [0.09, 0.08, 0.2], pit, { k: 0.03, cut: true });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      c.mass(LOIN, [Math.sin(a) * 0.1, -0.15 - 0.02 * Math.abs(Math.cos(a)), 0.12 + Math.cos(a) * 0.21], [0.026, 0.035, 0.034], i % 2 ? raw : meat, { k: 0.03 });
    }
    // Vértebras rasgando a pele das costas.
    const back = (z: number) => 0.325 - 0.18 * Math.abs(z - 0.42) ** 1.25;
    for (let i = 0; i < 15; i++) {
      const z = 0.64 - i * 0.1,
        y = back(z),
        id = z < -0.12 && z > -0.5 ? LOIN : BODY,
        o = origins[id],
        h = 0.055 + 0.05 * Math.max(0, 1 - Math.abs(z - 0.4) * 1.6) + (i % 3) * 0.008;
      c.mass(id, [-o[0], y - o[1], z - o[2]], [0.04, 0.04, 0.034], bone, { k: 0.02 });
      c.limb(id, [[0, y - o[1], z - o[2], 0.024], [0.006 * ((i % 3) - 1), y + h - o[1], z - 0.05 - o[2], 0.01]], bone, { k: 0.015 });
      for (const s of [-1, 1])
        c.limb(id, [[0, y - 0.01 - o[1], z - o[2], 0.02], [s * 0.075, y - 0.012 - o[1], z - 0.02 - o[2], 0.013]], bone, { k: 0.02 });
      c.stain(id, [0, y - o[1], z + 0.05 - o[2]], 0.075, i % 2 ? meat : blood, 0.75);
    }

    // ── Braços da frente: humanos, longos, dobrados para trás ───────────
    [0, 2].forEach((n, side) => {
      const s = side ? 1 : -1,
        flay = side === 0;
      c.mass(LEG[n], [0, -0.02, 0], [0.125, 0.14, 0.14], skin, { k: 0.08 });
      c.limb(LEG[n], [[0, 0, 0, 0.12], [s * 0.07, -0.16, -0.08, 0.088], [s * 0.15, -0.34, -0.2, 0.058], [s * 0.2, -0.47, -0.28, 0.055]], skin, { k: 0.05, smooth: 3 });
      c.limb(LEG[n], [[s * 0.05, -0.08, 0.06, 0.04], [s * 0.11, -0.2, 0.0, 0.052], [s * 0.18, -0.4, -0.2, 0.025]], flay ? raw : skin, { k: 0.025, smooth: 3 });
      c.limb(LEG[n], [[s * 0.03, -0.06, -0.1, 0.05], [s * 0.1, -0.24, -0.19, 0.05], [s * 0.19, -0.44, -0.32, 0.024]], flay ? meat : skin, { k: 0.025, smooth: 3 });
      // Antebraço: dois ossos e cordas de tendão.
      c.mass(SHIN[n], [0, 0.01, -0.02], [0.056, 0.06, 0.062], skin, { k: 0.04 });
      c.limb(SHIN[n], [[0, 0, 0, 0.056], [-s * 0.0, -0.14, 0.09, 0.062], [-s * 0.04, -0.36, 0.21, 0.036], [-s * 0.06, -0.55, 0.32, 0.036]], flay ? meat : skin, { k: 0.04, smooth: 3 });
      if (flay) {
        c.limb(SHIN[n], [[s * 0.03, -0.12, 0.13, 0.021], [s * 0.015, -0.33, 0.25, 0.018], [-s * 0.02, -0.5, 0.33, 0.024]], bone, { k: 0.012, smooth: 3 });
        c.limb(SHIN[n], [[-s * 0.045, -0.1, 0.1, 0.018], [-s * 0.07, -0.32, 0.22, 0.013], [-s * 0.08, -0.5, 0.31, 0.014]], raw, { k: 0.012, smooth: 3 });
      } else
        for (const e of [-0.02, 0.025])
          c.limb(SHIN[n], [[e, -0.1, 0.13, 0.016], [e - s * 0.045, -0.36, 0.25, 0.011], [e - s * 0.06, -0.53, 0.345, 0.01]], skin, { k: 0.018, smooth: 3 });
      c.stain(SHIN[n], [0, -0.02, 0.03], 0.09, blood, 0.8);
      c.stain(LEG[n], [s * 0.12, -0.12, 0.02], 0.1, livid, 0.8);
    });
    // ── Pernas de trás ──────────────────────────────────────────────────
    [1, 3].forEach((n, side) => {
      const s = side ? 1 : -1;
      c.limb(LEG[n], [[0, 0.02, 0, 0.13], [s * 0.04, -0.14, 0.1, 0.115], [s * 0.1, -0.33, 0.24, 0.07], [s * 0.13, -0.44, 0.31, 0.06]], skin, { k: 0.07, smooth: 3 });
      c.limb(LEG[n], [[s * 0.06, 0.0, 0.07, 0.05], [s * 0.1, -0.18, 0.19, 0.055], [s * 0.14, -0.4, 0.34, 0.026]], side ? raw : skin, { k: 0.025, smooth: 3 });
      c.limb(LEG[n], [[s * 0.02, -0.04, -0.09, 0.06], [s * 0.07, -0.22, 0.03, 0.055], [s * 0.12, -0.42, 0.25, 0.022]], side ? meat : skin, { k: 0.025, smooth: 3 });
      c.mass(SHIN[n], [0, 0.01, 0.02], [0.055, 0.062, 0.055], side ? bone : skin, { k: 0.03 });
      if (side) {
        // Canela comida até o osso; um pistão faz o trabalho do músculo.
        c.limb(SHIN[n], [[0, 0, 0, 0.034], [0, -0.28, -0.15, 0.022], [s * 0.02, -0.55, -0.29, 0.03]], bone, { k: 0.02, smooth: 3 });
        c.limb(SHIN[n], [[s * 0.01, -0.02, -0.03, 0.04], [s * 0.0, -0.14, -0.1, 0.024], [0, -0.24, -0.15, 0.008]], meat, { k: 0.02, smooth: 3 });
      } else {
        c.limb(SHIN[n], [[0, 0, 0, 0.05], [0, -0.15, -0.12, 0.062], [0, -0.36, -0.22, 0.032], [s * 0.02, -0.57, -0.3, 0.032]], skin, { k: 0.04, smooth: 3 });
        c.limb(SHIN[n], [[0, -0.05, 0.045, 0.02], [0, -0.3, -0.12, 0.016], [s * 0.01, -0.53, -0.265, 0.018]], bone, { k: 0.018, smooth: 3 });
      }
      c.stain(LEG[n], [s * 0.13, -0.16, 0.14], 0.12, side ? blood : livid, 0.8);
    });
    // Feridas espalhadas pelo couro.
    c.stain(BODY, [-0.25, 0.12, 0.3], 0.13, meat, 0.9);
    c.stain(BODY, [-0.26, -0.18, 0.12], 0.1, blood, 0.85);
    c.stain(BODY, [0.2, 0.16, 0.5], 0.12, blood, 0.85);
    c.stain(BODY, [0, -0.36, 0.5], 0.16, meat, 0.85);
    c.stain(BODY, [-0.2, 0.05, -0.68], 0.13, livid, 0.9);
    c.stain(NECK, [0, -0.17, 0.08], 0.14, meat, 0.95);
    c.stain(LOIN, [0, -0.08, 0.1], 0.17, blood, 0.8);
    c.bake(0.0195, 0.007, 13, 0.05);

    // ── Mãos e pés, no chão ─────────────────────────────────────────────
    const floor = HOUND_SOLE;
    PAW.forEach((id, n) => {
      const s = n < 2 ? -1 : 1;
      if (n % 2 === 0) {
        c.limb(id, [[0, 0.03, -0.015, 0.036], [0, -0.02, 0.02, 0.036], [0, floor + 0.045, 0.085, 0.036]], skin, { k: 0.03, smooth: 2 });
        c.mass(id, [0, floor + 0.04, 0.085], [0.062, 0.028, 0.062], skin, { k: 0.025 });
        // Dedos longos, arqueados, abertos no piso.
        const reach = [0.13, 0.19, 0.215, 0.2, 0.16];
        for (let f = 0; f < 5; f++) {
          const a = s * (-0.95 + f * 0.42) + (f ? 0 : -s * 0.35),
            l = reach[f],
            x = s * (-0.052 + f * 0.026),
            z = f ? 0.115 : 0.05,
            at = (u: number, h: number, r: number): Bead => [x + Math.sin(a) * l * u, floor + h, z + Math.cos(a) * l * u, r];
          c.limb(id, [at(0, 0.05, 0.02), at(0.38, 0.068, 0.018), at(0.72, 0.038, 0.014), at(1, 0.016, 0.0115)], f % 2 ? skin : livid, { k: 0.012, smooth: 3 });
          c.mass(id, [at(0.38, 0.07, 0)[0], floor + 0.07, at(0.38, 0, 0)[2]], [0.02, 0.018, 0.02], skin, { k: 0.01 });
          c.limb(id, [[x * 0.6, floor + 0.065, 0.05, 0.01], at(0.05, 0.068, 0.011)], bone, { k: 0.012 });
          c.fang(id, [at(0.94, 0.024, 0.0105), at(1.12, 0.022, 0.008), at(1.3, 0.004, 0.0015)], nail, 6);
        }
        c.stain(id, [0, floor + 0.02, 0.2], 0.1, blood, 0.7);
      } else {
        // Pé humano na ponta dos dedos.
        c.limb(id, [[0, 0.02, 0, 0.034], [0, -0.02, 0.0, 0.036], [0, floor + 0.055, 0.09, 0.036], [0, floor + 0.034, 0.17, 0.03]], skin, { k: 0.03, smooth: 3 });
        c.mass(id, [0, floor + 0.045, -0.035], [0.034, 0.042, 0.042], livid, { k: 0.03 });
        c.mass(id, [0, floor + 0.03, 0.155], [0.052, 0.026, 0.05], skin, { k: 0.02 });
        for (let f = 0; f < 5; f++) {
          const x = s * (-0.044 + f * 0.022),
            l = 0.085 - f * 0.008;
          c.limb(id, [[x, floor + 0.03, 0.18, 0.016], [x * 1.25, floor + 0.034, 0.18 + l * 0.5, 0.0145], [x * 1.4, floor + 0.015, 0.18 + l, 0.012]], f % 2 ? livid : skin, { k: 0.008, smooth: 2 });
          c.fang(id, [[x * 1.4, floor + 0.022, 0.172 + l, 0.009], [x * 1.5, floor + 0.006, 0.2 + l + 0.012, 0.0015]], nail, 6);
        }
        c.stain(id, [0, floor + 0.02, 0.24], 0.07, blood, 0.8);
      }
    });
    c.bake(0.0105, 0.0025, 30, 0.02);

    // ── Rabo: a coluna continua, nua ────────────────────────────────────
    TAIL.forEach((id, i) => {
      const r = 0.036 - i * 0.006;
      for (let j = 0; j < 3; j++) {
        const z = -j * 0.067,
          y = (0.02 - (i + 1) * 0.012) * (j / 3);
        c.mass(id, [0, y, z], [r, r, 0.028], bone, { k: 0.014 });
        c.limb(id, [[0, y, z, r * 0.6], [0, y + r * 2.1, z - 0.035, 0.005]], bone, { k: 0.01 });
      }
      c.limb(id, [[0, 0, 0, r * 0.62], [0, 0.02 - (i + 1) * 0.012, i < 4 ? -0.2 : -0.16, r * 0.45]], i % 2 ? raw : meat, { k: 0.012 });
    });
    c.bake(0.014, 0.003, 20, 0.03);

    // ── Tripas e o braço pendurado ──────────────────────────────────────
    const coil = (id: number, pts: V3[], r: number) => {
      const line = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
        n = Math.ceil(line.getLength() / (r * 0.62));
      c.limb(
        id,
        Array.from({ length: n + 1 }, (_, i): Bead => {
          const p = line.getPointAt(i / n);
          return [p.x, p.y, p.z, r * (0.84 + 0.18 * Math.abs(Math.sin(i * 0.85)))];
        }),
        gut,
        { k: 0.008 },
      );
    };
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(a, [[0, 0.09, 0], [s * 0.05, -0.02, 0.04], [-s * 0.045, -fall * 0.5, 0.03], [0.02 - i * 0.02, -fall, 0]], r);
      coil(b, [[0, 0, 0], [s * 0.05, -0.08, -0.02], [s * 0.0, -0.17, 0.0], [-s * 0.055, -0.11, 0.045], [-s * 0.06, 0.0, 0.05]], r * 0.9);
      c.limb(b, [[0, -0.18, 0, 0.012], [0.005, -0.3, 0, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.13, 0], 0.07, blood, 0.7);
    });
    c.limb(LIMP[0], [[-0.05, 0.12, 0, 0.05], [0, 0, 0, 0.045], [0.04, -0.14, -0.01, 0.036], [0.07, -0.27, -0.02, 0.028]], corpse, { k: 0.02, smooth: 3 });
    c.limb(LIMP[1], [[0, 0, 0, 0.03], [0, -0.09, 0.012, 0.032], [0, -0.24, 0.03, 0.019]], corpse, { k: 0.02, smooth: 3 });
    c.mass(LIMP[2], [0, -0.045, 0.004], [0.018, 0.046, 0.034], corpse, { k: 0.02 });
    for (let f = 0; f < 4; f++) {
      const z = -0.026 + f * 0.0175,
        l = [0.075, 0.09, 0.085, 0.065][f];
      c.limb(LIMP[2], [[0, -0.08, z, 0.0095], [0.012, -0.08 - l * 0.55, z * 1.2, 0.0085], [0.002, -0.08 - l, z * 1.25, 0.007]], corpse, { k: 0.005, smooth: 2 });
    }
    c.limb(LIMP[2], [[0, -0.025, 0.03, 0.011], [0.012, -0.075, 0.058, 0.008]], corpse, { k: 0.01 });
    c.stain(LIMP[0], [0, 0.04, 0], 0.1, blood, 0.9);
    c.stain(LIMP[1], [0, -0.06, 0.03], 0.05, livid, 0.9);
    c.stain(LIMP[2], [0, -0.15, 0], 0.06, blood, 0.85);
    c.bake(0.0125, 0.003, 26, 0.035);

    // ── Crânio: rosto humano rasgado por um focinho ─────────────────────
    c.mass(HEAD, [0, 0.085, 0.04], [0.135, 0.125, 0.16], skin, { k: 0.05 });
    c.limb(HEAD, [[0, 0.04, 0.15, 0.092], [0, 0.016, 0.27, 0.064], [0, 0.0, 0.41, 0.052], [0, -0.004, 0.47, 0.044]], skin, { k: 0.035, smooth: 3 });
    // Crista de osso no alto da cabeça.
    c.limb(HEAD, [[0, 0.17, 0.15, 0.02], [0, 0.212, 0.04, 0.022], [0, 0.17, -0.09, 0.026]], skin, { k: 0.05, smooth: 3 });
    for (const s of [-1, 1]) {
      // Sobrancelha franzida, maçã do rosto e gengiva exposta.
      c.limb(HEAD, [[s * 0.016, 0.09, 0.235, 0.024], [s * 0.066, 0.13, 0.215, 0.032], [s * 0.128, 0.115, 0.13, 0.034]], skin, { k: 0.028, smooth: 3 });
      c.limb(HEAD, [[s * 0.14, 0.02, 0.05, 0.034], [s * 0.125, 0.004, 0.16, 0.034], [s * 0.062, -0.002, 0.29, 0.02]], skin, { k: 0.03, smooth: 3 });
      c.limb(HEAD, [[s * 0.104, -0.055, 0.09, 0.034], [s * 0.09, -0.062, 0.23, 0.028], [s * 0.066, -0.06, 0.37, 0.026], [s * 0.024, -0.054, 0.465, 0.025], [0, -0.053, 0.47, 0.025]], raw, { k: 0.02, smooth: 3 });
      c.limb(HEAD, [[s * 0.128, 0.08, 0.02, 0.037], [s * 0.13, -0.02, 0.06, 0.038], [s * 0.104, -0.09, 0.075, 0.03]], meat, { k: 0.02, smooth: 3 });
      // Órbitas fundas, viradas para a frente.
      c.mass(HEAD, [s * 0.076, 0.068, 0.222], [0.043, 0.036, 0.075], pit, { k: 0.02, cut: true, turn: [0, s * 0.3, s * 0.35] });
      // Fossa do nariz arrancado.
      c.mass(HEAD, [s * 0.02, 0.018, 0.5], [0.015, 0.028, 0.055], pit, { k: 0.012, cut: true, turn: [0.45, 0, s * 0.35] });
      // Focinho franzido até rasgar: pregas do rosnado.
      for (let i = 0; i < 6; i++) {
        const z = 0.245 + i * 0.034;
        c.limb(HEAD, [[s * 0.008, 0.088 - i * 0.0085, z - 0.012, 0.007], [s * 0.042, 0.066 - i * 0.008, z + 0.008, 0.0105], [s * 0.073 - s * i * 0.0025, 0.016 - i * 0.004, z - 0.012, 0.007]], i === 2 || i === 4 ? raw : skin, { k: 0.009, smooth: 2 });
      }
      // Lábio arrancado, em tiras presas acima da gengiva.
      for (let i = 0; i < 6; i++) {
        const z = 0.14 + i * 0.055,
          x = 0.105 - i * 0.0085;
        c.limb(HEAD, [[s * x, -0.022, z, 0.012], [s * (x + 0.006), -0.05 - (i % 3) * 0.008, z + 0.012, 0.007], [s * (x + 0.002), -0.066 - (i % 3) * 0.014, z + 0.01, 0.003]], i % 2 ? skin : livid, { k: 0.012, smooth: 2 });
      }
    }
    // Orelhas de cão, roídas: a direita ficou pela metade.
    c.limb(HEAD, [[-0.1, 0.16, -0.02, 0.036], [-0.135, 0.25, -0.075, 0.03], [-0.17, 0.34, -0.15, 0.007]], skin, { k: 0.03, smooth: 3 });
    c.limb(HEAD, [[0.1, 0.16, -0.02, 0.036], [0.145, 0.215, -0.075, 0.028], [0.165, 0.235, -0.11, 0.016]], skin, { k: 0.03, smooth: 3 });
    c.limb(HEAD, [[-0.098, 0.19, 0.03, 0.022], [-0.132, 0.26, -0.03, 0.02], [-0.165, 0.33, -0.12, 0.005]], pit, { k: 0.014, cut: true, smooth: 3 });
    c.limb(HEAD, [[0.1, 0.19, 0.03, 0.022], [0.146, 0.23, -0.03, 0.019], [0.175, 0.25, -0.09, 0.016]], pit, { k: 0.014, cut: true, smooth: 3 });
    c.mass(HEAD, [-0.185, 0.27, -0.09], [0.03, 0.022, 0.05], blood, { k: 0.01, cut: true });
    c.mass(HEAD, [0, -0.095, 0.26], [0.06, 0.045, 0.22], pit, { k: 0.02, cut: true });
    // Couro cabeludo rachado: o osso aparece.
    c.limb(HEAD, [[0.02, 0.215, 0.02, 0.01], [0.05, 0.2, 0.09, 0.014], [0.035, 0.165, 0.18, 0.009]], blood, { k: 0.02, cut: true, smooth: 3 });
    c.stain(HEAD, [0.07, 0.17, 0.1], 0.06, bone, 0.95);
    c.stain(HEAD, [0.12, 0.0, 0.15], 0.055, bone, 0.9);
    c.stain(HEAD, [0.125, -0.03, 0.09], 0.04, blood, 0.95);
    c.stain(HEAD, [0.0, 0.08, 0.28], 0.045, meat, 0.8);
    c.stain(HEAD, [0.045, 0.18, 0.05], 0.035, blood, 0.95);
    c.stain(HEAD, [0, 0.01, 0.47], 0.05, bone, 0.9);
    c.stain(HEAD, [-0.1, 0.0, 0.2], 0.06, meat, 0.95);
    c.stain(HEAD, [0.06, 0.05, 0.3], 0.045, blood, 0.8);
    c.stain(HEAD, [-0.07, 0.15, 0.13], 0.06, livid, 0.9);
    c.stain(HEAD, [-0.16, 0.33, -0.14], 0.06, blood, 0.9);
    c.stain(HEAD, [0.16, 0.24, -0.1], 0.05, blood, 0.9);
    c.bake(0.0092, 0.0032, 34, 0.02);

    // Mandíbula.
    for (const s of [-1, 1]) {
      c.limb(JAW, [[s * 0.108, 0.03, -0.005, 0.03], [s * 0.1, -0.05, 0.05, 0.03], [s * 0.082, -0.062, 0.18, 0.026], [s * 0.056, -0.058, 0.31, 0.024], [s * 0.02, -0.05, 0.38, 0.024], [0, -0.05, 0.385, 0.024]], skin, { k: 0.02, smooth: 3 });
      // Tendões ligando o queixo à garganta.
      for (let i = 0; i < 3; i++)
        c.limb(JAW, [[s * (0.03 + i * 0.022), -0.082, 0.3 - i * 0.05, 0.01], [s * (0.035 + i * 0.026), -0.1, 0.16 - i * 0.03, 0.012], [s * (0.04 + i * 0.026), -0.075, 0.0, 0.013]], i % 2 ? skin : raw, { k: 0.01, smooth: 2 });
      c.stain(JAW, [s * 0.09, -0.05, 0.12 + 0.05 * s], 0.055, s > 0 ? bone : meat, 0.95);
      c.stain(JAW, [s * 0.05, -0.06, 0.3], 0.04, s > 0 ? blood : livid, 0.9);
      c.limb(JAW, [[s * 0.085, -0.035, 0.14, 0.017], [s * 0.058, -0.034, 0.3, 0.016], [s * 0.02, -0.028, 0.382, 0.016]], raw, { k: 0.014, smooth: 3 });
      c.limb(JAW, [[s * 0.1, -0.04, 0.03, 0.03], [s * 0.09, -0.075, 0.13, 0.024], [s * 0.05, -0.08, 0.28, 0.012]], meat, { k: 0.02, smooth: 3 });
    }
    c.mass(JAW, [0, -0.075, 0.2], [0.07, 0.02, 0.2], meat, { k: 0.025 });
    // Queixo humano, ainda com pele.
    c.mass(JAW, [0, -0.08, 0.35], [0.044, 0.032, 0.038], skin, { k: 0.02 });
    // Língua comprida, caída para fora da boca.
    c.limb(JAW, [[0, -0.04, 0.06, 0.034], [0.004, -0.024, 0.2, 0.03], [0.022, -0.006, 0.3, 0.025], [0.035, -0.012, 0.37, 0.022]], gut, { k: 0.012, smooth: 3 });
    c.limb(TONGUE[0], [[-0.008, 0.02, -0.02, 0.023], [0, 0, 0.025, 0.021], [0.012, -0.07, 0.035, 0.019]], gut, { k: 0.012, smooth: 3 });
    c.limb(TONGUE[1], [[0, 0, 0, 0.019], [0.004, -0.05, 0.004, 0.0155], [-0.004, -0.095, 0.012, 0.006]], gut, { k: 0.012, smooth: 3 });
    c.stain(TONGUE[1], [0, -0.1, 0], 0.05, blood, 0.7);
    c.stain(JAW, [0.05, -0.07, 0.35], 0.06, blood, 0.8);
    c.bake(0.0095, 0.002, 34, 0.02);

    // Pele da bochecha presa nas duas arcadas: estica quando ele abre a boca.
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const z = 0.11 + i * 0.042,
          x = s * (0.112 - i * 0.006),
          r = 0.013 - i * 0.002;
        c.limb(HEAD, [[x, -0.03, z, r * 1.5], [x * 1.03, -0.085, z + 0.004, r * 0.7]], i % 2 ? raw : skin, { k: 0.012 });
        c.limb(JAW, [[x * 1.03, 0.002, z - 0.066, r * 0.7], [x * 0.94, -0.045, z - 0.07, r * 1.6]], i % 2 ? raw : skin, { k: 0.012 });
      }
    c.bake(0.0072, 0.002, 40, 0.014);

    // ── Dentes: fileiras tortas, algumas presas enormes ─────────────────
    let seed = 0x1f3d;
    const rnd = () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647;
    for (const lower of [false, true])
      for (const s of [-1, 1])
        for (let i = 0; i < 12; i++) {
          const u = i / 11,
            front = Math.min(1, u * 3.2),
            x = s * (0.008 + 0.074 * front ** 0.6 * (0.62 + 0.38 * u)) * (lower ? 0.93 : 1),
            z = (lower ? 0.385 : 0.472) - 0.3 * u ** 1.25;
          if (rnd() < 0.1 && i > 0) continue;
          const big = i === 3 ? 1.9 : i === 2 || i === 6 ? 1.35 : 1;
          const l = (lower ? 0.043 : 0.05) * big * (0.75 + rnd() * 0.55),
            r = (0.0085 + rnd() * 0.0025) * (big > 1.5 ? 1.45 : 1),
            y = lower ? -0.03 : -0.066,
            d = lower ? 1 : -1,
            lean = (rnd() - 0.5) * 0.02;
          c.fang(
            lower ? JAW : HEAD,
            [
              [x * 0.95, y - d * 0.012, z, r],
              [x * 1.06 + lean * 0.4, y + d * l * 0.5, z + 0.007, r * 0.78],
              [x * 1.0 + lean, y + d * l, z - 0.004, 0.0012],
            ],
            rnd() < 0.3 ? nail : tooth,
          );
        }
    // Segunda fileira, humana, atrás das presas.
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++)
        c.solid(
          HEAD,
          new T.SphereGeometry(1, 7, 5).scale(0.0085, 0.017, 0.007).translate(s * (0.03 + i * 0.0045), -0.078, 0.4 - i * 0.034),
          tooth,
        );
    // ── Olhos e ferragens ───────────────────────────────────
    for (const s of [-1, 1])
      c.solid(HEAD, new T.SphereGeometry(0.0255, 18, 14).translate(s * 0.074, 0.067, 0.184), ember);
    // Focinheira de ferro quebrada, parafusada no osso.
    c.solid(HEAD, new T.TorusGeometry(0.079, 0.0085, 7, 22, Math.PI * 0.92).scale(1, 0.84, 1).rotateZ(0.13).translate(0, -0.012, 0.365), rust);
    c.solid(HEAD, new T.TubeGeometry(new T.CatmullRomCurve3([[0.0, 0.066, 0.365], [0.0, 0.1, 0.29], [0, 0.145, 0.235], [0.0, 0.2, 0.13], [0, 0.232, 0.04], [0, 0.18, -0.11]].map((p) => new T.Vector3(...p))), 18, 0.0075, 6), iron);
    for (const p of [[0.08, -0.004, 0.365], [-0.08, 0.004, 0.365], [0, 0.15, 0.235]])
      c.solid(HEAD, new T.SphereGeometry(0.0135, 8, 6).translate(p[0], p[1], p[2]), steel);
    // Coleira de contenção: um aro grosso com pinos virados para dentro.
    const collar = (g: T.BufferGeometry) => g.rotateX(0.62).translate(0, -0.012, 0.03);
    c.solid(NECK, collar(new T.TorusGeometry(0.19, 0.022, 9, 34)), iron);
    c.solid(NECK, collar(new T.TorusGeometry(0.199, 0.01, 6, 34).translate(0, 0, 0.022)), rust);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      c.solid(NECK, collar(new T.CylinderGeometry(0.009, 0.013, 0.09, 7).translate(0, 0.197, 0).rotateZ(a)), steel);
    }
    // Corrente arrebentada pendurada da coleira.
    for (let i = 0; i < 6; i++)
      c.solid(NECK, new T.TorusGeometry(0.021, 0.0062, 6, 12).scale(0.72, 1.15, 1).rotateY(i % 2 ? 1.5 : 0.1).translate(-0.05 + i * 0.004, -0.235 - i * 0.037, 0.125 + i * 0.004), steel);
    // Cabos que entram pela nuca e correm pela coluna.
    for (const s of [-1, 1])
      c.solid(BODY, new T.TubeGeometry(new T.CatmullRomCurve3([[s * 0.05, 0.27, 0.64], [s * 0.1, 0.36, 0.45], [s * 0.085, 0.31, 0.2], [s * 0.1, 0.25, 0.0], [s * 0.07, 0.17, -0.12]].map((p) => new T.Vector3(...p))), 26, 0.0125, 7), s > 0 ? rust : iron);
    // Pistão da perna direita, do joelho ao calcanhar.
    const rod = (id: number, a: V3, b: V3, r: number, tone: Tone) => {
      const from = new T.Vector3(...a),
        to = new T.Vector3(...b),
        axis = to.clone().sub(from);
      c.solid(id, new T.CylinderGeometry(r, r, axis.length(), 10).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray()), tone);
    };
    const back3 = SHIN[3];
    rod(back3, [0.062, 0.02, 0.0], [0.062, -0.3, -0.19], 0.021, iron);
    rod(back3, [0.062, -0.28, -0.178], [0.055, -0.54, -0.31], 0.0125, steel);
    rod(back3, [-0.05, 0.0, 0.01], [0.09, 0.0, 0.01], 0.02, steel);
    rod(back3, [-0.03, -0.54, -0.3], [0.075, -0.54, -0.3], 0.015, rust);
    // ── Baba ────────────────────────────────────────────────────────────
    for (const { id, i } of WEB)
      c.solid(id, new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [0, -SPAN / 2, 0.012], [0, -SPAN, 0]].map((p) => new T.Vector3(...p))), 6, i % 2 ? 0.0036 : 0.0026, 5), i === 3 ? blood : slime);
    for (const { id, drop, s, z, i } of LEAK) {
      const x = lip(z),
        tone = i === 3 ? blood : slime;
      // Escorre colada por cima do lábio, do pé dos dentes até a borda.
      const run = [
        [s * (x - 0.03), -0.006, z + 0.006],
        [s * (x - 0.006), -0.022, z + 0.004],
        [s * (x + 0.001), -0.045, z],
        [s * (x + 0.005), -0.062, z - 0.003],
        [s * (x + 0.003), -0.08, z],
      ].map((p) => new T.Vector3(...p));
      c.solid(JAW, new T.TubeGeometry(new T.CatmullRomCurve3(run), 16, 0.0082, 7), tone);
      c.solid(JAW, new T.SphereGeometry(0.0094, 10, 8).scale(1, 1.5, 1.05).translate(s * (x + 0.003), -0.076, z), tone);
      c.fang(id, [[0, 0.004, 0, 0.0088], [0, -0.1 * SPAN, 0, 0.0046], [0, -0.5 * SPAN, 0, 0.0025], [0, -SPAN, 0, 0.0036]], tone, 7);
      c.solid(drop, new T.SphereGeometry(0.0098, 10, 8).scale(1, 1.25, 1), tone);
    }
    return c.finish();
  }

  const rest = loin.position.y;
  /** Coluna, pescoço e rabo: o que dobra entre as articulações principais. */
  function flex({ t, phase, drive, hunt, snap, wind, voice }: Beat) {
    head.scale.setScalar(1.24);
    neck.rotation.x = head.rotation.x * 0.45;
    neck.rotation.y = head.rotation.y * 0.5;
    neck.rotation.z = head.rotation.z * 0.4;
    // A língua encolhe antes de encostar no piso (posição do quadro anterior,
    // que já basta).
    const floor = body.parent!.matrixWorld.elements[13] - 1.52;
    tongue.scale.y = T.MathUtils.clamp(
      (tongue.matrixWorld.elements[13] - floor - 0.05) / 0.27,
      0.25,
      1,
    );
    // Galope: as costas arqueiam e esticam; parado, só a respiração.
    const arch = Math.cos(2 * phase + 0.6) * drive;
    loin.position.y = rest + 0.045 * arch + 0.06 * wind - 0.05 * snap;
    loin.rotation.x = 0.12 * Math.sin(2 * phase + 0.6) * drive;
    loin.rotation.z = 0.1 * Math.sin(phase) * drive;
    const breath = Math.sin(t * (2.6 + 3 * hunt));
    loin.scale.set(1 + 0.045 * breath + 0.05 * voice, 1 + 0.03 * breath, 1);
    for (let i = 1; i < spineTail.length; i++) {
      const lag = t * (2.3 + 2.6 * hunt) - i * 0.75;
      spineTail[i].rotation.y = 0.24 * Math.sin(lag) + tail.rotation.y * 0.25;
      spineTail[i].rotation.x = 0.13 * Math.sin(lag * 0.7 + 1) + 0.13 * hunt + 0.08 * arch;
    }
  }
  const front = (i: 0 | 1) => ({
    joints: [legs[i * 2], shins[i * 2]],
    tip: paws[i * 2].position,
    bend: new T.Vector3(i ? 1 : -1, 0.35, 0),
  });
  return {
    carve,
    bones,
    spit,
    limbs: { left: front(0), right: front(1) },
    gaze: new T.Vector3(0, 0.008, 0.515),
    flex,
  };
}
