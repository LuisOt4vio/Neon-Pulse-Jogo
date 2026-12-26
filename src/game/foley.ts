// Os sons do corpo dos Firewalls, calculados amostra por amostra: do que é feita
// a pisada de cada um, por que tipo de garganta ele respira e o que essa garganta
// faz com a voz gravada. O do Sentinel (o pé descalço e pesado, o pé manco que
// arrasta, quem se afoga no próprio sangue) é o molde; os outros mudam a receita.
// Só números: quem toca é o AudioEngine.

type Rand = () => number;
type Hz = number | ((t: number) => number);
const tau = Math.PI * 2;

const hush = (n: number, rand: Rand) => {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  return out;
};
/** Passa-faixa com ganho 1 no centro; o centro pode andar com o tempo. */
function band(x: Float32Array, rate: number, hz: Hz, q: number) {
  const out = new Float32Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    a1 = 0,
    a2 = 0,
    b = 0;
  for (let i = 0; i < x.length; i++) {
    if (!i || (typeof hz !== "number" && i % 32 === 0)) {
      const w = (tau * (typeof hz === "number" ? hz : hz(i / rate))) / rate,
        alpha = Math.sin(w) / (2 * q);
      b = alpha / (1 + alpha);
      a1 = (-2 * Math.cos(w)) / (1 + alpha);
      a2 = (1 - alpha) / (1 + alpha);
    }
    const y = b * (x[i] - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = out[i] = y;
  }
  return out;
}
/** Passa-baixa suave, de duas voltas. */
function low(x: Float32Array, rate: number, hz: number) {
  const out = new Float32Array(x.length),
    k = 1 - Math.exp((-tau * hz) / rate);
  let a = 0,
    b = 0;
  for (let i = 0; i < x.length; i++) {
    a += (x[i] - a) * k;
    b += (a - b) * k;
    out[i] = b;
  }
  return out;
}
const add = (out: Float32Array, x: Float32Array, gain: (t: number) => number, rate: number) => {
  for (let i = 0; i < out.length; i++) out[i] += x[i] * gain(i / rate);
  return out;
};
const loudest = (x: Float32Array) => {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  return peak;
};
const power = (x: Float32Array) => {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / Math.max(1, x.length));
};
/** Satura de leve e deixa o pico em `peak`, com pontas sem estalo. */
function finish(x: Float32Array, rate: number, drive = 1.3, peak = 0.92) {
  const top = loudest(x) || 1,
    edge = Math.min(x.length >> 2, Math.round(rate * 0.012));
  for (let i = 0; i < x.length; i++)
    x[i] = (Math.tanh((x[i] / top) * drive) / Math.tanh(drive)) * peak * Math.min(1, (x.length - 1 - i) / edge);
  return x;
}
const bell = (t: number, from: number, to: number) =>
  t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from));
const after = (t: number, at: number, fade: number, attack = 0.0015) =>
  t < at ? 0 : (1 - Math.exp(-(t - at) / attack)) * Math.exp(-(t - at) / fade);

/** Uma bolha estourando: um som curto que sobe. */
function bubble(out: Float32Array, rate: number, at: number, hz: number, fade: number, gain: number) {
  const from = Math.round(at * rate),
    to = Math.min(out.length, from + Math.round(fade * 6 * rate));
  let turn = 0;
  for (let i = Math.max(0, from); i < to; i++) {
    const t = (i - from) / rate;
    turn += (hz * (1 + (0.32 * t) / fade)) / rate;
    out[i] += gain * Math.sin(tau * turn) * Math.min(1, t / 0.002) * Math.exp(-t / fade);
  }
}
/** Tremor irregular de 0 a 1: a mucosa batendo, o ferro prendendo e soltando. */
export function flutter(rate: number, seconds: number, hz: number, rand: Rand = Math.random) {
  const out = low(hush(Math.round(rate * seconds), rand), rate, hz),
    spread = power(out) * 2.2 || 1;
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(1, 0.5 + out[i] / spread / 2));
  return out;
}

