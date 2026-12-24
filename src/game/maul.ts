// Roteiro das sete mortes: o que a câmera, a lanterna e o corpo do Firewall
// fazem em cada instante da captura. Lógica pura (sem Three.js nem DOM).
//
// Espaço da cena: Kai de pé na origem, x à direita dela, y para cima e z para a
// frente, na direção do Firewall. O tempo é o de capture.ts.
import { CAPTURE } from "./capture.ts";

/** Alvo no espaço da cena, com o quanto ele manda (0–1). */
export interface Goal {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface Maul {
  /** Olhos da Kai. `look` é o quanto ela encara o rosto dele. */
  cam: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    roll: number;
    look: number;
  };
  /** Força da lanterna. */
  torch: number;
  /** Lanterna fora da mão, apontada para o rosto dele. */
  lamp?: { x: number; y: number; z: number };
  foe: {
    x: number;
    /** Altura a partir do piso (0: de pé). */
    y: number;
    z: number;
    roll: number;
    lean: number;
    /** Passada, 0–1. */
    drive: number;
    seen: boolean;
  };
  /** Onde o rosto dele vai parar; em w = 1 o corpo inteiro acompanha. */
  face: Goal;
  /** Giro do rosto somado ao olhar: aceno, negação e tombo. */
  head: { x: number; y: number; z: number };
  /** Boca, em radianos. */
  jaw: number;
  /** Mãos (ou patas, ou foices) à direita e à esquerda da Kai. */
  right: Goal;
  left: Goal;
  /** Só o Sentinel: para onde a cabeça da marreta aponta a partir do punho. */
  hammer: Goal;
  /** Só o Vigia: tamanho da íris. */
  iris: number;
}

type Curve = "smooth" | "in" | "out" | "line" | "cut";
type Key = readonly [at: number, value: number, curve?: Curve];

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const shape: Record<Curve, (k: number) => number> = {
  smooth: (k) => k * k * (3 - 2 * k),
  // Acelera até bater.
  in: (k) => k * k * k,
  // Chega forte e assenta.
  out: (k) => 1 - (1 - k) ** 3,
  line: (k) => k,
  cut: (k) => (k < 1 ? 0 : 1),
};
/** Valor em `t`; a curva de cada marca é a do trecho que chega nela. */
export function run(t: number, ...keys: Key[]): number {
  let [at, value] = keys[0];
  if (t <= at) return value;
  for (const [next, goal, curve = "smooth"] of keys.slice(1)) {
    if (t < next)
      return value + (goal - value) * shape[curve]((t - at) / (next - at));
    at = next;
    value = goal;
  }
  return value;
}
/** Pancada: sobe na hora e some, para trancos e mordidas. */
const jolt = (t: number, at: number, decay: number) =>
  t < at ? 0 : Math.exp(-(t - at) * decay);
const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

export const EYE = 1.66;

function still(): Maul {
  return {
    cam: { x: 0, y: EYE, z: 0, yaw: 0, pitch: 0, roll: 0, look: 1 },
    torch: 1,
    foe: { x: 0, y: 0, z: 2.6, roll: 0, lean: 0, drive: 0, seen: true },
    face: { x: 0, y: EYE, z: 0.8, w: 0 },
    head: { x: 0, y: 0, z: 0 },
    jaw: 0.1,
    right: { x: 0.3, y: EYE, z: 0.2, w: 0 },
    left: { x: -0.3, y: EYE, z: 0.2, w: 0 },
    hammer: { x: 0, y: 1, z: 0.4, w: 0 },
    iris: 1,
  };
}
const put = (g: Goal, x: number, y: number, z: number, w: number) => {
  g.x = x;
  g.y = y;
  g.z = z;
  g.w = w;
};

/** O rosto a `d` metros dos olhos dela, com desvio lateral e de altura. */
const near = (p: Maul, d: number, w: number, x = 0, y = 0) =>
  put(p.face, p.cam.x + x, p.cam.y + y, p.cam.z + d, w);
