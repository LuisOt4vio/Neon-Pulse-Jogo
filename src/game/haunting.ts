import * as T from "three";
import type { AudioEngine, Presence } from "./AudioEngine";
import { CRAWL_BEATS, ghoul } from "./ghoul";
import {
  BEHIND,
  BLINK,
  HIDE,
  LUNGE,
  STRIKER,
  blink,
  approach,
  crossing,
  exposed,
  follow,
  footfalls,
  lane,
  lineup,
  lunge,
  nook,
  stand,
  taps,
  type Body,
  type HauntKind,
  type Pace,
} from "./haunts";
import { index, lift, open } from "./maze";
import { REST, type Figure, type Haunt } from "./spirit";
import { waif, WAIF_HEIGHT } from "./waif";

/** O que as assombrações sabem do jogador neste quadro. */
export type Sight = {
  dt: number;
  calm: boolean;
  torch: boolean;
  x: number;
  z: number;
  yaw: number;
  walking: boolean;
  /** Passos que a Kai já deu. */
  steps: number;
  /** Nenhuma parede entre ela e este deslocamento. */
  seen(dx: number, dz: number, r: number): boolean;
};
/** Um susto em andamento: segue, acabou, ou vira o bote. */
type Act = (s: Sight) => "go" | "end" | "strike";

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = T.MathUtils.clamp;
/** De onde o rosto vem no bote: lado, altura e tombo, por andar. */
const ENTRY = [
  [0.1, -0.85, 0.2],
  [1.1, 0.1, -0.75],
  [-1, -0.1, 0.65],
  [0, 0.05, 0],
  [0.1, 0.95, Math.PI],
  [0.6, -0.4, 0.45],
  [0, 0, 0],
] as const;
/** Quanto o corpo cresce no bote, para todo rosto encher a tela igual. */
const BULK: Record<Body, number> = {
  girl: 1.45,
  husk: 1.02,
  doctor: 1.12,
  hooded: 1,
  double: 1.16,
};
/** Ele se segura nas vigas e nos canos, um pouco abaixo do forro. */
const CEILING = lift.wallHeight - 0.62,
  CRAWL = 1.15;

/** Dono de todas as assombrações dos corredores, uma por vez. */
export class Haunting {
  readonly bodies: Record<Body, Figure> = {
    girl: waif(),
    husk: ghoul("husk"),
    doctor: ghoul("doctor"),
    hooded: ghoul("hooded"),
    double: ghoul("double"),
  };
  /** 0–1: quanto as luzes do corredor e a lanterna falham agora. */
  dark = 0;
  /** Onde o rosto está no bote: é para lá que a lanterna aponta. */
  readonly lens = new T.Vector3();
  /** 0–1: tremor da câmera no bote. */
  shake = 0;
  private hear: () => AudioEngine | undefined;
  private act?: Act;
  private last?: HauntKind;
  private figure?: Figure;
  private size = 1;
  private sound?: Presence;
  private flick = -1;
  private doused = -1;
  private bout?: { age: number; floor: number; calm: boolean };
  private h: Haunt = { ...REST };
  private trail: { x: number; z: number }[] = [];
  private tries = 0;
  private reach = 0;

  constructor(hear: () => AudioEngine | undefined) {
    this.hear = hear;
  }
  /** Os corpos, para a cena e para o aquecimento dos materiais. */
  get roots() {
    return Object.values(this.bodies).map((body) => body.root);
  }
  get busy() {
    return !!(this.act || this.bout);
  }
  /** Há um rosto na lente: a lanterna precisa baixar para não estourar. */
  get close() {
    return !!this.bout && lunge(this.bout.age, this.bout.calm).on;
  }

  /** Andar novo: esquece o que já apareceu e por onde ela andou. */
  reset() {
    this.dismiss();
    this.last = undefined;
    this.trail.length = 0;
    this.tries = 0;
  }
  /** Some com tudo na hora: captura, elevador, terminal. */
  dismiss() {
    this.clear(0.15);
    if (this.bout) this.hear()?.hushStrike();
    this.bout = undefined;
    this.dark = this.shake = 0;
  }
  private clear(fade = 0.35) {
    for (const body of Object.values(this.bodies)) body.root.visible = false;
    this.sound?.leave(fade);
    this.sound = this.figure = this.act = undefined;
    this.flick = this.doused = -1;
  }
  /** A luz falha e, quando volta, não há mais ninguém. */
  douse() {
    if (this.act && this.doused < 0) this.doused = 0;
  }

