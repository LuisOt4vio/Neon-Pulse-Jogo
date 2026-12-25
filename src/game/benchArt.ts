// As bancadas das tasks: cada uma desenha a sua máquina a partir do estado
// vivo da caixa e transforma o ponteiro em gestos (arrastar, girar, apertar).
import type { Board, TaskKind } from "./taskRun";
import { total } from "./fuses";
import { EXIT, middle, type Jam, type JunkKind } from "./jam";
import { flood, openings, type Pipes } from "./pipes";
import {
  ball,
  BENCH,
  blot,
  box,
  clamp,
  CONDENSED,
  type Ctx,
  depth,
  dice,
  grad,
  INK,
  keycap,
  label,
  layered,
  plate,
  screw,
  Sparks,
  tone,
} from "./benchTools";

/** O que a mão faz na caixa; quem recebe é o jogo. */
export type Hands = {
  press(i: number, side?: "left" | "right"): void;
  seat(line: number, slot: number): void;
  drop(): void;
  drag(x: number, y: number): void;
  grip(on: boolean): void;
  turn(radians: number): void;
};
export type Bench = {
  draw(p: Ctx, board: Board, now: number, dt: number): void;
  down?(x: number, y: number): void;
  move?(x: number, y: number): void;
  up?(x: number, y: number): void;
  /** Há algo para pegar aqui? Decide o cursor. */
  over(x: number, y: number): boolean;
};
type Of<K extends TaskKind> = Extract<Board, { kind: K }>;
export type BenchKind = Exclude<TaskKind, "breakers" | "valve">;

const { w: WIDE, h: TALL } = BENCH;
/** Fundo pintado uma vez, na resolução em que a bancada está. */
function still(paint: (p: Ctx) => void) {
  let kept: HTMLCanvasElement | undefined,
    scale = 0;
  return (p: Ctx, s = p.getTransform().a) => {
    if (!kept || s !== scale) {
      scale = s;
      kept = document.createElement("canvas");
      kept.width = Math.ceil(WIDE * s);
      kept.height = Math.ceil(TALL * s);
      const q = kept.getContext("2d")!;
      q.scale(s, s);
      paint(q);
    }
    p.drawImage(kept, 0, 0, WIDE, TALL);
  };
}
const near = (x: number, y: number, a: number, b: number, r: number) =>
  Math.hypot(x - a, y - b) <= r;

// ——— Cabos: corda de verdade, com peso; o plugue vem na mão ———
class Rope {
  readonly at: { x: number; y: number; px: number; py: number }[];
  length: number;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly rest: number,
    seed: number,
  ) {
    this.length = rest;
    this.at = Array.from({ length: 13 }, (_, i) => {
      const q = {
        x: x + Math.sin(seed * 2.4) * i * 1.6,
        y: y + (i / 12) * rest,
      };
      return { ...q, px: q.x, py: q.y };
    });
  }
  get tip() {
    return this.at[12];
  }
  step(dt: number, end?: { x: number; y: number }) {
    const n = 12,
      reach = end ? Math.hypot(end.x - this.x, end.y - this.y) : 0,
      want = end ? Math.max(this.rest * 0.8, reach * 1.07 + 6) : this.rest;
    // O cabo corre um pouco de dentro do conduíte quando puxam.
    this.length +=
      (want - this.length) *
      (1 - Math.exp(-dt * (want < this.length ? 3.2 : 16)));
    const part = this.length / n,
      h = Math.min(dt, 0.033);
    for (const q of this.at) {
      const vx = clamp((q.x - q.px) * 0.955, -9, 9),
        vy = clamp((q.y - q.py) * 0.955, -9, 9);
      q.px = q.x;
      q.py = q.y;
      q.x += vx;
      q.y += vy + 1500 * h * h;
    }
    for (let k = 0; k < 14; k++) {
      for (const q of this.at) if (q.y < this.y) q.y = this.y;
      this.at[0].x = this.x;
      this.at[0].y = this.y;
      if (end) {
        this.tip.x = end.x;
        this.tip.y = end.y;
      }
      for (let i = 0; i < n; i++) {
        const a = this.at[i],
          b = this.at[i + 1],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1,
          f = ((d - part) / d) * 0.5;
        a.x += dx * f;
        a.y += dy * f;
        b.x -= dx * f;
        b.y -= dy * f;
      }
    }
  }
  path() {
    const c = new Path2D(),
      a = this.at;
    c.moveTo(this.x, this.y);
    for (let i = 1; i < 12; i++)
      c.quadraticCurveTo(
        a[i].x,
        a[i].y,
        (a[i].x + a[i + 1].x) / 2,
        (a[i].y + a[i + 1].y) / 2,
      );
    c.lineTo(this.tip.x, this.tip.y);
    return c;
  }
}

