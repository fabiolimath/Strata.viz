# Mudanças

## Próxima versão

- Studio: ao pairar sobre uma âncora de camada, a dica mostra só "Camada N" (antes, um texto longo
  sobre clicar e arrastar, que está no manual).
- Site: o botão **Iniciar Tutorial** (antes "Ver o exemplo em apresentação") abre o exemplo no modo
  apresentação com um tutorial guiado de 10 passos: passar as camadas, modo leitura, escolher uma
  camada, comentar e enviar o comentário, modo edição, olho das âncoras e inserir camada; termina no
  modo edição. O tutorial fica no `strata-tutorial.js`, ao lado do `strata.js`, que só o carrega
  quando o endereço tem `?tutorial`; ele só usa os botões da interface e não muda o documento (o
  comentário de exemplo é apagado ao sair do modo leitura, se não foi mudado).
- Site: o botão **Importar texto em Markdown** (antes "Abrir o exemplo para leitura") abre um diálogo
  para escolher ou arrastar um `.md`, que abre no Strata já importado, no modo edição, pela mesma
  importação do menu ☰ → Novo documento ▸ Importar Markdown….
- Desempenho do Studio ao editar aulas longas: as marcações e os desenhos só refazem a numeração, os
  pontos das fórmulas, as notas e os grupos de âncoras quando o texto, o modo ou o tamanho da janela
  mudou (passar o mouse, mover o cursor e focar camada só redesenham), e medem todos os alvos de uma
  vez. Passar o mouse numa âncora não conta mais como mudança no documento (a faixa pintada atrás das
  fórmulas da camada é só estado da tela), e o tamanho dos textos das marcações fica guardado em vez
  de ser medido a cada desenho. O desfazer guarda só o texto dos blocos que mudaram e, ao voltar,
  refaz só esses, em vez de copiar e comparar a apostila inteira a cada passo. O rascunho automático
  só é gravado quando há mudança, e a cópia de 20 s espera o navegador ficar ocioso. As camadas são
  contadas de novo só quando mudam, e a seleção só procura fórmulas e âncoras dentro dela. As
  fórmulas usam um único cache de letras (fontCache global do MathJax), o que diminui o documento e
  acelera desenho e desfazer.
- Correção no Studio: quando uma linha quebra num trecho só de caracteres invisíveis (por exemplo,
  depois de juntar "Assim," com o parágrafo da fórmula de v′), as setas e o clique agora param nos
  dois lugares que a tela mostra: no fim da linha de cima e no começo da linha de baixo, antes da
  fórmula. Antes, a seta para a direita pulava direto para depois da fórmula e o clique à direita do
  fim da linha podia levar o cursor para a linha de baixo.
- Nomes das versões: a versão completa, em que se escreve, é o **Strata Studio**; a versão para
  publicar, só com leitura e apresentação, é o **Strata Player** (Strata.viz segue como nome do
  projeto). No menu do Studio, Exportar ▸ **Para Strata Player…**, **Para usar offline (Studio)** e
  **Para usar offline (Player)**; no do Player, **Abrir no Strata Studio**. A cópia do Player é
  gravada como `nome-player.html`. README, site, manual e skill usam os nomes novos.
- Link Strata.viz: no Studio, saiu da barra e aparece nos três modos como no Player, ao lado do
  botão do painel de navegação (na edição, logo abaixo da barra); nos dois, sem fundo.
- Site: **Manual de uso** (`site/manual.html`), com todas as opções, atalhos e gestos dos modos e do
  editor (texto, fórmulas, camadas e âncoras, marcação e desenho, objetos, menu ☰), com link no topo
  e na seção do editor da página principal. O índice das seções não mostra mais a barra de rolagem:
  rótulos mais curtos, a ponta cortada esmaece (no celular, desliza com o dedo), a seção visível fica
  em laranja e o Manual vira um botão à direita. Correção: a página principal passava da largura da
  tela no celular (390 px).
- Âncora pulsando: com Marcação ou Desenho ligados, a âncora da camada em que
  as sobreposições entram ganha um anel azul e um halo suave que pulsa (também no balão das âncoras e na
  camada do bloco de código), com o olho aberto ou fechado, no tema claro e no escuro. Pairar sobre
  uma sobreposição faz a âncora da camada dela pulsar do mesmo jeito, na cor da âncora.
- Correção: com o olho fechado, o Ctrl+X numa marcação ou num desenho volta a acender todas as âncoras
  até o clique na camada de destino (a regra que as mostrava perdia, no CSS, para a que as esconde).
