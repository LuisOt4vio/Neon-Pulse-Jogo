// Ritmo e enquadramento dos sustos. Sem DOM: o GameScene usa estes cálculos e
// os testes conseguem simular o diretor com um gerador determinístico.
export const SCARE_FACES = 4;
// Folga mínima entre dois eventos de terror (clarão ou aparição).
export const MIN_HORROR_GAP = 16;
// Antes do clarão, um breve prenúncio (luz oscilando + som) para virar tensão.
export const SCARE_PRELUDE = 0.65;
// O clarão só cai com o jogador livre de uma caçada; a aparição só em exploração calma.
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
export const APPARITION_KINDS = ["child", "shadow"] as const;
export type ApparitionKind = (typeof APPARITION_KINDS)[number];

// Nove pontos bem separados da tela (deslocamento em relação ao centro).
// O mesmo nunca é sorteado duas vezes seguidas, então o susto não se repete.
export const SCARE_SLOTS = [
  [-21, -16],
  [0, -21],
  [21, -15],
  [-25, 3],
  [0, 1],
  [25, 5],
  [-19, 19],
  [0, 22],
  [20, 18],
] as const;

export type ScareDrop = {
  slot: number;
  kind: number;
  /** Deslocamento horizontal do centro, em vw. */
  x: number;
  /** Deslocamento vertical do centro, em vh. */
  y: number;
  /** Tamanho em múltiplos de vmin (0,9–1,34). */
  size: number;
  /** Rotação em graus. */
  rotate: number;
  flip: boolean;
  /** Duração do clarão, em segundos. */
  duration: number;
};
export type ScareView = ScareDrop & { id: number };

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

// Portões de tensão: o clarão não entrega a fuga e a aparição não se mistura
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
// O clarão não cai num momento aleatório: espera uma deixa. Olhar para trás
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

export function scareFlash(
  previous: { slot: number; kind: number } | null,
  rng: () => number = Math.random,
): ScareDrop {
  const total = SCARE_SLOTS.length;
  let slot = Math.floor(unit(rng) * (previous ? total - 1 : total));
  if (previous && slot >= previous.slot) slot++;
  if (slot >= total) slot = 0;
  const [bx, by] = SCARE_SLOTS[slot];
  let kind = Math.floor(unit(rng) * SCARE_FACES);
  if (previous && kind === previous.kind)
    kind =
      (kind + 1 + Math.floor(unit(rng) * (SCARE_FACES - 1))) % SCARE_FACES;
  return {
    slot,
    kind,
    x: bx + (unit(rng) - 0.5) * 9,
    y: by + (unit(rng) - 0.5) * 8,
    // Rosto grande, quase colado na tela, para o golpe visual do susto.
    size: range(rng, 0.9, 1.34),
    rotate: Math.round((unit(rng) - 0.5) * 24),
    flip: unit(rng) < 0.5,
    // Corte seco: some antes de atrapalhar a fuga.
    duration: range(rng, 0.28, 0.44),
  };
}

// Crianças aparecem mais nos primeiros setores; vultos altos ganham espaço
// conforme o prédio fica mais corrompido.
export function apparitionKind(
  floor: number,
  rng: () => number = Math.random,
): ApparitionKind {
  const childOdds = 0.68 - clamp(floor, 0, 6) * 0.05;
  return unit(rng) < childOdds ? "child" : "shadow";
}

// Metade das vezes a aparição só observa do fundo do corredor; nas outras,
// atravessa. Observar assusta mais e por isso vem um pouco mais vezes.
export type ApparitionMode = "watcher" | "crosser";
export function apparitionMode(rng: () => number = Math.random): ApparitionMode {
  return unit(rng) < 0.58 ? "watcher" : "crosser";
}

export type Crossing = {
  side: -1 | 1;
  amplitude: number;
  speed: number;
  duration: number;
};
// Atravessa o corredor de um lado ao outro, na frente do jogador.
export function apparitionCrossing(
  kind: ApparitionKind,
  rng: () => number = Math.random,
): Crossing {
  const side = unit(rng) < 0.5 ? -1 : 1;
  const speed =
    kind === "child" ? range(rng, 3.2, 4.5) : range(rng, 2.2, 3.1);
  const amplitude = range(rng, 2.35, 2.8);
  return {
    side,
    amplitude,
    speed,
    duration: clamp((2 * amplitude) / speed, 0.8, 1.75),
  };
}
