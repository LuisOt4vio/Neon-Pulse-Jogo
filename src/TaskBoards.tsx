import { useEffect, useRef, useState } from "react";
import { affected, type Breakers } from "./game/breakers";
import type { Valve } from "./game/valve";
import type { Board } from "./game/taskRun";

/** Disjuntores: lâmpada de vidro em cima, alavanca embaixo. */
export function BreakersBoard({
  breakers,
  onInput,
}: {
  breakers: Breakers;
  onInput: (i: number) => void;
}) {
  const [hover, setHover] = useState(-1);
  const n = breakers.on.length;
  const hint = hover >= 0 ? affected(n, hover) : [];
  return (
    <div className="breaker-board">
      <div className="breaker-bus" aria-hidden="true" />
      {breakers.on.map((on, i) => (
        <div
          key={i}
          className="breaker"
          data-on={on}
          data-hint={hint.includes(i)}
        >
          <i className="glass" aria-hidden="true" />
          <button
            type="button"
            aria-label={`Chave ${i + 1} ${on ? "verde" : "vermelha"}`}
            aria-pressed={on}
            onClick={() => onInput(i)}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(-1)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(-1)}
          >
            <span className="lever" />
          </button>
          <small>{i + 1}</small>
        </div>
      ))}
    </div>
  );
}

// Manômetro: 240° de escala, de −120° a +120°.
const SWEEP = 240;
const angle = (p: number) => -SWEEP / 2 + SWEEP * Math.min(1, Math.max(0, p));
function arc(from: number, to: number, r: number) {
  const pt = (a: number) => {
    const t = ((a - 90) * Math.PI) / 180;
    return `${50 + r * Math.cos(t)} ${50 + r * Math.sin(t)}`;
  };
  return `M ${pt(angle(from))} A ${r} ${r} 0 ${angle(to) - angle(from) > 180 ? 1 : 0} 1 ${pt(angle(to))}`;
}

/** Válvula: manômetros com vidro e faixa verde; bomba de segurar. */
export function ValveBoard({
  valve,
  live,
  onHold,
}: {
  valve: Valve;
  live: () => { board: Board };
  onHold: (on: boolean) => void;
}) {
  const needle = useRef<SVGGElement>(null);
  const current = valve.gauge;
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const { board } = live(),
        p = board.kind === "valve" ? board.valve.p : 0;
      needle.current?.setAttribute(
        "transform",
        `rotate(${angle(p) + Math.sin(performance.now() / 37) * p * 1.6} 50 50)`,
      );
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [live, current]);
  return (
    <div className="valve-board">
      <div className="gauges">
        {valve.bands.map((c, g) => (
          <svg
            key={g}
            viewBox="0 0 100 100"
            className="gauge"
            data-state={
              g < current ? "locked" : g === current ? "live" : "wait"
            }
            aria-label={`Manômetro ${g + 1}`}
          >
            <circle className="bezel" cx="50" cy="50" r="48" />
            <circle className="dial" cx="50" cy="50" r="42" />
            <path className="track" d={arc(0, 1, 34)} />
            <path
              className="band"
              d={arc(c - valve.half, c + valve.half, 34)}
            />
            <path className="danger" d={arc(0.9, 1, 34)} />
            {Array.from({ length: 11 }, (_, k) => (
              <line
                key={k}
                className="tick"
                x1="50"
                y1="12"
                x2="50"
                y2={k % 5 ? 17 : 20}
                transform={`rotate(${angle(k / 10)} 50 50)`}
              />
            ))}
            <g
              ref={g === current ? needle : undefined}
              transform={`rotate(${angle(g < current ? c : 0)} 50 50)`}
            >
              <path className="needle" d="M49 52 L50 16 L51 52 Z" />
            </g>
            <circle className="hub" cx="50" cy="50" r="5" />
            <ellipse className="shine" cx="38" cy="30" rx="22" ry="12" />
          </svg>
        ))}
      </div>
      <button
        type="button"
        className="pump"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          onHold(true);
        }}
        onPointerUp={() => onHold(false)}
        onPointerCancel={() => onHold(false)}
        onLostPointerCapture={() => onHold(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        Segure para bombear <kbd>Espaço</kbd>
      </button>
    </div>
  );
}
