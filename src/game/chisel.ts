import { carve, type Statue } from "./carve";
import { dermis } from "./dermis";

// Oficina: recebe o nome de uma criatura e devolve a malha pronta. Também curte a
// pele: com "dermis", devolve as texturas (pelt.ts).
const post = self as unknown as {
  postMessage(message: unknown, transfer: Transferable[]): void;
};
self.onmessage = (event: MessageEvent<Statue | "dermis">) => {
  if (event.data === "dermis") {
    const made = dermis();
    post.postMessage(made, [
      made.skin.buffer as ArrayBuffer,
      made.wear.buffer as ArrayBuffer,
    ]);
    return;
  }
  const geo = carve(event.data),
    parts = Object.entries(geo.attributes).map(([name, a]) => ({
      name,
      size: a.itemSize,
      array: a.array as Float32Array,
    })),
    index = geo.index!.array as Uint32Array;
  post.postMessage({ statue: event.data, parts, index }, [
    ...parts.map((p) => p.array.buffer as ArrayBuffer),
    index.buffer as ArrayBuffer,
  ]);
};
