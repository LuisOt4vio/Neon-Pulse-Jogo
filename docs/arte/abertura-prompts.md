# Imagens da abertura — roteiro e prompts

A abertura tem 4 tomadas. Cada uma mostra uma imagem com uma fala escrita por cima pelo jogo.
As imagens atuais vêm da história antiga. Uma delas tem "SOURCE STATUS: DECEASED" escrito
na arte, e a última traz uma fala da Íris desenhada dentro da imagem. Este roteiro refaz as 4
de acordo com a história nova (Aether, Operação Voss, Sinal 041).

## Regras para as 4 imagens

- **16:9**, no mínimo 1344 × 756 (o mesmo tamanho das atuais e das memórias).
- **Nenhum texto dentro da imagem**: nada de letreiro, legenda ou número legível. O jogo
  escreve a fala por cima, no terço de baixo, então deixe essa faixa mais escura e sem nada
  importante.
- **O mesmo estilo das memórias** (`public/memories/`): ilustração anime com cel shading,
  contornos finos, luz dura de neon e muita sombra. A paleta é azul-petróleo escuro com
  ciano, magenta e vermelho de alarme.
- A Kai tem que ser a mesma pessoa nas 4. Use a ficha abaixo em todos os prompts e, se o
  gerador aceitar imagem de referência, passe uma das memórias em que ela aparece (04 ou 05).

## Ficha da Kai

| Traço | Como é |
|---|---|
| Pessoa | Mulher jovem, uns 20 e poucos anos, rosto fino e cansado |
| Cabelo | Roxo, curto e bagunçado, franja caindo no olho direito |
| Olho esquerdo | Ciano, brilhando de leve, com linhas de circuito que descem pela bochecha e pela têmpora |
| Roupa | Jaqueta tática preta com detalhes magenta (gola, costuras, faixa no ombro), colete por baixo, luvas táticas pretas |
| Postura | Tensa, de quem já viu coisa demais; nunca sorrindo |

Trecho para colar em todos os prompts (em inglês, que os geradores entendem melhor):

> Kai: a young woman in her early twenties, short messy purple hair with bangs over her
> right eye, a faintly glowing cyan left eye with thin circuit lines running down her cheek
> and temple, black tactical jacket with magenta trim on the collar and shoulder stripe,
> black tactical gloves, tired and tense expression.

Estilo, também para todos:

> anime-style cel-shaded illustration, thin clean linework, dark sci-fi horror, harsh neon
> rim light, deep shadows, teal-black palette with cyan, magenta and alarm-red accents,
> cinematic 16:9 composition, darker empty lower third, no text, no letters, no numbers,
> no logos, no watermark.

## As 4 tomadas

### 01 — Operação Voss (fala: "OPERAÇÃO VOSS // 02:14 — EQUIPE DE EXTRAÇÃO EM CAMPO.")

A noite da invasão. Chuva forte do lado de fora do complexo Aether, um prédio
médico-militar de concreto. A equipe chega armada e a Kai vai na frente.

> [ficha da Kai] Night, heavy rain, outside a brutalist medical-military research complex
> with sealed blast doors and red warning lights. Kai in the foreground, three-quarter view
> from behind, rifle lowered, rain running off her jacket. Two or three armed teammates as
> dark silhouettes behind her, flashlight beams cutting through the rain. Cyan light from her
> left eye reflecting on wet concrete. Tense, quiet, the moment before going in. [estilo]

### 02 — Gente viva atrás do vidro (fala: "Tem gente viva atrás desse vidro! Parem de atirar, eles tão—")

Lá dentro, a Kai descobre que o "laboratório" está cheio de pacientes vivos. É a virada da
história, então o rosto dela tem que mostrar horror.

> [ficha da Kai] Inside a sterile lab corridor lit by flickering white and red emergency
> light. Kai presses one gloved hand flat against a thick observation window, her horrified
> face reflected faintly in the glass. Behind the glass: rows of pale patients strapped to
> medical beds with cables in their necks, one of them has open eyes and looks straight at
> her. Muzzle flashes and sparks reflected on the glass from behind the camera. Shallow depth
> of field, focus on her hand and face. [estilo]

### 03 — O corpo em coma (fala: "K-09 // REINICIALIZAÇÃO NEURAL… INTEGRIDADE 12%.")

A verdade da Aether: a Kai real está em coma numa câmara, ligada a cabos. Substitui a
imagem do "DECEASED". O monitor mostra só o traço de um batimento lento (o Sinal 041), sem
número nem palavra.

> [ficha da Kai, olhos fechados] Kai lying unconscious inside a glass medical immersion
> chamber filled with faint blue fluid, breathing mask over her mouth, thick cables plugged
> into the back of her neck, purple hair floating slightly. The circuit lines on her face
> glow very dimly. Beside the chamber, a cardiac monitor shows a single slow green pulse
> line on a black screen, with no readable text. Cold clinical room, condensation on the glass, a
> scientist's silhouette blurred in the background. Still, lonely, unsettling. [estilo]

### 04 — Acordar na rede (fala da Íris: "Kai… você acordou dentro da rede PULSE. Essas paredes são memórias.")

A Kai acorda no primeiro andar da simulação: o corredor de racks de servidor do próprio jogo.
A Íris aparece só como uma mão de luz estendida (não desenhe o rosto dela para não contradizer
a memória 06).

> [ficha da Kai] Kai waking up on a cold metal floor in a narrow corridor of tall black
> server racks with thin red neon strips along the walls, low fog on the floor. She is
> pushing herself up on one arm, her cyan left eye just opening, disoriented. From the right
> edge of the frame a translucent glowing cyan hand reaches out to her, made of light and
> data particles. Behind her, a heavy cell door with scratches on it, slightly open. Dark,
> claustrophobic, a little hope in the cyan light. [estilo]

A porta riscada ao fundo é a mesma porta de cela que o jogador vê ao virar para trás no
começo do andar 1. Assim a imagem e o jogo contam a mesma cena.

## Como trocar as imagens

1. Gere as 4 imagens e salve como `01`, `02`, `03` e `04`, na ordem das tomadas acima.
2. Converta para WebP no tamanho 1344 × 756 e substitua os arquivos em `public/intro/` com os
   mesmos nomes (`01.webp` … `04.webp`). O jogo carrega pelo nome, então não muda nenhum código.
3. Se preferir, deixe os PNGs em qualquer pasta e peça para converter. O projeto já tem o
   caminho certo, e a conversão é um comando só.
4. Teste com Ctrl+F5 e um "Novo jogo". As falas aparecem por cima e o terço de baixo precisa
   continuar legível.
