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
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
