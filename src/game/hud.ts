import type { outcome } from "./story";
import type { ScareView } from "./horror";
import type { PanelView } from "./taskRun";

/** Painel de sintonia da memória: só o que muda de vez em quando. */
export type TuneView = { speaker: string; text: string; done: boolean };

type Status = "capture" | "menu" | "play" | "pause" | "dead" | "win";
export type HUD = {
  scare: ScareView | null;
  controlGate: "" | "waiting" | "blocked";
  canContinue: boolean;
  burned: number;
  shared: boolean;
  scene: boolean;
  /** A memória do andar está passando, antes da conversa na cabine. */
  recall: boolean;
  transfer: number;
  trace: "hidden" | "search" | "detected";
  ending: ReturnType<typeof outcome> | null;
  bond: number;
  stunned: boolean;
  drained: boolean;
  purging: boolean;
  evidence: number;
  terminal: "" | "lift";
  pin: string;
  denied: boolean;
  quiet: boolean;
  hack: number;
  marked: boolean;
  pulse: boolean;
  scramble: boolean;
  scan: number;
  speaker: string;
  floor: number;
  objective: "memory" | "key" | "gate";
  nearGate: boolean;
  task: "" | "board" | "tune";
  panel: PanelView | null;
  tune: TuneView | null;
  taskGoal: string;
  liftCode: string;
  nearTask: boolean;
  nearKeypad: boolean;
  boarding: number;
  opening: boolean;
  status: Status;
  act: number;
  count: number;
  energy: number;
  timer: number;
  torch: boolean;
  msg: string;
  flash: number;
  muted: boolean;
  reason: string;
  locked: boolean;
  bearing: number | null;
  captureLead: number;
  threat: number;
  warning: boolean;
  reinforced: boolean;
  performance: string;
};
export const initial: HUD = {
  scare: null,
  controlGate: "",
  canContinue: false,
  burned: 0,
  shared: false,
  scene: false,
  recall: false,
  transfer: 0,
  trace: "hidden",
  ending: null,
  bond: 0,
  stunned: false,
  drained: false,
  purging: false,
  evidence: 0,
  terminal: "",
  pin: "",
  denied: false,
  quiet: false,
  hack: 0,
  marked: false,
  pulse: false,
  scramble: false,
  scan: -1,
  speaker: "ÍRIS",
  floor: 0,
  objective: "memory",
  nearGate: false,
  task: "",
  panel: null,
  tune: null,
  taskGoal: "",
  liftCode: "",
  nearTask: false,
  nearKeypad: false,
  boarding: 0,
  opening: false,
  status: "menu",
  act: 0,
  count: 0,
  energy: 100,
  timer: 30,
  torch: true,
  msg: "",
  flash: 0,
  muted: false,
  reason: "",
  locked: false,
  bearing: null,
  captureLead: 0,
  threat: 0,
  warning: false,
  reinforced: false,
  performance: "",
};
