import { useCallback, type CSSProperties, type ReactNode } from "react";
import { VolumeX } from "lucide-react";
import Keypad from "./Keypad";
import MemoryTuner from "./MemoryTuner";
import TaskPanel from "./TaskPanel";
import { Key, LiveLine, Tally, Tape, speakerName, speakers } from "./Marks";
import type { GameScene } from "./game/GameScene";
import type { HUD } from "./game/hud";
import { levels } from "./game/maze";
import { keyName, type Action } from "./game/settings";
import { READY_AT } from "./game/stamina";
import { actions, count as recordCount } from "./game/story";
import { RELAY_GOAL } from "./game/taskRun";

/** O que a Kai anota no esparadrapo para cada tarefa do andar. */
const NOTES: Record<string, string> = {
  "RELIGUE OS FIOS": "Religar os fios",
  "ARME OS DISJUNTORES": "Armar os disjuntores",
  "REPITA A SEQUÊNCIA": "Repetir as luzes",
  "PRESSURIZE A VÁLVULA": "Encher a válvula",
  [RELAY_GOAL]: "Ir até a segunda caixa",
};

function objective(ui: HUD) {
  if (ui.objective === "key") return NOTES[ui.taskGoal] ?? "Religar o painel";
  if (ui.objective === "gate") return "Voltar pro elevador";
  return "Achar as memórias";
}

type Notice = { text: string; danger?: boolean };
/** Um aviso por vez, do mais urgente para o menos. */
function notice(ui: HUD): Notice | null {
  const foe = "O " + levels[ui.floor].name;
  if (ui.pulse) return { text: "Fique parada", danger: true };
  if (ui.warning)
    return {
      text:
        (ui.reinforced
          ? "Outro monstro entrou no andar."
          : foe + " te achou.") +
        (ui.torch ? " Apague a lanterna." : " Corra."),
      danger: true,
    };
  if (ui.marked)
    return { text: foe + " sentiu você se mexer. Fuja.", danger: true };
  if (ui.drained) return { text: "Uma sonda roubou seu fôlego" };
  if (ui.stunned)
    return {
      text: ui.reinforced
        ? "Eles pararam. Aproveite."
        : foe + " parou. Aproveite.",
    };
  if (ui.hack > 0) return { text: `${foe} está lento por ${ui.hack} s` };
  return null;
}

const WATCH = {
  hidden: "Ele não sabe onde você está",
  search: "Ele está te procurando",
  detected: "Ele está te vendo",
};
/** O olho do Firewall: fechado, entreaberto ou arregalado. */
function Eye({ trace }: { trace: HUD["trace"] }) {
  const lid = trace === "detected" ? 17 : trace === "search" ? 7 : -5;
  return (
    <div className="watch" data-trace={trace}>
      <svg viewBox="0 0 80 40" aria-hidden="true">
        <defs>
          <clipPath id="watch-lids">
            <path
              d={`M4 20 Q40 ${20 - lid * 1.7} 76 20 Q40 ${20 + lid * 1.7} 4 20`}
            />
          </clipPath>
        </defs>
        {lid > 0 && (
          <g clipPath="url(#watch-lids)">
            <circle className="iris" cx="40" cy="20" r="12" />
            <circle className="pupil" cx="40" cy="20" r="4.6" />
          </g>
        )}
        <path className="lid" d={`M4 20 Q40 ${20 - lid * 1.7} 76 20`} />
        <path
          className="lid"
          d={`M4 20 Q40 ${20 + Math.abs(lid) * 1.7} 76 20`}
        />
        {lid < 0 && (
          <path
            className="lid"
            d="M18 28 l-4 6 M31 31.5 l-2 7 M49 31.5 l2 7 M62 28 l4 6"
          />
        )}
      </svg>
      <span>{WATCH[trace]}</span>
    </div>
  );
}

function Prompt({
  children,
  progress = -1,
  burning = false,
}: {
  children: ReactNode;
  progress?: number;
  burning?: boolean;
}) {
  return (
    <div className="prompt" data-burning={burning}>
      {children}
      {progress > 0 && (
        <i className="hold" style={{ "--hold": progress } as CSSProperties} />
      )}
    </div>
  );
}

function MemoryPrompt({ ui, interact }: { ui: HUD; interact: string }) {
  if (ui.floor === 3 && ui.evidence & 8)
    return (
      <Prompt progress={ui.scan}>
        <p>
          <Key>R</Key> Segure para mostrar a gravação à Íris
        </p>
      </Prompt>
    );
  return (
    <Prompt progress={ui.scan} burning={ui.purging}>
      <p>
        <Key>{interact}</Key> {actions[ui.floor]}
      </p>
      <p className="alternative">
        <Key>X</Key>
        <span>
          Segure para sobrecarregar
          <small>
            Vale 2 memórias, mas apaga esta gravação e faz barulho.
            {recordCount(ui.burned) > 0
              ? " Mais uma derruba o núcleo."
              : ui.floor >= 5 && " Esta gravação pesa no final."}
          </small>
        </span>
      </p>
    </Prompt>
  );
}