function wires(hands: Hands, calm: boolean): Bench {
  const sparks = new Sparks(),
    TOP = 40,
    LOW = 268;
  let ropes: Rope[] = [],
    b: Of<"wires"> | undefined,
    hand: { x: number; y: number } | undefined,
    errors = 0,
    hot = 0,
    held = -1;
  const column = (i: number) => {
    const n = ropes.length;
    return WIDE / 2 + (i - (n - 1) / 2) * Math.min(104, 520 / n);
  };
  const back = still((p) => {
    plate(p, 11);
    // Conduíte serrado em cima, régua de porcelana embaixo.
    box(p, 26, 12, WIDE - 52, 34, 4, "#050606");
    box(
      p,
      26,
      10,
      WIDE - 52,
      32,
      4,
      grad(p, 0, 10, 0, 42, [
        [0, "#6b706a"],
        [0.25, "#474c48"],
        [1, "#1a1d1b"],
      ]),
    );
    box(p, 26, LOW - 32, WIDE - 52, 72, 7, "#040404");
    box(
      p,
      26,
      LOW - 36,
      WIDE - 52,
      70,
      7,
      grad(p, 0, LOW - 36, 0, LOW + 34, [
        [0, "#cfc7b1"],
        [0.12, "#a9a18b"],
        [1, "#6d6655"],
      ]),
    );
    const r = dice(5);
    for (let i = 0; i < 60; i++) {
      p.fillStyle = `rgba(60,44,24,${r() * 0.14})`;
      p.beginPath();
      p.arc(26 + r() * (WIDE - 52), LOW - 34 + r() * 66, 2 + r() * 12, 0, 7);
      p.fill();
    }
    p.strokeStyle = "rgba(40,30,18,.6)";
    p.lineWidth = 1.2;
    p.beginPath();
    p.moveTo(486, LOW - 36);
    p.lineTo(494, LOW - 12);
    p.lineTo(487, LOW + 8);
    p.lineTo(497, LOW + 34);
    p.stroke();
    for (const x of [40, WIDE - 40]) screw(p, x, LOW - 1, 7, x);
  });
  /** Anéis brancos: o mesmo número no cabo e na tomada, para quem não vê cor. */
  const rings = (p: Ctx, x: number, y: number, n: number) => {
    for (let k = 0; k < n; k++)
      box(p, x - 8, y - k * 5, 16, 2.4, 1, "rgba(238,232,214,.9)");
  };
  const plug = (
    p: Ctx,
    x: number,
    y: number,
    a: number,
    c: number,
    i: number,
  ) => {
    p.save();
    p.translate(x, y);
    p.rotate(a);
    for (const s of [-4.5, 4.5])
      box(
        p,
        s - 1.8,
        10,
        3.6,
        13,
        1.4,
        grad(p, s - 2, 0, s + 2, 0, [
          [0, "#f0c987"],
          [1, "#7a5423"],
        ]),
      );
    box(p, -12, -21, 24, 34, 6, "#070707");
    box(
      p,
      -11,
      -21,
      22,
      32,
      5,
      grad(p, -11, 0, 11, 0, [
        [0, tone(c, -0.62)],
        [0.35, tone(c, -0.12)],
        [0.5, tone(c, 0.12)],
        [1, tone(c, -0.7)],
      ]),
    );
    rings(p, 0, 5, i + 1);
    p.restore();
  };
  const socket = (j: number) => ({ x: column(j), y: LOW - 8 });
  const grabbed = (x: number, y: number) =>
    b
      ? ropes.findIndex(
          (r, i) => !b!.wires.linked[i] && near(x, y, r.tip.x, r.tip.y + 2, 30),
        )
      : -1;
  return {
    over: (x, y) => !!hand || grabbed(x, y) >= 0,
    down(x, y) {
      const i = grabbed(x, y);
      if (i < 0) return;
      hand = { x, y };
      hands.press(i, "left");
    },
    move(x, y) {
      if (hand) hand = { x, y };
    },
    up(x, y) {
      if (!hand) return;
      hand = undefined;
      const j = ropes.findIndex((_, k) =>
        near(x, y, socket(k).x, socket(k).y, 40),
      );
      if (j >= 0) hands.press(j, "right");
      else hands.drop();
    },
    draw(p, board, now, dt) {
      if (board.kind !== "wires") return;
      b = board;
      const w = board.wires,
        n = w.colors.length;
      if (ropes.length !== n) {
        ropes = w.colors.map((_, i) => new Rope(0, TOP, 0, i));
        ropes = w.colors.map(
          (_, i) => new Rope(column(i), TOP, 112 + ((i * 37) % 46), i),
        );
        errors = w.errors;
      }
      if (hand && w.pick < 0) hand = undefined;
      if (w.errors !== errors) {
        errors = w.errors;
        const at = (ropes[held] ?? ropes[0]).tip;
        sparks.burst(at.x, at.y + 16, 34);
      }
      held = w.pick;
      const live = board.surge === "live";
      hot += ((live ? 1 : 0) - hot) * (1 - Math.exp(-dt * 24));
      back(p);
      // Lâmpada de aviso da corrente.
      const warn =
        board.surge === "warn" && (calm || Math.sin(now * 38) > -0.2);
      ball(p, WIDE / 2, 26, 9, [
        [0, live ? "#fff" : warn ? "#ffe2a0" : "#5b4a3a"],
        [0.5, live ? "#ff5a42" : warn ? "#f0a030" : "#2a1c14"],
        [1, live ? "#6b0f08" : warn ? "#6b3a08" : "#100a07"],
      ]);
      if (live || warn) {
        p.globalCompositeOperation = "lighter";
        ball(
          p,
          WIDE / 2,
          26,
          60,
          [
            [0, live ? "rgba(255,70,40,.5)" : "rgba(240,160,48,.4)"],
            [1, "rgba(0,0,0,0)"],
          ],
          0,
          0,
        );
        p.globalCompositeOperation = "source-over";
      }
      // Tomadas: rosca de latão, furos e a marca pintada do cabo certo.
      for (let j = 0; j < n; j++) {
        const { x, y } = socket(j),
          i = w.order.indexOf(j);
        ball(p, x, y + 2, 25, [
          [0, "#000"],
          [1, "#000"],
        ]);
        ball(p, x, y, 23, [
          [0, "#d9b274"],
          [0.55, "#8a6433"],
          [1, "#3a2611"],
        ]);
        ball(p, x, y, 16, [
          [0, "#2a2a28"],
          [1, "#0a0a0a"],
        ]);
        for (const s of [-4.5, 4.5])
          box(p, x + s - 2.6, y - 5, 5.2, 10, 2, "#000");
        box(p, x - 27, y + 27, 54, 13, 3, tone(w.colors[i], -0.3));
        rings(p, x, y + 37.5, 0);
        for (let k = 0; k <= i; k++)
          box(p, x - (i * 7) / 2 + k * 7 - 1.4, y + 29, 2.8, 9, 1, "#eee8d6");
        if (!w.linked[i] && w.pick >= 0 && !hand)
          keycap(p, j + 1, x + 30, y - 14);
      }
      const order = w.colors.map((_, i) => i);
      if (w.pick >= 0) order.push(order.splice(w.pick, 1)[0]);
      for (const i of order) {
        const rope = ropes[i],
          c = w.colors[i],
          { x, y } = socket(w.order[i]),
          held = w.pick === i;
        // No teclado o cabo escolhido fica erguido, esperando o destino.
        rope.step(
          dt,
          w.linked[i]
            ? { x, y: y - 12 }
            : held
              ? (hand ?? {
                  x: rope.x,
                  y: 118 + (calm ? 0 : Math.sin(now * 5) * 4),
                })
              : undefined,
        );
        const path = rope.path(),
          a = rope.at,
          angle = w.linked[i]
            ? 0
            : clamp(
                Math.atan2(a[10].x - a[12].x, a[12].y - a[10].y),
                -1.1,
                1.1,
              );
        p.lineCap = "butt";
        p.lineJoin = "round";
        p.save();
        p.translate(5, 7);
        layered(p, path, [[12, "rgba(0,0,0,.4)"]]);
        p.restore();
        layered(p, path, [
          [12.5, "#060606"],
          [10, tone(c, -0.6)],
          [6.5, tone(c, -0.28)],
          [2, tone(c, 0.22)],
        ]);
        if (hot > 0.03) {
          p.globalCompositeOperation = "lighter";
          p.setLineDash([14, 22]);
          p.lineDashOffset = -now * 900;
          layered(p, path, [[7, `rgba(255,214,150,${0.75 * hot})`]]);
          p.setLineDash([]);
          p.globalCompositeOperation = "source-over";
        }
        box(p, rope.x - 11, TOP - 8, 22, 12, 3, "#0b0c0b");
        plug(p, rope.tip.x, rope.tip.y, angle, c, i);
        if (!w.linked[i] && w.pick < 0) keycap(p, i + 1, rope.x + 22, TOP + 18);
      }
      if (live && !calm && Math.random() < dt * 26)
        sparks.burst(column(Math.floor(Math.random() * n)), TOP + 6, 5, 0.7);
      sparks.draw(p, dt);
      depth(p);
    },
  };
}

