// Ritmo e enquadramento dos sustos. Sem DOM: o GameScene usa estes cálculos e
// os testes conseguem simular o diretor com um gerador determinístico.
export const SCARE_FACES = 4;
// Folga mínima entre dois eventos de terror (clarão ou aparição).
export const MIN_HORROR_GAP = 16;
// Antes do clarão, um breve prenúncio (luz oscilando + som) para virar tensão.
export const SCARE_PRELUDE = 0.65;
// O clarão só cai com o jogador livre de uma caçada; a aparição só em exploração calma.
export const SCARE_PRESSURE = 0.5;
export const APPARITION_PRESSURE = 0.3;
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
export function scareAllowed(pressure: number, detected: boolean) {
  return !detected && pressure < SCARE_PRESSURE;
}
export function apparitionAllowed(pressure: number, detected: boolean) {
  return !detected && pressure < APPARITION_PRESSURE;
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
