interface MemoryEntry {
  id: string;
  floor: number;
  title: string;
  speaker: string;
  text: string;
  imagePath: string;
}
const archive = [
  [
    "A assinatura",
    "VÉRTICE-01",
    "Eles disseram que eu não sentiria frio depois da transferência. Pedi pra ligar pra minha mãe antes. Deixaram. Depois apagaram o número.",
  ],
  [
    "Atrás do vidro",
    "SINAL 041",
    "O barulho atrás da parede não é ventilação. É gente tentando lembrar como se puxa o ar. Eu bati no vidro por meses. Você foi a primeira que bateu de volta.",
  ],
  [
    "O erro da triagem",
    "MAYA",
    "Laudo rasurado: Vértice-01 continua acordando em cópias novas. As antigas não estão morrendo. Escondi uma delas no canal de manutenção. Se eu sumir, procurem lá.",
  ],
  [
    "Espelho quebrado",
    "KAI",
    "Mandei a equipe parar. Alguém no meu canal repetiu a ordem… com a minha voz, dois segundos antes. A Aether tem a minha voz desde a Sessão 01.",
  ],
  [
    "Olho de vidro",
    "KAI",
    "Risquei essa placa pra reconhecer a minha no escuro. No Arquivo achei mais seis. Todas com o mesmo risco. Todas com o meu nome.",
  ],
  [
    "A ponte",
    "ÍRIS",
    "Quando eu puxei o cabo, achei que ia morrer. Morri. O código do elevador não te salva, Kai. Se chegar lá embaixo, procura o batimento 041.",
  ],
  [
    "O herdeiro",
    "CAEL",
    "Fundimos os chefes de segurança aos corredores: precisávamos de vigias que nunca dormissem. Quando a Sessão 01 chegou ao Coração, ofereci as minhas chaves. Ela aceitou. Nunca mais saiu.",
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
      imagePath: "/memories/" + id + ".webp",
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
