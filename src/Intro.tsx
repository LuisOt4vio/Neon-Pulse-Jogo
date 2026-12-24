import { keyName, prefs } from "./game/settings";
import type { Dialogue } from "./game/dialogue";
import { useLayoutEffect, useRef } from "react";
import { shots, type IntroClock } from "./game/prologue";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Tomada em que a tela fica preta e o sistema troca de sessão. */
const SWAP = 4;

/**
 * Sobreposição da abertura. A imagem é o próprio jogo em 3D, atrás; aqui ficam
 * legenda, tela preta, pálpebras e o registro das sessões.
 */
export default function Intro({
  clock,
  dialogue,
}: {
  clock: IntroClock;
  dialogue: Dialogue;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = root.current!,
      label = host.querySelector("b")!,
      line = host.querySelector("strong")!,
      bar = host.querySelector<HTMLElement>(".skip-intro i")!,
      rows = host.querySelectorAll<HTMLElement>(".intro-log li");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0,
      last = -1,
      typed = -1;
    function paint() {
      raf = requestAnimationFrame(paint);
      const i = Math.max(clock.shot, 0),
        shot = shots[i],
        t = Math.max(0, clock.elapsed - shot.start);
      if (i !== last) {
        host.dataset.shot = String(i);
        label.textContent = shot.speaker;
        last = i;
        typed = -1;
      }
      const chars = calm.matches
        ? shot.line.length
        : clock.shot < 0
          ? 0
          : dialogue.snapshot();
      if (chars !== typed) {
        line.textContent = shot.line.slice(0, chars);
        typed = chars;
      }
      bar.style.transform = "scaleX(" + clamp(clock.hold) + ")";
      host.style.setProperty("--black", clock.black.toFixed(3));
      host.style.setProperty("--lids", clock.lids.toFixed(3));
      // As linhas do registro entram uma a uma; a sétima só no fim.
      rows.forEach((row, n) => {
        const on = i === SWAP && t > (n < 6 ? 0.5 + n * 0.16 : 3.1);
        if (row.classList.contains("on") !== on) row.classList.toggle("on", on);
      });
      const help = i === shots.length - 1 && t > 5.2;
      if (host.classList.contains("instructions") !== help)
        host.classList.toggle("instructions", help);
    }
    paint();
    return () => cancelAnimationFrame(raf);
  }, [clock, dialogue]);
  return (
    <div className="intro" ref={root}>
      <div className="intro-lids" aria-hidden="true" />
      <div className="intro-tape">
        REGISTRO RECUPERADO <span>SESSÃO 06</span>
      </div>
      <ol className="intro-log" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <li key={n}>
            SESSÃO 0{n} <span>ENCERRADA</span>
          </li>
        ))}
        <li className="next">
          SESSÃO 07 <span>INICIADA</span>
        </li>
      </ol>
      <div className="intro-line">
        <b />
        <strong />
      </div>
      <div className="intro-controls">
        <strong>
          [{keyName(prefs().keys.KeyF)}] Lanterna　 [
          {keyName(prefs().keys.ShiftLeft)}] Correr　 [
          {keyName(prefs().keys.KeyC)}] Passo furtivo　 [Segure Tab] Croqui
        </strong>
      </div>
      <div className="skip-intro">
        CLIQUE PARA AVANÇAR　·　SEGURE ESPAÇO PARA PULAR
        <i />
      </div>
    </div>
  );
}
