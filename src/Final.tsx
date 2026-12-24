import { menuArrows } from "./menuKeyboard";
import { count, type History } from "./game/story";
import { useEffect, useRef } from "react";
import { Key } from "./Marks";
const endings = {
  rebirth: [
    "Renascimento",
    "As memórias voltam ao corpo da câmara 07, uma sessão de cada vez. Pela primeira vez desde a Sessão 01, Kai puxa o ar de verdade. Lá em cima, o elevador da Aether para entre dois andares e não sobe mais.",
    "Kai acorda antes que a Sessão 08 comece.",
  ],
  solitary: [
    "Travessia solitária",
    "Kai atravessa a saída de emergência e vê o céu. O ar é frio e limpo. Ela não lembra o próprio nome, nem o rosto de quem a esperava. O que passou pela porta ainda é ela, ou só a cópia que correu mais rápido?",
    "Só uma consciência cruzou a saída. As outras ficaram.",
  ],
  echo_ghost: [
    "Eco fantasma",
    "As luzes param de piscar. Os Firewalls abaixam a cabeça. Kai nunca mais precisa correr, e nunca mais vai sair. Num monitor, um elevador abre no primeiro andar. Sessão 08. Ela assiste.",
    "Kai assumiu o console. As portas continuam trancadas.",
  ],
  silent_reset: [
    "Reinício silencioso",
    "O PULSE, as sessões, os Firewalls e Kai se apagam no mesmo segundo. Na câmara 07, um monitor cardíaco bipa uma última vez e vira linha reta. Ninguém mais acorda. Nada mais dói.",
    "Nenhuma sessão sobrou.",
  ],
};
/** "1 gravação salva", "3 gravações salvas". */
const many = (n: number, one: string, more: string) =>
  n + " " + (n === 1 ? one : more);
type Ending = keyof typeof endings;

