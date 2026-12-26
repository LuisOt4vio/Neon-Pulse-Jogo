import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Frame, add, dice, drool, knob, seam, tube } from "./beast";

// Cabeça de gente morta: crânio, órbitas, gengiva, dentes, olhos e cabelo, fio a
// fio. É a mesma anatomia para todos os Firewalls que já foram pessoas; medidas,
// olhos, nariz, cor e o que fizeram com cada um mudam de corpo para corpo.
//
// Tudo é descrito num crânio-padrão (meia largura 0,10; boca em y = −0,11; rosto
// para +Z) e levado para o corpo por `size` e `at`.

const base = {
  skin: { color: 0x4d473a, finish: [0, 0.6] },
  pale: { color: 0x595142, finish: [0, 0.56] },
  livid: { color: 0x35292e, finish: [0, 0.58] },
  rot: { color: 0x3b3c29, finish: [0, 0.52] },
  black: { color: 0x16110f, finish: [0, 0.6] },
  meat: { color: 0x4a100a, finish: [0, 0.3] },
  raw: { color: 0x54150d, finish: [0, 0.34] },
  gut: { color: 0x57372c, finish: [0, 0.22] },
  bile: { color: 0x3d2a24, finish: [0, 0.2] },
  tongue: { color: 0x2c1216, finish: [0, 0.24] },
  liver: { color: 0x260a07, finish: [0.6, 0.16] },
  fat: { color: 0x5c4622, finish: [0.1, 0.36] },
  blood: { color: 0x2a0303, finish: [0, 0.17] },
  clot: { color: 0x230403, finish: [0, 0.4] },
  dry: { color: 0x1d0403, finish: [0, 0.62] },
  pit: { color: 0x080202, finish: [0, 0.4] },
  bone: { color: 0x9a8a68, finish: [0.45, 0.5] },
  tooth: { color: 0x66542f, finish: [0.7, 0.3] },
  brown: { color: 0x43301a, finish: [0.6, 0.36] },
  gum: { color: 0x2b1210, finish: [0.3, 0.26] },
  nail: { color: 0x2c2217, finish: [0.6, 0.42] },
  white: { color: 0x7b7264, finish: [0.85, 0.09] },
  milk: { color: 0x77705f, finish: [0.8, 0.1] },
  fog: { color: 0x5b5a4f, finish: [0.9, 0.09] },
  haze: { color: 0x35342e, finish: [1, 0.09] },
  iris: { color: 0x2c2c26, finish: [0.95, 0.08] },
  limbus: { color: 0x120f0d, finish: [0.95, 0.085] },
  pupil: { color: 0x020202, finish: [1, 0.05] },
  slime: { color: 0x2b261b, channel: -1, finish: [0, 0.07] },
  steel: { color: 0x77736a, channel: -1, finish: [0.85, 0.42] },
  iron: { color: 0x35373a, channel: -1, finish: [0.7, 0.5] },
  worn: { color: 0x474139, channel: -1, finish: [0.5, 0.6] },
  rust: { color: 0x43251a, channel: -1, finish: [0.25, 0.85] },
  leather: { color: 0x2a1c12, channel: -4, finish: [0, 0.62] },
  cloth: { color: 0x23231f, channel: -4, finish: [0, 0.95] },
  soaked: { color: 0x260605, channel: -4, finish: [0, 0.42] },
  wool: { color: 0x100d0b, channel: -4, finish: [0, 0.6] },
} satisfies Record<string, Tone>;
export type Flesh = Record<keyof typeof base, Tone>;
/** A paleta do cadáver, com as cores trocadas para este corpo. */
export function flesh(own: Partial<Record<keyof typeof base, number>> = {}): Flesh {
  const out = { ...base } as Flesh;
  for (const [name, color] of Object.entries(own) as [keyof Flesh, number][]) out[name] = { ...out[name], color };
  return out;
}

/** `hollow`: buraco; `dead`: leitoso e meio coberto; `alive`: vivo demais; `sewn`: costurado. */
export type Eye = "hollow" | "dead" | "alive" | "sewn";
export type Cranium = {
  head: number;
  jaw: number;
  /** Do osso da cabeça ao meio do crânio, e à dobradiça da mandíbula. */
  at: V3;
  hinge: V3;
  /** Largura, altura e profundidade em relação ao crânio-padrão. */
  size: V3;
  tones: Flesh;
  seed: number;
  /** Olho de −X e de +X. */
  eyes: readonly [Eye, Eye];
  /** Luz no fundo de cada olho: bem pequena. */
  spark?: readonly [Tone | undefined, Tone | undefined];
  /** O quanto o rosto secou (0–1) e o quanto o queixo desceu, em metros. */
  gaunt?: number;
  chin?: number;
  nose?: "cut" | "bone" | "whole";
  /** Lábios repuxados em vez de arrancados. */
  lips?: boolean;
  ears?: "stub" | "whole";
  /** Bochecha arrancada de um lado (−1, 1) ou dos dois (2). */
  torn?: -1 | 0 | 1 | 2;
  /** Dentes: comprimento, falhas e o quanto entortam. */
  teeth?: { long?: number; gone?: number; bent?: number };
  /** Tira a bandeja do couro cabeludo para outra coisa entrar ali. */
  crown?: (c: Clay, m: Mapped) => void;
};
/** Leva um ponto do crânio-padrão para o osso. */
export type Mapped = {
  p(x: number, y: number, z: number): V3;
  b(x: number, y: number, z: number, r: number): Bead;
  j(x: number, y: number, z: number, r: number): Bead;
  jp(x: number, y: number, z: number): V3;
  r: number;
};
const sides = [-1, 1] as const;

