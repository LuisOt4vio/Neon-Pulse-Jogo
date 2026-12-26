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
  lamp?: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    /** Abertura do facho, 0 (de mão) a 1. Sem isto, todo aberto. */
    open?: number;
  };
  /** Tela preta, 0–1, e pálpebras fechadas, 0–1. */
  black: number;
  lids: number;
  /** Porta da cela: 1 fechada, 0 aberta. */
  door: number;
  /** Distância do Sentinel, em metros (Infinity: fora de cena). */
  foe: number;
  /** Onde ele está na reta, em metros a partir do início dela. */
  foeAt: number;
  /** Pernas de quem está caída; `y` é o quanto ela ainda está no ar. */
  legs?: { yaw: number; y: number; pair: Leg[] };
  /** Mãos dela em cena. A lanterna fica presa no colete. */
  hands?: Hand[];
  /** Fase do golpe (0–1) ou -1. */
  strike: number;
  /** 1: a marreta desce até o piso em vez de parar na altura do peito. */
  slam?: number;
  /** Onde o golpe cai, no mundo. */
  mark?: { x: number; y: number; z: number };
  dread: number;
  running: boolean;
}

export interface Hand {
  /** -1 esquerda, 1 direita. */
  side: -1 | 1;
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
  /** Onde ela para diante do elevador, e o ponto de onde o tranco a derruba. */
  KNOCK = 1.3,
  THROWN = -2.5,
  SEATED = -0.95,
  /** Folha da porta, em metros depois do centro da célula. */
  LEAF = 2.28,
  /** Painel numérico: colunas, linhas e face das teclas (access.ts). */
  PAD = { side: lift.halfWidth + 0.55, y: 1.39, s: 2.019 };
export const cue = {
  /** Início das cinco tomadas da Sessão 06. */
  start: [0, 5.6, 11.7, 14.4, 20.35],
  trip: 3.4,
  door: 8.75,
  /** Código chutado no painel, a recusa e os socos: instante e mãos. */
  type: [9.05, 9.3, 9.5, 9.75],
  denied: 10,
  pound: [
    [10.55, 1],
    [10.82, -1],
    [11.07, 1],
    [11.4, -1, 1],
  ],
  /** Arranca para passar por ele; a marreta desce; ela bate no chão. */
  dash: 12.95,
  blow: 13.8,
  land: 14.35,
  crawl: [15, 18],
  dark: 18.7,
  lit: 20,
  /** A tela apaga e troca de sessão; a próxima abre os olhos. */
  swap: 23.75,
  wake: 28.35,
};
/** Teclas chutadas: coluna e linha. */
const KEYS = [
  [-1, 1],
  [1, 0],
  [0, 2],
  [1, 2],
];
/** Onde a marreta racha o piso, na reta e para o lado. */
export const crater = { s: -3.35, side: -1.1 };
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
  [cue.dash, KNOCK],
  [cue.dash + 0.2, KNOCK - 0.5],
  [cue.blow, THROWN],
]);
/** Posição dela na reta. */
function RUN(t: number) {
  if (t < cue.blow) return dash(t);
  if (t < cue.crawl[0]) {
    // O tranco a arremessa para trás; ela ainda escorrega um pouco sentada.
    const k = clamp((t - cue.blow) / (cue.land + 0.15 - cue.blow));
    return mix(THROWN, SEATED, 1 - (1 - k) ** 2);
  }
  // Arranca e para a cada empurrão.
  const k = Math.min(cue.crawl[1], t) - cue.crawl[0],
    n = Math.floor(k / PUSH + 1e-6),
    pushes = (cue.crawl[1] - cue.crawl[0]) / PUSH;
  return mix(SEATED, BACK, (n + ease(k - n * PUSH, 0.08, 0.5)) / pushes);
}
/** Posição do Sentinel: não corre, mas nunca para. */
const STALK = line([
  [0, -30.5],
  [0.6, -30.5],
  [cue.trip, -18.6],
  [5.6, -15.6],
  [cue.door, -11.4],
  [11.7, -8.2],
  [cue.dash, -6.8],
  // Um passo largo para o golpe e o tempo de arrancar a marreta do piso.
  [cue.blow - 0.1, crater.s - 2.1],
  [cue.crawl[0] + 0.15, crater.s - 2.1],
  [cue.crawl[1], -3.5],
  [cue.dark, -3.1],
  [cue.lit, BACK - 3.2],
]);
/**
 * Passo para o lado: vai até o painel, volta para a porta e depois tenta o vão
 * entre ele e a parede.
 */
