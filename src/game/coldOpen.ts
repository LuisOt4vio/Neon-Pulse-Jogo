// Roteiro de câmera da abertura: os últimos segundos da Sessão 06 e o despertar
// da 07, no próprio mapa da campanha. Lógica pura (sem Three.js nem DOM).
import { at, cell, cells, isSealed, open, start, N } from "./maze.ts";

export interface Track {
  /** Primeira célula da reta, passo entre células e comprimento em metros. */
  from: number;
  step: number;
  length: number;
}

export interface FilmPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Força da lanterna, 0–1. */
  torch: number;
  /** Fonte de luz fora da mão: caída no chão ou no teto da cela. */
  lamp?: { x: number; y: number; z: number; yaw: number; pitch: number };
  /** Tela preta, 0–1, e pálpebras fechadas, 0–1. */
  black: number;
  lids: number;
  /** Porta da cela: 1 fechada, 0 aberta. */
  door: number;
  /** Distância do Sentinel, em metros (Infinity: fora de cena). */
  foe: number;
  /** Fase do golpe (0–1) ou -1. */
  strike: number;
  dread: number;
  running: boolean;
}

export const EYE = 1.66;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Transição suave de 0 a 1 entre os instantes a e b. */
const ease = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** A reta mais longa do andar, longe da cela, terminando numa parede. */
export function chaseTrack(): Track {
  let best: Track = { from: start, step: -N, length: 0 };
  for (const from of cells)
    for (const step of [1, -1, N, -N]) {
      if (open(from - step) && !isSealed(from, -step)) continue;
      let to = from,
        n = 0;
      while (open(to + step) && !isSealed(to, step)) {
        to += step;
        n++;
        if (to === start) n = -99;
      }
      if (from !== start && n * cell > best.length)
        best = { from, step, length: n * cell };
    }
  return best;
}

export function onTrack(track: Track, s: number) {
  const p = at(track.from),
    x = Math.abs(track.step) === 1 ? Math.sign(track.step) : 0,
    z = x ? 0 : Math.sign(track.step);
  return { x: p.x + x * s, z: p.z + z * s, dx: x, dz: z };
}

