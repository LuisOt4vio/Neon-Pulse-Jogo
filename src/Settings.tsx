import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  actions,
  labels,
  defaults,
  qualityNames,
  videoDefaults,
  type Quality,
  keyName,
  prefs,
  save,
  subscribe,
  validKey,
  type Action,
} from "./game/settings";
export function useSettings() {
  return useSyncExternalStore(subscribe, prefs);
}
export default function Settings({
  close,
  initial = "general",
}: {
  close: () => void;
  initial?: "general" | "video";
}) {
  const [page, setPage] = useState(initial);
  const qualities = Object.keys(qualityNames) as Quality[];
  const p = useSettings(),
    [binding, setBinding] = useState<Action | null>(null),
    [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  function assign(code: string) {
    if (!binding) return;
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
    setError("");
    setBinding(null);
  }
  return createPortal(
    <dialog
      className="settings"
      aria-label="Ajustes e controles"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        assign("Mouse2");
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (binding) {
          e.preventDefault();
          assign(e.code);
        } else if (e.key === "Escape" || e.code === "F2") {
          e.preventDefault();
          close();
        }
      }}
    >
      <header>
        <b>AJUSTES E CONTROLES</b>
        <button onClick={close}>Voltar [Esc]</button>
      </header>
      <nav className="settings-pages" aria-label="Categorias">
        <button
          aria-pressed={page === "general"}
          onClick={() => setPage("general")}
        >
          Geral e controles
        </button>
        <button
          aria-pressed={page === "video"}
          onClick={() => {
            setBinding(null);
            setError("");
            setPage("video");
          }}
        >
          Vídeo
        </button>
      </nav>
      {page === "video" ? (
        <div className="video-settings">
          {(
            [
              [
                "resolution",
                "Resolução interna",
                ["Até 920 × 575", "Até 1280 × 800", "Até 1920 × 1200"],
              ],
              [
                "textures",
                "Texturas",
                [
                  "256 px · sem relevo",
                  "512 px · relevo e reflexos",
                  "Até 1024 px · detalhes nos racks",
                ],
              ],
              [
                "shadows",
                "Sombras da lanterna",
                [
                  "Sem sombras dinâmicas",
                  "Sombras em 512 px",
                  "Sombras em 1024 px",
                ],
              ],
            ] as const
          ).map(([key, label, notes]) => (
            <div className="video-row" key={key}>
              <div>
                <b>{label}</b>
                <small>{notes[qualities.indexOf(p[key])]}</small>
              </div>
              <div role="group" aria-label={label}>
                {qualities.map((value) => (
                  <button
                    key={value}
                    aria-pressed={p[key] === value}
                    onClick={() => save({ [key]: value })}
                  >
                    {qualityNames[value]}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <label className="dynamic-scale">
            <input
              type="checkbox"
              checked={p.adaptive}
              onChange={() => save({ adaptive: !p.adaptive })}
            />{" "}
            Resolução dinâmica
            <small>
              Ajusta a resolução para buscar 60 FPS. Texturas e sombras seguem
              sua escolha.
            </small>
          </label>
        </div>
      ) : (
        <div className="prefs">
          <div>
            {(
              [
                ["sensitivity", "Sensibilidade", 0.05, 3, 0.05],
                ["brightness", "Exposição", 0.65, 1.5, 0.05],
                ["volume", "Volume geral", 0, 100, 1],
              ] as const
            ).map(([k, title, min, max, step]) => (
              <label key={k}>
                {title}
                <output>{k === "volume" ? p[k] + "%" : p[k].toFixed(2)}</output>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={p[k]}
                  onChange={(e) => save({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={p.invert}
                onChange={() => save({ invert: !p.invert })}
              />{" "}
              Inverter eixo Y
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.muted}
                onChange={() => save({ muted: !p.muted })}
              />{" "}
              Silenciar áudio
            </label>
            <button onClick={() => save({ sensitivity: 0.75 })}>
              Resetar sensibilidade
            </button>
            <p className="fixed-keys">
              <b>Teclas fixas:</b> Esc pausa · ←/→ olham · T rastreia · Tab
              amplia · Espaço ou clique avança · R compartilha · X sobrecarrega
              · M silencia · F2 vídeo · F3 FPS · 0–9, ⌫ e Enter no painel.
              Teclas reservadas não podem ser remapeadas.
            </p>
          </div>
          <div>
            {actions.map((k) => (
              <button
                key={k}
                className="binding"
                onClick={() => {
                  setBinding(k);
                  setError("");
                }}
              >
                {labels[k]}
                <b>{binding === k ? "Pressione…" : keyName(p.keys[k])}</b>
              </button>
            ))}
          </div>
        </div>
      )}
      <footer>
        <span role="status">
          {error ||
            (binding
              ? "Esc cancela a troca."
              : "Alterações salvas automaticamente.")}
        </span>
        <button
          onClick={() => {
            save(page === "video" ? videoDefaults() : defaults());
            setBinding(null);
            setError("");
          }}
        >
          {page === "video" ? "Restaurar vídeo" : "Restaurar padrões"}
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
