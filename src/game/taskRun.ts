// Plano de tasks de cada andar e o controlador das caixas. Recebe entradas,
// devolve eventos; quem chama decide som, barulho, caixas 3D e HUD. Lógica pura
// (sem Three.js nem DOM).
import {
  wires,
  pickLeft,
  pickRight,
  dropPick,
  surgeAt,
  done as wiresDone,
  type Surge,
  type Wires,
} from "./tasks.ts";
import { breakers, flip, breakersDone, type Breakers } from "./breakers.ts";
import { valve, valveTick, valveDone, type Valve } from "./valve.ts";
import { fuses, take, seat, fusesDone, type Fuses } from "./fuses.ts";
import { crank, crankTick, type Crank, type CrankSpec } from "./crank.ts";
import {
  jam,
  grabJunk,
  dropJunk,
  dragJunk,
  jamTick,
  jamDone,
  type Jam,
  type JamEvent,
  type JamSpec,
  type JunkKind,
} from "./jam.ts";
import {
  heart,
  heartPress,
  heartStart,
  heartTick,
  heartDone,
  type Heart,
  type HeartSpec,
} from "./heart.ts";
import {
  pipes,
  turnPipe,
  flood,
  pipesTick,
  type Pipes,
  type PipesSpec,
} from "./pipes.ts";

export type TaskSpec =
  | { kind: "wires"; count: number; surge?: Surge }
  | { kind: "breakers"; count: number }
  | { kind: "valve"; count: number; half: number }
  | { kind: "fuses"; rows: number; spare: number }
  | ({ kind: "crank" } & CrankSpec)
  | ({ kind: "jam" } & JamSpec)
  | ({ kind: "heart" } & HeartSpec)
  | ({ kind: "pipes" } & PipesSpec);
export type TaskKind = TaskSpec["kind"];

export type Surging = "calm" | "warn" | "live";
export type Board =
  | { kind: "wires"; wires: Wires; surge: Surging }
  | { kind: "breakers"; breakers: Breakers }
  | { kind: "valve"; valve: Valve }
  | { kind: "fuses"; fuses: Fuses }
  | { kind: "crank"; crank: Crank }
  | { kind: "jam"; jam: Jam; pulled: JunkKind | "" }
  | { kind: "heart"; heart: Heart }
  | { kind: "pipes"; pipes: Pipes };

/** O que o painel aberto mostra; muda só em passos discretos. */
export interface PanelView {
  board: Board;
  /** Esta caixa já terminou. */
  done: boolean;
  /** Caixas prontas no andar e o total. */
  ready: number;
  total: number;
}

export type TaskEvent =
  | { type: "click" }
  | { type: "spark" }
  | { type: "tick"; level: number }
  | { type: "lock" }
  /** Algo encaixou: plugue ou fusível. */
  | { type: "seat" }
  | { type: "pipe" }
  | { type: "ratchet"; speed: number }
  /** A marcha do gerador mudou. */
  | { type: "shift" }
  | { type: "pull" }
  /** Batida fraca do coração no pote, e o choque na hora certa. */
  | { type: "pulse" }
  | { type: "beat" }
  | { type: "skip" }
  /** A corrente vai passar pelos cabos. */
  | { type: "warn" }
  | { type: "solved" };

const surge = (calm: number): Surge => ({ calm, warn: 0.85, live: 0.55 });

/** Caixas de cada andar, na ordem em que acendem. Nenhum andar repete outro. */
export function floorPlan(floor: number): TaskSpec[] {
  switch (floor) {
    case 0:
      return [
        { kind: "wires", count: 4 },
        { kind: "crank", lo: 0.8, hi: 1.7, need: 5, shift: 0 },
        { kind: "jam", count: 2, half: 0.13, drift: 0 },
      ];
    case 1:
      return [
        { kind: "fuses", rows: 2, spare: 1 },
        { kind: "breakers", count: 5 },
        { kind: "valve", count: 2, half: 0.085 },
      ];
    case 2:
      return [
        { kind: "heart", need: 6, gap: 1.05, window: 0.16, wild: 0 },
        { kind: "pipes", w: 4, h: 3, limit: 32 },
        { kind: "jam", count: 3, half: 0.12, drift: 0.35 },
      ];
    case 3:
      return [
        { kind: "wires", count: 5, surge: surge(3.2) },
        { kind: "valve", count: 3, half: 0.075 },
        { kind: "fuses", rows: 3, spare: 1 },
      ];
    case 4:
      return [
        { kind: "crank", lo: 0.9, hi: 1.6, need: 6.5, shift: 0.5 },
        { kind: "pipes", w: 5, h: 3, limit: 32 },
        { kind: "breakers", count: 6 },
        { kind: "jam", count: 4, half: 0.112, drift: 0.5 },
      ];
    case 5:
      return [
        { kind: "heart", need: 8, gap: 1, window: 0.145, wild: 1 },
        { kind: "wires", count: 6, surge: surge(2.7) },
        { kind: "fuses", rows: 4, spare: 1 },
        { kind: "valve", count: 3, half: 0.065 },
      ];
    default:
      return [
        { kind: "pipes", w: 6, h: 3, limit: 34 },
        { kind: "breakers", count: 7 },
        { kind: "crank", lo: 1, hi: 1.6, need: 7.5, shift: 0.6 },
        { kind: "heart", need: 10, gap: 0.95, window: 0.135, wild: 1 },
      ];
  }
}

