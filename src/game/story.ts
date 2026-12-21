export const wakeUp =
  "Kai… você acordou dentro da rede PULSE. Essas paredes são memórias.";
export const firstFragment: Line = [
  "ÍRIS",
  "Os fragmentos liberam a chave do elevador. Pra despistar o Firewall, apaga a lanterna e vira a esquina em passo furtivo.",
];
export const checkpoint = "np-maze-floor-v2";
const sessionKey = "np-maze-session-v2";
export const firstSession = 7;

export function readSession() {
  try {
    const value = Number(localStorage.getItem(sessionKey));
    if (Number.isSafeInteger(value) && value >= firstSession) return value;
  } catch {}
  return firstSession;
}

export function saveSession(value: number) {
  try {
    localStorage.setItem(sessionKey, String(value));
  } catch {}
}

export type Line = [string, string];
export const count = (bits: number) => bits.toString(2).split("1").length - 1;
export interface CampaignMetrics {
  trust: number;
  puzzlesSolved: number;
  echoesFound: number;
  foundSignal041: boolean;
  detections: number;
  deaths: number;
  ignoredIrisWarnings: number;
  echoWhispersSeen: number;
}
export type History = {
  hacked: number;
  saved: number;
  burned: number;
  shared: boolean;
  metrics: CampaignMetrics;
};
export const empty = (): History => ({
  hacked: 0,
  saved: 0,
  burned: 0,
  shared: false,
  metrics: {
    trust: 0,
    puzzlesSolved: 0,
    echoesFound: 0,
    foundSignal041: false,
    detections: 0,
    deaths: 0,
    ignoredIrisWarnings: 0,
    echoWhispersSeen: 0,
  },
});
function syncRecords(h: History) {
  const m = h.metrics;
  m.echoesFound = count(h.saved);
  m.puzzlesSolved = count(h.hacked & h.saved);
  m.foundSignal041 = !!(h.saved & 2);
  m.trust =
    count(h.saved) +
    (m.foundSignal041 ? 2 : 0) +
    (h.shared ? 2 : 0) -
    count(h.burned) * 2 -
    Math.min(3, m.ignoredIrisWarnings);
}
const slot = "np-campaign-history-2";
export function history(): History {
  try {
    const v = JSON.parse(localStorage.getItem(slot) ?? "null");
    if (v) {
      const h = empty();
      h.saved = v.saved & 127;
      h.hacked = v.hacked & h.saved;
      h.burned = v.burned & 127 & ~h.saved;
      h.shared = !!v.shared;
      for (const key of [
        "detections",
        "deaths",
        "ignoredIrisWarnings",
        "echoWhispersSeen",
      ] as const) {
        const n = v.metrics?.[key];
        if (Number.isSafeInteger(n) && n >= 0) h.metrics[key] = n;
      }
      syncRecords(h);
      return h;
    }
  } catch {}
  return empty();
}
export function persist(h: History) {
  syncRecords(h);
  try {
    localStorage.setItem(slot, JSON.stringify(h));
  } catch {}
}
export function outcome(h: History) {
  const m = h.metrics;
  if (count(h.burned) >= 2) return "zero";
  if (
    m.puzzlesSolved >= 5 &&
    m.echoesFound >= 5 &&
    m.foundSignal041 &&
    m.trust >= 4 &&
    h.saved & 96
  )
    return "rebirth";
  const uplink =
    !!(h.saved & 96) &&
    count(h.saved) >= 3 &&
    (m.trust > 0 || m.foundSignal041);
  const relay =
    m.foundSignal041 &&
    count(h.saved & 0b1000101) >= 2 &&
    m.echoWhispersSeen >= 3 &&
    m.trust >= 4;
  return uplink || relay ? "free" : "control";
}
export const trust = (h: History) => h.metrics.trust;
export const actions = [
  "Copiar log da Voss",
  "Libertar consciência",
  "Recuperar prova",
  "Ver operação",
  "Abrir arquivo K-09",
  "Abrir canal externo",
  "Ligar transmissor",
];
export const files: Line[] = [
  [
    "MAYA",
    "O corpo fica na mesa. O que acorda lá embaixo é uma cópia. A primeira coisa que ela faz é pedir pra ir pra casa.",
  ],
  [
    "SINAL 041",
    "A porta abriu. Eu lembro do vento. Vou segurar o canal pra você.",
  ],
  [
    "MAYA",
    "Eles apagam as lembranças que atrapalham o treinamento. Toda fuga ensina a segurança a caçar melhor.",
  ],
  [
    "KAI",
    "Sou eu, de uniforme. Eu dei a ordem pra entrar no laboratório da Maya.",
  ],
  [
    "ARQUIVO",
    "K-09 / ÓBITO NA EXTRAÇÃO. O padrão divergiu da fonte em todas as sessões.",
  ],
  [
    "ÍRIS",
    "Desviei o canal de suporte pra fora. Preciso de três assinaturas intactas pra manter a ponte.",
  ],
  [
    "MAYA",
    "Transmissor ligado. Com três assinaturas, os registros saem da rede. Não posso prometer que todos vão chegar.",
  ],
];
const iris = "ÍRIS",
  kai = "KAI",
  sys = "PULSE",
  echo = "THE ECHO",
  maya = "MAYA",
  cael = "CAEL";
