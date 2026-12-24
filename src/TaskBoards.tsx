import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Wires } from "./game/tasks";
import { affected, type Breakers } from "./game/breakers";
import { lampPalette, type Sequence } from "./game/sequence";
import type { Valve } from "./game/valve";

const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");

/** Fios: pontas numeradas à esquerda, terminais à direita, curvas ligadas. */
export function WiresBoard({
  wires,
  onInput,
}: {
  wires: Wires;
  onInput: (i: number, side: "left" | "right") => void;
}) {
  const n = wires.colors.length;
  // Cor que cada terminal da direita espera.
  const right = Array.from(
    { length: n },
    (_, j) => wires.colors[wires.order.indexOf(j)],
  );
  const row = (i: number) => ((i + 0.5) / n) * 100;
  return (
    <div className="wire-board">
      <div className="wire-col">
        {wires.colors.map((c, i) => (
          <button
            key={i}
            type="button"
            data-picked={wires.pick === i}
            data-linked={wires.linked[i]}
            style={{ "--wire": hex(c) } as CSSProperties}
            onClick={() => onInput(i, "left")}
            aria-label={`Fio ${i + 1}`}
          >
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {wires.colors.map((c, i) =>
          wires.linked[i] ? (
            <path
              key={i}
              d={`M0 ${row(i)} C 45 ${row(i)}, 55 ${row(wires.order[i])}, 100 ${row(wires.order[i])}`}
              stroke={hex(c)}
            />
          ) : wires.pick === i ? (
            <path
              key={i}
              className="dangling"
              d={`M0 ${row(i)} C 20 ${row(i)}, 30 ${row(i) + 9}, 40 ${row(i) + 12}`}
              stroke={hex(c)}
            />
          ) : null,
        )}
      </svg>
      <div className="wire-col">
        {right.map((c, j) => (
          <button
            key={j}
            type="button"
            data-linked={wires.order.some((o, i) => o === j && wires.linked[i])}
            style={{ "--wire": hex(c) } as CSSProperties}
            onClick={() => onInput(j, "right")}
            aria-label={`Terminal ${j + 1}`}
          >
            <span>{j + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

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

const SHAPES = ["circle", "triangle", "square", "diamond"] as const;

/** Sequenciador: quatro lâmpadas de vidro 2×2 com número e forma. */
export function SequenceBoard({
  sequence,
  lit,
  onInput,
}: {
  sequence: Sequence;
  lit: number;
  onInput: (i: number) => void;
}) {
  const showing = sequence.phase === "show";
  const length = sequence.rounds[sequence.round] ?? sequence.pattern.length;
  return (
    <div className="sequence-board" data-phase={sequence.phase}>
      <div className="lamps">
        {lampPalette.map((c, i) => (
          <button
            key={i}
            type="button"
            data-lit={lit === i}
            data-shape={SHAPES[i]}
            disabled={showing}
            style={{ "--lamp": hex(c) } as CSSProperties}
            onClick={() => onInput(i)}
            aria-label={`Lâmpada ${i + 1}`}
          >
            <i aria-hidden="true" />
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      <div className="sequence-readout" role="status">
        <b>
          {showing ? "OBSERVE" : sequence.phase === "done" ? "OK" : "REPITA"}
        </b>
        <span className="steps" aria-label={`${sequence.input} de ${length}`}>
          {Array.from({ length }, (_, k) => (
            <i key={k} data-on={!showing && k < sequence.input} />
          ))}
        </span>
        <small>
          RODADA {sequence.round + 1}/{sequence.rounds.length}
        </small>
      </div>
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
  live: () => { pressure: number } | null;
  onHold: (on: boolean) => void;
}) {
  const needle = useRef<SVGGElement>(null);
  const current = valve.gauge;
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const p = live()?.pressure ?? 0;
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
        <span>BOMBA</span>
        <small>SEGURE [ESPAÇO]</small>
      </button>
    </div>
  );
}
