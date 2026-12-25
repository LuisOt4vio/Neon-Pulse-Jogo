import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImageOff } from "lucide-react";
import { Key, Tape, speakerName } from "./Marks";
import Settings from "./Settings";
import { menuArrows } from "./menuKeyboard";
import { levels, sectors } from "./game/maze";
import { archivedCount, memories, unlocked } from "./game/memories";
import type { HUD } from "./game/hud";

const creator = "Luís Otávio";

/** O nome do jogo: as duas barras são riscos feitos à unha. */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="Último Pulso">
      <span aria-hidden="true">Último</span>
      <svg viewBox="0 0 60 100" aria-hidden="true">
        <path d="M2 97 C9 71 17 42 29 3 L34 1 C27 36 18 68 8 99Z" />
        <path d="M25 99 C32 70 42 38 54 2 L58 4 C50 39 41 70 30 98Z" />
      </svg>
      <span aria-hidden="true">Pulso</span>
    </span>
  );
}
type Page = "home" | "credits" | "controls" | "confirm" | "archive";

export default function MainMenu({
  ui,
  resume,
  restart,
  archive = 0,
}: {
  ui: HUD;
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
      className={"home-screen page-" + page}
      aria-label="Menu principal"
      onKeyDown={menuArrows}
    >
      <div ref={body} className="menu-body">
        {(page === "home" || page === "controls") && (
          <>
            <h1>
              <Logo />
            </h1>
            <nav className="choices" aria-label="Menu">
              {ui.canContinue && (
                <button onClick={resume}>
                  Continuar
                  <small>
                    andar {ui.floor + 1}, {sectors[ui.floor]}
                  </small>
                </button>
              )}
              <button
                data-page="confirm"
                onClick={() =>
                  ui.canContinue ? navigate("confirm") : restart()
                }
              >
                Novo jogo
              </button>
              <button data-page="archive" onClick={() => navigate("archive")}>
                Memórias
                <small>
                  {recovered} de {memories.length}
                </small>
              </button>
              <button data-page="controls" onClick={() => navigate("controls")}>
                Ajustes
              </button>
              <button data-page="credits" onClick={() => navigate("credits")}>
                Créditos
              </button>
            </nav>
            <Tape className="specimen">{level.name}</Tape>
          </>
        )}
        {page === "controls" && (
          <Settings inMenu close={() => setPage("home")} />
        )}
        {page === "credits" && (
          <div className="menu-page">
            <h1>{creator}</h1>
            <p>Criou e dirigiu Último Pulso.</p>
            <div className="choices">
              <button onClick={back}>
                Voltar <Key>Esc</Key>
              </button>
            </div>
          </div>
        )}
        {page === "confirm" && (
          <div className="menu-page">
            <h1>Começar do zero?</h1>
            <p>
              Você volta para o andar 1 e perde o progresso e as escolhas deste
              jogo. As memórias que já achou continuam guardadas.
            </p>
            <div className="choices">
              <button onClick={back}>Manter meu jogo</button>
              <button className="danger" onClick={restart}>
                Apagar e começar
              </button>
            </div>
          </div>
        )}
        {page === "archive" && (
          <div className="menu-page archive">
            <h1>{entry ? entry.title : "Memórias"}</h1>
            {!entry && (
              <p>
                {recovered === memories.length
                  ? "Você achou todas."
                  : recovered
                    ? `Você achou ${recovered} de ${memories.length}. Cada andar esconde uma gravação.`
                    : "Cada andar esconde uma gravação. As que você salvar ficam aqui."}
              </p>
            )}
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
                  <p className="who">
                    {speakerName(entry.speaker)}, andar {Number(entry.id)}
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
                      className="memory-slot"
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
                        ) : (
                          open && <ImageOff />
                        )}
                      </span>
                      <span className="memory-caption">
                        {open ? m.title : `Andar ${Number(m.id)}, não achada`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="choices">
              <button onClick={back}>
                {entry ? "Ver todas" : "Voltar"} <Key>Esc</Key>
              </button>
            </div>
          </div>
        )}
      </div>
      {page === "home" && (
        <footer>
          <span>Um jogo de {creator}</span>
          <span>
            <Key>↑</Key> <Key>↓</Key> Escolher <Key>Enter</Key> Abrir
          </span>
        </footer>
      )}
    </section>
  );
}