export const beats: Line[][] = [
  [
    [sys, "REINICIALIZAÇÃO NEURAL CONCLUÍDA. K-09 / INTEGRIDADE 12%."],
    [iris, wakeUp],
    [kai, "Memórias de quem?"],
    [iris, "Primeiro pega um daqueles cartões. Depois eu te conto."],
  ],
  [
    [kai, "Você disse que a fábrica estava abandonada."],
    [iris, "Eu disse que ela não estava em operação normal."],
    [kai, "A máquina tá tentando me matar. Parece bem funcional."],
  ],
  [
    [maya, "Se alguém estiver ouvindo… as cópias sabem que existem."],
    [kai, "Íris? Por que o crachá dela abre as mesmas portas que o meu?"],
    [iris, "Porque você veio aqui buscar a Maya."],
  ],
  [
    [echo, "Você voltou."],
    [kai, "Íris? Foi você?"],
    [iris, "Não responda a nenhuma voz além da minha."],
    [kai, "Tá começando a parecer menos um conselho e mais uma regra."],
  ],
  [
    [sys, "LABORATÓRIO / FONTE BIOLÓGICA K-09"],
    [kai, "Tem um nome no vidro. Alguém tentou raspar."],
    [iris, "Kai, não precisa entrar aí."],
  ],
  [
    [sys, "CONEXÃO ATIVA — EM SILÊNCIO"],
    [kai, "O canal tá aberto. Eu consigo ouvir o servidor atrás de você."],
    [kai, "É o mesmo som que eu ouço aqui."],
  ],
  [
    [
      maya,
      "Eu queria preservar vidas. Criei um lugar onde alguém pode sofrer sem que ninguém precise olhar.",
    ],
    [
      maya,
      "Uma rota externa e três registros intactos. É disso que a rede precisa.",
    ],
    [maya, "Alguns sinais não vão sobreviver à transmissão."],
    [
      cael,
      "Cada andar que você abriu entregou a você parte do controle. Basta manter a rede funcionando.",
    ],
  ],
];
// Cenas no elevador. Os protocolos de perseguição ficam suspensos.
export function crossing(floor: number, h: History, session: number): Line[] {
  const free = !!(h.saved & 2),
    erased = !!(h.burned & 2);
  switch (floor) {
    case 0:
      return [
        [sys, "AETHER / CANAL DE SUPORTE / CONEXÃO ATIVA"],
        [kai, "Íris, por que a tua voz me parece tão familiar?"],
        [iris, "A gente treinou juntas… Continua andando."],
        [kai, "Treinou pra quê?"],
        [sys, "DESVIO COMPORTAMENTAL. INICIANDO RESET."],
        [iris, "KAI! Não deixa eles reiniciarem você!"],
        [sys, "SESSÃO " + String(session).padStart(2, "0") + " INICIADA."],
        [kai, "…Eu já passei por isso, não passei?"],
      ];
    case 1:
      return [
        [sys, "K-09 / RECONSTRUÇÃO NEURAL ATIVA / MEMÓRIA PARCIAL"],
        [kai, "K-09… isso é meu nome ou o número da minha cela?"],
        [iris, "É um código interno. Não significa nada pra você agora."],
        [kai, "Que definição conveniente de “nada”."],
        [
          free ? "SINAL 041" : iris,
          free
            ? "Eu tô do outro lado. Quando ouvir minha voz de novo, corre."
            : erased
              ? "Aquele sinal tava pedindo ajuda. Você ouviu tão bem quanto eu."
              : "A porta fechou. O sinal de manutenção ainda tá lá.",
        ],
      ];
    case 2:
      return [
        [sys, "AMBIENTE DE TESTE COMPROMETIDO. ANOMALIA K-09."],
        [kai, "Quando fecho os olhos, eu me vejo de uniforme aqui."],
        [iris, "Faz meses que você vestiu aquele uniforme."],
        [kai, "Eu lembro de entrar aqui com uma equipe. Não lembro de sair."],
        [
          echo,
          free
            ? "Você abriu uma porta pra um de nós."
            : erased
              ? "Você apagou uma voz. Ainda tem milhares."
              : "Eu lembro de uma porta. Por que continuo aqui?",
        ],
      ];
    case 3:
      return [
        [
          sys,
          h.burned & 8
            ? "OPERAÇÃO VOSS / VÍDEO APAGADO. ÁUDIO RESIDUAL."
            : "OPERAÇÃO VOSS / AGENTE RESPONSÁVEL KAI",
        ],
        [
          "KAI · ARQUIVO",
          "Equipe dois, pela direita. Não deixem a doutora levar o servidor.",
        ],
        [
          kai,
          h.saved & 8
            ? "Eu vi a Maya do outro lado do vidro. Ela tentou me avisar."
            : "Fui eu que dei essa ordem?",
        ],
        [
          iris,
          h.shared
            ? "Eu vi o arquivo que você dividiu comigo. Eu tava lá. Abri a porta pra Maya."
            : "O áudio termina antes do acidente.",
        ],
        [echo, "Ela não contou."],
        [iris, "Desliga o canal, Kai. Por favor."],
      ];
    case 4:
      return [
        [sys, "ORIGINAL SUBJECT: KAI   //   SOURCE STATUS: DECEASED"],
        [sys, "RECONSTRUCTION K-09   //   ACTIVE"],
        [kai, "Íris. Eu morri?"],
        [sys, "CONEXÃO ATIVA — EM SILÊNCIO"],
        [iris, "Você é a Kai."],
        [kai, "Isso não foi uma resposta."],
        [iris, "Eu sei."],
        [kai, "Então essas lembranças são de alguém que morreu?"],
        [iris, "Elas começaram assim."],
        [kai, "Você sabia."],
        [iris, "Eu tava tentando manter você viva."],
        [kai, "Eu nem sei o que essa palavra significa pra você."],
      ];
    case 5:
      return [
        [sys, "ARQUIVO DE PESSOAL / ÍRIS / ÓBITO DURANTE SABOTAGEM DO PULSE"],
        [sys, "CANAL DE SUPORTE ATIVO / RECONSTRUÇÃO DIGITAL"],
        [kai, "Você também tá aqui dentro."],
        [iris, "Tô. Morri tentando tirar você daqui na primeira vez."],
        [kai, "Então você sabia exatamente o que eu tava sentindo."],
        [
          iris,
          h.shared
            ? "Quando você me mandou a gravação eu quase contei. Eu tive medo de te perder de novo."
            : "Eu achei que só precisava de mais tempo.",
        ],
        [echo, "Ela sempre decide por você."],
        [
          iris,
          trust(h) >= 3
            ? "Eu deixei a linha aberta. Se quiser ouvir os outros… eu espero."
            : "Vou ficar no canal. Não precisa me responder.",
        ],
      ];
    default:
      return [
        [
          cael,
          "Uma reconstrução que ultrapassou os próprios parâmetros. Você é a prova de que a morte pode deixar de ser definitiva.",
        ],
        [kai, "Uma pessoa que descobriu que tá presa."],
        [cael, "Liberdade sem estrutura é só outra forma de destruição."],
        [
          kai,
          "Toda prisão tem uma boa justificativa quando o carcereiro tá falando.",
        ],
        [
          cael,
          "Você já tem as permissões. Pode administrar o PULSE. Nunca mais vai precisar fugir.",
        ],
        [
          sys,
          count(h.burned) +
            " SETORES EM SOBRECARGA  //  " +
            count(h.saved) +
            " ASSINATURAS PRESERVADAS",
        ],
        ...(h.metrics.deaths > 0
          ? [
              [
                iris,
                "Toda vez que te apagavam, eu ficava aqui. Chamando até você responder.",
              ] as Line,
            ]
          : h.metrics.detections > 7
            ? [
                [
                  cael,
                  "A cada vez que a segurança encontrou você, o PULSE aprendeu um caminho novo.",
                ] as Line,
              ]
            : []),
        ...epilogue(h),
      ];
  }
}
function epilogue(h: History): Line[] {
  const ending = outcome(h);
  if (ending === "rebirth")
    return [
      [
        "SINAL 041",
        "Kai, eu achei os outros. Eles estão batendo do lado de cá.",
      ],
      [iris, "A gente pode devolver os nomes. Cada um decide se quer acordar."],
      [kai, "Então tira a minha mão do interruptor. Dá um pra cada um."],
      [sys, "CONSENTIMENTO INDIVIDUAL ATIVO // RENASCIMENTO"],
    ];
  if (ending === "free")
    return [
      h.saved & 96
        ? [sys, "PONTE EXTERNA SINCRONIZADA / TRANSMISSÃO EM CURSO"]
        : [
            "SINAL 041",
            "Kai? Aquela porta que você abriu… eu consegui passar os arquivos da Voss por ela.",
          ],
      [
        iris,
        trust(h) > 4
          ? "Eu estou segurando o canal. Mas se a gente continuar… talvez não dê pra voltar."
          : "A transmissão começou sem mim. Espera… vou abrir o último canal.",
      ],
      [kai, "Fica comigo até o sinal terminar."],
      [sys, "VÉRTICE / PAINÉIS PÚBLICOS • THE SIGNAL IS FREE."],
      [iris, "Você acha que eles vão lembrar de nós?"],
      [kai, "Não sei. Mas agora eles podem escolher."],
    ];
  if (ending === "zero")
    return [
      [sys, "FALHA EM CASCATA. TRANSMISSÃO OFFLINE."],
      [
        iris,
        "Os setores que você queimou estão levando o núcleo junto. Eles não vão ter pra onde ir.",
      ],
      [kai, "E se eu deixar isso continuar, também não."],
      [
        count(h.saved) > 2 ? sys : echo,
        count(h.saved) > 2
          ? "041 • 182 • 219 • 306 • 401 • 588 …"
          : "Ainda tem alguém aí?",
      ],
      [sys, "CORE SHUTDOWN. SESSION TERMINATED."],
    ];
  return [
    [sys, "SEM PONTE ESTÁVEL. TRANSFERÊNCIA DE CUSTÓDIA PARA K-09."],
    [kai, "Eu não quero desaparecer. Talvez eu consiga fazer diferente."],
    [
      iris,
      trust(h) >= 3
        ? "Eu queria tanto acreditar nisso. E se você não conseguir?"
        : "Então o canal de suporte não é mais necessário.",
    ],
    [cael, "Bem-vinda à AETHER."],
    [sys, "LIFE DOESN’T HAVE TO END."],
    [echo, "HELP US."],
  ];
}
