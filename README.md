# Strata.viz
Strata: a visual HTML text editor for documents intended to be presented. Build a single self-contained HTML document, which can be read as regular text, but in show mode it reveals itself step by step like a presentation.

Site: https://fabiolimath.github.io/Strata.viz/

O Strata é um editor visual de HTML para textos técnicos que também serão
apresentados: notas, demonstrações, exemplos resolvidos. A ideia vem da sala de
aula, onde uma conta é escrita no quadro linha por linha e, depois, fica inteira
no caderno. Aqui é o mesmo documento: quem lê vê o texto corrido, e quem
apresenta o revela em camadas.

O motor é um `strata.js` e um `strata.css`. O documento é um HTML só com
conteúdo (texto, fórmulas LaTeX e camadas). O mesmo arquivo tem três modos,
trocados pela coluna de ícones à direita da tela (de cima para baixo: leitura,
apresentação, edição), sem recarregar:

- **Leitura** (padrão): páginas A4 em rolagem, tudo visível. O zoom do
  navegador funciona normalmente. As setas `←` `→` (ou os botões ◀ ▶ embaixo
  à direita) escolhem a camada, que pisca no texto; clicar no conteúdo escolhe
  a camada dele.
- **Apresentação** (`?aula` no endereço): as camadas aparecem uma a uma, como
  uma explicação no quadro. `→`, Espaço, PageDown avançam; `←`, PageUp voltam
  (funciona com passador de slides).
- **Edição** (`?editar`, ou Ctrl+\\): edita o texto no próprio navegador. O
  disquete (ou Ctrl+S) grava o arquivo. Alt+`←` `→` andam de âncora em âncora.

A camada atual passa de um modo para o outro. Nos três modos, o botão de
comentário ao lado do contador de camadas abre a caixa de **comentários da
camada**, e o botão do canto superior esquerdo abre o **Painel de navegação**
(Sumário, Comentários e Páginas). Ao lado dele fica o link **Strata.viz**, para
o site (na edição, logo abaixo da barra).

O mesmo documento existe em duas versões (veja abaixo): o **Strata Studio**,
com os três modos e o editor, em que se escreve; e o **Strata Player**, só com
leitura e apresentação, para publicar. Strata.viz é o nome do projeto.

No canto superior direito ficam o botão de **tema** (o ícone mostra o tema
atual, sol no claro e lua no escuro; na 1ª vez segue o sistema; vale só na tela
de quem lê, o arquivo não muda) e o **menu** ☰. Enquanto houver comentários
seus, aparece ali também o botão de enviar (laranja, com o número, enquanto
houver algo não enviado). O menu tem:

- no Studio, o submenu **Novo documento ▸**: **Documento em branco**,
  **Importar Markdown…** (veja abaixo) e **Skill para agentes de IA** (link
  para a seção do site sobre documentos escritos com agentes);
- no Studio, **Salvar como…** (grava num arquivo novo, mesmo sem
  alterações), logo abaixo de Exportar ▸;
- em todos os modos: **Enviar comentários…**, **Importar comentários…**, o
  submenu **Exportar ▸** (**Para usar offline**, **PDF…** e a opção **Quebra
  de página automática no PDF**) e **Sobre o Strata.viz**;
- no Studio (veja abaixo): **Plano de fundo…** e, em Exportar ▸,
  **Para Strata Player…** e **Para usar offline (Player)**; ali, **Para usar
  offline** se chama **Para usar offline (Studio)**;
- no Player: **Abrir no Strata Studio**;
- na leitura e na apresentação: **Destacar a camada ao clicar** (ligada, a
  camada escolhida com um clique pisca);
- na edição: **Adicionar macros LaTeX…** e **Enter cria camada** (cada Enter no
  texto começa uma camada nova). As opções marcáveis são preferências guardadas
  no navegador; o arquivo não muda.

### Strata Studio e Strata Player

