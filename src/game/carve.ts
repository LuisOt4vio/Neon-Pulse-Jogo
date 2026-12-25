import * as T from "three";
import { creature, creatures, type Creature } from "./creatures";
import { HOUND_HEAD } from "./hound";
import { waifBones, carveWaif } from "./waifBody";
import { carveGhoul, type Ghoul } from "./ghoulBody";

// Esculpe as criaturas de carne. Leva cerca de um segundo por corpo, então
// roda fora do quadro do jogo (chisel.ts); ver quarry.ts.
export type Statue = Creature | "waif" | Ghoul;

const group = (parent?: T.Object3D, at: readonly number[] = [0, 0, 0]) => {
  const p = new T.Group();
  p.position.set(at[0], at[1], at[2]);
  parent?.add(p);
  return p;
};
export function carve(name: Statue): T.BufferGeometry {
  if (name === "waif") return carveWaif(waifBones());
  const k = (creatures as readonly string[]).indexOf(name);
  if (k < 0) return carveGhoul(name as Ghoul);
  const body = group(),
    head = group(body, k === 1 ? HOUND_HEAD : undefined);
  return creature(k, {
    body,
    head,
    jaw: group(head),
    tail: group(body),
    arms: [],
    elbows: [],
    legs: [],
    shins: [],
    paws: [],
    sway: group,
  }).carve();
}
