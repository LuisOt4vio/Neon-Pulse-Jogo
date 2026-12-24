import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MIN_TO_SPRINT,
  READY_AT,
  RECOVER_IDLE,
  RECOVER_WALK,
  SPRINT_DELAY,
  SPRINT_DRAIN,
  canSprint,
  stepStamina,
} from "../src/game/stamina.ts";

const start = { energy: 100, tired: false, recoverAt: 0 };

test("Corrida drena em ritmo constante e para ao zerar", () => {
  let state = { ...start };
  let time = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 120; i++) {
    time += dt;
    state = stepStamina(state, true, true, time, dt);
  }
  assert.ok(Math.abs(state.energy - (100 - SPRINT_DRAIN * 2)) < 1e-6);
  assert.equal(state.tired, false);
  assert.ok(canSprint(state.energy, state.tired));
  let frames = 0;
  while (state.energy > 0 && frames < 1000) {
    time += dt;
    state = stepStamina(state, true, true, time, dt);
    frames++;
  }
  assert.equal(state.energy, 0);
  assert.equal(state.tired, true);
  // Totalmente exausto não corre nem segurando Shift.
  assert.equal(canSprint(0, true), false);
  // Mesmo pedindo corrida, exausto só anda e recupera devagar (sem drenar).
  const forced = stepStamina(state, true, true, time + 100, dt);
  assert.ok(forced.energy > 0 && forced.energy <= RECOVER_WALK * dt + 1e-9);
  assert.equal(forced.tired, true);
});

test("Recuperação espera a pausa curta e é mais rápida parado", () => {
  const state = { energy: 20, tired: false, recoverAt: 10 + SPRINT_DELAY };
  // Logo depois de soltar o Shift, ainda não recupera.
  assert.equal(stepStamina(state, false, true, 10.2, 0.2).energy, 20);
  // Passada a pausa, andando recupera RECOVER_WALK por segundo.
  const walking = stepStamina(state, false, true, 10.6, 0.5);
  assert.ok(Math.abs(walking.energy - (20 + RECOVER_WALK * 0.5)) < 1e-6);
  // Parado recupera bem mais rápido.
  const idle = stepStamina(state, false, false, 10.6, 0.5);
  assert.ok(Math.abs(idle.energy - (20 + RECOVER_IDLE * 0.5)) < 1e-6);
  assert.ok(RECOVER_IDLE > RECOVER_WALK);
  // Acima de 100 não passa.
  const full = stepStamina({ energy: 99, tired: false, recoverAt: 0 }, false, false, 5, 1);
  assert.equal(full.energy, 100);
});

test("Cansaço só libera a corrida com reserva, sem arrancadas picadas", () => {
  let state = { energy: 0, tired: true, recoverAt: 0 };
  let time = 0;
  const dt = 1 / 60;
  let unlockedAt = -1;
  // Simula o jogador segurando Shift o tempo todo: enquanto está cansado, anda.
  for (let i = 0; i < 300; i++) {
    time += dt;
    const wants = true;
    const running = wants && canSprint(state.energy, state.tired);
    state = stepStamina(state, running, !running, time, dt);
    if (unlockedAt < 0 && !state.tired) {
      unlockedAt = state.energy;
      assert.equal(running, false);
    }
  }
  assert.ok(unlockedAt >= READY_AT && unlockedAt < READY_AT + 1);
  // Com READY_AT de reserva, o próximo arranque dura alguns segundos.
  const burst = READY_AT / SPRINT_DRAIN;
  assert.ok(burst > 1.5, "arranque curto demais: " + burst);
  // Zona morta: entre MIN_TO_SPRINT e READY_AT ainda não corre se estiver exausto.
  assert.equal(canSprint(MIN_TO_SPRINT, false), false);
  assert.equal(canSprint(MIN_TO_SPRINT + 0.1, false), true);
  assert.equal(canSprint(READY_AT, true), false);
  assert.equal(canSprint(READY_AT, false), true);
  // Quem já está correndo continua até zerar (sem frear a cada quadro).
  assert.equal(canSprint(MIN_TO_SPRINT, false, true), true);
  assert.equal(canSprint(0.01, false, true), true);
  assert.equal(canSprint(0, false, true), false);
  assert.equal(canSprint(50, true, true), false);
  // Corrida em curso atravessa a zona morta sem oscilar.
  let live = { energy: 8, tired: false, recoverAt: 0 };
  let t = 0;
  const step = 1 / 60;
  let lowest = Infinity;
  for (let i = 0; i < 60; i++) {
    t += step;
    live = stepStamina(live, true, true, t, step);
    lowest = Math.min(lowest, live.energy);
  }
  assert.ok(live.energy < MIN_TO_SPRINT && lowest <= live.energy + 1e-9);
});

test("Soltar o Shift no meio do arranque reinicia só a pausa, não o fôlego", () => {
  const state = { energy: 50, tired: false, recoverAt: 0 };
  // 0,5 s correndo: drena e agenda a pausa.
  const a = stepStamina(state, true, true, 3, 0.5);
  assert.ok(Math.abs(a.energy - (50 - SPRINT_DRAIN * 0.5)) < 1e-6);
  assert.ok(Math.abs(a.recoverAt - (3 + SPRINT_DELAY)) < 1e-6);
  // Corre mais 0,2 s e para: a pausa conta a partir de quando parou de correr.
  const b = stepStamina(a, true, true, 3.5, 0.2);
  assert.ok(Math.abs(b.recoverAt - (3.5 + SPRINT_DELAY)) < 1e-6);
  // Sem correr, no instante seguinte ainda não recupera.
  const c = stepStamina(b, false, true, 3.75, 0.05);
  assert.equal(c.energy, b.energy);
  // Passada a pausa, recupera normalmente.
  const d = stepStamina(c, false, true, b.recoverAt + 0.01, 0.2);
  assert.ok(d.energy > c.energy);
});