/** Com quantos crachás a caixa `i` liga; a última só com todos. */
export const powerAt = (quota: number, boxes: number, i: number) =>
  Math.ceil((quota * (i + 1)) / boxes);

/** O que falta do código: cada caixa pronta entrega a sua parte. */
export function codeNotes(code: string, done: boolean[]) {
  return Array.from(code, (digit, i) =>
    done[Math.floor((i * done.length) / code.length)] ? digit : "–",
  ).join("");
}

export interface TaskInput {
  hold: boolean;
  /** Setas ou WASD, de -1 a 1. */
  x: number;
  y: number;
}
const STILL: TaskInput = { hold: false, x: 0, y: 0 };
const NOTCH = Math.PI / 5;

export class TaskRun {
  readonly boards: Board[];
  readonly done: boolean[];
  /** Caixa aberta, ou a última que foi aberta. */
  current = 0;
  /** Sobe só em mudança discreta: é o que decide redesenhar o HUD. */
  version = 0;
  readonly plan: TaskSpec[];
  private level = 0;
  private openedAt = 0;
  private notch = 0;
  private twist = 0;
  private grabbed = false;
  private pulsed = 0;

  constructor(floor: number, now: number, rand: () => number = Math.random) {
    this.plan = floorPlan(floor);
    this.boards = this.plan.map((spec) => make(spec, now, rand));
    this.done = this.plan.map(() => false);
  }
  get board() {
    return this.boards[this.current];
  }
  get solved() {
    return this.done.every(Boolean);
  }

  view(): PanelView {
    const b = this.board;
    return {
      board:
        b.kind === "valve"
          ? {
              kind: "valve",
              valve: { ...b.valve, bands: b.valve.bands.slice() },
            }
          : { ...b },
      done: this.done[this.current],
      ready: this.done.filter(Boolean).length,
      total: this.done.length,
    };
  }

  /** Abre uma caixa. O que depende de tempo recomeça com um respiro. */
  open(i: number, now: number) {
    this.current = i;
    this.openedAt = now;
    this.level = this.twist = this.pulsed = 0;
    this.grabbed = false;
    this.version++;
    const b = this.board;
    if (b.kind === "valve") {
      b.valve.p = 0;
      b.valve.held = false;
    } else if (b.kind === "heart") heartStart(b.heart, now);
    else if (b.kind === "crank") {
      b.crank.speed = b.crank.heat = 0;
      this.notch = Math.floor(b.crank.angle / NOTCH);
    } else if (b.kind === "wires") b.surge = "calm";
  }
  /** Fechar solta o que estiver na mão. */
  close() {
    this.drop();
    this.grabbed = false;
  }

  private finish(out: TaskEvent[]) {
    this.done[this.current] = true;
    this.version++;
    out.push({ type: "solved" });
    return out;
  }

  /**
   * Tecla 1–N ou clique. Nos cabos e fusíveis, sem lado: pega se a mão está
   * vazia, senão encaixa.
   */
  press(i: number, now: number, side?: "left" | "right"): TaskEvent[] {
    const out: TaskEvent[] = [],
      b = this.board;
    if (this.done[this.current]) return out;
    switch (b.kind) {
      case "wires": {
        const w = b.wires;
        if ((side ?? (w.pick < 0 ? "left" : "right")) === "left") {
          const next = pickLeft(w, i);
          if (next === w) return out;
          b.wires = next;
          if (b.surge === "live") return this.shock(out);
          out.push({ type: "click" });
        } else {
          const r = pickRight(w, i);
          if (r.result === "none") return out;
          b.wires = r.w;
          out.push({ type: r.result === "wrong" ? "spark" : "seat" });
          if (wiresDone(r.w)) return this.finish(out);
        }
        break;
      }
      case "breakers": {
        const r = flip(b.breakers, i);
        if (r.result === "none") return out;
        b.breakers = r.b;
        out.push({ type: r.result === "overload" ? "spark" : "click" });
        if (breakersDone(r.b)) return this.finish(out);
        break;
      }
      case "fuses":
        if ((side ?? (b.fuses.held < 0 ? "left" : "right")) === "left") {
          if (!take(b.fuses, i)) return out;
          out.push({ type: "click" });
        } else return this.seat(i);
        break;
      case "jam":
        if (!grabJunk(b.jam, i)) return out;
        b.pulled = "";
        out.push({ type: "click" });
        break;
      case "pipes":
        if (!turnPipe(b.pipes, i)) return out;
        b.pipes.cursor = i;
        out.push({ type: "pipe" });
        if (flood(b.pipes).reached) return this.finish(out);
        break;
      case "heart": {
        const e = heartPress(b.heart, now);
        if (e === "none") return out;
        this.pulsed = b.heart.beats[0];
        out.push({ type: e === "beat" ? "beat" : "spark" });
        if (heartDone(b.heart)) return this.finish(out);
        break;
      }
      default:
        return out;
    }
    this.version++;
    return out;
  }