// ——— Fusíveis ———
const LINES = ["Luz do andar", "Trava", "Freio", "Motor"];
function fuses(hands: Hands): Bench {
  const sparks = new Sparks(),
    SPLIT = 402;
  let f: Of<"fuses">["fuses"] | undefined,
    hand: { x: number; y: number } | undefined,
    burnt = { i: -1, at: -9, x: 0, y: 0 },
    errors = 0,
    held = -1,
    clock = 0;
  const show: { x: number; y: number }[] = [];
  const back = still((p) => {
    plate(p, 23);
    box(p, SPLIT, 14, WIDE - SPLIT - 14, TALL - 28, 8, "#050505");
    box(
      p,
      SPLIT + 3,
      18,
      WIDE - SPLIT - 20,
      TALL - 35,
      7,
      grad(p, 0, 18, 0, TALL, [
        [0, "#15110c"],
        [1, "#241c13"],
      ]),
    );
  });
  const lineY = (k: number) => {
    const h = (TALL - 26) / f!.lines.length;
    return 13 + h * (k + 0.5);
  };
  const slotAt = (k: number, s: number) => ({ x: 212 + s * 108, y: lineY(k) });
  const trayAt = (i: number) => ({
    x: SPLIT + 58 + (i % 2) * 108,
    y: 48 + Math.floor(i / 2) * 58,
  });
  const home = (i: number) => {
    for (let k = 0; k < f!.lines.length; k++) {
      const s = f!.lines[k].slots.indexOf(i);
      if (s >= 0) return slotAt(k, s);
    }
    return trayAt(i);
  };
  const tube = (p: Ctx, x: number, y: number, amps: number, dead = 0) => {
    box(p, x - 45, y - 14, 92, 32, 7, "rgba(0,0,0,.55)");
    for (const s of [-1, 1])
      box(
        p,
        x + (s < 0 ? -46 : 28),
        y - 16,
        18,
        32,
        3,
        grad(p, 0, y - 16, 0, y + 16, [
          [0, "#f0d3a0"],
          [0.3, "#b98d4e"],
          [1, "#4b3213"],
        ]),
      );
    box(
      p,
      x - 29,
      y - 14,
      58,
      28,
      2,
      grad(p, 0, y - 14, 0, y + 14, [
        [0, dead ? "#4d463c" : "#dfe6dc"],
        [0.35, dead ? "#1b1713" : "#8f9a90"],
        [1, dead ? "#050403" : "#39423b"],
      ]),
    );
    // Etiqueta de papel com a corrente.
    box(p, x - 19, y - 11, 38, 22, 1, dead ? "#2a2118" : "#ddd3b6");
    label(
      p,
      amps + "A",
      x,
      y + 1,
      19,
      dead ? "#0c0907" : "#2a2016",
      "center",
      CONDENSED,
    );
  };
  const pickable = (x: number, y: number) =>
    f
      ? f.amps.findIndex((_, i) => {
          const h = home(i);
          return Math.abs(x - h.x) < 50 && Math.abs(y - h.y) < 24;
        })
      : -1;
  return {
    over: (x, y) => !!hand || pickable(x, y) >= 0,
    down(x, y) {
      const i = pickable(x, y);
      if (i < 0) return;
      hand = { x, y };
      hands.press(i, "left");
    },
    move(x, y) {
      if (hand) hand = { x, y };
    },
    up(x, y) {
      if (!hand || !f) return;
      hand = undefined;
      for (let k = 0; k < f.lines.length; k++)
        for (let s = 0; s < 2; s++) {
          const q = slotAt(k, s);
          if (Math.abs(x - q.x) < 56 && Math.abs(y - q.y) < 40)
            return hands.seat(k, s);
        }
      hands.drop();
    },
    draw(p, board, now, dt) {
      if (board.kind !== "fuses") return;
      f = board.fuses;
      clock = now;
      if (hand && f.held < 0) hand = undefined;
      if (f.errors !== errors) {
        errors = f.errors;
        const at = show[held] ?? { x: 260, y: 160 };
        burnt = { i: held, at: now, ...at };
        sparks.burst(at.x, at.y, 30);
        sparks.burst(at.x, at.y, 8, 1, false);
      }
      held = f.held;
      back(p);
      f.lines.forEach((l, k) => {
        const y = lineY(k),
          sum = total(f!, k),
          ok = sum === l.need;
        box(p, 14, y - 29, SPLIT - 30, 58, 6, "rgba(0,0,0,.42)");
        ball(p, 32, y - 11, 8, [
          [0, ok ? "#f2ffe9" : "#6b4a30"],
          [0.55, ok ? "#5fb457" : "#2b1a10"],
          [1, ok ? "#143a12" : "#0d0806"],
        ]);
        label(p, LINES[k], 47, y - 11, 14, INK.bone, "left");
        // Medidor: a faixa clara é a carga pedida.
        box(p, 24, y + 4, 122, 15, 3, "#060606");
        const full = 106 / l.need;
        box(
          p,
          26,
          y + 6,
          Math.max(0, sum * full),
          11,
          2,
          ok ? "#6fb468" : "#c08a35",
        );
        box(p, 26 + l.need * full - 1, y + 2, 3, 19, 1, INK.bone);
        label(
          p,
          sum + " / " + l.need,
          86,
          y + 12,
          13,
          "#f4f1e8",
          "center",
          CONDENSED,
        );
        for (let s = 0; s < 2; s++) {
          const q = slotAt(k, s);
          box(p, q.x - 51, q.y - 22, 102, 46, 5, "#050505");
          box(
            p,
            q.x - 51,
            q.y - 24,
            102,
            46,
            5,
            grad(p, 0, q.y - 24, 0, q.y + 22, [
              [0, "#c9c1ab"],
              [0.2, "#99917c"],
              [1, "#565040"],
            ]),
          );
          box(p, q.x - 31, q.y - 17, 62, 32, 3, "#14110d");
          for (const e of [-39, 39])
            box(p, q.x + e - 8, q.y - 17, 16, 32, 2, "#7a5a2c");
        }
        if (f!.held >= 0 && !hand) keycap(p, k + 1, 158, y);
      });
      const order = f.amps.map((_, i) => i);
      if (f.held >= 0) order.push(order.splice(f.held, 1)[0]);
      for (const i of order) {
        const goal = f.held === i ? hand : undefined,
          h = goal ?? home(i),
          s = (show[i] ??= { ...h }),
          k = goal ? 1 : 1 - Math.exp(-dt * 20);
        s.x += (h.x - s.x) * k;
        s.y += (h.y - s.y - (f.held === i && !hand ? 7 : 0)) * k;
        const dead = burnt.i === i ? clamp(1 - (clock - burnt.at) / 0.9) : 0;
        if (f.held === i) {
          p.save();
          p.shadowColor = "rgba(244,241,232,.8)";
          p.shadowBlur = 12 * p.getTransform().a;
          tube(p, s.x, s.y, f.amps[i], dead);
          p.restore();
        } else tube(p, s.x, s.y, f.amps[i], dead);
        if (f.held < 0) keycap(p, i + 1, s.x - 37, s.y - 13);
      }
      sparks.draw(p, dt);
      depth(p);
    },
  };
}

