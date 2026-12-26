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
    /** Dobra do torso sobre a presa (só o Ceifador). */
    bow: number;
    /** Passada, 0–1. */
    drive: number;
    seen: boolean;
  };
  /** Onde o rosto dele vai parar; em w = 1 o corpo inteiro acompanha. */
  face: Goal;
  /** Pés no chão: para chegar ao rosto dela ele se abaixa, e não flutua. */
  planted: boolean;
  /** Giro do rosto somado ao olhar: aceno, negação e tombo. */
  head: { x: number; y: number; z: number };
  /** Boca, em radianos. */
  jaw: number;
  /** Mãos (ou patas, ou foices) à direita e à esquerda da Kai. */
  right: Goal;
  left: Goal;
  /**
   * A arma. Na marreta e na chave, para onde a ponta aponta a partir do punho; no
   * gancho do Warden, o ponto da cena onde ele está.
   */
  tool: Goal;
  /** Só o Sentinel: o golpe de duas mãos e o ponto da cena onde ele bate. */
  hew?: { lift: number; blow: number; both: number; x: number; y: number; z: number };
  /** Só o Vigia: tamanho da íris. */
  iris: number;
  /**
   * O que abre e fecha nele, 0–1: as costelas do Warden, a tesoura do Mímico, as
   * pálpebras do Vigia; no Arconte, a força que puxa a Kai de longe.
   */
  gate: number;
  /** Só o Mímico: o quanto a máscara já saiu. */
  mask: number;
  /** Só o Arconte: giro da chave, em radianos. */
  twist: number;
}

type Curve = "smooth" | "in" | "out" | "line" | "cut";
type Key = readonly [at: number, value: number, curve?: Curve];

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
    foe: { x: 0, y: 0, z: 2.6, roll: 0, lean: 0, bow: 0, drive: 0, seen: true },
    face: { x: 0, y: EYE, z: 0.8, w: 0 },
    planted: false,
    head: { x: 0, y: 0, z: 0 },
    jaw: 0.1,
    right: { x: 0.3, y: EYE, z: 0.2, w: 0 },
    left: { x: -0.3, y: EYE, z: 0.2, w: 0 },
    tool: { x: 0, y: 1, z: 0.4, w: 0 },
    iris: 1,
    gate: 0.3,
    mask: 0,
    twist: 0,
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
  warden: { swing: 0.4, hit: 0.62, stop: 1.12, shut: 1.62, last: 1.98 },
  mimic: { off: [0.28, 0.56, 0.8], hit: 0.92, rip: 1.47, snip: 1.99 },
  watcher: { lit: 0.5, drop: 0.76, hit: 0.95, blink: 1.5, gulp: 1.72 },
  reaper: { close: 0.5, hit: 0.62, floor: 1.02, hook: 1.46, gulp: 1.76 },
  archon: { pull: 0.16, hit: 1.1, turn: 1.32, open: 1.56, lunge: 1.84 },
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
  // O último passo cai junto com a marreta.
  p.foe.z = run(t, [0.05, 3.1], [b.swing, 2.6, "line"], [b.hit, 2.28], [1, 1.95], [1.4, 1.7]);
  p.foe.drive = run(t, [0.05, 0.9], [b.swing, 0.9], [b.hit, 0]);
  p.foe.lean = run(
    t,
    [0.2, -0.1],
    [b.swing, -0.22],
    [b.hit, 0.2, "in"],
    [0.76, 0.34],
    [0.95, 0.36],
    [1.3, 0.92],
    [1.62, 0.92],
    [1.84, 0.5],
    [end, 0.85, "in"],
  );
  // Rosto a rosto, com ela no chão, antes da segunda marretada: ele se agacha
  // por cima dela sem tirar os pés do lugar.
  p.planted = t > 0.95;
  near(
    p,
    run(t, [0.95, 1], [1.34, 0.66], [1.62, 0.6], [1.84, 0.85]),
    run(t, [0.95, 0], [1.34, 1], [1.7, 1], [1.84, 0.8]),
    0.04,
    run(t, [0.95, 0.8], [1.34, 0.4], [1.62, 0.36], [1.84, 0.7]),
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
  // Marreta: vem de trás das costas, por cima da cabeça, com as duas mãos.
  // Acerta a Kai, segue até o piso ao lado dela e fica lá enquanto ele olha.
  const past = run(t, [b.hit, 0], [0.76, 1, "out"], [1.6, 1], [1.8, 0]);
  p.hew = {
    lift: run(t, [0.02, 0.35], [b.swing - 0.03, 1]),
    blow: run(t, [b.swing, 0], [b.hit, 1, "in"], [1.42, 1], [1.82, 0], [end, 1, "in"]),
    both: run(t, [0.8, 1], [1, 0], [1.44, 0], [1.6, 1]),
    x: c.x + 0.08 + 0.6 * past,
    y: (c.y - 0.04) * (1 - past) + 0.19 * past,
    z: c.z + 0.3 - 0.1 * past,
  };
  // A outra mão se apoia ao lado do corpo dela.
  put(p.left, -0.95, 0.12, c.z + 0.75, run(t, [0.95, 0], [1.3, 1], [1.44, 1], [1.6, 0]));
};

