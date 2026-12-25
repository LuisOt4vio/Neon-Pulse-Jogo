// Fusíveis: cada linha pede uma carga exata, somada em dois encaixes. Passar da
// carga queima o fusível na mão. Lógica pura (sem Three.js nem DOM).

export interface FuseLine {
  /** Carga pedida, em ampères. */
  need: number;
  /** Fusível em cada encaixe, ou -1. */
  slots: number[];
}
export interface Fuses {
  /** Corrente de cada fusível da caixa. */
  amps: number[];
  lines: FuseLine[];
  /** Fusível na mão, ou -1. */
  held: number;
  errors: number;
}
export type SeatResult = "seated" | "full" | "blown" | "none";

const VALUES = [5, 10, 15, 20, 25, 30, 40];

export function fuses(
  rows: number,
  spare: number,
  rand: () => number = Math.random,
): Fuses {
  const pick = () =>
    VALUES[Math.min(VALUES.length - 1, Math.floor(rand() * VALUES.length))];
  const amps: number[] = [],
    lines: FuseLine[] = [];
  for (let i = 0; i < rows; i++) {
    let a = pick(),
      b = pick();
    // Cargas diferentes: cada linha é uma conta nova.
    for (let k = 0; k < 40 && lines.some((l) => l.need === a + b); k++) {
      a = pick();
      b = pick();
    }
    amps.push(a, b);
    lines.push({ need: a + b, slots: [-1, -1] });
  }
  for (let i = 0; i < spare; i++) amps.push(pick());
  for (let i = amps.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [amps[i], amps[j]] = [amps[j], amps[i]];
  }
  return { amps, lines, held: -1, errors: 0 };
}

export function total(f: Fuses, line: number) {
  return f.lines[line].slots.reduce((s, i) => s + (i < 0 ? 0 : f.amps[i]), 0);
}

/** Pega um fusível, da caixa ou do encaixe. */
export function take(f: Fuses, i: number) {
  if (i < 0 || i >= f.amps.length || f.held === i) return false;
  for (const l of f.lines)
    l.slots.forEach((s, k) => {
      if (s === i) l.slots[k] = -1;
    });
  f.held = i;
  return true;
}

/** Encaixa o fusível da mão; sem `slot`, no primeiro lugar vago. */
export function seat(f: Fuses, line: number, slot = -1): SeatResult {
  const l = f.lines[line];
  if (f.held < 0 || !l) return "none";
  const free = l.slots[slot] === -1 ? slot : l.slots.indexOf(-1);
  if (free < 0) return "full";
  const i = f.held;
  f.held = -1;
  if (total(f, line) + f.amps[i] > l.need) {
    f.errors++;
    return "blown";
  }
  l.slots[free] = i;
  return "seated";
}

export function fusesDone(f: Fuses) {
  return f.lines.every((l, i) => total(f, i) === l.need);
}
