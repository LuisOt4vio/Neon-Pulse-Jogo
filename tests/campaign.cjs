// Teste opcional no servidor Vite. O acesso à cena existe só na página isolada.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

async function campaign(expected) {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  const { solveBoard } = await import("/tests/taskSolver.mjs");
  const check = (ok, what) => {
    if (!ok) throw Error(expected + " / andar " + (g.floor + 1) + " / " + what);
  };
  g.newCampaign();
  g.ui.opening = false;
  const key = (code) => g.down(new KeyboardEvent("keydown", { code }));
  const up = (code) => g.up(new KeyboardEvent("keyup", { code }));
  const press = (code) => {
    key(code);
    up(code);
  };
  // A rota exercita colisões e coleta. Congelamos os perseguidores para isolar a progressão.
  function tick(dt) {
    for (const f of g.hunters) f.wait = 100;
    g.time += dt;
    g.move(dt);
    check(g.ui.status === "play", "interrupção da partida");
  }
  function walk(target) {
    const route = m.path(m.index(g.pos.x, g.pos.z), target);
    check(route.length, "sem caminho");
    g.keys.add("KeyW");
    for (const id of route.slice(1)) {
      const dest = m.at(id);
      for (let i = 0; i < 32; i++) {
        const x = dest.x - g.pos.x,
          z = dest.z - g.pos.z;
        const d = Math.hypot(x, z);
        if (d < 0.001) break;
        g.yaw = Math.atan2(-x, -z);
        tick(Math.min(0.05, d / 4.65));
      }
      check(m.index(g.pos.x, g.pos.z) === id, "colisão");
    }
    g.keys.clear();
  }
  // Dentro da célula atual: anda até um ponto fixo (caixa, teclado, porta).
  function approach(spot, near = 0.3) {
    g.keys.add("KeyW");
    for (let i = 0; i < 80; i++) {
      const x = spot.x - g.pos.x,
        z = spot.z - g.pos.z;
      const d = Math.hypot(x, z);
      if (d < near) break;
      g.yaw = Math.atan2(-x, -z);
      tick(Math.min(0.05, d / 4.65));
    }
    g.keys.clear();
  }
  // Painéis abertos não deixam andar: espera o fechamento automático.
  function waitClose(what) {
    for (let j = 0; j < 80 && g.ui.task; j++) tick(0.05);
    check(!g.ui.task, what + " fecha sozinho");
  }
  // Sintoniza só com o teclado: segura FREQ/FASE na direção do alvo.
  function tune(n) {
    const held = new Set();
    const hold = (code, on) => {
      if (on === held.has(code)) return;
      if (on) key(code);
      else up(code);
      held[on ? "add" : "delete"](code);
    };
    for (let j = 0; j < 60 * 30 && !(g.log.saved & (1 << n)); j++) {
      const l = g.taskLive();
      hold("KeyD", l.ta - l.a > 0.01);
      hold("KeyA", l.a - l.ta > 0.01);
      hold("KeyW", l.tb - l.b > 0.01);
      hold("KeyS", l.b - l.tb > 0.01);
      tick(1 / 60);
    }
    for (const code of [...held]) hold(code, false);
  }
  // As caixas se resolvem só com o teclado, como no teste de lógica.
  const held = new Set();
  const hold = (code, on) => {
    if (on === held.has(code)) return;
    if (on) key(code);
    else up(code);
    held[on ? "add" : "delete"](code);
  };
  const io = {
    board: () => g.taskBoard().board,
    done: () => g.run.done[g.run.current],
    digit: (n) => press("Digit" + n),
    tap: () => press("Space"),
    hold: (on) => hold("Space", on),
    axis(x, y) {
      hold("ArrowRight", x > 0);
      hold("ArrowLeft", x < 0);
      hold("ArrowDown", y > 0);
      hold("ArrowUp", y < 0);
    },
    arrow: (dx, dy) =>
      press(
        dx > 0
          ? "ArrowRight"
          : dx < 0
            ? "ArrowLeft"
            : dy > 0
              ? "ArrowDown"
              : "ArrowUp",
      ),
    tick,
    now: () => g.time,
  };
  // Todas as caixas do andar, até o código do elevador ficar inteiro.
  function floorTasks() {
    const boxes = g.run.plan.length;
    check(boxes >= 3 && g.ui.tasks.lit.length === boxes, "caixas acesas");
    for (let box = 0; box < boxes; box++) {
      const { cell, spot, group } = g.stations[box],
        { kind } = g.run.plan[box];
      check(group.visible && !g.ui.liftCode, "código só no fim");
      walk(cell);
      approach(spot);
      check(g.ui.nearTask, "perto da caixa " + kind);
      key("KeyE");
      check(g.ui.task === "board" && g.ui.panel, "painel " + kind);
      solveBoard(io);
      check(io.done() && g.ui.tasks.ready === box + 1, "resolver " + kind);
      check(
        g.ui.codeNotes.length === 4 &&
          g.ui.codeNotes.includes("–") === box < boxes - 1,
        "pedaço do código em " + kind,
      );
      waitClose("painel " + kind);
      check(!g.ui.nearTask, "caixa pronta não reabre");
    }
    check(
      /^\d{4}$/.test(g.ui.liftCode) && g.ui.objective === "gate",
      "código do elevador",
    );
  }
  for (let n = 0; n < m.levels.length; n++) {
    check(g.floor === n && !g.ui.reinforced && g.hunters[1].next < 0, "início");
    g.render();
    if (expected === "rebirth") {
      const hardware = g.walls.getObjectByName("corridor-hardware");
      check(hardware?.geometry.drawRange.count > 0, "dutos, cabos e grades");
      const hardwareVersion = hardware.geometry.index.version;
      const racks = g.walls.getObjectByName("rack-structure");
      const { array, version } = racks.instanceMatrix;
      let farthest = 0;
      for (let i = 0; i < racks.count * 16; i += 16)
        farthest = Math.max(
          farthest,
          Math.hypot(array[i + 12] - g.pos.x, array[i + 14] - g.pos.z),
        );
      const limit = { low: 16, medium: 22, high: 28 }[g.video.reach];
      check(farthest > 6 && farthest <= limit + 0.001, "alcance dos racks");
      g.render();
      check(racks.instanceMatrix.version === version, "cache da câmera parada");
      check(
        hardware.geometry.index.version === hardwareVersion,
        "cache dos dutos e grades",
      );
    }
    if (
      expected === "rebirth" ||
      (expected === "echo_ghost" && [0, 2, 5].includes(n))
    ) {
      walk(m.records[n].id);
      check(g.ui.scan >= 0, "prompt da memória");
      key("KeyE");
      check(g.ui.task === "tune" && g.ui.tune?.speaker, "sintonia aberta");
      tune(n);
      check(
        g.log.saved & (1 << n) &&
          g.log.hacked & (1 << n) &&
          g.hackUntil === g.time + 25 &&
          g.ui.tune.done,
        "memória salva por sintonia",
      );
      waitClose("sintonia");
      press("KeyE");
      check(!g.ui.task, "memória salva não reabre");
    } else if (expected === "silent_reset" && n < 2) {
      walk(m.records[n].id);
      g.keys.add("KeyX");
      for (let j = 0; j < 25; j++) tick(0.05);
      g.keys.clear();
      check(g.log.burned & (1 << n), "sobrecarga");
    }
    check(
      [...g.remaining].every((id) => g.badges.spot(id)),
      "todo crachá preso em algum lugar",
    );
    for (const id of [...g.remaining]) {
      const left = g.remaining.size,
        spot = g.badges.spot(id);
      walk(id);
      check(g.remaining.size === left, "passar perto não pega o crachá");
      g.yaw = Math.atan2(g.pos.x - spot.x, g.pos.z - spot.z);
      tick(1 / 60);
      check(g.ui.nearBadge, "crachá ao alcance");
      press("KeyE");
      check(g.remaining.size === left - 1, "E pega o crachá");
    }
    check(g.badges.grab, "a mão da Kai pega o crachá");
    check(
      g.ui.reinforced && g.hunters[1].next >= 0 && g.ui.objective === "key",
      "reforço e todos os crachás",
    );
    g.render();
    floorTasks();
    check(n < m.levels.length - 1 || g.ui.act === 2, "ato 2 no último andar");
    walk(m.center);
    for (let j = 0; j < 10; j++) tick(0.05);
    check(!g.access.isOpen(g.time), "porta fechada sem o código");
    approach(g.access.keypad.spot);
    check(g.ui.nearKeypad, "perto do teclado do elevador");
    key("KeyE");
    check(g.ui.terminal === "lift", "teclado do elevador");
    const wrong = String((Number(g.ui.liftCode) + 1) % 10000).padStart(4, "0");
    for (const digit of wrong) key("Numpad" + digit);
    key("NumpadEnter");
    tick(0.1);
    check(g.ui.denied && !g.ui.pin && g.ui.terminal, "código errado");
    for (const digit of g.ui.liftCode) key("Digit" + digit);
    key("Enter");
    check(!g.ui.terminal && !g.ui.denied, "código aceito");
    approach(m.at(m.center));
    for (let j = 0; j < 25 && !g.access.isOpen(g.time); j++) tick(0.05);
    check(g.access.isOpen(g.time), "porta do elevador aberta");
    g.yaw = -Math.PI / 2;
    g.keys.add("KeyW");
    for (let j = 0; j < 30 && !g.boardingAt; j++) tick(0.05);
    g.keys.clear();
    check(g.boardingAt > 0, "entrada na cabine");
    for (let j = 0; j < 30 && !g.ui.scene; j++) tick(0.05);
    check(g.ui.scene, "elevador");
    for (let j = 0; g.ui.scene && j < 32; j++) g.nextLine();
    check(!g.renderer.getContext().getError(), "WebGL");
  }
  check(
    g.ui.status === "win" && g.ui.ending === expected,
    "desfecho " + g.ui.ending,
  );
}

