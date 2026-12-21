import { corruption } from "./Corruption";

export function firewall(interceptor: boolean) {
  return corruption(interceptor ? 1 : 0);
}
export function warden() {
  return corruption(2);
}