/** Uma das Kais, do jeito que ela mesma se desenha. */
function Girl({
  x,
  y,
  size = 1,
  faint = false,
  eyes = "open",
  bowed = false,
}: {
  x: number;
  y: number;
  size?: number;
  faint?: boolean;
  eyes?: "open" | "shut";
  bowed?: boolean;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${size})`}
      opacity={faint ? 0.42 : 1}
    >
      <g transform={bowed ? "rotate(24 0 -58)" : undefined}>
        <path d="M-17 -84 C-19 -102 -8 -110 1 -109 C13 -108 20 -98 17 -83 C15 -70 6 -65 -1 -66 C-10 -66 -15 -73 -17 -84" />
        <path d="M-17 -98 C-27 -82 -25 -66 -29 -54 M-13 -104 C-23 -90 -21 -72 -23 -58 M15 -103 C25 -88 23 -70 27 -56 M11 -107 C21 -96 20 -78 22 -60" />
        {eyes === "open" ? (
          <path d="M-7 -90 L-7 -84 M7 -91 L7 -85" strokeWidth="5" />
        ) : (
          <path d="M-11 -90 L-4 -83 M-4 -90 L-11 -83 M4 -91 L11 -84 M11 -91 L4 -84" />
        )}
        <path d="M-6 -75 C-2 -73 3 -73 6 -76" />
      </g>
      <path d="M-5 -64 C-12 -44 -17 -30 -22 -14 C-8 -10 9 -11 22 -15 C16 -32 11 -46 5 -64" />
      <path d="M-9 -52 C-20 -44 -28 -36 -35 -30 M9 -52 C19 -45 27 -37 35 -30" />
      <path d="M-9 -12 C-9 -4 -10 4 -10 12 L-17 13 M9 -12 C9 -4 10 5 10 12 L17 13" />
    </g>
  );
}
/** Um Firewall desenhado pela Kai: corpo rabiscado e um olho só. */
function Foe({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-34 10 C-44 -36 -36 -84 -14 -98 C6 -108 32 -94 38 -58 C42 -34 38 -10 34 10" />
      <path d="M-34 6 L-18 -78 L-14 8 L2 -34 L8 8 L20 -30 L28 8 M-38 -34 L36 -24 M-36 -18 L38 -40" />
      <circle cx="4" cy="-66" r="15" fill="#e4dfce" />
      <circle cx="4" cy="-66" r="4" fill="currentColor" />
      <path d="M-38 -48 C-56 -30 -58 -8 -56 10 M38 -48 C54 -32 58 -10 56 8" />
    </g>
  );
}

const SIX = [0, 1, 2, 3, 4, 5];
/** O final como a Kai desenharia, na folha que ela carrega no bolso. */
function Drawing({ id }: { id: Ending }) {
  return (
    <svg viewBox="0 0 600 470" aria-hidden="true">
      <filter id="pen" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence baseFrequency="0.035" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="6" />
      </filter>
      <g
        filter="url(#pen)"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {id === "rebirth" && (
          <>
            {SIX.map((i) => (
              <Girl
                key={i}
                x={[70, 150, 226, 374, 450, 530][i]}
                y={330 + (i % 2) * 8}
                size={0.95}
                faint
              />
            ))}
            <Girl x={300} y={350} size={1.75} />
            <path
              className="red"
              d="M30 420 L190 419 L212 420 L228 384 L250 452 L270 396 L284 420 L440 421 L458 421 L472 390 L492 446 L508 420 L574 421"
            />
          </>
        )}
        {id === "solitary" && (
          <>
            <path d="M60 390 L60 120 L250 112 L252 392 M44 392 L560 396" />
            <path
              d="M70 380 L240 130 M66 330 L200 122 M66 270 L150 126 M90 388 L246 170 M130 388 L246 220 M170 390 L248 280 M66 210 L110 126 M210 390 L250 330 M68 140 L240 380 M120 122 L248 300 M64 220 L190 390 M180 118 L248 220"
              strokeWidth="5"
            />
            {SIX.map((i) => (
              <path
                key={i}
                d={`M${88 + (i % 3) * 56} ${206 + (i > 2 ? 84 : 0)} l0 6 m13 -7 l0 6`}
                stroke="#e4dfce"
                strokeWidth="8"
              />
            ))}
            <Girl x={420} y={378} size={1.45} />
            <circle className="red" cx="488" cy="96" r="38" />
            <path
              className="red"
              d="M488 40 L489 16 M530 58 L548 40 M545 98 L570 99 M528 136 L546 154 M446 58 L430 42 M431 98 L408 98 M447 136 L431 152 M488 152 L488 174"
            />
          </>
        )}
        {id === "echo_ghost" && (
          <>
            {SIX.map((i) => (
              <Foe
                key={i}
                x={[70, 146, 214, 392, 462, 534][i]}
                y={404 - (i % 2) * 10}
                size={0.62}
              />
            ))}
            <path d="M222 380 L222 236 L382 234 L382 380 M222 310 L382 308" />
            <Girl x={302} y={316} size={1.75} eyes="open" />
            <path
              className="red"
              d="M262 120 L268 78 L286 108 L302 66 L318 108 L337 76 L343 118 Z"
            />
          </>
        )}
        {id === "silent_reset" && (
          <>
            {[...SIX, 6].map((i) => (
              <Girl
                key={i}
                x={[90, 230, 370, 510, 160, 300, 440][i]}
                y={i < 4 ? 160 : 330}
                size={1.1}
                eyes="shut"
              />
            ))}
            <path
              className="red"
              d="M54 40 L128 176 M126 44 L56 174 M196 38 L268 178 M266 46 L194 172 M334 42 L408 174 M406 40 L336 178 M474 44 L548 176 M546 40 L476 174 M124 212 L198 346 M196 214 L126 344 M264 210 L338 348 M336 216 L266 342 M404 212 L478 346 M476 210 L406 348"
            />
            <path className="red" d="M30 420 L574 422" />
          </>
        )}
      </g>
    </svg>
  );
}
export default function Final({
  id,
  log,
  restart,
  menu,
}: {
  id: Ending;
  log: History;
  restart: () => void;
  menu: () => void;
}) {
  const [name, text, last] = endings[id];
  const primary = useRef<HTMLButtonElement>(null);
  const settled = useRef(false);
  const actions = useRef({ restart, menu });
  actions.current = { restart, menu };
  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
    function key(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (settled.current) return;
        settled.current = true;
        actions.current.menu();
        return;
      }
      if (e.code !== "KeyR" && e.key !== "Enter") return;
      // Enter em um botão focado já dispara o clique nativo.
      if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (settled.current) return;
      settled.current = true;
      actions.current.restart();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <section
      className={"final ending-" + id}
      aria-label="Fim da campanha"
      onKeyDown={menuArrows}
    >
      <div className="content">
        <h1>{name}</h1>
        <p>{text}</p>
        <p className="last-word">{last}</p>
        <p className="run">
          {many(count(log.saved), "gravação salva", "gravações salvas")},{" "}
          {many(count(log.burned), "queimada", "queimadas")} e{" "}
          {many(log.metrics.deaths, "morte", "mortes")} até aqui.
        </p>
        <div className="choices">
          <button ref={primary} aria-keyshortcuts="R" onClick={restart}>
            Jogar de novo <Key>R</Key>
          </button>
          <button aria-keyshortcuts="Escape" onClick={menu}>
            Voltar ao menu <Key>Esc</Key>
          </button>
        </div>
      </div>
      <div className="paper drawing">
        <Drawing id={id} />
      </div>
    </section>
  );
}
