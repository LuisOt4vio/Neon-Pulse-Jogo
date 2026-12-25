import * as T from "three";
import { Forge, type Point } from "./Forge";
import { SLEDGE, sentinelGore, slobber } from "./carcass";
import { REACH, sentinelHands } from "./hands";
import type { Maul } from "./maul";
import { brace, seize, type Limb, type Rig, type Stage } from "./mauler";
import type { Beast, Beat } from "./beast";
import { creature, creatures, type Creature } from "./creatures";
import { HOUND_HEAD } from "./hound";
import { statue } from "./quarry";
import { wield, type Weapon } from "./wield";

// Paleta de ferrugem, graxa e metal queimado: nada de plástico colorido.
const steel = 0x5a5850,
  shell = 0x2f3436,
  iron = 0x1d2022,
  black = 0x060708,
  ivory = 0x8c7f62,
  // Dentes podres: marrom de tabaco e graxa.
  decay = 0x4f3d29;

// Luz doentia presa em cada casco: brasa, âmbar queimado, bile, mofo...
const tints = [
  0x8f3a26, 0x8a5d2b, 0x766b3c, 0x406b5e, 0x514a66, 0x7a2c37, 0x7d5c2e,
];
/** Começo de um arco no lado `s`: o da esquerda é o espelho do da direita. */
export const mirrored = (s: number, arc: number, angle: number) =>
  s > 0 ? angle : Math.PI - angle - arc;
const sides = [-1, 1],
  tau = Math.PI * 2;
