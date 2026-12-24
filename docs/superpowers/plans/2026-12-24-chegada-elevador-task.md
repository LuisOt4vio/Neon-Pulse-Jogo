# Chegada, elevador com código e task do andar — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O jogador entra em cada andar por uma porta de verdade (cela de despertar no 1, elevador de chegada nos outros). A chave some: os cartões ligam uma estação de task, a task dá um código de 4 dígitos, e o código abre o elevador central, que tem cabine trabalhada.

**Architecture:** Lógica pura e testável em `keypad.ts` e `tasks.ts` (sem Three.js nem DOM, base pro multiplayer). A parte 3D fica em `arrival.ts` (porta de chegada), `taskStation.ts` (caixa da task) e `access.ts` (elevador). O painel da task é um componente React compacto (`TaskPanel.tsx`). O `GameScene` liga tudo. Os nomes internos de objetivo (`"memory" | "key" | "gate"`) ficam; só o texto visível muda.

**Tech Stack:** TypeScript, Three.js 0.180, React 19, Vite, testes com `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-24-historia-tasks-elevador-design.md` (fases 2 e 3)

## Global Constraints

- `npm run typecheck`, `npm test`, `npm run build` e `npx eslint src tests` passando; os 54 testes existentes continuam iguais.
- Sem mudar flags de save, `outcome()`, `codes`/`pinPress` (o comportamento testado fica idêntico).
- 60 FPS: geometria mesclada/simples, nada alocado por quadro, painel em HTML.
- O jogo não pausa com o painel aberto; Esc fecha; os movimentos ficam travados enquanto ele está aberto.
- Nada de "chave" no texto visível.
- Sem commit até o usuário aprovar (regra do projeto); cada tarefa termina com a verificação no lugar do commit.

## Review Focus

- Esc/captura com o painel aberto: o painel tem que fechar e o ponteiro voltar a travar no clique; nada pode ficar preso em `ui.task`.
- Morrer/repetir o andar depois da task: sorteia um código novo, a estação volta a ser necessária e as portas fecham.
- Teclado só (sem mouse) completa a task de fios: teclas 1–N escolhem a ponta esquerda e depois a direita.
- Digitar o código errado várias vezes: cada erro faz barulho, mas não trava o painel.
- Andar 7: o cronômetro de 30 s começa ao terminar a task, não antes.

---

### Task 1: Teclado genérico e código do elevador (lógica pura)

**Files:**
- Create: `src/game/keypad.ts`
- Modify: `src/game/pin.ts` (o `pinPress` passa a delegar)
- Test: `tests/tasks.test.mjs`

**Interfaces:**
- Produces: `keypadPress(code: string, pin: string, key: string): { pin: string; action: "digit" | "erase" | "accept" | "deny" | "none" }` (o tamanho máximo do PIN é `code.length`); `liftCode(rand?: () => number): string` (4 dígitos, sem repetir o mesmo dígito 4 vezes).

- [ ] Teste `keypadPress aceita código de 4 dígitos e limita o tamanho`: digitar `"4719"` + `"Enter"` → `accept`; um 5º dígito não entra; `"4718"` + Enter → `deny`.
- [ ] Teste `liftCode gera 4 dígitos`: 200 sorteios casam com `/^\d{4}$/`; com `rand = () => 0` o resultado não é `"0000"`.
- [ ] Rodar `node --test tests/tasks.test.mjs` → falha (módulo inexistente).
- [ ] Implementar `keypad.ts` movendo o corpo de `pinPress`; `pinPress(floor, pin, key)` vira `keypadPress(codes[floor], pin, key)`.
- [ ] `npm test` → 54 antigos + novos passando.

### Task 2: Estado da task de fios (lógica pura)

**Files:**
- Create: `src/game/tasks.ts`
- Test: `tests/tasks.test.mjs`

**Interfaces:**
- Produces: `type Wires = { colors: number[]; order: number[]; linked: boolean[]; pick: number; errors: number }`; `wires(count: number, rand?: () => number): Wires` (`order[i]` = terminal da direita onde a cor `i` deve chegar, sempre embaralhado, nunca identidade); `pickLeft(w: Wires, i: number): Wires`; `pickRight(w: Wires, j: number): { w: Wires; result: "linked" | "wrong" | "none" }`; `done(w: Wires): boolean`; `wireCount(floor: number): number` = `Math.min(6, 4 + Math.floor(floor / 2))`.

- [ ] Testes: completar com as ligações certas → `done` verdadeiro; ligação errada → `"wrong"`, `errors` +1 e nada ligado; `pickRight` sem ponta escolhida → `"none"`; `order` nunca é identidade em 100 sorteios; `wireCount(0) === 4`, `wireCount(6) === 6`.
- [ ] Rodar → falha; implementar; rodar → passa.

### Task 3: Porta de chegada (3D) e fala do despertar

**Files:**
- Create: `src/game/arrival.ts`
- Modify: `src/game/GameScene.ts` (monta, reposiciona por andar, anima, toca o som), `src/game/story.ts` (fala da porta)

**Interfaces:**
- Produces: `arrival(): { group: T.Group; setFloor(level: number): void; open(time: number): void; animate(time: number): void }`. Fica na face +z da célula `start` (sempre fechada nos dois mapas). Andar 0: porta de cela de despertar de uma folha (sobe, como comporta), placa "DESPERTAR 07", arranhões e mão de sangue na face externa, luz fria. Andares 1–6: porta dupla de elevador de serviço com luz âmbar. Uma caixa rasa escura atrás da porta simula o interior. As portas começam abertas e fecham em ~1,1 s, 0,6 s depois de `open()`.

