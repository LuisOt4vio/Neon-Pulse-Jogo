import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { ArrowLeft } from "lucide-react";
import {
  actions,
  labels,
  defaults,
  qualityNames,
  videoDefaults,
  keyName,
  prefs,
  save,
  subscribe,
  validKey,
  type Quality,
  type Action,
} from "./game/settings";
import { menuArrows } from "./menuKeyboard";

export function useSettings() {
  return useSyncExternalStore(subscribe, prefs);
}

const tabs = [
  ["general", "Controles"],
  ["audio", "Áudio"],
  ["video", "Vídeo"],
] as const;
type Tab = (typeof tabs)[number][0];

function Slider({
  label,
  min,
  max,
  step,
  value,
  change,
  percent,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  change: (value: number) => void;
  percent?: boolean;
}) {
  return (
    <label className="setting-slider">
      <span>{label}</span>
      <output>{percent ? value + "%" : value.toFixed(2)}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        style={
          {
            "--filled": ((value - min) / (max - min)) * 100 + "%",
          } as CSSProperties
        }
        onChange={(e) => change(Number(e.target.value))}
      />
    </label>
  );
}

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

export default function Settings({
  close,
  initial = "general",
}: {
  close: () => void;
  initial?: "general" | "video";
}) {
  const [page, setPage] = useState<Tab>(initial);
  const [binding, setBinding] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const p = useSettings();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    d.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    return () => d.close();
  }, []);

  function selectTab(tab: Tab) {
    setBinding(null);
    setError("");
    setPage(tab);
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
          ? "Tecla em uso • " + labels[taken]
          : "Tecla reservada. Use uma letra livre, número, Ctrl, Shift ou clique direito.",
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
        } else menuArrows(e);
      }}
    >
      <header>
        <h1 id="settings-title">Ajustes</h1>
        <button className="ui-button" onClick={close}>
          <ArrowLeft /> Voltar <kbd>Esc</kbd>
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
            className="ui-button"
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
                    className="ui-button keycap"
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
            <div className="settings-card">
              {Object.values(p.keys).includes("ControlLeft") && (
                <p role="note">
                  Com Ctrl configurado, a partida solicita tela cheia e captura
                  do teclado para impedir atalhos como Ctrl+W. Permita a captura
                  no navegador. Esc continua pausando. Se não houver suporte,
                  use C ou o botão direito para evitar os atalhos da guia.
                </p>
              )}
              <Slider
                label="Sensibilidade"
                min={0.05}
                max={3}
                step={0.05}
                value={p.sensitivity}
                change={(sensitivity) => save({ sensitivity })}
              />
              <Toggle
                label="Inverter eixo Y"
                checked={p.invert}
                change={() => save({ invert: !p.invert })}
              />
              <dl className="settings-shortcuts">
                <div>
                  <dt>Croqui do setor</dt>
                  <dd>
                    <kbd>Segure Tab</kbd>
                  </dd>
                </div>
                <div>
                  <dt>Pedir direção</dt>
                  <dd>
                    <kbd>T</kbd>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        ) : page === "audio" ? (
          <div className="settings-card">
            <Slider
              label="Volume geral"
              min={0}
              max={100}
              step={1}
              percent
              value={p.volume}
              change={(volume) => save({ volume })}
            />
            <Toggle
              label="Silenciar áudio"
              checked={p.muted}
              change={() => save({ muted: !p.muted })}
            />
          </div>
        ) : (
          <div className="settings-card">
            {(
              [
                [
                  "resolution",
                  "Resolução",
                  [
                    "Menor custo gráfico",
                    "Equilíbrio entre nitidez e desempenho",
                    "Mais nitidez em telas grandes",
                  ],
                ],
                [
                  "textures",
                  "Texturas",
                  [
                    "Estrutura 3D com menos acessórios",
                    "Relevo e mais detalhes no corredor",
                    "Superfícies mais nítidas e dutos visíveis mais longe",
                  ],
                ],
                [
                  "shadows",
                  "Sombras da lanterna",
                  [
                    "Sombras dinâmicas desligadas",
                    "Sombras dinâmicas essenciais",
                    "Sombras dinâmicas mais definidas",
                  ],
                ],
              ] as const
            ).map(([key, label, notes]) => (
              <div className="video-row" key={key}>
                <span>
                  {label}
                  <small>
                    {
                      notes[
                        (Object.keys(qualityNames) as Quality[]).indexOf(p[key])
                      ]
                    }
                  </small>
                </span>
                <div
                  className="quality-options"
                  role="group"
                  aria-label={label}
                >
                  {(Object.keys(qualityNames) as Quality[]).map((value) => (
                    <button
                      key={value}
                      className="ui-button"
                      aria-pressed={p[key] === value}
                      onClick={() => save({ [key]: value })}
                    >
                      {qualityNames[value]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <Toggle
              label="Resolução dinâmica"
              checked={p.adaptive}
              change={() => save({ adaptive: !p.adaptive })}
              note="Reduz primeiro o custo da suavização de bordas. Ajusta a resolução se o jogo continuar lento."
            />
            <Slider
              label="Exposição do cenário"
              min={0.65}
              max={1.5}
              step={0.05}
              value={p.brightness}
              change={(brightness) => save({ brightness })}
            />
          </div>
        )}
      </div>
      <footer>
        <span role="status">
          {error ||
            (binding
              ? "Esc cancela a troca."
              : "Alterações salvas automaticamente")}
        </span>
        <button
          className="ui-button"
          onClick={() => {
            save(
              page === "video"
                ? { ...videoDefaults(), brightness: defaults().brightness }
                : page === "audio"
                  ? { volume: defaults().volume, muted: defaults().muted }
                  : defaults(),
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
