import { carve, type Statue } from "./carve";

// Oficina: recebe o nome de uma criatura e devolve a malha pronta.
const post = self as unknown as {
  postMessage(message: unknown, transfer: Transferable[]): void;
};
self.onmessage = (event: MessageEvent<Statue>) => {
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
