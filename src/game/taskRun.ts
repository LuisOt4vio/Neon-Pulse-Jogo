// Plano de tasks de cada andar e o controlador que leva o jogador de etapa em
// etapa (e de caixa em caixa). Recebe entradas, devolve eventos; quem chama
// decide som, barulho, caixas 3D e HUD. Lógica pura (sem Three.js nem DOM).
import {
  wires,
  pickLeft,
  pickRight,
  dropPick,
  done as wiresDone,
  type Wires,
} from "./tasks.ts";
import { breakers, flip, breakersDone, type Breakers } from "./breakers.ts";
import {
  sequence,
  seqLit,
  seqTick,
  seqPress,
  seqReplay,
  type Sequence,
} from "./sequence.ts";
import { valve, valveTick, valveDone, type Valve } from "./valve.ts";

export type StageSpec =
  | { kind: "wires"; count: number }
  | { kind: "breakers"; count: number }
  | { kind: "sequence"; rounds: number[]; slot: number }
  | { kind: "valve"; count: number; half: number };
export type TaskKind = StageSpec["kind"];

export type Board =
  | { kind: "wires"; wires: Wires }
  | { kind: "breakers"; breakers: Breakers }
  | { kind: "sequence"; sequence: Sequence; lit: number }
  | { kind: "valve"; valve: Valve };

export interface PanelView {
  board: Board;
  station: number;
  stations: number;
  stage: number;
  stages: number;
}

export type TaskEvent =
  | { type: "click" }
  | { type: "spark" }
  | { type: "lamp"; i: number }
  | { type: "tick"; level: number }
  | { type: "lock" }
  | { type: "stage" }
  | { type: "station" }
  | { type: "solved" };

/** Caixas do andar; cada caixa tem uma ou mais etapas no mesmo painel. */
export function floorPlan(floor: number): StageSpec[][] {
  switch (floor) {
    case 0:
      return [[{ kind: "wires", count: 4 }]];
    case 1:
      return [[{ kind: "breakers", count: 5 }]];
    case 2:
      return [[{ kind: "sequence", rounds: [3, 4], slot: 0.6 }]];
    case 3:
      return [[{ kind: "valve", count: 3, half: 0.08 }]];
    case 4:
      return [
        [{ kind: "wires", count: 5 }],
        [{ kind: "valve", count: 2, half: 0.07 }],
      ];
    case 5:
      return [
        [
          { kind: "wires", count: 6 },
          { kind: "breakers", count: 6 },
        ],
      ];
    default:
      return [[{ kind: "sequence", rounds: [4, 5, 6], slot: 0.5 }]];
  }
}

const GOALS: Record<TaskKind, string> = {
  wires: "RELIGUE OS FIOS",
  breakers: "ARME OS DISJUNTORES",
  sequence: "REPITA A SEQUÊNCIA",
  valve: "PRESSURIZE A VÁLVULA",
};
/** Objetivo enquanto a próxima caixa do andar não foi aberta. */
export const RELAY_GOAL = "VÁ ATÉ A SEGUNDA CAIXA";
/** Quanto a lâmpada tocada fica acesa no painel. */
const PRESS_FLASH = 0.25;

export class TaskRun {
  readonly plan: StageSpec[][];
  station = 0;
  stage = 0;
  board: Board;
  /** Sobe só em mudança discreta: é o que decide redesenhar o HUD. */
  version = 0;
  solved = false;
  private opened = false;
  private pressed = -1;
  private pressedUntil = 0;
  private level = 0;

  readonly floor: number;
  private rand: () => number;

  constructor(floor: number, now: number, rand: () => number = Math.random) {
    this.floor = floor;
    this.rand = rand;
    this.plan = floorPlan(floor);
    this.board = this.make(this.plan[0][0], now);
  }

  get stations() {
    return this.plan.length;
  }

  /** Tipo da caixa (a frente 3D segue a primeira etapa dela). */
  kind(station = this.station): TaskKind {
    return this.plan[station][0].kind;
  }

