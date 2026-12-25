// Resolve qualquer caixa só com o teclado. Serve aos testes de lógica (Node) e
// ao teste da campanha (navegador), que passam as próprias teclas.
//
// io: board() → estado; done() → pronta; digit(n) toca 1–9; tap() toca Espaço;
// hold(on) segura Espaço; axis(x, y) segura as setas; arrow(dx, dy) toca uma
// seta; tick(dt) anda o relógio; now() → hora do jogo.
import { affected } from "../src/game/breakers.ts";
import { middle } from "../src/game/jam.ts";

export function solveBoard(io) {
  const b = io.board();
  const wait = (test, dt = 1 / 120, limit = 60) => {
    for (let t = 0; t < limit && !io.done() && !test(); t += dt) io.tick(dt);
  };
  switch (b.kind) {
    case "wires": {
      const { colors, order } = b.wires;
      for (let i = 0; i < colors.length; i++) {
        wait(() => io.board().surge === "calm");
        io.digit(i + 1);
        io.digit(order[i] + 1);
      }
      break;
    }
    case "breakers": {
      const on = b.breakers.on,
        n = on.length;
      for (let mask = 0; mask < 1 << n; mask++) {
        const t = on.slice();
        for (let i = 0; i < n; i++)
          if (mask & (1 << i)) for (const j of affected(n, i)) t[j] = !t[j];
        if (!t.every(Boolean)) continue;
        for (let i = 0; i < n; i++) if (mask & (1 << i)) io.digit(i + 1);
        break;
      }
      break;
    }
    case "valve": {
      const n = b.valve.bands.length;
      for (let g = 0; g < n; g++) {
        io.hold(true);
        wait(() => io.board().valve.p >= b.valve.bands[g], 1 / 240);
        io.hold(false);
        io.tick(1 / 240);
      }
      break;
    }
    case "fuses": {
      const { amps, lines } = b.fuses,
        used = new Set(),
        pairs = [];
      const fill = (k) => {
        if (k === lines.length) return true;
        for (let i = 0; i < amps.length; i++)
          for (let j = i + 1; j < amps.length; j++) {
            if (used.has(i) || used.has(j)) continue;
            if (amps[i] + amps[j] !== lines[k].need) continue;
            used.add(i).add(j);
            pairs[k] = [i, j];
            if (fill(k + 1)) return true;
            used.delete(i);
            used.delete(j);
          }
        return false;
      };
      fill(0);
      pairs.forEach((pair, k) => {
        for (const i of pair) {
          io.digit(i + 1);
          io.digit(k + 1);
        }
      });
      break;
    }
    case "crank": {
      let on = false;
      wait(() => {
        const { speed, lo, hi } = io.board().crank,
          want = speed < (lo + hi) / 2;
        if (want !== on) io.hold((on = want));
        return false;
      });
      io.hold(false);
      break;
    }
    case "jam": {
      const n = b.jam.junk.length;
      for (let i = 0; i < n; i++) {
        io.digit(i + 1);
        wait(() => {
          const j = io.board().jam,
            o = j.junk[i];
          if (o.out) return true;
          const gap = middle(j, o.x + 0.02) - o.y;
          io.axis(
            Math.abs(gap) < 0.03 ? 1 : 0,
            Math.sign(gap) * +(Math.abs(gap) > 0.006),
          );
          return false;
        });
        io.axis(0, 0);
      }
      break;
    }
    case "heart":
      wait(() => {
        if (io.now() >= io.board().heart.beats[0]) io.tap();
        return false;
      });
      break;
    case "pipes": {
      const { w, answer } = b.pipes;
      for (const [i, turn] of answer) {
        const at = () => io.board().pipes.cursor;
        while (!io.done() && at() % w !== i % w)
          io.arrow(Math.sign((i % w) - (at() % w)), 0);
        while (!io.done() && at() !== i) io.arrow(0, Math.sign(i - at()));
        while (!io.done() && io.board().pipes.tiles[i].turn !== turn) io.tap();
      }
    }
  }
}