/** Uma pisada: calcanhar, peito do pé, a barriga chegando depois e a sola descolando. */
export function stomp(rate: number, rand: Rand = Math.random) {
  const n = Math.round(rate * 0.86),
    out = new Float32Array(n),
    ball = 0.05 + 0.025 * rand(),
    deep = 36 + 5 * rand();
  // O peso: dois baques graves que caem de tom.
  for (const [at, gain] of [[0, 1], [ball, 0.6]] as const) {
    let turn = 0;
    for (let i = Math.round(at * rate); i < n; i++) {
      const t = i / rate - at;
      turn += (deep + 70 * Math.exp(-t / 0.026)) / rate;
      out[i] += gain * Math.sin(tau * turn) * (1 - Math.exp(-t / 0.002)) * Math.exp(-t / 0.095);
    }
  }
  const raw = hush(n, rand);
  // Carne no chão e pele molhada.
  add(out, low(raw, rate, 420), (t) => 6 * (after(t, 0, 0.05) + 0.75 * after(t, ball, 0.05)), rate);
  add(out, band(raw, rate, 640, 0.8), (t) => 2.6 * after(t, 0, 0.022) + 3.6 * after(t, ball, 0.028), rate);
  add(out, band(raw, rate, 1750, 0.9), (t) => 0.9 * after(t, 0, 0.007) + 2 * after(t, ball, 0.013), rate);
  // A chapa do piso responde.
  for (const [hz, fade, gain] of [[151, 0.075, 0.15], [237, 0.05, 0.1], [402, 0.034, 0.07]] as const)
    for (let i = 0; i < n; i++) out[i] += gain * Math.sin((tau * hz * i) / rate) * Math.exp(-i / rate / fade);
  // A barriga chega atrasada, com o que tem dentro.
  for (let i = 0; i < 7; i++)
    bubble(out, rate, 0.1 + 0.26 * rand(), 130 * 3.2 ** rand(), 0.013 + 0.016 * rand(), 0.05 + 0.08 * rand());
  // A sola desgruda do molhado.
  const peel = 0.3 + 0.06 * rand();
  add(out, band(raw, rate, (t) => 520 + 3400 * Math.max(0, t - peel), 2.2), (t) => 0.42 * bell(t, peel, peel + 0.13), rate);
  // Os elos soltos no punho e no peito.
  for (let i = 0; i < 3; i++) {
    const at = 0.02 + 0.09 * i + 0.05 * rand(),
      hz = 1500 + 900 * rand();
    for (const [ratio, gain] of [[1, 0.035], [1.51, 0.022], [2.17, 0.012]] as const)
      for (let j = Math.round(at * rate); j < n; j++)
        out[j] += gain * Math.sin((tau * hz * ratio * j) / rate) * Math.exp(-(j / rate - at) / 0.02);
  }
  return finish(out, rate, 2.4);
}

