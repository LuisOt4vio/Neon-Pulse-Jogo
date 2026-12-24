// Roteiro de câmera da abertura: os últimos segundos da Sessão 06 e o despertar
// da 07, no próprio mapa da campanha. Lógica pura (sem Three.js nem DOM).
import { at, cell, center, isSealed, lift, open, start, N } from "./maze.ts";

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
  /** Onde ele está na reta, em metros a partir do início dela. */
  foeAt: number;
  /** Pernas de quem está sentada no chão. */
  legs?: { yaw: number; pair: Leg[] };
  /** Mão esquerda dela, quando está em cena. */
  hand?: Hand;
  /** Fase do golpe (0–1) ou -1. */
  strike: number;
  dread: number;
  running: boolean;
}

export interface Hand {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Punho fechado (bate na porta) ou indicador esticado (digita). */
  fist: boolean;
}

export const EYE = 1.66;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Transição suave de 0 a 1 entre os instantes a e b. */
const ease = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * A reta que leva ao elevador, do oeste até a célula central. É a mesma porta
 * que o jogador procura depois. Em poucas plantas ela está lacrada: sem reta,
 * sem abertura.
 */
export function chaseTrack(): Track | undefined {
  let from = center,
    n = 0;
  while (open(from - 1) && !isSealed(from, -1) && !isSealed(from - 1, 1)) {
    from--;
    n++;
  }
  return n >= 7 ? { from, step: 1, length: n * cell } : undefined;
}

export function onTrack(track: Track, s: number) {
  const p = at(track.from),
    x = Math.abs(track.step) === 1 ? Math.sign(track.step) : 0,
    z = x ? 0 : Math.sign(track.step);
  return { x: p.x + x * s, z: p.z + z * s, dx: x, dz: z };
}

// ---- Roteiro da fuga. Instantes em segundos desde o começo da abertura e
// posições em metros a partir do fim da reta (negativo: antes dele).
const SEAT = 0.88,
  /** Duração de cada empurrão ao se arrastar. */
  PUSH = 0.6,
  BACK = 1.4,
  /** Onde ela para diante do elevador. */
  KNOCK = 1.22,
  /** Painel numérico: distância lateral, altura e plano da fachada. */
  PAD = { side: lift.halfWidth + 0.55, y: 1.33, s: cell / 2 - 0.13 };
export const cue = {
  /** Início das quatro tomadas da Sessão 06. */
  start: [0, 5.6, 11.7, 19.3],
  trip: 3.4,
  door: 8.75,
  /** Código chutado no painel, a recusa e os socos na porta. */
  type: [9.05, 9.3, 9.5, 9.75],
  denied: 10,
  pound: [10.6, 10.95, 11.25],
  sit: 13.25,
  crawl: [13.95, 16.95],
  dark: 17.65,
  lit: 18.95,
};
type Key = [time: number, value: number];
/** Interpola os pontos em velocidade constante entre eles. */
const line =
  (keys: Key[]) =>
  (t: number): number => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (t < keys[i][0]) {
        const [a, x] = keys[i - 1],
          [b, y] = keys[i];
        return mix(x, y, (t - a) / (b - a));
      }
    return keys[keys.length - 1][1];
  };
const dash = line([
  [0, -28.2],
  [cue.trip, -13.2],
  [cue.trip + 0.45, -12],
  [6.1, -11.8],
  [6.4, -10.9],
  [cue.door, KNOCK],
  [12.35, KNOCK],
  [13.1, -1.2],
]);
/** Posição dela na reta. */
function RUN(t: number) {
  if (t < cue.sit) return dash(t);
  if (t < cue.crawl[0]) return -1.2 + 0.25 * ease(t, cue.sit, cue.sit + 0.4);
  // Arranca e para a cada empurrão.
  const k = Math.min(cue.crawl[1], t) - cue.crawl[0],
    n = Math.floor(k / PUSH + 1e-6),
    pushes = (cue.crawl[1] - cue.crawl[0]) / PUSH;
  return mix(-0.95, BACK, (n + ease(k - n * PUSH, 0.08, 0.5)) / pushes);
}
/** Posição do Sentinel: não corre, mas nunca para. */
const STALK = line([
  [0, -30.5],
  [0.6, -30.5],
  [cue.trip, -18.6],
  [5.6, -15.6],
  [cue.door, -11.4],
  [11.7, -8.8],
  [cue.sit, -6.6],
  [cue.crawl[1], -3.5],
  [cue.dark, -3.1],
  [cue.lit, BACK - 3.2],
]);
/** Passo para o lado: vai até o painel e volta para a porta. */
const LANE = (t: number) =>
  1.12 * (ease(t, 8, 8.75) - ease(t, cue.denied + 0.25, cue.denied + 0.6));
