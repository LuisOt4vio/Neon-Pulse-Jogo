/** Falso depois que o navegador recusa o mouse direto. */
let direct = true;

/**
 * Prende o mouse no jogo. No modo comum o navegador esconde o cursor e o puxa
 * de volta ao centro o tempo todo; quando se perde, a mira trava na borda da
 * tela e depois pula. O modo direto lê o aparelho e não depende do cursor.
 */
export async function holdPointer(canvas: HTMLElement, wantDirect: boolean) {
  if (wantDirect && direct)
    try {
      await canvas.requestPointerLock({ unadjustedMovement: true });
      return;
    } catch (e) {
      // Recusa passageira, como logo depois do Esc: o próximo clique tenta.
      if ((e as Error)?.name !== "NotSupportedError") return;
      direct = false;
    }
  try {
    await canvas.requestPointerLock();
  } catch {
    /* Q/E continuam disponíveis */
  }
}

/** Menor movimento, em pontos por aviso, que pode ser um pulo do ponteiro. */
const SUDDEN = 150;

/**
 * Tira os pulos do ponteiro. A mão acelera aos poucos; um salto enorme e
 * sozinho é erro do navegador. Na dúvida, segura um aviso (uns 7 ms): se o
 * próximo continuar no mesmo rumo, era um giro de verdade e passam os dois.
 */
export class Steady {
  private at = 0;
  private usual = 0;
  private held?: { x: number; y: number; size: number };

  reset() {
    this.usual = 0;
    this.held = undefined;
  }
  /** `at`: hora do aviso; `frame`: há quanto tempo o último quadro começou. */
  read(x: number, y: number, at: number, frame: number): [number, number] {
    const gap = Math.min(200, Math.max(0, at - this.at)),
      size = Math.hypot(x, y),
      { held } = this;
    this.at = at;
    this.usual *= Math.exp(-gap / 80);
    this.held = undefined;
    if (
      held &&
      size > held.size * 0.3 &&
      x * held.x + y * held.y > 0.5 * size * held.size
    ) {
      this.usual = Math.max(size, held.size);
      return [x + held.x, y + held.y];
    }
    // Com poucos quadros por segundo, cada aviso junta mais movimento.
    const pace = size * (16 / Math.min(48, Math.max(16, frame)));
    if (pace > Math.max(SUDDEN, this.usual * 5)) {
      this.held = { x, y, size };
      return [0, 0];
    }
    this.usual = Math.max(this.usual, size);
    return [x, y];
  }
}
