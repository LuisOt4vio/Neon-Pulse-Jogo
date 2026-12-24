// Encenação dos Firewalls no menu. Cada um recua para o escuro, encara, avança,
// ataca o vidro e ruge, num laço sem emenda. Só números: quem mexe o corpo é a
// mesma animação da partida (Corruption.ts), em velocidade normal.

export type Prowl = {
  /** Metros na direção em que ele olha; negativo é para longe da câmera. */
  z: number;
  /** Quanto as pernas andam (0 a 1) e a distância já caminhada. */
  drive: number;
  travel: number;
  yaw: number;
  roll: number;
  /** Para onde a cabeça aponta, somado à animação. */
  look: { x: number; y: number };
  act: 1 | 2;
  /** Segundos desde o começo do bote; -1 fora dele. */
  attack: number;
  voice: number;
  /** Tremor da câmera, 0 a 1. */
  shake: number;
};

type Key = readonly [time: number, value: number];
const ease = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
/** Valor de uma trilha de quadros-chave; o último instante emenda no primeiro. */
function track(keys: readonly Key[], t: number) {
  for (let i = 1; i < keys.length; i++) {
    const [at, value] = keys[i];
    if (t > at) continue;
    const [from, before] = keys[i - 1];
    return before + (value - before) * ease((t - from) / (at - from));
  }
  return keys[keys.length - 1][1];
}
const bump = (t: number, from: number, to: number) =>
  t <= from || t >= to
    ? 0
    : Math.sin((Math.PI * (t - from)) / (to - from)) ** 2;

type Part = {
  period: number;
  walk: readonly Key[];
  yaw: readonly Key[];
  lookX: readonly Key[];
  lookY: readonly Key[];
  voice: readonly Key[];
  attacks: readonly number[];
  hunt: readonly [number, number];
};
/** Duração do bote: preparação, golpe e repique cabem aqui. */
export const STRIKE = 1.25;

// O roteiro comum em segundos; cada Firewall muda ritmo, força e trejeitos.
function part(
  pace: number,
  back: number,
  push: number,
  roar: number,
  twice = false,
): Part {
  const s = (n: number) => n * pace;
  const hit = s(9.6);
  const second = hit + STRIKE + 0.12;
  const over = twice ? second + STRIKE : hit + STRIKE;
  return {
    period: over + s(8.4),
    walk: [
      [0, 0],
      [s(3.6), 0],
      [s(6.2), -back],
      [s(7.9), -back],
      [hit + 0.15, push * 0.55],
      [hit + 0.55, push],
      [over + s(1.6), push * 0.8],
      [over + s(3.6), 0],
      [over + s(8.4), 0],
    ],
    yaw: [
      [0, 0],
      [s(1.4), 0.1],
      [s(3.4), 0.05],
      [s(6), -0.2],
      [s(7.6), -0.12],
      [hit, 0.06],
      [over + s(2), 0.04],
      [over + s(5), -0.14],
      [over + s(8.4), 0],
    ],
    lookX: [
      [0, 0],
      [s(0.7), 0.42],
      [s(2.1), 0.42],
      [s(2.6), -0.3],
      [s(3.6), -0.3],
      [s(4.6), 0.1],
      [s(6.6), 0.16],
      [hit, 0],
      [over + s(2), 0],
      [over + s(3), 0.34],
      [over + s(4.6), 0.34],
      [over + s(5.1), -0.36],
      [over + s(6.8), -0.36],
      [over + s(8.4), 0],
    ],
    lookY: [
      [0, 0],
      [s(1.2), 0.1],
      [s(3), -0.05],
      [s(6.4), 0.2],
      [s(8), 0.16],
      [hit, -0.08],
      [over, -0.1],
      [over + s(2), -0.16],
      [over + s(3.4), 0.05],
      [over + s(8.4), 0],
    ],
    voice: [
      [0, 0],
      [s(6.3), 0],
      [s(7), 0.24],
      [s(8.2), 0.2],
      [hit, 0.62],
      [hit + 0.4, 0.5],
      [over - 0.3, 0.72],
      [over + 0.1, roar],
      [over + s(1.5), roar * 0.92],
      [over + s(2.4), 0],
      [over + s(8.4), 0],
    ],
    attacks: twice ? [hit, second] : [hit],
    hunt: [s(7.2), over + s(2.2)],
  };
}
const parts: Part[] = [
  part(1.18, 0.9, 0.24, 1), // Sentinel: pesado, sem pressa
  part(0.86, 1, 0.22, 0.92, true), // Interceptor: dentada dupla
  part(1.12, 0.8, 0.18, 0.85), // Warden
  part(0.94, 0.85, 0.24, 0.9), // Mímico
  part(1.05, 0.7, 0.16, 0.7), // Vigia
  part(0.9, 0.95, 0.18, 0.9, true), // Ceifador: as duas foices
  part(1.3, 0.75, 0.2, 1), // Arconte: o mais lento
];
export const prowlPeriod = (k: number) => parts[k].period;

/** Quanto falta para o próximo primeiro bote, e em que volta ele cai. */
export function nextStrike(k: number, time: number) {
  const { period, attacks } = parts[k];
  const lap = Math.ceil((time - attacks[0]) / period);
  return { lap, wait: lap * period + attacks[0] - time };
}

/** `cycle`: metros de um passo completo dele (a mesma medida da partida). */
export function prowl(k: number, time: number, cycle: number): Prowl {
  const p = parts[k];
  const wrap = (n: number) => ((n % p.period) + p.period) % p.period;
  const t = wrap(time);
  const z = track(p.walk, t);
  const speed =
    (track(p.walk, wrap(t + 0.03)) - track(p.walk, wrap(t - 0.03))) / 0.06;
  const start = p.attacks.find((at) => t >= at && t < at + STRIKE);
  const end = p.attacks[p.attacks.length - 1] + STRIKE;
  let lookX = track(p.lookX, t),
    lookY = track(p.lookY, t),
    roll = 0;
  if (k === 1) {
    // Fareja o ar em rajadas e, depois da dentada, se sacode feito cão molhado.
    lookY += 0.045 * Math.sin(t * 21) * bump(t, 0.5, 3.2);
    const wet = bump(t, end + 2.1, end + 3.4);
    lookX += 0.3 * Math.sin(t * 27) * wet;
    roll += 0.045 * Math.sin(t * 27 + 0.9) * wet;
  } else if (k === 3) {
    // O Mímico trava e pula, como uma gravação riscada.
    const jam = bump(t, 1.2, 3) + bump(t, end + 3, end + 5);
    lookX += 0.09 * Math.sin(t * 33) * Math.sin(t * 7.3) * jam;
    roll += 0.02 * Math.sin(t * 41) * jam;
  }
  // Rugindo, o corpo inteiro treme.
  const voice = track(p.voice, t);
  const force = Math.max(0, voice - 0.55) / 0.45;
  roll += 0.012 * Math.sin(t * 38) * force;
  let shake = 0.5 * force;
  for (const at of p.attacks)
    shake = Math.max(shake, bump(t, at + 0.3, at + 1));
  return {
    z,
    drive: Math.min(1, Math.abs(speed) / 0.5),
    // Sempre positivo: andar de costas é só a distância diminuindo.
    travel: 40 * cycle + z,
    yaw: track(p.yaw, t),
    roll,
    look: { x: lookX, y: lookY },
    act: t > p.hunt[0] && t < p.hunt[1] ? 2 : 1,
    attack: start === undefined ? -1 : t - start,
    voice,
    shake,
  };
}
