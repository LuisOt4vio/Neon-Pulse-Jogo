// Teclado numérico genérico (elevador; o painel âmbar antigo ficou só nos testes). Sem dependências para testar em Node.
export type KeypadAction = "digit" | "erase" | "accept" | "deny" | "none";
export interface KeypadResult {
  pin: string;
  action: KeypadAction;
}

/**
 * Aplica uma tecla física a um PIN do tamanho de `code`.
 * Aceita dígitos da fileira principal e do teclado numérico, Backspace/Delete
 * (e o separador decimal do numpad como apagar) e Enter/NumpadEnter.
 */
export function keypadPress(
  code: string,
  pin: string,
  key: string,
): KeypadResult {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(key);
  if (digit)
    return pin.length < code.length
      ? { pin: pin + digit[1], action: "digit" }
      : { pin, action: "none" };
  if (
    key === "Backspace" ||
    key === "Delete" ||
    key === "NumpadDecimal" ||
    key === "NumpadComma"
  )
    return { pin: pin.slice(0, -1), action: "erase" };
  if (key === "Enter" || key === "NumpadEnter")
    return pin === code
      ? { pin, action: "accept" }
      : { pin: "", action: "deny" };
  return { pin, action: "none" };
}

/** Código de 4 dígitos do elevador; nunca o mesmo dígito quatro vezes. */
export function liftCode(rand: () => number = Math.random): string {
  const digits: number[] = [];
  for (let i = 0; i < 4; i++) digits.push(Math.min(9, Math.floor(rand() * 10)));
  if (digits.every((d) => d === digits[0]))
    digits[3] = (digits[0] + 1 + (digits[1] % 9)) % 10;
  return digits.join("");
}
