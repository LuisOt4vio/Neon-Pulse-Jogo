// Válvula de pressão: segurar sobe a pressão (cada vez mais rápido), soltar
// dentro da faixa verde trava o manômetro. Muta o estado a cada quadro para não
// alocar nada no laço do jogo. Lógica pura (sem Three.js nem DOM).

export interface Valve {
  /** Centro da faixa verde de cada manômetro. */
  bands: number[];
  /** Meia largura da faixa. */
  half: number;
  /** Manômetro atual (== bands.length quando terminou). */
  gauge: number;
  p: number;
  held: boolean;
  errors: number;
}

export type ValveEvent = "lock" | "burst" | "vent" | "none";

const RISE = 0.14,
  ACCEL = 0.7,
  LEAK = 0.1;

export function valve(
  count: number,
  half: number,
  rand: () => number = Math.random,
): Valve {
  const bands = Array.from(
    { length: Math.max(1, Math.floor(count)) },
    () => 0.42 + rand() * 0.36,
  );
  return { bands, half, gauge: 0, p: 0, held: false, errors: 0 };
}

export function valveDone(v: Valve): boolean {
  return v.gauge >= v.bands.length;
}

export function valveTick(v: Valve, dt: number, hold: boolean): ValveEvent {
  if (valveDone(v)) {
    v.held = false;
    return "none";
  }
  const center = v.bands[v.gauge];
  if (hold) {
    v.held = true;
    v.p += (RISE + ACCEL * v.p) * dt;
    if (v.p >= 1) {
      v.p = 0;
      v.errors++;
      return "burst";
    }
    return "none";
  }
  if (v.held) {
    v.held = false;
    if (Math.abs(v.p - center) <= v.half) {
      v.gauge++;
      v.p = 0;
      return "lock";
    }
    if (v.p > center + v.half) {
      v.p = 0;
      v.errors++;
      return "vent";
    }
  }
  v.p = Math.max(0, v.p - LEAK * dt);
  return "none";
}