- Texto escrito no lugar: a marcação Texto, o Risco com seta e o Texto do desenho não pedem mais o
  texto na barra. Ao marcar o termo (ou clicar na página, no desenho), uma caixa aparece onde o texto
  fica, na cor e no tamanho dele; Enter ou clicar fora conclui, Esc desfaz. Clicar numa marcação com
  texto (ou, no desenho, num texto da camada com a ferramenta Texto, ou duplo clique com Selecionar)
  reabre a caixa. Texto vazio apaga a marcação de texto e o texto do desenho; a seta fica sem texto.
  No Texto do desenho, Ctrl+Enter quebra a linha (o texto pode ter várias linhas).
- Menu ☰ com submenus. **Novo documento ▸** (o antigo botão Novo documento sai da barra):
  Documento em branco, **Importar Markdown…** e **Skill para agentes de IA** (link para a seção do
  site). **Salvar como…** no menu principal (grava num arquivo novo, mesmo sem alterações; depois o
  Ctrl+S grava nele). **Exportar ▸**: Versão para leitores, Para usar offline (autor e leitores), PDF e a opção
  Quebra de página automática no PDF.
- Importar Markdown: um `.md` vira, numa nova aba, um documento com os elementos do editor
  (títulos, parágrafos, listas, citações, pré-formatado, tabelas, links, imagens por link, notas de
  rodapé e fórmulas `$...$`/`$$...$$`), uma camada por bloco; `---` sozinho quebra a página;
  `~~riscado~~` vira a marcação Riscado; HTML em bloco próprio vira bloco de código. O que não tem
  equivalente entra como texto, com um aviso.
- Formato **Código** no combo de formatação (ao lado de negrito e itálico): `<code>`, código no meio
  da linha em fonte de máquina de escrever; clique de novo para tirar. Colar da web mantém o `<code>`, e
  o `` `...` `` do Markdown vira Código.
- Marcações: Riscado (texto tachado) no combo do Risco, um risco horizontal no meio do termo.
- Na edição, a barra lateral da citação fica cinza (laranja, parecia uma âncora de camada).
- Correção: o documento novo (e o importado) sugeria, ao salvar, o nome do documento de onde saiu.

- Barra de edição em telas pequenas: quando não cabe numa linha, os grupos de botões (entre os
  separadores) se contraem um a um até caber, cada um num só botão com um botão estreito ao lado
  para expandir. Os três primeiros grupos ficam com o botão da esquerda, o de inserir com o da
  direita; olho e camada não se contraem. O grupo
  expandido à mão tem a vez: os outros se contraem para dar lugar a ele.
- Correção: a caixa de um ambiente criado em volta de uma camada aparecia vazia desde o início; agora a caixa
  entra com a camada do seu primeiro parágrafo (documentos antigos se ajustam ao abrir a edição).
- Quebra de página: no combo de páginas, Quebra de página leva o que vem depois do parágrafo do cursor
  (ou o próprio parágrafo, com o cursor no começo dele) para uma página nova. Na edição, o fim de cada
  página mostra a quebra; Delete no fim da página, ou Backspace no começo da seguinte, junta as duas.
- Marcações: o botão Risco virou um combo com Risco com seta para cima e Risco com seta para baixo
  (como o `\cancelto`): o risco cruza o termo e segue em seta, proporcional ao termo, com um texto na
  ponta, menor que o texto normal, como o `\scriptsize` (0 por padrão; fórmulas entre `$...$`).
- Desenho: ferramenta Texto (fórmulas entre `$...$`); a espessura dá o tamanho do texto. Com Selecionar,
  o texto se move.
- Camadas do bloco de código: pairar na barra roxa abre um balão com uma âncora por camada criada
  pelo código (sem arrastar); clicar seleciona a camada (destacada no gráfico, as outras apagadas),
  que vale para ◀ ▶, comentários e as ferramentas. Desenhos sobre o bloco entram numa camada do
  código e ficam guardados no bloco (`span.marca[data-camada-codigo]`).
  As âncoras do código são verde-azuladas; a âncora do bloco entra no mesmo grupo (uma barra só). O
  balão abre também ao navegar com ◀ ▶ e ao pairar numa sobreposição dessas camadas.
- Correção: a alça esquerda de uma marcação no texto não aumentava nem diminuía o termo.
- Bloco de código (`div.codigo` com um `<template>`): HTML, SVG e JavaScript que desenham na página a
  cada abertura; o que o código cria não é gravado, e os elementos com a classe `fragment` viram
  camadas. No editor, combo de mídia → Código, com prévia; dois cliques no bloco reabrem o código.
  Um bloco novo já entra como camada (o fundo desenhado fora de `.fragment` aparece nela).
  O Exemplo 3 ganhou uma 2ª página com as somas parciais da série de Fourier da onda quadrada.
