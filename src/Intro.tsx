import { calmed } from "./calm";
import { keyName, prefs } from "./game/settings";
import type { Dialogue } from "./game/dialogue";
import { useLayoutEffect, useRef } from "react";
import { Key, Tape, speakerName } from "./Marks";
import { shots, type IntroClock } from "./game/prologue";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Tomada em que a tela fica preta e o sistema troca de sessão. */
const SWAP = 5;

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
      said = host.querySelector(".said")!,
      rest = host.querySelector(".pending")!,
      bar = host.querySelector<HTMLElement>(".skip-intro i")!,
      rows = host.querySelectorAll<HTMLElement>(".intro-log li");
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
        label.textContent = speakerName(shot.speaker);
        last = i;
        typed = -1;
      }
      const chars = calmed()
        ? shot.line.length
        : clock.shot < 0
          ? 0
          : dialogue.snapshot();
      if (chars !== typed) {
        said.textContent = shot.line.slice(0, chars);
        rest.textContent = shot.line.slice(chars);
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
      <Tape className="intro-tape">Sessão 06</Tape>
      <ol className="intro-log" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <li key={n}>
            <span>Sessão 0{n}</span>
          </li>
        ))}
        <li className="next">
          <span>Sessão 07</span>
        </li>
      </ol>
      <div className="intro-line">
        <b />
        <strong>
          <span className="said" />
          <span className="pending" />
        </strong>
      </div>
      <p className="intro-controls">
        <span>
          <Key>{keyName(prefs().keys.KeyF)}</Key> Lanterna
        </span>
        <span>
          <Key>{keyName(prefs().keys.ShiftLeft)}</Key> Correr
        </span>
        <span>
          <Key>{keyName(prefs().keys.KeyC)}</Key> Andar em silêncio
        </span>
        <span>
          <Key>Tab</Key> Ver o mapa
        </span>
      </p>
      <div className="skip-intro">
        Clique para avançar. Segure <Key>Espaço</Key> para pular.
        <i />
      </div>
    </div>
  );
}