/** Do que é feita uma pisada. Tempos em segundos, alturas em Hz. */
export type Tread = {
  seconds: number;
  /** Baques: quando, altura, quanto cai de tom, duração e força. */
  thud: readonly (readonly [number, number, number, number, number])[];
  /** Contato (ruído): quando, altura, largura, duração e força. */
  touch: readonly (readonly [number, number, number, number, number])[];
  /** Coisa dura batendo: quando, altura, duração e força. */
  knock: readonly (readonly [number, number, number, number])[];
  /** O quanto a chapa do piso responde e quantas bolhas vêm atrás. */
  plate: number;
  wet: number;
  /** A pele descolando ou o pano varrendo: de, até, altura e força. */
  drag?: readonly [number, number, number, number];
};
/** A partir do Interceptor: o Sentinel tem a pisada dele em `stomp`. */
export const treads: readonly Tread[] = [
  // Interceptor: palma da mão espalmada e quatro unhas no metal.
  {
    seconds: 0.3,
    thud: [[0, 84, 62, 0.042, 0.8]],
    touch: [[0, 330, 0.7, 0.03, 3.4], [0, 760, 0.8, 0.016, 2.6], [0.008, 1650, 0.9, 0.008, 1.2]],
    knock: [[0.006, 1520, 0.007, 0.16], [0.014, 1790, 0.006, 0.14], [0.021, 1430, 0.007, 0.13], [0.032, 1950, 0.005, 0.1]],
    plate: 0.09,
    wet: 1,
  },
  // Warden: pé descalço e a corrente que chega depois dele.
  {
    seconds: 0.72,
    thud: [[0, 43, 58, 0.085, 1], [0.07, 48, 40, 0.07, 0.5]],
    touch: [[0, 380, 0.7, 0.045, 4], [0.07, 640, 0.8, 0.026, 3], [0.07, 1600, 0.9, 0.01, 1.2]],
    knock: [[0.05, 940, 0.035, 0.09], [0.1, 1230, 0.03, 0.08], [0.16, 870, 0.035, 0.08], [0.23, 1120, 0.028, 0.06], [0.31, 990, 0.03, 0.04]],
    plate: 0.1,
    wet: 3,
  },
  // Mímico: pé fino, só pele e osso, quase sem peso.
  {
    seconds: 0.36,
    thud: [[0, 72, 45, 0.045, 0.75]],
    touch: [[0, 460, 0.7, 0.028, 3], [0.055, 980, 0.8, 0.014, 2.2], [0.06, 1900, 0.9, 0.007, 0.9]],
    knock: [[0.018, 610, 0.012, 0.12], [0.074, 790, 0.01, 0.08]],
    plate: 0.06,
    wet: 1,
    drag: [0.13, 0.27, 900, 0.22],
  },
  // Vigia: tapa de mão enorme, dedo por dedo, e a palma descolando.
  {
    seconds: 0.62,
    thud: [[0, 47, 66, 0.08, 1]],
    touch: [[0, 300, 0.7, 0.05, 5], [0.004, 820, 0.8, 0.024, 3.6], [0.022, 1300, 0.9, 0.012, 1.8], [0.04, 1500, 0.9, 0.01, 1.3], [0.055, 1350, 0.9, 0.01, 0.9]],
    knock: [[0.03, 520, 0.014, 0.07]],
    plate: 0.12,
    wet: 4,
    drag: [0.27, 0.42, 1000, 0.32],
  },
  // Ceifador: ponta de osso fincando na grade.
  {
    seconds: 0.34,
    thud: [[0, 118, 95, 0.02, 0.4]],
    touch: [[0, 1500, 0.8, 0.007, 3.2], [0.016, 720, 0.8, 0.022, 1.2]],
    knock: [[0, 690, 0.026, 0.62], [0.001, 1130, 0.016, 0.4], [0.017, 505, 0.034, 0.3], [0.045, 830, 0.014, 0.12]],
    plate: 0.2,
    wet: 0,
  },
  // Arconte: peso de estátua, placa contra placa, chaves e o manto varrendo.
  {
    seconds: 0.98,
    thud: [[0, 37, 58, 0.13, 1], [0.065, 41, 40, 0.1, 0.6]],
    touch: [[0, 240, 0.7, 0.07, 4], [0.06, 620, 0.8, 0.03, 1.6]],
    knock: [[0.03, 305, 0.06, 0.2], [0.08, 462, 0.05, 0.14], [0.15, 1080, 0.045, 0.06], [0.21, 1310, 0.04, 0.05], [0.28, 960, 0.045, 0.045], [0.37, 1200, 0.035, 0.03]],
    plate: 0.17,
    wet: 0,
    drag: [0.2, 0.66, 620, 0.3],
  },
];
/** Uma pisada pela receita, sempre um pouco diferente da anterior. */
export function tread(rate: number, own: Tread, rand: Rand = Math.random) {
  const n = Math.round(rate * own.seconds),
    out = new Float32Array(n),
    raw = hush(n, rand),
    vary = (by: number) => 1 + (rand() - 0.5) * by,
    size = vary(0.12);
  for (const [at, hz, fall, fade, gain] of own.thud) {
    let turn = 0;
    for (let i = Math.round(at * rate); i < n; i++) {
      const t = i / rate - at;
      turn += (hz * size + fall * Math.exp(-t / 0.022)) / rate;
      out[i] += gain * Math.sin(tau * turn) * (1 - Math.exp(-t / 0.0018)) * Math.exp(-t / fade);
    }
  }
  for (const [at, hz, q, fade, gain] of own.touch) {
    const from = at * vary(0.5),
      loud = gain * vary(0.4);
    add(out, band(raw, rate, hz * vary(0.24), q), (t) => loud * after(t, from, fade), rate);
  }
  for (const [at, hz, fade, gain] of own.knock) {
    const from = at * vary(0.4),
      tune = hz * vary(0.16),
      loud = gain * vary(0.6);
    // Osso, unha e ferro não são afinados: parciais tortas, que morrem antes.
    for (const [ratio, part] of [[1, 1], [1.53, 0.55], [2.21, 0.28]] as const)
      for (let i = Math.round(from * rate); i < n; i++) {
        const t = i / rate - from;
        out[i] += loud * part * Math.sin(tau * tune * ratio * t) * Math.exp((-t * ratio) / fade);
      }
  }
  for (const [hz, fade, gain] of [[151, 0.075, 1], [237, 0.05, 0.7], [402, 0.034, 0.5]] as const)
    for (let i = 0; i < n; i++) out[i] += own.plate * gain * Math.sin((tau * hz * i) / rate) * Math.exp(-i / rate / fade);
  for (let i = 0; i < own.wet; i++) bubble(out, rate, 0.06 + 0.2 * rand(), 150 * 3 ** rand(), 0.011 + 0.012 * rand(), 0.04 + 0.06 * rand());
  if (own.drag) {
    const [from, to, hz, gain] = own.drag,
      grip = flutter(rate, own.seconds, 30, rand);
    add(out, band(raw, rate, hz, 0.9), (t) => gain * bell(t, from, to) * (0.35 + 0.65 * grip[Math.min(n - 1, Math.round(t * rate))]), rate);
  }
  return finish(out, rate, 2);
}