- Site e README no estado atual: nova seção Comentários das camadas, versão do autor e versão para
  leitores em "Começar e publicar", menu e atalhos atualizados; animação nova do modo leitura (setas
  pelas camadas, clique no texto, comentário) e capturas refeitas da apresentação, das camadas e do
  tema escuro.
- Versão para leitores: menu ☰ → Exportar versão para leitores… grava uma cópia com
  `<html data-strata="leitor">`, só com leitura e apresentação (sem lápis, Ctrl+\\, `?editar` e Plano de
  fundo; Importar comentários continua, para leitores trocarem comentários entre si). O menu dela abre o editor completo numa aba nova (`?autor&editar`). Salvar para
  usar offline vira Exportar para usar offline, com duas opções na versão do autor (autor e leitores) e
  uma na de leitores. A versão para leitores mostra o ícone de camadas e "Strata.viz" (link para o site) no alto, ao lado do botão do Painel; o
  link da barra de edição também ganhou o ícone.
- Plano de fundo… e Remover plano de fundo ficam no menu também na leitura e na apresentação (versão
  do autor); a mudança acende o disquete.
- Comentários: clicar num comentário (painel ou marquinha) só rola a página se a camada não estiver à
  vista acima da caixa; a marquinha do comentário aberto fica destacada; a caixa encolhe para não ficar
  sob o contador de camadas (antes o contador subia).
- Leitura: as setas e os botões de camada rolam a página aos poucos, só o necessário para a camada
  aparecer (como na apresentação), em vez de pô-la a um terço da tela.
- Comentários das camadas: botão ao lado do contador e caixa na base da tela, que acompanha a
  camada. Na edição, comentário do documento (`data-comentario`, gravado no arquivo); na
  apresentação, comentário do leitor (só no navegador), que sai num arquivo pelo menu ☰ → Enviar
  comentários… e entra no documento do autor por Importar comentários…. Camadas comentadas ganham
  uma marquinha na margem.
- Botão de enviar comentários no alto, à direita (como o de salvar), enquanto houver comentários seus:
  laranja com o número enquanto houver algo não enviado, apagado depois. Botão de apagar na caixa do comentário.
- Botões de camada (◀ n/N ▶) nos três modos: na edição, levam o ponto de inserção à âncora seguinte
  ou anterior; na leitura, escolhem a camada, que pisca no texto junto com as sobreposições dela, e
  os comentários funcionam como na apresentação.
- A camada atual passa de um modo para o outro (a última mostrada na apresentação, a escolhida na
  leitura, a do ponto de inserção na edição). Setas ← → andam pelas camadas também na leitura; na
  edição, Alt+← e Alt+→. Na leitura, clicar no conteúdo escolhe a camada dele (as sobreposições não
  contam); a opção do menu "Destacar a camada ao clicar" faz a camada piscar.
- Enter depois do ◼ (Q.E.D.) cria um parágrafo comum abaixo, em vez de mais uma linha de equação.
- Âncoras: as de camadas seguidas no HTML mas em linhas diferentes (como a do ◼ do Q.E.D. e a da
  última camada da linha de cima) não formam mais grupo; e as âncoras de meio de linha não aumentam
  mais a altura da linha (no ◼, a edição ficava 1 px mais alta que a leitura).
- Versão do documento: ao salvar, o `<main>` recebe `data-versao` (assinatura do conteúdo). Os
  comentários dos leitores valem para a versão em que foram escritos.
- O Sumário virou Painel de navegação, com as abas Sumário, Comentários e Páginas (miniaturas
  opcionais), e ganhou um ícone próprio (antes era igual ao do menu).
- Site: os três modos num carrossel (abas, setas e deslizar), com uma animação do editor (camada
  nova, fórmula e marcação) e capturas novas do modo edição e da marcação, com as âncoras sem largura.
- Ligar e desligar uma ferramenta (e outras ações que refazem as âncoras) não deixa mais um espaço
  invisível a cada vez no começo da camada. Saiu uma cópia antiga e sem uso de `iconesCamada`.
- Seta para a direita depois de espaços invisíveis seguidos de texto: um erro no script deixava o
  navegador andar de espaço invisível em espaço invisível (paradas sem mudar de lugar).
- Ferramenta ligada: só os objetos da camada da ferramenta se selecionam (clicar num de outra camada
  não troca mais a camada); depois do Ctrl+X, os objetos vão para a outra camada e saem da edição.
  Alt+clique no texto passa a inserir na camada daquele conteúdo; Alt+Shift+clique cria uma camada
  no ponto e passa a inserir nela.
- Ctrl+clique (Cmd no Mac) numa sobreposição, com as ferramentas desligadas, abre a ferramenta dela
  na camada dela, com ela selecionada (sem ir até a âncora).
