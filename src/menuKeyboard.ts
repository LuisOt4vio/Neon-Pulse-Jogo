import type { KeyboardEvent } from "react";

export function menuArrows(event: KeyboardEvent<HTMLElement>) {
  const directions = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  } as const;
  const direction = directions[event.key as keyof typeof directions];
  if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const [x, y] = direction;
  if (x && target.matches('input[type="range"]')) return;
  const current = target.getBoundingClientRect();
  const centerX = current.x + current.width / 2;
  const centerY = current.y + current.height / 2;
  let next: HTMLElement | undefined;
  let best = Infinity;
  for (const candidate of event.currentTarget.querySelectorAll<HTMLElement>(
    "button:enabled, input:enabled",
  )) {
    if (
      candidate === target ||
      candidate.tabIndex < 0 ||
      !candidate.getClientRects().length
    )
      continue;
    const rect = candidate.getBoundingClientRect();
    const dx = rect.x + rect.width / 2 - centerX;
    const dy = rect.y + rect.height / 2 - centerY;
    const forward = dx * x + dy * y;
    if (forward < 6) continue;
    const sideways = Math.abs(dx * y + dy * x);
    if (sideways > forward * 1.5) continue;
    const score = forward + sideways * 3;
    if (score < best) {
      best = score;
      next = candidate;
    }
  }
  if (next) {
    event.preventDefault();
    next.focus();
  }
}
