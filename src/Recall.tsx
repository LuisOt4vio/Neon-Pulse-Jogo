import { calmed } from "./calm";
import { useLayoutEffect, useRef } from "react";
import { Key, Tape, speakerName } from "./Marks";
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
      said = host.querySelector(".said")!,
      rest = host.querySelector(".pending")!,
      bar = host.querySelector<HTMLElement>(".skip-intro i")!;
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
        clock.shot < 0 ? 0 : calmed() ? shot.line.length : dialogue.snapshot();
      if (chars !== typed) {
        said.textContent = shot.line.slice(0, chars);
        rest.textContent = shot.line.slice(chars);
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
      <i className="recall-flash" aria-hidden="true" />
      <Tape className="intro-tape">{entry.title}</Tape>
      <div className="intro-line">
        <b>{speakerName(reel.eyes)}</b>
        <strong>
          <span className="said" />
          <span className="pending" />
        </strong>
      </div>
      <div className="skip-intro">
        Clique para avançar. Segure <Key>Espaço</Key> para pular.
        <i />
      </div>
    </div>
  );
}
