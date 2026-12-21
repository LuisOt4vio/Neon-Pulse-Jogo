// Teste opcional no servidor Vite. O acesso à cena existe só na página isolada.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

async function campaign(expected) {
  const g = window.testGame;
  const m = await import(window.mazeURL);
  const { codes } = await import("/src/game/pin.ts");
  const check = (ok, what) => {
    if (!ok) throw Error(expected + " / andar " + (g.floor + 1) + " / " + what);
  };
  g.newCampaign();
  g.ui.opening = false;
  const key = (code) => g.down(new KeyboardEvent("keydown", { code }));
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
      const limit = { low: 16, medium: 22, high: 28 }[g.video.textures];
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
      walk(g.clueId);
      key("KeyE");
      check(g.ui.terminal === "note", "LOG");
      key("NumpadEnter");
      check(!g.ui.terminal, "saída do LOG");
      walk(m.records[n].id);
      key("KeyE");
      check(g.ui.terminal === "code", "terminal");
      key("Numpad0");
      key("NumpadDecimal");
      key("NumpadEnter");
      check(g.ui.denied && !g.ui.pin, "erro de PIN");
      for (const digit of codes[n]) key("Numpad" + digit);
      key("NumpadEnter");
      check(
        !g.ui.terminal &&
          g.hackUntil === g.time + 25 &&
          g.log.hacked & (1 << n),
        "PIN",
      );
    } else if (expected === "silent_reset" && n < 2) {
      walk(m.records[n].id);
      g.keys.add("KeyX");
      for (let j = 0; j < 25; j++) tick(0.05);
      g.keys.clear();
      check(g.log.burned & (1 << n), "sobrecarga");
    }
    for (const id of [...g.remaining]) if (g.remaining.has(id)) walk(id);
    check(
      g.ui.reinforced && g.hunters[1].next >= 0 && g.ui.objective === "key",
      "reforço e chave",
    );
    g.render();
    walk(g.target);
    check(g.ui.objective === "gate", "coleta da chave");
    walk(m.center);
    for (let j = 0; j < 25 && !g.ui.scene; j++) tick(0.05);
    if (!g.ui.scene) key("KeyE");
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
    g.renderCapture(0.5);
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

async function keypad(page) {
  await page.evaluate(async () => {
    const g = window.testGame;
    const m = await import(window.mazeURL);
    g.newCampaign();
    g.ui.opening = false;
    g.pos = { ...m.at(m.records[0].id) };
    g.move(0.01);
  });
  await page.keyboard.press("e");
  await page.waitForSelector(".keypad");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await page.getByText("ACESSO NEGADO", { exact: true }).waitFor();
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
    .getByRole("group", { name: "Sombras da lanterna" })
    .getByRole("button", { name: "Média" })
    .click();
  await press("Escape");
  await page.waitForSelector("dialog", { state: "detached" });
  await status("pause");
  await press("Escape");
  await status("play");
  await page.waitForFunction(() => window.testGame.audio.clips.size === 7);
  assert.deepEqual(
    await page.evaluate(() => {
      const g = window.testGame;
      return [
        g.video.textures,
        g.light.shadow.mapSize.width,
        g.audio.line("KAI", "Íris. Eu morri?"),
      ];
    }),
    ["low", 512, 0],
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
    save({ textures });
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
    settings.save({ textures });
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
    settings.save({ textures: q });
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
async function run() {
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
    });
    await pauseAndVideo(page);
    console.log("OK Esc, foco da pausa, F2 e rádio da Kai");
    for (const ending of [
      "solitary",
      "echo_ghost",
      "silent_reset",
      "rebirth",
    ]) {
      await page.evaluate(campaign, ending);
      console.log("OK", ending);
    }
    await page.evaluate(pursuit);
    console.log("OK patrulha, reforço, captura e retry nos sete andares");
    await keypad(page);
    console.log("OK navegação no teclado virtual e erro de PIN");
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
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