- Âncoras de camada sem largura: viram linhas finas que não ocupam lugar no texto (a de meio de
  linha fica sob o primeiro caractere da camada), e a página da edição fica igual à da leitura; os
  desenhos feitos na edição ficam no mesmo lugar na leitura. Âncoras seguidas formam um grupo, em
  roxo; pairar perto dele (ou pôr o cursor nele) abre um balão acima da linha, com uma âncora por
  camada, para selecionar, arrastar ou escolher a camada da ferramenta; o ponto de inserção aparece
  no balão, entre as âncoras. Saem as compensações de largura ao lado de equações e objetos.
- Olho fechado: as âncoras ficam escondidas e aparecem com o cursor nelas, ao pairar sobre uma
  sobreposição, na camada da ferramenta ligada e, no Ctrl+X, todas.
- Editor de fórmula: "numerar" aparece à direita de "destacada" (que não sai do lugar); botão
  Macros LaTeX… (o mesmo do menu ☰), e a prévia já usa as macros novas.
- Camada em linha que começa numa equação destacada: no modo edição a âncora fica no começo da
  linha da equação (na margem), não no fim da linha de cima; o texto depois segue como na leitura.
- Âncoras no fim de uma linha que passam da margem não movem mais as equações destacadas que estão
  em outras linhas do mesmo bloco.
- Equação destacada: o espaço antes e depois dela é o mesmo na edição e na leitura. A fórmula não
  tem margem; o respiro de .3em fica na linha de equação que a tem como filha direta, e não muda
  quando se põe ou tira uma camada, uma marcação ou texto ao lado.
- Camada nova perto de uma equação destacada em linha própria: com o cursor no fim da linha de cima,
  a âncora fica no fim dessa linha (antes ia para a linha da equação) e as linhas não se deslocam
  para a esquerda; com o cursor no começo da linha da equação, a âncora fica na linha da equação.
  Antes a camada nova partia o invólucro da linha da equação em dois.
- Tirar a camada que começava numa equação destacada em linha própria: o cursor continua no começo
  da linha da equação (antes ia para o fim da linha de cima).
- Equação destacada com texto antes dela no mesmo bloco (parágrafo, título, item, linha de
  equação): no modo edição fica numa linha própria, como na leitura (o texto antes e depois
  não divide a linha com ela), e o cursor para antes e depois dela nessa linha. Ao salvar e
  fora da edição, nada muda no HTML.
- Enter no começo de uma camada em linha (antes ou depois da âncora, ou com a âncora selecionada):
  a camada desce inteira e a linha nova passa a ser essa camada, sem uma cópia vazia em cima nem
  uma camada a mais embaixo. Enter no meio dela: a linha de baixo continua na mesma camada.
- Equação destacada no meio de um texto (parágrafo, título, item, como no enunciado da caixa
  de exemplo): sem margem extra antes e depois na leitura e na apresentação, igual ao modo edição.
- Equação destacada numerada: no modo edição, fórmula e número são um objeto só. Sem linha vazia
  antes e depois; os pontos de inserção ficam fora dela (o de depois, à direita do número), e o
  cursor não entra entre a fórmula e o número. Depois de numerar, o cursor vai para depois do número.
- Digitar nos pontos antes ou depois de uma equação destacada (numerada ou não) cria um parágrafo
  normal acima ou abaixo dela; Enter no ponto antes dela cria um parágrafo vazio acima.
- Camada vazia logo depois de uma equação destacada: digitar ou Enter (antes ou depois da âncora)
  leva a camada para um parágrafo novo abaixo da equação, que começa nela.
- Plano de fundo (menu ☰ → Plano de fundo…, no modo edição): imagem fixa atrás do papel,
  gravada no arquivo (`<style id="strata-fundo">`), fora do PDF; Remover plano de fundo.
- PDF: opção **Quebra de página automática no PDF** no menu (desligada por padrão). Desligada,
  cada página da tela vira uma página do PDF da altura dela (no mínimo A4), com as margens;
  antes, uma página comprida era cortada no fim da folha e continuava sem margens. Ligada,
  folhas A4 com as margens repetidas em cada uma. Vale também para o Ctrl+P.
- PDF: sem a folha em branco no fim (a última página não força quebra, as páginas ficam 2 px
  mais baixas que a folha e só o documento entra na impressão).
- Desenhos: com Selecionar, arrastar move os traços selecionados (setas do teclado: 1 px,
  Shift: 10 px); com um traço só, os cantos redimensionam (Shift mantém a proporção) e a
  bolinha acima da moldura gira (Shift: de 15 em 15°). A moldura gira com o traço.
  Retângulo e elipse guardam o giro (`ret vermelho 2.6 30: ...`); nos outros, os pontos giram.