async function pursuit() {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  g.newCampaign();
  for (let n = 0; n < m.levels.length; n++) {
    g.saveFloor(n);
    g.setup();
    g.ui.status = "play";
    g.ui.torch = false;
    const [lead, wing] = g.hunters;
    function check(ok, why) {
      if (!ok) throw Error("Andar " + (n + 1) + " " + why);
    }
    const step = () => {
      g.time += 0.05;
      g.move(0.05);
    };
    for (const f of [lead, wing]) {
      if (f === wing) {
        for (const id of [...g.remaining]) {
          g.collect(id);
          if (g.ui.reinforced) break;
        }
        check(g.ui.reinforced, "reforço");
      }
      const before = f.root.position.clone();
      for (let i = 0; i < 36; i++) step();
      check(
        f.root.position.distanceTo(before) > 0.1,
        "patrulha " + (f === lead ? "principal" : "dupla"),
      );
      g.render();
    }
    g.spawn(wing, m.start);
    wing.root.position.z -= 1.85;
    for (let i = 0; i < 40 && g.ui.status === "play"; i++) step();
    check(g.ui.status === "capture", "captura");
    check(
      g.ui.captureLead >= 0.5 && g.ui.captureLead <= 1.43,
      "espera da captura",
    );
    g.renderCapture(g.ui.captureLead + 0.5);
    g.renderCapture(10);
    check(g.ui.status === "dead", "morte");
    g.startGame();
    check(
      g.floor === n &&
        g.ui.status === "play" &&
        g.log.metrics.deaths === n + 1 &&
        g.hunters[0] === lead &&
        g.hunters[1] === wing &&
        wing.next < 0 &&
        !g.ui.reinforced,
      "retry",
    );
  }
}

