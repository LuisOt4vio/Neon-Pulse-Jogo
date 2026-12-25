// Ritmo dos sustos. Sem DOM: o GameScene usa estes cálculos e
// os testes conseguem simular o diretor com um gerador determinístico.
// Folga mínima entre dois eventos de terror (bote ou aparição).
export const MIN_HORROR_GAP = 16;
// Antes do bote, um breve prenúncio (luz oscilando + som) para virar tensão.
export const SCARE_PRELUDE = 0.65;
// O bote só cai com o jogador livre de uma caçada; a aparição só em exploração calma.
export const SCARE_PRESSURE = 0.22;
export const APPARITION_PRESSURE = 0.16;
// Depois de uma perseguição o jogador ganha um respiro antes de qualquer susto.
export const CHASE_COOLDOWN = 10;
// Virar para trás mais que isso (rad), comparado ao rumo recente, conta como "olhar para trás".
export const LOOK_BACK = 1.45;
// Janela, em segundos, depois de coletar um cartão em que o susto pode cair.
export const COLLECT_WINDOW = 0.5;
// Armado há tanto tempo e parado por um instante: o susto acontece.
export const ARMED_IDLE = 25;
export const STILL_BEFORE_SCARE = 1.2;

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
function unit(rng: () => number) {
  const v = rng();
  return Number.isFinite(v) ? Math.min(0.999999, Math.max(0, v)) : 0;
}
function range(rng: () => number, min: number, max: number) {
  return min + (max - min) * unit(rng);
}

// Clarões são raros: o primeiro depois de 38–60 s de jogo e os seguintes
// separados por mais de um minuto. Andares altos encurtam um pouco a espera.
export function nextScareDelay(
  floor: number,
  first: boolean,
  rng: () => number = Math.random,
) {
  const level = clamp(floor, 0, 6);
  if (first) return range(rng, 38, 60 - level * 2);
  return range(rng, 52, 52 + 34 - level * 4.5);
}

// Aparições são o evento mais comum, mas também ficam bem espaçadas.
export function nextApparitionDelay(
  floor: number,
  first: boolean,
  rng: () => number = Math.random,
) {
  const level = clamp(floor, 0, 6);
  if (first) return range(rng, 16, 28);
  return range(rng, 28, 28 + 19 - level * 2.4);
}

// Portões de tensão: o bote não entrega a fuga e a aparição não se mistura
// com uma caçada. O GameScene adia o evento e tenta de novo no quadro seguinte.
export type Calm = {
  /** Correndo neste quadro. */
  sprinting?: boolean;
  /** Segundos desde o fim da última perseguição (Infinity = nenhuma). */
  sinceChase?: number;
};
function rested(calm: Calm) {
  return !calm.sprinting && !((calm.sinceChase ?? Infinity) < CHASE_COOLDOWN);
}
export function scareAllowed(
  pressure: number,
  detected: boolean,
  calm: Calm = {},
) {
  return !detected && pressure < SCARE_PRESSURE && rested(calm);
}
export function apparitionAllowed(
  pressure: number,
  detected: boolean,
  calm: Calm = {},
) {
  return !detected && pressure < APPARITION_PRESSURE && rested(calm);
}

export type ScareContext = Calm & {
  pressure: number;
  detected: boolean;
  /** Segundos desde que o susto foi armado (negativo = ainda não armado). */
  armedFor: number;
  /** Quanto o jogador girou em relação ao rumo recente (rad, com sinal). */
  turn: number;
  /** Segundos desde o último cartão coletado. */
  sinceCollect: number;
  /** Segundos parado. */
  still: number;
};
// O bote não cai num momento aleatório: espera uma deixa. Olhar para trás
// dispara na hora (algo estava ali); pegar um cartão ou parar quieto depois de
// muito tempo armado puxa o prenúncio. Correndo ou fugindo, nunca.
export function scareMoment(c: ScareContext): "now" | "prelude" | null {
  if (!(c.armedFor >= 0)) return null;
  if (!scareAllowed(c.pressure, c.detected, c)) return null;
  if (Math.abs(c.turn) > LOOK_BACK) return "now";
  if (c.sinceCollect < COLLECT_WINDOW) return "prelude";
  if (c.armedFor > ARMED_IDLE && c.still > STILL_BEFORE_SCARE) return "prelude";
  return null;
}
