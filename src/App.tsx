import { keyName } from "./game/settings";
import { useSettings } from "./Settings";
import Elevator from "./Elevator";
import Hud from "./Hud";
import Intro from "./Intro";
import Recall from "./Recall";
import Rehearsal from "./Rehearsal";
import MainMenu, { Logo } from "./MainMenu";
import StopScreen from "./StopScreen";
import Final from "./Final";
import { firstSession, readSession, saveSession } from "./game/story";
import { sectors } from "./game/maze";
import { readArchive } from "./game/memories";
import { useRef, useState, useEffect } from "react";
import { initial, type HUD } from "./game/hud";
import type { GameScene } from "./game/GameScene";
import { Breach } from "./Breach";

export default function App() {
  const [config, setConfig] = useState<"general" | "video" | null>(null),
    prefs = useSettings(),
    pauseKey = keyName(prefs.keys.Escape);
  const fieldMap = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<GameScene | null>(null);
  const [ui, set] = useState(initial),
    [n, setN] = useState(readSession),
    [ready, setReady] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let scene: GameScene | null = null;
    let previous = initial.status;
    let current = readSession();
    function updateSession(reset = false) {
      current = reset ? firstSession : current + 1;
      saveSession(current);
      setN(current);
      return current;
    }
    function sync(next: HUD) {
      if (next.status === "dead" && previous !== "dead") {
        updateSession();
      }
      previous = next.status;
      set(next);
    }
    void (async () => {
      try {
        const [{ GameScene }, { prepareSurfaces }] = await Promise.all([
          import("./game/GameScene"),
          import("./game/textures"),
        ]);
        await prepareSurfaces();
        if (cancelled) return;
        scene = new GameScene(
          canvas.current!,
          fieldMap.current!,
          sync,
          updateSession,
          () => setConfig("video"),
        );
        game.current = scene;
        setReady(true);
      } catch (e) {
        console.error(e);
        if (!cancelled) fail(true);
      }
    })();
    return () => {
      cancelled = true;
      scene?.dispose();
      game.current = null;
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.captions = prefs.captions;
    root.dataset.calm = String(prefs.calm);
  }, [prefs.captions, prefs.calm]);
  const { status, act } = ui;
  const active = game.current;
  const menu = status === "menu",
    playing = status === "play";
  return (
    <main
      className={
        "screen floor" +
        ui.floor +
        " " +
        (menu ? "" : act === 2 ? "escape" : act ? "hunt" : "")
      }
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {playing && !ui.scene && ui.boarding > 0 && (
        <div
          className="lift-fade"
          style={{ opacity: ui.boarding }}
          aria-hidden="true"
        />
      )}

      <aside className="field-map paper" hidden aria-label="Mapa do andar">
        <h2>
          Andar {ui.floor + 1}, {sectors[ui.floor]}
        </h2>
        <canvas
          ref={fieldMap}
          width={640}
          height={640}
          aria-label="Corredores por onde você passou e onde você está"
        />
      </aside>
      {ready && <Rehearsal />}
      {!ready && !error ? (
        <section className="boot-screen" aria-busy="true">
          <Logo />
          <p role="status">Carregando…</p>
        </section>
      ) : error ? (
        <section className="boot-screen">
          <Logo />
          <p role="alert">
            O jogo não conseguiu usar a placa de vídeo. Ligue a aceleração
            gráfica nas configurações do navegador e abra de novo.
          </p>
        </section>
      ) : ui.controlGate ? (
        <section className="control-gate" aria-labelledby="control-gate-title">
          <div>
            <h1 id="control-gate-title">
              {ui.controlGate === "waiting"
                ? "Permita o uso do teclado"
                : "A tecla Ctrl não foi liberada"}
            </h1>
            <p role="status">
              {ui.controlGate === "waiting"
                ? "O navegador está pedindo sua permissão. O jogo começa assim que você aceitar."
                : "Sem essa permissão, apertar Ctrl+W fecha a aba no meio do jogo. Tente de novo em tela cheia, ou jogue com outra tecla no lugar do Ctrl. Dá para escolher qual nos Ajustes."}
            </p>
            <div className="choices">
              {ui.controlGate === "blocked" && (
                <>
                  <button
                    autoFocus
                    onClick={() => game.current?.retryControls()}
                  >
                    Tentar de novo
                  </button>
                  <button onClick={() => game.current?.safeControls()}>
                    Jogar sem o Ctrl
                  </button>
                </>
              )}
              <button onClick={() => game.current?.menu()}>
                Voltar ao menu
              </button>
            </div>
          </div>
        </section>
      ) : menu ? (
        <MainMenu
          ui={ui}
          archive={readArchive()}
          resume={() => game.current?.startGame()}
          restart={() => game.current?.newCampaign()}
        />
      ) : status === "win" && active ? (
        <Final
          id={ui.ending!}
          log={active.campaign}
          menu={() => game.current?.menu()}
          restart={() => game.current?.startGame()}
        />
      ) : status === "capture" ? (
        <Breach floor={ui.floor} lead={ui.captureLead} />
      ) : playing && ui.opening && active ? (
        <Intro dialogue={active.dialogue} clock={active.intro} />
      ) : playing && ui.recall && active ? (
        <Recall dialogue={active.dialogue} clock={active.recall} />
      ) : playing && ui.scene && active ? (
        <Elevator dialogue={active.dialogue} ui={ui} />
      ) : playing && active ? (
        <Hud ui={ui} game={active} keys={prefs.keys} />
      ) : (
        <StopScreen
          ui={ui}
          session={n}
          game={active}
          config={config}
          setConfig={setConfig}
          pauseKey={pauseKey}
        />
      )}
    </main>
  );
}
