import { prefs } from "./game/settings";

const system = matchMedia("(prefers-reduced-motion: reduce)");
/** Pedido de menos movimento: pelo sistema ou pelos Ajustes do jogo. */
export const calmed = () => system.matches || prefs().calm;
