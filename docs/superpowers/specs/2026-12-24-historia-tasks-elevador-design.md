# NEON//PULSE — História de terror, tasks por andar e elevador de verdade

Data: 2026-12-24 · Branch: `melhorias-terror`

## Intenção

O jogo hoje parece um thriller sci-fi limpo, com um laço de andar simples: juntar os cartões, pegar uma chave e entrar por uma porta. O objetivo é virar **terror industrial, psicológico e corporal** (referências: SOMA, Alien: Isolation, FNaF 3) e deixar o andar **mais dinâmico e mais difícil**, com tarefas no estilo Among Us que não pausam o jogo. Ao mesmo tempo, o jogo precisa ficar pronto para dois passos futuros: **mapas gerados a cada partida** e um **modo multiplayer separado**.

## Objetivos

- Reescrever todo o texto que o jogador vê: abertura, os 7 andares, os 7 Firewalls, memórias, avisos e epílogos dos 4 finais.
- Manter a coleta de memórias (cartões) e o painel de registro (salvar/apagar) no modo história.
- Uma **task obrigatória por andar**, diferente em cada um, que libera o **código do elevador**.
- **Elevador 3D**: cabine de verdade, painel numérico ao lado da porta, portas que deslizam, entrar e descer. Sem chave.
- O terminal opcional, que pesa no final, deixa de mostrar a senha de graça. Os dígitos ficam **pichados nas paredes por sessões anteriores**.
- Tudo muito bem explicado para o jogador e legível em qualquer configuração de qualidade.

## Não-objetivos (agora)

- Rede/multiplayer de verdade. Só a lógica fica separada da parte gráfica, como base.
- Gerador de mapa procedural. Fica para a fase seguinte; este design só não pode atrapalhar.
- Refazer o visual das aparições e levar o estilo do Sentinel aos outros Firewalls (trabalhos à parte, já na fila).

## Anti-objetivos (seria fracasso mesmo funcionando)

- Painéis gigantes, feios ou com cara de janela de sistema.
- Uma task que pause o jogo, ou que deixe o jogador seguro enquanto resolve.
- Uma regra que o jogador não entende sem ler um manual ("como eu ia saber que tinha que olhar a parede?").
- Pichação ilegível na qualidade baixa.
- Queda abaixo de 60 FPS.
- Texto cheio de jargão ("reconfigurando protocolo", "sincronizando servidor").

## Restrições

- `npm run typecheck`, `npm test` e `npm run build` passando. Os testes existentes continuam válidos; testes novos podem ser acrescentados.
- **Sem mudar** IDs internos, flags de save (`np-campaign-history-2` etc.), a migração nem a lógica que escolhe os finais (`outcome()` em `story.ts`).
- Os títulos dos finais ficam: **RENASCIMENTO, ECO FANTASMA, TRAVESSIA SOLITÁRIA, REINÍCIO SILENCIOSO** (os testes exigem).
- Os códigos fixos do terminal (`codes` em `pin.ts`) ficam como estão (os testes exigem); o do andar 2 continua `041`.
- **Falas com voz gravada não mudam de texto**: "Operação Voss", "Integridade 12%", a fala de despertar da Íris e as de transição (reset, alerta, eco, iris).
- 60 FPS: painéis em HTML leve (sem canvas pesado), cabine com geometria simples e mesclada, nada alocado por quadro.

## Abordagens consideradas

| | Como funciona | Troca | Decisão |
|---|---|---|---|
| **A** | Os cartões ligam a task do andar → a task dá o código do elevador → o painel abre a porta. O terminal opcional usa dígitos pichados nas paredes e pesa no final. | Dois sistemas novos por andar, mas código nunca de graça e exploração que conta história. | **Escolhida pelo usuário** |
| B | Uma task faz tudo; terminá-la sem ser detectado conta como terminal resolvido. | Menos trabalho, mas a escolha que mexe no final fica fraca. | Descartada |
| C | Lista de tasks no lugar dos cartões; o elevador abre com todas feitas. | Mais Among Us, mas mata a coleta de memórias, que é o centro do jogo. | Guardada para o **multiplayer** |

## O andar novo, passo a passo

