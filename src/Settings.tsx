import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Key } from "./Marks";
import { calmed } from "./calm";
import {
  actions,
  captionSizes,
  channelIds,
  controlDefaults,
  frameLimits,
  keyName,
  labels,
  prefs,
  presets,
  qualityNames,
  resolutions,
  save,
  smoothings,
  soundChannels,
  soundDefaults,
  subscribe,
  validKey,
  videoDefaults,
  type Action,
  type Preferences,
  type SoundChannel,
} from "./game/settings";
import { SoundCheck } from "./game/soundCheck";
import { rowArrows } from "./menuKeyboard";

export function useSettings() {
  return useSyncExternalStore(subscribe, prefs);
}

const tabs = [
  ["general", "Controles"],
  ["audio", "Áudio"],
  ["video", "Vídeo"],
] as const;
type Tab = (typeof tabs)[number][0];

/** Tudo que ↑ e ↓ percorrem, de cima para baixo. */
const rows =
  "header, .settings-pages, .binding-row, .video-row, .setting-toggle, .setting-slider, footer";

function Slider({
  label,
  min,
  max,
  step,
  value,
  change,
  settle,
  show = String,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  change: (value: number) => void;
  /** Soltou o controle: hora de tocar uma amostra. */
  settle?: () => void;
  show?: (value: number) => string;
}) {
  return (
    <label className="setting-slider">
      <span>{label}</span>
      <output>{show(value)}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={show(value)}
        style={
          {
            "--filled": ((value - min) / (max - min)) * 100 + "%",
          } as CSSProperties
        }
        onChange={(e) => change(Number(e.target.value))}
        onPointerUp={settle}
        onKeyUp={(e) => {
          if (/^(Arrow(Left|Right)|Page|Home|End)/.test(e.key)) settle?.();
        }}
      />
    </label>
  );
}
const percent = (value: number) => value + "%";

function Toggle({
  label,
  checked,
  change,
  note,
}: {
  label: string;
  checked: boolean;
  change: () => void;
  note?: string;
}) {
  return (
    <label className="setting-toggle">
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        onChange={change}
      />
    </label>
  );
}

