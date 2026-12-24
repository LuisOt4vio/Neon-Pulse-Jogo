// Disjuntores: uma fileira de chaves em que cada toque inverte a chave e as
// vizinhas. Lógica pura (sem Three.js nem DOM).

export interface Breakers {
  /** true = verde (armado). */
  on: boolean[];
  /** Estado sorteado, para onde a sobrecarga devolve. */
  start: boolean[];
  presses: number;
  limit: number;
  errors: number;
}

export type BreakerResult = "flip" | "overload" | "none";

/** Chaves que um toque em i inverte. */
export function affected(n: number, i: number): number[] {
  const out: number[] = [];
  for (let j = i - 1; j <= i + 1; j++) if (j >= 0 && j < n) out.push(j);
  return out;
}

function toggle(on: boolean[], i: number) {
  for (const j of affected(on.length, i)) on[j] = !on[j];
}

/**
 * Parte de tudo verde e aplica k = n − 2 toques distintos: sempre há solução
 * com até k toques. O jogador tem k + 3 manobras.
 */
export function breakers(
  count: number,
  rand: () => number = Math.random,
): Breakers {
  const n = Math.max(3, Math.min(8, Math.floor(count)));
  const k = n - 2;
  for (;;) {
    const on = Array<boolean>(n).fill(true);
    const pool = Array.from({ length: n }, (_, i) => i);
    for (let p = 0; p < k; p++) {
      const j = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
      toggle(on, pool.splice(j, 1)[0]);
    }
    // Toques que se anulam podem deixar tudo verde: sorteia de novo.
    if (!on.every(Boolean))
      return { on, start: on.slice(), presses: 0, limit: k + 3, errors: 0 };
  }
}

export function breakersDone(b: Breakers): boolean {
  return b.on.every(Boolean);
}

/** Uma manobra. Passar do limite sem resolver volta tudo ao sorteio. */
export function flip(
  b: Breakers,
  i: number,
): { b: Breakers; result: BreakerResult } {
  if (i < 0 || i >= b.on.length) return { b, result: "none" };
  const on = b.on.slice();
  toggle(on, i);
  const presses = b.presses + 1;
  if (!on.every(Boolean) && presses >= b.limit)
    return {
      b: { ...b, on: b.start.slice(), presses: 0, errors: b.errors + 1 },
      result: "overload",
    };
  return { b: { ...b, on, presses }, result: "flip" };
}