  /** Tenta começar um susto do andar no lugar onde a Kai está. */
  begin(floor: number, s: Sight, only?: HauntKind) {
    if (this.busy) return false;
    let order = only ? [only] : lineup(floor, this.last);
    // O primeiro é o do andar; se o lugar não ajuda por muito tempo, serve outro.
    this.tries++;
    if (!only && !this.last && this.tries > 12)
      order = [...order, ...lineup(floor, order[0])];
    // Melhor esperar um lugar perto do que surgir longe; a espera tem limite.
    this.reach = only ? 5 : Math.min(5, this.tries * 0.45);
    for (const kind of order) {
      Object.assign(this.h, REST, {
        lunge: 0,
        lean: 0,
        grip: undefined,
        crawl: false,
        calm: s.calm,
      });
      const act = this[kind](s);
      if (!act) continue;
      this.act = act;
      this.last = kind;
      this.tries = 0;
      return true;
    }
    return false;
  }
  /** O bote do andar, com o grito. */
  strike(floor: number, calm: boolean) {
    this.clear(0.05);
    this.bout = { age: 0, floor, calm };
    this.h = { ...REST, calm, pale: 0.35 };
    this.hear()?.strike(STRIKER[floor], calm);
  }

  /** Um quadro. Devolve `true` quando o susto em curso virou bote. */
  tick(floor: number, s: Sight) {
    this.remember(s);
    this.dark = this.shake = 0;
    const { bout } = this;
    if (bout) {
      bout.age += s.dt;
      const l = lunge(bout.age, s.calm);
      this.dark = l.dark;
      this.shake = l.shake;
      if (bout.age >= (s.calm ? LUNGE.calm : LUNGE.end)) {
        this.bout = undefined;
        this.clear();
        this.dark = 0;
      }
      return false;
    }
    if (!this.act) return false;
    if (this.flick >= 0) {
      this.flick += s.dt;
      if (!s.calm) this.dark = blink(this.flick);
      if (this.flick >= BLINK.end) this.flick = -1;
    }
    if (this.doused >= 0) {
      this.doused += s.dt;
      const t = this.doused,
        body = this.figure;
      if (!s.calm) this.dark = blink(t);
      if (body && body.root.visible) {
        this.h.age += s.dt;
        if (s.calm) this.h.fade = Math.max(0, 1 - t / BLINK.end);
        body.pose(this.h);
        if (!s.calm && t >= BLINK.gone) body.root.visible = false;
      }
      if (t >= BLINK.end) this.clear();
      return false;
    }
    const state = this.act(s);
    if (state === "end") this.clear();
    if (state !== "strike") return false;
    this.strike(floor, s.calm);
    return true;
  }
  /** No bote, o rosto acompanha a câmera já pronta para desenhar. */
  frame(camera: T.PerspectiveCamera, calm: boolean) {
    const { bout, h } = this;
    if (!bout) return;
    const l = lunge(bout.age, calm),
      body = this.bodies[STRIKER[bout.floor]],
      { root } = body;
    root.visible = l.on;
    if (!l.on) return;
    if (this.figure !== body) {
      this.take(STRIKER[bout.floor]);
      root.scale.multiplyScalar(BULK[STRIKER[bout.floor]]);
    }
    body.front.value = 1;
    const [x, y, roll] = ENTRY[bout.floor],
      far = calm ? 0 : 1 - l.in,
      upside = bout.floor === 4 && !calm;
    h.age = bout.age;
    h.calm = calm;
    h.fade = l.fade;
    h.lunge = l.in;
    h.gape = calm ? 0.5 : 0.25 + 0.75 * l.in;
    h.fit = calm ? 0 : 0.1 * l.shake;
    root.quaternion
      .copy(camera.quaternion)
      .multiply(
        spin.setFromAxisAngle(
          FRONT,
          upside ? roll : roll * (0.18 + 0.82 * far),
        ),
      );
    root.position.set(0, 0, 0);
    body.pose(h);
    root.updateMatrixWorld(true);
    // O rosto ocupa a mesma fatia da tela em qualquer campo de visão.
    const reach = l.near * (0.42 / Math.tan((camera.fov * Math.PI) / 360));
    spot
      .set(x * far * 0.6, y * far * 0.6 - 0.012, -reach)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    // Medir antes de mover: a conta usa o corpo ainda na origem.
    body.face.getWorldPosition(face);
    root.position.copy(spot).sub(face);
    this.lens.copy(spot);
    root.updateMatrixWorld(true);
  }

