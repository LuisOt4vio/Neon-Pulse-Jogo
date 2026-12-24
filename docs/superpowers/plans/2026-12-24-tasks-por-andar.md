# Tasks por andar e memória por sintonia — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada andar ganha uma task de elevador própria (fios, disjuntores, sequência, válvula, caixa dupla, combinada), a memória do rack passa a ser salva por sintonia (sem senha), e o LOG com número na parede some.

**Architecture:** Mecânicas em módulos puros testáveis em Node (`breakers.ts`, `sequence.ts`, `valve.ts`, `tuner.ts`) e um controlador de etapas (`taskRun.ts`) que diz o plano do andar, recebe entradas e devolve eventos. O `GameScene` só traduz eventos em som, barulho, caixas 3D e HUD. Valores contínuos (pressão, botões da sintonia) ficam fora do HUD e são lidos pelo painel via `requestAnimationFrame`; o HUD só muda em mudança discreta (`TaskRun.version`).

**Tech Stack:** TypeScript, Three.js 0.180, React 19, Vite, `node --test` (type stripping).

**Spec:** `docs/superpowers/specs/2026-12-24-tasks-por-andar-design.md`

## Global Constraints

- `npm run typecheck`, `npm test`, `npm run build`, `npx eslint src tests` passando; testes existentes em `tests/*.test.mjs` sem alteração.
- `codes`/`pinPress` (pin.ts), `clueSite` (maze.ts), `outcome()`, flags `hacked`/`saved`/`burned`/`shared` intactos; salvar memória marca `hacked` e `saved` juntos, `hackUntil = time + 25`.
- Nenhum número/senha legível em parede; nenhuma task pausa o jogo; painel do tamanho do atual (~30 vw).
- 60 FPS: nada alocado por quadro no laço de jogo; React não redesenha por quadro; textura do rack ≤ 256×64 atualizada ≤ 12 Hz e só a < 12 m.
- Toda faísca/sobrecarga/estouro/chiado chama `alertNear()` (Firewalls visíveis ≤ 24 m marcados por 2,5 s).
- Textos visíveis em pt-BR, secos; as falas da Íris são as do spec, literalmente.
- Sem commit (regra do usuário): cada tarefa termina com verificação no lugar do commit.

## Review Focus

- Fechar o painel no meio da sequência ou da válvula e reabrir: a rodada é mostrada de novo, a pressão volta a 0, nenhuma tecla/botão fica "segurado".
- Morrer/repetir o andar 5 depois da caixa A: as duas caixas voltam ao início e a task recomeça pela A.
- Só teclado (inclusive com teclas de movimento remapeadas) completa todos os painéis e a sintonia.
- Andar 4 com a memória já salva: R continua compartilhando, E não reabre a sintonia; X não apaga com a sintonia aberta.
- Soltar o botão do mouse fora do botão BOMBA/giro (ou perder o foco) para de bombear/girar.

---

## Estrutura de arquivos

- Create `src/game/breakers.ts` — disjuntores (puro).
- Create `src/game/sequence.ts` — sequência por tempo (puro).
- Create `src/game/valve.ts` — válvula (puro, mutável por quadro).
- Create `src/game/tuner.ts` — sintonia da memória + texto embaralhado (puro, mutável por quadro).
- Create `src/game/taskRun.ts` — plano por andar, controlador de etapas/caixas, falas da Íris.
- Modify `src/game/tasks.ts` — `dropPick`.
- Create `tests/floorTasks.test.mjs` — testes de tudo acima.
- Modify `src/game/taskStation.ts` — frente 3D por tipo.
- Modify `src/game/records.ts` — rack sem "REGISTRO RESTRITO" + tela de onda.
- Modify `src/game/AudioEngine.ts` — `lamp`, `pressure`, `staticBurst`, `lockPulse`.
- Modify `src/game/hud.ts`, `src/game/GameScene.ts`, `src/App.tsx`.
- Rewrite `src/TaskPanel.tsx` (casca), Create `src/TaskBoards.tsx` (fios, disjuntores, sequência, válvula), Create `src/MemoryTuner.tsx`.
- Modify `src/extras.css`.
- Delete `src/game/puzzles.ts`.
- Modify `tests/campaign.cjs` (e2e, fora de `*.test.mjs`).