- [ ] Montar a porta no `setup()` do andar, chamar `open(this.time)` quando o andar começa a ser jogado (fim da abertura no andar 1; logo na chegada nos outros) e tocar `audio.door()` no fechamento.
- [ ] Trocar a fala do despertar por: `[kai, "A porta de onde eu saí tá toda arranhada."]`.
- [ ] Verificar com print: virando para trás no início do andar 1 e do andar 2, a porta aparece fechando; typecheck/lint/test.

### Task 4: Estação de task + painel de fios (no lugar da chave)

**Files:**
- Create: `src/game/taskStation.ts`, `src/TaskPanel.tsx`
- Modify: `src/game/hud.ts`, `src/game/GameScene.ts`, `src/App.tsx`, `src/extras.css`, `src/game/access.ts` (a chave deixa de ser exibida)

**Interfaces:**
- Consumes: `wires`, `pickLeft`, `pickRight`, `done`, `wireCount` (Task 2); `liftCode` (Task 1).
- Produces: HUD `task: "" | "wires"`, `wires: Wires | null`, `liftCode: string`, `nearTask: boolean`; `GameScene.taskPick(side: "left" | "right", i: number)`; `taskStation(): { group: T.Group; place(cell: number): void; animate(time: number, state: "idle" | "active" | "done"): void }` (caixa de manutenção presa na parede da célula, ou num pedestal se a célula não tiver parede; LED âmbar pulsando quando ativa, verde quando feita).

- [ ] Quando a cota fecha: a estação vai para a célula de `keyLocation` (a chave nunca aparece), com a fala da Íris "Um painel de manutenção acendeu. Religa ele e ele te dá o código do elevador."
- [ ] Perto da estação (<1,6 m) → `nearTask`, aviso `[E] ABRIR PAINEL`. E abre `ui.task = "wires"`, solta o ponteiro e limpa as teclas de movimento (e continua limpando a cada quadro enquanto aberto). O mundo segue rodando. Esc fecha; captura fecha.
- [ ] Ligação errada: `audio` de faísca (`burst` curto) e todo Firewall a até 24 m recebe `brain.marked = time + 2.5`.
- [ ] Todas ligadas: `ui.liftCode = liftCode()`, o painel mostra "CÓDIGO DO ELEVADOR" e os 4 dígitos por 2,2 s e fecha; objetivo vira `"gate"`; no andar 7 o cronômetro e o ato 2 começam aqui.
- [ ] `TaskPanel.tsx`: moldura de ~380 × 260 px (escala com `clamp`), metal escuro, parafusos nos cantos, LEDs, fonte mono. Fios: pontas coloridas à esquerda numeradas, terminais à direita numerados, SVG das ligações feitas; clique ou teclas 1–N (primeiro a esquerda, depois a direita).
- [ ] HUD: objetivo `"key"` passa a mostrar "RELIGUE O PAINEL"; com o código, o canto mostra `CÓDIGO ▸ 4 7 1 9`.
- [ ] Verificar com print do painel aberto (escuro e com lanterna) e de uma ligação errada; typecheck/lint/test.

### Task 5: Elevador com painel numérico e cabine trabalhada

**Files:**
- Modify: `src/game/access.ts`, `src/game/GameScene.ts`, `src/App.tsx`, `src/game/hud.ts`

**Interfaces:**
- Consumes: `keypadPress` (Task 1), `ui.liftCode` (Task 4).
- Produces: `access(...).keypad: { setState(state: "off" | "idle" | "typing" | "denied" | "granted", digits: number): void }`; HUD `terminal` ganha o valor `"lift"`.

- [ ] Numpad 3D na fachada, à direita da porta (moldura, tela pequena que mostra `• • • •`, 12 teclas em relevo). Tela apagada até a task acabar; âmbar depois.
- [ ] Objetivo `"gate"`: chegar à porta não abre mais sozinha. Perto do numpad → `[E] DIGITAR CÓDIGO`; abre o mesmo painel numérico compacto (`terminal = "lift"`, 4 dígitos). Certo → `access.unlock(time)`, bipe grave, tela verde. Errado → tela vermelha, zumbido e Firewalls a até 24 m marcados por 2,5 s.
- [ ] Cabine: corrimão nas três paredes, visor de andar no alto ("0N" em âmbar, usando canvas pequeno), marcas de arranhão e uma mancha escura na parede do fundo, grade de ventilação no teto; tudo com os materiais já criados e caixas mescladas.
- [ ] Ao embarcar: as portas fecham atrás (já existe) e a cabine dá um tranco antes da transição (oscilar a câmera por 0,3 s no fim de `boardingDuration`).
- [ ] O teste "Colisão do elevador fecha o vão e libera apenas a cabine" continua passando.
- [ ] Verificar com print da fachada com numpad, da cabine por dentro e do painel numérico; typecheck/lint/test/build.

### Task 6: Roteiro das imagens da abertura

**Files:**
- Create: `docs/arte/abertura-prompts.md`

- [ ] Ficha da Kai (cabelo roxo curto e bagunçado, olho esquerdo ciano com circuitos no rosto, jaqueta tática preta com detalhes magenta, luvas) e 4 prompts, um por tomada, casados com as falas (Operação Voss na chuva; Kai vendo gente viva atrás do vidro; corpo em coma na câmara, com tela "BATIMENTO 41", sem "DECEASED"; acordar na rede). Sem texto embutido na imagem (o jogo escreve por cima), 16:9, mesmo estilo das memórias.
- [ ] Explicar como trocar os arquivos (`public/intro/01–04.webp`, mesmos nomes).