  // ── Peças comuns ─────────────────────────────────────────────────────────
  private take(who: Body) {
    const body = this.bodies[who];
    this.figure = body;
    body.ink.value = body.front.value = 0;
    if (who === "girl") body.root.scale.setScalar(1.2 / WAIF_HEIGHT);
    this.size = body.root.scale.y;
    body.root.scale.setScalar(this.size);
    body.root.rotation.set(0, 0, 0);
    body.root.visible = true;
    return body;
  }
  private speak() {
    return (this.sound = this.hear()?.presence());
  }
  private remember(s: Sight) {
    const { trail } = this,
      top = trail[trail.length - 1];
    if (top && Math.hypot(s.x - top.x, s.z - top.z) < 0.35) return;
    const step = trail.length > 40 ? trail.shift()! : { x: 0, z: 0 };
    step.x = s.x;
    step.z = s.z;
    trail.push(step);
  }
  private put(p: { x: number; z: number; heading: number }) {
    const { root } = this.figure!;
    root.position.set(p.x, 0, p.z);
    root.rotation.set(0, p.heading, 0);
  }
  /** Vira a cabeça para o jogador, até onde um pescoço (deles) vai. */
  private watch(s: Sight, p: { x: number; z: number; heading: number }) {
    this.h.gaze = clamp(
      wrap(Math.atan2(s.x - p.x, s.z - p.z) - p.heading),
      -1.75,
      1.75,
    );
  }
  /** Quanto o olhar da Kai está longe deste ponto, em radianos. */
  private off(s: Sight, p: { x: number; z: number }) {
    return Math.abs(wrap(Math.atan2(-(p.x - s.x), -(p.z - s.z)) - s.yaw));
  }
  /** Som e palidez conforme a distância, o lado e o que há no caminho. */
  private sense(s: Sight, p: { x: number; z: number }, loud = 1) {
    const dx = p.x - s.x,
      dz = p.z - s.z,
      d = Math.max(0.6, Math.hypot(dx, dz)),
      seen = s.seen(dx, dz, 0),
      lit = s.torch
        ? T.MathUtils.smoothstep(0.45 - this.off(s, p), 0, 0.19)
        : 0;
    this.h.pale = s.torch ? 0.75 + 0.55 * lit : 0.5;
    this.sound?.place(
      ((dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) / d) * 0.9,
      loud * Math.max(0, 1 - d / 26) ** 1.3 * (seen ? 1 : 0.55),
      seen ? 2600 + 9000 * Math.max(0, 1 - d / 16) : 620,
    );
    return { d, seen };
  }
  /** Movimento reduzido: ela só surge no meio do corredor e some. */
  private vision(p: { x: number; z: number; heading: number }, crawl = false) {
    const body = this.figure!,
      { h } = this;
    h.crawl = crawl;
    return (s: Sight) => {
      h.age += s.dt;
      h.fade = clamp(Math.min(h.age / 0.6, (2.6 - h.age) / 0.6), 0, 1);
      this.watch(s, p);
      this.sense(s, p);
      this.put(p);
      if (crawl) this.hang(p.heading);
      body.pose(h);
      return h.age > 2.6 ? "end" : "go";
    };
  }
  private hang(heading: number) {
    const { root } = this.figure!;
    root.position.y = CEILING;
    root.rotation.set(0, heading, Math.PI, "YXZ");
  }