/** As duas mãos em volta da cabeça dela. */
const clasp = (p: Maul, gap: number, y: number, z: number, w: number) => {
  put(p.right, p.cam.x + gap, p.cam.y + y, p.cam.z + z, w);
  put(p.left, p.cam.x - gap, p.cam.y + y, p.cam.z + z, w);
};

const end = CAPTURE.cut;
/** Marcas que o som e a imagem dividem, por andar. */
export const beats = {
  sentinel: { swing: 0.37, hit: 0.56, floor: 0.86, last: end },
  hound: { leap: 0.6, hit: 0.78, floor: 1, bites: [1.14, 1.42] },
  warden: { above: 0.14, drop: 0.32, land: 0.5, hit: 0.86, snap: 1.72 },
  mimic: { off: [0.28, 0.56, 0.8], hit: 0.92 },
  watcher: { lit: 0.52, drop: 0.79, hit: 0.95, gulp: 1.56 },
  reaper: { close: 0.5, hit: 0.62, floor: 1.02, gulp: 1.6 },
  archon: { pull: 0.16, hit: 1.1, open: 1.5, lunge: 1.74 },
} as const;

type Act = (p: Maul, t: number) => void;

/** A marreta derruba a Kai; ele se debruça sobre ela e desce a segunda. */
const sentinel: Act = (p, t) => {
  const b = beats.sentinel,
    c = p.cam,
    down = run(t, [b.hit, 0], [b.floor, 1, "in"]);
  c.y = EYE - 1.26 * down;
  c.z = -0.45 * run(t, [b.hit, 0], [b.floor, 1, "out"]);
  c.roll =
    run(t, [b.hit, 0], [0.68, 1.05, "out"], [0.92, 0.5], [1.3, 0.3]) +
    0.1 * jolt(t, b.floor, 12) * Math.sin(t * 60);
  c.yaw = run(t, [b.hit, 0], [0.64, -0.75, "out"], [1.02, 0]);
  c.pitch = run(t, [b.hit, 0], [0.7, -0.4, "out"], [1.02, 0]);
  c.look = run(t, [b.hit, 1], [0.6, 0.15, "line"], [1.02, 1]);
  const drop = run(t, [b.hit, 0], [b.floor, 1, "in"]);
  if (t > b.hit)
    p.lamp = {
      x: -0.2 - 0.4 * drop,
      y: 1.4 - 1.28 * drop,
      z: 0.1 + 0.35 * drop,
    };
  p.foe.z = run(t, [0.05, 3], [b.swing, 2.25, "line"], [1, 2.25], [1.4, 1.95]);
  p.foe.drive = run(t, [0.05, 0.9], [b.swing, 0.9], [b.hit, 0]);
  p.foe.lean = run(
    t,
    [0.2, -0.1],
    [b.swing, -0.22],
    [b.hit, 0.42, "in"],
    [0.9, 0.2],
    [1.3, 0.5],
    [1.66, 0.24],
    [end, 0.6, "in"],
  );
  // Rosto a rosto, com ela no chão, antes da segunda marretada.
  near(
    p,
    1.15,
    run(t, [0.95, 0], [1.34, 1], [1.56, 1], [1.7, 0.7]),
    0.06,
    0.82,
  );
  p.jaw = run(
    t,
    [0.1, 0.75],
    [b.hit, 0.3, "in"],
    [1, 0.2],
    [1.3, 0.95],
    [end, 0.7],
  );
  p.head.z = 0.32 * run(t, [0.95, 0], [1.3, 1]) + 0.03 * Math.sin(t * 47);
  // Marreta: está na mão que fica à direita dela.
  const up = run(
      t,
      [b.swing, 1],
      [b.hit, 0, "in"],
      [1.32, 0],
      [1.66, 1],
      [end, 0, "in"],
    ),
    held = run(t, [b.hit, 1], [0.8, 0], [1.3, 0], [1.5, 1]);
  put(
    p.right,
    0.3 + (t < 1 ? 0.5 : 0.95) * up + c.x,
    c.y + 0.12 + (t < 1 ? 0.75 : 1.5) * up,
    c.z + (t < 1 ? 1.46 : 1.12) + 0.6 * up,
    held,
  );
  put(p.hammer, -0.28 + 0.6 * up, -0.1 + 1.05 * up, -1 + 1.15 * up, held);
  // A outra mão se apoia ao lado do corpo dela.
  put(p.left, -1.25, 0.12, c.z + 1.35, run(t, [0.95, 0], [1.3, 1]));
};