/** Vem a galope no escuro, salta, derruba e sacode a presa. */
const hound: Act = (p, t) => {
  const b = beats.hound,
    c = p.cam,
    fall = run(t, [b.hit, 0], [b.floor, 1, "in"]),
    [first, second] = b.bites,
    shake = run(t, [first, 0], [first + 0.05, 1], [1.76, 1], [1.86, 0]),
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
  const gulp = run(t, [1.82, 0], [end, 1, "in"]);
  near(
    p,
    run(
      t,
      [b.hit, 0.8],
      [first - 0.08, 1.02],
      [first, 0.78, "in"],
      [1.78, 0.84],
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
    [1.76, 0.28],
    [1.9, 1.15],
  );
  clasp(p, 0.52, -0.24, 0.24, run(t, [b.leap, 0], [b.hit, 1]));
};

/** Laça com o gancho, puxa pelo corredor e tranca dentro das próprias costelas. */
const warden: Act = (p, t) => {
  const b = beats.warden,
    c = p.cam,
    // O gancho morde e só então a corrente estica.
    pull = run(t, [b.hit + 0.09, 0], [b.stop, 1, "in"]),
    dive = run(t, [1.46, 0], [end, 1, "in"]),
    stand = 2.9;
  p.planted = true;
  p.torch = t < 0.3 && Math.sin(t * 83) > 0.55 ? 0.12 : 1;
  c.z = 1.78 * pull + 0.56 * dive;
  c.x = 0.07 * jolt(t, b.hit, 7) + 0.05 * Math.sin(pull * Math.PI);
  // Cai de joelhos, é arrastada e termina erguida na altura do coração.
  c.y =
    EYE -
    0.62 * run(t, [b.hit + 0.04, 0], [0.86, 1], [b.stop, 0.1]) +
    0.13 * run(t, [b.stop - 0.1, 0], [1.3, 1]) -
    0.05 * jolt(t, b.stop, 12);
  c.roll =
    run(
      t,
      [b.hit, 0],
      [b.hit + 0.08, -0.42, "out"],
      [0.94, 0.24],
      [b.stop, 0.08],
    ) +
    0.05 * Math.sin(t * 13) * pull * (1 - dive);
  c.yaw = 0.34 * jolt(t, b.hit, 8);
  c.pitch = -0.34 * jolt(t, b.hit, 7) + run(t, [1.44, 0], [1.66, -0.07]);
  // Primeiro o rosto lá em cima; depois o olhar desce para o que há dentro.
  c.look = run(
    t,
    [b.hit, 1],
    [b.hit + 0.08, 0.5],
    [0.9, 1],
    [1.42, 1],
    [1.64, 0],
  );
  p.foe.z = run(t, [0.05, 3.7], [b.swing, stand, "line"]);
  p.foe.drive = run(t, [0.05, 0.9], [b.swing, 0.9], [0.5, 0]);
  p.foe.lean = run(
    t,
    [b.swing - 0.08, -0.16],
    [b.hit, 0.36, "in"],
    [b.stop, 0.02],
    [1.36, 0.36],
    [end, 0.27],
  );
  p.head.z = 0.42 * run(t, [1.1, 0], [1.36, 1]) + 0.03 * Math.sin(t * 51);
  p.jaw = run(
    t,
    [0.08, 0.45],
    [b.swing, 0.95],
    [b.hit, 0.35, "in"],
    [b.stop, 0.3],
    [1.36, 1],
    [end, 0.7],
  );
  p.gate = run(
    t,
    [0.08, 0.2],
    [b.swing, 0.75],
    [b.stop, 0.7],
    [1.4, 1],
    [b.shut, 1],
    [b.last, 0, "in"],
  );
  // Gira por cima do ombro e solta; depois puxa a corrente para trás do corpo.
  put(
    p.right,
    run(t, [0.12, 0.7], [b.swing, 0.72], [b.hit, 0.3, "in"], [b.stop, 0.66]),
    run(t, [0.12, 1.3], [b.swing, 2.5], [b.hit, 1.62, "in"], [b.stop, 1.42]),
    run(
      t,
      [0.12, 3],
      [b.swing, 3.05],
      [b.hit, 1.6, "in"],
      [b.hit + 0.09, 1.6],
      [b.stop, 2.86],
    ),
    run(t, [0.1, 0], [0.26, 1]),
  );
  if (t < b.hit) {
    // Duas voltas de laço ao lado da cabeça, à vista dela, e o arremesso.
    const spin = 13 * run(t, [0.1, 0], [b.swing, 1, "in"]) - 1.6,
      wide = 0.6 * run(t, [0.1, 0.5], [0.24, 1]),
      go = run(t, [b.swing, 0], [b.hit, 1, "in"]);
    put(
      p.tool,
      (0.8 + wide * Math.cos(spin)) * (1 - go) + 0.2 * go,
      Math.max(0.3, 1.95 + wide * Math.sin(spin)) * (1 - go) + (EYE - 0.2) * go,
      2.75 * (1 - go) + 0.14 * go,
      run(t, [0.1, 0], [0.2, 1]),
    );
  } else {
    const sunk = run(t, [b.hit + 0.1, 0], [b.stop, 1]);
    put(p.tool, c.x + 0.2 + 0.2 * sunk, c.y - 0.24 - 0.3 * sunk, c.z + 0.12, 1);
  }
  // A outra mão segura a cabeça dela, para olhar.
  const hold = run(t, [0.96, 0], [1.3, 1]);
  put(
    p.left,
    c.x - 0.56 - 0.4 * (1 - hold),
    c.y - 0.12,
    c.z + 0.42 + 0.4 * (1 - hold),
    hold * run(t, [1.4, 1], [1.62, 0]),
  );
};

/** Cada vez que a lanterna pisca ele está em outro lugar; no fim, tira o rosto. */
const mimic: Act = (p, t) => {
  const b = beats.mimic,
    c = p.cam,
    [a, d, e] = b.off,
    dark = (at: number, len: number) => t >= at && t < at + len,
    wild = t >= b.hit,
    // O susto treme aos solavancos; depois ele para, bem perto, e observa.
    step = Math.floor((t - b.hit) * 14),
    jerk = wild ? jolt(t, b.hit, 7) + 0.7 * jolt(t, b.rip, 6) : 0;
  p.torch = dark(a, 0.1) || dark(d, 0.1) || dark(e, 0.12) ? 0 : 1;
  c.yaw = run(t, [d + 0.08, 0], [e, -0.42], [b.hit, -0.05]);
  c.look = t < d ? 0.8 : wild ? 1 : 0;
  p.foe.seen = t < d + 0.05 || t >= b.hit - 0.02;
  if (t < a + 0.05) {
    // De longe, é só alguém parecido com ela.
    p.foe.z = 5.4;
    p.head.z = 0.3;
    p.jaw = 0.08;
    p.gate = 0;
  } else {
    p.foe.z = 3.1;
    p.head.z = -1.05;
    p.jaw = 0.5;
    p.gate = 0.7;
  }
  if (!wild) return;
  const far = run(
    t,
    [b.hit, 0.78],
    [1.12, 0.96],
    [b.rip, 0.9],
    [1.84, 0.86],
    [end, 0.44, "in"],
  );
  p.planted = true;
  p.foe.z = 1.4;
  // A lanterna cai de lado: a luz corre pelo fio das lâminas.
  p.lamp = { x: c.x - 0.42, y: c.y + 0.2, z: c.z - 0.05 };
  near(
    p,
    far + 0.05 * jerk * noise(step + 3),
    1,
    0.09 * jerk * noise(step),
    0.04,
  );
  p.head.z =
    run(t, [b.hit, -0.75], [1.34, 0.26], [b.rip, 0.1], [1.7, -0.2]) +
    0.35 * jerk * noise(step + 17);
  p.head.x = 0.12 * jerk * noise(step + 23);
  p.jaw = run(
    t,
    [b.hit, 0.7],
    [1.14, 0.12],
    [b.rip, 0.16],
    [b.rip + 0.16, 1.05, "out"],
    [end, 1.2],
  );
  p.mask = run(t, [b.rip - 0.06, 0], [b.rip + 0.02, 1]);
  c.roll = 0.09 * jerk * noise(step + 51) + run(t, [b.hit, 0], [1.4, 0.07]);
  c.pitch = 0.1 * jolt(t, b.hit, 8);
  // As lâminas entram abertas, uma de cada lado do pescoço, e esperam.
  p.gate = run(
    t,
    [b.hit, 0.45],
    [1.1, 0.72],
    [b.snip - 0.1, 0.86],
    [b.snip, 0, "in"],
  );
  put(
    p.right,
    c.x + 0.05 * jerk * noise(step + 7),
    c.y - 0.15,
    c.z + run(t, [b.hit, 1], [1.12, 0.82], [b.snip, 0.72]),
    run(t, [b.hit, 0.85], [1.06, 1]),
  );
  // A outra mão encontra a beira do rosto e puxa para fora.
  put(
    p.left,
    c.x + run(t, [b.hit, -0.75], [b.rip - 0.08, -0.17], [1.66, -0.62]),
    c.y + run(t, [b.hit, -0.6], [b.rip - 0.08, 0.08], [1.66, -0.12]),
    c.z + run(t, [b.hit, 0.9], [b.rip - 0.08, far - 0.14], [1.66, far - 0.3]),
    1,
  );
};

/** Um olho aceso no escuro do teto; cai, prega com os arpões e engole. */
const watcher: Act = (p, t) => {
  const b = beats.watcher,
    c = p.cam,
    stab = run(t, [b.drop, 0], [b.hit, 1, "in"]);
  p.torch =
    t < b.lit
      ? 0
      : t < b.lit + 0.05 || (t > b.lit + 0.1 && t < b.lit + 0.14)
        ? 0.35
        : 1;
  c.look = run(t, [0.12, 0], [0.42, 0.92], [b.hit, 1]);
  // Os arpões a jogam para trás e a seguram ali.
  c.z = -0.5 * run(t, [b.hit, 0], [1.12, 1, "out"]);
  c.y = EYE - 0.34 * run(t, [b.hit, 0], [1.2, 1]);
  c.pitch = 0.2 * jolt(t, b.hit, 8);
  // Pendurado: pernas no forro, cabeça para baixo.
  p.foe.y = 1.12;
  p.foe.z = run(t, [0.1, 2.6], [b.drop, 2.2]);
  p.foe.roll = Math.PI * run(t, [b.hit, 1], [1.58, 0.1], [end, -0.12]);
  c.roll = 0.16 * run(t, [b.hit, 0], [1.4, 1]) - 0.3 * jolt(t, b.hit, 9);
  near(
    p,
    run(t, [b.hit, 0.92], [1.14, 1.12], [b.gulp, 0.98], [end, 0.37, "in"]),
    run(t, [b.drop, 0], [b.hit, 1, "in"]),
  );
  // Fecha até virar um ponto, pisca uma vez e abre inteira para engolir.
  p.iris = run(
    t,
    [b.lit, 1],
    [b.lit + 0.1, 0.55],
    [b.hit, 1.15],
    [1.2, 0.5],
    [b.blink, 0.42],
    [b.gulp - 0.04, 0.36],
    [b.gulp + 0.13, 2.62, "out"],
  );
  p.gate = run(
    t,
    [0.1, 0.1],
    [0.24, 0.6],
    [b.hit, 1],
    [b.blink - 0.07, 1],
    [b.blink, 0, "in"],
    [b.blink + 0.12, 1],
    [end - 0.09, 1.05],
    [end, 0.25, "in"],
  );
  p.jaw = 0.62 * p.gate;
  // Uma haste de cada lado do rosto dela, girando junto com ele.
  const r = 0.34 + 0.75 * (1 - stab),
    cos = r * Math.cos(p.foe.roll),
    sin = r * Math.sin(p.foe.roll),
    low = c.y - 0.16 + 0.3 * (1 - stab),
    z = c.z - 0.1 + 1.5 * (1 - stab),
    w = run(t, [b.drop - 0.06, 0], [b.drop + 0.06, 1]);
  put(p.right, c.x + cos, low + sin * 0.6, z, w);
  put(p.left, c.x - cos, low - sin * 0.6, z, w);
};

/** As duas foices se fecham no pescoço; a cabeça cai e ele desce para buscá-la. */
const reaper: Act = (p, t) => {
  const b = beats.reaper,
    c = p.cam,
    fall = run(t, [0.76, 0], [b.floor, 1, "in"]),
    bounce =
      t > b.floor
        ? Math.abs(Math.sin((t - b.floor) * 13)) * jolt(t, b.floor, 9)
        : 0;
  const lift = run(t, [b.hook, 0], [b.gulp + 0.02, 1]);
  c.y = EYE - 1.44 * fall + 0.13 * bounce + 0.8 * lift;
  c.x = 0.25 * run(t, [0.76, 0], [1.2, 1]);
  c.z = -0.2 * fall;
  // Um instante parada antes de escorregar; no chão, deitada de lado.
  c.roll =
    run(
      t,
      [0.68, 0],
      [0.78, 0.1],
      [b.floor, 1.95, "in"],
      [1.22, 1.42],
      [b.hook, 1.42],
      [b.gulp, 0.5],
      [end, 0.36],
    ) -
    0.2 * jolt(t, b.hook, 9);
  c.pitch =
    run(t, [0.76, 0], [0.92, -0.26], [1.16, 0]) - 0.2 * jolt(t, b.hook, 9);
  c.look = run(t, [0.72, 1], [0.86, 0.5], [1.2, 0.72], [b.hook, 0.8], [1.6, 1]);
  if (t > 0.76)
    p.lamp = {
      x: -0.45 + 0.5 * lift,
      y: EYE - 1.52 * fall + 0.42 * lift,
      z: 0.1 - 0.05 * lift,
    };
  p.planted = true;
  p.foe.z = run(t, [0.05, 3], [b.close, 2.05], [b.hit, 1.62, "in"], [1.1, 1.9]);
  p.foe.drive = run(t, [0.05, 1], [b.close, 0.8], [0.72, 0]);
  p.foe.bow = run(
    t,
    [b.close, -0.18],
    [b.hit, 0.2, "in"],
    [0.98, 0.1],
    [1.34, 1.2],
    [b.gulp, 0.7],
    [end, 0.85],
  );
  // Abaixa-se sobre ela, fareja, espeta e traz a cabeça até os dentes.
  near(
    p,
    run(t, [1.34, 1.15], [b.hook, 1], [b.gulp, 0.86], [end, 0.38, "in"]),
    run(t, [1, 0], [1.34, 1]),
    0,
    run(t, [1.34, 0.72], [b.hook, 0.66], [b.gulp, 0.1], [end, 0.07]),
  );
  p.head.z =
    run(t, [1, 0], [1.34, -0.7], [b.hook, -0.6], [b.gulp, 0.1]) +
    0.05 * Math.sin(t * 43) * run(t, [1.24, 0], [b.hook, 1]);
  p.jaw = run(
    t,
    [0.05, 0.2],
    [b.close, 0.85],
    [b.hit, 0.15, "in"],
    [1.1, 0.2],
    [b.hook, 0.35],
    [b.gulp + 0.08, 0.95, "out"],
    [end, 1.1],
  );
  const shut = run(t, [b.close, 0], [b.hit, 1, "in"]),
    away = run(t, [0.8, 0], [1.06, 1]),
    prop = run(t, [1.12, 0], [1.36, 1]);
  // Cruzam na frente dos olhos dela, na altura do pescoço, e se abrem.
  const sweep = (side: number, y: number, z: number) =>
    [
      side * (1.5 - 2.3 * shut),
      2.5 - (2.5 - y) * shut,
      1.5 - (1.5 - z) * shut,
    ] as const;
  if (t < 1.1) {
    const w = run(t, [0.24, 0], [b.close, 1]) * (1 - away);
    put(p.left, ...sweep(-1, 1.5, 0.5), w);
    put(p.right, ...sweep(1, 1.42, 0.62), w);
  } else {
    // Apoia uma no piso, ao lado da cabeça.
    put(p.left, 0.25 - 0.66, 0.3, 0.14, prop);
    // A direita recua e volta de uma vez, por baixo do queixo.
    const back = run(t, [1.36, 0], [1.42, 1], [b.hook, 0, "in"]);
    put(
      p.right,
      c.x + 0.3 + 0.36 * back,
      Math.max(0.14, c.y - 0.16 + 0.3 * back),
      c.z + 0.16 + 0.3 * back,
      prop,
    );
  }
};

/** Arrasta a Kai sem encostar, crava a chave no peito dela e vira. */
const archon: Act = (p, t) => {
  const b = beats.archon,
    c = p.cam,
    pull = run(t, [b.pull, 0], [0.62, 0.2], [b.hit, 1, "in"]),
    gulp = run(t, [b.lunge, 0], [end, 1, "in"]),
    rage = run(t, [b.open, 0], [b.open + 0.06, 1]);
  p.planted = true;
  p.foe.z = 5.2;
  c.z = 3.4 * pull;
  c.y = EYE + 0.45 * run(t, [b.pull, 0], [0.7, 1]);
  p.twist = run(t, [b.turn, 0], [b.turn + 0.12, 1.45, "in"]);
  // Tranca: o corpo dela vira junto com a chave.
  c.roll =
    0.09 * Math.sin(t * 9) * (1 - pull) * run(t, [b.pull, 0], [0.4, 1]) +
    0.24 * p.twist * run(t, [1.5, 1], [end, 0.55]) +
    0.05 * rage * Math.sin(t * 77);
  // Baixa os olhos para o que entrou nela; só depois torna a olhar para ele.
  const down = run(t, [b.hit - 0.04, 0], [1.2, 1], [1.46, 1], [b.open, 0]);
  c.look = 1 - 0.55 * down;
  c.pitch =
    0.2 * jolt(t, b.hit, 9) - 0.36 * down + 0.1 * jolt(t, b.turn + 0.1, 9);
  p.torch = run(t, [b.pull, 1], [0.9, 0.7]);
  p.foe.lean = run(t, [0.7, -0.08], [b.hit, 0.26, "in"], [end, 0.2]);
  p.gate = run(t, [0.08, 0], [0.34, 1], [b.hit, 1], [1.26, 0.25]);
  near(
    p,
    run(t, [b.hit, 1.55], [b.open, 1.4], [b.open + 0.09, 0.95, "out"]) -
      0.5 * gulp,
    run(t, [0.8, 0], [b.hit, 1]),
    0,
    0.14 - 0.1 * gulp,
  );
  p.head.z =
    run(t, [b.hit, 0], [b.open, -0.3]) + 0.06 * rage * Math.sin(t * 61);
  p.head.y = 0.09 * rage * Math.sin(t * 49);
  p.jaw = run(
    t,
    [0.05, 0.3],
    [0.9, 0.12],
    [b.open, 0.08],
    [b.open + 0.07, 0.95, "out"],
    [end, 1.1],
  );
  // A chave: recua ao lado do corpo e entra de uma vez.
  const thrust = run(t, [0.84, 0], [b.hit, 1, "in"]),
    armed = run(t, [0.44, 0], [0.8, 1]),
    back = 5.05 * (1 - thrust) + (c.z + 1.2) * thrust,
    // Solta a chave dentro dela quando avança com a boca.
    shove = 0.35 * run(t, [b.open, 0], [b.open + 0.09, 1, "out"]);
  put(
    p.right,
    c.x + 0.6 - 0.24 * thrust,
    c.y - 0.66 + 0.24 * thrust - 0.35 * shove,
    back - shove,
    armed,
  );
  put(p.tool, -0.3, 0.06, -1, armed);
  // A mão aberta que a puxa de longe se fecha ao lado do rosto dela.
  put(
    p.left,
    c.x - 0.6,
    c.y + 0.12 - 0.2 * thrust,
    4.4 * (1 - thrust) + (c.z + 0.6) * thrust,
    run(t, [0.06, 0], [0.26, 1], [b.hit, 1], [1.34, 0]),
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
  beats.warden.hit,
  beats.mimic.rip + 0.04,
  beats.watcher.hit + 0.02,
  beats.reaper.hit,
  beats.archon.hit,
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
  | "chain"
  | "rip"
  | "lock"
  | "breath"
  | "ring";

/** Trilha de cada morte, na mesma contagem de tempo da imagem. */
export const blows: readonly (readonly (readonly [number, Blow])[])[] = [
  [
    // As pisadas dele soam quando o pé toca o chão (GameScene.footfalls).
    [0.08, "roar"],
    [beats.sentinel.swing, "swing"],
    [beats.sentinel.hit, "slam"],
    [beats.sentinel.hit, "scream"],
    [beats.sentinel.hit + 0.01, "crunch"],
    [beats.sentinel.hit + 0.08, "ring"],
    [beats.sentinel.floor, "body"],
    [1.12, "growl"],
    [1.86, "swing"],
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
    [0.1, "roar"],
    [0.12, "step"],
    [0.18, "chain"],
    [0.32, "chain"],
    [beats.warden.swing, "swing"],
    [beats.warden.hit - 0.05, "chain"],
    [beats.warden.hit, "bite"],
    [beats.warden.hit, "slam"],
    [beats.warden.hit + 0.02, "scream"],
    [0.78, "chain"],
    [0.9, "chain"],
    [beats.warden.stop, "body"],
    [1.36, "breath"],
    [beats.warden.shut, "creak"],
    [1.8, "creak"],
    [beats.warden.last, "crunch"],
    [beats.warden.last + 0.01, "slam"],
  ],
  [
    [beats.mimic.off[0], "bulb"],
    [beats.mimic.off[0] + 0.1, "bulb"],
    [beats.mimic.off[1], "bulb"],
    [beats.mimic.off[1] + 0.1, "bulb"],
    [beats.mimic.off[1] + 0.12, "breath"],
    [beats.mimic.off[2], "bulb"],
    [beats.mimic.hit, "scream"],
    [beats.mimic.hit, "blade"],
    [1.26, "breath"],
    [beats.mimic.rip - 0.04, "rip"],
    [beats.mimic.rip + 0.14, "growl"],
    [beats.mimic.snip - 0.05, "blade"],
    [beats.mimic.snip, "bite"],
    [beats.mimic.snip + 0.01, "crunch"],
  ],
  [
    [0.12, "creak"],
    [0.34, "creak"],
    [beats.watcher.lit, "bulb"],
    [beats.watcher.drop, "swing"],
    [beats.watcher.hit, "scream"],
    [beats.watcher.hit, "slam"],
    [beats.watcher.hit + 0.01, "blade"],
    [beats.watcher.hit + 0.03, "bite"],
    [1.24, "breath"],
    [beats.watcher.blink, "bite"],
    [beats.watcher.gulp, "rip"],
    [beats.watcher.gulp + 0.03, "roar"],
    [end - 0.05, "bite"],
    [end - 0.03, "crunch"],
  ],
  [
    [0.1, "growl"],
    [0.18, "paw"],
    [0.3, "blade"],
    [0.38, "paw"],
    [beats.reaper.close, "swing"],
    [beats.reaper.hit, "blade"],
    [beats.reaper.hit + 0.01, "bite"],
    [beats.reaper.hit + 0.04, "ring"],
    [beats.reaper.floor, "body"],
    [1.14, "paw"],
    [1.22, "scream"],
    [1.38, "swing"],
    [beats.reaper.hook, "blade"],
    [beats.reaper.hook + 0.01, "crunch"],
    [beats.reaper.gulp, "growl"],
    [end - 0.05, "bite"],
    [end - 0.03, "crunch"],
  ],
  [
    [0.1, "roar"],
    [beats.archon.pull, "swing"],
    [0.7, "swing"],
    [beats.archon.hit, "slam"],
    [beats.archon.hit + 0.01, "bite"],
    [beats.archon.turn + 0.1, "lock"],
    [beats.archon.turn + 0.11, "crunch"],
    [beats.archon.open, "scream"],
    [beats.archon.open, "rip"],
    [end - 0.05, "bite"],
    [end - 0.03, "crunch"],
  ],
];