/** Tudo o que aparece durante a partida. O que não importa agora não aparece. */
export default function Hud({
  ui,
  game,
  keys,
}: {
  ui: HUD;
  game: GameScene;
  keys: Record<Action, string>;
}) {
  // Leitura estável dos valores contínuos do painel (pressão, botões da sintonia).
  const live = useCallback(() => game.taskLive(), [game]);
  const interact = keyName(keys.KeyE);
  const level = levels[ui.floor];
  const busy = !!ui.task || !!ui.terminal;
  const memory = ui.scan >= 0 && !busy;
  const gate = ui.nearGate && !busy;
  const left = level.quota - ui.count;
  const alert = notice(ui);
  const tired = ui.energy < READY_AT;
  const watched =
    !ui.warning && (ui.trace !== "hidden" || (ui.act > 0 && !ui.torch));
  const usable =
    memory ||
    (!busy && (ui.nearTask || ui.nearKeypad)) ||
    (gate && ui.objective === "gate");
  return (
    <div className="hud" data-scramble={ui.scramble}>
      <div className="notes">
        <Tape>
          <span className="goal">{objective(ui)}</span>
          {ui.objective === "memory" && (
            <Tally
              count={ui.count}
              total={level.quota}
              label={`${ui.count} de ${level.quota} memórias`}
            />
          )}
        </Tape>
        {ui.liftCode && (
          <Tape className="lift-code">
            Código do elevador: <b>{ui.liftCode}</b>
          </Tape>
        )}
      </div>

      <div className="overhead">
        {ui.act === 2 && (
          <div className="countdown" role="timer">
            {Math.floor(ui.timer)}
            <small>,{Math.floor((ui.timer % 1) * 10)}</small>
          </div>
        )}
        {watched && <Eye trace={ui.trace} />}
        {alert && (
          <p className="notice" data-danger={!!alert.danger} role="status">
            {alert.text}
          </p>
        )}
      </div>
      {ui.performance && <div className="fps">{ui.performance}</div>}

      <i className="reticle" data-usable={usable} />
      {ui.bearing !== null && !busy && (
        <svg
          className="needle"
          viewBox="0 0 40 200"
          aria-hidden="true"
          style={{
            transform: `translate(-50%,-50%) rotate(${ui.bearing}rad)`,
          }}
        >
          <path d="M20 4 34 26 20 19 6 26Z" />
        </svg>
      )}

      {memory ? (
        <MemoryPrompt ui={ui} interact={interact} />
      ) : gate ? (
        <Prompt>
          {ui.objective === "gate" ? (
            <p>
              <Key>{interact}</Key> Entrar no elevador
            </p>
          ) : (
            <p>
              {ui.objective === "memory"
                ? `Elevador trancado. ${left === 1 ? "Falta 1 memória" : `Faltam ${left} memórias`}.`
                : "Elevador trancado. Falta religar o painel."}
            </p>
          )}
        </Prompt>
      ) : ui.nearKeypad && !busy ? (
        <Prompt>
          <p>
            <Key>{interact}</Key> Digitar o código
          </p>
        </Prompt>
      ) : (
        ui.nearTask &&
        !busy && (
          <Prompt>
            <p>
              <Key>{interact}</Key> Abrir o painel
            </p>
          </Prompt>
        )
      )}

      {ui.task === "board" && ui.panel && (
        <TaskPanel
          view={ui.panel}
          code={ui.liftCode}
          denied={ui.denied}
          relay={ui.taskGoal === RELAY_GOAL}
          onInput={(i, side) => game.taskInput(i, side)}
          onHold={(on) => game.taskHold("pump", on)}
          live={live}
        />
      )}
      {ui.task === "tune" && ui.tune && (
        <MemoryTuner
          view={ui.tune}
          denied={ui.denied}
          onHold={(control, on) => game.taskHold(control, on)}
          onNudge={(control, steps) => game.taskNudge(control, steps)}
          live={live}
        />
      )}
      {ui.terminal && (
        <Keypad
          kind={ui.terminal}
          pin={ui.pin}
          denied={ui.denied}
          press={(code) => game.terminalPress(code)}
        />
      )}

      <div className="underfoot">
        {ui.msg && (
          <p className={`subtitle speaker-${speakers[ui.speaker] ?? "pulse"}`}>
            <b>{speakerName(ui.speaker)}</b>
            <LiveLine key={ui.msg} dialogue={game.dialogue} text={ui.msg} />
          </p>
        )}
        <div
          className="breath"
          data-rested={ui.energy >= 99}
          data-tired={tired}
          role="meter"
          aria-label="Fôlego"
          aria-valuenow={Math.ceil(ui.energy)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ transform: `scaleX(${ui.energy / 100})` }} />
        </div>
      </div>

      <div className="corner">
        {ui.muted && (
          <span>
            <VolumeX size={16} aria-hidden="true" /> Som desligado
          </span>
        )}
        {!ui.torch && !busy && (
          <span>
            {ui.quiet ? (
              "Andando em silêncio"
            ) : (
              <>
                <Key>{keyName(keys.KeyC)}</Key> Andar em silêncio
              </>
            )}
          </span>
        )}
        {!ui.locked && !busy && <span>Clique para olhar em volta</span>}
      </div>
      {ui.flash > 0 && (
        <div className="flash" style={{ opacity: ui.flash * 0.28 }} />
      )}
    </div>
  );
}