O arquivo de sempre abre no **Strata Studio**: os três modos, o lápis de edição
e, no menu ☰, **Exportar ▸ Para Strata Player…**, que grava uma cópia com
`<html data-strata="leitor">`. Essa cópia abre no **Strata Player** (para
publicar, por exemplo num AVA), que só tem a leitura e a apresentação: sem
lápis, sem Ctrl+\\, sem `?editar` e sem Plano de fundo (Importar comentários
continua, para os leitores trocarem comentários entre si). O menu do Player tem
**Abrir no Strata Studio**, que abre o mesmo endereço com `?autor&editar` numa
aba nova (fora da página do AVA, se o documento estiver dentro dela). A marca
não é uma trava: `?autor` na URL, ou tirar o atributo, abre no Studio. No menu,
o Studio tem **Exportar ▸ Para usar offline (Studio)** e **(Player)**; o
Player, só **Exportar ▸ Para usar offline**, que salva uma cópia do Player.

Exemplo: [`exemplos/exemplo3.html`](exemplos/exemplo3.html) (um exemplo
resolvido de EDOs de 2ª ordem: camadas, marcações sobre termos já escritos,
linhas de igualdades e Q.E.D.).

## Skill para agentes de IA

[`skills/strata`](skills/strata/SKILL.md) é uma skill (formato Agent Skills) que
ensina um agente de IA a escrever e converter documentos do Strata seguindo as
convenções abaixo, com um script de conferência
([`scripts/verificar.js`](skills/strata/scripts/verificar.js), Playwright) que
aponta problemas e grava o documento pelo próprio editor. No Claude Code, copie
a pasta para `~/.claude/skills/`; no Claude (app e web), carregue o
[`strata-skill.zip`](https://fabiolimath.github.io/Strata.viz/strata-skill.zip),
montado pelo workflow do Pages.

## Um documento

```html
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Título</title>
<link rel="stylesheet" href="https://SITE/strata/strata.css">
<script src="https://SITE/strata/strata.js"></script>
</head>
<body>
<main class="apostila">
<section class="pagina">
  <h1>Título</h1>
  <p class="fragment">Texto com fórmula \(y' = ay\).</p>
  <div class="eq fragment">\[ y = c\,e^{at} \]</div>
  <div class="rodape">1</div>
</section>
</main>
</body>
</html>
```

O `strata.js` põe a interface, carrega o MathJax 3.2.2 e liga o editor. Ao
salvar, sai de novo só o conteúdo: a interface não fica gravada no arquivo, então
uma versão nova do Strata vale para todos os documentos que o carregam.

O jeito mais simples de começar um documento é o menu ☰ → **Novo documento ▸
Documento em branco**: abre, numa nova aba, uma página em branco no modo edição, com o
mesmo editor e o mesmo `<head>` do documento de onde saiu (inclusive o bloco de
macros), que se salva como `novo_documento.html`.

**Importar Markdown…**, no mesmo submenu, lê um arquivo `.md` e abre, numa nova
aba, um documento com o texto dele (salvo com o nome do `.md`). Tudo roda no
navegador. Cada bloco vira uma camada: parágrafo, título, item de lista,
citação, equação destacada, bloco de código e tabela. Conversões:
`#`…`####` → Título 1–4 (`=== `/`---` sublinhando também); `**negrito**`,
`*itálico*`; links (inclusive `[texto][ref]` e `<https://...>`); listas (com
sublistas); `>` → Citação; código entre crases triplas ou recuado →
Pré-formatado; tabelas com `|` (o alinhamento `:--`, `:-:`, `--:` vai para as
células; a 1ª linha vira cabeçalho); imagens por link (`https://`);
notas `[^1]` → notas de rodapé; fórmulas `$...$`, `\(...\)` → na linha e
`$$...$$`, `\[...\]`, `\begin{align}...` → equação destacada (`align` vira
`aligned`); uma linha só com `---` (ou `***`), depois de uma linha em branco,
quebra a página; o título do cabeçalho YAML (ou o 1º `#`) vira o título da aba;
`~~riscado~~` → marcação `tachado` na camada do bloco; HTML em bloco próprio
(começando numa linha com `<div`, `<svg`, `<table`, `<script`...) → bloco de
código, e os elementos com `class="fragment"` dele viram camadas.
`` `código` `` → formato Código (`<code>`).
O que o Strata não tem (HTML no meio de um parágrafo,
imagens com caminho no computador, listas de tarefas, links relativos) entra
como texto, e um aviso diz o que foi.

## Convenções do HTML

- **Páginas**: cada `<section class="pagina">` é uma página A4, com
  `<div class="rodape">n</div>` no fim (o botão Nova página numera sozinho).
- **Fórmulas**: LaTeX entre `\( ... \)` (na linha) ou `\[ ... \]` (destacada).
  Bloco de equação: `<div class="eq">`; com `class="eq passo"`, linha de
  igualdades alinhada à esquerda.
- **Camadas**: `class="fragment"` no parágrafo, equação ou trecho
  (`<span class="fragment">`). Aparecem na ordem do texto. Elementos com o mesmo
  `data-junto="nome"`, em sequência, aparecem juntos.
- **Marcações** sobre termos já escritos:
  - na fórmula, `\mk{nome}{termo}` rotula o termo (não muda a aparência); no
    texto, `<span data-mk="nome">trecho</span>`;
  - a marcação é uma sobreposição da camada:
    `<span class="marca" data-marca="nome" data-tipo="destaque" data-cor="amarelo"></span>`
    (um termo por marcação; a `liga` tem dois, `data-marca="nome1 nome2"`), guardada no
    início do elemento da camada (`.fragment`). Entra com a camada, depois do conteúdo dela
    (uma camada só com sobreposições é um `<span class="fragment">` vazio); cada termo só
    aparece quando ele já está visível.
  - Tipos: `destaque`, `risca`, `circula`, `caixa`, `seta`, `liga` (seta do 1º
    termo ao 2º), `check`, `texto` (`data-texto="..."`, fórmulas entre `$...$`) e
    `tachado` (risco horizontal no meio do texto, como o ~~riscado~~), `cancela-cima` / `cancela-baixo` (risco prolongado em seta, como o `\cancelto`, com
    `data-texto` na ponta; sem `data-texto`, 0).
  - Cores: `amarelo`, `verde`, `laranja`, `azul`, `rosa`, `vermelho` (no
    `texto`: `preto`, `azul`, `laranja`, `vermelho`, `verde`, `roxo`).
- **Desenho**: sobreposição da camada, como as marcações, com um traço por elemento:
  `<span class="marca" data-tipo="desenho" data-tracos="..."></span>`. O traço é
  `ferramenta cor espessura [giro]: x,y x,y ...`, separados por `;`. O giro (graus,
  em torno do centro) só aparece em `ret` e `elipse`, guardados pelos dois cantos; nos
  outros, os pontos já ficam girados. Ferramentas:
  `livre`, `marca` (marca-texto), `linha`, `seta`, `ret`, `elipse`, `texto` (um ponto: o
  começo do texto, na altura do meio dele; o texto vai em `data-texto`, fórmulas entre `$...$`,
  e a espessura dá o tamanho); cores:
  `preto`, `azul`, `laranja`, `vermelho`, `verde`, `roxo`, `amarelo`. x conta da
  esquerda da página e y do alto do bloco em que a camada começa, em px de uma
  página de 860 px: o desenho acompanha esse bloco quando o texto de cima muda.
- **Notas de rodapé**: chamada `<sup class="ref-nota" data-nota="nr-1">1</sup>` no texto
  e `<div class="notas-rodape"><p class="nota-rodape" id="nr-1" data-n="1">...</p></div>`
  no pé da página (numeradas pela ordem das chamadas; na apresentação, a nota
  aparece junto com a chamada).
- **Numeração automática** (como no LaTeX): na ordem do documento, refeita a
  cada mudança. Cada item tem um label (o `id`), sorteado e interno (não aparece na edição; os links mostram o número):
  - capítulo, seção, subseção: `<h1 class="capitulo">`, `<h2 class="secao">`,
    `<h3 class="subsecao">` (com capítulos, tudo vira 2.1, 2.2, ...);
  - ambientes: `<div class="ambiente" data-tipo="definicao|teorema|exemplo|observacao"
    id="teo:k3x9p" data-nome="Pitágoras">`, título gerado (Teorema 1 (Pitágoras):);
  - equação destacada: `<span class="eq-num" id="eq:...">\[ ... \]</span>`, número à direita;
  - figura: `<span class="figura" id="fig:..." style="width: 48%"><img><span class="legenda">texto</span></span>`;
  - tabela com legenda: `<table class="tabela" id="tab:..."><caption>texto</caption>...`
    (cor do cabeçalho: `data-cab-cor="cor-azul"`).
  Referência: `<a class="ref" href="#teo:k3x9p"></a>` mostra o número atual
  (Teorema 1, (3), Figura 2); label inexistente vira ??.
- **Vídeo / conteúdo embutido**: `<div class="video"><iframe src="..."></iframe></div>`
  (16:9; largura em % com `style="width: 60%"`).
- **Bloco de código** (gráficos e figuras feitos por programa):
  `<div class="codigo"><template>HTML, SVG e <script></template></div>`. Ao
  abrir, o Strata copia o conteúdo do `<template>` para uma
  `div.codigo-saida` (não gravada) e roda os scripts; no script, a variável
  `saida` (ou `Strata.saida`) é esse lugar, e cada script roda numa função
  própria (as `const` não vazam para a página). Elementos com a classe
  `fragment` criados ali (como `<g class="fragment">` num SVG) viram camadas.
  O SVG com `class="grafico"` usa as classes `eixo`, `alvo` e `soma`. No
  editor: combo de mídia → Código (código à esquerda, prévia à direita);
  dois cliques no bloco reabrem o código; as alças da seleção mudam a largura
  (`style="width: 60%"`); uma barra roxa na lateral mostra quantas camadas o
  código criou. Um bloco novo entra como camada (o que o código desenha fora
  de `.fragment`, como os eixos, aparece nela, antes das camadas do código);
  para ele aparecer junto com a página, remova a âncora. Com o bloco sendo camada, a
  âncora dele entra no grupo da barra roxa. Pairar na barra abre um balão com
  a âncora do bloco e uma âncora verde-azulada por camada do código: clicar seleciona a
  camada (para os botões ◀ ▶, os comentários e as ferramentas). Desenhos e
  marcações dessas camadas ficam guardados no bloco, fora do `<template>`,
  como `span.marca` com `data-camada-codigo="N"` (N = camada do código; se o
  código passar a criar menos camadas, vão para a última). As camadas do
  código não se arrastam nem se juntam: mudam no código. Exemplo: a 2ª
  página do Exemplo 3.
- **Links internos**: `<a href="#id">` para títulos; para itens numerados, `a.ref` (acima).
- **Cores do texto**: `rotulo` (laranja), `cor-azul`, `cor-vermelho`,
  `cor-verde`, `cor-roxo`. Cor de uma fórmula:
  `<span class="eq-cor cor-verde">\(...\)</span>`.
- **Notas laterais** (vermelhas, como as "*:" do Xournal++):
  `<aside class="nota">*: texto</aside>`, logo antes do parágrafo a que se referem.
- **Duas colunas**: `<div class="duas-colunas">` em volta dos blocos (no editor,
  Alinhamento → Duas colunas). O texto passa da 1ª para a 2ª coluna onde o
  navegador equilibrar; as camadas seguem a ordem do texto.
- **Imagens**: `<img src="..." alt="">` no meio do texto (largura máxima = a da
  página). No editor: botão Imagem (colar, arrastar, escolher arquivo ou link),
  ou colar/arrastar direto no texto. Colada, arrastada ou de arquivo, a imagem vai
  dentro do HTML (`data:`), reduzida se passar de 1600 px e ficar menor assim;
  por link, fica só o endereço. Tamanho: `style="width: 48%"` (% do bloco, ou da
  coluna). No editor, clicar na imagem mostra alças nos cantos para arrastar;
  dois cliques numa alça voltam ao tamanho natural; Delete apaga.
- **Tabelas**: `<table class="tabela">` com `<th>` no cabeçalho e `<td>`; mescladas
  com `rowspan`/`colspan`; alinhamento da célula com `alinha-esq|centro|dir`
  (padrão: centro). A tabela inteira fica no centro da página (ou da coluna);
  `tab-esq`/`tab-dir` a encostam à esquerda/direita. No editor: botão Tabela (pergunta linhas e colunas) e o menu ▾
  ao lado (inserir/excluir linha e coluna, mesclar, separar, cabeçalho, posição na página,
  excluir tabela). Na célula, Enter quebra a linha e Tab/Shift+Tab andam entre as células
  (Tab na última cria uma linha). Tabela e vídeo ficam numa linha própria,
  `<div class="linha-objeto">` (o editor embrulha os antigos). No modo edição,
  tabela, vídeo e imagem sozinha num parágrafo têm um ponto antes e outro depois,
  que recebem camada, marcação e desenho, como a equação destacada; as âncoras não
  ocupam lugar e não tiram o objeto do lugar. A camada no ponto de antes é a da linha
  inteira (`div.linha-objeto.fragment`).
- **Outros**: `class="caixa"` (caixa de destaque), `p.subtitulo`,
  `class="sem-recuo"`, `alinha-esq|centro|dir|just`, `recuo-1..4`,
  `<span class="fragment fim-exemplo">◼</span>` (Q.E.D.), `table.tabela`,
  `svg.grafico`.
- **Painel de navegação** (botão no canto de cima, à esquerda): abas Sumário,
  Comentários e Páginas. O sumário é montado sozinho com os `<h1>`, `<h2>` e os
  `<h3>` que começam com "Exemplo"; Páginas lista as páginas pelo número, com
  miniaturas opcionais.
- **Botões de camada** (`◀ 3/12 ▶`, embaixo à direita) nos três modos: na apresentação
  mostram as camadas; na edição levam o ponto de inserção à âncora seguinte ou anterior;
  na leitura escolhem a camada, que pisca no texto (com as sobreposições). Teclado: ← →
  na apresentação e na leitura, Alt+← Alt+→ na edição. Na leitura, clicar no conteúdo
  escolhe a camada dele. A camada atual é a mesma ao trocar de modo.
- **Comentários das camadas**: o botão ao lado do contador abre uma
  caixa na base da tela para a camada atual, que acompanha as setas. Na edição, o
  comentário é do documento: vai para `data-comentario` no primeiro elemento da
  camada (o de antes da 1ª camada, no `<main>`) e todos o veem. Na apresentação e na leitura, o
  comentário é do leitor: fica só no navegador, preso à versão do documento, e sai
  pelo menu ☰ → **Enviar comentários…** num arquivo pequeno, que abre no navegador
  e que o autor (ou outro leitor) abre com **Importar comentários…**. Ao salvar, o `<main>` recebe
  `data-versao`, uma assinatura do conteúdo (os comentários do documento não
  contam); comentários de outra versão aparecem à parte. Camadas comentadas ganham
  uma marquinha na margem. O PDF sai sem comentários.

### Macros LaTeX

Já definidas: `\red`, `\blue`, `\Imp`, `\ee`, `\mt`, `\sen`, `\tg` e `\mk`.
Para outras, use o menu ☰ → **Adicionar macros LaTeX…** (um `\newcommand` por
linha, somados aos do documento; as fórmulas são redesenhadas na hora), ou ponha no `<head>` do documento um
bloco com `\newcommand`, que vale antes da primeira fórmula:

```html
<script type="text/x-tex-macros">
\newcommand{\dd}[1]{\frac{d}{d#1}}
</script>
```

(O antigo `<script type="text/plain" id="fol-mathjax">` também vale.) Também se
pode definir `window.MathJax = { tex: { macros: {...} } }` **antes** do
`strata.js`; o Strata junta com a configuração dele. Um motor que mexe no
MathJax (como o `fol.js` do site, que traz as macros do
[Preambulo](https://github.com/fabiolimath/Preambulo)) vem **depois** do
`strata.js`.

### Para quem escreve outros motores

- Elemento com `data-strata-temp` não é gravado (a interface, o MathJax,
  figuras geradas).
- Elemento com `data-strata-limpar` é gravado vazio (um gráfico desenhado por
  um script do próprio documento). Os antigos `svg[data-fourier-quadrada]` e
  `svg[data-tipo]` também.
- Um `<script>` do documento, no `<body>` depois do `<main>`, roda antes do
  editor e é gravado como está.

## Edição visual (resumo)

- Um clique numa fórmula seleciona; dois cliques abrem o LaTeX com prévia
  (Enter aplica, Ctrl+Enter quebra a linha). Alt+X insere fórmula na linha.
- **Camada** (Alt+C): começa no ponto do cursor. Cada camada tem uma âncora:
  uma linha laranja que não ocupa lugar (na margem, ou sob o primeiro caractere
  da camada), para a página da edição ficar igual à da leitura. Âncoras seguidas,
  sem nada entre elas, formam um grupo (roxo) que aparece como uma linha só.
  Pairar perto da âncora (do caractere antes ao depois) abre um balão acima da
  linha, com uma âncora por camada do grupo; o cursor encostado no grupo também
  abre o balão, com o ponto de inserção entre as âncoras (digitar ali parte o
  grupo). No balão, clicar (ou chegar pelas setas) seleciona a camada. Com a âncora selecionada, Del ou o botão
  Camada a juntam à anterior (as sobreposições vão junto). Arraste-a para mudar
  onde a camada começa (as sobreposições a acompanham).
- **Marcar** e **Desenhar**: os botões da barra de cima só ligam e desligam a
  ferramenta; as opções (tipo, cor, espessura) ficam numa barra logo abaixo. Com o
  cursor numa camada (ou depois de clicar numa âncora), arraste de termo a termo na
  fórmula (no texto, selecione o trecho) ou desenhe na página (caneta, marca-texto,
  linha, seta, retângulo, elipse). Cada marcação e cada traço entram na hora, na
  camada, como um objeto; fora de camada, uma camada nova é criada no ponto do cursor.
- **Objetos**: a marcação nova fica selecionada, com um × no canto inferior
  direito da moldura. Na marcação, as marcações da camada ficam emolduradas: clicar
  numa delas a seleciona (alças e ×), arrastar marca de novo. Fora das ferramentas,
  Ctrl+clique numa sobreposição abre a ferramenta dela, na camada dela e com ela
  selecionada. No desenho, o botão
  Selecionar (seta) da barra escolhe traços; arrastar um traço selecionado o move
  (as setas do teclado também, Shift para 10 px). Com um traço só selecionado, os
  quatro cantos redimensionam (Shift mantém a proporção) e a bolinha acima gira
  (Shift: de 15 em 15°). Shift ou Ctrl+clique soma à seleção. Com objetos selecionados, a barra muda o tipo
  e a cor deles; Del ou Backspace apagam; Ctrl+A seleciona os do mesmo tipo da camada;
  Ctrl+X troca a moldura por uma tracejada animada e o próximo clique escolhe a camada
  para onde eles vão (numa âncora ou no texto); lá eles saem da edição. Só os
  objetos da camada da ferramenta se selecionam; para editar os de outra camada,
  clique na âncora dela, ou Alt+clique no conteúdo dela (num grupo, vale a
  camada do conteúdo; as outras, pelo balão). Alt+Shift+clique cria uma camada
  no ponto e passa a inserir nela. Esc desfaz um passo de cada vez
  (recorte, seleção) e por fim desliga a ferramenta. Dicas e avisos aparecem num
  balão logo abaixo da barra. Olho, tema e Salvar não desligam
  a ferramenta; os outros botões da barra, sim.
- **Sobreposições**: pairar sobre uma marcação ou desenho destaca a camada dela
  (âncora, conteúdo e sobreposições). Com a âncora selecionada, clicar numa
  sobreposição da camada liga a ferramenta com ela selecionada.
- Colar: texto do Word, PDF ou web entra limpo (só estrutura, negrito,
  itálico, links e fórmulas do Strata); Ctrl+Shift+V cola como texto puro.
- Alt+↑ / Alt+↓ movem o bloco do cursor (com as notas laterais dele).
- Rascunho automático: com alterações não salvas, uma cópia fica no navegador;
  ao abrir de novo o arquivo, o Strata oferece recuperar.
- Menu ☰ → Exportar ▸ PDF…: abre a impressão com as páginas no tamanho das da tela.
  Cada página da tela vira uma página do PDF, com as margens; uma página mais
  comprida que A4 vira uma página mais alta. Com **Quebra de página automática
  no PDF** ligada (menu ☰ → Exportar ▸; preferência guardada no navegador), o PDF fica em
  folhas A4 e o que passa do fim continua na folha seguinte, com as margens.
  O Ctrl+P do navegador segue a mesma opção.
- Menu ☰ → Plano de fundo… (em qualquer modo, só no Studio; fora da edição, acende o disquete): uma imagem que cobre a tela, parada atrás
  do papel enquanto ele rola; não entra no PDF. Vai no arquivo, num
  `<style id="strata-fundo">` do `<head>` que define `--strata-fundo`
  (imagens acima de ~700 KB são reduzidas para 2560 px de largura, em JPEG).
  **Remover plano de fundo** aparece no menu quando há um.
- Olho (Ctrl+Q): esconde as âncoras (o texto fica como na leitura); elas
  aparecem com o cursor nelas, ao pairar sobre uma sobreposição, na camada da
  ferramenta e, no Ctrl+X, todas. Ctrl+Z / Ctrl+Y desfazem e refazem.
- Barra de texto: estilos (Parágrafo, Título 1, Subtítulo, Título 2–4,
  Equação, Pré-formatado, Citação), negrito, itálico, código no meio da linha
  (`<code>`, em fonte de máquina de escrever), cor, link (Ctrl+K),
  alinhamento, Q.E.D., listas, recuo, localizar e substituir (Ctrl+H).
- Salvar: no Chrome/Edge, na 1ª vez pergunta onde salvar (escolha o próprio
  arquivo para sobrescrever); em outros navegadores, ou dentro de um iframe
  (como num ambiente virtual de aprendizagem), baixa uma cópia.

## Sem internet

- Menu ☰ → Exportar ▸ **Para usar offline (Studio)** ou **(Player)**: baixa o
  documento aberto (para o Studio ou para o Player) num arquivo único, com o `strata.js`, o `strata.css` e o MathJax completo
  (`tex-svg-full.js`) dentro (`<style id="strata-css">`,
  `<script id="strata-js">`, `<script id="strata-mathjax">`). Abre sem internet
  e (no Studio) pode ser editado e salvo de novo.
- [`strata-offline.zip`](https://fabiolimath.github.io/Strata.viz/strata-offline.zip)
  (montado pelo workflow do Pages): uma pasta com o `strata.js`, o `strata.css`,
  o `mathjax/tex-svg-full.js` e o exemplo apontando para eles. Documentos novos
  salvos nessa pasta usam esses arquivos. Para usar o MathJax local num
  documento, basta um `<script src=".../tex-svg-full.js">` logo depois do
  `strata.js`: o Strata vê que ele já está na página e não busca o da internet.

## Versões

Cada documento carrega o Strata de um endereço fixo. Num site que use o Strata
(como fabiolimath.github.io), ele pode entrar como submodule fixado num commit
e só muda quando um PR atualiza o submodule.
Funções novas mantêm funcionando os arquivos já salvos; mudanças no HTML
salvo ficam no [CHANGELOG](CHANGELOG.md).

## Publicação deste repositório

`.github/workflows/pages.yml` publica no GitHub Pages, a cada push na `main`, o
site do Strata (pasta `site/`: apresentação para quem usa e o manual de uso, `manual.html`), `strata.js`,
`strata.css` e os exemplos, em https://fabiolimath.github.io/Strata.viz/
(Settings → Pages → Source: GitHub Actions).
