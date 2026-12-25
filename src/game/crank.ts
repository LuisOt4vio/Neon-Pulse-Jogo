// Gerador de manivela: girar na velocidade certa enche a bateria; devagar ela
// vaza, rápido demais o gerador dá um coice. Muta o estado a cada quadro.
// Lógica pura (sem Three.js nem DOM).

export interface CrankSpec {
  /** Faixa boa, em voltas por segundo. */
  lo: number;
  hi: number;
  /** Segundos na faixa para encher. */
  need: number;
  /** Quanto a faixa sobe quando a bateria passa da metade. */
  shift: number;
}
export interface Crank extends CrankSpec {
  angle: number;
  speed: number;
  charge: number;
  /** 0–1: chegando em 1, o coice. */
  heat: number;
  shifted: boolean;
  errors: number;
}
export type CrankEvent = "backfire" | "charged" | "none";

const TURN = Math.PI * 2;

export function crank(spec: CrankSpec): Crank {
  return {
    ...spec,
    angle: 0,
    speed: 0,
    charge: 0,
    heat: 0,
    shifted: false,
    errors: 0,
  };
}
export const crankDone = (c: Crank) => c.charge >= 1;

/** `turn`: radianos girados com a mão neste quadro; `hold`: barra de espaço. */
export function crankTick(
  c: Crank,
  dt: number,
  turn: number,
  hold: boolean,
  grabbed: boolean,
): CrankEvent {
  if (crankDone(c) || dt <= 0) return "none";
  if (grabbed) {
    c.angle += turn;
    const rate = Math.abs(turn) / TURN / dt;
    c.speed += (Math.min(6, rate) - c.speed) * (1 - Math.exp(-dt * 7));
  } else {
    // Volante pesado: acelera na barra e perde força sozinho.
    if (hold) c.speed = Math.min(4, c.speed + 1.15 * dt);
    else c.speed *= Math.exp(-0.9 * dt);
    c.angle += c.speed * TURN * dt;
  }
  if (!c.shifted && c.charge >= 0.5) {
    c.shifted = true;
    c.lo += c.shift;
    c.hi += c.shift;
  }
  if (c.speed > c.hi) c.heat += dt * 1.25;
  else {
    c.heat = Math.max(0, c.heat - dt * 0.8);
    c.charge =
      c.speed >= c.lo
        ? c.charge + dt / c.need
        : Math.max(0, c.charge - 0.09 * dt);
  }
  if (c.heat >= 1) {
    c.heat = c.speed = 0;
    c.charge = Math.max(0, c.charge - 0.3);
    c.errors++;
    return "backfire";
  }
  if (c.charge < 1) return "none";
  c.charge = 1;
  return "charged";
}
