import { Key, LiveLine, speakerName, speakers } from "./Marks";
import type { Dialogue } from "./game/dialogue";
import type { HUD } from "./game/hud";
import { levels } from "./game/maze";

/** Conversa na cabine: a cena é 3D, no canvas; aqui só legenda e andar. */
export default function Elevator({
  ui,
  dialogue,
}: {
  ui: HUD;
  dialogue: Dialogue;
}) {
  const last = ui.floor === levels.length - 1;
  const bit = 1 << ui.floor;
  const record =
    ui.burned & bit
      ? "A gravação deste andar foi queimada."
      : ui.evidence & bit
        ? ui.floor === 3 && ui.shared
          ? "Você mostrou a gravação deste andar à Íris."
          : "Você salvou a gravação deste andar."
        : "A gravação deste andar ficou para trás.";
  const bond =
    ui.bond >= 3
      ? "Íris confia em você."
      : ui.bond < 0
        ? "Íris não confia mais em você."
        : "Íris ainda não sabe se confia em você.";
  const speaker = speakers[ui.speaker] ?? "pulse";
  const signals = last && !!ui.ending && ui.transfer > 0.61;
  return (
    <section className={`cinema speaker-${speaker}`}>
      {/* A cabine já mostra o andar; no fim, os sete sinais respondem. */}
      {signals && (
        <ol
          className="lift-dial"
          data-end={ui.ending}
          aria-label="Gravações dos sete andares"
        >
          {levels.map((l, i) => (
            <li
              key={l.name}
              data-live={!!(ui.evidence & (1 << i))}
              data-burn={!!(ui.burned & (1 << i))}
            >
              {i + 1}
            </li>
          ))}
        </ol>
      )}
      <p className="cinema-line" key={ui.msg}>
        <b>{speakerName(ui.speaker)}</b>
        <LiveLine dialogue={dialogue} text={ui.msg} />
      </p>
      <footer>
        <span>
          {record} {bond}
        </span>
        <span>
          <Key>Espaço</Key> Continuar
        </span>
      </footer>
    </section>
  );
}
