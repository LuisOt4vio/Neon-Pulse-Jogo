import { useEffect, useRef } from "react";
import Settings from "./Settings";
import { Key, Tally } from "./Marks";
import { menuArrows } from "./menuKeyboard";
import type { GameScene } from "./game/GameScene";
import type { HUD } from "./game/hud";
import { levels, sectors } from "./game/maze";
import { count as recordCount } from "./game/story";

/** "Warden / encontrou o seu medo" vira uma frase. */
function cause(reason: string) {
  const [name, act] = reason.split(" / ");
  if (!act) return "O tempo acabou antes de você chegar ao elevador.";
  return act.startsWith("“") ? `O ${name} disse: ${act}` : `O ${name} ${act}.`;
}

/** Pausa e morte. */
export default function StopScreen({
  ui,
  session,
  game,
  config,
  setConfig,
  pauseKey,
}: {
  ui: HUD;
  session: number;
  game: GameScene | null;
  config: "general" | "video" | null;
  setConfig: (page: "general" | "video" | null) => void;
  pauseKey: string;
}) {
  const primary = useRef<HTMLButtonElement>(null);
  const dead = ui.status === "dead";
  const level = levels[ui.floor];
  useEffect(() => {
    if (!config) primary.current?.focus({ preventScroll: true });
  }, [ui.status, config]);
  const place = `Andar ${ui.floor + 1}, ${sectors[ui.floor]}`;
  const ended = Math.max(1, session - 1);
  return (
    <section
      className={"stop-screen " + ui.status}
      aria-labelledby="stop-title"
      onKeyDown={menuArrows}
    >
      <div className="stop-main">
        <h1 id="stop-title">{dead ? `Sessão ${ended} encerrada` : "Pausa"}</h1>
        {dead && <p className="stop-reason">{cause(ui.reason)}</p>}
        <div className="choices">
          <button ref={primary} onClick={() => game?.startGame()}>
            {dead ? "Tentar de novo" : "Continuar"}
            <Key>{dead ? "R" : pauseKey}</Key>
          </button>
          {!dead && (
            <button onClick={() => setConfig("general")}>Ajustes</button>
          )}
          <button onClick={() => game?.menu()}>Voltar ao menu</button>
        </div>
      </div>
      {dead ? (
        <div className="cell-wall">
          <Tally
            count={Math.min(ended, 75)}
            label={`${ended} sessões encerradas`}
          />
          <p>
            A Sessão {session} acorda no andar {ui.floor + 1}.
          </p>
        </div>
      ) : (
        <div className="paper chart">
          <h2>{place}</h2>
          <p>Quem está aqui: {level.name}</p>
          <div>
            <p>
              Memórias, {ui.count} de {level.quota}
            </p>
            <Tally
              count={ui.count}
              total={level.quota}
              label={`${ui.count} de ${level.quota} memórias`}
            />
          </div>
          <p>Gravações salvas: {recordCount(ui.evidence)} de 7</p>
          <p>Gravações queimadas: {recordCount(ui.burned)}</p>
        </div>
      )}
      {config && !dead && (
        <Settings initial={config} close={() => setConfig(null)} />
      )}
    </section>
  );
}
