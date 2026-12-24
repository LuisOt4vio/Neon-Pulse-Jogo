import type { PanelView, TaskKind } from "./game/taskRun";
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
  floor: number;
  /** A caixa terminou e a próxima está do outro lado do mapa. */
  relay: boolean;
  onInput: (i: number, side?: "left" | "right") => void;
  onHold: (on: boolean) => void;
  live: () => { pressure: number } | null;
};

const TITLE: Record<TaskKind, string> = {
  wires: "RELÉ",
  breakers: "DISJUNTORES",
  sequence: "SEQUENCIADOR",
  valve: "VÁLVULA",
};
const HINT: Record<TaskKind, [string, string, string]> = {
  wires: ["Ligue cada fio ao terminal da ", "mesma cor", "."],
  breakers: [
    "Cada chave inverte ",
    "ela e as vizinhas",
    ". Deixe todas verdes.",
  ],
  sequence: ["Observe a ordem das luzes e ", "repita", "."],
  valve: ["Segure para subir a pressão. ", "Solte na faixa verde", "."],
};
const FAIL: Record<TaskKind, string> = {
  wires: "FAÍSCA!",
  breakers: "SOBRECARGA!",
  sequence: "CURTO!",
  valve: "ESTOUROU!",
};

/** Painel compacto das tasks do elevador. O jogo continua rodando por trás. */
export default function TaskPanel({
  view,
  code,
  denied,
  floor,
  relay,
  onInput,
  onHold,
  live,
}: Props) {
  const { board } = view;
  const kind = board.kind;
  const box = view.stations > 1 ? " " + "AB"[relay ? 0 : view.station] : "";
  const done = !!code || relay;
  let status: string;
  if (board.kind === "wires") {
    const n = board.wires.colors.length;
    status = `[1–${n}] FIO, DEPOIS TERMINAL · [⌫] SOLTAR · ${board.wires.linked.filter(Boolean).length}/${n}`;
  } else if (board.kind === "breakers")
    status = `[1–${board.breakers.on.length}] CHAVE · MANOBRAS ${board.breakers.presses}/${board.breakers.limit}`;
  else if (board.kind === "sequence")
    status =
      board.sequence.phase === "show" ? "OBSERVE…" : "[1–4] REPITA A ORDEM";
  else
    status = `[ESPAÇO] BOMBEAR · ${Math.min(board.valve.gauge, board.valve.bands.length)}/${board.valve.bands.length}`;
  return (
    <div className="task-layer">
      <article
        className="task-panel"
        role="dialog"
        aria-label={`Painel de manutenção: ${TITLE[kind].toLowerCase()}`}
        data-kind={relay ? "wires" : kind}
        data-denied={denied && !done}
        data-done={done}
      >
        <i className="bolt tl" />
        <i className="bolt tr" />
        <i className="bolt bl" />
        <i className="bolt br" />
        <header>
          <span>
            <b className="stamp">{relay ? TITLE.wires : TITLE[kind]}</b>
            {box} {"//"} SETOR {String(floor + 1).padStart(2, "0")}
          </span>
          {view.stages > 1 && !done && (
            <span className="stage">
              ETAPA {view.stage + 1}/{view.stages}
            </span>
          )}
        </header>
        {code ? (
          <div className="task-code" role="status">
            <small>CÓDIGO DO ELEVADOR</small>
            <strong>{code.split("").join(" ")}</strong>
            <small>DIGITE NO PAINEL DO ELEVADOR CENTRAL</small>
          </div>
        ) : relay ? (
          <div className="task-code relay" role="status">
            <small>ENERGIA DESVIADA</small>
            <strong>A → B</strong>
            <small>A SEGUNDA CAIXA ACENDEU DO OUTRO LADO</small>
          </div>
        ) : (
          <>
            <p className="task-hint">
              {HINT[kind][0]}
              <b>{HINT[kind][1]}</b>
              {HINT[kind][2]}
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
          {code ? (
            <span>SERVIÇO CONCLUÍDO</span>
          ) : relay ? (
            <span>VÁ ATÉ A CAIXA B</span>
          ) : denied ? (
            <span className="warn">
              {FAIL[kind]} O BARULHO ATRAI O FIREWALL
            </span>
          ) : (
            <span>{status}</span>
          )}
          <span>[Esc] SAIR</span>
        </footer>
      </article>
    </div>
  );
}
