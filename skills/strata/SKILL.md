---
name: strata
description: Cria e edita documentos do Strata.viz, HTML de texto técnico (texto corrido, fórmulas LaTeX) que se lê como texto e se apresenta em camadas. Use para escrever, converter (de PDF, LaTeX, slides, notas escritas à mão) ou revisar um documento Strata.
---

# Documentos do Strata.viz

O [Strata.viz](https://fabiolimath.github.io/Strata.viz/) é um editor visual de
HTML para textos técnicos que também são apresentados. O documento é um HTML só
com conteúdo; o `strata.js` põe a interface com três modos: **leitura** (texto
corrido em páginas A4), **apresentação** (as camadas aparecem uma a uma, como uma
conta escrita no quadro) e **edição** (editor visual no navegador).

A referência completa do HTML é o
[README do Strata.viz](https://github.com/fabiolimath/Strata.viz#readme). Leia a
seção "Convenções do HTML" dele antes de escrever o primeiro documento: esta skill
resume o que mais importa e os erros mais comuns.

## Regra principal: só o HTML que o editor cria

O documento vai continuar sendo editado por uma pessoa no editor visual. Tudo o
que você escrever precisa ser algo que o próprio editor produziria:

- Use só as classes e os atributos do README. Nada de `<style>`, `style="..."`
  (exceto `width: N%` em imagens, figuras, vídeos e blocos de código), classes
  inventadas ou scripts soltos.
- Se o conteúdo pede algo que o Strata não tem (um tipo de marcação, um ambiente,
  um layout), **não improvise em HTML/CSS**: use o recurso mais próximo e avise o
  usuário do que faltou, para ele decidir.
- `div.caixa` é legado; para caixas use `div.ambiente`.

## Esqueleto

```html
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Título</title>
<link rel="stylesheet" href="https://fabiolimath.github.io/Strata.viz/strata.css">
<script src="https://fabiolimath.github.io/Strata.viz/strata.js"></script>
<script type="text/x-tex-macros">
\newcommand{\R}{\mathbb{R}}
</script>
</head>
<body>
<main class="apostila">
<section class="pagina">
  <h1 class="fragment">Título</h1>
  <p class="fragment">Texto com fórmula \(y' = ay\).</p>
  <div class="eq fragment">\[ y = c\,e^{at} \]</div>
  <div class="rodape">1</div>
</section>
</main>
</body>
</html>
```

- Uma `<section class="pagina">` por página A4, com `<div class="rodape">n</div>`
  no fim. Quebre a página onde o original quebra (ou onde o texto não couber).
- Macros LaTeX próprias vão no bloco `text/x-tex-macros` (já existem `\red`,
  `\blue`, `\Imp`, `\ee`, `\mt`, `\sen`, `\tg`, `\mk`). Em cores no LaTeX, use
  `\textcolor{red}{...}`; `\color[HTML]{#...}` quebra.
- Dentro de fórmulas, `<` e `>` vão como `&lt;` e `&gt;`.

## Como trabalhar

0. Se o material já está em **Markdown**, o próprio editor o importa (menu ☰ →
   Novo documento ▸ Importar Markdown…, com uma camada por bloco). Para um
   ponto de partida, isso basta; depois, ajuste as camadas e o que o aviso da
   importação disser que ficou sem equivalente.
1. **Entenda o material** e escreva o texto para ser lido sem ninguém
   explicando: frases completas, exemplos resolvidos passo a passo.
2. **Planeje as camadas** (a ordem em que as coisas aparecem na apresentação)
   antes de escrever o HTML. Pense em quem explica no quadro: uma ideia por passo.
3. **Escreva o HTML** seguindo as convenções abaixo.
4. **Verifique** com o script (precisa do Playwright):
   `node scripts/verificar.js documento.html` lista as páginas, o número de
   camadas, o que está fora de camada e os problemas (fórmula com erro,
   marcação sem termo, referência quebrada, id repetido...). Sem acesso ao
   cdn.jsdelivr.net, passe `--mathjax pasta/es5` com o MathJax 3.2.2 local
   (`npm pack mathjax@3.2.2`).
5. **Normalize pelo editor**: `--salvar saida.html` abre o documento no modo
   edição e grava com Ctrl+S. A saída é o HTML como o editor o escreve; entregue
   essa versão (confira o diff se algo mudou além de espaços e atributos).
6. Para publicar, a versão do **Strata Player** (só leitura e apresentação) é a
   mesma página com `<html lang="pt-BR" data-strata="leitor">` (o menu ☰ →
   Exportar ▸ Para Strata Player… faz isso). Sem o atributo, abre no **Strata
   Studio**, com o editor.

## Camadas

- `class="fragment"` faz de um bloco (`p`, `div.eq`, `h1`...) ou de um trecho
  (`<span class="fragment">`) uma camada. Elas aparecem na ordem do texto.
- O que não está em nenhuma camada aparece desde o início. Em geral é melhor pôr
  tudo em camadas, inclusive o título, para a apresentação começar limpa.
- Elementos seguidos com o mesmo `data-junto="nome"` aparecem juntos. Cada um
  **também** precisa de `class="fragment"`: `data-junto` sozinho não cria camada.
- Para revelar uma conta pela metade, divida a fórmula em pedaços na linha
  (`\(\displaystyle ...\)`), o segundo dentro de `<span class="fragment">`:

```html
<div class="eq fragment">\(\displaystyle W = ad - bc\)<span class="fragment">\(\displaystyle {}= 2x\)</span></div>
```

- Linhas de igualdades alinhadas à esquerda: `div.eq.passo`, uma por linha (use
  `\phantom{...}` para alinhar o `=`).

## Marcações e desenhos (sobreposições)

Uma camada pode só **anotar o que já está escrito**: destacar, riscar, circular,
apontar. Anotações sobre ou em volta de termos são **marcações**, nunca desenhos
soltos (o desenho não acompanha o termo se o texto mudar).

1. Rotule o termo: na fórmula `\mk{nome}{termo}`; no texto
   `<span data-mk="nome">trecho</span>`. Cada nome é único no documento.
2. Ponha a marcação no **início** do elemento da camada em que ela aparece:

```html
<p class="fragment"><span class="marca" data-marca="m1" data-tipo="destaque" data-cor="amarelo"></span>Note que ...</p>
```

- Tipos: `destaque` (também para **sublinhado** do original), `risca`,
  `circula`, `caixa`, `seta`, `liga` (dois nomes: `data-marca="a b"`), `check`,
  `texto` (`data-texto`, fórmulas entre `$...$`), `tachado` (risco horizontal,
  como texto riscado), `cancela-cima` /
  `cancela-baixo` (risco com seta, como `\cancelto`, `data-texto` na ponta).
- Uma camada só de sobreposições é um `<span class="fragment">` vazio (com as
  marcações dentro) no ponto do texto em que ela deve entrar.
- **Desenho** (`span.marca[data-tipo=desenho]`) só para o que não está preso a
  um termo: esquemas, setas livres, texto solto na página (ferramenta `texto`).
  Coordenadas em px de uma página de 860 px, y a partir do alto do bloco da camada.

## Estrutura e numeração

- Seções: `h1.capitulo`, `h2.secao`, `h3.subsecao` (numeradas); `h1`/`h2` simples
  não numeram. `p.subtitulo` para subtítulo.
- Ambientes (caixas numeradas) ficam numa linha própria:

```html
<div class="linha-objeto fragment"><div class="ambiente" data-tipo="exemplo" id="ex:k3x9p"><p class="sem-recuo"><span class="rotulo amb-titulo">Exemplo 1:</span>&nbsp;Enunciado.</p></div></div>
```

  `data-tipo`: `definicao`, `teorema`, `exemplo`, `observacao`; `data-nome` dá o
  nome entre parênteses. O número é recalculado pelo editor.
- Labels (`id`) curtos e aleatórios com prefixo: `eq:`, `fig:`, `tab:`, `teo:`,
  `ex:`, `def:`, `obs:`. Referências: `<a class="ref" href="#eq:..."></a>`.
- Equação numerada: `<span class="eq-num" id="eq:...">\[ ... \]</span>` dentro do
  `div.eq`.
- Fim de demonstração/resolução: `<span class="fragment fim-exemplo">◼</span>`
  no fim do último parágrafo.
- Código no meio da linha (nomes de funções, comandos): `<code>...</code>`.
- Cores do texto: `span.rotulo` (laranja), `cor-azul`, `cor-vermelho`,
  `cor-verde`, `cor-roxo`. Uma fórmula só muda de cor dentro de
  `<span class="eq-cor cor-azul">\(...\)</span>` (o `span.cor-*` em volta não
  basta).
- Notas laterais `<aside class="nota">`, notas de rodapé, duas colunas, tabelas,
  imagens (`data:` ou link), vídeos e blocos de código (`div.codigo > template`,
  gráficos feitos por JavaScript, com `<g class="fragment">` virando camadas):
  veja o README.

## Antes de entregar

- O script de verificação não aponta problemas, e o número de camadas faz
  sentido para a apresentação.
- Nada escrito à mão que o editor não criaria; lacunas avisadas ao usuário.
- Se o documento tem uma versão publicada, entregue a mudança como uma versão
  de teste que o usuário possa abrir e experimentar no modo edição
  (`?editar` no endereço) antes de substituir a publicada.
