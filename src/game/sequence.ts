// Sequenciador: o painel mostra uma ordem de lâmpadas e o jogador repete.
// Guiado pelo relógio da cena. Lógica pura (sem Three.js nem DOM).

export const LAMPS = 4;
/** Cor de cada lâmpada (painel e caixa 3D). */
export const lampPalette = [0xff4646, 0x3fd2ff, 0xffc23a, 0x5dff8a];
/** Fração do passo em que a lâmpada fica acesa. */
const LIT = 0.7;

export interface Sequence {
  pattern: number[];
  /** Tamanho de cada rodada (a sequência cresce, sempre a mesma). */
  rounds: number[];
  round: number;
  /** Quantos passos da rodada o jogador já acertou. */
  input: number;
  phase: "show" | "input" | "done";
  /** Hora em que o primeiro passo da exibição acende. */
  at: number;
  /** Duração de cada passo da exibição. */
  slot: number;
  errors: number;
}

export type SequenceResult = "ok" | "round" | "done" | "wrong" | "none";

export function sequence(
  rounds: number[],
  slot: number,
  now: number,
  rand: () => number = Math.random,
): Sequence {
  const length = Math.max(1, ...rounds);
  const pattern: number[] = [];
  for (let i = 0; i < length; i++) {
    let lamp = Math.min(LAMPS - 1, Math.floor(rand() * LAMPS));
    // Nunca a mesma lâmpada três vezes seguidas.
    if (i >= 2 && pattern[i - 1] === lamp && pattern[i - 2] === lamp)
      lamp = (lamp + 1) % LAMPS;
    pattern.push(lamp);
  }
  return {
    pattern,
    rounds: rounds.slice(),
    round: 0,
    input: 0,
    phase: "show",
    at: now + 0.8,
    slot,
    errors: 0,
  };
}

const span = (s: Sequence) => s.rounds[s.round] ?? s.pattern.length;

/** Lâmpada acesa pela exibição agora, ou −1. */
export function seqLit(s: Sequence, now: number): number {
  if (s.phase !== "show" || now < s.at) return -1;
  const t = (now - s.at) / s.slot,
    k = Math.floor(t);
  if (k >= span(s) || t - k >= LIT) return -1;
  return s.pattern[k];
}

/** Termina a exibição quando o último passo passa. */
export function seqTick(s: Sequence, now: number): Sequence {
  if (s.phase === "show" && now >= s.at + span(s) * s.slot - 1e-9)
    return { ...s, phase: "input" };
  return s;
}

export function seqPress(
  s: Sequence,
  i: number,
  now: number,
): { s: Sequence; result: SequenceResult } {
  if (s.phase !== "input" || i < 0 || i >= LAMPS) return { s, result: "none" };
  if (s.pattern[s.input] !== i)
    return {
      s: { ...s, input: 0, phase: "show", at: now + 1, errors: s.errors + 1 },
      result: "wrong",
    };
  const input = s.input + 1;
  if (input < span(s)) return { s: { ...s, input }, result: "ok" };
  if (s.round + 1 >= s.rounds.length)
    return { s: { ...s, input, phase: "done" }, result: "done" };
  return {
    s: { ...s, round: s.round + 1, input: 0, phase: "show", at: now + 0.7 },
    result: "round",
  };
}

/** Reabrir o painel mostra a rodada atual de novo. */
export function seqReplay(s: Sequence, now: number): Sequence {
  if (s.phase === "done") return s;
  return { ...s, phase: "show", input: 0, at: now + 0.8 };
}