1. **Memórias**: você junta os cartões, como hoje (a cota de cada andar fica).
2. **Task**: na hora em que a chave aparecia, uma **estação de task** acende no mesmo lugar (mesma regra de posição e de distância da chave). Ela aparece na rota guiada, no mapa e com um aviso curto da Íris.
3. **Código do elevador**: a task concluída mostra um código de **4 dígitos**, sorteado a cada partida, que fica anotado no HUD (canto, discreto) até você usá-lo.
4. **Painel do elevador**: um numpad 3D ao lado da porta. Você chega perto, abre o painel, digita, as portas se abrem para os lados, você entra na cabine, as portas fecham e a transição acontece.
5. **Opcional, pesa no final**: o painel de registro (salvar/apagar) continua igual. O terminal ao lado dele pede o código de 3 dígitos do andar. Os dígitos estão em **3 pichações** espalhadas, cada uma deixada por uma sessão anterior.

No andar 7, o cronômetro de 30 s da fuga começa quando a task termina (antes começava ao pegar a chave).

## As 7 tasks

Regras comuns:
- O jogo continua rodando: o Firewall anda, a música e os sons seguem.
- Os movimentos ficam travados enquanto o painel está aberto. **Esc fecha na hora**, para você fugir.
- **O progresso fica salvo** se você fechar e voltar depois.
- Cada task dura de 15 a 40 s.
- Errar faz **barulho** (faísca, estalo, alarme curto), e barulho chama o Firewall. Esse é o tempero de dificuldade.
- O mouse fica livre enquanto o painel está aberto; toda task também funciona só com o teclado.

| Andar | Firewall | Task | Erro |
|---|---|---|---|
| 1 | Sentinel | **Religar fios**: 4 fios coloridos à esquerda, 4 terminais embaralhados à direita. Ligar cada cor. | Faísca alta |
| 2 | Interceptor | **Alinhar frequência**: girar um botão (mouse/A-D) até a onda bater com a de referência. O chiado sobe enquanto está desalinhado. | O chiado em si é o barulho: quanto mais demora, mais ele ouve |
| 3 | Warden | **Biometria**: segurar a mão no leitor (segurar E) até encher. Quando o anel do Warden passar, solte, senão o leitor dispara. | Alarme do leitor |
| 4 | Mímico | **Terminal verdadeiro**: 3 telas mostram a mesma mensagem; uma é cópia do Mímico, com um defeito sutil (letra trocada, cursor piscando no ritmo errado). Escolher a verdadeira. | A falsa dá um susto e grita |
| 5 | Vigia | **Câmeras**: alternar 4 câmeras até achar a sala onde o código está escrito. A câmera em que o Vigia aparece estala. | Estalo |
| 6 | Ceifador | **Disjuntores**: as luzes de 5 disjuntores apagam numa ordem. Repetir a ordem. | Apagão de 3 s no corredor |
| 7 | Arconte | **Osciloscópio do Sinal 041**: dois botões (amplitude e ritmo) até a onda virar um batimento cardíaco. | A onda some e recomeça |

Visual do painel (todos iguais na moldura, conteúdo muda):

```
┌─ K-01 · MANUTENÇÃO ─────────── ESC ┐
│  ▌vermelho ──┐      ┌── ◉ 3         │
│  ▌amarelo ───┼──┐   │   ◉ 1         │
│  ▌azul ──────┘  └───┼── ◉ 4         │
│  ▌verde ────────────┘   ◉ 2         │
│  [██████░░░░] 2/4      ⚠ faísca = ruído │
└────────────────────────────────────┘
```

- Tamanho: no máximo ~380 × 260 px em 1080p, escalando com a tela. Centro um pouco abaixo da mira, para o corredor continuar visível em volta.
- Estética de hardware industrial: metal escuro gasto, parafusos, LEDs âmbar/verde doente, fonte monoespaçada. Nada de janela flutuante limpa.
- Numpad (elevador e terminal): 3 × 4 teclas (1–9, apagar, 0, OK), cada uma com ~44 px, visor com dígitos de LED. A digitação aceita o teclado de cima e o numpad (a lógica do `pinPress` é reaproveitada).

## Elevador 3D