---

### Task 1: Mecânicas puras — disjuntores, sequência, válvula

**Files:**
- Create: `src/game/breakers.ts`, `src/game/sequence.ts`, `src/game/valve.ts`
- Modify: `src/game/tasks.ts`
- Test: `tests/floorTasks.test.mjs`

**Interfaces:**
- Produces:
  - `interface Breakers { on: boolean[]; start: boolean[]; presses: number; limit: number; errors: number }`
  - `breakers(count: number, rand?: () => number): Breakers` — começa de tudo verde, aplica k = count − 2 toques distintos, refaz se resolvido; `limit = k + 3`.
  - `flip(b: Breakers, i: number): { b: Breakers; result: "flip" | "overload" | "none" }` — inverte i−1, i, i+1; se `presses` chega a `limit` sem resolver: `on = start`, `presses = 0`, `errors + 1`, `"overload"`. Imutável.
  - `breakersDone(b): boolean`, `affected(n: number, i: number): number[]`
  - `interface Sequence { pattern: number[]; rounds: number[]; round: number; input: number; phase: "show" | "input" | "done"; at: number; slot: number; errors: number }` (`at` = hora em que o 1º passo acende)
  - `LAMPS = 4`; `sequence(rounds: number[], slot: number, now: number, rand?): Sequence` (`at = now + 0.8`)
  - `seqLit(s, now): number` (lâmpada acesa ou −1; aceso nos primeiros 70% do passo)
  - `seqTick(s, now): Sequence` (show → input quando `now ≥ at + len·slot`)
  - `seqPress(s, i, now): { s: Sequence; result: "ok" | "round" | "done" | "wrong" | "none" }` (round: `at = now + 0.7`; wrong: `at = now + 1`, `errors + 1`, `input = 0`)
  - `seqReplay(s, now): Sequence` (`phase "show"`, `input 0`, `at = now + 0.8`)
  - `interface Valve { bands: number[]; half: number; gauge: number; p: number; held: boolean; errors: number }`
  - `valve(count: number, half: number, rand?): Valve` (centros em [0,42; 0,78])
  - `valveTick(v, dt, hold): "lock" | "burst" | "vent" | "none"` — muta `v`. Subida `0.14 + 0.7·p`, vazamento 0,1/s, regras do spec.
  - `valveDone(v): boolean`
  - `dropPick(w: Wires): Wires` em tasks.ts (pick −1; mesmo objeto se já −1)

- [ ] **Step 1: Escrever os testes**