export function mapped({ at, hinge, size, chin = 0 }: Pick<Cranium, "at" | "hinge" | "size" | "chin">): Mapped {
  const r = Math.cbrt(size[0] * size[1] * size[2]),
    p = (x: number, y: number, z: number): V3 => [at[0] + x * size[0], at[1] + y * size[1], at[2] + z * size[2]],
    // Queixo comprido: tudo abaixo da dobradiça estica junto.
    jp = (x: number, y: number, z: number): V3 => {
      const q = p(x, y, z);
      return [q[0] - hinge[0], q[1] - hinge[1] - chin * T.MathUtils.smoothstep(-y, 0.04, 0.15), q[2] - hinge[2]];
    };
  return { p, jp, r, b: (x, y, z, s) => [...p(x, y, z), s * r] as unknown as Bead, j: (x, y, z, s) => [...jp(x, y, z), s * r] as unknown as Bead };
}

/** Um dente de gente: coroa abaulada e gasta, que afina na raiz descoberta. */
export function crown(w: number, h: number, d: number, lean: number) {
  const geo = new T.BoxGeometry(1, 1, 1, 3, 5, 3),
    p = geo.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // Seção quase redonda, cantos da ponta comidos.
    const flat = Math.max(Math.abs(v.x), Math.abs(v.z)) * 2,
      round = flat > 1e-4 ? flat / Math.hypot(v.x * 2, v.z * 2) : 1,
      k = T.MathUtils.lerp(1, round, 0.62),
      u = v.y + 0.5,
      belly = u < 0.45 ? 0.86 + 0.14 * Math.sin((u / 0.45) * 1.57) : 1 - 0.42 * T.MathUtils.smoothstep(u, 0.45, 1),
      edge = u < 0.02 ? 0.74 : 1;
    p.setXYZ(i, v.x * k * w * belly * (u < 0.02 ? 0.88 : 1), v.y * h, v.z * k * d * (0.62 + 0.5 * Math.min(1, u * 1.7)) * edge);
  }
  geo.rotateZ(lean);
  geo.computeVertexNormals();
  return geo;
}

/** Arcada: ângulo → ponto do crânio-padrão. */
const arch = (a: number, r: number, y: number, back: number): V3 => [Math.sin(a) * 0.0505, y, back + Math.cos(a) * 0.059 + r];