/** O pé manco raspando no piso entre uma pisada e outra. */
export function scuff(rate: number, rand: Rand = Math.random) {
  const seconds = 0.46,
    raw = hush(Math.round(rate * seconds), rand),
    grip = flutter(rate, seconds, 34, rand),
    out = new Float32Array(raw.length),
    path = (t: number) => bell(t, 0, seconds) ** 0.8;
  add(out, band(raw, rate, (t) => 420 + 260 * t, 0.8), path, rate);
  add(out, band(raw, rate, 1450, 0.8), (t) => 0.4 * path(t), rate);
  add(out, low(raw, rate, 170), (t) => 1.6 * path(t), rate);
  for (let i = 0; i < out.length; i++) out[i] *= 0.25 + 0.75 * grip[i];
  return finish(out, rate, 1.2);
}

/** Por onde o ar passa. */
export type Lung = {
  /** Tamanho da garganta: 1 é o Sentinel, maior é mais fina. */
  size: number;
  /** Fio de voz, tremor da mucosa e bolhas em relação às do Sentinel. */
  cords: number;
  rattle: number;
  wet: number;
  /** Arquejos dentro de uma meia respiração (0: um fôlego só). */
  pants?: number;
};
export const lungs: readonly Lung[] = [
  { size: 1, cords: 1, rattle: 1, wet: 1 },
  // Interceptor: cão ofegando de língua para fora.
  { size: 1.34, cords: 0.22, rattle: 1.5, wet: 0.35, pants: 3 },
  // Warden: a boca aberta à força, cheia de baba.
  { size: 1.1, cords: 0.6, rattle: 0.8, wet: 1.5 },
  // Mímico: ar passando entre dentes sem lábio.
  { size: 1.62, cords: 0.1, rattle: 1.3, wet: 0.12 },
  // Vigia: uma cabeça oca do tamanho de um torso.
  { size: 0.7, cords: 1.25, rattle: 0.6, wet: 0.7 },
  // Ceifador: pulmão alagado.
  { size: 0.92, cords: 0.45, rattle: 0.9, wet: 2.2 },
  // Arconte: seco, couro velho esticando.
  { size: 0.8, cords: 0.75, rattle: 0.45, wet: 0 },
];

