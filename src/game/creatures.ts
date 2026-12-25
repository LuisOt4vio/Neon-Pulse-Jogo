import { archon } from "./archon";
import type { Beast, Rig } from "./beast";
import { hound } from "./hound";
import { mimic } from "./mimic";
import { reaper } from "./reaper";
import { warden } from "./warden";
import { watcher } from "./watcher";

// Quem é de carne em cada andar. O Sentinel (0) é montado em Corruption.ts.
const makers = [null, hound, warden, mimic, watcher, reaper, archon] as const;
export const creatures = ["", "hound", "warden", "mimic", "watcher", "reaper", "archon"] as const;
export type Creature = Exclude<(typeof creatures)[number], "">;

export function creature(k: number, rig: Rig): Beast {
  return makers[k]!(rig);
}