/** Vem a galope no escuro, salta, derruba e sacode a presa. */
const hound: Act = (p, t) => {
  const b = beats.hound,
    c = p.cam,
    fall = run(t, [b.hit, 0], [b.floor, 1, "in"]),
    [first, second] = b.bites,
    shake = run(t, [first, 0], [first + 0.05, 1], [1.62, 1], [1.7, 0]),
    whip = Math.sin((t - first) * 33) * shake;
  c.y = EYE - 1.28 * fall;
  c.z = -1.15 * run(t, [b.hit, 0], [1.1, 1, "out"]);
  c.roll = run(t, [b.hit, 0], [0.88, -0.6, "out"], [1.1, 0.12]) + 0.26 * whip;
  c.x = 0.07 * whip;
  c.yaw = -0.2 * jolt(t, b.hit, 9) + 0.09 * whip;
  c.pitch = 0.5 * jolt(t, b.hit, 7);
  // Falhas da lanterna durante a corrida: ele chega aos saltos.
  p.torch = t < 0.6 && Math.sin(t * 71) > 0.72 ? 0.05 : 1;
  if (t > b.hit)
    p.lamp = { x: 0.62, y: EYE - 1.5 * fall, z: 0.05 - 0.85 * fall };
  p.foe.z = run(t, [0.05, 7], [b.leap, 2.4, "line"], [b.hit, 1.5, "line"]);
  p.foe.x = run(t, [0.05, 0.8], [0.34, -0.5], [b.leap, 0]);
  p.foe.drive = run(t, [b.leap, 1], [b.hit, 0]);
  const gulp = run(t, [1.66, 0], [end, 1, "in"]);
  near(
    p,
    run(
      t,
      [b.hit, 0.8],
      [first - 0.08, 1.02],
      [first, 0.78, "in"],
      [1.62, 0.84],
    ) -
      0.22 * gulp,
    run(t, [b.leap, 0], [b.hit, 1, "in"]),
    0.16 * whip,
    0.1 + 0.3 * fall - 0.3 * gulp,
  );
  // Focinho para cima: quem está embaixo vê a goela.
  p.head.x = -0.42 * run(t, [b.leap, 0], [b.hit, 1]);
  p.head.y = 0.34 * whip;
  p.head.z = -0.5 * whip + 0.25 * fall;
  // Abre, fecha na mordida e segura enquanto sacode.
  p.jaw = run(
    t,
    [0.1, 0.35],
    [b.leap, 0.5],
    [b.hit, 1.05],
    [first - 0.06, 1.05],
    [first, 0.24, "in"],
    [second - 0.14, 0.3],
    [second - 0.05, 0.95],
    [second, 0.22, "in"],
    [1.6, 0.28],
    [1.74, 1.15],
  );
  clasp(p, 0.52, -0.24, 0.24, run(t, [b.leap, 0], [b.hit, 1]));
};

