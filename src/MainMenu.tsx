import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Fingerprint,
  ImageOff,
  Lock,
  Play,
  RotateCcw,
  Settings2,
} from "lucide-react";
import Settings from "./Settings";
import { menuArrows } from "./menuKeyboard";
import { levels, sectors } from "./game/maze";
import { archivedCount, memories, unlocked } from "./game/memories";
import type { HUD } from "./game/GameScene";

const creator = "Luís Otávio";
type Page = "home" | "credits" | "controls" | "confirm" | "archive";

export default function MainMenu({
  ui,
  session,
  resume,
  restart,
  archive = 0,
}: {
  ui: HUD;
  session: number;
  resume: () => void;
  restart: () => void;
  archive?: number;
}) {
  const [page, setPage] = useState<Page>("home");
  const [selected, select] = useState<number | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const body = useRef<HTMLDivElement>(null);
  const returnTo = useRef("");
  const returnMemory = useRef<number | null>(null);
  const level = levels[ui.floor];
  const slot =
    "Andar " +
    String(ui.floor + 1).padStart(2, "0") +
    " • " +
    sectors[ui.floor];
  const recovered = archivedCount(archive);
  const entry = selected === null ? null : memories[selected];
  useLayoutEffect(() => {
    if (page === "controls") return;
    const area = body.current;
    const target =
      (page === "home" && returnTo.current
        ? area?.querySelector<HTMLButtonElement>(
            '[data-page="' + returnTo.current + '"]',
          )
        : page === "archive" && !entry
          ? area?.querySelector<HTMLButtonElement>(
              '[data-memory="' + (returnMemory.current ?? 0) + '"]',
            )
          : null) ?? area?.querySelector<HTMLButtonElement>("button:enabled");
    target?.focus({ preventScroll: true });
  }, [page, entry, ui.canContinue]);

  useEffect(() => {
    if (page === "home" || page === "controls") return;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat) return;
      event.preventDefault();
      if (entry) select(null);
      else setPage("home");
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [page, entry]);

  function back() {
    if (entry) select(null);
    else setPage("home");
  }
  function markBroken(id: string) {
    setBroken((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }
  function navigate(next: Page) {
    returnTo.current = next;
    returnMemory.current = null;
    setPage(next);
  }

  return (
    <section
      className={"menu home-screen page-" + page}
      style={
        {
          "--protocol": "#" + level.tint.toString(16).padStart(6, "0"),
        } as React.CSSProperties
      }
      aria-label="Menu principal"
      onKeyDown={menuArrows}
    >
      <header className="menu-header">
        <span className="brand">
          <svg viewBox="0 0 38 32" width="24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M0 31 17 1h6L6 31zm10 0 14-24 4 6-7 12h7l-3-5 4-6 9 17z"
            />
          </svg>
          AETHER
        </span>
        <span>SESSÃO {String(session).padStart(2, "0")}</span>
      </header>
      <div ref={body} className="menu-body">
        {(page === "home" || page === "controls") && (
          <div className="menu-layout">
            <div className="menu-console">
              <p className="ui-label">Vértice / 2096</p>
              <h1>
                NEON<span>//</span>PULSE
              </h1>
              <p className="menu-tag">EVERY SIGNAL HAS A PRICE.</p>
              <nav className="campaign-actions" aria-label="Campanha">
                {ui.canContinue && (
                  <button className="ui-button primary" onClick={resume}>
                    <Play />
                    <span>
                      Continuar<small>{slot}</small>
                    </span>
                    <ChevronRight className="button-tail" />
                  </button>
                )}
                <button
                  className={"ui-button" + (ui.canContinue ? "" : " primary")}
                  data-page="confirm"
                  onClick={() =>
                    ui.canContinue ? navigate("confirm") : restart()
                  }
                >
                  {ui.canContinue ? <RotateCcw /> : <Play />} Nova campanha
                </button>
                <button
                  className="ui-button"
                  data-page="archive"
                  onClick={() => navigate("archive")}
                >
                  <BookOpen /> Memórias{" "}
                  <span className="button-tail menu-count">
                    {recovered} / {memories.length}
                  </span>
                </button>
                <button
                  className="ui-button"
                  data-page="controls"
                  onClick={() => navigate("controls")}
                >
                  <Settings2 /> Ajustes
                </button>
                <button
                  className="ui-button"
                  data-page="credits"
                  onClick={() => navigate("credits")}
                >
                  <Fingerprint /> Créditos
                </button>
              </nav>
            </div>
            <aside className="identity">
              <small>FIREWALL / {String(ui.floor + 1).padStart(2, "0")}</small>
              <strong>{level.name}</strong>
              <div className="signature" aria-hidden="true">
                {levels.map((l, i) => (
                  <i key={l.name} data-active={i === ui.floor} />
                ))}
              </div>
            </aside>
          </div>
        )}
        {page === "controls" && <Settings close={() => setPage("home")} />}
        {page === "credits" && (
          <div className="menu-panel credits-panel">
            <p className="ui-label">Créditos</p>
            <h1>{creator}</h1>
            <p>Criação e direção de NEON//PULSE</p>
            <button className="ui-button" onClick={back}>
              <ArrowLeft /> Voltar <kbd>Esc</kbd>
            </button>
          </div>
        )}
        {page === "confirm" && (
          <div className="menu-panel confirm-panel">
            <h1>Nova campanha?</h1>
            <p>
              Você voltará ao andar 01, na sessão 07. O progresso e as decisões
              da campanha atual serão apagados. As memórias arquivadas continuam
              disponíveis.
            </p>
            <div className="ui-actions">
              <button className="ui-button primary" onClick={back}>
                Voltar ao menu
              </button>
              <button className="ui-button danger" onClick={restart}>
                Apagar e começar
              </button>
            </div>
          </div>
        )}
        {page === "archive" && (
          <div className="menu-panel archive-panel">
            <div className="archive-header">
              <div>
                <p className="ui-label">
                  {recovered} / {memories.length} recuperadas
                </p>
                <h1>{entry ? entry.title : "Memórias"}</h1>
              </div>
              <button className="ui-button" onClick={back}>
                <ArrowLeft /> {entry ? "Memórias" : "Voltar"} <kbd>Esc</kbd>
              </button>
            </div>
            {entry ? (
              <article className="memory-detail">
                <div className="memory-art">
                  {broken[entry.id] ? (
                    <span>
                      <ImageOff /> Imagem indisponível
                    </span>
                  ) : (
                    <img
                      src={entry.imagePath}
                      alt={entry.title}
                      onError={() => markBroken(entry.id)}
                    />
                  )}
                </div>
                <div>
                  <p className="ui-label">
                    {entry.speaker} • Andar {entry.id}
                  </p>
                  <p>{entry.text}</p>
                </div>
              </article>
            ) : (
              <div className="memory-slots">
                {memories.map((m, i) => {
                  const open = unlocked(m, archive);
                  return (
                    <button
                      key={m.id}
                      data-memory={i}
                      className="ui-button memory-slot"
                      aria-disabled={!open}
                      onClick={() => {
                        if (open) {
                          returnMemory.current = i;
                          select(i);
                        }
                      }}
                    >
                      <span className="memory-art">
                        {open && !broken[m.id] ? (
                          <img
                            src={m.imagePath}
                            alt=""
                            onError={() => markBroken(m.id)}
                          />
                        ) : open ? (
                          <ImageOff />
                        ) : (
                          <Lock />
                        )}
                      </span>
                      <span className="memory-caption">
                        <small>Andar {m.id}</small>
                        <strong>{open ? m.title : "Sinal não coletado"}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      <footer className="menu-footer">
        <span>
          UM JOGO DE <b>{creator}</b>
        </span>
        <span className="keyboard-hints">
          <kbd>{page === "archive" ? "↑ ↓ ← →" : "↑ ↓"}</kbd> Navegar{" "}
          <kbd>Enter</kbd> Selecionar
        </span>
      </footer>
    </section>
  );
}
