import * as T from "three";
import { hound } from "./hound";
import { waifBones, carveWaif } from "./waifBody";
import { carveGhoul, type Ghoul } from "./ghoulBody";

// Esculpe as criaturas de carne. Leva cerca de um segundo por corpo, então
// roda fora do quadro do jogo (chisel.ts); ver quarry.ts.
export type Statue = "hound" | "waif" | Ghoul;

const group = (parent?: T.Object3D, at: readonly number[] = [0, 0, 0]) => {
  const p = new T.Group();
  p.position.set(at[0], at[1], at[2]);
  parent?.add(p);
  return p;
};
export function carve(name: Statue): T.BufferGeometry {
  switch (name) {
    case "hound": {
      const body = group(),
        head = group(body, HOUND_HEAD);
      return hound({
        body,
        head,
        jaw: group(head),
        tail: group(body),
        legs: [],
        shins: [],
        paws: [],
        sway: group,
      }).carve();
    }
    case "waif":
      return carveWaif(waifBones());
    default:
      return carveGhoul(name);
  }
}
/** Onde a cabeça do Interceptor se prende ao corpo. */
export const HOUND_HEAD = [0, -0.25, 0.88] as const;