/** Corredor vazio, um ruído em cima, e ele cai na frente dela. */
const warden: Act = (p, t) => {
  const b = beats.warden,
    c = p.cam,
    lift = run(t, [0.94, 0], [1.34, 1]),
    grind = run(t, [1.2, 0], [b.snap, 1]);
  c.y = EYE + 0.5 * lift - 0.07 * jolt(t, b.land, 11);
  c.z = 0.2 * lift;
  c.look = run(t, [b.land - 0.06, 0], [b.land + 0.12, 1]);
  c.pitch = run(t, [b.above, 0], [b.drop - 0.02, 0.5], [b.land, 0.15]);
  c.roll =
    0.05 * grind * Math.sin(t * 91) +
    run(t, [b.snap, 0], [b.snap + 0.07, 1.25, "in"]);
  // Entra por cima do forro, já em queda.
  p.foe.seen = t > b.drop - 0.03;
  p.foe.y = run(t, [b.drop, 2.7], [b.land, -0.3, "in"], [0.74, 0, "out"]);
  p.foe.z = 1.55;
  p.foe.lean = run(t, [b.land, 0.5], [0.76, 0.1]);
  near(
    p,
    run(t, [b.hit, 1.05], [1.3, 0.98], [b.snap, 0.86], [end, 0.4, "in"]),
    run(t, [0.68, 0], [b.hit, 1]),
    0,
    0.05,
  );
  p.head.z = 0.4 * run(t, [0.9, 0], [1.4, 1]) + 0.04 * grind * Math.sin(t * 57);
  p.jaw = run(
    t,
    [0.5, 0.1],
    [0.8, 0.2],
    [1.36, 0.8],
    [b.snap, 0.95],
    [end, 1.1],
  );
  // Segura a cabeça dela dos dois lados e aperta.
  const open = run(t, [0.52, 1], [b.hit, 0, "in"]);
  clasp(
    p,
    0.36 + 0.7 * open - 0.12 * grind,
    -0.02 + 0.5 * open,
    0.34 + 0.2 * open,
    run(t, [0.52, 0], [0.7, 1]),
  );
};

/** Cada vez que a lanterna pisca ele está em outro lugar. */
const mimic: Act = (p, t) => {
  const b = beats.mimic,
    c = p.cam,
    [a, d, e] = b.off,
    dark = (at: number, len: number) => t >= at && t < at + len;
  // Dali em diante o corpo pula de pose em pose, sem passar pelo meio.
  const step = Math.floor((t - b.hit) * 13),
    wild = t >= b.hit;
  p.torch =
    dark(a, 0.1) || dark(d, 0.1) || dark(e, 0.12)
      ? 0
      : wild && noise(step + 40) > 0.62
        ? 0.25
        : 1;
  c.yaw = run(t, [d + 0.08, 0], [e, -0.34], [b.hit, -0.1]);
  c.look = t < d ? 0.8 : wild ? 1 : 0;
  p.foe.seen = t < d + 0.05 || t >= b.hit - 0.02;
  if (t < a + 0.05) {
    p.foe.z = 5.4;
    p.head.z = 0.75;
  } else {
    p.foe.z = 3.1;
    p.head.z = -1.05;
    p.jaw = 0.5;
  }
  if (!wild) return;
  const gulp = run(t, [1.7, 0], [end, 1, "in"]);
  p.foe.z = 1.4;
  near(
    p,
    0.94 +
      0.12 * noise(step + 3) -
      0.1 * clamp((t - b.hit) * 1.6) -
      0.45 * gulp,
    1,
    0.13 * noise(step) * (1 - gulp),
    0.05 + 0.07 * noise(step + 9) * (1 - gulp),
  );
  // Começa de cabeça para baixo.
  p.head.z = step < 2 ? 2.7 : 1.1 * noise(step + 17);
  p.head.x = 0.16 * noise(step + 23);
  p.jaw = 0.72 + 0.42 * Math.abs(noise(step + 5)) + 0.2 * gulp;
  clasp(p, 0.38 + 0.07 * noise(step + 31), -0.05, 0.34, 1);
  c.roll = 0.12 * noise(step + 51) + 0.03 * Math.sin(t * 73);
};

