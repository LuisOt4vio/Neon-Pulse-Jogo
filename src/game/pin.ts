// Códigos e digitação do painel âmbar. Sem dependências para testar em Node.
export const codes = ["386", "041", "742", "219", "509", "864", "137"];

export type PinAction = "digit" | "erase" | "accept" | "deny" | "none";
export interface PinResult {
  pin: string;
  action: PinAction;
}

/**
 * Aplica uma tecla física ao PIN de três dígitos.
 * Aceita dígitos da fileira principal e do teclado numérico, Backspace/Delete
 * (e o separador decimal do numpad como apagar) e Enter/NumpadEnter.
 */
export function pinPress(floor: number, pin: string, key: string): PinResult {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(key);
  if (digit)
    return pin.length < 3
      ? { pin: pin + digit[1], action: "digit" }
      : { pin, action: "none" };
  if (
    key === "Backspace" ||
    key === "Delete" ||
    key === "NumpadDecimal" ||
    key === "NumpadComma"
  )
    return { pin: pin.slice(0, -1), action: "erase" };
  if (key === "Enter" || key === "NumpadEnter") {
    const code = codes[floor] ?? codes[0];
    return pin === code
      ? { pin, action: "accept" }
      : { pin: "", action: "deny" };
  }
  return { pin, action: "none" };
}