- Substitui a porta solitária por uma **cabine atrás da porta dupla**: paredes internas, piso de chapa, teto com luz de emergência vermelha piscando e um painel interno de andares.
- **Painel externo** (numpad 3D) na parede ao lado da porta: tela apagada → acende quando você chega perto → mostra `• • • •` enquanto você digita.
- Código certo: bipe grave, as **portas deslizam para os lados** em ~1,2 s, a luz da cabine acende. Código errado: zumbido, a tela fica vermelha e soa um ruído curto (chama o Firewall).
- Entrou na cabine: as portas fecham atrás, um tranco, o som do cabo e a transição para o próximo andar (no lugar da troca atual pelo `board()`).
- A colisão continua a regra testada ("fecha o vão e libera apenas a cabine").
- Nenhuma "chave" no texto nem no HUD; o objetivo vira "autorização".

## Pichações das sessões anteriores (terminal opcional)

O que precisa ficar claro sem manual, em 4 camadas:

1. **A Íris explica uma vez**, na primeira vez que você passa perto do terminal no andar 1: "As outras sessões deixaram o código riscado nas paredes. Procura as marcas que brilham."
2. **O próprio terminal ensina**: a tela mostra `_ _ _` e "3 marcas neste andar · 0 encontradas".
3. **As marcas se destacam**: tinta que brilha fraco no escuro (material sem iluminação, não depende de sombra nem de luz) e fica forte sob a lanterna. Cada uma tem o número da sessão, a posição do dígito e o dígito: "S-03 · 2º · **4**", com uma mão ou um risco tremido em volta.
4. **Você não precisa decorar**: olhar uma marca a menos de ~6 m registra o dígito no HUD ("Marcas: _ 4 _") e no mapa. No terminal, os dígitos encontrados já aparecem no lugar.

Legibilidade na qualidade baixa: a textura da pichação é desenhada uma vez num canvas próprio, com resolução fixa e **fora do ajuste de qualidade de textura**; é grande (cerca de 1 m) e de alto contraste. Testar nas três qualidades.

Posição: 3 locais por andar, junto a paredes, alcançáveis e longe entre si e do terminal (generaliza a regra atual da "pista de manutenção").

## Como pesa no final (sem mudar a lógica)

- Salvar memória no painel → `saved` (igual).
- Apagar → `burned` (igual).
- Acertar o terminal com o código pichado → `hacked` (igual a hoje; só muda de onde vem a senha).
- O Renascimento continua exigindo 5 terminais + o Sinal 041 salvo. A diferença é que agora isso dá trabalho e é explicado.
- A task obrigatória não mexe no final; ela só deixa o andar mais tenso.

## História

- **Mundo**: a Aether é um complexo subterrâneo úmido onde consciências são arrancadas, picotadas e empilhadas em máquinas velhas. **Você é a Sessão 07** (o contador já começa em 7). As sessões 01–06 tentaram e falharam; as marcas de arrasto, o sangue seco e as **pichações** são delas.
- **Elenco** (mantido, mais sombrio):
  - **Kai** é o nome que deram a você.
  - **Íris** é a voz no rádio: a sessão que morreu tentando tirar você na primeira vez e ficou presa no canal.
  - **Maya** e **Cael** são as vozes das memórias.
  - O **Sinal 041** é o último eco humano de verdade: uma respiração fora do ruído.
  - O **Eco** é a cópia.
- **Firewalls**: carcaças de segurança fundidas com o que sobrou das sessões que falharam. Cada descrição de entrada ensina a mecânica real:

| Firewall | Linha de terror | Mecânica que a frase tem que ensinar |
|---|---|---|
| Sentinel | ainda acredita que está te protegendo | segue o seu rastro |
| Interceptor | ouve o pânico antes dos passos | dispara ao ouvir o apito/ruído; dobre a esquina |
| Warden | a luz procura quem ainda sente medo | o anel de pulso: fique imóvel quando passar |
| Mímico | copia vozes em que você confia | imita o rádio; não siga o chiado |
| Vigia | não pisca | a lanterna trava ele |
| Ceifador | espera você achar que está seguro | tenta te cercar; quando a tela falhar, mude de direção |
| Arconte | a primeira sessão que desistiu de sair e passou a fechar as portas | alterna pulso e arrancada; o silêncio faz parte |

