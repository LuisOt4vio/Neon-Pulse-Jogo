import type { ReactNode } from "react";
import type { Board, PanelView, TaskKind } from "./game/taskRun";
import type { JunkKind } from "./game/jam";
import type { Hands } from "./game/benchArt";
import Bench from "./Bench";
import { Key, Tape } from "./Marks";
import { BreakersBoard, ValveBoard } from "./TaskBoards";

type Props = {
  view: PanelView;
  /** Código inteiro, quando todas as caixas estão prontas. */
  code: string;
  /** Código com tracinhos no que falta. */
  notes: string;
  /** Caixas acesas esperando neste momento. */
  waiting: number;
  denied: boolean;
  hands: Hands;
  onHold: (on: boolean) => void;
  live: () => { board: Board; now: number };
};

export const TITLE: Record<TaskKind, string> = {
  wires: "Cabos",
  breakers: "Disjuntores",
  valve: "Válvula",
  fuses: "Fusíveis",
  crank: "Gerador",
  jam: "Triturador",
  heart: "Coração",
  pipes: "Canos",
};
const HINT: Record<TaskKind, string> = {
  wires: "Arraste cada cabo até a tomada com a mesma cor e os mesmos riscos.",
  breakers: "Cada chave vira também as vizinhas. Deixe todas verdes.",
  valve: "Segure para subir a pressão e solte na faixa verde.",
  fuses: "Arraste os fusíveis até cada linha somar a carga que ela pede.",
  crank: "Gire a manivela e mantenha o ponteiro na faixa verde.",
  jam: "Puxe cada coisa para fora, pela direita, sem encostar nos dentes.",
  heart: "Dê o choque quando a batida chegar na linha.",
  pipes: "Gire os canos até ligar os dois lados, antes de a pressão estourar.",
};
const FAIL: Record<TaskKind, string> = {
  wires: "Deu faísca.",
  breakers: "Caiu tudo.",
  valve: "Pressão demais.",
  fuses: "Queimou o fusível.",
  crank: "Rápido demais, o gerador engasgou.",
  jam: "Encostou nos dentes.",
  heart: "Fora de hora.",
  pipes: "O cano estourou.",
};
const PULLED: Record<JunkKind, string> = {
  finger: "Saiu um dedo.",
  tooth: "Saiu um dente. Com raiz.",
  ring: "Saiu uma aliança.",
  clip: "Saiu um crachá mastigado.",
  hair: "Saiu cabelo. Bastante.",
  eye: "Saiu um olho. Ele estava aberto.",
};

/** A frase da caixa: o que fazer, ou o que acabou de acontecer. */
function status({ board }: PanelView, denied: boolean) {
  if (denied) return FAIL[board.kind] + " O barulho chamou o monstro.";
  if (board.kind === "wires" && board.surge !== "calm")
    return board.surge === "warn"
      ? "Vem corrente. Solte o cabo."
      : "Corrente passando. Não pegue em nada.";
  if (board.kind === "jam" && board.pulled) return PULLED[board.pulled];
  return HINT[board.kind];
}

function Controls({ board }: { board: Board }): ReactNode {
  const upTo = (n: number) => (
    <>
      <Key>1</Key> a <Key>{n}</Key>
    </>
  );
  switch (board.kind) {
    case "wires":
      return (
        <>{upTo(board.wires.colors.length)} pega o cabo, depois a tomada</>
      );
    case "fuses":
      return (
        <>{upTo(board.fuses.amps.length)} pega o fusível, depois a linha</>
      );
    case "breakers": {
      const { on, presses, limit } = board.breakers,
        left = Math.max(0, limit - presses);
      return (
        <>
          {upTo(on.length)} vira a chave.{" "}
          {left === 1 ? "Resta 1 jogada" : `Restam ${left} jogadas`}
        </>
      );
    }
    case "crank":
      return (
        <>
          Gire com o mouse, ou segure <Key>Espaço</Key>
        </>
      );
    case "jam":
      return <>{upTo(board.jam.junk.length)} segura, setas puxam</>;
    case "heart":
      return (
        <>
          Clique ou <Key>Espaço</Key> dá o choque
        </>
      );
    case "pipes":
      return (
        <>
          Clique gira. Ou setas e <Key>Espaço</Key>
        </>
      );
    default:
      return null;
  }
}

/** Painel de manutenção do andar. O jogo continua rodando por trás. */
export default function TaskPanel({
  view,
  code,
  notes,
  waiting,
  denied,
  hands,
  onHold,
  live,
}: Props) {
  const { board, done, ready, total } = view,
    left = total - ready;
  return (
    <div className="machine-layer">
      <article
        className="machine"
        role="dialog"
        aria-label={`Painel de manutenção: ${TITLE[board.kind].toLowerCase()}`}
        data-kind={board.kind}
        data-denied={denied && !done}
        data-done={done}
      >
        <header>
          <Tape>{TITLE[board.kind]}</Tape>
          <span
            className="pilots"
            role="img"
            aria-label={`${ready} de ${total} painéis ligados`}
          >
            {Array.from({ length: total }, (_, i) => (
              <i key={i} data-on={i < ready} />
            ))}
          </span>
        </header>
        {done ? (
          <div className="machine-result" role="status">
            <Tape>{code || notes}</Tape>
            <p>
              {code
                ? "Código completo. Digite no teclado ao lado da porta do elevador, no centro do andar."
                : `Um pedaço do código do elevador. ${left === 1 ? "Falta 1 painel" : `Faltam ${left} painéis`}. ${
                    waiting
                      ? "Já tem outro aceso no andar."
                      : "Pegue mais crachás para ligar o próximo."
                  }`}
            </p>
          </div>
        ) : (
          <>
            <p className="machine-status" role="status">
              {status(view, denied)}
            </p>
            {board.kind === "breakers" ? (
              <BreakersBoard breakers={board.breakers} onInput={hands.press} />
            ) : board.kind === "valve" ? (
              <ValveBoard valve={board.valve} live={live} onHold={onHold} />
            ) : (
              <Bench
                kind={board.kind}
                label={HINT[board.kind]}
                board={live}
                hands={hands}
              />
            )}
          </>
        )}
        <footer>
          <span>{!done && <Controls board={board} />}</span>
          <span>
            <Key>Esc</Key> Sair
          </span>
        </footer>
      </article>
    </div>
  );
}
