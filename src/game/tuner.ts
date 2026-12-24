// Sintonia da memória: dois botões (FREQ e FASE) levam a onda do jogador até
// a onda do sinal, que deriva sozinha. Segurar sintonizado salva a memória;
// deixar cair no chiado faz barulho. Muta o estado a cada quadro (nada alocado
// no laço do jogo). Lógica pura (sem Three.js nem DOM).

export interface Tuner {
  /** Botões do jogador (FREQ, FASE), em [0, 1]. */
  a: number;
  b: number;
  /** Alvo, que deriva. */
  ta: number;
  tb: number;
  seed: number;
  /** Velocidade da deriva do alvo, por segundo. */
  drift: number;
  /** Segundos acumulados sintonizado. */
  lock: number;
  /** Segundos seguidos sem sinal. */
  quiet: number;
  /** Hora a partir da qual outro chiado pode acontecer. */
  cooldown: number;
  done: boolean;
}

export type TuneEvent = "static" | "locked" | "none";

export const LOCK_AT = 0.88,
  LOCK_TIME = 2,
  TURN = 0.3,
  WHEEL = 0.015;
const STATIC_BELOW = 0.15,
  STATIC_AFTER = 1.5,
  STATIC_WAIT = 4,
  LOW = 0.08,
  HIGH = 0.92;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function tuner(floor: number, rand: () => number = Math.random): Tuner {
  const seed = rand() * Math.PI * 2,
    drift = 0.015 + 0.006 * floor;
  for (let tries = 0; tries < 60; tries++) {
    const a = 0.15 + rand() * 0.7,
      b = 0.15 + rand() * 0.7,
      angle = rand() * Math.PI * 2,
      d = 0.28 + rand() * 0.08,
      ta = a + Math.cos(angle) * d,
      tb = b + Math.sin(angle) * d;
    if (ta >= 0.1 && ta <= 0.9 && tb >= 0.1 && tb <= 0.9)
      return {
        a,
        b,
        ta,
        tb,
        seed,
        drift,
        lock: 0,
        quiet: 0,
        cooldown: 0,
        done: false,
      };
  }
  return {
    a: 0.3,
    b: 0.3,
    ta: 0.3 + 0.32 * Math.SQRT1_2,
    tb: 0.3 + 0.32 * Math.SQRT1_2,
    seed,
    drift,
    lock: 0,
    quiet: 0,
    cooldown: 0,
    done: false,
  };
}

export function match(t: Tuner): number {
  return clamp(1 - Math.hypot(t.ta - t.a, t.tb - t.b) / 0.5);
}

function reflect(v: number) {
  if (v < LOW) return LOW * 2 - v;
  if (v > HIGH) return HIGH * 2 - v;
  return v;
}

export function tune(
  t: Tuner,
  dt: number,
  now: number,
  da: -1 | 0 | 1,
  db: -1 | 0 | 1,
): TuneEvent {
  if (t.done) return "none";
  t.a = clamp(t.a + da * TURN * dt);
  t.b = clamp(t.b + db * TURN * dt);
  if (t.drift > 0) {
    const angle = t.seed + now * 0.37 + 2 * Math.sin(now * 0.23);
    t.ta = reflect(t.ta + Math.cos(angle) * t.drift * dt);
    t.tb = reflect(t.tb + Math.sin(angle) * t.drift * dt);
  }
  const m = match(t);
  if (m >= LOCK_AT) {
    t.lock += dt;
    if (t.lock >= LOCK_TIME - 1e-9) {
      t.lock = LOCK_TIME;
      t.done = true;
      return "locked";
    }
  } else t.lock = Math.max(0, t.lock - 1.5 * dt);
  t.quiet = m < STATIC_BELOW ? t.quiet + dt : 0;
  if (t.quiet >= STATIC_AFTER - 1e-9 && now >= t.cooldown) {
    t.quiet = 0;
    t.cooldown = now + STATIC_WAIT;
    return "static";
  }
  return "none";
}

/** Roda do mouse: passos de WHEEL. */
export function nudge(t: Tuner, control: "a" | "b", steps: number) {
  if (t.done) return;
  t[control] = clamp(t[control] + steps * WHEEL);
}

/** Quanto do texto da memória aparece (0..1). */
export function reveal(t: Tuner): number {
  if (t.done) return 1;
  return Math.max(clamp((match(t) - 0.35) / 0.5), t.lock / LOCK_TIME);
}

function hash(n: number) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const GLYPHS = "▒░▓█#%&@$/<>";
const KEEP = /[\s.,…!?—\-:;"'()]/;

/**
 * Texto da memória com letras trocadas por ruído. Cada letra tem um limiar
 * fixo: subir `k` só revela letras novas. `tick` só troca o desenho do ruído.
 */
export function garble(text: string, k: number, tick = 0): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (KEEP.test(c) || hash(i) < k) out += c;
    else out += GLYPHS[Math.floor(hash(i * 31 + tick * 7 + 1) * GLYPHS.length)];
  }
  return out;
}
