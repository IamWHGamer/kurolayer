# Design do KuroLayer

Vale para o app do PC e do iPhone. O site público usa a mesma marca, mas é claro e tem o próprio editor.

**Quem manda:** as cinco imagens de referência do dono (início, oficina e estúdio no PC, oficina e estúdio no iPhone). Depois, a skill `3d-ashiko-design`. Se as duas discordarem, vale a imagem.

Onde fica cada coisa: cores em `src/lib/tema.js`, medidas em `src/visual.css` (vem depois de `src/estilo.css` e vale por cima), peças de tela em `src/bento.jsx` e `src/ui.jsx`, desenhos em linha em `scripts/desenhos.mjs`.

## Cores
Nunca escreva uma cor fixa numa tela: use a variável. O tema da casa usa os valores exatos abaixo. Os outros temas são calculados a partir da marca e do fundo escolhidos em Configurações > Aparência.

| Variável | Padrão | Uso |
|---|---|---|
| `--fundo` | `#0D0F12` | página |
| `--folha` | `#161B22` | cartão e janela |
| `--suave` | `#1C212B` | passar o mouse, bloco dentro de cartão |
| `--linha` | `#212836` | contorno de 1px |
| `--gema` | `#1E66FF` | ação principal, barra de progresso, item escolhido |
| `--petroleo` | `#6BA0FF` | link e texto azul (o azul da ação é escuro demais para texto) |
| `--ciano` | `#00D2FF` | só nos desenhos em linha |
| `--ambar` | `#FF9F43` | aviso e pausa |
| `--vermelho` | `#FF6B66` | erro e prazo. É o coral `#FF4D4D`, clareado para dar leitura |
| `--verde` / `--roxo` | `#43D17F` / `#B794F6` | certo / pesquisa e planejamento |
| `--tinta` / `--tinta2` | `#E8ECF2` / `#98A3B5` | texto / apoio |

O dono tem astigmatismo: nada de preto puro no fundo nem branco puro no texto corrido. O tema **Cinza macio** (`#1B1E26`) é a saída para quem achar este escuro demais.
Cor nunca é o único aviso: vem sempre com texto ou ícone.

## Letra
Inter em tudo. Base de 14,5px no PC e 16px no iPhone. Título da página 1,32rem/600, título de cartão 1,07rem/600, texto 400, botão 550 a 600, apoio 0,875rem. Número grande 2,05rem/650, com algarismos da mesma largura.

## Medidas
- Raio: 12px no cartão, 8px em botão e campo, 6px em item de menu, redondo em selo e filtro.
- Vão entre cartões: 17px no PC, 14px no iPhone. Por dentro do cartão, 16 a 17px.
- Botão: 35px de altura no PC, 44px no iPhone.
- Profundidade: só contorno e degrau de cor. Sombra apenas em menu aberto e janela.

## Casca
- **PC:** faixa de título própria (34px), menu de 208px com o seletor Impressão 3D / Criador no topo, cinco grupos e a conta embaixo. A barra superior tem título, ações, busca e avisos.
- **iPhone:** garra, seletor de área e avisos no topo, atalhos em pílula, e cinco abas embaixo (Início, Impressão, Criador, Estoque, Menu). A aba acesa tem um traço azul em cima. **Menu** mostra todas as telas.
- A garra aparece só dentro do selo pequeno.

## Peças (`src/bento.jsx`)
`Cabeca` título e ações, vai para a barra superior no PC. `Cartao` bloco padrão. `Selo` situação, em `azul`, `ambar`, `verde`, `vermelho` ou `roxo`. `Progresso`, `Anel`, `Linha`, `Faisca` para números. `Imagem` foto, ou desenho em linha quando não há foto. `Menu` lista que abre de um botão. `Esqueleto` enquanto carrega.
Grades: `.b2`, `.b3`, `.b4` e `.b85` (duas colunas desiguais).

## Kuro (`src/telas/Kuro.jsx`)

Botão redondo com a garra pequena no canto inferior direito, acima das abas no iPhone. O painel abre por cima e se recolhe sozinho. Ponto verde parado: ouvindo "Ei, Kuro!". A cor é escolhida pela pessoa. Nada pisca.

## Regras de conteúdo
- Nada de número inventado. Sem impressora conectada, o progresso aparece como **estimado**.
- Botão de comando só diz que deu certo quando a impressora confirma.
- Lista vazia mostra o próximo passo. Erro diz o que conferir.
- O ponto • separa dados curtos na mesma linha, como nas imagens.
- Equipe e operador do caixa não veem custo, margem nem lucro.

## Estados
Passar o mouse sobe um degrau de cor. Foco tem contorno de 2px. Apertar encolhe um pouco. Quem pede menos movimento no sistema não vê animação de deslocamento.

**No iPhone**, arrastar para o lado troca de aba (Início, Impressão, Criador, Estoque e Menu). A página segue o dedo sem atraso, e uma mola termina o movimento na velocidade do gesto. Decide por distância (40% da tela) ou por um peteleco. Tocar numa aba ou atalho faz a tela entrar 32px do lado em que ela fica, em 260ms. O realce dos atalhos e o traço da barra deslizam até o escolhido. Faixas que rolam de lado ficam com o gesto até chegarem ao fim. O código está em `src/deslizar.jsx`.
