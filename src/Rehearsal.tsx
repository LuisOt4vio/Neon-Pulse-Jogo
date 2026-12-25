import { useEffect, useState } from "react";
import { TaskRun } from "./game/taskRun";
import Keypad from "./Keypad";
import TaskPanel from "./TaskPanel";

const idle = () => {};
const hands = {
  press: idle,
  seat: idle,
  drop: idle,
  drag: idle,
  grip: idle,
  turn: idle,
};
/** Um painel de cada feitio: bancada desenhada, chaves e manômetro. */
const panels = () =>
  [
    [0, 0],
    [1, 1],
    [1, 2],
  ].map(([floor, box]) => {
    const run = new TaskRun(floor, 0);
    run.open(box, 0);
    return {
      view: run.view(),
      live: () => ({ board: run.board, now: performance.now() / 1000 }),
    };
  });

/**
 * Pinta os painéis quase transparentes por cima do menu. Na primeira vez que o
 * navegador pinta essas sombras e letras, ele para por até meio segundo; melhor
 * aqui do que com um monstro atrás da Kai.
 */
export default function Rehearsal() {
  const [on, show] = useState(true),
    [set] = useState(panels);
  useEffect(() => {
    const timer = setTimeout(() => show(false), 1500);
    return () => clearTimeout(timer);
  }, []);
  if (!on) return null;
  return (
    <div className="hud rehearsal" aria-hidden="true" inert>
      {set.map(({ view, live }) => (
        <TaskPanel
          key={view.board.kind}
          view={view}
          code=""
          notes=""
          waiting={0}
          denied={false}
          hands={hands}
          onHold={idle}
          live={live}
        />
      ))}
      <Keypad kind="lift" pin="" denied={false} press={idle} />
    </div>
  );
}
