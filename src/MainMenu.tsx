import Settings from "./Settings";
import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Activity,
  ArrowLeft,
  Play,
  RotateCcw,
  Keyboard,
  Fingerprint,
  BookOpen,
  Lock,
  ImageOff,
} from "lucide-react";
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
  const [selected, setSelected] = useState(0);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const menu = useRef<HTMLElement>(null);
  const saved = ui.canContinue;
  const entry = memories[selected] ?? memories[0];
  const entryOpen = unlocked(entry, archive);
  const recovered = archivedCount(archive);
  function markBroken(id: string) {
    setBroken((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }
  function openArchive() {
    const first = memories.findIndex((m) => unlocked(m, archive));
    setSelected(first >= 0 ? first : 0);
    setPage("archive");
  }
  useEffect(() => {
    const buttons = () =>
      Array.from(
        menu.current!.querySelectorAll<HTMLButtonElement>("button:enabled"),
      );
    const currentSelected =
      menu.current!.querySelector<HTMLButtonElement>(
        'button.memory-slot[aria-pressed="true"]',
      ) ?? buttons()[0];
    currentSelected?.focus({ preventScroll: true });
    function key(e: KeyboardEvent) {
      if (page === "controls") return;
      if (page === "archive") {
        if (e.key === "Escape") {
          e.preventDefault();
          setPage("home");
          return;
        }
        const active = document.activeElement as HTMLElement | null;
        const slot = active?.dataset.slot;
        if (slot !== undefined) {
          const i = Number(slot),
            last = memories.length - 1;
          const columns = window.matchMedia("(max-aspect-ratio: 1/1), (max-width: 860px)")
            .matches
            ? 4
            : 2;
          let next = i;
          if (e.key === "ArrowLeft") next = Math.max(0, i - 1);
          else if (e.key === "ArrowRight") next = Math.min(last, i + 1);
          else if (e.key === "ArrowUp") next = Math.max(0, i - columns);
          else if (e.key === "ArrowDown") next = Math.min(last, i + columns);
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = last;
          else return;
          e.preventDefault();
          setSelected(next);
          menu.current!
            .querySelector<HTMLButtonElement>(`button[data-slot="${next}"]`)
            ?.focus({ preventScroll: true });
          return;
        }
        if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const list = buttons(),
          i = list.indexOf(document.activeElement as HTMLButtonElement);
        list[
          (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length
        ]?.focus();
        return;
      }
      if (e.key === "Escape") {
        setPage("home");
        return;
      }
      if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const list = buttons(),
        i = list.indexOf(document.activeElement as HTMLButtonElement);
      list[
        (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length
      ]?.focus();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [page, saved]);
  const back = (
    <button onClick={() => setPage("home")}>
      <ArrowLeft />
      Voltar ao menu
    </button>
  );
  const slot = "Andar 0" + (ui.floor + 1) + " · " + sectors[ui.floor];
  return (
    <section
      className={"menu home-screen page-" + page}
      style={
        {
          "--protocol":
            "#" + levels[ui.floor].tint.toString(16).padStart(6, "0"),
        } as React.CSSProperties
      }
      ref={menu}
      aria-label="Menu principal"
      onPointerOver={(e) => {
        const target = (e.target as Element).closest("button");
        if (
          target &&
          !target.classList.contains("memory-slot") &&
          target !== document.activeElement
        )
          target.focus({ preventScroll: true });
      }}
    >
      <div className="feed" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <header>
        <span className="brand">
          <svg viewBox="0 0 38 32" width="31" aria-hidden="true">
            <path
              fill="currentColor"
              d="M0 31 17 1h6L6 31zm10 0 14-24 4 6-7 12h7l-3-5 4-6 9 17z"
            />
          </svg>
          AETHER
        </span>
        <span className="channel">
          <Activity size={16} /> SESSÃO {String(session).padStart(2, "0")}
        </span>
      </header>
      <div className="menu-body" key={page}>
        {page === "home" ? (
          <>
            <small className="tint city">Vértice　 /　 2096</small>
            <h1>
              NEON<span>//</span>PULSE
            </h1>
            <p className="tag">EVERY SIGNAL HAS A PRICE.</p>
            <nav aria-label="Campanha">
              {saved && (
                <button className="resume" onClick={resume}>
                  <Play />
                  <span>
                    Continuar<small>{slot}</small>
                  </span>
                  <ChevronRight />
                </button>
              )}
              <button onClick={() => (saved ? setPage("confirm") : restart())}>
                {saved ? <RotateCcw /> : <Play />}
                Nova campanha
                <ChevronRight />
              </button>
              <button onClick={openArchive}>
                <BookOpen />
                <span>
                  Memórias
                  <small>
                    {recovered} / {memories.length} recuperadas
                  </small>
                </span>
                <ChevronRight />
              </button>
              <button onClick={() => setPage("controls")}>
                <Keyboard />
                Ajustes e controles
                <ChevronRight />
              </button>
              <button onClick={() => setPage("credits")}>
                <Fingerprint />
                Créditos
                <ChevronRight />
              </button>
            </nav>
          </>
        ) : page === "credits" ? (
          <>
            <small className="tint">NEON // PULSE　 /　 Créditos</small>
            <h1>{creator}</h1>
            <p className="tag">CRIADOR DO JOGO</p>
            <p className="credit-text">Obrigado por jogar NEON//PULSE.</p>
            {back}
          </>
        ) : page === "controls" ? (
          <Settings close={() => setPage("home")} />
        ) : page === "archive" ? (
          <>
            <small className="tint">
              ARQUIVO DE MEMÓRIAS　 /　 {recovered} DE {memories.length}{" "}
              RECUPERADAS
            </small>
            <h1>Memórias</h1>
            <p className="tag">O QUE KAI CONSEGUIU PRESERVAR.</p>
            <div className="memory-gallery">
              <div
                className="memory-slots"
                role="group"
                aria-label="Memórias recuperadas"
              >
                {memories.map((m, i) => {
                  const open = unlocked(m, archive);
                  const failed = !!broken[m.id];
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-slot={i}
                      data-locked={!open}
                      className="memory-slot"
                      aria-pressed={selected === i}
                      aria-label={
                        `Memória ${m.id} — ` +
                        (open ? m.title : "bloqueada")
                      }
                      onFocus={() => setSelected(i)}
                      onClick={() => setSelected(i)}
                    >
                      {open && !failed ? (
                        <img
                          src={m.imagePath}
                          alt=""
                          draggable={false}
                          onError={() => markBroken(m.id)}
                        />
                      ) : (
                        <span className="memory-slot-empty" aria-hidden="true">
                          {open ? <ImageOff /> : <Lock />}
                        </span>
                      )}
                      <span className="memory-slot-index">0{m.floor}</span>
                      {!open && (
                        <span className="memory-slot-lock">BLOQUEADA</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <article
                className="memory-detail"
                data-locked={!entryOpen}
                aria-live="polite"
              >
                <div className="memory-frame">
                  {entryOpen && !broken[entry.id] ? (
                    <img
                      key={entry.id}
                      src={entry.imagePath}
                      alt={`Ilustração da memória ${entry.id}: ${entry.title}`}
                      onError={() => markBroken(entry.id)}
                    />
                  ) : (
                    <div className="memory-placeholder">
                      {entryOpen ? (
                        <ImageOff size={36} aria-hidden="true" />
                      ) : (
                        <Lock size={36} aria-hidden="true" />
                      )}
                      <span>
                        {entryOpen
                          ? "IMAGEM INDISPONÍVEL"
                          : "MEMÓRIA NÃO RECUPERADA"}
                      </span>
                    </div>
                  )}
                </div>
                {entryOpen ? (
                  <>
                    <small>
                      {entry.speaker}　·　ANDAR 0{entry.floor}
                    </small>
                    <h2>{entry.title}</h2>
                    <p>{entry.text}</p>
                  </>
                ) : (
                  <>
                    <small>REGISTRO 0{entry.floor}　·　BLOQUEADO</small>
                    <h2>???</h2>
                    <p>
                      Preserve o registro no painel âmbar do andar 0
                      {entry.floor} para liberar esta memória. O arquivo fica
                      guardado mesmo depois de reiniciar a campanha.
                    </p>
                  </>
                )}
              </article>
            </div>
            {back}
          </>
        ) : (
          <>
            <small className="tint">{slot}</small>
            <h1>Nova campanha?</h1>
            <p>
              Você voltará ao andar 01, na sessão 07. O progresso, os registros
              e as decisões da campanha atual serão apagados.
            </p>
            <nav aria-label="Confirmar nova campanha">
              {back}
              <button onClick={restart}>
                <RotateCcw />
                Apagar e começar
              </button>
            </nav>
          </>
        )}
      </div>
      <aside className="identity">
        <div>FIREWALL　/　0{ui.floor + 1}</div>
        <strong>{levels[ui.floor].name}</strong>
        <div className="signature" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} className={i === ui.floor ? "current" : ""} />
          ))}
        </div>
      </aside>
      <footer>
        <span>
          UM JOGO DE <b>{creator}</b>
        </span>
        <span className="keys">
          {page === "archive" ? (
            <>
              <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> Navegar　{" "}
              <kbd>ESC</kbd> Voltar
            </>
          ) : (
            <>
              <kbd>↑</kbd> <kbd>↓</kbd> Navegar　 <kbd>ENTER</kbd> Selecionar
            </>
          )}
        </span>
      </footer>
    </section>
  );
}