- Ctrl+Z com a ferramenta ligada mantém os objetos selecionados.
- Ferramentas de marcação e desenho numa barra logo abaixo da barra de cima (como a da
  tabela), no lugar dos painéis. Os botões de cima só ligam e desligam a ferramenta; olho,
  tema e Salvar não a desligam, os outros botões sim.
- Cada marcação e cada traço entram na hora como objeto, já selecionado, com um × no canto
  inferior direito da moldura. Selecionar (seta na barra), Shift/Ctrl+clique, Del ou
  Backspace, Ctrl+A (os do mesmo tipo da camada) e Ctrl+X (o próximo clique escolhe a
  camada; o objeto recortado ganha moldura tracejada animada). Esc desfaz um passo por vez.
- Com a ferramenta ligada, a âncora da camada em que ela insere fica destacada; as fórmulas
  não ganham mais fundo ao pairar na marcação.
- Marcação sem o botão Selecionar: as marcações da camada ficam emolduradas, clicar numa
  delas a edita (alças e ×) e arrastar marca de novo. O desenho mantém o Selecionar.
- Avisos e dicas das ferramentas num balão abaixo da barra (some sozinho), no lugar do
  texto verde no canto da barra e do texto fixo sob a barra da ferramenta.
- Textos novos ao pairar em Desenho, Marcação, Camada, Olho e Numerados.
- Âncora selecionada não acende os botões de formato (alinhamento etc.).
- Sem lista de termos, sem "apagar todas" e sem "desfazer traço" (Ctrl+Z desfaz, com a
  ferramenta ligada).
- Camadas unificadas: há um tipo só de camada, que pode ter conteúdo e sobreposições
  (marcações e desenhos). Marcações e desenhos deixam de ser camadas com âncora própria:
  entram na camada em que está o cursor (fora de camada, cria uma) e aparecem com ela no
  modo apresentação, depois do conteúdo. Cada termo marcado só aparece quando ele já está
  na tela, como antes.
- Uma marcação por termo (a ligação tem dois) e um desenho por traço.
- Pairar sobre uma sobreposição destaca a camada dela: âncora, conteúdo e as outras
  sobreposições. Com a âncora selecionada, as sobreposições da camada ficam em destaque e
  clicar numa delas abre a ferramenta para editá-la.
- Juntar a camada à anterior leva as sobreposições junto; arrastar a âncora também. Na
  primeira camada, que vai para o fundo, as sobreposições ficam numa camada vazia no mesmo
  ponto.
- Sem a borracha no desenho.
- Âncora de camada: clicar seleciona (sem cursor) e pairar destaca o conteúdo e as sobreposições
  da camada. As setas param na âncora e a selecionam (seta para a direita antes dela, ou para a
  esquerda depois); a seta seguinte sai dela. Del ou Backspace na âncora selecionada (pelo clique,
  pelas setas ou por Shift+setas) junta a camada à anterior, com as sobreposições.
- Fórmulas não ganham mais fundo ao pairar no modo edição.
- Seta, visto e texto de uma marcação ficam depois da âncora da camada vazia logo após o termo.
- Formato novo, sem compatibilidade com o antigo (`span.fragment.marca`): o Exemplo 3 foi
  convertido (cada camada de marcação virou uma camada vazia com as marcações).

- Caixa nova (Definição, Teorema, ...): o cursor fica dentro dela, depois do título, para
  começar a escrever. O título é seguido de espaço fixo (não some ao digitar).
- Cursor solto entre dois blocos da página: o que se digita vai para um parágrafo novo ali.
- Tabela nova no fim da página não cria mais um parágrafo vazio depois dela (o ponto depois
  da tabela já serve para continuar).
- Clicar abaixo do último bloco põe o cursor no fim dele (ou no ponto depois da tabela ou
  caixa), em vez de criar um parágrafo novo. Numa página vazia, cria o parágrafo.
- Página que fica sem conteúdo (apagando tudo, ou Backspace/Delete numa página vazia) é
  removida, se não for a única; o cursor vai para a página vizinha.
- Números das páginas sempre de 1 em diante (o Exemplo 3 começava em 8).
- Botão Nova página virou um combo: Nova página depois, Nova página antes e
  Duplicar página (a cópia vem logo depois; marcações, labels e notas da cópia ganham nomes
  novos, para não se misturarem com as do original).
- Caixa vazia: seta para a esquerda a partir do ponto depois dela para depois do título
  (antes o cursor ia para dentro do título e sumia).
