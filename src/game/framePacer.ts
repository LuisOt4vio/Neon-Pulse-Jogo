/** Decide quais quadros passam quando há limite de FPS. */
export class FrameLimit {
  /** Quadros por segundo; 0 é sem limite. */
  fps = 0;
  private due = 0;
  /** `slack`: meio intervalo do monitor, para cair no quadro mais próximo. */
  pass(now: number, slack: number) {
    if (!this.fps) return true;
    if (now < this.due - slack) return false;
    const step = 1000 / this.fps;
    this.due = Math.max(this.due, now - step) + step;
    return true;
  }
  /** Quanto falta para o próximo quadro. */
  wait(now: number) {
    return this.fps ? this.due - now : 0;
  }
}

/**
 * Ritmo do jogo. Com VSync, um desenho por atualização do monitor. Sem VSync,
 * o próximo quadro começa assim que a placa termina o anterior: no navegador a
 * imagem nunca rasga, mas a tela sempre recebe o quadro mais recente.
 */
export class FramePacer {
  readonly limit = new FrameLimit();
  vsync = true;
  /** Intervalo medido entre atualizações do monitor, em milissegundos. */
  interval = 1000 / 60;
  private raf = 0;
  private timer = 0;
  private channel = new MessageChannel();
  private running = false;
  private lastTick = 0;
  private ticks: number[] = [];
  /** Quadros que a placa ainda não terminou, do mais antigo ao mais novo. */
  private pending: { fence: WebGLSync; at: number }[] = [];

  private draw: (now: number) => void;
  private racing: () => boolean;
  private gl: WebGL2RenderingContext;

  /** `racing`: só na partida; menu e pausa não precisam passar do monitor. */
  constructor(
    draw: (now: number) => void,
    racing: () => boolean,
    gl: WebGL2RenderingContext,
  ) {
    this.draw = draw;
    this.racing = racing;
    this.gl = gl;
    this.channel.port1.onmessage = this.race;
  }
  start() {
    this.running = true;
    this.next();
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.channel.port1.close();
    for (const { fence } of this.pending) this.gl.deleteSync(fence);
    this.pending.length = 0;
  }
  private next() {
    if (!this.running) return;
    // Aba escondida volta para o monitor, que para de chamar sozinho.
    if (!this.vsync && !document.hidden && this.racing())
      this.channel.port2.postMessage(0);
    else this.raf = requestAnimationFrame(this.tick);
  }
  private tick = (now: number) => {
    this.next();
    const gap = now - this.lastTick;
    this.lastTick = now;
    if (gap > 2 && gap < 60 && this.ticks.push(gap) >= 31) {
      this.interval = this.ticks.sort((a, b) => a - b)[15];
      this.ticks.length = 0;
    }
    if (this.limit.pass(now, this.interval / 2)) this.draw(now);
  };
  private race = () => {
    if (!this.running) return;
    const { gl } = this,
      now = performance.now();
    while (this.pending.length) {
      const { fence, at } = this.pending[0];
      if (
        now - at < 100 &&
        !gl.isContextLost() &&
        gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED
      )
        break;
      gl.deleteSync(fence);
      this.pending.shift();
    }
    // Um quadro na placa e outro a caminho: mais fila só aumentaria o atraso.
    if (this.pending.length > 1) return this.next();
    const left = this.limit.wait(now);
    if (left > 6) {
      this.timer = window.setTimeout(() => this.next(), left - 5);
      return;
    }
    this.next();
    if (!this.limit.pass(now, 0.2)) return;
    this.draw(now);
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (fence) this.pending.push({ fence, at: now });
    gl.flush();
  };
}
