import { useEffect, useRef, type CSSProperties } from "react";
import { CAPTURE, captureImpact, capturePulse } from "./game/capture";
import { wounds } from "./game/maul";

/**
 * Sangue na lente. O jorro sai do lado do golpe em línguas compridas que se
 * partem em gotas; tudo é somado num campo de altura, e o relevo desse campo dá
 * o corpo escuro, a borda fina e o ponto de luz molhado.
 */
function splash(canvas: HTMLCanvasElement, floor: number) {
  const p = canvas.getContext("2d", { willReadFrequently: true });
  if (!p) return;
  const { width: w, height: h } = canvas,
    field = new Float32Array(w * h);
  let seed = 7919 * (floor + 3);
  const r = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Gota esticada na direção (cx, cy): `long` vezes mais comprida que larga.
  const drop = (
    x: number,
    y: number,
    size: number,
    long = 1,
    cx = 1,
    cy = 0,
  ) => {
    const reach = size * long,
      x1 = Math.min(w - 1, Math.ceil(x + reach)),
      y1 = Math.min(h - 1, Math.ceil(y + reach));
    for (let v = Math.max(0, Math.floor(y - reach)); v <= y1; v++)
      for (let u = Math.max(0, Math.floor(x - reach)); u <= x1; u++) {
        const a = (u - x) * cx + (v - y) * cy,
          b = (v - y) * cx - (u - x) * cy,
          d = (a / reach) ** 2 + (b / size) ** 2;
        if (d < 1) field[v * w + u] += (1 - d) ** 2;
      }
  };
  // De que lado veio o golpe.
  const from = [0.35, 2.6, 1.6, 4.1, 0.4, 3.05, 2.2][floor];
  for (let i = 0; i < 30; i++) {
    const main = i < 20,
      a = from + (r() - 0.5) * (main ? 1.5 : 6.2),
      cx = Math.cos(a),
      cy = Math.sin(a),
      far = 0.5 + r() * 0.13,
      size = h * (main ? 0.007 + 0.021 * r() ** 2 : 0.005 + 0.009 * r()),
      span = h * (main ? 0.1 + 0.26 * r() : 0.04 + 0.08 * r());
    let x = w * (0.5 + cx * far),
      y = h * (0.5 + cy * far),
      sway = (r() - 0.5) * 0.3;
    // A língua entra no quadro afinando, com nós onde o líquido engrossou.
    const steps = 9 + Math.floor(r() * 6);
    for (let k = 0; k < steps; k++) {
      const u = k / steps,
        lump = 0.65 + 0.75 * r(),
        ux = cx * Math.cos(sway) - cy * Math.sin(sway),
        uy = cy * Math.cos(sway) + cx * Math.sin(sway);
      drop(
        x,
        y,
        Math.max(1.3, size * lump * (1.25 - u)),
        1.7 + 1.3 * r(),
        ux,
        uy,
      );
      x -= (ux * span) / steps;
      y -= (uy * span) / steps;
      sway += (r() - 0.5) * 0.22;
    }
    // Na ponta ela se parte: respingos cada vez menores e mais longe.
    for (let k = 0; k < 9; k++) {
      const d = span * (0.05 + 0.5 * r() ** 1.6),
        off = (r() - 0.5) * (0.3 + d / span);
      drop(
        x - (cx - cy * off) * d,
        y - (cy + cx * off) * d,
        Math.max(1.2, size * (0.42 - 0.3 * (d / span)) * (0.4 + r())),
        1 + 1.4 * r(),
        cx,
        cy,
      );
    }
    // Só as mais cheias escorrem: fio fino, torto, com a gota na ponta.
    if (size > h * 0.015) {
      const run = h * (0.07 + 0.2 * r()),
        lane = x + (r() - 0.5) * size * 2;
      let bend = 0;
      for (let d = 0; d < run; d += 2.5) {
        bend += (r() - 0.5) * 0.9;
        drop(lane + bend, y + d, size * (0.24 - 0.1 * (d / run)), 1.8, 0, 1);
      }
      drop(lane + bend, y + run, size * 0.34, 1.5, 0, 1);
    }
  }
  const out = p.createImageData(w, h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const n = y * w + x,
        level = field[n];
      if (level < 0.16) continue;
      // Relevo de gota: sobe depressa na beira e fica quase plano em cima.
      const rise = 1 / (0.35 + level),
        gx = (field[n + 1] - field[n - 1]) * rise * 4.2,
        gy = (field[n + w] - field[n - w]) * rise * 4.2,
        up = 1 / Math.sqrt(1 + gx * gx + gy * gy),
        // Luz do alto à esquerda.
        lit = Math.max(0, (0.42 * gx + 0.62 * gy + 0.66 * up) * up),
        glint = lit > 0.9 ? ((lit - 0.9) / 0.1) ** 3 * (1 - up ** 6) : 0,
        edge = Math.min(1, (level - 0.16) / 0.14),
        thick = Math.min(1, level * 0.8),
        // Fino ele é vermelho vivo; grosso, quase preto.
        body = 1 - 0.72 * thick;
      out.data[n * 4] = Math.min(
        235,
        18 + 88 * body * (0.35 + 0.65 * lit) + 190 * glint,
      );
      out.data[n * 4 + 1] = Math.min(190, 1 + 5 * body + 150 * glint);
      out.data[n * 4 + 2] = Math.min(190, 2 + 6 * body + 145 * glint);
      out.data[n * 4 + 3] = 255 * edge * (0.7 + 0.27 * thick);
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