type Sway = {
  p: T.Group;
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  walk: number;
  step: number;
  behind: number;
};
// Pivô na altura dos olhos. Z positivo aponta para o jogador.
export function corruption(k: number) {
  const root = new T.Group(),
    g = new Forge(),
    body = g.part(root);
  const heavy = k === 0 || k === 6,
    dog = k === 1,
    spider = k === 4 || k === 5;
  const tint = tints[k],
    trim = steel;
  // Os corpos esculpidos põem a cabeça no lugar ao montar as articulações.
  const head = g.part(body, dog ? [...HOUND_HEAD] : [0, 0.58, 0.78]),
    jaw = g.part(head),
    wheel = g.part(body),
    bezel = g.part(head, [0, 0.105, 0.191]);
  const arms: T.Group[] = [],
    legs: T.Group[] = [],
    shins: T.Group[] = [],
    paws: T.Group[] = [],
    elbows: T.Group[] = [],
    tail = g.part(body);
  const sways: Sway[] = [];
  // Sorteio fixo por monstro: a mesma arcada quebrada em toda partida.
  let seed = (0x9e3779b9 ^ (k * 0x85ebca6b)) >>> 0;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sway = (
    parent: T.Group,
    at: Point,
    x: number,
    y: number,
    z: number,
    speed: number,
    phase = 0,
    walk = 0,
    behind = Infinity,
  ) => {
    const p = g.part(parent, at);
    // O passo empurra, mas nada pendurado chega a ficar na horizontal.
    const step = (4 * walk) / (1 + 5 * walk);
    sways.push({ p, x, y, z, speed, phase, walk, step, behind });
    return p;
  };
  const spike = (
    p: T.Group,
    a: Point,
    b: Point,
    r: number,
    c = ivory,
    lit = false,
    eye = -1,
  ) => g.rod(p, a, b, r, c, true, lit, eye);
  function eye(
    x: number,
    y: number,
    r: number,
    index: number,
    z = 0.06,
    slant = 0,
  ) {
    g.oval(
      head,
      [x, y, z - 0.042],
      [r * 1.44, r * 1.44, 0.1],
      black,
      false,
      -1,
      slant,
    );
    g.ring(head, [x, y, z], r * 1.22, r * 0.18, trim);
    g.ring(head, [x, y, z + 0.04], r * 0.96, r * 0.055, tint, true);
    g.oval(
      head,
      [x, y, z + 0.038],
      [r * 0.8, r * 0.8, r * 0.42],
      tint,
      true,
      index,
      slant,
    );
    g.oval(
      head,
      [x, y, z + 0.04 + r * 0.38],
      [r * 0.26, r * 0.26, r * 0.09],
      0x9f947c,
      true,
      -1,
      slant,
    );
  }
  // A gengiva e as raízes seguem a mesma curva local em cada maxilar.
  function mouth(w: number, n: number, z = 0) {
    const y = -0.226,
      front = z + 0.111;
    const reach = 0.34;
    jaw.position.set(0, y - 0.046, front - reach);

    const line = (lower: boolean, u: number): Point => [
      u * w * 0.936,
      lower ? -0.136 : y,
      (lower ? reach : front) - 0.059 * u * u,
    ];
    for (const lower of [false, true]) {
      const pivot = lower ? jaw : head;
      for (let i = -n; i < n; i++) {
        const a = line(lower, i / n),
          b = line(lower, (i + 1) / n);
        g.rod(pivot, a, b, 0.048, lower ? trim : shell);
      }
      // Arcada irregular: dentes faltando, quebrados, tortos e podres.
      // Nada de sorriso de brinquedo.
      for (let j = -n + 1; j < n - (lower ? 1 : 0); j++) {
        const u = (j + (lower ? 0.5 : 0)) / n;
        const [x, h, d] = line(lower, u);
        const dir = lower ? 1 : -1;
        const roll = rnd(),
          size = rnd(),
          lean = rnd() - 0.5,
          rot = rnd();
        if (roll < 0.14 && Math.abs(j) > 0) continue; // falha na arcada
        const broken = roll > 0.86;
        const length =
          ((lower ? 0.102 : 0.113) + (Math.abs(u) > 0.59 ? 0.034 : 0)) *
          (broken ? 0.38 : 0.62 + size * 0.95);
        spike(
          pivot,
          [x, h + 0.018 * dir, d + 0.019],
          [x * 0.963 + lean * 0.05, h + length * dir, d + 0.009 + lean * 0.02],
          ((0.33 + size * 0.2) * w) / n,
          rot < 0.32 ? decay : ivory,
        );
      }
    }
    // A borda inferior usa a mesma dobradiça que os dentes. O recuo
    // acompanha a curvatura, inclusive nas extremidades da arcada.
    const lining = (lower: boolean) =>
      Array.from({ length: 2 * n + 1 }, (_, i): Point => {
        const [x, h, d] = line(lower, i / n - 1);
        return [x, h, d - 0.082];
      });
    g.lining(head, jaw, lining(false), lining(true));
    g.oval(jaw, [0, -0.183, reach - 0.091], [w * 0.995, 0.074, 0.116], iron);
    for (const s of sides) {
      const x = s * w * 0.936;
      g.rod(jaw, [x, 0, 0], [x, -0.136, reach - 0.059], 0.052, shell);
      g.rod(
        head,
        [x, y, front - 0.059],
        [x, y - 0.046, front - reach],
        0.051,
        iron,
      );
      g.rod(jaw, [x, 0, 0], [x + s * 0.041, 0, 0], 0.067, trim);
    }
  }
  function saw(pivot: T.Group, radius: number, n: number, tooth: number) {
    g.add(
      pivot,
      new T.RingGeometry(radius * 0.82, radius, n * 2).translate(0, 0, 0.005),
      trim,
    );
    g.ring(pivot, [0, 0, 0.02], radius * 0.86, 0.022, tint, true);
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        x = Math.cos(a),
        y = Math.sin(a);
      const roll = rnd(),
        reach = roll > 0.85 ? 1.06 : 1.1 + rnd() * 0.12;
      if (roll < 0.1) continue; // dente arrancado
      spike(
        pivot,
        [radius * x, radius * y, 0],
        [radius * (reach * x - 0.09 * y), radius * (reach * y + 0.09 * x), 0],
        radius * (0.05 + rnd() * 0.03),
        rnd() < 0.3 ? decay : tooth,
      );
    }
  }
  let beast: Beast | null = null;
  if (k === 0) {
    g.oval(body, [0, 0.19, -0.06], [1, 0.79, 0.62], shell);
    g.add(
      body,
      new T.CylinderGeometry(0.68, 0.42, 0.93, 12).translate(0, -0.27, 0),
      iron,
    );
    for (let i = 0; i < 4; i++)
      g.oval(
        body,
        [0, -0.59 + i * 0.14, 0.19],
        [0.44 + i * 0.06, 0.105, 0.34],
        i % 2 ? iron : shell,
      );
    g.oval(head, [0, -0.06, -0.3], [0.58, 0.61, 0.42], trim);
    g.oval(head, [0, -0.025, -0.23], [0.5, 0.54, 0.38], iron);
    mouth(0.408, 6, 0.117);
    for (const s of sides) {
      g.box(
        head,
        [s * 0.444, -0.083, -0.024],
        [0.145, 0.57, 0.18],
        trim,
        -s * 0.26,
      );
      g.box(
        head,
        [s * 0.448, -0.088, 0.071],
        [0.043, 0.245, 0.02],
        tint,
        -s * 0.26,
        true,
      );
      g.oval(body, [s * 0.99, 0.37, 0], [0.49, 0.49, 0.53], trim);
      g.oval(body, [s * 1.01, 0.38, 0.049], [0.479, 0.41, 0.53], shell);
      for (let i = 0; i < 4; i++)
        spike(
          body,
          [s * (0.8 + i * 0.18), 0.71 - 0.037 * i * i, 0.13],
          [s * (0.78 + i * 0.29), 1.12 - 0.055 * i * i, 0.19],
          0.111,
          trim,
        );
      for (let j = 0; j < 3; j++)
        g.rod(
          body,
          [s * (0.82 + j * 0.18), 0.32, 0.48],
          [s * (0.82 + j * 0.18), 0.32, 0.591],
          0.047,
          steel,
        );
    }
    eye(0, 0.105, 0.283, 0, 0.14);
    wheel.position.set(0, 0.57, -0.28);
    saw(wheel, 1.22, 30, tint);
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        x = Math.cos(a),
        y = Math.sin(a);
      g.rod(
        bezel,
        [0.285 * x, 0.285 * y, 0],
        [0.345 * x, 0.345 * y, 0],
        i % 4 === 0 ? 0.022 : 0.011,
        i % 4 === 0 ? tint : steel,
      );
    }
  } else {
    beast = creature(k, {
      body,
      head,
      jaw,
      tail,
      arms,
      elbows,
      legs,
      shins,
      paws,
      sway,
    });
    g.drape(beast.bones, statue(creatures[k] as Creature));
  }
  for (const s of k === 0 ? sides : []) {
    {
      const leg = g.part(body, [s * 0.4, -0.555, 0]);
      legs.push(leg);
      const r = 0.209;
      const knee: Point = [s * 0.195, -0.399, 0.236],
        foot: Point = [s * 0.278, -0.83, 0.065];
      const shin = g.part(leg, knee),
        ankle = g.part(shin, [
          foot[0] - knee[0],
          foot[1] - knee[1],
          foot[2] - knee[2],
        ]);
      shins.push(shin);
      paws.push(ankle);
      g.rod(leg, [0, 0, 0], knee, r, shell);
      g.rod(shin, [0, 0, 0], ankle.position.toArray(), r * 0.88, steel);
      g.rod(shin, [-r, 0, 0], [r, 0, 0], r * 1.06, iron);
      for (let i = -1; i <= 1; i++)
        spike(
          ankle,
          [i * r * 0.78, 0, 0],
          [i * r, -0.105, 0.32],
          r * 0.53,
          trim,
        );
    }
    {
      const arm = g.part(body, [s * 1.058, 0.364, 0]);
      arms.push(arm);
      const r = 0.218;
      const elbow: Point = [s * 0.287, -0.592, 0.016];
      const forearm = g.part(arm, elbow);
      elbows.push(forearm);
      g.rod(arm, [0, 0, 0], elbow, r, iron);
      g.rod(forearm, [-r, 0, 0], [r, 0, 0], r, steel);
      g.rod(forearm, [0, 0, 0], [s * 0.072, -0.518, 0.357], r * 1.21, trim);
      g.rod(
        forearm,
        [s * 0.034, -0.228, 0.164],
        [s * 0.072, -0.518, 0.357],
        r * 1.272,
        shell,
      );
    }
  }
  if (k === 0) {
    // Visor e placa frontal acima do olho único.
    g.box(head, [0, 0.45, 0.06], [0.78, 0.15, 0.16], iron);
    for (const s of sides) {
      g.box(
        head,
        [s * 0.22, 0.452, 0.135],
        [0.34, 0.11, 0.14],
        trim,
        -s * 0.16,
      );
      g.box(
        head,
        [s * 0.205, 0.458, 0.212],
        [0.27, 0.042, 0.03],
        tint,
        -s * 0.16,
        true,
        0,
      );
      g.rod(head, [s * 0.36, 0.43, 0.12], [s * 0.52, 0.58, -0.06], 0.045, trim);
      g.oval(
        head,
        [s * 0.53, 0.6, -0.08],
        [0.055, 0.075, 0.055],
        tint,
        true,
        2,
      );
    }
    g.oval(head, [0, 0.47, 0.14], [0.06, 0.07, 0.04], trim);
    // Reator no peito e grades laterais.
    g.oval(body, [0, -0.08, 0.54], [0.205, 0.205, 0.07], iron);
    g.ring(body, [0, -0.08, 0.585], 0.185, 0.032, steel);
    g.oval(body, [0, -0.08, 0.61], [0.112, 0.112, 0.04], tint, true, 0);
    for (const s of sides) {
      for (let j = 0; j < 3; j++)
        g.box(
          body,
          [s * 0.34, -0.36 + j * 0.07, 0.505 - j * 0.018],
          [0.18, 0.026, 0.05],
          j === 1 ? tint : iron,
          0,
          j === 1,
          1,
        );
      // Escapamentos altos e aros de ombro.
      g.rod(body, [s * 0.7, 0.64, -0.26], [s * 0.82, 1.24, -0.38], 0.09, iron);
      g.add(
        body,
        new T.TorusGeometry(0.105, 0.03, 6, 14)
          .rotateX(Math.PI / 2)
          .translate(s * 0.78, 0.96, -0.325),
        steel,
      );
      g.oval(
        body,
        [s * 0.82, 1.25, -0.38],
        [0.085, 0.045, 0.085],
        tint,
        true,
        1,
      );
      g.ring(body, [s * 1.01, 0.38, 0.59], 0.3, 0.048, trim);
      g.ring(
        body,
        [s * 1.01, 0.38, 0.615],
        0.21,
        0.028,
        tint,
        true,
        Math.PI * 1.35,
        mirrored(s, Math.PI * 1.35, 0.35),
        0,
      );
      // Tassets e placas de quadril.
      g.box(body, [s * 0.56, -0.63, 0.1], [0.26, 0.42, 0.17], shell, s * 0.22);
      g.box(
        body,
        [s * 0.585, -0.63, 0.195],
        [0.042, 0.24, 0.022],
        tint,
        s * 0.22,
        true,
        1,
      );
      const idx = s > 0 ? 1 : 0;
      // Pistões visíveis nos braços e joelheiras.
      g.rod(
        elbows[idx],
        [-s * 0.18, -0.1, 0.08],
        [-s * 0.15, -0.5, 0.3],
        0.05,
        steel,
      );
      g.rod(
        arms[idx],
        [s * 0.12, -0.12, 0.14],
        [s * 0.32, -0.54, 0.14],
        0.052,
        steel,
      );
      g.oval(shins[idx], [0, 0.02, 0.1], [0.235, 0.22, 0.22], trim);
      g.box(
        shins[idx],
        [s * 0.14, 0.02, 0.16],
        [0.05, 0.18, 0.05],
        tint,
        0,
        true,
        2,
      );
    }
    // Cabos do dorso até o eixo da serra.
    g.cable(
      body,
      [
        [0.5, 0.82, -0.3],
        [0.78, 0.62, -0.52],
        [0.46, 0.34, -0.68],
      ],
      0.036,
      iron,
    );
    g.cable(
      body,
      [
        [-0.5, 0.82, -0.3],
        [-0.78, 0.62, -0.52],
        [-0.46, 0.34, -0.68],
      ],
      0.036,
      iron,
    );
    g.cable(
      body,
      [
        [-0.36, 0.7, -0.4],
        [-0.62, 0.4, -0.7],
        [-0.2, 0.1, -0.78],
      ],
      0.019,
      tint,
      true,
      0,
    );
    for (let i = 0; i < 4; i++)
      g.ring(
        bezel,
        [0, 0, 0.012],
        0.372,
        0.02,
        tint,
        true,
        Math.PI * 0.34,
        (i * tau) / 4 + 0.24,
        0,
      );
  }
  // Sentinel: o colosso estufado de carne podre, barriga estourada.
  const rotting =
    k === 0 ? sentinelGore({ g, body, head, jaw, arms, elbows, sway }) : null;
  const weapon = rotting ? rotting.weapon : null;
  const hands = weapon ? sentinelHands(g, elbows, weapon.grip) : null;
  const gear: Weapon | null =
    weapon && hands
      ? { ...weapon, ...hands, reach: REACH, length: SLEDGE, clear: 0.29 }
      : (beast?.weapon ?? null);
  const beam = new T.Vector3(0, 0, -1);
  const emitter = k ? beast!.gaze : new T.Vector3(0, 0.105, 0.307);
  const update = g.finish(body, tint),
    rest = head.position.clone();
  const cycle = dog ? 2.18 : spider ? 2.06 : heavy ? 1.87 : 1.72;
  const state = {
    travel: 0,
    drive: 0,
    attack: -1,
    // 0–1: no golpe, a marreta desce até bater no piso.
    slam: 0,
    corridor: false,
    stunned: false,
    burst: false,
    sprint: false,
    calm: false,
    // 0–1: o quanto a marreta está raspando no chão (alimenta o som).
    scrape: 0,
    // 0–1: o poder do andar está para sair (a onda do Warden e do Arconte).
    omen: 0,
    // 0–1: envelope da voz tocando agora (rosnado/rugido abre a boca).
    voice: 0,
    // Para onde a cabeça aponta além da animação (encenação do menu).
    look: { x: 0, y: 0 },
    // Captura em cena: o roteiro (maul.ts) assume o corpo.
    maul: undefined as { pose: Maul; stage: Stage } | undefined,
  };
  // Quem agarra: mãos, patas da frente, pernas da frente ou foices. O lado +X
  // dele fica à direita de quem está de frente.
  const grip = (i: number): Limb => ({
    joints: [arms[i], elbows[i]],
    tip: i ? hands!.wrist : new T.Vector3(-0.03, -0.72, 0.54),
    bend: new T.Vector3(sides[i], -0.35, -0.2),
  });
  const rig: Rig = {
    root,
    body,
    head,
    neck: k === 4 ? body : head,
    jaw,
    limbs: beast?.limbs ?? { left: grip(0), right: grip(1) },
  };
  // A morte encenada gira estas juntas nos três eixos, e a passada só mexe em
  // um: cada quadro parte da junta em repouso, senão o agarrão fica preso nela.
  const loose = [...rig.limbs.left.joints, ...rig.limbs.right.joints].map(
    (joint) => ({ joint, rest: joint.quaternion.clone() }),
  );
  let clock = 0,
    alert = 0,
    hunt = 0;
  function animate(time: number, act: number, distance: number, turn: number) {
    const dt = T.MathUtils.clamp(time - clock, 0, 0.1);
    clock = time;
    for (const { joint, rest } of loose) joint.quaternion.copy(rest);
    // Patrulha, busca e caçada têm posturas próprias; a troca é suavizada.
    if (!state.corridor || state.calm) {
      alert = 0;
      hunt = 0;
    } else {
      const ease = 1 - Math.exp(-dt * 4.8);
      alert += ((act >= 1 ? 1 : 0) - alert) * ease;
      hunt += ((act === 2 ? 1 : 0) - hunt) * ease;
    }
    const patrol = 1 - alert;
    const urgency = Math.max(0, 1 - distance / 11);
    const t = state.calm ? time * 0.36 : time;
    const a = state.attack,
      attacking = a >= 0;
    const hash = (n: number) =>
      Math.abs(Math.sin(n * 12.9898 + k * 78.233) * 43758.5453) % 1;
    // Cabeça tomba de lado num estalo, fica parada encarando e volta devagar.
    const cockLen = 9,
      cockAt = time / cockLen + k * 0.37,
      cockCycle = Math.floor(cockAt),
      cockSec = (cockAt - cockCycle) * cockLen;
    const cockOn =
      !state.calm && !attacking && !state.stunned && hash(cockCycle + 7) > 0.45;
    const cock = cockOn
      ? (cockSec < 0.1
          ? cockSec / 0.1
          : cockSec < 1.9
            ? 1
            : cockSec < 3.4
              ? 1 - T.MathUtils.smootherstep(cockSec, 1.9, 3.4)
              : 0) *
        (hash(cockCycle + 3) > 0.5 ? 1 : -1) *
        (1 - 0.45 * hunt)
      : 0;
    // Espasmo mecânico breve e ocasional em repouso/patrulha.
    const twitchCycle = Math.floor(t * 0.43 + k * 1.37);
    const twitchPhase = t * 0.43 + k * 1.37 - twitchCycle;
    const twitchHash =
      Math.abs(Math.sin(twitchCycle * 12.9898 + k * 78.233) * 43758.5453) % 1;
    const twitch =
      !state.calm &&
      !attacking &&
      !state.stunned &&
      (state.corridor ? patrol > 0.35 : act === 0) &&
      twitchHash > 0.42 &&
      twitchPhase < 0.075
        ? Math.sin((twitchPhase / 0.075) * Math.PI) *
          (twitchHash > 0.72 ? 1 : -1)
        : 0;
    const phase = (tau * state.travel) / cycle;
    const stride = Math.sin(phase),
      drive = state.corridor ? state.drive : 0;
    const pulse = state.burst ? 1 : 0;
    // Preparação, bote, fechamento e repique. A velocidade da câmera não dita a mordida.
    const beat = [0.71, 0.46, 0.53, 0.49, 0.57, 0.43, 0.82][k];
    const local = a - beat;
    const peak = (offset: number, width: number) =>
      Math.exp(-(((local - offset) / width) ** 2));
    const strike = attacking ? peak(0, 0.083) : 0;
    const wind = attacking ? peak(-0.157, 0.119) : 0;
    const echo = attacking
      ? peak(k === 6 ? -0.44 : k === 0 ? -0.413 : 0.309, 0.067)
      : 0;
    const snap = Math.max(strike, echo * 0.91);
    const wound = wind * (1 - snap);
    const scale = state.calm ? 0.26 : 1;
    const lunge = (snap - 0.68 * wind) * scale;
    const idle = !attacking && (act === 0 || !state.corridor);
    const bite = idle
      ? 0.222 +
        0.044 *
          Math.sin(t * (state.corridor ? 1.6 + 2.2 * hunt : 2.9) + k * 0.62) +
        0.07 * hunt
      : attacking
        ? (0.51 + 0.36 * wind + 0.11 * Math.sin(a * 18)) * (1 - snap)
        : 0.15 + urgency * 0.33 + 0.081 * Math.sin(t * 6) + 0.18 * pulse;
    const step = Math.cos(2 * phase);
    const gait = state.calm ? 0.48 : 1;
    const weight = (heavy ? 0.057 : dog ? 0.043 : 0.036) * gait;
    const sway = drive * stride * (heavy ? 0.067 : 0.092) * gait;
    const breath = Math.sin(t * 3.8 + k) * 0.024;
    body.position.y =
      (dog ? -0.37 : 0) +
      breath +
      drive * (-0.067 - weight * step) +
      (spider ? 0.074 * drive * Math.sin(phase) : 0) -
      (dog ? -0.082 : 0.052) * lunge +
      patrol * (1 - drive) * 0.015 * Math.sin(t * 1.9 + k * 0.8) -
      0.022 * hunt;
    body.position.x =
      sway +
      (attacking ? 0.064 * Math.sin(a * 14 + k) * scale : 0) +
      patrol * (1 - drive) * 0.024 * Math.sin(t * 0.86 + k * 1.7) +
      twitch * 0.018;
    body.position.z =
      (dog && state.corridor ? -0.47 : 0) + 0.088 * lunge + 0.05 * hunt;
    body.position.y -= 0.035 * hunt;
    body.rotation.set(
      (dog ? 0.105 * step * drive * gait : (0.105 + 0.026 * step) * drive) +
        0.071 * lunge +
        0.18 * hunt +
        (spider ? -0.03 : 0.024) * alert * Math.sin(t * 2.05 + k),
      drive * stride * (heavy ? 0.116 : 0.157) + turn * 0.24 + twitch * 0.02,
      -turn * 0.23 + stride * drive * 0.081 + twitch * 0.022,
    );
    if (k === 0) {
      // Colosso: o peso troca de perna a cada passo, o tronco rola e torce
      // ao contrário da passada e afunda no apoio.
      body.rotation.z += 0.075 * stride * drive * gait;
      body.rotation.y -= 0.06 * Math.cos(phase) * drive * gait;
      body.position.y -= 0.03 * Math.abs(stride) * drive;
      body.position.x += 0.05 * stride * drive * gait;
    }
    head.rotation.x =
      -body.rotation.x * 0.65 +
      0.029 * step * drive * gait +
      (dog ? 0.23 : 0.16) * lunge -
      0.068 * wind * scale +
      0.05 * alert * Math.sin(t * 2.1 + k * 0.9) -
      0.045 * hunt +
      twitch * 0.05;
    head.rotation.y =
      -body.rotation.y * 0.82 -
      turn * 0.25 +
      (attacking ? 0.14 * Math.sin(a * 13 + k) * scale : 0) +
      patrol *
        (state.corridor ? 0.17 : 0.07) *
        Math.sin(t * (state.corridor ? 1.25 : 1.7) + k * 0.93) +
      twitch * 0.045 -
      cock * 0.12;
    head.rotation.z =
      (k === 3
        ? -0.137 +
          (state.calm
            ? 0
            : 0.097 *
              (Math.sin(t * 8.7) + 0.25 * Math.sin(t * 17)) *
              (1 - 0.65 * alert))
        : k === 2
          ? 0.117 * Math.sin(t * 2)
          : 0) +
      0.19 * lunge * (k % 2 ? 1 : -1) -
      0.54 * body.rotation.z +
      0.05 * hunt * Math.sin(t * 5.2 + k) +
      twitch * 0.13 +
      cock * 0.75;
    // Rosnando, a boca abre com o som e treme; a cabeça joga para trás.
    const voiced = state.voice * (state.calm ? 0.4 : 1);
    const howl =
      voiced * (0.86 + 0.09 * Math.sin(t * 31) + 0.06 * Math.sin(t * 13.7));
    head.rotation.x += state.look.y - 0.13 * voiced;
    head.rotation.y += state.look.x;
    // Dobradiça transversal atrás da arcada. O desvio do Mímico fica no pescoço.
    jaw.rotation.x = T.MathUtils.clamp(
      Math.max(
        bite * (dog ? 0.79 : heavy ? 1.02 : 0.926),
        howl * (dog ? 0.7 : heavy ? 0.92 : 0.8),
      ),
      0.075,
      (dog ? 0.56 : heavy ? 0.68 : 0.635) + 0.26 * voiced,
    );
    const floor = root.matrixWorld.elements[13] - 1.52;
    if (rotting) slobber(rotting.spit, jaw, t, voiced, floor);
    if (beast) slobber(beast.spit, jaw, t, voiced, floor);
    arms.forEach((arm, i) => {
      const s = sides[i],
        load = gear && i === 1,
        swing = -s * Math.cos(phase) * drive * (load ? 0.3 : 1);
      arm.rotation.x =
        -0.14 +
        0.62 * swing -
        0.753 * snap -
        0.074 * wind -
        0.29 * hunt -
        0.055 * alert * Math.sin(t * 4.6 + i * 1.9 + k) +
        twitch * (i ? -0.08 : 0.11);
      arm.rotation.z =
        s *
        (0.064 +
          0.137 * drive +
          0.23 * wind -
          0.31 * snap +
          0.14 * hunt +
          0.04 * alert * Math.sin(t * 2.3 + k));
      elbows[i].rotation.x =
        -0.09 -
        0.194 * drive +
        0.144 * swing -
        0.35 * wind -
        (k === 2 ? 0.28 : 0.18) * hunt +
        0.05 * alert * Math.sin(t * 3.1 + i);
      arm.rotation.y =
        s * (0.26 * wind - 0.4 * snap - 0.12 * drive - 0.08 * hunt);
      if (k === 2 || k === 3)
        arm.rotation.x -= 0.25 * (1 + s * Math.sin(t * 7)) * wind;
      if (load) {
        // Carrega peso: braço pende reto; no bote ergue acima da cabeça e
        // desce com tudo.
        arm.rotation.x += 0.2 - 2.3 * wind * (1 - snap) + 0.35 * snap;
        arm.rotation.z = 0.05 + 0.25 * wind;
        // Cotovelo dobrado: o punho não pode encostar no piso.
        elbows[i].rotation.x =
          -0.36 - 0.26 * hunt - 0.2 * wind * (1 - snap) + 0.12 * snap;
      }
    });
    const maul = state.maul,
      now: Beat = {
        t,
        dt,
        phase,
        drive,
        alert,
        hunt,
        snap,
        wind: wound,
        voice: voiced,
        calm: state.calm,
        stunned: state.stunned,
        omen: state.omen,
        floor,
        travel: state.travel,
        cycle,
        kill: maul,
      },
      // O cachorro reparte o olhar pelo pescoço: ele vem depois.
      early = !!maul && k > 1;
    if (maul) {
      if (early) beast?.flex(now);
      brace(rig, maul.pose, maul.stage);
      // Parte de cotovelos abertos: as mãos chegam pelos lados, não pela frente
      // do rosto.
      arms.forEach((arm, i) => {
        const { w } = i ? maul.pose.right : maul.pose.left;
        arm.rotation.x = T.MathUtils.lerp(arm.rotation.x, -0.5, w);
        arm.rotation.y = T.MathUtils.lerp(arm.rotation.y, 0, w);
        arm.rotation.z = T.MathUtils.lerp(arm.rotation.z, sides[i] * 1.25, w);
        elbows[i].rotation.x = T.MathUtils.lerp(elbows[i].rotation.x, -1.1, w);
      });
      if (arms.length) seize(rig, maul.pose, maul.stage);
    }
    if (gear)
      state.scrape = wield(gear, root, body, {
        t,
        drive: state.drive,
        wind,
        snap,
        slam: state.slam,
        attacking,
        tool: maul?.pose.tool,
        twist: maul?.pose.twist,
        stage: maul?.stage,
      });
    // A mão livre abre quando ele caça e crispa no golpe.
    hands?.curl(
      T.MathUtils.clamp(
        0.42 +
          0.05 * Math.sin(t * 1.3) -
          0.24 * hunt -
          0.3 * wind +
          0.45 * snap +
          0.12 * twitch,
        0,
        1,
      ),
    );
    legs.forEach((p, i) => {
      // Cinemática inversa no plano da passada. O pé recua à velocidade do solo no apoio.
      const rear = dog && i % 2 === 1;
      const u =
        (state.travel / cycle + (dog ? [0, 0.51, 0.5, 0.01][i] : i * 0.5)) % 1;
      const swing = Math.max(0, 2 * u - 1);
      const lift = Math.sin(Math.PI * swing) ** 2;
      // A velocidade do pé casa nos dois contatos com o piso.
      const forward =
        u < 0.5
          ? 0.25 - u
          : -0.25 - 0.5 * swing + swing * swing * (3 - 2 * swing);
      const z = forward * cycle * drive;
      const shin = shins[i],
        foot = paws[i],
        hip = shin.position,
        ankle = foot.position;
      const h = Math.hypot(hip.y, hip.z),
        l = Math.hypot(ankle.y, ankle.z);
      const dy =
        1.415 +
        body.position.y +
        p.position.y +
        p.position.x * body.rotation.z -
        p.position.z * body.rotation.x -
        (dog ? 0.018 * drive : 0) -
        0.236 * lift * drive;
      const dz = z + 0.035;
      const angle =
        (dog && !rear ? -1 : 1) *
        Math.acos(
          T.MathUtils.clamp(
            (dy * dy + dz * dz - h * h - l * l) / (2 * h * l),
            -0.99,
            0.996,
          ),
        );
      const thigh =
        Math.atan2(dz, dy) +
        Math.atan2(l * Math.sin(angle), h + l * Math.cos(angle));
      p.rotation.x = Math.atan2(hip.z, -hip.y) - thigh - body.rotation.x;
      if (dog && attacking)
        p.rotation.x += rear ? 0.56 * snap : -0.89 * snap + 0.48 * wind;
      shin.rotation.x =
        Math.atan2(ankle.z, -ankle.y) - Math.atan2(hip.z, -hip.y) + angle;
      foot.rotation.x =
        -p.rotation.x - shin.rotation.x - body.rotation.x + 0.35 * lift * drive;
    });
    tail.rotation.y =
      (dog ? 0.44 : 0.52) *
        Math.sin(t * (dog ? 5.4 + 2.2 * hunt : 4 - 0.8 * hunt) + k) *
        (1 - 0.3 * hunt) -
      turn * 0.42;
    tail.rotation.x =
      0.139 * Math.cos(t * (8 + 2.4 * hunt)) + step * drive * 0.18 + 0.1 * hunt;
    // Serra das costas e mira em volta do olho.
    bezel.rotation.z = -t * 1.82 - a * 4;
    wheel.rotation.z = t * 1.19 + a * 4;
    for (const swing of sways) {
      const wave = t * swing.speed * (1 + 0.7 * hunt) + swing.phase;
      const lean =
        swing.x * Math.sin(wave) * (1 + 0.6 * alert + 0.9 * hunt) +
        swing.step * stride * drive -
        swing.walk * 3 * body.rotation.x;
      // O que tem carne atrás encosta nela em vez de atravessar.
      swing.p.rotation.x =
        lean > 0 && swing.behind < Infinity
          ? swing.behind * Math.tanh(lean / swing.behind)
          : lean;
      swing.p.rotation.y = swing.y * Math.sin(wave * 0.73 + 1.1);
      swing.p.rotation.z = swing.z * Math.cos(wave * 1.21) * (1 + 0.5 * hunt);
    }
    if (k === 4 && state.stunned && !state.calm)
      body.position.x += 0.04 * Math.sin(t * 65);
    if (beast) {
      if (!early) beast.flex(now);
      if (maul && !arms.length) seize(rig, maul.pose, maul.stage);
      beast.settle?.(now);
      if (beast.drag) state.scrape = beast.drag();
    }
    // Lâmpada queimando: cada canal pisca com falhas e assimetria, deixando
    // metade do rosto na sombra em vez de um neon constante.
    const deadEye = 1 + (k % 3);
    const lamp = (i: number) => {
      const seed = k * 13.7 + i * 7.3;
      if (state.calm)
        return (
          (i === deadEye ? 0.38 : 0.68) +
          0.07 * Math.sin(time * 0.8 + i * 0.9 + k)
        );
      const speed = 9.5 + 7.5 * alert + 6 * hunt + (k === 3 ? 6 : 0);
      const tick = Math.floor(t * speed + seed);
      const h =
        (((Math.sin(tick * 12.9898 + seed * 78.233) * 43758.5453) % 1) + 1) % 1;
      const surge =
        0.5 + 0.5 * Math.sin(t * (2.1 + 1.5 * alert) + i * 1.7 + k * 0.6);
      let value = 0.62 + 0.5 * surge + 0.07 * Math.sin(t * 57 + seed);
      if (h < 0.14 + 0.1 * hunt) value *= 0.06 + h * 1.7;
      if (i === deadEye)
        value *= 0.16 + 0.12 * surge + 0.05 * Math.abs(Math.sin(t * 53 + seed));
      else if (i > 0 && h > 0.78 - 0.12 * alert) value *= 0.22;
      return Math.max(0.015, value);
    };
    update((i) => {
      const l = lamp(i);
      if (state.calm) return l;
      if (k === 6 && act === 2) {
        const u = (((t * 8 + 7 - i) % 7) + 7) % 7;
        const wave = u < 2 ? Math.sin((u / 2) * Math.PI) : 0;
        return (0.39 + 2.61 * wave * wave) * (0.45 + 0.55 * l);
      }
      if (k === 3 && i) {
        const wave = 0.5 + 0.5 * Math.sin(t * 49 + i * 1.1);
        return (0.067 + 1.673 * wave * wave * wave) * (0.35 + 0.65 * l);
      }
      return l * (0.92 + 0.16 * alert + 0.1 * hunt);
    });
  }
  return {
    root,
    head,
    beam,
    animate,
    state,
    opticalOrigin: (target: T.Vector3) =>
      head.localToWorld(target.copy(emitter)),
    cycle,
    rooted: !!beast?.rooted,
    /** Altura dos olhos no corpo montado, para enquadrar o menu. */
    eyeY: rest.y - (dog ? 0.37 : 0),
  };
}
