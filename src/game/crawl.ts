import { clamp, ease, mix, tau, wrap, type Foot, type March } from "./gait.ts";

// Marcha de quem tem quatro patas ou mais: o cão, o Vigia e o Ceifador. Vale a
// mesma regra da de dois pés (gait.ts): a pata crava num ponto do piso e fica lá
// enquanto o corpo passa. Cada pata tem a sua vez no ciclo, uma para andar e outra
// para correr. Só números: quem põe isso nos ossos é o corpo.

export type Paw = {
  /** Onde pisa parada, a partir do meio do corpo: Z para a frente. */
  x: number;
  z: number;
  /** Em que ponto do ciclo está, em voltas, andando e correndo. */
  walk: number;
  run: number;
  /** Quando esta pata é diferente das outras: altura do tornozelo e a frente dela. */
  ankle?: number;
  ball?: number;
};
export type Quarters = {
  legs: readonly Paw[];
  /** Do piso ao tornozelo, e dele à frente e à traseira da sola. */
  ankle: number;
  ball: number;
  heel: number;
  /** Chão coberto por apoio: base, quanto cresce por m/s e o máximo. */
  sweep: readonly [number, number, number];
  /** Fração do ciclo no chão: devagar, andando e correndo. */
  duty: readonly [number, number, number];
  /** Entre que velocidades passa a correr. */
  fast: readonly [number, number];
  /** O quanto a pata sobe e o quanto a ponta empurra (radianos). */
  lift: number;
  push: number;
  /** Peso de cada pisada, para o tranco do corpo e o som. */
  weight: number;
};