/** Um olho aceso no escuro do teto; quando a luz volta, ele já está caindo. */
const watcher: Act = (p, t) => {
  const b = beats.watcher,
    c = p.cam,
    grip = run(t, [b.drop, 0], [b.hit, 1]);
  p.torch =
    t < b.lit
      ? 0
      : t < b.lit + 0.05 || (t > b.lit + 0.1 && t < b.lit + 0.14)
        ? 0.35
        : 1;
  c.look = run(t, [0.12, 0], [0.42, 0.92], [b.hit, 1]);
  c.z = -0.22 * run(t, [b.hit, 0], [1.2, 1, "out"]);
  c.pitch = 0.12 * jolt(t, b.hit, 8);
  // Pendurado: pernas no forro, cabeça para baixo.
  p.foe.y = 1.12;
  p.foe.z = run(t, [0.1, 2.5], [b.drop, 2.1]);
  p.foe.roll = Math.PI * run(t, [b.hit, 1], [1.5, 0.12], [end, -0.2]);
  near(
    p,
    run(t, [b.hit, 1], [1.1, 1.12], [b.gulp, 0.98], [end, 0.42, "in"]),
    run(t, [b.drop, 0], [b.hit, 1, "in"]),
  );
  // Fecha até virar um ponto e abre inteira para engolir.
  p.iris = run(
    t,
    [b.lit, 1],
    [b.lit + 0.1, 0.5],
    [b.hit, 0.32],
    [1.42, 0.3],
    [b.gulp + 0.12, 1.7],
  );
  // As pernas cercam a Kai e giram junto com ele.
  const cos = 0.9 * Math.cos(p.foe.roll),
    sin = 0.9 * Math.sin(p.foe.roll);
  put(p.right, c.x + cos, c.y + sin - 0.1, c.z + 0.25, grip);
  put(p.left, c.x - cos, c.y - sin - 0.1, c.z + 0.25, grip);
};

/** As duas foices se fecham no pescoço; a cabeça cai olhando para ele. */
const reaper: Act = (p, t) => {
  const b = beats.reaper,
    c = p.cam,
    fall = run(t, [0.74, 0], [b.floor, 1, "in"]),
    bounce =
      t > b.floor
        ? Math.abs(Math.sin((t - b.floor) * 13)) * jolt(t, b.floor, 9)
        : 0;
  c.y = EYE - 1.44 * fall + 0.13 * bounce;
  c.x = 0.25 * run(t, [0.74, 0], [1.2, 1]);
  c.z = -0.2 * fall;
  // Um instante parada antes de escorregar.
  c.roll = run(t, [0.66, 0], [0.76, 0.1], [b.floor, 1.95, "in"], [1.24, 1.3]);
  c.pitch = run(t, [0.74, 0], [0.92, -0.5], [1.16, 0]);
  c.look = run(t, [0.7, 1], [0.86, 0.3], [1.2, 1]);
  if (t > 0.74) p.lamp = { x: -0.45, y: EYE - 1.52 * fall, z: 0.1 };
  p.foe.z = run(t, [0.05, 2.7], [b.close, 1.9], [b.hit, 1.4, "in"], [1.1, 1.8]);
  p.foe.y = run(t, [0.05, -0.2], [b.close, 0.25], [b.hit, 0, "in"]);
  // Desce até o chão atrás dela, fareja e abocanha.
  near(
    p,
    run(t, [1.36, 1.12], [b.gulp, 0.86], [end, 0.36, "in"]),
    run(t, [1, 0], [1.34, 1]),
    0,
    run(t, [1.36, 0.3], [end, 0.06]),
  );
  p.head.z =
    run(t, [1, 0], [1.4, -0.7]) +
    0.05 * Math.sin(t * 43) * run(t, [1.36, 0], [b.gulp, 1]);
  p.jaw = run(
    t,
    [0.05, 0.2],
    [b.close, 0.85],
    [b.hit, 0.15, "in"],
    [1.1, 0.2],
    [1.44, 0.35],
    [b.gulp + 0.05, 0.95, "out"],
    [end, 1.1],
  );
  const shut = run(t, [b.close, 0], [b.hit, 1, "in"]),
    away = run(t, [0.76, 0], [1.04, 1]),
    prop = run(t, [1.1, 0], [1.4, 1]);
  // Cruzam na frente dos olhos dela, na altura do pescoço, e se abrem.
  const sweep = (side: number, y: number, z: number) =>
    [
      side * (1.7 - 2.75 * shut),
      2.7 - (2.7 - y) * shut,
      1.5 - (1.5 - z) * shut,
    ] as const;
  put(p.left, ...sweep(-1, 1.5, 0.5), 1 - away);
  if (t < 1.1) put(p.right, ...sweep(1, 1.42, 0.62), 1 - away);
  else put(p.right, c.x + 0.95, 0.02, c.z + 0.5, prop);
};