  /** Encaixa o fusível da mão numa linha (e num encaixe, se arrastado). */
  seat(line: number, slot = -1): TaskEvent[] {
    const b = this.board,
      out: TaskEvent[] = [];
    if (b.kind !== "fuses" || this.done[this.current]) return out;
    const r = seat(b.fuses, line, slot);
    if (r === "none" || r === "full") return out;
    out.push({ type: r === "blown" ? "spark" : "seat" });
    if (fusesDone(b.fuses)) return this.finish(out);
    this.version++;
    return out;
  }

  private shock(out: TaskEvent[]) {
    const b = this.board;
    if (b.kind === "wires")
      b.wires = { ...dropPick(b.wires), errors: b.wires.errors + 1 };
    out.push({ type: "spark" });
    this.version++;
    return out;
  }

  /** Solta o que está na mão. */
  drop(): TaskEvent[] {
    const b = this.board;
    let held = false;
    if (b.kind === "wires") {
      const next = dropPick(b.wires);
      held = next !== b.wires;
      b.wires = next;
    } else if (b.kind === "fuses") {
      held = b.fuses.held >= 0;
      b.fuses.held = -1;
    } else if (b.kind === "jam") held = dropJunk(b.jam);
    if (!held) return [];
    this.version++;
    return [{ type: "click" }];
  }

  /** Peça do triturador seguindo o ponteiro, em alturas do painel. */
  drag(x: number, y: number): TaskEvent[] {
    const b = this.board;
    if (b.kind !== "jam" || b.jam.held < 0) return [];
    const { kind } = b.jam.junk[b.jam.held];
    return this.junk(b, dragJunk(b.jam, x, y), kind);
  }
  private junk(
    b: Extract<Board, { kind: "jam" }>,
    e: JamEvent,
    kind: JunkKind,
  ): TaskEvent[] {
    if (e === "none") return [];
    this.version++;
    if (e === "cut") return [{ type: "spark" }];
    b.pulled = kind;
    const out: TaskEvent[] = [{ type: "pull" }];
    return jamDone(b.jam) ? this.finish(out) : out;
  }

  /** Mão na manivela: segurar, girar (radianos) e soltar. */
  grip(on: boolean) {
    this.grabbed = on;
    this.twist = 0;
  }
  turn(radians: number) {
    if (this.grabbed) this.twist += radians;
  }
  /** Setas escolhem o trecho de cano; no resto não fazem nada aqui. */
  step(dx: number, dy: number): TaskEvent[] {
    const b = this.board;
    if (b.kind !== "pipes" || this.done[this.current]) return [];
    const { w, h, cursor } = b.pipes,
      x = Math.max(0, Math.min(w - 1, (cursor % w) + dx)),
      y = Math.max(0, Math.min(h - 1, Math.floor(cursor / w) + dy));
    if (y * w + x === cursor) return [];
    b.pipes.cursor = y * w + x;
    this.version++;
    return [{ type: "click" }];
  }