```js
test("disjuntores: começam fora do alvo e com limite k+3", () => {
  const b5 = breakers(5, seeded(1)), b6 = breakers(6, seeded(2));
  assert.equal(breakersDone(b5), false);
  assert.equal(b5.limit, 6); assert.equal(b6.limit, 7);
  assert.deepEqual(b5.on, b5.start);
});
test("disjuntores: tocar inverte a chave e as vizinhas", () => {
  const b = { on: Array(5).fill(true), start: Array(5).fill(true), presses: 0, limit: 9, errors: 0 };
  assert.deepEqual(flip(b, 0).b.on, [false, false, true, true, true]);
  assert.deepEqual(flip(b, 2).b.on, [true, false, false, false, true]);
  assert.deepEqual(flip(b, 4).b.on, [true, true, true, false, false]);
  assert.deepEqual(affected(5, 0), [0, 1]); assert.deepEqual(affected(5, 2), [1, 2, 3]);
});
test("disjuntores: sempre resolvível dentro do limite", () => {
  // força bruta sobre subconjuntos de toques: existe solução com ≤ limit − 3 toques
});
test("disjuntores: estourar o limite volta ao início e conta erro", () => {
  // limit 2, dois toques que não resolvem → "overload", on == start, presses 0, errors 1
});
test("sequência: nunca três iguais seguidas e tamanho da maior rodada", () => {
  const s = sequence([4, 5, 6], 0.5, 0, () => 0);
  assert.equal(s.pattern.length, 6);
  for (let i = 2; i < 6; i++) assert.ok(!(s.pattern[i] === s.pattern[i - 1] && s.pattern[i] === s.pattern[i - 2]));
});
test("sequência: acende cada passo na hora certa", () => {
  const s = sequence([3, 4], 0.6, 10, seeded(3));
  assert.equal(seqLit(s, 10.5), -1);
  assert.equal(seqLit(s, 10.9), s.pattern[0]);
  assert.equal(seqLit(s, 10.8 + 0.6 * 0.75), -1);
  assert.equal(seqLit(s, 10.8 + 0.7), s.pattern[1]);
});
test("sequência: só aceita entrada depois de mostrar", () => { /* "none" no show; seqTick(s, 10.8 + 1.8).phase === "input" */ });
test("sequência: acertar rodada passa à próxima e acertar tudo termina", () => { /* "ok","ok","round" → round 1, at = now+0.7; depois 4 acertos → "done" */ });
test("sequência: errar faz faísca e repete a rodada", () => { /* "wrong", errors 1, round igual, phase show, at = now+1 */ });
test("válvula: soltar na faixa trava e passa ao próximo", () => { /* segura dt 1/120 até p ≥ bands[0]; solta → "lock", gauge 1, p 0 */ });
test("válvula: passar de 1 estoura entre 2,4 e 2,7 s", () => { /* "burst", p 0, errors 1, gauge 0 */ });
test("válvula: soltar acima da faixa alivia com faísca", () => { /* "vent" */ });
test("válvula: soltar abaixo só vaza 0,1/s", () => { /* "none"; 1 s depois p cai 0,1 */ });
test("fios: Backspace solta a ponta escolhida", () => { /* dropPick(pickLeft(w,1)).pick === -1 */ });
```

`seeded(n)`: gerador determinístico (mulberry32) definido no arquivo de teste.

- [ ] **Step 2: Rodar e ver falhar** — `node --test tests/floorTasks.test.mjs` → FAIL (módulos inexistentes).
- [ ] **Step 3: Implementar** `breakers.ts`, `sequence.ts`, `valve.ts`, `dropPick`.
- [ ] **Step 4: Rodar e ver passar** — `node --test tests/floorTasks.test.mjs` → PASS; `npm test` → todos passam.
- [ ] **Step 5: Verificação** (sem commit) — `npm run typecheck` → exit 0.

### Task 2: Sintonia da memória (puro)

**Files:**
- Create: `src/game/tuner.ts`
- Test: `tests/floorTasks.test.mjs`

**Interfaces:**
- Produces:
  - `interface Tuner { a: number; b: number; ta: number; tb: number; seed: number; drift: number; lock: number; quiet: number; cooldown: number; done: boolean }`
  - `LOCK_AT = 0.88`, `LOCK_TIME = 2`, `TURN = 0.3`, `WHEEL = 0.015`
  - `tuner(floor: number, rand?): Tuner` — distância inicial 0,28–0,36, alvo em [0,1; 0,9], `drift = 0.015 + 0.006·floor`.
  - `match(t): number` = clamp(1 − dist/0,5)
  - `tune(t, dt, now, da: -1|0|1, db: -1|0|1): "static" | "locked" | "none"` — muta: gira, deriva o alvo (ângulo `seed + now·0.37 + 2·sin(now·0.23)`, refletindo em [0,08; 0,92]), trava/decai, chiado (match < 0,15 por 1,5 s, espera 4 s).
  - `nudge(t, control: "a" | "b", steps: number): void`
  - `reveal(t): number` = done ? 1 : max(clamp((match − 0,35)/0,5), lock/LOCK_TIME)
  - `garble(text: string, k: number, tick?: number): string` — espaços e pontuação ficam; letra fica se `hash(i) < k`.

