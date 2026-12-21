import { menuArrows } from "./menuKeyboard";
import { count, type History } from "./game/story";
import { useEffect, useRef, useState } from "react";
const endings = {
  rebirth: [
    "RENASCIMENTO",
    "CONSENT ONLINE.",
    "A rede devolve um nome a cada sinal. Pela primeira vez, ninguém é obrigado a acordar. A primeira mensagem vem de 041. “Pode me chamar de Lia.”",
  ],
  solitary: [
    "TRAVESSIA SOLITÁRIA",
    "K-09 ONLINE.",
    "Kai desperta no primeiro trem de Vértice. O rádio ainda está quente. Ela deixa o banco ao lado vazio até o fim da linha.",
  ],
  echo_ghost: [
    "ECO FANTASMA",
    "UNKNOWN SOURCE.",
    "Às 02:14, todos os rádios de Vértice transmitem a voz de Kai. No laboratório, uma segunda Kai escuta a transmissão terminar dois segundos antes de abrir a boca.",
  ],
  silent_reset: [
    "REINÍCIO SILENCIOSO",
    "SUPPORT OFFLINE.",
    "A rede reinicia. Uma lanterna acende no primeiro andar. Kai espera uma voz que sempre esteve ali, até hoje.",
  ],
};
type Ending = keyof typeof endings;

