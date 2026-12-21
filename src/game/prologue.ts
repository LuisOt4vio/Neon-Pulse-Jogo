import { wakeUp } from "./story";

export const shots = [
  {
    start: 0,
    end: 4.32,
    clip: "operacao",
    speaker: "PULSE",
    line: "OPERAÇÃO VOSS // 02:14 — EQUIPE DE EXTRAÇÃO EM CAMPO.",
  },
  {
    start: 4.32,
    end: 7.68,
    clip: "ruptura",
    speaker: "KAI",
    line: "Segura o servidor! Se o núcleo cair, a gente não sai—",
  },
  {
    start: 7.68,
    end: 10.82,
    clip: "integridade",
    speaker: "PULSE",
    line: "K-09 // REINICIALIZAÇÃO NEURAL… INTEGRIDADE 12%.",
  },
  {
    start: 10.82,
    end: 16.8,
    clip: "rede",
    speaker: "ÍRIS",
    line: wakeUp,
  },
];
export type IntroClock = { elapsed: number; shot: number; hold: number };
