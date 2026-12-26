// Marcha de um bípede pesado. O pé crava num ponto do piso e fica lá enquanto o
// corpo passa por cima; depois descola pela ponta, dobra o joelho e procura o
// próximo ponto. Quem anda mais rápido dá passos maiores, não mais passos. Só
// números: quem põe isso nos ossos é o corpo (sentinel.ts).

export const tau = Math.PI * 2;
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (n: number, a: number, b: number) => {
  const k = clamp((n - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const wrap = (n: number) => n - Math.floor(n);

/** Medidas do corpo, em metros. */
export type Build = {
  /** Do centro ao pé e do piso ao tornozelo. */
  side: number;
  ankle: number;
  /** Do tornozelo à bola do pé e ao calcanhar. */
  ball: number;
  heel: number;
  /** O pé que ele arrasta (0 ou 1) e o quanto, de 0 a 1. */
  lame: 0 | 1;
  limp: number;
};
export type Foot = {
  /** Tornozelo no espaço de quem anda: Z para a frente, Y a partir do piso. */
  x: number;
  y: number;
  z: number;
  /** Ponta para baixo (positivo), giro e dobra dos dedos. */
  pitch: number;
  yaw: number;
  toe: number;
  /** Está apoiado? */
  down: boolean;
};
type Track = { x: number; z: number; yaw: number };

/** Tamanho da passada para cada velocidade, em metros por ciclo de dois passos. */
export function pace(speed: number) {
  const v = Math.abs(speed),
    run = ease(v, 3.3, 5.1),
    /** Chão coberto por um pé enquanto está apoiado. */
    sweep = Math.min(1.42, 0.5 + 0.33 * v),
    /** Fração do ciclo com o pé no chão: abaixo de meio, ele salta. */
    duty = mix(mix(0.64, 0.5, ease(v, 0.4, 3)), 0.375, run);
  return { run, sweep, duty, cycle: sweep / duty };
}

/** O que o jogo precisa saber de qualquer marcha: quem pisou, com que força e ritmo. */
export interface March {
  readonly phase: number;
  readonly run: number;
  readonly going: number;
  /** A força da última pisada e o lado dela. */
  readonly force: number;
  readonly last: 0 | 1;
  advance(dt: number, dist: number, turn: number): number;
  stand(): void;
}

export class Gait implements March {
  readonly feet: [Foot, Foot];
  /** Em que ponto do ciclo ele está, em voltas. O pé 0 pisa em 0. */
  phase = 0;
  speed = 0;
  run = 0;
  /** 0 parado, 1 andando de verdade. */
  going = 0;
  /** Pisadas já dadas, a força da última e o pé que pisou. */
  steps = 0;
  force = 0;
  last: 0 | 1 = 0;
  /** O corpo afunda no impacto e volta: metros, negativo é para baixo. */
  jolt = 0;
  private fall = 0;
  private readonly at: [Track, Track];
  private readonly build: Build;
  constructor(build: Build) {
    this.build = build;
    const foot = (): Foot => ({ x: 0, y: build.ankle, z: 0, pitch: 0, yaw: 0, toe: 0, down: true });
    this.feet = [foot(), foot()];
    this.at = [this.home(0), this.home(1)];
    this.stand();
  }
  private home(i: number): Track {
    const s = i ? 1 : -1;
    return { x: s * this.build.side, z: i ? -0.07 : 0.06, yaw: s * (i === this.build.lame ? 0.32 : 0.14) };
  }
  /** Parado, com os dois pés no lugar. */
  stand() {
    this.phase = 0.02;
    this.speed = this.run = this.going = this.jolt = this.fall = 0;
    for (const i of [0, 1] as const) {
      this.at[i] = this.home(i);
      this.place(i, 0, 0);
    }
  }
  /**
   * Um quadro. `dist`: metros andados para a frente (negativo recua); `turn`:
   * quanto ele girou. Devolve quantos pés tocaram o chão agora.
   */
  advance(dt: number, dist: number, turn: number) {
    if (dt <= 0) return 0;
    // Corte de cena ou andar novo: não há passada que ligue os dois lugares.
    if (Math.abs(dist) > 0.9 || Math.abs(turn) > 1.2) {
      this.stand();
      return 0;
    }
    const { build, at } = this;
    this.speed += (Math.abs(dist) / dt - this.speed) * (1 - Math.exp(-dt * 11));
    this.going = ease(this.speed, 0.08, 0.8);
    const { run, sweep, duty, cycle } = pace(this.speed);
    this.run = run;
    const back = dist < 0,
      // Girar no lugar também pede passos.
      way = Math.abs(dist) + 0.34 * Math.abs(turn);
    let du = way / cycle;
    // Parou com a perna no ar ou aberta demais: termina o passo.
    if (way < 0.12 * dt && !this.settled()) du = Math.max(du, dt * 1.15);
    const from = this.phase;
    this.phase += back ? -du : du;
    let hits = 0;
    const c = Math.cos(turn),
      s = Math.sin(turn);
    for (const i of [0, 1] as const) {
      const shift = i * 0.5 + (i === build.lame ? 0.035 * build.limp * (1 - run) : 0),
        was = wrap(from + shift),
        u = wrap(this.phase + shift),
        p = at[i],
        side = i ? 1 : -1,
        lame = i === build.lame ? build.limp : 0,
        // De pé a base é larga; correndo os pés caem quase na mesma linha.
        x = side * mix(build.side, build.side * 0.78, this.going * mix(0.45, 1, run)),
        toeOut = side * (mix(0.14, 0.07, this.going) + 0.22 * lame * (1 - 0.6 * run)),
        reach = back ? -0.42 * sweep : 0.44 * sweep,
        ahead = this.going > 0.05 || way > 0.12 * dt ? reach * (1 - 0.18 * lame) : this.home(i).z;
      if (u < duty) {
        if (was >= duty && du > 0) {
          // Pisou.
          p.x = x;
          p.z = ahead;
          p.yaw = toeOut;
          hits++;
          this.steps++;
          this.last = i;
          this.force = mix(0.34, 1, clamp(this.speed / 5.4)) * (1 + 0.12 * lame);
          this.fall -= 0.62 * this.force;
        } else {
          // Cravado: o mundo passa para trás e gira por baixo dele.
          const z = p.z - dist;
          p.z = clamp(p.x * s + z * c, -1.05, 1.05);
          p.x = clamp(p.x * c - z * s, -0.7, 0.7);
          p.yaw -= turn;
        }
        this.place(i, u / duty, 0);
      } else {
        const k = (u - duty) / (1 - duty),
          gone = back ? 1 - k : k,
          step = du / (1 - duty),
          glide = (n: number) => ease(n, 0.04, 0.94),
          before = glide(Math.max(0, gone - step)),
          w = before >= 1 ? 1 : (glide(gone) - before) / (1 - before);
        // Logo que descola, o pé ainda fica para trás; no fim passa do ponto e recua.
        p.z -= dist * Math.max(0, 1 - 3.4 * gone);
        p.z += (ahead + (back ? 0 : 0.13 * sweep * (1 - gone)) - p.z) * w;
        // Abre um pouco para fora, para uma perna não atravessar a outra.
        p.x += (x + side * 0.09 * Math.sin(Math.PI * gone) - p.x) * w;
        p.yaw += (toeOut - p.yaw) * w;
        this.place(i, 1, k);
      }
    }
    // Mola do impacto.
    for (let h = Math.min(dt, 0.1); h > 0; h -= 1 / 120) {
      const e = Math.min(h, 1 / 120);
      this.fall += (-230 * this.jolt - 17 * this.fall) * e;
      this.jolt = clamp(this.jolt + this.fall * e, -0.09, 0.05);
    }
    return hits;
  }
  private settled() {
    const { duty } = pace(this.speed);
    return ([0, 1] as const).every((i) => {
      const u = wrap(this.phase + i * 0.5),
        p = this.at[i],
        h = this.home(i);
      return u < duty && Math.abs(p.z - h.z) < 0.17 && Math.abs(p.yaw - h.yaw) < 0.4 && Math.abs(p.x - h.x) < 0.12;
    });
  }
  /** `stance` 0–1 no apoio; `swing` 0–1 no ar. */
  private place(i: 0 | 1, stance: number, swing: number) {
    const { build, going, run, feet, at } = this,
      { ankle, ball, heel } = build,
      f = feet[i],
      p = at[i],
      lame = i === build.lame ? build.limp * (1 - 0.7 * run) : 0,
      push = mix(0.66, 0.95, run) * going * (1 - 0.35 * lame),
      strike = mix(0.3, 0.12, run) * going * (1 - 0.9 * lame);
    let pitch: number,
      lift = 0;
    if (swing > 0) {
      pitch = mix(push * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, swing * 2.2))), -strike, ease(swing, 0.12, 0.86));
      const high = (0.085 + 0.1 * Math.min(1, this.speed / 3) + 0.12 * run) * (1 - 0.62 * lame);
      // Sobe rápido, com o calcanhar indo atrás, e desce para bater.
      lift = high * Math.sin(Math.PI * swing ** 0.7) ** 1.2;
    } else if (stance < 0.17) pitch = -strike * (1 - stance / 0.17) ** 1.5;
    else pitch = push * ease(stance, 0.5, 1.02) ** 1.4;
    // O pé gira na bola quando empurra e no calcanhar quando chega.
    const c = Math.cos(pitch),
      s = Math.sin(pitch),
      rise = pitch > 0 ? ankle * c + ball * s : ankle * c - heel * s,
      slip = pitch > 0 ? ankle * s - ball * c + ball : ankle * s + heel * c - heel;
    f.x = p.x + Math.sin(p.yaw) * slip;
    f.z = p.z + Math.cos(p.yaw) * slip;
    f.y = rise + lift;
    f.pitch = pitch;
    f.yaw = p.yaw;
    f.toe = pitch > 0 ? -pitch * (swing > 0 ? 1 - ease(swing, 0, 0.3) * 0.75 : 1) : 0;
    f.down = swing === 0;
  }
  /** O balanço do corpo nesta fase; quem veste decide quanto usa de cada um. */
  sway() {
    const { phase, run, going } = this,
      beat = (at: number) => Math.cos(tau * (phase - at)),
      // Andando ele afunda quando os dois pés estão no chão; correndo, no meio
      // do apoio, e sobe quando salta.
      dip = Math.cos(2 * tau * (phase - mix(0.06, 0.19, run)));
    return {
      /** Altura do quadril em relação a parado. */
      y: going * (-0.055 - 0.05 * Math.min(1, this.speed / 3) - 0.02 * run - mix(0.026, 0.05, run) * dip) + this.jolt,
      /** Peso em cima da perna de apoio: negativo é o lado do pé 0. */
      over: -going * beat(0.27),
      /** Quadril: o lado da perna que vai à frente avança. */
      hip: going * beat(0),
      /** Ombros, um pouco atrasados e ao contrário. */
      shoulder: -going * beat(0.07),
      dip: going * dip,
    };
  }
}