async function captureApproaches() {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  // O navegador do teste pede movimento reduzido, em que a morte fica parada.
  // Duas das quatro de cada andar rodam a animação inteira.
  const reduced = Object.getOwnPropertyDescriptor(g, "reduceMotion");
  const still = (value) =>
    Object.defineProperty(g, "reduceMotion", {
      value,
      configurable: true,
      writable: true,
    });
  for (let floor = 0; floor < m.levels.length; floor++) {
    g.saveFloor(floor);
    // A mesma pose, antes e depois de morrer: nada do ataque pode sobrar.
    const stance = () => {
      const f = g.foes[floor],
        turns = [];
      Object.assign(f.state, {
        corridor: false,
        calm: false,
        stunned: false,
        burst: false,
        travel: 0,
        drive: 0,
        voice: 0,
        attack: -1,
        // O fôlego não para entre uma pose e outra: recomeça, para comparar igual.
        air: 0,
      });
      f.root.position.set(0, 1.52, 0);
      f.root.rotation.set(0, 0, 0);
      for (let i = 0; i < 80; i++) f.animate(50 + i * 0.05, 0, 4, 0);
      // Corrente e nervo arrastados têm peso próprio: caem de um jeito a cada vez.
      f.root.traverse(
        (o) =>
          o !== f.root &&
          o.name !== "solto" &&
          turns.push(o.quaternion.clone()),
      );
      return turns;
    };
    g.setup();
    stance();
    const before = stance(),
      again = stance();
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      still(Math.abs(yaw) === Math.PI / 2);
      g.setup();
      Object.assign(g.ui, {
        status: "play",
        opening: false,
        torch: false,
        act: 1,
      });
      const lead = g.hunters[0];
      g.spawn(lead, m.start);
      lead.root.position.z += 1.4;
      g.yaw = yaw;
      g.keys.add("KeyS");
      g.move(1 / 60);
      if (g.ui.status !== "capture")
        throw Error(`Captura ao recuar: andar ${floor + 1}, rotação ${yaw}`);
      g.renderCapture(g.ui.captureLead + 0.22);
      // Cada morte tem o seu instante de golpe; nele o rosto está na lente.
      const c = await import(window.captureURL);
      for (let t = 0; t < c.captureImpact(floor) + 0.3; t += 1 / 30)
        g.renderCapture(g.ui.captureLead + t);
      g.renderCapture(g.ui.captureLead + c.captureImpact(floor) + 0.3);
      const face = lead.head.getWorldPosition(g.killFace.clone());
      const gap = face.distanceTo(g.view.position);
      const { x, y, z } = face.project(g.view);
      if (
        !lead.root.visible ||
        !(gap > 0.2 && gap < 3) ||
        !(Math.abs(x) < 1 && Math.abs(y) < 1 && z < 1)
      )
        throw Error(
          `Firewall fora do jumpscare: andar ${floor + 1}, a ${gap} m, em ${x}, ${y}`,
        );
      g.renderCapture(10);
    }
    // Rodas e ventiladores giram sozinhos: só vale quem estava parado antes.
    const stuck = stance().filter(
      (q, i) =>
        before[i].angleTo(again[i]) < 0.01 && before[i].angleTo(q) > 0.02,
    ).length;
    if (stuck)
      throw Error(`Andar ${floor + 1}: ${stuck} juntas presas após a captura`);
  }
  if (reduced) Object.defineProperty(g, "reduceMotion", reduced);
  else delete g.reduceMotion;
  g.saveFloor(0);
  g.setup();
  Object.assign(g.ui, { status: "play", opening: false, torch: false, act: 1 });
  const diagonal = m.cells.find(
    (i) => m.open(i + m.N + 1) && !m.open(i + 1) && m.open(i + m.N),
  );
  if (diagonal === undefined) throw Error("Falta quina para testar captura");
  const origin = m.at(diagonal);
  const lead = g.hunters[0];
  const edge = m.cell / 2 - 0.4;
  g.pos.x = origin.x + edge;
  g.pos.z = origin.z + edge - 0.25;
  g.spawn(lead, diagonal + m.N + 1);
  lead.root.position.x -= edge - 0.2;
  lead.root.position.z -= edge;
  g.move(1 / 60);
  if (g.ui.status !== "play") throw Error("Captura através da quina");
}

