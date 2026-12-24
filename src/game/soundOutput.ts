import type { Preferences, SoundChannel } from "./settings";

export type SoundPrefs = Pick<
  Preferences,
  "volume" | "muted" | "night" | "mono" | SoundChannel
>;

/**
 * Fim da linha de qualquer som. No modo noturno o grito desce e o sussurro
 * sobe; em mono, os dois lados tocam a mesma coisa.
 */
export function finish(
  master: GainNode,
  limit: DynamicsCompressorNode,
  p: SoundPrefs,
) {
  limit.threshold.value = p.night ? -42 : -16;
  limit.ratio.value = p.night ? 9 : 3.5;
  limit.knee.value = p.night ? 12 : 17;
  limit.attack.value = p.night ? 0.003 : 0.006;
  limit.release.value = p.night ? 0.3 : 0.17;
  master.channelCount = p.mono ? 1 : 2;
  master.channelCountMode = p.mono ? "explicit" : "max";
}