- Caixas de ambiente (definição, teorema, exemplo, observação) com ponto de inserção
  antes e depois, como a tabela e a equação destacada: o cursor para logo fora da borda
  (pelas setas ou clicando na margem ao lado da caixa), e digitar ou dar Enter ali cria
  um parágrafo antes ou depois dela. Esses pontos também recebem âncoras de camada,
  marcação e desenho. Na edição, a caixa fica numa linha própria (div.linha-objeto);
  remover a caixa desfaz a linha.
- Backspace no ponto depois (ou Delete no ponto antes) de uma tabela, caixa, vídeo ou
  imagem apaga o objeto inteiro, como na equação destacada; a linha dele vira um parágrafo
  vazio (Ctrl+Z desfaz). Seta a partir do ponto antes da caixa entra no texto depois do
  título. Na edição, a tabela fica com os pontos encostados nela (antes ficavam nas
  bordas da página).
- Setas passam de uma página para a outra: no fim da página (depois da última caixa,
  tabela ou parágrafo), seta para a direita ou para baixo vai para o começo da página
  seguinte; no começo, seta para a esquerda ou para cima volta para o fim da anterior.
- Barra do modo edição reorganizada em grupos: estilo, numerados, formatação e cor |
  alinhamento e listas | recuos, nova página e localizar | link, mídia, tabela,
  desenho, marcação e equações | olho e camada. O botão Camada tem o ícone na cor da âncora
  de camada (laranja), e à direita dele vem "Strata.viz", com link para o site.
- Links internos: a lista "Ou ir para" tem só os elementos numerados; títulos comuns
  saíram (links antigos para eles continuam funcionando).
