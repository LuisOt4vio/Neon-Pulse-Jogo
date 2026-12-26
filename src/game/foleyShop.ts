import { cook, type Order } from "./foley";

// Thread à parte: calcula os sons do Firewall sem tirar quadro do menu.
const shop = self as unknown as {
  onmessage: ((event: MessageEvent<Order>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
shop.onmessage = ({ data }) => {
  const made = cook(data);
  shop.postMessage(
    made,
    [...Object.values(made.body).flat(), ...made.voices.map(([, x]) => x)].map(
      (x) => x.buffer as ArrayBuffer,
    ),
  );
};
