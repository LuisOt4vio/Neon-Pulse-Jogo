// Voz, relação FM, peso do impacto e frequência das interrupções.
const profiles = [
  [1, 1.41, 1, 0],
  [1.31, 2.73, 0.84, 0],
  [0.72, 1.17, 1.7, 0],
  [0.97, 3.12, 1, 13],
  [1.16, 4.23, 0.94, 21],
  [1.43, 2.27, 0.9, 0],
  [0.81, 1.61, 1.85, 0],
];
export function scream(c: BaseAudioContext, kind = 0) {
  const [voice, ratio, weight, chop] = profiles[kind] ?? profiles[0];
  const rate = 32000,
    buffer = c.createBuffer(2, rate * 0.74, rate);
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  const tau = 2 * Math.PI,
    noise = () => Math.random() * 2 - 1;
  function resonance(hz: number, width: number) {
    const r = Math.exp((-Math.PI * width) / rate),
      a = 2 * r * Math.cos((tau * hz) / rate);
    let last = 0,
      prev = 0;
    return (x: number) => {
      const sample = x + a * last - r * r * prev;
      const y = (sample - prev) * (1 - r);
      prev = last;
      last = sample;
      return y;
    };
  }
  function throat(scale: number) {
    const low = resonance(850 * scale, 190),
      mid = resonance(1280 * scale, 260),
      high = resonance(2750 * scale, 450);
    let phase = 0,
      jitter = 1,
      cycle = 1;
    return (hz: number, air: number) => {
      phase += (hz * jitter) / rate;
      if (phase >= 1) {
        phase--;
        jitter = 1 + 0.068 * noise();
        cycle = 0.88 + 0.22 * noise();
      }
      const pulse = phase < 0.56 ? Math.sin((phase * tau) / 0.56) * cycle : 0;
      const x = pulse + noise() * air;
      return low(x) + 0.82 * mid(x) + 0.48 * high(x);
    };
  }
  const high = throat(0.93 + 0.19 * voice),
    low = throat(0.71),
    rasp = resonance(2060, 1320);
  let bass = 0,
    carrier = 0,
    modulator = 0;
  for (let i = 0; i < left.length; i++) {
    const t = i / rate,
      drop = Math.max(0, (t - 0.54) / 0.2);
    const pitch =
      voice *
      (342 +
        241 * (1 - Math.exp(-t * 32)) -
        131 * t +
        32 * Math.sin(53 * t) +
        14 * Math.sin(175 * t) -
        164 * drop);
    const breath = 0.23 + 0.1 * Math.sin(t * 89) + drop * 0.36;
    const cry = high(pitch, breath),
      growl = low(pitch * 0.321, 0.19);
    const attack = Math.exp(-t * 19);
    bass += (tau * (51 / Math.sqrt(weight) + 136 * attack)) / rate;
    const slam =
      weight * Math.sin(bass) * Math.exp(-t * 6) + noise() * 0.84 * attack;
    const bend =
      kind === 5
        ? 1.6 - 1.36 * t
        : kind === 1
          ? 0.64 + t * 1.32
          : 1 + 0.16 * Math.sin(t * (14 + kind));
    carrier += (tau * pitch * bend) / rate;
    modulator += (tau * pitch * ratio) / rate;
    const fm =
      (2.1 + 2.8 * attack + 1.5 * Math.sin(t * 83)) * Math.sin(modulator);
    const metal = Math.sin(carrier + fm) + 0.38 * Math.sin(carrier * 1.49 - fm);
    const gate =
      chop && Math.sin(tau * chop * t + Math.sin(t * 23)) < -0.38 ? 0.21 : 1;
    const rip = rasp(noise()) * (chop ? 0.68 : 0.29);
    const env = 0.79 * Math.min(1, t / 0.0015, (0.74 - t) / 0.034);
    const center = slam + gate * (cry * 1.54 + growl * weight + 0.34 * metal);
    left[i] =
      env *
      Math.tanh(
        2.7 * (center + gate * rip + 0.1 * Math.sin(carrier * 0.98 + fm)),
      );
    right[i] =
      env *
      Math.tanh(
        2.7 * (center - rip * 0.68 + 0.12 * Math.sin(carrier * 1.03 - fm)),
      );
  }
  return buffer;
}
