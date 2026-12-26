import { archon } from "./archon";
import type { Beast, Rig } from "./beast";
import { hound } from "./hound";
import { mimic } from "./mimic";
import { reaper } from "./reaper";
import { sentinel } from "./sentinel";
import { warden } from "./warden";
import { watcher } from "./watcher";

// Quem é de carne em cada andar.
const makers = [sentinel, hound, warden, mimic, watcher, reaper, archon] as const;
export const creatures = ["sentinel", "hound", "warden", "mimic", "watcher", "reaper", "archon"] as const;
export type Creature = (typeof creatures)[number];

export function creature(k: number, rig: Rig): Beast {
  return makers[k](rig);
}