// ——— Gerador de manivela ———
function crank(hands: Hands, calm: boolean): Bench {
  const sparks = new Sparks(),
    CX = 192,
    CY = 170,
    ARM = 104;
  let last: number | undefined,
    errors = 0,
    needle = 0,
    glow = 0;
  const back = still((p) => {
    plate(p, 37);
    ball(p, CX, CY + 5, 150, [
      [0, "#000"],
      [1, "#000"],
    ]);
    ball(p, CX, CY, 146, [
      [0, "#39403b"],
      [0.7, "#1d211f"],
      [1, "#0a0c0b"],
    ]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + 0.2;
      screw(p, CX + Math.cos(a) * 134, CY + Math.sin(a) * 134, 6, a * 3);
    }
    // Setas gravadas do sentido de giro.
    p.strokeStyle = "rgba(232,228,216,.4)";
    p.fillStyle = "rgba(232,228,216,.4)";
    p.lineWidth = 4;
    for (const from of [-2.5, 0.64]) {
      p.beginPath();
      p.arc(CX, CY, 121, from, from + 0.9);
      p.stroke();
      const a = from + 0.98;
      p.save();
      p.translate(CX + Math.cos(a) * 121, CY + Math.sin(a) * 121);
      p.rotate(a + Math.PI / 2);
      p.beginPath();
      p.moveTo(9, 0);
      p.lineTo(-5, -8);
      p.lineTo(-5, 8);
      p.fill();
      p.restore();
    }
  });
  const at = (x: number, y: number) => Math.atan2(y - CY, x - CX);
  const cells = 8;
  return {
    over: (x, y) => last !== undefined || near(x, y, CX, CY, 146),
    down(x, y) {
      if (!near(x, y, CX, CY, 150)) return;
      last = at(x, y);
      hands.grip(true);
    },
    move(x, y) {
      if (last === undefined) return;
      const a = at(x, y);
      hands.turn(Math.atan2(Math.sin(a - last), Math.cos(a - last)));
      last = a;
    },
    up() {
      if (last === undefined) return;
      last = undefined;
      hands.grip(false);
    },
    draw(p, board, now, dt) {
      if (board.kind !== "crank") return;
      const c = board.crank;
      if (c.errors !== errors) {
        errors = c.errors;
        sparks.burst(CX, CY, 46, 1.4);
        sparks.burst(CX, CY, 14, 1.4, false);
      }
      back(p);
      const rough = calm ? 0 : c.heat * 2.4;
      p.save();
      p.translate(
        CX + Math.sin(now * 91) * rough,
        CY + Math.cos(now * 83) * rough,
      );
      // Volante: seis raios; girando rápido, eles viram um borrão.
      const blur = clamp(c.speed / 2.6),
        spin = c.angle;
      const rim = new Path2D();
      rim.arc(0, 0, 88, 0, 7);
      layered(p, rim, [
        [27, "#070807"],
        [22, "#3a403c"],
        [13, "#59605a"],
        [4, "#868d84"],
      ]);
      const ghosts = 1 + Math.round(blur * 3);
      for (let g = ghosts - 1; g >= 0; g--) {
        p.globalAlpha = g ? 0.26 : 1;
        p.save();
        p.rotate(spin - g * 0.13 * blur);
        for (let i = 0; i < 3; i++) {
          p.rotate(Math.PI / 3);
          box(
            p,
            -80,
            -8,
            160,
            16,
            4,
            grad(p, 0, -8, 0, 8, [
              [0, "#757c74"],
              [0.4, "#454b46"],
              [1, "#1b1e1c"],
            ]),
          );
        }
        p.restore();
      }
      p.globalAlpha = 1;
      p.save();
      p.rotate(spin);
      box(p, -14, -18, ARM + 26, 38, 15, "rgba(0,0,0,.55)");
      box(
        p,
        -16,
        -17,
        ARM + 26,
        34,
        15,
        grad(p, 0, -17, 0, 17, [
          [0, "#a3aaa0"],
          [0.3, "#6a716a"],
          [1, "#272b28"],
        ]),
      );
      p.restore();
      ball(p, 0, 0, 24, [
        [0, "#a3aaa0"],
        [0.6, "#4d534e"],
        [1, "#131514"],
      ]);
      ball(p, 0, 0, 9, [
        [0, "#3a3f3b"],
        [1, "#080908"],
      ]);
      // Punho de madeira pintada, gasto de tanta mão.
      const hx = Math.cos(spin) * ARM,
        hy = Math.sin(spin) * ARM;
      ball(p, hx + 5, hy + 8, 27, [
        [0, "rgba(0,0,0,.6)"],
        [1, "rgba(0,0,0,.0)"],
      ]);
      ball(p, hx, hy, 24, [
        [0, "#d2584a"],
        [0.45, "#8f221a"],
        [0.85, "#4a0d09"],
        [1, "#1b0503"],
      ]);
      ball(p, hx, hy, 8, [
        [0, "#d9b274"],
        [1, "#3a2611"],
      ]);
      if (last === undefined && c.speed < 0.15) {
        p.strokeStyle = `rgba(244,241,232,${calm ? 0.8 : 0.55 + 0.35 * Math.sin(now * 5)})`;
        p.lineWidth = 3;
        p.beginPath();
        p.arc(hx, hy, 31, 0, 7);
        p.stroke();
      }
      p.restore();

      // Mostrador de velocidade.
      const GX = 492,
        GY = 112,
        R = 82,
        MAX = 3,
        ang = (v: number) => Math.PI * (0.8 + 1.4 * clamp(v / MAX));
      ball(p, GX, GY + 4, R + 9, [
        [0, "#000"],
        [1, "#000"],
      ]);
      ball(p, GX, GY, R + 7, [
        [0, "#6f756e"],
        [0.9, "#2b302d"],
        [1, "#0d0f0e"],
      ]);
      ball(p, GX, GY, R, [
        [0, "#e9e2cd"],
        [1, "#a39c86"],
      ]);
      const band = (a: number, z: number, color: string, w: number) => {
        p.strokeStyle = color;
        p.lineWidth = w;
        p.lineCap = "butt";
        p.beginPath();
        p.arc(GX, GY, R - 17, ang(a), ang(z));
        p.stroke();
      };
      band(0, MAX, "rgba(40,34,24,.25)", 3);
      band(c.lo, c.hi, "#3f8a45", 17);
      band(c.hi, MAX, "#a3281f", 9);
      for (let i = 0; i <= 12; i++) {
        const a = ang((i / 12) * MAX);
        p.strokeStyle = "#1d1b16";
        p.lineWidth = i % 3 ? 1.2 : 2.6;
        p.beginPath();
        p.moveTo(GX + Math.cos(a) * (R - 6), GY + Math.sin(a) * (R - 6));
        p.lineTo(
          GX + Math.cos(a) * (R - (i % 3 ? 12 : 17)),
          GY + Math.sin(a) * (R - (i % 3 ? 12 : 17)),
        );
        p.stroke();
      }
      label(p, "voltas", GX, GY + 40, 17, "#3a3527", "center", CONDENSED);
      needle += (c.speed - needle) * (1 - Math.exp(-dt * 14));
      const na = ang(needle) + (calm ? 0 : Math.sin(now * 47) * 0.012 * needle);
      p.save();
      p.translate(GX, GY);
      p.rotate(na);
      p.fillStyle = "rgba(0,0,0,.3)";
      p.fillRect(-14, 2, R - 8, 4);
      p.fillStyle = "#1b1916";
      p.beginPath();
      p.moveTo(-16, -4);
      p.lineTo(R - 12, -0.8);
      p.lineTo(R - 12, 0.8);
      p.lineTo(-16, 4);
      p.fill();
      p.restore();
      ball(p, GX, GY, 9, [
        [0, "#6a6f68"],
        [1, "#0c0d0c"],
      ]);

      // Bateria: oito vidros que acendem um a um.
      box(p, 388, 222, 226, 92, 7, "#050505");
      const lit = c.charge * cells,
        good = c.speed >= c.lo && c.speed <= c.hi;
      glow += ((good ? 1 : 0) - glow) * (1 - Math.exp(-dt * 6));
      for (let i = 0; i < cells; i++) {
        const k = clamp(lit - i),
          x = 398 + i * 26.4,
          flick = calm ? 1 : 0.9 + 0.1 * Math.sin(now * 31 + i * 2);
        box(p, x, 232, 22, 72, 4, "#1c1f1d");
        box(
          p,
          x + 3,
          235 + 66 * (1 - k),
          16,
          66 * k,
          2,
          grad(p, x, 0, x + 18, 0, [
            [0, "#8a5a16"],
            [0.5, `rgba(255,${190 + 30 * glow},110,${flick})`],
            [1, "#7a4a10"],
          ]),
        );
        box(p, x + 5, 236, 3, 64, 1.5, "rgba(255,255,255,.14)");
        if (k > 0.98) {
          p.globalCompositeOperation = "lighter";
          ball(
            p,
            x + 11,
            268,
            34,
            [
              [0, "rgba(240,150,50,.2)"],
              [1, "rgba(0,0,0,0)"],
            ],
            0,
            0,
          );
          p.globalCompositeOperation = "source-over";
        }
      }
      if (c.heat > 0.3 && Math.random() < dt * 40 * c.heat) {
        sparks.burst(CX + 20 - Math.random() * 40, CY, 2, 0.8);
        sparks.burst(CX, CY, 1, 1, false);
      }
      sparks.draw(p, dt);
      depth(p);
    },
  };
}

// ——— Triturador ———
function junkArt(p: Ctx, kind: JunkKind, x: number, y: number, a = 0) {
  p.save();
  p.translate(x, y);
  p.rotate(a);
  p.lineCap = p.lineJoin = "round";
  const curve = (d: string) => new Path2D(d);
  switch (kind) {
    case "finger": {
      layered(p, curve("M-20 4 C-8 -3 4 -5 17 -1"), [
        [19, "#0b0504"],
        [16, "#5e4a3e"],
        [10, "#92785f"],
        [4, "#b79c80"],
      ]);
      box(p, 12, -7, 11, 10, 4, "#2c211b");
      box(p, 14, -6, 7, 5, 2, "#58463a");
      for (const q of [-4, 4]) {
        p.strokeStyle = "rgba(40,24,18,.7)";
        p.lineWidth = 1.2;
        p.beginPath();
        p.moveTo(q, -10);
        p.quadraticCurveTo(q + 2, -4, q, 4);
        p.stroke();
      }
      ball(p, -21, 4, 9.5, [
        [0, "#a3271c"],
        [0.6, "#4f0c08"],
        [1, "#1c0403"],
      ]);
      ball(p, -22, 3, 3.6, [
        [0, "#eadfbf"],
        [1, "#8f7f5c"],
      ]);
      break;
    }
    case "tooth":
      layered(
        p,
        curve(
          "M-9 -8 C-3 -13 3 -4 9 -9 C16 -3 9 3 9 14 C7 16 4 6 0 4 C-4 6 -5 16 -8 13 C-8 3 -15 -2 -9 -8Z",
        ),
        [
          [5, "#120806"],
          [2, "#8f7f5c"],
        ],
      );
      p.fillStyle = grad(p, -10, -10, 10, 14, [
        [0, "#efe3c2"],
        [0.5, "#c0ac80"],
        [1, "#5d1a12"],
      ]);
      p.fill(
        curve(
          "M-9 -8 C-3 -13 3 -4 9 -9 C16 -3 9 3 9 14 C7 16 4 6 0 4 C-4 6 -5 16 -8 13 C-8 3 -15 -2 -9 -8Z",
        ),
      );
      break;
    case "ring":
      layered(p, curve("M-12 0 A12 9 0 1 0 12 0 A12 9 0 1 0 -12 0"), [
        [8, "#120a04"],
        [6, "#7a5118"],
        [3.4, "#d9a648"],
        [1.2, "#fff0bd"],
      ]);
      ball(p, 7, 6, 4, [
        [0, "#8a1a12"],
        [1, "#2a0604"],
      ]);
      break;
    case "clip":
      box(p, -19, -9, 27, 19, 3, "#0a0a09");
      box(p, -18, -9, 25, 17, 2, "#cfc6ab");
      box(p, -15, -6, 8, 10, 1, "#5d5546");
      for (const q of [-4, 0, 4]) box(p, -4, q - 1, 9, 1.6, 0, "#6f6651");
      box(p, -18, 1, 25, 7, 2, "rgba(90,10,6,.75)");
      layered(p, curve("M8 -1 L19 -4 M8 2 L18 6"), [
        [6, "#0a0a09"],
        [3.6, "#8d938b"],
        [1.2, "#d5dad0"],
      ]);
      break;
    case "hair":
      for (let i = 0; i < 11; i++) {
        const s = Math.sin(i * 2.7),
          c = Math.cos(i * 1.9);
        layered(
          p,
          curve(
            `M${-19 + i} ${s * 8} C${-8 * c} ${-17 * c} ${9 * s} ${16 * s} ${18 - i * 0.6} ${c * 9}`,
          ),
          [
            [2.8, "#0c0705"],
            [1.5, i % 3 ? "#6b4c38" : "#a88463"],
          ],
        );
      }
      ball(p, 14, 3, 6, [
        [0, "#8f3a2c"],
        [1, "#2b0a07"],
      ]);
      break;
    case "eye":
      layered(p, curve("M-9 2 C-17 6 -18 -5 -26 1"), [
        [7, "#1c0403"],
        [4.4, "#7a1a12"],
        [1.6, "#c65b4a"],
      ]);
      ball(p, 1, 0, 13.5, [
        [0, "#fff9ea"],
        [0.6, "#d9ccb2"],
        [1, "#6a3a2e"],
      ]);
      for (let i = 0; i < 6; i++) {
        p.strokeStyle = "rgba(150,26,18,.55)";
        p.lineWidth = 0.8;
        p.beginPath();
        p.moveTo(-11, (i - 2.5) * 3);
        p.quadraticCurveTo(-4, (i - 2.5) * 4, 0, (i - 2.5) * 2.4);
        p.stroke();
      }
      ball(p, 7, 0, 6, [
        [0, "#7c8f82"],
        [1, "#1f2a24"],
      ]);
      ball(p, 8.5, 0, 2.8, [
        [0, "#000"],
        [1, "#000"],
      ]);
      ball(p, 6, -3, 1.6, [
        [0, "#fff"],
        [1, "rgba(255,255,255,.2)"],
      ]);
  }
  p.restore();
}

