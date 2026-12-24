import { keyName, prefs } from "./game/settings";
import type { Dialogue } from "./game/dialogue";
import { useLayoutEffect, useRef } from "react";
import { shots, type IntroClock } from "./game/prologue";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const fract = (n: number) => n - Math.floor(n);
const art = (i: number) => "/intro/0" + (i + 1) + ".webp";

// Coordenadas da arte em frações do quadro 16:9, antes da projeção.
function frame(i: number, u: number, w: number, h: number) {
  const zoom = [
    1.12 + 0.08 * u,
    1.14 + 0.12 * u,
    1.14 + 0.09 * u,
    1.34 + 0.18 * u,
  ][i];
  const W = Math.max(w, (h * 16) / 9) * zoom,
    H = (W * 9) / 16;
  const focus = [0.585, 0.46, 0.67, 0.53][i];
  const x = -(W - w) * focus + (i === 0 ? (0.5 - u) * 0.025 * w : 0);
  const top = [
    0.064 + 0.012 * u,
    0.094 + 0.012 * u,
    0.087 + 0.019 * u,
    0.011 + 0.057 * u,
  ][i];
  const offset = Math.max(top * H, [0.26, 0.32, 0.33, 0.4][i] * H - 0.41 * h);
  const y = -Math.min(offset, H * (i === 3 ? 0.773 : 1) - h);
  return { x, y, W, H };
}