- [ ] **Step 1: Testes**

```js
test("sintonia: começa a 0,28–0,36 do alvo e dentro da tela", () => { /* 100 seeds */ });
test("sintonia: match 1 no alvo e 0 a 0,5", () => {});
test("sintonia: segurar no alvo 2 s salva uma vez", () => { /* drift 0; 2,05 s → um "locked", done */ });
test("sintonia: fora da faixa a trava cai 1,5x mais rápido", () => { /* lock 1, longe, 0,4 s → ≈0,4 */ });
test("sintonia: chiado após 1,5 s sem sinal e espera 4 s", () => { /* 1º ~1,5 s, nenhum até 5,5 s, 2º até 7,1 s */ });
test("sintonia: girar anda 0,3/s e respeita 0..1", () => {});
test("sintonia: alvo deriva na velocidade do andar e fica em [0,08; 0,92]", () => { /* andar 6: ~0,051 em 1 s; 600 s dentro */ });
test("sintonia: texto embaralhado revela progressivamente", () => { /* k=1 igual; k=0 só espaços; revelados(0,5) ⊂ revelados(0,8) */ });
```

- [ ] **Step 2:** `node --test tests/floorTasks.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar `tuner.ts`.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5:** `npm run typecheck` → exit 0.

### Task 3: Controlador de etapas por andar

**Files:**
- Create: `src/game/taskRun.ts`
- Test: `tests/floorTasks.test.mjs`

**Interfaces:**
- Consumes: Task 1 e `wires/pickLeft/pickRight/done/dropPick` de tasks.ts.
- Produces:
  - `type StageSpec = { kind: "wires"; count } | { kind: "breakers"; count } | { kind: "sequence"; rounds: number[]; slot: number } | { kind: "valve"; count: number; half: number }`
  - `type TaskKind = StageSpec["kind"]`
  - `floorPlan(floor: number): StageSpec[][]` — tabela do spec (andar 3 slot 0,6; andar 7 slot 0,5).
  - `type Board = { kind: "wires"; wires: Wires } | { kind: "breakers"; breakers: Breakers } | { kind: "sequence"; sequence: Sequence; lit: number } | { kind: "valve"; valve: Valve }`
  - `interface PanelView { board: Board; station: number; stations: number; stage: number; stages: number }` (cópia; `valve` copiado)
  - `type TaskEvent = { type: "click" } | { type: "spark" } | { type: "lamp"; i: number } | { type: "tick"; level: number } | { type: "lock" } | { type: "stage" } | { type: "station" } | { type: "solved" }`
  - `class TaskRun { constructor(floor, now, rand?); readonly plan; station; stage; board; version; solved; get stations(); kind(station?): TaskKind; view(): PanelView; open(now): void; press(i, now, side?: "left" | "right"): TaskEvent[]; drop(): TaskEvent[]; tick(now, dt, hold): TaskEvent[]; pressure(): number; goal(): string }`
    - `version` só sobe em mudança discreta (não a cada quadro de pressão).
    - `open`: sequência → `seqReplay`; válvula → `p = 0`; marca a caixa como aberta.
    - `goal()`: RELIGUE OS FIOS / ARME OS DISJUNTORES / REPITA A SEQUÊNCIA / PRESSURIZE A VÁLVULA; "VÁ ATÉ A SEGUNDA CAIXA" se `station > 0` e ainda não aberta.
    - Fios sem `side`: esquerda se `pick < 0`, senão direita.
    - Eventos: válvula `tick` a cada 0,1 de pressão subindo; sequência `lamp` quando uma lâmpada acende (na exibição e no toque certo).
  - `intro(floor: number, seen: Set<string>): string` e `HANDOFF` — falas do spec, literalmente; repetidas: fios "Outro painel de fios. Religa e pega o código.", disjuntores "Disjuntores de novo. Todas verdes.", sequência "Outro sequenciador. Agora mais rápido.", válvula "Outra válvula. Solta na faixa verde."

- [ ] **Step 1: Testes**

```js
test("plano por andar segue a tabela", () => {
  assert.deepEqual(floorPlan(0).map((s) => s.map((x) => x.kind)), [["wires"]]);
  assert.deepEqual(floorPlan(4).map((s) => s.map((x) => x.kind)), [["wires"], ["valve"]]);
  assert.deepEqual(floorPlan(5).map((s) => s.map((x) => x.kind)), [["wires", "breakers"]]);
  // + andares 1,2,3,6 e parâmetros (contagens, rodadas, slot, half)
});
test("TaskRun: fios do andar 1 resolvidos geram solved", () => {});
test("TaskRun: andar 5 passa para a segunda caixa", () => { /* "station", station 1, kind valve, goal VÁ ATÉ… até open() */ });
test("TaskRun: andar 6 tem duas etapas no mesmo painel", () => { /* "stage", stage 1, breakers, station 0 */ });
test("TaskRun: version muda só em mudança discreta", () => {});
test("TaskRun: sequência emite lamp na ordem e reabrir mostra de novo", () => {});
test("TaskRun: reabrir a válvula zera a pressão", () => {});
test("falas da Íris: primeira vez, repetida e andares 5/6", () => {});
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS + `npm test`. **Step 5:** `npm run typecheck`.

