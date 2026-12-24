# NEON//PULSE

Terror em primeira pessoa no núcleo da AETHER. Use um navegador desktop com WebGL 2, mouse e teclado. A captura tem um susto com grito e impacto sonoro; se o áudio não carregar, o jogo sintetiza o grito. Use M para silenciar o jogo. A fase final contém luzes pulsantes e mudanças rápidas de cor.

## Abrir no Windows

Na pasta Jogo, com Node.js instalado, execute no PowerShell

```powershell
npm.cmd install
npm.cmd run dev
```

Abra [NEON//PULSE](http://127.0.0.1:5178/) e clique em **Nova campanha**. Mantenha o terminal aberto. Nas próximas vezes basta executar o segundo comando.

## Menu principal

**Continuar** aparece quando há uma campanha em andamento. Abra **Ajustes e controles** no menu ou na pausa. Mude a sensibilidade entre 0,05 e 3,00, inverta o eixo Y e ajuste o volume e a exposição. Para trocar uma tecla, clique na ação e pressione a nova tecla ou o botão direito. Esc cancela a troca e permanece disponível para pausar. O diálogo também lista as teclas fixas, que não podem ser remapeadas. O navegador salva as preferências em `neon_pulse_settings_v1` (a tecla antiga fica livre e a nova é aplicada na hora). Na mesma aba, continuar retoma a partida pausada. Ao reabrir o jogo ou após uma derrota, você volta ao início do andar salvo com suas decisões. **Nova campanha** pede confirmação antes de apagar o progresso. Use as setas e Enter ou o mouse para navegar. Esc fecha as páginas do menu.

**Memórias** abre o arquivo permanente com as sete ilustrações. Cada registro preservado no painel âmbar do andar correspondente libera a sua memória; as demais aparecem bloqueadas com a dica de onde encontrá-la. O arquivo fica salvo em `np-memory-archive-v1` e sobrevive a **Nova campanha**, à derrota e à conclusão do jogo. Use as setas (ou Home/End) para percorrer as memórias, o mouse para selecionar e Esc para voltar. Se uma ilustração não carregar, um marcador de imagem indisponível ocupa o lugar sem quebrar a galeria.

Criado por Luís Otávio.

## Partida

Nova campanha abre com um prólogo de 16,8 segundos. Segure Espaço para pular, P para pausar ou M para silenciar. Ao terminar, a lanterna acende e Kai já pode se mover. Continuar e repetir o andar não reiniciam a abertura. Nos sete andares, recolha 8, 10, 12, 14, 16, 18 e 20 memórias, respectivamente. Ao completar cada meta, siga a linha até a chave e atravesse a porta no centro. A última chave inicia uma contagem de 30 segundos. Ao ser capturado, o Firewall leva entre 0,55 e 1,43 segundo para aparecer; o grito, o impacto, o zoom e o corte seco ficam sincronizados com esse atraso. Com movimento reduzido, a captura mantém o corte seco e o áudio, mas desliga zoom, tremor, glitch e flash.

O segundo Firewall do mesmo tipo entra no 8º, 9º, 10º, 11º, 12º, 12º e 13º cartão, respectivamente. O aviso ×2 indica que os dois estão no setor. O reforço alterna entre interceptação e patrulha. A chave muda de lugar e a distância mínima do último cartão cresce de 8 para 14 trechos pelos corredores.

Kai corre por até 6,25 segundos com fôlego cheio. A recuperação começa após 0,45 segundo sem correr. Se esgotar a barra, espere recuperar 22% antes de disparar de novo.

O Sentinel revela o cone de visão em vermelho. O Interceptor apita antes de acelerar. Pare quando o pulso do Warden passar. O Mímico imita o rádio de Íris e projeta cartões falsos. Aponte a luz no olho do Vigia para travá-lo. O Ceifador antecipa curvas. O Arconte combina silêncio, pulso e arrancada. As sondas drenam energia a partir do terceiro andar. A morte preserva o andar e as decisões. O progresso desta versão fica separado do protótipo de três andares.

| Teclas | Ação |
| --- | --- |
| WASD | Deslocamento |
| Mouse ou ← / → | Virar |
| Setas | Andar e virar |
| Shift | Correr enquanto houver energia |
| F | Lanterna |
| C | Segure para se mover em silêncio. O Firewall ainda pode ver você. |
| E | Ler o LOG, acessar o terminal ou entrar no elevador aberto |
| T | Rastrear sinais |
| Espaço | Mostrar parte da rota até uma memória ou avançar uma fala no elevador |
| R | Compartilhar a fita com Íris após resolver o terminal do quarto andar |
| X | Sobrecarregar o painel por 1,15 s. Apaga o registro, recupera energia, atrai os Firewalls e libera até dois sinais |
| Tab | Segurar para ampliar o radar |
| F2 | Pausar e abrir a aba Vídeo. Esc fecha os ajustes e outro Esc retoma o jogo |
| F3 | Mostrar FPS e resolução interna |
| M | Silenciar ou restaurar som |
| P ou Esc | Pausar |
| R | Recomeçar após o fim da partida |

O contador de sessões começa em 07. A morte incrementa esse valor no armazenamento local do navegador. Uma nova tentativa restaura as memórias no mapa.

## Orientação e registros

O minimapa mostra Kai em ciano, a porta central em verde, todas as memórias restantes em branco e a chave em amarelo. Os trechos já percorridos ficam mais claros. O mapa gira junto com a câmera. Segure Tab para ampliar. A partida continua durante a consulta. Os Firewalls não aparecem nele. A aproximação é sinalizada pelo som direcional e pelo balanço da câmera. Ative a preferência de movimento reduzido no sistema para desativar o balanço.

Localize o LOG de manutenção ciano e guarde os três dígitos. No painel âmbar do mesmo andar, pressione E e digite o código pela fileira principal, pelo teclado numérico ou clicando no teclado na tela: Backspace, Delete ou as teclas de separação do numpad apagam, Enter (ou Numpad Enter, ou o botão OK) valida e Esc fecha o painel. Um código errado limpa o PIN, treme o painel (quando o movimento não está reduzido) e anuncia ACESSO NEGADO. Tab e Shift+Tab percorrem as teclas na tela. Enter ou Espaço aciona a tecla em foco. O Enter numérico valida o PIN ou fecha o LOG. A ação pausa durante a leitura. A solução enfraquece os Firewalls por 25 segundos e libera uma memória exclusiva no elevador. É possível atravessar todos os andares ignorando os registros. Concluir a campanha limpa os registros para a próxima partida, mas não apaga o arquivo de Memórias.

<details>
<summary>Spoilers dos finais automáticos</summary>

A rota é fechada na entrada do elevador do sétimo andar, antes do epílogo.

- **Reinício Silencioso** tem prioridade com duas ou mais sobrecargas.
- **Renascimento** exige cinco terminais resolvidos, Sinal 041, confiança de pelo menos quatro e um painel do sexto ou sétimo andar. Tem prioridade sobre Eco Fantasma.
- **Eco Fantasma** exige três registros preservados, incluindo o sexto ou o sétimo, e confiança positiva ou resgate do Sinal 041. Há um caminho alternativo pelo Sinal 041 com dois registros de Voss, três interferências do Echo e confiança de pelo menos quatro.
- **Travessia Solitária** acontece nos demais casos.

A confiança começa em zero. Cada registro soma um ponto. Resgatar 041 e compartilhar a fita somam dois pontos extras cada. Uma sobrecarga desconta dois pontos. Correr com luz acesa por 0,55 s durante um alerta desconta um ponto por alerta, até três no total. Uma rota alternativa para Eco Fantasma surge com o Sinal 041, confiança positiva, pelo menos duas mortes e oito detecções. O contador de detecções só rearma após um segundo fora de detecção.

Para verificar as rotas, os quebra-cabeças, a galeria e a migração de saves, execute `npm test` (requer Node 24 ou superior).

</details>

## Arte e áudio

O manifesto `assets.json` identifica os trabalhos do Higgsfield e as gerações e vozes do ElevenLabs. O jogo usa os arquivos locais sem solicitar créditos durante a partida. O menu antecipa o carregamento de três falas da abertura e quatro dos elevadores. Kai usa pulsos curtos sincronizados com as legendas. Se o áudio não carregar, o rádio acompanha a legenda. Os efeitos de passo, respiração, ambientes, batimento, metal e susto vêm dos MP3 em `public/audio`, já recortados nos trechos úteis e ajustados em `src/game/audioAssets.ts`; sem esses arquivos, o motor sintetiza os efeitos. O ambiente do setor é disparado pela posição e pela parede que bloqueia o som, e a respiração acompanha o esforço da corrida. As texturas WebP em `public/textures` são combinadas com os materiais procedurais antes de entrar no cache. Os monitores do elevador consultam as descobertas da campanha atual, mesmo quando a galeria já tem as sete imagens.

## Calibração

As velocidades de perseguição ficam em `src/game/maze.ts`. Patrulha, audição, visão e duração da busca ficam em `src/game/perception.ts`. As senhas em `src/game/pin.ts` alimentam o teclado e o LOG. As sete ilustrações ficam em `public/memories` e os textos em `src/game/memories.ts`.

Os materiais em `src/game/textures.ts` guardam altura no canal vermelho e rugosidade no verde. As texturas procedurais são geradas uma vez por andar e reaproveitadas em retry, pausa e retorno ao menu (o cache mantém os dois últimos andares), com anisotropia ajustada pelo limite da GPU. Ajuste o relevo em `bumpScale` e o contraste das luzes em `src/game/visuals.ts`. F2 abre Vídeo. A resolução interna máxima, a definição das texturas e as sombras da lanterna têm níveis independentes. Sombras baixas desligam o mapa de sombras, médias usam 512 px e altas usam 1024 px. Texturas baixas desligam o relevo e a rugosidade variável. Resolução dinâmica desliga primeiro a suavização de bordas e só depois reduz a escala, sem mudar os outros níveis. O filtro em `src/game/frameClarity.ts` desenha a cena em um render target HalfFloat e aplica nitidez, tone mapping e espaço de cor no passe final. F3 mostra a resolução interna e a taxa de quadros. A IA só monta o Firewall do andar atual e recria o reforço na troca de andar. O cálculo de rota dos caçadores usa distância direta em passos, sem alocar o caminho inteiro a cada quadro.

## Regressão no navegador

Com o servidor de desenvolvimento em execução na porta 5178 e o Edge instalado, abra um segundo PowerShell na pasta do jogo. O Playwright é opcional e fica fora do projeto.

```powershell
$qa = Join-Path $env:TEMP 'neon-pulse-qa'
npm.cmd install --prefix $qa playwright@1.66.1
$env:NODE_PATH = Join-Path $qa 'node_modules'
node tests/campaign.cjs
```

O mesmo teste pode ser executado com `npm.cmd run test:e2e` depois de configurar `NODE_PATH` e com o servidor no ar.

O teste verifica Esc, F2, atalhos com Ctrl e o remapeamento de Ctrl, e usa um perfil isolado com movimento reduzido. Percorre os sete andares para cada final, verifica o LOG, o PIN, a sobrecarga, a chave e o elevador. Os perseguidores aguardam durante essas rotas e as falas do elevador são avançadas automaticamente. Uma segunda etapa testa a patrulha, a entrada do reforço, a captura e a repetição nos sete andares, inclusive a captura pelos quatro ângulos e o bloqueio pela quina. Também confere o filtro de nitidez e a liberação do framebuffer, o ambiente sonoro por posição, a respiração e o grito sincronizado com a espera da captura. Para avaliar dificuldade e ritmo, jogue também em tempo real.

## Projeto

O código fica em `src`, as imagens e falas em `public` e os testes em `tests`. A adaptação dos diálogos, a confiança de Íris e os finais ficam em `src/game/story.ts`.

`npm run typecheck` verifica o TypeScript, `npm run lint` roda o ESLint, `npm test` roda os testes de lógica pura e `npm run build` gera a versão de distribuição em `dist`. Use `npm run preview` para conferir a compilação localmente.