/** Meia respiração: puxa o ar por um tubo cheio, ou solta gemendo e borbulhando. */
export function breath(rate: number, way: "in" | "out", rand: Rand = Math.random, own: Lung = lungs[0]) {
  const pull = way === "in",
    seconds = pull ? 1.35 : 1.7,
    n = Math.round(rate * seconds),
    raw = hush(n, rand),
    out = new Float32Array(n),
    { pants = 0 } = own,
    shape = pants
      ? // Curto e repetido, cada um mais fraco que o anterior.
        (t: number) => {
          const each = seconds / (pants + 0.6),
            i = Math.floor(t / each);
          return i < pants ? bell(t - i * each, 0, each * 0.72) * (1 - 0.18 * i) : 0;
        }
      : pull
        ? // Cresce e trava de repente.
          (t: number) => Math.min(1, t / 0.75) ** 1.4 * Math.min(1, (seconds - t) / 0.14)
        : (t: number) => Math.min(1, t / 0.1) * Math.max(0, 1 - t / seconds) ** 1.25,
    mouth = pull
      ? ([[560, 2.6, 1], [1180, 3, 0.8], [2350, 2.4, 0.3]] as const)
      : ([[390, 2.4, 1], [820, 2.6, 0.7], [1900, 2, 0.24]] as const);
  // O fio de voz que sobra: pregas batendo fora de tempo.
  const cords = new Float32Array(n);
  for (let at = pull ? 0.5 : 0.04; at < seconds - 0.1; ) {
    const from = Math.round(at * rate);
    for (let i = from; i < Math.min(n, from + rate * 0.006); i++) cords[i] += Math.sin((Math.PI * (i - from)) / (rate * 0.006));
    at += (1 / (pull ? 96 : 92 - 22 * (at / seconds))) * (0.72 + 0.56 * rand());
  }
  for (const [hz, q, gain] of mouth) {
    add(out, band(raw, rate, hz * own.size * (0.95 + 0.1 * rand()), q), (t) => gain * shape(t), rate);
    add(out, band(cords, rate, hz * own.size, q), (t) => own.cords * (pull ? 0.4 : 1.15) * gain * shape(t), rate);
  }
  const rattle = flutter(rate, seconds, (pull ? 30 : 19) * own.rattle, rand);
  for (let i = 0; i < n; i++) out[i] *= 0.3 + 0.7 * rattle[i];
  const wet = loudest(out) * (pull ? 0.2 : 0.42);
  for (let i = 0; i < Math.round((pull ? 9 : 26) * own.wet); i++) {
    const at = (0.08 + 0.8 * rand()) * seconds;
    bubble(out, rate, at, 170 * 4 ** rand(), 0.009 + 0.014 * rand(), wet * shape(at) * (0.35 + 0.65 * rand()));
  }
  return finish(out, rate, 1.2);
}

