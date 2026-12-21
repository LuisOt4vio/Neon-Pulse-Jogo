// Detalhes impressos uma vez por setor. O canal alfa do piso guarda umidade.
type Paint = CanvasRenderingContext2D;
function stroke(p: Paint, d: string, width: number, color: string) {
  p.lineWidth = width;
  p.strokeStyle = color;
  p.stroke(new Path2D(d));
}
function fastener(p: Paint, x: number, y: number) {
  p.fillStyle = "#101920";
  p.fillRect(x - 3, y - 3, 6, 6);
  p.fillStyle = "#8593a0";
  p.fillRect(x - 2, y - 2, 4, 2);
}
export function deck(p: Paint, level: number) {
  p.fillStyle = "#080e14";
  p.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      p.save();
      p.translate(i * 128, j * 128);
      const slab = new Path2D("M2 9L9 2H119L126 9V119L119 126H9L2 119Z");
      const face = p.createLinearGradient(0, 0, 97, 144);
      face.addColorStop(0, "#53616a");
      face.addColorStop(0.38, "#34414d");
      face.addColorStop(1, "#252e3b");
      p.fillStyle = face;
      p.fill(slab);
      stroke(p, "M2 119V9L9 2H119", 1.7, "#809098");
      stroke(p, "M126 9V119L119 126H9", 2, "#18232b");
      for (const x of [10, 118]) for (const y of [10, 118]) fastener(p, x, y);
      if (i === 0 || i === 3 || (level === 1 && j % 2 === 1)) {
        for (let row = 0; row < 2; row++)
          for (let k = 0; k < 14; k++) {
            const x = 17 + 7 * k,
              y = 16 + row * 52;
            p.fillStyle = "#0b1118";
            p.fillRect(x, y, 4, 45);
            p.fillStyle = "#66767d";
            p.fillRect(x + 4, y + 2, 1, 44);
          }
      } else {
        stroke(p, "M22 11H106L116 21V107L106 117H22L12 107V21Z", 1, "#17202b");
        for (let k = 0; k < 7; k++)
          stroke(
            p,
            "M" + (42 + 6 * k) + " 20l-4 6",
            3,
            k % 2 ? "#2a343f" : "#758089",
          );
        stroke(p, "M49 108H79", 5, "#141b24");
        stroke(p, "M49 111H79", 1, "#73818a");
      }
      p.restore();
    }
  for (let k = 0; k < 550; k++) {
    const x = Math.random() * 512,
      y = Math.random() * 512;
    p.fillStyle = k % 3 ? "#d5f6ff23" : "#06081666";
    p.fillRect(x, y, Math.random() * 13, 0.8);
  }
}
export function cabinet(p: Paint) {
  p.save();
  for (let i = 0; i < 4; i++) {
    p.save();
    p.translate(i * 128, 0);
    const glass = p.createLinearGradient(0, 0, 100, 170);
    glass.addColorStop(0, "#a1f9ff18");
    glass.addColorStop(0.5, "#0b101800");
    glass.addColorStop(1, "#00040a48");
    p.fillStyle = glass;
    p.fillRect(9, 99, 110, 354);
    for (const x of [7, 120]) {
      stroke(p, "M" + x + " 32v438", 4, "#131f2b");
      stroke(p, "M" + x + " 32v438", 1, "#637785");
      for (const y of [47, 231, 458]) fastener(p, x, y);
    }
    for (let j = 0; j < 4; j++) {
      const x = 17 + j * 24;
      p.fillStyle = "#141e24";
      p.fillRect(x, 454, 20, 12);
      p.fillStyle = "#647583";
      p.fillRect(x, 455, 20, 1);
    }
    p.restore();
  }
  // A fiação em relevo é montada em rackDepth.
  for (const y of [11, 501]) {
    p.fillStyle = "#060b12";
    p.fillRect(0, y - 10, 512, 20);
    p.fillStyle = "#273540";
    p.fillRect(0, y - 6, 512, 11);
    p.fillStyle = "#899eaa";
    p.fillRect(0, y - 5, 512, 2);
    for (let x = 18; x < 512; x += 64) {
      p.fillStyle = "#101821";
      p.fillRect(x, y - 8, 11, 16);
      p.fillStyle = "#52616b";
      p.fillRect(x + 2, y - 7, 6, 9);
    }
  }
  p.restore();
}
