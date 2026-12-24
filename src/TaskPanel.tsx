import type { PanelView, TaskKind } from "./game/taskRun";
import { Key, Tape } from "./Marks";
import {
  BreakersBoard,
  SequenceBoard,
  ValveBoard,
  WiresBoard,
} from "./TaskBoards";

type Props = {
  view: PanelView;
  code: string;
  denied: boolean;
  /** A caixa terminou e a próxima está do outro lado do mapa. */
  relay: boolean;
  onInput: (i: number, side?: "left" | "right") => void;
  onHold: (on: boolean) => void;
  live: () => { pressure: number } | null;
};

const TITLE: Record<TaskKind, string> = {
  wires: "Fios",
  breakers: "Disjuntores",
  sequence: "Luzes",
  valve: "Válvula",
};
const HINT: Record<TaskKind, string> = {
  wires: "Ligue cada fio no terminal da mesma cor.",
  breakers: "Cada chave vira também as vizinhas. Deixe todas verdes.",
  sequence: "Decore a ordem em que as luzes acendem e repita.",
  valve: "Segure para subir a pressão e solte na faixa verde.",
};
const FAIL: Record<TaskKind, string> = {
  wires: "Deu faísca.",
  breakers: "Caiu tudo.",
  sequence: "Ordem errada.",
  valve: "Pressão demais.",
};

function Controls({ board }: { board: PanelView["board"] }) {
  if (board.kind === "wires")
    return (
      <span>
        <Key>1</Key> a <Key>{board.wires.colors.length}</Key> pega o fio, depois
        o terminal
      </span>
    );
  if (board.kind === "breakers") {
    const { on, presses, limit } = board.breakers;
    const left = Math.max(0, limit - presses);
    return (
      <span>
        <Key>1</Key> a <Key>{on.length}</Key> vira a chave.{" "}
        {left === 1 ? "Resta 1 jogada" : `Restam ${left} jogadas`}
      </span>
    );
  }
  if (board.kind === "sequence")
    return (
      <span>
        <Key>1</Key> a <Key>4</Key> aperta a luz
      </span>
    );
  return <span />;
}

/** Painel de manutenção do andar. O jogo continua rodando por trás. */
export default function TaskPanel({
  view,
  code,
  denied,
  relay,
  onInput,
  onHold,
  live,
}: Props) {
  const { board } = view;
  const kind = relay ? "wires" : board.kind;
  const done = !!code || relay;
  return (
    <div className="machine-layer">
      <article
        className="machine"
        role="dialog"
        aria-label={`Painel de manutenção: ${TITLE[kind].toLowerCase()}`}
        data-kind={kind}
        data-denied={denied && !done}
        data-done={done}
      >
        <header>
          <Tape>{TITLE[kind]}</Tape>
          {view.stages > 1 && (
            <span
              className="pilots"
              role="img"
              aria-label={`Parte ${view.stage + 1} de ${view.stages}`}
            >
              {Array.from({ length: view.stages }, (_, i) => (
                <i key={i} data-on={done || i < view.stage} />
              ))}
            </span>
          )}
        </header>
        {done ? (
          <div className="machine-result" role="status">
            {code ? (
              <>
                <Tape>{code}</Tape>
                <p>
                  Este é o código do elevador. Digite no teclado ao lado da
                  porta, no centro do andar.
                </p>
              </>
            ) : (
              <>
                <Tape>Falta a outra caixa</Tape>
                <p>
                  Esta já está ligada. A segunda acendeu do outro lado do andar.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <p className="machine-status" role="status">
              {denied
                ? FAIL[board.kind] + " O barulho chamou o monstro."
                : HINT[board.kind]}
            </p>
            {board.kind === "wires" ? (
              <WiresBoard wires={board.wires} onInput={onInput} />
            ) : board.kind === "breakers" ? (
              <BreakersBoard breakers={board.breakers} onInput={onInput} />
            ) : board.kind === "sequence" ? (
              <SequenceBoard
                sequence={board.sequence}
                lit={board.lit}
                onInput={onInput}
              />
            ) : (
              <ValveBoard valve={board.valve} live={live} onHold={onHold} />
            )}
          </>
        )}
        <footer>
          {done ? <span /> : <Controls board={board} />}
          <span>
            <Key>Esc</Key> Sair
          </span>
        </footer>
      </article>
    </div>
  );
}