/** Arrasta a Kai pelo corredor sem encostar, encara em silêncio e abre. */
const archon: Act = (p, t) => {
  const b = beats.archon,
    c = p.cam,
    pull = run(t, [b.pull, 0], [b.hit, 1, "in"]),
    gulp = run(t, [b.lunge, 0], [end, 1, "in"]),
    rage = run(t, [b.open, 0], [b.open + 0.06, 1]);
  p.foe.z = 5.6;
  c.z = 4 * pull;
  c.y = EYE + 0.45 * run(t, [b.pull, 0], [0.8, 1]);
  c.roll =
    0.09 * Math.sin(t * 9) * (1 - pull) * run(t, [b.pull, 0], [0.4, 1]) +
    0.05 * rage * Math.sin(t * 77);
  c.pitch = -0.1 * jolt(t, b.hit, 9);
  p.torch = run(t, [b.pull, 1], [0.9, 0.7]);
  near(
    p,
    run(t, [b.hit, 1.25], [b.open, 1.1], [b.open + 0.07, 0.98, "out"]) -
      0.5 * gulp,
    run(t, [0.85, 0], [b.hit, 1]),
    0,
    0.06,
  );
  p.head.z =
    run(t, [b.hit, 0], [b.open, 0.34]) + 0.06 * rage * Math.sin(t * 61);
  p.head.y = 0.09 * rage * Math.sin(t * 49);
  p.jaw = run(
    t,
    [0.05, 0.3],
    [0.9, 0.12],
    [b.open, 0.08],
    [b.open + 0.07, 0.95, "out"],
    [end, 1.1],
  );
  // Braços abertos que se fecham em volta dela.
  const open = run(t, [0.9, 1], [b.hit, 0, "in"]);
  put(
    p.right,
    c.x + 0.42 + 1.1 * open,
    c.y - 0.02 + 0.4 * open,
    c.z + 0.3 + (5.1 - c.z - 0.3) * open,
    1,
  );
  put(
    p.left,
    c.x - 0.42 - 1.1 * open,
    c.y - 0.02 + 0.4 * open,
    c.z + 0.3 + (5.1 - c.z - 0.3) * open,
    1,
  );
};

const acts: readonly Act[] = [
  sentinel,
  hound,
  warden,
  mimic,
  watcher,
  reaper,
  archon,
];

/** Pose da captura no andar `floor`, `t` segundos depois da espera. */
export function maul(floor: number, t: number, calm = false): Maul {
  const p = still();
  // Movimento reduzido: ele parado à frente dela, sem bote, tranco ou piscada.
  if (calm) {
    p.jaw = 0.4;
    p.foe.z = 2.7;
    return p;
  }
  (acts[floor] ?? sentinel)(p, Math.max(CAPTURE.start, Math.min(t, end)));
  return p;
}

/** Quando o sangue bate na lente. */
export const wounds: readonly number[] = [
  beats.sentinel.hit,
  beats.hound.bites[0],
  beats.warden.snap + 0.05,
  1.2,
  end - 0.06,
  beats.reaper.hit,
  end - 0.07,
];