### Task 4: Caixas 3D por tipo e rack com tela de onda

**Files:**
- Modify: `src/game/taskStation.ts`, `src/game/records.ts`

**Interfaces:**
- Consumes: `TaskKind` (Task 3).
- Produces: `taskStation().place(id: number, kind: TaskKind)`; `animate(time, state)` anima a frente do tipo (sequência pisca devagar quando ativa, lampadinhas dos disjuntores, ponteiro do manômetro tremendo). `panel().show(floor, saved, burned)` igual; novo `panel().tick(time: number, distance: number)` redesenha a tela de onda 256×64 a ≤ 12 Hz só com `distance < 12`.

- [ ] **Step 1:** Frentes por tipo, geometria mesclada por material (fios = atual; disjuntores = porta aberta, 6 alavancas e lampadinhas; sequência = tampa com 4 lâmpadas 2×2 e grade; válvula = cano até a parede, manômetro com ponteiro e volante).
- [ ] **Step 2:** Rack: texto "SINAL FRACO" (não salvo) / "CÓPIA LOCAL" / "OFFLINE"; tela de onda: ruído âmbar, onda limpa verde-água, linha vermelha.
- [ ] **Step 3: Verificação** — `npm run typecheck`; prints no navegador (script Playwright no scratchpad) das 4 frentes de perto e de longe e do rack; sem erro de página.

### Task 5: Integração no jogo (cena, HUD, App, painéis)

