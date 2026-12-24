import { useEffect, useRef, type CSSProperties } from "react";
import { CAPTURE, captureImpact, capturePulse } from "./game/capture";
import { wounds } from "./game/maul";

/**
 * Sangue na lente. As gotas são somadas num campo de altura: as próximas se
 * juntam como líquido, a borda sai redonda e o relevo dá o brilho molhado.
 */
function splash(canvas: HTMLCanvasElement, floor: number) {
  const p = canvas.getContext("2d", { willReadFrequently: true });
  if (!p) return;
  const { width: w, height: h } = canvas,
    field = new Float32Array(w * h);
  let seed = 7919 * (floor + 3);
  const r = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const drop = (x: number, y: number, size: number) => {
    const x0 = Math.max(0, Math.floor(x - size)),
      x1 = Math.min(w - 1, Math.ceil(x + size)),
      y1 = Math.min(h - 1, Math.ceil(y + size));
    for (let v = Math.max(0, Math.floor(y - size)); v <= y1; v++)
      for (let u = x0; u <= x1; u++) {
        const d = ((u - x) ** 2 + (v - y) ** 2) / (size * size);
        if (d < 1) field[v * w + u] += (1 - d) ** 2;
      }
  };
  // De que lado veio o golpe.
  const from = [0.35, 2.6, 1.6, 4.1, 0.4, 3.05, 2.2][floor];
  for (let i = 0; i < 15; i++) {
    const a = from + (r() - 0.5) * (i < 9 ? 1.7 : 6.2),
      far = 0.43 + r() * 0.17,
      x = w * (0.5 + Math.cos(a) * far),
      y = h * (0.5 + Math.sin(a) * far),
      size = h * (0.018 + 0.075 * r() ** 2);
    for (let k = 0; k < 7; k++)
      drop(
        x + (r() - 0.5) * size * 1.5,
        y + (r() - 0.5) * size * 1.5,
        size * (0.55 + r() * 0.75),
      );
    // Jorro para fora do golpe, cada vez mais fino.
    const spray = a + (r() - 0.5) * 0.7;
    for (let k = 1; k < 12; k++) {
      const d = size * (0.7 + k * 0.42 * (0.6 + r()));
      drop(
        x - Math.cos(spray) * d + (r() - 0.5) * size * 0.5,
        y - Math.sin(spray) * d + (r() - 0.5) * size * 0.5,
        Math.max(1.6, size * (0.36 - k * 0.024) * (0.5 + r())),
      );
    }
    // Fio escorrendo, com a gota pesada na ponta.
    if (size > h * 0.034) {
      const run = size * (1.6 + r() * 3),
        lane = x + (r() - 0.5) * size;
      for (let d = 0; d < run; d += 2)
        drop(lane + Math.sin(d * 0.07 + i) * 1.4, y + d, size * 0.2);
      drop(lane + Math.sin(run * 0.07 + i) * 1.4, y + run, size * 0.3);
    }
  }
  const out = p.createImageData(w, h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const n = y * w + x,
        level = Math.min(1.6, field[n]);
      if (level < 0.22) continue;
      const edge = Math.min(1, (level - 0.22) / 0.16),
        // Luz do alto à esquerda sobre o relevo.
        slope =
          field[n + 1] - field[n - 1] + 1.3 * (field[n + w] - field[n - w]),
        shine =
          Math.min(0.42, Math.max(0, slope * 3.2 - 0.32) ** 2) *
          edge *
          Math.max(0, Math.min(1, (level - 0.55) / 0.5)),
        thick = Math.min(1, level);
      out.data[n * 4] = Math.min(150, 74 - 40 * thick + shine * 90);
      out.data[n * 4 + 1] = Math.min(70, 2 + shine * 46);
      out.data[n * 4 + 2] = Math.min(70, 4 + shine * 48);
      out.data[n * 4 + 3] = 255 * edge * (0.78 + 0.18 * thick);
    }
  p.putImageData(out, 0, 0);
}

/**
 * Borda escura e clarão, pintados ponto a ponto. Como degradê de CSS, o
 * navegador os prepara no instante do golpe e a imagem trava 0,2 s.
 */
type Stop = readonly [at: number, r: number, g: number, b: number, a: number];
const veil: readonly Stop[] = [
  [0.27, 28, 0, 3, 0],
  [0.49, 28, 0, 3, 0.5],
  [0.7, 6, 0, 1, 0.94],
];
const flash: readonly Stop[] = [
  [0, 255, 236, 226, 0.85],
  [0.42, 150, 12, 14, 0.7],
  [0.7, 60, 0, 4, 0.8],
];
function glow(canvas: HTMLCanvasElement, stops: readonly Stop[]) {
  const p = canvas.getContext("2d", { willReadFrequently: true });
  if (!p) return;
  const { width: w, height: h } = canvas,
    out = p.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const far = Math.hypot((x + 0.5) / w - 0.5, (y + 0.5) / h - 0.49),
        next = stops.findIndex(([at]) => at > far),
        b = stops[next < 0 ? stops.length - 1 : next],
        a = stops[next < 0 ? stops.length - 1 : Math.max(0, next - 1)],
        k = a === b ? 0 : (far - a[0]) / (b[0] - a[0]),
        n = (y * w + x) * 4;
      for (let c = 0; c < 4; c++)
        out.data[n + c] =
          (a[c + 1] + (b[c + 1] - a[c + 1]) * k) * (c === 3 ? 255 : 1);
    }
  p.putImageData(out, 0, 0);
}

/** Por cima da cena da captura: lanterna que falha, clarão, sangue e o corte. */
export function Breach({ floor, lead }: { floor: number; lead: number }) {
  const blood = useRef<HTMLCanvasElement>(null),
    edge = useRef<HTMLCanvasElement>(null),
    burst = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (edge.current) glow(edge.current, veil);
    if (burst.current) glow(burst.current, flash);
  }, []);
  useEffect(() => {
    if (blood.current) splash(blood.current, floor);
  }, [floor]);
  const at = (t: number) => `${(lead + t).toFixed(3)}s`;
  const style = {
    "--impact": at(captureImpact(floor)),
    "--cut": at(CAPTURE.cut),
    "--reveal": at(CAPTURE.start),
    "--wound": at(wounds[floor]),
    "--flash": capturePulse(floor).flash,
  } as CSSProperties;
  return (
    <div aria-hidden="true" className="breach" data-floor={floor} style={style}>
      <canvas ref={edge} className="breach-veil" width={256} height={144} />
      <canvas ref={burst} className="breach-flash" width={256} height={144} />
      <canvas ref={blood} className="breach-blood" width={960} height={540} />
      <i className="breach-cut" />
      <i className="breach-blackout" />
    </div>
  );
}
