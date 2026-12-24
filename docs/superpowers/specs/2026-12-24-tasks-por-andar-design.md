# Tasks por andar e memória por sintonia — Desenho

Aprovado pelo usuário em 24/12/2026 ("Pode fazer esse ajuste… trabalhar bem forte no design das coisinhas… confio em você").

## Intenção

O painel "LOG" com a senha gigante na parede não faz sentido: o código é de graça e é feio. O usuário quer que tudo o que o jogador faz no andar seja pensado como sistema: o que fazer, por que fazer e como ele fica sabendo, sem números espalhados pela parede. As tasks deixam o labirinto mais dinâmico e mais difícil (estilo Among Us: você para num painel enquanto os monstros andam). As memórias continuam opcionais e continuam decidindo o final.

## Objetivos

- Remover o LOG da parede, o "[E] LER LOG" e o teclado âmbar das memórias.
- Cada andar com uma task de elevador própria, com dificuldade subindo.
- Memória salva por uma task no próprio rack ("sintonizar a memória"), sem senha.
- Tudo explicado: frase de instrução no painel, Íris na primeira vez de cada tipo, objetivo no HUD, caixas com luz própria.
- Visual de painel industrial forte e coeso (2D) e caixas 3D diferentes por tipo.

## Não-objetivos

- Mapas procedurais e multiplayer (fases futuras).
- Mudar regras dos finais, flags de save, migração, rotas ou `tests/*.test.mjs` existentes.

## Antiobjetivos (fracasso mesmo funcionando)

- Qualquer número ou senha legível em parede.
- Task que pausa o jogo.
- Painel gigante que tapa a tela (manter no tamanho do painel de fios atual, ~30 vw).
- Queda de FPS: nada de atualização de textura grande por quadro, React não pode redesenhar a cada quadro.
- Jogador sem saber o que fazer.

## Restrições

- `codes`, `pinPress` (pin.ts) e `clueSite` (maze.ts) continuam existindo com o mesmo comportamento (testes).
- `log.hacked`/`log.saved` continuam sendo marcados juntos ao salvar uma memória, como acontecia com o código: o Renascimento continua alcançável do mesmo jeito.
- Sem commit até o usuário aprovar.
- 60 FPS em todas as qualidades.

## Abordagens consideradas

- **A) O rack é a task (escolhida).** O jogador aperta E no rack e sintoniza a memória num minigame curto. Sem número para procurar. Mais fácil de entender, independe de qualidade gráfica.
- **B) Senha da memória sai de uma segunda task.** Mais correria, mas repete "pega código, digita código" duas vezes por andar.
- **Pichações com dígitos (descartada).** Continua sendo "número na parede" e depende de o jogador enxergar a parede certa em qualidade baixa.

## Desenho

### Plano por andar (task do elevador)

| Andar | Caixa(s) | Etapas |
|---|---|---|
| 1 | 1 | Fios (4) |
| 2 | 1 | Disjuntores (5) |
| 3 | 1 | Sequência (rodadas 3, 4) |
| 4 | 1 | Válvula (3 manômetros) |
| 5 | 2 | Caixa A: fios (5) → Caixa B (longe): válvula (2 manômetros) |
| 6 | 1 | Fios (6) → disjuntores (6), no mesmo painel |
| 7 | 1 | Sequência longa (rodadas 4, 5, 6), mais rápida |

A última etapa da última caixa gera o código de 4 dígitos do elevador (fluxo já existente). No andar 7 os 30 s começam aí. No andar 5, ao terminar a caixa A ela fica verde e a caixa B acende longe (`keyLocation` a partir do jogador, bloqueando a célula da A); a bússola passa a apontar para a B.

### Regras das mecânicas

**Fios** — como hoje. Backspace solta o fio escolhido.

**Disjuntores** — uma fileira de N chaves; cada chave inverte ela e as vizinhas imediatas. Meta: todas verdes. Começa de "tudo verde" e aplica k = N − 2 toques aleatórios distintos (refaz se sair resolvido). Limite de manobras = k + 3. Se a manobra que atinge o limite não resolver: sobrecarga (faísca + barulho), volta ao estado inicial e zera o contador. Teclas 1–N ou clique.

**Sequência** — 4 lâmpadas (cor + número + forma). O painel mostra a sequência (entrada de 0,8 s; cada passo ocupa 0,6 s, aceso 70% dele; andar 7: 0,5 s). Depois o jogador repete (teclas 1–4 ou clique). Acertou a rodada: 0,7 s e começa a próxima (mesma sequência, mais longa). Errou: faísca, repete a mesma rodada depois de 1 s. Entrada ignorada enquanto mostra. Nunca a mesma lâmpada três vezes seguidas. Cada lâmpada tem seu tom.

**Válvula** — manômetros em sequência. Segurar Espaço (ou o botão BOMBA) sobe a pressão: dp/dt = 0,14 + 0,7·p. Solto, vaza 0,1/s. Soltar dentro da faixa verde trava o manômetro e passa ao próximo (p = 0). Soltar acima da faixa: alívio forçado (faísca, p = 0). Chegar a 1,0 segurando: estoura (faísca, p = 0). Faixa: centro sorteado em [0,42; 0,78]; meia largura 0,08 (andar 4) e 0,07 (andar 5). Tique sonoro a cada 0,1 de pressão, com tom subindo.

**Falha** — toda faísca/sobrecarga/estouro faz `alertNear()` (Firewalls visíveis a até 24 m vêm conferir por 2,5 s), como os fios hoje.