/** Lanterna na mão, recuada `back` metros, com o facho aberto. */
const held = (
  p: { x: number; z: number },
  yaw: number,
  back: number,
  y: number,
  pitch: number,
) => ({
  x: p.x - Math.sin(yaw) * back + Math.cos(yaw) * 0.28,
  y: y + 0.6,
  z: p.z - Math.cos(yaw) * back - Math.sin(yaw) * 0.28,
  yaw,
  pitch,
});
const clampTo = (s: number, end: number) =>
  Math.max(0.2, Math.min(end + BACK, s));
/** Queda: acelera até o chão. */
const fell = (t: number, from: number, time: number) =>
  clamp((t - from) / time) ** 2;
/** Solavanco único: sobe e volta a zero. */
const hop = (t: number, from: number, time: number) =>
  t > from && t < from + time ? Math.sin(((t - from) / time) * Math.PI) : 0;

export interface Gate {
  /** Trecho da reta, lado (1 ou -1), instante e duração da queda. */
  s: number;
  side: number;
  at: number;
  fall: number;
}
/** Uma comporta para cada passagem lateral à frente dela: não há saída. */
export function gates(track: Track): Gate[] {
  const out: Gate[] = [],
    across = Math.abs(track.step) === 1 ? N : 1,
    count = Math.round(track.length / cell);
  for (let i = 0; i <= count; i++) {
    const id = track.from + i * track.step,
      s = i * cell,
      rel = s - track.length;
    if (rel < -27) continue;
    for (const d of [across, -across]) {
      if (!open(id + d) || isSealed(id, d)) continue;
      const p = onTrack(track, s),
        q = at(id + d),
        side = Math.sign((q.x - p.x) * p.dz - (q.z - p.z) * p.dx);
      // Fecha quando ela está quase alcançando; as do fim, um pouco antes.
      const lead = rel > -10 ? 6.6 : 1.8;
      let when = 0.4;
      while (RUN(when) < rel - lead && when < cue.door) when += 0.02;
      out.push({ s, side, at: when, fall: 0.38 });
    }
  }
  return out;
}