/** Cabeça inteira: esculpe, assa e põe dentes e olhos. */
export function skull(c: Clay, o: Cranium) {
  const { head: HEAD, jaw: JAW, tones: t, gaunt = 0.6, nose = "cut", torn = 0, ears = "stub", lips = false } = o,
    m = mapped(o),
    { p, b, j, jp, r } = m,
    rnd = dice(o.seed),
    S = o.size,
    q = (x: number, y: number, z: number): V3 => [x * S[0], y * S[1], z * S[2]],
    open = (s: number) => torn === 2 || torn === s;
  // ── Osso por baixo, pele seca por cima ──────────────────────────────────
  // Quanto mais seco, mais fina a carne em volta das órbitas e do maxilar.
  const thin = 1 - 0.36 * gaunt;
  c.mass(HEAD, p(0, 0.08, -0.034), q(0.101 - 0.004 * gaunt, 0.106, 0.134), t.skin, { k: 0.05 * r });
  c.mass(HEAD, p(0, 0.058, 0.045), q(0.09 - 0.007 * gaunt, 0.074, 0.08), t.skin, { k: 0.045 * r });
  c.mass(HEAD, p(0, -0.036, 0.046), q(0.062 - 0.012 * gaunt, 0.066, 0.07), t.skin, { k: 0.03 * r });
  c.mass(HEAD, p(0, -0.03, -0.07), q(0.094 - 0.01 * gaunt, 0.08, 0.09), t.skin, { k: 0.05 * r });
  for (const s of sides) {
    const i = s < 0 ? 0 : 1,
      eye = o.eyes[i];
    // Têmpora e bochecha afundam antes de a arcada passar por cima.
    c.mass(HEAD, p(s * 0.122, 0.05, 0.034), q(0.024 + 0.014 * gaunt, 0.04, 0.046), t.skin, { k: 0.034 * r, cut: true });
    c.mass(HEAD, p(s * 0.066, -0.066, 0.02), q(0.03 - 0.006 * gaunt, 0.054, 0.046), open(s) ? t.meat : t.skin, { k: 0.026 * r });
    c.mass(HEAD, p(s * 0.1, -0.062, 0.05), q(0.014 + 0.022 * gaunt, 0.032, 0.044), open(s) ? t.meat : t.livid, { k: 0.03 * r, cut: true });
    // Arcada da sobrancelha e a maçã do rosto, que continua num arco até o ouvido.
    c.limb(HEAD, [b(s * 0.011, 0.024, 0.118, 0.0125 * thin), b(s * 0.044, 0.0345, 0.114, 0.0152 * thin), b(s * 0.077, 0.027, 0.083, 0.0165 * thin), b(s * 0.0885, 0.004, 0.052, 0.0125 * thin)], t.skin, { k: 0.034 * r, smooth: 4 });
    c.limb(HEAD, [b(s * 0.014, 0.034, 0.11, 0.012), b(s * 0.044, 0.046, 0.101, 0.012), b(s * 0.074, 0.04, 0.07, 0.012)], t.skin, { k: 0.03 * r, smooth: 3 });
    c.limb(HEAD, [b(s * 0.029, -0.034, 0.107, 0.0115 * thin), b(s * 0.058, -0.0315, 0.096, 0.0165 * thin), b(s * 0.084, -0.019, 0.056, 0.0155 * thin), b(s * 0.1, -0.006, -0.004, 0.0125 * thin)], t.pale, { k: 0.019 * r, smooth: 3 });
    // Órbita: a borda é osso, o fundo é escuro.
    if (eye === "sewn") c.mass(HEAD, p(s * 0.044, 0, 0.148), q(0.03, 0.02, 0.036), t.livid, { k: 0.024 * r, cut: true, turn: [0, s * 0.25, -s * 0.2] });
    else c.mass(HEAD, p(s * 0.0445, -0.001, 0.138), q(0.0275 + 0.0015 * gaunt, 0.0205 + 0.003 * gaunt, 0.05), t.livid, { k: (0.018 - 0.007 * gaunt) * r, cut: true, turn: [0, s * 0.25, -s * 0.24] });
    if (eye === "hollow") c.mass(HEAD, p(s * 0.0435, -0.0015, 0.098), q(0.0225, 0.0185, 0.052), t.pit, { k: 0.006 * r, cut: true, turn: [0, s * 0.2, -s * 0.2] });
    for (let n = 0; n < 2; n++) c.limb(HEAD, [b(s * 0.006, 0.07 + n * 0.026, 0.126 - n * 0.006, 0.0018), b(s * 0.04, 0.08 + n * 0.022, 0.112 - n * 0.004, 0.002), b(s * 0.068, 0.074 + n * 0.02, 0.086 - n * 0.002, 0.0012)], t.livid, { k: 0.008 * r, cut: true, smooth: 2 });
    c.limb(HEAD, [b(s * 0.004, 0.052, 0.13, 0.0024), b(s * 0.009, 0.02, 0.137, 0.0032)], t.livid, { k: 0.008 * r, cut: true });
    // Sulco do nariz até o canto da boca e as pregas da pele que encolheu.
    c.limb(HEAD, [b(s * 0.022, -0.036, 0.121, 0.0024), b(s * 0.044, -0.058, 0.1, 0.003), b(s * 0.054, -0.078, 0.082, 0.002)], t.livid, { k: 0.012 * r, cut: true, smooth: 2 });
    if (gaunt > 0.5) for (let n = 0; n < 3; n++) c.limb(HEAD, [b(s * (0.074 + n * 0.007), -0.036 - n * 0.002, 0.076 - n * 0.018, 0.0016), b(s * (0.066 + n * 0.007), -0.056, 0.074 - n * 0.018, 0.0022), b(s * (0.058 + n * 0.008), -0.077, 0.07 - n * 0.018, 0.0014)], t.livid, { k: 0.007 * r, cut: true, smooth: 2 });
  }
  // ── Nariz ───────────────────────────────────────────────────────────────
  if (nose === "whole") {
    c.limb(HEAD, [b(0, 0.03, 0.12, 0.0095), b(0.0008, 0.004, 0.137, 0.0088), b(0.0016, -0.026, 0.1535, 0.0104)], t.pale, { k: 0.016 * r, smooth: 3 });
    for (const s of sides) {
      c.mass(HEAD, p(s * 0.0135 + 0.001, -0.031, 0.137), q(0.0092, 0.0084, 0.0125), t.skin, { k: 0.009 * r });
      c.mass(HEAD, p(s * 0.0082 + 0.001, -0.0405, 0.1405), q(0.0044, 0.0052, 0.0076), t.pit, { k: 0.0035 * r, cut: true, turn: [0.5, 0, s * 0.3] });
    }
  } else {
    // Sobrou a ponta do osso e o buraco em forma de pera.
    const dried = nose === "bone";
    c.limb(HEAD, [b(0, 0.026, 0.119, 0.0095), b(0.001, 0.008, 0.126, 0.0085), b(0.001, -0.004, 0.1285, 0.0056)], dried ? t.bone : t.skin, { k: 0.014 * r, smooth: 3 });
    for (const s of sides) {
      c.mass(HEAD, p(s * 0.0072, -0.029, 0.131), q(0.0128, 0.0195, 0.024), dried ? t.dry : t.raw, { k: 0.005 * r, cut: true, turn: [0, 0, s * 0.3] });
      c.mass(HEAD, p(s * 0.0072, -0.0285, 0.116), q(0.0092, 0.016, 0.034), t.pit, { k: 0.004 * r, cut: true, turn: [0, 0, s * 0.3] });
      // O que restou da cartilagem.
      c.limb(HEAD, [b(s * 0.0135, -0.012, 0.118, 0.0026), b(s * 0.0215, -0.031, 0.114, 0.003), b(s * 0.0175, -0.048, 0.114, 0.0026)], dried ? t.livid : t.raw, { k: 0.007 * r, smooth: 2 });
    }
    c.limb(HEAD, [b(0, -0.008, 0.119, 0.0016), b(0.001, -0.046, 0.113, 0.002)], t.bone, { k: 0.003 * r });
  }
  // ── Boca: a arcada, a gengiva e a raiz de cada dente ────────────────────
  c.mass(HEAD, p(0, -0.112, 0.07), q(0.054, 0.034, 0.09), t.pit, { k: 0.007 * r, cut: true });
  for (const s of sides) c.mass(HEAD, open(s) ? p(s * 0.066, -0.094, 0.06) : p(s * 0.058, -0.104, 0.07), open(s) ? q(0.03, 0.03, 0.056) : q(0.024, 0.024, 0.04), t.pit, { k: 0.008 * r, cut: true });
  const rim = (h: number, back: number, y: number, bone: number, put: typeof b) => {
    for (let i = -7; i < 7; i++) {
      const f = arch(i * 0.193, 0, y, back),
        g = arch((i + 1) * 0.193, 0, y, back),
        e = arch((i + 0.5) * 0.193, 0.002, y, back);
      c.limb(bone, [put(f[0], f[1], f[2] - 0.006, 0.0088), put(g[0], g[1], g[2] - 0.006, 0.0088)], t.gum, { k: 0.008 * r });
      c.limb(bone, [put(e[0], e[1] + h * 0.012, e[2] - 0.006, 0.0026), put(e[0], e[1] - h * 0.006, e[2] - 0.001, 0.0045)], t.gum, { k: 0.004 * r });
    }
  };
  rim(1, 0.06, -0.077, HEAD, b);
  if (lips)
    // Lábio fino e rachado, repuxado para cima dos dentes.
    c.limb(HEAD, [b(-0.053, -0.083, 0.083, 0.0042), b(-0.034, -0.0725, 0.113, 0.0054), b(0, -0.069, 0.1265, 0.0058), b(0.034, -0.0725, 0.113, 0.0054), b(0.053, -0.083, 0.083, 0.0042)], t.livid, { k: 0.007 * r, smooth: 4 });
  else
    for (let i = 0; i < 11; i++) {
      // A pele acaba em farrapos por cima da gengiva.
      const u = (i + 0.5) / 11,
        x = -0.054 + u * 0.112,
        z = 0.119 - 9.5 * x * x,
        y = -0.057 - 5 * Math.max(0, -x) ** 2,
        l = 0.006 + 0.012 * rnd();
      c.limb(HEAD, [b(x, y + 0.006, z - 0.002, 0.0056), b(x + 0.003 * Math.sin(i * 3), y - l * 0.5, z + 0.002, 0.0034), b(x + 0.004 * Math.sin(i * 3), y - l, z + 0.001, 0.0014)], i % 3 === 1 ? t.raw : t.skin, { k: 0.008 * r });
    }
  // ── Pálpebras ───────────────────────────────────────────────────────────
  sides.forEach((s, i) => {
    const eye = o.eyes[i],
      lid = (up: number, low: number, tone = t.livid) => {
        c.limb(HEAD, [b(s * 0.021, -0.001, 0.117, 0.0042), b(s * 0.044, up, 0.1225, 0.0052), b(s * 0.068, 0.004, 0.103, 0.0044)], tone, { k: 0.009 * r, smooth: 3 });
        c.limb(HEAD, [b(s * 0.0215, -0.006, 0.116, 0.0036), b(s * 0.044, low, 0.117, 0.0046), b(s * 0.068, -0.005, 0.101, 0.0038)], tone, { k: 0.008 * r, smooth: 3 });
        // Borda úmida.
        c.limb(HEAD, [b(s * 0.023, -0.0035, 0.1165, 0.0014), b(s * 0.044, low + 0.0047, 0.1205, 0.0016), b(s * 0.066, -0.003, 0.1045, 0.0014)], t.raw, { k: 0.0025 * r, smooth: 3 });
      };
    if (eye === "dead") lid(0.0085, -0.0175);
    else if (eye === "alive") {
      // Arregalado: as pálpebras não fecham mais.
      lid(0.0155, -0.0195);
      c.limb(HEAD, [b(s * 0.023, 0.001, 0.117, 0.0012), b(s * 0.044, 0.0112, 0.124, 0.0014), b(s * 0.066, 0.004, 0.1045, 0.0012)], t.raw, { k: 0.0025 * r, smooth: 3 });
    } else if (eye === "sewn") {
      c.mass(HEAD, p(s * 0.044, -0.001, 0.1), q(0.0235, 0.0165, 0.0215), t.livid, { k: 0.012 * r });
      c.limb(HEAD, [b(s * 0.022, -0.004, 0.1155, 0.0018), b(s * 0.044, -0.0085, 0.1225, 0.0022), b(s * 0.067, -0.003, 0.104, 0.0018)], t.blood, { k: 0.004 * r, cut: true, smooth: 3 });
      for (const y of [0.0005, -0.0125]) c.limb(HEAD, [b(s * 0.022, y * 0.6 - 0.001, 0.115, 0.0026), b(s * 0.044, y - 0.003, 0.1205, 0.0034), b(s * 0.067, y * 0.6, 0.103, 0.0026)], t.skin, { k: 0.006 * r, smooth: 3 });
    } else
      // Pálpebra rasgada: fiapos que entram no buraco.
      for (let n = 0; n < 7; n++) {
        const a = (n / 7) * Math.PI * 2 + 0.5 + 0.3 * Math.sin(n * 2.1),
          l = 0.004 + 0.005 * rnd();
        c.limb(HEAD, [b(s * 0.0445 + Math.sin(a) * 0.026, Math.cos(a) * 0.0205 - s * Math.sin(a) * 0.005, 0.1135 - 0.3 * Math.max(0, s * Math.sin(a)) * 0.05, 0.0026), b(s * 0.0445 + Math.sin(a) * (0.026 - l), Math.cos(a) * (0.0205 - l) - s * Math.sin(a) * 0.004 - 0.002, 0.107, 0.001)], n % 3 ? t.livid : t.raw, { k: 0.004 * r });
      }
  });
  // ── Orelhas ─────────────────────────────────────────────────────────────
  for (const s of sides) {
    if (ears === "stub") for (let i = 0; i < 5; i++) c.mass(HEAD, p(s * (0.104 + 0.002 * Math.sin(i * 2)), 0.016 - i * 0.01, -0.012 + 0.006 * Math.sin(i * 2)), q(0.0085, 0.0075, 0.0085), i % 2 ? t.raw : t.livid, { k: 0.007 * r });
    else {
      const hook = [[0.1, -0.006, -0.004], [0.108, 0.018, -0.002], [0.115, 0.032, -0.02], [0.118, 0.018, -0.036], [0.113, -0.008, -0.034], [0.105, -0.028, -0.018], [0.1, -0.036, -0.006]] as const;
      c.limb(HEAD, hook.map(([x, y, z], n) => b(s * x, y, z, n > 4 ? 0.0058 : 0.0044)), t.skin, { k: 0.005 * r, smooth: 3 });
      c.mass(HEAD, p(s * 0.106, 0.002, -0.017), q(0.0046, 0.025, 0.016), t.livid, { k: 0.007 * r });
      c.limb(HEAD, [b(s * 0.107, 0.012, -0.012, 0.0032), b(s * 0.111, -0.002, -0.024, 0.0034), b(s * 0.106, -0.016, -0.018, 0.0032)], t.pale, { k: 0.004 * r, smooth: 2 });
    }
    c.mass(HEAD, p(s * 0.112, -0.004, -0.008), q(0.01, 0.0065, 0.0055), t.pit, { k: 0.004 * r, cut: true });
  }
  o.crown?.(c, m);
  // ── Livores e sujeira de cada osso do rosto ─────────────────────────────
  sides.forEach((s, i) => {
    c.stain(HEAD, p(s * 0.045, 0, 0.13), 0.034 * r, o.eyes[i] === "hollow" ? t.dry : t.livid, 0.85);
    if (open(s)) c.stain(HEAD, p(s * 0.08, -0.06, 0.06), 0.04 * r, t.blood, 0.75);
    if (o.eyes[i] === "hollow") c.stain(HEAD, p(s * 0.05, -0.035, 0.108), 0.02 * r, t.dry, 0.8);
  });
  if (nose === "cut") c.stain(HEAD, p(0, -0.03, 0.14), 0.024 * r, t.blood, 0.8);
  c.stain(HEAD, p(-0.09, 0.06, 0.03), 0.05 * r, t.livid, 0.55);
  c.stain(HEAD, p(0.1, 0.08, -0.03), 0.06 * r, t.rot, 0.6);
  c.stain(HEAD, p(0.03, 0.12, 0.08), 0.04 * r, t.dry, 0.5);
  c.bake(0.0049 * r, 0.0004, 60, 0.014);

  // ── Mandíbula, papada seca e língua ─────────────────────────────────────
  for (const s of sides) {
    c.limb(JAW, [j(s * 0.091, -0.036, 0.004, 0.0115 * thin), j(s * 0.088, -0.092, 0.01, 0.0142 * thin), j(s * 0.071, -0.142, 0.054, 0.0148 * thin), j(s * 0.036, -0.16, 0.104, 0.0145 * thin), j(0, -0.163, 0.1165, 0.0152 * thin)], open(s) ? t.livid : t.skin, { k: 0.011 * r, smooth: 3 });
    c.limb(JAW, [j(s * 0.084, -0.07, 0.012, 0.011), j(s * 0.08, -0.118, 0.036, 0.0125), j(s * 0.064, -0.15, 0.066, 0.009)], open(s) ? t.meat : t.skin, { k: 0.012 * r, smooth: 3 });
    c.mass(JAW, jp(s * 0.045, -0.17, 0.05), q(0.036, 0.017, 0.044), open(s) ? t.raw : t.livid, { k: 0.022 * r });
  }
  c.mass(JAW, jp(0, -0.176, 0.105), q(0.024, 0.014, 0.018), t.livid, { k: 0.014 * r });
  // Onde a carne acabou o osso aparece, sujo.
  for (const s of sides) if (open(s)) {
    c.stain(JAW, jp(s * 0.09, -0.07, 0.006), 0.024 * r, t.bone, 0.55);
    c.stain(JAW, jp(s * 0.08, -0.125, 0.036), 0.032 * r, t.clot, 0.8);
  }
  rim(-1, 0.057, -0.142, JAW, (x, y, z, s) => j(x * 0.95, y, z, s));
  if (lips) c.limb(JAW, [j(-0.052, -0.137, 0.08, 0.004), j(-0.034, -0.151, 0.112, 0.0054), j(0, -0.154, 0.1255, 0.0062), j(0.034, -0.151, 0.112, 0.0054), j(0.052, -0.137, 0.08, 0.004)], t.livid, { k: 0.007 * r, smooth: 4 });
  else c.limb(JAW, [j(-0.02, -0.156, 0.116, 0.0056), j(-0.022, -0.176, 0.122, 0.005), j(-0.018, -0.198, 0.118, 0.0022)], t.livid, { k: 0.008 * r, smooth: 2 });
  c.mass(JAW, jp(0, -0.138, 0.05), q(0.042, 0.011, 0.05), t.meat, { k: 0.014 * r });
  c.limb(JAW, [j(0, -0.13, 0.02, 0.0165), j(0.004, -0.122, 0.06, 0.017), j(0.009, -0.124, 0.09, 0.0135), j(0.012, -0.129, 0.103, 0.0085)], t.tongue, { k: 0.008 * r, smooth: 3 });
  c.stain(JAW, jp(0, -0.16, 0.13), 0.046 * r, lips ? t.dry : t.blood, 0.85);
  c.stain(JAW, jp(-0.05, -0.17, 0.07), 0.05 * r, t.livid, 0.7);
  c.bake(0.0049 * r, 0.0004, 60, 0.011);

  // ── Dentes de gente, gastos e manchados ─────────────────────────────────
  const { long = 1, gone = 0.1, bent = 1 } = o.teeth ?? {};
  for (const lower of [false, true])
    for (let i = -7; i < 7; i++) {
      if (rnd() < gone) continue;
      const a = (i + 0.5) * 0.193,
        far = Math.abs(i + 0.5),
        w = far < 1 ? 0.0126 : far < 5 ? 0.0112 : 0.0124,
        h = (far > 2 && far < 3 ? 0.03 : 0.0255) * (0.86 + 0.24 * rnd()) * long,
        f = arch(a, 0.001, (lower ? -0.139 : -0.079) + (lower ? 0.5 : -0.5) * h, lower ? 0.057 : 0.06),
        geo = crown(w * S[0], h * r, (far > 4 ? 0.0125 : 0.0088) * S[2], (rnd() - 0.5) * 0.12 * bent);
      if (lower) geo.rotateX(Math.PI);
      geo.rotateY(a * 0.92 + (rnd() - 0.5) * 0.2 * bent).translate(...((lower ? jp(f[0] * 0.95, f[1], f[2]) : p(...f)) as [number, number, number]));
      c.solid(lower ? JAW : HEAD, geo, rnd() < 0.36 ? t.brown : t.tooth);
    }
  // ── Olhos ───────────────────────────────────────────────────────────────
  sides.forEach((s, i) => {
    const eye = o.eyes[i],
      spark = o.spark?.[i],
      ball = (x: number, y: number, z: number, a: number, d: number, n: number) => knob(p(s * x, y, z), a * r, a * r, d * r, n);
    if (eye === "dead") {
      c.solid(HEAD, ball(0.044, -0.004, 0.0985, 0.0186, 0.0184, 22), t.milk);
      c.solid(HEAD, ball(0.0452, -0.0042, 0.1149, 0.0072, 0.0028, 16), t.fog);
      c.solid(HEAD, ball(0.0454, -0.0042, 0.1174, 0.0036, 0.0008, 12), t.haze);
    } else if (eye === "alive") {
      eyeball(c, HEAD, p(s * 0.0442, -0.0028, 0.0995), 0.0187 * r, [s * 0.0, 0, 1], t, 0.42);
    } else if (eye === "sewn")
      seam(c, HEAD, [p(s * 0.025, -0.0055, 0.116), p(s * 0.044, -0.0085, 0.122), p(s * 0.066, -0.003, 0.105)], [s * 0.2, 0, 1], t.wool, { n: 6, wide: 0.0078 * r, r: 0.0012 * r, gap: 0.05 });
    if (spark) c.solid(HEAD, ball(0.0432, -0.002, eye === "hollow" ? 0.072 : 0.1178, eye === "hollow" ? 0.0036 : 0.0026, eye === "hollow" ? 0.003 : 0.0008, 12), spark);
  });
  return m;
}

