import * as T from "three";
import { cell } from "./maze";

// Peças no mesmo espaço de 512 unidades do desenho do gabinete.
// O verso fica aberto contra a parede. A face e os chanfros compartilham o atlas.
export function rackDepth(level: number, height: number) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    alloy: number[] = [];
  const point = (x: number, y: number, z: number) =>
    new T.Vector3((x / 512 - 0.5) * cell, (0.5 - y / 512) * height, z);
  function tray(
    x: number,
    y: number,
    w: number,
    h: number,
    z: number,
    base = 0,
  ) {
    const bevel = Math.min(0.95, w * 0.18, h * 0.18);
    const ring = (inset: number, depth: number) => {
      for (const [a, b] of [
        [x + inset, y + inset],
        [x + inset, y + h - inset],
        [x + w - inset, y + h - inset],
        [x + w - inset, y + inset],
      ]) {
        pos.push(...point(a, b, depth).toArray());
        uv.push(a / 512, 1 - b / 512);
        alloy.push(0);
      }
    };
    const start = pos.length / 3;
    ring(0, base);
    if (w > 6) ring(0, z - 0.009);
    ring(bevel, z);
    const a = pos.length / 3 - 4;
    for (let i = start; i < a; i++) {
      const j = i % 4 === 3 ? i - 3 : i + 1;
      indices.push(i, j, j + 4, i, j + 4, i + 4);
    }

    indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    tray(x + 2, 32, 7, 442, 0.105);
    tray(x + 119, 32, 7, 442, 0.105);
    tray(x + 11, 42, 104, 51, 0.076);
    if (level && (level === 6 || i % 2 === level % 2)) {
      tray(x + 10, 103, 108, 326, 0.045);
      continue;
    }
    for (let j = 0; j < 14; j++) {
      const y = 100 + j * 25,
        z = (i + j) % 7 === 0 ? 0.085 : 0.048;
      tray(x + 10, y, 107, 22, z);
      tray(x + 12, y + 2, 5, 18, z + 0.04, z);
      tray(x + 90, y + 3, 23, 16, z + 0.018, z);
      for (let bay = 0; bay < 8; bay++) {
        tray(x + 21 + bay * 8, y + 4, 6, 14, z + 0.021 + (bay % 3) * 0.005, z);
      }
    }
  }
  // Os cabos passam à frente das gavetas.
  for (const x of [13, 257, 497]) {
    for (let j = -1; j <= 1; j++) {
      const a = x + j * 6;
      const curve = new T.CatmullRomCurve3(
        [
          [a, 33],
          [a, 135],
          [a - 9, 214],
          [a + (x === 13 ? 18 : -21), 305],
          [a, 397],
          [a, 473],
        ].map(([u, v]) => point(Math.max(4, u), v, 0.163 + 0.009 * j)),
      );
      const tube = new T.TubeGeometry(curve, 16, 0.021, 6, false);
      const offset = pos.length / 3;
      for (let n = 0; n < tube.attributes.position.count; n++) {
        pos.push(
          tube.attributes.position.getX(n),
          tube.attributes.position.getY(n),
          tube.attributes.position.getZ(n),
        );
        uv.push(0.5, 0.5);
        alloy.push(j === 0 ? 2 : 1);
      }
      for (const n of tube.index!.array) indices.push(offset + n);
      tube.dispose();
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("alloy", new T.Float32BufferAttribute(alloy, 1));
  geometry.setIndex(indices);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  geometry.dispose();
  return flat;
}