export interface Leg {
  kneeY: number;
  kneeZ: number;
  footY: number;
  footZ: number;
  toe: number;
}
/** Medidas das pernas, em metros; Z cresce para a frente dela. */
export const limb = { thigh: 0.5, shin: 0.5, hipY: 0.15, hipZ: 0.5 };
/** Uma perna empurra enquanto a outra recolhe. */
function legAt(now: number, i: number, calm: boolean): Leg {
  const n = Math.max(0, (now - cue.crawl[0]) / PUSH),
    moving = now > cue.crawl[0] && now < cue.crawl[1] + (calm ? 0 : 0.7);
  let footZ = i ? 1.48 : 1.3,
    lift = 0;
  if (moving) {
    // Empurrões alternados; o pé que empurra fica parado no chão.
    const beat = Math.floor(n),
      k = n - beat,
      push = beat % 2 === i,
      go = ease(k, 0.13, 0.83);
    footZ = push ? 1.02 + 0.47 * go : 1.49 - 0.47 * go;
    lift = push ? 0 : 0.09 * Math.sin(go * Math.PI);
  } else if (n > 0) footZ = i ? 1.47 : 1.2;
  // Desabada contra a porta, as pernas escorregam para a frente.
  footZ = mix(
    footZ,
    i ? 1.49 : 1.47,
    ease(now, cue.start[3], cue.start[3] + 0.6),
  );
  const footY = 0.035 + lift,
    dy = footY + 0.05 - limb.hipY,
    dz = footZ - limb.hipZ,
    d = Math.min(limb.thigh + limb.shin - 0.004, Math.hypot(dy, dz)),
    bend = Math.acos(d / 2 / limb.thigh),
    angle = Math.atan2(dy, dz) + bend;
  return {
    kneeY: limb.hipY + Math.sin(angle) * limb.thigh,
    kneeZ: limb.hipZ + Math.cos(angle) * limb.thigh,
    footY,
    footZ,
    // Calcanhar no chão: quanto mais esticada, mais o pé aponta para cima.
    toe: 0.35 + 1.5 * clamp(footZ - 1.05),
  };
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
      foeAt: 0,
      strike: -1,
      dread: 0,
      running: false,
    };
  const live = calm ? 0 : 1;

  if (shot <= 3) {
    const now = cue.start[shot] + t,
      p = onTrack(track, clampTo(end + RUN(now), end)),
      ahead = Math.atan2(-p.dx, -p.dz),
      lane = LANE(now),
      soft = calm ? 0.45 : 1;
    // À direita de quem corre.
    p.x -= p.dz * lane;
    p.z += p.dx * lane;
    pose.x = p.x;
    pose.z = p.z;
    pose.yaw = ahead;
    pose.foeAt = clampTo(end + STALK(now), end);
    pose.foe = clampTo(end + RUN(now), end) - pose.foeAt;
    const stride = now * 9.4,
      run = (amount: number) => {
        pose.running = amount > 0.5;
        pose.y += live * amount * 0.055 * Math.sin(stride * 2);
        pose.pitch += -0.05 + live * amount * 0.022 * Math.cos(stride * 2);
        pose.roll += live * amount * 0.024 * Math.sin(stride);
        const x = live * amount * 0.09 * Math.sin(stride);
        pose.x += p.dz * x;
        pose.z += p.dx * x;
      };
    if (shot === 0) {
      // Corre, olha para trás, a comporta desce ao lado e ela tropeça.
      const back = ease(t, 0.8, 1.25) - ease(t, 1.75, 2.1),
        down = fell(t, cue.trip, 0.42),
        // No chão, vira a cabeça e vê o quanto ele já chegou.
        glance = ease(t, cue.trip + 0.75, cue.trip + 1.15);
      run(1 - ease(t, cue.trip, cue.trip + 0.1));
      pose.yaw += back * 2.94 + glance * 2.72;
      pose.y -= (EYE - 0.36) * down + 0.05 * hop(t, cue.trip + 0.42, 0.3);
      pose.pitch -=
        soft *
        (1.05 * ease(t, cue.trip, cue.trip + 0.3) -
          0.95 * ease(t, cue.trip + 0.4, cue.trip + 1));
      pose.pitch += 0.24 * glance;
      pose.roll +=
        live *
        (back * 0.07 +
          0.42 * down * (1 - 0.55 * ease(t, cue.trip + 0.65, cue.trip + 1.15)));
      pose.dread = 0.55 + 0.25 * down;
      pose.black = 1 - ease(t, 0, 0.35);
      const shaken = t - cue.trip - 0.4;
      if (!calm && shaken > 0 && shaken < 0.45)
        pose.torch = Math.sin(shaken * 90) > 0 ? 1 : 0.2;
    } else if (shot === 1) {
      // Levanta de qualquer jeito, dispara e bate na saída trancada.
      const up = ease(t, 0.05, 0.85),
        there = cue.door - cue.start[1];
      run(ease(t, 0.55, 0.9) * (1 - ease(t, there - 0.12, there)));
      pose.yaw += 2.72 * (1 - ease(t, 0, 0.55));
      pose.y -= (EYE - 0.36) * (1 - up);
      pose.y -= live * 0.07 * hop(t, 0.35, 0.4);
      pose.pitch += 0.29 * (1 - up);
      pose.roll += live * 0.19 * (1 - up);
      // Vira para o painel, digita qualquer coisa, e ele recusa.
      const atPad =
        ease(now, 8.35, 8.85) - ease(now, cue.denied + 0.25, cue.denied + 0.6);
      pose.yaw -= 0.4 * atPad;
      pose.pitch -= 0.27 * atPad;
      const away = (s: number, side: number) => ({
        x: at(track.from).x + p.dx * s - p.dz * side,
        z: at(track.from).z + p.dz * s + p.dx * side,
      });
      if (now > 8.5 && now < cue.denied + 0.45) {
        const n = cue.type.filter((k) => now >= k - 0.1).length,
          press = Math.max(0, ...cue.type.map((k) => hop(now, k - 0.09, 0.18))),
          // Cada toque numa tecla; antes e depois, a mão entra e sai de cena.
          key = [0, -0.08, 0.08, 0, -0.08][n],
          row = [0, 0.03, -0.035, -0.1, -0.035][n],
          gone =
            1 -
            ease(now, 8.5, 8.9) +
            ease(now, cue.denied + 0.1, cue.denied + 0.45);
        pose.hand = {
          ...away(
            end + PAD.s - 0.2 + 0.02 * press - 0.12 * gone,
            PAD.side + key - 0.055,
          ),
          y: PAD.y + row - 0.035 - 0.38 * gone,
          yaw: ahead - 0.3,
          pitch: 0.24,
          roll: 0.22,
          fist: false,
        };
      } else if (now > cue.pound[0] - 0.3) {
        // Punho na porta: recua, bate, recua.
        const hit = Math.max(
            0,
            ...cue.pound.map((k) => 1 - Math.abs(now - k) / 0.17),
          ),
          gone = 1 - ease(now, cue.pound[0] - 0.3, cue.pound[0] - 0.05);
        pose.hand = {
          ...away(end + cell / 2 - 0.36 + 0.2 * hit * hit - 0.1 * gone, -0.16),
          y: 1.52 - 0.4 * gone,
          yaw: ahead - 0.22,
          pitch: 0.42,
          roll: 0.3,
          fist: true,
        };
      }
      for (const at of cue.pound) {
        const k = hop(now, at, 0.24);
        pose.x += p.dx * 0.13 * k;
        pose.z += p.dz * 0.13 * k;
        pose.pitch -= soft * 0.05 * k;
        pose.roll += live * 0.03 * k * (at === cue.pound[1] ? -1 : 1);
      }
      // De perto, a luz recua e enfraquece para não estourar a porta clara.
      if (now > cue.door - 0.35) {
        pose.lamp = held(p, ahead, -1.5, 1.35, -0.2);
        pose.torch = 0.42;
      }
      pose.dread = 0.7;
    } else if (shot === 2) {
      // Vira, tenta passar por ele, perde a coragem e cai sentada. Recua
      // empurrando o chão com os pés até encostar na porta.
      const sit = fell(now, cue.sit, 0.4),
        crawl = now >= cue.crawl[0] && now < cue.crawl[1];
      pose.yaw += Math.PI * ease(t, 0.1, 0.65);
      run(0.8 * ease(t, 0.65, 0.85) * (1 - ease(t, 1.35, 1.6)));
      pose.running = false;
      pose.y -= (EYE - SEAT) * sit - 0.05 * hop(now, cue.sit + 0.4, 0.28);
      pose.pitch +=
        0.04 -
        0.2 * ease(now, cue.sit + 0.35, cue.crawl[0]) -
        // Olha para os próprios pés escorregando antes de encarar ele.
        soft * 0.24 * (ease(now, 13.65, 14) - ease(now, 14.5, 15)) +
        soft * 0.3 * hop(now, cue.sit + 0.05, 0.6);
      // Largada no chão, a lanterna abre o facho sobre as pernas e ele.
      if (t < 0.35) pose.lamp = held(p, ahead, -1.5, 1.35, -0.2);
      else if (now > cue.sit + 0.2)
        pose.lamp = held(p, ahead + Math.PI, -0.7, 0.95 + pose.y * 0.5, -0.36);
      pose.roll += live * 0.1 * hop(now, cue.sit, 0.7);
      if (crawl) {
        const beat = ((now - cue.crawl[0]) / PUSH) * Math.PI;
        pose.y += live * 0.045 * Math.abs(Math.sin(beat));
        pose.roll += live * 0.055 * Math.sin(beat);
        pose.yaw += live * 0.045 * Math.sin(beat);
      }
      const hit = hop(now, cue.crawl[1], 0.3);
      pose.pitch += soft * 0.07 * hit;
      pose.y += live * 0.012 * Math.sin(now * 7.5) * (0.3 + sit);
      pose.pitch += 0.25 * ease(now, cue.dark, cue.lit);
      const dying = now > cue.dark - 0.7 && now < cue.dark;
      pose.torch =
        t < 0.35
          ? 0.42
          : now >= cue.dark && now < cue.lit
            ? 0
            : dying
              ? calm
                ? 0.4
                : Math.sin(t * 61) > 0.2
                  ? 1
                  : 0.1
              : 1;
      pose.dread = now < cue.lit ? 0.5 + 0.07 * t : 1;
    } else {
      // A lanterna cai da mão; ela escorrega na porta e ele ergue a marreta.
      const slump = ease(t, 0, 0.5);
      pose.yaw += Math.PI + 0.1 * slump;
      pose.y = mix(SEAT, 0.5, slump);
      pose.roll = live * 0.3 * slump;
      pose.pitch = 0.13 + 0.17 * slump + 0.1 * ease(t, 1.3, 2.3);
      pose.dread = 0.9;
      // Ergue, segura no alto e desce; o corte vem antes do impacto.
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
    if (now > cue.sit + 0.1 && !pose.black)
      pose.legs = {
        yaw: ahead + Math.PI,
        pair: [0, 1].map((i) => legAt(now, i, calm)),
      };
    return pose;
  }

  const home = at(start),
    face = home.z + cell / 2;
  if (shot === 4) {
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