function Choice<V extends string | number>({
  label,
  note,
  options,
  value,
  change,
}: {
  label: string;
  note?: ReactNode;
  options: readonly (readonly [V, string])[];
  value: V | undefined;
  change: (value: V) => void;
}) {
  return (
    <div className="video-row">
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      <div className="quality-options" role="group" aria-label={label}>
        {options.map(([id, name]) => (
          <button
            key={id}
            aria-pressed={value === id}
            onClick={() => change(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
const pairs = <K extends string>(names: Record<K, string>) =>
  Object.entries(names) as [K, string][];

/** Quantas vezes por segundo este monitor atualiza. */
function useRefreshRate() {
  const [rate, setRate] = useState(0);
  useEffect(() => {
    const gaps: number[] = [];
    let last = 0;
    let frame = requestAnimationFrame(function count(now) {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < 40) frame = requestAnimationFrame(count);
      else {
        const hz = 1000 / gaps.sort((a, b) => a - b)[20];
        const known = [60, 75, 90, 100, 120, 144, 165, 180, 240, 360];
        setRate(
          known.find((n) => Math.abs(n - hz) < n * 0.03) ?? Math.round(hz),
        );
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return rate;
}

const onFullscreen = (notify: () => void) => {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
};
const isFullscreen = () => !!document.fullscreenElement;

function paceNote(p: Preferences, hz: number) {
  if (!hz) return "";
  if (!p.vsync)
    return p.frameLimit
      ? ""
      : "Sem limite, a placa trabalha o tempo todo no máximo.";
  if (!p.frameLimit || p.frameLimit >= hz) return `Seu monitor vai até ${hz}.`;
  return hz % p.frameLimit
    ? `Num monitor de ${hz} Hz, ${hz} ou Livre fica mais liso que ${p.frameLimit}.`
    : `Seu monitor é de ${hz} Hz: ${p.frameLimit} encaixa certinho.`;
}

function VideoPage({ p, reopen }: { p: Preferences; reopen: () => void }) {
  const hz = useRefreshRate();
  const full = useSyncExternalStore(onFullscreen, isFullscreen);
  const [size, measure] = useState(() => [innerWidth, innerHeight]);
  useEffect(() => {
    const update = () => measure([innerWidth, innerHeight]);
    addEventListener("resize", update);
    return () => removeEventListener("resize", update);
  }, []);
  const limit = resolutions[p.resolution],
    scale = Math.min(
      devicePixelRatio,
      limit.width / size[0],
      limit.height / size[1],
    );
  const preset = Object.entries(presets).find(([, { set }]) =>
    Object.entries(set).every(([k, v]) => p[k as keyof Preferences] === v),
  )?.[0] as keyof typeof presets | undefined;
  return (
    <>
      <section className="settings-group">
        <h2>Tela</h2>
        <Toggle
          label="Tela cheia"
          checked={full}
          change={() =>
            void (
              full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            )
              // A tela cheia entra por cima do diálogo: ele precisa reabrir.
              .then(reopen)
              .catch(() => {})
          }
        />
        <Choice
          label="Resolução"
          note={`Nesta janela a imagem é desenhada em ${Math.floor(size[0] * scale)} × ${Math.floor(size[1] * scale)}.`}
          options={
            Object.entries(resolutions).map(([id, r]) => [id, r.name]) as [
              keyof typeof resolutions,
              string,
            ][]
          }
          value={p.resolution}
          change={(resolution) => save({ resolution })}
        />
        <Toggle
          label="VSync"
          note={
            p.vsync
              ? "Um desenho por atualização do monitor. O mais liso e o que gasta menos."
              : "A partida passa do limite do monitor. Os comandos respondem um pouco antes, mas esquenta mais e gasta bateria."
          }
          checked={p.vsync}
          change={() => save({ vsync: !p.vsync })}
        />
        <Choice
          label="Limite de FPS"
          note={paceNote(p, hz)}
          options={frameLimits.map((n) => [n, n ? String(n) : "Livre"])}
          value={p.frameLimit}
          change={(frameLimit) => save({ frameLimit })}
        />
        <Toggle
          label="Mostrar FPS na partida"
          note="Também liga e desliga com F3."
          checked={p.showFps}
          change={() => save({ showFps: !p.showFps })}
        />
        <Slider
          label="Brilho"
          min={0.65}
          max={1.5}
          step={0.05}
          value={p.brightness}
          show={(n) => Math.round(n * 100) + "%"}
          change={(brightness) => save({ brightness })}
        />
      </section>
      <section className="settings-group">
        <h2>Qualidade</h2>
        <Choice
          label="Qualidade geral"
          note="Muda juntos: resolução, texturas, objetos, sombras e contornos."
          options={
            Object.entries(presets).map(([id, { name }]) => [id, name]) as [
              keyof typeof presets,
              string,
            ][]
          }
          value={preset}
          change={(id) => save(presets[id].set)}
        />
        <Choice
          label="Texturas"
          note="Relevo e nitidez das paredes, do chão e do teto."
          options={pairs(qualityNames)}
          value={p.textures}
          change={(textures) => save({ textures })}
        />
        <Choice
          label="Objetos no corredor"
          note="Quantidade e distância de cabos, canos e restos."
          options={pairs(qualityNames)}
          value={p.reach}
          change={(reach) => save({ reach })}
        />
        <Choice
          label="Sombras da lanterna"
          note="Monstros e objetos fazem sombra na luz da lanterna."
          options={
            [
              ["low", "Sem"],
              ["medium", "Média"],
              ["high", "Alta"],
              ["max", "Máxima"],
            ] as const
          }
          value={p.shadows}
          change={(shadows) => save({ shadows })}
        />
        <Choice
          label="Suavizar contornos"
          note="Tira o serrilhado das bordas. Forte é o que mais pesa na placa."
          options={pairs(smoothings)}
          value={p.smoothing}
          change={(smoothing) => save({ smoothing })}
        />
        <Slider
          label="Nitidez"
          min={0}
          max={100}
          step={5}
          value={p.sharpness}
          show={percent}
          change={(sharpness) => save({ sharpness })}
        />
        <Slider
          label="Granulado de filme"
          min={0}
          max={100}
          step={5}
          value={p.grain}
          show={percent}
          change={(grain) => save({ grain })}
        />
        <Toggle
          label="Baixar a qualidade se ficar lento"
          note="Segura os 60 FPS: primeiro alivia os contornos, depois a resolução."
          checked={p.adaptive}
          change={() => save({ adaptive: !p.adaptive })}
        />
      </section>
      <section className="settings-group">
        <h2>Câmera</h2>
        <Slider
          label="Campo de visão"
          min={65}
          max={100}
          step={1}
          value={p.fov}
          show={(n) => n + "°"}
          change={(fov) => save({ fov })}
        />
        <Slider
          label="Balanço ao andar"
          min={0}
          max={100}
          step={5}
          value={p.bob}
          show={percent}
          change={(bob) => save({ bob })}
        />
        <Slider
          label="Tremor de susto"
          min={0}
          max={100}
          step={5}
          value={p.shake}
          show={percent}
          change={(shake) => save({ shake })}
        />
        <Toggle
          label="Reduzir movimento e clarões"
          note={
            calmed() && !p.calm
              ? "Já está ligado pelo seu sistema."
              : "Para quem enjoa fácil ou tem sensibilidade à luz."
          }
          checked={p.calm}
          change={() => save({ calm: !p.calm })}
        />
      </section>
    </>
  );
}

function AudioPage({ p, inMenu }: { p: Preferences; inMenu: boolean }) {
  const check = useRef<SoundCheck>(null);
  useEffect(
    () => () => {
      check.current?.dispose();
      check.current = null;
    },
    [],
  );
  const sample = (channel: SoundChannel | "volume") => () => {
    // No menu a própria trilha já responde ao controle da música.
    if (inMenu && channel === "music") return check.current?.hush();
    if (typeof AudioContext === "undefined") return;
    check.current ??= new SoundCheck();
    void check.current.play(channel);
  };
  return (
    <>
      <section className="settings-group">
        <h2>Volume</h2>
        <Slider
          label="Volume geral"
          min={0}
          max={100}
          step={1}
          show={percent}
          value={p.volume}
          change={(volume) => save({ volume })}
          settle={sample("volume")}
        />
        <Toggle
          label="Silenciar tudo"
          checked={p.muted}
          change={() => save({ muted: !p.muted })}
        />
      </section>
      <section className="settings-group">
        <h2>Cada som</h2>
        {channelIds.map((id) => (
          <Slider
            key={id}
            label={soundChannels[id]}
            min={0}
            max={100}
            step={1}
            show={percent}
            value={p[id]}
            change={(value) => save({ [id]: value })}
            settle={sample(id)}
          />
        ))}
      </section>
      <section className="settings-group">
        <h2>Jeito de ouvir</h2>
        <Toggle
          label="Modo noturno"
          note="Segura os gritos e levanta os sons baixos, para não acordar ninguém."
          checked={p.night}
          change={() => {
            save({ night: !p.night });
            sample("scares")();
          }}
        />
        <Toggle
          label="Som em mono"
          note="Os dois lados tocam a mesma coisa, para quem usa um fone só."
          checked={p.mono}
          change={() => save({ mono: !p.mono })}
        />
        <Choice
          label="Tamanho das legendas"
          options={pairs(captionSizes)}
          value={p.captions}
          change={(captions) => save({ captions })}
        />
      </section>
    </>
  );
}

export default function Settings({
  close,
  initial = "general",
  inMenu = false,
}: {
  close: () => void;
  initial?: "general" | "video";
  inMenu?: boolean;
}) {
  const [page, setPage] = useState<Tab>(initial);
  const [binding, setBinding] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const p = useSettings();
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    d.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    return () => d.close();
  }, []);

  function reopen() {
    const d = dialog.current;
    if (!d) return;
    const focused = document.activeElement;
    d.close();
    d.showModal();
    if (focused instanceof HTMLElement) focused.focus();
  }
  function selectTab(tab: Tab) {
    setBinding(null);
    setError("");
    setPage(tab);
    content.current?.scrollTo(0, 0);
  }
  function assign(code: string) {
    if (!binding) return;
    if (code === "ControlRight") code = "ControlLeft";
    if (code === "ShiftRight") code = "ShiftLeft";
    if (code === "Escape") {
      setBinding(null);
      setError("");
      return;
    }
    const taken = actions.find((k) => p.keys[k] === code && k !== binding);
    if (taken || !validKey(code)) {
      setError(
        taken
          ? "Essa tecla já é usada em: " + labels[taken]
          : "Essa tecla não pode. Use outra letra, um número, Ctrl, Shift ou o botão direito do mouse.",
      );
      return;
    }
    save({ keys: { ...p.keys, [binding]: code } });
    setBinding(null);
    setError("");
  }

  return createPortal(
    <dialog
      className="settings"
      data-page={page}
      aria-labelledby="settings-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!binding) close();
        else assign("Escape");
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        assign("Mouse2");
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (binding) {
          e.preventDefault();
          if (!e.repeat) assign(e.code);
        } else if (e.key === "Escape" || e.code === "F2") {
          e.preventDefault();
          if (!e.repeat) close();
        } else if (
          (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
          e.target instanceof HTMLElement &&
          e.target.getAttribute("role") === "tab"
        ) {
          e.preventDefault();
          const index = tabs.findIndex(([id]) => id === page);
          const [tab] = tabs[(index + (e.key === "ArrowRight" ? 1 : 2)) % 3];
          selectTab(tab);
          dialog.current
            ?.querySelector<HTMLButtonElement>("#settings-tab-" + tab)
            ?.focus();
        } else rowArrows(e, rows);
      }}
    >
      <header>
        <h1 id="settings-title">Ajustes</h1>
        <button className="plain" onClick={close}>
          Voltar <Key>Esc</Key>
        </button>
      </header>
      <nav className="settings-pages" role="tablist" aria-label="Categorias">
        {tabs.map(([id, title]) => (
          <button
            key={id}
            id={"settings-tab-" + id}
            role="tab"
            aria-selected={page === id}
            aria-controls="settings-panel"
            tabIndex={page === id ? 0 : -1}
            onClick={() => selectTab(id)}
          >
            {title}
          </button>
        ))}
      </nav>
      <div
        className="settings-content"
        id="settings-panel"
        role="tabpanel"
        aria-labelledby={"settings-tab-" + page}
        ref={content}
      >
        {page === "general" ? (
          <div className="settings-controls">
            <div className="settings-bindings">
              {actions.map((action) => (
                <div className="binding-row" key={action}>
                  <span>{labels[action]}</span>
                  <button
                    aria-label={
                      labels[action] +
                      " • " +
                      (binding === action
                        ? "Pressione uma tecla"
                        : keyName(p.keys[action]))
                    }
                    className="keycap"
                    data-listening={binding === action}
                    onClick={() => {
                      setBinding(action);
                      setError("");
                    }}
                  >
                    {binding === action
                      ? "Pressione…"
                      : keyName(p.keys[action])}
                  </button>
                </div>
              ))}
            </div>
            <div className="settings-group">
              {Object.values(p.keys).includes("ControlLeft") && (
                <p role="note">
                  Com o Ctrl em uso, o jogo abre em tela cheia e pede para usar
                  o teclado, para o Ctrl+W não fechar a aba. Se o navegador não
                  deixar, troque por C ou pelo botão direito do mouse.
                </p>
              )}
              <Slider
                label="Sensibilidade do mouse"
                min={0.05}
                max={3}
                step={0.05}
                value={p.sensitivity}
                show={(n) => n.toFixed(2)}
                change={(sensitivity) => save({ sensitivity })}
              />
              <Toggle
                label="Ler o mouse direto"
                note={
                  p.directMouse
                    ? "Não passa pelo cursor do Windows, o que evita pulos e travadas na mira."
                    : "Usa a velocidade e a aceleração do cursor do Windows."
                }
                checked={p.directMouse}
                change={() => save({ directMouse: !p.directMouse })}
              />
              <Toggle
                label="Inverter para cima e para baixo"
                checked={p.invert}
                change={() => save({ invert: !p.invert })}
              />
              <dl className="settings-shortcuts">
                <div>
                  <dt>Ver o mapa</dt>
                  <dd>
                    Segure <Key>Tab</Key>
                  </dd>
                </div>
                <div>
                  <dt>Pedir ajuda para achar o próximo crachá</dt>
                  <dd>
                    <Key>T</Key>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        ) : page === "audio" ? (
          <AudioPage p={p} inMenu={inMenu} />
        ) : (
          <VideoPage p={p} reopen={reopen} />
        )}
      </div>
      <footer>
        <span role="status">
          {error ||
            (binding
              ? "Aperte a tecla nova, ou Esc para desistir."
              : page === "audio"
                ? "Solte um controle para ouvir como ficou."
                : "Tudo é salvo na hora.")}
        </span>
        <button
          className="plain"
          onClick={() => {
            save(
              page === "video"
                ? videoDefaults()
                : page === "audio"
                  ? soundDefaults()
                  : controlDefaults(),
            );
            setBinding(null);
            setError("");
          }}
        >
          Restaurar padrões
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
