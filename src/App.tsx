import Settings, { useSettings } from "./Settings";
import { keyName } from "./game/settings";
import MemoryTuner from "./MemoryTuner";
import { RELAY_GOAL } from "./game/taskRun";
import { menuArrows } from "./menuKeyboard";
import type { Dialogue } from "./game/dialogue";
import Intro from "./Intro";
import Recall from "./Recall";
import TaskPanel from "./TaskPanel";
import MainMenu from "./MainMenu";
import Final from "./Final";
import {
  count as recordCount,
  actions,
  firstSession,
  readSession,
  saveSession,
} from "./game/story";
import { chapters, sectors } from "./game/maze";
import { readArchive } from "./game/memories";
import {
  useSyncExternalStore,
  useCallback,
  useRef,
  useState,
  useEffect,
  type CSSProperties,
} from "react";
import {
  AudioLines,
  Focus,
  Files,
  Zap,
  Activity,
  MapPin,
  LogOut,
  RotateCcw,
  Play,
  Settings2,
  Flashlight,
  FlashlightOff,
  Volume2,
  VolumeX,
  ScanLine,
} from "lucide-react";
import { initial, type HUD } from "./game/hud";
import { prepareScareArt, scareFaceSrc } from "./game/horrorArt";
import { READY_AT } from "./game/stamina";
import type { GameScene } from "./game/GameScene";
import { levels } from "./game/maze";
import { CAPTURE, captureImpact, capturePulse } from "./game/capture";
const speakers: Record<string, string> = {
  ÍRIS: "iris",
  "THE ECHO": "echo",
  PULSE: "pulse",
  MAYA: "maya",
  CAEL: "cael",
  ARCONTE: "cael",
  KAI: "kai",
  "SINAL 041": "signal",
  ARQUIVO: "archive",
  "KAI · ARQUIVO": "archive",
};
function irisSync(ui: HUD) {
  const score = ui.bond;
  return score >= 3 ? "ESTÁVEL" : score < 0 ? "CRÍTICA" : "INSTÁVEL";
}
function LiveLine({ text, dialogue }: { text: string; dialogue: Dialogue }) {
  const n = useSyncExternalStore(dialogue.subscribe, dialogue.snapshot);
  const edge = Math.max(0, n - 2);
  return (
    <span className="live-line" aria-label={text} data-typing={n < text.length}>
      <span aria-hidden="true">
        {text.slice(0, edge)}
        <span className="edge" key={n}>
          {text.slice(edge, n)}
        </span>
        <span className="pending">{text.slice(n)}</span>
      </span>
    </span>
  );
}
function Elevator({ ui, dialogue }: { ui: HUD; dialogue: Dialogue }) {
  const sync = irisSync(ui);
  const next = levels[ui.floor + 1];
  const bit = 1 << ui.floor;
  const impact =
    ui.burned & bit
      ? "SETOR EM SOBRECARGA"
      : ui.evidence & bit
        ? ui.floor === 3 && ui.shared
          ? "FITA COMPARTILHADA COM ÍRIS"
          : "REGISTRO PRESERVADO"
        : "REGISTRO NÃO RECUPERADO";
  const speaker = speakers[ui.speaker] ?? "pulse";
  const silent = ui.msg.includes("SILÊNCIO");
  return (
    <section className={`cinema speaker-${speaker}`} data-sync={sync}>
      <header>
        <span>
          0{ui.floor + 1}　/　{chapters[ui.floor]}　·　{sectors[ui.floor]}
        </span>
        <span className="sync">SINC. ÍRIS　{sync}</span>
      </header>
      <div className="transfer">
        <div>
          <b>
            SETOR 0{ui.floor + 1} → {next ? "0" + (ui.floor + 2) : "EPÍLOGO"}
          </b>
          <span>
            {next
              ? "K-0" + (ui.floor + 2) + "　/　" + next.name
              : "PULSE　/　SINCRONIA FINAL"}
          </span>
        </div>
        <progress
          aria-label="Progresso da transmissão"
          value={ui.transfer}
          max={1}
        />
      </div>
      {(speaker === "pulse" || speaker === "echo") && !silent && (
        <i key={"fx-" + ui.msg} className="interference" aria-hidden="true" />
      )}
      {!next && ui.ending && ui.transfer > 0.61 && (
        <div className="uplinks" data-end={ui.ending} aria-hidden="true">
          {levels.map((_, i) => (
            <span
              key={i}
              data-live={!!(ui.evidence & (1 << i))}
              data-burn={!!(ui.burned & (1 << i))}
            >
              0{i + 1}
            </span>
          ))}
        </div>
      )}
      <div className="transmission" key={ui.msg}>
        <small>{ui.speaker}</small>
        <p>
          <LiveLine dialogue={dialogue} text={ui.msg} />
        </p>
      </div>
      <footer>
        <span className="impact" data-burned={!!(ui.burned & bit)}>
          {impact}
        </span>
        <span>[ESPAÇO / CLIQUE] COMPLETAR · AVANÇAR</span>
      </footer>
    </section>
  );
}
export default function App() {
  const [config, setConfig] = useState<"general" | "video" | null>(null),
    prefs = useSettings(),
    interact = keyName(prefs.keys.KeyE),
    pauseKey = keyName(prefs.keys.Escape);
  const fieldMap = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    game = useRef<GameScene | null>(null);
  // Leitura estável dos valores contínuos do painel (pressão, botões da sintonia).
  const taskLive = useCallback(() => game.current?.taskLive() ?? null, []);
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
        // Os rostos dos sustos são preparados em tempo ocioso, com o menu já aberto.
        prepareScareArt();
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
  const { status, act, count, energy, timer, msg, muted } = ui;
  const stopPrimary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if ((status === "pause" || status === "dead") && !config)
      stopPrimary.current?.focus({ preventScroll: true });
  }, [status, config]);
  const active = game.current;
  const level = levels[ui.floor];
  const menu = status === "menu",
    playing = status === "play";
  const dead = status === "dead";
  const floorLabel = String(ui.floor + 1).padStart(2, "0");
  const breachStyle = {
    color: "#" + level.tint.toString(16).padStart(6, "0"),
    "--impact": `${ui.captureLead + captureImpact(ui.floor)}s`,
    "--cut": `${ui.captureLead + CAPTURE.cut}s`,
    "--reveal": `${ui.captureLead + CAPTURE.start}s`,
    "--flash": capturePulse(ui.floor).flash,
  } as CSSProperties;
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

      <aside className="field-map" hidden aria-label="Croqui do setor">
        <div className="field-map-heading">
          <strong>Croqui do setor</strong>
          <span>Andar {String(ui.floor + 1).padStart(2, "0")}</span>
        </div>
        <canvas
          ref={fieldMap}
          width={432}
          height={432}
          aria-label="Corredores percorridos e posição atual"
        />
        <div className="field-map-heading">
          <span>{recordCount(ui.evidence)} / 7 registros</span>
          <span>Solte Tab para fechar</span>
        </div>
      </aside>
      {!ready && !error ? (
        <section className="boot-screen" aria-busy="true">
          <span className="boot-brand">
            NEON<span>//</span>PULSE
          </span>
          <p role="status">Inicializando o núcleo…</p>
        </section>
      ) : error ? (
        <section>
          WebGL 2 indisponível. Ative a aceleração gráfica do navegador para
          abrir o labirinto.
        </section>
      ) : ui.controlGate ? (
        <section className="control-gate" aria-labelledby="control-gate-title">
          <div>
            <p className="control-gate-label">NEON // PULSE · CONTROLES</p>
            <h1 id="control-gate-title">
              {ui.controlGate === "waiting"
                ? "Preparando o teclado"
                : "Ctrl precisa de captura"}
            </h1>
            <p role="status">
              {ui.controlGate === "waiting"
                ? "Autorize a captura do teclado na solicitação do navegador. A partida aguarda aqui."
                : "O navegador não liberou a captura do teclado. Sem ela, Ctrl+W fecha a guia. Você pode tentar novamente em tela cheia ou usar uma tecla alternativa livre, indicada nos Ajustes."}
            </p>
            {ui.controlGate === "blocked" && (
              <div className="stop-actions">
                <button
                  autoFocus
                  className="ui-button primary"
                  onClick={() => game.current?.retryControls()}
                >
                  Ativar captura e jogar
                </button>
                <button
                  className="ui-button"
                  onClick={() => game.current?.safeControls()}
                >
                  Usar controle sem Ctrl
                </button>
              </div>
            )}
            <button className="ui-button" onClick={() => game.current?.menu()}>
              Voltar ao menu
            </button>
          </div>
        </section>
      ) : menu ? (
        <MainMenu
          ui={ui}
          session={n}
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
        <div
          aria-hidden="true"
          className="breach"
          data-floor={ui.floor}
          style={breachStyle}
        >
          <i className="breach-rgb" />
          <i className="breach-tear" />
          <i className="breach-flash" />
          <i className="breach-snap" />
          <i className="breach-cut" />
          <i className="breach-blackout" />
        </div>
      ) : playing && ui.opening && active ? (
        <Intro dialogue={active.dialogue} clock={active.intro} />
      ) : playing && ui.recall && active ? (
        <Recall dialogue={active.dialogue} clock={active.recall} />
      ) : playing && ui.scene && active ? (
        <Elevator dialogue={active.dialogue} ui={ui} />
      ) : playing ? (
        <>
          <div
            className="hud pointer-events-none absolute inset-0"
            data-scramble={ui.scramble}
          >
            <div className="absolute stats">
              <small>
                0{ui.floor + 1} / {level.name}
                {ui.reinforced ? " ×2" : ""}
              </small>

              <div className="memory-count">
                <ScanLine size={26} strokeWidth={2.2} />
                <strong>
                  {String(count).padStart(2, "0")}{" "}
                  <span className="opacity-55">/ {level.quota}</span>
                </strong>
              </div>
              <div className="goal">
                {ui.stunned
                  ? ui.reinforced
                    ? "FIREWALLS SUSPENSOS"
                    : "FIREWALL SUSPENSO"
                  : ui.drained
                    ? "SONDA • −24 ENERGIA"
                    : ui.nearGate
                      ? ui.objective === "gate"
                        ? "ENTRE NO ELEVADOR"
                        : "ELEVADOR TRANCADO"
                      : ui.objective === "gate"
                        ? "ELEVADOR CENTRAL"
                        : ui.objective === "key"
                          ? ui.taskGoal || "RELIGUE O PAINEL"
                          : "MEMÓRIAS"}
              </div>
              {ui.liftCode && (
                <div className="lift-code">
                  CÓDIGO ▸ {ui.liftCode.split("").join(" ")}
                </div>
              )}
            </div>
            <div className="telemetry absolute right-[4%] top-[5%] text-right">
              <small>
                {chapters[ui.floor]}　/　SESSÃO {String(n).padStart(2, "0")}
              </small>
              <div className="tint mt-2 flex justify-end gap-4">
                {ui.torch ? (
                  <Flashlight size={19} />
                ) : (
                  <span className="stealth" data-trace={ui.trace}>
                    <FlashlightOff size={19} />
                    {ui.trace === "detected"
                      ? "DETECTADA"
                      : ui.trace === "search"
                        ? "EM BUSCA"
                        : "FURTIVO"}
                  </span>
                )}
                {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
              </div>
              {ui.performance && <div className="fps">{ui.performance}</div>}
            </div>
            {act === 2 && <div className="clock">FUGA　{timer.toFixed(2)}</div>}
            {ui.warning && (
              <div className="alarm">
                {ui.reinforced ? "SEGUNDO FIREWALL ATIVO" : "FIREWALL ATIVO"}
                {ui.torch && " · APAGUE A LANTERNA"}
              </div>
            )}
            <div className="intel">
              {ui.quiet
                ? "PASSO FURTIVO　"
                : !ui.torch
                  ? "[" + keyName(prefs.keys.KeyC) + "] PASSO FURTIVO　"
                  : ""}
              {ui.hack > 0 && "FIREWALL LIMITADO " + ui.hack + "s　"}
              {ui.marked ? "RASTREADA" : ui.pulse ? "PULSO • NÃO SE MOVA" : ""}
            </div>
            {ui.nearGate && ui.objective === "gate" && (
              <div className="rip">[{interact}] ENTRAR NO ELEVADOR</div>
            )}
            {ui.nearKeypad && !ui.terminal && (
              <div className="rip">[{interact}] DIGITAR CÓDIGO</div>
            )}
            {ui.nearTask && !ui.task && (
              <div className="rip">[{interact}] ABRIR PAINEL</div>
            )}
            {ui.task === "board" && ui.panel && (
              <TaskPanel
                view={ui.panel}
                code={ui.liftCode}
                denied={ui.denied}
                floor={ui.floor}
                relay={ui.taskGoal === RELAY_GOAL}
                onInput={(i, side) => game.current?.taskInput(i, side)}
                onHold={(on) => game.current?.taskHold("pump", on)}
                live={taskLive}
              />
            )}
            {ui.task === "tune" && ui.tune && (
              <MemoryTuner
                view={ui.tune}
                denied={ui.denied}
                floor={ui.floor}
                action={actions[ui.floor]}
                onHold={(control, on) => game.current?.taskHold(control, on)}
                onNudge={(control, steps) =>
                  game.current?.taskNudge(control, steps)
                }
                live={taskLive}
              />
            )}
            {ui.terminal && (
              <div className="keypad" data-kind={ui.terminal}>
                <article
                  role="dialog"
                  aria-modal={false}
                  data-denied={ui.denied}
                  aria-label="Painel do elevador"
                >
                  <small>AETHER　/　ELEVADOR CENTRAL</small>
                  <>
                    <h2>CÓDIGO DO ELEVADOR</h2>
                    <b
                      className="pin-display"
                      aria-label={`PIN ${ui.pin.length} de 4`}
                    >
                      {ui.pin.padEnd(4, "_").split("").join(" ")}
                    </b>
                    <p role="status">
                      {ui.denied
                        ? "CÓDIGO ERRADO • O ZUMBIDO ATRAI O FIREWALL"
                        : "Digite o código do painel de manutenção."}
                    </p>
                    <div
                      className="keypad-keys"
                      role="group"
                      aria-label="Teclado numérico"
                    >
                      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(
                        (d) => (
                          <button
                            key={d}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              game.current?.terminalPress("Digit" + d)
                            }
                          >
                            {d}
                          </button>
                        ),
                      )}
                      <button
                        type="button"
                        aria-label="Apagar"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => game.current?.terminalPress("Backspace")}
                      >
                        ⌫
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => game.current?.terminalPress("Digit0")}
                      >
                        0
                      </button>
                      <button
                        type="button"
                        className="confirm"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => game.current?.terminalPress("Enter")}
                      >
                        OK
                      </button>
                    </div>
                    <small>
                      0–9 DIGITAR　 /　 ⌫ APAGAR　 /　 ENTER VALIDAR　 /　 TAB
                      NAVEGAR
                    </small>
                  </>
                  <p>[Esc] Voltar</p>
                </article>
              </div>
            )}
            {ui.scan >= 0 && !ui.terminal && !ui.task && (
              <div className="rip">
                {ui.floor === 3 && ui.evidence & 8 ? (
                  "[SEGURAR R] COMPARTILHAR COM ÍRIS"
                ) : (
                  <>
                    <b>
                      [{interact}] {actions[ui.floor].toUpperCase()}
                      {ui.floor >= 5 && <span> • CANAL CRÍTICO</span>}
                    </b>
                    <br />
                    [SEGURAR X] SOBRECARGA • +2 SINAIS • RUÍDO •{" "}
                    {ui.burned ? "RISCO DE COLAPSO" : "APAGA O REGISTRO"}
                  </>
                )}
                <div
                  style={{
                    background: ui.purging ? "#ff3355" : "#00f0ff",
                    width: ui.scan * 100 + "%",
                  }}
                />
              </div>
            )}
            <i className="reticle" />
            {ui.bearing !== null && (
              <div
                className="needle"
                style={{
                  transform:
                    "translate(-50%,-50%) rotate(" + ui.bearing + "rad)",
                }}
              >
                ▲
              </div>
            )}

            {msg && active && (
              <div
                className={`msg speaker-${speakers[ui.speaker] ?? "pulse"}`}
                data-sync={ui.speaker === "ÍRIS" ? irisSync(ui) : undefined}
              >
                <AudioLines size={21} />
                <b>{ui.speaker}</b>
                <LiveLine key={msg} dialogue={active.dialogue} text={msg} />
              </div>
            )}
            <div
              className="stamina absolute bottom-[5%] left-[4%]"
              data-rested={energy >= 99 && act === 0}
            >
              <small className="energy">
                FÔLEGO <b>{Math.ceil(energy)}%</b>
              </small>
              <div className={"bar" + (energy < READY_AT ? " exhausted" : "")}>
                <div style={{ transform: `scaleX(${energy / 100})` }} />
              </div>
            </div>
            {!ui.locked && !ui.task && !ui.terminal && (
              <small className="aim-hint absolute bottom-[5%] right-[4%]">
                Clique para mirar
              </small>
            )}
            {ui.flash > 0 && (
              <div className="flash" style={{ opacity: ui.flash * 0.28 }} />
            )}
          </div>
          {ui.scare &&
            (() => {
              const face = scareFaceSrc(ui.scare.kind);
              const mask = {
                WebkitMaskImage: `url(${face})`,
                maskImage: `url(${face})`,
              };
              return (
                <div
                  key={ui.scare.id}
                  className="scare"
                  aria-hidden="true"
                  data-kind={ui.scare.kind}
                  style={
                    {
                      "--sd": ui.scare.duration + "s",
                      "--sx": ui.scare.x + "vw",
                      "--sy": ui.scare.y + "vh",
                      "--ss": ui.scare.size,
                      "--sr": ui.scare.rotate + "deg",
                      "--sf": ui.scare.flip ? -1 : 1,
                    } as CSSProperties
                  }
                >
                  <i className="scare-glow" />
                  <i
                    className="scare-echo echo-red"
                    style={mask}
                    aria-hidden="true"
                  />
                  <i
                    className="scare-echo echo-cyan"
                    style={mask}
                    aria-hidden="true"
                  />
                  <img
                    className="scare-face"
                    src={face}
                    alt=""
                    draggable={false}
                  />
                  <i className="scare-tear" />
                  <i className="scare-static" />
                  <i className="scare-scan" />
                </div>
              );
            })()}
        </>
      ) : (
        <section
          className={status + " stop-screen"}
          aria-labelledby="stop-title"
          onKeyDown={menuArrows}
        >
          <header className="stop-header">
            <span className="stop-identity">
              <Focus size={20} aria-hidden="true" /> AETHER <em>/</em> K-09
            </span>
            <span className="stop-session">
              {dead ? "PRÓXIMA SESSÃO" : "SESSÃO"}
              <b>{String(n).padStart(2, "0")}</b>
            </span>
          </header>
          <div className="stop-layout">
            <div className="stop-command">
              <div className="stop-heading">
                {dead && (
                  <p className="stop-reason">
                    <Activity size={16} aria-hidden="true" /> {ui.reason}
                  </p>
                )}
                <h1 id="stop-title">
                  {dead ? (
                    <>
                      Sessão <br />
                      encerrada
                    </>
                  ) : (
                    "Pausa"
                  )}
                </h1>
              </div>
              <div className="stop-actions">
                <button
                  ref={stopPrimary}
                  className="ui-button primary"
                  onClick={() => game.current?.startGame()}
                >
                  {dead ? (
                    <RotateCcw aria-hidden="true" />
                  ) : (
                    <Play aria-hidden="true" />
                  )}
                  {dead ? "Repetir andar" : "Retomar"}
                  <kbd>{dead ? "R" : pauseKey}</kbd>
                </button>
                {!dead && (
                  <button
                    className="ui-button"
                    onClick={() => setConfig("general")}
                  >
                    <Settings2 aria-hidden="true" /> Ajustes
                  </button>
                )}
                <button
                  className="ui-button"
                  onClick={() => game.current?.menu()}
                >
                  <LogOut aria-hidden="true" /> Menu principal
                </button>
              </div>
            </div>
            <div className="stop-sector">
              <div className="stop-sector-id">
                <span>
                  ANDAR <b>{floorLabel}</b> /{" "}
                  {String(levels.length).padStart(2, "0")}
                </span>
                <MapPin size={19} aria-hidden="true" />
              </div>
              <h2>{sectors[ui.floor]}</h2>
              <p>{level.name}</p>
              <div className="stop-progress" aria-hidden="true">
                {levels.map((l, i) => (
                  <i
                    key={l.name}
                    data-state={
                      i === ui.floor
                        ? "current"
                        : i < ui.floor
                          ? "visited"
                          : undefined
                    }
                  />
                ))}
              </div>
              <dl className="stop-data">
                <div>
                  <dt>
                    <ScanLine aria-hidden="true" /> Memórias
                  </dt>
                  <dd>
                    {String(count).padStart(2, "0")}{" "}
                    <span>/ {level.quota}</span>
                  </dd>
                </div>
                <div>
                  <dt>
                    <Files aria-hidden="true" /> Registros
                  </dt>
                  <dd>{String(recordCount(ui.evidence)).padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt>
                    <Zap aria-hidden="true" /> Sobrecargas
                  </dt>
                  <dd>{String(recordCount(ui.burned)).padStart(2, "0")}</dd>
                </div>
              </dl>
            </div>
          </div>
          {config && !dead && (
            <Settings initial={config} close={() => setConfig(null)} />
          )}
        </section>
      )}
    </main>
  );
}
