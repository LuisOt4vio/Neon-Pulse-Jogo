import { wakeUp } from "./story";

export const shots = [
  {
    start: 0,
    end: 4.5,
    speaker: "PULSE",
    line: "OPERAÇÃO VOSS // 02:14 — EQUIPE DE EXTRAÇÃO EM CAMPO.",
  },
  {
    start: 4.5,
    end: 8.3,
    speaker: "KAI",
    line: "Segura o servidor! Se o núcleo cair, a gente não sai—",
  },
  {
    start: 8.3,
    end: 11.3,
    speaker: "PULSE",
    line: "K-09 // REINICIALIZAÇÃO NEURAL… INTEGRIDADE 12%.",
  },
  {
    start: 11.3,
    end: 17,
    speaker: "ÍRIS",
    line: wakeUp,
  },
];
export type IntroClock = { elapsed: number; shot: number; hold: number };
