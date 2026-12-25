import type { outcome } from "./story";
import type { PanelView, TaskKind } from "./taskRun";

/** Painel de sintonia da memória: só o que muda de vez em quando. */
export type TuneView = { speaker: string; text: string; done: boolean };

type Status = "capture" | "menu" | "play" | "pause" | "dead" | "win";
export type HUD = {
  /** Um rosto tomou a tela: a interface sai da frente. */
  startled: boolean;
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
  /** Caixas do andar: prontas, total e as que estão acesas esperando. */
  tasks: { ready: number; total: number; lit: TaskKind[] };
  /** Código com tracinhos no que falta; vazio antes da primeira caixa. */
  codeNotes: string;
  liftCode: string;
  nearBadge: boolean;
  nearTask: boolean;
  /** Perto de uma caixa apagada: quantos crachás faltam para ela ligar. */
  taskNeeds: number;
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
  startled: false,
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
  tasks: { ready: 0, total: 0, lit: [] },
  codeNotes: "",
  liftCode: "",
  nearBadge: false,
  nearTask: false,
  taskNeeds: 0,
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