/** Marreta no chão, em círculo sem emenda: prende, solta e bate nas juntas. */
export function scrape(rate: number, seconds = 3.2, rand: Rand = Math.random) {
  const n = Math.round(rate * seconds),
    seam = Math.round(rate * 0.25),
    all = n + seam,
    raw = hush(all, rand),
    grains = new Float32Array(all),
    out = new Float32Array(all);
  for (let at = 0; at < all; ) {
    const size = 0.25 + 0.75 * rand() ** 2,
      fade = rate * (0.008 + 0.026 * rand());
    for (let i = Math.round(at); i < Math.min(all, at + fade * 5); i++)
      grains[i] += raw[i] * size * Math.exp(-(i - at) / fade);
    at += rate * (0.011 + 0.05 * rand());
  }
  const rub = flutter(rate, all / rate, 5, rand);
  for (const [hz, q, gain] of [[285, 3.2, 1], [610, 4.2, 0.85], [1120, 4, 0.42]] as const)
    add(out, band(grains, rate, hz, q), () => gain, rate);
  add(out, low(raw, rate, 190), () => 0.4, rate);
  for (let i = 0; i < all; i++) out[i] *= 0.35 + 0.65 * rub[i];
  const top = loudest(out);
  // Juntas do piso: pancada curta de ferro maciço.
  for (let at = 0.3; at < seconds - 0.1; at += 0.55 + 0.6 * rand())
    for (const [hz, fade, gain] of [[176, 0.05, 0.5], [418, 0.045, 0.34], [907, 0.03, 0.16]] as const)
      for (let i = Math.round(at * rate); i < all; i++) {
        const t = i / rate - at;
        if (t > fade * 7) break;
        out[i] += gain * top * Math.sin(tau * hz * t) * Math.exp(-t / fade);
      }
  // O fim se funde no começo.
  const loop = out.slice(0, n);
  for (let i = 0; i < seam; i++) {
    const k = Math.sqrt(i / seam);
    loop[i] = loop[i] * k + out[n + i] * Math.sqrt(1 - i / seam);
  }
  const peak = loudest(loop) || 1;
  for (let i = 0; i < n; i++) loop[i] *= 0.9 / peak;
  return loop;
}

/** O que a garganta de cada um faz com a voz gravada. */
export type Throat = {
  /** Tremor da mucosa: quantos por segundo e o quanto fecha (0–1). */
  gargle: readonly [number, number];
  /** Garganta e boca: altura e força. */
  throat: readonly [number, number];
  mouth: readonly [number, number];
  /** Bolhas em relação às do Sentinel. */
  wet: number;
  /** Ar sujo que acompanha a voz. */
  air?: number;
  /** Uma segunda voz por baixo: atraso, velocidade e força. */
  twin?: readonly [number, number, number];
  /** Fita gasta: o quanto o tom balança. */
  tape?: number;
};
export const throats: readonly Throat[] = [
  { gargle: [21, 0.58], throat: [430, 0.9], mouth: [1050, 0.6], wet: 1 },
  // Interceptor: rosnado seco; quem está dentro do peito geme junto, atrasado.
  { gargle: [33, 0.5], throat: [560, 0.9], mouth: [1350, 0.7], wet: 0.25, twin: [0.16, 0.7, 0.34] },
  // Warden: a língua presa pelos afastadores, só vogal aberta e baba.
  { gargle: [16, 0.5], throat: [620, 1.1], mouth: [1150, 0.8], wet: 1.3 },
  // Mímico: voz de fita, saindo por uma corneta, com outra pessoa por baixo.
  { gargle: [27, 0.3], throat: [780, 1.2], mouth: [1700, 0.7], wet: 0.15, tape: 1, twin: [0.05, 0.84, 0.4] },
  // Vigia: oco e grande, resmungando.
  { gargle: [8, 0.66], throat: [290, 1.2], mouth: [720, 0.8], wet: 0.8 },
  // Ceifador: gemido debaixo d'água.
  { gargle: [13, 0.55], throat: [380, 1], mouth: [860, 0.7], wet: 2.6, twin: [0.09, 1.12, 0.22] },
  // Arconte: sem saliva; mais ar do que voz.
  { gargle: [11, 0.4], throat: [330, 1.1], mouth: [940, 0.5], wet: 0, air: 0.9, twin: [0.22, 0.79, 0.4] },
];
/** Lê a gravação em outra velocidade, sem parar nas amostras. */
function reel(x: Float32Array, speed: (i: number) => number, late = 0) {
  const out = new Float32Array(x.length);
  for (let i = late, at = 0; i < x.length && at < x.length - 1; i++, at += speed(i)) {
    const j = Math.floor(at);
    out[i] = x[j] + (x[j + 1] - x[j]) * (at - j);
  }
  return out;
}