### Memória por sintonia (rack âmbar)

- No rack (célula do registro, memória não salva nem apagada), **[E] {ação do andar}** abre o painel de sintonia; o jogo não pausa. Segurar X continua apagando (fora do painel); R continua compartilhando no andar 4.
- Tela de osciloscópio com a onda-alvo (fantasma) e a onda do jogador; dois botões giratórios: **FREQ** (A/D ou ←/→) e **FASE** (W/S ou ↑/↓), também por botões na tela (segurar) e roda do mouse.
- Valores em [0, 1]. Alvo começa a 0,28–0,36 de distância do jogador. Giro 0,3/s segurando; roda 0,015 por passo. O alvo deriva sozinho (onda lenta) com velocidade 0,015 + 0,006·andar por segundo, preso em [0,08; 0,92].
- Sintonia = 1 − distância/0,5 (limitada a [0, 1]). Com sintonia ≥ 0,88 acumula trava; abaixo disso a trava cai 1,5× mais rápido. Trava de 2 s salva.
- Sintonia < 0,15 por 1,5 s: chiado (interferência + `alertNear()`), com 4 s de espera até o próximo.
- O texto da memória (a fala do arquivo do andar) aparece embaralhado e vai ficando legível conforme a sintonia sobe.
- Salvou: marca `hacked` e `saved` do andar, limita o Firewall por 25 s e toca a fala da memória (exatamente o que o código fazia). O painel mostra "MEMÓRIA RECUPERADA" por ~1,6 s e fecha.
- Fechar no meio: guarda os botões, zera a trava.

### Explicação ao jogador

- Primeira vez de cada tipo (por sessão de jogo), a Íris explica ao acender a caixa:
  - Fios: "Um painel de manutenção acendeu. Religa os fios e ele te dá o código do elevador."
  - Disjuntores: "Disjuntores. Cada chave mexe nas vizinhas. Deixa todas verdes e não força demais."
  - Sequência: "Sequenciador. Ele pisca a ordem uma vez só. Repete sem errar."
  - Válvula: "Válvula. Segura pra subir a pressão e solta na faixa verde. Passou do ponto, estoura."
  - Andar 5, caixa A: "Esse relé só desvia a energia. O código sai de outra caixa."; ao terminar: "Energia desviada. Tem uma válvula acesa do outro lado."
  - Andar 6: "Dois serviços na mesma caixa. Fios, depois disjuntores."
  - Repetidas: frase curta ("Outro sequenciador. Agora mais rápido.").
- Frase de instrução fixa no painel de cada tipo.
- Objetivo no HUD por etapa: RELIGUE OS FIOS / ARME OS DISJUNTORES / REPITA A SEQUÊNCIA / PRESSURIZE A VÁLVULA / VÁ ATÉ A SEGUNDA CAIXA.
- Prompt perto da caixa: "[E] ABRIR PAINEL". Perto do rack: "[E] {AÇÃO}" + "[SEGURAR X] …" (como hoje).

### Visual

- **Linguagem comum dos painéis**: aço escuro escovado com sujeira, parafusos, faixa de risco, cabeçalho estampado com o tipo e o número do andar, etapa "1/2" quando houver, mostradores de fósforo. Âmbar = esperando, vermelho = falha (tremida curta), verde = feito. Mesmo tamanho do painel de fios.
- **Disjuntores**: alavancas grandes com capa metálica e lâmpada de vidro em cima; ao passar o mouse, as três lâmpadas afetadas acendem um contorno; contador de manobras em visor.
- **Sequência**: 4 lâmpadas redondas de vidro 2×2 com reflexo, número e forma; visor "OBSERVE"/"REPITA"; pontos de rodada.
- **Válvula**: manômetros analógicos com vidro, ponteiro e faixa verde; botão BOMBA grande; manômetros travados ficam verdes.
- **Sintonia**: tela CRT verde-água com grade, linhas de varredura, onda-alvo tracejada e onda viva com ruído proporcional à falta de sintonia; botões giratórios que giram; barra de trava; texto embaralhado em baixo. Desenhado em canvas por `requestAnimationFrame` lendo valores vivos da cena (sem re-render do React por quadro).
- **Caixas 3D por tipo**: mesma base (caixa na parede, suportes, LED/brilho âmbar → verde). Frente própria: fios (atual), disjuntores (fileira de alavancas com lampadinhas), sequência (4 lâmpadas que piscam devagar enquanto espera), válvula (cano saindo da parede, manômetro redondo e volante).
- **Rack âmbar**: some o "REGISTRO RESTRITO"; uma tela pequena de onda no rack mostra ruído âmbar (não salva), onda limpa (salva) ou linha vermelha (apagada), atualizada a ~12 Hz só quando o jogador está a menos de 12 m.

### Áudio

Tom por lâmpada (sequência), tique de pressão, estouro (faísca), chiado de sintonia, pulso grave ao travar. Tudo com os geradores já existentes (`tone`, `hiss`, `burst`).

### Remoções

`note()` e o arquivo `puzzles.ts`, a malha do LOG, `ui.note`, terminais `"note"` e `"code"` e seus textos no App. `pin.ts` fica (testes).

## Deixado para quem constrói

Formato exato das peças 3D, cores finas, nomes de componentes, divisão de arquivos (lógica pura por mecânica + controlador de etapas testável em Node), e atualização do teste e2e `tests/campaign.cjs` (que já estava desatualizado desde a troca da chave pela task) para o fluxo novo.