// Arte de reserva enquanto o PNG do final não existe em public/endings.
// Segue a composição da tela: peso visual à direita, área escura à esquerda.
function EndingFallback({ id }: { id: Ending }) {
  if (id === "solitary")
    return (
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="ef-free-glow" cx="72%" cy="42%" r="58%">
            <stop offset="0" stopColor="currentColor" stopOpacity=".5" />
            <stop offset=".45" stopColor="currentColor" stopOpacity=".12" />
            <stop offset="1" stopColor="#03070d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ef-free-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#04121c" />
            <stop offset="1" stopColor="#03070d" />
          </linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#ef-free-sky)" />
        <rect width="1600" height="900" fill="url(#ef-free-glow)" />
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          <circle
            cx="1150"
            cy="372"
            r="128"
            strokeWidth="5"
            strokeOpacity=".82"
          />
          <circle
            cx="1150"
            cy="372"
            r="226"
            strokeWidth="4"
            strokeOpacity=".58"
          />
          <circle
            cx="1150"
            cy="372"
            r="338"
            strokeWidth="3"
            strokeOpacity=".4"
          />
          <circle
            cx="1150"
            cy="372"
            r="468"
            strokeWidth="2.5"
            strokeOpacity=".25"
          />
          <circle
            cx="1150"
            cy="372"
            r="612"
            strokeWidth="2"
            strokeOpacity=".15"
            strokeDasharray="4 18"
          />
        </g>
        <circle cx="1150" cy="372" r="46" fill="currentColor" opacity=".92" />
        <circle cx="1150" cy="372" r="18" fill="#f4fffd" />
        <g fill="currentColor">
          <rect
            x="1281"
            y="208"
            width="16"
            height="16"
            transform="rotate(45 1289 216)"
            opacity=".85"
          />
          <rect
            x="842"
            y="482"
            width="13"
            height="13"
            transform="rotate(45 848 488)"
            opacity=".7"
          />
          <rect
            x="744"
            y="187"
            width="11"
            height="11"
            transform="rotate(45 749 192)"
            opacity=".55"
          />
          <rect
            x="669"
            y="304"
            width="10"
            height="10"
            transform="rotate(45 674 309)"
            opacity=".5"
          />
          <rect
            x="1502"
            y="520"
            width="12"
            height="12"
            transform="rotate(45 1508 526)"
            opacity=".6"
          />
        </g>
        <g
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="3 15"
        >
          <line
            className="ef-rise"
            x1="1384"
            y1="720"
            x2="1384"
            y2="430"
            strokeOpacity=".6"
          />
          <line
            className="ef-rise"
            x1="1468"
            y1="690"
            x2="1468"
            y2="470"
            strokeOpacity=".45"
          />
          <line
            className="ef-rise"
            x1="980"
            y1="740"
            x2="980"
            y2="560"
            strokeOpacity=".4"
          />
          <line
            className="ef-rise"
            x1="1216"
            y1="780"
            x2="1216"
            y2="590"
            strokeOpacity=".5"
          />
        </g>
        <path
          d="M0 900V812H92V748H166V790H252V724H330V772H424V700H512V760H604V732H692V794H782V740H872V780H968V716H1052V768H1142V738H1236V798H1332V744H1424V784H1512V732H1600V900Z"
          fill="#040a12"
        />
        <g fill="currentColor" opacity=".45">
          <rect x="20" y="828" width="8" height="12" />
          <rect x="52" y="842" width="8" height="12" />
          <rect x="112" y="768" width="8" height="12" />
          <rect x="136" y="792" width="8" height="12" />
          <rect x="188" y="812" width="8" height="12" />
          <rect x="214" y="826" width="8" height="12" />
          <rect x="272" y="748" width="8" height="12" />
          <rect x="298" y="776" width="8" height="12" />
          <rect x="350" y="796" width="8" height="12" />
          <rect x="444" y="724" width="8" height="12" />
          <rect x="472" y="752" width="8" height="12" />
          <rect x="534" y="782" width="8" height="12" />
          <rect x="560" y="804" width="8" height="12" />
          <rect x="622" y="754" width="8" height="12" />
          <rect x="650" y="780" width="8" height="12" />
          <rect x="708" y="818" width="8" height="12" />
          <rect x="736" y="834" width="8" height="12" />
          <rect x="800" y="766" width="8" height="12" />
          <rect x="826" y="790" width="8" height="12" />
          <rect x="900" y="804" width="8" height="12" />
          <rect x="986" y="742" width="8" height="12" />
          <rect x="1010" y="766" width="8" height="12" />
          <rect x="1070" y="792" width="8" height="12" />
          <rect x="1162" y="764" width="8" height="12" />
          <rect x="1188" y="788" width="8" height="12" />
          <rect x="1256" y="818" width="8" height="12" />
          <rect x="1350" y="770" width="8" height="12" />
          <rect x="1380" y="798" width="8" height="12" />
          <rect x="1442" y="810" width="8" height="12" />
          <rect x="1530" y="758" width="8" height="12" />
          <rect x="1556" y="786" width="8" height="12" />
        </g>
      </svg>
    );
  if (id === "echo_ghost")
    return (
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="ef-control-glow" cx="50%" cy="47%" r="52%">
            <stop offset="0" stopColor="currentColor" stopOpacity=".42" />
            <stop offset=".5" stopColor="currentColor" stopOpacity=".1" />
            <stop offset="1" stopColor="#07070b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#07070b" />
        <rect width="1600" height="900" fill="url(#ef-control-glow)" />
        <g fill="none" stroke="currentColor">
          <path
            d="M0 0L700 330M1600 0L900 330M0 900L700 570M1600 900L900 570"
            strokeOpacity=".16"
            strokeWidth="2"
          />
          <rect
            x="700"
            y="330"
            width="200"
            height="180"
            strokeOpacity=".45"
            strokeWidth="3"
          />
          <rect
            x="610"
            y="280"
            width="380"
            height="280"
            strokeOpacity=".28"
            strokeWidth="2.5"
          />
          <rect
            x="500"
            y="214"
            width="600"
            height="412"
            strokeOpacity=".18"
            strokeWidth="2"
          />
          <rect
            x="380"
            y="140"
            width="840"
            height="560"
            strokeOpacity=".1"
            strokeWidth="2"
          />
          <rect
            x="240"
            y="60"
            width="1120"
            height="720"
            strokeOpacity=".06"
            strokeWidth="2"
          />
          <circle
            className="ef-spin"
            cx="800"
            cy="420"
            r="176"
            strokeWidth="3"
            strokeOpacity=".55"
            strokeDasharray="130 46 26 46"
          />
          <circle
            cx="800"
            cy="420"
            r="140"
            strokeWidth="5"
            strokeOpacity=".8"
          />
        </g>
        <circle
          cx="800"
          cy="420"
          r="82"
          fill="#0b0a0e"
          stroke="currentColor"
          strokeWidth="3"
        />
        <ellipse
          cx="800"
          cy="420"
          rx="52"
          ry="28"
          fill="currentColor"
          opacity=".9"
        />
        <circle cx="800" cy="420" r="14" fill="#07070b" />
        <circle cx="800" cy="420" r="5" fill="#fff6df" />
        <g fill="currentColor">
          <rect x="398" y="690" width="18" height="120" opacity=".32" />
          <rect x="1184" y="690" width="18" height="120" opacity=".32" />
          <rect x="430" y="736" width="10" height="74" opacity=".2" />
          <rect x="1160" y="736" width="10" height="74" opacity=".2" />
        </g>
      </svg>
    );
  if (id === "silent_reset")
    return (
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="ef-zero-glow" cx="68%" cy="44%" r="52%">
            <stop offset="0" stopColor="currentColor" stopOpacity=".34" />
            <stop offset=".5" stopColor="currentColor" stopOpacity=".07" />
            <stop offset="1" stopColor="#050508" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="ef-zero-line"
            x1="0"
            y1="0"
            x2="1600"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="currentColor" stopOpacity=".05" />
            <stop offset=".42" stopColor="currentColor" stopOpacity=".65" />
            <stop offset=".7" stopColor="currentColor" stopOpacity=".35" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".06" />
          </linearGradient>
        </defs>
        <rect width="1600" height="900" fill="#050508" />
        <rect width="1600" height="900" fill="url(#ef-zero-glow)" />
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          <circle
            cx="1090"
            cy="392"
            r="168"
            strokeWidth="3"
            strokeOpacity=".45"
            strokeDasharray="104 58 34 86"
          />
          <circle
            className="ef-spin"
            cx="1090"
            cy="392"
            r="248"
            strokeWidth="2"
            strokeOpacity=".22"
            strokeDasharray="30 110 62 128"
          />
        </g>
        <g stroke="currentColor" strokeLinecap="round" strokeWidth="3">
          <line x1="1090" y1="160" x2="1090" y2="92" strokeOpacity=".5" />
          <line x1="1090" y1="624" x2="1090" y2="692" strokeOpacity=".35" />
          <line x1="858" y1="392" x2="790" y2="392" strokeOpacity=".45" />
          <line x1="1322" y1="392" x2="1390" y2="392" strokeOpacity=".28" />
          <line x1="926" y1="228" x2="878" y2="180" strokeOpacity=".4" />
          <line x1="1254" y1="556" x2="1302" y2="604" strokeOpacity=".3" />
        </g>
        <circle
          cx="1090"
          cy="392"
          r="88"
          fill="#010102"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <circle
          cx="1090"
          cy="392"
          r="56"
          fill="#000"
          stroke="currentColor"
          strokeOpacity=".3"
          strokeWidth="2"
        />
        <circle
          className="ef-blink"
          cx="1090"
          cy="392"
          r="5"
          fill="currentColor"
        />
        <polyline
          points="0,744 832,744 862,744 874,706 888,780 902,744 1600,744"
          fill="none"
          stroke="url(#ef-zero-line)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <g fill="currentColor" opacity=".1">
          <rect x="120" y="812" width="70" height="14" />
          <rect x="206" y="812" width="70" height="14" />
          <rect x="292" y="812" width="70" height="14" />
          <rect x="378" y="812" width="70" height="14" />
          <rect x="464" y="812" width="70" height="14" />
          <rect x="550" y="812" width="70" height="14" />
          <rect x="636" y="812" width="70" height="14" />
          <rect x="722" y="812" width="70" height="14" />
          <rect x="808" y="812" width="70" height="14" />
          <rect x="894" y="812" width="70" height="14" />
          <rect x="980" y="812" width="70" height="14" />
          <rect x="1066" y="812" width="70" height="14" />
          <rect x="1152" y="812" width="70" height="14" />
        </g>
      </svg>
    );
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ef-rebirth-glow" cx="70%" cy="44%" r="56%">
          <stop offset="0" stopColor="currentColor" stopOpacity=".4" />
          <stop offset=".5" stopColor="currentColor" stopOpacity=".1" />
          <stop offset="1" stopColor="#04080d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="#04080d" />
      <rect width="1600" height="900" fill="url(#ef-rebirth-glow)" />
      <g fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2">
        <circle cx="1120" cy="404" r="300" strokeDasharray="2 14" />
        <circle cx="1120" cy="404" r="470" strokeDasharray="2 22" />
      </g>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeOpacity=".42"
        strokeLinecap="round"
      >
        <path d="M1120 404L1008 322M1120 404L1246 348M1120 404L1190 528" />
        <path d="M1008 322L902 236M1008 322L868 520" />
        <path d="M1246 348L1344 230M1246 348L1432 432" />
        <path d="M1190 528L1302 640M1190 528L1030 690" />
        <path d="M902 236L812 152M1344 230L1466 142M868 520L772 612M1302 640L1030 690" />
      </g>
      <g fill="currentColor">
        <circle className="ef-breathe" cx="1120" cy="404" r="14" />
        <circle cx="1008" cy="322" r="8" />
        <circle className="ef-breathe" cx="1246" cy="348" r="9" />
        <circle cx="1190" cy="528" r="8" />
        <circle cx="902" cy="236" r="6" opacity=".8" />
        <circle cx="1344" cy="230" r="7" />
        <circle cx="1432" cy="432" r="6" opacity=".85" />
        <circle className="ef-breathe" cx="1302" cy="640" r="8" />
        <circle cx="1030" cy="690" r="7" />
        <circle cx="868" cy="520" r="6" opacity=".85" />
        <circle cx="812" cy="152" r="5" opacity=".7" />
        <circle cx="1466" cy="142" r="4" opacity=".6" />
        <circle cx="772" cy="612" r="4" opacity=".55" />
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
  const [name, signal, text] = endings[id];
  const [art, setArt] = useState(0);
  const sources =
    id === "rebirth"
      ? ["/endings/free.png", "/memories/02.jpg"]
      : [
          "/endings/" +
            { solitary: "control", silent_reset: "zero", echo_ghost: "echo" }[
              id
            ] +
            ".png",
        ];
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
      <div className="ending-art" aria-hidden="true">
        {art < sources.length ? (
          <>
            <EndingFallback id={id} />
            <img
              key={sources[art]}
              alt=""
              src={sources[art]}
              onLoad={(e) => e.currentTarget.classList.add("loaded")}
              onError={() => setArt(art + 1)}
            />
          </>
        ) : (
          <EndingFallback id={id} />
        )}
      </div>
      <header>
        <span className="tint">AETHER / {signal}</span>
        <span>SESSÃO ENCERRADA</span>
      </header>
      <div className="content">
        <h1>{name}</h1>
        <p>{text}</p>
        <p className="my-4 text-amber-200">
          {id === "rebirth"
            ? "Kai e Íris abrem a rede às outras consciências."
            : id === "silent_reset"
              ? count(log.burned) +
                " setores em sobrecarga. Canal de apoio perdido."
              : id === "echo_ghost"
                ? "Uma cópia atravessou o canal. A outra continua na rede."
                : "Apenas uma assinatura cruzou a ponte."}
        </p>
        <dl className="session-stats">
          <div>
            <dt>Registros</dt>
            <dd>{count(log.saved)}</dd>
          </div>
          <div>
            <dt>Sobrecargas</dt>
            <dd>{count(log.burned)}</dd>
          </div>
          <div>
            <dt>Reinícios</dt>
            <dd>{log.metrics.deaths}</dd>
          </div>
        </dl>
        <div className="ui-actions">
          <button
            className="ui-button primary"
            ref={primary}
            aria-keyshortcuts="R"
            onClick={restart}
          >
            Jogar novamente <kbd>R</kbd>
          </button>
          <button
            className="ui-button"
            aria-keyshortcuts="Escape"
            onClick={menu}
          >
            Menu principal <kbd>Esc</kbd>
          </button>
        </div>
      </div>
    </section>
  );
}
