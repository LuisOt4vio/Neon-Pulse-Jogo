import { videoLimits, type Quality } from "./settings";
import * as T from "three";
import { racks } from "./hardware";
import { deck, cabinet, grime } from "./finishes";
import { N } from "./maze";
type MaterialName = "deck" | "server" | "roof";
const plates = new Map<MaterialName, HTMLImageElement>();

// Carrega antes de gerar o primeiro material. Uma falha preserva a arte de Canvas.
export async function prepareSurfaces() {
  const names = ["deck", "server"] as const;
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

function ceilingPanels(p: CanvasRenderingContext2D) {
  p.fillStyle = "#151e28";
  p.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128)
    for (let x = 0; x < 512; x += 256) {
      const gradient = p.createLinearGradient(x, y, x + 220, y + 128);
      gradient.addColorStop(0, "#46545e");
      gradient.addColorStop(1, "#25313c");
      p.fillStyle = gradient;
      p.fillRect(x + 3, y + 3, 250, 122);
      p.strokeStyle = "#64757f";
      p.strokeRect(x + 6, y + 6, 244, 116);
      for (const u of [x + 16, x + 240])
        for (const v of [y + 17, y + 111]) {
          p.fillStyle = "#171f26";
          p.fillRect(u - 3, v - 3, 7, 7);
          p.fillStyle = "#788a91";
          p.fillRect(u - 2, v - 2, 4, 2);
        }
    }
}
export type Surface = {
  map: T.DataTexture;
  roughnessMap: T.DataTexture | null;
  bumpMap: T.DataTexture | null;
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
    set.roughnessMap?.dispose();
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
  const size = videoLimits[quality].texture;
  c.width = c.height = size;
  const p = c.getContext("2d")!;
  p.scale(size / 512, size / 512);
  if (roof) ceilingPanels(p);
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
    cabinet(p, level);
    for (const y of [29, 472]) {
      p.fillStyle = "#414955";
      p.fillRect(0, y, 512, 7);
      p.fillStyle = "#758091";
      p.fillRect(0, y, 512, 0.65);
    }
  }
  const plate = plates.get(kind);
  if (plate) {
    p.globalAlpha = floor ? 0.16 : quality === "high" ? 0.59 : 0.76;
    p.drawImage(plate, 0, 0, 512, 512);
    p.globalAlpha = 1;
    if (!floor) {
      // As faixas coincidem com os frisos em relevo dos racks.
      for (const y of [24, 488]) {
        p.fillStyle = "#070e15";
        p.fillRect(0, y - 4, 512, 8);
        p.fillStyle = "#6a818b";
        p.fillRect(0, y - 5, 512, 1);
      }
    }
  }
  // Degradação progressiva por andar sobre paredes, piso e teto.
  grime(p, kind, level);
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
      const grain = Math.floor(Math.random() * 7) - 3;
      for (let k = 0; k < 3; k++) pixels.data[i + k] += grain;
      if (floor) {
        const x = (i / 4) % size;
        const u = (x * 512) / size,
          v = (y * 512) / size;
        const ripple =
          Math.sin(v * 0.106 + u * 0.043) +
          Math.sin(v * 0.048 - u * 0.034) +
          Math.sin(u * 0.066 + v * 0.026);
        data[i + 3] = Math.min(
          255,
          Math.max(0, 115 * (ripple - 0.28) + grain * 8),
        );
      } else data[i + 3] = roof ? 0 : glow;
    }
  }
  // R guarda altura, G rugosidade. Uma textura linear atende os dois mapas.
  const map = new T.DataTexture(data, size, size);
  let detail: T.DataTexture | null = null;
  if (!roof && quality !== "low") {
    const packed = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i += 4) {
      packed[i] = Math.min(
        255,
        (data[i] + 2 * data[i + 1] + data[i + 2]) * 0.48,
      );
      packed[i + 1] = floor
        ? 205 - data[i + 3] * 0.62
        : 200 - Math.min(90, data[i] * 0.6);
      packed[i + 3] = 255;
    }
    detail = new T.DataTexture(packed, size, size);
  }
  for (const layer of detail ? [map, detail] : [map]) {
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
    bumpScale: floor ? 0.024 : 0.031,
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
