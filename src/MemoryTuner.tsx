import { useEffect, useRef, type WheelEvent as RWheel } from "react";
import { Key, Tape, speakerName } from "./Marks";
import type { TuneView } from "./game/hud";
import { garble, LOCK_AT, LOCK_TIME } from "./game/tuner";

type Control = "a-" | "a+" | "b-" | "b+";
type Live = {
  a: number;
  b: number;
  ta: number;
  tb: number;
  match: number;
  lock: number;
};
type Props = {
  view: TuneView;
  denied: boolean;
  onHold: (control: Control, on: boolean) => void;
  onNudge: (control: "a" | "b", steps: number) => void;
  live: () => Live | null;
};

const TAU = Math.PI * 2;
const wave = (x: number, f: number, phase: number) =>
  Math.sin(TAU * x * (1.5 + 3 * f) + TAU * phase);

/** Botão de segurar: solta mesmo se o ponteiro sair do botão. */
function Hold({
  control,
  label,
  onHold,
}: {
  control: Control;
  label: string;
  onHold: Props["onHold"];
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onHold(control, true);
      }}
      onPointerUp={() => onHold(control, false)}
      onPointerCancel={() => onHold(control, false)}
      onLostPointerCapture={() => onHold(control, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {control.endsWith("-") ? "◀" : "▶"}
    </button>
  );
}

/**
 * Sintonia da memória: osciloscópio com a onda do sinal (tracejada) e a do
 * jogador, dois botões giratórios e o texto da memória saindo do chiado.
 * Desenhado por requestAnimationFrame lendo a cena: o React não redesenha.
 */
export default function MemoryTuner({
  view,
  denied,
  onHold,
  onNudge,
  live,
}: Props) {
  const screen = useRef<HTMLCanvasElement>(null);
  const knobA = useRef<HTMLSpanElement>(null);
  const knobB = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const meter = useRef<HTMLElement>(null);
  const { done } = view;
  useEffect(() => {
    const canvas = screen.current!;
    const ctx = canvas.getContext("2d")!;
    let frame = 0,
      shown = "";
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const l = live();
      if (!l) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(canvas.clientWidth * dpr),
        h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const m = done ? 1 : l.match;
      // Fósforo: o quadro anterior apaga devagar (rastro de CRT).
      ctx.fillStyle = "rgba(6,9,6,0.55)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(130,150,110,0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 10; i++) {
        ctx.moveTo((w * i) / 10, 0);
        ctx.lineTo((w * i) / 10, h);
      }
      for (let i = 1; i < 4; i++) {
        ctx.moveTo(0, (h * i) / 4);
        ctx.lineTo(w, (h * i) / 4);
      }
      ctx.stroke();
      const amp = h * 0.32,
        mid = h / 2;
      // Onda do sinal: fantasma tracejado.
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      ctx.strokeStyle = "rgba(214,222,186,0.5)";
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3 * dpr) {
        const y = mid - wave(x / w, l.ta, l.tb) * amp;
        if (x) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // Onda do jogador: viva, com chiado proporcional à falta de sintonia.
      const noise = (1 - m) * amp * 0.75;
      const t = now / 1000;
      ctx.strokeStyle =
        denied && !done ? "#e0483d" : m >= LOCK_AT ? "#eef5d2" : "#a9c77e";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 8 * dpr;
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2 * dpr) {
        const u = x / w;
        const jitter =
          noise *
          (Math.sin(u * 173 + t * 41) * Math.sin(u * 59 - t * 17) +
            (Math.random() - 0.5) * 0.6);
        const y = mid - wave(u, l.a, l.b) * amp + jitter;
        if (x) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Linhas de varredura.
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      for (let y = 0; y < h; y += 3 * dpr) ctx.fillRect(0, y, w, dpr);
      knobA.current?.style.setProperty("--turn", `${-135 + l.a * 270}deg`);
      knobB.current?.style.setProperty("--turn", `${-135 + l.b * 270}deg`);
      const lock = done ? 1 : l.lock / LOCK_TIME;
      bar.current?.style.setProperty("--lock", String(lock));
      meter.current?.style.setProperty("--match", String(m));
      const k = done
        ? 1
        : Math.max(Math.min(1, Math.max(0, (m - 0.35) / 0.5)), lock);
      const next = garble(view.text, k, Math.floor(t * 9));
      if (next !== shown && text.current) {
        shown = next;
        text.current.textContent = next;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [live, done, denied, view.text]);
  const wheel = (control: "a" | "b") => (e: RWheel) =>
    onNudge(control, e.deltaY < 0 ? 1 : -1);
  return (
    <div className="machine-layer">
      <article
        className="machine tuner"
        role="dialog"
        aria-label="Sintonia da memória"
        data-denied={denied && !done}
        data-done={done}
      >
        <header>
          <Tape>Voz de {speakerName(view.speaker)}</Tape>
        </header>
        <p className="machine-status" role="status">
          {done
            ? "Memória recuperada."
            : denied
              ? "Perdeu o sinal. O chiado chamou o monstro."
              : "Gire os botões até a sua onda cobrir a tracejada. Segure ali."}
        </p>
        <div className="crt">
          <canvas ref={screen} aria-hidden="true" />
          <i className="signal" ref={meter} aria-hidden="true" />
        </div>
        <p className="tuner-text" ref={text} aria-live="off">
          {garble(view.text, done ? 1 : 0)}
        </p>
        <div className="tuner-controls">
          <div className="knob-group" onWheel={wheel("a")}>
            <Hold control="a-" label="Abrir a onda" onHold={onHold} />
            <span className="knob" ref={knobA} aria-hidden="true" />
            <Hold control="a+" label="Apertar a onda" onHold={onHold} />
            <small>
              Largura <Key>A</Key> <Key>D</Key>
            </small>
          </div>
          <div className="lock" aria-label="Quanto do sinal já firmou">
            <i ref={bar} />
          </div>
          <div className="knob-group" onWheel={wheel("b")}>
            <Hold control="b-" label="Onda para trás" onHold={onHold} />
            <span className="knob" ref={knobB} aria-hidden="true" />
            <Hold control="b+" label="Onda para a frente" onHold={onHold} />
            <small>
              Posição <Key>S</Key> <Key>W</Key>
            </small>
          </div>
        </div>
        <footer>
          <span>
            <Key>Esc</Key> Sair
          </span>
        </footer>
      </article>
    </div>
  );
}