export class Crawl implements March {
  readonly feet: Foot[];
  phase = 0;
  speed = 0;
  run = 0;
  going = 0;
  steps = 0;
  force = 0;
  last: 0 | 1 = 0;
  /** O corpo afunda no impacto e volta: metros, negativo é para baixo. */
  jolt = 0;
  private fall = 0;
  private readonly at: { x: number; z: number; yaw: number; u: number }[];
  private readonly build: Quarters;
  constructor(build: Quarters) {
    this.build = build;
    this.feet = build.legs.map((leg) => ({ x: 0, y: leg.ankle ?? build.ankle, z: 0, pitch: 0, yaw: 0, toe: 0, down: true }));
    this.at = build.legs.map(() => ({ x: 0, z: 0, yaw: 0, u: 0 }));
    this.stand();
  }
  /** Passada desta velocidade. */
  pace(speed = this.speed) {
    const { sweep: s, duty: d, fast } = this.build,
      v = Math.abs(speed),
      run = ease(v, fast[0], fast[1]),
      sweep = Math.min(s[2], s[0] + s[1] * v),
      duty = mix(mix(d[0], d[1], ease(v, 0.4, fast[0])), d[2], run);
    return { run, sweep, duty, cycle: sweep / duty };
  }
  stand() {
    this.phase = 0.02;
    this.speed = this.run = this.going = this.jolt = this.fall = 0;
    this.build.legs.forEach((leg, i) => {
      Object.assign(this.at[i], { x: leg.x, z: leg.z, yaw: 0, u: 0 });
      this.place(i, 0, 0);
    });
  }
  /** Um quadro, como em Gait: metros para a frente e o quanto girou. */
  advance(dt: number, dist: number, turn: number) {
    if (dt <= 0) return 0;
    if (Math.abs(dist) > 0.9 || Math.abs(turn) > 1.2) {
      this.stand();
      return 0;
    }
    const { build, at } = this;
    this.speed += (Math.abs(dist) / dt - this.speed) * (1 - Math.exp(-dt * 11));
    this.going = ease(this.speed, 0.08, 0.8);
    const { run, sweep, duty, cycle } = this.pace();
    this.run = run;
    const back = dist < 0,
      way = Math.abs(dist) + 0.55 * Math.abs(turn),
      moving = way > 0.12 * dt;
    let du = way / cycle;
    // Parou com pata no ar ou longe do lugar: termina o passo.
    if (!moving && !this.settled()) du = Math.max(du, dt * 1.25);
    this.phase += back ? -du : du;
    const c = Math.cos(turn),
      s = Math.sin(turn);
    let hits = 0;
    build.legs.forEach((leg, i) => {
      const p = at[i],
        was = p.u,
        u = (p.u = wrap(this.phase + mix(leg.walk, leg.run, run))),
        ahead = leg.z + (moving || this.going > 0.05 ? (back ? -0.5 : 0.5) * sweep : 0),
        // Correndo as patas caem mais perto da linha do meio.
        x = leg.x * mix(1, 0.8, run);
      if (u < duty) {
        if (was >= duty && du > 0) {
          p.x = x;
          p.z = ahead;
          p.yaw = 0;
          hits++;
          this.steps++;
          this.last = leg.x < 0 ? 0 : 1;
          this.force = build.weight * mix(0.4, 1, clamp(this.speed / 5.4));
          this.fall -= 0.34 * this.force;
        } else {
          const z = p.z - dist;
          p.z = clamp(p.x * s + z * c, leg.z - 1, leg.z + 1);
          p.x = clamp(p.x * c - z * s, leg.x - 0.5, leg.x + 0.5);
          p.yaw -= turn;
        }
        this.place(i, u / duty, 0);
        return;
      }
      const k = (u - duty) / (1 - duty),
        gone = back ? 1 - k : k,
        glide = (n: number) => ease(n, 0.03, 0.95),
        before = glide(Math.max(0, gone - du / (1 - duty))),
        w = before >= 1 ? 1 : (glide(gone) - before) / (1 - before);
      p.z -= dist * Math.max(0, 1 - 3.4 * gone);
      p.z += (ahead - p.z) * w;
      p.x += (x - p.x) * w;
      p.yaw -= p.yaw * w;
      this.place(i, 1, k);
    });
    for (let h = Math.min(dt, 0.1); h > 0; h -= 1 / 120) {
      const e = Math.min(h, 1 / 120);
      this.fall += (-260 * this.jolt - 18 * this.fall) * e;
      this.jolt = clamp(this.jolt + this.fall * e, -0.06, 0.04);
    }
    return hits;
  }
  private settled() {
    const { duty } = this.pace();
    return this.build.legs.every((leg, i) => {
      const p = this.at[i];
      return p.u < duty && Math.hypot(p.x - leg.x, p.z - leg.z) < 0.2 && Math.abs(p.yaw) < 0.4;
    });
  }
  private place(i: number, stance: number, swing: number) {
    const { build, going, run, feet, at } = this,
      { heel, legs } = build,
      { ankle = build.ankle, ball = build.ball } = legs[i],
      f = feet[i],
      p = at[i],
      push = build.push * mix(0.7, 1.25, run) * going;
    let pitch: number,
      lift = 0;
    if (swing > 0) {
      // Dobra o punho para trás ao descolar e estica antes de bater.
      pitch = mix(push * (1 + 0.7 * Math.sin(Math.PI * Math.min(1, swing * 1.7))), 0, ease(swing, 0.25, 0.92));
      lift = build.lift * mix(0.7, 1.35, run) * Math.sin(Math.PI * swing ** 0.75) ** 1.25;
    } else pitch = push * ease(stance, 0.62, 1.02) ** 1.4;
    const c = Math.cos(pitch),
      s = Math.sin(pitch),
      slip = pitch > 0 ? ankle * s - ball * c + ball : ankle * s + heel * c - heel;
    f.x = p.x + Math.sin(p.yaw) * slip;
    f.z = p.z + Math.cos(p.yaw) * slip;
    f.y = Math.max(ankle, pitch > 0 ? ankle * c + ball * s : ankle) + lift;
    f.pitch = pitch;
    f.yaw = p.yaw;
    f.down = swing === 0;
  }
  /** Onda do passo: `at` é o ponto do ciclo em que ela está no alto. */
  beat(at: number, times = 1) {
    return this.going * Math.cos(tau * times * (this.phase - at));
  }
}
