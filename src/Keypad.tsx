import { Key } from "./Marks";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Teclado do elevador central. O jogo continua rodando por trás. */
export default function Keypad({
  kind,
  pin,
  denied,
  press,
}: {
  kind: string;
  pin: string;
  denied: boolean;
  press: (code: string) => void;
}) {
  const button = (code: string, label: string, name?: string) => (
    <button
      key={code}
      type="button"
      aria-label={name}
      className={code === "Enter" ? "confirm" : undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => press(code)}
    >
      {label}
    </button>
  );
  return (
    <div className="keypad machine-layer" data-kind={kind}>
      <article
        className="machine"
        role="dialog"
        aria-modal={false}
        data-denied={denied}
        aria-label="Teclado do elevador"
      >
        <h2>Elevador central</h2>
        <div
          className="pin"
          role="img"
          aria-label={`${pin.length} de 4 números digitados`}
        >
          {[0, 1, 2, 3].map((i) => (
            <b key={i} data-next={i === pin.length}>
              {pin[i] ?? ""}
            </b>
          ))}
        </div>
        <p className="machine-status" role="status">
          {denied
            ? "Código errado. O zumbido chamou o monstro."
            : "Digite os 4 números do código."}
        </p>
        <div className="keypad-keys" role="group" aria-label="Números">
          {DIGITS.map((d) => button("Digit" + d, d))}
          {button("Backspace", "⌫", "Apagar")}
          {button("Digit0", "0")}
          {button("Enter", "OK", "Confirmar")}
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
