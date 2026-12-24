// Fôlego: corrida contínua, pausa curta ao soltar o Shift e recuperação mais
// rápida parado do que andando. O cansaço só libera a corrida com uma reserva
// mínima, para segurar o Shift não virar uma sequência de arrancadas picadas.
export const SPRINT_DRAIN = 16;
export const SPRINT_DELAY = 0.55;
export const RECOVER_WALK = 15;
export const RECOVER_IDLE = 26;
export const READY_AT = 32;
export const MIN_TO_SPRINT = 6;

export type Stamina = { energy: number; tired: boolean; recoverAt: number };

// `continuing` libera o arranque que já estava em curso: a reserva mínima vale
// para começar a correr, não para interromper a corrida faltando 1% de fôlego.
export function canSprint(energy: number, tired: boolean, continuing = false) {
  return !tired && energy > (continuing ? 0 : MIN_TO_SPRINT);
}

export function stepStamina(
  state: Stamina,
  sprinting: boolean,
  moving: boolean,
  time: number,
  dt: number,
): Stamina {
  let { energy, tired, recoverAt } = state;
  if (energy <= 0) tired = true;
  // Mesmo que o chamador peça corrida, o cansaço e o fôlego zerado mandam.
  const running = sprinting && !tired && energy > 0;
  if (running) {
    energy = Math.max(0, energy - SPRINT_DRAIN * dt);
    recoverAt = time + SPRINT_DELAY;
    if (energy <= 0) tired = true;
  } else if (time >= recoverAt) {
    const rate = moving ? RECOVER_WALK : RECOVER_IDLE;
    energy = Math.min(100, energy + rate * dt);
    if (tired && energy >= READY_AT) tired = false;
  }
  return { energy, tired, recoverAt };
}
