import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import type { Dialogue } from "./game/dialogue";

/** Tecla do teclado, sempre desenhada igual em todas as telas. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>;
}

/** Tira de esparadrapo escrita à caneta: é a Kai anotando. */
export function Tape({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={"tape " + className}>{children}</span>;
}

// Quatro riscos em pé e um atravessado, cada um torto do seu jeito.
const lean = (n: number, k: number) => Math.sin(n * 12.9898 + k * 78.233);
function stroke(i: number) {
  const n = i % 5,
    a = lean(i, 1) * 1.8,
    b = lean(i, 2) * 1.8,
    c = lean(i, 3) * 2.2;
  if (n === 4) return `M1 ${29 + a} C14 ${24 + c}, 30 ${15 - c}, 45 ${8 + b}`;
  const x = 7 + n * 10;
  return `M${x + a} ${4 + b} C${x + c} 14, ${x - c} 25, ${x + b} ${35 + a}`;
}

/** Contagem em riscos, como numa parede de cela. */
export function Tally({
  count,
  total = count,
  label,
}: {
  count: number;
  total?: number;
  label: string;
}) {
  const groups = Array.from({ length: Math.ceil(total / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, total - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <span className="tally" role="img" aria-label={label}>
      {groups.map((group, g) => (
        <svg key={g} viewBox="0 0 46 39" aria-hidden="true">
          {group.map((i) => (
            <path
              key={i}
              d={stroke(i)}
              pathLength={1}
              data-state={
                i === count - 1 ? "last" : i < count ? "done" : undefined
              }
            />
          ))}
        </svg>
      ))}
    </span>
  );
}

/** "RELIGUE OS FIOS" vira "Religue os fios". */
export function sentence(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

export const speakers: Record<string, string> = {
  ÍRIS: "iris",
  "THE ECHO": "echo",
  PULSE: "pulse",
  MAYA: "maya",
  CAEL: "cael",
  ARCONTE: "cael",
  KAI: "kai",
  "SINAL 041": "signal",
  ARQUIVO: "archive",
  "KAI · ARQUIVO": "archive",
};
const names: Record<string, string> = {
  "THE ECHO": "Eco",
  PULSE: "PULSE",
  ARQUIVO: "Gravação",
  "KAI · ARQUIVO": "Kai, em gravação",
};
/** Nome de quem fala, do jeito que se lê numa legenda. */
export function speakerName(speaker: string) {
  return names[speaker] ?? sentence(speaker);
}

export function LiveLine({
  text,
  dialogue,
}: {
  text: string;
  dialogue: Dialogue;
}) {
  const n = useSyncExternalStore(dialogue.subscribe, dialogue.snapshot);
  const edge = Math.max(0, n - 2);
  return (
    <span className="live-line" aria-label={text} data-typing={n < text.length}>
      <span aria-hidden="true">
        {text.slice(0, edge)}
        <span className="edge" key={n}>
          {text.slice(edge, n)}
        </span>
        <span className="pending">{text.slice(n)}</span>
      </span>
    </span>
  );
}