/**
 * Olho de gente, úmido: branco amarelado com vasos estourados, íris com borda
 * escura e a pupila. `wide`: a pupila em relação à íris.
 */
export function eyeball(c: Clay, id: number, at: V3, r: number, look: V3, t: Flesh, wide = 0.45, iris = 0.5) {
  const d = new T.Vector3(...look).normalize(),
    turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d),
    side = (x: number, y: number, z: number): V3 => add(at, new T.Vector3(x, y, z).multiplyScalar(r).applyQuaternion(turn).toArray()),
    cap = (z: number, a: number, h: number, n: number) => {
      const o = d.clone().multiplyScalar(z * r);
      return new T.SphereGeometry(1, n, 10, 0, Math.PI * 2, 0, Math.PI / 2)
        .rotateX(Math.PI / 2)
        .scale(a * r, a * r, h * r)
        .applyQuaternion(turn)
        .translate(at[0] + o.x, at[1] + o.y, at[2] + o.z);
    };
  c.solid(id, new T.SphereGeometry(r, 30, 22).translate(at[0], at[1], at[2]), t.white);
  // Vasos: do canto para a íris, cada um por um caminho.
  const rnd = dice(Math.round(1000 + Math.abs(at[0]) * 1e5));
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + rnd() * 0.3,
      end = 0.62 + 0.3 * rnd(),
      pts: V3[] = [];
    for (let n = 0; n < 5; n++) {
      const w = 1.45 - (1.45 - end) * (n / 4),
        b = a + 0.16 * Math.sin(n * 1.9 + i);
      pts.push(side(Math.sin(w) * Math.cos(b) * 1.002, Math.sin(w) * Math.sin(b) * 1.002, Math.cos(w) * 1.002));
    }
    c.solid(id, tube(pts, r * (0.008 + 0.01 * rnd()), 3, 8), t.blood);
  }
  const z = Math.sqrt(1 - iris * iris);
  c.solid(id, cap(z - 0.035, iris * 1.07, 0.16, 30), t.limbus);
  c.solid(id, cap(z - 0.02, iris * 0.96, 0.17, 30), t.iris);
  c.solid(id, cap(z + 0.12, iris * wide, 0.045, 20), t.pupil);
}

