// Códigos e digitação do painel âmbar. Sem dependências para testar em Node.
import { keypadPress, type KeypadResult } from "./keypad.ts";

export const codes = ["386", "041", "742", "219", "509", "864", "137"];

/** Aplica uma tecla física ao PIN de três dígitos do andar. */
export function pinPress(
  floor: number,
  pin: string,
  key: string,
): KeypadResult {
  return keypadPress(codes[floor] ?? codes[0], pin, key);
}