function jam(hands: Hands, calm: boolean): Bench {
  const sparks = new Sparks(),
    U = TALL,
    MOUTH = EXIT * U;
  let j: Jam | undefined,
    pull = false,
    errors = 0,
    last = { x: 0, y: 0 },
    shock = 0;
  const back = still((p) => {
    plate(p, 53);
    box(p, 0, 0, MOUTH + 4, TALL, 0, "#0a0706");
    box(
      p,
      MOUTH,
      0,
      WIDE - MOUTH,
      TALL,
      0,
      grad(p, MOUTH, 0, WIDE, 0, [
        [0, "#0b0c0b"],
        [0.25, "#262b28"],
        [1, "#151817"],
      ]),
    );
    box(p, MOUTH + 20, 24, WIDE - MOUTH - 36, TALL - 48, 8, "#070707");
    box(
      p,
      MOUTH + 23,
      28,
      WIDE - MOUTH - 42,
      TALL - 55,
      6,
      grad(p, 0, 28, 0, TALL, [
        [0, "#5a605a"],
        [1, "#8d948b"],
      ]),
    );
    blot(p, MOUTH + 62, 270, 34, 4);
  });
  const reach = (x: number, y: number) =>
    j
      ? j.junk.findIndex((o) => !o.out && near(x, y, o.x * U, o.y * U, 27))
      : -1;
  /** Um rolo: corpo de aço e a borda de dentes que segue o vão. */
  const jaw = (p: Ctx, side: 1 | -1) => {
    const edge = (x: number, lift = 0) =>
      (middle(j!, x / U) + side * (j!.half + lift)) * U;
    const shape = new Path2D(),
      far = side < 0 ? -4 : TALL + 4;
    shape.moveTo(-4, far);
    shape.lineTo(-4, edge(0));
    // Serra de dentes curtos: a ponta está exatamente onde corta.
    for (let x = 0; x < MOUTH - 6; x += 13) {
      shape.lineTo(x + 4, edge(x + 4));
      const to = Math.min(x + 13, MOUTH);
      shape.lineTo(to, edge(to, 0.028));
    }
    shape.lineTo(MOUTH, far);
    shape.closePath();
    p.save();
    p.shadowColor = "#000";
    p.shadowBlur = 16 * p.getTransform().a;
    p.fillStyle = "#151817";
    p.fill(shape);
    p.restore();
    p.save();
    p.clip(shape);
    const y0 = side < 0 ? 0 : TALL,
      y1 = side < 0 ? TALL * 0.62 : TALL * 0.38;
    p.fillStyle = grad(p, 0, y0, 0, y1, [
      [0, "#0c0e0d"],
      [0.4, "#3b423e"],
      [0.75, "#6a726b"],
      [1, "#a8b0a6"],
    ]);
    p.fillRect(-4, -4, MOUTH + 12, TALL + 8);
    // Discos do rolo, lado a lado; andam quando ele gira.
    const slide = ((j!.t * j!.drift * 22) % 26) + 26;
    for (let x = -26 + slide - 26; x < MOUTH + 10; x += 26) {
      p.fillStyle = "rgba(0,0,0,.46)";
      p.fillRect(x, -4, 5, TALL + 8);
      p.fillStyle = "rgba(255,255,255,.07)";
      p.fillRect(x + 6, -4, 3, TALL + 8);
    }
    // Sangue velho grudado na borda.
    p.globalAlpha = 0.85;
    for (const [x, s] of [
      [84, 22],
      [212, 30],
      [345, 20],
      [452, 26],
    ])
      blot(p, x, edge(x, 0.03), s, x + side);
    p.restore();
    p.strokeStyle = shock > 0.05 ? `rgba(255,120,90,${shock})` : "#dfe5da";
    p.lineWidth = 1.4;
    p.globalAlpha = shock > 0.05 ? 1 : 0.5;
    p.stroke(shape);
    p.globalAlpha = 1;
  };
  return {
    over: (x, y) => pull || reach(x, y) >= 0,
    down(x, y) {
      const i = reach(x, y);
      if (i < 0) return;
      pull = true;
      hands.press(i);
    },
    move(x, y) {
      if (pull) hands.drag(x / U, y / U);
    },
    up() {
      if (!pull) return;
      pull = false;
      hands.drop();
    },
    draw(p, board, now, dt) {
      if (board.kind !== "jam") return;
      j = board.jam;
      if (j.held < 0) pull = false;
      if (j.errors !== errors) {
        errors = j.errors;
        shock = 1;
        sparks.burst(last.x, last.y, 30, 0.9);
      }
      shock *= Math.exp(-dt * 4);
      back(p);
      const o = j.junk[j.held];
      if (o) last = { x: o.x * U, y: o.y * U };
      jaw(p, -1);
      jaw(p, 1);
      // Bandeja: o que já saiu, enfileirado.
      let n = 0;
      j.junk.forEach((q, i) => {
        if (q.out) {
          junkArt(p, q.kind, MOUTH + 64, 62 + n++ * 62, -0.5 + n * 0.35);
          return;
        }
        const held = i === j!.held,
          x = q.x * U,
          y = q.y * U,
          twitch =
            calm || held
              ? 0
              : Math.max(0, Math.sin(now * 1.3 + i * 2) - 0.93) * 3;
        p.strokeStyle = held
          ? "#f4f1e8"
          : `rgba(244,241,232,${calm ? 0.5 : 0.3 + 0.22 * Math.sin(now * 4 + i)})`;
        p.lineWidth = held ? 2.4 : 1.6;
        p.beginPath();
        p.arc(x, y, 26, 0, 7);
        p.stroke();
        junkArt(
          p,
          q.kind,
          x,
          y,
          twitch + (held ? Math.sin(now * 9) * 0.05 : 0),
        );
        if (!held && j!.held < 0) keycap(p, i + 1, x + 25, y - 24);
      });
      sparks.draw(p, dt);
      depth(p);
    },
  };
}

