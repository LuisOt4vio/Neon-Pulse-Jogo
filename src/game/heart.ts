// Coração no pote: o painel só funciona enquanto ele bate. O choque precisa
// cair junto com cada batida. Lógica pura, guiada pelo relógio da cena.

export interface HeartSpec {
  /** Batidas para o painel ligar. */
  need: number;
  /** Segundos entre batidas no começo. */
  gap: number;
  /** Folga, para mais e para menos. */
  window: number;
  /** 0 regular, 1 descompassado. */
  wild: number;
}
export interface Heart extends HeartSpec {
  /** Horas das próximas batidas. */
  beats: number[];
  lit: number;
  errors: number;
  /** Última resposta, para o painel reagir. */
  last: "" | "beat" | "wrong" | "skip";
  lastAt: number;
  rand: () => number;
}
export type HeartEvent = "beat" | "wrong" | "skip" | "none";

const AHEAD = 5;

export function heart(
  spec: HeartSpec,
  now: number,
  rand: () => number = Math.random,
): Heart {
  const h: Heart = {
    ...spec,
    beats: [],
    lit: 0,
    errors: 0,
    last: "",
    lastAt: -9,
    rand,
  };
  heartStart(h, now);
  return h;
}
/** Abrir o painel recomeça o compasso, com um respiro antes. */
export function heartStart(h: Heart, now: number) {
  h.beats = [now + 1.7];
  h.last = "";
  fill(h);
}
function fill(h: Heart) {
  while (h.beats.length < AHEAD) {
    const r = h.rand(),
      odd = !h.wild || r < 0.5 ? 1 : r < 0.75 ? 0.68 : 1.3;
    h.beats.push(
      h.beats[h.beats.length - 1] + h.gap * (1 - 0.3 * (h.lit / h.need)) * odd,
    );
  }
}
const mark = (h: Heart, last: Heart["last"], now: number) => {
  h.last = last;
  h.lastAt = now;
};
export const heartDone = (h: Heart) => h.lit >= h.need;

export function heartPress(h: Heart, now: number): HeartEvent {
  if (heartDone(h)) return "none";
  if (Math.abs(now - h.beats[0]) > h.window) {
    h.lit = Math.max(0, h.lit - 1);
    h.errors++;
    mark(h, "wrong", now);
    return "wrong";
  }
  h.lit++;
  h.beats.shift();
  fill(h);
  mark(h, "beat", now);
  return "beat";
}
export function heartTick(h: Heart, now: number): HeartEvent {
  if (heartDone(h) || now <= h.beats[0] + h.window) return "none";
  h.beats.shift();
  fill(h);
  h.lit = Math.max(0, h.lit - 1);
  mark(h, "skip", now);
  return "skip";
}