/** Afoga uma voz gravada: tira o ronco de motor, abre a garganta e enche de líquido. */
export function drown(voice: Float32Array, rate: number, rand: Rand = Math.random, own: Throat = throats[0]) {
  const { gargle: [shake, shut], tape = 0, twin, air = 0 } = own,
    from = voice;
  if (tape) voice = reel(voice, (i) => 1 + tape * (0.011 * Math.sin((tau * 5.1 * i) / rate) + 0.022 * Math.sin((tau * 0.9 * i) / rate)));
  if (twin) {
    const [late, speed, gain] = twin,
      other = band(reel(voice, () => speed, Math.round(late * rate)), rate, 520, 0.7);
    voice = voice.map((v, i) => v + gain * 1.6 * other[i]);
  }
  const n = voice.length,
    seconds = n / rate,
    rumble = low(voice, rate, 120),
    gargle = flutter(rate, seconds, shake, rand),
    out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (voice[i] - 0.8 * rumble[i]) * (1 - shut + shut * gargle[i]);
  const throat = band(out, rate, own.throat[0], 1.4),
    mouth = band(out, rate, own.mouth[0], 1.6);
  for (let i = 0; i < n; i++) out[i] += own.throat[1] * throat[i] + own.mouth[1] * mouth[i];
  // As bolhas seguem a força da voz: sem voz, sem bolha.
  const size = new Float32Array(n);
  for (let i = 0; i < n; i++) size[i] = Math.abs(out[i]);
  const force = low(size, rate, 9);
  if (air) {
    const wind = band(hush(n, rand), rate, own.mouth[0] * 1.2, 0.8);
    for (let i = 0; i < n; i++) out[i] += air * 2.4 * force[i] * wind[i];
  }
  if (own.wet)
    for (let at = 0.03; at < seconds - 0.05; at += (0.012 + 0.06 * rand()) / own.wet)
      bubble(out, rate, at, 160 * 4.4 ** rand(), 0.008 + 0.013 * rand(), force[Math.round(at * rate)] * (0.5 + 1.5 * rand()));
  // Mesma força da gravação, sem estourar.
  const level = Math.min(power(from) / (power(out) || 1), 0.95 / (loudest(out) || 1));
  for (let i = 0; i < n; i++) out[i] *= level * Math.min(1, i / 90, (n - 1 - i) / 90);
  return out;
}

export type Order = {
  rate: number;
  /** De qual Firewall. */
  k: number;
  /** Trechos da voz gravada: índice, amostras e amostras por segundo. */
  voices: [id: number, data: Float32Array, rate: number][];
};
export type Cooked = {
  body: Record<"stomp" | "scuff" | "in" | "out" | "scrape", Float32Array[]>;
  voices: Order["voices"];
};
/** Tudo de um Firewall de uma vez, com variações para nada se repetir. */
export function cook({ rate, k, voices }: Order): Cooked {
  const some = (n: number, make: () => Float32Array) => Array.from({ length: n }, make);
  return {
    body: {
      stomp: some(6, () => (k ? tread(rate, treads[k - 1]) : stomp(rate))),
      // Só o Sentinel é manco.
      scuff: some(k ? 0 : 3, () => scuff(rate)),
      in: some(3, () => breath(rate, "in", Math.random, lungs[k])),
      out: some(4, () => breath(rate, "out", Math.random, lungs[k])),
      scrape: some(1, () => scrape(rate)),
    },
    voices: voices.map(([id, data, hz]) => [id, drown(data, hz, Math.random, throats[k]), hz]),
  };
}