/** Ruídos da cena. "roar" é a voz do próprio Firewall; "scream", o grito. */
export type Blow =
  | "scream"
  | "roar"
  | "growl"
  | "step"
  | "paw"
  | "swing"
  | "slam"
  | "body"
  | "crunch"
  | "bite"
  | "blade"
  | "bulb"
  | "creak"
  | "breath"
  | "ring";

/** Trilha de cada morte, na mesma contagem de tempo da imagem. */
export const blows: readonly (readonly (readonly [number, Blow])[])[] = [
  [
    [0.08, "roar"],
    [0.12, "step"],
    [0.36, "step"],
    [beats.sentinel.swing, "swing"],
    [beats.sentinel.hit, "slam"],
    [beats.sentinel.hit, "scream"],
    [beats.sentinel.hit + 0.01, "crunch"],
    [beats.sentinel.hit + 0.08, "ring"],
    [beats.sentinel.floor, "body"],
    [1.12, "growl"],
    [1.72, "swing"],
    [end - 0.02, "slam"],
    [end - 0.01, "crunch"],
  ],
  [
    ...[0.08, 0.17, 0.27, 0.36, 0.45, 0.54].map(
      (at) => [at, "paw"] as [number, Blow],
    ),
    [0.1, "growl"],
    [beats.hound.leap, "swing"],
    [beats.hound.hit, "scream"],
    [beats.hound.hit, "slam"],
    [beats.hound.floor, "body"],
    [beats.hound.bites[0], "bite"],
    [beats.hound.bites[1], "bite"],
    [end - 0.04, "bite"],
    [end - 0.03, "crunch"],
  ],
  [
    [beats.warden.above, "creak"],
    [beats.warden.drop, "swing"],
    [beats.warden.land, "slam"],
    [beats.warden.hit, "scream"],
    [beats.warden.hit, "body"],
    [1.24, "creak"],
    [1.48, "creak"],
    [beats.warden.snap + 0.03, "crunch"],
    [end - 0.03, "bite"],
  ],
  [
    [beats.mimic.off[0], "bulb"],
    [beats.mimic.off[0] + 0.1, "bulb"],
    [beats.mimic.off[1], "bulb"],
    [beats.mimic.off[1] + 0.1, "bulb"],
    [beats.mimic.off[1] + 0.12, "breath"],
    [beats.mimic.off[2], "bulb"],
    [beats.mimic.hit, "scream"],
    [beats.mimic.hit, "slam"],
    [1.2, "crunch"],
    [1.46, "crunch"],
    [end - 0.04, "bite"],
  ],
  [
    [0.12, "creak"],
    [0.34, "creak"],
    [beats.watcher.lit, "bulb"],
    [beats.watcher.drop, "swing"],
    [beats.watcher.hit, "scream"],
    [beats.watcher.hit, "slam"],
    [1.32, "breath"],
    [beats.watcher.gulp, "roar"],
    [end - 0.05, "bite"],
    [end - 0.03, "crunch"],
  ],
  [
    [0.1, "growl"],
    [0.3, "blade"],
    [beats.reaper.close, "swing"],
    [beats.reaper.hit, "blade"],
    [beats.reaper.hit + 0.01, "bite"],
    [beats.reaper.hit + 0.04, "ring"],
    [beats.reaper.floor, "body"],
    [1.14, "paw"],
    [1.2, "scream"],
    [1.42, "blade"],
    [beats.reaper.gulp, "growl"],
    [end - 0.05, "bite"],
    [end - 0.03, "crunch"],
  ],
  [
    [0.1, "roar"],
    [beats.archon.pull, "swing"],
    [0.7, "swing"],
    [beats.archon.hit, "slam"],
    [1.24, "breath"],
    [beats.archon.open, "scream"],
    [beats.archon.open, "body"],
    [end - 0.05, "bite"],
    [end - 0.03, "crunch"],
  ],
];