// ——— Coração no pote ———
function heart(hands: Hands, calm: boolean): Bench {
  const sparks = new Sparks(),
    SX = 236,
    SY = 26,
    SW = 382,
    SH = 196,
    NOW = SX + 92,
    PACE = 128,
    MID = SY + 116;
  const past: { at: number; ok: boolean }[] = [];
  let next = 0,
    squeeze = 0,
    plunge = 0,
    seen = -9;
  const back = still((p) => {
    plate(p, 71);
    box(p, SX - 12, SY - 12, SW + 24, SH + 24, 14, "#060706");
    box(
      p,
      SX - 10,
      SY - 12,
      SW + 20,
      SH + 21,
      13,
      grad(p, 0, SY - 12, 0, SY + SH, [
        [0, "#676d66"],
        [0.2, "#3a403c"],
        [1, "#1b1e1c"],
      ]),
    );
    const g = p.createRadialGradient(
      SX + SW / 2,
      SY + SH / 2,
      20,
      SX + SW / 2,
      SY + SH / 2,
      SW * 0.6,
    );
    g.addColorStop(0, "#101a12");
    g.addColorStop(1, "#040705");
    box(p, SX, SY, SW, SH, 16, "#000");
    p.fillStyle = g;
    p.beginPath();
    p.roundRect(SX + 2, SY + 2, SW - 4, SH - 4, 15);
    p.fill();
    p.save();
    p.clip();
    p.strokeStyle = "rgba(140,170,130,.09)";
    p.lineWidth = 1;
    p.beginPath();
    for (let x = SX; x < SX + SW; x += 19) {
      p.moveTo(x, SY);
      p.lineTo(x, SY + SH);
    }
    for (let y = SY; y < SY + SH; y += 19) {
      p.moveTo(SX, y);
      p.lineTo(SX + SW, y);
    }
    p.stroke();
    p.restore();
    // Base e tampa do pote.
    box(p, 34, 268, 172, 44, 8, "#050505");
    box(
      p,
      34,
      264,
      172,
      44,
      8,
      grad(p, 34, 0, 206, 0, [
        [0, "#1f2321"],
        [0.3, "#747b73"],
        [0.55, "#454b46"],
        [1, "#151716"],
      ]),
    );
    box(
      p,
      40,
      24,
      160,
      28,
      7,
      grad(p, 40, 0, 200, 0, [
        [0, "#1f2321"],
        [0.3, "#7e857c"],
        [0.55, "#454b46"],
        [1, "#151716"],
      ]),
    );
  });
  /** Batida do monitor: P, QRS e T, como num eletro. */
  const beatShape = (t: number) =>
    9 * Math.exp(-(((t + 0.16) / 0.035) ** 2)) -
    13 * Math.exp(-(((t + 0.035) / 0.012) ** 2)) +
    82 * Math.exp(-((t / 0.016) ** 2)) -
    26 * Math.exp(-(((t - 0.036) / 0.014) ** 2)) +
    15 * Math.exp(-(((t - 0.21) / 0.05) ** 2));
  const meat = still((p) => {
    p.translate(120, 168);
    p.lineCap = p.lineJoin = "round";
    const tube = (d: string, w: number, vein = false) =>
      layered(p, new Path2D(d), [
        [w + 4, "#0c0202"],
        [w, vein ? "#231a26" : "#3d1210"],
        [w * 0.62, vein ? "#3d2f40" : "#6b2a22"],
        [w * 0.26, vein ? "#5f4d5e" : "#96544a"],
      ]);
    /** Vaso cortado: a borda grossa e o buraco. */
    const stump = (x: number, y: number, a: number, w: number) => {
      p.save();
      p.translate(x, y);
      p.rotate(a);
      p.fillStyle = "#b98672";
      p.beginPath();
      p.ellipse(0, 0, w, w * 0.42, 0, 0, 7);
      p.fill();
      p.fillStyle = "#140303";
      p.beginPath();
      p.ellipse(0, 0, w * 0.66, w * 0.24, 0, 0, 7);
      p.fill();
      p.restore();
    };
    tube("M-33 -30 C-38 -52 -34 -70 -37 -92", 17, true);
    stump(-37, -93, -0.06, 9);
    tube("M4 -36 C-8 -66 0 -92 24 -90 C46 -88 50 -66 47 -50", 24);
    for (const [x, y] of [
      [8, -100],
      [22, -106],
      [36, -99],
    ]) {
      tube(`M${x} -88 L${x} ${y}`, 8);
      stump(x, y, 0, 4.6);
    }
    tube("M20 -34 C16 -54 2 -62 -20 -60", 20, true);
    stump(-22, -60, 1.45, 10);
    const body = new Path2D(
      "M-32 -42 C-60 -34 -64 2 -52 30 C-40 58 -8 78 18 88 C40 76 60 42 59 8 C58 -20 46 -42 22 -46 C2 -50 -14 -48 -32 -42Z",
    );
    p.fillStyle = "#0a0101";
    p.save();
    p.scale(1.045, 1.035);
    p.fill(body);
    p.restore();
    const g = p.createRadialGradient(-20, -12, 4, 4, 14, 86);
    g.addColorStop(0, "#9a4a3c");
    g.addColorStop(0.35, "#6e251d");
    g.addColorStop(0.75, "#3b0f0c");
    g.addColorStop(1, "#170303");
    p.fillStyle = g;
    p.fill(body);
    const r = dice(19);
    p.save();
    p.clip(body);
    // Fibras do músculo, descendo em espiral até a ponta.
    for (let i = 0; i < 150; i++) {
      const x = -66 + r() * 128,
        y = -48 + r() * 112,
        l = 14 + r() * 26;
      p.strokeStyle =
        r() < 0.55
          ? `rgba(20,2,2,${0.16 + r() * 0.3})`
          : `rgba(204,120,98,${0.07 + r() * 0.17})`;
      p.lineWidth = 0.6 + r() * 1.7;
      p.beginPath();
      p.moveTo(x, y);
      p.quadraticCurveTo(x + l * 0.2, y + l * 0.7, x + l * 0.75, y + l);
      p.stroke();
    }
    // Gordura velha, em grumos, no sulco entre as câmaras.
    const lump = (x: number, y: number, spread: number, n: number) => {
      for (let i = 0; i < n; i++)
        ball(
          p,
          x + (r() - 0.5) * spread,
          y + (r() - 0.5) * spread * 0.7,
          2 + r() * 5,
          [
            [0, "#bb9a5c"],
            [0.6, "#86622f"],
            [1, "rgba(70,40,18,.2)"],
          ],
        );
    };
    for (let i = 0; i < 9; i++)
      lump(-50 + i * 13, -30 + Math.sin(i * 1.1) * 6, 16, 6);
    for (let i = 0; i < 7; i++) lump(14 - i * 1.5, -18 + i * 13, 11 - i, 5);
    // Coronárias por cima.
    for (const [d, w] of [
      ["M10 -34 C16 -8 2 20 14 48 C16 60 16 70 18 80", 4.4],
      ["M9 -10 C-8 0 -20 12 -26 34", 3],
      ["M8 14 C24 20 36 34 38 52", 3],
      ["M-6 2 C-22 -4 -38 2 -50 10", 2.4],
      ["M14 -26 C30 -22 42 -8 50 8", 2.8],
      ["M-18 18 C-32 22 -40 30 -42 40", 1.8],
    ] as const)
      layered(p, new Path2D(d), [
        [w + 2.4, "rgba(14,2,2,.75)"],
        [w, "#4a1220"],
        [w * 0.5, "#8c3a44"],
      ]);
    // Uma parte já apodreceu.
    for (let i = 0; i < 16; i++)
      ball(p, 40 + r() * 18, 14 + r() * 36, 4 + r() * 10, [
        [0, "rgba(30,34,20,.42)"],
        [1, "rgba(20,20,12,0)"],
      ]);
    p.restore();
    // Aurículas enrugadas, uma de cada lado.
    for (const [x, y, w, a] of [
      [-46, -30, 23, 0.6],
      [44, -34, 19, -0.5],
    ]) {
      p.save();
      p.translate(x, y);
      p.rotate(a);
      for (let i = 0; i < 6; i++)
        ball(p, (i - 2.5) * w * 0.3, Math.sin(i * 1.9) * 4, w * 0.48, [
          [0, "#87403a"],
          [0.55, "#4d1613"],
          [1, "#190404"],
        ]);
      p.restore();
    }
    // O corte costurado com grampos.
    layered(p, new Path2D("M-40 12 C-30 28 -18 40 -4 52"), [
      [7, "#120202"],
      [4, "#5f0f0b"],
      [1.4, "#0a0101"],
    ]);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      p.save();
      p.translate(-38 + t * 33, 15 + t * 35);
      p.rotate(-0.72);
      box(p, -8, -1.2, 16, 3.4, 1, "#0a0a0a");
      box(p, -8, -1.6, 16, 2.4, 1, "#a7ada3");
      p.restore();
    }
    // Brilho molhado, em riscos curtos.
    for (const d of [
      "M-54 -8 C-54 4 -52 12 -48 20",
      "M-28 -24 C-24 -26 -20 -26 -16 -25",
      "M30 58 C36 50 40 42 43 34",
    ])
      layered(p, new Path2D(d), [
        [4.5, "rgba(255,226,206,.12)"],
        [1.8, "rgba(255,238,224,.34)"],
      ]);
  });
  return {
    over: () => true,
    down() {
      plunge = 1;
      hands.press(0);
    },
    draw(p, board, now, dt) {
      if (board.kind !== "heart") return;
      const h = board.heart;
      if (h.lastAt !== seen) {
        seen = h.lastAt;
        if (h.last === "beat") {
          squeeze = 1;
          plunge = 1;
          past.push({ at: h.lastAt, ok: true });
          sparks.burst(66, 150, 7, 0.5);
          sparks.burst(174, 178, 7, 0.5);
        } else if (h.last === "skip") past.push({ at: next, ok: false });
        else if (h.last === "wrong") {
          plunge = 1;
          sparks.burst(120, 160, 34, 1.1);
        }
      }
      next = h.beats[0];
      while (past.length && past[0].at < now - 3) past.shift();
      squeeze *= Math.exp(-dt * 8);
      plunge *= Math.exp(-dt * 9);
      // Sozinho ele quase não se mexe.
      const weak = Math.exp(-(((now - next) / 0.07) ** 2)) * 0.35;
      back(p);
      box(p, 46, 50, 148, 218, 10, "rgba(98,120,92,.16)");
      const k = Math.max(squeeze, weak),
        scale = p.getTransform().a;
      p.save();
      p.translate(120, 180);
      p.scale(1 - 0.075 * k, 1 + 0.05 * k);
      p.rotate(0.05 * k);
      p.translate(-120, -180);
      meat(p, scale);
      if (squeeze > 0.05) {
        p.globalCompositeOperation = "lighter";
        p.globalAlpha = squeeze * 0.55;
        meat(p, scale);
        p.globalAlpha = 1;
        p.globalCompositeOperation = "source-over";
      }
      p.restore();
      p.lineCap = "round";
      for (const [d, x, y] of [
        ["M46 40 C16 90 30 140 62 150", 66, 150],
        ["M194 40 C226 96 212 168 178 178", 174, 178],
      ] as const) {
        layered(p, new Path2D(d), [
          [9, "#050505"],
          [6, "#2b2f2c"],
          [1.6, "#6f766e"],
        ]);
        ball(p, x, y, 9, [
          [0, "#f2d6a2"],
          [0.6, "#a5793b"],
          [1, "#3a2611"],
        ]);
      }
      if (!calm)
        for (let i = 0; i < 9; i++) {
          const t = (now * (0.14 + i * 0.017) + i * 0.37) % 1;
          p.strokeStyle = `rgba(214,226,204,${0.3 * (1 - t)})`;
          p.lineWidth = 1;
          p.beginPath();
          p.arc(62 + ((i * 47) % 118), 262 - t * 200, 1.6 + (i % 3), 0, 7);
          p.stroke();
        }
      box(
        p,
        46,
        50,
        148,
        218,
        10,
        grad(p, 46, 0, 194, 0, [
          [0, "rgba(220,235,214,.2)"],
          [0.08, "rgba(220,235,214,.03)"],
          [0.2, "rgba(220,235,214,.14)"],
          [0.27, "rgba(220,235,214,.02)"],
          [0.92, "rgba(0,0,0,.1)"],
          [1, "rgba(220,235,214,.16)"],
        ]),
      );

      // Monitor: o traço vem da direita e a batida precisa cair na marca.
      p.save();
      p.beginPath();
      p.roundRect(SX + 4, SY + 4, SW - 8, SH - 8, 13);
      p.clip();
      const half = h.window * PACE;
      box(p, NOW - half, SY, half * 2, SH, 0, "rgba(232,228,216,.13)");
      p.strokeStyle = "rgba(232,228,216,.75)";
      p.lineWidth = 2;
      p.beginPath();
      p.moveTo(NOW, SY + 10);
      p.lineTo(NOW, SY + SH - 10);
      p.stroke();
      const wave = (
        from: number,
        to: number,
        beats: number[],
        color: string,
        w: number,
      ) => {
        p.strokeStyle = color;
        p.lineWidth = w;
        p.lineJoin = "round";
        p.beginPath();
        for (let x = from; x <= to; x += 1.5) {
          const t = now + (x - NOW) / PACE;
          let y = 0;
          for (const at of beats)
            if (Math.abs(t - at) < 0.45) y += beatShape(t - at);
          const hum = calm ? 0 : Math.sin(x * 0.9 + now * 9) * 0.7;
          p.lineTo(x, MID - y + hum);
        }
        p.stroke();
      };
      const ok = past.filter((q) => q.ok).map((q) => q.at),
        soon = h.beats.filter((at) => at > now - 0.45);
      p.globalAlpha = 0.24;
      wave(SX, NOW, ok, "#9ecb8c", 8);
      p.globalAlpha = 1;
      wave(SX, NOW, ok, "#c6e8b4", 2.4);
      // As que ainda vêm são só um eco fraco.
      p.setLineDash([5, 4]);
      wave(NOW, SX + SW, soon, "rgba(158,203,140,.62)", 2);
      p.setLineDash([]);
      for (const at of soon) {
        const x = NOW + (at - now) * PACE;
        if (x > SX + SW) continue;
        const k = clamp(1 - Math.abs(at - now) / 0.5);
        p.fillStyle = `rgba(239,177,72,${0.45 + 0.55 * k})`;
        p.beginPath();
        p.moveTo(x, SY + 20 + 5 * k);
        p.lineTo(x - 7, SY + 9);
        p.lineTo(x + 7, SY + 9);
        p.fill();
      }
      for (const q of past)
        if (!q.ok) {
          const x = NOW + (q.at - now) * PACE;
          p.strokeStyle = "rgba(240,105,92,.8)";
          p.lineWidth = 3;
          p.beginPath();
          p.moveTo(x - 7, MID - 7);
          p.lineTo(x + 7, MID + 7);
          p.moveTo(x + 7, MID - 7);
          p.lineTo(x - 7, MID + 7);
          p.stroke();
        }
      p.fillStyle = "rgba(0,0,0,.2)";
      for (let y = SY; y < SY + SH; y += 3) p.fillRect(SX, y, SW, 1);
      p.restore();

      // Luzes das batidas dadas e o botão do choque.
      for (let i = 0; i < h.need; i++)
        ball(p, SX + 12 + i * 25, 284, 8.5, [
          [0, i < h.lit ? "#f2ffe9" : "#3a3f3b"],
          [0.55, i < h.lit ? "#5fb457" : "#171a18"],
          [1, i < h.lit ? "#143a12" : "#080908"],
        ]);
      const push = plunge * 6;
      box(p, 520, 254, 98, 66, 12, "#050505");
      box(p, 522, 252, 94, 62, 11, "#2b302d");
      ball(p, 569, 288, 30, [
        [0, "#000"],
        [1, "#000"],
      ]);
      ball(p, 569, 278 + push, 28, [
        [0, plunge > 0.4 ? "#ffb39d" : "#d2584a"],
        [0.5, "#8f221a"],
        [1, "#330806"],
      ]);
      label(p, "choque", 569, 279 + push, 15, "#f8e6dc", "center", CONDENSED);
      sparks.draw(p, dt);
      depth(p);
    },
  };
}

