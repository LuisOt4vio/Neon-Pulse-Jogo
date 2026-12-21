export interface MemoryEntry {
  id: string;
  floor: number;
  title: string;
  speaker: string;
  text: string;
  imagePath: string;
}
const archive = [
  [
    "A impressão",
    "MAYA",
    "A primeira cópia pediu pra ligar pra mãe. Eu tinha acabado de apagar o número.",
  ],
  [
    "Atrás do vidro",
    "SINAL 041",
    "Eu bati no vidro por meses. Você foi a primeira pessoa que bateu de volta.",
  ],
  [
    "Contrabando",
    "MAYA",
    "Escondi uma cópia fora do laboratório. Se eu sumir, procurem a assinatura no canal de manutenção.",
  ],
  [
    "Ordem de entrada",
    "KAI",
    "Mandei a equipe parar. Alguém no meu canal repetiu a ordem… com a minha voz, dois segundos antes.",
  ],
  [
    "A identificação",
    "KAI",
    "Esse risco na placa... Fui eu que fiz. Pra reconhecer a minha no escuro.",
  ],
  [
    "A ponte",
    "ÍRIS",
    "Quando eu puxei o cabo, achei que ia morrer. Aí eu ouvi você respirando do outro lado.",
  ],
  [
    "O herdeiro",
    "CAEL",
    "Eles me perguntaram quem ficaria com as chaves quando eu morresse. Eu disse que ia ficar com elas.",
  ],
];
export const memories: MemoryEntry[] = archive.map(
  ([title, speaker, text], i) => {
    const id = "0" + (i + 1);
    return {
      id,
      floor: i + 1,
      title,
      speaker,
      text,
      imagePath: "/memories/" + id + ".jpg",
    };
  },
);
export function unlocked(entry: MemoryEntry, bits: number) {
  return !!(bits & (1 << (entry.floor - 1)));
}
// Arquivo permanente: preserva as memórias já vistas mesmo quando a campanha
// é reiniciada ou o histórico da campanha atual é apagado ao concluir.
export const archiveSlot = "np-memory-archive-v1";
export function mergeArchive(stored: number, saved: number) {
  return (stored | saved) & 127;
}
export function readArchive() {
  try {
    const n = Number(localStorage.getItem(archiveSlot));
    return Number.isInteger(n) && n > 0 && n <= 127 ? n : 0;
  } catch {
    return 0;
  }
}
export function writeArchive(bits: number) {
  const clean = bits & 127;
  try {
    localStorage.setItem(archiveSlot, String(clean));
  } catch {}
  return clean;
}
export function remember(saved: number) {
  const before = readArchive();
  const next = mergeArchive(before, saved);
  if (next !== before) writeArchive(next);
  return next;
}
export function archivedCount(bits: number) {
  return memories.reduce((n, m) => n + (unlocked(m, bits) ? 1 : 0), 0);
}