  /** Relógio do painel aberto. */
  tick(now: number, dt: number, input: TaskInput = STILL): TaskEvent[] {
    const out: TaskEvent[] = [],
      b = this.board;
    if (this.done[this.current]) return out;
    switch (b.kind) {
      case "wires": {
        const spec = this.plan[this.current] as { surge?: Surge },
          next = surgeAt(spec.surge, now - this.openedAt);
        if (next === b.surge) break;
        b.surge = next;
        this.version++;
        if (next === "warn") out.push({ type: "warn" });
        else if (next === "live" && b.wires.pick >= 0) return this.shock(out);
        break;
      }
      case "valve": {
        const v = b.valve,
          event = valveTick(v, dt, input.hold),
          level = Math.floor(v.p * 10 + 1e-9);
        if (input.hold && level > this.level) out.push({ type: "tick", level });
        this.level = level;
        if (event === "lock") {
          out.push({ type: "lock" });
          if (valveDone(v)) return this.finish(out);
          this.version++;
        } else if (event !== "none") {
          out.push({ type: "spark" });
          this.version++;
        }
        break;
      }
      case "crank": {
        const c = b.crank,
          was = c.shifted,
          event = crankTick(c, dt, this.twist, input.hold, this.grabbed);
        this.twist = 0;
        const notch = Math.floor(c.angle / NOTCH);
        if (notch !== this.notch) out.push({ type: "ratchet", speed: c.speed });
        this.notch = notch;
        if (event === "charged") return this.finish(out);
        if (event === "backfire") {
          out.push({ type: "spark" });
          this.version++;
        }
        if (c.shifted !== was && c.shift) {
          out.push({ type: "shift" });
          this.version++;
        }
        break;
      }
      case "jam": {
        const j = b.jam,
          { kind } = j.junk[j.held] ?? { kind: "finger" as const };
        let e = jamTick(j, dt);
        if (e === "none" && j.held >= 0 && (input.x || input.y)) {
          const o = j.junk[j.held],
            reach = 0.36 * dt;
          e = dragJunk(j, o.x + input.x * reach, o.y + input.y * reach);
        }
        return this.junk(b, e, kind);
      }
      case "heart": {
        const h = b.heart,
          next = h.beats[0];
        if (now >= next && this.pulsed !== next) {
          this.pulsed = next;
          out.push({ type: "pulse" });
        }
        if (heartTick(h, now) === "skip") {
          out.push({ type: "skip" });
          this.version++;
        }
        break;
      }
      case "pipes":
        if (pipesTick(b.pipes, dt) === "burst") {
          out.push({ type: "spark" });
          this.version++;
        }
        break;
    }
    return out;
  }
}

function make(spec: TaskSpec, now: number, rand: () => number): Board {
  switch (spec.kind) {
    case "wires":
      return {
        kind: "wires",
        wires: wires(spec.count, rand),
        surge: "calm",
      };
    case "breakers":
      return { kind: "breakers", breakers: breakers(spec.count, rand) };
    case "valve":
      return { kind: "valve", valve: valve(spec.count, spec.half, rand) };
    case "fuses":
      return { kind: "fuses", fuses: fuses(spec.rows, spec.spare, rand) };
    case "crank":
      return { kind: "crank", crank: crank(spec) };
    case "jam":
      return { kind: "jam", jam: jam(spec, rand), pulled: "" };
    case "heart":
      return { kind: "heart", heart: heart(spec, now, rand) };
    case "pipes":
      return { kind: "pipes", pipes: pipes(spec, rand) };
  }
}

const FIRST: Record<TaskKind, string> = {
  wires:
    "Acendeu um painel perto de você. Pega cada cabo solto e encaixa no lugar dele. Com a mão mesmo.",
  crank:
    "Tem um gerador de manivela aceso. Gira no ritmo: devagar ele morre, rápido demais ele berra.",
  jam: "Ligou um triturador emperrado. Puxa o que ficou preso sem encostar nos dentes. E não me pergunta o que é.",
  fuses:
    "Acendeu um quadro de fusíveis. Cada linha quer a carga exata. Se passar, queima na sua mão.",
  breakers:
    "Disjuntores. Cada chave mexe nas vizinhas. Deixa todas verdes e não força demais.",
  valve:
    "Válvula. Segura pra subir a pressão e solta na faixa verde. Passou do ponto, estoura.",
  pipes:
    "Encanamento solto. Gira os canos até ligar os dois lados, antes de estourar. E isso aí não é água.",
  heart:
    "Esse painel funciona com um coração. Dá o choque junto com cada batida. Não deixa ele parar.",
};
const AGAIN: Record<TaskKind, string> = {
  wires: "Mais cabos soltos. Esses têm corrente: quando a luz avisar, larga.",
  crank: "Outro gerador. Esse troca de marcha no meio.",
  jam: "Outro triturador. Os rolos desse ainda giram.",
  fuses: "Mais fusíveis. Faz a conta antes de encaixar.",
  breakers: "Disjuntores de novo. Todas verdes.",
  valve: "Outra válvula. Solta na faixa verde.",
  pipes: "Mais canos. Liga os dois lados antes de estourar.",
  heart: "Outro coração. Esse bate todo errado.",
};
/** Fala da Íris quando uma caixa liga. Marca o tipo como visto. */
export function powerLine(kind: TaskKind, seen: Set<string>) {
  const line = seen.has(kind) ? AGAIN[kind] : FIRST[kind];
  seen.add(kind);
  return line;
}
