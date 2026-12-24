import { filmPose, type FilmPose, type Track } from "./coldOpen.ts";

export interface Shot {
  start: number;
  end: number;
  speaker: string;
  line: string;
  /** Timbre do rádio, quando o nome na tela não é o de quem fala. */
  voice: string;
}
const cut = (
  [start, end]: [number, number],
  speaker: string,
  voice: string,
  line: string,
): Shot => ({ start, end, speaker, voice, line });

/** Os últimos segundos da Sessão 06 e os primeiros da 07. */
export const shots: Shot[] = [
  cut(
    [0, 6],
    "SESSÃO 06",
    "KAI",
    "Íris! A porta não abre! Ele tá atrás de mim!",
  ),
  cut(
    [6, 11.7],
    "SESSÃO 06",
    "KAI",
    "Fala pra próxima não correr. Ele escuta.",
  ),
  cut(
    [11.7, 15],
    "SENTINEL",
    "ARCONTE",
    "Volte para a cama. Você está segura.",
  ),
  cut(
    [15, 19.6],
    "PULSE",
    "PULSE",
    "SESSÃO 06 ENCERRADA. ACORDANDO A PRÓXIMA.",
  ),
  cut(
    [19.6, 28.2],
    "ÍRIS",
    "ÍRIS",
    "Oi. A gente não se conhece. Meu nome é Íris. Levanta devagar e não faz barulho.",
  ),
];
export type IntroClock = {
  elapsed: number;
  shot: number;
  hold: number;
  black: number;
  lids: number;
};
export function poseAt(track: Track, elapsed: number, calm: boolean): FilmPose {
  let i = shots.findIndex((s) => elapsed < s.end);
  if (i < 0) i = shots.length - 1;
  return filmPose(track, i, elapsed - shots[i].start, calm);
}
