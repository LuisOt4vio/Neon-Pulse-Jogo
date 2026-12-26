# Último Pulso

Jogo de terror em primeira pessoa para navegador, com sete andares, sete perseguidores e quatro finais.

![O Sentinel ergue o martelo sobre a Sessão 06](.github/capa.webp)

Você é Kai, a Sessão 07. Acordou dentro da PULSE, a rede subterrânea onde a AETHER guarda o que arrancou das pessoas. Seis sessões tentaram sair antes de você. Uma voz no rádio, Íris, diz que conhece o caminho: para baixo.

**Feito com** React 19, Three.js, TypeScript e Vite.

> **Aviso:** o jogo tem sustos com som alto, violência gráfica, luzes piscando e mudanças rápidas de cor.

## Como rodar

Você precisa do [Node.js](https://nodejs.org) 24 ou mais recente e de um navegador de computador com WebGL 2. O jogo usa mouse e teclado.

```bash
git clone https://github.com/LuisOt4vio/Ultimo-Pulso.git
cd Ultimo-Pulso
npm install
npm run dev
```

Abra <http://127.0.0.1:5178> e clique em **Nova campanha**. No PowerShell, se `npm` for bloqueado, use `npm.cmd`.

## Como se joga

Em cada andar:

1. **Pegue os crachás de quem morreu ali.** São 8 no primeiro andar e 20 no último. Eles pendem de cabos e ganchos, estão pregados na parede ou ainda no pescoço do dono. Chegue perto e aperte E para arrancar. No escuro, procure a luzinha verde piscando.
2. **Ligue os painéis de manutenção.** São três ou quatro por andar, cada um com uma task. Eles acendem conforme você junta crachás, e o último só liga com todos. Cada painel pronto entrega um pedaço do código do elevador.
3. **Digite o código** de quatro dígitos no painel ao lado do elevador.
4. **Entre na cabine e desça.**

O jogo não pausa enquanto você resolve uma task. Errar faz barulho, e barulho atrai o Firewall. No último andar, terminar o último painel inicia uma contagem de 30 segundos para escapar.

O mapa muda a cada campanha nova: passagens, portas lacradas, lâmpadas e objetos são sorteados. Se você morrer ou continuar depois, a planta daquela campanha continua a mesma.

### Andares

| Andar | Setor | Firewall | Tasks | Como sobreviver |
| --- | --- | --- | --- | --- |
| 1 | Despertar | Sentinel | Cabos, gerador e triturador | Ele segue o seu rastro |
| 2 | Servidores | Interceptor | Fusíveis, disjuntores e válvula | Ouviu o apito, dobre a esquina |
| 3 | Triagem | Warden | Coração, canos e triturador | Fique imóvel quando o anel passar |
| 4 | Arquivo | Mímico | Cabos, válvula e fusíveis | Não confie no rádio nem siga o chiado |
| 5 | Vigilância | Vigia | Gerador, canos, disjuntores e triturador | Aponte a lanterna para travá-lo |
| 6 | Núcleo | Ceifador | Coração, cabos, fusíveis e válvula | Ele fecha o cerco; mude de direção |
| 7 | Coração | Arconte | Canos, disjuntores, gerador e coração | Alterna pulso, arrancada e silêncio |

Quando você já tem boa parte dos crachás, um segundo Firewall entra no andar.

Os Firewalls não estão sozinhos. Cada andar tem a sua assombração de corredor, e nem sempre dá para ter certeza do que passou. Elas não matam, mas o susto é alto.

### Memórias e finais

Cada andar tem um rack âmbar com uma memória opcional. Sintonize a onda para recuperá-la ou sobrecarregue o rack para apagá-la. Apagar devolve o fôlego e dispensa até dois crachás, mas atrai os Firewalls. Essas escolhas decidem o final.

Ao pegar o elevador, a memória recuperada naquele andar passa como uma cena animada, vista pelos olhos de quem a viveu. Clique para avançar ou segure Espaço para pular.

As memórias recuperadas ficam na galeria **Memórias** do menu, mesmo depois de começar outra campanha.

<details>
<summary>Como chegar a cada final (spoilers)</summary>

O jogo verifica nesta ordem:

1. **Reinício Silencioso:** apague duas ou mais memórias.
2. **Renascimento:** recupere pelo menos cinco memórias, incluindo a do segundo andar (Sinal 041) e a do sexto ou do sétimo, e mantenha a confiança de Íris em quatro ou mais.
3. **Eco Fantasma:** recupere três memórias, incluindo a do sexto ou do sétimo andar, com a confiança positiva ou o Sinal 041. Há rotas alternativas que passam pelo Sinal 041.
4. **Travessia Solitária:** todos os outros casos.

A confiança sobe ao recuperar memórias, resgatar o Sinal 041 e compartilhar a gravação do quarto andar. Ela cai ao apagar memórias e ao ignorar os avisos de Íris.

</details>

## Controles

| Tecla | Ação |
| --- | --- |
| W A S D | Andar |
| Mouse | Olhar |
| Shift | Correr, enquanto houver fôlego |
| C | Andar em silêncio, segurando |
| F | Lanterna |
| E | Usar: pegar crachá, abrir painel, rack, teclado e elevador |
| X | Segurar no rack para apagar a memória |
| R | Compartilhar a gravação no quarto andar, segurando, ou recomeçar após a morte |
| T | Pedir direção |
| Tab | Abrir o mapa do andar, segurando |
| Espaço | Avançar uma fala ou, segurando, pular a abertura |
| Esc ou P | Pausar; Esc também fecha os painéis |
| M | Silenciar |
| F2 | Ajustes de vídeo |
| F3 | Mostrar FPS e resolução interna |

As teclas de andar, correr, andar em silêncio, lanterna, usar e pausa podem ser trocadas em **Ajustes**. As tasks funcionam arrastando com o mouse ou só pelo teclado.

## Desempenho e acessibilidade

- **Tela:** tela cheia, resolução de 540p até a nativa, VSync, limite de FPS de 60 a 240 ou livre e brilho.
- **Qualidade:** quatro níveis prontos, ou cada item separado: texturas, objetos no corredor, sombras da lanterna, contornos, nitidez e granulado.
- **Resolução dinâmica:** vem ligada e reduz o custo gráfico quando o jogo fica lento.
- **Câmera:** campo de visão, balanço ao andar e tremor de susto.
- **Áudio:** volume geral e um volume para cada tipo de som: música, ambiente, monstros, sustos, vozes, corpo de Kai e portas e painéis. Há também modo noturno e som em mono.
- **Legendas:** três tamanhos.
- **Movimento reduzido:** pode ser ligado nos Ajustes e já vem ligado se o sistema pedir. Suaviza tremores, flashes e luzes piscando.
- **Progresso:** o andar, as escolhas e os ajustes ficam salvos no próprio navegador.

## Desenvolvimento

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor local na porta 5178 |
| `npm run build` | Verifica os tipos e gera a versão final em `dist` |
| `npm run preview` | Abre a versão gerada em `dist` |
| `npm test` | Testes de lógica: mapa, tasks, finais, saves e áudio |
| `npm run typecheck` | Verificação do TypeScript |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Percorre a campanha inteira no navegador |

O teste de campanha usa o Microsoft Edge e o Playwright, que é instalado fora do projeto. Com `npm run dev` rodando, abra outro PowerShell:

```powershell
$qa = Join-Path $env:TEMP 'ultimo-pulso-qa'
npm.cmd install --prefix $qa playwright@1.66.1
$env:NODE_PATH = Join-Path $qa 'node_modules'
npm.cmd run test:e2e
```

### Estrutura

```text
src/            Telas e painéis em React
src/game/       Cena 3D, Firewalls, mapa, tasks, áudio e história
public/         Imagens, texturas e sons
tests/          Testes de lógica e de campanha
assets.json     Origem das imagens e vozes geradas (usado nos testes)
```

Por onde começar em `src/game`:

- `GameScene.ts`: o laço do jogo e as regras da partida.
- `maze.ts` e `variation.ts`: a planta dos andares e a variação de cada campanha.
- `taskRun.ts`: quais tasks cada andar tem; `benchArt.ts` desenha as bancadas e `taskSites.ts` escolhe onde os painéis ficam.
- `haunts.ts` e `haunting.ts`: as assombrações dos corredores e o susto grande; `ghoulBody.ts` são os corpos.
- `story.ts`: diálogos, memórias e a escolha do final.
- `recall.ts` e `recallSets.ts`: roteiro e encenação das memórias; `cabinSet.ts` é a cabine do elevador.
- `props.ts`, `dressing.ts` e `lamps.ts`: objetos, marcas nas paredes e iluminação.
- `badgePlan.ts`, `badgeStands.ts` e `badges.ts`: onde fica cada crachá, no que ele está preso e a mão de Kai.
- `sculpt.ts`: a escultura dos corpos. Cada Firewall tem o seu arquivo (`sentinel.ts`, `hound.ts`, `warden.ts`, `mimic.ts`, `watcher.ts`, `reaper.ts` e `archon.ts`); a criança, em `waifBody.ts`.
- `cadaver.ts`, `pelt.ts` e `dermis.ts`: a anatomia de cadáver dos Firewalls, a pele realista e as texturas dela.
- `gait.ts` e `crawl.ts`: o jeito de andar, com dois pés ou com quatro patas ou mais.
- `foley.ts`: os sons do corpo de cada Firewall (passos, respiração e voz) e o da marreta.
- `wield.ts` e `maul.ts`: as armas dos Firewalls e a cena de morte de cada um.

## Próximos passos

- Gerador de mapas com código para compartilhar.
- Modo multiplayer.

## Créditos

Criado por **Luís Otávio** ([@LuisOt4vio](https://github.com/LuisOt4vio)).

As imagens das memórias são quadros das cenas do próprio jogo. As texturas de base foram geradas com Higgsfield, e as vozes, com ElevenLabs. Os detalhes estão em `assets.json`, que ainda lista a origem das ilustrações antigas das memórias; duas delas viraram fotos de crachá.
