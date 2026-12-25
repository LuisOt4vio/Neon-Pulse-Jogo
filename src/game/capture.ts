// Janela e pulso do jumpscare (segundos desde capture()).
// Compartilhado entre a câmera (GameScene), o overlay (App/CSS) e o áudio.
export const CAPTURE = {
  start: 0.076, // primeiro quadro do Firewall
  cut: 2.06, // corte seco para o preto
  end: 2.4, // tela de sessão encerrada
  fov: 78, // FOV de gameplay
  minLead: 0.5,
  maxLead: 0.6,
} as const;

interface CapturePulse {
  /** Instante do impacto como fração da janela visível (start → cut). */
  impact: number;
  /** Zoom de FOV no impacto, em graus. */
  punch: number;
  /** Multiplicador do tremor da câmera. */
  shake: number;
  /** Multiplicador da torção (roll) da câmera. */
  roll: number;
  /** Velocidade do tremor e da recuperação do FOV. */
  rate: number;
  /** Opacidade do flash rápido (0–1). */
  flash: number;
  /** Peso do impacto sonoro. */
  weight: number;
  /** Ajuste de altura (frequência) do impacto sonoro. */
  pitch: number;
  /** Golpes secundários: [atraso em segundos, ganho]. */
  echo?: readonly (readonly [number, number])[];
}

// Sentinel, Interceptor, Warden, Mímico, Vigia, Ceifador, Arconte.
export const capturePulses: readonly CapturePulse[] = [
  {
    impact: 0.244,
    punch: 16,
    shake: 1.1,
    roll: 0.7,
    rate: 1,
    flash: 0.55,
    weight: 0.88,
    pitch: 1,
    echo: [[0.3, 0.42]], // a cabeça dela no chão
  },
  {
    impact: 0.3548,
    punch: 15,
    shake: 1,
    roll: 1.7,
    rate: 1.45,
    flash: 0.48,
    weight: 0.8,
    pitch: 1.22,
    echo: [
      [0.36, 0.45], // mordidas
      [0.64, 0.5],
    ],
  },
  {
    impact: 0.2742,
    punch: 22,
    shake: 1.45,
    roll: 0.55,
    rate: 0.72,
    flash: 0.72,
    weight: 1.15,
    pitch: 0.8,
    echo: [
      [0.5, 0.45], // para no peito dele
      [1.36, 0.7], // as costelas fecham
    ],
  },
  {
    impact: 0.4254,
    punch: 13,
    shake: 1.15,
    roll: 1.25,
    rate: 1.65,
    flash: 0.5,
    weight: 0.9,
    pitch: 1.38,
    echo: [
      [0.16, 0.4],
      [0.55, 0.5], // arranca a máscara
    ],
  },
  {
    impact: 0.4405,
    punch: 26,
    shake: 0.7,
    roll: 0.25,
    rate: 0.55,
    flash: 0.62,
    weight: 0.9,
    pitch: 0.94,
    echo: [[0.77, 0.45]], // a pupila abre
  },
  {
    impact: 0.2742,
    punch: 12,
    shake: 1.15,
    roll: 2.1,
    rate: 1.25,
    flash: 0.52,
    weight: 0.86,
    pitch: 1.12,
    echo: [[0.4, 0.6]], // a cabeça no chão
  },
  {
    impact: 0.5161,
    punch: 28,
    shake: 1.6,
    roll: 1.1,
    rate: 0.62,
    flash: 0.92,
    weight: 1.18,
    pitch: 0.72,
    echo: [
      [0.28, 0.4], // a chave vira
      [0.46, 0.6], // a boca abre
    ],
  },
];

const span = CAPTURE.cut - CAPTURE.start;

export function captureLead(random = Math.random()): number {
  return CAPTURE.minLead + (CAPTURE.maxLead - CAPTURE.minLead) * random;
}

export function capturePulse(floor: number): CapturePulse {
  return capturePulses[floor] ?? capturePulses[0];
}

export function captureImpact(floor: number): number {
  return Math.max(0.235, CAPTURE.start + capturePulse(floor).impact * span);
}

/**
 * FOV da câmera de captura em função do tempo (s).
 * Antes do impacto recua de leve; no impacto dá o soco de zoom e oscila até assentar.
 */
export function captureFov(floor: number, t: number): number {
  const pulse = capturePulse(floor);
  const base = CAPTURE.fov,
    u = t - captureImpact(floor),
    rate = pulse.rate;
  let fov: number;
  if (u < 0) {
    const pre = Math.max(0, 1 + u / 0.09);
    fov = base + 0.18 * pulse.punch * pre * pre;
  } else {
    const swing = (x: number, gain: number) =>
      gain * Math.exp(-x * 13 * rate) * Math.cos(x * 31 * rate);
    fov = base - pulse.punch * swing(u, 1);
    for (const [at, gain] of pulse.echo ?? [])
      if (u >= at) fov -= pulse.punch * swing(u - at, gain);
  }
  return Math.min(112, Math.max(48, fov));
}

/** Intensidade do tremor da câmera em função do tempo (s). */
export function captureShake(floor: number, t: number): number {
  const pulse = capturePulse(floor),
    u = t - captureImpact(floor),
    rate = pulse.rate;
  if (u < 0) {
    const pre = Math.max(0, 1 + u / 0.11);
    return 0.18 * pulse.shake * pre * pre;
  }
  let shake = pulse.shake * Math.exp(-u * (8.5 + 4 * rate));
  for (const [at, gain] of pulse.echo ?? [])
    if (u >= at) shake += pulse.shake * gain * Math.exp(-(u - at) * 13 * rate);
  return shake;
}
