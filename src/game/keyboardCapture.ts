type KeyboardCaptureAPI = {
  lock(codes: string[]): Promise<void>;
  unlock(): void;
};

// Escape stays with the browser: a normal press can still release the mouse.
const gameCodes = [
  ...Array.from({ length: 26 }, (_, i) => `Key${String.fromCharCode(65 + i)}`),
  ...Array.from({ length: 10 }, (_, i) => `Digit${i}`),
  "ControlLeft", "ControlRight", "ShiftLeft", "ShiftRight",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "F2", "F3",
];

export class KeyboardCapture {
  private revision = 0;
  private pending = false;
  active = false;
  private api() {
    return (navigator as Navigator & { keyboard?: KeyboardCaptureAPI }).keyboard;
  }
  async acquire() {
    if (this.active && document.fullscreenElement) return true;
    if (this.pending) return false;
    const keyboard = this.api();
    if (!keyboard?.lock || !document.documentElement.requestFullscreen) return false;
    const revision = ++this.revision;
    this.pending = true;
    try {
      // F11 is not sufficient: reserved shortcuts require API fullscreen.
      if (!document.fullscreenElement)
        await document.documentElement.requestFullscreen();
      if (revision !== this.revision) return false;
      await keyboard.lock(gameCodes);
      if (revision !== this.revision) keyboard.unlock();
      else this.active = true;
    } catch {
      // The caller must keep gameplay stopped if permission is denied.
      this.active = false;
    } finally {
      this.pending = false;
    }
    return this.active && !!document.fullscreenElement;
  }
  release() {
    this.revision++;
    this.active = false;
    this.api()?.unlock();
  }
}