/** Pose da câmera no instante `t` da tomada `shot`. */
export function filmPose(
  track: Track,
  shot: number,
  t: number,
  calm = false,
): FilmPose {
  const end = track.length,
    pose: FilmPose = {
      x: 0,
      y: EYE,
      z: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      torch: 1,
      black: 0,
      lids: 0,
      door: 1,
      foe: Infinity,
      strike: -1,
      dread: 0,
      running: false,
    };
  const live = calm ? 0 : 1;

  if (shot <= 2) {
    // Corrida: olha para trás uma vez e vê quem vem.
    const from = Math.min(end * 0.55, Math.max(7.6, end - 31)),
      s = shot === 0 ? mix(from, end - 0.3, clamp(t / 6)) : end - 0.3,
      p = onTrack(track, s),
      ahead = Math.atan2(-p.dx, -p.dz);
    pose.x = p.x;
    pose.z = p.z;
    pose.yaw = ahead;
    if (shot === 0) {
      const back = ease(t, 1.7, 2.35) - ease(t, 3.35, 3.95),
        stride = t * 9.4;
      pose.running = true;
      pose.yaw += back * 2.94;
      pose.y += live * 0.055 * Math.sin(stride * 2);
      pose.pitch = -0.05 + live * 0.022 * Math.cos(stride * 2);
      pose.roll = live * (0.024 * Math.sin(stride) + back * 0.07);
      pose.foe = Math.min(s - 0.4, 7.1 - 0.35 * t);
      pose.dread = 0.55;
      pose.black = 1 - ease(t, 0, 0.35);
      const x = live * 0.09 * Math.sin(stride);
      pose.x += p.dz * x;
      pose.z += p.dx * x;
    } else if (shot === 1) {
      // Fim do corredor: bate na parede, vira, a lanterna morre.
      pose.yaw += Math.PI * ease(t, 0.55, 1.35);
      pose.pitch = -0.04 + 0.17 * ease(t, 4.7, 4.9);
      pose.y -= 0.2 * ease(t, 1.6, 3.6);
      pose.roll = live * 0.012 * Math.sin(t * 2.3);
      const pant = live * 0.012 * Math.sin(t * 7.5);
      pose.y += pant;
      pose.pitch += pant * 0.6;
      const fail = t > 2.7 && t < 3.35 ? (Math.sin(t * 61) > 0.2 ? 1 : 0.1) : 1;
      pose.torch = t < 3.35 ? (calm && t > 2.7 ? 0.4 : fail) : t < 4.95 ? 0 : 1;
      // No escuro ele encurta a distância toda.
      const near = Math.min(12.5, end - 1.5);
      pose.foe =
        t < 3.35 ? near - 0.95 * t : t < 4.95 ? near - 3.2 - (t - 3.35) : 3.2;
      pose.dread = t < 4.95 ? 0.35 + 0.1 * t : 1;
    } else {
      // Caída de lado, com a lanterna rolando no chão.
      const tip = 1 - ease(t, 0, 0.32);
      pose.yaw += Math.PI + 0.1;
      pose.y = 0.34 + 0.9 * tip;
      pose.roll = live * (0.4 - 0.3 * tip);
      pose.pitch = 0.4 - 0.25 * tip + 0.1 * ease(t, 1.3, 2.3);
      pose.foe = 3.9 - 0.75 * ease(t, 0.3, 1.5);
      pose.dread = 0.9;
      // Ergue a marreta, segura no alto e desce; o corte vem antes do impacto.
      pose.strike =
        t < 1.35
          ? -1
          : 0.4 + 0.155 * ease(t, 1.35, 2.15) + 0.15 * ease(t, 2.55, 2.88);
      pose.black = t >= 2.86 ? 1 : 0;
      const side = 0.75,
        roll = 0.16 * Math.exp(-t * 1.6) * Math.sin(t * 7);
      pose.lamp = {
        x: p.x + p.dz * side - p.dx * 0.4,
        y: 0.16,
        z: p.z - p.dx * side - p.dz * 0.4,
        yaw: ahead + Math.PI + 0.2 + live * roll,
        pitch: 0.52,
      };
    }
    return pose;
  }

  const home = at(start),
    face = home.z + cell / 2;
  if (shot === 3) {
    pose.x = home.x;
    pose.z = face + 1.15;
    pose.black = 1;
    pose.torch = 0;
    return pose;
  }
  // Cela: abre os olhos no chão, levanta, a porta sobe e ela sai. Termina na
  // pose exata em que a partida começa.
  const rise = ease(t, 2.6, 4.4),
    walk = ease(t, 5.1, 8.1);
  // Deitada na maca do fundo da cela, de frente para a porta.
  pose.x = mix(home.x - 0.18, home.x, ease(t, 2.6, 5.2));
  pose.z = mix(mix(face + 1.4, face + 1.18, rise), home.z, walk);
  pose.y = mix(0.66, EYE, rise);
  pose.roll = live * 0.8 * (1 - rise);
  pose.pitch = 0.3 * (1 - rise) - 0.24 * rise * (1 - ease(t, 4.5, 5.4));
  pose.yaw = 0.1 * (1 - rise);
  pose.door = 1 - ease(t, 4.1, 5.1);
  if (live && walk > 0 && walk < 1) pose.y += 0.02 * Math.sin(walk * 18);
  // Duas piscadas lentas antes de abrir de vez.
  pose.lids = calm
    ? 1 - ease(t, 0, 0.8)
    : clamp(
        1 -
          0.3 * ease(t, 0.2, 0.7) +
          0.3 * ease(t, 0.85, 1.1) -
          0.55 * ease(t, 1.25, 1.75) +
          0.5 * ease(t, 1.95, 2.1) -
          0.95 * ease(t, 2.2, 2.9),
      );
  const hum = calm ? 1 : t < 0.7 ? (Math.sin(t * 47) > 0.1 ? 1 : 0.25) : 1;
  pose.torch = 0.42 * hum * (1 - 0.92 * walk);
  pose.lamp = {
    x: home.x,
    y: 2.25,
    z: face + 1.62,
    yaw: 0,
    pitch: -0.52,
  };
  return pose;
}