// ── Baba e tiras de carne ─────────────────────────────────────────────────
/** Baba presa à boca deste crânio e o que ainda segura a mandíbula dele. */
export function mouth(f: Frame, o: Cranium, thick = 0.3, falls: readonly (readonly [number, number])[] = [[-0.038, 0.28], [-0.012, 0.44], [0.018, 0.32], [0.042, 0.24]]) {
  const m = mapped(o),
    H = f.place(o.head),
    J = f.place(o.jaw),
    up = (x: number, y: number, z: number) => add(H, m.p(x, y, z)),
    low = (x: number, y: number, z: number) => add(J, m.jp(x, y, z)),
    wet = drool(
      f,
      o.head,
      o.jaw,
      [-0.041, -0.022, 0.004, 0.027, 0.045].map((x) => ({ from: up(x, -0.104, 0.12 - 14 * x * x), to: low(x * 0.95, -0.118, 0.116 - 14 * x * x) })),
      falls.map(([x, length]) => {
        const z = 0.139 - 9 * x * x;
        return { at: low(x, -0.166, z + 0.004), run: [low(x, -0.121, z - 0.022), low(x, -0.127, z - 0.006), low(x, -0.146, z + 0.004)], out: [0, 0, 1] as V3, length };
      }),
      { slime: o.tones.slime, blood: o.tones.blood },
      thick * m.r,
    ),
    strips = o.torn
      ? (
          [
            [-1, 0.046, 0.0046],
            [-1, 0.07, 0.0026],
            [1, 0.034, 0.0052],
            [1, 0.05, 0.0024],
            [1, 0.072, 0.0034],
          ] as const
        ).map(([s, z, r]) => {
          const bare = o.torn === 2 || o.torn === s,
            from = up(s * (0.071 - 0.2 * (z - 0.03)), bare ? -0.062 : -0.102, z),
            to = m.jp(s * (0.076 - 0.2 * (z - 0.03)), -0.142, z + 0.002),
            id = f.joint(o.head, ...from);
          wet.spit.webs.push({ pivot: f.bones[id], tip: new T.Vector3(...to) });
          return { id, r: r * m.r };
        })
      : [];
  return {
    spit: wet.spit,
    carve(c: Clay) {
      wet.carve(c);
      for (const { id, r } of strips) c.fang(id, [[0, 0.012, -0.006, r * 2.6], [0.002, -0.03, 0.003, r * 1.2], [-0.001, -0.09, 0.001, r * 0.6], [0.001, -0.16, 0.002, r * 0.8], [0, -0.214, -0.006, r * 2.6]], o.tones.meat, 7);
    },
  };
}