**Files:**
- Modify: `src/game/hud.ts`, `src/game/GameScene.ts`, `src/game/AudioEngine.ts`, `src/App.tsx`
- Rewrite: `src/TaskPanel.tsx`; Create: `src/TaskBoards.tsx`, `src/MemoryTuner.tsx`
- Delete: `src/game/puzzles.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - HUD: `task: "" | "board" | "tune"`, `panel: PanelView | null`, `tune: { speaker: string; text: string; done: boolean } | null`, `taskGoal: string`, `terminal: "" | "lift"`; removidos `wires`, `note`.
  - GameScene públicos: `taskInput(i: number, side?: "left" | "right")`, `taskHold(control: "pump" | "a-" | "a+" | "b-" | "b+", on: boolean)`, `taskNudge(control: "a" | "b", steps: number)`, `taskLive(): { pressure; a; b; ta; tb; match; lock }` (objeto reaproveitado).
  - AudioEngine: `lamp(i)`, `pressure(level)`, `staticBurst()`, `lockPulse()`.
  - Teclado no painel: 1–9 → `taskInput`; Backspace → `drop`; Espaço → bomba; `command()` KeyA/KeyD/KeyW/KeyS e setas → giros; M → mudo; Esc/E fecha. Soltar tecla tira do conjunto `taskKeys`; fechar/capturar/perder ponteiro limpa.
  - Caixa dupla: ao `station`, a caixa atual fica verde, a próxima vai para `keyLocation(floor, here, ocupadas, último, célulaDaA)`, alvo/rota apontam para ela, Íris diz `HANDOFF`, painel fecha em 1,2 s.
  - Rack: E (memória não salva/apagada) abre a sintonia; trava → `hacked`+`saved`, `hackUntil = time + 25`, `resolvePanel(false, false)`, "MEMÓRIA RECUPERADA", fecha em 1,6 s.

- [ ] **Step 1:** HUD + áudio + remoções (LOG, `puzzles.ts`, terminais note/code).
- [ ] **Step 2:** GameScene: `TaskRun`, duas caixas, eventos, teclado, sintonia no rack, falas.
- [ ] **Step 3:** App + `TaskPanel`/`TaskBoards`/`MemoryTuner` funcionais (marcação completa; o acabamento visual é a Task 6).
- [ ] **Step 4: Verificação** — `npm run typecheck`, `npm test`, `npx eslint src tests`; script Playwright: para cada andar, força a coleta, confere tipo da caixa, resolve só por teclado e confere `liftCode`; andar 5 duas caixas; morrer no andar 5 depois da A reseta; sintonia por teclado marca `hacked`/`saved`; andar 4 salvo: E não reabre e R compartilha; fechar no meio da sequência e reabrir mostra de novo; nenhum mesh do LOG na cena; sem erro de página.

### Task 6: Acabamento visual dos painéis

**Files:**
- Modify: `src/extras.css`, `src/TaskPanel.tsx`, `src/TaskBoards.tsx`, `src/MemoryTuner.tsx`

- [ ] **Step 1:** Linguagem comum (aço escovado com sujeira, parafusos, faixa de risco, cabeçalho com tipo/andar/etapa, âmbar/vermelho/verde, tremida curta na falha).
- [ ] **Step 2:** Disjuntores (alavancas com capa, lâmpadas de vidro, contorno nas três afetadas ao passar o mouse, visor de manobras), sequência (lâmpadas de vidro 2×2 com número e forma, OBSERVE/REPITA, pontos de rodada), válvula (manômetros com vidro, ponteiro, faixa verde; botão BOMBA), sintonia (CRT verde-água com grade e varredura, onda-alvo tracejada, onda viva com ruído, botões que giram, barra de trava, texto embaralhado).
- [ ] **Step 3:** Botões de segurar usam `pointerdown` + `pointerup`/`pointercancel`/`lostpointercapture` (com `setPointerCapture`) para soltar mesmo fora do botão.
- [ ] **Step 4: Verificação** — prints de cada painel (estado normal, falha, feito) e da sintonia em 3 níveis de sintonia; segurar e soltar fora do botão para a bomba; `npm run build`.

### Task 7: E2E e verificação final

**Files:**
- Modify: `tests/campaign.cjs`

- [ ] **Step 1:** `campaign()`: no lugar de LOG + PIN, abre a sintonia no rack e resolve (botões no alvo, `tick` até travar), conferindo `hacked`/`saved`/`hackUntil`; no lugar da chave, resolve a task do andar via `taskInput`/`tick` e digita o `liftCode` no teclado do elevador. `keypad(page)`: passa a exercitar o teclado do elevador (erro e navegação por Tab).
- [ ] **Step 2: Verificação** — `npm run test:e2e` contra o servidor em 5178 (o do usuário); `npm run typecheck`, `npm test`, `npx eslint src tests`, `npm run build`.