// ——— Canos ———
function pipes(hands: Hands, calm: boolean): Bench {
  const GAUGE = 48,
    sparks = new Sparks();
  let b: Pipes | undefined,
    S = 92,
    x0 = 0,
    y0 = 0,
    errors = 0,
    wet: number[] = [],
    reached = false,
    key = "",
    byHand = false;
  const turns: number[] = [],
    fill: number[] = [];
  const back = still((p) => {
    plate(p, 89);
  });
  const tile = (x: number, y: number) => {
    if (!b) return -1;
    const c = Math.floor((x - x0) / S),
      r = Math.floor((y - y0) / S);
    return c >= 0 && r >= 0 && c < b.w && r < b.h ? r * b.w + c : -1;
  };
  const ends = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const shapes = { I: 5, L: 3, T: 7 };
  /** Desenho do trecho na posição zero; o giro é do contexto. */
  const route = (shape: keyof typeof shapes) => {
    const c = new Path2D(),
      h = S / 2 - 3;
    if (shape === "L") {
      c.moveTo(0, -h);
      c.lineTo(0, -h + 8);
      c.arcTo(0, 0, h - 8, 0, 26);
      c.lineTo(h, 0);
    } else {
      c.moveTo(0, -h);
      c.lineTo(0, h);
      if (shape === "T") {
        c.moveTo(0, 0);
        c.lineTo(h, 0);
      }
    }
    return c;
  };
  let size = 0,
    cut: Record<keyof typeof shapes, Path2D>;
  const shapeUp = () => (cut = { I: route("I"), L: route("L"), T: route("T") });
  const flange = (p: Ctx, dx: number, dy: number) => {
    const h = S / 2 - 7;
    p.save();
    p.translate(dx * h, dy * h);
    if (dx) p.rotate(Math.PI / 2);
    box(p, -19, -6, 38, 13, 3, "#080706");
    box(
      p,
      -18,
      -6,
      36,
      11,
      3,
      grad(p, -18, 0, 18, 0, [
        [0, "#2e2c27"],
        [0.35, "#8f8c7f"],
        [1, "#272520"],
      ]),
    );
    p.restore();
  };
  const metal = (p: Ctx, c: Path2D, level: number, now: number) => {
    p.lineCap = "butt";
    p.lineJoin = "round";
    layered(p, c, [
      [31, "#080504"],
      [26, "#4a2f1f"],
      [19, "#6f4b33"],
      [13, "#8d6749"],
      [10, "#0b0806"],
    ]);
    if (level > 0.01) {
      layered(p, c, [[8, `rgba(122,20,15,${level})`]]);
      p.setLineDash([7, 13]);
      p.lineDashOffset = calm ? 0 : -now * 46;
      layered(p, c, [[4, `rgba(206,74,54,${0.65 * level})`]]);
      p.setLineDash([]);
    }
  };
  return {
    over: (x, y) => tile(x, y) >= 0,
    down(x, y) {
      const i = tile(x, y);
      if (i < 0) return;
      byHand = true;
      hands.press(i);
    },
    draw(p, board, now, dt) {
      if (board.kind !== "pipes") return;
      b = board.pipes;
      S = Math.min(94, (WIDE - GAUGE - 62) / b.w);
      if (S !== size) {
        size = S;
        shapeUp();
      }
      x0 = (WIDE - GAUGE - b.w * S) / 2;
      y0 = (TALL - b.h * S) / 2;
      const state = b.tiles.map((t) => t.turn).join("");
      if (state !== key) {
        key = state;
        ({ wet, reached } = flood(b));
      }
      if (b.errors !== errors) {
        errors = b.errors;
        for (let i = 0; i < 5; i++) {
          sparks.burst(x0 + 40, y0 + (b.from + 0.5) * S, 12, 1.6, false);
          sparks.burst(x0 + 6, y0 + (b.from + 0.5) * S, 8, 1);
        }
      }
      back(p);
      const strain = calm ? 0 : Math.max(0, b.pressure - 0.6) * 3.4;
      p.save();
      p.translate(Math.sin(now * 71) * strain, Math.cos(now * 63) * strain);
      // Entrada à esquerda e saída à direita, encostadas na grade.
      for (const [x, y, on] of [
        [x0, y0 + (b.from + 0.5) * S, true],
        [x0 + b.w * S, y0 + (b.to + 0.5) * S, reached],
      ] as const) {
        const left = x === x0,
          c = new Path2D();
        c.moveTo(left ? -20 : x + 32, y);
        c.lineTo(x + (left ? -1 : 1), y);
        metal(p, c, on ? 1 : 0, now);
        p.save();
        p.translate(x + (left ? -13 : 13), y);
        p.rotate(Math.PI / 2);
        box(p, -20, -6, 40, 13, 3, "#8a2a1f");
        p.restore();
      }
      b.tiles.forEach((t, i) => {
        const cx = x0 + ((i % b!.w) + 0.5) * S,
          cy = y0 + (Math.floor(i / b!.w) + 0.5) * S;
        box(
          p,
          cx - S / 2 + 2,
          cy - S / 2 + 2,
          S - 4,
          S - 4,
          5,
          "rgba(0,0,0,.4)",
        );
        // O giro anda sempre para a frente, com um pequeno tranco no fim.
        const goal = t.turn;
        let v = turns[i] ?? goal;
        const gap = (((goal - v) % 4) + 4) % 4;
        v = gap < 0.01 || calm ? goal : v + gap * (1 - Math.exp(-dt * 19));
        turns[i] = v;
        const flow = wet[i] >= 0 && gap < 0.2 ? 1 : 0;
        // O líquido chega em ordem, do começo para o fim.
        const lag = fill[i] ?? 0;
        fill[i] = flow
          ? Math.min(1, lag + dt * (7 / (1 + wet[i] * 0.5)))
          : Math.max(0, lag - dt * 6);
        p.save();
        p.translate(cx, cy);
        p.rotate((v * Math.PI) / 2);
        metal(p, cut[t.shape], fill[i], now);
        ends.forEach(([dx, dy], k) => {
          if (shapes[t.shape] & (1 << k)) flange(p, dx, dy);
        });
        p.restore();
        if (!byHand && b!.cursor === i) {
          p.strokeStyle = "#f4f1e8";
          p.lineWidth = 3;
          p.strokeRect(cx - S / 2 + 3, cy - S / 2 + 3, S - 6, S - 6);
        }
      });
      // Pontas abertas pingam.
      if (!calm)
        b.tiles.forEach((t, i) => {
          if (wet[i] < 0) return;
          const o = openings(t),
            x = i % b!.w,
            y = Math.floor(i / b!.w);
          ends.forEach(([dx, dy], k) => {
            if (!(o & (1 << k))) return;
            const nx = x + dx,
              ny = y + dy,
              inside = nx >= 0 && ny >= 0 && nx < b!.w && ny < b!.h;
            if (inside && wet[ny * b!.w + nx] >= 0) return;
            if (
              (k === 3 && i === b!.from * b!.w) ||
              (k === 1 && reached && nx === b!.w)
            )
              return;
            const drop = (now * 1.4 + i * 0.31 + k * 0.17) % 1;
            p.fillStyle = `rgba(122,20,15,${1 - drop})`;
            p.beginPath();
            p.ellipse(
              x0 + (x + 0.5 + dx * 0.5) * S,
              y0 + (y + 0.5 + dy * 0.5) * S + 6 + drop * drop * 46,
              2.6,
              4.4,
              0,
              0,
              7,
            );
            p.fill();
          });
        });
      p.restore();
      // Pressão: coluna de vidro que sobe até a marca vermelha.
      const GX = WIDE - 29,
        k = b.pressure,
        shake = k > 0.75 && !calm ? Math.sin(now * 40) * 1.4 : 0;
      box(p, GX - 13 + shake, 24, 26, TALL - 48, 13, "#060606");
      box(
        p,
        GX - 7 + shake,
        32 + (TALL - 64) * (1 - k),
        14,
        (TALL - 64) * k,
        6,
        grad(p, 0, TALL - 32, 0, 32, [
          [0, "#5e6b5e"],
          [0.62, "#c08a35"],
          [0.9, "#b3201a"],
        ]),
      );
      box(p, GX - 13 + shake, 52, 26, 3, 1, "#d8412f");
      box(p, GX - 4 + shake, 34, 2.4, TALL - 70, 1, "rgba(255,255,255,.16)");
      if (k > 0.72 && Math.random() < dt * 16)
        sparks.burst(
          x0 + Math.random() * b.w * S,
          y0 + Math.random() * b.h * S,
          1,
          1.5,
          false,
        );
      sparks.draw(p, dt);
      depth(p);
    },
  };
}

export const benches: Record<
  BenchKind,
  (hands: Hands, calm: boolean) => Bench
> = { wires, fuses, crank, jam, heart, pipes };