- **Andares** (novos nomes visíveis): Despertar · Servidores · Triagem · Arquivo · Vigilância · Núcleo · Coração. Cada entrada descreve a degradação crescente do prompt (frio e silêncio → calor e respiração nos cabos → crachás vazios e luz verde doente → terminais repetindo frases pela metade → olhos que não piscam → cabos como artérias → o pulso).
- **Memórias** (7): relatos curtos (3–6 linhas) e humanos, mantendo quem fala e combinando com a ilustração de cada uma. Revelam aos poucos: as marcas no chão são da fuga anterior; o terminal às vezes mente; você pediu (ou foi forçado) a apagar a própria memória; o 041 não é um código.
- **Pichações**: além do dígito, cada uma tem uma frase curta da sessão que a deixou ("S-02: ELE AINDA ACHA QUE ESTÁ ME PROTEGENDO").
- **Abertura**: as falas gravadas ficam. O texto de abertura escrito (o que não tem voz) passa a dizer que você acordou de novo, que não é a primeira vez e o que precisa fazer.
- **Finais**: os títulos ficam; subtítulos e epílogos mudam:

| Título | Ideia nova |
|---|---|
| RENASCIMENTO | o final verdadeiro: junta quem você era e acorda antes da Sessão 08 |
| ECO FANTASMA | você sai, mas o que saiu ainda é você, ou só a cópia que correu mais rápido? |
| REINÍCIO SILENCIOSO | apaga o PULSE, as sessões e a si mesmo; nada sobra para doer |
| TRAVESSIA SOLITÁRIA | só cabe uma consciência no canal: você sai e deixa todos trancados, e vira o próximo Arconte |

## Base para o futuro

- **Multiplayer (modo separado)**: com mapas, regras e história próprios. Ideia do usuário: cada andar tem várias tasks; com todas feitas, sai um código que abre o elevador; andares, tasks e sustos ficam mais difíceis a cada descida (é a abordagem C). Agora, para preparar:
  - `tasks.ts`: estado puro de cada task (progresso, erro, concluída), sem Three.js nem DOM.
  - `elevator.ts`: estado puro do elevador (trancado → destrancado → abrindo → aberto → ocupado → descendo).
  - `keypad`: generalizar `pinPress` para receber o código como parâmetro (o `pinPress` atual vira um invólucro e os testes continuam passando).
  - O `GameScene` só lê esse estado e desenha.
- **Mapas por semente**: o posicionamento de task, terminal, pichações e elevador usa funções de posição (como as atuais da chave e da pista), nunca coordenadas fixas. Assim, quando o gerador existir, ele só precisa fornecer a grade e validar os caminhos.

## Fases de entrega

1. **História**: todos os textos (sem lógica nova).
2. **Elevador 3D + painel numérico**, ainda aceitando um código fixo de teste.
3. **Tasks**: a moldura do painel e a task do andar 1 primeiro (para o usuário aprovar o visual), depois as outras 6.
4. **Pichações + terminal** sem senha visível.
5. Depois, fora deste design: gerador de mapa e o modo multiplayer.

Cada fase é testada no jogo, com print, antes da próxima, e nada é commitado sem o OK do usuário.

## Deixado para quem constrói

- Formas exatas dos fios/ondas/telas dentro da moldura definida acima.
- Sons de cada task (usando os assets existentes ou síntese, como no resto do áudio).
- A redação final de cada texto, seguindo a bíblia acima.
- O desenho da cabine, desde que caiba na regra de colisão atual e não pese no FPS.

## Decisões tomadas pelo Claude (para o usuário conferir)

- Código do elevador com 4 dígitos, sorteado a cada partida; o código do terminal continua com 3 dígitos e fixo (os testes exigem).
- A task nasce onde a chave nascia, com a mesma regra de posição.
- O progresso da task fica salvo ao fechar com Esc.
- Errar a task faz barulho, e esse é o principal fator de dificuldade.
- Painéis em HTML (leves e nítidos em qualquer qualidade); numpad do elevador em 3D na parede, com o painel de digitação em HTML quando você interage.
- No andar 7, o cronômetro de fuga começa ao terminar a task.
- Task, terminal e painel do elevador abrem com a mesma tecla de interagir (E) a menos de ~1,5 m.
- Se o Firewall te pegar com o painel aberto, é captura normal e o painel fecha.
- Morreu e recomeçou o andar: um código de elevador novo é sorteado. As pichações já encontradas continuam anotadas naquele andar.