const LANE = (t: number) =>
  1.45 * (ease(t, 8, 8.75) - ease(t, cue.denied + 0.2, cue.denied + 0.55)) +
  crater.side * ease(t, cue.dash - 0.1, cue.dash + 0.55) -
  (crater.side + 0.3) * ease(t, cue.blow, cue.land);
/** Golpe no piso: ergue, desce, fica cravada um instante e solta. */
const SLAM = (t: number) =>
  t < cue.dash - 0.35 || t >= cue.crawl[0] + 0.35
    ? -1
    : 0.4 +
      0.153 * ease(t, cue.dash - 0.35, cue.dash + 0.45) +
      0.157 * clamp((t - cue.blow + 0.26) / 0.26) ** 2 +
      0.27 * ease(t, cue.crawl[0] - 0.35, cue.crawl[0] + 0.35);
/** Lanterna dela, recuada `back` metros, com o facho aberto. */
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

/** Pontos da mão a partir do pulso: ponta do indicador e quina do punho. */
const TIP = [0.0315, -0.006, -0.184],
  HEEL = [-0.036, -0.044, -0.098];
/**
 * Mão com o ponto `grip` encostado em (s, side, y). O braço de cada lado vem
 * do ombro daquele lado: `out` abre o cotovelo para fora.
 */
