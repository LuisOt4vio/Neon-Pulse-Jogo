import { useLayoutEffect, useRef } from "react";
import type { Dialogue } from "./game/dialogue";
import { memories } from "./game/memories";
import { reels, type RecallClock } from "./game/recall";

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Sobreposição das memórias vistas no elevador. A cena é 3D, no canvas; aqui
 * ficam legenda, cortes para o preto e a etiqueta da fita. Usa o mesmo visual
 * da abertura (.intro).
 */
export default function Recall({
  clock,
  dialogue,
}: {
  clock: RecallClock;
  dialogue: Dialogue;
}) {
  const root = useRef<HTMLDivElement>(null),
    reel = reels[clock.floor],
    entry = memories[clock.floor];
  useLayoutEffect(() => {
    const host = root.current!,
      line = host.querySelector("strong")!,
      bar = host.querySelector<HTMLElement>(".skip-intro i")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0,
      last = -2,
      typed = -1;
    function paint() {
      raf = requestAnimationFrame(paint);
      const shot = reel.shots[Math.max(clock.shot, 0)];
      if (clock.shot !== last) {
        last = clock.shot;
        typed = -1;
      }
      const chars =
        clock.shot < 0
          ? 0
          : calm.matches
            ? shot.line.length
            : dialogue.snapshot();
      if (chars !== typed) {
        line.textContent = shot.line.slice(0, chars);
        typed = chars;
      }
      bar.style.transform = "scaleX(" + clamp(clock.hold) + ")";
      host.style.setProperty("--black", clock.black.toFixed(3));
      host.style.setProperty("--flash", clock.flash.toFixed(3));
    }
    paint();
    return () => cancelAnimationFrame(raf);
  }, [clock, dialogue, reel]);
  return (
    <div className="intro recall" data-memory={clock.floor + 1} ref={root}>
      <div className="intro-tape">
        MEMÓRIA RECUPERADA <span>{entry.title}</span>
        <small>AE-0{clock.floor + 1}</small>
      </div>
      <div className="intro-line">
        <b>{reel.eyes}</b>
        <strong />
      </div>
      <div className="skip-intro">
        CLIQUE PARA AVANÇAR　·　SEGURE ESPAÇO PARA PULAR
        <i />
      </div>
    </div>
  );
}
