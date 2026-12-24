import { cue, filmPose, type FilmPose, type Track } from "./coldOpen.ts";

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
    [cue.start[0], cue.start[1]],
    "SESSÃO 06",
    "KAI",
    "Íris! Tá fechando tudo! Ele tá atrás de mim!",
  ),
  cut(
    [cue.start[1], cue.start[2]],
    "SESSÃO 06",
    "KAI",
    "Abre! Abre! Íris, a porta não abre!",
  ),
  cut(
    [cue.start[2], cue.start[3]],
    "SESSÃO 06",
    "KAI",
    "Fala pra próxima não correr. Ele escuta.",
  ),
  cut(
    [cue.start[3], 21.8],
    "SENTINEL",
    "ARCONTE",
    "Volte para a cama. Você está segura.",
  ),
  cut(
    [21.8, 26.4],
    "PULSE",
    "PULSE",
    "SESSÃO 06 ENCERRADA. ACORDANDO A PRÓXIMA.",
  ),
  cut(
    [26.4, 35],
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
