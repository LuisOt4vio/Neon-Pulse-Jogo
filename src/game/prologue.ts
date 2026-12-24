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
    clip: undefined,
    speaker: "KAI",
    line: "Tem gente viva atrás desse vidro! Parem de atirar, eles tão—",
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
