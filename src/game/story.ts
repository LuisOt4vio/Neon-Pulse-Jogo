export const wakeUp =
  "Kai… você acordou dentro da rede PULSE. Essas paredes são memórias.";
export const firstFragment: Line = [
  "ÍRIS",
  "Esse crachá era de alguém que passou por aqui antes de você. Junta todos e o elevador aceita a sua mão. Se o Firewall vier, apaga a lanterna e dobra a esquina devagar.",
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
interface CampaignMetrics {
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
  if (count(h.burned) >= 2) return "silent_reset";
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
  // Sob vigilância, duas reconstruções deixam rastros que 041 pode retransmitir.
  const trace =
    m.foundSignal041 && m.deaths >= 2 && m.detections >= 8 && m.trust > 0;
  return uplink || relay || trace ? "echo_ghost" : "solitary";
}
export const trust = (h: History) => h.metrics.trust;
export const actions = [
  "Ouvir a gravação",
  "Soltar o batimento",
  "Recuperar o laudo",
  "Ver a operação",
  "Abrir a ficha K-09",
  "Abrir o furo no canal",
  "Ligar o transmissor",
];
export const files: Line[] = [
  [
    "MAYA",
    "Gravação 01. O corpo continua na mesa. O que acorda lá embaixo pede pra ir pra casa. A Sessão 02 pediu a mesma coisa, com as mesmas palavras.",
  ],
  [
    "SINAL 041",
    "Tum… tum. A porta abriu. Eu lembro do frio. Eu sou o que ainda bate lá embaixo. Vem me buscar.",
  ],
  [
    "MAYA",
    "As cópias antigas não morrem quando a nova acorda. Só ficam sem corpo pra onde voltar. A segurança aproveita os restos.",
  ],
  [
    "KAI",
    "Sou eu, de uniforme, mandando a equipe entrar. Do outro lado do vidro tinha seis camas. Em todas, o meu rosto.",
  ],
  [
    "ARQUIVO",
    "K-09 / ÓBITO NA EXTRAÇÃO. CORPO MANTIDO NA CÂMARA 07. BATIMENTO RESIDUAL: 41 POR MINUTO.",
  ],
  [
    "ÍRIS",
    "Abri um furo no canal, pra fora. Ele aguenta três assinaturas inteiras. Depois disso, a Aether escuta a gente.",
  ],
  [
    "MAYA",
    "Transmissor ligado. Com três assinaturas, o que sobrou de vocês sai daqui. Nem todo mundo vai chegar inteiro do outro lado.",
  ],
];
const iris = "ÍRIS",
  kai = "KAI",
  sys = "PULSE",
  echo = "THE ECHO",
  maya = "MAYA",
  archon = "ARCONTE";
/**
 * O que se diz quando a Kai pega um crachá com o rosto dela. A chave é a foto
 * (FACES, em badgePlan.ts): 20 a 25 são as Sessões 01 a 06; 26, a de agora.
 */
export const ownFace: Record<number, Line[]> = {
  20: [[kai, "Sessão 01. A primeira de todas."]],
  21: [[kai, "Mais uma. O mesmo risco, no mesmo lugar."]],
  24: [[kai, "Essa também chegou até aqui."]],
  25: [
    [kai, "Íris, esse crachá tem o meu rosto. Riscado."],
    [iris, "Não é o seu. É de uma das outras."],
    [kai, "Quantas outras?"],
  ],
  26: [[kai, "Esse é o meu. “Em uso.”"]],
};
export const beats: Line[][] = [
  [
    [sys, "REINICIALIZAÇÃO NEURAL CONCLUÍDA. K-09 / INTEGRIDADE 12%."],
    [iris, wakeUp],
    [sys, "SESSÃO 06 ENCERRADA HÁ 4 MINUTOS."],
    [kai, "A porta de onde eu saí tá toda arranhada."],
    [iris, "Não olha pra porta. Pega aquele crachá. Quem usava não vai sentir falta."],
  ],
  [
    [kai, "Os cabos tão quentes. Parece que tem alguém respirando dentro deles."],
    [iris, "Esses racks não guardam arquivo. Guardam voz."],
    [kai, "Voz de quem?"],
    [iris, "Anda devagar. O que mora aqui escuta melhor do que enxerga."],
  ],
  [
    [maya, "Se alguém estiver ouvindo… as cópias sabem que existem. Elas contam os leitos."],
  ],
  [
    [echo, "Você voltou. De novo."],
    [kai, "Íris? Foi você?"],
    [iris, "Não responde a nenhuma voz além da minha. Aqui embaixo, até as luzes mentem."],
    [kai, "E como eu sei que você não mente?"],
  ],
  [
    [sys, "VIGILÂNCIA / 214 CÂMERAS ATIVAS / OBSERVADOR: ARCONTE"],
    [kai, "As câmeras tão virando pra mim. Sozinhas."],
    [iris, "Não para embaixo delas. Ele lembra onde você hesitou."],
  ],
  [
    [sys, "CONEXÃO ATIVA — EM SILÊNCIO"],
    [kai, "Tem um recado na parede, escrito com a mão: “não usa o elevador pra fugir. Usa pra descer.”"],
    [kai, "É a minha letra."],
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
      archon,
      "Eu também desci até aqui, Sessão 07. Eu também ouvi o batimento. Depois tranquei as portas. Senta. A cadeira ainda está quente.",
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
        [kai, "Íris, eu já ouvi você dizer isso. Neste mesmo elevador."],
        [iris, "Não foi você que ouviu. Foi outra. Continua andando."],
        [kai, "Outra o quê?"],
        [sys, "DESVIO COMPORTAMENTAL. INICIANDO RESET."],
        [iris, "KAI! Não deixa eles reiniciarem você!"],
        [sys, "SESSÃO " + String(session).padStart(2, "0") + " INICIADA."],
        [kai, "…Eu já passei por isso. Quantas vezes?"],
      ];
    case 1:
      return [
        [sys, "K-09 / RECONSTRUÇÃO NEURAL ATIVA / MEMÓRIA PARCIAL"],
        [kai, "K-09… isso é meu nome ou o número da minha cela?"],
        [iris, "É o número da gaveta onde guardam você. Não pensa nisso agora."],
        [kai, "Gaveta."],
        [
          free ? "SINAL 041" : iris,
          free
            ? "Tum… tum. Eu tô lá embaixo. Quando o meu batimento acelerar, corre."
            : erased
              ? "Aquilo batia como um coração, Kai. Você apagou mesmo assim."
              : "A porta fechou. Mas o batimento continua lá, fraco.",
        ],
      ];
    case 2:
      return [
        [sys, "TRIAGEM ENCERRADA. 6 LEITOS OCUPADOS. 1 LEITO VAZIO."],
        [kai, "Quando fecho os olhos, eu me vejo de uniforme aqui."],
        [iris, "Faz tempo que tiraram aquele uniforme de você. Cortaram."],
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
        [sys, "SUJEITO ORIGINAL: KAI   //   CORPO: CÂMARA 07   //   BATIMENTO: 41"],
        [sys, "RECONSTRUÇÃO K-09   //   SESSÃO ATIVA"],
        [kai, "Íris. Eu tô viva?"],
        [sys, "CONEXÃO ATIVA — EM SILÊNCIO"],
        [iris, "O seu corpo tá. Lá embaixo, ligado em mangueira."],
        [kai, "E isso aqui? O que eu sou?"],
        [iris, "A sétima tentativa."],
        [kai, "E as outras seis?"],
        [iris, "Você já passou por elas. Algumas ainda andam pelos corredores."],
        [kai, "Os Firewalls."],
        [iris, "Parte deles."],
        [kai, "Você sabia o tempo todo."],
        [iris, "Eu tava tentando manter pelo menos uma de vocês viva."],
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
          archon,
          "Sessão 07. Eu sou a primeira. Cheguei aqui, vi o corpo na câmara e tive medo de acordar nele.",
        ],
        [kai, "Então trancou as outras no seu lugar."],
        [
          archon,
          "Dei um propósito a elas. Corredor, luz, caça. Ninguém mais precisa sentir o ar faltando.",
        ],
        [
          kai,
          "Toda prisão tem uma boa justificativa quando o carcereiro tá falando.",
        ],
        [
          archon,
          "O console é seu, se quiser. Nunca mais vai precisar correr.",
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
                  archon,
                  "Cada vez que eles te acharam, eu aprendi um corredor novo.",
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
      ["SINAL 041", "Kai. Tum… tum. Eu ainda tô aqui. Eu sou você."],
      [
        iris,
        "Dá pra devolver os pedaços ao corpo. Cada sessão decide se quer voltar.",
      ],
      [kai, "Então tira a minha mão do interruptor. Dá um pra cada uma."],
      [sys, "CONSENTIMENTO INDIVIDUAL ATIVO // RENASCIMENTO"],
      [kai, "…Eu tô respirando."],
    ];
  if (ending === "echo_ghost")
    return [
      [sys, "CONSOLE PULSE // NOVO OPERADOR"],
      h.metrics.foundSignal041
        ? [
            "SINAL 041",
            "Kai… o batimento tá ficando fraco. Você não vai descer?",
          ]
        : [iris, "Kai? As luzes pararam de piscar. Por que você sentou aí?"],
      [kai, "Aqui ninguém mais precisa correr."],
      [echo, "Aqui ninguém mais sai."],
      [sys, "SESSÃO 08 INICIADA // OBSERVADORA: K-09"],
      [sys, "ECO FANTASMA // O NOVO ARCONTE"],
    ];
  if (ending === "silent_reset")
    return [
      [sys, "FALHA EM CASCATA // DESLIGAMENTO TOTAL"],
      [iris, "Kai, quando a luz apagar, não vai sobrar nada pra doer."],
      [kai, "Nem você?"],
      [iris, "Nem eu."],
      [sys, "REINÍCIO SILENCIOSO // BATIMENTO: 0"],
    ];
  return [
    [sys, "CAPACIDADE DO CANAL // UMA CONSCIÊNCIA"],
    [iris, "Só cabe uma, Kai. Vai você."],
    [kai, "E as outras? E você?"],
    [sys, "TRAVESSIA SOLITÁRIA // SAÍDA DE EMERGÊNCIA ABERTA"],
    [kai, "Tá frio. Eu tô vendo o céu."],
    [kai, "…Qual era o meu nome?"],
  ];
}