async function keypad(page) {
  await page.evaluate(async () => {
    const g = window.testGame;
    const m = await import(window.mazeURL);
    g.newCampaign();
    g.ui.opening = false;
    // Task do andar já resolvida: só falta digitar o código no elevador.
    Object.assign(g.ui, { objective: "gate", liftCode: "7391" });
    const pad = g.access.keypad.spot;
    g.pos = { ...m.at(m.center), x: pad.x, z: pad.z };
    g.move(0.01);
    if (!g.ui.nearKeypad) throw Error("Fora do teclado do elevador");
  });
  await page.keyboard.press("e");
  await page.waitForSelector('.keypad[data-kind="lift"]');
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await page.getByText("CÓDIGO ERRADO", { exact: false }).waitFor();
  assert.equal(await page.evaluate(() => window.testGame.ui.pin), "");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.testGame.ui.pin), "12");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".keypad", { state: "detached" });
}

async function pauseAndVideo(page) {
  const press = (code) => page.keyboard.press(code);
  const status = (name) =>
    page.waitForFunction((name) => window.testGame.ui.status === name, name);
  await page.locator("button").first().click();
  await status("play");
  await page.keyboard.down("Space");
  await page.waitForFunction(
    () => !window.testGame.ui.opening && window.testGame.ui.locked,
  );
  await page.keyboard.up("Space");
  await page.evaluate(() => {
    const g = window.testGame;
    window.shortcutCheck = { canceled: false, yaw: g.yaw };
    window.addEventListener("keydown", function check(event) {
      if (event.code !== "KeyA" || !event.ctrlKey) return;
      window.shortcutCheck.canceled = event.defaultPrevented;
      window.removeEventListener("keydown", check);
    });
  });
  await page.keyboard.down("Control");
  await page.keyboard.down("a");
  await page.mouse.down();
  await page.mouse.move(556, 290, { steps: 3 });
  await page.mouse.up();
  assert.deepEqual(
    await page.evaluate(() => {
      const g = window.testGame;
      const back = new MouseEvent("auxclick", { button: 3, cancelable: true });
      const zoom = new WheelEvent("wheel", { ctrlKey: true, cancelable: true });
      return [
        window.shortcutCheck.canceled,
        g.keys.has("KeyA"),
        g.yaw !== window.shortcutCheck.yaw,
        !g.canvas.dispatchEvent(back),
        !g.canvas.dispatchEvent(zoom),
        g.ui.locked,
      ];
    }),
    [true, true, true, true, true, true],
  );
  await page.keyboard.up("a");
  await page.keyboard.up("Control");
  assert.equal(
    await page.evaluate(() => window.testGame.keys.has("KeyA")),
    false,
  );
  assert.deepEqual(
    await page.evaluate(async () => {
      const url = performance
        .getEntriesByType("resource")
        .find((entry) => entry.name.includes("/settings.ts")).name;
      const { prefs, save } = await import(url);
      const keys = prefs().keys;
      save({ keys: { ...keys, KeyC: "ControlLeft" } });
      const press = (type, code, ctrlKey) =>
        !window.dispatchEvent(
          new KeyboardEvent(type, { code, ctrlKey, cancelable: true }),
        );
      const g = window.testGame;
      try {
        press("keydown", "ControlRight", true);
        const canceled = press("keydown", "KeyA", true);
        const held = g.keys.has("KeyA") && g.keys.has("KeyC");
        press("keyup", "ControlRight", false);
        press("keyup", "KeyA", false);
        return [canceled, held, !g.keys.has("KeyA") && !g.keys.has("KeyC")];
      } finally {
        save({ keys });
      }
    }),
    [true, true, true],
  );
  // Reproduz o navegador que libera o ponteiro antes do keydown do mesmo Esc.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener(
          "pointerlockchange",
          () => {
            for (const type of ["keydown", "keyup"])
              window.dispatchEvent(
                new KeyboardEvent(type, { code: "Escape", key: "Escape" }),
              );
            resolve();
          },
          { once: true },
        );
        document.exitPointerLock();
      }),
  );
  const pausedAt = await page.evaluate(() => window.testGame.time);
  await page.waitForTimeout(350);
  assert.deepEqual(
    await page.evaluate(() => {
      const g = window.testGame;
      return [g.ui.status, g.ui.locked, g.time];
    }),
    ["pause", false, pausedAt],
  );
  await press("Escape");
  await page.waitForFunction(
    () => window.testGame.ui.status === "play" && window.testGame.ui.locked,
  );
  // Ordem inversa e tecla mantida pressionada.
  await page.keyboard.down("Escape");
  await status("pause");
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  await page.waitForFunction(() => !document.pointerLockElement);
  await press("s");
  assert.equal(await page.evaluate(() => window.testGame.ui.status), "pause");
  await press("Tab");
  assert.equal(
    await page.evaluate(() => document.activeElement.tagName),
    "BUTTON",
  );
  await press("Escape");
  await status("play");
  await press("F2");
  await page.waitForSelector("dialog[open] .video-row");
  await page
    .getByRole("group", { name: "Texturas" })
    .getByRole("button", { name: "Baixa" })
    .click();
  await page
    .getByRole("group", { name: "Objetos no corredor" })
    .getByRole("button", { name: "Baixa" })
    .click();
  await page
    .getByRole("group", { name: "Sombras da lanterna" })
    .getByRole("button", { name: "Média" })
    .click();
  await press("Escape");
  await page.waitForSelector("dialog", { state: "detached" });
  await status("pause");
  await press("Escape");
  await status("play");
  await page.waitForFunction(() => window.testGame.audio.clips.size === 4);
  assert.deepEqual(
    await page.evaluate(() => {
      const g = window.testGame;
      return [
        g.video.textures,
        g.video.reach,
        g.light.shadow.mapSize.width,
        g.audio.line("KAI", "Íris. Eu morri?"),
      ];
    }),
    ["low", "low", 512, 0],
  );
}
async function renderProfiles() {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  const settingsURL = performance
    .getEntriesByType("resource")
    .find((e) => e.name.includes("/game/settings.ts")).name;
  const { prefs, save } = await import(settingsURL);
  const previous = prefs();
  g.saveFloor(0);
  g.setup();
  g.ui.status = "play";
  g.ui.opening = false;
  g.ui.torch = true;
  const axes = [
    [1, 0, 1],
    [-1, 0, -1],
    [0, 1, m.N],
    [0, -1, -m.N],
  ];
  let hall;
  for (const id of m.cells) {
    for (const [x, z, step] of axes) {
      let cells = 1;
      while (m.open(id + cells * step)) cells++;
      if (!hall || cells > hall.cells) hall = { id, x, z, cells };
    }
  }
  const start = m.at(hall.id);
  Object.assign(g.pos, start);
  g.yaw = Math.atan2(-hall.x, -hall.z);
  g.pitch = 0.12;
  const results = [];
  for (const textures of ["low", "medium", "high"]) {
    save({ textures, reach: textures });
    g.render();
    const mesh = g.walls.getObjectByName("corridor-hardware");
    const { index, attributes, drawRange } = mesh.geometry;
    let roof = 0;
    for (let i = 0; i < drawRange.count; i++) {
      const v = index.getX(i);
      if (attributes.position.getY(v) < 3) continue;
      const x = attributes.position.getX(v) - start.x;
      const z = attributes.position.getZ(v) - start.z;
      if (Math.abs(x * hall.z - z * hall.x) < 2)
        roof = Math.max(roof, x * hall.x + z * hall.z);
    }
    const maps = g.walls.getObjectByName("rack-structure").material.map;
    results.push({ roof, size: maps.image.width });
    if (g.renderer.getContext().getError()) throw Error("WebGL: " + textures);
  }
  save(previous);
  return results;
}
async function fieldMapAndGate() {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  const url = performance
    .getEntriesByType("resource")
    .find((e) => e.name.includes("/game/settings.ts")).name;
  const settings = await import(url);
  const previous = settings.prefs();
  g.saveFloor(0);
  g.setup();
  g.ui.status = "play";
  g.ui.opening = false;
  const gate = g.access.gate;
  const sign = gate.getObjectByName("elevator-sign");
  const map = document.querySelector(".field-map");
  const trail = g.fieldMap.trail.getContext("2d");
  const pixel = (id) =>
    [id % m.N, Math.floor(id / m.N)].map(
      (t) => 12 + (t + 0.5) * g.fieldMap.size,
    );
  const alpha = (id) => trail.getImageData(...pixel(id), 1, 1).data[3];
  const from = m.at(m.start);
  const dist = Math.hypot(gate.position.x - from.x, gate.position.z - from.z);
  if (
    dist <= 26 ||
    !map.hidden ||
    !alpha(m.start) ||
    alpha(m.center) ||
    alpha(m.start - m.N)
  )
    throw Error(
      "O croqui deve começar fechado e registrar só o ponto inicial.",
    );
  for (const textures of ["low", "medium", "high"]) {
    settings.save({ textures, reach: textures });
    g.render();
    if (!gate.visible || sign.count !== 4 || g.guide.visible)
      throw Error("Elevador distante ou guia automático em " + textures);
  }
  g.down(new KeyboardEvent("keydown", { code: "Tab" }));
  g.render();
  if (map.hidden || alpha(m.center))
    throw Error("O croqui não deve revelar o elevador.");
  g.up(new KeyboardEvent("keyup", { code: "Tab" }));
  if (!map.hidden) throw Error("O croqui deve fechar ao soltar Tab.");
  Object.assign(g.pos, m.at(m.start - m.N));
  g.move(1 / 60);
  if (!alpha(m.start - m.N) || alpha(m.center))
    throw Error("O croqui deve registrar a célula visitada.");
  settings.save(previous);
}
async function rackCorners() {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  const url = performance
    .getEntriesByType("resource")
    .find((e) => e.name.includes("/game/settings.ts")).name;
  const settings = await import(url);
  const previous = settings.prefs();
  for (const q of ["low", "medium", "high"]) {
    settings.save({ textures: q, reach: q });
    for (let level = 0; level < m.levels.length; level++) {
      g.saveFloor(level);
      g.setup();
      const cell = m.cells.find(
        (id) => !m.open(id + 1) && m.open(id + m.N) && m.open(id + m.N + 1),
      );
      if (cell === undefined)
        throw Error("Quina de teste indisponível no andar " + level);
      const center = m.at(cell);
      const target = { x: center.x + m.cell / 2, z: center.z };
      const mesh = g.walls.getObjectByName("rack-structure");
      const { normal, uv, alloy } = mesh.geometry.attributes;
      let sides = 0;
      for (let i = 0; i < uv.count; i += 3) {
        if (alloy.getX(i) !== 0 || Math.abs(normal.getZ(i)) >= 0.72) continue;
        const area =
          (uv.getX(i + 1) - uv.getX(i)) * (uv.getY(i + 2) - uv.getY(i)) -
          (uv.getY(i + 1) - uv.getY(i)) * (uv.getX(i + 2) - uv.getX(i));
        if (Math.abs(area) < 1e-9)
          throw Error("UV colapsado na face lateral em " + q + "/" + level);
        sides++;
      }
      if (!sides) throw Error("Sem faces laterais no rack do andar " + level);
      for (const side of [-1, 1]) {
        Object.assign(g.pos, {
          x: target.x + side * 0.23,
          z: center.z + m.cell / 2 + 0.34,
        });
        g.pitch = 0;
        g.yaw = 0;
        g.render();
        const matrices = mesh.instanceMatrix.array;
        let found = false;
        for (let i = 0; i < mesh.count * 16; i += 16) {
          if (
            Math.abs(matrices[i + 12] - target.x) < 0.001 &&
            Math.abs(matrices[i + 14] - target.z) < 0.001 &&
            matrices[i + 8] < -0.01
          )
            found = true;
        }
        if (!found)
          throw Error("Rack sumiu na quina em " + q + "/" + level + "/" + side);
      }
      if (g.renderer.getContext().getError())
        throw Error("WebGL em " + q + "/" + level);
    }
  }
  settings.save(previous);
}
async function frameClarity() {
  const g = window.testGame;
  const url = performance
    .getEntriesByType("resource")
    .find((e) => e.name.includes("/game/settings.ts")).name;
  const { prefs, save } = await import(url);
  const previous = prefs();
  save({
    resolution: "high",
    textures: "high",
    shadows: "low",
    adaptive: false,
  });
  g.render();
  const target = g.clarity.target;
  if (
    g.filterSupported &&
    (!g.filterActive ||
      target.width !== g.canvas.width ||
      target.height !== g.canvas.height)
  )
    throw Error("A suavização deve usar a resolução interna da cena.");
  if (g.renderer.getRenderTarget() || g.renderer.getContext().getError())
    throw Error("Framebuffer não restaurado após a renderização.");
  g.filterBudget = false;
  g.render();
  if (g.filterActive || g.clarity.target || g.renderer.getContext().getError())
    throw Error("A renderização leve deve liberar o framebuffer do filtro.");
  save(previous);
}
async function audioAssets(page) {
  await page.waitForFunction(
    () => window.testGame.audio.assets.size === 11,
    null,
    { timeout: 20000 },
  );
  const mix = await page.evaluate(() => {
    const audio = window.testGame.audio;
    const c = audio.c;
    const calmLimit = audio.assets.get("scare");
    const prepared =
      audio.assets.get("steps").length === 10 &&
      audio.assets
        .get("steps")
        .every(
          (clip) =>
            clip.buffer.duration < 0.1 && clip.buffer.numberOfChannels === 1,
        ) &&
      calmLimit.length === 4 &&
      calmLimit.every((clip) => clip.gain < 0.7 && clip.buffer.duration > 1.2);
    audio.voice();
    audio.resetRoomAudio();
    const g = window.testGame;
    const walking = g.walking;
    const oldTime = g.time;
    g.time = 0;
    const probeAtStart = g.roomSound();
    g.walking = false;
    g.time = 120;
    const probeStanding = g.roomSound();
    g.walking = walking;
    g.time = oldTime;
    const started = c.currentTime;
    const source = {
      cell: 21,
      zone: 1,
      variant: 0,
      distance: 3,
      pan: -0.7,
      blocked: false,
    };
    audio.scheduleAtmosphere("room", started + 120, 0, () => undefined);
    const silentWithoutSource = !audio.atmosphereClip;
    audio.scheduleAtmosphere("room", started + 121, 0, () => ({
      ...source,
      blocked: true,
    }));
    const silentBehindWall = !audio.atmosphereClip;
    audio.scheduleAtmosphere("room", started + 122, 0, () => source);
    const sourcePlayed =
      audio.roomCell === 21 &&
      !!audio.atmosphereClip &&
      !audio.atmosphereClip.source.loop;
    audio.stopAtmosphere();
    audio.scheduleAtmosphere("room", started + 160, 0, () => source);
    const staysQuietOnReturn = !audio.atmosphereClip;
    audio.scheduleAtmosphere("hunt", started + 161, 0);
    audio.scheduleAtmosphere("hunt", started + 162, 0);
    const startsHunt = !!audio.atmosphereClip;
    audio.stopAtmosphere();
    audio.scheduleAtmosphere("hunt", started + 200, 0);
    const huntDoesNotLoop = !audio.atmosphereClip;
    const acousticCheck =
      !probeAtStart &&
      !probeStanding &&
      silentWithoutSource &&
      silentBehindWall &&
      sourcePlayed &&
      staysQuietOnReturn &&
      startsHunt &&
      huntDoesNotLoop;
    for (let i = 0; i < 240; i++) audio.breathing(true, 0.92, 1 / 60);
    const running = audio.effort;
    for (let i = 0; i < 180; i++) audio.breathing(false, 0.9, 1 / 60);
    const recovering = audio.effort;
    for (let i = 0; i < 460; i++) audio.breathing(false, 0, 1 / 60);
    const rested = audio.effort;
    const timings = [];
    const original = c.createBufferSource;
    c.createBufferSource = function () {
      const source = original.call(c);
      const start = source.start.bind(source);
      source.start = (...args) => {
        if (calmLimit.some((clip) => clip.buffer === source.buffer))
          timings.push([
            args[0] - c.currentTime,
            source.playbackRate.value,
            source.detune.value,
          ]);
        return start(...args);
      };
      return source;
    };
    try {
      audio.capture(0, 0.62);
      audio.capture(6, 1.36);
    } finally {
      c.createBufferSource = original;
    }
    return {
      prepared,
      timings,
      acousticCheck,
      running,
      recovering,
      rested,
    };
  });
  assert.equal(mix.prepared, true);
  assert.equal(mix.acousticCheck, true);
  assert.ok(
    mix.running > 0.8 &&
      mix.recovering > 0.2 &&
      mix.recovering < mix.running &&
      mix.rested < 0.08,
  );
  assert.equal(mix.timings.length, 2);
  // O grito sai no golpe do Sentinel e quando o Arconte abre a boca.
  for (const [i, onset] of [0.62 + 0.56, 1.36 + 1.56].entries()) {
    const [delay, rate, detune] = mix.timings[i];
    assert.ok(Math.abs(delay - onset) < 0.04);
    assert.ok(rate > 0 && detune !== 0);
  }
  assert.notEqual(mix.timings[0][1], mix.timings[1][1]);
}
// Cada parte abre o próprio navegador; juntas, fazem a verificação inteira.
const parts = {
  async inicio(page) {
    await audioAssets(page);
    console.log(
      "OK ambiente por posição, recuperação do pulso e grito sincronizado",
    );
    await endings(page, ["solitary", "echo_ghost"]);
  },
  finais: (page) => endings(page, ["silent_reset", "rebirth"]),
  async cena(page) {
    await page.evaluate(pursuit);
    console.log("OK patrulha, reforço, captura e retry nos sete andares");
    await page.evaluate(captureApproaches);
    console.log(
      "OK captura pelos quatro ângulos nos sete andares e bloqueio pela quina",
    );
    await keypad(page);
    console.log("OK teclado do elevador: Tab, código errado e Esc");
    const profiles = await page.evaluate(renderProfiles);
    assert.deepEqual(
      profiles.map((p) => p.size),
      [256, 512, 1024],
    );
    assert.ok(
      profiles[0].roof > 20 &&
        profiles[1].roof > profiles[0].roof &&
        profiles[2].roof > profiles[1].roof,
      JSON.stringify(profiles),
    );
    console.log(
      "OK alcance do teto por qualidade",
      profiles.map((p) => p.roof.toFixed(1)).join(" / "),
    );
    await page.evaluate(fieldMapAndGate);
    console.log("OK elevador distante e croqui em exploração");
    await page.evaluate(rackCorners);
    console.log(
      "OK racks dos dois lados da quina, UV e WebGL nos sete andares e três qualidades",
    );
    await page.evaluate(frameClarity);
    console.log("OK suavização, framebuffer e caminho leve");
  },
};
async function endings(page, names) {
  for (const ending of names) {
    await page.evaluate(campaign, ending);
    console.log("OK", ending);
  }
}
async function run(part) {
  const browser = await chromium.launch({
    channel: process.env.NP_BROWSER || "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1056, height: 594 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/src/game/GameScene.ts*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          "this.canvas = canvas;",
          "this.canvas = canvas; window.testGame = this;",
        ),
      });
    });
    await page.goto("http://127.0.0.1:5178");
    await page.waitForFunction(() => window.testGame);
    await page.evaluate(() => {
      // O Vite pode incluir um timestamp na URL. Use a mesma instância de mapa da cena.
      window.mazeURL = performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/maze.ts")).name;
      window.captureURL = performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/game/capture.ts")).name;
    });
    await pauseAndVideo(page);
    if (part === parts.inicio)
      console.log("OK Esc, foco da pausa, F2 e rádio da Kai");
    await part(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
// Sem argumento, roda tudo ao mesmo tempo: node tests/campaign.cjs [parte...]
const chosen = process.argv.slice(2);
for (const name of chosen.length ? chosen : Object.keys(parts))
  run(parts[name]).catch((error) => {
    console.error(name, error);
    process.exitCode = 1;
  });
