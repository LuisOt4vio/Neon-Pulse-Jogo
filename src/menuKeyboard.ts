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

/** Em listas: ↑ e ↓ andam linha a linha; ← e → escolhem dentro da linha. */
export function rowArrows(event: KeyboardEvent<HTMLElement>, lines: string) {
  const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
  const { target } = event;
  if (!step || event.altKey || event.ctrlKey || event.metaKey)
    return menuArrows(event);
  if (!(target instanceof HTMLElement)) return;
  // Sem isto, na ponta da lista a seta mexeria no valor do controle.
  event.preventDefault();
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(lines)],
    row = rows[rows.findIndex((r) => r.contains(target)) + step];
  const next =
    row?.querySelector<HTMLElement>(
      '[aria-pressed="true"], [aria-selected="true"]',
    ) ?? row?.querySelector<HTMLElement>("button:enabled, input:enabled");
  if (!next) return;
  next.focus({ preventScroll: true });
  row.scrollIntoView({ block: "nearest" });
}
