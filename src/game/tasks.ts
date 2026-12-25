// Estado das tasks do andar. Lógica pura (sem Three.js nem DOM): serve à
// campanha e, mais tarde, ao multiplayer.

/** Cores dos fios, na ordem em que aparecem na esquerda. */
export const wirePalette = [
  0xff3b3b, 0x2fd3ff, 0xffd23f, 0x4dff7a, 0xff4fd8, 0xff8a2a,
];

export interface Wires {
  /** Cor de cada ponta da esquerda. */
  colors: number[];
  /** order[i] = terminal da direita onde a cor i deve chegar. */
  order: number[];
  linked: boolean[];
  /** Ponta da esquerda escolhida, ou -1. */
  pick: number;
  errors: number;
}

export type WireResult = "linked" | "wrong" | "none";

/** Fios por andar: 4 no primeiro, até 6. */
export function wireCount(floor: number): number {
  return Math.min(6, 4 + Math.floor(floor / 2));
}

/** Embaralha os terminais da direita; nunca deixa a ordem idêntica à da esquerda. */
export function wires(count: number, rand: () => number = Math.random): Wires {
  const n = Math.max(2, Math.min(wirePalette.length, Math.floor(count)));
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order.every((j, i) => j === i)) order.push(order.shift() as number);
  return {
    colors: wirePalette.slice(0, n),
    order,
    linked: order.map(() => false),
    pick: -1,
    errors: 0,
  };
}

/** Escolhe a ponta da esquerda (ignora uma já ligada). */
export function pickLeft(w: Wires, i: number): Wires {
  if (i < 0 || i >= w.colors.length || w.linked[i]) return w;
  return { ...w, pick: i };
}

/** Solta a ponta escolhida (Backspace). */
export function dropPick(w: Wires): Wires {
  return w.pick < 0 ? w : { ...w, pick: -1 };
}

/** Leva a ponta escolhida ao terminal j da direita. */
export function pickRight(
  w: Wires,
  j: number,
): { w: Wires; result: WireResult } {
  if (w.pick < 0 || j < 0 || j >= w.colors.length) return { w, result: "none" };
  if (w.order[w.pick] === j) {
    const linked = w.linked.slice();
    linked[w.pick] = true;
    return { w: { ...w, linked, pick: -1 }, result: "linked" };
  }
  return { w: { ...w, pick: -1, errors: w.errors + 1 }, result: "wrong" };
}

export function done(w: Wires): boolean {
  return w.linked.every(Boolean);
}

/** Fio com corrente: calmaria, aviso e choque, em segundos. */
export type Surge = { calm: number; warn: number; live: number };
/** `t`: segundos desde que o painel abriu. */
export function surgeAt(s: Surge | undefined, t: number) {
  if (!s) return "calm";
  const p = t % (s.calm + s.warn + s.live);
  return p < s.calm ? "calm" : p < s.calm + s.warn ? "warn" : "live";
}