function touch(
  track: Track,
  [s, across, y]: [number, number, number],
  side: -1 | 1,
  grip: number[],
  { out, pitch, roll }: { out: number; pitch: number; roll: number },
): Hand {
  const p = onTrack(track, track.length + s),
    yaw = Math.atan2(-p.dx, -p.dz) + side * out,
    tilt = -side * roll,
    x = -side * grip[0],
    x1 = x * Math.cos(tilt) - grip[1] * Math.sin(tilt),
    y1 = x * Math.sin(tilt) + grip[1] * Math.cos(tilt),
    y2 = y1 * Math.cos(pitch) - grip[2] * Math.sin(pitch),
    z2 = y1 * Math.sin(pitch) + grip[2] * Math.cos(pitch);
  return {
    side,
    x: p.x - p.dz * across - x1 * Math.cos(yaw) - z2 * Math.sin(yaw),
    y: y - y2,
    z: p.z + p.dx * across + x1 * Math.sin(yaw) - z2 * Math.cos(yaw),
    yaw,
    pitch,
    roll: tilt,
    fist: grip === HEEL,
  };
}
/** Digita com a direita; depois esmurra a porta com as duas. */
function handsAt(track: Track, now: number): Hand[] | undefined {
  if (now > 8.5 && now < cue.denied + 0.4) {
    const next = cue.type.findIndex((k) => now < k + 0.07),
      i = next < 0 ? KEYS.length - 1 : next,
      from = KEYS[Math.max(0, i - 1)],
      go = i ? ease(now, cue.type[i - 1] + 0.07, cue.type[i] - 0.04) : 1,
      col = mix(from[0], KEYS[i][0], go),
      row = mix(from[1], KEYS[i][1], go),
      press = Math.max(0, ...cue.type.map((k) => 1 - Math.abs(now - k) / 0.09)),
      gone =
        1 -
        ease(now, 8.5, 8.92) +
        ease(now, cue.denied + 0.1, cue.denied + 0.4);
    return [
      touch(
        track,
        [
          PAD.s - 0.045 * (1 - ease(press, 0, 1)) - 0.12 * gone,
          PAD.side + col * 0.08 + 0.12 * gone,
          PAD.y - row * 0.065 - 0.42 * gone,
        ],
        1,
        TIP,
        { out: 0.42, pitch: 0.3, roll: 0.35 },
      ),
    ];
  }
  if (now < cue.denied + 0.4 || now > cue.start[2] + 0.2) return;
  return ([-1, 1] as const).map((side) => {
    // Arma atrás e acima, desce rápido e volta devagar.
    const hit = Math.max(
        0,
        ...cue.pound
          .filter((p) => p.includes(side, 1))
          .map(([k]) => 1 - (now < k ? (k - now) / 0.11 : (now - k) / 0.2)),
      ),
      swing = 1 - hit * hit,
      gone =
        1 -
        ease(now, cue.denied + 0.4, cue.pound[0][0] - 0.05) +
        ease(now, cue.start[2] - 0.12, cue.start[2] + 0.18);
    return touch(
      track,
      [
        LEAF - 0.01 - 0.2 * swing - 0.1 * gone,
        side * (0.2 + 0.03 * swing),
        1.56 + 0.07 * swing - 0.55 * gone,
      ],
      side,
      HEEL,
      { out: 0.45, pitch: 0.92 + 0.3 * swing, roll: 0.5 },
    );
  });
}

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
  // Arremessada, os pés saem do chão e batem depois do corpo.
  if (now < cue.crawl[0]) {
    const air = 1 - ease(now, cue.land - 0.08, cue.land + 0.16);
    lift += (i ? 0.3 : 0.2) * air;
    footZ = mix(footZ, i ? 1.36 : 1.46, air);
  }
  // Desabada contra a porta, as pernas escorregam para a frente.
  footZ = mix(
    footZ,
    i ? 1.49 : 1.47,
    ease(now, cue.start[4], cue.start[4] + 0.6),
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

  if (shot <= 4) {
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
        ease(now, 8.35, 8.85) - ease(now, cue.denied + 0.2, cue.denied + 0.55);
      pose.yaw -= 0.13 * atPad;
      pose.pitch -= 0.33 * atPad;
      pose.hands = handsAt(track, now);
      for (const [at, side, both] of cue.pound) {
        const k = hop(now, at, 0.24) * (both ? 1.5 : 1);
        pose.x += p.dx * 0.13 * k;
        pose.z += p.dz * 0.13 * k;
        pose.pitch -= soft * 0.05 * k;
        if (!both) pose.roll += live * 0.03 * k * side;
      }
      // De perto, a luz recua e enfraquece para não estourar a porta clara.
      if (now > cue.door - 0.35) {
        pose.lamp = held(p, ahead, -1.5, 1.35, -0.2);
        pose.torch = 0.42;
      }
      pose.dread = 0.7;
    } else if (shot <= 3) {
      // Tudo fechado: vira, vê o vão ao lado dele e arranca. A marreta racha o
      // piso na frente dela e o tranco a joga sentada. Recua empurrando o chão
      // com os pés até encostar na porta.
      const s = now - cue.start[2],
        fall = fell(now, cue.blow + 0.05, cue.land - cue.blow - 0.05),
        sprint =
          ease(now, cue.dash - 0.05, cue.dash + 0.2) *
          (1 - ease(now, cue.blow - 0.02, cue.blow + 0.06)),
        crawl = now >= cue.crawl[0] && now < cue.crawl[1],
        // Mede o vão com os olhos antes de correr.
        gap =
          ease(now, cue.dash - 0.5, cue.dash - 0.2) -
          ease(now, cue.dash + 0.2, cue.blow - 0.1);
      pose.hands = handsAt(track, now);
      pose.yaw += Math.PI * ease(s, 0.1, 0.65) - 0.2 * gap;
      run(sprint);
      pose.y -= (EYE - SEAT) * fall - 0.05 * hop(now, cue.land, 0.28);
      pose.y += live * 0.09 * hop(now, cue.blow, 0.3);
      pose.pitch +=
        0.04 -
        0.2 * ease(now, cue.land - 0.1, cue.crawl[0]) -
        // Olha para os próprios pés escorregando antes de encarar ele.
        soft *
          0.22 *
          (ease(now, cue.land + 0.1, cue.land + 0.45) -
            ease(now, cue.crawl[0] + 0.55, cue.crawl[0] + 1.05)) +
        // A cabeça vai para trás com o tranco.
        soft * 0.34 * hop(now, cue.blow + 0.12, 0.5) -
        // Os olhos seguem a marreta até o piso.
        soft *
          0.36 *
          (ease(now, cue.blow - 0.28, cue.blow) -
            ease(now, cue.blow + 0.1, cue.blow + 0.32));
      // Virada para a porta e depois caída, o facho abre: de perto ele
      // estouraria a folha clara; no chão, pega as pernas e ele inteiro.
      if (s < 0.35) pose.lamp = held(p, ahead, -1.5, 1.35, -0.2);
      else if (now > cue.dash - 0.25) {
        // Do meio do corredor: rente à comporta, o facho a estouraria.
        const open = ease(now, cue.dash - 0.25, cue.dash + 0.35),
          low = Math.min(pose.y, EYE - 0.25),
          mid = onTrack(track, clampTo(end + RUN(now), end)),
          from = { x: mix(p.x, mid.x, open), z: mix(p.z, mid.z, open) },
          y = mix(pose.y - 0.83, 0.95 + low * 0.5, open);
        pose.lamp = {
          ...held(from, pose.yaw, -0.7 * open, y, 0),
          pitch: mix(pose.pitch, -0.36, open),
          open,
        };
      }
      pose.roll += live * 0.16 * hop(now, cue.blow, 0.8);
      if (crawl) {
        const beat = ((now - cue.crawl[0]) / PUSH) * Math.PI;
        pose.y += live * 0.045 * Math.abs(Math.sin(beat));
        pose.roll += live * 0.055 * Math.sin(beat);
        pose.yaw += live * 0.045 * Math.sin(beat);
      }
      const hit = hop(now, cue.crawl[1], 0.3);
      pose.pitch += soft * 0.07 * hit;
      pose.y += live * 0.012 * Math.sin(now * 7.5) * (0.3 + fall);
      pose.pitch += 0.25 * ease(now, cue.dark, cue.lit);
      const dying = now > cue.dark - 0.7 && now < cue.dark,
        shaken = now - cue.blow;
      pose.torch =
        s < 0.35
          ? 0.42
          : now >= cue.dark && now < cue.lit
            ? 0
            : dying
              ? calm
                ? 0.4
                : Math.sin(s * 61) > 0.2
                  ? 1
                  : 0.1
              : !calm && shaken > 0.06 && shaken < 0.4
                ? Math.sin(shaken * 80) > 0
                  ? 1
                  : 0.3
                : 1;
      pose.dread = now < cue.lit ? Math.min(0.95, 0.5 + 0.06 * s) : 1;
      pose.strike = SLAM(now);
      pose.slam = 1;
      const hole = onTrack(track, end + crater.s);
      pose.mark = {
        x: hole.x - hole.dz * crater.side,
        y: 0.19,
        z: hole.z + hole.dx * crater.side,
      };
    } else {
      // A lanterna solta do colete; ela escorrega na porta e ele ergue a marreta.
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
      pose.mark = { x: p.x, y: 0.5, z: p.z };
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
    if (now > cue.blow + 0.12 && !pose.black)
      pose.legs = {
        yaw: ahead + Math.PI,
        y: now < cue.land ? Math.max(0, pose.y - SEAT) : 0,
        pair: [0, 1].map((i) => legAt(now, i, calm)),
      };
    return pose;
  }

  const home = at(start),
    face = home.z + cell / 2;
  if (shot === 5) {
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