- Link: no modo edição, clicar num link abre o diálogo para editá-lo. Link interno:
  o campo mostra o texto como aparece no corpo (Teorema 1), não o destino (#teo:...).
- Tema escuro: a cor preta das fórmulas aparece branca nas opções e na prévia do
  editor de equação (as cores seguem o tema).
- Ícones dos estilos de parágrafo e dos numerados na última cor usada em cada um
  (estilo: a cor de texto aplicada num bloco daquele estilo; numerado: a cor do
  diálogo); sem cor usada, a cor padrão. Seguem o tema escuro.
- Tema escuro: barra de tabela com os botões de posição e o destaque de
  Selecionar linha/coluna legíveis.
- Legendas de figura e tabela editadas em linha, como o resto do texto (a cor pela
  barra); sem diálogo. O label fica interno (some dos diálogos e do editor de
  fórmula). O botão Legenda virou um ícone de adicionar, que some quando o objeto já
  tem legenda; um × no canto da legenda a exclui. O diálogo de inserir tabela ganhou
  a opção Legenda.
- Tabela: as funções do antigo combo ficam numa barra que aparece abaixo da barra
  superior enquanto o cursor estiver numa tabela; o botão de tabela só insere.
  Só ícones (o nome aparece ao pairar). Sem opção de cabeçalho: ele só mudava a cor,
  que agora sai pelo botão Cor do texto (tabelas antigas com `th` continuam iguais).
- Ambientes: o cursor não fica mais antes do título (Teorema 1:), nem ao inserir.
- Cor do texto: com só parte de um trecho colorido selecionada, muda a cor só da
  seleção (antes mudava o trecho todo, às vezes a linha inteira).
- Títulos 3 a 6, texto de caixa e comentários de equação seguem a cor base (preto),
  não mais azul. Exemplo 3 sem os trechos azuis que sobraram.
- Botões Marcar e Desenhar: mostram a última ferramenta usada, na cor usada, com
  um emblema no canto (marcador na marcação, pena no desenho). Desenhar virou
  combo: o ▾ escolhe a ferramenta e já abre o desenho.
- Desenho: ao pairar, cada traço ganha a sua moldura (antes, um retângulo só
  envolvia todos); botão "Apagar desenhos".
- Cor base do texto: preto (branco no tema escuro), em vez de azul. Texto azul
  precisa de cor explícita (`cor-azul`).
- Pontos antes e depois de tabelas, vídeos e imagens (sozinhas no parágrafo), para
  camada, marcação e desenho, como na equação destacada; as âncoras ficam coladas ao
  objeto sem tirá-lo do lugar. Tabela e vídeo ficam numa linha própria
  (`div.linha-objeto`); a camada no ponto de antes é a da linha inteira. Texto ou
  Enter nesses pontos vão para um parágrafo novo; Backspace/Delete não juntam
  parágrafos à linha. Tabelas e vídeos antigos (e os que eram camada) são
  embrulhados ao entrar na edição. A imagem conta como um caractere só para as
  setas e o Backspace/Delete.
- Tabela: → na última célula e ← na primeira levam o cursor para o bloco
  vizinho (antes ele ficava solto na página, fora de qualquer parágrafo, e o
  texto digitado ali saía sem recuo e na cor da página); → e ← a partir do
  bloco vizinho entram na tabela.
- Tema escuro: as ferramentas, cores e espessuras escolhidas no desenho
  voltam a aparecer destacadas; a cor escolhida do cabeçalho da tabela e da
  legenda ganha um anel laranja.
- Menu de equações: "Equação em linha" e "Equação destacada".
- Cursor visível com o QuillBot ativo: a extensão deixava o cursor nativo
  transparente na página editável. Ao salvar, também saem os atributos
  `data-lpop-*` que ela deixa.
- Tabela: posição na página (esquerda, centro, direita) no menu da tabela
  (classes `tab-esq`/`tab-dir`); o botão marca a posição atual.
- Duas colunas também funcionam com o cursor numa tabela, ou com uma seleção
  que inclui tabelas (a tabela vai inteira).
- Colar uma imagem copiada do próprio documento mantém a largura dela.
- Enter no fim de uma camada em linha não cria mais uma linha com duas camadas:
  a linha nova entra junto com a camada do cursor.
- Ao salvar, sai o `<br>` que o navegador deixa no fim de blocos com texto;
  exemplo regravado pela versão atual.
- Tabela: setas e Delete/Backspace tratam a célula como bloco (antes podiam
  pular para o parágrafo seguinte); a âncora de uma tabela-camada não deixa
  mais texto solto dentro da tabela.
- Desenho: a barra fica opaca (só os botões apagados); enquanto a ferramenta
  está ativa, nada da página reage ao mouse; ícone novo (pena de caneta).
- Símbolos: uma seção por vez, escolhida num menu (a última volta na próxima vez).
- Rascunho: a chave não depende mais de ?editar/?aula na URL; ao recuperar,
  o cursor é recolocado no texto.
- Tabela: seleção em retângulo (arrastar de célula a célula), Selecionar
  linha/coluna no menu, cor do texto aplicada célula a célula (antes
  desmontava a tabela) e cor do cabeçalho (ao inserir e no menu).
- Só a tabela com legenda é numerada (antes toda tabela contava).
- Listas: o número/marcador segue a cor do começo do texto do item.
- Menu Numerados lembra a última opção (o botão principal a repete).
- Cor nos diálogos dos numerados (capítulo, seção, subseção, ambientes) e das
  legendas; cada tipo lembra a última cor escolhida. Legenda nova começa com a
  cor da barra.
- Texto digitado num bloco vazio entra com a cor da barra.
- Sublinhado de link na cor do próprio texto (antes, sempre laranja).
- Colar limpo: do Word, PDF ou web ficam só parágrafos, títulos, listas,
  tabelas, negrito, itálico, links e fórmulas do próprio Strata; Ctrl+Shift+V
  cola texto puro.
- Rascunho automático no navegador (a cada 20 s e ao fechar), com aviso para
  recuperar, baixar ou descartar ao abrir o mesmo arquivo; salvar apaga o rascunho.
- Alt+↑ / Alt+↓ movem o bloco do cursor (passa de página e sai de caixas).
- Notas de rodapé (menu de alinhamento, abaixo de Nota lateral).
- Numeração automática, como no LaTeX: menu Numerados (capítulo, seção,
  subseção, definição, teorema, exemplo, observação), equação destacada com
  "numerar" no diálogo da fórmula, legenda de figura e de tabela (botão
  Legenda ao selecionar). Cada item tem label sorteado e editável; mudou de
  lugar, o número muda.
- Referências: Ctrl+K → Ou ir para cria um link que mostra o número atual
  (Teorema 1, (3), Figura 2).
- Imagem, vídeo e símbolos num menu só.
- Vídeo e conteúdo embutido (YouTube, Vimeo, GeoGebra, código `<iframe>`),
  com largura ajustável pelas alças.
- Links internos: o diálogo de link lista títulos e itens numerados.
- Painel de símbolos (gregas, operadores, relações, setas, conjuntos, texto).
- Menu ☰ → Exportar PDF: páginas do PDF no tamanho das da tela (proporção A4),
  sempre no tema claro e com todas as camadas.
- O cursor fica no lugar quando um bloco muda de caixa (colunas, ambiente).
- Desenho: nova camada (botão Desenhar, ao lado de Marcar) com caneta livre,
  marca-texto, linha, seta, retângulo, elipse e borracha; 7 cores e 3
  espessuras. Fica em `span.marca[data-tipo="desenho"]` com `data-tracos`, na
  posição do bloco da âncora. Na apresentação, os traços aparecem sendo
  desenhados, um depois do outro.
- Tabelas: botão Tabela (diálogo com linhas, colunas e cabeçalho) e menu ao lado
  para inserir linha acima/abaixo, coluna à esquerda/direita, excluir linha ou
  coluna, mesclar e separar células, ligar/desligar o cabeçalho e excluir a
  tabela. Os botões de alinhamento alinham as células escolhidas. Enter na célula
  quebra a linha; Tab e Shift+Tab andam entre as células.
- Imagens: botão na barra (ao lado do link) com diálogo para colar, arrastar,
  escolher arquivo ou dar um link. Na edição, colar uma imagem (Ctrl+V) ou
  arrastar um arquivo direto no texto também insere no ponto do cursor. A imagem
  vai dentro do arquivo (`data:`); no tema escuro ganha fundo branco.
- Redimensionar imagem: clicar nela mostra alças nos cantos; a largura fica em %
  do bloco (numa coluna, % da coluna) e encaixa em 25, 33, 50, 67, 75 e 100%.
  Dois cliques na alça voltam ao natural; Delete apaga a imagem selecionada.
- Duas colunas (menu de alinhamento, abaixo de Justificado): `<div class="duas-colunas">`
  em volta dos blocos; clicar de novo dentro dele volta a uma coluna.
- Site do Strata (pasta `site/`), publicado com o exemplo no GitHub Pages.
- Painel de marcação: a dica fala em arrastar de termo a termo (o retângulo
  já não existia).
- Tema escuro: botão de sol e lua ao lado dos modos. Papel, texto, fórmulas,
  marcações e interface se adaptam; a escolha fica no navegador (`localStorage`,
  `strata-tema`) e não vai para o arquivo salvo nem para a impressão.
- Menu ☰ ao lado dos modos, com "Macros LaTeX…" e "Sobre o Strata.viz".
- Menu ☰ → Salvar para usar offline: arquivo único com o Strata e o MathJax
  (`tex-svg-full.js`) dentro. O menu aparece em todos os modos; Adicionar macros
  e Enter cria camada só na edição.
- Pacote `strata-offline.zip` no site (pasta com Strata, MathJax e o exemplo).
- Novo documento: o arquivo salvo aponta para o `strata.js` e o `strata.css` por
  endereço absoluto (antes, partindo do exemplo, ficava `../strata.js` e o
  arquivo salvo em outra pasta abria sem o editor).
- Modos numa coluna flutuante à direita (leitura, apresentação, edição); tema e
  menu ☰ fixos no canto superior direito (☰ no canto), em todos os modos; Novo
  documento à esquerda do tema, só na edição (surge sem mover os outros).
  A opção "Enter cria camada" tem caixa de marcar.
- Diálogo Adicionar macros LaTeX (menu ☰): começa vazio, com link para o
  `fol-MathJax.sty` do Preambulo (arquivo com todas as macros); acrescenta ao `<script type="text/x-tex-macros">` do documento
  (cria se não houver), confere os erros e redesenha as fórmulas.
- Opção "Enter cria camada" (menu ☰, guardada em `localStorage`,
  `strata-enter-camada`): na edição, cada Enter no texto começa uma camada nova.
- Tema: o ícone mostra o tema atual (sol no claro, lua no escuro). Sem escolha
  guardada, segue o sistema. Corrigido: com o sistema em modo escuro, o tema
  claro deixava o papel e o texto escuros (regras `prefers-color-scheme` e
  `data-theme` antigas do CSS, agora tratadas pelo `strata.js`).
- Site e README: o Strata como editor de textos técnicos apresentáveis (a sala
  de aula fica como analogia); animação das camadas e seção das macros LaTeX.

## 0.1.0 (2026-11-22)

- Primeira versão separada das aulas: o editor da aula 3.1 (EDOs de 2ª ordem,
  Exemplo 3) virou `strata.js` + `strata.css`.
- A interface (ícones dos modos, barra, painéis) é criada pelo `strata.js` e
  não é mais gravada no arquivo. Os arquivos antigos, com o editor embutido,
  continuam funcionando sozinhos. Para passar um deles ao Strata, troque o
  `<head>` e apague os `<script>` do editor; se sobrar a interface antiga
  (`#barra`, `#modos`...), o Strata a troca pela atual.
- O `strata.js` configura e carrega o MathJax 3.2.2; a página não precisa mais
  do `window.MathJax = {...}` nem do `<script>` do MathJax.
- Macros da página: `<script type="text/x-tex-macros">` (o antigo
  `<script type="text/plain" id="fol-mathjax">` continua valendo).
- `data-strata-temp` (não gravar) e `data-strata-limpar` (gravar vazio) para
  outros motores e para gráficos desenhados por script.