export default function Intro({
  clock,
  dialogue,
  session,
}: {
  clock: IntroClock;
  dialogue: Dialogue;
  session: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = root.current!,
      canvas = host.querySelector("canvas")!,
      ctx = canvas.getContext("2d")!;
    const images = host.querySelectorAll<HTMLElement>(".intro-frame");
    const label = host.querySelector("b")!,
      line = host.querySelector("strong")!,
      bar = host.querySelector("i")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const seeds = Array.from({ length: 132 }, () => [
      Math.random(),
      Math.random(),
      Math.random(),
    ]);
    let w = 0,
      h = 0,
      raf = 0,
      last = -1,
      typed = -1,
      next = 0;
    function resize() {
      w = host.clientWidth;
      h = host.clientHeight;
      const scale = Math.min(1, 1080 / w, 650 / h);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);
    function paint() {
      raf = requestAnimationFrame(paint);
      const i = Math.max(clock.shot, 0),
        shot = shots[i];
      const t = Math.max(0, clock.elapsed - shot.start);
      if (i !== last) {
        images.forEach((img, j) => {
          img.hidden = j !== i;
        });
        host.dataset.shot = String(i);
        label.textContent = shot.speaker;
        next = 0;
        last = i;
        typed = -1;
      }
      const chars = calm.matches
        ? shot.line.length
        : clock.shot < 0
          ? 0
          : dialogue.snapshot();
      if (chars !== typed && typed < shot.line.length) {
        line.textContent = shot.line.slice(0, chars);
        typed = chars;
      }
      bar.style.transform = "scaleX(" + clamp(clock.hold) + ")";
      const help = i === 3 && t > 4.1;
      if (host.classList.contains("instructions") !== help)
        host.classList.toggle("instructions", help);
      if (clock.elapsed + 0.0007 < next) return;
      next = Math.max(next + 1 / 60, clock.elapsed + 0.007);
      const u = calm.matches ? 0.28 : clamp(t / (shot.end - shot.start));
      const { x, y, W, H } = frame(i, u, w, h);
      const jitter =
        !calm.matches && i === 1
          ? Math.min(h / 80, 1.3 + 5 * Math.exp(-t * 6))
          : 0;
      const image = images[i];
      image.style.transform =
        "translate3d(" +
        (x + jitter * Math.sin(t * 105)) +
        "px," +
        (y + jitter * Math.sin(t * 82)) +
        "px,0) scale(" +
        W / 1344 +
        ")";
      host.style.setProperty(
        "--fade",
        String(clamp((clock.elapsed - (shots[3].end - 0.24)) / 0.24)),
      );
      ctx.clearRect(0, 0, w, h);
      if (calm.matches) return;
      // Breve perda de sincronismo na entrada do laboratório. Amostrar só a cápsula,
      // sem reexibir os textos originais ou a área de spoiler do monitor.
      if (i === 2 && t < 0.32) {
        const still = image.querySelector("img")!;
        if (still.naturalWidth) {
          const tick = Math.floor(t * 22);
          for (let j = 0; j < 5; j++) {
            const row = 0.2 + 0.43 * fract(j * 0.63 + tick * 0.17);
            const band = 0.006 + 0.012 * fract(j * 0.32);
            ctx.globalAlpha = 0.68 * (1 - t / 0.32);
            ctx.drawImage(
              still,
              0.43 * still.naturalWidth,
              row * still.naturalHeight,
              0.48 * still.naturalWidth,
              band * still.naturalHeight,
              x + W * (0.43 + 0.023 * Math.sin(tick + j)),
              y + row * H,
              0.48 * W,
              band * H,
            );
          }
          ctx.globalAlpha = 1;
        }
      }
      // Um caminho para o conjunto de partículas de cada cena.
      ctx.beginPath();
      for (let j = 0; j < [132, 68, 36, 26][i]; j++) {
        const [a, b, c] = seeds[j];
        if (i === 0) {
          const px = fract(a - t * (0.12 + 0.11 * c)) * w,
            py = fract(b + t * (1.25 + c)) * h;
          ctx.moveTo(px, py);
          ctx.lineTo(px - 4 - c * 4, py + 14 + c * 20);
        } else if (i === 1) {
          const age = fract(a + t * (1 + c)),
            px = x + W * (0.871 - age * age * (0.12 + b * 0.74)),
            py = y + H * (0.485 + (c - 0.55) * age * 1.5 + 0.16 * age * age);
          ctx.moveTo(px, py);
          ctx.lineTo(px + 2 + age * 19, py - (c - 0.55) * 13);
        } else if (i === 2) {
          const px = x + W * (0.606 + a * 0.138),
            py = y + H * (0.69 - fract(b + t * (0.23 + c * 0.31)) * 0.52);
          ctx.moveTo(px + 1 + c * 2, py);
          ctx.arc(px, py, 1 + c * 2, 0, Math.PI * 2);
        } else {
          const px = fract(a + t * 0.045) * w,
            py = fract(b - t * (0.05 + c * 0.1)) * h;
          ctx.moveTo(px, py);
          ctx.lineTo(px + 2 + c * 3, py);
        }
      }
      ctx.lineWidth = i === 1 ? 1.6 : 1;
      ctx.strokeStyle = ["#c1e6ff67", "#a5edffff", "#bcffff85", "#51fafa99"][i];
      ctx.stroke();
      if (i === 2 && t < 0.26) {
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = j % 2 ? "#00ffff30" : "#ff00682b";
          ctx.fillRect(
            0,
            fract(j * 0.618 + Math.floor(t * 21) * 0.25) * h,
            w,
            2 + (j % 5),
          );
        }
      }
      if (
        i === 1 &&
        (t < 0.22 || (t > 1.15 && t < 1.3) || (t > 2.84 && t < 3.01))
      ) {
        ctx.beginPath();
        for (let j = 0; j < 3; j++) {
          const seed = Math.floor(t * 29) + j * 17;
          ctx.moveTo(x + W * 0.87, y + H * 0.49);
          for (let n = 1; n <= 14; n++)
            ctx.lineTo(
              x + W * (0.87 - 0.011 * n * (j + 1) + 0.011 * Math.sin(seed * n)),
              y +
                H *
                  (0.49 + (j - 1) * n * 0.027 + 0.025 * Math.cos(seed + n * 7)),
            );
        }
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#4095ff7f";
        ctx.stroke();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = "#cbffff";
        ctx.stroke();
      }
      const px = x + W * [0.4, 0.87, 0.675, 0.57][i],
        py = y + H * [0.13, 0.49, 0.26, 0.396][i];
      const r = Math.max(1, W * [0.21, 0.18, 0.14, 0.085][i]);
      const glow = ctx.createRadialGradient(px, py, 0, px, py, r);
      glow.addColorStop(0, i === 0 ? "#caeeff70" : "#38edffb0");
      glow.addColorStop(1, "#00caff00");
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.58 + 0.38 * Math.sin(t * (i === 1 ? 11 : 5));
      ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
      ctx.globalAlpha = 1;
      if (i === 1 && t < 0.12) {
        ctx.fillStyle = "rgba(255,255,255," + (1 - t / 0.12) + ")";
        ctx.fillRect(0, 0, w, h);
      }
    }
    paint();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [clock, dialogue]);
  return (
    <div className="intro" ref={root}>
      {shots.map((s, i) => (
        <div className="intro-frame" key={s.start} hidden={i !== 0}>
          <img src={art(i)} alt="" fetchPriority={i === 0 ? "high" : "auto"} />
          {i === 2 && <div className="crt-noise" />}
        </div>
      ))}
      <canvas aria-hidden="true" />
      <div className="intro-line">
        <b />
        <strong />
      </div>
      <div className="intro-controls">
        <b>SESSÃO {String(session).padStart(2, "0")}　//　WAKE UP</b>
        <strong>
          [{keyName(prefs().keys.KeyF)}] Lanterna　 [
          {keyName(prefs().keys.ShiftLeft)}] Correr　 [Segure Tab] Croqui
        </strong>
        Você acordou de novo. Não faça barulho. Desça até o Sinal 041.
      </div>
      <div className="skip-intro">
        CLIQUE PARA AVANÇAR　·　SEGURE ESPAÇO PARA PULAR
        <i />
      </div>
    </div>
  );
}
