import { useEffect, useRef } from "react";
import { calmed } from "./calm";
import { benches, type BenchKind, type Hands } from "./game/benchArt";
import { BENCH } from "./game/benchTools";
import type { Board } from "./game/taskRun";

/** Bancada de uma task: desenho vivo que se pega e arrasta com o ponteiro. */
export default function Bench({
  kind,
  label,
  board,
  hands,
}: {
  kind: BenchKind;
  label: string;
  board: () => { board: Board; now: number };
  hands: Hands;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!,
      p = el.getContext("2d")!,
      bench = benches[kind](hands, calmed());
    let frame = 0,
      last = performance.now(),
      held = false;
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return [
        ((e.clientX - r.left) / r.width) * BENCH.w,
        ((e.clientY - r.top) / r.height) * BENCH.h,
      ] as const;
    };
    const cursor = (x: number, y: number) =>
      (el.style.cursor = bench.over(x, y)
        ? held
          ? "grabbing"
          : "grab"
        : "default");
    const down = (e: PointerEvent) => {
      if (e.button) return;
      e.preventDefault();
      held = true;
      el.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      bench.down?.(x, y);
      cursor(x, y);
    };
    const move = (e: PointerEvent) => {
      const [x, y] = at(e);
      // O navegador junta movimentos rápidos; a manivela precisa de todos.
      if (held)
        for (const q of e.getCoalescedEvents?.() ?? []) bench.move?.(...at(q));
      bench.move?.(x, y);
      cursor(x, y);
    };
    const up = (e: PointerEvent) => {
      if (!held) return;
      held = false;
      const [x, y] = at(e);
      bench.up?.(x, y);
      cursor(x, y);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("lostpointercapture", up);
    const draw = (time: number) => {
      const scale =
          (el.clientWidth / BENCH.w) * Math.min(2, window.devicePixelRatio),
        w = Math.max(1, Math.round(BENCH.w * scale)),
        h = Math.max(1, Math.round(BENCH.h * scale));
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      p.setTransform(scale, 0, 0, scale, 0, 0);
      const live = board();
      if (live.board.kind === kind && scale > 0)
        bench.draw(p, live.board, live.now, dt);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("lostpointercapture", up);
    };
  }, [kind, board, hands]);
  return (
    <canvas ref={canvas} className="bench" role="img" aria-label={label} />
  );
}