  // ── Os sustos ────────────────────────────────────────────────────────────
  /** Térreo: a menina sai de um corredor e some no outro. */
  private runner(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      r = l && crossing(l, 5, 7.6 + this.reach);
    if (!r) return;
    const body = this.take("girl"),
      sound = this.speak(),
      p: Pace = { x: 0, z: 0, heading: 0 },
      { h } = this;
    sound?.say("child", 0.55);
    if (s.calm) {
      follow(r, r.mid, p);
      p.heading = Math.atan2(s.x - p.x, s.z - p.z);
      return this.vision(p);
    }
    // Às vezes ela para no meio, olha e só então termina de correr.
    const stops = Math.random() < 0.5;
    let d = 0,
      v = 4.4,
      held = 0;
    return (s) => {
      const halt = stops && d > r.mid - 0.5 && held < 0.8,
        from = d;
      v += ((halt ? 0 : held ? 5.6 : 4.4) - v) * (1 - Math.exp(-s.dt * 10));
      if (halt && v < 1) held += s.dt;
      d += v * s.dt;
      follow(r, d, p);
      h.age += s.dt;
      h.travel = d / this.size;
      h.run = Math.min(1, v / 4.2);
      h.gape = held && halt ? clamp((held - 0.22) / 0.1, 0, 1) : h.gape * 0.86;
      this.watch(s, p);
      this.sense(s, p);
      const { stride } = body;
      if (footfalls(from / this.size, h.travel, stride))
        sound?.tread("bare", 0.6 + 0.4 * h.run);
      this.put(p);
      body.root.visible = d < r.length;
      body.pose(h);
      // Os passos ainda se afastam um pouco, já atrás da parede.
      return d > r.length + 3.5 ? "end" : "go";
    };
  }
  /** Parada no fundo do corredor, até a luz falhar. */
  private still(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      p = l && stand(l, 7.2, 11.6);
    if (!p || !s.seen(p.x - s.x, p.z - s.z, 0)) return;
    const body = this.take("girl"),
      sound = this.speak(),
      { h } = this;
    if (s.calm) return this.vision(p);
    let watched = 0,
      snapped = 0;
    return (s) => {
      h.age += s.dt;
      const { d, seen } = this.sense(s, p);
      if (seen && this.off(s, p) < 0.4) watched += s.dt;
      if (!snapped && (watched > 1.5 || (seen && d < 6.5) || h.age > 8)) {
        snapped = h.age;
        sound?.say("crack");
        sound?.say("giggle", 0.12);
      }
      h.gape = snapped ? Math.min(1, (h.age - snapped) / 0.1) : 0;
      this.watch(s, p);
      this.put(p);
      body.pose(h);
      if (snapped && h.age - snapped > 0.75) this.douse();
      return "go";
    };
  }
  /** Um vulto rápido demais para ter certeza; às vezes ele volta. */
  private streak(s: Sight): Act | undefined {
    const find = (s: Sight, far: number) => {
      const l = lane(s.x, s.z, s.yaw);
      return l && crossing(l, 4.7, far);
    };
    let r = find(s, 7.6 + this.reach);
    if (!r) return;
    const body = this.take("husk"),
      sound = this.speak(),
      p: Pace = { x: 0, z: 0, heading: 0 },
      { h } = this,
      speed = 13;
    body.ink.value = 1;
    // Esticado no sentido da corrida, como um borrão.
    body.root.scale.z = this.size * 1.3;
    if (s.calm) {
      sound?.say("rush", 0.6);
      follow(r, r.mid, p);
      return this.vision(p);
    }
    sound?.say("rush", r.mid / speed);
    let d = 0,
      wait = 0,
      back = Math.random() < 0.4;
    return (s) => {
      if (wait > 0) {
        // Silêncio. E de novo, mais perto.
        wait -= s.dt;
        if (wait > 0) return "go";
        const next = find(s, 9);
        if (!next) return "end";
        r = next;
        d = 0;
        sound?.say("rush", r.mid / speed);
      }
      const from = d;
      d += speed * s.dt;
      follow(r!, d, p);
      h.age += s.dt;
      h.run = 1;
      h.travel = d / this.size;
      this.watch(s, p);
      this.sense(s, p, 1.25);
      if (footfalls(from / this.size, h.travel, body.stride))
        sound?.tread("bare", 1);
      this.put(p);
      body.root.visible = d < r!.length;
      body.pose(h);
      // A lanterna falha logo depois que ele passa.
      if (from < r!.mid + 1.6 && d >= r!.mid + 1.6) this.flick = 0;
      if (d < r!.length + 3 || this.flick >= 0) return "go";
      if (!back) return "end";
      back = false;
      wait = 0.7 + Math.random() * 0.9;
      return "go";
    };
  }
  /** Alguém espia da quina. Olhou de volta, ele recolhe. */
  private peeker(s: Sight): Act | undefined {
    const find = (s: Sight, near: number, far: number) => {
      const l = lane(s.x, s.z, s.yaw);
      return l && nook(l, near, far);
    };
    let n = find(s, 6.2, 13.5);
    if (!n) return;
    const body = this.take("hooded"),
      sound = this.speak(),
      { h } = this;
    h.gape = 0.12;
    let lean = 0,
      looked = 0,
      phase: "out" | "in" | "flee" = "out",
      clock = 0,
      run = 0,
      again = Math.random() < 0.6;
    const p = { x: 0, z: 0, heading: 0 };
    sound?.say("scrape", 0.25);
    return (s) => {
      h.age += s.dt;
      clock += s.dt;
      const { side } = n!;
      p.x = n!.x;
      p.z = n!.z;
      p.heading = n!.heading;
      const { d } = this.sense(s, p, 1.1);
      if (phase === "out") {
        lean += (1 - lean) * (1 - Math.exp(-s.dt * 2.4));
        // A quina o esconde: basta olhar para lá.
        if (this.off(s, p) < 0.3 && lean > 0.55) looked += s.dt;
        else looked = Math.max(0, looked - s.dt);
        if (looked > 0.75 || d < 4.6 || exposed(n!, s.x, s.z) || clock > 11) {
          phase = "in";
          clock = 0;
          sound?.say("gasp");
        }
      } else if (phase === "in") {
        lean *= Math.exp(-s.dt * 16);
        if (clock > 0.24) {
          phase = "flee";
          clock = run = 0;
        }
      } else {
        // Já fora de vista: só os pés descalços indo embora.
        const from = run;
        run += 5 * s.dt;
        if (footfalls(from, run, 2)) sound?.tread("bare", 0.95);
        p.x += side * run * Math.cos(p.heading);
        p.z -= side * run * Math.sin(p.heading);
        this.sense(s, p, 1.1);
        if (run > 6.5) {
          const next = again && find(s, 5, 10);
          again = false;
          if (!next) return "end";
          n = next;
          phase = "out";
          clock = looked = lean = 0;
          sound?.say("scrape", 0.25);
        }
      }
      body.root.visible = phase !== "flee";
      if (phase !== "flee") {
        const out = 0.27 * lean;
        p.x -= side * out * Math.cos(p.heading);
        p.z += side * out * Math.sin(p.heading);
        h.lean = -side * lean;
        h.fade = s.calm ? clamp(lean * 1.6, 0, 1) : 1;
        // Punho rente à parede do corredor, dedos para o lado da Kai.
        h.grip = [
          (-side * (HIDE - out + 0.035)) / this.size,
          1.12,
          (BEHIND - 0.09) / this.size,
        ];
        this.watch(s, p);
        this.put(p);
        body.pose(h);
      }
      return "go";
    };
  }
  /** De costas no meio do corredor. A cada piscada da luz, mais perto. */
  private turned(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      spot = l && stand(l, 9, 19);
    if (!spot || !s.seen(spot.x - s.x, spot.z - s.z, 0)) return;
    const body = this.take("doctor"),
      sound = this.speak(),
      p = { ...spot, heading: spot.heading + Math.PI },
      { h } = this;
    if (s.calm) return this.vision(p);
    let stage = 0,
      watched = 0,
      away = 0,
      twist = -1,
      moved = true;
    return (s) => {
      h.age += s.dt;
      const { d, seen } = this.sense(s, p);
      if (seen && this.off(s, p) < 0.55) {
        watched += s.dt;
        away = 0;
      } else away += s.dt;
      // Desviou o olhar: quando voltar, não tem ninguém.
      if ((away > 0.9 || h.age > 14) && twist < 0) return "end";
      if (twist < 0) {
        if (!moved && this.flick >= BLINK.gone) {
          // No escuro ele encurta a distância, sempre de costas.
          moved = true;
          const next = Math.max(2.5, d * (stage === 1 ? 0.6 : 0.52));
          p.x = s.x + ((p.x - s.x) / d) * next;
          p.z = s.z + ((p.z - s.z) / d) * next;
          p.heading = Math.atan2(p.x - s.x, p.z - s.z);
          sound?.tread("boot", 1);
        }
        const last = d < 3.4;
        if (moved && watched > (last ? 0.9 : 1.35)) {
          watched = 0;
          if (last) {
            twist = 0;
            sound?.say("crack");
            sound?.say("crack", 0.34);
            sound?.say("crack", 0.6);
          } else {
            stage++;
            moved = false;
            this.flick = 0;
          }
        }
        h.gaze = 0;
      } else {
        // Só a cabeça vira, aos trancos, até ficar de frente.
        twist += s.dt;
        const notch = [0, 0.34, 0.6].reduce(
          (sum, at) => sum + clamp((twist - at) / 0.09, 0, 1),
          0,
        );
        h.gaze = (notch / 3) * Math.PI;
        h.gape = clamp((twist - 0.6) / 0.2, 0, 1) * 0.5;
        if (twist > 1.02) return "strike";
      }
      this.put(p);
      body.pose(h);
      return "go";
    };
  }
  /** Pelo teto: vem até perto, olha para baixo e volta de costas. */
  private crawler(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      r = l && approach(l, 6.6, 10.5 + this.reach, 4.3);
    if (!r) return;
    const body = this.take("husk"),
      sound = this.speak(),
      p: Pace = { x: 0, z: 0, heading: 0 },
      { h } = this;
    if (s.calm) {
      follow(r, r.length, p);
      return this.vision(p, true);
    }
    h.crawl = true;
    let d = 0,
      v = 3.3,
      held = 0;
    return (s) => {
      // Se a Kai avança, ele para antes de passar por cima dela.
      const under = Math.hypot(p.x - s.x, p.z - s.z) < 3.4 && d > 4,
        halt = held < 1.7 && (held > 0 || under || d > r.length - 0.4),
        from = d;
      v += ((halt ? 0 : held ? -6.8 : 3.3) - v) * (1 - Math.exp(-s.dt * 8));
      if (halt && Math.abs(v) < 0.5) {
        if (!held) sound?.say("breath", 0.1);
        held += s.dt;
      }
      d += v * s.dt;
      follow(r, Math.max(0, d), p);
      h.age += s.dt;
      h.travel = d / this.size;
      h.run = clamp(Math.abs(v) / 2.4, 0.12, 1);
      // Para, acha a Kai lá embaixo, e a cabeça tomba.
      h.gape = held && halt ? clamp((held - 0.6) / 0.12, 0, 1) : h.gape * 0.92;
      this.watch(s, p);
      this.sense(s, p, 1.15);
      const n = taps(
        Math.min(from, d) / this.size,
        Math.max(from, d) / this.size,
        CRAWL,
        CRAWL_BEATS,
      );
      if (n) sound?.tread("nail", 0.75 + 0.25 * Math.min(1, Math.abs(v) / 5));
      this.put(p);
      this.hang(p.heading);
      body.root.visible = d > 0;
      body.pose(h);
      return held && d < -3 ? "end" : "go";
    };
  }
  /** Os passos que continuam depois que os seus param. */
  private follower(s: Sight): Act | undefined {
    if (!s.walking || this.trail.length < 14) return;
    const body = this.take("hooded"),
      sound = this.speak(),
      { h } = this,
      due: number[] = [],
      p = { x: s.x, z: s.z, heading: 0 };
    body.root.visible = false;
    let steps = s.steps,
      heard = 0,
      gap = 5.2,
      stopped = 0,
      shown = -1;
    /** Um ponto do caminho dela, `far` metros para trás. */
    const behind = (s: Sight, far: number) => {
      let left = far,
        x = s.x,
        z = s.z;
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const q = this.trail[i],
          leg = Math.hypot(q.x - x, q.z - z);
        if (leg >= left) {
          p.x = x + ((q.x - x) * left) / leg;
          p.z = z + ((q.z - z) * left) / leg;
          return true;
        }
        left -= leg;
        x = q.x;
        z = q.z;
      }
      return false;
    };
    return (s) => {
      h.age += s.dt;
      if (shown >= 0) {
        shown += s.dt;
        h.fade = s.calm ? Math.min(1, shown / 0.4) : 1;
        h.gape = clamp((shown - 0.28) / 0.12, 0, 1);
        this.watch(s, p);
        this.sense(s, p);
        body.pose(h);
        return shown > 0.62 ? "strike" : "go";
      }
      // O passo dele vem logo depois do dela, um pouco mais perto a cada um.
      for (; steps < s.steps; steps++) {
        due.push(h.age + 0.29);
        gap = Math.max(2.7, gap - 0.2);
      }
      if (s.walking) stopped = 0;
      else {
        if (!stopped && heard > 2) due.push(h.age + 0.36, h.age + 0.86);
        stopped += s.dt;
      }
      if (!behind(s, gap)) return "end";
      this.sense(s, p, 1.15);
      while (due.length && due[0] <= h.age) {
        due.shift();
        heard++;
        sound?.tread("bare", 0.95);
      }
      if (heard > 2 && this.off(s, p) < 0.85) {
        // Ela se virou: ele está ali.
        for (const far of [gap, 3.4, 2.8, 2.3])
          if (behind(s, far) && s.seen(p.x - s.x, p.z - s.z, 0.25)) {
            if (Math.hypot(p.x - s.x, p.z - s.z) < 1.9) continue;
            p.heading = Math.atan2(s.x - p.x, s.z - p.z);
            this.put(p);
            body.root.visible = true;
            shown = 0;
            sound?.say("gasp");
            return "go";
          }
        return "end";
      }
      if (h.age > 17 || stopped > 3.4) {
        // Não olhou. Só o ar na nuca, e mais nada.
        sound?.place(Math.random() < 0.5 ? -0.75 : 0.75, 0.95, 3200);
        sound?.say("breath");
        body.root.visible = false;
        this.sound = undefined;
        window.setTimeout(() => sound?.leave(0.6), 2200);
        return "end";
      }
      return "go";
    };
  }
  /** Ela mesma, no fim do corredor, andando como num espelho. */
  private mirror(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw, 8),
      far = l && stand(l, 17 - this.reach, 34);
    if (!l || !far || !s.seen(far.x - s.x, far.z - s.z, 0)) return;
    const body = this.take("double"),
      sound = this.speak(),
      { h } = this,
      { ax, az, rx, rz } = l,
      ox = s.x,
      oz = s.z,
      // Mesmo lado do corredor, à mesma distância do vidro que não existe.
      side = (s.x - far.x) * rx + (s.z - far.z) * rz,
      p = { x: far.x + rx * side, z: far.z + rz * side, heading: far.heading };
    if (s.calm) return this.vision(p);
    let own = 0,
      away = 0,
      speed = 0;
    return (s) => {
      h.age += s.dt;
      const go = (s.x - ox) * ax + (s.z - oz) * az,
        slip = (s.x - ox) * rx + (s.z - oz) * rz,
        near = Math.hypot(p.x - s.x, p.z - s.z);
      // Perto demais, o reflexo deixa de obedecer: a Kai para e ela não.
      if (own > 0 || near < 5 || (near < 9 && !s.walking && h.age > 1.5))
        own += s.dt * 2.6;
      const x = far.x + rx * (side + slip) - ax * (go + own),
        z = far.z + rz * (side + slip) - az * (go + own),
        moved = Math.hypot(x - p.x, z - p.z);
      if (!open(index(x, z))) {
        this.douse();
        return "go";
      }
      p.x = x;
      p.z = z;
      // O rumo dela, invertido como no vidro.
      const fx = -Math.sin(s.yaw),
        fz = -Math.cos(s.yaw),
        ahead = fx * ax + fz * az,
        across = fx * rx + fz * rz;
      p.heading = own
        ? Math.atan2(s.x - x, s.z - z)
        : Math.atan2(-ahead * ax + across * rx, -ahead * az + across * rz);
      speed +=
        (moved / Math.max(1e-3, s.dt) - speed) * (1 - Math.exp(-s.dt * 12));
      const from = h.travel;
      h.travel += moved / this.size;
      h.run = clamp(speed / 7.4, 0, 1);
      h.gape = own ? clamp((own - 0.6) / 2, 0, 1) * 0.7 : 0;
      this.watch(s, p);
      const { d, seen } = this.sense(s, p, 1.1);
      if (footfalls(from, h.travel, body.stride)) sound?.tread("boot", 0.9);
      this.put(p);
      body.pose(h);
      away = seen && this.off(s, p) < 1.1 ? 0 : away + s.dt;
      if (away > 0.7) return "end";
      if (h.age > 24 || d > 30) this.douse();
      return own && d < 2.3 ? "strike" : "go";
    };
  }
}
const FRONT = new T.Vector3(0, 0, 1),
  spin = new T.Quaternion(),
  spot = new T.Vector3(),
  face = new T.Vector3();
