export const senses = Array.from({ length: 7 }, (_, k) => ({
  patrol: 3.05 + k * 0.22,
  search: 2.5 + k / 3,
  walk: 5 + k * 0.65,
  run: k === 2 ? 19 : 12 + k * 1.15,
  sight: k === 4 ? 29 : 14 + k * 1.4,
  dark: k === 4 ? 11 : 4.4 + k * 0.45,
  cone: k === 0 ? 0.89 : 0.68 - k * 0.04,
}));
export const mind = () => ({
  searchUntil: 0,
  marked: 0,
  nextPing: 10,
  ping: 0,
  hit: false,
  px: 0,
  pz: 0,
  dashAt: 0,
  dashReady: 0,
});
export function detect(
  k: number,
  range: number,
  facing: number,
  clear: boolean,
  light: boolean,
  moving: boolean,
  running: boolean,
  quiet: boolean,
  alert: boolean,
) {
  const s = senses[k],
    boost = alert ? 1.18 : 1;
  const heard =
    moving &&
    !quiet &&
    range < (running ? s.run : s.walk) * boost * (clear ? 1 : 0.76);
  const seen =
    clear &&
    (range < 2.2 ||
      (facing > s.cone && range < (light ? s.sight : s.dark) * boost));
  return { heard, seen };
}