// ── Cabelo ────────────────────────────────────────────────────────────────
/** Cabelo ralo, colado na cabeça de gordura. Chamar antes de assar o crânio. */
export function wisps(c: Clay, id: number, m: Mapped, tone: Tone, seed: number, { n = 46, from = -2, to = 2, long = 7 } = {}) {
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) {
    const away = Math.PI + from + ((to - from) * i) / (n - 1) + (rnd() - 0.5) * 0.3,
      path: V3[] = [];
    let bend = (rnd() - 0.5) * 0.5;
    for (let j = 0; j < long; j++) {
      const down = 0.35 + j * (0.24 + 0.05 * rnd()),
        a = away + bend * j * 0.2,
        d = new T.Vector3(Math.sin(a) * Math.sin(down), Math.cos(down), Math.cos(a) * Math.sin(down) * 1.2);
      bend += (rnd() - 0.5) * 0.25;
      const hit = c.touch(id, m.p(d.x * 0.24, 0.05 + d.y * 0.24, -0.02 + d.z * 0.26), m.p(0, 0.04, -0.02));
      path.push(add(hit, [d.x * 0.001, d.y * 0.001, d.z * 0.001]));
      if (hit[1] < m.p(0, -0.02 - 0.05 * rnd(), 0)[1]) break;
    }
    if (path.length > 2) c.solid(id, tube(path, (0.0008 + 0.0007 * rnd()) * m.r, 4, path.length * 3), tone);
  }
}
/**
 * Mecha comprida e molhada, em fios que se juntam na ponta. `path` no espaço do
 * osso que a balança.
 */
