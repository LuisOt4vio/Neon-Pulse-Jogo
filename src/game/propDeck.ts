/** [nome, peso, máximo por andar] */
export type Card = readonly [string, number, number];

/**
 * Sorteia o que vai em cada parede sem repetir demais: respeita o máximo por
 * andar, nunca põe dois iguais perto um do outro e favorece o que ainda não
 * apareceu.
 */
export function propDeck(
  cards: readonly Card[],
  random: () => number,
  distance: (a: number, b: number) => number,
  gap = 7,
) {
  const placed = new Map<string, number[]>();
  return (cell: number): string | undefined => {
    let total = 0;
    const options: [string, number][] = [];
    for (const [name, weight, max] of cards) {
      const seen = placed.get(name) ?? [];
      if (seen.length >= max) continue;
      if (seen.some((other) => distance(cell, other) < gap)) continue;
      const w = weight / (1 + 4 * seen.length);
      total += w;
      options.push([name, w]);
    }
    let roll = random() * total;
    for (const [name, w] of options) {
      roll -= w;
      if (roll > 0) continue;
      placed.set(name, [...(placed.get(name) ?? []), cell]);
      return name;
    }
    return undefined;
  };
}
