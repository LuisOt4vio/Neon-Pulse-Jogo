import { videoLimits, type Quality } from "./settings";
import * as T from "three";
import { racks } from "./hardware";
import { deck, cabinet } from "./finishes";
import { N } from "./maze";
type MaterialName = "deck" | "server" | "roof";
const plates = new Map<MaterialName, HTMLImageElement>();

// Carrega antes de gerar o primeiro material. Uma falha preserva a arte de Canvas.
export async function prepareSurfaces() {
  const names = ["deck", "server", "roof"] as const;
  await Promise.race([
    Promise.all(
      names.map(async (name) => {
        const image = new Image();
        image.src = "/textures/" + name + ".jpg";
        try {
          await image.decode();
          plates.set(name, image);
        } catch {
          /* recurso indisponível */
        }
      }),
    ),
    new Promise((resolve) => window.setTimeout(resolve, 1200)),
  ]);
}

function ducts(p: CanvasRenderingContext2D) {
  p.fillStyle = "#182430";
  p.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++) {
    const x = j * 128;
    p.fillStyle = "#060912";
    p.fillRect(x + 4, 4, 120, 503);
    p.fillStyle = "#394657";
    p.fillRect(x + 7, 8, 114, 495);
    for (let y = 16; y < 500; y += 11) {
      p.fillStyle = "#09131b";
      p.fillRect(x + 14, y, 100, 7);
    }
  }
  for (const x of [28, 196, 236, 435]) {
    const g = p.createLinearGradient(x, 0, x + 36, 0);
    g.addColorStop(0, "#080e13");
    g.addColorStop(0.42, "#647281");
    g.addColorStop(1, "#101923");
    p.fillStyle = g;
    p.fillRect(x, 0, 36, 512);
  }
  for (const y of [20, 263]) {
    p.fillStyle = "#060e14";
    p.fillRect(0, y, 512, 44);
    p.fillStyle = "#414c54";
    p.fillRect(0, y + 3, 512, 34);
    p.fillStyle = "#b7feff";
    p.fillRect(y === 20 ? 294 : 74, y + 15, 96, 6);
  }
}
export type Surface = {
  map: T.DataTexture;
  roughnessMap: T.DataTexture;
  bumpMap: T.DataTexture;
  bumpScale: number;
  metalness: number;
  roughness: number;
};
// As texturas são caras (canvas + varredura de pixels) e imutáveis por andar.
// Mantém os dois últimos andares para reaproveitar em retry, pausa e retorno ao
// menu sem estourar a memória com os sete conjuntos.
const cache = new Map<number, Map<string, Surface>>();
const order: number[] = [];
const maxFloors = 2;
function disposeFloor(level: number) {
  const entry = cache.get(level);
  if (!entry) return;
  for (const set of entry.values()) {
    set.map.dispose();
    set.roughnessMap.dispose();
  }
  cache.delete(level);
}
export function disposeSurfaces() {
  for (const level of [...cache.keys()]) disposeFloor(level);
  order.length = 0;
}
function buildSurface(
  kind: MaterialName,
  level: number,
  anisotropy: number,
  quality: Quality,
): Surface {
  const floor = kind === "deck",
    roof = kind === "roof";
  const c = document.createElement("canvas");
  const size = Math.min(
    kind === "server" ? 1024 : 512,
    videoLimits[quality].texture,
  );
  c.width = c.height = size;
  const p = c.getContext("2d")!;
  p.scale(size / 512, size / 512);
  if (roof) ducts(p);
  else if (floor) {
    deck(p, level);
    p.strokeStyle = "#8fbad329";
    p.lineWidth = 0.65;
    p.beginPath();
    for (let i = 0; i < 320; i++) {
      const x = Math.random() * 512,
        y = Math.random() * 512;
      p.moveTo(x, y);
      p.lineTo(x + Math.random() * 19, y - 2);
    }
    p.stroke();
  } else {
    racks(p, level);
    cabinet(p);
    for (const y of [29, 472]) {
      p.fillStyle = "#414955";
      p.fillRect(0, y, 512, 7);
      p.fillStyle = "#758091";
      p.fillRect(0, y, 512, 0.65);
    }
  }
  const plate = plates.get(kind);
  if (plate) {
    p.globalAlpha = roof ? 0.88 : floor ? 0.81 : 0.87;
    p.drawImage(plate, 0, 0, 512, 512);
    p.globalAlpha = 1;
    if (roof) {
      for (const x of [65, 321]) {
        p.fillStyle = "#10181e";
        p.fillRect(x, 122, 81, 14);
        p.fillStyle = "#c1ffff";
        p.fillRect(x + 7, 127, 67, 4);
      }
    } else if (!floor) {
      // As faixas coincidem com os frisos em relevo dos racks.
      for (const y of [24, 488]) {
        p.fillStyle = "#070e15";
        p.fillRect(0, y - 4, 512, 8);
        p.fillStyle = "#6a818b";
        p.fillRect(0, y - 5, 512, 1);
      }
    }
  }
  const pixels = p.getImageData(0, 0, size, size);
  // O canal alfa guarda a emissão das faixas. O custo do brilho não depende
  // da resolução da janela e os mipmaps estabilizam as linhas distantes.
  const data = new Uint8Array(pixels.data.buffer);
  for (let y = 0; y < size; y++) {
    const d = Math.abs(Math.min(y + 0.5, size - 0.5 - y) / size - 0.047);
    const glow = Math.round(
      255 *
        ((d < 0.0045 ? 0.42 : 0) +
          0.056 * Math.exp(-80 * d) +
          0.002 * Math.exp(-14 * d)),
    );
    for (let i = y * size * 4; i < (y + 1) * size * 4; i += 4) {
      const grain = Math.floor(Math.random() * 11) - 5;
      for (let k = 0; k < 3; k++) pixels.data[i + k] += grain;
      if (floor) {
        const x = (i / 4) % size;
        const ripple =
          Math.sin(y * 0.106 + x * 0.043) +
          Math.sin(y * 0.048 - x * 0.034) +
          Math.sin(x * 0.066 + y * 0.026);
        data[i + 3] = Math.min(
          255,
          Math.max(0, 115 * (ripple - 0.28) + grain * 8),
        );
      } else data[i + 3] = glow;
    }
  }
  // R guarda altura, G rugosidade. Uma textura linear atende os dois mapas.
  const packed = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    packed[i] = Math.min(255, (data[i] + 2 * data[i + 1] + data[i + 2]) * 0.48);
    packed[i + 1] = floor
      ? 205 - data[i + 3] * 0.62
      : 200 - Math.min(90, data[i] * 0.6);
    packed[i + 3] = 255;
    if (roof) data[i + 3] = data[i + 1] > 170 ? 130 : 0;
  }
  const map = new T.DataTexture(data, size, size),
    detail = new T.DataTexture(packed, size, size);
  for (const layer of [map, detail]) {
    layer.wrapS = layer.wrapT = T.RepeatWrapping;
    layer.anisotropy = anisotropy;
    if (roof) layer.repeat.set(N, N);
    layer.flipY = true;
    layer.generateMipmaps = true;
    layer.minFilter = T.LinearMipmapLinearFilter;
    layer.magFilter = T.LinearFilter;
    layer.needsUpdate = true;
  }
  map.colorSpace = T.SRGBColorSpace;
  return {
    map,
    roughnessMap: detail,
    bumpMap: detail,
    bumpScale: floor ? 0.038 : 0.052,
    metalness: floor ? 0.43 : 0.28,
    roughness: 1,
  };
}
export function surface(
  kind: MaterialName,
  level: number,
  anisotropy: number,
  quality: Quality,
): Surface {
  let entry = cache.get(level);
  if (!entry) {
    entry = new Map();
    cache.set(level, entry);
    order.push(level);
    while (order.length > maxFloors) {
      const old = order.shift()!;
      if (old !== level) disposeFloor(old);
    }
  }
  let set = entry.get(kind);
  if (!set) {
    set = buildSurface(
      kind,
      level,
      Math.min(anisotropy, videoLimits[quality].anisotropy),
      quality,
    );
    entry.set(kind, set);
  }
  return set;
}