export function lock(c: Clay, id: number, path: V3[], tone: Tone, seed: number, { n = 12, wide = 0.016, thin = 0.0011, tip = 0.35 } = {}) {
  const rnd = dice(seed),
    line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
    steps = Math.max(5, path.length + 2);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2,
      out = Math.sqrt(rnd()) * wide,
      end = 0.72 + 0.28 * rnd(),
      wave = rnd() * 6;
    const pts = Array.from({ length: steps + 1 }, (_, k): V3 => {
      const u = (k / steps) * end,
        q = line.getPoint(u),
        w = out * (1 - (1 - tip) * u) * (1 + 0.25 * Math.sin(u * 9 + wave));
      return [q.x + Math.cos(a + u) * w, q.y, q.z + Math.sin(a + u) * w * 0.6];
    });
    c.solid(id, tube(pts, thin * (0.7 + 0.6 * rnd()), 3, steps * 2), tone);
  }
}
/** Rasgo com pontos: a pele que fecharam à força. */
export function stitched(c: Clay, id: number, line: V3[], out: V3, t: Flesh, scale = 1, n = 9) {
  const up = new T.Vector3(...out).normalize().multiplyScalar(0.12),
    on = line.map((p) => c.touch(id, add(p, up.toArray()), add(p, up.clone().negate().toArray())));
  c.limb(id, on.map((p): Bead => [p[0], p[1], p[2], 0.0065 * scale]), t.blood, { k: 0.009 * scale, cut: true, smooth: 3 });
  seam(c, id, line, out, t.wool, { n, wide: 0.0165 * scale, r: 0.0028 * scale, gap: 0.13 });
}
