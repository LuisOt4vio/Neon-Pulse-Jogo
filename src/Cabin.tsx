import { useState } from "react";
import { Radio } from "lucide-react";
import { memories, unlocked } from "./game/memories";
import type { HUD } from "./game/GameScene";
import "./cabin.css";

export default function Cabin({ ui }: { ui: HUD }) {
  const floor = ui.floor,
    entry = memories[floor],
    blank = !unlocked(entry, ui.evidence),
    echo = ui.speaker === "THE ECHO";
  const [failed, fail] = useState("");
  const final = ui.transfer > 0.61 ? ui.ending : null;
  const status = blank ? "ARQUIVO INDISPONÍVEL" : entry.title;
  return (
    <div className="cabin" aria-hidden="true">
      <svg
        className="lift-room"
        viewBox="0 0 1200 720"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="steel">
            <stop stopColor="#040910" />
            <stop offset=".4" stopColor="#283b49" />
            <stop offset=".54" stopColor="#122533" />
            <stop offset="1" stopColor="#03090f" />
          </linearGradient>
          <linearGradient id="bar" x2="0" y2="1">
            <stop stopColor="#040910" />
            <stop offset=".25" stopColor="#81a7b5" />
            <stop offset=".4" stopColor="#314552" />
            <stop offset=".87" stopColor="#060d14" />
            <stop offset="1" stopColor="#1a3546" />
          </linearGradient>
          <radialGradient id="rear">
            <stop stopColor="#427785" />
            <stop offset="1" stopColor="#09121c" />
          </radialGradient>
          <pattern
            id="grate"
            width="8"
            height="7"
            patternUnits="userSpaceOnUse"
          >
            <rect width="8" height="7" fill="#182833" />
            <path d="M0 2h6" stroke="#04080c" strokeWidth="4" />
          </pattern>
          <pattern
            id="hazard"
            width="22"
            height="16"
            patternTransform="skewX(-34)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="10" height="16" fill="#ab7741" />
          </pattern>
          <g id="bulkhead">
            <path fill="url(#steel)" d="M0 0L310 101V551L0 720Z" />
            <path
              fill="#02060a"
              stroke="#435863"
              strokeWidth="2"
              d="M-5 50L184 100V538L-5 618Z"
            />
            <path fill="url(#grate)" d="M192 116L212 121V513L192 523Z" />
            <path
              fill="url(#steel)"
              stroke="#3b5361"
              d="M233 64L283 77V578L233 604Z"
            />
            <path stroke="#000" strokeWidth="14" d="M260 107V524" />
            <path
              stroke="#77eeee"
              strokeWidth="4"
              d="M260 118V206M260 220V379M260 396V490"
            />
            <path fill="url(#bar)" d="M-5 508L232 440V454L-5 539Z" />
            <path fill="url(#bar)" d="M-5 559L232 468V477L-5 575Z" />
            <path
              fill="#07101a"
              stroke="#2e4958"
              d="M86 79L116 86V460L86 471Z"
            />
            <path fill="url(#hazard)" d="M86 388L116 382V428L86 437Z" />
            {Array.from({ length: 6 }, (_, i) => (
              <path key={i} stroke="#243c4a" d={`M301 ${115 + i * 73}H899`} />
            ))}
          </g>
        </defs>
        <path fill="url(#rear)" d="M0 0H1200V720H0Z" />
        <path
          fill="#030b10"
          d="M0 0H1200L912 99H288ZM0 720H1200L910 540H290Z"
        />
        {Array.from({ length: 13 }, (_, i) => (
          <path
            key={i}
            stroke="#1d3440"
            d={`M${i * 100} 0L${300 + i * 50} 99M${i * 100} 720L${300 + i * 50} 540`}
          />
        ))}
        <path fill="url(#bar)" d="M280 63H920V102H280ZM281 511H919V546H281Z" />
        <path fill="#b4fbff" d="M421 85H779L761 91H439Z" />
        <use href="#bulkhead" />
        <use href="#bulkhead" transform="translate(1200 0) scale(-1 1)" />
      </svg>
      <div className="lift-doors" />
      <div className="shaft left" />
      <div className="shaft right" />
      <div className="lift-panel">
        {Array.from({ length: 7 }, (_, i) => (
          <i key={i} data-on={i === floor}>
            {i + 1}
          </i>
        ))}
      </div>
      <div className="monitor">
        <div
          className="lift-feed"
          data-cut={echo || ui.msg.includes("RESET")}
          data-blank={blank}
        >
          {blank ? (
            <div className="snow">
              <strong>MEMÓRIA CORROMPIDA // SINAL NÃO COLETADO</strong>
            </div>
          ) : failed === entry.id ? (
            <div className="snow">
              <Radio size={56} />
            </div>
          ) : (
            <img
              key={entry.id}
              src={entry.imagePath}
              alt=""
              onError={() => fail(entry.id)}
            />
          )}
          <div className="sweep" />
          {!blank && floor === 6 && final && (
            <div className="uplinks" data-end={final}>
              {Array.from({ length: 7 }, (_, i) => (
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
          <div className="feed-id">
            <b>●　{status}</b>
            <span>AE–0{floor + 1}</span>
          </div>
          <svg
            viewBox="0 0 480 65"
            preserveAspectRatio="none"
            className="scope"
          >
            <path
              d={
                blank || final === "silent_reset"
                  ? "M0 40H480"
                  : "M0 40H68L77 29L82 40H91L98 4L106 59L111 40H136L141 33L145 40H230L240 30L247 40H252L258 7L267 57L273 40H289L294 33L300 40H382L391 30L398 40H403L409 6L418 60L424 40H480"
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