  private make(spec: StageSpec, now: number): Board {
    switch (spec.kind) {
      case "wires":
        return { kind: "wires", wires: wires(spec.count, this.rand) };
      case "breakers":
        return { kind: "breakers", breakers: breakers(spec.count, this.rand) };
      case "sequence":
        return {
          kind: "sequence",
          sequence: sequence(spec.rounds, spec.slot, now, this.rand),
          lit: -1,
        };
      case "valve":
        return {
          kind: "valve",
          valve: valve(spec.count, spec.half, this.rand),
        };
    }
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
          : b,
      station: this.station,
      stations: this.stations,
      stage: this.stage,
      stages: this.plan[this.station].length,
    };
  }

  goal(): string {
    if (this.station > 0 && !this.opened) return RELAY_GOAL;
    return GOALS[this.board.kind];
  }

  pressure(): number {
    return this.board.kind === "valve" ? this.board.valve.p : 0;
  }

  /** Abrir o painel: a sequência é mostrada de novo e a pressão volta a zero. */
  open(now: number) {
    this.opened = true;
    const b = this.board;
    if (b.kind === "sequence") {
      this.pressed = -1;
      this.board = { ...b, sequence: seqReplay(b.sequence, now), lit: -1 };
      this.version++;
    } else if (b.kind === "valve") {
      b.valve.p = 0;
      b.valve.held = false;
      this.level = 0;
      this.version++;
    }
  }

  private advance(now: number, out: TaskEvent[]) {
    this.version++;
    if (this.stage + 1 < this.plan[this.station].length) {
      this.stage++;
      this.board = this.make(this.plan[this.station][this.stage], now);
      out.push({ type: "stage" });
    } else if (this.station + 1 < this.stations) {
      this.station++;
      this.stage = 0;
      this.opened = false;
      this.board = this.make(this.plan[this.station][0], now);
      out.push({ type: "station" });
    } else {
      this.solved = true;
      out.push({ type: "solved" });
    }
  }

  /** Tecla 1–N ou clique. Nos fios, sem lado: ponta se nada escolhido, senão terminal. */
  press(i: number, now: number, side?: "left" | "right"): TaskEvent[] {
    const out: TaskEvent[] = [];
    const b = this.board;
    if (this.solved) return out;
    if (b.kind === "wires") {
      const w = b.wires;
      if ((side ?? (w.pick < 0 ? "left" : "right")) === "left") {
        const next = pickLeft(w, i);
        if (next === w) return out;
        this.board = { kind: "wires", wires: next };
        out.push({ type: "click" });
      } else {
        const r = pickRight(w, i);
        if (r.result === "none") return out;
        this.board = { kind: "wires", wires: r.w };
        out.push({ type: r.result === "wrong" ? "spark" : "click" });
        if (r.result === "linked" && wiresDone(r.w)) {
          this.advance(now, out);
          return out;
        }
      }
    } else if (b.kind === "breakers") {
      const r = flip(b.breakers, i);
      if (r.result === "none") return out;
      this.board = { kind: "breakers", breakers: r.b };
      out.push({ type: r.result === "overload" ? "spark" : "click" });
      if (breakersDone(r.b)) {
        this.advance(now, out);
        return out;
      }
    } else if (b.kind === "sequence") {
      const r = seqPress(b.sequence, i, now);
      if (r.result === "none") return out;
      if (r.result === "wrong") {
        this.pressed = -1;
        this.board = { kind: "sequence", sequence: r.s, lit: -1 };
        out.push({ type: "spark" });
      } else {
        this.pressed = i;
        this.pressedUntil = now + PRESS_FLASH;
        this.board = { kind: "sequence", sequence: r.s, lit: i };
        out.push({ type: "lamp", i });
        if (r.result === "done") {
          this.advance(now, out);
          return out;
        }
      }
    } else return out;
    this.version++;
    return out;
  }

  /** Backspace: solta o fio escolhido. */
  drop(): TaskEvent[] {
    const b = this.board;
    if (b.kind !== "wires") return [];
    const next = dropPick(b.wires);
    if (next === b.wires) return [];
    this.board = { kind: "wires", wires: next };
    this.version++;
    return [{ type: "click" }];
  }

  /** Relógio do painel aberto: exibição da sequência e pressão da válvula. */
  tick(now: number, dt: number, hold: boolean): TaskEvent[] {
    const out: TaskEvent[] = [];
    const b = this.board;
    if (this.solved) return out;
    if (b.kind === "sequence") {
      const s = seqTick(b.sequence, now);
      let lit = seqLit(s, now);
      if (s.phase !== "show" && now < this.pressedUntil) lit = this.pressed;
      if (s !== b.sequence || lit !== b.lit) {
        if (lit >= 0 && lit !== b.lit && s.phase === "show")
          out.push({ type: "lamp", i: lit });
        this.board = { kind: "sequence", sequence: s, lit };
        this.version++;
      }
    } else if (b.kind === "valve") {
      const v = b.valve;
      const event = valveTick(v, dt, hold);
      const level = Math.floor(v.p * 10 + 1e-9);
      if (hold && level > this.level) out.push({ type: "tick", level });
      this.level = level;
      if (event === "lock") {
        out.push({ type: "lock" });
        if (valveDone(v)) this.advance(now, out);
        else this.version++;
      } else if (event !== "none") {
        out.push({ type: "spark" });
        this.version++;
      }
    }
    return out;
  }
}

const FIRST: Record<TaskKind, string> = {
  wires:
    "Um painel de manutenção acendeu. Religa os fios e ele te dá o código do elevador.",
  breakers:
    "Disjuntores. Cada chave mexe nas vizinhas. Deixa todas verdes e não força demais.",
  sequence: "Sequenciador. Ele pisca a ordem uma vez só. Repete sem errar.",
  valve:
    "Válvula. Segura pra subir a pressão e solta na faixa verde. Passou do ponto, estoura.",
};
const AGAIN: Record<TaskKind, string> = {
  wires: "Outro painel de fios. Religa e pega o código.",
  breakers: "Disjuntores de novo. Todas verdes.",
  sequence: "Outro sequenciador. Agora mais rápido.",
  valve: "Outra válvula. Solta na faixa verde.",
};
export const HANDOFF = "Energia desviada. Tem uma válvula acesa do outro lado.";

/** Fala da Íris quando a caixa do andar acende. Marca os tipos como vistos. */
export function intro(floor: number, seen: Set<string>): string {
  const plan = floorPlan(floor);
  let line: string;
  if (floor === 4)
    line = "Esse relé só desvia a energia. O código sai de outra caixa.";
  else if (floor === 5)
    line = "Dois serviços na mesma caixa. Fios, depois disjuntores.";
  else {
    const kind = plan[0][0].kind;
    line = seen.has(kind) ? AGAIN[kind] : FIRST[kind];
  }
  for (const box of plan) for (const stage of box) seen.add(stage.kind);
  return line;
}
