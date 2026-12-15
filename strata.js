/*!
 * Strata.viz — editor visual de aulas em camadas
 * https://github.com/fabiolimath/Strata.viz · Licença MIT · (c) 2026 Fabio Lima
 *
 * Um único documento HTML que se lê como texto corrido (modo leitura), se
 * apresenta passo a passo como num quadro (modo apresentação) e se edita no
 * próprio navegador (modo edição). Veja o README para as convenções do HTML.
 *
 * USO, no <head> da aula (antes de qualquer outro script que mexa no MathJax):
 *
 *   <link rel="stylesheet" href=".../strata.css">
 *   <script src=".../strata.js"></script>
 *
 * O strata.js:
 *   1. configura o MathJax (delimitadores \( \) e \[ \], macros padrão e
 *      \mk{nome}{termo} das marcações), juntando com um window.MathJax que a
 *      página já tenha definido antes;
 *   2. define, antes da primeira fórmula, as macros LaTeX escritas na própria
 *      página em <script type="text/x-tex-macros"> ... </script> (ou no antigo
 *      <script type="text/plain" id="fol-mathjax">);
 *   3. quando a página termina de carregar, põe a interface (ícones dos modos,
 *      barra de edição, painéis), carrega o MathJax (se a página não o
 *      carregou) e liga o editor.
 *
 * Ao salvar, sai só o conteúdo: tudo o que tiver o atributo data-strata-temp
 * (a interface, o MathJax, figuras geradas por outros motores) é retirado, e
 * os elementos com data-strata-limpar são esvaziados (gráficos desenhados por
 * script).
 *
 * Compatibilidade: funções novas devem manter funcionando os arquivos já
 * salvos. O que muda no HTML salvo é anotado no CHANGELOG.md.
 */
(function () {
  if (window.Strata) return;   // carregado duas vezes
  const Strata = window.Strata = { versao: '0.1.0' };
  const script = document.currentScript;
  Strata.base = (script && script.src || '').replace(/[^\/?#]*([?#].*)?$/, '');
  Strata.mathjax = 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js';
  // tutorial guiado (?tutorial, o botão "Iniciar Tutorial" do site): o strata-tutorial.js, ao lado do
  // strata.js, só é carregado quando pedido. O pedido é lido aqui porque a troca de modo, logo ao abrir,
  // reescreve o endereço (e um recarregar não repete o tutorial).
  Strata.tutorialPedido = new URLSearchParams(location.search).has('tutorial');

  // ---------- tema (claro/escuro): preferência de quem lê, guardada no navegador ----------
  Strata.temaEscuro = () => document.documentElement.classList.contains('strata-escuro');
  // sem escolha guardada, segue o sistema (ou data-theme="light|dark" no <html>, dos arquivos antigos)
  (() => {
    let t = null; try { t = localStorage.getItem('strata-tema'); } catch (e) {}
    const h = document.documentElement, dt = h.getAttribute('data-theme');
    const escuro = t ? t === 'escuro' : dt ? dt === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    h.classList.toggle('strata-escuro', escuro);
  })();

  // ---------- folha de estilos (se a página não a pôs) ----------
  if (Strata.base && !document.querySelector('link[rel="stylesheet"][href*="strata.css"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = Strata.base + 'strata.css'; l.setAttribute('data-strata-temp', '');
    document.head.appendChild(l);
  }

  // ---------- 1. configuração do MathJax ----------
  const MACROS = {
    red:  ['\\textcolor{red}{#1}', 1],
    blue: ['\\textcolor{blue}{#1}', 1],
    Imp:  '\\quad\\Rightarrow\\quad',
    ee:   '\\operatorname{e}',
    mk:   ['\\class{mk-#1}{#2}', 2],      // rótulo das marcações (não muda a aparência)
    mt:   ['\\text{#1}', 1],
    sen:  '\\operatorname{sen}',
    tg:   '\\operatorname{tg}'
  };
  // 2. macros escritas na página, definidas antes da primeira fórmula
  function macrosDaPagina() {
    const blocos = document.querySelectorAll('script[type="text/x-tex-macros"], script#fol-mathjax');
    let p = Promise.resolve();
    blocos.forEach(b => {
      p = p.then(() => MathJax.tex2svgPromise(b.textContent, { display: false })).then(n => {
        const e = n && n.querySelector('[data-mjx-error]');
        if (e) console.warn('[strata] erro nas macros da página:', e.getAttribute('data-mjx-error'));
      }).catch(e => console.warn('[strata] macros da página não carregadas:', e));
    });
    return p;
  }
  const cfg = window.MathJax;
  if (!(cfg && cfg.version)) {             // ainda não carregado: só configuração
    const c = window.MathJax = cfg && typeof cfg === 'object' ? cfg : {};
    c.tex = c.tex || {};
    c.tex.inlineMath = c.tex.inlineMath || [['\\(', '\\)']];
    c.tex.displayMath = c.tex.displayMath || [['\\[', '\\]']];
    c.tex.macros = Object.assign({}, MACROS, c.tex.macros || {});
    // fontCache global: cada letra das fórmulas é desenhada uma vez (num <svg> escondido) e as fórmulas a
    // reutilizam com <use>; com 'local', cada fórmula levava a própria cópia de cada letra (HTML 2 a 3 vezes maior,
    // e mais trabalho para copiar páginas, desfazer e redesenhar)
    c.svg = Object.assign({ fontCache: 'global' }, c.svg || {});
    c.startup = c.startup || {};
    c.startup.typeset = false;             // o Strata guarda o LaTeX e depois tipografa
    const pageReadyPagina = c.startup.pageReady;
    c.startup.pageReady = () => macrosDaPagina().then(() => pageReadyPagina ? pageReadyPagina() : MathJax.startup.defaultPageReady());
  }

  // ---------- 3. interface ----------
  const UI_ANTES = String.raw`
<button id="b-sumario" type="button" title="Painel de navegação: sumário, comentários e páginas" aria-label="Painel de navegação"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M9.5 4v16"></path><path d="M5.3 8.2h2M5.3 11.2h2M5.3 14.2h2"></path></svg></button>
<a id="b-strata" href="https://fabiolimath.github.io/Strata.viz/" target="_blank" rel="noopener" title="Feito com o Strata.viz (abre o site numa nova aba)"><svg class="ic-strata" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"></path><path d="M3 13l9 5 9-5"></path><path d="M3 17.5l9 5 9-5" opacity=".5"></path></svg>Strata.viz</a>
<nav id="sumario" aria-label="Painel de navegação">
  <div id="pn-abas" role="tablist"><button type="button" role="tab" data-aba="sumario" aria-selected="true">Sumário</button><button type="button" role="tab" data-aba="comentarios" aria-selected="false">Comentários<span id="pn-n-coment"></span></button><button type="button" role="tab" data-aba="paginas" aria-selected="false">Páginas</button></div>
  <div class="pn-aba" data-aba="sumario"><ol id="sum-lista"></ol></div>
  <div class="pn-aba" data-aba="comentarios" hidden><div class="pn-acoes"><button type="button" id="pn-importar" title="Abre arquivos de comentários enviados por outras pessoas e mostra os comentários aqui">Importar…</button><select id="pn-filtro" title="Quais comentários mostrar" aria-label="Mostrar"><option value="">Todos</option><option value="meu">Meus</option><option value="doc">Do documento</option><option value="imp">Importados</option></select></div><div id="pn-coment"></div></div>
  <div class="pn-aba" data-aba="paginas" hidden><label class="pn-mini-op"><input type="checkbox" id="pn-miniaturas"> Miniaturas</label><ol id="pn-paginas"></ol></div>
</nav>
<div id="modos">
  <button type="button" id="b-enviar-com" title="Há comentários seus ainda não enviados: clique para enviar ao professor ou autor" aria-label="Enviar comentários"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14"></path><path d="M21 3l-7 18-4-7-7-4z"></path></svg><span class="be-n"></span></button>
  <button type="button" id="b-salvar" title="Salvar (Ctrl+S): há alterações não salvas" aria-label="Salvar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"></path><path d="M8 3v5h7V3"></path><rect x="7" y="13" width="10" height="6" rx="1"></rect></svg></button>
  <button type="button" id="b-tema" title="Tema claro (clique para o escuro; só nesta tela, o arquivo não muda)" aria-label="Tema claro ou escuro"><svg class="lua" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"></path></svg><svg class="sol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"></path></svg></button>
  <span class="menu-strata"><button type="button" id="b-menu" title="Menu" aria-label="Menu" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"></path></svg></button>
    <span id="menu-strata" role="menu" hidden><span class="mi-sub so-autor" id="ms-novo"><button type="button" role="menuitem" aria-haspopup="true" aria-expanded="false" class="mi-sub-b"><span class="mi-check mi-seta" aria-hidden="true">◂</span>Novo documento</button><span class="mi-sub-menu" role="menu"><button type="button" role="menuitem" id="mi-novo" title="Abre, numa nova aba, uma página em branco com o mesmo editor"><span class="mi-check" aria-hidden="true"></span>Documento em branco</button><button type="button" role="menuitem" id="mi-importar-md" title="Abre um arquivo .md (Markdown) e cria, numa nova aba, um documento com uma camada por parágrafo"><span class="mi-check" aria-hidden="true"></span>Importar Markdown…</button><input type="file" id="mi-importar-md-arquivo" accept=".md,.markdown,.mdown,.txt,text/markdown,text/plain" hidden><a role="menuitem" href="https://fabiolimath.github.io/Strata.viz/#agentes" target="_blank" rel="noopener" title="Como pedir a um agente de IA (Claude, ChatGPT...) que escreva ou converta documentos do Strata"><span class="mi-check" aria-hidden="true"></span>Skill para agentes de IA</a></span></span><span class="mi-sub" id="ms-exportar"><button type="button" role="menuitem" aria-haspopup="true" aria-expanded="false" class="mi-sub-b"><span class="mi-check mi-seta" aria-hidden="true">◂</span>Exportar</button><span class="mi-sub-menu" role="menu"><button type="button" role="menuitem" id="mi-leitores" class="so-autor" title="Grava uma cópia para publicar no Strata Player: só com os modos leitura e apresentação, sem o lápis de edição; os comentários dos leitores vão no Enviar"><span class="mi-check" aria-hidden="true"></span>Para Strata Player…</button><button type="button" role="menuitem" id="mi-offline" title="Baixa este documento num arquivo só, com o Strata e o MathJax dentro, que abre sem internet"><span class="mi-check" aria-hidden="true"></span><span class="mi-txt">Para usar offline</span></button><button type="button" role="menuitem" id="mi-offline-leitor" class="so-autor" title="Baixa a versão do Strata Player num arquivo só, com o Strata e o MathJax dentro, que abre sem internet"><span class="mi-check" aria-hidden="true"></span>Para usar offline (Player)</button><button type="button" role="menuitem" id="mi-pdf" title="Abre a impressão com as páginas no tamanho certo; escolha &quot;Salvar como PDF&quot;"><span class="mi-check" aria-hidden="true"></span>PDF…</button><span class="mi-sep" role="separator"></span><button type="button" role="menuitemcheckbox" id="mi-pdf-quebra" aria-checked="false" title="No PDF, o texto que passa do fim de uma página continua na página seguinte, com as margens. Desligada, cada página vira uma página do PDF, tão alta quanto precisar (preferência desta tela; o arquivo não muda)"><span class="mi-check" aria-hidden="true"></span>Quebra de página automática no PDF</button></span></span><button type="button" role="menuitem" id="mi-salvar-como" class="so-autor" title="Grava este documento num arquivo novo, escolhendo o nome e a pasta (mesmo sem alterações)"><span class="mi-check" aria-hidden="true"></span>Salvar como…</button><button type="button" role="menuitem" id="mi-macros" class="so-edicao"><span class="mi-check" aria-hidden="true"></span>Adicionar macros LaTeX…</button><button type="button" role="menuitemcheckbox" id="mi-enter-camada" class="so-edicao" aria-checked="false" title="Na edição, cada Enter no texto começa uma camada nova (preferência desta tela; o arquivo não muda)"><span class="mi-check" aria-hidden="true"></span>Enter cria camada</button><button type="button" role="menuitem" id="mi-fundo" class="so-autor" title="Imagem fixa atrás do papel, que fica parada enquanto o texto rola; não entra no PDF"><span class="mi-check" aria-hidden="true"></span>Plano de fundo…</button><button type="button" role="menuitem" id="mi-fundo-remover" class="so-autor" hidden title="Tira a imagem de plano de fundo deste documento"><span class="mi-check" aria-hidden="true"></span>Remover plano de fundo</button><input type="file" id="mi-fundo-arquivo" accept="image/*" hidden><button type="button" role="menuitemcheckbox" id="mi-destacar" class="fora-edicao" aria-checked="true" title="No modo leitura, clicar no texto escolhe a camada dele; com esta opção ligada, a camada pisca (preferência desta tela; o arquivo não muda)"><span class="mi-check" aria-hidden="true"></span>Destacar a camada ao clicar</button><button type="button" role="menuitem" id="mi-enviar" title="Baixa um arquivo com os seus comentários das camadas, para mandar ao professor ou autor"><span class="mi-check" aria-hidden="true"></span>Enviar comentários…</button><button type="button" role="menuitem" id="mi-importar" title="Abre arquivos de comentários enviados por outras pessoas (podem ser vários de uma vez)"><span class="mi-check" aria-hidden="true"></span>Importar comentários…</button><button type="button" role="menuitem" id="mi-editor" class="so-leitor" title="Abre este documento numa aba nova, no Strata Studio (com o editor). Esta aba continua como está."><span class="mi-check" aria-hidden="true"></span>Abrir no Strata Studio</button><a role="menuitem" href="https://fabiolimath.github.io/Strata.viz/" target="_blank" rel="noopener"><span class="mi-check" aria-hidden="true"></span>Sobre o Strata.viz</a></span></span>
  <span id="modos-v">
  <button type="button" id="m-leitura" data-modo="leitura" title="Modo leitura" aria-label="Modo leitura"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5C5.5 4.3 8.5 4.3 12 6c3.5-1.7 6.5-1.7 9-.5V19c-2.5-1.2-5.5-1.2-9 .5-3.5-1.7-6.5-1.7-9-.5z"></path><path d="M12 6v13.5"></path></svg></button>
  <button type="button" id="m-aula" data-modo="aula" title="Modo apresentação (camadas). Clique de novo para voltar ao modo anterior" aria-label="Modo apresentação"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"></rect><path d="M12 16v3M8 21l4-2 4 2"></path><path d="M10 7.8v4.4l3.8-2.2z"></path></svg></button>
  <button type="button" id="m-edicao" data-modo="edicao" title="Modo edição. Clique de novo para voltar ao modo anterior (Ctrl+\)" aria-label="Modo edição"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16z"></path><path d="M13.5 6.5l4 4"></path></svg></button>
  </span>
</div>
<div id="barra">
  <span class="combo" id="c-estilo"><button type="button" id="b-estilo" class="b-icone" title="Estilo do parágrafo: Parágrafo" aria-label="Estilo do parágrafo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4v16M17 4v16M19.5 4H10.5a4.5 4.5 0 0 0 0 9H13"/></svg></button><button type="button" class="combo-seta" title="Estilo do parágrafo: escolher" aria-label="Estilo do parágrafo: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" data-estilo="p" style="font: 15px system-ui, sans-serif"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4v16M17 4v16M19.5 4H10.5a4.5 4.5 0 0 0 0 9H13"/></svg></span>Parágrafo</button><button type="button" data-estilo="h1" style="font: bold 25px system-ui, sans-serif"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="2" y="17" font-size="15" font-weight="700" font-family="system-ui, sans-serif">H</text><text x="14.5" y="19.5" font-size="10" font-weight="700" font-family="system-ui, sans-serif">1</text></svg></span>Título 1</button><button type="button" data-estilo="subtitulo" style="font: 17px system-ui, sans-serif"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16" stroke-width="3"/><path d="M7 15h10M9 19h6"/></svg></span>Subtítulo</button><button type="button" data-estilo="h2" style="font: bold 23px system-ui, sans-serif"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="2" y="17" font-size="15" font-weight="700" font-family="system-ui, sans-serif">H</text><text x="14.5" y="19.5" font-size="10" font-weight="700" font-family="system-ui, sans-serif">2</text></svg></span>Título 2</button><button type="button" data-estilo="h3" style="font: bold 21px system-ui, sans-serif"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="2" y="17" font-size="15" font-weight="700" font-family="system-ui, sans-serif">H</text><text x="14.5" y="19.5" font-size="10" font-weight="700" font-family="system-ui, sans-serif">3</text></svg></span>Título 3</button><button type="button" data-estilo="h4" style="font: bold 18px system-ui, sans-serif"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="2" y="17" font-size="15" font-weight="700" font-family="system-ui, sans-serif">H</text><text x="14.5" y="19.5" font-size="10" font-weight="700" font-family="system-ui, sans-serif">4</text></svg></span>Título 4</button><button type="button" data-estilo="eq" style="font: 15px system-ui, sans-serif" title="Linha de equação: fórmulas sem recuo; alinhada à esquerda vira linha de igualdades (Enter no fim cria a próxima linha)"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="5" y="18.5" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="17">x</text><text x="14" y="10.5" font-family="Times New Roman, serif" font-weight="bold" font-size="10">2</text></svg></span>Equação</button><button type="button" data-estilo="pre" style="font: 14px ui-monospace, Consolas, monospace"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14"/></svg></span>Pré-formatado</button><button type="button" data-estilo="blockquote" style="font: 15px system-ui, sans-serif; color: #666"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 7c-3.2.6-5 2.8-5 6v4h5v-5H7.2c.2-1.6 1.2-2.7 2.8-3.1zM19 7c-3.2.6-5 2.8-5 6v4h5v-5h-2.8c.2-1.6 1.2-2.7 2.8-3.1z" fill="currentColor" stroke="none"/></svg></span>Bloco de citação</button></span></span>
  <span class="combo grupo" id="c-num"><button type="button" id="b-num" class="b-icone" title="Insere elementos numerados automaticamente: Capítulos, seções e caixas (Definição, Exemplo, etc...)." data-titulo="Insere elementos numerados automaticamente: Capítulos, seções e caixas (Definição, Exemplo, etc...)." aria-label="Numerados"></button><button type="button" class="combo-seta" title="Numerados: escolher" aria-label="Numerados: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="bn-capitulo" data-numerado="capitulo" title="Capítulo numerado (1, 2, ...): o parágrafo do cursor vira o título"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="13" font-weight="700" font-family="system-ui, sans-serif" fill="currentColor" stroke="none">C1</text></svg></span>Capítulo</button><button type="button" id="bn-secao" data-numerado="secao" title="Seção numerada (1, 2, ... ou 2.1 com capítulos): o parágrafo do cursor vira o título"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="13" font-weight="700" font-family="system-ui, sans-serif" fill="currentColor" stroke="none">1.1</text></svg></span>Seção</button><button type="button" id="bn-subsecao" data-numerado="subsecao" title="Subseção numerada (1.1, 1.2, ...): o parágrafo do cursor vira o título"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="9.5" font-weight="700" font-family="system-ui, sans-serif" fill="currentColor" stroke="none">1.1.1</text></svg></span>Subseção</button><button type="button" id="bn-definicao" data-numerado="definicao" title="Definição numerada, em caixa, em volta dos parágrafos selecionados; nome opcional"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5" style="stroke: var(--ci-cor, #1b8a3a)"/><path d="M6 8.5h5" style="stroke: var(--ci-cor, #1b8a3a)" stroke-width="2.4"/><path d="M6 12.5h12M6 16h9"/></svg></span>Definição</button><button type="button" id="bn-teorema" data-numerado="teorema" title="Teorema numerada, em caixa, em volta dos parágrafos selecionados; nome opcional"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5" style="stroke: var(--ci-cor, #3333cc)"/><path d="M6 8.5h5" style="stroke: var(--ci-cor, #3333cc)" stroke-width="2.4"/><path d="M6 12.5h12M6 16h9"/></svg></span>Teorema</button><button type="button" id="bn-exemplo" data-numerado="exemplo" title="Exemplo numerada, em caixa, em volta dos parágrafos selecionados; nome opcional"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5" style="stroke: var(--ci-cor, #ff8000)"/><path d="M6 8.5h5" style="stroke: var(--ci-cor, #ff8000)" stroke-width="2.4"/><path d="M6 12.5h12M6 16h9"/></svg></span>Exemplo</button><button type="button" id="bn-observacao" data-numerado="observacao" title="Observação numerada, em caixa, em volta dos parágrafos selecionados; nome opcional"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5" style="stroke: var(--ci-cor, #777)"/><path d="M6 8.5h5" style="stroke: var(--ci-cor, #777)" stroke-width="2.4"/><path d="M6 12.5h12M6 16h9"/></svg></span>Observação</button></span></span>
  <span class="combo grupo" id="c-fmt"><button type="button" id="b-fmt" class="b-icone" title="Formatação do texto" aria-label="Formatação do texto"></button><button type="button" class="combo-seta" title="Formatação do texto: escolher" aria-label="Formatação do texto: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="b-negrito" title="Negrito (Ctrl+B)" aria-label="Negrito"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17.5" text-anchor="middle" font-size="17" font-family="Times New Roman, serif" font-weight="bold">B</text></svg></span>Negrito (Ctrl+B)</button><button type="button" id="b-italico" title="Itálico (Ctrl+I)" aria-label="Itálico"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17.5" text-anchor="middle" font-size="17" font-family="Times New Roman, serif" font-style="italic">I</text></svg></span>Itálico (Ctrl+I)</button><button type="button" id="b-cod-linha" title="Código no meio da linha (como as crases do Markdown), em fonte de máquina de escrever; clique de novo para tirar" aria-label="Código"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7.5L3.5 12 8 16.5M16 7.5l4.5 4.5-4.5 4.5M13.5 5.5l-3 13"/></svg></span>Código</button><button type="button" id="b-limpar" title="Remover formatação (negrito, itálico, cor do texto)" aria-label="Remover formatação"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h11M11.5 5L9 18"/><path d="M14.5 14.5l5 5M19.5 14.5l-5 5"/></svg></span>Remover formatação</button></span></span>
  <span class="combo" id="c-cor"><button type="button" id="b-cor" class="b-icone" title="Cor do texto: preto (clique de novo na mesma cor para remover)" aria-label="Cor do texto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 16L12 4l5 12M8.8 12h6.4"></path><rect class="barra-cor" x="4" y="18.5" width="16" height="3.5" rx="1" stroke="none"></rect></svg></button><button type="button" class="combo-seta" title="Escolher a cor" aria-label="Escolher a cor">▾</button>
    <span class="combo-menu" hidden=""><button type="button" class="b-cor" data-cor="cor-preto" style="--c: #111111" title="Preto">Preto</button><button type="button" class="b-cor" data-cor="cor-azul" style="--c: #3333cc" title="Azul">Azul</button><button type="button" class="b-cor" data-cor="rotulo" style="--c: #ff8000" title="Laranja">Laranja</button><button type="button" class="b-cor" data-cor="cor-vermelho" style="--c: #d01c1c" title="Vermelho">Vermelho</button><button type="button" class="b-cor" data-cor="cor-verde" style="--c: #1b8a3a" title="Verde">Verde</button><button type="button" class="b-cor" data-cor="cor-roxo" style="--c: #8e24aa" title="Roxo">Roxo</button></span></span>
  <span class="sep"></span>
  <span class="combo grupo" id="c-alinha"><button type="button" id="b-alinha" class="b-icone" title="Alinhamento" aria-label="Alinhamento"></button><button type="button" class="combo-seta" title="Alinhamento: escolher" aria-label="Alinhamento: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="b-al-esq" data-alinha="alinha-esq" title="Alinhar à esquerda" aria-label="Alinhar à esquerda"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg></span>À esquerda</button><button type="button" id="b-al-centro" data-alinha="alinha-centro" title="Centralizar" aria-label="Centralizar"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg></span>Centralizado</button><button type="button" id="b-al-dir" data-alinha="alinha-dir" title="Alinhar à direita" aria-label="Alinhar à direita"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg></span>À direita</button><button type="button" id="b-al-just" data-alinha="alinha-just" title="Justificado (com hifenização automática)" aria-label="Justificado"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 10h16M4 14h16M4 18h10"/></svg></span>Justificado</button><button type="button" id="b-colunas" title="Duas colunas: os blocos selecionados (ou o atual) ficam em duas colunas. Clique de novo para voltar a uma." aria-label="Duas colunas"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h7.5M3 10h7.5M3 14h7.5M3 18h5M13.5 6H21M13.5 10H21M13.5 14H21M13.5 18h5"/></svg></span>Duas colunas</button><button type="button" id="b-nota" title="Nota lateral vermelha (*:) ao lado do parágrafo atual" aria-label="Nota lateral"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3.5" width="12" height="17" rx="1"></rect><path d="M5.5 8h6M5.5 11.5h6M5.5 15h4"></path><path d="M19.5 6.5v6M16.9 8l5.2 3M22.1 8l-5.2 3" stroke="#d01c1c"></path></svg></span>Nota lateral</button><button type="button" id="b-nota-rodape" title="Nota de rodapé: número no ponto do cursor e o texto no pé da página" aria-label="Nota de rodapé"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="2.5" width="15" height="19" rx="1"/><path d="M7.5 6.5h9M7.5 10h9"/><path d="M7.5 17.5h7" stroke-width="1.3"/><path d="M7.5 15h9" stroke-dasharray="2 1.5" stroke-width="1"/><text x="15.5" y="9" font-size="6" fill="#d01c1c" stroke="none">1</text></svg></span>Nota de rodapé</button><button type="button" id="b-qed" title="Quod erat demonstrandum (Q.E.D.): ◼ laranja à direita, no fim do bloco atual, numa camada própria. Clique de novo no mesmo bloco para tirar." aria-label="Quod erat demonstrandum (Q.E.D.)"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11M3 12h11M3 17h8"/><rect x="15" y="13" width="6" height="6" fill="#ff8000" stroke="none"/></svg></span>Quod erat demonstrandum (Q.E.D.)</button></span></span>
  <span class="combo grupo" id="c-lista"><button type="button" id="b-listas" class="b-icone" title="Listas" aria-label="Listas"></button><button type="button" class="combo-seta" title="Listas: escolher" aria-label="Listas: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="b-lista" title="Lista com marcadores" aria-label="Lista com marcadores"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="5" cy="18" r="1.3" fill="currentColor" stroke="none"/><path d="M9 6h11M9 12h11M9 18h11"/></svg></span>Com marcadores</button><button type="button" id="b-lista-num" title="Lista numerada" aria-label="Lista numerada"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="2" y="8.5" font-size="7.5">1</text><text x="2" y="14.5" font-size="7.5">2</text><text x="2" y="20.5" font-size="7.5">3</text><path d="M9 6h11M9 12h11M9 18h11"/></svg></span>Numerada</button><button type="button" id="b-lista-rom" title="Lista com romanos: i), ii), iii)" aria-label="Lista com romanos"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="1" y="8.5" font-size="6.5" font-family="Times New Roman, serif" font-style="italic">i)</text><text x="1" y="14.5" font-size="6.5" font-family="Times New Roman, serif" font-style="italic">ii)</text><text x="1" y="20.5" font-size="6.5" font-family="Times New Roman, serif" font-style="italic">iii)</text><path d="M10 6h10M10 12h10M10 18h10"/></svg></span>Romanos: i), ii), iii)</button><button type="button" id="b-lista-alfa" title="Lista com letras: a), b), c)" aria-label="Lista com letras"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="1" y="8.5" font-size="6.5" font-family="Times New Roman, serif" font-style="italic">a)</text><text x="1" y="14.5" font-size="6.5" font-family="Times New Roman, serif" font-style="italic">b)</text><text x="1" y="20.5" font-size="6.5" font-family="Times New Roman, serif" font-style="italic">c)</text><path d="M10 6h10M10 12h10M10 18h10"/></svg></span>Letras: a), b), c)</button></span></span>
  <span class="sep"></span>
  <button type="button" id="b-menos-recuo" class="b-icone" title="Diminuir recuo (no parágrafo sem recuo, tira o recuo da primeira linha)" aria-label="Diminuir recuo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6h9M11 10h9M11 14h9M4 18h16"/><path d="M7.5 8.5L4.5 11.5l3 3"/></svg></button>
  <button type="button" id="b-mais-recuo" class="b-icone" title="Aumentar recuo (no parágrafo sem recuo da primeira linha, devolve esse recuo primeiro)" aria-label="Aumentar recuo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6h9M11 10h9M11 14h9M4 18h16"/><path d="M4.5 8.5l3 3-3 3"/></svg></button>
  <span class="combo grupo" id="c-pagina"><button type="button" id="b-paginas" class="b-icone" title="Página" aria-label="Página"></button><button type="button" class="combo-seta" title="Página: escolher" aria-label="Página: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="b-pagina" title="Nova página, depois da página atual" aria-label="Nova página depois"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"></path><path d="M14 3v4h4"></path><path d="M12 11v6M9 14h6"></path></svg></span>Nova página depois</button><button type="button" id="b-pagina-antes" title="Nova página, antes da página atual" aria-label="Nova página antes"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7h7l4 4v11H9z"></path><path d="M16 7v4h4"></path><path d="M4 2h7v3"></path><path d="M4 2v9h3" stroke-dasharray="2 1.5"></path><path d="M14.5 13v6M11.5 16h6"></path></svg></span>Nova página antes</button><button type="button" id="b-pagina-dup" title="Duplicar a página atual (a cópia vem logo depois dela)" aria-label="Duplicar página"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7h8l4 4v11H8z"></path><path d="M16 7v4h4"></path><path d="M4 18V2h8l2 2"></path><path d="M11 14h6M11 17.5h6"></path></svg></span>Duplicar página</button><button type="button" id="b-pagina-quebra" title="Quebra de página: o que vem depois do parágrafo do cursor vai para uma página nova (Delete no fim da página, ou Backspace no começo da seguinte, junta as duas)" aria-label="Quebra de página"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v6h12V3M6 21v-6h12v6"/><path d="M3 12h3M9 12h2M13 12h2M18 12h3"/></svg></span>Quebra de página</button></span></span>
  <button type="button" id="b-busca" class="b-icone" title="Localizar e substituir (Ctrl+H), também no LaTeX das fórmulas" aria-label="Localizar e substituir"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20"/></svg></button>
  <span class="sep"></span>
  <button type="button" id="b-link" class="b-icone" title="Inserir ou editar link (Ctrl+K)" aria-label="Link"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg></button>
  <span class="combo grupo" id="c-midia"><button type="button" id="b-midia" class="b-icone" title="Imagem, vídeo, código e símbolos" aria-label="Imagem, vídeo, código e símbolos"></button><button type="button" class="combo-seta" title="Imagem, vídeo, código e símbolos: escolher" aria-label="Imagem, vídeo, código e símbolos: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="b-imagem" title="Inserir imagem: colar, arrastar, arquivo ou link"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg></span>Imagem</button><button type="button" id="b-video" title="Inserir vídeo ou conteúdo embutido (YouTube, Vimeo, GeoGebra, código de incorporação)"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M10 9.2v5.6l4.8-2.8z"/></svg></span>Vídeo</button><button type="button" id="b-codigo" title="Inserir bloco de código: HTML, SVG e JavaScript que desenham na página (gráficos, figuras interativas)"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14"/></svg></span>Código</button><button type="button" id="b-simbolos" title="Símbolos e caracteres especiais"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="18" text-anchor="middle" font-size="16" font-family="Times New Roman, serif" fill="currentColor" stroke="none">Ω</text></svg></span>Símbolos</button></span></span>
  <button type="button" id="b-tabela" class="b-icone" title="Inserir tabela" aria-label="Inserir tabela"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9.5h18M3 15h18M9 4v16M15 4v16"/></svg></button>
  <span id="c-desenho"><button type="button" id="b-desenho" class="b-icone com-emblema" title="Desenho: cada traço entra na camada em que está o cursor e aparece com ela" aria-label="Desenhar"></button></span>
  <span id="c-marcar"><button type="button" id="b-marcar" class="b-icone com-emblema" title="Marcações: destaca trechos de texto e equações. Entra na camada em que está o cursor, após o conteúdo" aria-label="Marcar"></button></span>
  <span class="combo grupo" id="c-eq"><button type="button" id="b-eqs" class="b-icone" title="Equações" aria-label="Equações"></button><button type="button" class="combo-seta" title="Equações: escolher" aria-label="Equações: escolher">▾</button>
    <span class="combo-menu" hidden=""><button type="button" id="b-inline" title="Fórmula no meio do texto, na posição do cursor (Alt+X)"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="5" y="18.5" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="17">x</text><text x="14" y="10.5" font-family="Times New Roman, serif" font-weight="bold" font-size="10">2</text></svg></span>Equação em linha (Alt+X)</button><button type="button" id="b-display" title="Equação destacada (centralizada), abaixo do parágrafo atual"><span class="ci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h20M2 21.5h20" stroke-width="1.3"/><g transform="translate(2.2 1.6) scale(.8)"><text x="6" y="18.5" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="17">x</text><text x="15" y="10.5" font-family="Times New Roman, serif" font-weight="bold" font-size="10">2</text></g></svg></span>Equação destacada</button></span></span>
  <span class="sep"></span>
  <button type="button" id="b-olho" class="b-icone" title="Mostra ou esconde as âncoras (Ctrl+Q)" aria-label="Mostrar ou esconder âncoras"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="olho-aberto" d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle class="olho-aberto" cx="12" cy="12" r="3"/><path class="olho-fechado" d="M2.5 10.5s3.5 4.5 9.5 4.5 9.5-4.5 9.5-4.5M5.2 13.4l-1.7 2.3M9.2 14.8l-.7 2.7M14.8 14.8l.7 2.7M18.8 13.4l1.7 2.3"/></svg></button>
  <button type="button" id="b-camada" class="b-icone" title="Insere e remove camada no ponto de inserção. Ao remover suas marcações e desenhos passam para a camada anterior (Alt+C)" aria-label="Camada"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"></path><path d="M3 13l9 5 9-5"></path></svg></button>
  <div id="barra-tabela" hidden="" role="toolbar" aria-label="Tabela"><button type="button" class="b-icone" data-tab="sel-linha" title="Selecionar a linha inteira (ou as linhas da seleção)" aria-label="Selecionar linha"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><rect x="3" y="9.5" width="18" height="5" fill="#3366ff" stroke="none" opacity=".45"/><path d="M3 9.5h18M3 14.5h18M9 4v16M15 4v16"/></svg></button><button type="button" class="b-icone" data-tab="sel-col" title="Selecionar a coluna inteira (ou as colunas da seleção)" aria-label="Selecionar coluna"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><rect x="9" y="4" width="6" height="16" fill="#3366ff" stroke="none" opacity=".45"/><path d="M3 9.5h18M3 14.5h18M9 4v16M15 4v16"/></svg></button><span class="sep"></span><button type="button" class="b-icone" data-tab="linha-acima" title="Inserir linha acima" aria-label="Inserir linha acima"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="9" rx="1"/><path d="M3 15.5h18M9 11v9M15 11v9M12 2.5v6M9 5.5h6"/></svg></button><button type="button" class="b-icone" data-tab="linha-abaixo" title="Inserir linha abaixo" aria-label="Inserir linha abaixo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="9" rx="1"/><path d="M3 8.5h18M9 4v9M15 4v9M12 15.5v6M9 18.5h6"/></svg></button><button type="button" class="b-icone" data-tab="col-esq" title="Inserir coluna à esquerda" aria-label="Inserir coluna à esquerda"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="11" y="3" width="9" height="18" rx="1"/><path d="M15.5 3v18M11 9h9M11 15h9M2.5 12h6M5.5 9v6"/></svg></button><button type="button" class="b-icone" data-tab="col-dir" title="Inserir coluna à direita" aria-label="Inserir coluna à direita"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="9" height="18" rx="1"/><path d="M8.5 3v18M4 9h9M4 15h9M15.5 12h6M18.5 9v6"/></svg></button><span class="sep"></span><button type="button" class="b-icone" data-tab="del-linha" title="Excluir linha" aria-label="Excluir linha"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="8" rx="1"/><path d="M9 8v8M15 8v8"/><path d="M8 3l8 18" stroke="#d01c1c"/></svg></button><button type="button" class="b-icone" data-tab="del-col" title="Excluir coluna" aria-label="Excluir coluna"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="18" rx="1"/><path d="M8 9h8M8 15h8"/><path d="M3 8l18 8" stroke="#d01c1c"/></svg></button><span class="sep"></span><button type="button" class="b-icone" data-tab="mesclar" title="Mesclar células (selecione duas ou mais)" aria-label="Mesclar células"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 12h10M14 9l3 3-3 3M10 9l-3 3 3 3"/></svg></button><button type="button" class="b-icone" data-tab="separar" title="Separar célula mesclada" aria-label="Separar célula mesclada"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14M4.5 12h5M7 9.5L9.5 12 7 14.5M19.5 12h-5M17 9.5L14.5 12l2.5 2.5"/></svg></button><span class="sep"></span><span class="tab-cores" title="Posição da tabela na página"><button type="button" class="pt-pos" data-tab="tab-pos" data-pos="esq" title="À esquerda" aria-label="À esquerda"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16"/><rect x="5" y="7" width="10" height="10" rx="1"/><path d="M5 12h10M10 7v10"/></svg></button><button type="button" class="pt-pos" data-tab="tab-pos" data-pos="centro" title="Centralizada" aria-label="Centralizada"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16M21 4v16" stroke-dasharray="2 2"/><rect x="7" y="7" width="10" height="10" rx="1"/><path d="M7 12h10M12 7v10"/></svg></button><button type="button" class="pt-pos" data-tab="tab-pos" data-pos="dir" title="À direita" aria-label="À direita"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4v16"/><rect x="9" y="7" width="10" height="10" rx="1"/><path d="M9 12h10M14 7v10"/></svg></button></span><span class="sep"></span><button type="button" class="b-icone" data-tab="del-tabela" title="Excluir tabela" aria-label="Excluir tabela"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9.5h18M3 15h18M9 4v16M15 4v16"/><path d="M4 21L20 3" stroke="#d01c1c"/></svg></button></div>
</div>
<div id="painel-link" class="painel-mini" hidden="">
  <div class="linha"><span class="rot">Link</span><input type="text" id="pl-url" placeholder="https://..." spellcheck="false"></div>
  <div class="linha"><span class="rot">Ou ir para</span><select id="pl-destino"><option value="">(um ponto deste documento)</option></select></div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pl-remover">Remover link</button><button type="button" id="pl-cancelar">Cancelar</button><button type="button" id="pl-ok" style="background:#2a6;color:#fff;border-color:#2a6">OK</button></div>
</div>
<div id="painel-imagem" class="painel-mini" hidden="" role="dialog" aria-label="Inserir imagem">
  <div class="linha"><b>Inserir imagem</b></div>
  <div id="pi-zona" tabindex="0" title="Clique aqui e cole (Ctrl+V)"><div>Cole aqui (Ctrl+V) ou arraste uma imagem</div><button type="button" id="pi-arquivo-b">Escolher arquivo…</button><input type="file" id="pi-arquivo" accept="image/*" hidden=""></div>
  <div class="linha"><span class="rot">Link</span><input type="url" id="pi-url" placeholder="https://.../figura.png" spellcheck="false"><button type="button" id="pi-ok">Inserir</button></div>
  <div id="pi-erro"></div>
  <div class="pmc-dica">Dica: no modo edição também dá para colar ou arrastar a imagem direto no texto.</div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pi-cancelar">Cancelar</button></div>
</div>
<div id="painel-tabela" class="painel-mini" hidden="" role="dialog" aria-label="Inserir tabela">
  <div class="linha"><b>Inserir tabela</b></div>
  <div class="linha"><span class="rot">Linhas</span><input type="number" id="pt-linhas" min="1" max="60" value="3"><span class="rot" style="width:auto;margin-left:10px">Colunas</span><input type="number" id="pt-colunas" min="1" max="20" value="3"></div>
  <div class="linha"><label><input type="checkbox" id="pt-leg"> Legenda (Tabela n: ...)</label></div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pt-cancelar">Cancelar</button><button type="button" id="pt-ok" style="background:#2a6;color:#fff;border-color:#2a6">Inserir</button></div>
</div>
<div id="aviso-rascunho" hidden="" role="alert"><span id="ar-texto"></span><button type="button" id="ar-recuperar">Recuperar</button><button type="button" id="ar-baixar" title="Baixa o rascunho como um arquivo à parte">Baixar</button><button type="button" id="ar-descartar">Descartar</button></div>
<div id="painel-video" class="painel-mini" hidden="" role="dialog" aria-label="Inserir vídeo">
  <div class="linha"><b>Inserir vídeo ou conteúdo</b></div>
  <div class="linha"><span class="rot">Link</span><input type="url" id="pv-url" placeholder="YouTube, Vimeo, GeoGebra ou código &lt;iframe&gt;" spellcheck="false"></div>
  <div id="pv-erro"></div>
  <div class="pmc-dica">O vídeo fica na página como um quadro (precisa de internet). Na edição, clique nele para mudar a largura ou apagar.</div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pv-cancelar">Cancelar</button><button type="button" id="pv-ok" style="background:#2a6;color:#fff;border-color:#2a6">Inserir</button></div>
</div>
<div id="painel-codigo" class="painel-mini" hidden="" role="dialog" aria-label="Bloco de código">
  <div class="linha"><b id="pc-titulo">Inserir bloco de código</b><span class="pmc-dica" style="margin-left:auto">HTML, SVG e &lt;script&gt;; no script, <code>saida</code> é o lugar do bloco</span></div>
  <div class="pc-lados"><textarea id="pc-codigo" spellcheck="false" wrap="off" aria-label="Código"></textarea><div id="pc-previa" aria-label="Prévia"></div></div>
  <div id="pc-erro"></div>
  <div class="pmc-dica">Grupos e elementos com a classe <code>fragment</code> viram camadas. O código vai para o arquivo; o desenho é refeito a cada abertura.</div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pc-previa-b" title="Rodar o código de novo na prévia">Atualizar prévia</button><button type="button" id="pc-cancelar">Cancelar</button><button type="button" id="pc-ok" style="background:#2a6;color:#fff;border-color:#2a6">Inserir</button></div>
</div>
<div id="painel-simbolos" class="painel-mini" hidden="" role="dialog" aria-label="Símbolos">
  <div class="linha"><b>Símbolos</b><select id="ps-secao" title="Seção de símbolos"><option value="0">Gregas</option><option value="1">Operadores</option><option value="2">Relações</option><option value="3">Setas</option><option value="4">Conjuntos</option><option value="5">Texto</option></select><span class="pmc-dica" style="margin-left:auto">clique para inserir no texto</span><button type="button" id="ps-fechar" title="Fechar (Esc)">✕</button></div>
  <div class="ps-grupo" data-secao="0"><button type="button" data-s="α">α</button><button type="button" data-s="β">β</button><button type="button" data-s="γ">γ</button><button type="button" data-s="δ">δ</button><button type="button" data-s="ε">ε</button><button type="button" data-s="ϵ">ϵ</button><button type="button" data-s="ζ">ζ</button><button type="button" data-s="η">η</button><button type="button" data-s="θ">θ</button><button type="button" data-s="ϑ">ϑ</button><button type="button" data-s="ι">ι</button><button type="button" data-s="κ">κ</button><button type="button" data-s="λ">λ</button><button type="button" data-s="μ">μ</button><button type="button" data-s="ν">ν</button><button type="button" data-s="ξ">ξ</button><button type="button" data-s="π">π</button><button type="button" data-s="ρ">ρ</button><button type="button" data-s="σ">σ</button><button type="button" data-s="τ">τ</button><button type="button" data-s="υ">υ</button><button type="button" data-s="φ">φ</button><button type="button" data-s="ϕ">ϕ</button><button type="button" data-s="χ">χ</button><button type="button" data-s="ψ">ψ</button><button type="button" data-s="ω">ω</button><button type="button" data-s="Γ">Γ</button><button type="button" data-s="Δ">Δ</button><button type="button" data-s="Θ">Θ</button><button type="button" data-s="Λ">Λ</button><button type="button" data-s="Ξ">Ξ</button><button type="button" data-s="Π">Π</button><button type="button" data-s="Σ">Σ</button><button type="button" data-s="Φ">Φ</button><button type="button" data-s="Ψ">Ψ</button><button type="button" data-s="Ω">Ω</button></div><div class="ps-grupo" data-secao="1" hidden=""><button type="button" data-s="±">±</button><button type="button" data-s="∓">∓</button><button type="button" data-s="×">×</button><button type="button" data-s="÷">÷</button><button type="button" data-s="·">·</button><button type="button" data-s="∘">∘</button><button type="button" data-s="√">√</button><button type="button" data-s="∞">∞</button><button type="button" data-s="∂">∂</button><button type="button" data-s="∇">∇</button><button type="button" data-s="∑">∑</button><button type="button" data-s="∏">∏</button><button type="button" data-s="∫">∫</button><button type="button" data-s="∮">∮</button><button type="button" data-s="′">′</button><button type="button" data-s="″">″</button><button type="button" data-s="°">°</button><button type="button" data-s="‰">‰</button><button type="button" data-s="%">%</button></div><div class="ps-grupo" data-secao="2" hidden=""><button type="button" data-s="=">=</button><button type="button" data-s="≠">≠</button><button type="button" data-s="≈">≈</button><button type="button" data-s="≡">≡</button><button type="button" data-s="∼">∼</button><button type="button" data-s="≃">≃</button><button type="button" data-s="∝">∝</button><button type="button" data-s="<"><</button><button type="button" data-s=">">></button><button type="button" data-s="≤">≤</button><button type="button" data-s="≥">≥</button><button type="button" data-s="≪">≪</button><button type="button" data-s="≫">≫</button></div><div class="ps-grupo" data-secao="3" hidden=""><button type="button" data-s="→">→</button><button type="button" data-s="←">←</button><button type="button" data-s="↔">↔</button><button type="button" data-s="⇒">⇒</button><button type="button" data-s="⇐">⇐</button><button type="button" data-s="⇔">⇔</button><button type="button" data-s="↑">↑</button><button type="button" data-s="↓">↓</button><button type="button" data-s="↦">↦</button><button type="button" data-s="⟶">⟶</button><button type="button" data-s="⟹">⟹</button></div><div class="ps-grupo" data-secao="4" hidden=""><button type="button" data-s="∈">∈</button><button type="button" data-s="∉">∉</button><button type="button" data-s="⊂">⊂</button><button type="button" data-s="⊆">⊆</button><button type="button" data-s="⊃">⊃</button><button type="button" data-s="⊇">⊇</button><button type="button" data-s="∪">∪</button><button type="button" data-s="∩">∩</button><button type="button" data-s="∅">∅</button><button type="button" data-s="∀">∀</button><button type="button" data-s="∃">∃</button><button type="button" data-s="∄">∄</button><button type="button" data-s="¬">¬</button><button type="button" data-s="∧">∧</button><button type="button" data-s="∨">∨</button><button type="button" data-s="ℕ">ℕ</button><button type="button" data-s="ℤ">ℤ</button><button type="button" data-s="ℚ">ℚ</button><button type="button" data-s="ℝ">ℝ</button><button type="button" data-s="ℂ">ℂ</button></div><div class="ps-grupo" data-secao="5" hidden=""><button type="button" data-s="…">…</button><button type="button" data-s="–">–</button><button type="button" data-s="—">—</button><button type="button" data-s="«">«</button><button type="button" data-s="»">»</button><button type="button" data-s="“">“</button><button type="button" data-s="”">”</button><button type="button" data-s="‘">‘</button><button type="button" data-s="’">’</button><button type="button" data-s="•">•</button><button type="button" data-s="§">§</button><button type="button" data-s="¶">¶</button><button type="button" data-s="†">†</button><button type="button" data-s="‡">‡</button><button type="button" data-s="©">©</button><button type="button" data-s="®">®</button><button type="button" data-s="™">™</button><button type="button" data-s="€">€</button><button type="button" data-s="£">£</button><button type="button" data-s="¹">¹</button><button type="button" data-s="²">²</button><button type="button" data-s="³">³</button><button type="button" data-s="½">½</button><button type="button" data-s="¼">¼</button><button type="button" data-s="¾">¾</button></div>
</div>
<div id="painel-macros" class="painel-mini" hidden="" role="dialog" aria-label="Macros LaTeX do documento">
  <div class="linha"><b>Adicionar macros LaTeX</b></div>
  <div class="pmc-dica">Acrescente macros a este documento, um <code>\newcommand</code> por linha. Elas são gravadas no arquivo. <a href="https://github.com/fabiolimath/Preambulo/blob/HEAD/fol-MathJax.sty" target="_blank" rel="noopener">Todas as macros (fol-MathJax.sty, no Preambulo)</a></div>
  <textarea id="pmc-tex" rows="6" spellcheck="false"></textarea>
  <div id="pmc-erro"></div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pmc-cancelar">Cancelar</button><button type="button" id="pmc-ok" style="background:#2a6;color:#fff;border-color:#2a6">Aplicar</button></div>
</div>
<div id="painel-busca" class="painel-mini" hidden="">
  <div class="linha"><span class="rot">Localizar</span><input type="text" id="pb-busca" spellcheck="false"><span id="pb-conta"></span></div>
  <div class="linha"><span class="rot">Substituir</span><input type="text" id="pb-troca" spellcheck="false"></div>
  <div class="linha"><label><input type="checkbox" id="pb-caixa"> Maiúsc./minúsc.</label><label><input type="checkbox" id="pb-latex" checked=""> LaTeX das fórmulas</label></div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pb-ant" title="Anterior (Shift+Enter)">◀</button><button type="button" id="pb-prox" title="Próximo (Enter)">▶</button><button type="button" id="pb-um">Substituir</button><button type="button" id="pb-todos">Substituir tudo</button><button type="button" id="pb-fechar" title="Fechar (Esc)">✕</button></div>
</div>
`;
  const UI_DEPOIS = String.raw`
<div id="aviso" role="status"></div>
<div id="editor-eq" hidden="">
  <div>Fórmula em LaTeX <span style="color: rgb(136, 136, 136);">(Enter aplica, Ctrl+Enter quebra a linha, Esc cancela)</span></div>
  <textarea id="ee-tex" rows="3" spellcheck="false"></textarea>
  <div id="ee-previa"></div>
  <div class="ee-opcoes"><label><input type="checkbox" id="ee-display"> destacada (linha própria, centralizada)</label><div id="ee-num-l" hidden=""><label title="Numera a equação automaticamente, (1), (2), ..., na ordem do documento"><input type="checkbox" id="ee-num"> numerar</label> <label id="ee-label-l" title="Nome da equação, para citá-la num link (Ctrl+K). Pode trocar por um nome seu.">label <input type="text" id="ee-label" spellcheck="false"></label></div></div>
  <div id="ee-cores"><span>Cor:</span><button type="button" class="ee-cor" data-cor="cor-preto" style="--c: #111111" title="Preto (padrão)" aria-label="Preto (padrão)"></button><button type="button" class="ee-cor" data-cor="cor-azul" style="--c: #3333cc" title="Azul" aria-label="Azul"></button><button type="button" class="ee-cor" data-cor="rotulo" style="--c: #ff8000" title="Laranja" aria-label="Laranja"></button><button type="button" class="ee-cor" data-cor="cor-vermelho" style="--c: #d01c1c" title="Vermelho" aria-label="Vermelho"></button><button type="button" class="ee-cor" data-cor="cor-verde" style="--c: #1b8a3a" title="Verde" aria-label="Verde"></button><button type="button" class="ee-cor" data-cor="cor-roxo" style="--c: #8e24aa" title="Roxo" aria-label="Roxo"></button><button type="button" class="ee-cor" data-cor="cor-amarelo" style="--c: #c9a000" title="Amarelo" aria-label="Amarelo"></button><button type="button" class="ee-cor" data-cor="cor-rosa" style="--c: #e020b0" title="Rosa" aria-label="Rosa"></button></div>
  <div class="ee-botoes"><button type="button" id="ee-macros" title="Macros LaTeX do documento (as mesmas do menu ☰)">Macros LaTeX…</button><span class="ee-vao"></span><button type="button" id="ee-remover">Remover</button><button type="button" id="ee-cancelar">Cancelar</button><button type="button" id="ee-aplicar">Aplicar</button></div>
</div>
<div id="painel-marca" class="barra-ferr" hidden="" role="toolbar" aria-label="Marcação"><span class="bf-grupo"><button type="button" data-tipo="destaque" title="Destaque (marca-texto)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21.5h10" stroke="#f0c000" stroke-width="3.2"></path><path d="M14.2 3.6l6.2 6.2-8.3 8.3-6.2-6.2z"></path><path d="M5.9 11.9l-1.6 4.4 3.4 3.4 4.4-1.6"></path><path d="M8.8 9.3l6 6"></path></svg></button><span class="combo" id="pm-c-risca"><button type="button" data-tipo="risca" title="Risco"><svg viewBox="0 0 24 24" aria-hidden="true"><text x="3" y="18.5" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="18" fill="currentColor" stroke="none">x</text><text x="13" y="10.5" font-family="Times New Roman, serif" font-weight="bold" font-size="11" fill="currentColor" stroke="none">2</text><path d="M6 21L17 3" stroke="#e01010" stroke-width="2.2" stroke-opacity=".55"></path></svg></button><button type="button" class="combo-seta" title="Risco: escolher" aria-label="Risco: escolher">▾</button><span class="combo-menu" hidden=""><button type="button" data-risca="risca"><span class="ci"></span>Risco</button><button type="button" data-risca="tachado"><span class="ci"></span>Riscado (texto tachado)</button><button type="button" data-risca="cancela-cima"><span class="ci"></span>Risco com seta para cima</button><button type="button" data-risca="cancela-baixo"><span class="ci"></span>Risco com seta para baixo</button></span></span><button type="button" data-tipo="circula" title="Círculo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle></svg></button><button type="button" data-tipo="caixa" title="Retângulo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="1"></rect></svg></button><button type="button" data-tipo="seta" title="Seta apontando para cada termo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H4.5M10 6.5L4.5 12l5.5 5.5"></path></svg></button><button type="button" data-tipo="liga" title="Seta ligando o 1º termo ao 2º"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="15.5" width="6" height="6"></rect><rect x="15.5" y="2.5" width="6" height="6"></rect><path d="M8.5 15.5l5.6-5.6"></path><path d="M14.6 9.4l-4.2 1.1 3.1 3.1z" fill="currentColor"></path></svg></button><button type="button" data-tipo="check" title="Visto (✓)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" stroke-width="2.4"></path></svg></button><button type="button" data-tipo="texto" title="Texto à direita do termo: escreva ali mesmo (fórmulas entre $...$)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"></rect><path d="M8 9h8M12 9v7"></path></svg></button></span><span class="sep"></span><span class="bf-grupo" id="pm-cores-marca"><button type="button" class="pm-cor" data-cor="amarelo" style="--c:#ffe600" title="amarelo"></button><button type="button" class="pm-cor" data-cor="verde" style="--c:#2ee82e" title="verde"></button><button type="button" class="pm-cor" data-cor="laranja" style="--c:#ff9a2e" title="laranja"></button><button type="button" class="pm-cor" data-cor="azul" style="--c:#22c3ff" title="azul"></button><button type="button" class="pm-cor" data-cor="rosa" style="--c:#ff3fd5" title="rosa"></button><button type="button" class="pm-cor" data-cor="vermelho" style="--c:#e01010" title="vermelho"></button></span><span class="bf-grupo" id="pm-cores-texto" hidden=""><button type="button" class="pm-cor" data-cor="preto" style="--c:#111111" title="preto"></button><button type="button" class="pm-cor" data-cor="azul" style="--c:#3333cc" title="azul"></button><button type="button" class="pm-cor" data-cor="laranja" style="--c:#ff8000" title="laranja"></button><button type="button" class="pm-cor" data-cor="vermelho" style="--c:#d01c1c" title="vermelho"></button><button type="button" class="pm-cor" data-cor="verde" style="--c:#1b8a3a" title="verde"></button><button type="button" class="pm-cor" data-cor="roxo" style="--c:#8e24aa" title="roxo"></button></span></div>
<div id="retangulo" hidden=""></div>
<div id="painel-desenho" class="barra-ferr" hidden="" role="toolbar" aria-label="Desenho"><button type="button" class="b-selecionar" title="Selecionar: clique num traço da camada para mudá-lo (Del apaga, Ctrl+A seleciona os da camada, Ctrl+X muda de camada). Alt+clique no texto: inserir na camada dele; Alt+Shift+clique: nova camada ali" aria-label="Selecionar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6 1.6L10 19z"/></svg></button><span class="sep"></span><span class="bf-grupo"><button type="button" data-ferr="livre" title="Caneta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17c3-5 5-7 6.5-7 2 0 .5 6 3 6s3.5-7 8-10"/></svg></button><button type="button" data-ferr="marca" title="Marca-texto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21.5h10" stroke="#f0c000" stroke-width="3.2"/><path d="M14.2 3.6l6.2 6.2-8.3 8.3-6.2-6.2z"/><path d="M5.9 11.9l-1.6 4.4 3.4 3.4 4.4-1.6"/></svg></button><button type="button" data-ferr="linha" title="Linha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L20 4"/></svg></button><button type="button" data-ferr="seta" title="Seta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L19 5M11 5h8v8"/></svg></button><button type="button" data-ferr="ret" title="Retângulo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="6" width="17" height="12" rx="1"/></svg></button><button type="button" data-ferr="elipse" title="Elipse"><svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="9" ry="6.5"/></svg></button><button type="button" data-ferr="texto" title="Texto: clique na página e escreva ali (fórmulas entre $...$); clique num texto da camada para mudá-lo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg></button></span><span class="sep"></span><span class="bf-grupo"><button type="button" class="pm-cor" data-dcor="preto" style="--c:#111111" title="preto"></button><button type="button" class="pm-cor" data-dcor="azul" style="--c:#3333cc" title="azul"></button><button type="button" class="pm-cor" data-dcor="laranja" style="--c:#ff8000" title="laranja"></button><button type="button" class="pm-cor" data-dcor="vermelho" style="--c:#d01c1c" title="vermelho"></button><button type="button" class="pm-cor" data-dcor="verde" style="--c:#1b8a3a" title="verde"></button><button type="button" class="pm-cor" data-dcor="roxo" style="--c:#8e24aa" title="roxo"></button><button type="button" class="pm-cor" data-dcor="amarelo" style="--c:#ffe600" title="amarelo"></button></span><span class="sep"></span><span class="bf-grupo"><button type="button" data-esp="1.6" title="Fino"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" stroke-width="1.4"/></svg></button><button type="button" data-esp="2.6" title="Médio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" stroke-width="2.6"/></svg></button><button type="button" data-esp="4.5" title="Grosso"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" stroke-width="4.4"/></svg></button></span></div>
<div id="painel-rotulo" class="painel-mini" hidden="" role="dialog" aria-label="Legenda e label">
  <div class="linha"><b id="pr-titulo">Legenda</b></div>
  <div class="linha"><span class="rot" id="pr-texto-rot">Texto</span><input type="text" id="pr-texto" spellcheck="true"></div>
  <div class="linha" id="pr-cores"><span class="rot">Cor</span><button type="button" class="pr-cor" data-cor="" style="--c: transparent" title="Padrão do estilo" aria-label="Padrão do estilo"></button><button type="button" class="pr-cor" data-cor="cor-preto" style="--c: #111111" title="Preto" aria-label="Preto"></button><button type="button" class="pr-cor" data-cor="cor-azul" style="--c: #3333cc" title="Azul" aria-label="Azul"></button><button type="button" class="pr-cor" data-cor="rotulo" style="--c: #ff8000" title="Laranja" aria-label="Laranja"></button><button type="button" class="pr-cor" data-cor="cor-vermelho" style="--c: #d01c1c" title="Vermelho" aria-label="Vermelho"></button><button type="button" class="pr-cor" data-cor="cor-verde" style="--c: #1b8a3a" title="Verde" aria-label="Verde"></button><button type="button" class="pr-cor" data-cor="cor-roxo" style="--c: #8e24aa" title="Roxo" aria-label="Roxo"></button></div>
  <div class="linha" hidden=""><span class="rot">Label</span><input type="text" id="pr-label" spellcheck="false" title="Nome para citar num link (Ctrl+K, Ou ir para). Pode trocar por um nome seu."></div>
  <div id="pr-erro"></div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pr-remover">Remover</button><button type="button" id="pr-cancelar">Cancelar</button><button type="button" id="pr-salvar">Salvar</button></div>
</div>
<button type="button" id="b-rotulo" hidden="">Legenda</button>
<button type="button" id="b-x-sobre" hidden="" title="Apagar (Del)" aria-label="Apagar">×</button>
<button type="button" id="b-x-legenda" hidden="" title="Excluir a legenda" aria-label="Excluir a legenda">×</button>
<div id="img-sel" hidden=""><span class="img-alca" data-canto="nw"></span><span class="img-alca" data-canto="ne"></span><span class="img-alca" data-canto="sw"></span><span class="img-alca" data-canto="se"></span><span id="img-tam"></span><button type="button" id="img-legenda" class="b-add-leg" title="Adicionar legenda (Figura n: ...)" aria-label="Adicionar legenda"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="15" height="10" rx="1"/><path d="M3 17h9M3 21h6M19 15v7M15.5 18.5h7"/></svg></button></div>
<div id="caixa-coment" hidden="" role="region" aria-label="Comentário da camada">
  <div class="cc-topo"><b id="cc-titulo"></b><span id="cc-desc"></span><span class="cc-vao"></span><button type="button" id="cc-apagar" title="Apagar este comentário" aria-label="Apagar este comentário"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"></path></svg></button><button type="button" id="cc-fechar" title="Fechar (Esc)" aria-label="Fechar">×</button></div>
  <div id="cc-outros"></div>
  <textarea id="cc-texto" rows="3" spellcheck="true"></textarea>
  <div id="cc-nota"></div>
</div>
<div id="painel-enviar" class="painel-mini" hidden="" role="dialog" aria-label="Enviar comentários">
  <div class="linha"><b>Enviar comentários</b></div>
  <div id="pe-info"></div>
  <div class="linha"><span class="rot">Seu nome</span><input type="text" id="pe-nome" spellcheck="false"></div>
  <div class="linha" style="justify-content:flex-end"><button type="button" id="pe-fechar">Fechar</button><button type="button" id="pe-copiar" title="Copia os comentários como texto, para colar num fórum, chat ou e-mail">Copiar texto</button><button type="button" id="pe-baixar" style="background:#2a6;color:#fff;border-color:#2a6" title="Baixa um arquivo pequeno com os comentários (abre no navegador; o professor importa pelo menu ☰)">Baixar arquivo</button></div>
</div>
<input type="file" id="imp-arquivo" accept=".html,.htm,.json,text/html,application/json" multiple hidden>
<div id="marcas-coment" aria-hidden="false"></div>
<div id="passos"><button type="button" id="b-coment" title="Comentário desta camada" aria-label="Comentário desta camada" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"></path><path class="bc-linhas" d="M8 9.3h8M8 12.3h5"></path></svg></button><button id="ant" title="Camada anterior (←)">◀</button><span id="contador"></span><button id="prox" title="Próxima camada (→)">▶</button></div>
`;
  const ICO_LEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="15" height="10" rx="1"/><path d="M3 17h9M3 21h6M19 15v7M15.5 18.5h7"/></svg>';
  const IDS_UI = ['b-sumario', 'sumario', 'modos', 'barra', 'painel-link', 'painel-imagem', 'painel-busca', 'editor-eq', 'painel-marca', 'retangulo', 'passos'];
  function porInterface() {
    // arquivo antigo, com a interface gravada nele: troca pela desta versão
    IDS_UI.forEach(id => { const e = document.getElementById(id); if (e) e.remove(); });
    const criar = html => {
      const t = document.createElement('template'); t.innerHTML = html.trim();
      [...t.content.childNodes].forEach(n => { if (n.nodeType === 1) n.setAttribute('data-strata-temp', ''); else n.remove(); });
      return t.content;
    };
    document.body.prepend(criar(UI_ANTES));
    document.body.append(criar(UI_DEPOIS));
  }

  // ---------- versão do documento ----------
  // Uma assinatura curta do conteúdo (cyrb53). Muda quando o conteúdo muda; os comentários
  // gravados no documento (data-comentario) e a própria marca de versão não entram na conta.
  function hashTexto(t) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function versaoDe(main) {
    const c = main.cloneNode(true);
    c.querySelectorAll('[data-strata-temp]').forEach(e => e.remove());
    [c, ...c.querySelectorAll('[data-comentario]')].forEach(e => e.removeAttribute('data-comentario'));
    c.removeAttribute('data-versao');
    return hashTexto(c.innerHTML.replace(/\u200B/g, '').replace(/\s+/g, ' ').trim());
  }

  // ---------- blocos de código (div.codigo) ----------
  // <div class="codigo"><template>HTML, SVG e <script> do autor</template></div>. Ao abrir (e ao editar),
  // o Strata põe uma cópia do conteúdo do <template> numa div.codigo-saida (data-strata-temp, não é gravada)
  // e roda os scripts dela. No script, a variável saida (ou Strata.saida) é o lugar do desenho. Elementos com a classe fragment criados ali viram camadas.
  function rodarCodigo(bloco) {
    bloco.querySelectorAll(':scope > .codigo-saida').forEach(e => e.remove());
    const t = bloco.querySelector(':scope > template'); if (!t) return null;
    const s = document.createElement('div'); s.className = 'codigo-saida'; s.setAttribute('data-strata-temp', '');
    const frag = t.content.cloneNode(true);
    // os <script> da cópia saem antes de ela entrar na página (senão rodariam ao entrar, antes da hora) e
    // voltam um a um, depois, como scripts novos, na mesma ordem
    const pend = [...frag.querySelectorAll('script')].map(v => {
      const n = document.createElement('script');
      [...v.attributes].forEach(a => n.setAttribute(a.name, a.value));
      // cada script roda numa função própria: as const e let dele não vão para a página
      // (rodar o bloco de novo, ou ter dois blocos, não dá "já declarada"); "saida" é o lugar do bloco
      const js = !v.src && (!v.type || /^(text|application)\/(java|ecma)script$/i.test(v.type));
      n.textContent = js ? '(function (saida) {\n' + v.textContent + '\n}).call(window, Strata.saida);' : v.textContent;
      const m = document.createComment(''); v.replaceWith(m);
      return [m, n];
    });
    s.append(frag);
    bloco.append(s);
    let erro = null;
    const pegar = e => { if (!erro) erro = e.message || String(e.error || e); };
    window.addEventListener('error', pegar);
    try {
      pend.forEach(([m, n]) => { Strata.saida = s; m.replaceWith(n); });   // um <script> inline posto na página roda na hora
    } finally { window.removeEventListener('error', pegar); }
    // quantas camadas o código criou: na edição, uma barra roxa na lateral do bloco, como a de um grupo de âncoras
    const nc = s.querySelectorAll('.fragment').length; if (nc) s.dataset.camadas = nc;
    return erro;
  }

  // ---------- importar Markdown ----------
  // Converte um texto em Markdown no conteúdo de um <main class="apostila">, só com o que o
  // editor cria: títulos h1-h4, parágrafos, listas, citação, pré-formatado, tabelas, imagens
  // por link, links, negrito, itálico, notas de rodapé e fórmulas ($...$, $$...$$, \(...\),
  // \[...\], \begin{...}). Cada bloco (parágrafo, título, item de lista, equação, tabela...)
  // é uma camada. Uma linha só com --- (ou *** ou ___) quebra a página. O que não tem
  // equivalente entra como texto e vai para a lista de avisos.
  function mdParaStrata(md) {
    const avisos = new Set();
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escA = t => esc(t).replace(/"/g, '&quot;');
    md = md.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    let titulo = '';
    const fm = md.match(/^---[ \t]*\n([\s\S]*?)\n(?:---|\.\.\.)[ \t]*(?:\n|$)/);   // cabeçalho YAML
    if (fm) { const t = fm[1].match(/^title:\s*(.+)$/m); if (t) titulo = t[1].trim().replace(/^(["'])(.*)\1$/, '$2'); md = md.slice(fm[0].length); }
    // definições de links ([id]: url) e de notas ([^id]: texto), fora dos blocos de código
    const refs = {}, notas = {}, linhas = [];
    {
      const L = md.split('\n'); let cerca = null;
      for (let i = 0; i < L.length; i++) {
        const l = L[i], f = l.match(/^ {0,3}(`{3,}|~{3,})/);
        if (cerca) { if (f && f[1][0] === cerca[0] && f[1].length >= cerca.length && !l.trim().slice(f[1].length).trim()) cerca = null; linhas.push(l); continue; }
        if (f) { cerca = f[1]; linhas.push(l); continue; }
        let m = l.match(/^ {0,3}\[\^([^\]]+)\]:\s?(.*)$/);
        if (m) {
          let t = m[2];
          while (i + 1 < L.length && /^ {4}\S/.test(L[i + 1])) t += '\n' + L[++i].trim();
          notas[m[1]] = t.trim(); continue;
        }
        m = l.match(/^ {0,3}\[([^\]]+)\]:\s*<?([^\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*$/);
        if (m) { refs[m[1].toLowerCase()] = m[2]; continue; }
        linhas.push(l);
      }
    }
    // ---- trechos (dentro de um bloco) ----
    const PH = [], ph = h => '\uE000' + (PH.push(h) - 1) + '\uE001';
    const desfazer = t => { while (/\uE000/.test(t)) t = t.replace(/\uE000(\d+)\uE001/g, (_, i) => PH[+i]); return t; };
    const ordemNotas = [];
    let nMarcas = 0, marcasPend = [];   // marcações (riscado) que entram no início da camada do bloco
    const comMarcas = h => { if (!marcasPend.length) return h; const m = marcasPend.join(''); marcasPend = []; return h.replace(/^(<[^>]*\bfragment\b[^>]*>)/, '$1' + m); };
    function link(u, html) {
      if (/^(https?:|mailto:)/i.test(u)) return '<a href="' + escA(u) + '" target="_blank" rel="noopener">' + html + '</a>';
      avisos.add(u[0] === '#' ? 'links para outras partes do texto: entraram como texto (use Ctrl+K para refazê-los)' : 'links para arquivos (caminho relativo): entraram como texto');
      return html;
    }
    function imagem(src, alt) {
      if (/^(https?:|data:image\/)/i.test(src)) return '<img src="' + escA(src) + '" alt="' + escA(alt) + '">';
      avisos.add('imagens com caminho no computador (' + src + '...): não entram; ficou [imagem: ...] no lugar, para trocar pelo botão Imagem');
      return esc('[imagem: ' + (alt || src) + ']');
    }
    const texDisplay = t => t.trim()
      .replace(/\\(begin|end)\{(align|alignat|flalign)\*?\}/g, '\\$1{aligned}')
      .replace(/\\(begin|end)\{gather\*?\}/g, '\\$1{gathered}')
      .replace(/\\(begin|end)\{(equation|displaymath)\*?\}/g, '');
    function trecho(s) {
      // 1. código e fórmulas: nada dentro deles é Markdown
      s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, c, t) => ph('<code>' + esc(t.trim()) + '</code>'));
      s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => ph('\\[ ' + esc(texDisplay(t)) + ' \\]'))
        .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => ph('\\(' + esc(t) + '\\)'))
        .replace(/(^|[^\\])\$\$([\s\S]+?)\$\$/g, (_, a, t) => a + ph('\\[ ' + esc(texDisplay(t)) + ' \\]'))
        .replace(/(^|[^\\$])\$(?=\S)((?:\\.|[^$\\])*?\S)\$(?!\d)/g, (_, a, t) => a + ph('\\(' + esc(t) + '\\)'));
      // 2. links, imagens e chamadas de nota
      s = s.replace(/<((?:https?:|mailto:)[^>\s]+)>/gi, (_, u) => ph(link(u, esc(u.replace(/^mailto:/i, '')))));
      s = s.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g, (_, alt, src) => ph(imagem(src, alt)));
      s = s.replace(/\[\^([^\]]+)\]/g, (m, id) => {
        if (notas[id] == null) return m;
        if (!ordemNotas.includes(id)) ordemNotas.push(id);
        return ph('<sup class="ref-nota" data-nota="nr-' + (ordemNotas.indexOf(id) + 1) + '">' + (ordemNotas.indexOf(id) + 1) + '</sup>');
      });
      s = s.replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*<?([^)\s>]*)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g, (_, t, u) => ph(link(u, trecho(t))));
      s = s.replace(/\[([^\]]+)\](?:\[([^\]]*)\])?/g, (m, t, r) => { const u = refs[(r || t).toLowerCase()]; return u ? ph(link(u, trecho(t))) : m; });
      // 3. HTML no meio do texto: <br> vale; comentários somem; o resto entra como texto
      s = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, () => ph('<br>'));
      if (/<\/?[a-z][\w-]*(\s[^>]*)?>/i.test(s)) avisos.add('HTML no meio de um parágrafo: entrou como texto (HTML em bloco próprio vira bloco de código)');
      // 4. caracteres escapados (\* \_ \$ ...)
      s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~$<>])/g, (_, c) => ph(esc(c)));
      s = esc(s);
      // 5. negrito e itálico (riscado não existe no Strata)
      s = s.replace(/(\*\*\*|___)(?=\S)([\s\S]*?\S)\1/g, '<b><i>$2</i></b>')
        .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<b>$1</b>')
        .replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<b>$2</b>')
        .replace(/\*(?=[^\s*])([\s\S]*?[^\s*])\*/g, '<i>$1</i>')
        .replace(/(^|[^\w])_(?=[^\s_])([\s\S]*?[^\s_])_(?!\w)/g, '$1<i>$2</i>')
        .replace(/~~(?=\S)([\s\S]*?\S)~~/g, (_, t) => {   // riscado: marcação "tachado" sobre o trecho, na camada do bloco
          const n = 'md' + (++nMarcas); marcasPend.push('<span class="marca" data-marca="' + n + '" data-tipo="tachado" data-cor="vermelho"></span>');
          return '<span data-mk="' + n + '">' + t + '</span>';
        });
      // 6. quebra de linha forçada (dois espaços ou \ no fim); as outras viram espaço
      s = s.replace(/( {2,}|\\)\n/g, '<br>').replace(/\s*\n\s*/g, ' ');
      return s.trim();
    }
    // ---- blocos ----
    const RE = {
      cerca: /^ {0,3}(`{3,}|~{3,})/,
      titulo: /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/,
      regua: /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/,
      item: /^( {0,3})([-*+]|(\d{1,9})[.)])([ \t]+|$)(.*)$/,
      citacao: /^ {0,3}> ?/,
      eq: /^ {0,3}(\$\$|\\\[|\\begin\{([a-zA-Z*]+)\})/,
      html: /^ {0,3}<(?:!--|(script|style|pre|svg|textarea)\b|\/?(?:address|article|aside|blockquote|canvas|center|details|dialog|div|dl|figure|footer|form|h[1-6]|header|hr|iframe|main|math|nav|ol|p|section|summary|table|ul|video|audio|img|picture)\b)/i,
      sepTabela: /^ {0,3}\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/
    };
    const vazia = l => !l.trim();
    function celulas(l) {   // divide a linha da tabela nos |, fora de fórmulas e de código
      l = l.trim().replace(/^\|/, '');
      const cs = []; let c = '', dol = false, cod = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (ch === '\\' && i + 1 < l.length) { c += ch + l[++i]; continue; }
        if (ch === '`') cod = !cod; else if (ch === '$' && !cod) dol = !dol;
        if (ch === '|' && !dol && !cod) { cs.push(c); c = ''; } else c += ch;
      }
      if (c.trim()) cs.push(c);
      return cs.map(x => x.trim().replace(/\\\|/g, '|'));
    }
    const comecaBloco = (L, i) => RE.cerca.test(L[i]) || RE.html.test(L[i]) || RE.titulo.test(L[i]) || RE.regua.test(L[i]) || RE.citacao.test(L[i]) || RE.eq.test(L[i])
      || (() => { const m = L[i].match(RE.item); return m && m[5].trim() && (!m[3] || m[3] === '1'); })()
      || (L[i].includes('|') && i + 1 < L.length && RE.sepTabela.test(L[i + 1]) && L[i + 1].includes('-'));
    function blocos(L) {
      const out = []; let i = 0;
      while (i < L.length) {
        const l = L[i]; let m;
        if (vazia(l)) { i++; continue; }
        if ((m = l.match(RE.cerca))) {   // bloco de código: vira pré-formatado
          const f = m[1], ind = l.match(/^ */)[0].length, cod = [];
          for (i++; i < L.length; i++) { const g = L[i].match(RE.cerca); if (g && g[1][0] === f[0] && g[1].length >= f.length && !L[i].trim().slice(g[1].length).trim()) { i++; break; } cod.push(L[i].replace(new RegExp('^ {0,' + ind + '}'), '')); }
          out.push({ t: 'pre', txt: cod.join('\n') }); continue;
        }
        if ((m = l.match(RE.eq))) {   // equação destacada
          const fim = m[1] === '$$' ? '$$' : m[1] === '\\[' ? '\\]' : '\\end{' + m[2] + '}';
          let tex = l.trim().slice(m[1] === '$$' || m[1] === '\\[' ? 2 : 0), depois = '';
          const achar = t => { const k = t.indexOf(fim); return k < 0 ? null : [t.slice(0, k + (fim[1] === 'e' ? fim.length : 0)), t.slice(k + fim.length)]; };
          let a = achar(tex);
          if (!a) { const ls = [tex]; for (i++; i < L.length; i++) { a = achar(L[i]); if (a) { ls.push(a[0]); depois = a[1]; break; } ls.push(L[i]); } tex = ls.join('\n'); }
          else { tex = a[0]; depois = a[1]; }
          i++;
          out.push({ t: 'eq', tex: texDisplay(tex) });
          if (depois.trim()) out.push({ t: 'p', txt: depois.trim() });
          continue;
        }
        if ((m = l.match(RE.html))) {   // HTML em bloco próprio: vira bloco de código (como os gráficos feitos por programa)
          const ls = [];
          if (m[0].endsWith('<!--')) {   // comentário: some
            while (i < L.length && !L[i].includes('-->')) i++;
            i++; continue;
          }
          const fecha = m[1] && new RegExp('</' + m[1] + '>', 'i');
          while (i < L.length) {
            const x = L[i++]; ls.push(x);
            if (fecha ? fecha.test(x) : i >= L.length || vazia(L[i])) break;
          }
          out.push({ t: 'html', txt: ls.join('\n') }); continue;
        }
        if ((m = l.match(RE.titulo))) { out.push({ t: 'h', n: m[1].length, txt: m[2] || '' }); i++; continue; }
        if (RE.regua.test(l)) { out.push({ t: 'pagina' }); i++; continue; }
        if (RE.citacao.test(l)) {
          const q = [];
          while (i < L.length && !vazia(L[i]) && (RE.citacao.test(L[i]) || (q.length && !comecaBloco(L, i)))) q.push(L[i++].replace(RE.citacao, ''));
          out.push({ t: 'citacao', filhos: blocos(q) }); continue;
        }
        if (l.includes('|') && i + 1 < L.length && RE.sepTabela.test(L[i + 1]) && L[i + 1].includes('-')) {
          const cab = celulas(l), alin = celulas(L[i + 1]).map(c => /^:-+:$/.test(c) ? 'alinha-centro' : /^:/.test(c) ? 'alinha-esq' : /:$/.test(c) ? 'alinha-dir' : '');
          const ls = [];
          for (i += 2; i < L.length && !vazia(L[i]) && L[i].includes('|'); i++) ls.push(celulas(L[i]));
          out.push({ t: 'tabela', cab, alin, linhas: ls }); continue;
        }
        if ((m = l.match(RE.item))) { const r = lista(L, i); out.push(r.bloco); i = r.i; continue; }
        if (/^ {4}/.test(l)) {   // código recuado
          const cod = [];
          while (i < L.length && (/^ {4}/.test(L[i]) || (vazia(L[i]) && i + 1 < L.length && /^ {4}/.test(L[i + 1])))) cod.push(L[i++].slice(4));
          out.push({ t: 'pre', txt: cod.join('\n') }); continue;
        }
        // parágrafo (ou título sublinhado com === / ---)
        const p = [l]; i++;
        while (i < L.length && !vazia(L[i])) {
          if (/^ {0,3}=+\s*$/.test(L[i])) { out.push({ t: 'h', n: 1, txt: p.join('\n') }); p.length = 0; i++; break; }
          if (/^ {0,3}-+\s*$/.test(L[i])) { out.push({ t: 'h', n: 2, txt: p.join('\n') }); p.length = 0; i++; break; }
          if (comecaBloco(L, i)) break;
          p.push(L[i++]);
        }
        if (p.length) out.push({ t: 'p', txt: p.join('\n') });
      }
      return out;
    }
    function lista(L, i) {
      const m0 = L[i].match(RE.item), ord = !!m0[3], itens = [];
      while (i < L.length) {
        const m = L[i].match(RE.item);
        if (!m || !!m[3] !== ord) break;
        const dentro = Math.min(m[1].length + m[2].length + Math.max(1, Math.min(4, m[4].length)), m[1].length + m[2].length + 4);
        const ls = [m[5]]; i++;
        while (i < L.length) {
          const l = L[i];
          if (vazia(l)) {
            let k = i + 1; while (k < L.length && vazia(L[k])) k++;
            if (k < L.length && L[k].match(/^ */)[0].length >= dentro) { ls.push(''); i++; continue; }
            break;
          }
          const ind = l.match(/^ */)[0].length;
          if (ind >= dentro) { ls.push(l.slice(dentro)); i++; continue; }
          if (RE.item.test(l) || comecaBloco(L, i) || vazia(ls[ls.length - 1])) break;
          ls.push(l.trim()); i++;   // continuação preguiçosa do parágrafo
        }
        let tarefa = ls[0].match(/^\[([ xX])\]\s+/);
        if (tarefa) { avisos.add('listas de tarefas ([ ] e [x]): as caixinhas viraram ☐ e ☑'); ls[0] = (tarefa[1] === ' ' ? '☐ ' : '☑ ') + ls[0].slice(tarefa[0].length); }
        itens.push(blocos(ls));
        // pula linhas vazias entre itens da mesma lista
        let k = i; while (k < L.length && vazia(L[k])) k++;
        if (k < L.length && RE.item.test(L[k]) && L[k].match(RE.item)[1].length <= m0[1].length + 3 && !!L[k].match(RE.item)[3] === ord) i = k;
      }
      return { bloco: { t: 'lista', ord, inicio: m0[3] ? +m0[3] : 1, itens }, i };
    }
    // ---- montagem: cada bloco é uma camada ----
    const H = ['h1', 'h1', 'h2', 'h3', 'h4', 'h4', 'h4'];
    function htmlLista(b) {
      if (b.ord && b.inicio !== 1) avisos.add('lista numerada que não começa em 1: começou em 1');
      const tag = b.ord ? 'ol' : 'ul';
      // como o editor faz ao recuar um item (Tab): a sublista fica logo depois do item, dentro da lista
      return '<' + tag + '>' + b.itens.map(filhos => {
        const txt = [];
        filhos.forEach(f => {
          if (f.t === 'lista') return;
          else if (f.t === 'eq') txt.push('\\[ ' + esc(f.tex) + ' \\]');
          else if (f.t === 'pre') { txt.push(esc(f.txt).replace(/\n/g, '<br>')); avisos.add('bloco de código dentro de item de lista: entrou como texto do item'); }
          else if (f.t === 'tabela' || f.t === 'citacao') { txt.push(trecho(f.t === 'tabela' ? [f.cab, ...f.linhas].map(l => l.join(' | ')).join('\n') : f.filhos.map(x => x.txt || '').join('\n'))); avisos.add('tabela ou citação dentro de item de lista: entrou como texto do item'); }
          else txt.push(trecho(f.txt || ''));
        });
        const li = comMarcas('<li class="fragment">' + (txt.join('<br>') || '<br>') + '</li>');   // antes das sublistas: as marcações são deste item
        return li + filhos.filter(f => f.t === 'lista').map(htmlLista).join('');
      }).join('') + '</' + tag + '>';
    }
    function htmlBloco(b) {
      switch (b.t) {
        case 'h': return '<' + H[b.n] + ' class="fragment">' + (trecho(b.txt) || '<br>') + '</' + H[b.n] + '>';
        case 'p': {
          const t = trecho(b.txt);
          return t ? '<p class="fragment">' + t + '</p>' : '';
        }
        case 'eq': return '<div class="eq fragment">\\[ ' + esc(b.tex) + ' \\]</div>';
        case 'pre': return '<pre class="fragment">' + esc(b.txt) + '</pre>';
        case 'html': return '<div class="linha-objeto fragment"><div class="codigo"><template>\n' + b.txt.replace(/<\/template/gi, '&lt;/template') + '\n</template></div></div>';
        case 'citacao': return b.filhos.map(f => comMarcas(f.t === 'p' || f.t === 'h' ? '<blockquote class="fragment">' + trecho(f.txt) + '</blockquote>' : htmlBloco(f))).join('\n');
        case 'lista': return htmlLista(b);
        case 'tabela': {
          const n = Math.max(b.cab.length, ...b.linhas.map(l => l.length));
          const cel = (tag, c, j) => '<' + tag + (b.alin[j] ? ' class="' + b.alin[j] + '"' : '') + '>' + (trecho(c || '') || '<br>') + '</' + tag + '>';
          const linha = (tag, l) => '<tr>' + Array.from({ length: n }, (_, j) => cel(tag, l[j], j)).join('') + '</tr>';
          return '<div class="linha-objeto fragment"><table class="tabela"><tbody>' + linha('th', b.cab) + b.linhas.map(l => linha('td', l)).join('') + '</tbody></table></div>';
        }
      }
      return '';
    }
    const paginas = [[]];
    blocos(linhas).forEach(b => {
      if (b.t === 'pagina') { if (paginas[paginas.length - 1].length) paginas.push([]); return; }
      if (b.t === 'h' && b.n === 1 && !titulo) titulo = b.txt.replace(/[*_`$\\]/g, '').trim();
      const h = b.t === 'citacao' ? htmlBloco(b) : comMarcas(htmlBloco(b)); if (h) paginas[paginas.length - 1].push(h);
    });
    if (!paginas[paginas.length - 1].length && paginas.length > 1) paginas.pop();
    const usadas = new Set();
    const html = paginas.map((pg, k) => {
      let s = pg.map(h => desfazer(h)).join('\n');
      if (!s) s = '<p><br></p>';
      // notas de rodapé no pé da página da chamada
      const ns = [...s.matchAll(/data-nota="nr-(\d+)"/g)].map(m => +m[1]).filter(n => !usadas.has(n));
      ns.forEach(n => usadas.add(n));
      const notasPg = ns.length ? '\n<div class="notas-rodape">' + ns.map(n => '<p class="nota-rodape" id="nr-' + n + '" data-n="' + n + '">' + desfazer(trecho(notas[ordemNotas[n - 1]])) + '</p>').join('') + '</div>' : '';
      return '<section class="pagina">\n' + s + notasPg + '\n<div class="rodape">' + (k + 1) + '</div>\n</section>';
    }).join('\n');
    return { html: '\n' + html + '\n', titulo, avisos: [...avisos] };
  }
  Strata.markdown = mdParaStrata;

  let mathjaxCarregado;
  function carregarMathJax() {
    if (window.MathJax && window.MathJax.version) return Promise.resolve();
    const ja = document.querySelector('script[src*="mathjax"]');
    return new Promise((ok, falha) => {
      const s = ja || document.createElement('script');
      s.addEventListener('load', ok); s.addEventListener('error', falha);
      if (!ja) { s.src = Strata.mathjax; s.async = true; s.setAttribute('data-strata-temp', ''); document.head.appendChild(s); }
    });
  }

  function iniciar() {
    if (!document.querySelector('main.apostila')) { console.warn('[strata] a página não tem <main class="apostila">'); return; }
    porInterface();
    // Strata Player (<html data-strata="leitor">): só leitura e apresentação, sem o lápis.
    // ?autor abre o mesmo arquivo no Strata Studio, com o editor (menu ☰ → Abrir no Strata Studio)
    const LEITOR = document.documentElement.dataset.strata === 'leitor' && !new URLSearchParams(location.search).has('autor');
    document.body.classList.toggle('strata-leitor', LEITOR);
    // versão do documento: os comentários dos leitores valem para a versão em que foram escritos
    const mainIni = document.querySelector('main.apostila');
    var VERSAO_INICIAL = mainIni.dataset.versao || versaoDe(mainIni);
    // ---------- o que mudou na apostila desde a última vez que se olhou ----------
    // Um MutationObserver anota em contadores as mudanças do <main> (menos o desenho das sobreposições,
    // que é refeito a cada desenho). Assim o desenho, o desfazer, as camadas e o rascunho só refazem o
    // trabalho caro quando o documento mudou, e o desfazer copia só os blocos de topo que mudaram.
    //   tudo: qualquer mudança no <main>; prep: menos as classes que só marcam estado da tela;
    //   cam: o que muda as camadas (nós, classe fragment, data-junto); cab: <head> e atributos do <html>;
    //   porNo: bloco de topo do <main> → valor de "tudo" na última mudança dele (fora as classes de tela).
    const MUDA = { tudo: 0, prep: 0, cam: 0, cab: 0, porNo: new WeakMap(), raiz: mainIni, obs: null, obsCab: null };
    // classes que só marcam estado da tela (seleção, foco, mouse, grupos de âncoras): o desfazer as tira da cópia
    const CLASSES_DE_TELA = new Set(['eq-sel', 'na-selecao', 'da-ferr', 'camada-foco', 'na-camada', 'pairada', 'editando-agora', 'ligada', 'em-grupo', 'no-grupo', 'no-cursor']);
    const ehDesenho = n => n.nodeType === 1 && n.matches('svg.tinta, .tinta-html');
    function blocoDeTopo(n) { while (n && n.parentNode !== MUDA.raiz) n = n.parentNode; return n; }
    function anotarMudancas(recs) {
      for (const r of recs) {
        const t = r.target, el = t.nodeType === 1 ? t : t.parentElement;
        if (el && el.closest('svg.tinta, .tinta-html')) continue;   // desenho das sobreposições
        if (r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every(ehDesenho)) continue;   // svg.tinta criado na página
        let soTela = false, fragmento = false;
        if (r.type === 'attributes' && r.attributeName === 'class') {
          const antes = new Set((r.oldValue || '').split(/\s+/).filter(Boolean)), agora = new Set((t.getAttribute('class') || '').split(/\s+/).filter(Boolean));
          const dif = [...antes].filter(x => !agora.has(x)).concat([...agora].filter(x => !antes.has(x)));
          if (!dif.length) continue;
          soTela = dif.every(x => CLASSES_DE_TELA.has(x)); fragmento = dif.includes('fragment');
        }
        // faixa pintada atrás da fórmula da camada sob o mouse (faixaVisivel): também só estado da tela
        else if (r.type === 'attributes' && r.attributeName === 'style' && t.nodeName === 'svg' && t.parentNode && t.parentNode.nodeName === 'MJX-CONTAINER') soTela = true;
        MUDA.tudo++;
        if (r.type === 'childList' || fragmento || r.attributeName === 'data-junto') MUDA.cam++;
        if (soTela) continue;
        MUDA.prep++;
        const b = blocoDeTopo(t); if (b) MUDA.porNo.set(b, MUDA.tudo);
      }
    }
    MUDA.obs = new MutationObserver(anotarMudancas);
    MUDA.obs.observe(mainIni, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true });
    MUDA.obsCab = new MutationObserver(rs => { MUDA.cab += rs.length; });
    MUDA.obsCab.observe(document.head, { subtree: true, childList: true, characterData: true, attributes: true });
    MUDA.obsCab.observe(document.documentElement, { attributes: true });
    function lerMudancas() { anotarMudancas(MUDA.obs.takeRecords()); MUDA.cab += MUDA.obsCab.takeRecords().length; }
    // mudança que o observador não vê (o conteúdo de um <template> fica fora da árvore)
    function mudouAqui(no) {
      lerMudancas(); MUDA.tudo++; MUDA.prep++; MUDA.cam++;
      const b = blocoDeTopo(no); if (b) MUDA.porNo.set(b, MUDA.tudo);
    }
    const versaoDoBloco = n => MUDA.porNo.get(n) || 0;
    mainIni.querySelectorAll('div.codigo').forEach(b => { const e = rodarCodigo(b); if (e) console.warn('[strata] erro num bloco de código:', e); });
    mathjaxCarregado = carregarMathJax();
    mathjaxCarregado.catch(() => console.warn('[strata] MathJax não carregou (sem internet?)'));

    let IMPORTADO = null;   // documento que veio de um .md (Importar Markdown)
    // (o endereço perde o ?novo ao trocar de modo; o nome sugerido ao salvar usa este valor)
    const NOVO = !LEITOR && new URLSearchParams(location.search).has('novo');
    // Novo documento (?novo): a mesma ferramenta, com uma única página em branco
    if (!LEITOR && new URLSearchParams(location.search).has('novo')) {
      document.querySelector('main.apostila').innerHTML = '<section class="pagina"><p><br></p><div class="rodape">1</div></section>';
      document.title = 'Novo documento';
      // Importar Markdown (menu ☰ → Novo documento ▸): o .md foi lido na outra aba e passado por aqui
      if (new URLSearchParams(location.search).has('md')) {
        let dado = null;
        try { dado = JSON.parse(localStorage.getItem('strata-importar-md')); localStorage.removeItem('strata-importar-md'); } catch (e) { /* sem acesso */ }
        if (dado && typeof dado.texto === 'string') {
          const r = mdParaStrata(dado.texto);
          document.querySelector('main.apostila').innerHTML = r.html;
          // os blocos de código (HTML do .md) rodam aqui: o documento original já rodou os dele antes
          document.querySelectorAll('main.apostila div.codigo').forEach(b => { const e = rodarCodigo(b); if (e) console.warn('[strata] erro num bloco de código:', e); });
          document.title = r.titulo || dado.nome.replace(/\.(md|markdown|mdown|txt)$/i, '');
          IMPORTADO = { nome: dado.nome.replace(/\.(md|markdown|mdown|txt)$/i, '') || 'documento', avisos: r.avisos };
        }
      }
      // o arquivo novo vai ser salvo em outra pasta: os endereços do Strata viram absolutos
      // (no exemplo eles são relativos, ../strata.js, e não achariam nada a partir de Downloads)
      // (numa pasta do computador, como a do pacote offline, ficam relativos: o arquivo novo é salvo junto)
      if (/^https?:$/.test(location.protocol)) {
        document.querySelectorAll('head script[src*="strata.js"], head script[src*="mathjax"]').forEach(e => e.setAttribute('src', e.src));
        document.querySelectorAll('head link[rel="stylesheet"][href*="strata.css"]').forEach(e => e.setAttribute('href', e.href));
      }
    }

    // ---------- modo leitura (padrão) x modo apresentação (?aula) x edição (?editar) ----------
    const MODO_AULA = new URLSearchParams(location.search).has('aula');

    // ---------- modo apresentação: camadas aparecem uma a uma ----------
    // As camadas são recalculadas a cada entrada no modo apresentação, a partir da página
    // como ela está agora (inclusive com edições ainda não salvas).
    const AULA = { passos: [], k: 0 };
    function emAula() { return document.body.classList.contains('aula'); }
    const CAM = { versao: -1, passos: [] };
    function contarCamadas() {
      // sem mudança nas camadas desde a última contagem: a mesma lista (chamada a cada movimento do cursor)
      lerMudancas();
      if (CAM.versao === MUDA.cam) { AULA.passos = CAM.passos; return; }
      const passos = [];
      // agrupa elementos com o mesmo data-junto em uma única camada
      document.querySelectorAll('.apostila .fragment').forEach(el => {
        const j = el.getAttribute('data-junto');
        const ult = passos[passos.length - 1];
        if (j && ult && ult.junto === j) ult.els.push(el);
        else passos.push({ junto: j, els: [el] });
      });
      AULA.passos = CAM.passos = passos; CAM.versao = MUDA.cam;
    }
    function atualizarContador() { document.getElementById('contador').textContent = AULA.k + ' / ' + AULA.passos.length; comAtualizar(); }
    // mostra as k primeiras camadas (k = número da camada atual)
    function mostrarK(k) {
      k = Math.max(0, Math.min(k, AULA.passos.length));
      AULA.passos.forEach((p, i) => p.els.forEach(e => e.classList.toggle('visivel', i < k)));
      AULA.k = k; atualizarContador(); desenharMarcas();
    }
    // mostra as camadas que vêm antes de "alvo" (o alvo, se for camada, fica para a próxima seta)
    function mostrarAte(alvo, incluir) {
      let n = 0;
      AULA.passos.forEach((p, i) => {
        const e = p.els[0];
        const dentro = e === alvo || e.contains(alvo) || alvo.contains(e);
        if ((incluir && dentro) || (!dentro && (alvo.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING))) n = i + 1;
      });
      AULA.passos.forEach((p, i) => p.els.forEach(e => e.classList.toggle('visivel', i < n)));
      AULA.k = n; atualizarContador(); desenharMarcas();
    }
    function prox() {
      if (AULA.k >= AULA.passos.length) return;
      const p = AULA.passos[AULA.k++];
      p.els.forEach(e => e.classList.add('visivel'));
      p.els[p.els.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      atualizarContador(); desenharMarcas(new Set(p.els));
    }
    function ant() {
      if (AULA.k <= 0) return;
      const p = AULA.passos[--AULA.k];
      p.els.forEach(e => e.classList.remove('visivel'));
      const v = AULA.passos[AULA.k - 1];
      if (v) v.els[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      atualizarContador(); desenharMarcas();
    }
    document.addEventListener('keydown', ev => {
      if (!emAula() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.target.closest && ev.target.closest('input, textarea, [contenteditable="true"]')) return;
      if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(ev.key)) { ev.preventDefault(); prox(); }
      else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(ev.key)) { ev.preventDefault(); ant(); }
    });
    document.getElementById('prox').onclick = prox;
    document.getElementById('ant').onclick = ant;
    // usado pelo sumário: mostra todas as camadas até o elemento escolhido
    AULA.ir = alvo => { if (emAula()) mostrarAte(alvo, true); };

    // ---------- troca de modo sem recarregar, mantendo a posição ----------
    const ANCORAS = 'section.pagina p, section.pagina div.eq, section.pagina div.caixa, section.pagina h1, section.pagina h2, section.pagina h3, section.pagina li, section.pagina svg:not(.tinta):not(.tinta-html svg), section.pagina figure, section.pagina table, section.pagina .subtitulo';
    // primeiro bloco visível logo abaixo do topo da janela (descontando a barra de edição)
    function ancoraAtual() {
      const y = (document.body.classList.contains('editando') ? 64 : 0) + 70;
      for (const e of document.querySelectorAll(ANCORAS)) {
        const r = e.getBoundingClientRect();
        if (r.height > 0 && r.bottom > y) return { el: e, topo: r.top };
      }
      return null;
    }
    function restaurar(a) {
      if (!a) return;
      const d = a.el.getBoundingClientRect().top - a.topo;
      if (d) window.scrollTo({ top: window.scrollY + d, behavior: 'instant' });
    }
    function noEcra(e) {
      if (!e || !e.isConnected) return false;
      const r = e.getBoundingClientRect();
      return r.height > 0 && r.bottom > 64 && r.top < window.innerHeight;
    }
    function modoAtual() { return document.body.classList.contains('editando') ? 'edicao' : emAula() ? 'aula' : 'leitura'; }
    var MODO_ANT = null;   // modo de antes: clicar de novo no botão do modo atual volta para ele
    function cursorNoFimDe(el) {
      const sec = el.closest('section.pagina'); if (!sec) return;
      const r = document.createRange();
      if (el.matches('mjx-container')) { const n = el.nextSibling; if (n && n.nodeType === 3 && n.data[0] === '\u200B') r.setStart(n, 1); else r.setStartAfter(el); }
      else {
        // último texto editável dentro da camada (depois de fórmulas e âncoras, o espaço invisível que as segue)
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: t => t.parentElement.closest('mjx-container, .marca, .ancora-camada, .tinta-html') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
        let t = null, x; while ((x = w.nextNode())) t = x;
        if (t) r.setStart(t, t.length); else { r.selectNodeContents(el); r.collapse(false); }
      }
      r.collapse(true);
      sec.focus({ preventScroll: true });
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      if (typeof lerCursor === 'function') lerCursor();
    }
    function mudarModo(novo, inicio) {
      if (novo === 'edicao' && LEITOR) return;   // o Strata Player não edita
      const antes = modoAtual();
      if (novo === antes && !inicio) return;
      if (!inicio) MODO_ANT = antes;
      const a = inicio ? null : ancoraAtual();
      // a camada atual passa de um modo para o outro (apresentação: a última mostrada; leitura: a escolhida;
      // edição: a do ponto de inserção, se estiver na tela)
      const atualAntes = !inicio && COM_PRONTO ? comAtual() : null;
      const camAntes = atualAntes && !(antes === 'edicao' && !noEcra(ED.bloco)) ? atualAntes : null;
      // vindo da edição: as camadas aparecem até o parágrafo do cursor, inclusive (se estiver na tela)
      const cursor = antes === 'edicao' && typeof ED !== 'undefined' && noEcra(ED.bloco) ? ED.bloco : null;
      // vindo da apresentação para a edição: o cursor vai para o fim da última camada exibida
      const ultimaVista = antes === 'aula' && novo === 'edicao' && AULA.k > 0 ? AULA.passos[AULA.k - 1].els.slice().sort((x, y) => x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).pop() : null;
      if (antes === 'edicao') sairEdicao();
      if (antes === 'aula') {
        document.body.classList.remove('aula');
        document.querySelectorAll('.visivel').forEach(e => e.classList.remove('visivel'));
      }
      if (novo === 'edicao') { entrarEdicao(); const h = document.getElementById('barra').offsetHeight; if (h) document.body.style.setProperty('--barra', h + 'px'); }
      if (novo === 'aula') {
        contarCamadas();
        document.body.classList.add('aula');
        const ref = cursor || (a && a.el);
        if (camAntes && camAntes.k > 0) mostrarK(indiceDe(camAntes.el));
        else if (ref) mostrarAte(ref, !!cursor); else { AULA.k = 0; atualizarContador(); }
      }
      document.querySelectorAll('#modos [data-modo]').forEach(b => b.classList.toggle('ativo', b.dataset.modo === novo));
      const qs = [new URLSearchParams(location.search).has('autor') && 'autor', novo === 'aula' && 'aula', novo === 'edicao' && 'editar'].filter(Boolean).join('&');   // ?autor continua no endereço
      try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } catch (e) {}
      desenharMarcas();
      restaurar(a);
      if (ultimaVista && ultimaVista.isConnected) cursorNoFimDe(ultimaVista);
      else if (novo === 'edicao' && antes === 'leitura' && camAntes && camAntes.k > 0) {   // vindo da leitura: o cursor vai para o fim da camada escolhida
        const p = AULA.passos.find(q => q.els.includes(camAntes.el));
        const ult = p && p.els.filter(e => !e.classList.contains('marca')).sort((x, y) => x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).pop();
        if (ult && ult.isConnected) cursorNoFimDe(ult);
      }
      if (novo === 'leitura' && camAntes) COM.sel = camAntes.k > 0 ? camAntes.el : null;
      if (typeof montarSumario === 'function' && SUM.itens) montarSumario();
      comModo();
    }
    document.querySelectorAll('#modos [data-modo]').forEach(b => {
      b.addEventListener('mousedown', e => e.preventDefault());   // não tira o cursor do texto
      b.addEventListener('click', () => {
        const atual = modoAtual(), alvo = b.dataset.modo;
        // edição e apresentação são liga/desliga: desligar volta ao modo anterior
        if (alvo === atual && alvo !== 'leitura') mudarModo(MODO_ANT && MODO_ANT !== atual ? MODO_ANT : 'leitura');
        else mudarModo(alvo);
        b.blur();
      });
    });

    // ---------- sumário no painel lateral (montado sozinho a partir dos títulos) ----------
    const SUM = { itens: [] };
    function textoTitulo(h) {
      const c = h.cloneNode(true);
      c.querySelectorAll('mjx-container').forEach(m => m.replaceWith(m.dataset.tex || ''));
      return c.textContent.replace(/\s+/g, ' ').trim().replace(/[.:]$/, '');
    }
    function montarSumario() {
      if (NUM_OK) numerar();
      const lista = document.getElementById('sum-lista');
      lista.innerHTML = ''; SUM.itens = [];
      document.querySelectorAll('.apostila h1, .apostila h2, .apostila h3').forEach(h => {
        const nivel = +h.tagName[1];
        const t = textoTitulo(h);
        if (!t || (nivel === 3 && !/^Exemplo/i.test(t) && !h.classList.contains('subsecao'))) return;   // dos h3, só os exemplos e as subseções
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = '#'; a.className = 'nivel-' + nivel; a.textContent = (h.dataset.num ? h.dataset.num + ' ' : '') + t;
        a.onclick = ev => { ev.preventDefault(); irPara(h); a.blur(); };
        li.append(a); lista.append(li);
        SUM.itens.push({ h, a });
      });
      marcarAtual();
      comMontouSumario();
    }
    function irPara(h) {
      if (AULA.ir) AULA.ir(h);
      const topo = document.body.classList.contains('editando') ? 110 : 60;
      window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - topo, behavior: 'smooth' });
      if (window.innerWidth < 1500) abrirSumario(false);
    }
    function marcarAtual() {
      let atual = SUM.itens[0];
      for (const it of SUM.itens) if (it.h.getBoundingClientRect().top < 160) atual = it;
      SUM.itens.forEach(it => it.a.classList.toggle('atual', it === atual));
    }
    function abrirSumario(sim) {
      document.body.classList.toggle('sumario-aberto', sim);
      if (sim) comPainelAberto();
      if (COM_PRONTO) setTimeout(() => { comMarcas(); posCaixa(); }, 260);   // o texto pode ter mudado de lugar (painel ao lado, em telas largas)
      try { localStorage.setItem('apostila-sumario', sim ? '1' : '0'); } catch (e) {}
    }
    document.getElementById('b-sumario').onclick = () => abrirSumario(!document.body.classList.contains('sumario-aberto'));
    window.addEventListener('scroll', () => { if (!marcarAtual.t) marcarAtual.t = requestAnimationFrame(() => { marcarAtual.t = 0; marcarAtual(); }); }, { passive: true });
    (() => {
      let pref = null;
      try { pref = localStorage.getItem('apostila-sumario'); } catch (e) {}
      const abrir = window.innerWidth >= 1100 && (pref === null ? (window.innerWidth >= 1500 && !MODO_AULA) : pref === '1');
      document.body.classList.toggle('sumario-aberto', abrir);
    })();
    montarSumario();

    // ---------- modo edição (não precisa editar) ----------
    const ED = { range: null, bloco: null, alvo: null, modo: null, handle: null, sujo: false };
    // marca se há alterações não salvas (mostra o disquete)
    function sujo(v) { ED.sujo = v; document.body.classList.toggle('sujo', v); if (v) histAgendar(); else apagarRascunho(); }
    const $ = id => document.getElementById(id);
    const BLOCOS = 'p, div.eq, div.caixa, h1, h2, h3, h4, h5, h6, pre, blockquote, aside.nota, li, .subtitulo';
    // tabela, vídeo e caixa de ambiente (exemplo, definição, ...) ficam numa linha própria (div.linha-objeto):
    // os pontos antes e depois deles recebem o cursor e as âncoras de camada, como na equação destacada
    const LINHA_OBJ = 'div.linha-objeto';
    const OBJ_LINHA = 'table, div.video, div.codigo, div.ambiente';
    const BLOCOS_L = BLOCOS + ', ' + LINHA_OBJ;
    function embrulharObjetos() {
      let mudou = false;
      document.querySelectorAll('section.pagina table.tabela, section.pagina div.video, section.pagina div.codigo, section.pagina div.ambiente').forEach(t => {
        const pai = t.parentElement;
        if (pai.matches(LINHA_OBJ) || pai.closest('td, th, ' + BLOCOS)) return;
        const d = document.createElement('div'); d.className = 'linha-objeto';
        if (t.classList.contains('fragment')) {   // tabela (ou vídeo) que era camada: a camada passa a ser a linha
          d.classList.add('fragment'); t.classList.remove('fragment', 'visivel', 'camada-foco');
          if (t.dataset.junto) { d.dataset.junto = t.dataset.junto; delete t.dataset.junto; }
          t.querySelectorAll(':scope > .ancora-camada, :scope > tbody > .ancora-camada').forEach(a => a.remove());
        }
        t.before(d); d.append(t); mudou = true;
      });
      // caixa de ambiente cujo primeiro bloco é uma camada: a caixa entra com essa camada (senão ficaria vazia,
      // à mostra desde o início); a camada passa a ser a linha da caixa, com as sobreposições dela
      document.querySelectorAll('section.pagina ' + LINHA_OBJ + ':not(.fragment) > div.ambiente').forEach(a => {
        const L = a.parentElement; if (L.parentElement.closest('.fragment')) return;
        const b0 = [...a.children].find(e => !e.matches('.ancora-camada, .marca')); if (!b0 || !b0.classList.contains('fragment')) return;
        L.classList.add('fragment'); if (b0.dataset.junto) L.dataset.junto = b0.dataset.junto;
        b0.classList.remove('fragment', 'visivel', 'camada-foco'); delete b0.dataset.junto; if (!b0.classList.length) b0.removeAttribute('class');
        b0.querySelectorAll(':scope > .ancora-camada').forEach(x => x.remove());
        [...b0.querySelectorAll('.marca')].filter(m => !m.parentElement.closest('.fragment') || m.parentElement.closest('.fragment') === L).forEach(m => moverSobre(m, L));
        mudou = true;
      });
      return mudou;
    }

    function guardarTex() {
      for (const it of MathJax.startup.document.math) {
        const c = it.typesetRoot; if (!c) continue;
        c.dataset.tex = it.math; c.dataset.display = it.display ? '1' : '0';
        c.setAttribute('contenteditable', 'false');
      }
    }
    async function renderTex(tex, display) {
      const c = await MathJax.tex2svgPromise(tex, { display });
      c.dataset.tex = tex; c.dataset.display = display ? '1' : '0';
      c.setAttribute('contenteditable', 'false');
      return c;
    }
    function avisar(t, ms) {
      // balão logo abaixo da barra (e da barra da ferramenta, se houver)
      const bs = [$('barra'), ...document.querySelectorAll('#barra .barra-ferr:not([hidden]), #barra-tabela:not([hidden])')].filter(e => e && e.offsetParent !== null).map(e => e.getBoundingClientRect().bottom);
      $('aviso').style.top = (bs.length ? Math.max(...bs) : 48) + 10 + 'px';
      $('aviso').textContent = t; clearTimeout(avisar.t); avisar.t = setTimeout(() => $('aviso').textContent = '', ms || 2500); }

    function entrarEdicao() {
      document.body.classList.add('editando');
      try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
      document.querySelectorAll('section.pagina').forEach(s => s.setAttribute('contenteditable', 'true'));
      document.querySelectorAll('section.pagina > .rodape').forEach(r => r.setAttribute('contenteditable', 'false'));   // número da página: automático
      document.querySelectorAll('.apostila .marca').forEach(prepararIcone);
      embrulharObjetos(); numerarPaginas();
      iconesCamada(); garantirPontos();
      montarSumario();
      HIST.atual = null;
    }
    // Fórmulas, âncoras e marcações não são editáveis; sem texto ao lado delas, o navegador
    // não deixa pôr o cursor antes ou depois. No modo edição ganham um espaço invisível (U+200B).
    const ZW = '\u200B';
    // equação destacada no meio de um texto (parágrafo, título, item): no modo edição fica numa linha própria
    // (span.eq-linha, só na edição), com os pontos antes e depois dela nessa linha, como no parágrafo de equação
    function linhasDeEquacao() {
      const camadas = new Set();   // camadas em linha que começam na equação: a camada inteira vira a linha dela
      document.querySelectorAll('section.pagina mjx-container[display="true"]').forEach(m => {
        if (m.closest('.tinta-html, td, th, caption')) return;
        const o = m.closest('span.eq-num') || (m.parentElement.matches('span.eq-cor') ? m.parentElement : m);
        const bl = o.closest(BLOCOS); if (!bl) return;
        const ja = o.parentElement.matches('span.eq-linha');
        const S = o.parentElement.closest('span.fragment');
        // (camada criada no fim da linha de cima, por fora da linha da equação: a âncora fica lá, onde estava o cursor)
        const porFora = ja && S && S.contains(o.parentElement);
        if (S && !porFora && bl.contains(S) && S.querySelector(':scope > .ancora-camada') && nadaAntes(S, o) && !nadaAntes(bl, S)) {
          camadas.add(S); if (ja) o.parentElement.replaceWith(...o.parentElement.childNodes); return;
        }
        if (nadaAntes(bl, o)) { if (ja) o.parentElement.replaceWith(...o.parentElement.childNodes); return; }   // no começo do bloco: a linha já começa nela
        if (ja) return;
        for (const v of [o.previousSibling, o.nextSibling]) if (v && v.nodeType === 3 && !v.data.replace(/\u200B/g, '')) v.remove();   // os pontos vão para dentro da linha
        const w = document.createElement('span'); w.className = 'eq-linha'; o.replaceWith(w); w.append(o);
      });
      document.querySelectorAll('section.pagina span.eq-linha').forEach(w => { if (!w.querySelector('mjx-container[display="true"]')) w.replaceWith(...w.childNodes); });
      document.querySelectorAll('section.pagina span.linha-eq').forEach(S => { if (!camadas.has(S)) S.classList.remove('linha-eq'); });
      camadas.forEach(S => { if (!S.classList.contains('linha-eq')) S.classList.add('linha-eq'); });
    }
    // nada visível antes da equação no bloco (só espaços, âncoras e marcações)?
    function nadaAntes(bl, o) {
      const q = document.createRange(); q.setStart(bl, 0); q.setEndBefore(o.parentElement.matches('span.eq-linha') ? o.parentElement : o);
      const c = q.cloneContents(); c.querySelectorAll('.ancora-camada, .marca').forEach(x => x.remove());
      return !c.textContent.replace(/[\s\u200B]/g, '') && !c.querySelector('mjx-container, img, table, br');
    }
    function tirarLinhasDeEquacao(raiz) {
      raiz.querySelectorAll('span.eq-linha').forEach(w => w.replaceWith(...w.childNodes));
      raiz.querySelectorAll('span.linha-eq').forEach(S => { S.classList.remove('linha-eq'); if (!S.classList.length) S.removeAttribute('class'); });
    }
    function garantirPontos() {
      linhasDeEquacao();
      if (embrulharObjetos()) iconesCamada();
      document.querySelectorAll('section.pagina').forEach(sec => sec.querySelectorAll('mjx-container, .ancora-camada, span.eq-num, ' + LINHA_OBJ + ' > *, img:not(span.figura > img), span.figura').forEach(e => {
        if (!e.parentElement || e.parentElement.closest('mjx-container, .tinta-html')) return;
        if (e.parentElement.closest('span.eq-num')) {   // dentro da equação numerada não há pontos: eles ficam fora dela
          for (const v of [e.previousSibling, e.nextSibling]) if (v && v.nodeType === 3 && !v.data.replace(/\u200B/g, '')) v.remove();
          return;
        }
        if (e.parentElement.matches('table, tbody, thead, tr')) {   // âncora de tabela: texto solto aí vira célula fantasma
          [...e.parentElement.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); }); return;
        }
        const ok = (n, fim) => n && n.nodeType === 3 && (fim ? /[^\s]$/.test(n.data) : /^[^\s]/.test(n.data));
        if (!ok(e.previousSibling, true)) e.before(ZW);
        if (!ok(e.nextSibling, false)) e.after(ZW);
      }));
    }
    // Cursor e espaços invisíveis: para o teclado e o mouse, cada fórmula (ou âncora) é um
    // "caractere" só; os espaços invisíveis ao lado dela não contam.
    const NAO_EDIT = 'mjx-container, .ancora-camada, span.eq-num';   // equação numerada: fórmula + número, um objeto só
    const OBJETOS = 'img, span.figura';   // imagens: um "caractere" só, como as fórmulas
    function itensDoBloco(b) {   // lista plana: caracteres de texto e elementos não editáveis
      const it = [];
      (function rec(n) {
        for (const f of n.childNodes) {
          if (f.nodeType === 3) for (let i = 0; i < f.data.length; i++) it.push({ no: f, i, zw: f.data[i] === ZW });
          else if (f.nodeType === 1) {
            if (f.matches(NAO_EDIT + ', ' + OBJETOS) || (f.matches(OBJ_LINHA) && n.matches(LINHA_OBJ))) it.push({ el: f });
            else if (!f.matches('.tinta-html, svg.tinta, aside.nota, .rodape, .marca')) rec(f);
          }
        }
      })(b);
      // espaços no começo e no fim do bloco não aparecem: contam como invisíveis
      for (let k = 0; k < it.length && !it[k].el && (it[k].zw || /\s/.test(it[k].no.data[it[k].i])); k++) it[k].zw = true;
      for (let k = it.length - 1; k >= 0 && !it[k].el && (it[k].zw || /\s/.test(it[k].no.data[it[k].i])); k--) it[k].zw = true;
      return it;
    }
    const linhaPropria = el => el.matches('mjx-container[display="true"], span.eq-num');
    function inicioDoItem(t) { const r = document.createRange(); if (t.el) r.setStartBefore(t.el); else r.setStart(t.no, t.i); return r; }
    function posicaoNoBloco(it, no, off) {   // índice do primeiro item que fica depois do cursor
      for (let k = 0; k < it.length; k++) { const r = inicioDoItem(it[k]); if (r.comparePoint(no, off) <= 0) return k; }
      return it.length;
    }
    // Quebra de linha no meio dos espaços invisíveis: quando a linha quebra entre dois itens visíveis
    // separados só por invisíveis (âncoras, espaços invisíveis), há dois lugares para o cursor ali, o fim
    // da linha de cima (antes dos invisíveis) e o começo da de baixo (depois deles). As setas e o clique
    // param nos dois, como num texto comum.
    function caixaDoItem(t) {
      if (t.el) return (t.el.matches('mjx-container') && t.el.querySelector('svg') || t.el).getBoundingClientRect();
      const r = document.createRange(); r.setStart(t.no, t.i); r.setEnd(t.no, t.i + 1);
      const rs = r.getClientRects(); return rs[rs.length - 1] || r.getBoundingClientRect();
    }
    function visivelAntes(it, j) { while (j > 0 && it[j - 1].zw) j--; return j; }   // índice logo depois do último visível antes de j
    function visivelDepois(it, j) { while (j < it.length && it[j].zw) j++; return j; }   // índice do primeiro visível a partir de j
    function quebraNosInvisiveis(it, j) {
      const s = visivelAntes(it, j), e = visivelDepois(it, j);
      if (s === e || s === 0 || e >= it.length) return null;
      const A = caixaDoItem(it[s - 1]), D = caixaDoItem(it[e]);
      if (!A.height || !D.height || D.top < A.bottom - 2) return null;
      return { s, e, topo: D.top };
    }
    function porCursor(it, k) {
      const r = document.createRange(), a = it[k - 1], d = it[k];
      if (a && !a.el) r.setStart(a.no, a.i + 1);
      else if (a && a.el) r.setStartAfter(a.el);
      else if (d && !d.el) r.setStart(d.no, d.i);
      else if (d) r.setStartBefore(d.el);
      else return;
      r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    // "células" de um objeto da linha: as da tabela, ou os blocos de texto da caixa do ambiente
    function celulasDe(o) {
      if (o.matches('table')) return [...o.querySelectorAll('td, th')];
      return [...o.querySelectorAll(BLOCOS_L)].filter(e => !e.querySelector(BLOCOS_L) && !e.closest('td, th, aside.nota'));
    }
    // o título do ambiente (Exemplo 1:) e o espaço depois dele: o cursor não para antes deles
    function ehTitulo(t) {
      if (t.el || !t.no.parentElement) return false;
      if (t.no.parentElement.closest('.amb-titulo')) return true;
      const a = t.no.previousSibling; return t.i === 0 && a && a.nodeType === 1 && a.matches('.amb-titulo') && /\s/.test(t.no.data[0]);
    }
    function sairDaTabela(tab, dir) {
      if (tab.parentElement.matches(LINHA_OBJ)) {   // para o ponto logo depois (ou antes) da tabela, na linha dela
        const it = itensDoBloco(tab.parentElement), k = it.findIndex(t => t.el === tab);
        return porCursor(it, dir > 0 ? k + 1 : k);
      }
      let v = dir > 0 ? tab.nextElementSibling : tab.previousElementSibling;
      if (dir > 0 && (!v || v.matches('.rodape'))) { v = document.createElement('p'); v.innerHTML = '<br>'; tab.after(v); sujo(true); }
      if (!v) return;
      const it = itensDoBloco(v);
      it.forEach(t => { if (t.el && t.el.matches('.fragment:not(span) > .ancora-camada')) t.zw = true; });
      if (!it.length) { cursorEm(v); return; }
      let k = dir > 0 ? 0 : it.length;
      if (dir > 0) while (k < it.length && it[k].zw) k++; else while (k > 0 && it[k - 1].zw) k--;
      porCursor(it, k);
    }
    document.addEventListener('keydown', ev => {
      if ((ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
      const r = sel.getRangeAt(0), n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      if (!n || !n.closest('section.pagina') || n.closest(NAO_EDIT + ', span.figura > .legenda')) return;
      const b = n.closest('td, th, caption, ' + BLOCOS_L) || n.closest('section.pagina');   // célula de tabela conta como bloco
      const it = itensDoBloco(b);
      // a âncora de uma camada de linha inteira fica na margem: as setas passam por ela sem parar
      it.forEach(t => { if (t.el && t.el.matches('.fragment:not(span) > .ancora-camada')) t.zw = true; });
      let k = posicaoNoBloco(it, r.startContainer, r.startOffset), pulou = false;
      // saindo da tabela pela última (ou primeira) célula: o navegador deixaria o cursor solto
      // na página, entre a tabela e o bloco vizinho; leva para dentro do bloco vizinho
      const amb = !b.matches('td, th, ' + LINHA_OBJ) && b.closest('div.ambiente');
      if (b.matches('td, th') || (amb && amb.parentElement.matches(LINHA_OBJ))) {
        // (o mesmo na caixa do ambiente: pelo primeiro ou último bloco dela, para os pontos da linha da caixa)
        const tab = amb || b.closest('table'), cels = celulasDe(tab);
        const vz = it.map(t => t.zw || ehTitulo(t));
        const fimDaCel = !it.slice(k).some((t, i) => !vz[k + i]), iniDaCel = !it.slice(0, k).some((t, i) => !vz[i]);
        if (ev.key === 'ArrowRight' && fimDaCel && b === cels[cels.length - 1]) { ev.preventDefault(); sairDaTabela(tab, 1); return; }
        if (ev.key === 'ArrowLeft' && iniDaCel && b === cels[0]) { ev.preventDefault(); sairDaTabela(tab, -1); return; }
      } else if (b.matches(LINHA_OBJ)) {   // nos pontos da linha da tabela (ou da caixa): a seta que encontra o objeto entra nele
        let j = k;
        if (ev.key === 'ArrowRight') { while (j < it.length && it[j].zw) j++; } else { while (j > 0 && it[j - 1].zw) j--; }
        const t = ev.key === 'ArrowRight' ? it[j] : it[j - 1];
        if (t && t.el && t.el.matches('table, div.ambiente')) {
          const cels = celulasDe(t.el); if (!cels.length) return;
          ev.preventDefault();
          const c = ev.key === 'ArrowRight' ? cels[0] : cels[cels.length - 1], ic = itensDoBloco(c);
          if (!ic.length) { cursorEm(c); return; }
          let q = ev.key === 'ArrowRight' ? 0 : ic.length;
          const pula = t => t.zw || ehTitulo(t);   // o título do ambiente não é editável: o cursor fica depois dele
          if (ev.key === 'ArrowRight') while (q < ic.length && pula(ic[q])) q++; else while (q > 0 && ic[q - 1].zw && !ehTitulo(ic[q - 1])) q--;   // pela esquerda, para no fim (mesmo que só haja o título)
          porCursor(ic, q); return;
        }
      } else if (!b.matches('section.pagina')) {   // e o caminho inverso: do bloco vizinho para dentro da tabela
        const viz = ev.key === 'ArrowRight' ? b.nextElementSibling : b.previousElementSibling;
        const borda = ev.key === 'ArrowRight' ? !it.slice(k).some(t => !t.zw) : !it.slice(0, k).some(t => !t.zw);
        if (borda && viz && viz.matches('table')) {
          const cels = viz.querySelectorAll('td, th'); if (!cels.length) return;
          ev.preventDefault();
          const c = ev.key === 'ArrowRight' ? cels[0] : cels[cels.length - 1], ic = itensDoBloco(c);
          if (!ic.length) { cursorEm(c); return; }
          let j = ev.key === 'ArrowRight' ? 0 : ic.length;
          if (ev.key === 'ArrowRight') while (j < ic.length && ic[j].zw) j++; else while (j > 0 && ic[j - 1].zw) j--;
          porCursor(ic, j); return;
        }
      }
      if (ev.key === 'ArrowRight') {
        while (k < it.length && it[k].zw) { k++; pulou = true; }
        if (k >= it.length) { if (pulou) porCursor(it, it.length); return; }
        else if (it[k].el && it[k].el.matches('.ancora-camada')) { ev.preventDefault(); selecionarAncora(it[k].el); return; }
        else if (pulou && it[k].el && linhaPropria(it[k].el) && it.slice(0, k).some(t => !t.zw)) { /* vindo do texto de cima: para antes da equação destacada */ }
        else if (pulou && quebraNosInvisiveis(it, k)) { /* do fim da linha: para no começo da linha de baixo, antes do que vem nela */ }
        else if (it[k].el) {   // equação destacada: para logo depois dela, na linha dela
          k++; pulou = true;
          if (!linhaPropria(it[k - 1].el)) { if (!quebraNosInvisiveis(it, k)) while (k < it.length && it[k].zw) k++; }   // fórmula no fim da linha: para logo depois dela
          else if (k < it.length && it[k].zw) k++;
        }
        else if (pulou) k++;
        else return;
      } else {
        while (k > 0 && it[k - 1].zw) { k--; pulou = true; }
        if (k <= 0) { if (pulou) porCursor(it, 0); return; }   // só invisíveis antes: o navegador vai para a linha anterior
        else if (it[k - 1].el && it[k - 1].el.matches('.ancora-camada')) { ev.preventDefault(); selecionarAncora(it[k - 1].el); return; }
        else if (pulou && quebraNosInvisiveis(it, k)) { /* do começo da linha: para no fim da linha de cima, depois do que vem nela */ }
        else if (it[k - 1].el) { k--; pulou = true; if (!linhaPropria(it[k].el) && !quebraNosInvisiveis(it, k)) while (k > 0 && it[k - 1].zw) k--; }   // fórmula no começo da linha: para logo antes dela
        else if (pulou) k--;
        else return;
      }
      ev.preventDefault(); porCursor(it, k);
    });
    // Setas no fim (ou no começo) de uma página: cada página é editável à parte, e o navegador não passa
    // de uma para a outra. Se a seta não mexeu o cursor, ele vai para o começo da página seguinte
    // (ou para o fim da anterior).
    function pontaDaPagina(sec, fim) {
      const ok = e => !e.matches('.rodape, svg.tinta, .tinta-html, .notas-rodape, aside.nota, script, style');
      if (!fim) { const e = [...sec.querySelectorAll(BLOCOS_L)].find(e => ok(e) && !e.closest('.notas-rodape, .rodape, td, th')); return e; }
      let e = [...sec.children].filter(ok).pop();
      while (e && !e.matches(BLOCOS_L)) e = [...e.children].filter(ok).pop();
      return e;
    }
    document.addEventListener('keydown', ev => {
      if (!/^Arrow(Right|Left|Down|Up)$/.test(ev.key) || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
      const r0 = sel.getRangeAt(0).cloneRange(), sec = noDe(r0.startContainer) && noDe(r0.startContainer).closest('section.pagina');
      if (!sec || noDe(r0.startContainer).closest('td, th, caption, .rodape, .notas-rodape')) return;
      const frente = ev.key === 'ArrowRight' || ev.key === 'ArrowDown';
      setTimeout(() => {
        const s = getSelection(); if (!s.rangeCount) return;
        const r = s.getRangeAt(0);
        if (r.startContainer !== r0.startContainer || r.startOffset !== r0.startOffset) {   // o cursor andou...
          const e = document.createRange(), ini = r0.compareBoundaryPoints(Range.START_TO_START, r) <= 0;
          e.setStart(ini ? r0.startContainer : r.startContainer, ini ? r0.startOffset : r.startOffset);
          e.setEnd(ini ? r.startContainer : r0.startContainer, ini ? r.startOffset : r0.startOffset);
          const c = e.cloneContents();
          if (c.textContent.replace(/\u200B/g, '') || c.querySelector('*:not(:empty), br, img') || r0.commonAncestorContainer === null) return;   // ...de verdade
        }   // só passou por espaços invisíveis: conta como parado
        const pags = [...document.querySelectorAll('section.pagina')], viz = pags[pags.indexOf(sec) + (frente ? 1 : -1)];
        if (!viz) return;
        // só passa de página se o cursor está mesmo na ponta desta (depois/antes de tudo o que tem conteúdo)
        const fora = document.createRange(); fora.selectNodeContents(sec);
        if (frente) fora.setStart(r.startContainer, r.startOffset); else fora.setEnd(r.startContainer, r.startOffset);
        const resto = fora.cloneContents(); resto.querySelectorAll('.rodape, .notas-rodape, svg.tinta, .tinta-html, .ancora-camada').forEach(e => e.remove());
        if (resto.textContent.replace(/[\s\u200B]/g, '') || resto.querySelector('mjx-container, img, table, div.video, div.codigo, div.ambiente, .marca')) return;
        const b = pontaDaPagina(viz, !frente); if (!b) return;
        viz.focus({ preventScroll: true });
        const it = itensDoBloco(b);
        if (!it.length) cursorEm(b); else porCursor(it, frente ? 0 : it.length);
        b.scrollIntoView({ block: 'nearest' });
      }, 0);
    }, true);   // na captura: guarda o cursor antes que os outros tratamentos das setas o mudem
    // cursor num ponto da linha de uma equação destacada (numerada ou não), sem nada entre ele e a borda da linha:
    // 'antes' (só a equação depois dele) ou 'depois' (só a equação antes dele); senão null
    function ladoDaDestacada(r) {
      const n = noDe(r.startContainer), b = n && n.closest('section.pagina div.eq'); if (!b || !r.collapsed) return null;
      const it = itensDoBloco(b), k = posicaoNoBloco(it, r.startContainer, r.startOffset);
      const vazio = t => t.zw || (!t.el && /\s/.test(t.no.data[t.i])) || (t.el && t.el.matches('.fragment:not(span) > .ancora-camada'));
      const dest = t => t && t.el && t.el.matches('mjx-container[display="true"], span.eq-num');
      const antes = it.slice(0, k).filter(t => !vazio(t)), depois = it.slice(k).filter(t => !vazio(t));
      if (!antes.length && dest(depois[0])) return { b, lado: 'antes' };
      if (!depois.length && dest(antes[antes.length - 1])) return { b, lado: 'depois' };
      return null;
    }
    // camada vazia (só a âncora) logo depois de uma equação destacada, com o cursor depois da equação (antes ou
    // depois da âncora): a linha da equação não tem texto; o que se escreve nessa camada vai para um parágrafo abaixo
    function camadaAposDestacada(r) {
      const n = noDe(r.startContainer), b = n && n.closest('section.pagina div.eq'); if (!b || !r.collapsed) return null;
      const f = [...b.children].filter(e => !e.matches('.marca')).pop();
      if (!f || !f.matches('span.fragment') || f.textContent.replace(/[\s\u200B]/g, '') || f.querySelector('mjx-container, img, .marca')) return null;
      const it = itensDoBloco(b), vazio = t => t.zw || (!t.el && /\s/.test(t.no.data[t.i]));
      const k = it.findIndex(t => f.contains(t.el || t.no)), antes = it.slice(0, k < 0 ? it.length : k).filter(t => !vazio(t));
      const eq = antes[antes.length - 1]; if (!eq || !eq.el || !eq.el.matches('mjx-container[display="true"], span.eq-num')) return null;
      const q = document.createRange(); q.setStartAfter(eq.el); if (q.comparePoint(r.startContainer, r.startOffset) < 0) return null;
      return { b, f };
    }
    function camadaParaParagrafo(c, txt) {
      const p = document.createElement('p'); p.className = 'fragment'; if (c.f.dataset.junto) p.dataset.junto = c.f.dataset.junto;
      c.f.remove(); c.b.after(p);
      if (txt) p.textContent = txt; else p.innerHTML = '<br>';
      iconesCamada();
      garantirPontos(); porCursor(itensDoBloco(p), itensDoBloco(p).length);
      sujo(true); desenharMarcas(); return p;
    }
    // texto digitado (ou Enter) nos pontos da linha da tabela (ou da caixa): vai para um parágrafo novo, antes ou depois dela
    document.addEventListener('beforeinput', ev => {
      if (!document.body.classList.contains('editando') || !/^(insertText|insertParagraph|insertLineBreak|insertFromPaste|insertReplacementText)$/.test(ev.inputType)) return;
      const sel = getSelection(); if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0), n = noDe(r.startContainer); if (!n) return;
      if (n.matches('section.pagina') && r.collapsed) {   // cursor solto entre dois blocos da página: o texto vai para um parágrafo novo ali
        ev.preventDefault();
        const p = document.createElement('p'), txt = ev.inputType === 'insertText' || ev.inputType === 'insertReplacementText' ? (ev.data || '') : ev.inputType === 'insertFromPaste' && ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : '';
        if (txt) p.textContent = txt; else p.innerHTML = '<br>';
        let ref = n.childNodes[r.startOffset] || null; if (!ref) ref = n.querySelector(':scope > .notas-rodape, :scope > .rodape');
        n.insertBefore(p, ref);
        const q = document.createRange(); q.selectNodeContents(p); q.collapse(!txt); sel.removeAllRanges(); sel.addRange(q);
        sujo(true); desenharMarcas(); return;
      }
      // texto digitado ao lado da equação destacada: parágrafo normal antes ou depois da linha dela
      const digitou = /^(insertText|insertFromPaste|insertReplacementText)$/.test(ev.inputType);
      const ca = digitou && camadaAposDestacada(r);
      if (ca) {
        ev.preventDefault();
        const txt = ev.inputType === 'insertFromPaste' && ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : (ev.data || '');
        if (txt) camadaParaParagrafo(ca, txt); return;
      }
      const ld = digitou && ladoDaDestacada(r);
      if (ld) {
        ev.preventDefault();
        const txt = ev.inputType === 'insertFromPaste' && ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : (ev.data || '');
        if (!txt) return;
        const p = document.createElement('p'); p.textContent = txt;
        if (ld.lado === 'antes') ld.b.before(p); else ld.b.after(p);
        const q = document.createRange(); q.selectNodeContents(p); q.collapse(false); sel.removeAllRanges(); sel.addRange(q);
        sujo(true); desenharMarcas(); return;
      }
      const L = n.closest(LINHA_OBJ + ', td, th, caption, div.ambiente, div.video, div.codigo'); if (!L || !L.matches(LINHA_OBJ)) return;
      const tab = L.querySelector(':scope > table, :scope > div.ambiente'); if (!tab) return;
      ev.preventDefault();
      const antes = r.comparePoint(tab, 0) > 0;   // cursor antes da tabela
      const p = document.createElement('p');
      if (antes) L.before(p); else L.after(p);
      const txt = ev.inputType === 'insertText' || ev.inputType === 'insertReplacementText' ? (ev.data || '') : ev.inputType === 'insertFromPaste' && ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : '';
      if (txt) p.textContent = txt; else p.innerHTML = '<br>';
      const q = document.createRange(); q.selectNodeContents(p); q.collapse(!!txt ? false : true);
      if (!txt) { sel.removeAllRanges(); sel.addRange(q); } else { sel.removeAllRanges(); sel.addRange(q); }
      sujo(true); desenharMarcas();
    });
    // Del / Backspace: fórmula ou âncora vizinha (pulando os espaços invisíveis) é apagada de uma vez.
    // Fórmula: some. Âncora de marcação: apaga a marcação. Âncora de camada: junta a camada à anterior.
    function apagarItem(el) {
      if (el.matches('span.eq-num')) el.remove();
      else if (el.matches('mjx-container')) {
        const w = el.parentElement; el.remove();
        if (w && w.matches('span.eq-cor') && !w.textContent.replace(/[\s\u200B]/g, '') && !w.querySelector('mjx-container')) w.remove();
      }
      else if (el.matches('.ancora-camada')) { const f = el.parentElement; removerCamada(f); iconesCamada(); focarCamada(null); }
      else if (el.matches(OBJETOS + ', ' + OBJ_LINHA)) {   // imagem, tabela, vídeo, caixa: some inteiro, como a equação destacada
        const L = el.parentElement; el.remove();
        if (L && L.matches(LINHA_OBJ) && !L.querySelector(':scope > :is(' + OBJ_LINHA + ', ' + OBJETOS + ')')) apagarItem.novo = linhaParaParagrafo(L);
      }
      sujo(true); desenharMarcas();
    }
    // linha de objeto que ficou sem o objeto: vira um parágrafo (com as âncoras que estavam nela)
    function linhaParaParagrafo(L) {
      const p = document.createElement('p');
      for (const n of [...L.childNodes]) {
        if (n.nodeType === 3 ? !n.data.replace(/[\s\u200B]/g, '') : n.matches('.fragment:not(span) > .ancora-camada')) continue;
        p.append(n);
      }
      if (!p.childNodes.length) p.innerHTML = '<br>';
      if (L.classList.contains('fragment')) { p.classList.add('fragment'); if (L.dataset.junto) p.dataset.junto = L.dataset.junto; }
      L.replaceWith(p); iconesCamada();
      return p;
    }
    document.addEventListener('keydown', ev => {
      if ((ev.key !== 'Backspace' && ev.key !== 'Delete') || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      if (ev.target.closest && ev.target.closest('input, textarea')) return;
      const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
      const r = sel.getRangeAt(0), n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      if (!n || !n.closest('section.pagina') || n.closest(NAO_EDIT + ', span.figura > .legenda')) return;
      const b = n.closest('td, th, caption, ' + BLOCOS_L) || n.closest('section.pagina');
      let it = itensDoBloco(b), k = posicaoNoBloco(it, r.startContainer, r.startOffset), k0 = k;
      // no começo da caixa do ambiente (depois do título) ou no fim dela: não junta com o que está fora
      const amb = !b.matches('td, th, ' + LINHA_OBJ) && b.closest('div.ambiente');
      if (amb && amb.parentElement.matches(LINHA_OBJ)) {
        const cels = celulasDe(amb), vz = it.map(t => t.zw || ehTitulo(t));
        if (ev.key === 'Backspace' && b === cels[0] && !it.slice(0, k).some((t, i) => !vz[i])) { ev.preventDefault(); return; }
        if (ev.key === 'Delete' && b === cels[cels.length - 1] && !it.slice(k).some((t, i) => !vz[k + i])) { ev.preventDefault(); return; }
      }
      // na borda de um bloco vizinho à linha de uma tabela: o navegador juntaria o bloco à linha da tabela
      if (b.matches(BLOCOS) && !b.closest('td, th')) {
        const viz = ev.key === 'Backspace' ? b.previousElementSibling : b.nextElementSibling;
        const borda = ev.key === 'Backspace' ? !it.slice(0, k).some(t => !t.zw) : !it.slice(k).some(t => !t.zw);
        if (borda && viz && viz.matches(LINHA_OBJ)) {
          ev.preventDefault();
          const vazio = !it.some(t => !t.zw) && !b.querySelector('img, table');
          if (vazio) { b.remove(); sujo(true); }
          const iv = itensDoBloco(viz);
          porCursor(iv, ev.key === 'Backspace' ? iv.length : 0);
          return;
        }
      }
      if (b.matches(LINHA_OBJ) && (ev.key === 'Backspace' ? !it.slice(0, k).some(t => !t.zw) : !it.slice(k).some(t => !t.zw))) { ev.preventDefault(); return; }
      if (ev.key === 'Backspace') {
        while (k > 0 && it[k - 1].zw) k--;
        if (k > 0 && it[k - 1].el) {
          ev.preventDefault();
          const el = it[k - 1].el, depois = it[k0] || null;
          apagarItem.novo = null; apagarItem(el);
          if (!b.isConnected && apagarItem.novo) { cursorEm(apagarItem.novo); return; }
          it = itensDoBloco(b); const j = depois ? it.indexOf(it.find(t => t.el ? t.el === depois.el : t.no === depois.no && t.i === depois.i)) : -1;
          if (b.isConnected) porCursor(it, j >= 0 ? j : Math.min(k - 1, it.length));
          return;
        }
        if (k !== k0) porCursor(it, k);   // só espaços invisíveis antes: o Backspace age no que vem antes deles
      } else {
        while (k < it.length && it[k].zw) k++;
        if (k < it.length && it[k].el) {
          ev.preventDefault();
          const antes = it[k0 - 1] || null;
          apagarItem.novo = null; apagarItem(it[k].el);
          if (!b.isConnected && apagarItem.novo) { cursorEm(apagarItem.novo); return; }
          it = itensDoBloco(b); const j = antes ? it.findIndex(t => t.el ? t.el === antes.el : t.no === antes.no && t.i === antes.i) + 1 : 0;
          if (b.isConnected) porCursor(it, Math.max(j, 0));
          return;
        }
        if (k !== k0) porCursor(it, k);
      }
    });
    // clicar à direita de uma fórmula no fim da linha: o cursor vai para depois dela
    document.addEventListener('mouseup', ev => {
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo') || ev.button !== 0) return;
      setTimeout(() => {
        const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
        const r = sel.getRangeAt(0), n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
        if (!n || !n.closest('section.pagina') || n.closest(NAO_EDIT + ', span.figura > .legenda')) return;
        const b = n.closest('td, th, caption, ' + BLOCOS_L) || n.closest('section.pagina');
        const it = itensDoBloco(b);
        it.forEach(t => { if (t.el && t.el.matches('.fragment:not(span) > .ancora-camada')) t.zw = true; });   // como nas setas
        let k = posicaoNoBloco(it, r.startContainer, r.startOffset);
        // clique no fim de uma linha que quebra nos invisíveis: o navegador pode pôr o cursor depois deles, que
        // aparece no começo da linha de baixo; fica na linha clicada
        const qb = quebraNosInvisiveis(it, k);
        if (qb) { const j = ev.clientY < qb.topo ? qb.s : qb.e; if (j !== k) porCursor(it, j); if (j === qb.s) return; k = j; }
        while (k < it.length && it[k].zw) k++;
        // pula a fórmula (e âncoras coladas nela) que estiverem à esquerda do ponto clicado, na mesma linha
        let mudou = false;
        while (k < it.length && (it[k].el || it[k].zw)) {
          if (it[k].zw) { k++; continue; }
          const alvo = it[k].el.matches('mjx-container') ? (it[k].el.querySelector('svg') || it[k].el) : it[k].el;
          const q = alvo.getBoundingClientRect();
          if (ev.clientX > q.right && ev.clientY >= q.top - 4 && ev.clientY <= q.bottom + 4) { k++; mudou = true; } else break;
        }
        if (mudou) { while (k < it.length && it[k].zw) k++; porCursor(it, k); }
      }, 0);
    });
    function tirarPontos() {
      document.querySelectorAll('section.pagina').forEach(sec => {
        const w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT), lixo = [];
        for (let n; (n = w.nextNode());) if (n.data.includes(ZW)) { n.data = n.data.replace(/\u200B/g, ''); if (!n.data) lixo.push(n); }
        lixo.forEach(n => n.remove());
      });
    }
    function sairEdicao() {
      fecharFerr();
      document.querySelectorAll('.apostila .marca').forEach(m => { m.removeAttribute('contenteditable'); m.innerHTML = ''; });
      tirarIconesCamada(); tirarPontos(); tirarLinhasDeEquacao(document);
      document.body.classList.remove('editando');
      document.querySelectorAll('section.pagina').forEach(s => s.removeAttribute('contenteditable'));
      $('editor-eq').hidden = true;
      montarSumario();
    }

    // posição atual do cursor dentro da apostila
    document.addEventListener('selectionchange', () => {
      if (!document.body.classList.contains('editando')) return;
      const sel = getSelection(); if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      if (!n || !n.closest('section.pagina') || n.closest('#editor-eq')) return;
      ED.range = r.cloneRange();
      ED.bloco = n.closest(BLOCOS_L) || null;
      // âncora selecionada (clique, setas ou Shift+setas): a camada dela fica em destaque
      const aSel = ancoraNaSelecao(r);
      if (aSel) { if (CAMADA_SEL !== aSel.parentElement) focarCamada(aSel.parentElement); }
      else if (CAMADA_SEL) focarCamada(null);
    });
    document.addEventListener('input', e => {
      if (!(e.target.closest && e.target.closest('section.pagina'))) return;
      if (!/^(format|insertLink|insertOrderedList|insertUnorderedList)/.test(e.inputType || '')) histTexto();
      sujo(true);
      clearTimeout(montarSumario.t); montarSumario.t = setTimeout(montarSumario, 600);
      clearTimeout(desenharMarcas.t); desenharMarcas.t = setTimeout(() => desenharMarcas(), 150);
    });

    // barra: mousedown não tira o cursor do texto
    document.querySelectorAll('#barra button').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); lerCursor(); }));
    // lê o cursor agora (o selectionchange chega atrasado quando se digita rápido)
    function lerCursor() {
      const sel = getSelection(); if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0), n = noDe(r.startContainer);
      if (!n || !n.closest('section.pagina') || n.closest('#editor-eq')) return;
      ED.range = r.cloneRange(); ED.bloco = n.closest(BLOCOS_L) || null;
    }

    // destaque colorido: envolve a seleção; clicar de novo na mesma cor remove, em outra cor troca
    // cor do texto: envolve a seleção; a mesma cor de novo remove, outra cor troca
    const CORES = ['cor-preto', 'cor-azul', 'rotulo', 'cor-vermelho', 'cor-verde', 'cor-roxo'];
    function aplicarCor(cor) {   // e lembra a cor usada no estilo do bloco (o ícone do estilo mostra essa cor)
      const k = chaveEstiloCursor();
      try { return aplicarCorX(cor); } finally { if (k) { lembrar('strata-cor-estilo-' + k, cor); pintarIconesCor(); } }
    }
    function aplicarCorX(cor) {
      const sel = getSelection(); if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      if (!n || !n.closest('section.pagina')) return avisar('Selecione o texto');
      const span = n && n.closest(CORES.map(c => 'span.' + c).join(', '));
      // várias células da tabela: a cor vale para o conteúdo de cada uma (sem atravessar a estrutura)
      const xs = !r.collapsed && celulasDaSelecao();
      if (xs && xs.lista.length > 1) {
        const SEL = CORES.map(c => 'span.' + c).join(', ');
        const so = c => { const f = [...c.childNodes].filter(k => !(k.nodeType === 3 && !k.data.replace(/[\s\u200B]/g, ''))); return f.length === 1 && f[0].nodeType === 1 && f[0].matches('span.' + cor); };
        const tirar = xs.lista.every(so);
        xs.lista.forEach(c => {
          c.querySelectorAll(SEL).forEach(x => x.replaceWith(...x.childNodes));
          if (tirar || !c.textContent.replace(/[\s\u200B]/g, '') && !c.querySelector('mjx-container')) return;
          const sp = document.createElement('span'); sp.className = cor;
          const nos = [...c.childNodes]; while (nos.length && nos[nos.length - 1].nodeName === 'BR') nos.pop();
          nos[0] ? nos[0].before(sp) : c.append(sp); sp.append(...nos);
        });
        const L = xs.lista; selecionarCelulas(L[0], L[L.length - 1]); sujo(true); return;
      }
      if (r.collapsed) {   // sem seleção: a cor vale para o que for digitado a partir do cursor
        let ponto = r; const mesma = span && span.classList.contains(cor);   // a mesma cor de novo: volta à cor do bloco
        if (span) {        // divide o trecho colorido no cursor e para entre as duas partes
          const resto = document.createRange(); resto.setStart(r.startContainer, r.startOffset); resto.setEnd(span, span.childNodes.length);
          const frag = resto.extractContents(), dir = span.cloneNode(false); dir.append(frag);
          if (dir.textContent.replace(/\u200B/g, '') || dir.querySelector('mjx-container')) span.after(dir);
          ponto = document.createRange(); ponto.setStartAfter(span); ponto.collapse(true);
          if (!span.textContent.replace(/\u200B/g, '') && !span.querySelector('mjx-container')) span.remove();
        }
        const zw = document.createTextNode('\u200B');
        const s = document.createElement('span'); s.className = cor; s.append(zw); ponto.insertNode(s);
        if (mesma || getComputedStyle(s).color === getComputedStyle(s.parentElement).color) s.replaceWith(zw);   // já é a cor do bloco: sem span
        const c = document.createRange(); c.setStart(zw, 1); c.collapse(true); sel.removeAllRanges(); sel.addRange(c);
        sujo(true); return;
      }
      if (span && span.contains(r.endContainer)) {
        const mesma = span.classList.contains(cor);
        const tem = f => f.textContent.replace(/[\s\u200B]/g, '') || f.querySelector('mjx-container');
        const dir = document.createRange(); dir.setStart(r.endContainer, r.endOffset); dir.setEnd(span, span.childNodes.length);
        const esq = document.createRange(); esq.setStart(span, 0); esq.setEnd(r.startContainer, r.startOffset);
        if (!tem(esq.cloneContents()) && !tem(dir.cloneContents())) {   // seleção cobre o trecho todo
          if (mesma) span.replaceWith(...span.childNodes);
          else { CORES.forEach(c => span.classList.remove(c)); span.classList.add(cor); }
          sujo(true); return;
        }
        // só parte do trecho: divide em antes / selecionado / depois
        const D = span.cloneNode(false); D.append(dir.extractContents());
        const meio = r.extractContents(), nos = [...meio.childNodes];
        let M = meio;
        if (!mesma) { M = span.cloneNode(false); CORES.forEach(c => M.classList.remove(c)); M.classList.add(cor); M.append(meio); }
        const fim = document.createTextNode('');
        span.after(fim); fim.before(M); if (tem(D)) fim.before(D);
        const alvo = mesma ? nos : [M];
        if (!tem(span)) span.remove();
        fim.remove();
        if (alvo.length) { const c = document.createRange(); c.setStartBefore(alvo[0]); c.setEndAfter(alvo[alvo.length - 1]); sel.removeAllRanges(); sel.addRange(c); }
        sujo(true); return;
      }
      if (r.collapsed) return avisar('Selecione o texto');
      const s = document.createElement('span'); s.className = cor;
      s.append(r.extractContents()); r.insertNode(s); sujo(true);
    }
    // menus da barra (combo): o botão principal repete a última escolha
    function lembrar(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function combo(id, escolher) {
      const c = $(id), menu = c.querySelector('.combo-menu');
      c.querySelector('.combo-seta').onclick = () => { const ab = menu.hidden; document.querySelectorAll('.combo-menu').forEach(m => m.hidden = true); menu.hidden = !ab; };
      menu.querySelectorAll('button').forEach(b => b.onclick = () => { menu.hidden = true; escolher(b); });
    }
    document.addEventListener('mousedown', e => { if (!(e.target.closest && e.target.closest('.combo'))) document.querySelectorAll('.combo-menu').forEach(m => m.hidden = true); });
    const COR = { atual: CORES.includes(lembrar('apostila-cor')) ? lembrar('apostila-cor') : 'cor-preto' };
    function mostrarCor() {
      const b = document.querySelector('#c-cor .combo-menu [data-cor="' + COR.atual + '"]');
      $('b-cor').style.setProperty('--c', b.style.getPropertyValue('--c'));
      $('b-cor').title = 'Cor do texto: ' + b.textContent.toLowerCase() + ' (clique de novo na mesma cor para remover)';
      document.querySelectorAll('#c-cor .combo-menu button').forEach(x => x.classList.toggle('ativo', x === b));
    }
    $('b-cor').onclick = () => aplicarCor(COR.atual);
    // texto novo: num bloco vazio, o que se digita entra com a cor da barra (se for diferente da do bloco)
    document.addEventListener('beforeinput', ev => {
      if (ev.inputType !== 'insertText' || !ev.data || !document.body.classList.contains('editando')) return;
      const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
      const r = sel.getRangeAt(0), n = noDe(r.startContainer); if (!n || !n.closest('section.pagina') || n.closest(CORES.map(c => 'span.' + c).join(', ') + ', mjx-container, .amb-titulo')) return;
      const b = n.closest(BLOCOS); if (!b || b.textContent.replace(/[\s\u200B]/g, '') || b.querySelector('mjx-container, img, .marca')) return;
      const s = document.createElement('span'); s.className = COR.atual; s.textContent = '\u200B'; r.insertNode(s);
      if (getComputedStyle(s).color === getComputedStyle(b).color) { s.remove(); return; }
      ev.preventDefault(); s.textContent = ev.data;
      const q = document.createRange(); q.setStart(s.firstChild, ev.data.length); q.collapse(true); sel.removeAllRanges(); sel.addRange(q);
      sujo(true);
    }, true);
    combo('c-cor', b => { COR.atual = b.dataset.cor; lembrar('apostila-cor', COR.atual); mostrarCor(); aplicarCor(COR.atual); });
    mostrarCor();
    // Q.E.D. apagado pelo teclado: tira o resto (camada e linha)
    document.addEventListener('input', e => {
      if (!(e.target.closest && e.target.closest('section.pagina'))) return;
      let mudou = false;
      document.querySelectorAll('.apostila .fim-exemplo').forEach(q => { if (!q.textContent.includes('◼')) { q.remove(); mudou = true; } });
      if (mudou) { contarCamadas(); iconesCamada(); desenharMarcas(); }
    });
    // Q.E.D.: ◼ no fim do bloco atual, numa camada própria (clicar de novo no mesmo bloco tira)
    $('b-qed').onclick = () => {
      const b = ED.bloco; if (!b) return avisar('Clique no bloco em que o exemplo termina');
      const ja = b.querySelector(':scope > .fim-exemplo');
      if (ja) ja.remove();
      else { const q = document.createElement('span'); q.className = 'fragment fim-exemplo'; q.textContent = '◼'; b.append(q); }
      contarCamadas(); iconesCamada(); sujo(true); desenharMarcas();
    };
    $('b-nota').onclick = () => {
      if (!ED.bloco) return avisar('Clique num parágrafo');
      const a = document.createElement('aside'); a.className = 'nota'; a.textContent = '*:\u00a0';
      ED.bloco.before(a); sujo(true);
      const r = document.createRange(); r.selectNodeContents(a); r.collapse(false);
      getSelection().removeAllRanges(); getSelection().addRange(r);
    };
    $('b-inline').onclick = () => { if (!ED.range) return avisar('Clique no texto'); abrirEditor(null, 'inline', '', false); };
    $('b-display').onclick = () => { if (!ED.bloco) return avisar('Clique num parágrafo'); abrirEditor(null, 'bloco', '', true); };

    // editor de fórmulas
    // cor de uma fórmula: o span.eq-cor em volta dela (sem span = preto, o padrão)
    const CORES_EQ = [...document.querySelectorAll('#ee-cores .ee-cor')].map(b => b.dataset.cor);
    function corDaFormula(c) { const p = c && c.parentElement; return p && p.matches('span.eq-cor') ? (CORES_EQ.find(k => p.classList.contains(k)) || 'cor-preto') : 'cor-preto'; }
    function mostrarCorEq() { document.querySelectorAll('#ee-cores .ee-cor').forEach(b => b.classList.toggle('ativo', b.dataset.cor === ED.cor)); $('ee-previa').style.color = corDeProva(w => { const x = document.createElement('span'); x.className = ED.cor; x.textContent = 'x'; w.append(x); return x; }); }
    document.querySelectorAll('#ee-cores .ee-cor').forEach(b => { b.addEventListener('mousedown', e => e.preventDefault()); b.onclick = () => { ED.cor = b.dataset.cor; mostrarCorEq(); }; });
    function pintarFormula(c, cor) {
      const p = c.parentElement, tem = p && p.matches('span.eq-cor');
      if (cor === 'cor-preto') { if (tem) p.replaceWith(...p.childNodes); return; }
      if (tem) { CORES_EQ.forEach(k => p.classList.remove(k)); p.classList.add(cor); return; }
      const s = document.createElement('span'); s.className = 'eq-cor ' + cor; c.replaceWith(s); s.append(c);
    }
    function abrirEditor(alvo, modo, tex, display) {
      ED.alvo = alvo; ED.modo = modo; ED.cor = corDaFormula(alvo); mostrarCorEq();
      const en = alvo && alvo.closest('span.eq-num');
      $('ee-num').checked = !!en; $('ee-label').value = en ? en.id : labelAleatorio('eq'); $('ee-label-l').hidden = true;
      $('ee-tex').value = tex; $('ee-display').checked = display; $('ee-num-l').hidden = !display;
      $('ee-remover').style.display = alvo ? '' : 'none';
      $('editor-eq').hidden = false; previa(); $('ee-tex').focus();
    }
    async function previa() {
      const t = $('ee-tex').value.trim();
      $('ee-previa').innerHTML = '';
      if (!t) return;
      try {
        const c = await MathJax.tex2svgPromise(t, { display: $('ee-display').checked });
        c.style.color = 'inherit'; $('ee-previa').append(c);
      } catch (e) { $('ee-previa').textContent = 'Erro: ' + e.message; }
    }
    $('ee-tex').addEventListener('input', () => { clearTimeout(previa.t); previa.t = setTimeout(previa, 250); });
    $('ee-display').onchange = () => { $('ee-num-l').hidden = !$('ee-display').checked; previa(); };
    $('ee-label').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('ee-aplicar').click(); } else if (e.key === 'Escape') { e.preventDefault(); $('ee-cancelar').click(); } });
    $('ee-cancelar').onclick = () => { $('editor-eq').hidden = true; voltarAoTexto(); };
    $('ee-remover').onclick = () => {
      let pai = ED.alvo.parentElement; ED.alvo.remove();
      if (pai.matches('span.eq-cor') && !pai.textContent.replace(/[\s\u200B]/g, '')) { const q = pai.parentElement; pai.remove(); pai = q; }
      if (pai.matches('span.eq-num') && !pai.querySelector('mjx-container')) { const q = pai.parentElement; pai.remove(); pai = q; }
      if (pai.matches('div.eq') && !pai.textContent.trim() && !pai.querySelector('mjx-container')) pai.remove();
      sujo(true); $('editor-eq').hidden = true;
    };
    $('ee-aplicar').onclick = async () => {
      const t = $('ee-tex').value.trim(); if (!t) return;
      const numerada = $('ee-display').checked && $('ee-num').checked, lab = numerada ? limparLabel($('ee-label').value) : '';
      const en0 = ED.alvo && ED.alvo.closest('span.eq-num');
      if (numerada) { const erro = erroLabel(lab, en0); if (erro) return avisar(erro); }
      const c = await renderTex(t, $('ee-display').checked);
      if (ED.alvo) ED.alvo.replaceWith(c);
      else if (ED.modo === 'inline') { ED.range.collapse(false); ED.range.insertNode(c); }
      else { const d = document.createElement('div'); d.className = 'eq'; d.append(c); ED.bloco.after(d); }
      pintarFormula(c, ED.cor || 'cor-preto');
      numerarFormula(c, numerada ? lab : null);
      sujo(true); $('editor-eq').hidden = true; montarSumario(); desenharMarcas();
      cursorAposFormula(c);
    };
    // depois de aplicar a fórmula, o cursor volta ao texto, logo depois dela
    function cursorAposFormula(c) {
      const el = c.closest('span.eq-num') || (c.parentElement && c.parentElement.matches('span.eq-cor') ? c.parentElement : c);   // numerada: depois do número
      const sec = el.closest('section.pagina'); if (!sec) return;
      sec.focus({ preventScroll: true });
      const r = document.createRange(), n = el.nextSibling;
      if (n && n.nodeType === 3 && n.data[0] === ZW) r.setStart(n, 1); else r.setStartAfter(el);
      r.collapse(true); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
    function voltarAoTexto() {
      const r = ED.range; if (!r || !r.startContainer.isConnected) return;
      const sec = noDe(r.startContainer).closest('section.pagina'); if (!sec) return;
      sec.focus({ preventScroll: true });
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
    $('ee-tex').addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); document.execCommand('insertText', false, '\n'); }
      else if (e.key === 'Enter') { e.preventDefault(); $('ee-aplicar').click(); }
      if (e.key === 'Escape') $('ee-cancelar').click();
    });
    document.addEventListener('click', e => {
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const c = e.target.closest && e.target.closest('section.pagina mjx-container');
      if (!c) return;
      e.preventDefault();
      const r = document.createRange(); r.selectNode(c);
      getSelection().removeAllRanges(); getSelection().addRange(r);
    });
    document.addEventListener('dblclick', e => {
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const c = e.target.closest && e.target.closest('section.pagina mjx-container');
      if (!c) return;
      e.preventDefault();
      abrirEditor(c, null, c.dataset.tex || '', c.dataset.display === '1');
    });
    // fórmulas dentro da seleção ficam destacadas
    // (só olha dentro da seleção e nos que já estavam marcados: o cursor anda sem percorrer todas as fórmulas)
    document.addEventListener('selectionchange', () => {
      const sel = getSelection(), r = sel.rangeCount && !sel.isCollapsed && document.body.classList.contains('editando') ? sel.getRangeAt(0) : null;
      const ca = r && r.commonAncestorContainer, raiz = ca && (ca.nodeType === 1 ? ca : ca.parentElement);
      const marcar = (seletor, classe) => {
        const dentro = new Set();
        if (raiz) {
          raiz.querySelectorAll(seletor).forEach(c => { if (r.intersectsNode(c)) dentro.add(c); });
          for (let e = raiz; e; e = e.parentElement) if (e.matches(seletor) && r.intersectsNode(e)) dentro.add(e);
        }
        document.querySelectorAll(seletor.split(', ').map(x => x + '.' + classe).join(', ')).forEach(c => { if (!dentro.has(c)) c.classList.remove(classe); });
        dentro.forEach(c => { if (!c.classList.contains(classe)) c.classList.add(classe); });
      };
      marcar('.apostila mjx-container', 'eq-sel');
      marcar('.apostila .marca, .apostila .ancora-camada', 'na-selecao');
    });
    // clicar numa área vazia da página fecha os diálogos (equação, marcação) sem salvar
    const VAZIO = 'section.pagina, main.apostila, body, html';
    document.addEventListener('mousedown', ev => {
      if (!document.body.classList.contains('editando') || !(ev.target.matches && ev.target.matches(VAZIO))) return;
      let fechou = false;
      if (!$('editor-eq').hidden) { $('editor-eq').hidden = true; fechou = true; }
      if (fechou) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);
    // clicar abaixo do último bloco da página põe o cursor no fim dele (numa página vazia, cria um parágrafo);
    // Enter no fim de uma equação ou título cria um parágrafo comum (não uma cópia da equação)
    function cursorEm(el) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); }
    function novoParagrafo(depois, enter) { const p = document.createElement('p'); p.innerHTML = '<br>'; if (enter && ED.enterCamada) p.className = 'fragment'; depois.after(p); cursorEm(p); sujo(true); if (enter && ED.enterCamada) iconesCamada(); return p; }
    document.addEventListener('mousedown', ev => {
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const sec = ev.target;
      if (!(sec.matches && sec.matches('section.pagina'))) return;
      const blocos = [...sec.children].filter(e => !e.matches('.rodape, svg.tinta, .tinta-html, aside.nota'));
      const ult = blocos[blocos.length - 1];
      if (ult && ev.clientY < ult.getBoundingClientRect().bottom) return;
      ev.preventDefault();
      // abaixo do último bloco: o cursor vai para o fim dele (numa tabela ou caixa, para o ponto depois dela)
      if (ult) { const b = pontaDaPagina(sec, true) || ult; const it = itensDoBloco(b); sec.focus({ preventScroll: true }); if (!it.length) cursorEm(b); else porCursor(it, it.length); return; }
      const p = document.createElement('p'); p.innerHTML = '<br>'; sec.prepend(p); cursorEm(p); sujo(true);
    });
    document.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      if (!(ev.target.closest && ev.target.closest('section.pagina'))) return; // Enter no editor de fórmula não é Enter no texto
      const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
      const r = sel.getRangeAt(0), n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      // Enter depois do ◼ (Q.E.D.): o exemplo acabou, vem um parágrafo comum (e não outra linha de equação)
      const bq = n && n.closest(BLOCOS_L), fe = bq && bq.querySelector('.fim-exemplo');
      if (fe) {
        const q = document.createRange(); q.setStartBefore(fe);
        if (fe.compareDocumentPosition(r.startContainer) & Node.DOCUMENT_POSITION_PRECEDING) q.collapse(true); else q.setEnd(r.startContainer, r.startOffset);
        if (q.toString().includes('◼')) { ev.preventDefault(); novoParagrafo(bq, true); desenharMarcas(); return; }
      }
      const b = n && n.closest('section.pagina div.eq, section.pagina h1, section.pagina h2, section.pagina h3, section.pagina .subtitulo');
      if (!b) return;
      // Enter no ponto antes da equação destacada: parágrafo vazio em cima, o cursor fica antes dela
      const ca = camadaAposDestacada(r);
      if (ca) { ev.preventDefault(); camadaParaParagrafo(ca, ''); return; }   // Enter antes ou depois da âncora: a camada vira o parágrafo de baixo
      const ld = ladoDaDestacada(r);
      if (ld && ld.lado === 'antes') { ev.preventDefault(); const p = document.createElement('p'); p.innerHTML = '<br>'; b.before(p); sujo(true); desenharMarcas(); return; }
      const pos = document.createRange(); pos.setStart(r.startContainer, r.startOffset); pos.setEnd(b, b.childNodes.length);
      const resto = pos.cloneContents(); resto.querySelectorAll('.fim-exemplo, .marca, .ancora-camada').forEach(x => x.remove());
      if (resto.textContent.replace(/[\s\u200B]/g, '') || resto.querySelector('mjx-container')) return;
      ev.preventDefault();
      // linha de igualdades: Enter no fim cria a próxima linha; numa linha vazia, ela vira parágrafo
      if (b.matches('div.eq.passo')) {
        const vazia = !b.textContent.replace(/[\s\u200B]/g, '') && !b.querySelector('mjx-container, .marca');
        if (vazia) { const p = trocarTag(b, 'p'); p.classList.remove('eq', 'passo'); if (!p.classList.length) p.removeAttribute('class'); p.innerHTML = '<br>'; cursorEm(p); sujo(true); iconesCamada(); return; }
        const d = document.createElement('div'); d.className = 'eq passo' + (ED.enterCamada ? ' fragment' : ''); d.innerHTML = '<br>'; b.after(d); cursorEm(d); sujo(true); if (ED.enterCamada) iconesCamada(); return;
      }
      novoParagrafo(b, true);
    });
    // toda página tem rodapé com o número, de 1 em diante
    function numerarPaginas() {
      document.querySelectorAll('section.pagina').forEach((sec, k) => {
        let rd = sec.querySelector(':scope > .rodape');
        if (!rd) { rd = document.createElement('div'); rd.className = 'rodape'; if (document.body.classList.contains('editando')) rd.setAttribute('contenteditable', 'false'); sec.append(rd); }
        if (rd.textContent !== String(k + 1)) rd.textContent = k + 1;
      });
    }
    // página sem conteúdo (depois de apagar tudo, ou Backspace/Delete numa página vazia) sai, se não for a única
    function paginaVazia(sec) {
      const c = sec.cloneNode(true);
      c.querySelectorAll('.rodape, .notas-rodape, svg.tinta, .tinta-html, .ancora-camada').forEach(e => e.remove());
      return !c.textContent.replace(/[\s\u200B]/g, '') && !c.querySelector('mjx-container, img, table, div.video, div.codigo, div.ambiente, .marca, hr, iframe');
    }
    document.addEventListener('keydown', ev => {
      if ((ev.key !== 'Backspace' && ev.key !== 'Delete') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const s = getSelection(); if (!s.rangeCount) return;
      const n = noDe(s.getRangeAt(0).startContainer), sec = n && n.closest && n.closest('section.pagina'); if (!sec) return;
      const tras = ev.key === 'Backspace';
      setTimeout(() => {
        const pags = [...document.querySelectorAll('section.pagina')];
        if (pags.length < 2 || !sec.isConnected || !paginaVazia(sec)) return;
        const i = pags.indexOf(sec), viz = tras ? (pags[i - 1] || pags[i + 1]) : (pags[i + 1] || pags[i - 1]);
        const paraFim = viz === pags[i - 1];
        sec.remove(); numerarPaginas();
        const b = pontaDaPagina(viz, paraFim);
        if (b) { viz.focus({ preventScroll: true }); const it = itensDoBloco(b); if (!it.length) cursorEm(b); else porCursor(it, paraFim ? it.length : 0); b.scrollIntoView({ block: 'nearest' }); }
        sujo(true); iconesCamada(); desenharMarcas(); montarSumario();
      }, 0);
    });
    // nova página, depois (ou antes) da página atual
    function paginaAtual() { const pags = [...document.querySelectorAll('section.pagina')]; return (ED.bloco && ED.bloco.isConnected && ED.bloco.closest('section.pagina')) || pags[pags.length - 1]; }
    function novaPagina(antes) {
      const atual = paginaAtual();
      const sec = document.createElement('section'); sec.className = 'pagina'; sec.setAttribute('contenteditable', 'true');
      const p = document.createElement('p'); p.innerHTML = '<br>'; sec.append(p);
      const rd = document.createElement('div'); rd.className = 'rodape'; rd.setAttribute('contenteditable', 'false'); sec.append(rd);
      if (antes) atual.before(sec); else atual.after(sec);
      numerarPaginas();
      sec.focus({ preventScroll: true }); cursorEm(p); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); sujo(true); montarSumario();
    }
    $('b-pagina').onclick = () => novaPagina(false);
    $('b-pagina-antes').onclick = () => novaPagina(true);
    // quebra de página: o que vem depois do bloco do cursor (ou o próprio bloco, com o cursor no começo dele)
    // vai para uma página nova, logo depois. As páginas crescem com o conteúdo; a quebra é o fim de cada uma
    const NAO_CONTEUDO = '.rodape, .notas-rodape, svg.tinta, .tinta-html, .ancora-camada, .marca';
    function temAlgo(frag) {
      frag.querySelectorAll(NAO_CONTEUDO).forEach(e => e.remove());
      // (as caixas cortadas pela faixa vêm junto, vazias: valem só pelo que têm dentro)
      return !!frag.textContent.replace(/[\s\u200B]/g, '') || !!frag.querySelector('mjx-container, img, hr, iframe, video, div.codigo');
    }
    function depoisDaQuebra(sec) {   // fim do trabalho com páginas: números, notas, camadas, desenhos
      numerarPaginas(); sincronizarNotas(); numerar(); contarCamadas(); iconesCamada(); sujo(true); desenharMarcas(); montarSumario();
    }
    function quebrarPagina() {
      const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0) : null;
      const n = r && noDe(r.startContainer), sec = n && n.closest && n.closest('section.pagina');
      if (!sec || n.closest('.rodape, .notas-rodape')) return avisar('Clique no texto, onde a página deve quebrar');
      let topo = n; while (topo.parentElement !== sec) topo = topo.parentElement;
      const antes = document.createRange(); antes.selectNodeContents(topo); antes.setEnd(r.startContainer, r.startOffset);
      const noComeco = !temAlgo(antes.cloneContents());
      const ok = e => !e.matches('.rodape, .notas-rodape, svg.tinta, .tinta-html');
      const mover = [];
      for (let e = noComeco ? topo : topo.nextElementSibling; e; e = e.nextElementSibling) if (ok(e)) mover.push(e);
      if (noComeco && ![...sec.children].slice(0, [...sec.children].indexOf(topo)).some(e => ok(e) && temAlgo((() => { const f = document.createDocumentFragment(); f.append(e.cloneNode(true)); return f; })()))) return avisar('A página já começa aqui');
      const nova = document.createElement('section'); nova.className = 'pagina'; nova.setAttribute('contenteditable', 'true');
      if (mover.length) nova.append(...mover); else { const p = document.createElement('p'); p.innerHTML = '<br>'; nova.append(p); }
      const rd = document.createElement('div'); rd.className = 'rodape'; rd.setAttribute('contenteditable', 'false'); nova.append(rd);
      sec.after(nova);
      depoisDaQuebra();
      const b = pontaDaPagina(nova, false);
      nova.focus({ preventScroll: true }); if (b) { const it = itensDoBloco(b); if (!it.length) cursorEm(b); else porCursor(it, 0); }
      nova.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    $('b-pagina-quebra').onclick = quebrarPagina;
    // juntar páginas (desfaz a quebra): Delete no fim de uma página ou Backspace no começo da seguinte
    function juntarPaginas(a, b) {
      const pe = a.querySelector(':scope > .notas-rodape') || a.querySelector(':scope > .rodape');
      const ok = e => !e.matches('.rodape, .notas-rodape, svg.tinta, .tinta-html');
      const vem = [...b.children].filter(ok);
      const ultimo = [...a.children].filter(ok).pop();
      if (pe) pe.before(...vem); else a.append(...vem);
      b.querySelectorAll(':scope > .notas-rodape .nota-rodape').forEach(x => { let c = a.querySelector(':scope > .notas-rodape'); if (!c) { c = document.createElement('div'); c.className = 'notas-rodape'; a.querySelector(':scope > .rodape').before(c); } c.append(x); });
      b.remove();
      return ultimo;
    }
    addEventListener('keydown', ev => {
      if ((ev.key !== 'Backspace' && ev.key !== 'Delete') || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo') || FERR.tipo) return;
      const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      const r = s.getRangeAt(0), n = noDe(r.startContainer), sec = n && n.closest && n.closest('section.pagina');
      if (!sec || n.closest('td, th, caption, .rodape, .notas-rodape, aside.nota')) return;
      const pags = [...document.querySelectorAll('section.pagina')], i = pags.indexOf(sec), tras = ev.key === 'Backspace';
      const viz = pags[i + (tras ? -1 : 1)]; if (!viz) return;
      const resto = document.createRange(); resto.selectNodeContents(sec);
      if (tras) resto.setEnd(r.startContainer, r.startOffset); else resto.setStart(r.startContainer, r.startOffset);
      if (temAlgo(resto.cloneContents())) return;   // o cursor não está na ponta da página
      if (paginaVazia(sec) || paginaVazia(viz)) return;   // página vazia: sai sozinha (abaixo)
      ev.preventDefault(); ev.stopImmediatePropagation();
      const [a, b] = tras ? [viz, sec] : [sec, viz];
      const primeiro = pontaDaPagina(b, false);
      juntarPaginas(a, b);
      depoisDaQuebra();
      // o cursor fica onde estava: no fim da página de cima (Delete) ou no começo do que subiu (Backspace)
      a.focus({ preventScroll: true });
      if (tras && primeiro && primeiro.isConnected) { const it = itensDoBloco(primeiro); if (!it.length) cursorEm(primeiro); else porCursor(it, 0); }
      else if (!tras) { const f = document.createRange(); f.setStart(r.startContainer, r.startOffset); f.collapse(true); s.removeAllRanges(); s.addRange(f); }
    }, true);
    // duplicar a página atual: a cópia vem logo depois; marcações, labels e notas ganham nomes novos
    // (senão a cópia e o original se misturariam)
    $('b-pagina-dup').onclick = () => {
      const atual = paginaAtual(), c = atual.cloneNode(true);
      c.querySelectorAll('.camada-foco, .na-selecao, .pairada').forEach(e => e.classList.remove('camada-foco', 'na-selecao', 'pairada'));
      // nomes das marcações (\mk{m1}, data-mk, data-marca)
      const usados = nomesUsados(), mapa = new Map();
      document.querySelectorAll('.apostila .marca[data-marca]').forEach(m => m.dataset.marca.split(/\s+/).forEach(n => usados.add(n)));
      const novo = n => { if (!mapa.has(n)) { let k = 1; while (usados.has('m' + k)) k++; usados.add('m' + k); mapa.set(n, 'm' + k); } return mapa.get(n); };
      c.querySelectorAll('mjx-container').forEach(m => {
        if (m.dataset.tex) m.dataset.tex = m.dataset.tex.replace(/\\mk\{([\w-]+)\}/g, (x, n) => '\\mk{' + novo(n) + '}');
        m.querySelectorAll('[class*="mk-"]').forEach(g => g.setAttribute('class', g.getAttribute('class').replace(/\bmk-([\w-]+)/g, (x, n) => 'mk-' + novo(n))));
      });
      c.querySelectorAll('[data-mk]').forEach(e => { e.dataset.mk = novo(e.dataset.mk); });
      c.querySelectorAll('.marca[data-marca]').forEach(m => { m.dataset.marca = m.dataset.marca.split(/\s+/).filter(Boolean).map(novo).join(' '); });
      // ids (labels de numerados, notas de rodapé, ...): novos, e as chamadas de nota da cópia apontam para as notas da cópia
      const ids = new Map(), suf = Date.now().toString(36);
      c.querySelectorAll('[id]').forEach(e => {
        if (e.closest('svg, .tinta-html')) return;   // ids dos glifos das fórmulas (iguais nas duas cópias, não atrapalham)
        const v = e.id, pre = /^([a-z]+):/.exec(v);
        let n = pre ? labelAleatorio(pre[1]) : null;
        if (!n) { let k = 2; while (document.getElementById(v + '-' + k)) k++; n = v + '-' + k; }
        ids.set(v, n); e.id = n;
      });
      c.querySelectorAll('[data-nota]').forEach(e => { if (ids.has(e.dataset.nota)) e.dataset.nota = ids.get(e.dataset.nota); });
      c.querySelectorAll('[data-junto]').forEach(e => { e.dataset.junto = e.dataset.junto + '-' + suf; });
      atual.after(c);
      numerarPaginas(); numerar(); contarCamadas(); iconesCamada(); sujo(true); desenharMarcas(); montarSumario();
      const b = pontaDaPagina(c, false);
      c.focus({ preventScroll: true }); if (b) { const it = itensDoBloco(b); if (!it.length) cursorEm(b); else porCursor(it, 0); }
      c.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    // salvar: devolve as fórmulas para LaTeX e grava o HTML
    // leitor: true grava para o Strata Player; false, para o Studio; sem opção, como o arquivo está
    function gerarHTML(op) {
      const doc = document.documentElement.cloneNode(true);
      if (op && op.leitor === true) doc.setAttribute('data-strata', 'leitor');
      else if (op && op.leitor === false && doc.getAttribute('data-strata') === 'leitor') doc.removeAttribute('data-strata');
      doc.querySelectorAll('mjx-container').forEach(c => {
        const t = c.dataset.tex; if (t == null) { c.remove(); return; }
        c.replaceWith(document.createTextNode(c.dataset.display === '1' ? '\\[ ' + t.trim() + ' \\]' : '\\(' + t + '\\)'));
      });
      doc.querySelectorAll('[id^="MJX"], head style[type="text/css"], head script[src*="/extensions/"], head script[src*="/output/"], head script[src*="/input/"]').forEach(e => e.remove());
      tirarFimDeLinha(doc);
      tirarBrFinal(doc);
      doc.querySelectorAll('section.pagina[style]').forEach(e => { e.style.removeProperty('padding-bottom'); });
      doc.querySelectorAll('.oculta, .piscando').forEach(e => e.classList.remove('oculta', 'piscando'));
      doc.querySelectorAll('[style=""]').forEach(e => e.removeAttribute('style'));
      doc.querySelectorAll('[contenteditable]').forEach(e => e.removeAttribute('contenteditable'));
      doc.querySelectorAll('.visivel').forEach(e => e.classList.remove('visivel'));
      doc.querySelectorAll('svg.tinta, .tinta-html, .ancora-camada, .alca-marca').forEach(e => e.remove());
      tirarLinhasDeEquacao(doc);
      doc.querySelectorAll('#ee-cores .ativo').forEach(e => e.classList.remove('ativo')); doc.querySelector('#ee-previa').removeAttribute('style');
      doc.querySelectorAll('.camada-foco, .na-camada').forEach(e => e.classList.remove('camada-foco', 'na-camada'));
      doc.querySelectorAll('.apostila .marca').forEach(e => { e.innerHTML = ''; });
      doc.querySelectorAll('[draggable]').forEach(e => e.removeAttribute('draggable'));
      doc.querySelectorAll('.apostila .marca').forEach(e => { e.removeAttribute('title'); e.classList.remove('editando-agora'); });
      doc.querySelector('#painel-marca').hidden = true;
      ['#painel-link', '#painel-busca'].forEach(q => { const e = doc.querySelector(q); e.hidden = true; e.removeAttribute('style'); });
      doc.querySelectorAll('#pl-url, #pb-busca, #pb-troca').forEach(e => e.removeAttribute('value'));
      doc.querySelectorAll('.busca-eq, .busca-eq-atual, .ativo-fmt').forEach(e => e.classList.remove('busca-eq', 'busca-eq-atual', 'ativo-fmt'));
      doc.querySelector('body').style.removeProperty('--barra'); if (!doc.querySelector('body').getAttribute('style')) doc.querySelector('body').removeAttribute('style');
      doc.querySelector('#retangulo').hidden = true;
      doc.querySelectorAll('#painel-marca .ativo').forEach(e => e.classList.remove('ativo'));
      doc.querySelectorAll('svg[data-fourier-quadrada], svg[data-tipo]').forEach(e => { e.innerHTML = ''; });
      // trechos coloridos que ficaram vazios (cor escolhida sem nada digitado depois)
      doc.querySelectorAll('.apostila span.' + CORES.join(', .apostila span.')).forEach(e => { if (!e.textContent.replace(/[\u200B]/g, '') && !e.children.length) e.remove(); });
      doc.querySelectorAll('[class=""]').forEach(e => e.removeAttribute('class'));
      doc.querySelector('body').removeAttribute('class');
      doc.classList.remove('strata-escuro'); if (!doc.getAttribute('class')) doc.removeAttribute('class');
      doc.querySelector('#editor-eq').hidden = true;
      doc.querySelector('#ee-previa').innerHTML = '';
      doc.querySelector('#ee-remover').removeAttribute('style');
      doc.querySelector('#b-camada').classList.remove('ligada');
      doc.querySelectorAll('.eq-sel').forEach(e => e.classList.remove('eq-sel'));
      doc.querySelectorAll('.cel-sel, .com-sel').forEach(e => e.classList.remove('cel-sel', 'com-sel'));
      doc.querySelectorAll('.combo-menu').forEach(m => { m.hidden = true; });
      doc.querySelectorAll('#c-marcar .ci').forEach(e => { e.innerHTML = ''; });
      doc.querySelectorAll('#barra .ativo').forEach(e => e.classList.remove('ativo'));
      doc.querySelector('#b-marcar').innerHTML = ''; doc.querySelector('#b-marcar').removeAttribute('data-tipo'); doc.querySelector('#b-cor').removeAttribute('style');
      doc.querySelector('#ee-tex').value = '';
      doc.querySelector('#aviso').textContent = '';
      doc.querySelector('#contador').textContent = '';
      doc.querySelector('#sum-lista').innerHTML = '';
      doc.querySelectorAll('#modos .ativo').forEach(e => e.classList.remove('ativo'));
      doc.querySelector('#retangulo').removeAttribute('style');
      doc.querySelectorAll('#painel-marca [data-tipo]').forEach(b => { b.innerHTML = ''; });
      doc.querySelectorAll('[class=""]').forEach(e => e.removeAttribute('class'));
      // o que o Strata (ou outro motor, como o fol.js) pôs na página e não é conteúdo
      doc.querySelectorAll('[data-strata-temp]').forEach(e => e.remove());
      doc.querySelectorAll('[data-strata-limpar]').forEach(e => { e.innerHTML = ''; });
      // só uma quebra de linha no fim do <body> (senão cada gravação acrescenta uma)
      const corpo = doc.querySelector('body');
      while (corpo.lastChild && corpo.lastChild.nodeType === 3 && !corpo.lastChild.textContent.trim()) corpo.lastChild.remove();
      corpo.append('\n');
      limparExtensoes(doc);
      // versão do documento (muda quando o conteúdo muda; os comentários do documento não contam)
      const mainDoc = doc.querySelector('main.apostila');
      if (mainDoc) { mainDoc.removeAttribute('data-versao'); gerarHTML.versao = versaoDe(mainDoc); mainDoc.setAttribute('data-versao', gerarHTML.versao); }
      // dentro das fórmulas, mantém "&" legível no código (ex.: \begin{cases} a & b)
      const html = doc.outerHTML.replace(/\u200B/g, '').replace(/\\[\[(][\s\S]*?\\[\])]/g, m => m.replace(/&amp;/g, '&'));
      return '<!doctype html>\n' + html.replace(/^(<html[^>]*>)<head>/, '$1\n<head>') + '\n';
    }
    // Remove o que extensões do navegador (Dark Reader, corretores, etc.) injetam na página
    // e os <span>/<font> de cor e recuo que o Chrome cria sozinho durante a edição.
    function limparExtensoes(doc) {
      doc.querySelectorAll('style.darkreader, meta[name="darkreader"]').forEach(e => e.remove());
      doc.querySelectorAll('*').forEach(e => { if (e.tagName.includes('-') && !e.tagName.startsWith('MJX')) e.remove(); });
      [doc, ...doc.querySelectorAll('*')].forEach(e => {
        [...e.attributes].forEach(a => { if (/^data-(darkreader|qb|lpop|gramm|lt-|gr-)/.test(a.name)) e.removeAttribute(a.name); });
        if (e.style) {
          [...e.style].filter(p => p.startsWith('--darkreader')).forEach(p => e.style.removeProperty(p));
          if (!e.getAttribute('style') || !e.getAttribute('style').trim()) e.removeAttribute('style');
        }
      });
      doc.querySelectorAll('section.pagina[spellcheck]').forEach(e => e.removeAttribute('spellcheck'));
      const azul = c => /^(rgb\(51, 51, 204\)|#3333cc|rgb\(17, 17, 17\)|#111111)$/i.test(c || '');
      const desembrulhar = e => { e.replaceWith(...e.childNodes); };
      doc.querySelectorAll('section.pagina span:not([class])').forEach(s => {
        const props = [...s.style];
        if (!props.length || !props.every(p => p === 'text-indent' || (p === 'color' && azul(s.style.color)))) return;
        if (s.style.color && s.parentElement.closest('aside, .rotulo, [style*="color"], font')) return;
        if (s.attributes.length === 1) desembrulhar(s);
      });
      doc.querySelectorAll('section.pagina font').forEach(f => {
        if (f.attributes.length === 1 && azul(f.getAttribute('color')) && !f.parentElement.closest('aside, .rotulo')) desembrulhar(f);
      });
    }
    window.limparExtensoes = limparExtensoes;
    function baixar(html, nome) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      a.download = nome; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    async function salvar() {
      const html = gerarHTML(), versao = gerarHTML.versao;
      const salvo = () => comNovaVersao(versao);
      const nome = NOVO ? (IMPORTADO ? IMPORTADO.nome : 'novo_documento') + '.html' : (decodeURIComponent(location.pathname.split('/').pop() || '') || 'apostila.html');
      // Dentro de um iframe (por exemplo, no Moodle) o Chrome não deixa abrir o diálogo
      // "Salvar como"; nesse caso o arquivo vai direto para a pasta de downloads.
      const emIframe = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
      try {
        if (window.showSaveFilePicker && !emIframe) {
          if (!ED.handle) ED.handle = await showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Página HTML', accept: { 'text/html': ['.html'] } }] });
          const w = await ED.handle.createWritable(); await w.write(html); await w.close();
          sujo(false); salvo(); avisar('Salvo ✓');
        } else {
          baixar(html, nome);
          sujo(false); salvo(); avisar('Baixado ✓');
        }
      } catch (e) {
        if (e.name === 'AbortError') return;
        try { baixar(html, nome); sujo(false); salvo(); avisar('Baixado ✓'); }
        catch (e2) { avisar('Erro ao salvar'); }
      }
    }
    // ---------- salvar para usar offline: um arquivo só, com o Strata e o MathJax dentro ----------
    // O <script>/<link> do Strata viram <script id="strata-js">/<style id="strata-css"> com o código,
    // e entra o MathJax completo (tex-svg-full.js, que não busca extensões na internet).
    const emLinha = t => t.replace(/<\/(script|style)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
    const nomeBase = () => (NOVO ? (IMPORTADO ? IMPORTADO.nome : 'novo_documento') : (decodeURIComponent(location.pathname.split('/').pop() || '').replace(/\.html?$/i, '') || 'documento')).replace(/-offline$/, '').replace(/-(leitor|player)$/, '');
    async function salvarOffline(leitor) {
      // no Player, a cópia offline também é do Player
      if (LEITOR) leitor = true;
      const nome = nomeBase() + (leitor ? '-player' : '') + '-offline.html';
      const html = gerarHTML({ leitor: !!leitor });
      if (document.getElementById('strata-js')) { baixar(html, nome); avisar('Baixado ✓'); return; }   // já é offline
      avisar('Preparando a cópia offline…');
      let js, css, mj;
      try {
        const pegar = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); });
        [js, css, mj] = await Promise.all([pegar(Strata.base + 'strata.js'), pegar(Strata.base + 'strata.css'), pegar(Strata.mathjax.replace(/tex-svg\.js$/, 'tex-svg-full.js'))]);
      } catch (e) { console.warn('[strata] cópia offline:', e); avisar('Não deu para baixar o Strata e o MathJax (precisa de internet)'); return; }
      const d = new DOMParser().parseFromString(html, 'text/html');
      const sc = d.querySelector('head script[src*="strata.js"]'), ln = d.querySelector('head link[rel="stylesheet"][href*="strata.css"]');
      const st = d.createElement('style'); st.id = 'strata-css'; st.textContent = '\n' + emLinha(css) + '\n';
      const s1 = d.createElement('script'); s1.id = 'strata-js'; s1.textContent = '\n' + emLinha(js) + '\n';
      const s2 = d.createElement('script'); s2.id = 'strata-mathjax'; s2.textContent = '\n' + emLinha(mj) + '\n';
      if (ln) ln.replaceWith(st); else d.head.append(st);
      if (sc) sc.replaceWith(s1); else d.head.append(s1);
      s1.after(s2); s2.before(d.createTextNode('\n'));
      baixar('<!doctype html>\n' + d.documentElement.outerHTML.replace(/^(<html[^>]*>)<head>/, '$1\n<head>') + '\n', nome);
      avisar('Baixado ✓');
    }
    $('mi-offline').onclick = () => salvarOffline(false);
    $('mi-offline-leitor').onclick = () => salvarOffline(true);
    if (!LEITOR) $('mi-offline').querySelector('.mi-txt').textContent = 'Para usar offline (Studio)';
    $('mi-editor').onclick = () => window.open(location.pathname + '?autor&editar' + location.hash, '_blank');
    // Para Strata Player: o mesmo documento, marcado para abrir sem o editor
    $('mi-leitores').onclick = async () => {
      const html = gerarHTML({ leitor: true }), nome = nomeBase() + '-player.html';
      const emIframe = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
      try {
        if (window.showSaveFilePicker && !emIframe) {
          const h = await showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Página HTML', accept: { 'text/html': ['.html'] } }] });
          const w = await h.createWritable(); await w.write(html); await w.close(); avisar('Versão do Strata Player salva ✓');
        } else { baixar(html, nome); avisar('Versão do Strata Player baixada ✓'); }
      } catch (e) { if (e.name !== 'AbortError') { baixar(html, nome); avisar('Versão do Strata Player baixada ✓'); } }
    };
    $('b-salvar').onclick = salvar;
    $('mi-novo').onclick = () => window.open(location.pathname + '?novo', '_blank');
    // Salvar como: sempre pergunta o nome e a pasta (mesmo sem alterações); depois, Ctrl+S grava nesse arquivo
    $('mi-salvar-como').onclick = async () => {
      const antes = ED.handle; ED.handle = null;
      await salvar();
      if (!ED.handle) ED.handle = antes;   // cancelado (ou baixado): continua gravando onde gravava
    };
    // Importar Markdown: o .md vira um documento novo, numa nova aba (como o Novo documento)
    $('mi-importar-md').onclick = () => { $('mi-importar-md-arquivo').value = ''; $('mi-importar-md-arquivo').click(); };
    $('mi-importar-md-arquivo').onchange = async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const texto = await f.text();
      try { localStorage.setItem('strata-importar-md', JSON.stringify({ nome: f.name, texto })); }
      catch (err) { avisar('Não deu para importar: o arquivo é grande demais', 4000); return; }
      window.open(location.pathname + '?novo&md', '_blank');
    };
    $('b-salvar').addEventListener('mousedown', e => e.preventDefault());
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !LEITOR && (ED.sujo || document.body.classList.contains('editando'))) { e.preventDefault(); salvar(); }
    });
    window.addEventListener('beforeunload', e => { if (ED.sujo) { e.preventDefault(); e.returnValue = ''; } });

    // ---------- marcações sobre termos (destaque, risco, círculo, seta, check) ----------
    // \mk{nome}{termo} rotula um termo numa fórmula, sem mudar a aparência;
    // <span data-mk="nome">texto</span> rotula um trecho do texto.
    // Marcações e desenhos são sobreposições: <span class="marca" data-marca="nome" data-tipo="destaque"
    // data-cor="amarelo"></span> (uma por termo; a ligação tem dois) ou <span class="marca" data-tipo="desenho"
    // data-tracos="..."> (um por traço), guardadas no início da camada (.fragment) a que pertencem: entram
    // com ela no modo apresentação, depois do conteúdo. Não aparecem no texto, nem no modo edição.
    const MK_CORES = { amarelo: '#ffe600', verde: '#2ee82e', laranja: '#ff9a2e', azul: '#22c3ff', rosa: '#ff3fd5', vermelho: '#e01010' };
    const MK_TRACOS = { amarelo: '#e0b800', verde: '#16a32e', laranja: '#ff7a00', azul: '#0a9bd8', rosa: '#e020b0', vermelho: '#e01010' };   // traços: tons mais escuros
    const MK_CORES_TEXTO_ESCURO = { preto: '#e8e8ea', azul: '#9aa6ff', laranja: '#ff9a3c', vermelho: '#ff6b6b', verde: '#5fd17f', roxo: '#d58cf0' };
    const MK_CORES_TEXTO = { preto: '#111111', azul: '#3333cc', laranja: '#ff8000', vermelho: '#d01c1c', verde: '#1b8a3a', roxo: '#8e24aa' };   // marcador de texto: cores do texto
    // emblemas dos botões Marcar e Desenhar: a ferramenta fica no botão, e o emblema diz de qual dos dois é
    const EMB_MARCADOR = '<svg viewBox="19.75 13.6 56 56" aria-hidden="true"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M 73.4,41.2 C 73.4,40.1 72.5,39.2 71.4,39.2 C 70.7,39.2 70.0,39.5 69.4,40.1 L 58.4,51.5 C 57.1,52.8 55.2,52.8 53.9,51.5 L 40.9,38.3 C 39.5,36.9 39.5,35.6 40.9,34.2 L 53.1,22.1 C 54.3,20.9 53.7,19.0 51.9,19.0 C 51.2,19.0 50.6,19.3 50.1,19.8 L 37.0,32.9 C 35.4,34.5 35.2,36.7 36.3,38.5 L 23.3,51.5 C 22.5,52.2 22.1,53.2 22.1,54.3 L 22.1,61.7 C 22.1,63.1 23.2,64.2 24.6,64.2 L 46.2,64.2 C 47.2,64.2 48.2,63.8 48.9,63.1 L 55.1,56.9 C 56.1,55.9 57.2,55.3 58.8,55.3 C 60.1,55.3 61.2,54.8 62.1,53.9 L 72.7,43.3 C 73.3,42.7 73.5,42.0 73.4,41.2 Z M 39.3,41.7 L 51.0,53.7 C 51.5,54.2 51.5,55.1 51.0,55.6 L 47.4,59.2 C 46.9,59.7 46.3,60.0 45.6,60.0 L 27.7,60.0 C 27.0,60.0 26.5,59.5 26.5,58.7 L 26.5,55.5 C 26.5,55.0 26.7,54.6 27.1,54.2 L 37.6,43.1 C 38.1,42.6 38.8,41.9 39.3,41.7 Z"/></svg>';
    const EMB_PENA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8L7 10.4a5.8 5.8 0 0 0 .4 6.1 4.6 4.6 0 0 1 1 2h7.2a4.6 4.6 0 0 1 1-2 5.8 5.8 0 0 0 .4-6.1z" stroke-linejoin="round"/><path d="M12 2.4v7.3"/><circle cx="12" cy="11.6" r="1.7"/><rect x="6.6" y="18.5" width="10.8" height="3.6" rx="1.8"/></svg>';
    const emblema = svg => '<span class="emblema">' + svg + '</span>';
    const MK_PADRAO = { destaque: 'amarelo', risca: 'vermelho', tachado: 'vermelho', 'cancela-cima': 'vermelho', 'cancela-baixo': 'vermelho', circula: 'azul', caixa: 'laranja', seta: 'vermelho', liga: 'rosa', check: 'verde', texto: 'vermelho' };
    // ícones dos tipos (botões do painel e âncoras das marcações no modo edição)
    const MK_ICONES = {
      destaque: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21.5h10" stroke="#f0c000" stroke-width="3.2"/><path d="M14.2 3.6l6.2 6.2-8.3 8.3-6.2-6.2z"/><path d="M5.9 11.9l-1.6 4.4 3.4 3.4 4.4-1.6"/><path d="M8.8 9.3l6 6"/></svg>',
      risca: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="3" y="18.5" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="18" fill="currentColor" stroke="none">x</text><text x="13" y="10.5" font-family="Times New Roman, serif" font-weight="bold" font-size="11" fill="currentColor" stroke="none">2</text><path d="M6 21L17 3" stroke="#e01010" stroke-width="2.2" stroke-opacity=".55"/></svg>',
      tachado: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="16.5" text-anchor="middle" font-family="Times New Roman, serif" font-size="13" fill="currentColor" stroke="none">abc</text><path d="M1.5 12.5h21" stroke="#e01010" stroke-width="2.2" stroke-opacity=".55"/></svg>',
      'cancela-cima': '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="1.5" y="21" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="15" fill="currentColor" stroke="none">x</text><path d="M2.5 21.5L15 7.5M15 7.5l-4.6 1.2M15 7.5l-.9 4.7" stroke="#e01010" stroke-width="1.9"/><text x="15.5" y="8.5" font-family="Times New Roman, serif" font-size="9.5" fill="#e01010" stroke="none">0</text></svg>',
      'cancela-baixo': '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="1.5" y="15" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="15" fill="currentColor" stroke="none">x</text><path d="M2.5 3.5L15 17.5M15 17.5l-.9-4.7M15 17.5l-4.6-1.2" stroke="#e01010" stroke-width="1.9"/><text x="15.5" y="23" font-family="Times New Roman, serif" font-size="9.5" fill="#e01010" stroke="none">0</text></svg>',
      circula: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/></svg>',
      caixa: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="1"/></svg>',
      seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H4.5M10 6.5L4.5 12l5.5 5.5"/></svg>',
      liga: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="15.5" width="6" height="6"/><rect x="15.5" y="2.5" width="6" height="6"/><path d="M8.5 15.5l5.6-5.6"/><path d="M14.6 9.4l-4.2 1.1 3.1 3.1z" fill="currentColor"/></svg>',
      check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" stroke-width="2.4"/></svg>',
      desenho: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8L7 10.4a5.8 5.8 0 0 0 .4 6.1 4.6 4.6 0 0 1 1 2h7.2a4.6 4.6 0 0 1 1-2 5.8 5.8 0 0 0 .4-6.1z" stroke-linejoin="round"/><path d="M12 2.4v7.3"/><circle cx="12" cy="11.6" r="1.7"/><rect x="6.6" y="18.5" width="10.8" height="3.6" rx="1.8"/></svg>',
      texto: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M8 9h8M12 9v7"/></svg>'
    };
    // tipos com texto (campo da barra): o texto da marca; as setas do risco começam com 0, como o \\cancelto
    const COM_TEXTO = t => t === 'texto' || t === 'cancela-cima' || t === 'cancela-baixo';
    const chaveTexto = t => t === 'texto' ? 'texto' : 'cancela';
    const RISCOS = ['risca', 'tachado', 'cancela-cima', 'cancela-baixo'];
    const SVGNS = 'http://www.w3.org/2000/svg';
    const DS = { rascunho: null, existente: null, range: null, bloco: null, ferr: 'livre', cor: 'vermelho', esp: '2.6', vivo: null, desfeitos: [] };   // desenho em edição
    let CAMADA_SEL = null;   // camada selecionada pela âncora (modo edição)
    const GRUPOS = { lista: [], de: new Map(), balao: null, mostrado: null, tAbrir: 0, tFechar: 0, cache: null };   // grupos de âncoras e o balão
    // ferramenta de marcação ou desenho ligada: tipo, camada em que os objetos novos entram (ou o ponto em que
    // ela será criada), objetos selecionados, função Selecionar, objetos recortados (Ctrl+X) e o 1º termo da ligação
    const FERR = { tipo: null, camada: null, range: null, sel: [], selecionar: false, recorte: null, pendente: null };
    const MK = { formas: [], pairadas: new Set(), rascunho: null, existente: null, range: null, esc: [], arrasto: null, drag: null, foco: null, arrastoCamada: null };
    function svgEl(tag, at, pai) { const e = document.createElementNS(SVGNS, tag); for (const k in at) e.setAttribute(k, at[k]); if (pai) pai.append(e); if (MK.coletor) MK.coletor.push(e); return e; }
    // ---------- sobreposições (marcações e desenhos) e a camada a que pertencem ----------
    // Camadas criadas por um bloco de código (.fragment dentro da .codigo-saida) são refeitas a cada abertura:
    // as sobreposições delas ficam guardadas no próprio bloco (div.codigo > span.marca), com o número da camada
    // do código em data-camada-codigo. Se o código passar a criar menos camadas, elas vão para a última.
    function doCodigo(f) { return !!(f && f.closest && f.closest('.codigo-saida')); }
    function camadasDoCodigo(b) { const s = b && b.querySelector(':scope > .codigo-saida'); return s ? [...s.querySelectorAll('.fragment')] : []; }
    function camadaDe(m) {
      if (!m.parentElement) return null;
      if (m.dataset.camadaCodigo && m.parentElement.matches('div.codigo')) {
        const l = camadasDoCodigo(m.parentElement); if (l.length) return l[Math.max(1, Math.min(l.length, +m.dataset.camadaCodigo || 1)) - 1];
      }
      return m.parentElement.closest('.apostila .fragment');
    }
    function sobreposicoesDe(f) {
      if (doCodigo(f)) { const b = f.closest('div.codigo'); return [...b.querySelectorAll(':scope > .marca')].filter(m => camadaDe(m) === f); }
      return [...f.querySelectorAll('.marca')].filter(m => camadaDe(m) === f);
    }
    function sobrePasso(p) { return p ? p.els.flatMap(sobreposicoesDe) : []; }
    // a camada tem algo que aparece (texto, fórmula, imagem...), além da âncora e das sobreposições
    function temConteudo(els) {
      return els.some(f => {
        const c = f.cloneNode(true); c.querySelectorAll('.marca, .ancora-camada').forEach(x => x.remove());
        return !!c.textContent.replace(/[\s\u200B]/g, '') || !!c.querySelector('mjx-container, img, table, svg, div.video, div.codigo, iframe, hr');
      });
    }
    // guarda a sobreposição no início da camada (depois da âncora e das outras sobreposições)
    function inserirSobre(f, m) {
      if (doCodigo(f)) { const b = f.closest('div.codigo'); m.dataset.camadaCodigo = camadasDoCodigo(b).indexOf(f) + 1; b.append(m); return; }
      delete m.dataset.camadaCodigo;
      let n = f.firstChild;
      while (n && ((n.nodeType === 1 && n.matches('.ancora-camada, .marca')) || (n.nodeType === 3 && !n.data.replace(/\u200B/g, '')))) n = n.nextSibling;
      f.insertBefore(m, n);
    }
    // camada em que o cursor está (o ponto logo depois da âncora já é da camada); fora de camada, cria uma
    function camadaDoPonto(r) { return r ? noDe(r.startContainer).closest('.apostila .fragment') : null; }
    function camadaParaNova(r) {
      const f = camadaDoPonto(r); if (f) return f;
      const nova = criarCamada(r); if (nova) iconesCamada();
      return nova;
    }
    // bloco a partir do qual os desenhos de uma camada são medidos
    function blocoDaCamada(f) { return f.matches(BLOCOS_L) ? f : ((f.parentElement && f.parentElement.closest(BLOCOS_L)) || f.closest('section.pagina')); }
    // a sobreposição muda de camada: o desenho fica no mesmo lugar da página
    function moverSobre(m, f) {
      const R0 = m.dataset.tipo === 'desenho' ? refDesenho(m) : null;
      inserirSobre(f, m);
      if (!R0) return;
      const R1 = refDesenho(m); if (!R1) return;
      const l = lerTracos(m.dataset.tracos);
      l.forEach(t => { t.pts = t.pts.map(([x, y]) => [(R0.P.left + x * R0.k - R1.P.left) / R1.k, (R0.P.top + R0.y0 + y * R0.k - R1.P.top - R1.y0) / R1.k]); });
      m.dataset.tracos = escreverTracos(l);
    }
    function alvosDe(nome) {
      if (!/^[\w-]+$/.test(nome)) return [];
      if (MEDIDAS) return (MEDIDAS.alvos || (MEDIDAS.alvos = todosOsAlvos())).get(nome) || [];
      return [...document.querySelectorAll('.apostila svg .mk-' + nome + ', .apostila [data-mk="' + nome + '"]')];
    }
    // os alvos de todos os nomes de uma vez (em vez de uma busca no documento inteiro por marcação), na ordem do documento
    function todosOsAlvos() {
      const mapa = new Map(), por = (n, e) => { const l = mapa.get(n); if (l) { if (l[l.length - 1] !== e) l.push(e); } else mapa.set(n, [e]); };
      document.querySelectorAll('.apostila svg [class*="mk-"], .apostila [data-mk]').forEach(e => {
        if (e.parentElement && e.parentElement.closest('svg')) for (const c of (e.getAttribute('class') || '').split(/\s+/)) if (c.startsWith('mk-')) por(c.slice(3), e);
        if (e.hasAttribute('data-mk')) por(e.getAttribute('data-mk'), e);
      });
      return mapa;
    }
    // texto do marcador: trechos entre $...$ viram fórmulas (desenhadas uma vez e guardadas)
    const TEXTOS = new Map();
    function textoMarca(texto, cor) {
      if (!texto.trim()) return null;
      let modelo = TEXTOS.get(texto);
      // fórmulas antes de o MathJax ficar pronto: desenha de novo quando ele ficar
      if (!modelo && texto.includes('$') && !(window.MathJax && MathJax.tex2svgPromise)) {
        if (!textoMarca.espera && window.MathJax && MathJax.startup && MathJax.startup.promise) textoMarca.espera = MathJax.startup.promise.then(() => desenharMarcas());
        return null;
      }
      if (!modelo) {
        TEXTOS.set(texto, 'pendente');
        const partes = texto.split(/(\$[^$\n]+\$|\n)/);   // \n: quebra de linha (texto do desenho)
        Promise.all(partes.map(t => t === '\n' ? document.createElement('br') : /^\$[^$]+\$$/.test(t) ? MathJax.tex2svgPromise(t.slice(1, -1), { display: false }).catch(() => document.createTextNode(t)) : document.createTextNode(t)))
          .then(nos => { const sp = document.createElement('span'); nos.forEach(n => sp.append(n)); TEXTOS.set(texto, sp); desenharMarcas(); });
        return null;
      }
      if (modelo === 'pendente') return null;
      const t = modelo.cloneNode(true); t.style.color = cor; return t;
    }
    function camadaHtml(pag) {
      let d = pag.querySelector(':scope > .tinta-html');
      if (!d) { d = document.createElement('div'); d.className = 'tinta-html'; d.setAttribute('aria-hidden', 'true'); d.setAttribute('contenteditable', 'false'); pag.append(d); }
      return d;
    }
    function tinta(pag) {
      let s = pag.querySelector(':scope > svg.tinta');
      if (!s) { s = svgEl('svg', { class: 'tinta', 'aria-hidden': 'true', contenteditable: 'false' }); pag.append(s); }
      return s;
    }
    // retângulos de um alvo, em coordenadas da página; texto quebrado em linhas dá um por linha
    function caixasDe(e) {
      if (MEDIDAS && MEDIDAS.caixas.has(e)) return MEDIDAS.caixas.get(e);
      const r = medirCaixas(e);
      if (MEDIDAS) MEDIDAS.caixas.set(e, r);
      return r;
    }
    function medirCaixas(e) {
      const pag = e.closest('section.pagina'); if (!pag) return [];
      if (getComputedStyle(e).visibility === 'hidden') return [];
      const P = pag.getBoundingClientRect();
      let rs;
      if (e instanceof SVGElement) {
        const r = e.getBoundingClientRect();
        let top = r.top, bottom = r.bottom;
        // termos na linha principal da fórmula: altura uniforme, como uma faixa de marca-texto
        const raiz = e.ownerSVGElement && e.ownerSVGElement.querySelector(':scope > g');
        const m = raiz && raiz.getScreenCTM();
        if (m) {
          const base = m.f, em = Math.abs(m.d) * 1000;
          if (r.bottom < base + .5 * em && r.top > base - 1.2 * em) { top = Math.min(top, base - .78 * em); bottom = Math.max(bottom, base + .26 * em); }
        }
        rs = [{ left: r.left, top, width: r.width, height: bottom - top }];
      } else rs = [...e.getClientRects()];
      return rs.filter(r => r.width > 0).map(r => ({ pag, x: r.left - P.left, y: r.top - P.top, w: r.width, h: r.height }));
    }
    function marcaAtiva(m) {
      if (m === DS.rascunho) return true;
      if (modoAtual() !== 'aula') return true;
      const f = camadaDe(m); return !f || f.classList.contains('visivel');
    }
    var NUM_OK = false;   // a numeração (mais abaixo) já pode rodar
    var PISCA_SOBRE = null;   // sobreposições a piscar no próximo desenho (camada escolhida no modo leitura)
    // Arrumação do texto antes do desenho (numeração, pontos ao lado das fórmulas, notas, grupos de âncoras):
    // percorre o documento inteiro, então só roda quando o documento, o modo ou o tamanho mudou. Passar o
    // mouse, focar uma camada ou trocar a seleção só redesenha as sobreposições.
    const PREP = { versao: -1, tela: '' };
    // medidas lidas uma vez por desenho, todas antes de desenhar: ler a posição de um alvo logo depois de
    // pôr um traço na página obrigava o navegador a refazer o layout a cada sobreposição
    var MEDIDAS = null;
    // tamanho dos textos das marcações (o mesmo texto, no mesmo tamanho, mede o mesmo): medir cada texto
    // logo depois de pô-lo na página também obrigava o navegador a refazer o layout a cada sobreposição
    const TAM_TEXTO = new Map();
    function tamTexto(t, chave) {
      let r = TAM_TEXTO.get(chave);
      if (!r) { r = [t.offsetWidth, t.offsetHeight]; if (r[0]) TAM_TEXTO.set(chave, r); }
      return r;
    }
    function desenharMarcas(novas) {
      lerMudancas();
      const tela = document.body.className + '|' + document.documentElement.className + '|' + NUM_OK + '|' + typeof tipoDaLista + typeof novoIdNota;
      const arrumar = desenharMarcas.forcar || PREP.versao !== MUDA.prep || PREP.tela !== tela;
      desenharMarcas.forcar = false;
      if (arrumar) TAM_TEXTO.clear();
      // a âncora da camada em que a ferramenta está inserindo fica destacada
      const af = FERR.tipo && FERR.camada && FERR.camada.isConnected && passoDe(FERR.camada), aaf = af && af.els[0].querySelector(':scope > .ancora-camada');
      document.querySelectorAll('.ancora-camada.da-ferr').forEach(a => { if (a !== aaf) a.classList.remove('da-ferr'); });
      if (aaf) aaf.classList.add('da-ferr');
      document.querySelectorAll('.apostila .codigo-saida .fragment').forEach(g => g.classList.toggle('da-ferr', !!FERR.tipo && g === FERR.camada));
      if (arrumar && NUM_OK) numerar();
      document.querySelectorAll('.apostila svg.tinta, .apostila .tinta-html').forEach(s => s.replaceChildren());
      const lista = [...document.querySelectorAll('.apostila .marca')];
      if (DS.rascunho) lista.push(DS.rascunho);
      // a marcação em edição (ou sob o mouse, no modo edição) fica em destaque; as outras, apagadas
      MK.formas = []; MK.posTexto = new Map();
      if (arrumar && document.body.classList.contains('editando') && !document.body.classList.contains('escolhendo')) garantirPontos();
      const editando = document.body.classList.contains('editando');
      const pairadas = !FERR.tipo && editando ? MK.pairadas : new Set();
      // camada selecionada (âncora): as sobreposições dela ficam em destaque
      const dela = !FERR.tipo && editando && CAMADA_SEL && CAMADA_SEL.isConnected ? new Set(sobrePasso(passoDe(CAMADA_SEL))) : new Set();
      // com uma ferramenta ligada: as selecionadas em destaque (tracejadas, se recortadas); as de outras camadas, apagadas
      const daFerr = FERR.tipo && FERR.camada && FERR.camada.isConnected ? new Set(sobrePasso(passoDe(FERR.camada))) : new Set();
      const estado = m => FERR.tipo ? (FERR.recorte && FERR.recorte.includes(m) ? 'recorte' : FERR.sel.includes(m) ? 'foco' : daFerr.has(m) ? (FERR.tipo === 'marca' ? 'quadro' : '') : m === DS.rascunho ? '' : 'apagada')
        : (pairadas.has(m) || dela.has(m) ? 'foco' : '');
      if (arrumar) {
        if (typeof tipoDaLista === 'function') numerarListas();
        if (typeof novoIdNota === 'function') sincronizarNotas();
        ajustarFimDeLinha();
      } else atualizarBalao();
      // camada que acabou de entrar: as sobreposições animam depois do conteúdo (que leva .25s para aparecer)
      const atrasos = new Map();
      if (novas) for (const p of AULA.passos) if (p.els.some(e => novas.has(e))) { const t = temConteudo(p.els) ? .3 : 0; p.els.forEach(e => atrasos.set(e, t)); }
      const ativas = lista.filter(marcaAtiva);
      MEDIDAS = { caixas: new Map(), refs: new Map(), alvos: null };
      try {
      for (const m of ativas) {   // primeiro mede tudo...
        if (m.dataset.tipo === 'desenho') refDesenho(m);
        else for (const n of (m.dataset.marca || '').split(/\s+/)) if (n) alvosDe(n).forEach(caixasDe);
      }
      for (const m of ativas) {   // ...depois desenha
        const f = camadaDe(m), anima = !!(novas && f && novas.has(f));
        if (!anima && PISCA_SOBRE && PISCA_SOBRE.has(m)) { MK.coletor = []; desenharUma(m, false, estado(m)); MK.coletor.forEach(e => e.classList.add('sobre-pisca')); MK.coletor = null; continue; }
        if (!anima) { desenharUma(m, false, estado(m)); continue; }
        MK.coletor = []; desenharUma(m, true, estado(m));
        const t = atrasos.get(f) || 0, el = MK.coletor; MK.coletor = null;
        if (t) el.forEach(e => { if (!e.classList.contains('anima')) return; e.style.animationDelay = ((parseFloat(e.style.animationDelay) || 0) + t) + 's'; e.style.animationFillMode = 'both'; });
      }
      } finally { MEDIDAS = null; }
      lerMudancas(); PREP.versao = MUDA.prep; PREP.tela = tela;   // o que a arrumação mudou já está arrumado
      desenharAlcas(); desenharAlcasDesenho(); posXSobre(); posTexto();
    }
    // âncoras no fim de um parágrafo não ocupam lugar na linha: podem passar da margem direita
    // em vez de empurrar o fim da linha para baixo
    // Âncoras no fim de um parágrafo (ou ao lado de uma equação destacada) passam da margem em vez de
    // quebrar a linha: o bloco ganha, só no modo edição, a largura delas para fora da margem. Assim as
    // âncoras continuam ocupando lugar e o cursor para antes e depois delas.
    // <br> que o navegador deixa no fim de um bloco com texto (às vezes dentro da camada em linha do fim):
    // não muda nada na tela e, dentro de um span.fragment, fazia o Enter levar uma cópia vazia da camada
    function tirarBrFinal(raiz) {
      raiz.querySelectorAll('.apostila p, .apostila h1, .apostila h2, .apostila h3, .apostila h4, .apostila h5, .apostila h6, .apostila li, .apostila blockquote, .apostila .subtitulo').forEach(b => {
        if (!b.textContent.replace(/[\s\u200B]/g, '') && !b.querySelector('mjx-container, img, .marca')) return;   // linha vazia: o <br> a sustenta
        let u = b.lastChild;
        for (;;) {
          while (u && u.nodeType === 3 && !u.data.replace(/[\s\u200B]/g, '')) u = u.previousSibling;
          if (u && u.nodeType === 1 && u.matches('span') && !u.matches('.marca, .ancora-camada')) { u = u.lastChild; continue; }
          break;
        }
        if (!u || u.nodeName !== 'BR') return;
        let a = u.previousSibling; while (a && a.nodeType === 3 && !a.data.replace(/[\s\u200B]/g, '')) a = a.previousSibling;
        if (a && a.nodeName === 'BR') return;   // <br><br>: quebra de linha de verdade no fim
        u.remove();
      });
    }
    function tirarFimDeLinha(raiz) {
      raiz.querySelectorAll('.no-fim').forEach(e => { e.classList.remove('no-fim'); ['margin-right', 'margin-left', 'left', 'width'].forEach(k => e.style.removeProperty(k)); if (!e.getAttribute('style')) e.removeAttribute('style'); if (!e.classList.length) e.removeAttribute('class'); });
    }
    // as âncoras não ocupam lugar na linha (CSS): nada a compensar; só limpa ajustes antigos
    function ajustarFimDeLinha() {
      tirarFimDeLinha(document);
      agruparAncoras();
    }
    function desenharUma(m, anima, estado) {
      const tipo = m.dataset.tipo || 'destaque';
      const paleta = tipo === 'destaque' ? MK_CORES : tipo === 'texto' ? (Strata.temaEscuro() ? MK_CORES_TEXTO_ESCURO : MK_CORES_TEXTO) : MK_TRACOS;
      const cor = paleta[m.dataset.cor] || paleta[MK_PADRAO[tipo]] || '#e01010';
      const nomes = (m.dataset.marca || '').split(/\s+/).filter(Boolean);
      const a = (anima ? ' anima' : '') + (estado ? ' ' + estado : '');
      const moldura = c => { if (estado === 'foco' || estado === 'recorte' || estado === 'quadro') svgEl('rect', { x: c.x - 6, y: c.y - 4, width: c.w + 12, height: c.h + 8, rx: 4, class: 'moldura' + (estado === 'recorte' ? ' recorte' : '') }, tinta(c.pag)); };
      const traco = (s, d) => svgEl('path', { d, class: 'traco' + a, stroke: cor, pathLength: 1 }, s);
      const ponta = (s, x, y, ang, tam = 11) => {   // ponta de seta em (x, y), apontando na direção ang
        const p = k => (x - tam * Math.cos(ang + k)).toFixed(1) + ',' + (y - tam * Math.sin(ang + k)).toFixed(1);
        traco(s, `M${p(.45)} L${x.toFixed(1)},${y.toFixed(1)} L${p(-.45)}`);
      };
      if (tipo === 'desenho') return desenharDesenho(m, anima, estado);
      if (tipo === 'liga') {   // seta ligando o primeiro termo ao segundo
        const [A, B] = nomes.map(n => alvosDe(n).flatMap(caixasDe)[0]);
        if (!A || !B || A.pag !== B.pag) return;
        const s = tinta(A.pag); moldura(A); moldura(B);
        [A, B].forEach(c => MK.formas.push({ m, pag: c.pag, x: c.x - 4, y: c.y - 4, w: c.w + 8, h: c.h + 8 }));
        const ax = A.x + A.w / 2, bx = B.x + B.w / 2;
        let ay, by, cx, cy;
        if (Math.abs((A.y + A.h / 2) - (B.y + B.h / 2)) < 12) { ay = A.y + A.h + 2; by = B.y + B.h + 2; cx = (ax + bx) / 2; cy = Math.max(ay, by) + 34; }
        else if (B.y > A.y) { ay = A.y + A.h + 2; by = B.y - 2; cx = (ax + bx) / 2 + 40; cy = (ay + by) / 2; }
        else { ay = A.y - 2; by = B.y + B.h + 2; cx = (ax + bx) / 2 + 40; cy = (ay + by) / 2; }
        traco(s, `M${ax},${ay} Q${cx},${cy} ${bx},${by}`);
        ponta(s, bx, by, Math.atan2(by - cy, bx - cx));
        return;
      }
      for (const n of nomes) for (const e of alvosDe(n)) for (const c of caixasDe(e)) {
        const s = tinta(c.pag), cy = c.y + c.h / 2;
        const dir = c.x + c.w;
        MK.formas.push({ m, pag: c.pag, x: c.x - 4, y: c.y - 4, w: (tipo === 'seta' ? dir + 52 : tipo === 'check' ? dir + 26 : c.x + c.w) - c.x + 8, h: c.h + 8 });
        moldura(c);
        if (tipo === 'destaque') svgEl('rect', { x: c.x - 2, y: c.y, width: c.w + 4, height: c.h, rx: 3, class: 'pinta' + a, fill: cor }, s);
        else if (tipo === 'risca') traco(s, `M${c.x + 1},${c.y + c.h - 3} L${dir - 1},${c.y + 3}`);
        else if (tipo === 'tachado') traco(s, `M${c.x},${(cy + c.h * .06).toFixed(1)} L${dir},${(cy + c.h * .06).toFixed(1)}`);   // risco horizontal, como o ~~texto~~ do Markdown
        else if (tipo === 'circula') svgEl('ellipse', { cx: c.x + c.w / 2, cy, rx: c.w / 2 + 8, ry: c.h / 2 + 5, class: 'traco' + a, stroke: cor, pathLength: 1 }, s);
        else if (tipo === 'caixa') svgEl('rect', { x: c.x - 4, y: c.y - 2, width: c.w + 8, height: c.h + 4, rx: 2, class: 'traco' + a, stroke: cor, pathLength: 1 }, s);
        else if (tipo === 'seta') { traco(s, `M${dir + 50},${cy} L${dir + 8},${cy}`); ponta(s, dir + 8, cy, Math.PI); }
        else if (tipo === 'texto') {
          guardarPosTexto(m, c.pag, dir + 8, cy, 'meio', 1, cor);
          const t = m === TXT.m ? null : textoMarca(m.dataset.texto || '', cor); if (!t) continue;
          Object.assign(t.style, { left: (dir + 8) + 'px', top: cy + 'px' });
          t.className = 'mk-texto' + a; camadaHtml(c.pag).append(t); if (MK.coletor) MK.coletor.push(t);
          MK.formas[MK.formas.length - 1].w = dir + 14 + tamTexto(t, '1|' + (m.dataset.texto || ''))[0] - c.x;
        }
        else if (tipo === 'check') traco(s, `M${dir + 5},${cy} L${dir + 11},${cy + 7} L${dir + 24},${cy - 10}`);
        else if (tipo === 'cancela-cima' || tipo === 'cancela-baixo') {
          // risco na diagonal do termo, prolongado em seta (proporcional ao termo), com o texto na ponta
          const cima = tipo === 'cancela-cima', x0 = c.x + 1, y0 = cima ? c.y + c.h - 3 : c.y + 3, x1 = dir - 1, y1 = cima ? c.y + 3 : c.y + c.h - 3;
          const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ext = Math.max(12, .5 * L), ex = x1 + dx / L * ext, ey = y1 + dy / L * ext;
          traco(s, `M${x0.toFixed(1)},${y0.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)}`); ponta(s, ex, ey, Math.atan2(dy, dx), 7.7);   // ponta 30% menor que a das outras setas
          const fo = MK.formas[MK.formas.length - 1];
          const caixa = (x, y, w, h) => { const X0 = Math.min(fo.x, x), Y0 = Math.min(fo.y, y); fo.w = Math.max(fo.x + fo.w, x + w) - X0; fo.h = Math.max(fo.y + fo.h, y + h) - Y0; fo.x = X0; fo.y = Y0; };
          caixa(ex - 6, ey - 6, 12, 12);
          guardarPosTexto(m, c.pag, ex + 2, ey, cima ? 'cima' : 'baixo', .7, cor);
          const t = m === TXT.m ? null : textoMarca(m.dataset.texto ?? '0', cor); if (!t) continue;
          t.className = 'mk-texto' + a; t.style.fontSize = '70%';   // como o \\scriptsize do LaTeX
          camadaHtml(c.pag).append(t); if (MK.coletor) MK.coletor.push(t);
          const [tw, th] = tamTexto(t, '.7|' + (m.dataset.texto ?? '0')), tx = ex + 2, ty = cima ? ey - th / 2 + 2 : ey + th / 2 - 4;
          Object.assign(t.style, { left: tx + 'px', top: ty + 'px' });
          caixa(tx, ty - th / 2, tw + 4, th);
        }
      }
    }
    new ResizeObserver(() => { desenharMarcas.forcar = true; clearTimeout(desenharMarcas.t); desenharMarcas.t = setTimeout(() => desenharMarcas(), 60); })
      .observe(document.querySelector('.apostila'));

    // ---------- modo edição: criar e alterar marcações ----------
    // Ao escolher os termos, cada fórmula é desenhada de novo com cada pedaço do LaTeX
    // rotulado (\class{tk-N}{...}); o retângulo arrastado diz quais pedaços foram
    // escolhidos, e o trecho correspondente do LaTeX ganha um \mk{nome}{...}.
    const NAO_TAG = new Set(['pm', 'mp', 'cdot', 'times', 'Imp', 'Rightarrow', 'Leftarrow', 'Leftrightarrow', 'iff', 'implies', 'to', 'le', 'ge', 'leq', 'geq', 'ne', 'neq',
      'approx', 'equiv', 'sim', 'in', 'quad', 'qquad', ',', ';', ':', '!', ' ', '\\', 'displaystyle', 'textstyle', 'scriptstyle', 'phantom', 'hphantom', 'vphantom',
      'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'right', 'nonumber', 'notag', 'label', 'tag', 'hline']);
    const ARGS = { frac: 2, dfrac: 2, tfrac: 2, binom: 2, sqrt: 1, mk: 2, class: 2, textcolor: 2, red: 1, blue: 1, mt: 1, text: 1, mbox: 1, operatorname: 1,
      mathrm: 1, mathbf: 1, mathit: 1, phantom: 1, hphantom: 1, vphantom: 1, hat: 1, bar: 1, overline: 1, underline: 1, vec: 1, dot: 1, ddot: 1, tilde: 1, boxed: 1,
      underbrace: 1, overbrace: 1, label: 1, tag: 1 };
    const SEM_FILHOS = { mt: [0], text: [0], mbox: [0], operatorname: [0], mathrm: [0], mk: [0], class: [0], textcolor: [0], label: [0], tag: [0],
      phantom: [0], hphantom: [0], vphantom: [0] };
    function fechar(tex, i) {   // i aponta para '{'; devolve o índice do '}' correspondente
      let d = 0;
      for (let k = i; k < tex.length; k++) { const c = tex[k]; if (c === '\\') { k++; continue; } if (c === '{') d++; else if (c === '}' && --d === 0) return k; }
      return tex.length - 1;
    }
    function pularEsp(tex, i, e) { while (i < e && /\s/.test(tex[i])) i++; return i; }
    function lerArg(tex, i, e) {
      i = pularEsp(tex, i, e);
      if (tex[i] === '{') { const b = fechar(tex, i); return { a: i + 1, b, fim: b + 1 }; }
      if (tex[i] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(tex.slice(i)); return { a: i, b: i + m[0].length, fim: i + m[0].length, solto: true }; }
      return { a: i, b: i + 1, fim: Math.min(i + 1, e), solto: true };
    }
    function tokenizar(tex, s, e, pai) {
      const seq = { s, e, nos: [], pai };
      let i = s;
      while (i < e) {
        const c = tex[i];
        if (/\s/.test(c) || c === '&') { i++; continue; }
        const no = { s: i, e: i, tag: true, filhos: [], seq };
        if (c === '\\') {
          const m = /^\\([A-Za-z]+|.)/.exec(tex.slice(i, e)); const nome = m[1]; i += m[0].length;
          if (nome === 'left') {   // \left( ... \right) vira um termo só (com o conteúdo como filho)
            const d0 = lerArg(tex, i, e); let d = 1, k = e, ini = d0.fim, fimInt = e;
            const re = /\\(left|right)(?![A-Za-z])/g; re.lastIndex = ini; let r;
            while ((r = re.exec(tex)) && r.index < e) { if (r[1] === 'left') d++; else if (--d === 0) { fimInt = r.index; k = r.index + r[0].length; break; } }
            no.filhos.push(tokenizar(tex, ini, fimInt, no));
            i = lerArg(tex, k, e).fim;
          } else if (nome === 'begin') {
            const env = lerArg(tex, i, e); const nomeEnv = tex.slice(env.a, env.b);
            const fimEnv = tex.indexOf('\\end{' + nomeEnv + '}', env.fim);
            i = fimEnv < 0 ? e : fimEnv + ('\\end{' + nomeEnv + '}').length; no.tag = false;
          } else {
            if (nome === 'sqrt') { const j = pularEsp(tex, i, e); if (tex[j] === '[') i = tex.indexOf(']', j) + 1; }
            const n = ARGS[nome] || 0;
            for (let k = 0; k < n; k++) {
              const a = lerArg(tex, i, e);
              if (!a.solto && !(SEM_FILHOS[nome] || []).includes(k)) no.filhos.push(tokenizar(tex, a.a, a.b, no));
              i = a.fim;
            }
            if (NAO_TAG.has(nome)) no.tag = false;
          }
        } else if (c === '{') { const b = fechar(tex, i); no.filhos.push(tokenizar(tex, i + 1, b, no)); i = b + 1; }
        else { i++; if ('+-=<>,;:.!|/'.includes(c)) no.tag = false; }
        for (;;) {   // expoentes, índices e linhas ficam com a base
          const j = pularEsp(tex, i, e);
          if (tex[j] === "'") { i = j + 1; continue; }
          if (tex[j] === '^' || tex[j] === '_') {
            const a = lerArg(tex, j + 1, e);
            if (!a.solto) no.filhos.push(tokenizar(tex, a.a, a.b, no));
            i = a.fim; continue;
          }
          break;
        }
        no.e = i; seq.nos.push(no);
      }
      return seq;
    }
    function rotular(tex, seq, reg) {
      let out = '', pos = seq.s;
      for (const no of seq.nos) {
        out += tex.slice(pos, no.s);
        let dentro = '', p = no.s;
        for (const f of no.filhos) { dentro += tex.slice(p, f.s) + rotular(tex, f, reg); p = f.e; }
        dentro += tex.slice(p, no.e);
        if (no.tag) { no.id = reg.push(no) - 1; out += '\\class{tk-' + no.id + '}{' + dentro + '}'; } else out += dentro;
        pos = no.e;
      }
      return out + tex.slice(pos, seq.e);
    }
    async function rotularFormula(atual, tex, original) {
      const seq = tokenizar(tex, 0, tex.length, null), reg = [];
      let novo;
      try { novo = await MathJax.tex2svgPromise(rotular(tex, seq, reg), { display: atual.dataset.display === '1' }); } catch (e) { return false; }
      if (novo.querySelector('[data-mjx-error], merror')) return false;
      novo.dataset.tex = tex; novo.dataset.display = atual.dataset.display;
      novo.setAttribute('contenteditable', 'false'); novo.classList.add('rotulado');
      atual.replaceWith(novo);
      MK.esc.push({ el: novo, original, tex, reg });
      return true;
    }
    async function prepararEscolha() {
      MK.esc = [];
      for (const c of [...document.querySelectorAll('.apostila mjx-container')]) if (c.dataset.tex != null) await rotularFormula(c, c.dataset.tex, c);
    }
    function encerrarEscolha() {
      MK.esc.forEach(it => { if (it.el.isConnected) it.el.replaceWith(it.original); });
      MK.esc = [];
    }
    function nomesUsados() {
      const s = new Set();
      document.querySelectorAll('.apostila mjx-container').forEach(c => { for (const m of (c.dataset.tex || '').matchAll(/\\mk\{([\w-]+)\}/g)) s.add(m[1]); });
      document.querySelectorAll('.apostila [data-mk]').forEach(e => s.add(e.dataset.mk));
      return s;
    }
    function novoNome() { const u = nomesUsados(); let k = 1; while (u.has('m' + k)) k++; return 'm' + k; }
    // pedaços do LaTeX dentro do retângulo R (ou sob o ponto, se foi só um clique)
    function escolherNaFormula(it, R, ponto) {
      const cx = b => (b.left + b.right) / 2, cy = b => (b.top + b.bottom) / 2;
      const caixas = it.reg.map(no => { const g = it.el.querySelector('svg .tk-' + no.id); return g ? g.getBoundingClientRect() : null; });
      let sel = [];
      if (ponto) {
        let melhor = -1, area = Infinity;
        caixas.forEach((b, i) => { if (b && b.left - 2 <= R.left && R.left <= b.right + 2 && b.top - 2 <= R.top && R.top <= b.bottom + 2 && b.width * b.height < area) { area = b.width * b.height; melhor = i; } });
        if (melhor >= 0) sel = [it.reg[melhor]];
      } else {
        caixas.forEach((b, i) => { if (b && b.width && cx(b) >= R.left && cx(b) <= R.right && cy(b) >= R.top && cy(b) <= R.bottom) sel.push(it.reg[i]); });
        const S = new Set(sel);
        sel = sel.filter(no => { for (let p = no.seq.pai; p; p = p.seq.pai) if (S.has(p)) return false; return true; });
      }
      if (!sel.length) return null;
      const caminho = no => { const c = []; for (let n = no; n; n = n.seq.pai) c.unshift(n.seq); return c; };
      const cs = sel.map(caminho);
      let k = 0; while (cs.every(c => k < c.length && c[k] === cs[0][k])) k++;
      const S0 = cs[0][k - 1];
      const idx = sel.map(no => { let n = no; while (n.seq !== S0) n = n.seq.pai; return S0.nos.indexOf(n); });
      const i0 = Math.min(...idx), i1 = Math.max(...idx);
      return { s: S0.nos[i0].s, e: S0.nos[i1].e, S0, i0, i1 };
    }
    function nomeExistente(tex, x) {
      const m = /^\\mk\{([\w-]+)\}\s*\{/.exec(tex.slice(x.s, x.e));
      if (m && fechar(tex, x.s + m[0].length - 1) === x.e - 1) return m[1];
      const pai = x.S0.pai;
      if (pai && x.i0 === 0 && x.i1 === x.S0.nos.length - 1 && pai.filhos[0] === x.S0) { const m2 = /^\\mk\{([\w-]+)\}/.exec(tex.slice(pai.s, pai.e)); if (m2) return m2[1]; }
      return null;
    }
    async function escolherRetangulo(R, ponto) {
      for (const it of [...MK.esc]) {
        const B = it.el.getBoundingClientRect();
        if (B.right < R.left || B.left > R.right || B.bottom < R.top || B.top > R.bottom) continue;
        const x = escolherNaFormula(it, R, ponto); if (!x) continue;
        let nome = nomeExistente(it.tex, x);
        if (!nome) {
          nome = novoNome();
          const tex = it.tex.slice(0, x.s) + '\\mk{' + nome + '}{' + it.tex.slice(x.s, x.e) + '}' + it.tex.slice(x.e);
          const original = await renderTex(tex, it.el.dataset.display === '1');
          MK.esc.splice(MK.esc.indexOf(it), 1);
          if (!(await rotularFormula(it.el, tex, original))) it.el.replaceWith(original);
          sujo(true);
        }
        adicionarAlvo(nome);
        return;
      }
      avisar('Nenhum termo aí');
    }
    function escolherTexto() {
      const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed) return;
      const r = sel.getRangeAt(0);
      const n = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
      if (!n.closest('section.pagina') || n.closest('mjx-container')) return;
      if (r.cloneContents().querySelector('mjx-container, .marca')) return avisar('Para fórmulas, arraste sobre os termos');
      const ja = n.closest('[data-mk]');
      if (ja && ja.textContent.trim() === r.toString().trim()) { adicionarAlvo(ja.dataset.mk); sel.removeAllRanges(); return; }
      const s = document.createElement('span'); s.dataset.mk = novoNome();
      s.append(r.extractContents()); r.insertNode(s); sel.removeAllRanges();
      sujo(true); adicionarAlvo(s.dataset.mk);
    }
    // termo escolhido com a ferramenta de marcação: a marcação é criada na hora, na camada da ferramenta
    function adicionarAlvo(nome) {
      if (FERR.tipo !== 'marca') return;
      const tipo = MK.ultimo, cor = corValida(tipo, MK.ultimaCor) ? MK.ultimaCor : MK_PADRAO[tipo];
      let marca = nome;
      if (tipo === 'liga') {
        if (!FERR.pendente) { FERR.pendente = nome; mostrarFerr(); return; }
        if (FERR.pendente === nome) return;
        marca = FERR.pendente + ' ' + nome; FERR.pendente = null;
      }
      const f = camadaDaFerr(); if (!f) return;
      const m = document.createElement('span'); m.className = 'marca'; prepararIcone(m);
      Object.assign(m.dataset, { marca, tipo, cor });
      if (COM_TEXTO(tipo)) m.dataset.texto = tipo === 'texto' ? '' : MK.txt.cancela;
      inserirSobre(f, m); FERR.sel = [m];
      iconesCamada(); sujo(true); mostrarFerr(); desenharMarcas();
      if (COM_TEXTO(tipo)) editarTexto(m, true);
    }
    function rotuloDe(nome) {
      for (const c of document.querySelectorAll('.apostila mjx-container')) {
        const t = c.dataset.tex || '', i = t.indexOf('\\mk{' + nome + '}');
        if (i < 0) continue;
        const a = t.indexOf('{', i + 4 + nome.length + 1);
        return t.slice(a + 1, fechar(t, a)).replace(/\\mk\{[\w-]+\}/g, '').trim();
      }
      const e = document.querySelector('.apostila [data-mk="' + nome + '"]');
      return e ? '“' + e.textContent.trim() + '”' : nome;
    }
    function prepararIcone(m) {   // a sobreposição não aparece no texto: só guarda os dados
      m.setAttribute('contenteditable', 'false'); m.removeAttribute('draggable'); m.removeAttribute('title'); m.innerHTML = '';
    }
    // tira os rótulos (\mk e data-mk) que nenhuma marcação usa mais
    async function limparRotulos() {
      const usados = new Set();
      document.querySelectorAll('.apostila .marca').forEach(m => (m.dataset.marca || '').split(/\s+/).forEach(n => n && usados.add(n)));
      document.querySelectorAll('.apostila [data-mk]').forEach(e => { if (!usados.has(e.dataset.mk)) { e.replaceWith(...e.childNodes); sujo(true); } });
      for (const c of [...document.querySelectorAll('.apostila mjx-container')]) {
        let t = c.dataset.tex; if (t == null || !t.includes('\\mk{')) continue;
        const t0 = t;
        for (const m of [...t0.matchAll(/\\mk\{([\w-]+)\}/g)]) {
          if (usados.has(m[1])) continue;
          const i = t.indexOf('\\mk{' + m[1] + '}'); if (i < 0) continue;
          const a = t.indexOf('{', i + 4 + m[1].length + 1), b = fechar(t, a);
          t = t.slice(0, i) + t.slice(a + 1, b) + t.slice(b + 1);
        }
        if (t !== t0) { c.replaceWith(await renderTex(t, c.dataset.display === '1')); sujo(true); }
      }
      desenharMarcas();
    }
    // botão Marcar: abre com o último tipo usado; a setinha escolhe outro tipo
    MK.ultimo = MK_PADRAO[lembrar('apostila-marca')] ? lembrar('apostila-marca') : 'destaque';
    MK.ultimaCor = lembrar('strata-marca-cor') || '';
    MK.txt = { texto: '', cancela: '0' };   // texto das próximas marcas com texto
    function corDaMarca(t, c) {
      const pal = t === 'destaque' ? MK_CORES : t === 'texto' ? (Strata.temaEscuro() ? MK_CORES_TEXTO_ESCURO : MK_CORES_TEXTO) : MK_TRACOS;
      return pal[c] || pal[MK_PADRAO[t]] || '';
    }
    function escolherUltimo(t, cor) {
      MK.ultimo = t; lembrar('apostila-marca', t);
      if (cor !== undefined) { MK.ultimaCor = cor || ''; lembrar('strata-marca-cor', MK.ultimaCor); }
      const hex = corDaMarca(t, MK.ultimaCor), b = $('b-marcar');
      // destaque: a cor vai na faixa do marca-texto; nos outros, no traço
      // destaque e risco: a cor vai na faixa ou no risco; o x² fica na cor do texto da barra
      b.innerHTML = (t === 'destaque' ? MK_ICONES[t].replace('#f0c000', hex) : RISCOS.includes(t) ? MK_ICONES[t].split('#e01010').join(hex) : MK_ICONES[t]) + emblema(EMB_MARCADOR); b.dataset.tipo = t;
      if (t === 'destaque' || RISCOS.includes(t)) b.style.removeProperty('color'); else b.style.color = hex;
      document.querySelectorAll('#c-marcar .combo-menu button').forEach(b => b.classList.toggle('ativo', b.dataset.tipo === t));
    }
    document.querySelectorAll('#c-marcar .combo-menu button').forEach(b => { b.querySelector('.ci').innerHTML = MK_ICONES[b.dataset.tipo]; });
    escolherUltimo(MK.ultimo);
    $('b-marcar').onclick = () => { if (FERR.tipo === 'marca') fecharFerr(); else abrirFerr('marca'); };
    document.querySelectorAll('#painel-marca [data-tipo]').forEach(b => { b.innerHTML = MK_ICONES[b.dataset.tipo]; });
    // pairar sobre uma marcação (ou sua âncora) destaca a âncora e as marcações da mesma camada
    // pairar sobre o desenho de uma sobreposição destaca a camada inteira: a âncora, o conteúdo
    // e todas as sobreposições dela (marcações e desenhos)
    // pairar sobre a âncora (fa): destaca também o conteúdo da camada
    function pairar(m, fa) {
      const chave = fa || m;
      if (chave === MK.foco) return;
      MK.foco = chave;
      const f = fa || (m && camadaDe(m)), p = f && passoDe(f);
      MK.pairadas = new Set(p ? sobrePasso(p) : m ? [m] : []);
      document.querySelectorAll('.ancora-camada.pairada').forEach(a => a.classList.remove('pairada'));
      const a = p && p.els[0].querySelector(':scope > .ancora-camada'); if (a) a.classList.add('pairada');
      // camada de bloco de código (ou o próprio bloco): a âncora dela aparece destacada no balão do bloco
      document.querySelectorAll('.apostila .codigo-saida .fragment.pairada').forEach(g => g.classList.remove('pairada'));
      const g0 = p && doCodigo(p.els[0]) ? p.els[0] : null;
      const sc = g0 ? g0.closest('.codigo-saida') : a && a.classList.contains('do-bloco') ? a.parentElement.querySelector('.codigo-saida[data-camadas]') : null;
      if (g0) g0.classList.add('pairada');
      if (typeof mostrarBalaoCodigo === 'function' && document.body.classList.contains('editando')) {
        const M = GRUPOS.mostrado;
        if (sc && fa == null) { if (!(M && M.por === 'cursor' && M.codigo !== sc)) mostrarBalaoCodigo(sc, M && M.por === 'cursor' ? 'cursor' : 'sobre'); }
        else if (M && M.codigo && M.por === 'sobre') fecharBalao();
        else if (M && M.codigo) mostrarBalaoCodigo(M.codigo, M.por);
      }
      const sel = CAMADA_SEL && CAMADA_SEL.isConnected && passoDe(CAMADA_SEL);
      if (typeof pintarCamada === 'function') pintarCamada(fa && p ? p.els : sel ? sel.els : []);
      if (!FERR.tipo) desenharMarcas();
    }
    // sobreposição cujo desenho está sob o mouse; de preferência, uma da camada selecionada
    function sobreEm(ev, soDaSelecionada) {
      const pag = ev.target.closest && ev.target.closest('section.pagina'); if (!pag) return null;
      const P = pag.getBoundingClientRect(), x = ev.clientX - P.left, y = ev.clientY - P.top;
      const sob = f => f.pag === pag && x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
      const sel = CAMADA_SEL && CAMADA_SEL.isConnected ? new Set(sobrePasso(passoDe(CAMADA_SEL))) : new Set();
      const achadas = MK.formas.filter(sob).map(f => f.m).filter(m => m.isConnected);
      const daSel = achadas.filter(m => sel.has(m));
      if (soDaSelecionada) return daSel[daSel.length - 1] || null;
      return daSel[daSel.length - 1] || achadas[achadas.length - 1] || null;
    }
    document.addEventListener('mousemove', ev => {
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo') || MK.drag) return;
      if (document.body.classList.contains('desenhando')) return pairar(null);   // desenhando: nada da página reage ao mouse
      const a = ev.target.closest && ev.target.closest('.apostila .ancora-camada');
      if (a && a.parentElement.classList.contains('fragment')) return pairar(null, a.parentElement);
      pairar(sobreEm(ev, false));
    });
    // com a camada selecionada (pela âncora), clicar numa sobreposição dela abre a ferramenta para editá-la;
    // no resto (texto, outras camadas), o clique põe o cursor. Ctrl+clique (Cmd no Mac) numa sobreposição
    // qualquer faz o mesmo, sem precisar selecionar a camada pela âncora
    document.addEventListener('mousedown', ev => {
      if (!document.body.classList.contains('editando') || ev.button !== 0) return;
      if (document.body.classList.contains('escolhendo') || document.body.classList.contains('desenhando')) return;
      if (ev.target.closest && ev.target.closest('.ancora-camada')) return;
      const ctrl = ev.ctrlKey || ev.metaKey;
      if (!CAMADA_SEL && !ctrl) return;
      const m = sobreEm(ev, !ctrl); if (!m) return;
      ev.preventDefault(); ev.stopPropagation();
      $('editor-eq').hidden = true; pairar(null);
      abrirFerr(m.dataset.tipo === 'desenho' ? 'desenho' : 'marca', { obj: m });
    }, true);
    // tipo e cor: valem para as próximas marcações e para as selecionadas
    function corValida(t, c) { return !!c && !!(t === 'texto' ? MK_CORES_TEXTO : MK_CORES)[c]; }
    document.querySelectorAll('#painel-marca [data-tipo]').forEach(b => b.onclick = () => {
      const t = b.dataset.tipo;
      FERR.pendente = null;
      escolherUltimo(t, corValida(t, MK.ultimaCor) ? undefined : MK_PADRAO[t]);
      const sel = FERR.sel.filter(m => m.dataset.tipo !== 'desenho' && ((m.dataset.tipo === 'liga') === (t === 'liga')));
      if (TXT.m && sel.includes(TXT.m) && !COM_TEXTO(t)) fecharTexto();
      sel.forEach(m => { const k0 = COM_TEXTO(m.dataset.tipo) && chaveTexto(m.dataset.tipo); m.dataset.tipo = t; if (!corValida(t, m.dataset.cor)) m.dataset.cor = MK_PADRAO[t]; if (!COM_TEXTO(t)) m.removeAttribute('data-texto'); else if (k0 !== chaveTexto(t) || m.dataset.texto == null) m.dataset.texto = MK.txt[chaveTexto(t)]; });
      if (sel.length) sujo(true);
      // seleção que não aceita o tipo (ligar ↔ um termo): sai da seleção, o tipo vale para as próximas
      if (sel.length < FERR.sel.length) FERR.sel = sel;
      mostrarFerr(); desenharMarcas();
      if (sel.length === 1 && COM_TEXTO(t)) editarTexto(sel[0], false);
    });
    // combo do risco: risco simples ou com seta para cima / para baixo (texto na ponta)
    document.querySelectorAll('#pm-c-risca .combo-menu .ci').forEach(c => { c.innerHTML = MK_ICONES[c.parentElement.dataset.risca]; });
    function riscoNoBotao(t) { const b = document.querySelector('#pm-c-risca > [data-tipo]'); if (b.dataset.tipo === t) return; b.dataset.tipo = t; b.innerHTML = MK_ICONES[t]; b.title = document.querySelector('#pm-c-risca [data-risca="' + t + '"]').textContent; }
    combo('pm-c-risca', b => { riscoNoBotao(b.dataset.risca); document.querySelector('#pm-c-risca > [data-tipo]').click(); });
    document.querySelectorAll('#pm-c-risca .combo-seta, #pm-c-risca .combo-menu button').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); }));
    document.querySelectorAll('#painel-marca [data-cor]').forEach(b => b.onclick = () => {
      const c = b.dataset.cor; escolherUltimo(MK.ultimo, c);
      const sel = FERR.sel.filter(m => m.dataset.tipo !== 'desenho' && corValida(m.dataset.tipo, c));
      sel.forEach(m => { m.dataset.cor = c; });
      if (sel.length) sujo(true);
      mostrarFerr(); desenharMarcas();
    });
    // ---------- texto das marcações e do desenho: escrito no lugar ----------
    // Uma caixa de edição aparece onde o texto fica (à direita do termo, na ponta da seta do risco ou no ponto
    // clicado com o Texto do desenho), na cor e no tamanho dele. Enter ou clicar fora conclui; Esc desfaz.
    // Texto vazio apaga a marcação de texto e o texto do desenho (a seta do risco fica, sem texto).
    const TXT = { m: null, el: null, antes: '' };
    function guardarPosTexto(m, pag, x, y, modo, k, cor) { if (!MK.posTexto.has(m)) MK.posTexto.set(m, { pag, x, y, modo, k, cor }); }
    function editarTexto(m, novo) {
      if (TXT.m === m) { posTexto(); TXT.el.focus(); return; }
      if (TXT.m) fecharTexto();
      // o texto do desenho pode ter várias linhas (Ctrl+Enter quebra a linha)
      const varias = m.dataset.tipo === 'desenho', el = document.createElement(varias ? 'textarea' : 'input');
      if (varias) el.rows = 1; else el.type = 'text';
      el.className = 'mk-editor'; el.spellcheck = false; el.setAttribute('data-strata-temp', '');
      el.placeholder = varias ? 'texto; fórmulas entre $...$; Ctrl+Enter quebra a linha' : 'texto; fórmulas entre $...$'; el.value = m.dataset.texto || '';
      Object.assign(TXT, { m, el, antes: novo && m.dataset.tipo !== 'cancela-cima' && m.dataset.tipo !== 'cancela-baixo' ? '' : m.dataset.texto || '' });
      el.addEventListener('input', () => {
        m.dataset.texto = el.value; sujo(true);
        if (m.dataset.tipo === 'cancela-cima' || m.dataset.tipo === 'cancela-baixo') MK.txt.cancela = el.value;
        posTexto();
      });
      el.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' && varias && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); el.setRangeText('\n', el.selectionStart, el.selectionEnd, 'end'); el.dispatchEvent(new Event('input')); }
        else if (ev.key === 'Enter') { ev.preventDefault(); fecharTexto(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); fecharTexto(true); }
      });
      el.addEventListener('blur', () => { if (TXT.el === el) setTimeout(() => { if (TXT.el === el && document.activeElement !== el) fecharTexto(); }, 0); });
      el.addEventListener('pointerdown', ev => ev.stopPropagation());
      document.body.append(el);
      desenharMarcas(); el.focus(); el.select();
    }
    function fecharTexto(desfazer) {
      const { m, el, antes } = TXT; if (!m) return;
      TXT.m = null; TXT.el = null; el.remove();
      if (desfazer) m.dataset.texto = antes;
      if (!(m.dataset.texto || '').trim() && (m.dataset.tipo === 'texto' || m.dataset.tipo === 'desenho')) { m.remove(); FERR.sel = FERR.sel.filter(x => x !== m); iconesCamada(); }
      sujo(true); mostrarFerr(); desenharMarcas();
    }
    // a caixa fica onde o texto é desenhado (o texto em si some enquanto se escreve)
    function posTexto() {
      const el = TXT.el; if (!el) return;
      const p = MK.posTexto && MK.posTexto.get(TXT.m);
      if (!p || !TXT.m.isConnected) { el.style.display = 'none'; return; }
      const cs = getComputedStyle(camadaHtml(p.pag)), tam = parseFloat(cs.fontSize) * p.k;
      Object.assign(el.style, { display: '', fontSize: tam + 'px', fontFamily: cs.fontFamily, color: p.cor });
      const ctx = posTexto.ctx || (posTexto.ctx = document.createElement('canvas').getContext('2d'));
      ctx.font = tam + 'px ' + cs.fontFamily;
      const linhas = (el.value || el.placeholder).split('\n');
      el.style.width = Math.ceil(Math.max(...linhas.map(l => ctx.measureText(l).width), tam * 2) + 12) + 'px';
      if (el.tagName === 'TEXTAREA') el.style.height = linhas.length * tam * 1.2 + 'px';
      const P = p.pag.getBoundingClientRect(), h = el.offsetHeight, h1 = el.tagName === 'TEXTAREA' ? tam * 1.2 + 5 : h;   // h1: altura da 1ª linha
      const y = p.modo === 'cima' ? p.y - h + 2 : p.modo === 'baixo' ? p.y - 4 : p.y - h1 / 2;
      el.style.left = P.left + scrollX + p.x - 3 + 'px'; el.style.top = P.top + scrollY + y + 'px';
    }

    // ---------- desenho: traços livres na página ----------
    // <span class="marca" data-tipo="desenho" data-tracos="...">, sobreposição da camada (um por traço).
    // Traço: "ferramenta cor espessura: x,y x,y ...". x é medido a partir da esquerda da página e y a partir
    // do alto do bloco em que a camada começa, em px de uma página de 860 px: se o texto de cima muda,
    // o desenho acompanha o bloco.
    const DS_CORES = { preto: '#111111', azul: '#3333cc', laranja: '#ff8000', vermelho: '#d01c1c', verde: '#1b8a3a', roxo: '#8e24aa', amarelo: '#ffe600' };
    const DS_CORES_ESCURO = Object.assign({}, MK_CORES_TEXTO_ESCURO, { amarelo: '#ffe600' });
    const DS_FERR = ['livre', 'marca', 'linha', 'seta', 'ret', 'elipse', 'texto'];
    const DS_TAM_TEXTO = { 1.6: .8, 2.6: 1, 4.5: 1.3 };   // texto do desenho: tamanho pela espessura
    function lerTracos(t) {
      return (t || '').split(';').map(x => x.trim()).filter(Boolean).map(x => {
        const k = x.indexOf(':'); if (k < 0) return null;
        const [ferr, cor, esp, giro] = x.slice(0, k).trim().split(/\s+/);
        const pts = x.slice(k + 1).trim().split(/\s+/).map(p => p.split(',').map(Number)).filter(p => p.length === 2 && p.every(isFinite));
        return DS_FERR.includes(ferr) && pts.length ? { ferr, cor: cor || 'vermelho', esp: +esp || 2.6, giro: +giro || 0, pts } : null;
      }).filter(Boolean);
    }
    const escreverTracos = l => l.map(t => `${t.ferr} ${t.cor} ${t.esp}${t.giro ? ' ' + Math.round(t.giro * 10) / 10 : ''}: ` + t.pts.map(p => p.map(v => Math.round(v * 10) / 10).join(',')).join(' ')).join('; ');
    function simplificar(pts, eps) {   // Ramer-Douglas-Peucker
      if (pts.length < 3) return pts;
      const [a, b] = [pts[0], pts[pts.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      let im = 0, dm = 0;
      for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dm) { dm = d; im = i; } }
      if (dm <= eps) return [a, b];
      return simplificar(pts.slice(0, im + 1), eps).slice(0, -1).concat(simplificar(pts.slice(im), eps));
    }
    // referência do desenho: página, esquerda da página e alto do bloco da âncora (em px da tela) e escala
    function refDesenho(m) {
      if (MEDIDAS && MEDIDAS.refs.has(m)) return MEDIDAS.refs.get(m);
      const r = medirRefDesenho(m);
      if (MEDIDAS) MEDIDAS.refs.set(m, r);
      return r;
    }
    function medirRefDesenho(m) {
      const ancora = m.isConnected ? m : null;
      const bloco = ancora ? (ancora.closest(BLOCOS_L) || ancora.closest('section.pagina')) : DS.bloco;
      const pag = bloco && bloco.closest('section.pagina'); if (!pag) return null;
      const P = pag.getBoundingClientRect(), B = bloco.getBoundingClientRect();
      return { pag, P, x0: 0, y0: B.top - P.top, k: P.width / 860 };
    }
    // geometria de um traço, em px da página
    function formaDoTraco(t, R) {
      const q = t.pts.map(([x, y]) => [R.x0 + x * R.k, R.y0 + y * R.k]), e = t.esp * Math.max(R.k, .5);
      const f = n => n.toFixed(1);
      let d;
      if (t.ferr === 'livre' || t.ferr === 'marca') {
        if (q.length === 1) d = `M${f(q[0][0])},${f(q[0][1])} l0.01,0`;
        else { d = `M${f(q[0][0])},${f(q[0][1])}`; for (let i = 1; i < q.length - 1; i++) d += ` Q${f(q[i][0])},${f(q[i][1])} ${f((q[i][0] + q[i + 1][0]) / 2)},${f((q[i][1] + q[i + 1][1]) / 2)}`; const z = q[q.length - 1]; d += ` L${f(z[0])},${f(z[1])}`; }
      } else {
        const [a, b] = [q[0], q[q.length - 1]];
        if (t.ferr === 'linha') d = `M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])}`;
        else if (t.ferr === 'seta') {
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = 7 + 2.2 * e, p = k => f(b[0] - c * Math.cos(ang + k)) + ',' + f(b[1] - c * Math.sin(ang + k));
          d = `M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])} M${p(.45)} L${f(b[0])},${f(b[1])} L${p(-.45)}`;
        } else if (t.ferr === 'ret') { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]); d = `M${f(x)},${f(y)} h${f(w)} v${f(h)} h${f(-w)} Z`; }
        else { const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rx = Math.abs(b[0] - a[0]) / 2 || .5, ry = Math.abs(b[1] - a[1]) / 2 || .5; d = `M${f(cx - rx)},${f(cy)} A${f(rx)},${f(ry)} 0 1 0 ${f(cx + rx)},${f(cy)} A${f(rx)},${f(ry)} 0 1 0 ${f(cx - rx)},${f(cy)}`; }
      }
      const cx = (Math.min(...q.map(p => p[0])) + Math.max(...q.map(p => p[0]))) / 2, cy = (Math.min(...q.map(p => p[1])) + Math.max(...q.map(p => p[1]))) / 2;
      return { d, e: t.ferr === 'marca' ? Math.max(12, e * 4) : e, q, giro: t.giro || 0, cx, cy };
    }
    // girar um ponto (a) em torno de c
    const girar = (p, c, a) => { const r = a * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]; };
    // caixa do traço sem o giro, em unidades guardadas: [x0, y0, x1, y1]
    function caixaDoTraco(t) {
      const xs = t.pts.map(p => p[0]), ys = t.pts.map(p => p[1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
    function pontosDaForma(t, R) {   // pontos do contorno (já girados), para a caixa e o pairar
      const { q, giro, cx, cy } = formaDoTraco(t, R);
      let l = q;
      if (t.ferr === 'ret' || t.ferr === 'elipse') {
        const [a, b] = [q[0], q[q.length - 1]];
        if (t.ferr === 'ret') l = [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]], [a[0], a[1]]];
        else { l = []; const rx = Math.abs(b[0] - a[0]) / 2, ry = Math.abs(b[1] - a[1]) / 2; for (let i = 0; i <= 36; i++) l.push([cx + rx * Math.cos(i / 36 * 2 * Math.PI), cy + ry * Math.sin(i / 36 * 2 * Math.PI)]); }
      }
      return giro ? l.map(p => girar(p, [cx, cy], giro)) : l;
    }
    // cantos da moldura (em px da página): caixa sem giro, com folga, girada em torno do centro
    function molduraDoTraco(t, R) {
      const { e, giro } = formaDoTraco(t, R), [a, b, c, d] = caixaDoTraco(t), f = e / 2 + 6;
      const x0 = R.x0 + a * R.k - f, y0 = R.y0 + b * R.k - f, x1 = R.x0 + c * R.k + f, y1 = R.y0 + d * R.k + f, ce = [(x0 + x1) / 2, (y0 + y1) / 2];
      return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => giro ? girar(p, ce, giro) : p);
    }
    function desenharDesenho(m, anima, estado) {
      const R = refDesenho(m); if (!R) return;
      const s = tinta(R.pag), paleta = Strata.temaEscuro() ? DS_CORES_ESCURO : DS_CORES;
      const tracos = lerTracos(m.dataset.tracos); if (!tracos.length) return;
      let atraso = 0;
      tracos.forEach(t => {
        if (t.ferr === 'texto') {   // texto: o ponto guardado é o começo do texto, na altura do meio dele
          const px = R.x0 + t.pts[0][0] * R.k, py = R.y0 + t.pts[0][1] * R.k;
          guardarPosTexto(m, R.pag, px, py, 'meio', DS_TAM_TEXTO[t.esp] || 1, paleta[t.cor] || paleta.vermelho);
          const el = m === TXT.m ? null : textoMarca(m.dataset.texto || '', paleta[t.cor] || paleta.vermelho); if (!el) return;
          el.className = 'mk-texto ds-texto' + (anima ? ' anima' : '') + (estado === 'apagada' ? ' apagada' : '') + ((estado === 'foco' || estado === 'recorte') && m !== DS.rascunho ? ' foco' : '');
          Object.assign(el.style, { left: px + 'px', top: py + 'px', fontSize: (DS_TAM_TEXTO[t.esp] || 1) * 100 + '%' });
          if (anima) { el.style.animationDelay = atraso + 's'; atraso += .3; }
          camadaHtml(R.pag).append(el); if (MK.coletor) MK.coletor.push(el);
          // várias linhas: o ponto guardado fica no meio da primeira; as outras descem
          const w = el.offsetWidth, h = el.offsetHeight, lh = h / ((m.dataset.texto || '').split('\n').length || 1);
          el.style.top = (py - lh / 2 + h / 2) + 'px';
          MK.formas.push({ m, pag: R.pag, x: px - 4, y: py - lh / 2 - 4, w: w + 8, h: h + 8 });
          return;
        }
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const { d, e, giro, cx, cy } = formaDoTraco(t, R);
        const el = svgEl('path', { d, class: 'traco' + (t.ferr === 'marca' ? ' marca-livre' : '') + (anima ? ' anima' : '') + (estado === 'apagada' ? ' apagada' : ''), stroke: paleta[t.cor] || paleta.vermelho, pathLength: 1 }, s);
        if (giro) el.setAttribute('transform', `rotate(${giro} ${cx.toFixed(1)} ${cy.toFixed(1)})`);
        el.style.strokeWidth = e;
        const pts = pontosDaForma(t, R);
        let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (anima) { const dur = Math.min(1.2, Math.max(.25, L / 700)); el.style.animationDuration = dur + 's'; el.style.animationDelay = atraso + 's'; atraso += dur * .8; }
        pts.forEach(([x, y]) => { x0 = Math.min(x0, x - e); y0 = Math.min(y0, y - e); x1 = Math.max(x1, x + e); y1 = Math.max(y1, y + e); });
        // cada traço tem a sua área (pairar) e a sua moldura (destaque), como as marcações
        MK.formas.push({ m, pag: R.pag, x: x0 - 4, y: y0 - 4, w: x1 - x0 + 8, h: y1 - y0 + 8 });
        if ((estado === 'foco' || estado === 'recorte') && m !== DS.rascunho) {
          // moldura na caixa do traço, girada com ele (retângulo e elipse guardam o giro)
          const c = molduraDoTraco(t, R);
          svgEl('polygon', { points: c.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '), class: 'moldura' + (estado === 'recorte' ? ' recorte' : '') }, s);
        }
      });
    }

    function mostrarDesenho() { mostrarFerr(); }
    try { const g = JSON.parse(lembrar('strata-desenho') || '{}'); if (DS_FERR.includes(g.ferr)) DS.ferr = g.ferr; if (DS_CORES[g.cor]) DS.cor = g.cor; if (['1.6', '2.6', '4.5'].includes(g.esp)) DS.esp = g.esp; } catch (e) {}
    const guardarEscolha = () => { lembrar('strata-desenho', JSON.stringify({ ferr: DS.ferr, cor: DS.cor, esp: DS.esp })); mostrarBotaoDesenho(); };
    // botão Desenhar: a última ferramenta, na última cor, com a pena como emblema
    function ferrBotao() { return DS_FERR.includes(DS.ferr) ? DS.ferr : 'livre'; }
    function mostrarBotaoDesenho() {
      const f = ferrBotao(), hex = (Strata.temaEscuro() ? DS_CORES_ESCURO : DS_CORES)[DS.cor] || '', b = $('b-desenho');
      const ic = document.querySelector('#painel-desenho [data-ferr="' + f + '"]').innerHTML;
      b.innerHTML = (f === 'marca' ? ic.replace('#f0c000', hex) : ic) + emblema(EMB_PENA);
      if (f === 'marca') b.style.removeProperty('color'); else b.style.color = hex;
      document.querySelectorAll('#c-desenho .combo-menu button').forEach(x => x.classList.toggle('ativo', x.dataset.ferr === f));
    }
    document.querySelectorAll('#c-desenho .combo-menu button').forEach(x => { x.querySelector('.ci').innerHTML = document.querySelector('#painel-desenho [data-ferr="' + x.dataset.ferr + '"]').innerHTML; });
    function escolherFerr(f) {
      DS.ferr = f;
      if (DS.ferr === 'marca' && !['amarelo', 'verde', 'azul', 'laranja'].includes(DS.cor)) DS.cor = 'amarelo';   // marca-texto: cor clara
      else if (DS.ferr !== 'marca' && DS.cor === 'amarelo') DS.cor = 'vermelho';
      guardarEscolha(); mostrarDesenho();
    }
    // a cor do botão muda com o tema
    new MutationObserver(() => { mostrarBotaoDesenho(); escolherUltimo(MK.ultimo); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    document.querySelectorAll('#painel-desenho [data-ferr]').forEach(b => b.onclick = () => escolherFerr(b.dataset.ferr));
    mostrarBotaoDesenho();
    // cor e espessura: valem para os próximos traços e para os selecionados
    function mudarTracos(f) {
      const sel = FERR.sel.filter(m => m.dataset.tipo === 'desenho'); if (!sel.length) return;
      sel.forEach(m => { const l = lerTracos(m.dataset.tracos); l.forEach(f); m.dataset.tracos = escreverTracos(l); });
      sujo(true); desenharMarcas();
    }
    document.querySelectorAll('#painel-desenho [data-dcor]').forEach(b => b.onclick = () => { DS.cor = b.dataset.dcor; guardarEscolha(); mudarTracos(t => { t.cor = DS.cor; }); mostrarDesenho(); });
    document.querySelectorAll('#painel-desenho [data-esp]').forEach(b => b.onclick = () => { DS.esp = b.dataset.esp; guardarEscolha(); mudarTracos(t => { t.esp = +DS.esp; }); mostrarDesenho(); });
    document.querySelectorAll('#painel-desenho button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    $('b-desenho').onclick = () => { if (FERR.tipo === 'desenho') fecharFerr(); else abrirFerr('desenho'); };
    // traçar
    function pontoDe(ev) {
      const R = refDesenho(DS.rascunho); if (!R) return null;
      return { R, x: (ev.clientX - R.P.left - R.x0) / R.k, y: (ev.clientY - R.P.top - R.y0) / R.k };
    }
    function desenharVivo() {
      const v = DS.vivo; if (!v || v.t.ferr === 'texto') return;
      const R = refDesenho(DS.rascunho); if (!R) return;
      if (!v.el || !v.el.isConnected) { v.el = svgEl('path', { class: 'traco' + (v.t.ferr === 'marca' ? ' marca-livre' : '') }, tinta(R.pag)); }
      const { d, e } = formaDoTraco(v.t, R);
      v.el.setAttribute('d', d); v.el.setAttribute('stroke', (Strata.temaEscuro() ? DS_CORES_ESCURO : DS_CORES)[v.t.cor]); v.el.style.strokeWidth = e;
    }
    const naPagina = ev => DS.rascunho && document.body.classList.contains('desenhando') && !FERR.selecionar && !FERR.recorte && ev.target.closest && !ev.target.closest('.ancora-camada') && ev.target.closest('section.pagina');
    // clicar fora da caixa de texto conclui o texto (antes de qualquer outra coisa do clique)
    addEventListener('pointerdown', ev => { if (TXT.el && ev.target !== TXT.el && !(ev.target.closest && ev.target.closest('.barra-ferr'))) { fecharTexto(); TXT.fechouEm = ev; } }, true);
    const textoDoDesenho = m => !!m && m.dataset.tipo === 'desenho' && (lerTracos(m.dataset.tracos)[0] || {}).ferr === 'texto';
    addEventListener('pointerdown', ev => {
      const pag = naPagina(ev); if (!pag) return;
      ev.preventDefault(); ev.stopPropagation();
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      // Texto: clicar num texto da camada edita esse texto, em vez de criar outro
      if (DS.ferr === 'texto') { if (TXT.fechouEm === ev) return; const o = objetoEm(ev); if (textoDoDesenho(o)) return editarTexto(o, false); }   // o clique que concluiu um texto não cria outro
      DS.bloco = blocoDaFerr();
      const R = refDesenho(DS.rascunho);
      if (!R || R.pag !== pag) return avisar('Desenhe na mesma página da camada');
      try { pag.setPointerCapture(ev.pointerId); } catch (e) {}
      const p = pontoDe(ev);
      DS.vivo = { id: ev.pointerId, t: { ferr: DS.ferr, cor: DS.cor, esp: +DS.esp, pts: [[p.x, p.y]] } };
      desenharVivo();
    }, true);
    addEventListener('pointermove', ev => {
      const v = DS.vivo; if (!v || ev.pointerId !== v.id) return;
      ev.preventDefault();
      const p = pontoDe(ev); if (!p || v.t.ferr === 'texto') return;
      if (v.t.ferr === 'livre' || v.t.ferr === 'marca') { const u = v.t.pts[v.t.pts.length - 1]; if (Math.hypot(p.x - u[0], p.y - u[1]) < 1) return; v.t.pts.push([p.x, p.y]); }
      else v.t.pts[1] = [p.x, p.y];
      desenharVivo();
    }, true);
    const soltarTraco = ev => {
      const v = DS.vivo; if (!v || ev.pointerId !== v.id) return;
      DS.vivo = null;
      const t = v.t;
      if (t.ferr === 'texto') { }   // texto: um clique abre a caixa ali (ver abaixo)
      else if (t.ferr === 'livre' || t.ferr === 'marca') t.pts = simplificar(t.pts, .6);
      else if (t.pts.length < 2 || Math.hypot(t.pts[1][0] - t.pts[0][0], t.pts[1][1] - t.pts[0][1]) < 3) { if (v.el) v.el.remove(); return; }   // clique sem arrastar
      // cada traço é um objeto da camada, guardado na hora
      const R0 = refDesenho(DS.rascunho), f = camadaDaFerr();
      if (v.el) v.el.remove();
      if (!f) return;
      const m = document.createElement('span'); m.className = 'marca'; m.dataset.tipo = 'desenho'; prepararIcone(m);
      inserirSobre(f, m);
      const R1 = refDesenho(m);
      if (R0 && R1 && (Math.abs(R1.y0 - R0.y0) > .5 || R1.pag !== R0.pag)) t.pts = t.pts.map(([px, py]) => [(R0.P.left + px * R0.k - R1.P.left) / R1.k, (R0.P.top + R0.y0 + py * R0.k - R1.P.top - R1.y0) / R1.k]);
      m.dataset.tracos = escreverTracos([t]);
      if (t.ferr === 'texto') m.dataset.texto = '';
      iconesCamada(); sujo(true); desenharMarcas();
      if (t.ferr === 'texto') editarTexto(m, true);
    };
    addEventListener('pointerup', soltarTraco, true); addEventListener('pointercancel', soltarTraco, true);
    // enquanto desenha, os cliques na página não chegam ao editor
    ['mousedown', 'mouseup', 'click', 'dblclick', 'dragstart', 'contextmenu'].forEach(k => addEventListener(k, ev => { if (naPagina(ev)) { ev.preventDefault(); ev.stopPropagation(); } }, true));
    // ---------- ferramentas de marcação e desenho: barra abaixo da barra superior ----------
    // O botão da barra superior liga e desliga a ferramenta. Os objetos (uma marcação por termo, um desenho
    // por traço) são guardados na hora, na camada em que estava o cursor (fora de camada, uma camada nova é
    // criada ali). Com Selecionar, clicar num objeto o seleciona: as opções da barra passam a valer para ele;
    // × ou Del apaga, Ctrl+A seleciona os da camada, Ctrl+X leva para a camada clicada em seguida.
    $('barra').append($('painel-marca'), $('painel-desenho'));
    document.querySelectorAll('#painel-marca button, #painel-desenho button, #b-x-sobre').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); }));
    function camadaDaFerr() {
      if (FERR.camada && FERR.camada.isConnected) return FERR.camada;
      if (!FERR.range || !FERR.range.startContainer.isConnected) { avisar('Escolha a camada: clique numa âncora'); return null; }
      const r = FERR.range.cloneRange(); r.collapse(false);
      // depois do <br> que fecha o bloco, a camada nova cairia numa linha vazia: entra antes dele
      let ant = r.startContainer.nodeType === 1 ? r.startContainer.childNodes[r.startOffset - 1] : (r.startOffset === 0 ? r.startContainer.previousSibling : null);
      while (ant && ant.nodeType === 3 && !ant.data.replace(/​/g, '')) ant = ant.previousSibling;
      if (ant && ant.nodeName === 'BR' && !(ant.nextSibling && ant.nextSibling.textContent.replace(/[\s​]/g, ''))) r.setStartBefore(ant);
      const mj = noDe(r.startContainer).closest('mjx-container'); if (mj) { r.setStartAfter(mj); r.collapse(true); }
      FERR.camada = camadaParaNova(r);
      return FERR.camada;
    }
    // bloco de referência dos traços novos: o da camada (ou o do ponto em que ela vai ser criada)
    function blocoDaFerr() {
      if (FERR.camada && FERR.camada.isConnected) return blocoDaCamada(FERR.camada);
      const n = FERR.range && noDe(FERR.range.startContainer);
      return n ? (n.closest(BLOCOS_L) || n.closest('section.pagina')) : null;
    }
    // opções: abrir pelo botão (objetos novos) ou por um objeto (edição dele); camada: a de antes de um Ctrl+Z
    async function abrirFerr(tipo, op) {
      op = op || {};
      if (!op.obj && !op.camada && !op.reabrir && CAMADA_SEL && CAMADA_SEL.isConnected && doCodigo(CAMADA_SEL)) op = { camada: CAMADA_SEL };   // camada do código selecionada: a ferramenta entra nela
      if (FERR.tipo) fecharFerr(true);
      if (!op.obj && !op.camada && !op.reabrir) { lerCursor(); if (!ED.range || !ED.range.startContainer.isConnected) return avisar('Clique no texto, na camada em que ' + (tipo === 'desenho' ? 'o desenho' : 'a marcação') + ' deve entrar'); }
      if (MK.limpeza) await MK.limpeza;
      Object.assign(FERR, { tipo, dica: op.reabrir ? FERR.dica : null, sel: op.obj ? [op.obj] : [], selecionar: !!op.obj && tipo === 'desenho', recorte: null, pendente: null,
        camada: op.obj ? camadaDe(op.obj) : op.camada || (op.reabrir ? null : camadaDoPonto(ED.range)), range: op.obj || op.camada || op.reabrir ? null : ED.range.cloneRange() });
      $('editor-eq').hidden = true; pairar(null); focarCamada(null);
      document.querySelectorAll('section.pagina').forEach(s => s.setAttribute('contenteditable', 'false'));
      getSelection().removeAllRanges();
      document.body.classList.add(tipo === 'marca' ? 'escolhendo' : 'desenhando');
      if (tipo === 'desenho') { DS.rascunho = document.createElement('span'); DS.rascunho.dataset.tipo = 'desenho'; DS.rascunho.dataset.tracos = ''; DS.bloco = blocoDaFerr(); }
      $(tipo === 'marca' ? 'painel-marca' : 'painel-desenho').hidden = false;
      $('b-marcar').classList.toggle('ligada', tipo === 'marca'); $('b-desenho').classList.toggle('ligada', tipo === 'desenho');
      mostrarFerr();
      if (tipo === 'marca') await prepararEscolha();
      desenharMarcas();
    }
    // silencioso: sem limpar rótulos nem guardar no histórico (Ctrl+Z com a ferramenta ligada)
    function fecharFerr(silencioso) {
      if (!FERR.tipo) return;
      if (TXT.m) fecharTexto();
      const t = FERR.tipo;
      Object.assign(FERR, { tipo: null, camada: null, range: null, sel: [], selecionar: false, recorte: null, pendente: null });
      if (t === 'marca') { encerrarEscolha(); document.body.classList.remove('escolhendo'); $('painel-marca').hidden = true; }
      else { DS.rascunho = null; DS.vivo = null; DS.bloco = null; document.body.classList.remove('desenhando'); $('painel-desenho').hidden = true; }
      document.body.classList.remove('recortando');
      $('b-marcar').classList.remove('ligada'); $('b-desenho').classList.remove('ligada');
      if (document.body.classList.contains('editando')) document.querySelectorAll('section.pagina').forEach(s => s.setAttribute('contenteditable', 'true'));
      document.querySelectorAll('.alca-marca, .alca-ds').forEach(a => a.remove());
      if (silencioso) return;
      iconesCamada(); desenharMarcas();
      if (t === 'marca') MK.limpeza = limparRotulos();
      histAgendar();
    }
    // dicas da ferramenta: num balão abaixo da barra, só quando mudam
    function dica(t) { if (t === FERR.dica) return; FERR.dica = t; if (t) avisar(t, 4000); }
    // a barra mostra as opções do objeto selecionado (ou as que valem para os próximos)
    function mostrarFerr() {
      if (!FERR.tipo) return;
      document.querySelectorAll('.barra-ferr .b-selecionar').forEach(b => b.classList.toggle('ativo', FERR.selecionar));
      const um = FERR.sel.length === 1 ? FERR.sel[0] : null;
      if (FERR.tipo === 'marca') {
        const t = um ? um.dataset.tipo : MK.ultimo, c = um ? um.dataset.cor : (corValida(t, MK.ultimaCor) ? MK.ultimaCor : MK_PADRAO[t]);
        $('pm-cores-texto').hidden = t !== 'texto'; $('pm-cores-marca').hidden = t === 'texto';
        if (RISCOS.includes(t)) riscoNoBotao(t);
        document.querySelectorAll('#painel-marca [data-tipo]').forEach(b => b.classList.toggle('ativo', b.dataset.tipo === t));
        document.querySelectorAll('#painel-marca [data-cor]').forEach(b => b.classList.toggle('ativo', b.dataset.cor === c));
        dica(FERR.recorte ? 'Clique na camada para onde a marcação vai (Esc cancela)' : FERR.pendente ? 'Agora escolha o segundo termo' : 'Arraste de termo a termo na fórmula (no texto, selecione o trecho) para marcar; clique numa marcação para editá-la' + (COM_TEXTO(t) ? ' (o texto se escreve ali mesmo)' : ''));
      } else {
        const t0 = um && lerTracos(um.dataset.tracos)[0];
        const cor = t0 ? t0.cor : DS.cor, esp = t0 ? String(t0.esp) : DS.esp;
        document.querySelectorAll('#painel-desenho [data-ferr]').forEach(b => b.classList.toggle('ativo', !FERR.selecionar && b.dataset.ferr === DS.ferr));
        document.querySelectorAll('#painel-desenho [data-dcor]').forEach(b => b.classList.toggle('ativo', b.dataset.dcor === cor));
        document.querySelectorAll('#painel-desenho [data-esp]').forEach(b => b.classList.toggle('ativo', b.dataset.esp === esp));
        const tx = t0 ? t0.ferr === 'texto' : DS.ferr === 'texto';
        document.querySelectorAll('#painel-desenho [data-esp]').forEach(b => { b.title = tx ? { 1.6: 'Texto pequeno', 2.6: 'Texto médio', 4.5: 'Texto grande' }[b.dataset.esp] : { 1.6: 'Fino', 2.6: 'Médio', 4.5: 'Grosso' }[b.dataset.esp]; });
        dica(FERR.recorte ? 'Clique na camada para onde o desenho vai (Esc cancela)' : FERR.selecionar ? 'Clique num traço para selecioná-lo' : '');
      }
    }
    document.querySelectorAll('.barra-ferr .b-selecionar').forEach(b => b.onclick = () => {
      FERR.selecionar = !FERR.selecionar; FERR.pendente = null; if (!FERR.selecionar) FERR.sel = [];
      mostrarFerr(); desenharMarcas();
    });
    // na ferramenta de desenho, escolher uma ferramenta volta a desenhar
    document.querySelectorAll('#painel-desenho [data-ferr]').forEach(b => b.addEventListener('click', () => { if (FERR.selecionar) { FERR.selecionar = false; FERR.sel = []; mostrarFerr(); desenharMarcas(); } }));
    // × no canto inferior direito da moldura dos selecionados
    function posXSobre() {
      const b = $('b-x-sobre'); if (!b) return;
      const sel = FERR.tipo && !FERR.recorte ? FERR.sel : [];
      const fs = MK.formas.filter(f => sel.includes(f.m));
      if (!fs.length) { b.hidden = true; return; }
      const f = fs.reduce((a, f) => { const P = f.pag.getBoundingClientRect(), x = P.left + f.x + f.w, y = P.top + f.y + f.h; return { x: Math.max(a.x, x), y: Math.max(a.y, y) }; }, { x: -Infinity, y: -Infinity });
      const fora = umDesenho() ? 16 : 0;   // com as alças do desenho, o × fica um pouco mais para fora
      b.hidden = false; b.style.left = (f.x + scrollX - 4 + fora) + 'px'; b.style.top = (f.y + scrollY - 4 + fora) + 'px';
    }
    addEventListener('scroll', () => { if (FERR.sel.length) posXSobre(); }, { passive: true });
    // ---------- desenho selecionado: mover, girar e redimensionar ----------
    const GESTO = { g: null };
    function umDesenho() { return FERR.tipo === 'desenho' && !FERR.recorte && FERR.sel.length === 1 && FERR.sel[0].isConnected ? FERR.sel[0] : null; }
    function desenharAlcasDesenho() {
      document.querySelectorAll('.alca-ds').forEach(a => a.remove());
      const m = umDesenho(); if (!m) return;
      const R = refDesenho(m), t = lerTracos(m.dataset.tracos)[0]; if (!R || !t || t.ferr === 'texto') return;   // texto: só mover (tamanho pela espessura)
      const c = molduraDoTraco(t, R), P = R.pag.getBoundingClientRect();
      const por = (cls, p, titulo, i) => {
        const a = document.createElement('div'); a.className = 'alca-ds ' + cls; a.title = titulo; if (i !== undefined) a.dataset.i = i;
        a.style.left = P.left + p[0] + scrollX + 'px'; a.style.top = P.top + p[1] + scrollY + 'px'; document.body.append(a);
      };
      c.forEach((p, i) => por('canto c' + i, p, 'Arraste para redimensionar (Shift mantém a proporção)', i));
      // giro: um pouco acima do meio da borda de cima (girada com o traço)
      const mt = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2], ce = [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2];
      const L = Math.hypot(mt[0] - ce[0], mt[1] - ce[1]) || 1;
      por('giro', [mt[0] + (mt[0] - ce[0]) / L * 22, mt[1] + (mt[1] - ce[1]) / L * 22], 'Arraste para girar (Shift: de 15 em 15°)');
    }
    function pontoGuardado(ev, R) { const P = R.pag.getBoundingClientRect(); return [(ev.clientX - P.left - R.x0) / R.k, (ev.clientY - P.top - R.y0) / R.k]; }
    function iniciarMover(ev, alvo) {
      novoGesto(ev);   // cada arrasto é um passo do desfazer
      GESTO.g = { tipo: 'mover', alvo, id: ev.pointerId, x: ev.clientX, y: ev.clientY, mudou: false, soma: false,
        itens: FERR.sel.map(m => ({ m, R: refDesenho(m), l: lerTracos(m.dataset.tracos) })).filter(it => it.R) };
    }
    addEventListener('pointerdown', ev => {
      const a = ev.target.closest && ev.target.closest('.alca-ds'); if (!a) return;
      const m = umDesenho(); if (!m) return;
      ev.preventDefault(); ev.stopImmediatePropagation(); novoGesto(ev);
      const R = refDesenho(m), t = lerTracos(m.dataset.tracos)[0]; if (!R || !t) return;
      GESTO.g = { tipo: a.classList.contains('giro') ? 'giro' : 'canto', i: +a.dataset.i, m, R, t, p0: pontoGuardado(ev, R), id: ev.pointerId, mudou: false };
    }, true);
    addEventListener('pointermove', ev => {
      const g = GESTO.g; if (!g || ev.pointerId !== g.id) return;
      ev.preventDefault();
      if (g.tipo === 'mover') {
        const dx = ev.clientX - g.x, dy = ev.clientY - g.y;
        if (!g.mudou && Math.abs(dx) + Math.abs(dy) < 3) return;
        g.mudou = true;
        g.itens.forEach(it => { it.m.dataset.tracos = escreverTracos(it.l.map(t => ({ ...t, pts: t.pts.map(p => [p[0] + dx / it.R.k, p[1] + dy / it.R.k]) }))); });
      } else {
        g.mudou = true;
        const p = pontoGuardado(ev, g.R), t = g.t, [a, b, c, d] = caixaDoTraco(t), ce = [(a + c) / 2, (b + d) / 2], th = t.giro || 0, cx = t.ferr === 'ret' || t.ferr === 'elipse';
        let n;
        if (g.tipo === 'giro') {
          let ang = (Math.atan2(p[1] - ce[1], p[0] - ce[0]) - Math.atan2(g.p0[1] - ce[1], g.p0[0] - ce[0])) * 180 / Math.PI;
          if (ev.shiftKey) ang = Math.round((th + ang) / 15) * 15 - th;
          n = cx ? { ...t, giro: ((th + ang) % 360 + 360) % 360 } : { ...t, pts: t.pts.map(q => girar(q, ce, ang)) };
        } else {
          // o canto oposto fica parado na tela; a diagonal nova segue o ponteiro (nos eixos do traço girado)
          const cs = [[a, b], [c, b], [c, d], [a, d]], o = cs[(g.i + 2) % 4], dv = [cs[g.i][0] - o[0], cs[g.i][1] - o[1]];
          const W = girar(o, ce, th);
          let v = girar([p[0] - W[0], p[1] - W[1]], [0, 0], -th);
          if (ev.shiftKey && dv[0] && dv[1]) { const k = Math.max(Math.abs(v[0] / dv[0]), Math.abs(v[1] / dv[1])); v = [Math.sign(v[0] || 1) * Math.abs(dv[0]) * k, Math.sign(v[1] || 1) * Math.abs(dv[1]) * k]; }
          if (cx) {
            const vg = girar(v, [0, 0], th), nc = [W[0] + vg[0] / 2, W[1] + vg[1] / 2];
            n = { ...t, pts: [[nc[0] - v[0] / 2, nc[1] - v[1] / 2], [nc[0] + v[0] / 2, nc[1] + v[1] / 2]] };
          } else {
            const sx = dv[0] ? v[0] / dv[0] : 1, sy = dv[1] ? v[1] / dv[1] : 1;
            n = { ...t, pts: t.pts.map(q => [o[0] + (q[0] - o[0]) * sx, o[1] + (q[1] - o[1]) * sy]) };
          }
        }
        g.m.dataset.tracos = escreverTracos([n]);
      }
      desenharMarcas();
    }, true);
    const fimGesto = ev => {
      const g = GESTO.g; if (!g || ev.pointerId !== g.id) return;
      GESTO.g = null;
      if (g.mudou) sujo(true);
      else if (g.tipo === 'mover') FERR.sel = [g.alvo];   // clique sem arrastar: só ele fica selecionado
      mostrarFerr(); desenharMarcas();
    };
    addEventListener('pointerup', fimGesto, true);
    addEventListener('pointercancel', fimGesto, true);
    function apagarSelecionados() {
      if (!FERR.sel.length) return;
      FERR.sel.forEach(m => m.remove()); FERR.sel = [];
      sujo(true); mostrarFerr(); desenharMarcas();
    }
    $('b-x-sobre').onclick = apagarSelecionados;
    // objeto da ferramenta sob o mouse (o menor, se houver vários)
    function objetoEm(ev) {
      const pag = ev.target.closest && ev.target.closest('section.pagina'); if (!pag) return null;
      const P = pag.getBoundingClientRect(), x = ev.clientX - P.left, y = ev.clientY - P.top;
      // só os objetos da camada da ferramenta: os de outras camadas (apagados) não se editam
      const daFerr = FERR.camada && FERR.camada.isConnected ? new Set(sobrePasso(passoDe(FERR.camada))) : new Set();
      const ok = m => m.isConnected && m !== DS.rascunho && daFerr.has(m) && ((m.dataset.tipo === 'desenho') === (FERR.tipo === 'desenho'));
      const fs = MK.formas.filter(f => f.pag === pag && ok(f.m) && x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h);
      fs.sort((a, b) => a.w * a.h - b.w * b.h);
      return fs.length ? fs[0].m : null;
    }
    // camada do ponto clicado (âncora, conteúdo de uma camada; fora de camada, cria uma ali)
    function camadaDoClique(ev) {
      const a = ev.target.closest && ev.target.closest('.apostila .ancora-camada');
      if (a && a.parentElement.classList.contains('fragment')) return a.parentElement;
      const r = cursorNoPonto(ev.clientX, ev.clientY); if (!r || !noDe(r.startContainer).closest('section.pagina')) return null;
      const f = camadaDoPonto(r); if (f) return f;
      const mj = noDe(r.startContainer).closest('mjx-container'); if (mj) { r.setStartAfter(mj); r.collapse(true); }
      const nova = criarCamada(r); if (nova) iconesCamada();
      return nova;
    }
    // cliques na página com a ferramenta ligada: Ctrl+X (escolher a camada), âncora (camada dos objetos novos),
    // Selecionar (escolher o objeto). Antes do traçado e da escolha de termos.
    addEventListener('pointerdown', ev => {
      if (!FERR.tipo || (ev.button !== 0 && ev.pointerType === 'mouse')) return;
      const pag = ev.target.closest && ev.target.closest('section.pagina'); if (!pag) return;
      const parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
      if (FERR.recorte) {
        parar();
        const f = camadaDoClique(ev); if (!f) return;
        FERR.recorte.forEach(m => moverSobre(m, f));
        FERR.sel = []; FERR.recorte = null; document.body.classList.remove('recortando');   // os objetos vão para a outra camada e saem da edição
        iconesCamada(); sujo(true); mostrarFerr(); desenharMarcas();
        return;
      }
      // Alt+clique: passa a inserir na camada do conteúdo clicado (a de dentro, num grupo; as outras, pelo
      // balão); Alt+Shift+clique: cria uma camada nesse ponto e passa a inserir nela
      if (ev.altKey) {
        parar();
        const r = cursorNoPonto(ev.clientX, ev.clientY); if (!r || !noDe(r.startContainer).closest('section.pagina')) return;
        let f;
        if (ev.shiftKey) {
          const mj = noDe(r.startContainer).closest('mjx-container'); if (mj) { r.setStartAfter(mj); r.collapse(true); }
          f = criarCamada(r); if (f) { iconesCamada(); sujo(true); }
        } else {
          f = camadaDoPonto(r);
          if (!f) return avisar('Esse ponto não está numa camada: Alt+Shift+clique cria uma ali');
        }
        if (!f) return;
        FERR.camada = f; FERR.sel = []; FERR.pendente = null; if (FERR.tipo === 'desenho') DS.bloco = blocoDaFerr();
        mostrarFerr(); desenharMarcas(); return;
      }
      const a = ev.target.closest('.apostila .ancora-camada');
      if (a && a.parentElement.classList.contains('fragment')) { parar(); FERR.camada = a.parentElement; FERR.sel = []; FERR.pendente = null; if (FERR.tipo === 'desenho') DS.bloco = blocoDaFerr(); mostrarFerr(); desenharMarcas(); return; }
      // marcação: clicar numa marcação a seleciona (arrastar por cima dela marca de novo; ver o mouseup)
      if (FERR.tipo === 'marca') { const m = objetoEm(ev); MK.cliqueObj = m ? { m, x: ev.clientX, y: ev.clientY, soma: ev.shiftKey || ev.ctrlKey || ev.metaKey } : null; return; }
      if (!FERR.selecionar) return;
      parar();
      const m = objetoEm(ev);
      if (m && (ev.shiftKey || ev.ctrlKey || ev.metaKey)) FERR.sel = FERR.sel.includes(m) ? FERR.sel.filter(x => x !== m) : [...FERR.sel, m];
      else if (m) { if (!FERR.sel.includes(m)) FERR.sel = [m]; iniciarMover(ev, m); }   // arrastar move os selecionados
      else FERR.sel = [];
      mostrarFerr(); desenharMarcas();
    }, true);
    addEventListener('mouseup', ev => {
      const c = MK.cliqueObj; MK.cliqueObj = null;
      if (!c || FERR.tipo !== 'marca' || Math.abs(ev.clientX - c.x) + Math.abs(ev.clientY - c.y) >= 4) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      MK.drag = null; mostrarFaixa(null); getSelection().removeAllRanges(); FERR.pendente = null;
      FERR.sel = c.soma ? (FERR.sel.includes(c.m) ? FERR.sel.filter(x => x !== c.m) : [...FERR.sel, c.m]) : [c.m];
      mostrarFerr(); desenharMarcas();
      if (!c.soma && COM_TEXTO(c.m.dataset.tipo)) editarTexto(c.m, false);
    }, true);
    addEventListener('dblclick', ev => { if (FERR.tipo !== 'desenho' || !FERR.selecionar) return; const o = objetoEm(ev); if (textoDoDesenho(o)) { ev.preventDefault(); ev.stopImmediatePropagation(); editarTexto(o, false); } }, true);
    addEventListener('click', ev => { if (FERR.tipo && ev.target.closest && ev.target.closest('.apostila .ancora-camada')) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
    // teclado com a ferramenta ligada
    addEventListener('keydown', ev => {
      if (!FERR.tipo) return;
      if (ev.target === TXT.el) return;
      if (ev.target.closest && ev.target.closest('input, textarea')) { if (ev.key === 'Escape') ev.target.blur(); return; }
      const k = ev.key.toLowerCase(), mod = ev.ctrlKey || ev.metaKey;
      const parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
      if (ev.key === 'Escape') {
        parar();
        if (FERR.recorte) { FERR.recorte = null; document.body.classList.remove('recortando'); }
        else if (FERR.pendente) FERR.pendente = null;
        else if (FERR.sel.length) FERR.sel = [];
        else return fecharFerr();
        mostrarFerr(); desenharMarcas();
      } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && !mod) { parar(); apagarSelecionados(); }
      else if (mod && k === 'a') {
        parar();
        const f = FERR.camada && FERR.camada.isConnected ? FERR.camada : null; if (!f) return;
        FERR.sel = sobrePasso(passoDe(f)).filter(m => (m.dataset.tipo === 'desenho') === (FERR.tipo === 'desenho'));
        FERR.selecionar = FERR.tipo === 'desenho'; mostrarFerr(); desenharMarcas();
      } else if (mod && k === 'x') {
        parar();
        if (!FERR.sel.length) return avisar('Selecione antes o que vai mudar de camada');
        FERR.recorte = [...FERR.sel]; document.body.classList.add('recortando'); mostrarFerr(); desenharMarcas();
      } else if (FERR.tipo === 'desenho' && FERR.sel.length && !mod && ev.key.startsWith('Arrow')) {
        parar(); novoGesto(ev);   // setas movem os traços selecionados (Shift: 10 px)
        const d = ev.shiftKey ? 10 : 1, dx = ev.key === 'ArrowLeft' ? -d : ev.key === 'ArrowRight' ? d : 0, dy = ev.key === 'ArrowUp' ? -d : ev.key === 'ArrowDown' ? d : 0;
        FERR.sel.forEach(m => { const R = refDesenho(m); if (R) m.dataset.tracos = escreverTracos(lerTracos(m.dataset.tracos).map(t => ({ ...t, pts: t.pts.map(p => [p[0] + dx / R.k, p[1] + dy / R.k]) }))); });
        sujo(true); desenharMarcas();
      } else if (mod && (k === 'z' || k === 'y' || k === 's')) return;   // desfazer, refazer e salvar: os de sempre
      else if (!mod && !ev.altKey && ev.key.length === 1) parar();   // a página não é editável com a ferramenta ligada
    }, true);
    // qualquer botão da barra superior desliga a ferramenta (menos o olho, o tema e o Salvar)
    $('barra').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || !FERR.tipo) return;
      if (b.closest('.barra-ferr, #c-marcar, #c-desenho') || b.matches('#b-olho, #b-tema, #b-salvar, .b-expande')) return;
      fecharFerr();
    }, true);
    // Escolher termos numa fórmula: arrastar de um termo a outro, como numa seleção de texto (um clique
    // escolhe o termo sob o mouse). A seleção segue a estrutura do LaTeX: sair de um expoente leva a base junto.
    function caixaTermo(it, no) { const g = it.el.querySelector('svg .tk-' + no.id); return g ? g.getBoundingClientRect() : null; }
    function termoEm(it, X, Y) {
      let melhor = null, dist = Infinity, area = Infinity;
      for (const no of it.reg) {
        const b = caixaTermo(it, no); if (!b || !b.width) continue;
        const dx = Math.max(b.left - X, 0, X - b.right), dy = Math.max(b.top - Y, 0, Y - b.bottom), d = dx + dy * 2, ar = b.width * b.height;
        if (d < dist - 0.5 || (Math.abs(d - dist) <= 0.5 && ar < area)) { melhor = no; dist = d; area = ar; }
      }
      return melhor;
    }
    function intervalo(sel) {
      const caminho = no => { const c = []; for (let n = no; n; n = n.seq.pai) c.unshift(n.seq); return c; };
      const cs = sel.map(caminho);
      let k = 0; while (cs.every(c => k < c.length && c[k] === cs[0][k])) k++;
      const S0 = cs[0][k - 1];
      const idx = sel.map(no => { let n = no; while (n.seq !== S0) n = n.seq.pai; return S0.nos.indexOf(n); });
      const i0 = Math.min(...idx), i1 = Math.max(...idx);
      return { s: S0.nos[i0].s, e: S0.nos[i1].e, S0, i0, i1 };
    }
    // sinais (+, -, ±) não são termos; o arrasto que começa sobre o sinal, à esquerda do 1º termo, leva o sinal junto
    function comSinal(it, x, X) {
      if (!x || x.i0 < 1) return x;
      const cx = caixaIntervalo(it, x); if (!cx || X >= cx.left - 1) return x;
      const ant = x.S0.nos[x.i0 - 1];
      if (ant.tag || !/^(\+|-|\\pm|\\mp)$/.test(it.tex.slice(ant.s, ant.e).trim())) return x;
      return Object.assign({}, x, { s: ant.s, i0: x.i0 - 1, opL: X });
    }
    function caixaIntervalo(it, x) {
      let L = x.opL != null ? x.opL : Infinity, T = Infinity, R = -Infinity, B = -Infinity;
      for (const no of it.reg) { if (no.s < x.s || no.e > x.e) continue; const b = caixaTermo(it, no); if (!b || !b.width) continue; L = Math.min(L, b.left); T = Math.min(T, b.top); R = Math.max(R, b.right); B = Math.max(B, b.bottom); }
      return L < R ? { left: L, top: T, width: R - L, height: B - T } : null;
    }
    function mostrarFaixa(q) {
      const R = $('retangulo'); R.hidden = !q; if (!q) return;
      Object.assign(R.style, { left: q.left - 1 + 'px', top: q.top - 1 + 'px', width: q.width + 2 + 'px', height: q.height + 2 + 'px' });
    }
    function formulaDoPonto(ev) {
      const c = ev.target.closest('.apostila mjx-container');
      let it = c && MK.esc.find(i => i.el === c);
      if (!it && ev.target.matches('.apostila .eq')) {   // espaço vazio da linha: a fórmula mais próxima nela
        let d = Infinity;
        for (const i of MK.esc) { if (!ev.target.contains(i.el)) continue; const b = i.el.getBoundingClientRect(); const dd = Math.max(b.left - ev.clientX, 0, ev.clientX - b.right); if (dd < d) { d = dd; it = i; } }
      }
      return it || null;
    }
    async function aplicarIntervalo(it, x) {
      let nome = nomeExistente(it.tex, x);
      if (!nome) {
        nome = novoNome();
        await trocarTex(it, it.tex.slice(0, x.s) + '\\mk{' + nome + '}{' + it.tex.slice(x.s, x.e) + '}' + it.tex.slice(x.e));
      }
      adicionarAlvo(nome);
    }
    async function trocarTex(it, tex) {
      const original = await renderTex(tex, it.el.dataset.display === '1');
      MK.esc.splice(MK.esc.indexOf(it), 1);
      if (!(await rotularFormula(it.el, tex, original))) it.el.replaceWith(original);
      sujo(true);
    }
    document.addEventListener('mousedown', ev => {
      if (!document.body.classList.contains('escolhendo') || ev.button !== 0 || FERR.selecionar || FERR.recorte) return;
      if (ev.target.closest('#painel-marca, #barra, #modos, #b-sumario, #sumario, .alca-marca, #b-x-sobre')) return;
      if (ev.target.closest('.marca, .ancora-camada')) return;
      // na fórmula (ou no espaço vazio de uma linha de equação); no texto, seleção normal
      const it = formulaDoPonto(ev); if (!it) return;
      ev.preventDefault();
      MK.drag = { it, x: ev.clientX, y: ev.clientY, a: termoEm(it, ev.clientX, ev.clientY), sel: null };
    }, true);
    document.addEventListener('mousemove', ev => {
      const d = MK.drag; if (!d || !d.a) return;
      if (Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) < 4) return;
      const b = termoEm(d.it, ev.clientX, ev.clientY); if (!b) return;
      d.sel = comSinal(d.it, intervalo([d.a, b]), Math.min(d.x, ev.clientX)); mostrarFaixa(caixaIntervalo(d.it, d.sel));
    });
    document.addEventListener('mouseup', ev => {
      if (!document.body.classList.contains('escolhendo') || FERR.selecionar || FERR.recorte) return;
      if (ev.target.closest && ev.target.closest('#barra, #b-x-sobre')) return;
      if (!MK.drag) { setTimeout(escolherTexto, 0); return; }
      const d = MK.drag; MK.drag = null; mostrarFaixa(null);
      if (d.sel) return aplicarIntervalo(d.it, d.sel);
      const x = escolherNaFormula(d.it, { left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY }, true);
      if (x) aplicarIntervalo(d.it, x); else avisar('Nenhum termo aí');
    });

    // ---------- alças: redimensionar o termo marcado (fórmula ou texto) ----------
    function desenharAlcas() {
      document.querySelectorAll('.alca-marca').forEach(a => a.remove());
      const um = FERR.tipo === 'marca' && FERR.sel.length === 1 && !FERR.recorte ? FERR.sel[0] : null;
      if (!document.body.classList.contains('escolhendo') || !um || MK.alca) return;
      const nomes = (um.dataset.marca || '').split(/\s+/).filter(Boolean);
      const alca = (q, lado, info) => {
        const a = document.createElement('div'); a.className = 'alca-marca ' + lado; a.title = 'Arraste para aumentar ou diminuir o termo marcado';
        Object.assign(a.style, { left: (lado === 'esq' ? q.left : q.right) + scrollX + 'px', top: q.top + scrollY + 'px', height: q.height + 'px' });
        Object.assign(a, { _info: Object.assign({ lado }, info) }); document.body.append(a);
      };
      for (const nome of nomes) {
        for (const it of MK.esc) {
          const g = it.el.querySelector('svg .mk-' + nome); if (!g) continue;
          const q = g.getBoundingClientRect(); if (!q.width) continue;
          alca(q, 'esq', { nome, it }); alca(q, 'dir', { nome, it });
        }
        document.querySelectorAll('.apostila [data-mk="' + nome + '"]').forEach(sp => {
          const rs = [...sp.getClientRects()].filter(r => r.width); if (!rs.length) return;
          alca(rs[0], 'esq', { nome, sp }); alca(rs[rs.length - 1], 'dir', { nome, sp });
        });
      }
    }
    function nodoMk(it, nome) { return it.reg.find(no => it.tex.startsWith('\\mk{' + nome + '}', no.s)) || null; }
    function cursorNoPonto(X, Y) {
      if (document.caretRangeFromPoint) return document.caretRangeFromPoint(X, Y);
      const p = document.caretPositionFromPoint && document.caretPositionFromPoint(X, Y); if (!p) return null;
      const r = document.createRange(); r.setStart(p.offsetNode, p.offset); r.collapse(true); return r;
    }
    function faixaTexto(A, sp, lado) {   // trecho do texto: do ponto A até a ponta fixa do termo
      const r = document.createRange();
      if (lado === 'dir') { r.setStartBefore(sp); if (A.compareBoundaryPoints(Range.START_TO_START, r) < 0) { r.setStart(A.startContainer, A.startOffset); r.setEndAfter(sp.firstChild || sp); } else r.setEnd(A.startContainer, A.startOffset); }
      else { r.setEndAfter(sp); if (A.compareBoundaryPoints(Range.END_TO_START, r) > 0) { r.setEnd(A.startContainer, A.startOffset); r.setStartBefore(sp.lastChild || sp); } else r.setStart(A.startContainer, A.startOffset); }
      return r;
    }
    document.addEventListener('mousedown', ev => {
      const a = ev.target.closest && ev.target.closest('.alca-marca'); if (!a || ev.button !== 0) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      const i = a._info;
      if (i.it) {
        const no = nodoMk(i.it, i.nome), c = no && no.filhos[0];
        if (!c || !c.nos.length) return avisar('Não deu para redimensionar este termo');
        i.fixo = i.lado === 'esq' ? c.nos[c.nos.length - 1] : c.nos[0];
      }
      MK.alca = i; desenharAlcas();
    }, true);
    document.addEventListener('mousemove', ev => {
      const i = MK.alca; if (!i) return;
      if (i.it) {
        const b = termoEm(i.it, ev.clientX, ev.clientY); if (!b) return;
        i.sel = intervalo([i.fixo, b]); mostrarFaixa(caixaIntervalo(i.it, i.sel));
      } else {
        const A = cursorNoPonto(ev.clientX, ev.clientY); if (!A || !i.sp.parentElement || !i.sp.parentElement.contains(A.startContainer)) return;
        i.A = A; const r = faixaTexto(A, i.sp, i.lado); const q = r.getBoundingClientRect(); mostrarFaixa(q.width ? q : null);
      }
    }, true);
    document.addEventListener('mouseup', async ev => {
      const i = MK.alca; if (!i) return;
      ev.stopImmediatePropagation(); MK.alca = null; mostrarFaixa(null);
      if (i.it && i.sel) await redimensionarFormula(i.it, i.nome, i.sel);
      else if (i.sp && i.A) redimensionarTexto(i.sp, i.A, i.lado);
      desenharMarcas();
    }, true);
    async function redimensionarFormula(it, nome, x) {
      const t = it.tex, p0 = t.indexOf('\\mk{' + nome + '}'); if (p0 < 0) return;
      const a = t.indexOf('{', p0 + 5 + nome.length), b = fechar(t, a), tira = a + 1 - p0;
      const m = pos => pos - (pos > a ? tira : 0) - (pos > b ? 1 : 0);
      const u = t.slice(0, p0) + t.slice(a + 1, b) + t.slice(b + 1), s1 = m(x.s), e1 = m(x.e);
      const novo = u.slice(0, s1) + '\\mk{' + nome + '}{' + u.slice(s1, e1) + '}' + u.slice(e1);
      if (novo !== t) await trocarTex(it, novo);
    }
    function redimensionarTexto(sp, A, lado) {
      const r = faixaTexto(A, sp, lado);
      if (!r.toString().replace(/[\s\u200B]/g, '') || r.cloneContents().querySelector('mjx-container, .marca, .ancora-camada')) return avisar('O termo marcado no texto só pode ter texto');
      // marcadores nas pontas, para refazer o trecho depois de desfazer o antigo
      const m0 = document.createTextNode(''), m1 = document.createTextNode('');
      r.insertNode(m0); r.collapse(false); r.insertNode(m1);
      const nome = sp.dataset.mk; sp.replaceWith(...sp.childNodes);
      const n = document.createRange(); n.setStartAfter(m0); n.setEndBefore(m1);
      const novo = document.createElement('span'); novo.dataset.mk = nome;
      novo.append(n.extractContents()); n.insertNode(novo);
      m0.remove(); m1.remove(); novo.parentElement.normalize();
      sujo(true);
    }


    // ---------- modo edição: âncoras de camada (em qualquer ponto da linha) ----------
    // Uma camada que começa no meio da linha é um <span class="fragment"> que vai do ponto
    // escolhido até o fim do parágrafo (ou da camada em que ele está). No modo edição,
    // cada camada mostra uma âncora no seu início; elas não são salvas.
    const ICONE_CAMADA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
    const SEL_CAMADA = '.apostila .fragment:not(.marca)';
    function noDe(c) { return c.nodeType === 1 ? c : c.parentElement; }
    function semConteudo(r) { return !r.toString().replace(/[\s\u200B]/g, '') && !r.cloneContents().querySelector('mjx-container, img, svg:not([aria-hidden])'); }
    function tirarIconesCamada() {
      document.querySelectorAll('.ancora-camada').forEach(a => a.remove());
      document.querySelectorAll('.camada-foco').forEach(f => f.classList.remove('camada-foco'));
      pintarCamada([]);
    }
    // camada cujo início é exatamente o ponto do cursor (só a âncora antes dele)
    function camadaNoCursor(r) {
      if (!r) return null;
      for (let f = noDe(r.startContainer).closest(SEL_CAMADA); f; f = f.parentElement && f.parentElement.closest(SEL_CAMADA)) {
        const pre = document.createRange(); pre.setStart(f, 0); pre.setEnd(r.startContainer, r.startOffset);
        if (semConteudo(pre)) return f;
      }
      return null;
    }
    function criarCamada(r) {
      const n = noDe(r.startContainer);
      if (n.closest('mjx-container')) return avisar('Clique fora da fórmula');
      const cont = n.closest('span.fragment:not(.marca), ' + BLOCOS_L);
      if (!cont || !cont.closest('section.pagina')) return avisar('Clique no texto');
      const pre = document.createRange(); pre.setStart(cont, 0); pre.setEnd(r.startContainer, r.startOffset);
      if (cont.matches(BLOCOS_L) && semConteudo(pre)) { cont.classList.add('fragment'); return cont; }
      const pos = document.createRange(); pos.setStart(r.startContainer, r.startOffset); pos.setEnd(cont, cont.childNodes.length);
      // nada depois do cursor: a camada nasce vazia, para receber o que for escrito
      const s = document.createElement('span'); s.className = 'fragment';
      s.append(pos.extractContents()); cont.append(s);
      if (!s.firstChild) s.append(ZW);
      encaixarCamada(s);
      return s;
    }
    // camada nova no meio de um passo com data-junto: o que vem depois dela, nesse passo, vai junto com ela
    function encaixarCamada(nova) {
      const todos = [...document.querySelectorAll('.apostila .fragment')], i = todos.indexOf(nova), ant = todos[i - 1];
      const j = ant && ant.dataset.junto; if (!j) return;
      const seguintes = [];
      for (let k = i + 1; k < todos.length; k++) {
        const t = todos[k];
        if (t.dataset.junto === j) seguintes.push(t);
        else if (!nova.contains(t)) break;
      }
      if (!seguintes.length) return;
      const nj = novoJunto(); nova.dataset.junto = nj;
      seguintes.forEach(t => { t.dataset.junto = nj; });
    }
    // passos (camadas) do modo apresentação; elementos com o mesmo data-junto formam um passo só
    function passos() { contarCamadas(); return AULA.passos; }
    function passoDe(f) { return passos().find(p => p.els.includes(f)); }
    function cabeca(f) { const p = passoDe(f); return !!p && p.els[0] === f; }
    // Enter que divide um bloco: o navegador copia a classe fragment para a linha nova, que viraria
    // uma camada nova. A linha nova (e os trechos de camada divididos) entram junto com a camada de onde saíram.
    document.addEventListener('input', ev => {
      if (ev.inputType !== 'insertParagraph' || !document.body.classList.contains('editando')) return;
      const sel = getSelection(); if (!sel.rangeCount) return;
      const n = sel.getRangeAt(0).startContainer, B = (n.nodeType === 1 ? n : n.parentElement).closest('.duas-colunas > *, .ambiente > *, section.pagina > *, li');
      const A = B && B.previousElementSibling; if (!A) return;
      if (ED.enterCamada && !B.matches('.rodape')) {   // opção "Enter cria camada": a linha de baixo é uma camada nova
        B.classList.add('fragment'); B.removeAttribute('data-junto');
        B.querySelectorAll('span.fragment:not(.marca)').forEach(x => { if (!x.querySelector('.ancora-camada')) { x.classList.remove('fragment'); x.removeAttribute('data-junto'); if (!x.classList.length) x.removeAttribute('class'); } });
        iconesCamada(); return;
      }
      const par = (a, b) => { if (!a || !b || !b.classList.contains('fragment')) return; const j = a.dataset.junto || b.dataset.junto || novoJunto(); a.dataset.junto = j; b.dataset.junto = j; };
      const semAncora = e => !e.querySelector(':scope > .ancora-camada');
      // Enter no fim de uma camada em linha (span.fragment): o navegador leva para a linha nova uma cópia vazia
      // do trecho. Ela sai, e a linha nova entra junto com essa camada (é onde o cursor estava).
      const vazio = e => !e.textContent.replace(/[\s\u200B]/g, '') && !e.querySelector('mjx-container, img, .marca, table');
      const sB0 = [...B.querySelectorAll('span.fragment:not(.marca)')].find(semAncora), sA0 = [...A.querySelectorAll('span.fragment:not(.marca)')].pop();
      // Enter no começo de uma camada em linha (antes ou depois da âncora): a camada inteira desce e a linha
      // de baixo passa a ser essa camada (sem cópia vazia em cima nem camada extra embaixo)
      const sB1 = [...B.querySelectorAll('span.fragment:not(.marca)')][0];
      const antesDe = (bl, el) => { const q = document.createRange(); q.setStart(bl, 0); q.setEndBefore(el); const c = q.cloneContents(); c.querySelectorAll('.ancora-camada').forEach(x => x.remove()); return !c.textContent.replace(/[\s\u200B]/g, '') && !c.querySelector('mjx-container, img, .marca, table'); };
      let mover = null, j0 = null;
      if (sA0 && vazio(sA0) && !semAncora(sA0) && sB0 && semAncora(sB0) && antesDe(B, sB0)) { j0 = sA0.dataset.junto; sA0.remove(); mover = sB0; }
      else if (sB1 && !semAncora(sB1) && antesDe(B, sB1)) { j0 = sB1.dataset.junto; mover = sB1; }
      if (mover) {
        mover.querySelectorAll(':scope > .ancora-camada').forEach(x => x.remove());
        mover.replaceWith(...mover.childNodes);
        B.classList.add('fragment'); if (j0) B.dataset.junto = j0; else B.removeAttribute('data-junto');
        iconesCamada(); return;
      }
      if (sB0 && sA0 && vazio(sB0)) {
        sB0.replaceWith(...sB0.childNodes);
        B.classList.add('fragment'); const j = sA0.dataset.junto || novoJunto(); sA0.dataset.junto = j; B.dataset.junto = j;
        iconesCamada(); return;
      }
      if (B.classList.contains('fragment') && A.classList.contains('fragment')) {
        if (semAncora(B)) par(A, B); else if (semAncora(A)) par(B, A);   // Enter no começo: a linha vazia fica em cima
      }
      // camada em linha (span.fragment) cortada ao meio: a parte que desceu entra junto com a de cima
      const sB = [...B.querySelectorAll('span.fragment:not(.marca)')].find(semAncora), sA = [...A.querySelectorAll('span.fragment:not(.marca)')].pop();
      if (sB && sA) par(sA, sB);
      iconesCamada();
    });
    // Enter no começo de uma camada em linha (antes ou depois da âncora, ou com a âncora selecionada): o bloco se
    // divide ali e a linha de baixo passa a ser essa camada inteira (sem cópia vazia em cima nem camada extra)
    document.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const sel = getSelection(); if (!sel.rangeCount) return;
      let r = sel.getRangeAt(0);
      const an = ancoraNaSelecao(r);
      if (an) { r = document.createRange(); r.setStartBefore(an); r.collapse(true); } else if (!r.collapsed) return;
      const n = noDe(r.startContainer), b = n && n.closest(BLOCOS_L);
      if (!b || !b.closest('section.pagina') || b.closest('td, th, caption, .rodape, .notas-rodape')) return;
      const nada = q => { const c = q.cloneContents(); c.querySelectorAll('.ancora-camada').forEach(x => x.remove()); return !c.textContent.replace(/[\s\u200B]/g, '') && !c.querySelector('mjx-container, img, .marca, table, br'); };
      for (const S of [...b.children].filter(e => e.matches('span.fragment:not(.marca)'))) {
        const a = S.querySelector(':scope > .ancora-camada'); if (!a) continue;
        const tudo = document.createRange(); tudo.selectNodeContents(S); if (nada(tudo)) continue;   // camada vazia: outros tratamentos
        const q = document.createRange();
        if (S.contains(r.startContainer)) { q.setStart(S, 0); q.setEnd(r.startContainer, r.startOffset); }
        else { q.setStart(r.startContainer, r.startOffset); if (q.comparePoint(S, 0) < 0) continue; q.setEndBefore(S); }
        if (!nada(q)) {
          // no meio da camada em linha: a parte de baixo continua nessa mesma camada (a linha nova entra junto com ela)
          if (!S.contains(r.startContainer)) continue;
          const resto = document.createRange(); resto.setStart(r.startContainer, r.startOffset); resto.setEnd(S, S.childNodes.length);
          const fim = document.createRange(); fim.setStart(r.startContainer, r.startOffset); fim.setEnd(b, b.childNodes.length);
          if (nada(fim)) return;   // no fim do bloco: tratamento de sempre
          ev.preventDefault(); ev.stopImmediatePropagation();
          const nb = document.createElement(b.tagName);
          [...b.classList].filter(c => c !== 'no-fim' && c !== 'fragment').forEach(c => nb.classList.add(c));
          nb.classList.add('fragment'); if (!S.dataset.junto) S.dataset.junto = novoJunto(); nb.dataset.junto = S.dataset.junto;
          const depois = []; for (let x = S.nextSibling; x; x = x.nextSibling) depois.push(x);
          nb.append(resto.extractContents(), ...depois); b.after(nb);
          iconesCamada(); garantirPontos(); ajustarFimDeLinha();
          const it = itensDoBloco(nb); it.forEach(t => { if (t.el && t.el.matches('.fragment:not(span) > .ancora-camada')) t.zw = true; });
          let k = 0; while (k < it.length && it[k].zw) k++;
          nb.closest('section.pagina').focus({ preventScroll: true }); porCursor(it, k);
          sujo(true); desenharMarcas(); return;
        }
        const ini = document.createRange(); ini.setStart(b, 0); ini.setEndBefore(S); if (nada(ini)) return;   // camada no começo do bloco: Enter normal
        ev.preventDefault(); ev.stopImmediatePropagation();
        const nb = document.createElement(b.tagName);
        [...b.classList].filter(c => c !== 'no-fim' && c !== 'fragment').forEach(c => nb.classList.add(c));
        nb.classList.add('fragment'); if (S.dataset.junto) nb.dataset.junto = S.dataset.junto;
        const depois = []; for (let x = S.nextSibling; x; x = x.nextSibling) depois.push(x);
        a.remove(); nb.append(...S.childNodes, ...depois); S.remove(); b.after(nb);
        iconesCamada(); garantirPontos(); ajustarFimDeLinha();
        const it = itensDoBloco(nb); it.forEach(t => { if (t.el && t.el.matches('.fragment:not(span) > .ancora-camada')) t.zw = true; });
        let k = 0; while (k < it.length && it[k].zw) k++;
        nb.closest('section.pagina').focus({ preventScroll: true }); porCursor(it, k);
        sujo(true); desenharMarcas(); return;
      }
    }, true);
    function novoJunto() { const u = new Set([...document.querySelectorAll('[data-junto]')].map(e => e.dataset.junto)); let k = 1; while (u.has('j' + k)) k++; return 'j' + k; }
    function juntar(els, j) { els.forEach(e => { if (j) e.dataset.junto = j; else e.removeAttribute('data-junto'); }); }
    // tirar a âncora: a camada passa a fazer parte da camada anterior
    function removerCamada(f) {
      const ps = passos(), k = ps.findIndex(p => p.els[0] === f);
      if (k < 0) return;
      if (k === 0) {   // não há camada anterior: o conteúdo vai para o fundo
        // as sobreposições não ficam no fundo: continuam numa camada vazia, no mesmo ponto
        const sob = sobrePasso(ps[0]);
        if (sob.length) {
          const nova = document.createElement('span'), e0 = ps[0].els[0]; nova.className = 'fragment';
          if (e0.tagName === 'SPAN') e0.before(nova); else { const a0 = e0.querySelector(':scope > .ancora-camada'); if (a0) a0.after(nova); else e0.prepend(nova); }
          sob.forEach(m => moverSobre(m, nova));
        }
        ps[0].els.forEach(e => {
          const a = e.querySelector(':scope > .ancora-camada'); if (a) a.remove();
          e.classList.remove('fragment', 'camada-foco', 'visivel'); e.removeAttribute('data-junto');
          if (e.tagName === 'SPAN' && !e.classList.length && [...e.attributes].every(x => x.name === 'class')) e.replaceWith(...e.childNodes);
        });
        return;
      }
      juntar([...ps[k - 1].els, ...ps[k].els], ps[k - 1].junto || novoJunto());
    }
    // separar: o elemento f (que estava junto da camada anterior) volta a ser o início de uma camada
    function separarCamada(f) {
      const p = passoDe(f), i = p.els.indexOf(f);
      const antes = p.els.slice(0, i), depois = p.els.slice(i);
      juntar(antes, antes.length > 1 ? p.junto : null);
      juntar(depois, depois.length > 1 ? novoJunto() : null);
    }
    function iconesCamada() {
      // a âncora é refeita a cada vez; o espaço invisível que garantirPontos pôs antes dela, no começo da
      // camada, sai junto (senão ficava depois da nova âncora, e a cada vez sobrava mais um)
      const sel = getSelection(), cur = sel.rangeCount ? sel.getRangeAt(0) : null;   // com o cursor nele, o espaço fica
      document.querySelectorAll('.ancora-camada').forEach(a => {
        const v = a.previousSibling;
        if (v && v.nodeType === 3 && !v.previousSibling && !v.data.replace(/\u200B/g, '') && a.parentElement.classList.contains('fragment') && !(cur && (cur.startContainer === v || cur.endContainer === v))) v.remove();
        a.remove();
      });
      passos().forEach(p => {
        const f = p.els[0];
        if (!(f instanceof HTMLElement) || f.classList.contains('marca') || f.closest('.codigo-saida')) return;
        const a = document.createElement('span');
        a.className = 'ancora-camada'; a.setAttribute('contenteditable', 'false');
        if (f.tagName === 'SPAN') a.setAttribute('draggable', 'true');
        a.title = 'Camada: clique para selecionar (o botão Camada a junta à camada anterior); arraste para mudar onde ela começa';
        a.innerHTML = ICONE_CAMADA;
        f.prepend(a);
      });
      // bloco de código que é camada: a âncora dele some e entra no grupo da barra do bloco (com as camadas do código)
      document.querySelectorAll('.apostila .codigo-saida[data-camadas]').forEach(s => {
        const L = s.closest('div.linha-objeto'), a = L && L.classList.contains('fragment') && L.querySelector(':scope > .ancora-camada');
        if (a) { a.classList.add('do-bloco'); s.dataset.grupo = +s.dataset.camadas + 1; } else delete s.dataset.grupo;
      });
    }
    function cursorDepois(a) {
      // dentro do texto que vem logo depois da âncora (depois do espaço invisível): o que for digitado
      // fica na camada dela, e não antes da âncora
      garantirPontos();
      const r = document.createRange(), n = a.nextSibling;
      if (n && n.nodeType === 3) r.setStart(n, n.data[0] === ZW ? 1 : 0); else r.setStartAfter(a);
      r.collapse(true);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    function focarCamada(f) {
      const p = f && passoDe(f);
      CAMADA_SEL = p ? f : null;
      const els = p ? p.els.filter(e => !e.classList.contains('marca')) : [];
      document.querySelectorAll('.camada-foco').forEach(x => { if (!els.includes(x)) x.classList.remove('camada-foco'); });
      els.forEach(e => e.classList.add('camada-foco'));
      pintarCamada(els);
      $('b-camada').classList.toggle('ligada', !!p);
      desenharMarcas();   // as sobreposições da camada selecionada ficam em destaque
    }
    // o fundo da fórmula cobre só o que aparece (um \phantom no começo não ganha fundo)
    function faixaVisivel(c) {
      const v = c.querySelector(':scope > svg'); if (!v) return;
      const R = v.getBoundingClientRect(); let a = Infinity, b = -Infinity;
      v.querySelectorAll('use, path, rect, text').forEach(g => {
        if (g.closest('[data-mml-node="mphantom"], defs')) return;
        const q = g.getBoundingClientRect(); if (!q.width && !q.height) return;
        a = Math.min(a, q.left); b = Math.max(b, q.right);
      });
      if (a < b) { v.style.backgroundPosition = (a - R.left - 2) + 'px 0'; v.style.backgroundSize = (b - a + 4) + 'px 100%'; }
    }
    // pinta o texto e as fórmulas que pertencem à camada (não os de camadas que começam dentro dela)
    function pintarCamada(els) {
      document.querySelectorAll('.na-camada').forEach(e => { e.classList.remove('na-camada'); const v = e.querySelector(':scope > svg'); if (v) { v.style.removeProperty('background-position'); v.style.removeProperty('background-size'); } });
      const tem = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
      if (tem) CSS.highlights.delete('camada-foco');
      if (!els.length) return;
      const dela = n => { const f = (n.nodeType === 1 ? n : n.parentElement).closest('.apostila .fragment:not(.marca)'); return f && els.includes(f); };
      const FORA = '.ancora-camada, .marca, mjx-container, .tinta-html, svg.tinta, aside.nota, .rodape';
      const ranges = [];
      for (const el of els) {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t; (t = w.nextNode());) {
          if (t.parentElement.closest(FORA) || !dela(t)) continue;
          const txt = t.data.replace(/\u200B/g, '');
          if (!txt.trim()) continue;
          const r = document.createRange(); r.selectNodeContents(t); ranges.push(r);
        }
        el.querySelectorAll('mjx-container').forEach(c => { if (!c.parentElement.closest('mjx-container') && dela(c.parentElement)) { c.classList.add('na-camada'); faixaVisivel(c); } });
      }
      if (tem && ranges.length) CSS.highlights.set('camada-foco', new Highlight(...ranges));
    }
    // selecionar a âncora: a seleção cobre só ela (as setas saem dela para antes ou depois)
    function selecionarAncora(a) {
      const r = document.createRange(); r.setStartBefore(a); r.setEndAfter(a);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      ED.range = r.cloneRange(); focarCamada(a.parentElement);
    }
    function contem(r, el) { const q = document.createRange(); q.selectNode(el); return r.compareBoundaryPoints(Range.START_TO_START, q) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, q) >= 0; }
    // a seleção é só uma âncora (e espaços invisíveis)?
    function ancoraNaSelecao(r) {
      if (!r || r.collapsed) return null;
      const c = r.cloneContents();
      if (c.textContent.replace(/[\s\u200B]/g, '') || c.querySelector('mjx-container, img, table')) return null;
      const as = [...document.querySelectorAll('.apostila .ancora-camada')].filter(a => contem(r, a));
      return as.length === 1 ? as[0] : null;
    }
    // apagar (ou escrever sobre) uma seleção com âncoras: cada camada que começa ali se junta à anterior,
    // com as sobreposições (como o botão Camada); só âncoras na seleção: nada mais é apagado
    document.addEventListener('beforeinput', ev => {
      if (!document.body.classList.contains('editando')) return;
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return;
      const r = s.getRangeAt(0); if (!noDe(r.startContainer).closest('section.pagina')) return;
      const as = [...document.querySelectorAll('.apostila .ancora-camada')].filter(a => contem(r, a));
      if (!as.length) return;
      const naLinha = as.some(a => a.parentElement && a.parentElement.classList.contains('linha-eq'));
      const so = !!ancoraNaSelecao(r) || (!r.cloneContents().textContent.replace(/[\s\u200B]/g, '') && !r.cloneContents().querySelector('mjx-container, img, table'));
      as.forEach(a => { const f = a.parentElement; if (f && f.classList.contains('fragment') && cabeca(f)) removerCamada(f); });
      if (so && /^delete/.test(ev.inputType)) {
        ev.preventDefault();
        const c = document.createRange(); c.setStart(r.startContainer, r.startOffset); c.collapse(true);
        iconesCamada(); focarCamada(null);
        try { s.removeAllRanges(); s.addRange(c); } catch (e) {}
        if (naLinha) pontoNaLinhaDaEq(); lerCursor(); sujo(true); desenharMarcas(); return;
      }
      setTimeout(() => { iconesCamada(); focarCamada(null); desenharMarcas(); }, 0);
    }, true);
    // depois de tirar uma âncora que ficava antes de uma equação destacada em linha própria: o cursor fica no
    // começo da linha da equação (onde estava), e não no fim da linha de cima
    function pontoNaLinhaDaEq() {
      garantirPontos();
      const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      const r = s.getRangeAt(0), n = noDe(r.startContainer), b = n && n.closest(BLOCOS); if (!b) return;
      for (const w of b.querySelectorAll('span.eq-linha, span.linha-eq')) {
        const q = document.createRange(); q.setStart(r.startContainer, r.startOffset); if (q.comparePoint(w, 0) < 0) continue; q.setEndBefore(w);
        const c = q.cloneContents(); if (c.textContent.replace(/\u200B/g, '') || c.querySelector('mjx-container, img, .ancora-camada, .marca, br')) continue;
        const it = itensDoBloco(w); let k = 0; while (k < it.length && (it[k].zw || (it[k].el && it[k].el.matches('.ancora-camada')))) k++;
        porCursor(it, k); return;
      }
    }
    function desselecionarCamada() {
      if (!CAMADA_SEL) return;
      getSelection().removeAllRanges(); ED.range = null; focarCamada(null);
    }
    $('b-camada').onclick = () => {
      if (CAMADA_SEL && doCodigo(CAMADA_SEL)) return avisar('As camadas do bloco vêm do código: para mudá-las, edite o código (dois cliques no bloco)');
      const r = ED.range; if (!r) return avisar('Clique no texto, no ponto em que a camada deve começar');
      const f = CAMADA_SEL || camadaNoCursor(r);
      let a = null;
      if (f && cabeca(f)) { const naLinha = f.classList.contains('linha-eq'); removerCamada(f); iconesCamada(); focarCamada(null); if (naLinha) pontoNaLinhaDaEq(); }
      else {
        if (f) separarCamada(f);
        // Cursor no começo da linha da equação destacada (dentro do invólucro, antes da equação): a camada
        // começa antes do invólucro, para não parti-lo em dois, e depois o invólucro sai, para a âncora ir
        // para a linha da equação. Com o cursor no fim da linha de cima (fora do invólucro), ele fica e a âncora também.
        let wEq = noDe(r.startContainer).closest('span.eq-linha');
        if (wEq) {
          const q = document.createRange(); q.setStart(wEq, 0); q.setEnd(r.startContainer, r.startOffset);
          const fr = q.cloneContents();
          if (!fr.textContent.replace(/\u200B/g, '').trim() && !fr.querySelector('mjx-container, img, table')) { r.setStartBefore(wEq); r.collapse(true); }
          else wEq = null;
        }
        const nova = f || criarCamada(r); if (!nova) return;
        iconesCamada();   // a âncora antes de tirar o invólucro, para a camada ser reconhecida como a linha da equação
        if (wEq && wEq.isConnected && nova !== wEq && nova.contains(wEq)) { wEq.replaceWith(...wEq.childNodes); garantirPontos(); iconesCamada(); }
        a = nova.querySelector(':scope > .ancora-camada');
        if (a) cursorDepois(a);
      }
      sujo(true); desenharMarcas();
    };
    document.addEventListener('click', ev => {
      if (!document.body.classList.contains('editando')) return;
      const a = ev.target.closest && ev.target.closest('.ancora-camada');
      if (!a) return;
      ev.preventDefault();
      if (FERR.tipo) return;   // com uma ferramenta ligada, a âncora escolhe a camada (mais abaixo)
      $('editor-eq').hidden = true;
      if (CAMADA_SEL === a.parentElement) desselecionarCamada();
      else selecionarAncora(a);
    });
    document.addEventListener('dragstart', ev => {
      const a = ev.target.closest && ev.target.closest('.ancora-camada');
      if (!a || !document.body.classList.contains('editando')) return;
      MK.arrastoCamada = a.parentElement; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ' ');
    });
    document.addEventListener('dragover', ev => { if (MK.arrastoCamada && ev.target.closest && ev.target.closest('section.pagina')) ev.preventDefault(); });
    document.addEventListener('drop', ev => {
      const f = MK.arrastoCamada; if (!f) return;
      ev.preventDefault(); MK.arrastoCamada = null;
      let r = null;
      if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(ev.clientX, ev.clientY);
      else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(ev.clientX, ev.clientY); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); } }
      if (!r || !noDe(r.startContainer).closest('section.pagina')) return;
      const n = noDe(r.startContainer), mj = n.closest('mjx-container');
      if (mj) { r = document.createRange(); r.setStartAfter(mj); r.collapse(true); }
      // mover = tirar a camada daqui (o conteúdo fica na camada em que estava) e começar uma no novo ponto;
      // as sobreposições vão junto com a âncora
      const sob = sobreposicoesDe(f);
      const a = f.querySelector(':scope > .ancora-camada'); if (a) a.remove();
      f.classList.remove('fragment', 'camada-foco', 'visivel'); f.removeAttribute('data-junto');
      if (f.tagName === 'SPAN' && !f.classList.length && [...f.attributes].every(x => x.name === 'class')) f.replaceWith(...f.childNodes);
      const nova = criarCamada(r);
      iconesCamada(); if (nova) { sob.forEach(m => moverSobre(m, nova)); cursorDepois(nova.querySelector(':scope > .ancora-camada')); }
      sujo(true); desenharMarcas();
    });
    document.addEventListener('dragend', () => { MK.arrastoCamada = null; });

    // ---------- grupos de âncoras e balão ----------
    // As âncoras não ocupam lugar na linha: a de meio de linha fica sob o primeiro caractere da camada, coberta
    // por ele. Âncoras seguidas, sem nada entre elas (só espaços invisíveis e sobreposições), no mesmo bloco,
    // formam um grupo (em roxo), que aparece como uma âncora só. Pairar perto do grupo (do caractere antes ao
    // caractere depois) abre o balão com uma âncora por camada; o cursor no grupo também abre o balão, com o
    // ponto de inserção entre as âncoras. O texto não se move.
    function blocoDaAncora(a) { return a.parentElement.closest('td, th, caption, ' + BLOCOS_L) || a.parentElement; }
    function naMargem(a) { return a.matches('.fragment:not(span) > .ancora-camada, span.linha-eq > .ancora-camada'); }
    function refDoGrupo(g) { return g.find(a => !a.classList.contains('no-grupo')) || g[0]; }
    function comBalao(g) { return g.length > 1 || !naMargem(g[0]); }   // a âncora sozinha na margem se clica direto
    function nadaEntre(a, b) {
      const q = document.createRange(); q.setStartAfter(a); q.setEndBefore(b);
      if (q.collapsed) return true;
      const c = q.cloneContents(); c.querySelectorAll('.marca, .ancora-camada, svg.tinta, .tinta-html').forEach(x => x.remove());
      return !c.textContent.replace(/​/g, '') && !c.querySelector('mjx-container, img, table, br, span.eq-num, span.figura, div.ambiente, div.video, div.codigo, iframe, video');
    }
    // seguidas no HTML, mas em linhas diferentes: entre as duas há um elemento que não é de linha
    // (ex.: o ◼ do Q.E.D., span.fim-exemplo com display: block, logo depois da última camada da linha de cima)
    function quebraEntre(a, b) {
      const q = document.createRange(); q.setStartBefore(a); q.setEndAfter(b);
      const c = q.commonAncestorContainer;
      for (const x of [a, b]) for (let e = x.parentElement; e && e !== c; e = e.parentElement) if (!getComputedStyle(e).display.startsWith('inline')) return true;
      return false;
    }
    function agruparAncoras() {
      document.querySelectorAll('.apostila .ancora-camada.em-grupo, .apostila .ancora-camada.no-grupo').forEach(a => a.classList.remove('em-grupo', 'no-grupo'));
      GRUPOS.lista = []; GRUPOS.de = new Map(); GRUPOS.cache = null;
      if (document.body.classList.contains('editando')) {
        const as = [...document.querySelectorAll('.apostila section.pagina .ancora-camada')];
        let g = null;
        as.forEach((a, i) => {
          const ant = as[i - 1];
          if (g && ant && blocoDaAncora(ant) === blocoDaAncora(a) && nadaEntre(ant, a) && !quebraEntre(ant, a)) g.push(a);
          else { g = [a]; GRUPOS.lista.push(g); }
        });
        for (const g of GRUPOS.lista) {
          g.forEach(a => GRUPOS.de.set(a, g));
          if (g.length < 2) continue;
          g.forEach(a => a.classList.add('em-grupo'));
          if (naMargem(g[0])) g.slice(1).forEach(a => { if (!naMargem(a)) a.classList.add('no-grupo'); });
        }
      }
      atualizarBalao();
    }
    // caixa do caractere (ou fórmula) antes ou depois da âncora, no mesmo bloco
    function vizinhoDaAncora(a, dir) {
      const it = itensDoBloco(blocoDaAncora(a));
      let k = it.findIndex(t => t.el === a); if (k < 0) return null;
      for (k += dir; k >= 0 && k < it.length; k += dir) {
        const t = it[k];
        if (t.zw || (t.el && t.el.matches('.ancora-camada'))) continue;
        if (t.el) return t.el.getBoundingClientRect();
        const q = document.createRange(); q.setStart(t.no, t.i); q.setEnd(t.no, t.i + 1);
        const rs = q.getClientRects(); return rs.length ? rs[0] : q.getBoundingClientRect();
      }
      return null;
    }
    // regiões de foco dos grupos, em coordenadas do documento (refeitas quando a página muda)
    function regioesDasAncoras() {
      if (GRUPOS.cache) return GRUPOS.cache;
      const l = [];
      for (const g of GRUPOS.lista) {
        if (!comBalao(g)) continue;
        const ref = refDoGrupo(g); if (!ref.isConnected) continue;
        const r = ref.getBoundingClientRect(); if (!r.height) continue;
        let x0 = r.left - 5, x1 = r.right + 5;
        if (!naMargem(ref)) {
          const mesma = q => q && q.width && q.top < r.bottom && q.bottom > r.top;
          const ant = vizinhoDaAncora(g[0], -1), dep = vizinhoDaAncora(g[g.length - 1], 1);
          if (mesma(ant)) x0 = Math.min(x0, Math.max(ant.left, r.left - 40));
          if (mesma(dep)) x1 = Math.max(x1, Math.min(dep.right, r.right + 40));
        }
        l.push({ g, x0: x0 + scrollX, x1: x1 + scrollX, y0: r.top - 2 + scrollY, y1: r.bottom + 2 + scrollY });
      }
      return GRUPOS.cache = l;
    }
    function balaoAncoras() {
      if (GRUPOS.balao) return GRUPOS.balao;
      const b = document.createElement('div'); b.id = 'balao-ancoras'; b.hidden = true;
      b.addEventListener('mousedown', ev => ev.preventDefault());   // não tira o cursor do texto
      b.addEventListener('mouseenter', () => { clearTimeout(GRUPOS.tFechar); GRUPOS.tFechar = 0; });
      b.addEventListener('mouseleave', () => { if (GRUPOS.mostrado && GRUPOS.mostrado.por === 'mouse') fecharBalaoLogo(); });
      document.body.appendChild(b);
      return GRUPOS.balao = b;
    }
    function fecharBalao() {
      clearTimeout(GRUPOS.tAbrir); clearTimeout(GRUPOS.tFechar); GRUPOS.tAbrir = GRUPOS.tFechar = 0;
      GRUPOS.mostrado = null; if (GRUPOS.balao) GRUPOS.balao.hidden = true;
      document.querySelectorAll('.apostila .codigo-saida .pairada').forEach(g => g.classList.remove('pairada'));
    }
    function fecharBalaoLogo() { if (!GRUPOS.tFechar) GRUPOS.tFechar = setTimeout(fecharBalao, 300); }
    function mostrarBalao(g, por, vao) {
      if (!g.every(a => a.isConnected)) return fecharBalao();
      const b = balaoAncoras(); GRUPOS.mostrado = { g, por, vao };
      b.replaceChildren();
      const fenda = i => { if (vao == null) return; const v = document.createElement('span'); v.className = 'vao' + (vao === i ? ' cursor' : ''); b.append(v); };
      g.forEach((a, i) => {
        fenda(i);
        const bt = document.createElement('button'); bt.type = 'button'; bt.innerHTML = ICONE_CAMADA;
        bt.title = FERR.tipo ? 'Camada: clique para inserir nela' : a.parentElement.tagName === 'SPAN' ? 'Camada: clique para selecionar; arraste para mudar onde ela começa' : 'Camada: clique para selecionar';
        if (a.parentElement.classList.contains('camada-foco')) bt.classList.add('sel');
        ['na-selecao', 'da-ferr', 'pairada'].forEach(k => { if (a.classList.contains(k)) bt.classList.add(k); });
        bt.addEventListener('click', ev => { ev.preventDefault(); clicarAncora(a); });
        if (a.parentElement.tagName === 'SPAN') {
          bt.draggable = true;
          bt.addEventListener('dragstart', ev => { MK.arrastoCamada = a.parentElement; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ' '); });
        }
        b.append(bt);
      });
      fenda(g.length);
      const r = refDoGrupo(g).getBoundingClientRect();
      b.hidden = false;
      b.style.left = (r.left + r.width / 2 + scrollX) + 'px';
      b.style.top = Math.max(0, r.top + scrollY - b.offsetHeight - 3) + 'px';
    }
    // clique numa âncora do balão: o mesmo que clicar na âncora (selecionar; com uma ferramenta, escolher a camada)
    function clicarAncora(a) {
      const f = a.parentElement; if (!f || !f.classList.contains('fragment')) return;
      if (FERR.tipo) return ferrNaCamada(f);
      $('editor-eq').hidden = true;
      if (CAMADA_SEL === f) desselecionarCamada(); else selecionarAncora(a);
      atualizarBalao();
    }
    // com uma ferramenta ligada, escolher a camada: os recortados (Ctrl+X) vão para ela, ou os objetos novos entram nela
    function ferrNaCamada(f) {
      if (FERR.recorte) { FERR.recorte.forEach(m => moverSobre(m, f)); FERR.sel = []; FERR.recorte = null; document.body.classList.remove('recortando'); iconesCamada(); sujo(true); mostrarFerr(); desenharMarcas(); }
      else { FERR.camada = f; FERR.sel = []; FERR.pendente = null; if (FERR.tipo === 'desenho') DS.bloco = blocoDaFerr(); mostrarFerr(); desenharMarcas(); }
      atualizarBalao();
    }
    // camada criada pelo código: não tem âncora no texto; escolhe-se pelo balão da barra roxa (ou pelos botões ◀ ▶)
    function selecionarCodigo(f) {
      const s = getSelection(); if (s.rangeCount) s.removeAllRanges();
      ED.range = null; focarCamada(f); atualizarBalao();
    }
    function clicarCamadaCodigo(f) {
      if (!f.isConnected) return;
      if (FERR.tipo) return ferrNaCamada(f);
      $('editor-eq').hidden = true;
      if (CAMADA_SEL === f) desselecionarCamada(); else selecionarCodigo(f);
      atualizarBalao();
      if (typeof comAtualizar === 'function') comAtualizar();
    }
    // balão da barra roxa de um bloco de código: uma âncora por camada criada pelo código (sem arrastar)
    function mostrarBalaoCodigo(s, por, cursorNoBloco) {
      const fs = s.isConnected ? [...s.querySelectorAll('.fragment')] : [];
      if (!fs.length) return fecharBalao();
      const ab = ancoraDoBloco(s);   // o bloco também é camada: a âncora dele entra no grupo, antes das do código
      const b = balaoAncoras(); GRUPOS.mostrado = { g: fs, por: por || 'mouse', vao: null, codigo: s };
      b.replaceChildren();
      if (ab) {
        const bt = document.createElement('button'); bt.type = 'button'; bt.innerHTML = ICONE_CAMADA;
        bt.title = FERR.tipo ? 'Camada do bloco: clique para inserir nela' : 'Camada do bloco: clique para selecionar';
        if (ab.parentElement.classList.contains('camada-foco')) bt.classList.add('sel');
        if (cursorNoBloco) bt.classList.add('no-cursor');
        ['na-selecao', 'da-ferr', 'pairada'].forEach(k => { if (ab.classList.contains(k)) bt.classList.add(k); });
        bt.addEventListener('click', ev => { ev.preventDefault(); clicarAncora(ab); });
        b.append(bt);
      }
      fs.forEach((f, i) => {
        const bt = document.createElement('button'); bt.type = 'button'; bt.innerHTML = ICONE_CAMADA; bt.className = 'do-codigo';
        bt.title = 'Camada ' + (i + 1) + ' do código: ' + (FERR.tipo ? 'clique para inserir nela' : 'clique para selecionar') + ' (muda no código, não se arrasta)';
        if (f.classList.contains('camada-foco')) bt.classList.add('sel');
        if (f.classList.contains('pairada')) bt.classList.add('pairada');
        if (FERR.tipo && FERR.camada === f) bt.classList.add('da-ferr');
        bt.addEventListener('mouseenter', () => f.classList.add('pairada'));
        bt.addEventListener('mouseleave', () => { if (!(MK.foco && camadaDoFoco() === f)) f.classList.remove('pairada'); });
        bt.addEventListener('click', ev => { ev.preventDefault(); f.classList.remove('pairada'); clicarCamadaCodigo(f); });
        b.append(bt);
      });
      const r = s.getBoundingClientRect();
      b.hidden = false;
      b.style.left = (r.left - 12.5 + scrollX) + 'px';
      b.style.top = Math.max(0, r.top + scrollY - b.offsetHeight - 3) + 'px';
    }
    // âncora (escondida) da camada do bloco de código, quando o bloco é camada; ela é mostrada no balão
    function ancoraDoBloco(s) {
      const L = s.closest('div.linha-objeto');
      return L && L.classList.contains('fragment') ? L.querySelector(':scope > .ancora-camada') : null;
    }
    function camadaDoFoco() { const m = MK.foco; return m && m.nodeType === 1 ? (m.classList.contains('marca') ? camadaDe(m) : m) : null; }
    // saída de bloco de código cujo grupo de camadas está em uso: camada do código selecionada ou da ferramenta
    function codigoEmUso() {
      const f = FERR.tipo ? FERR.camada : CAMADA_SEL;
      if (f && f.isConnected && doCodigo(f)) return f.closest('.codigo-saida');
      if (f && f.isConnected && f.matches('div.linha-objeto')) { const a = f.querySelector(':scope > .ancora-camada.do-bloco'); if (a) return f.querySelector('.codigo-saida[data-camadas]'); }
      return null;
    }
    // o grupo em que está o cursor (encostado numa âncora dele, ou com uma âncora dele selecionada) e o vão do cursor
    function grupoNoCursor() {
      const s = getSelection(); if (!s.rangeCount) return null;
      const r = s.getRangeAt(0), n = noDe(r.startContainer);
      if (!n || !n.closest('.apostila section.pagina') || n.closest('#editor-eq')) return null;
      const doBloco = a => a && a.classList.contains('do-bloco') ? { codigo: a.parentElement.querySelector('.codigo-saida[data-camadas]') } : null;
      if (!r.collapsed) { const a = ancoraNaSelecao(r); if (doBloco(a)) return doBloco(a); const g = a && GRUPOS.de.get(a); return g && comBalao(g) ? { g, vao: null } : null; }
      const b = n.closest('td, th, caption, ' + BLOCOS_L) || n.closest('section.pagina'), it = itensDoBloco(b);
      const k = posicaoNoBloco(it, r.startContainer, r.startOffset);
      let i = k - 1; while (i >= 0 && it[i].zw) i--;
      let j = k; while (j < it.length && it[j].zw) j++;
      const anc = t => t && t.el && t.el.matches('.ancora-camada') ? t.el : null;
      const antes = anc(it[i]), depois = anc(it[j]), a = antes || depois;
      if (doBloco(a)) return doBloco(a);
      const g = a && GRUPOS.de.get(a); if (!g || !comBalao(g)) return null;
      return { g, vao: antes ? g.indexOf(antes) + 1 : g.indexOf(depois) };
    }
    function atualizarBalao() {
      document.querySelectorAll('.apostila .ancora-camada.no-cursor').forEach(a => a.classList.remove('no-cursor'));
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return fecharBalao();
      const c = grupoNoCursor();
      if (c && c.codigo) return mostrarBalaoCodigo(c.codigo, 'cursor', true);
      if (c) { refDoGrupo(c.g).classList.add('no-cursor'); return mostrarBalao(c.g, 'cursor', c.vao); }
      const sc = codigoEmUso(); if (sc) return mostrarBalaoCodigo(sc, 'cursor');   // camada do código selecionada (ou da ferramenta)
      const m = GRUPOS.mostrado; if (!m) return;
      if (m.por === 'cursor' || document.body.classList.contains('ancoras-recolhidas')) return fecharBalao();
      if (m.codigo) return mostrarBalaoCodigo(m.codigo, m.por);
      const g = m.g[0] && GRUPOS.de.get(m.g[0]);   // os grupos foram refeitos: o mesmo grupo, atualizado
      if (g) mostrarBalao(g, 'mouse', null); else fecharBalao();
    }
    document.addEventListener('selectionchange', () => { cancelAnimationFrame(atualizarBalao.q); atualizarBalao.q = requestAnimationFrame(atualizarBalao); });
    document.addEventListener('input', () => { GRUPOS.cache = null; });
    addEventListener('resize', () => { GRUPOS.cache = null; if (GRUPOS.mostrado) atualizarBalao(); });
    document.addEventListener('dragend', () => { if (GRUPOS.mostrado && GRUPOS.mostrado.por === 'mouse') fecharBalao(); });
    // pairar: só com o olho aberto (fechado, as âncoras só aparecem com o cursor nelas)
    document.addEventListener('mousemove', ev => {
      const B = document.body.classList;
      if (!B.contains('editando') || B.contains('escolhendo') || B.contains('ancoras-recolhidas') || ev.buttons || MK.arrastoCamada) return;
      if (GRUPOS.mostrado && GRUPOS.mostrado.por === 'cursor') return;   // o balão do cursor fica
      if (GRUPOS.balao && GRUPOS.balao.contains(ev.target)) return;
      // barra roxa de um bloco de código (e o número em cima dela): balão com as camadas do código
      const sc = [...document.querySelectorAll('.apostila .codigo-saida[data-camadas]')].find(s => { const r = s.getBoundingClientRect(); return ev.clientX >= r.left - 19 && ev.clientX <= r.left && ev.clientY >= r.top - 18 && ev.clientY <= r.bottom; });
      if (sc) {
        clearTimeout(GRUPOS.tFechar); GRUPOS.tFechar = 0;
        if (GRUPOS.mostrado && GRUPOS.mostrado.codigo === sc) return;
        clearTimeout(GRUPOS.tAbrir);
        GRUPOS.tAbrir = setTimeout(() => { GRUPOS.tAbrir = 0; mostrarBalaoCodigo(sc, 'mouse'); }, GRUPOS.mostrado ? 0 : 200);
        return;
      }
      const x = ev.clientX + scrollX, y = ev.clientY + scrollY;
      const reg = regioesDasAncoras().find(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
      if (reg) {
        clearTimeout(GRUPOS.tFechar); GRUPOS.tFechar = 0;
        if (GRUPOS.mostrado && GRUPOS.mostrado.g === reg.g) return;
        clearTimeout(GRUPOS.tAbrir);
        const g = reg.g; GRUPOS.tAbrir = setTimeout(() => { GRUPOS.tAbrir = 0; mostrarBalao(g, 'mouse', null); }, GRUPOS.mostrado ? 0 : 200);
      } else {
        clearTimeout(GRUPOS.tAbrir); GRUPOS.tAbrir = 0;
        if (GRUPOS.mostrado && GRUPOS.mostrado.por !== 'sobre') fecharBalaoLogo();   // o de uma sobreposição sob o mouse fecha quando ela deixa de estar
      }
    });

    // ---------- desfazer / refazer (Ctrl+Z, Ctrl+Y ou Ctrl+Shift+Z) ----------
    // O desfazer do navegador não vê o que o script muda (âncoras, marcações, fórmulas),
    // então a apostila guarda o próprio histórico: uma cópia das páginas a cada alteração.
    // Digitação seguida vira um passo só; o que uma mesma ação muda (mesmo clique/tecla) também.
    const HIST = { pilha: [], refazer: [], atual: null, t: 0, texto: false, gesto: 0, ultimo: null, selAntes: null, restaurando: false };
    const TRANSITORIAS = [...CLASSES_DE_TELA];   // classes de estado da tela: não entram na cópia
    function histTexto() { HIST.texto = true; }
    function caminhoDe(no, off) {
      const raiz = document.querySelector('main.apostila'), c = [];
      if (!raiz.contains(no)) return null;
      for (let n = no; n !== raiz; n = n.parentNode) c.unshift([...n.parentNode.childNodes].indexOf(n));
      return { c, off };
    }
    function noDoCaminho(p) {
      let n = document.querySelector('main.apostila');
      for (const i of p.c) { n = n.childNodes[i]; if (!n) return null; }
      return n;
    }
    function selAtual() {
      const s = getSelection(); if (!s.rangeCount) return null;
      const r = s.getRangeAt(0), a = caminhoDe(r.startContainer, r.startOffset), b = caminhoDe(r.endContainer, r.endOffset);
      return a && b ? { a, b } : null;
    }
    function porSel(x) {
      if (!x) return;
      const a = noDoCaminho(x.a), b = noDoCaminho(x.b); if (!a || !b) return;
      try { const r = document.createRange(); r.setStart(a, x.a.off); r.setEnd(b, x.b.off); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {}
    }
    // texto de cada bloco de topo do <main>, com a versão dele (MUDA.porNo) em que foi tirado: um bloco que não
    // mudou desde a última foto entra com o mesmo objeto (as fotos da pilha o compartilham) em vez de ser
    // copiado e escrito de novo. Antes, cada foto copiava e escrevia a apostila inteira, com o desenho das fórmulas.
    const FOTOS = new WeakMap();   // nó vivo → { v, b }; b = { html, texto } é o bloco guardado nas fotos
    function foto() {
      lerMudancas();
      // fórmulas rotuladas para a escolha de termos: na cópia entra a fórmula original
      const esc = new Map((MK.esc || []).map(it => [it.el, it.original]));
      const blocos = [...document.querySelector('main.apostila').childNodes].map(n => {
        // (bloco com <template>: o conteúdo dele muda sem o observador ver; com termos rotulados, a cópia é outra)
        const reusar = !esc.size && !(n.nodeType === 1 && n.querySelector('template'));
        const f = reusar && FOTOS.get(n);
        if (f && f.v === versaoDoBloco(n)) return f.b;
        const c = n.cloneNode(true);
        if (c.nodeType === 1 && esc.size) {
          const vivos = n.querySelectorAll('mjx-container.rotulado'), copias = c.querySelectorAll('mjx-container.rotulado');
          vivos.forEach((v, i) => { const o = esc.get(v); if (o && copias[i]) copias[i].replaceWith(o.cloneNode(true)); });
        }
        if (c.nodeType === 1) {
          c.querySelectorAll('svg.tinta, .tinta-html').forEach(t => t.replaceChildren());
          tirarFimDeLinha(c);
          TRANSITORIAS.forEach(k => c.querySelectorAll('.' + k).forEach(e => { e.classList.remove(k); if (!e.classList.length) e.removeAttribute('class'); }));
        }
        const b = c.nodeType === 1 ? { html: c.outerHTML } : c.nodeType === 8 ? { html: '<!--' + c.data + '-->' } : { html: c.textContent, texto: true };
        if (reusar) FOTOS.set(n, { v: versaoDoBloco(n), b });
        return b;
      });
      return { blocos };
    }
    // mesma foto: os mesmos textos, bloco a bloco (os blocos reaproveitados são o mesmo objeto, sem comparar letra a letra)
    function mesmaFoto(a, b) {
      return a.blocos.length === b.blocos.length && a.blocos.every((x, i) => { const y = b.blocos[i]; return x === y || (x.html === y.html && !x.texto === !y.texto); });
    }
    // nós de um bloco guardado (em geral um só; um html que o navegador divide ao ler volta em pedaços, como antes)
    function nosDoBloco(b) {
      if (b.texto) return [document.createTextNode(b.html)];
      const t = document.createElement('template'); t.innerHTML = b.html;
      return [...t.content.childNodes];
    }
    function editandoTexto() { return document.body.classList.contains('editando'); }
    function histAgendar() {
      if (HIST.restaurando || !editandoTexto()) { HIST.texto = false; return; }
      clearTimeout(HIST.t);
      HIST.t = setTimeout(histGuardar, HIST.texto ? 400 : 0);
    }
    function histGuardar() {
      clearTimeout(HIST.t); HIST.t = 0;
      const texto = HIST.texto; HIST.texto = false;
      if (!HIST.atual || !editandoTexto()) return;
      const novo = foto();
      if (mesmaFoto(novo, HIST.atual)) return;
      novo.selDepois = selAtual();
      const u = HIST.ultimo;
      // junta com o passo anterior: digitação seguida, ou efeitos da mesma ação
      const juntar = u && (texto ? u.texto && Date.now() - u.quando < 2000 : !u.texto && u.gesto === HIST.gesto);
      if (juntar) novo.selAntes = HIST.atual.selAntes;
      else {
        novo.selAntes = HIST.selAntes;
        HIST.pilha.push(HIST.atual); if (HIST.pilha.length > 80) HIST.pilha.shift();
      }
      HIST.refazer = [];
      HIST.atual = novo;
      HIST.ultimo = { texto, gesto: HIST.gesto, quando: Date.now() };
    }
    function histRestaurar(e, sel) {
      HIST.restaurando = true;
      // ferramenta ligada: fecha sem mexer na página e volta a abrir depois, na mesma camada
      const camadas = () => [...document.querySelectorAll('.apostila .fragment')];
      const ferr = FERR.tipo, antes = camadas(), cam = ferr && FERR.camada && FERR.camada.isConnected ? antes.indexOf(FERR.camada) : -1;
      // os objetos selecionados continuam selecionados (pela posição), se o desfazer não mudou quantos são
      const marcas = () => [...document.querySelectorAll('.apostila .marca')], mAntes = marcas(), selI = FERR.sel.map(m => mAntes.indexOf(m)).filter(i => i >= 0), selecionar = FERR.selecionar;
      if (ferr) fecharFerr(true);
      $('editor-eq').hidden = true;
      // só os blocos que diferem da foto são refeitos (a partir do texto guardado); os outros ficam como estão
      const main = document.querySelector('main.apostila');
      lerMudancas();
      const iguais = new Map();   // bloco guardado → nó vivo que ainda é igual a ele
      main.childNodes.forEach(n => { const f = FOTOS.get(n); if (f && f.v === versaoDoBloco(n) && !iguais.has(f.b)) iguais.set(f.b, n); });
      const novos = [];
      const vivos = e.blocos.flatMap(b => { const n = iguais.get(b); if (n) { iguais.delete(b); return [n]; } const xs = nosDoBloco(b); if (xs.length === 1) novos.push([xs[0], b]); return xs; });
      vivos.forEach((n, i) => { const atual = main.childNodes[i]; if (atual !== n) main.insertBefore(n, atual || null); });
      while (main.childNodes.length > vivos.length) main.lastChild.remove();
      // os blocos refeitos são iguais aos da foto: a próxima foto os reaproveita se não mudarem
      lerMudancas(); novos.forEach(([n, b]) => { if (!(n.nodeType === 1 && n.querySelector('template'))) FOTOS.set(n, { v: versaoDoBloco(n), b }); });
      CAMADA_SEL = null; MK.pairadas = new Set(); MK.formas = []; MK.arrastoCamada = null; ED.alvo = null;
      document.querySelectorAll('.apostila .marca').forEach(prepararIcone);
      iconesCamada(); focarCamada(null);
      contarCamadas(); desenharMarcas(); montarSumario();
      porSel(sel);
      sujo(true);
      HIST.restaurando = false; HIST.ultimo = null;
      if (ferr) abrirFerr(ferr, { camada: cam >= 0 && camadas().length === antes.length ? camadas()[cam] : null, reabrir: true }).then(() => {
        const ms = marcas(); if (ms.length !== mAntes.length || FERR.tipo !== ferr) return;
        FERR.sel = selI.map(i => ms[i]); FERR.selecionar = selecionar && ferr === 'desenho'; mostrarFerr(); desenharMarcas();
      });
    }
    function desfazer() {
      if (HIST.t) histGuardar();
      if (!HIST.pilha.length) return avisar('Nada a desfazer');
      const e = HIST.pilha.pop(), agora = HIST.atual;
      HIST.refazer.push(agora); HIST.atual = e;
      histRestaurar(e, agora.selAntes || e.selDepois);
    }
    function refazer() {
      if (HIST.t) histGuardar();
      if (!HIST.refazer.length) return avisar('Nada a refazer');
      const e = HIST.refazer.pop();
      HIST.pilha.push(HIST.atual); HIST.atual = e;
      histRestaurar(e, e.selDepois);
    }
    // cada tecla ou clique é um gesto novo; guarda onde estava o cursor antes dele
    function novoGesto(ev) {
      if (!editandoTexto()) return;
      if (ev.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key)) return;
      if (!HIST.atual) HIST.atual = foto();
      HIST.gesto++;
      if (!HIST.t) HIST.selAntes = selAtual();
    }
    document.addEventListener('mousedown', novoGesto, true);
    document.addEventListener('keydown', ev => {
      if (!editandoTexto()) return;
      const k = ev.key.toLowerCase(), mod = ev.ctrlKey || ev.metaKey;
      const des = mod && k === 'z' && !ev.shiftKey, ref = mod && (k === 'y' || (k === 'z' && ev.shiftKey));
      if (!des && !ref) return novoGesto(ev);
      if (ev.target.closest && ev.target.closest('input, textarea')) return;   // campos dos diálogos: desfazer do navegador
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (!HIST.atual) HIST.atual = foto();
      des ? desfazer() : refazer();
    }, true);
    document.addEventListener('beforeinput', ev => {
      if (!editandoTexto() || !(ev.target.closest && ev.target.closest('section.pagina'))) return;
      if (ev.inputType === 'historyUndo' || ev.inputType === 'historyRedo') { ev.preventDefault(); ev.inputType === 'historyUndo' ? desfazer() : refazer(); }
    }, true);

    // olho: mostra ou recolhe as âncoras (a escolha fica guardada neste navegador)
    document.body.classList.toggle('ancoras-recolhidas', lembrar('apostila-ancoras') === 'recolhidas');
    $('b-olho').onclick = () => {
      const r = document.body.classList.toggle('ancoras-recolhidas');
      lembrar('apostila-ancoras', r ? 'recolhidas' : 'abertas');
      desenharMarcas();
    };

    // ---------- ferramentas de texto: estilo do parágrafo, negrito, itálico, link, alinhamento, recuo, listas ----------
    // altura da barra (só quando visível: escondida ela mede 0, e isso deslocaria a página ao voltar à edição)
    new ResizeObserver(() => { const h = $('barra').offsetHeight; if (h) document.body.style.setProperty('--barra', h + 'px'); }).observe($('barra'));
    // ---------- barra em telas pequenas: cada grupo (entre separadores) se contrai num só botão ----------
    // Quando a barra não cabe numa linha, os grupos se contraem um a um até caber: os três primeiros deixam
    // à vista o botão da esquerda, o quarto (inserir) o da direita; olho e camada não se contraem.
    // Um botão estreito ao lado expande o grupo (e o contrai de novo); o grupo
    // expandido à mão tem a vez, e os outros se contraem para dar lugar a ele.
    (function barraContraivel() {
      const B = $('barra'), fluxo = [...B.children].filter(e => !e.matches('.barra-ferr, #barra-tabela'));
      const partes = [[]]; fluxo.forEach(e => e.matches('.sep') ? partes.push([]) : partes.at(-1).push(e));
      const SETA = { esq: '<svg viewBox="0 0 10 24" aria-hidden="true"><path d="M3.5 8l3.5 4-3.5 4"/></svg>', dir: '<svg viewBox="0 0 10 24" aria-hidden="true"><path d="M6.5 8L3 12l3.5 4"/></svg>' };
      const grupos = [];
      const novoGrupo = (els, fica, lado, nome) => {
        const g = { els, fica, lado, contraido: false };
        g.bt = document.createElement('button'); g.bt.type = 'button'; g.bt.className = 'b-expande'; g.bt.hidden = true;
        g.bt.addEventListener('mousedown', e => e.preventDefault());
        g.bt.onclick = () => { FIXO = g.contraido ? g : null; ajustar(); };
        g.nome = nome;
        if (lado === 'esq') els.at(-1).after(g.bt); else els[0].before(g.bt);
        grupos.push(g); return g;
      };
      const nomes = ['estilo e formatação', 'alinhamento e listas', 'recuo, página e busca', 'inserir'];
      partes.slice(0, 4).forEach((els, i) => { if (els.length > 1) novoGrupo(els, i < 3 ? els[0] : els.at(-1), i < 3 ? 'esq' : 'dir', nomes[i]); });
      // ordem em que se contraem: recuo/página/busca, alinhamento/listas, inserir e estilo
      const ORDEM = [grupos[2], grupos[1], grupos[3], grupos[0]].filter(Boolean);
      let FIXO = null, LARG = -1;
      const marcar = (g, c) => { g.contraido = c; g.els.forEach(e => e !== g.fica && e.classList.toggle('oculto-contr', c)); };
      // largura que a barra pede numa linha só
      const cabe = () => {
        const cs = getComputedStyle(B), gap = parseFloat(cs.columnGap) || 0;
        const vis = [...B.children].filter(e => e.offsetWidth && getComputedStyle(e).position !== 'absolute');
        const w = vis.reduce((s, e) => s + e.getBoundingClientRect().width, 0) + gap * Math.max(0, vis.length - 1);
        return w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) <= B.clientWidth + 0.5;
      };
      function ajustar() {
        if (!B.offsetWidth) return;
        grupos.forEach(g => { marcar(g, false); g.bt.hidden = true; });
        B.classList.remove('compacta'); B.style.paddingRight = '';
        if (!cabe()) {
          B.classList.add('compacta');
          // o espaço reservado à direita passa a ser só o dos botões de modo
          const m = $('modos'); if (m && m.offsetWidth) B.style.paddingRight = Math.min(parseFloat(getComputedStyle(B).paddingRight), m.offsetWidth + 24) + 'px';
          grupos.forEach(g => { g.bt.hidden = false; });
          for (const g of ORDEM) { if (cabe()) break; if (g !== FIXO) marcar(g, true); }
        }
        grupos.forEach(g => {
          const aberto = !g.contraido, lado = (g.lado === 'esq') === aberto ? 'dir' : 'esq';
          g.bt.hidden = aberto && g !== FIXO;
          g.bt.innerHTML = SETA[lado];
          g.bt.setAttribute('aria-expanded', aberto);
          const t = (aberto ? 'Contrair' : 'Expandir') + ' o grupo: ' + g.nome;
          g.bt.title = t; g.bt.setAttribute('aria-label', t);
        });
      }
      new ResizeObserver(() => { if (B.offsetWidth !== LARG) { LARG = B.offsetWidth; ajustar(); } }).observe(B);
      if ($('modos')) new ResizeObserver(() => { if (B.offsetWidth) ajustar(); }).observe($('modos'));
    })();
    const ICONES_ESTILO = { li: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="5" cy="18" r="1.3" fill="currentColor" stroke="none"/><path d="M9 6h11M9 12h11M9 18h11"/></svg>', eq: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="5" y="18.5" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" font-size="17">x</text><text x="14" y="10.5" font-family="Times New Roman, serif" font-weight="bold" font-size="10">2</text></svg>' };
    const ESTILOS = { p: 'Parágrafo', h1: 'Título 1', subtitulo: 'Subtítulo', h2: 'Título 2', h3: 'Título 3', h4: 'Título 4', eq: 'Equação', h5: 'Título 5', h6: 'Título 6', pre: 'Pré-formatado', blockquote: 'Bloco de citação' };
    const TEXTUAIS = 'p, h1, h2, h3, h4, h5, h6, pre, blockquote, .subtitulo';
    function faixaAtual() { lerCursor(); return ED.range && ED.range.startContainer.isConnected ? ED.range : null; }
    function blocosDa(r, sel) {
      if (!r) return [];
      const ini = noDe(r.startContainer).closest(sel), lista = [];
      if (r.collapsed) return ini && ini.closest('section.pagina') ? [ini] : [];
      document.querySelectorAll('section.pagina').forEach(sec => sec.querySelectorAll(sel).forEach(b => {
        if (b.closest('mjx-container, .tinta-html, aside.nota') && !b.matches('aside.nota')) return;
        if (r.intersectsNode(b) && !lista.some(x => x.contains(b))) lista.push(b);
      }));
      if (ini && !lista.includes(ini) && !lista.some(x => x.contains(ini))) lista.unshift(ini);
      return lista;
    }
    function trocarTag(el, tag) {
      if (el.tagName.toLowerCase() === tag) return el;
      const n = document.createElement(tag);
      for (const a of el.attributes) n.setAttribute(a.name, a.value);
      n.append(...el.childNodes); el.replaceWith(n);
      return n;
    }
    function depoisDe(f) {   // aplica uma mudança na estrutura e devolve o cursor para onde estava
      // guarda as pontas da seleção pelos nós de texto (eles continuam os mesmos quando o bloco muda de tag)
      const sl = getSelection(), r0 = sl.rangeCount ? sl.getRangeAt(0) : null;
      const pontas = r0 ? [r0.startContainer, r0.startOffset, r0.endContainer, r0.endOffset] : null, x = selAtual();
      f();
      if (pontas && pontas[0].isConnected && pontas[2].isConnected && (pontas[0].nodeType === 3 || pontas[1] <= pontas[0].childNodes.length) && (pontas[2].nodeType === 3 || pontas[3] <= pontas[2].childNodes.length)) {
        try { const r = document.createRange(); const L = n => n.nodeType === 3 ? n.length : n.childNodes.length; r.setStart(pontas[0], Math.min(pontas[1], L(pontas[0]))); r.setEnd(pontas[2], Math.min(pontas[3], L(pontas[2]))); sl.removeAllRanges(); sl.addRange(r); } catch (e) { porSel(x); }
      } else porSel(x);
      lerCursor();
      iconesCamada(); sujo(true); desenharMarcas(); montarSumario(); mostrarFormatos();
    }
    // estilo do parágrafo
    (() => {
      const c = $('c-estilo'), menu = c.querySelector('.combo-menu');
      c.querySelector('.combo-seta').onclick = $('b-estilo').onclick = () => { const ab = menu.hidden; document.querySelectorAll('.combo-menu').forEach(m => m.hidden = true); menu.hidden = !ab; };
      menu.querySelectorAll('button[data-estilo]').forEach(b => b.onclick = () => {
        menu.hidden = true;
        const bl = blocosDa(faixaAtual(), BLOCOS).filter(e => e.matches(TEXTUAIS + ', div.eq'));
        if (!bl.length) return avisar('Clique num parágrafo de texto (em listas, o estilo não muda)');
        depoisDe(() => bl.forEach(e => { const st = b.dataset.estilo, n = trocarTag(e, st === 'subtitulo' ? 'p' : st === 'eq' ? 'div' : st); n.classList.toggle('subtitulo', st === 'subtitulo'); n.classList.toggle('eq', st === 'eq'); if (st !== 'eq') n.classList.remove('passo'); n.classList.remove('sem-recuo'); if (!n.classList.length) n.removeAttribute('class'); }));
      });
    })();
    // negrito, itálico, remover formatação
    $('b-negrito').onclick = () => { document.execCommand('bold'); mostrarFormatos(); };
    $('b-italico').onclick = () => { document.execCommand('italic'); mostrarFormatos(); };
    // código no meio da linha (como o `...` do Markdown): <code>, em fonte de máquina de escrever
    $('b-cod-linha').onclick = () => {
      const r = faixaAtual(); if (!r) return avisar('Selecione o texto');
      const no = noDe(r.commonAncestorContainer), cod = no && no.closest('section.pagina code');
      if (cod) return depoisDe(() => cod.replaceWith(...cod.childNodes));   // já é código: volta a texto
      if (r.collapsed) return avisar('Selecione o texto');
      if (no && no.closest('pre, mjx-container')) return avisar(no.closest('pre') ? 'O pré-formatado já está em fonte de código' : 'Selecione texto, fora das fórmulas');
      depoisDe(() => {
        const c = document.createElement('code'); c.append(r.extractContents());
        c.querySelectorAll('code').forEach(x => x.replaceWith(...x.childNodes));
        r.insertNode(c);
      });
    };
    $('b-limpar').onclick = () => {
      const r = faixaAtual(); if (!r || r.collapsed) return avisar('Selecione o texto');
      document.execCommand('removeFormat');
      const r2 = faixaAtual(); if (!r2) return;
      // cores do texto (span.cor-*, .rotulo) e negrito/itálico que sobraram dentro da seleção
      depoisDe(() => {
        [...document.querySelectorAll('section.pagina span[class], section.pagina b, section.pagina strong, section.pagina i, section.pagina em, section.pagina code')].forEach(e => {
          if (!r2.intersectsNode(e) || e.closest('mjx-container, .tinta-html')) return;
          if (e.matches('span') && !([...e.classList].every(k => /^cor-|^rotulo$/.test(k)))) return;
          if (e.matches('span.eq-cor')) return;
          const q = document.createRange(); q.selectNodeContents(e);
          if (r2.compareBoundaryPoints(Range.START_TO_START, q) <= 0 && r2.compareBoundaryPoints(Range.END_TO_END, q) >= 0) e.replaceWith(...e.childNodes);
        });
      });
    };
    // link
    // link interno: o campo mostra o texto como aparece no corpo (Teorema 1), e o destino fica em LINK.interno
    const LINK = { r: null, a: null, interno: '' };
    function abrirLink(aClicado) {
      if (aClicado) { const r = document.createRange(); r.setStartAfter(aClicado); r.collapse(true); LINK.r = r; LINK.a = aClicado; }
      else { const r = faixaAtual(); if (!r) return avisar('Clique no texto'); LINK.r = r.cloneRange(); LINK.a = noDe(r.startContainer).closest('section.pagina a'); }
      const href = LINK.a ? LINK.a.getAttribute('href') || '' : '';
      LINK.interno = href[0] === '#' ? href : '';
      $('pl-url').value = LINK.interno ? textoLimpo(LINK.a) : href;
      $('pl-remover').style.display = LINK.a ? '' : 'none';
      DESTINOS.rot = ''; DESTINOS.ref = LINK.a ? LINK.a.classList.contains('ref') : false; preencherDestinos();
      const b = (aClicado || $('b-link')).getBoundingClientRect(), P = $('painel-link');
      P.hidden = false; P.style.left = Math.max(8, Math.min(b.left, innerWidth - P.offsetWidth - 8)) + 'px'; P.style.top = b.bottom + 8 + 'px';
      $('pl-url').focus(); $('pl-url').select();
    }
    function fecharLink(voltar) {
      $('painel-link').hidden = true;
      if (voltar && LINK.r) { const sec = noDe(LINK.r.startContainer).closest('section.pagina'); if (sec) sec.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(LINK.r); }
    }
    function aplicarLink() {
      let url = LINK.interno || $('pl-url').value.trim(); if (!url) return fecharLink(true);
      if (!/^[a-z][\w+.-]*:|^[#\/.]/i.test(url)) url = 'https://' + url;
      fecharLink(true);
      depoisDe(() => {
        if (LINK.a) {
          const a = LINK.a, era = a.getAttribute('href'); a.setAttribute('href', url);
          if (url[0] === '#') { a.removeAttribute('target'); a.removeAttribute('rel'); } else { a.target = '_blank'; a.rel = 'noopener'; }
          if (url[0] === '#' && DESTINOS.ref) a.classList.add('ref');
          else if (a.classList.contains('ref')) { a.classList.remove('ref'); if (!a.classList.length) a.removeAttribute('class'); a.removeAttribute('contenteditable'); if (url[0] === '#' && DESTINOS.rot) a.textContent = DESTINOS.rot; }
          else if (url[0] === '#' && DESTINOS.rot && url !== era) a.textContent = DESTINOS.rot;
          return;
        }
        const r = LINK.r;
        if (r.collapsed) { const a = document.createElement('a'); a.href = url; a.textContent = url[0] === '#' && DESTINOS.rot ? DESTINOS.rot : url; if (url[0] === '#' && DESTINOS.ref) a.className = 'ref'; if (url[0] !== '#') { a.target = '_blank'; a.rel = 'noopener'; } r.insertNode(a); r.setStartAfter(a); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; }
        document.execCommand('createLink', false, url);
        if (url[0] !== '#') document.querySelectorAll('section.pagina a[href="' + CSS.escape(url) + '"]:not([target])').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
      });
    }
    $('b-link').onclick = () => abrirLink();
    $('pl-ok').onclick = aplicarLink;
    $('pl-cancelar').onclick = () => fecharLink(true);
    $('pl-remover').onclick = () => { const a = LINK.a; fecharLink(true); if (a) depoisDe(() => a.replaceWith(...a.childNodes)); };
    // no modo edição, clicar num link abre o diálogo para editá-lo (em vez de ir ao destino)
    document.addEventListener('click', e => {
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo') || !e.target.closest) return;
      const a = e.target.closest('section.pagina a[href]'); if (!a) return;
      e.preventDefault(); e.stopImmediatePropagation(); abrirLink(a);
    }, true);
    $('pl-url').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); aplicarLink(); } else if (e.key === 'Escape') { e.preventDefault(); fecharLink(true); } });

    // ---------- imagens: colar, arrastar, arquivo ou link ----------
    // a imagem entra no ponto do cursor como <img>; colada/arrastada/arquivo vira data: (o HTML continua um arquivo só)
    const IMG = { r: null };
    const IMG_MAX = 1600;   // lado maior, em pixels; acima disso a imagem é reduzida
    function lerImagem(f) {
      return new Promise((ok, falha) => {
        const fr = new FileReader();
        fr.onerror = () => falha(new Error('não foi possível ler o arquivo'));
        fr.onload = () => {
          const url = fr.result;
          if (/^image\/(svg|gif)/.test(f.type)) return ok(url);   // vetor e animação ficam como estão
          const im = new Image();
          im.onerror = () => falha(new Error('formato de imagem não reconhecido'));
          im.onload = () => {
            const k = Math.min(1, IMG_MAX / Math.max(im.naturalWidth, im.naturalHeight));
            if (k === 1 && f.size < 1.5e6) return ok(url);
            const c = document.createElement('canvas');
            c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            const png = f.type === 'image/png' || f.type === 'image/webp';
            let u = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
            if (png && u.length > 3e6) u = c.toDataURL('image/webp', 0.92);   // foto colada como PNG: fica bem menor
            ok(u.length < url.length ? u : url);
          };
          im.src = url;
        };
        fr.readAsDataURL(f);
      });
    }
    function inserirImagem(src, r) {
      if (!r || !r.startContainer.isConnected || !noDe(r.startContainer).closest('section.pagina')) return avisar('Clique no texto');
      const im = document.createElement('img'); im.src = src; im.alt = '';
      const f = noDe(r.startContainer).closest('mjx-container');   // nunca dentro de uma fórmula
      if (!r.collapsed) r.deleteContents();
      if (f) f.after(im); else r.insertNode(im);
      const sec = im.closest('section.pagina'); sec.focus({ preventScroll: true });
      const q = document.createRange(); q.setStartAfter(im); q.collapse(true);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(q);
      lerCursor(); sujo(true); iconesCamada(); desenharMarcas();
      const conf = () => { desenharMarcas(); posImagem(); }; if (!im.complete) im.addEventListener('load', conf, { once: true });
      ISEL.img = im; posImagem();   // a altura muda quando carrega
      return im;
    }
    const arquivoDeImagem = dt => {
      if (!dt) return null;
      for (const f of dt.files || []) if (/^image\//.test(f.type)) return f;
      for (const it of dt.items || []) if (it.kind === 'file' && /^image\//.test(it.type)) return it.getAsFile();
      return null;
    };
    async function imagemDeArquivo(f, r) {
      try { const u = await lerImagem(f); fecharImagem(); inserirImagem(u, r); }
      catch (e) { if (!$('painel-imagem').hidden) $('pi-erro').textContent = 'Erro: ' + e.message; else avisar('Imagem: ' + e.message); }
    }
    function abrirImagem() {
      const r = faixaAtual(); if (!r) return avisar('Clique no texto');
      IMG.r = r.cloneRange();
      $('pi-url').value = ''; $('pi-erro').textContent = '';
      const b = $('c-midia').getBoundingClientRect(), P = $('painel-imagem');
      P.hidden = false; P.style.left = Math.max(8, Math.min(b.left, innerWidth - P.offsetWidth - 8)) + 'px'; P.style.top = b.bottom + 8 + 'px';
      $('pi-zona').focus();
    }
    function fecharImagem(voltar) {
      $('painel-imagem').hidden = true; $('pi-zona').classList.remove('sobre');
      if (voltar && IMG.r && IMG.r.startContainer.isConnected) { const sec = noDe(IMG.r.startContainer).closest('section.pagina'); if (sec) sec.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(IMG.r); }
    }
    function imagemDoLink() {
      let url = $('pi-url').value.trim(); if (!url) return;
      if (!/^[a-z][\w+.-]*:|^[#\/.]/i.test(url)) url = 'https://' + url;
      const t = new Image();
      t.onload = () => { fecharImagem(); inserirImagem(url, IMG.r); };
      t.onerror = () => { $('pi-erro').textContent = 'Não consegui abrir uma imagem nesse link.'; };
      $('pi-erro').textContent = 'Carregando…'; t.src = url;
    }
    $('b-imagem').onclick = () => $('painel-imagem').hidden ? abrirImagem() : fecharImagem(true);
    $('pi-cancelar').onclick = () => fecharImagem(true);
    $('pi-ok').onclick = imagemDoLink;
    $('pi-arquivo-b').onclick = () => $('pi-arquivo').click();
    $('pi-arquivo').onchange = () => { const f = $('pi-arquivo').files[0]; $('pi-arquivo').value = ''; if (f) imagemDeArquivo(f, IMG.r); };
    $('pi-url').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); imagemDoLink(); } else if (e.key === 'Escape') { e.preventDefault(); fecharImagem(true); } });
    $('pi-zona').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); fecharImagem(true); } });
    const zona = $('pi-zona');
    zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('sobre'); });
    zona.addEventListener('dragleave', () => zona.classList.remove('sobre'));
    zona.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation(); zona.classList.remove('sobre');
      const f = arquivoDeImagem(e.dataTransfer); if (f) return imagemDeArquivo(f, IMG.r);
      const u = (e.dataTransfer.getData('text/uri-list') || '').split('\n').find(l => l && l[0] !== '#');   // imagem arrastada de outra página
      if (u) { $('pi-url').value = u.trim(); imagemDoLink(); } else $('pi-erro').textContent = 'Isso não é uma imagem.';
    });
    document.querySelectorAll('#painel-imagem button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    // fecha ao clicar fora (sem inserir nada)
    document.addEventListener('mousedown', e => { const P = $('painel-imagem'); if (!P.hidden && !P.contains(e.target) && !e.target.closest('#c-midia')) fecharImagem(false); }, true);
    // colar: no painel, ou direto no texto (modo edição) quando a área de transferência tem só imagem
    document.addEventListener('paste', e => {
      const dt = e.clipboardData, f = arquivoDeImagem(dt); if (!f) return;
      if (!$('painel-imagem').hidden) { e.preventDefault(); return imagemDeArquivo(f, IMG.r); }
      if (!document.body.classList.contains('editando')) return;
      const t = e.target.closest ? e.target : e.target.parentElement;
      if (!t || !t.closest('section.pagina') || t.closest('#editor-eq')) return;
      if ((dt.getData('text/plain') || '').trim()) return;   // texto copiado (de um editor de texto, p. ex.) cola como texto
      e.preventDefault();
      const r = faixaAtual(); if (r) imagemDeArquivo(f, r.cloneRange());
    });
    // ---------- tabelas: <table class="tabela"> ----------
    // grade: posição de cada célula levando em conta rowspan/colspan
    function grade(t) {
      const L = [...t.rows], G = L.map(() => []), pos = new Map();
      L.forEach((tr, r) => {
        let c = 0;
        for (const cel of tr.cells) {
          while (G[r][c]) c++;
          const rs = Math.max(1, cel.rowSpan), cs = Math.max(1, cel.colSpan);
          pos.set(cel, { r, c, rs, cs });
          for (let i = 0; i < rs && r + i < L.length; i++) for (let j = 0; j < cs; j++) G[r + i][c + j] = cel;
          c += cs;
        }
      });
      const nc = Math.max(0, ...G.map(l => l.length));
      return { L, G, pos, nl: L.length, nc };
    }
    const celulaVazia = tag => { const c = document.createElement(tag || 'td'); c.innerHTML = '<br>'; return c; };
    // põe a célula na linha tr, antes da primeira célula que começa numa coluna >= c
    function porNaLinha(g, tr, cel, c) {
      const dep = [...tr.cells].find(x => x !== cel && g.pos.get(x) && g.pos.get(x).c >= c);
      tr.insertBefore(cel, dep || null);
    }
    function celulaDoCursor() {
      const r = faixaAtual(); if (!r) return null;
      return noDe(r.startContainer).closest('section.pagina table td, section.pagina table th');
    }
    // células escolhidas: o retângulo entre a célula do início e a do fim da seleção (inclui as mescladas inteiras)
    function celulasDaSelecao() {
      const sel = getSelection(); if (!sel.rangeCount) return null;
      const cels = [];
      for (let i = 0; i < sel.rangeCount; i++) { const r = sel.getRangeAt(i); [r.startContainer, r.endContainer].forEach(n => { const c = noDe(n).closest('td, th'); if (c) cels.push(c); }); }
      if (!cels.length) return null;
      const t = cels[0].closest('table'); if (cels.some(c => c.closest('table') !== t)) return null;
      const g = grade(t);
      let r0 = Infinity, c0 = Infinity, r1 = -1, c1 = -1;
      const cobre = c => { const p = g.pos.get(c); r0 = Math.min(r0, p.r); c0 = Math.min(c0, p.c); r1 = Math.max(r1, p.r + p.rs - 1); c1 = Math.max(c1, p.c + p.cs - 1); };
      cels.forEach(cobre);
      for (let mudou = true; mudou;) {   // cresce até não cortar nenhuma célula mesclada
        mudou = false; const a = [r0, c0, r1, c1];
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const x = g.G[r] && g.G[r][c]; if (x) cobre(x); }
        if (a.join() !== [r0, c0, r1, c1].join()) mudou = true;
      }
      const lista = []; for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const x = g.G[r][c]; if (x && !lista.includes(x)) lista.push(x); }
      return { t, g, r0, c0, r1, c1, lista };
    }
    function abrirTabela() {
      if (!faixaAtual()) return avisar('Clique no texto');
      if (noDe(ED.range.startContainer).closest('table')) return avisar('O cursor já está numa tabela');
      ED.rangeTabela = ED.range.cloneRange();
      const b = $('b-tabela').getBoundingClientRect(), P = $('painel-tabela');
      P.hidden = false; P.style.left = Math.max(8, Math.min(b.left, innerWidth - P.offsetWidth - 8)) + 'px'; P.style.top = b.bottom + 8 + 'px';
      $('pt-linhas').focus(); $('pt-linhas').select();
    }
    function fecharTabela(voltar) {
      $('painel-tabela').hidden = true;
      const r = ED.rangeTabela;
      if (voltar && r && r.startContainer.isConnected) { const sec = noDe(r.startContainer).closest('section.pagina'); if (sec) sec.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    }
    function inserirTabela() {
      const nl = Math.max(1, Math.min(60, parseInt($('pt-linhas').value, 10) || 1)), nc = Math.max(1, Math.min(20, parseInt($('pt-colunas').value, 10) || 1));
      const cab = false, r = ED.rangeTabela;
      fecharTabela(true);
      if (!r || !r.startContainer.isConnected) return;
      const n = noDe(r.startContainer), sec = n.closest('section.pagina'); if (!sec) return;
      let b = n.closest(BLOCOS_L); if (b && b.closest('li')) b = b.closest('ul, ol');
      while (b && b.parentElement !== sec && !b.parentElement.matches('.duas-colunas')) b = b.parentElement;
      const t = document.createElement('table'); t.className = 'tabela';
      const tb = document.createElement('tbody'); t.append(tb);
      for (let i = 0; i < nl; i++) { const tr = document.createElement('tr'); for (let j = 0; j < nc; j++) tr.append(celulaVazia(cab && i === 0 ? 'th' : 'td')); tb.append(tr); }
      const L = document.createElement('div'); L.className = 'linha-objeto'; L.append(t);
      const vazio = b && b.matches('p') && !b.textContent.replace(/[\s​]/g, '') && !b.querySelector('mjx-container, img, .marca');
      if (vazio) { if (b.classList.contains('fragment')) L.classList.add('fragment'); b.replaceWith(L); }
      else if (b) b.after(L); else sec.append(L);
      garantirPontos();
      sec.focus({ preventScroll: true });
      if ($('pt-leg').checked) { const c = novaLegenda(t); numerar(); cursorNaLegenda(c); } else cursorEm(t.rows[0].cells[0]);
      lerCursor(); sujo(true); iconesCamada(); desenharMarcas(); montarSumario();
    }
    $('b-tabela').onclick = () => $('painel-tabela').hidden ? abrirTabela() : fecharTabela(true);
    $('pt-ok').onclick = inserirTabela;
    $('pt-leg').checked = lembrar('strata-tab-legenda') === '1';
    $('pt-leg').onchange = () => lembrar('strata-tab-legenda', $('pt-leg').checked ? '1' : '0');
    $('pt-cancelar').onclick = () => fecharTabela(true);
    ['pt-linhas', 'pt-colunas'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inserirTabela(); } else if (e.key === 'Escape') { e.preventDefault(); fecharTabela(true); } }));
    document.querySelectorAll('#painel-tabela button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    document.addEventListener('mousedown', e => { const P = $('painel-tabela'); if (!P.hidden && !P.contains(e.target) && !e.target.closest('#b-tabela')) fecharTabela(false); }, true);

    function opTabela(op) {
      const x = celulasDaSelecao();
      if (!x || !x.t.closest('section.pagina')) return avisar('Clique numa célula da tabela');
      const { t } = x; let g = x.g, foco = null;
      const tagViz = (r, c) => { const v = g.G[r] && g.G[r][c]; return v ? v.tagName.toLowerCase() : 'td'; };
      if (op === 'linha-acima' || op === 'linha-abaixo') {
        const R = op === 'linha-acima' ? x.r0 : x.r1 + 1, ref = g.L[Math.min(R, g.nl - 1)], tr = document.createElement('tr');
        const base = op === 'linha-acima' ? R : R - 1;
        const tag = c => (op === 'linha-acima' && tagViz(base, c) === 'th') ? 'th' : (op === 'linha-abaixo' && tagViz(base, c) === 'th' && R < g.nl) ? 'th' : 'td';
        const feitos = new Set();
        for (let c = 0; c < g.nc; c++) {
          const a = R > 0 ? g.G[R - 1][c] : null, b = R < g.nl ? g.G[R][c] : null;
          if (a && a === b) { if (!feitos.has(a)) { a.rowSpan = a.rowSpan + 1; feitos.add(a); } continue; }   // mesclada atravessando: só cresce
          tr.append(celulaVazia(op === 'linha-abaixo' && R === g.nl ? 'td' : tag(c)));
        }
        if (R < g.nl) ref.before(tr); else ref.after(tr);
        foco = tr.cells[0];
      } else if (op === 'col-esq' || op === 'col-dir') {
        const C = op === 'col-esq' ? x.c0 : x.c1 + 1, feitos = new Set();
        g.L.forEach((tr, r) => {
          const a = C > 0 ? g.G[r][C - 1] : null, b = g.G[r][C];
          if (a && a === b) { if (!feitos.has(a)) { a.colSpan = a.colSpan + 1; feitos.add(a); } return; }
          const nova = celulaVazia(tagViz(r, op === 'col-esq' ? C : C - 1));
          porNaLinha(g, tr, nova, C);
          if (r === x.r0) foco = nova;
        });
      } else if (op === 'del-linha') {
        for (let R = x.r1; R >= x.r0; R--) {
          g = grade(t); const tr = g.L[R]; if (!tr) continue;
          const feitos = new Set();
          for (let c = 0; c < g.nc; c++) {
            const cel = g.G[R][c]; if (!cel || feitos.has(cel)) continue; feitos.add(cel);
            const p = g.pos.get(cel);
            if (p.rs > 1) {
              if (p.r === R) { cel.rowSpan = p.rs - 1; porNaLinha(g, g.L[R + 1], cel, p.c); }   // desce para a linha de baixo
              else cel.rowSpan = p.rs - 1;
            }
          }
          tr.remove();
        }
        g = grade(t); foco = g.L[Math.min(x.r0, g.nl - 1)] && g.L[Math.min(x.r0, g.nl - 1)].cells[0];
      } else if (op === 'del-col') {
        const feitos = new Set();
        for (let r = 0; r < g.nl; r++) for (let c = x.c0; c <= x.c1; c++) {
          const cel = g.G[r][c]; if (!cel || feitos.has(cel)) continue; feitos.add(cel);
          const p = g.pos.get(cel), dentro = Math.min(p.c + p.cs - 1, x.c1) - Math.max(p.c, x.c0) + 1;
          if (dentro >= p.cs) cel.remove(); else cel.colSpan = p.cs - dentro;
        }
        g = grade(t); const tr = g.L[Math.min(x.r0, g.nl - 1)]; foco = tr && (tr.cells[Math.min(x.c0, tr.cells.length - 1)] || tr.cells[0]);
      } else if (op === 'mesclar') {
        if (x.lista.length < 2) return avisar('Selecione duas ou mais células para mesclar');
        const [alvo, ...resto] = x.lista;
        const limpo = c => !c.textContent.replace(/[\s​]/g, '') && !c.querySelector('mjx-container, img, .marca');
        if (limpo(alvo)) alvo.innerHTML = '';
        resto.forEach(c => { if (!limpo(c)) { if (alvo.childNodes.length) alvo.append(' '); alvo.append(...c.childNodes); } c.remove(); });
        if (!alvo.childNodes.length) alvo.innerHTML = '<br>';
        alvo.rowSpan = x.r1 - x.r0 + 1; alvo.colSpan = x.c1 - x.c0 + 1;
        foco = alvo;
      } else if (op === 'separar') {
        const alvos = x.lista.filter(c => c.rowSpan > 1 || c.colSpan > 1);
        if (!alvos.length) return avisar('Essa célula não está mesclada');
        alvos.forEach(cel => {
          g = grade(t); const p = g.pos.get(cel), tag = cel.tagName.toLowerCase();
          cel.removeAttribute('rowspan'); cel.removeAttribute('colspan');
          for (let i = 0; i < p.rs; i++) {
            const tr = g.L[p.r + i]; if (!tr) continue;
            for (let j = p.cs - 1; j >= 0; j--) { if (i === 0 && j === 0) continue; const nova = celulaVazia(tag); if (i === 0) cel.after(nova); else porNaLinha(g, tr, nova, p.c + j); }
          }
        });
        foco = alvos[0];
      } else if (op === 'cabecalho') {
        const tr = g.L[0], th = [...tr.cells].every(c => c.tagName === 'TH');
        [...tr.cells].forEach(c => { const n = document.createElement(th ? 'td' : 'th'); [...c.attributes].forEach(a => n.setAttribute(a.name, a.value)); n.append(...c.childNodes); c.replaceWith(n); });
        foco = tr.cells[0];
      } else if (op === 'tab-pos') {   // a tabela inteira à esquerda, no centro ou à direita da página (ou da coluna)
        t.classList.remove('tab-esq', 'tab-dir'); if (OPPOS === 'esq' || OPPOS === 'dir') t.classList.add('tab-' + OPPOS);
        sujo(true); posBotaoRotulo(); return mostrarFormatos();
      } else if (op === 'cab-cor') {
        if (OPCOR) t.dataset.cabCor = OPCOR; else delete t.dataset.cabCor;
        if (![...g.L[0].cells].some(c => c.tagName === 'TH')) avisar('A cor vale para o cabeçalho: ligue 1ª linha como cabeçalho');
        return sujo(true);
      } else if (op === 'sel-linha' || op === 'sel-col') {
        const a = op === 'sel-linha' ? g.G[x.r0][0] : g.G[0][x.c0], b = op === 'sel-linha' ? g.G[x.r1][g.nc - 1] : g.G[g.nl - 1][x.c1];
        selecionarCelulas(a, b); return;
      } else if (op === 'del-tabela') {
        const p = document.createElement('p'); p.innerHTML = '<br>'; (t.closest(LINHA_OBJ) || t).replaceWith(p); foco = p;
      }
      if (!t.isConnected || !t.rows.length || !t.querySelector('td, th')) { if (t.isConnected) { const p = document.createElement('p'); p.innerHTML = '<br>'; (t.closest(LINHA_OBJ) || t).replaceWith(p); foco = p; } }
      else [...t.rows].forEach(tr => { if (!tr.cells.length) tr.remove(); });   // linha que ficou sem células (mesclagem de linhas inteiras)
      if (foco && foco.isConnected) { const sec = foco.closest('section.pagina'); sec.focus({ preventScroll: true }); cursorEm(foco); }
      lerCursor(); sujo(true); iconesCamada(); desenharMarcas(); mostrarFormatos();
    }
    let OPCOR = '';
    let OPPOS = '';
    document.querySelectorAll('#barra-tabela [data-tab]').forEach(b => b.onclick = () => { OPCOR = b.dataset.cabCor || ''; OPPOS = b.dataset.pos || ''; opTabela(b.dataset.tab); });
    // barra da tabela: aparece abaixo da barra superior enquanto o cursor estiver numa tabela
    function mostrarBarraTabela() {
      const B = $('barra-tabela'), s = getSelection();
      const n = document.body.classList.contains('editando') && s.rangeCount && noDe(s.getRangeAt(0).startContainer);
      const t = n && n.closest && n.closest('section.pagina table');
      B.hidden = !t;
    }
    document.addEventListener('selectionchange', () => { cancelAnimationFrame(mostrarBarraTabela.q); mostrarBarraTabela.q = requestAnimationFrame(mostrarBarraTabela); });
    // ---------- seleção de células em retângulo (como numa planilha) ----------
    // Arrastar de uma célula a outra (ou Selecionar linha/coluna) marca o retângulo com .cel-sel;
    // a seleção do navegador continua indo da primeira à última célula, e as operações usam o retângulo.
    function selecionarCelulas(a, b) {
      const sec = a.closest('section.pagina'); if (sec) sec.focus({ preventScroll: true });
      const r = document.createRange(); r.setStart(a, 0); r.setEnd(b, b.childNodes.length);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); lerCursor(); marcarCelulas();
    }
    function marcarCelulas() {
      const x = celulasDaSelecao(), varias = x && x.lista.length > 1 && x.t.closest('section.pagina');
      document.querySelectorAll('.apostila .cel-sel').forEach(c => { if (!varias || !x.lista.includes(c)) c.classList.remove('cel-sel'); });
      document.querySelectorAll('.apostila table.com-sel').forEach(t => { if (!varias || t !== x.t) t.classList.remove('com-sel'); });
      if (varias) { x.lista.forEach(c => c.classList.add('cel-sel')); x.t.classList.add('com-sel'); }
    }
    document.addEventListener('selectionchange', () => { if (document.body.classList.contains('editando')) marcarCelulas(); });
    // clicar dentro de células já selecionadas começa uma seleção nova (e não arrasta o texto selecionado)
    document.addEventListener('mousedown', e => { if (e.button === 0 && !e.shiftKey && e.target.closest && e.target.closest('.apostila table.com-sel')) getSelection().removeAllRanges(); }, true);
    document.querySelectorAll('#barra-tabela button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    // dentro da célula: Enter quebra a linha; Tab/Shift+Tab andam entre as células (Tab na última cria uma linha)
    document.addEventListener('keydown', ev => {
      if (!document.body.classList.contains('editando') || (ev.key !== 'Enter' && ev.key !== 'Tab') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const sel = getSelection(); if (!sel.rangeCount) return;
      const cel = noDe(sel.getRangeAt(0).startContainer).closest('section.pagina td, section.pagina th'); if (!cel) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (ev.key === 'Enter') {
        if (!cel.textContent.replace(/[\s\u200B]/g, '') && !cel.querySelector('mjx-container, img, .marca')) cel.innerHTML = '';   // só o <br> de célula vazia
        const r = cel.innerHTML ? sel.getRangeAt(0) : (() => { const q = document.createRange(); q.setStart(cel, 0); return q; })(); r.deleteContents();
        const br = document.createElement('br'); r.insertNode(br);
        if (!br.nextSibling || (br.nextSibling.nodeType === 3 && !br.nextSibling.data && !br.nextSibling.nextSibling)) br.after(document.createElement('br'));   // no fim, o navegador precisa de dois
        const q = document.createRange(); q.setStartAfter(br); q.collapse(true); sel.removeAllRanges(); sel.addRange(q); sujo(true); return;
      }
      const todas = [...cel.closest('table').querySelectorAll('td, th')], i = todas.indexOf(cel);
      let alvo = todas[i + (ev.shiftKey ? -1 : 1)];
      if (!alvo && !ev.shiftKey) { opTabela('linha-abaixo'); return; }
      if (alvo) { const q = document.createRange(); q.selectNodeContents(alvo); sel.removeAllRanges(); sel.addRange(q); lerCursor(); }
    }, true);
    // ---------- redimensionar imagem: clicar seleciona, alças nos cantos ----------
    // a largura fica em % do bloco (style="width: 48%"), então acompanha a página ou a coluna
    const ISEL = { img: null };
    try { document.execCommand('enableObjectResizing', false, false); } catch (e) {}   // Firefox: sem as alças nativas
    function larguraDoPai(img) {
      const p = img.parentElement, cs = getComputedStyle(p);
      return p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    }
    function posImagem() {
      const P = $('img-sel'), im = ISEL.img;
      if (!im || !im.isConnected || !document.body.classList.contains('editando')) { P.hidden = true; ISEL.img = null; return; }
      const b = im.getBoundingClientRect();
      P.hidden = false; Object.assign(P.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
      const L = $('img-legenda'); L.hidden = !im.matches('img') || !!figuraDe(im);
    }
    function selecionarImagem(im) { ISEL.img = im; posImagem(); }
    document.addEventListener('mousedown', e => {
      if (e.target.closest && e.target.closest('#img-sel')) return;
      const im = document.body.classList.contains('editando') && e.target.closest && e.target.closest('section.pagina img, section.pagina .video, section.pagina div.codigo');
      if (im) {
        e.preventDefault(); selecionarImagem(im);
        const sec = im.closest('section.pagina'); sec.focus({ preventScroll: true });
        const r = document.createRange(); r.setStartAfter(figuraDe(im) || im); r.collapse(true); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); lerCursor();
      } else if (ISEL.img) { ISEL.img = null; posImagem(); }
    }, true);
    addEventListener('scroll', posImagem, true); addEventListener('resize', posImagem);
    document.addEventListener('input', () => { if (ISEL.img) posImagem(); });
    // apagar a imagem selecionada; outra tecla tira a seleção
    document.addEventListener('keydown', e => {
      if (!ISEL.img) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); const im = ISEL.img; ISEL.img = null; posImagem(); const L = im.closest(LINHA_OBJ); (figuraDe(im) || im).remove(); if (L && !L.querySelector('table, div.video, div.codigo')) { const p = document.createElement('p'); p.innerHTML = '<br>'; L.replaceWith(p); cursorEm(p); } sujo(true); iconesCamada(); desenharMarcas(); }
      else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { ISEL.img = null; posImagem(); }
    }, true);
    document.querySelectorAll('#img-sel .img-alca').forEach(a => {
      a.addEventListener('mousedown', e => {
        e.preventDefault(); e.stopPropagation();
        const im0 = ISEL.img; if (!im0) return;
        const im = figuraDe(im0) || im0;   // figura com legenda: a largura é a da caixa
        const x0 = e.clientX, w0 = im.getBoundingClientRect().width, W = larguraDoPai(im), esq = /w/.test(a.dataset.canto);
        const tam = $('img-tam');
        const mover = ev => {
          const w = Math.max(24, Math.min(W, w0 + (esq ? x0 - ev.clientX : ev.clientX - x0)));
          let pc = Math.round(w / W * 1000) / 10;
          for (const m of [25, 33.3, 50, 66.7, 75, 100]) if (Math.abs(pc - m) < 1.2) pc = m;   // encaixa nas frações comuns
          im.style.width = pc + '%'; tam.textContent = (pc === 100 ? 100 : pc) + '%'; posImagem(); desenharMarcas();
        };
        const soltar = () => { removeEventListener('mousemove', mover); removeEventListener('mouseup', soltar); tam.textContent = ''; $('img-sel').classList.remove('mexendo'); sujo(true); desenharMarcas(); posImagem(); };
        $('img-sel').classList.add('mexendo');
        addEventListener('mousemove', mover); addEventListener('mouseup', soltar);
      });
      // dois cliques numa alça: volta ao tamanho natural (limitado à largura do bloco)
      a.addEventListener('dblclick', e => { e.preventDefault(); const im = ISEL.img; if (!im) return; const f = figuraDe(im); if (f && im.naturalWidth) f.style.width = Math.min(100, Math.round(im.naturalWidth / larguraDoPai(f) * 1000) / 10) + '%'; im.style.removeProperty('width'); if (!im.getAttribute('style')) im.removeAttribute('style'); sujo(true); desenharMarcas(); posImagem(); });
    });
    // ---------- colar: só o que faz parte do documento ----------
    // Texto vindo do Word, de PDF ou da web traz fontes, cores e estilos de fora. Fica só a estrutura
    // (parágrafos, títulos, listas, tabelas, negrito, itálico, links) e as fórmulas do próprio Strata.
    // Ctrl+Shift+V cola como texto puro.
    let colarPuro = false;
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') { colarPuro = true; setTimeout(() => { colarPuro = false; }, 400); } }, true);
    const COLAR_TAGS = { P: 'p', DIV: 'p', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h4', H5: 'h4', H6: 'h4', UL: 'ul', OL: 'ol', LI: 'li', BR: 'br', B: 'b', STRONG: 'b', I: 'i', EM: 'i', A: 'a',
      SUP: 'sup', SUB: 'sub', TABLE: 'table', TBODY: 'tbody', THEAD: 'tbody', TR: 'tr', TD: 'td', TH: 'th', BLOCKQUOTE: 'blockquote', PRE: 'pre', IMG: 'img', CODE: 'code' };
    function limparColado(html) {
      const t = document.createElement('template'); t.innerHTML = html;
      const tex = [];
      const limpar = (de, para) => {
        for (const n of [...de.childNodes]) {
          if (n.nodeType === 3) { para.append(n.data.replace(/ /g, ' ').replace(/​/g, '')); continue; }
          if (n.nodeType !== 1) continue;
          if (/^(STYLE|SCRIPT|META|LINK|TITLE|HEAD|svg|SVG|O:P|XML)$/i.test(n.tagName) && !n.matches('mjx-container')) continue;
          if (n.matches('.ancora-camada, .marca, .alca-marca, svg.tinta, .tinta-html, .rodape')) continue;
          if (n.matches('mjx-container')) {   // fórmula do Strata: volta como LaTeX e é desenhada de novo
            const x = n.getAttribute('data-tex'); if (x == null) continue;
            const ph = document.createElement('span'); ph.className = 'colar-tex'; ph.dataset.i = tex.length; tex.push({ tex: x, display: n.getAttribute('data-display') === '1' || n.getAttribute('display') === 'true' }); para.append(ph); continue;
          }
          // Word e Google Docs marcam negrito e itálico por estilo
          const st = n.getAttribute('style') || '';
          let tag = COLAR_TAGS[n.tagName];
          if (!tag && n.tagName === 'SPAN') { if (/font-weight:\s*(bold|[6-9]00)/.test(st)) tag = 'b'; else if (/font-style:\s*italic/.test(st)) tag = 'i'; }
          if (tag === 'code' && n.closest('pre')) tag = null;   // o código do bloco pré-formatado é o próprio pre
          if (tag === 'b' && /font-weight:\s*(normal|[1-4]00)/.test(st)) tag = null;   // Google Docs: <b style="font-weight:normal">
          if (!tag) { limpar(n, para); continue; }
          const e = document.createElement(tag);
          if (tag === 'a') { const h = n.getAttribute('href') || ''; if (!/^(https?:|mailto:|#)/i.test(h)) { limpar(n, para); continue; } e.setAttribute('href', h); if (h[0] !== '#') { e.target = '_blank'; e.rel = 'noopener'; } }
          if (tag === 'img') { const src = n.getAttribute('src') || ''; if (!/^(data:image\/|https?:)/.test(src)) continue; e.src = src; e.alt = n.getAttribute('alt') || ''; const w = n.style.width || (n.parentElement && n.parentElement.matches('span.figura') ? n.parentElement.style.width : ''); if (/^[\d.]+%$/.test(w)) e.style.width = w; para.append(e); continue; }
          if (tag === 'table') e.className = 'tabela';
          if ((tag === 'td' || tag === 'th') && n.getAttribute('colspan')) e.setAttribute('colspan', n.getAttribute('colspan'));
          if ((tag === 'td' || tag === 'th') && n.getAttribute('rowspan')) e.setAttribute('rowspan', n.getAttribute('rowspan'));
          limpar(n, e);
          if (/^(b|i|a|sup|sub|code)$/.test(tag) && !e.textContent.trim() && !e.querySelector('img, .colar-tex')) { e.childNodes.length && para.append(...e.childNodes); continue; }
          para.append(e);
        }
      };
      const out = document.createElement('div'); limpar(t.content, out);
      out.querySelectorAll('p').forEach(p => { if (p.querySelector('p, ul, ol, table, h2, h3, h4, pre, blockquote')) p.replaceWith(...p.childNodes); });   // <div> que só agrupava
      out.querySelectorAll('p, h2, h3, h4, li').forEach(p => { if (!p.textContent.trim() && !p.querySelector('img, .colar-tex, br')) p.remove(); });
      return { html: out.innerHTML, tex };
    }
    document.addEventListener('paste', async e => {
      if (e.defaultPrevented || !document.body.classList.contains('editando') || document.body.classList.contains('escolhendo')) return;
      const t = e.target.closest ? e.target : e.target.parentElement;
      if (!t || !t.closest('section.pagina') || t.closest('#editor-eq, input, textarea')) return;
      const dt = e.clipboardData; if (!dt) return;
      const html = dt.getData('text/html'), txt = dt.getData('text/plain');
      if (!html && !txt) return;
      e.preventDefault();
      const celula = t.closest('td, th');
      if (colarPuro || !html || celula) {   // texto puro (numa célula, sempre: sem parágrafos dentro da tabela)
        const linhas = txt.replace(/\r\n?/g, '\n').replace(/ /g, ' ');
        if (celula) { document.execCommand('insertText', false, linhas.replace(/\n+/g, ' ')); return; }
        const partes = linhas.split('\n');
        partes.forEach((l, i) => { if (i) document.execCommand('insertParagraph'); if (l) document.execCommand('insertText', false, l); });
        return;
      }
      const { html: limpo, tex } = limparColado(html);
      if (!limpo.replace(/<[^>]+>/g, '').trim() && !/<img|colar-tex/.test(limpo)) { document.execCommand('insertText', false, txt); return; }
      document.execCommand('insertHTML', false, limpo);
      // o navegador às vezes põe estilos por conta própria ao inserir
      document.querySelectorAll('section.pagina span[style]:not([class]), section.pagina font').forEach(x => x.replaceWith(...x.childNodes));
      document.querySelectorAll('section.pagina b[style], section.pagina i[style], section.pagina a[style], section.pagina li[style], section.pagina ul[style], section.pagina ol[style], section.pagina h2[style], section.pagina h3[style], section.pagina h4[style], section.pagina p[style]:not(.no-fim)').forEach(x => x.removeAttribute('style'));
      for (const ph of [...document.querySelectorAll('section.pagina span.colar-tex')]) {
        const x = tex[+ph.dataset.i]; if (!x) { ph.remove(); continue; }
        const c = await renderTex(x.tex, x.display); ph.replaceWith(c);
      }
      sujo(true); iconesCamada(); desenharMarcas(); montarSumario();
    });
    // arrastar um arquivo de imagem direto para o texto
    const temArquivo = dt => dt && [...(dt.types || [])].includes('Files');
    document.addEventListener('dragover', ev => { if (document.body.classList.contains('editando') && !MK.arrasto && !MK.arrastoCamada && temArquivo(ev.dataTransfer) && ev.target.closest && ev.target.closest('section.pagina')) ev.preventDefault(); });
    document.addEventListener('drop', ev => {
      if (MK.arrasto || MK.arrastoCamada || !document.body.classList.contains('editando')) return;
      const f = arquivoDeImagem(ev.dataTransfer); if (!f) return;
      let r = null;
      if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(ev.clientX, ev.clientY);
      else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(ev.clientX, ev.clientY); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); } }
      if (!r || !noDe(r.startContainer).closest('section.pagina')) return;
      ev.preventDefault(); imagemDeArquivo(f, r);
    });
    // alinhamento: clicar de novo no alinhamento atual volta ao padrão
    const ALINHAS = ['alinha-esq', 'alinha-centro', 'alinha-dir', 'alinha-just'];
    document.querySelectorAll('#barra [data-alinha]').forEach(b => b.onclick = () => {
      const tc = faixaAtual() && noDe(ED.range.startContainer).closest('section.pagina td, section.pagina th');
      if (tc) {   // na tabela: alinha o conteúdo das células escolhidas
        const x = celulasDaSelecao(), cels = x ? x.lista : [tc], k = b.dataset.alinha, tira = cels.every(c => c.classList.contains(k));
        return depoisDe(() => cels.forEach(c => { c.classList.remove(...ALINHAS); if (!tira) c.classList.add(k); if (!c.classList.length) c.removeAttribute('class'); }));
      }
      const bl = blocosDa(faixaAtual(), BLOCOS); if (!bl.length) return avisar('Clique num parágrafo');
      // equação alinhada à esquerda = linha de um desenvolvimento (classe passo: à esquerda e com pouco espaço entre as linhas)
      const k = b.dataset.alinha, cl = e => e.matches('div.eq') && k === 'alinha-esq' ? 'passo' : k, tira = bl.every(e => e.classList.contains(cl(e)));
      depoisDe(() => bl.forEach(e => { e.classList.remove(...ALINHAS); if (e.matches('div.eq')) e.classList.remove('passo'); if (!tira) e.classList.add(cl(e)); if (!e.classList.length) e.removeAttribute('class'); }));
    });
    // duas colunas: os blocos ficam dentro de um <div class="duas-colunas">; clicar de novo dentro dele desfaz
    $('b-colunas').onclick = () => {
      const r0 = faixaAtual(), bl = blocosDa(r0, 'table, ' + BLOCOS).map(e => e.closest('table') || e).filter((e, i, a) => a.indexOf(e) === i);   // a tabela vai inteira
      if (!bl.length) return avisar('Clique num parágrafo');
      const caixa = bl[0].closest('.duas-colunas');
      depoisDe(() => {
        if (caixa) { caixa.replaceWith(...caixa.childNodes); return; }
        const sec = bl[0].closest('section.pagina'); if (!sec) return;
        const topo = e => { while (e && e.parentElement !== sec) e = e.parentElement; return e; };
        const tops = bl.filter(e => sec.contains(e)).map(topo).filter(Boolean);
        const ini = tops[0], fim = tops[tops.length - 1];
        const d = document.createElement('div'); d.className = 'duas-colunas';
        ini.before(d);
        for (let e = ini; e; ) { const prox = e.nextSibling; if (!(e.nodeType === 1 && e.matches('.rodape, svg.tinta, .tinta-html'))) d.append(e); if (e === fim) break; e = prox; }
      });
      montarSumario();
    };
    // recuo: em listas, aninha (ou desaninha) o item; nos demais blocos, recuo-1..4
    function recuar(d) {
      const r = faixaAtual(); const bl = blocosDa(r, BLOCOS); if (!bl.length) return avisar('Clique num parágrafo');
      if (bl.every(e => e.matches('li'))) { document.execCommand(d > 0 ? 'indent' : 'outdent'); iconesCamada(); sujo(true); desenharMarcas(); return; }
      depoisDe(() => bl.forEach(e => {
        if (e.matches('li')) return;
        const n0 = +((e.className.match(/\brecuo-(\d)\b/) || [])[1] || 0);
        // parágrafo: antes do recuo do bloco, o recuo da 1ª linha (diminuir no nível 0 tira; aumentar devolve)
        if (e.matches('p:not(.subtitulo)')) {
          if (d < 0 && !n0 && !e.classList.contains('sem-recuo')) { e.classList.add('sem-recuo'); return; }
          if (d > 0 && e.classList.contains('sem-recuo')) { e.classList.remove('sem-recuo'); if (!e.classList.length) e.removeAttribute('class'); return; }
        }
        const n = Math.max(0, Math.min(4, n0 + d));
        e.classList.remove('recuo-1', 'recuo-2', 'recuo-3', 'recuo-4'); if (n) e.classList.add('recuo-' + n);
        if (!e.classList.length) e.removeAttribute('class');
      }));
    }
    $('b-mais-recuo').onclick = () => recuar(1);
    $('b-menos-recuo').onclick = () => recuar(-1);
    // listas
    function tirarDaLista(li) {
      const L = li.parentElement, depois = [...L.children].slice([...L.children].indexOf(li) + 1);
      if (depois.length) { const L2 = L.cloneNode(false); L2.append(...depois); L.after(L2); }
      const p = trocarTag(li, 'p'); p.classList.add('sem-recuo'); L.after(p);
      if (!L.children.length) L.remove();
    }
    // Lista numerada separada da anterior (do mesmo tipo) só por equações destacadas continua a numeração.
    // marcador (1., •, i)) na cor do começo do texto do item: data-cor-marca = classe da cor
    function corDosMarcadores() {
      const SEL = CORES.map(c => 'span.' + c).join(', ');
      document.querySelectorAll('.apostila section.pagina li').forEach(li => {
        const w = document.createTreeWalker(li, NodeFilter.SHOW_TEXT); let t, cor = '';
        while ((t = w.nextNode())) {
          if (!t.data.replace(/[\s\u200B]/g, '') || t.parentElement.closest('.ancora-camada, .marca, mjx-container')) continue;
          if (t.parentElement.closest('ul, ol') !== li.parentElement) break;
          const sp = t.parentElement.closest(SEL); cor = sp && li.contains(sp) ? CORES.find(k => sp.classList.contains(k)) : ''; break;
        }
        if ((li.dataset.corMarca || '') !== cor) { if (cor) li.dataset.corMarca = cor; else delete li.dataset.corMarca; }
      });
    }
    function numerarListas() {
      corDosMarcadores();
      document.querySelectorAll('.apostila section.pagina ol').forEach(L => {
        let a = L.previousElementSibling;
        while (a && (a.matches('div.eq, span.marca, aside.nota') || a.matches('svg.tinta, .tinta-html'))) a = a.previousElementSibling;
        let ini = 1;
        if (a && a.matches('ol') && tipoDaLista(a) === tipoDaLista(L)) ini = (+a.getAttribute('start') || 1) + a.querySelectorAll(':scope > li').length;
        if (ini > 1) { L.setAttribute('start', ini); L.style.setProperty('--inicio', ini); }
        else { L.removeAttribute('start'); L.style.removeProperty('--inicio'); if (!L.getAttribute('style')) L.removeAttribute('style'); }
      });
    }
    // tipo: 'ul', 'ol', 'ol:i' (romanos) ou 'ol:a' (letras)
    function tipoDaLista(L) { const t = L.tagName.toLowerCase(); return t === 'ol' && L.getAttribute('type') ? 'ol:' + L.getAttribute('type') : t; }
    function novaLista(tipo) { const [tag, t] = tipo.split(':'); const L = document.createElement(tag); if (t) L.setAttribute('type', t); return L; }
    function lista(tipo) {
      const bl = blocosDa(faixaAtual(), BLOCOS);
      if (!bl.length) return avisar('Clique num parágrafo');
      const lis = bl.filter(e => e.matches('li'));
      // só itens de lista (equações e outros blocos no meio não contam): troca o tipo ou desfaz a lista
      if (lis.length && !bl.some(e => e.matches('p'))) {
        if (lis.every(li => tipoDaLista(li.parentElement) === tipo)) return depoisDe(() => lis.forEach(tirarDaLista));
        depoisDe(() => [...new Set(lis.map(li => li.parentElement))].forEach(L => {
          const N = novaLista(tipo); for (const at of L.attributes) if (at.name !== 'type') N.setAttribute(at.name, at.value);
          N.append(...L.childNodes); L.replaceWith(N);
        }));
        return selecionarItens(lis);
      }
      const ps = bl.filter(e => e.matches('p'));
      if (!ps.length) return avisar('Listas só com parágrafos de texto');
      const novos = [];
      depoisDe(() => {
        let L = null;
        for (const p of ps) {
          if (!L || p.previousElementSibling !== L) { L = novaLista(tipo); p.before(L); }
          const li = trocarTag(p, 'li'); li.classList.remove('sem-recuo', 'recuo-1', 'recuo-2', 'recuo-3', 'recuo-4'); if (!li.classList.length) li.removeAttribute('class');
          L.append(li); novos.push(li);
        }
      });
      selecionarItens(novos);
    }
    // depois de mexer na lista, a seleção cobre os itens (para trocar o tipo em seguida)
    function selecionarItens(lis) {
      lis = lis.filter(li => li.isConnected); if (!lis.length) return;
      const r = document.createRange(), u = lis[lis.length - 1];
      r.setStart(lis[0], 0); r.setEnd(u, u.childNodes.length);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); lerCursor(); mostrarFormatos();
    }
    $('b-lista').onclick = () => lista('ul');
    $('b-lista-num').onclick = () => lista('ol');
    $('b-lista-rom').onclick = () => lista('ol:i');
    $('b-lista-alfa').onclick = () => lista('ol:a');
    // botões mostram o que vale no ponto do cursor
    function mostrarFormatos() {
      if (!document.body.classList.contains('editando')) return;
      // âncora selecionada não é texto: os botões de formato ficam apagados
      const r = ED.range && ED.range.startContainer.isConnected && !ancoraNaSelecao(ED.range) ? ED.range : null;
      const b = r ? noDe(r.startContainer).closest(BLOCOS) : null, tcel = r ? noDe(r.startContainer).closest('td, th') : null;
      let q = (k) => { try { return document.queryCommandState(k); } catch (e) { return false; } };
      $('b-negrito').classList.toggle('ativo-fmt', !!r && q('bold'));
      $('b-italico').classList.toggle('ativo-fmt', !!r && q('italic'));
      $('b-cod-linha').classList.toggle('ativo-fmt', !!r && !!(noDe(r.startContainer) || { closest: () => null }).closest('section.pagina code'));
      document.querySelectorAll('#barra [data-alinha]').forEach(x => x.classList.toggle('ativo-fmt', tcel ? tcel.classList.contains(x.dataset.alinha) : !!b && (b.classList.contains(x.dataset.alinha) || (x.dataset.alinha === 'alinha-esq' && b.matches('div.eq.passo')))));
      $('b-colunas').classList.toggle('ativo-fmt', !!(b || tcel) && !!(b || tcel).closest('.duas-colunas'));
      const tab = tcel && tcel.closest('table'), pos = tab ? (tab.classList.contains('tab-esq') ? 'esq' : tab.classList.contains('tab-dir') ? 'dir' : 'centro') : '';
      document.querySelectorAll('#barra-tabela .pt-pos').forEach(x => x.classList.toggle('ativo', x.dataset.pos === pos));
      const li = b && b.matches('li') ? tipoDaLista(b.parentElement) : '';
      [['b-lista', 'ul'], ['b-lista-num', 'ol'], ['b-lista-rom', 'ol:i'], ['b-lista-alfa', 'ol:a']].forEach(([id, t]) => $(id).classList.toggle('ativo-fmt', li === t));
      const tag = b ? (b.matches('.subtitulo') ? 'subtitulo' : b.matches('div.eq') ? 'eq' : b.tagName.toLowerCase()) : 'p';
      const chave = b && b.matches('li') ? 'li' : b && b.matches('div.eq') ? 'eq' : document.querySelector('#c-estilo [data-estilo="' + tag + '"]') ? tag : 'p';
      const item = document.querySelector('#c-estilo [data-estilo="' + chave + '"] .ci');
      $('b-estilo').innerHTML = item ? item.innerHTML : ICONES_ESTILO[chave]; $('b-estilo').style.cssText = item ? item.style.cssText : '';
      $('b-estilo').title = 'Estilo do parágrafo: ' + (chave === 'li' ? 'Lista' : chave === 'eq' ? 'Equação' : ESTILOS[tag] || 'Parágrafo');
      document.querySelectorAll('#c-estilo [data-estilo]').forEach(x => x.classList.toggle('ativo', x.dataset.estilo === tag));
      document.querySelectorAll('#barra .combo.grupo').forEach(c => c._mostrar && c._mostrar());
    }
    document.addEventListener('selectionchange', () => { clearTimeout(mostrarFormatos.t); mostrarFormatos.t = setTimeout(mostrarFormatos, 60); });

    // ---------- localizar e substituir (no texto e, se marcado, no LaTeX das fórmulas) ----------
    const BUSCA = { achados: [], i: -1 };
    const FORA_BUSCA = '.ancora-camada, .marca, .tinta-html, svg.tinta, mjx-container, .rodape';
    function textoBuscavel(n) { return !n.parentElement.closest(FORA_BUSCA); }
    function procurar() {
      const q = $('pb-busca').value, caixa = $('pb-caixa').checked, latex = $('pb-latex').checked;
      const ant = BUSCA.achados[BUSCA.i];
      BUSCA.achados = [];
      if (q) {
        const norm = t => caixa ? t : t.toLocaleLowerCase('pt-BR'), qq = norm(q);
        document.querySelectorAll('section.pagina').forEach(sec => {
          let corrida = [];   // pedaços de texto seguidos (entre fórmulas)
          const fechar = () => {
            if (!corrida.length) return;
            let txt = '', mapa = [];
            for (const t of corrida) for (let k = 0; k < t.data.length; k++) if (t.data[k] !== ZW) { txt += t.data[k]; mapa.push([t, k]); }
            const T = norm(txt);
            for (let i = T.indexOf(qq); i >= 0 && qq; i = T.indexOf(qq, i + qq.length)) {
              const [n0, k0] = mapa[i], [n1, k1] = mapa[i + qq.length - 1];
              const r = document.createRange(); r.setStart(n0, k0); r.setEnd(n1, k1 + 1);
              BUSCA.achados.push({ r });
            }
            corrida = [];
          };
          const fila = [];   // fórmulas achadas pelo caminho (o filtro é chamado na ordem do documento)
          const w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => {
            if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
            if (n.matches('mjx-container')) { fila.push(n); return NodeFilter.FILTER_REJECT; }
            if (n.matches('.ancora-camada, .marca, .tinta-html, svg.tinta, .rodape')) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_SKIP; } });
          const formulas = () => {
            while (fila.length) {
              const c = fila.shift(); fechar();
              if (latex && c.dataset.tex != null) { const T = norm(c.dataset.tex); for (let i = T.indexOf(qq); i >= 0; i = T.indexOf(qq, i + qq.length)) BUSCA.achados.push({ eq: c, i, n: q.length }); }
            }
          };
          let blocoAtual = null;
          for (let n; (n = w.nextNode());) {
            formulas();
            const b = n.parentElement.closest(BLOCOS);
            if (b !== blocoAtual) { fechar(); blocoAtual = b; }
            corrida.push(n);
          }
          formulas();
          fechar();
        });
      }
      // continua perto do achado anterior
      BUSCA.i = BUSCA.achados.length ? 0 : -1;
      if (ant && BUSCA.achados.length) {
        const pos = ant.r ? ant.r : (() => { const r = document.createRange(); if (ant.eq.isConnected) r.selectNode(ant.eq); return r; })();
        const k = BUSCA.achados.findIndex(a => { const r = a.r || (() => { const x = document.createRange(); x.selectNode(a.eq); return x; })(); try { return r.compareBoundaryPoints(Range.START_TO_START, pos) >= 0; } catch (e) { return false; } });
        if (k >= 0) BUSCA.i = k;
      }
      pintarBusca();
    }
    function pintarBusca(rolar) {
      document.querySelectorAll('.busca-eq, .busca-eq-atual').forEach(e => { e.classList.remove('busca-eq', 'busca-eq-atual'); const v = e.querySelector(':scope > svg'); if (v && !e.classList.contains('na-camada')) { v.style.removeProperty('background-position'); v.style.removeProperty('background-size'); } });
      const tem = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
      if (tem) { CSS.highlights.delete('busca'); CSS.highlights.delete('busca-atual'); }
      const A = BUSCA.achados, atual = A[BUSCA.i];
      $('pb-conta').textContent = $('pb-busca').value ? (A.length ? (BUSCA.i + 1) + ' de ' + A.length : 'nenhum') : '';
      if ($('painel-busca').hidden || !A.length) return;
      if (tem) {
        const rs = A.filter(a => a.r && a !== atual).map(a => a.r);
        if (rs.length) CSS.highlights.set('busca', new Highlight(...rs));
        if (atual && atual.r) CSS.highlights.set('busca-atual', new Highlight(atual.r));
      }
      A.forEach(a => { if (a.eq) { a.eq.classList.add(a === atual ? 'busca-eq-atual' : 'busca-eq'); faixaVisivel(a.eq); } });
      if (rolar && atual) {
        const q = atual.r ? atual.r.getBoundingClientRect() : atual.eq.getBoundingClientRect();
        if (q.top < 90 || q.bottom > innerHeight - 200) scrollBy({ top: q.top - innerHeight / 3, behavior: 'smooth' });
      }
    }
    function irBusca(d) { const n = BUSCA.achados.length; if (!n) return; BUSCA.i = (BUSCA.i + d + n) % n; pintarBusca(true); }
    async function trocarNaFormula(c, trocas) {   // trocas: [{i, n}] em ordem crescente
      let t = c.dataset.tex; const rep = $('pb-troca').value;
      for (const x of [...trocas].reverse()) t = t.slice(0, x.i) + rep + t.slice(x.i + x.n);
      let novo;
      try { novo = await renderTex(t, c.dataset.display === '1'); } catch (e) { avisar('O LaTeX ficou com erro'); return false; }
      c.replaceWith(novo); return true;
    }
    async function substituirAtual() {
      const a = BUSCA.achados[BUSCA.i]; if (!a) return;
      if (a.r) { a.r.deleteContents(); const rep = $('pb-troca').value; if (rep) a.r.insertNode(document.createTextNode(rep)); a.r.startContainer.parentElement && a.r.startContainer.parentElement.normalize(); }
      else await trocarNaFormula(a.eq, [a]);
      sujo(true); garantirPontos(); desenharMarcas(); procurar(); pintarBusca(true);
    }
    async function substituirTudo() {
      const A = BUSCA.achados; if (!A.length) return;
      const n = A.length, rep = $('pb-troca').value, eqs = new Map();
      for (const a of [...A].reverse()) {
        if (a.r) { a.r.deleteContents(); if (rep) a.r.insertNode(document.createTextNode(rep)); }
        else { if (!eqs.has(a.eq)) eqs.set(a.eq, []); eqs.get(a.eq).unshift(a); }
      }
      for (const [c, l] of eqs) await trocarNaFormula(c, l);
      document.querySelectorAll('section.pagina').forEach(s => s.normalize());
      sujo(true); garantirPontos(); desenharMarcas(); montarSumario(); procurar();
      avisar(n + (n === 1 ? ' substituição' : ' substituições'));
    }
    function abrirBusca() {
      const P = $('painel-busca'); P.hidden = false;
      P.style.top = $('barra').offsetHeight + 8 + 'px';
      const s = getSelection(); if (s.rangeCount && !s.isCollapsed && s.toString().length < 80 && !s.toString().includes('\n')) $('pb-busca').value = s.toString().replace(/\u200B/g, '');
      $('pb-busca').focus(); $('pb-busca').select(); procurar(); pintarBusca(true);
    }
    function fecharBusca() { $('painel-busca').hidden = true; BUSCA.achados = []; BUSCA.i = -1; pintarBusca(); }
    $('b-busca').onclick = () => $('painel-busca').hidden ? abrirBusca() : fecharBusca();
    $('pb-fechar').onclick = fecharBusca;
    $('pb-prox').onclick = () => irBusca(1);
    $('pb-ant').onclick = () => irBusca(-1);
    $('pb-um').onclick = substituirAtual;
    $('pb-todos').onclick = substituirTudo;
    $('pb-busca').addEventListener('input', () => { BUSCA.achados = []; procurar(); pintarBusca(true); });
    ['pb-caixa', 'pb-latex'].forEach(id => $(id).addEventListener('change', () => { procurar(); pintarBusca(true); }));
    ['pb-busca', 'pb-troca'].forEach(id => $(id).addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (id === 'pb-troca' && (e.ctrlKey || e.metaKey)) substituirTudo(); else if (id === 'pb-troca') substituirAtual(); else irBusca(e.shiftKey ? -1 : 1); }
      else if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); }
    }));
    // as marcas da busca acompanham a edição do texto
    document.addEventListener('input', e => { if (!$('painel-busca').hidden && e.target.closest && e.target.closest('section.pagina')) { clearTimeout(procurar.t); procurar.t = setTimeout(procurar, 300); } });
    document.querySelectorAll('#painel-link button, #painel-busca button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));

    // ícones dos estilos e dos numerados na última cor usada em cada um (sem cor usada: a cor padrão do estilo)
    function chaveEstiloCursor() {
      const s = getSelection(); if (!s.rangeCount) return '';
      const n = noDe(s.getRangeAt(0).startContainer), b = n && n.closest && n.closest('section.pagina') && n.closest(BLOCOS); if (!b) return '';
      if (b.matches('li')) return '';
      const tag = b.matches('.subtitulo') ? 'subtitulo' : b.matches('div.eq') ? 'eq' : b.tagName.toLowerCase();
      return document.querySelector('#c-estilo [data-estilo="' + tag + '"]') ? tag : '';
    }
    function corDeProva(montar) {   // cor calculada de um elemento de prova, fora da página (segue o tema)
      const ap = document.querySelector('.apostila'); if (!ap) return '';
      const w = document.createElement('div'); w.setAttribute('data-strata-temp', ''); w.setAttribute('aria-hidden', 'true');
      w.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
      ap.append(w); const el = montar(w); const c = getComputedStyle(el).color; w.remove(); return c;
    }
    const corLembrada = k => { const c = lembrar(k); return CORES.includes(c) ? c : ''; };
    function pintarIconesCor() {
      document.querySelectorAll('#c-estilo [data-estilo]').forEach(b => {
        const k = b.dataset.estilo, cor = corLembrada('strata-cor-estilo-' + k);
        const c = corDeProva(w => {
          const tag = k === 'subtitulo' ? 'p' : k === 'eq' ? 'div' : k, el = document.createElement(tag);
          if (k === 'subtitulo') el.className = 'subtitulo'; if (k === 'eq') el.className = 'eq';
          el.textContent = 'x'; w.append(el); if (!cor) return el;
          const sp = document.createElement('span'); sp.className = cor; sp.textContent = 'x'; el.append(sp); return sp;
        });
        b.querySelector('.ci').style.color = c;
      });
      document.querySelectorAll('#c-num [data-numerado]').forEach(b => {
        const t = b.dataset.numerado, cor = corLembrada('strata-cor-' + t), ci = b.querySelector('.ci');
        if (TITULOS_NUM[t]) ci.style.color = corDeProva(w => { const h = document.createElement(TITULOS_NUM[t]); h.className = t + (cor ? ' ' + cor : ''); h.textContent = 'x'; w.append(h); return h; });
        else ci.style.setProperty('--ci-cor', corDeProva(w => {
          const d = document.createElement('div'); d.className = 'ambiente'; d.dataset.tipo = t; if (cor) d.dataset.cor = cor;
          const p = document.createElement('p'), ti = document.createElement('span'); ti.className = 'rotulo amb-titulo'; ti.textContent = 'x'; p.append(ti); d.append(p); w.append(d); return ti;
        }));
      });
      document.querySelectorAll('#ee-cores .ee-cor').forEach(b => b.style.setProperty('--c', corDeProva(w => { const x = document.createElement('span'); x.className = b.dataset.cor; x.textContent = 'x'; w.append(x); return x; })));
      const cn = $('c-num'); if (cn && cn._mostrar) cn._mostrar();
      if (typeof mostrarFormatos === 'function') try { mostrarFormatos(); } catch (e) {}
    }
    // botões agrupados (formatação, alinhamento, listas, equações): o botão principal repete a última opção usada
    document.querySelectorAll('#barra .combo.grupo').forEach(c => {
      const prin = c.querySelector(':scope > .b-icone'), menu = c.querySelector('.combo-menu'), ops = [...menu.querySelectorAll('button')];
      const chave = 'apostila-' + c.id;
      const mostrar = b => { prin.innerHTML = b.querySelector('.ci').innerHTML; prin.style.cssText = b.querySelector('.ci').style.cssText; prin.title = prin.dataset.titulo || b.title || b.textContent;   // data-titulo: o botão tem título fixo
       prin.dataset.op = b.id; prin.classList.toggle('ativo-fmt', b.classList.contains('ativo-fmt')); };
      mostrar(ops.find(b => b.id === lembrar(chave)) || ops[0]);
      prin.onclick = () => $(prin.dataset.op).click();
      c.querySelector('.combo-seta').onclick = () => { const ab = menu.hidden; document.querySelectorAll('.combo-menu').forEach(m => m.hidden = true); menu.hidden = !ab; };
      ops.forEach(b => b.addEventListener('click', () => { menu.hidden = true; lembrar(chave, b.id); mostrar(b); }));
      c._mostrar = () => mostrar($(prin.dataset.op));
    });
    // atalhos: Ctrl+\ liga/desliga a edição; na edição, Alt+X fórmula em linha, Alt+C camada, Ctrl+Q olho
    document.addEventListener('keydown', ev => {
      if (ev.target.closest && ev.target.closest('input, textarea')) return;
      // AltGr (Alt da direita, no Windows) chega como Ctrl+Alt: vale como Alt
      const altgr = !!(ev.getModifierState && ev.getModifierState('AltGraph')), alt = ev.altKey || altgr;
      const mod = (ev.ctrlKey || ev.metaKey) && !altgr, ed = document.body.classList.contains('editando');
      const tecla = l => ev.code === 'Key' + l || ev.key.toLowerCase() === l.toLowerCase();
      let f = null;
      if (mod && !ev.altKey && !LEITOR && (ev.key === '\\' || ev.code === 'Backslash' || ev.code === 'IntlBackslash')) f = () => $('m-edicao').click();
      else if (ed && mod && !alt && !ev.shiftKey && tecla('Q')) f = () => $('b-olho').click();
      else if (ed && alt && !mod && !ev.shiftKey && (tecla('X') || ev.key === '≈')) f = () => $('b-inline').click();
      else if (ed && alt && !mod && !ev.shiftKey && (tecla('C') || ev.key === 'ç' || ev.key === 'Ç' || ev.key === '₢')) f = () => $('b-camada').click();
      else if (ed && mod && !alt && !ev.shiftKey && tecla('K')) f = () => abrirLink();
      else if (ed && mod && !alt && !ev.shiftKey && tecla('H')) f = () => abrirBusca();
      if (!f) return;
      ev.preventDefault(); ev.stopPropagation();
      if (document.body.classList.contains('escolhendo') && f !== null && !mod) return;
      lerCursor(); f();
    });

    // ---------- tema e menu ----------
    const tituloTema = () => $('b-tema').title = Strata.temaEscuro()
      ? 'Tema escuro (clique para o claro; só nesta tela, o arquivo não muda)'
      : 'Tema claro (clique para o escuro; só nesta tela, o arquivo não muda)';
    tituloTema();
    $('b-tema').onclick = () => {
      const escuro = document.documentElement.classList.toggle('strata-escuro');
      try { localStorage.setItem('strata-tema', escuro ? 'escuro' : 'claro'); } catch (e) {}
      tituloTema(); desenharMarcas();
    };

    // ---------- notas de rodapé ----------
    // No texto: <sup class="ref-nota" data-nota="nr-1">1</sup>; no pé da página:
    // <div class="notas-rodape"><p class="nota-rodape" id="nr-1" data-n="1">texto</p></div>.
    // A numeração segue a ordem das chamadas no documento; na apresentação, a nota aparece com a chamada.
    function novoIdNota() { let k = 1; while (document.getElementById('nr-' + k)) k++; return 'nr-' + k; }
    function sincronizarNotas() {
      const refs = [...document.querySelectorAll('.apostila sup.ref-nota')];
      const aula = document.body.classList.contains('aula'), edicao = document.body.classList.contains('editando');
      const usadas = new Set();
      refs.forEach((ref, i) => {
        const n = String(i + 1); if (ref.textContent !== n) ref.textContent = n;
        ref.setAttribute('contenteditable', 'false');
        const pag = ref.closest('section.pagina'); if (!pag) return;
        let nota = ref.dataset.nota && document.getElementById(ref.dataset.nota);
        if (!nota || usadas.has(nota)) { nota = document.createElement('p'); nota.className = 'nota-rodape'; nota.id = ref.dataset.nota = (ref.dataset.nota && !document.getElementById(ref.dataset.nota)) ? ref.dataset.nota : novoIdNota(); nota.innerHTML = '<br>'; }
        usadas.add(nota);
        if (nota.dataset.n !== n) nota.dataset.n = n;
        let caixa = pag.querySelector(':scope > .notas-rodape');
        if (!caixa) { caixa = document.createElement('div'); caixa.className = 'notas-rodape'; const rod = pag.querySelector(':scope > .rodape'); if (rod) rod.before(caixa); else pag.append(caixa); }
        if (nota.parentElement !== caixa || (nota.previousElementSibling && !usadas.has(nota.previousElementSibling))) caixa.append(nota);
        else { const ant = refs[i - 1]; if (ant && ant.closest('section.pagina') === pag && nota.previousElementSibling !== document.getElementById(ant.dataset.nota)) caixa.append(nota); }
        nota.classList.toggle('oculta', aula && !!ref.closest('.fragment:not(.visivel)'));
      });
      document.querySelectorAll('.apostila .notas-rodape').forEach(c => {
        if (edicao) [...c.querySelectorAll('.nota-rodape')].forEach(x => { if (!usadas.has(x)) x.remove(); });   // chamada apagada: a nota sai junto
        if (!c.querySelector('.nota-rodape')) { c.remove(); return; }
      });
      document.querySelectorAll('.apostila section.pagina').forEach(pag => {
        const c = pag.querySelector(':scope > .notas-rodape');
        pag.style.paddingBottom = c ? (parseFloat(getComputedStyle(pag, null).getPropertyValue('--pe') || 72) + c.offsetHeight + 12) + 'px' : '';
        if (!pag.getAttribute('style')) pag.removeAttribute('style');
      });
    }
    $('b-nota-rodape').onclick = () => {
      const r = faixaAtual(); if (!r) return avisar('Clique no texto, no ponto da chamada da nota');
      if (noDe(r.startContainer).closest('.notas-rodape')) return avisar('Clique no texto, fora das notas');
      const ref = document.createElement('sup'); ref.className = 'ref-nota'; ref.dataset.nota = novoIdNota(); ref.setAttribute('contenteditable', 'false');
      const q = r.cloneRange(); q.collapse(false); q.insertNode(ref);
      sincronizarNotas();
      const nota = document.getElementById(ref.dataset.nota);
      if (nota) { const sec = nota.closest('section.pagina'); sec.focus({ preventScroll: true }); cursorEm(nota); nota.scrollIntoView({ block: 'nearest' }); }
      lerCursor(); sujo(true); desenharMarcas();
    };
    // dentro da nota, Enter não cria outra nota (Shift+Enter quebra a linha)
    document.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' || ev.shiftKey || !document.body.classList.contains('editando')) return;
      const s = getSelection(); if (!s.rangeCount) return;
      if (noDe(s.getRangeAt(0).startContainer).closest('.nota-rodape')) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);
    // clicar na chamada (fora da edição) leva à nota
    document.addEventListener('click', ev => {
      const ref = ev.target.closest && ev.target.closest('.apostila sup.ref-nota');
      if (!ref || document.body.classList.contains('editando')) return;
      const n = document.getElementById(ref.dataset.nota); if (n) { n.scrollIntoView({ block: 'center', behavior: 'smooth' }); n.classList.add('piscando'); setTimeout(() => n.classList.remove('piscando'), 1200); }
    });

    // ---------- numeração automática (como no LaTeX) ----------
    // Capítulos, seções, subseções, ambientes, equações numeradas, figuras e tabelas com legenda recebem
    // número na ordem do documento, de novo a cada desenho da página (mudou de lugar, muda o número).
    // Cada um tem um label (o id), sorteado e editável; um link interno para ele (a.ref) mostra o número
    // atual: (3), Figura 2, Teorema 1. Label que não existe mais vira ??, como no LaTeX.
    //   <h2 class="secao" id="sec:k3x9p">        <span class="eq-num" id="eq:..."> (fórmula destacada)
    //   <div class="ambiente" data-tipo="teorema" id="teo:..." data-nome="Pitágoras">
    //   <span class="figura" id="fig:..." style="width: 48%"><img><span class="legenda">texto</span></span>
    //   <table class="tabela" id="tab:..."><caption>texto</caption> ...
    const NUM = {
      capitulo: { nome: 'Capítulo', pref: 'cap' }, secao: { nome: 'Seção', pref: 'sec' }, subsecao: { nome: 'Subseção', pref: 'subsec' },
      definicao: { nome: 'Definição', pref: 'def' }, teorema: { nome: 'Teorema', pref: 'teo' }, exemplo: { nome: 'Exemplo', pref: 'ex' }, observacao: { nome: 'Observação', pref: 'obs' },
      equacao: { nome: 'Equação', pref: 'eq' }, figura: { nome: 'Figura', pref: 'fig' }, tabela: { nome: 'Tabela', pref: 'tab' }
    };
    const TITULOS_NUM = { capitulo: 'h1', secao: 'h2', subsecao: 'h3' };
    const AMBIENTES = ['definicao', 'teorema', 'exemplo', 'observacao'];
    const SEL_NUM = '.apostila h1.capitulo, .apostila h2.secao, .apostila h3.subsecao, .apostila .ambiente, .apostila span.eq-num, .apostila span.figura, .apostila table.tabela';
    function tipoNum(e) {
      if (!e || e.nodeType !== 1) return null;
      if (e.matches('span.eq-num')) return 'equacao';
      if (e.matches('span.figura')) return 'figura';
      if (e.matches('table')) return e.querySelector(':scope > caption') ? 'tabela' : null;
      if (e.matches('.ambiente')) return AMBIENTES.includes(e.dataset.tipo) ? e.dataset.tipo : null;
      for (const k in TITULOS_NUM) if (e.matches(TITULOS_NUM[k] + '.' + k)) return k;
      return null;
    }
    function labelAleatorio(pref) {
      const a = 'abcdefghijkmnpqrstuvwxyz23456789'; let id;
      do { id = pref + ':'; for (let i = 0; i < 5; i++) id += a[Math.floor(Math.random() * a.length)]; } while (document.getElementById(id));
      return id;
    }
    const limparLabel = t => (t || '').trim().replace(/\s+/g, '-').replace(/[^\w:.-]/g, '');
    function erroLabel(lab, dono) {
      if (!lab) return 'Dê um label (letras, números e : . - _)';
      const ja = document.getElementById(lab); if (ja && ja !== dono) return 'O label ' + lab + ' já está em uso';
      return '';
    }
    // troca o label e leva junto os links que apontavam para o antigo
    function trocarLabel(el, novo) {
      const velho = el.id; if (velho === novo) return;
      if (velho) document.querySelectorAll('.apostila a[href="#' + CSS.escape(velho) + '"]').forEach(a => a.setAttribute('href', '#' + novo));
      el.id = novo;
    }
    const textoLimpo = el => { const c = el.cloneNode(true); c.querySelectorAll('.ancora-camada, .amb-titulo').forEach(x => x.remove()); c.querySelectorAll('mjx-container').forEach(m => m.replaceWith(m.dataset.tex || '')); return c.textContent.replace(/[\s​]+/g, ' ').trim(); };
    function textoRef(el) {
      const t = tipoNum(el), n = el && el.dataset.num; if (!t || !n) return '??';
      return t === 'equacao' ? '(' + n + ')' : NUM[t].nome + ' ' + n;
    }
    // legenda vazia na edição: um ponto (U+200B) para o cursor entrar (sai ao salvar)
    function legendaEditavel(l) { if (document.body.classList.contains('editando') && !l.textContent && !l.querySelector('mjx-container')) l.textContent = '\u200B'; }
    function naoEditavel(e) { if (e.getAttribute('contenteditable') !== 'false') e.setAttribute('contenteditable', 'false'); }
    // título do ambiente: no começo do primeiro bloco de texto, gerado aqui (Teorema 1 (Nome):)
    function tituloAmbiente(a) {
      let t = a.querySelector('.amb-titulo');
      if (!t) {
        const alvo = a.querySelector('p, h2, h3, h4, li') || a.firstElementChild; if (!alvo) return null;
        t = document.createElement('span'); t.className = 'rotulo amb-titulo';
        let pos = alvo.firstChild; while (pos && pos.nodeType === 1 && pos.matches('.ancora-camada')) pos = pos.nextSibling;
        alvo.insertBefore(t, pos); t.after('\u00a0');
      }
      return t;
    }
    // o cursor não fica antes do título do ambiente (nem se digita ali): vai para logo depois dele
    document.addEventListener('selectionchange', () => {
      if (!document.body.classList.contains('editando')) return;
      const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      const r = s.getRangeAt(0), n = noDe(r.startContainer), a = n && n.closest && n.closest('.apostila .ambiente'); if (!a) return;
      const t = a.querySelector('.amb-titulo'), b = t && t.parentElement; if (!b || !b.contains(r.startContainer)) return;
      const q = document.createRange(); q.setStartBefore(t); if (q.comparePoint(r.startContainer, r.startOffset) > 0 || t.contains(r.startContainer)) return;
      const d = document.createRange(), x = t.nextSibling;
      if (x && x.nodeType === 3 && /^[ \u00a0]/.test(x.data)) d.setStart(x, 1); else d.setStartAfter(t);
      d.collapse(true); s.removeAllRanges(); s.addRange(d);
    });
    function numerar() {
      const els = [...document.querySelectorAll(SEL_NUM)], temCap = els.some(e => e.matches('h1.capitulo'));
      const cont = {}, vistos = new Set(); let cap = 0, sec = 0, sub = 0;
      for (const e of els) {
        const t = tipoNum(e); if (!t) { if (e.dataset.num) delete e.dataset.num; continue; }
        if (!e.id || vistos.has(e.id)) e.id = labelAleatorio(NUM[t].pref);   // sem label, ou cópia (colar repete o id)
        vistos.add(e.id);
        const pre = temCap ? cap + '.' : '';
        let n;
        if (t === 'capitulo') { cap++; sec = sub = 0; for (const k in cont) cont[k] = 0; n = String(cap); }
        else if (t === 'secao') { sec++; sub = 0; n = pre + sec; }
        else if (t === 'subsecao') { sub++; n = pre + sec + '.' + sub; }
        else { cont[t] = (cont[t] || 0) + 1; n = pre + cont[t]; }
        if (e.dataset.num !== n) e.dataset.num = n;
        if (t === 'equacao') naoEditavel(e);   // fórmula + número: um objeto só (o cursor para antes ou depois dele)
        if (t === 'figura') {
          naoEditavel(e); const l = e.querySelector(':scope > .legenda');
          if (l) { if (l.dataset.num !== n) l.dataset.num = n; legendaEditavel(l); if (l.getAttribute('contenteditable') !== 'true') l.setAttribute('contenteditable', 'true'); }
        } else if (t === 'tabela') {
          const c = e.querySelector(':scope > caption'); if (c) { if (c.dataset.num !== n) c.dataset.num = n; if (c.getAttribute('contenteditable') === 'false') c.removeAttribute('contenteditable'); legendaEditavel(c); }
        } else if (AMBIENTES.includes(t)) {
          const ti = tituloAmbiente(e);
          if (ti) { naoEditavel(ti); const txt = NUM[t].nome + ' ' + n + (e.dataset.nome ? ' (' + e.dataset.nome + ')' : '') + ':'; if (ti.textContent !== txt) ti.textContent = txt; }
        }
      }
      document.querySelectorAll('.apostila a.ref').forEach(a => {
        const alvo = document.getElementById((a.getAttribute('href') || '').slice(1)), t = textoRef(alvo);
        if (a.textContent !== t) a.textContent = t;
        naoEditavel(a);
      });
      document.querySelectorAll('.apostila .video, .apostila div.codigo').forEach(naoEditavel);
    }

    // ---------- diálogo de legenda / título / nome + label ----------
    const ROT = { o: null, r: null };
    function abrirRotulo(o) {
      const s = getSelection(); ROT.r = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; ROT.o = o;
      $('pr-titulo').textContent = o.titulo; $('pr-texto-rot').textContent = o.rotTexto;
      $('pr-texto').value = o.texto || ''; $('pr-texto').placeholder = o.dica || ''; $('pr-label').value = o.label;
      $('pr-remover').style.display = o.remover ? '' : 'none'; $('pr-erro').textContent = '';
      ROT.cor = o.cor || ''; mostrarCorRotulo();
      const P = $('painel-rotulo'); P.hidden = false;
      const b = o.perto.getBoundingClientRect();
      let top = b.bottom + 8; if (top + P.offsetHeight > innerHeight - 8) top = Math.max(8, b.top - P.offsetHeight - 8);
      P.style.left = Math.max(8, Math.min(b.left, innerWidth - P.offsetWidth - 8)) + 'px'; P.style.top = top + 'px';
      $('b-rotulo').hidden = true;
      $('pr-texto').focus(); $('pr-texto').select();
    }
    // cor do item: '' = a do estilo; senão uma das cores do texto (classe), como na barra
    function mostrarCorRotulo() { document.querySelectorAll('#pr-cores .pr-cor').forEach(b => b.classList.toggle('ativo', b.dataset.cor === ROT.cor)); }
    document.querySelectorAll('#pr-cores .pr-cor').forEach(b => b.onclick = () => { ROT.cor = b.dataset.cor; mostrarCorRotulo(); });
    const corDe = el => (el && CORES.find(k => el.classList.contains(k))) || '';
    function pintar(el, cor) { CORES.forEach(k => el.classList.remove(k)); if (cor) el.classList.add(cor); if (!el.classList.length) el.removeAttribute('class'); }
    const corPadrao = tipo => { const c = lembrar('strata-cor-' + tipo); return CORES.includes(c) ? c : ''; };
    function fecharRotulo(voltar) {
      $('painel-rotulo').hidden = true; ROT.o = null;
      const r = ROT.r; if (!voltar || !r || !r.startContainer.isConnected) return;
      const sec = noDe(r.startContainer).closest('section.pagina'); if (!sec) return;
      sec.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    function depoisRotulo() { numerar(); contarCamadas(); iconesCamada(); sujo(true); desenharMarcas(); montarSumario(); posImagem(); posBotaoRotulo(); }
    function salvarRotulo() {
      const o = ROT.o; if (!o) return;
      const texto = $('pr-texto').value.trim(), lab = limparLabel($('pr-label').value);
      if (o.obrig && !texto) { $('pr-erro').textContent = o.rotTexto + ': não pode ficar vazio'; return $('pr-texto').focus(); }
      const erro = erroLabel(lab, o.dono); if (erro) { $('pr-erro').textContent = erro; return $('pr-label').focus(); }
      const cor = ROT.cor; if (o.tipo) { lembrar('strata-cor-' + o.tipo, cor); pintarIconesCor(); }
      fecharRotulo(true); depoisDe(() => o.salvar(texto, lab, cor)); depoisRotulo();
    }
    $('pr-salvar').onclick = salvarRotulo;
    $('pr-cancelar').onclick = () => fecharRotulo(true);
    $('pr-remover').onclick = () => { const o = ROT.o; fecharRotulo(true); if (o && o.apagar) { depoisDe(o.apagar); depoisRotulo(); } };
    ['pr-texto', 'pr-label'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); salvarRotulo(); } else if (e.key === 'Escape') { e.preventDefault(); fecharRotulo(true); } }));
    document.querySelectorAll('#painel-rotulo button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    document.addEventListener('mousedown', e => { const P = $('painel-rotulo'); if (!P.hidden && !P.contains(e.target)) fecharRotulo(false); }, true);

    // ---------- legenda de figura e de tabela ----------
    // A figura é um <span> (pode ficar dentro do parágrafo, ao lado de outra); a largura passa da imagem para ele.
    function figuraDe(im) { return im && im.parentElement && im.parentElement.matches('span.figura') ? im.parentElement : null; }
    // A legenda é editada em linha, como o resto do texto (a cor também, pela barra); o label fica interno.
    function novaLegenda(alvo) {
      if (alvo.matches('table')) {
        alvo.classList.add('tabela');
        let c = alvo.querySelector(':scope > caption'); if (!c) { c = document.createElement('caption'); c.textContent = '\u200B'; alvo.prepend(c); }
        if (!alvo.id) alvo.id = labelAleatorio('tab');
        return c;
      }
      let f = figuraDe(alvo);
      if (!f) {
        const W = larguraDoPai(alvo), w = alvo.style.width || (Math.min(100, Math.round(alvo.getBoundingClientRect().width / W * 1000) / 10) + '%');
        f = document.createElement('span'); f.className = 'figura'; alvo.replaceWith(f); f.append(alvo);
        alvo.style.removeProperty('width'); if (!alvo.getAttribute('style')) alvo.removeAttribute('style');
        f.style.width = w; f.id = labelAleatorio('fig');
      }
      let l = f.querySelector(':scope > .legenda');
      if (!l) { l = document.createElement('span'); l.className = 'legenda'; l.setAttribute('contenteditable', 'true'); l.textContent = '\u200B'; f.append(l); }
      return l;
    }
    function cursorNaLegenda(l) {
      const sec = l.closest('section.pagina'); if (sec) sec.focus({ preventScroll: true });
      const r = document.createRange(); r.selectNodeContents(l); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    function adicionarLegenda(alvo) {
      let l; depoisDe(() => { l = novaLegenda(alvo); }); depoisRotulo();
      if (ISEL.img) { ISEL.img = null; posImagem(); }
      if (l) cursorNaLegenda(l); lerCursor(); posXLegenda();
    }
    function removerLegenda(l) {
      const caixa = l.parentElement; if (!caixa) return;
      let foco = null;
      depoisDe(() => {
        if (caixa.matches('span.figura')) {
          const im = caixa.querySelector(':scope > img'), w = caixa.style.width;
          if (im) { caixa.replaceWith(im); if (w) im.style.width = w; foco = im; } else l.remove();
        } else { l.remove(); caixa.removeAttribute('id'); delete caixa.dataset.num; foco = caixa.rows[0] && caixa.rows[0].cells[0]; }
      });
      depoisRotulo();
      if (foco && foco.isConnected) {
        const sec = foco.closest('section.pagina'); if (sec) sec.focus({ preventScroll: true });
        if (foco.matches('img')) { const r = document.createRange(); r.setStartAfter(foco); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
        else cursorEm(foco);
      }
      lerCursor(); posXLegenda();
    }
    $('img-legenda').addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
    $('img-legenda').onclick = () => { const im = ISEL.img; if (im && im.matches('img') && !figuraDe(im)) adicionarLegenda(im); };
    // × no canto da legenda: aparece com o cursor na legenda ou na tabela, com a figura selecionada, ou com o mouse em cima
    const XL = { sobre: null };
    const SEL_LEG = '.apostila span.figura > .legenda, .apostila table.tabela > caption';
    function alvoXLegenda() {
      if (!document.body.classList.contains('editando')) return null;
      if (XL.sobre && XL.sobre.isConnected) return XL.sobre;
      if (ISEL.img) { const f = figuraDe(ISEL.img); if (f) return f.querySelector(':scope > .legenda'); }
      const s = getSelection(); if (!s.rangeCount) return null;
      const n = noDe(s.getRangeAt(0).startContainer); if (!n || !n.closest || !n.closest('section.pagina')) return null;
      const l = n.closest(SEL_LEG); if (l) return l;
      const t = n.closest('.apostila table.tabela'); return t && t.querySelector(':scope > caption');
    }
    function posXLegenda() {
      const X = $('b-x-legenda'), l = alvoXLegenda(); X._el = l;
      if (!l) { X.hidden = true; return; }
      X.hidden = false;
      const b = l.getBoundingClientRect();
      X.style.left = Math.min(innerWidth - X.offsetWidth - 4, b.right + 2) + 'px'; X.style.top = b.top + (b.height - X.offsetHeight) / 2 + 'px';
    }
    document.addEventListener('mouseover', e => {
      if (!document.body.classList.contains('editando') || !e.target.closest) return;
      if (e.target.closest('#b-x-legenda')) return;
      const l = e.target.closest(SEL_LEG) || null;
      if (l !== XL.sobre) { XL.sobre = l; posXLegenda(); }
    });
    $('b-x-legenda').addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
    $('b-x-legenda').onclick = () => { const l = $('b-x-legenda')._el; XL.sobre = null; if (l && l.isConnected) removerLegenda(l); };
    document.addEventListener('selectionchange', () => { cancelAnimationFrame(posXLegenda.q); posXLegenda.q = requestAnimationFrame(posXLegenda); });
    addEventListener('scroll', () => { if (!$('b-x-legenda').hidden) posXLegenda(); }, true); addEventListener('resize', () => { if (!$('b-x-legenda').hidden) posXLegenda(); });
    // na legenda: Enter não cria parágrafo; Backspace no começo e Delete no fim não juntam com o que está fora
    document.addEventListener('keydown', ev => {
      if (!document.body.classList.contains('editando') || !['Enter', 'Backspace', 'Delete'].includes(ev.key)) return;
      const s = getSelection(); if (!s.rangeCount) return;
      const r = s.getRangeAt(0), n = noDe(r.startContainer), l = n && n.closest && n.closest(SEL_LEG); if (!l) return;
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
      if (!r.collapsed) return;
      const q = document.createRange(); q.selectNodeContents(l);
      if (ev.key === 'Backspace') q.setEnd(r.startContainer, r.startOffset); else q.setStart(r.startContainer, r.startOffset);
      if (!q.toString().replace(/\u200B/g, '') && !q.cloneContents().querySelector('mjx-container')) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);

    // ---------- título de capítulo/seção e nome de ambiente ----------
    function editarNumerado(el) {
      const t = tipoNum(el); if (!t) return;
      if (TITULOS_NUM[t]) return abrirRotulo({
        perto: el, titulo: NUM[t].nome, rotTexto: 'Título', texto: textoLimpo(el), label: el.id, dono: el, obrig: true, remover: true, tipo: t, cor: corDe(el),
        salvar: (texto, lab, cor) => { if (texto !== textoLimpo(el)) el.textContent = texto; pintar(el, cor); trocarLabel(el, lab); },
        apagar: () => { el.classList.remove(t); delete el.dataset.num; if (!el.classList.length) el.removeAttribute('class'); }
      });
      abrirRotulo({
        perto: el, titulo: NUM[t].nome, rotTexto: 'Nome', dica: 'opcional: ' + NUM[t].nome + ' n (nome)', texto: el.dataset.nome || '', label: el.id, dono: el, remover: true, tipo: t, cor: el.dataset.cor || '',
        salvar: (texto, lab, cor) => { if (texto) el.dataset.nome = texto; else delete el.dataset.nome; if (cor) el.dataset.cor = cor; else delete el.dataset.cor; trocarLabel(el, lab); },
        apagar: () => {
          const ti = el.querySelector('.amb-titulo');
          if (ti) { const nx = ti.nextSibling; if (nx && nx.nodeType === 3) nx.data = nx.data.replace(/^[\s ]+/, ''); ti.remove(); }
          const L = el.parentElement;
          el.replaceWith(...el.childNodes);
          if (L && L.matches(LINHA_OBJ)) desembrulharLinha(L);
        }
      });
    }
    // linha de objeto que perdeu o objeto (caixa removida): os blocos voltam para a página; a camada da linha
    // passa para o primeiro bloco, e as âncoras soltas (marcação, camada em linha) vão para o bloco vizinho
    function desembrulharLinha(L) {
      const bl = [...L.children].filter(e => e.matches(BLOCOS_L + ', ' + OBJ_LINHA + ', ul, ol, .duas-colunas, figure'));
      if (!bl.length) { const p = document.createElement('p'); p.innerHTML = '<br>'; bl.push(p); L.append(p); }
      const ini = bl[0], fim = bl[bl.length - 1];
      let antes = true;
      for (const n of [...L.childNodes]) {
        if (n.nodeType === 3) { if (!n.data.replace(/[\s\u200B]/g, '')) n.remove(); continue; }
        if (n.nodeType !== 1 || bl.includes(n)) { if (n === ini) antes = false; continue; }
        if (n.matches('.fragment:not(span) > .ancora-camada')) { n.remove(); continue; }
        if (n.matches('.marca, span.fragment')) { if (antes) ini.prepend(n); else fim.append(n); }
      }
      if (L.classList.contains('fragment')) {
        ini.classList.add('fragment');
        if (L.dataset.junto) ini.dataset.junto = L.dataset.junto;
      }
      L.replaceWith(...bl);
      iconesCamada();
    }
    // caixa do ambiente em volta dos blocos selecionados
    function envolverAmbiente(bl, tipo) {
      const sec = bl[0].closest('section.pagina'); if (!sec) return null;
      const pai = bl[0].closest('.duas-colunas') || sec;
      const topo = e => { while (e && e.parentElement !== pai) e = e.parentElement; return e; };
      const tops = bl.filter(e => pai.contains(e)).map(topo).filter(Boolean);
      const ini = tops[0], fim = tops[tops.length - 1]; if (!ini) return null;
      const d = document.createElement('div'); d.className = 'ambiente'; d.dataset.tipo = tipo;
      ini.before(d);
      for (let e = ini; e; ) { const prox = e.nextSibling; if (!(e.nodeType === 1 && e.matches('.rodape, svg.tinta, .tinta-html, .notas-rodape'))) d.append(e); if (e === fim) break; e = prox; }
      return d;
    }
    function inserirNumerado(tipo) {
      const bl = blocosDa(faixaAtual(), BLOCOS).filter(e => !e.closest('.notas-rodape, td, th'));
      if (!bl.length) return avisar('Clique num parágrafo');
      if (TITULOS_NUM[tipo]) {
        const b0 = bl[0], ja = b0.closest('h1.capitulo, h2.secao, h3.subsecao');
        if (ja && tipoNum(ja) === tipo) return editarNumerado(ja);
        if (!b0.matches(TEXTUAIS)) return avisar('Clique num parágrafo de texto');
        return abrirRotulo({
          perto: b0, titulo: NUM[tipo].nome, rotTexto: 'Título', texto: textoLimpo(b0), label: ja ? ja.id : labelAleatorio(NUM[tipo].pref), dono: ja || b0, obrig: true, tipo, cor: corPadrao(tipo),
          salvar: (texto, lab, cor) => {
            if (!b0.isConnected) return;
            if (texto !== textoLimpo(b0)) b0.textContent = texto;
            const n = trocarTag(b0, TITULOS_NUM[tipo]);
            ['capitulo', 'secao', 'subsecao', 'subtitulo', 'sem-recuo'].forEach(k => n.classList.remove(k)); n.classList.add(tipo); pintar(n, cor);
            delete n.dataset.num; trocarLabel(n, lab);
          }
        });
      }
      const caixa = bl[0].closest('.ambiente');
      if (caixa) { if (caixa.dataset.tipo !== tipo) { caixa.dataset.tipo = tipo; depoisRotulo(); } return editarNumerado(caixa); }
      abrirRotulo({
        perto: bl[0], titulo: NUM[tipo].nome, rotTexto: 'Nome', dica: 'opcional: ' + NUM[tipo].nome + ' n (nome)', texto: '', label: labelAleatorio(NUM[tipo].pref), dono: null, tipo, cor: corPadrao(tipo),
        salvar: (texto, lab, cor) => {
          const d = envolverAmbiente(bl.filter(e => e.isConnected), tipo); if (!d) return; d.id = lab; if (texto) d.dataset.nome = texto; if (cor) d.dataset.cor = cor;
          setTimeout(() => {   // o cursor fica dentro da caixa nova, no fim do texto, para continuar escrevendo nela
            if (!d.isConnected) return;
            const cels = celulasDe(d), c = cels[cels.length - 1]; if (!c) return;
            const sec = d.closest('section.pagina'); if (sec) sec.focus({ preventScroll: true });
            const it = itensDoBloco(c); if (!it.length) cursorEm(c); else porCursor(it, it.length);
          }, 0);
        }
      });
    }
    document.querySelectorAll('#c-num [data-numerado]').forEach(b => b.onclick = () => inserirNumerado(b.dataset.numerado));
    document.querySelectorAll('#c-num button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    // clicar na legenda ou no título do ambiente abre o diálogo
    document.addEventListener('mousedown', e => {
      if (!document.body.classList.contains('editando') || !e.target.closest) return;
      const l = e.target.closest('.apostila .ambiente .amb-titulo');
      if (!l) return;
      e.preventDefault();
      editarNumerado(l.closest('.ambiente'));
    });
    // botão flutuante: cursor numa tabela, num título numerado ou num ambiente
    function alvoDoBotaoRotulo() {
      if (!document.body.classList.contains('editando') || !$('painel-rotulo').hidden) return null;
      const s = getSelection(); if (!s.rangeCount) return null;
      const n = noDe(s.getRangeAt(0).startContainer); if (!n || !n.closest || !n.closest('section.pagina')) return null;
      const t = n.closest('.apostila table'); if (t) return t.querySelector(':scope > caption') ? null : t;
      return n.closest('.apostila h1.capitulo, .apostila h2.secao, .apostila h3.subsecao') || n.closest('.apostila .ambiente');
    }
    function posBotaoRotulo() {
      const B = $('b-rotulo'), el = alvoDoBotaoRotulo(); B._el = el;
      if (!el) { B.hidden = true; return; }
      const t = el.matches('table') ? 'tabela' : tipoNum(el);
      if (t === 'tabela') { B.innerHTML = ICO_LEG; B.classList.add('b-add-leg'); } else { B.textContent = TITULOS_NUM[t] ? 'Título' : 'Nome'; B.classList.remove('b-add-leg'); }
      B.title = t === 'tabela' ? 'Adicionar legenda (Tabela n: ...)' : TITULOS_NUM[t] ? 'Título do(a) ' + NUM[t].nome.toLowerCase() : 'Nome do ambiente (' + NUM[t].nome + ' n (nome):)';
      B.hidden = false;
      const b = el.getBoundingClientRect(), topo = $('barra').getBoundingClientRect().bottom;
      if (el.matches('table') && b.right + B.offsetWidth + 10 < innerWidth) { B.style.left = b.right + 6 + 'px'; B.style.top = Math.max(topo + 2, b.top) + 'px'; }   // tabela: ao lado, em cima
      else { B.style.left = Math.max(4, b.right - B.offsetWidth) + 'px'; B.style.top = Math.max(topo + 2, b.top - B.offsetHeight - 3) + 'px'; }
    }
    $('b-rotulo').addEventListener('mousedown', e => e.preventDefault());
    $('b-rotulo').onclick = () => { const el = $('b-rotulo')._el; if (!el || !el.isConnected) return; if (el.matches('table')) adicionarLegenda(el); else editarNumerado(el); };
    document.addEventListener('selectionchange', () => { cancelAnimationFrame(posBotaoRotulo.q); posBotaoRotulo.q = requestAnimationFrame(posBotaoRotulo); });
    addEventListener('scroll', () => { if (!$('b-rotulo').hidden) posBotaoRotulo(); }, true); addEventListener('resize', () => { if (!$('b-rotulo').hidden) posBotaoRotulo(); });
    // fórmula destacada: numerada = dentro de <span class="eq-num" id="eq:...">
    function numerarFormula(c, lab) {
      const w = c.parentElement && c.parentElement.matches('span.eq-cor') ? c.parentElement : c;
      const en = w.parentElement && w.parentElement.matches('span.eq-num') ? w.parentElement : null;
      if (lab == null) { if (en) en.replaceWith(...en.childNodes); return; }
      if (en) { trocarLabel(en, lab); return; }
      const s = document.createElement('span'); s.className = 'eq-num'; s.id = lab; w.replaceWith(s); s.append(w);
    }
    NUM_OK = true; numerar();
    pintarIconesCor();
    new MutationObserver(pintarIconesCor).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    // Enter numa linha vazia no fim do ambiente: a linha sai da caixa
    document.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' || ev.shiftKey || ev.ctrlKey || ev.altKey || !document.body.classList.contains('editando')) return;
      const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      const b = noDe(s.getRangeAt(0).startContainer).closest(BLOCOS), caixa = b && b.parentElement && b.parentElement.matches('.ambiente') ? b.parentElement : null;
      if (!caixa || b !== caixa.lastElementChild || b.textContent.replace(/[\s​]/g, '') || b.querySelector('mjx-container, img, .marca')) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      caixa.after(b); if (!caixa.children.length) caixa.remove(); cursorEm(b); lerCursor(); sujo(true); desenharMarcas();
    }, true);
    // ---------- mover o bloco do cursor: Alt+↑ / Alt+↓ ----------
    // O bloco leva junto as notas laterais que vêm antes dele (e as camadas e marcações de dentro dele).
    // Na ponta de uma página passa para a página vizinha; na ponta de uma caixa (colunas, ambiente) sai dela.
    const PULAR = 'svg.tinta, .tinta-html, .rodape, .notas-rodape';
    function unidadeDoCursor() {
      const r = faixaAtual(); if (!r) return null;
      const n = noDe(r.startContainer); if (!n.closest('section.pagina')) return null;
      const li = n.closest('section.pagina li'); if (li) return li;
      let u = n.closest('section.pagina table') || n.closest(BLOCOS) || n;
      while (u.parentElement && !u.parentElement.matches('section.pagina, .duas-colunas, .ambiente')) u = u.parentElement;
      return u.parentElement && !u.matches('section.pagina') ? u : null;
    }
    const ehNota = e => e && e.matches('aside.nota');
    function grupoDe(u) { const g = [u]; for (let a = u.previousElementSibling; ehNota(a); a = a.previousElementSibling) g.unshift(a); return g; }
    function vizinho(u, passo) {   // próximo bloco (não nota, não interface) na direção
      let e = passo < 0 ? grupoDe(u)[0].previousElementSibling : u.nextElementSibling;
      while (e && (e.matches(PULAR) || ehNota(e))) e = passo < 0 ? e.previousElementSibling : e.nextElementSibling;
      return e;
    }
    function moverBloco(passo) {
      const u = unidadeDoCursor(); if (!u) return avisar('Clique num parágrafo');
      const g = grupoDe(u), cont = u.parentElement, v = vizinho(u, passo);
      if (u.matches('li') && !v) return;   // item de lista fica na lista
      // o cursor está dentro do bloco, que se move inteiro: guarda os nós (não os caminhos) e volta para eles
      const sl = getSelection(), r0 = sl.rangeCount ? sl.getRangeAt(0) : null;
      const pontas = r0 ? [r0.startContainer, r0.startOffset, r0.endContainer, r0.endOffset] : null;
      const mover = f => {
        f();
        if (pontas && g.some(e => e.contains(pontas[0]))) { try { const r = document.createRange(); r.setStart(pontas[0], pontas[1]); r.setEnd(pontas[2], pontas[3]); sl.removeAllRanges(); sl.addRange(r); } catch (e) {} }
        lerCursor(); iconesCamada(); sujo(true); desenharMarcas(); montarSumario(); mostrarFormatos();
      };
      mover(() => {
        if (v) { if (passo < 0) grupoDe(v)[0].before(...g); else v.after(...g); return; }
        if (!cont.matches('section.pagina')) { if (passo < 0) cont.before(...g); else cont.after(...g); return; }
        const pags = [...document.querySelectorAll('section.pagina')], k = pags.indexOf(cont), outra = pags[k + passo];
        if (!outra) return;
        if (passo < 0) { const fim = [...outra.children].find(e => e.matches('.notas-rodape, .rodape, svg.tinta, .tinta-html')); if (fim) fim.before(...g); else outra.append(...g); }
        else { const ini = [...outra.children].find(e => !e.matches(PULAR)); if (ini) ini.before(...g); else outra.prepend(...g); }
      });
      u.scrollIntoView({ block: 'nearest' });
    }
    document.addEventListener('keydown', ev => {
      if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
      if (!document.body.classList.contains('editando') || document.body.classList.contains('escolhendo') || DS.rascunho) return;
      if (!(ev.target.closest && ev.target.closest('section.pagina'))) return;
      ev.preventDefault(); moverBloco(ev.key === 'ArrowUp' ? -1 : 1);
    });
    // ---------- vídeo e conteúdo embutido ----------
    // <div class="video"><iframe src="..." allowfullscreen></iframe></div>; largura em % como as imagens
    function urlEmbutido(t) {
      t = (t || '').trim();
      const ifr = /<iframe[^>]*\ssrc=["']([^"']+)["']/i.exec(t); if (ifr) t = ifr[1];
      if (!/^https?:\/\//i.test(t)) { if (/^[\w-]+(\.[\w-]+)+\//.test(t)) t = 'https://' + t; else return null; }
      let u; try { u = new URL(t); } catch (e) { return null; }
      const h = u.hostname.replace(/^www\.|^m\./, '');
      const seg = (u.searchParams.get('t') || u.searchParams.get('start') || '').replace(/s$/, '');
      const ini = /^\d+$/.test(seg) ? '?start=' + seg : '';
      if (h === 'youtu.be') return 'https://www.youtube-nocookie.com/embed/' + u.pathname.slice(1) + ini;
      if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) {
        const id = u.searchParams.get('v') || (/^\/(embed|shorts|live)\/([\w-]+)/.exec(u.pathname) || [])[2];
        return id ? 'https://www.youtube-nocookie.com/embed/' + id + ini : null;
      }
      if (h === 'vimeo.com') { const id = (/^\/(\d+)/.exec(u.pathname) || [])[1]; return id ? 'https://player.vimeo.com/video/' + id : null; }
      if (h === 'geogebra.org') { const id = (/^\/(?:m|classic|calculator|graphing|geometry|3d|material\/iframe\/id)\/([\w-]+)/.exec(u.pathname) || [])[1]; return id ? 'https://www.geogebra.org/material/iframe/id/' + id : u.href; }
      return u.href;
    }
    const VID = { r: null };
    function abrirVideo() {
      const r = faixaAtual(); if (!r) return avisar('Clique no texto');
      VID.r = r.cloneRange(); $('pv-url').value = ''; $('pv-erro').textContent = '';
      const b = $('c-midia').getBoundingClientRect(), P = $('painel-video');
      P.hidden = false; P.style.left = Math.max(8, Math.min(b.left, innerWidth - P.offsetWidth - 8)) + 'px'; P.style.top = b.bottom + 8 + 'px';
      $('pv-url').focus();
    }
    function fecharVideo(voltar) {
      $('painel-video').hidden = true;
      if (voltar && VID.r && VID.r.startContainer.isConnected) { const sec = noDe(VID.r.startContainer).closest('section.pagina'); if (sec) sec.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(VID.r); }
    }
    // bloco novo no lugar de um parágrafo vazio, ou depois do bloco do cursor
    function inserirBloco(el, r) {
      const n = noDe(r.startContainer), sec = n.closest('section.pagina'); if (!sec) return false;
      let b = n.closest(BLOCOS_L); if (b && b.closest('li')) b = b.closest('ul, ol');
      while (b && b.parentElement !== sec && !b.parentElement.matches('.duas-colunas, .ambiente')) b = b.parentElement;
      const vazio = b && b.matches('p') && !b.textContent.replace(/[\s​]/g, '') && !b.querySelector('mjx-container, img, .marca, sup');
      if (vazio) { if (b.classList.contains('fragment')) el.classList.add('fragment'); b.replaceWith(el); }
      else if (b) b.after(el); else sec.append(el);
      if (!el.nextElementSibling || el.nextElementSibling.matches('.rodape, .notas-rodape')) { const p = document.createElement('p'); p.innerHTML = '<br>'; el.after(p); }
      return true;
    }
    function inserirVideo() {
      const src = urlEmbutido($('pv-url').value); if (!src) { $('pv-erro').textContent = 'Não reconheci esse link. Cole o endereço do vídeo ou o código <iframe> de incorporação.'; return; }
      const r = VID.r; fecharVideo(true); if (!r || !r.startContainer.isConnected) return;
      const d = document.createElement('div'); d.className = 'video'; d.setAttribute('contenteditable', 'false');
      const f = document.createElement('iframe'); f.src = src; f.setAttribute('allowfullscreen', ''); f.setAttribute('loading', 'lazy');
      f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen'); f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      d.append(f);
      if (!inserirBloco(d, r)) return;
      const nx = d.nextElementSibling; if (nx) { d.closest('section.pagina').focus({ preventScroll: true }); cursorEm(nx); }
      lerCursor(); sujo(true); iconesCamada(); desenharMarcas();
    }
    $('b-video').onclick = () => $('painel-video').hidden ? abrirVideo() : fecharVideo(true);
    $('pv-ok').onclick = inserirVideo;
    $('pv-cancelar').onclick = () => fecharVideo(true);
    $('pv-url').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inserirVideo(); } else if (e.key === 'Escape') { e.preventDefault(); fecharVideo(true); } });
    document.querySelectorAll('#painel-video button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    document.addEventListener('mousedown', e => { const P = $('painel-video'); if (!P.hidden && !P.contains(e.target) && !e.target.closest('#c-midia')) fecharVideo(false); }, true);

    // ---------- bloco de código ----------
    const COD = { r: null, bloco: null, t: 0 };
    const CODIGO_NOVO = [
      '<svg viewBox="0 0 600 220" style="width:100%;max-width:600px">',
      '  <line x1="20" y1="110" x2="580" y2="110" stroke="#888"/>',
      '</svg>',
      '<script>',
      '  // saida é o lugar deste bloco; cada <g class="fragment"> é uma camada',
      '  const svg = saida.querySelector("svg"), ns = "http://www.w3.org/2000/svg";',
      '  const curva = (f, cor) => {',
      '    let d = "";',
      '    for (let i = 0; i <= 400; i++) { const x = i / 400 * 4 * Math.PI; d += (i ? "L" : "M") + (20 + x / (4 * Math.PI) * 560).toFixed(1) + "," + (110 - 80 * f(x)).toFixed(1); }',
      '    const g = document.createElementNS(ns, "g"); g.setAttribute("class", "fragment");',
      '    const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", cor); p.setAttribute("stroke-width", 3);',
      '    g.append(p); svg.append(g);',
      '  };',
      '  curva(Math.sin, "#3333cc");',
      '  curva(x => Math.sin(2 * x) / 2, "#ff8000");',
      '</' + 'script>'
    ].join('\n');
    function abrirCodigo(bloco) {
      COD.bloco = bloco || null;
      if (!bloco) { const r = faixaAtual(); if (!r) return avisar('Clique no texto'); COD.r = r.cloneRange(); }
      const t = bloco && bloco.querySelector(':scope > template');
      $('pc-codigo').value = t ? t.innerHTML.replace(/^\n+/, '') : CODIGO_NOVO;
      $('pc-titulo').textContent = bloco ? 'Editar bloco de código' : 'Inserir bloco de código';
      $('pc-ok').textContent = bloco ? 'Aplicar' : 'Inserir';
      $('painel-codigo').hidden = false;
      previaCodigo();
      $('pc-codigo').focus(); $('pc-codigo').setSelectionRange(0, 0); $('pc-codigo').scrollTop = 0;
    }
    function fecharCodigo(voltar) {
      $('painel-codigo').hidden = true; $('pc-previa').innerHTML = ''; clearTimeout(COD.t);
      if (voltar && !COD.bloco && COD.r && COD.r.startContainer.isConnected) { const sec = noDe(COD.r.startContainer).closest('section.pagina'); if (sec) sec.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(COD.r); }
    }
    async function tipografarSaida(b) {
      const s = b.querySelector(':scope > .codigo-saida');
      if (s && window.MathJax && MathJax.typesetPromise && /\\[(\[]|\$/.test(s.textContent)) { try { await MathJax.typesetPromise([s]); } catch (e) {} }
    }
    function previaCodigo() {
      const P = $('pc-previa'); P.innerHTML = '';
      const b = document.createElement('div'); b.className = 'codigo';
      const t = document.createElement('template'); t.innerHTML = $('pc-codigo').value; b.append(t); P.append(b);
      const erro = rodarCodigo(b);
      $('pc-erro').textContent = erro ? 'Erro no script: ' + erro : '';
      tipografarSaida(b);
    }
    function aplicarCodigo() {
      const cod = $('pc-codigo').value.trim();
      if (!cod) return fecharCodigo(true);
      let b = COD.bloco;
      if (b && !b.isConnected) b = null;
      if (!b) {
        const r = COD.r; fecharCodigo(true); if (!r || !r.startContainer.isConnected) return;
        b = document.createElement('div'); b.className = 'codigo fragment'; b.setAttribute('contenteditable', 'false');   // bloco novo entra como camada: o que o código desenha fora de .fragment aparece nela
        b.append(document.createElement('template'));
        if (!inserirBloco(b, r)) return;
        const nx = b.nextElementSibling; if (nx) { b.closest('section.pagina').focus({ preventScroll: true }); cursorEm(nx); }
      } else fecharCodigo(false);
      b.querySelector(':scope > template').innerHTML = '\n' + cod + '\n'; mudouAqui(b);
      const erro = rodarCodigo(b); if (erro) avisar('Erro no script do bloco: ' + erro);
      tipografarSaida(b);
      embrulharObjetos(); lerCursor(); contarCamadas(); iconesCamada(); sujo(true); desenharMarcas(); posImagem();
    }
    $('b-codigo').onclick = () => $('painel-codigo').hidden ? abrirCodigo(null) : fecharCodigo(true);
    $('pc-ok').onclick = aplicarCodigo;
    $('pc-cancelar').onclick = () => fecharCodigo(true);
    $('pc-previa-b').onclick = previaCodigo;
    $('pc-codigo').addEventListener('input', () => { clearTimeout(COD.t); COD.t = setTimeout(previaCodigo, 700); });
    $('pc-codigo').addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); fecharCodigo(true); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); aplicarCodigo(); }
      else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
    });
    document.querySelectorAll('#painel-codigo button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    // dois cliques num bloco de código (na edição) abrem o código
    document.addEventListener('dblclick', e => {
      const b = document.body.classList.contains('editando') && e.target.closest && e.target.closest('section.pagina div.codigo');
      if (b) { e.preventDefault(); ISEL.img = null; posImagem(); abrirCodigo(b); }
    });

    // ---------- símbolos ----------
    function fecharSimbolos() { $('painel-simbolos').hidden = true; }
    $('b-simbolos').onclick = () => {
      const P = $('painel-simbolos'); if (!P.hidden) return fecharSimbolos();
      if (!faixaAtual()) return avisar('Clique no texto');
      const b = $('c-midia').getBoundingClientRect();
      P.hidden = false; P.style.left = Math.max(8, Math.min(b.left, innerWidth - P.offsetWidth - 8)) + 'px'; P.style.top = b.bottom + 8 + 'px';
    };
    $('ps-fechar').onclick = fecharSimbolos;
    // uma seção por vez; a última escolhida volta na próxima abertura
    function mostrarSecao(k) { document.querySelectorAll('#painel-simbolos .ps-grupo').forEach(gr => gr.hidden = gr.dataset.secao !== String(k)); $('ps-secao').value = String(k); }
    $('ps-secao').onchange = () => { mostrarSecao($('ps-secao').value); lembrar('strata-simbolos', $('ps-secao').value); };
    mostrarSecao(document.querySelector('#painel-simbolos .ps-grupo[data-secao="' + lembrar('strata-simbolos') + '"]') ? lembrar('strata-simbolos') : 0);
    document.querySelectorAll('#painel-simbolos button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    document.querySelectorAll('#painel-simbolos [data-s]').forEach(b => b.onclick = () => {
      const s = getSelection(); if (!s.rangeCount || !noDe(s.getRangeAt(0).startContainer).closest('section.pagina')) { if (ED.range && ED.range.startContainer.isConnected) { s.removeAllRanges(); s.addRange(ED.range); } else return avisar('Clique no texto'); }
      document.execCommand('insertText', false, b.dataset.s); lerCursor();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('painel-simbolos').hidden) fecharSimbolos(); });
    document.addEventListener('mousedown', e => { const P = $('painel-simbolos'); if (!P.hidden && !P.contains(e.target) && !e.target.closest('#c-midia, section.pagina')) fecharSimbolos(); }, true);

    // ---------- links internos: títulos, ambientes e equações numeradas ----------
    const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
    function idPara(el, pref, nome) {
      if (el.id) return el.id;
      let base = pref + '-' + slug(nome), id = base, k = 2; while (document.getElementById(id)) id = base + '-' + k++;
      el.id = id; return id;
    }
    function destinosInternos() {
      numerar();
      const l = [];
      document.querySelectorAll(SEL_NUM).forEach(e => {   // só os numerados (títulos comuns não entram)
        const t = tipoNum(e);
        if (t) {
          let extra = '';
          if (t === 'figura' || t === 'tabela') { const c = e.querySelector(':scope > .legenda, :scope > caption'); const x = c ? c.textContent.replace(/\u200B/g, '').trim() : ''; extra = x ? ': ' + x : ''; }
          else if (TITULOS_NUM[t]) extra = ' ' + textoLimpo(e);
          else if (t !== 'equacao') extra = e.dataset.nome ? ' (' + e.dataset.nome + ')' : '';
          l.push({ el: e, ref: true, rot: (t === 'equacao' ? 'Equação ' : '') + textoRef(e) + extra.slice(0, 60) });
        }
      });
      return l;
    }
    const DESTINOS = { lista: [] };
    function preencherDestinos() {
      const sel = $('pl-destino'); DESTINOS.lista = destinosInternos();
      sel.innerHTML = '<option value="">(um ponto deste documento)</option>' + DESTINOS.lista.map((d, i) => '<option value="' + i + '"></option>').join('');
      DESTINOS.lista.forEach((d, i) => { sel.options[i + 1].textContent = d.rot; });
      const atual = LINK.interno ? LINK.interno.slice(1) : '';
      if (atual) { const k = DESTINOS.lista.findIndex(d => d.el.id === atual); if (k >= 0) sel.value = String(k); }
    }
    $('pl-destino').onchange = () => {
      const d = DESTINOS.lista[+$('pl-destino').value]; if (!d) return;
      LINK.interno = '#' + (d.ref ? d.el.id : idPara(d.el, d.pref, d.nome)); DESTINOS.rot = d.ref ? textoRef(d.el) : d.rot.replace(/^§ /, ''); DESTINOS.ref = !!d.ref;
      $('pl-url').value = DESTINOS.rot;
    };
    $('pl-url').oninput = () => { LINK.interno = ''; DESTINOS.ref = false; DESTINOS.rot = ''; $('pl-destino').value = '';
    };

    // ---------- exportar PDF: impressão com páginas do tamanho das da tela ----------
    function exportarPDF() {
      const modo = modoAtual(), escuro = document.documentElement.classList.contains('strata-escuro');
      if (modo !== 'leitura') mudarModo('leitura');
      document.documentElement.classList.remove('strata-escuro'); desenharMarcas();
      const voltar = () => {
        removeEventListener('afterprint', voltar);
        if (escuro) document.documentElement.classList.add('strata-escuro');
        if (modo !== 'leitura') mudarModo(modo); else desenharMarcas();
      };
      addEventListener('afterprint', voltar);
      setTimeout(() => { window.print(); }, 60);
    }
    $('mi-pdf').onclick = exportarPDF;
    // Quebra de página automática no PDF (menu ☰; preferência desta tela, o arquivo não muda).
    // Desligada (padrão): antes de imprimir, mede cada página na largura do PDF e cria para ela uma
    // página nomeada (@page) da altura dela, no mínimo A4: cada página da tela vira uma página do PDF,
    // inteira e com as margens. Ligada: folhas A4, e o que passa do fim continua na folha seguinte.
    // Vale também para o Ctrl+P (eventos beforeprint/afterprint).
    const PDF = { quebra: false };
    try { PDF.quebra = localStorage.getItem('strata-pdf-quebra') === '1'; } catch (e) {}
    const marcarPdfQuebra = () => $('mi-pdf-quebra').setAttribute('aria-checked', String(PDF.quebra));
    marcarPdfQuebra();
    $('mi-pdf-quebra').onclick = () => {
      PDF.quebra = !PDF.quebra; marcarPdfQuebra();
      try { localStorage.setItem('strata-pdf-quebra', PDF.quebra ? '1' : '0'); } catch (e) {}
      avisar(PDF.quebra ? 'Quebra de página automática no PDF: ligada' : 'Quebra de página automática no PDF: desligada');
    };
    function prepararPDF() {
      desfazerPDF();
      const raiz = document.documentElement;
      if (PDF.quebra) { raiz.classList.add('strata-pdf-quebra'); return; }
      const secs = [...document.querySelectorAll('.apostila section.pagina')];
      raiz.classList.add('strata-medir-pdf');
      const alts = secs.map(s => Math.ceil(s.getBoundingClientRect().height));
      raiz.classList.remove('strata-medir-pdf');
      let css = '@media print {\n';
      secs.forEach((s, i) => {
        const h = Math.max(1216, alts[i] + 4);
        s.setAttribute('data-strata-pdf', i + 1);
        css += '@page strata-p' + (i + 1) + ' { size: 860px ' + h + 'px; margin: 0; }\n' +
          '.apostila section.pagina[data-strata-pdf="' + (i + 1) + '"] { page: strata-p' + (i + 1) + '; height: ' + (h - 2) + 'px; min-height: 0; overflow: clip; }\n';
      });
      const st = document.createElement('style'); st.id = 'strata-pdf-paginas'; st.setAttribute('data-strata-temp', '');
      st.textContent = css + '}\n'; document.head.append(st);
    }
    function desfazerPDF() {
      document.documentElement.classList.remove('strata-pdf-quebra', 'strata-medir-pdf');
      const st = $('strata-pdf-paginas'); if (st) st.remove();
      document.querySelectorAll('[data-strata-pdf]').forEach(e => e.removeAttribute('data-strata-pdf'));
    }
    addEventListener('beforeprint', prepararPDF);
    addEventListener('afterprint', desfazerPDF);
    // ---------- plano de fundo (menu ☰) ----------
    // Uma imagem que cobre a tela e fica parada atrás do papel; vai no arquivo salvo, num
    // <style id="strata-fundo"> do <head> que define --strata-fundo (o strata.css a usa só na tela).
    const blocoFundo = () => $('strata-fundo');
    const marcarFundo = () => { $('mi-fundo-remover').hidden = !blocoFundo(); };
    function definirFundo(url) {
      let b = blocoFundo();
      if (!url) { if (b) { if (b.previousSibling && b.previousSibling.nodeType === 3 && !b.previousSibling.textContent.trim()) b.previousSibling.remove(); b.remove(); } }
      else {
        if (!b) {
          b = document.createElement('style'); b.id = 'strata-fundo';
          const ref = document.querySelector('head link[rel="stylesheet"][href*="strata.css"], head style#strata-css');
          if (ref) ref.after(b); else document.head.append(b);
          b.before(document.createTextNode('\n'));
        }
        b.textContent = ':root { --strata-fundo: url("' + url + '"); }';
      }
      marcarFundo();
    }
    // Fotos grandes ficam pesadas dentro do HTML: acima de ~700 KB a imagem é reduzida (até 2560 px
    // de largura) e gravada em JPEG; as menores entram como estão.
    const lerArquivo = f => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(f); });
    async function imagemDeFundo(f) {
      const url = await lerArquivo(f);
      if (f.size <= 700 * 1024) return url;
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 2560 / img.naturalWidth), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85);
    }
    $('mi-fundo').onclick = () => { $('mi-fundo-arquivo').value = ''; $('mi-fundo-arquivo').click(); };
    $('mi-fundo-arquivo').onchange = async () => {
      const f = $('mi-fundo-arquivo').files[0]; if (!f) return;
      if (!/^image\//.test(f.type)) { avisar('Escolha um arquivo de imagem'); return; }
      try { definirFundo(await imagemDeFundo(f)); sujo(true); avisar('Plano de fundo definido (não entra no PDF)'); }
      catch (e) { console.warn('[strata] plano de fundo:', e); avisar('Não deu para ler a imagem'); }
    };
    $('mi-fundo-remover').onclick = () => { definirFundo(''); sujo(true); avisar('Plano de fundo removido'); };
    marcarFundo();
    // ---------- rascunho automático ----------
    // Com alterações não salvas, uma cópia do documento vai para o navegador (localStorage) a cada 20 s
    // e ao fechar a aba. Ao abrir de novo o mesmo arquivo, o Strata oferece recuperar. Salvar apaga a cópia.
    // A cópia só é gerada de novo se o documento mudou desde a última (gerar o HTML percorre tudo), e a de
    // 20 s espera o navegador ficar ocioso, para não travar a digitação.
    const RASC = { chave: 'strata-rascunho:' + location.pathname, ultimo: '', avisado: false, versao: '' };
    const lerRascunho = () => { try { return JSON.parse(localStorage.getItem(RASC.chave) || 'null'); } catch (e) { return null; } };
    function apagarRascunho() { RASC.ultimo = ''; RASC.versao = ''; try { localStorage.removeItem(RASC.chave); } catch (e) {} }
    function guardarRascunho() {
      if (!ED.sujo || DS.rascunho || document.body.classList.contains('escolhendo')) return;
      lerMudancas(); const versao = MUDA.tudo + ':' + MUDA.cab;
      if (versao === RASC.versao) return;   // nada mudou desde a última cópia
      let html; try { html = gerarHTML(); } catch (e) { return; }
      if (html === RASC.ultimo) { RASC.versao = versao; return; }
      try { localStorage.setItem(RASC.chave, JSON.stringify({ t: Date.now(), html })); RASC.ultimo = html; RASC.versao = versao; }
      catch (e) { if (!RASC.avisado) { RASC.avisado = true; avisar('Rascunho automático: sem espaço no navegador'); } }
    }
    setInterval(() => { if (window.requestIdleCallback) requestIdleCallback(guardarRascunho, { timeout: 5000 }); else guardarRascunho(); }, 20000);
    addEventListener('pagehide', guardarRascunho);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardarRascunho(); });
    const conteudoDe = html => { const d = new DOMParser().parseFromString(html, 'text/html'); const m = d.querySelector('main.apostila'); return { d, m, txt: m ? m.innerHTML.replace(/\s+/g, ' ') : '' }; };
    function oferecerRascunho() {
      const r = lerRascunho(); if (!r || !r.html) return;
      if (conteudoDe(r.html).txt === conteudoDe(gerarHTML()).txt) { apagarRascunho(); return; }   // igual ao arquivo: nada a recuperar
      const q = new Date(r.t);
      $('ar-texto').textContent = 'Há alterações não salvas deste documento, de ' + q.toLocaleDateString() + ' às ' + q.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.';
      $('aviso-rascunho').hidden = false;
    }
    $('ar-descartar').onclick = () => { apagarRascunho(); $('aviso-rascunho').hidden = true; };
    $('ar-baixar').onclick = () => { const r = lerRascunho(); if (r) baixar(r.html, 'rascunho_' + ((decodeURIComponent(location.pathname.split('/').pop() || '') || 'apostila.html'))); };
    $('ar-recuperar').onclick = async () => {
      const r = lerRascunho(); $('aviso-rascunho').hidden = true; if (!r) return;
      const { d, m } = conteudoDe(r.html); if (!m) return avisar('Rascunho ilegível');
      const modo = modoAtual(); if (modo !== 'leitura') mudarModo('leitura');
      const mac = d.querySelector('script[type="text/x-tex-macros"]');
      if (mac && mac.textContent.trim()) {   // macros do rascunho
        let b = blocoMacros(); if (!b) { b = document.createElement('script'); b.type = 'text/x-tex-macros'; document.head.append(b); }
        if (b.textContent !== mac.textContent) { b.textContent = mac.textContent; try { await MathJax.tex2svgPromise(mac.textContent, { display: false }); } catch (e) {} }
      }
      { const f = d.getElementById('strata-fundo'), m2 = f && /url\("([^"]+)"\)/.exec(f.textContent); definirFundo(m2 ? m2[1] : ''); }
      const main = document.querySelector('main.apostila');
      try { MathJax.typesetClear([main]); } catch (e) {}
      main.replaceChildren(...[...m.childNodes].map(n => document.importNode(n, true)));
      await MathJax.typesetPromise([main]); guardarTex();
      HIST.pilha = []; HIST.refazer = []; HIST.atual = null; HIST.ultimo = null;
      contarCamadas(); montarSumario(); desenharMarcas();
      if (modo === 'edicao') mudarModo('edicao');
      sujo(true); avisar('Rascunho recuperado (salve para gravar no arquivo)');
      // conteúdo trocado: o foco e a seleção antigos apontavam para nós que saíram; põe o cursor de novo
      getSelection().removeAllRanges(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (modo === 'edicao') requestAnimationFrame(() => { const b = document.querySelector('.apostila section.pagina p, .apostila section.pagina h1'); if (!b) return; b.closest('section').focus({ preventScroll: true }); cursorEm(b); lerCursor(); });
    };
    document.querySelectorAll('#aviso-rascunho button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
    // ---------- macros LaTeX do documento (menu ☰) ----------
    // ficam num <script type="text/x-tex-macros"> do <head>, que vai para o arquivo salvo
    const blocoMacros = () => document.querySelector('script[type="text/x-tex-macros"]');
    function abrirMacros() {
      $('pmc-tex').value = '';
      $('pmc-erro').textContent = '';
      $('painel-macros').hidden = false; $('pmc-tex').focus();
    }
    const fecharMacros = () => { $('painel-macros').hidden = true; };
    async function aplicarMacros() {
      const t = $('pmc-tex').value.trim();
      if (t) {   // define (e confere) antes de gravar
        let n; try { n = await MathJax.tex2svgPromise(t, { display: false }); } catch (e) { $('pmc-erro').textContent = 'Erro: ' + e.message; return; }
        const er = n && n.querySelector('[data-mjx-error]');
        if (er) { $('pmc-erro').textContent = 'Erro: ' + er.getAttribute('data-mjx-error'); return; }
      }
      if (!t) { fecharMacros(); return; }
      let b = blocoMacros();
      {
        if (!b) {
          b = document.createElement('script'); b.type = 'text/x-tex-macros';
          const s = document.querySelector('head script[src*="strata.js"]');
          if (s) s.after(b); else document.head.append(b);
          b.before(document.createTextNode('\n'));
        }
        const ant = b.textContent.replace(/^\n+|\s+$/g, '');   // só acrescenta: as macros que já estavam continuam
        b.textContent = '\n' + (ant ? ant + '\n' : '') + t + '\n';
      }
      fecharMacros();
      // fórmulas desenhadas de novo com as macros novas
      for (const c of [...document.querySelectorAll('.apostila mjx-container[data-tex]')]) {
        try {
          const n = await renderTex(c.dataset.tex, c.dataset.display === '1');
          if (c.classList.contains('eq-sel')) n.classList.add('eq-sel');
          c.replaceWith(n);
        } catch (e) {}
      }
      sujo(true); montarSumario(); desenharMarcas();
      if (!$('editor-eq').hidden) { previa(); $('ee-tex').focus(); }   // aberto pelo editor de fórmula: a prévia já usa as macros novas
      avisar('Macros aplicadas');
    }
    $('mi-macros').onclick = abrirMacros;
    $('ee-macros').addEventListener('mousedown', e => e.preventDefault());
    $('ee-macros').onclick = abrirMacros;
    // preferência de quem edita: cada Enter no texto começa uma camada nova
    const marcarEnterCamada = () => $('mi-enter-camada').setAttribute('aria-checked', String(ED.enterCamada));
    try { ED.enterCamada = localStorage.getItem('strata-enter-camada') === '1'; } catch (e) { ED.enterCamada = false; }
    marcarEnterCamada();
    $('mi-enter-camada').onclick = () => {
      ED.enterCamada = !ED.enterCamada; marcarEnterCamada();
      try { localStorage.setItem('strata-enter-camada', ED.enterCamada ? '1' : '0'); } catch (e) {}
      avisar(ED.enterCamada ? 'Enter cria camada: ligado' : 'Enter cria camada: desligado');
    };
    $('pmc-cancelar').onclick = fecharMacros;
    $('pmc-ok').onclick = aplicarMacros;
    $('pmc-tex').addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); fecharMacros(); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); aplicarMacros(); }
    });
    const fecharSubs = () => document.querySelectorAll('#menu-strata .mi-sub').forEach(x => { x.classList.remove('aberto'); x.querySelector('.mi-sub-b').setAttribute('aria-expanded', 'false'); });
    const fecharMenu = () => { $('menu-strata').hidden = true; $('b-menu').setAttribute('aria-expanded', 'false'); fecharSubs(); };
    $('b-menu').onclick = e => { e.stopPropagation(); const abrir = $('menu-strata').hidden; $('menu-strata').hidden = !abrir; $('b-menu').setAttribute('aria-expanded', String(abrir)); };
    document.addEventListener('click', e => { if (!e.target.closest('.menu-strata')) fecharMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
    // submenus (Novo documento ▸, Exportar ▸): abrem ao pairar ou com um clique, à esquerda do menu
    $('menu-strata').addEventListener('click', e => {
      const sb = e.target.closest('.mi-sub-b');
      if (!sb) return fecharMenu();
      e.stopPropagation();
      const sub = sb.parentElement, abrir = !sub.classList.contains('aberto');
      fecharSubs(); sub.classList.toggle('aberto', abrir); sb.setAttribute('aria-expanded', String(abrir));
    });
    ['b-tema', 'b-menu'].forEach(id => $(id).addEventListener('mousedown', e => e.preventDefault()));

    // ---------- comentários das camadas ----------
    // Do documento: escritos no modo edição, gravados no HTML (data-comentario no 1º elemento da camada;
    //   o do documento todo, antes da 1ª camada, no <main>). Todos veem.
    // Do leitor: escritos no modo apresentação, ficam só neste navegador (localStorage), presos à versão
    //   do documento em que foram escritos (camada = número do passo nessa versão). Saem num arquivo
    //   pequeno (Enviar) que o professor abre pelo menu ☰ → Importar comentários.
    var COM_PRONTO = false;
    const COM = {
      versao: VERSAO_INICIAL, aberto: false, el: null, filtro: '',
      meus: new Map(),          // elemento-cabeça da camada (ou o <main>) → texto, da versão atual
      meusOutras: [],           // { versao, k, texto } de outras versões
      imp: [],                  // importados: { nome, data, versao, itens: [{ k, pag, desc, texto, el }] }
      chave: 'strata-coment:' + location.pathname, chaveImp: 'strata-coment-imp:' + location.pathname
    };
    const mainEl = () => document.querySelector('main.apostila');
    const lerLS = (k, pad) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : pad; } catch (e) { return pad; } };
    const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // camadas na ordem do modo apresentação (no modo apresentação, as da entrada nele)
    function comPassos() { if (!emAula()) contarCamadas(); return AULA.passos; }
    function elDoIndice(k, ps) { if (!k) return mainEl(); const p = (ps || comPassos())[k - 1]; return p ? p.els[0] : null; }
    function indiceDe(el, ps) {
      if (!el || !el.isConnected) return -1;
      if (el === mainEl()) return 0;
      const i = (ps || comPassos()).findIndex(p => p.els.includes(el));
      return i < 0 ? -1 : i + 1;
    }
    function cabecaDe(el, ps) { const k = indiceDe(el, ps); return k < 0 ? null : elDoIndice(k, ps); }
    // comentário do documento de uma camada (pode estar em qualquer elemento dela, por exemplo depois de Enter)
    function comDoc(el, ps) {
      if (!el) return '';
      if (el === mainEl()) return el.dataset.comentario || '';
      const p = (ps || comPassos()).find(q => q.els.includes(el)); if (!p) return '';
      return [...new Set(p.els.map(e => e.dataset.comentario || '').filter(Boolean))].join('\n');
    }
    function gravarComDoc(el, texto) {
      if (el === mainEl()) { if (texto) el.dataset.comentario = texto; else el.removeAttribute('data-comentario'); return; }
      const p = comPassos().find(q => q.els.includes(el)); if (!p) return;
      p.els.forEach(e => e.removeAttribute('data-comentario'));
      if (texto) p.els[0].dataset.comentario = texto;
    }
    function impDe(el) {
      const r = [];
      COM.imp.forEach(f => f.itens.forEach(it => { if (it.el && it.el === el && it.texto) r.push({ nome: f.nome, texto: it.texto }); }));
      return r;
    }
    function temComent(el, ps) { return !!el && !!(comDoc(el, ps) || COM.meus.get(el) || impDe(el).length); }
    // página e descrição curta da camada (texto do começo; numa camada só com sobreposições, os tipos delas)
    function paginaDe(el) {
      const sec = el && el.closest && el.closest('section.pagina'); if (!sec) return '';
      const r = sec.querySelector(':scope > .rodape'), n = r && r.textContent.trim();
      return n || String([...document.querySelectorAll('.apostila section.pagina')].indexOf(sec) + 1);
    }
    const NOMES_SOBRE = { destaque: 'destaque', risca: 'risco', tachado: 'riscado', 'cancela-cima': 'risco com seta', 'cancela-baixo': 'risco com seta', circula: 'círculo', caixa: 'retângulo', seta: 'seta', liga: 'ligação', check: 'check', texto: 'texto', desenho: 'desenho' };
    function descDe(k, ps) {
      if (!k) return 'documento todo';
      const p = (ps || comPassos())[k - 1]; if (!p) return '';
      let t = '';
      const tipos = new Set();
      p.els.forEach(e => {
        const c = e.cloneNode(true);
        c.querySelectorAll('.marca').forEach(m => tipos.add(NOMES_SOBRE[m.dataset.tipo] || 'marcação'));
        if (e.classList.contains('marca')) tipos.add(NOMES_SOBRE[e.dataset.tipo] || 'marcação');
        c.querySelectorAll('mjx-container').forEach(m => m.replaceWith(m.dataset.tex ? ' ' + texCurto(m.dataset.tex) + ' ' : ''));
        c.querySelectorAll('.marca, .ancora-camada, .tinta-html, svg.tinta, .rodape, [data-strata-temp]').forEach(m => m.remove());
        if (!e.classList.contains('marca')) t += ' ' + c.textContent;
        if (!c.textContent.trim() && c.querySelector('img, svg, iframe, video')) t += ' [figura]';
      });
      t = t.replace(/[\s​]+/g, ' ').trim();
      if (t) return t.length > 70 ? t.slice(0, 68).replace(/\s+\S*$/, '') + '…' : t;
      if (tipos.size) return 'sobreposições: ' + [...tipos].join(', ');
      return 'camada vazia';
    }
    // LaTeX mais legível na descrição: sem os rótulos das marcações (\mk{nome}{...}) nem \displaystyle
    function texCurto(t) {
      return t.trim().replace(/\\mk\{[^{}]*\}/g, '').replace(/\\(displaystyle|textstyle|left|right|,|;|!|quad|qquad)(?![a-zA-Z])/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function rotuloDe(k, ps) {
      if (!k) return 'Documento';
      const pg = paginaDe(elDoIndice(k, ps));
      return 'Camada ' + k + (pg ? ' · pág. ' + pg : '');
    }

    // --- guardar e ler ---
    function carregarCom() {
      const g = lerLS(COM.chave, { versoes: {} }), ps = comPassos();
      COM.nome = g.nome || '';
      COM.meus.clear(); COM.meusOutras = [];
      Object.entries(g.versoes || {}).forEach(([v, itens]) => Object.entries(itens).forEach(([k, it]) => {
        const texto = typeof it === 'string' ? it : it.texto, el = v === COM.versao ? elDoIndice(+k, ps) : null;
        if (!texto) return;
        if (el) COM.meus.set(el, texto); else COM.meusOutras.push({ versao: v, k: +k, texto, pag: it.pag || '', desc: it.desc || '' });
      }));
      COM.imp = lerLS(COM.chaveImp, []).filter(f => f && Array.isArray(f.itens));
      resolverImp(ps);
    }
    function resolverImp(ps) {
      COM.imp.forEach(f => f.itens.forEach(it => { it.el = f.versao === COM.versao ? elDoIndice(it.k, ps) : null; }));
    }
    function persistirMeus() {
      const g = lerLS(COM.chave, { versoes: {} }), ps = comPassos(), atual = {};
      g.versoes = g.versoes || {};
      COM.meus.forEach((texto, el) => {
        const k = indiceDe(el, ps); if (k < 0 || !texto) return;
        atual[k] = { texto, pag: paginaDe(k ? el : null), desc: descDe(k, ps) };
      });
      if (Object.keys(atual).length) g.versoes[COM.versao] = atual; else delete g.versoes[COM.versao];
      if (COM.nome) g.nome = COM.nome;
      gravarLS(COM.chave, g);
      if (COM_PRONTO) atualizarPendente();
    }
    function persistirImp() {
      gravarLS(COM.chaveImp, COM.imp.map(f => ({ nome: f.nome, data: f.data, versao: f.versao, itens: f.itens.map(({ k, pag, desc, texto }) => ({ k, pag, desc, texto })) })));
    }
    // o documento foi salvo com outra versão: os comentários ligados a camadas seguem com elas
    function comNovaVersao(v) {
      if (!v || v === COM.versao) return;
      const g = lerLS(COM.chave, { versoes: {} }); if (g.versoes) delete g.versoes[COM.versao]; gravarLS(COM.chave, g);
      const enviados = !document.body.classList.contains('com-pendente');
      COM.versao = v; const m = mainEl(); if (m) m.dataset.versao = v;
      persistirMeus();
      if (enviados && itensMeus().length) marcarEnviado();   // já enviados continuam enviados na versão nova
      const ps = comPassos();
      COM.imp.forEach(f => {
        if (!f.itens.some(it => it.el)) return;
        const ligados = f.itens.filter(it => it.el && indiceDe(it.el, ps) >= 0);
        ligados.forEach(it => { it.k = indiceDe(it.el, ps); it.pag = paginaDe(it.k ? it.el : null); it.desc = descDe(it.k, ps); });
        if (ligados.length === f.itens.length) f.versao = v;
        else {   // parte ficou sem camada: separa a parte ligada como importação da versão nova
          f.itens = f.itens.filter(it => !ligados.includes(it));
          COM.imp.push({ nome: f.nome, data: f.data, versao: v, itens: ligados });
        }
      });
      persistirImp(); comRedesenhar();
    }

    // --- camada atual ---
    function comAtual() {
      const modo = modoAtual();
      if (modo === 'aula') { const k = AULA.k; return { k, el: elDoIndice(k, AULA.passos), ps: AULA.passos }; }
      if (modo !== 'edicao') {   // leitura: a camada escolhida no painel ou na marquinha (só para ver)
        const ps = comPassos(), k = Math.max(0, COM.sel ? indiceDe(COM.sel, ps) : 0);
        return { k, el: elDoIndice(k, ps), ps };
      }
      const ps = comPassos();
      let f = null;
      if (FERR.tipo && FERR.camada && FERR.camada.isConnected) f = FERR.camada;                 // ferramenta ligada: a camada dela
      else if (CAMADA_SEL && CAMADA_SEL.isConnected) f = CAMADA_SEL;                            // âncora selecionada
      else if (ED.range) {                                                                       // ponto de inserção
        const n = noDe(ED.range.startContainer);
        for (let x = n && n.closest('.apostila .fragment'); x; x = x.parentElement && x.parentElement.closest('.apostila .fragment')) {
          if (ps.some(p => p.els.includes(x))) { f = x; break; }
        }
      }
      const k = f ? indiceDe(f, ps) : 0;
      return k > 0 ? { k, el: elDoIndice(k, ps), ps } : { k: 0, el: mainEl(), ps };
    }

    // --- botão e caixa ---
    function comAtualizar() {
      if (!COM_PRONTO) return;
      const a = comAtual(), b = $('b-coment');
      b.classList.toggle('tem', !!a && temComent(a.el, a.ps));
      if (a && !emAula()) $('contador').textContent = a.k + ' / ' + a.ps.length;
      if (COM.aberto && a) renderCaixa(a);
    }
    function renderCaixa(a) {
      const editando = modoAtual() === 'edicao', lendo = false;   // na leitura, como na apresentação
      const n = a.ps.length;
      $('cc-titulo').textContent = a.k ? 'Camada ' + a.k + ' de ' + n : (editando ? 'Documento (fora das camadas)' : 'Documento (antes da 1ª camada)');
      const pg = a.k ? paginaDe(a.el) : '';
      $('cc-desc').textContent = (pg ? 'pág. ' + pg + ' · ' : '') + (a.k ? descDe(a.k, a.ps) : 'vale para o documento todo');
      const outros = [];
      if (!editando) { const d = comDoc(a.el, a.ps); if (d) outros.push(['Do documento', d, 'doc']); }
      if (editando || lendo) { const m = COM.meus.get(a.el); if (m) outros.push([lendo ? 'Você' : 'Seu, só neste navegador', m, 'meu']); }
      impDe(a.el).forEach(i => outros.push([i.nome || 'Sem nome', i.texto, 'imp']));
      $('cc-outros').innerHTML = outros.map(([q, t, c]) => '<div class="cc-outro ' + c + '"><b>' + escH(q) + ':</b> ' + escH(t) + '</div>').join('');
      const ta = $('cc-texto');
      if (COM.el !== a.el || document.activeElement !== ta) {
        ta.value = editando ? comDoc(a.el, a.ps) : (COM.meus.get(a.el) || '');
        COM.el = a.el;
      }
      ta.placeholder = editando ? 'Comentário do documento sobre esta camada (todos veem)' : 'Sua dúvida ou comentário sobre esta camada';
      $('cc-nota').textContent = lendo ? 'Modo leitura: só para ver. Para escrever, use o modo apresentação.'
        : editando ? 'Comentário do documento: fica gravado no arquivo e todos veem.'
        : 'Só você vê: fica neste navegador. Para mandar ao professor, use o botão laranja de enviar, no alto à direita.';
      ta.hidden = lendo;
      $('cc-apagar').hidden = lendo || !ta.value;
      posCaixa(); marcaAtual();
    }
    // a caixa tem a largura da página e fica encostada embaixo; se o contador ficaria por cima, ela encolhe (ou ele sobe)
    function posCaixa() {
      const cx = $('caixa-coment'), ps = $('passos');
      if (cx.hidden) { ps.style.removeProperty('bottom'); return; }
      const secs = [...document.querySelectorAll('.apostila section.pagina')];
      const sec = secs.find(x => { const r = x.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }) || secs[0];
      ps.style.removeProperty('bottom');
      const b = ps.getBoundingClientRect();
      if (sec) {
        const r = sec.getBoundingClientRect(), esq = Math.max(0, r.left);
        let dir = Math.min(r.right, innerWidth);
        // se o contador ficaria por cima, a caixa encolhe até ele (o contador só sobe se a caixa ficasse estreita demais)
        if (b.width && b.left < dir && b.left - 8 - esq >= 360) dir = b.left - 8;
        cx.style.left = esq + 'px'; cx.style.width = (dir - esq) + 'px';
      }
      const a = cx.getBoundingClientRect();
      if (b.width && b.left < a.right && b.right > a.left) ps.style.bottom = (innerHeight - a.top + 8) + 'px';
    }
    window.addEventListener('resize', () => { if (COM.aberto) posCaixa(); });
    new ResizeObserver(() => { if (COM.aberto) posCaixa(); }).observe($('caixa-coment'));
    // abre a caixa numa camada (painel e marquinhas); na leitura, só para ver
    function abrirEm(el) {
      if (modoAtual() === 'leitura') COM.sel = el;
      irCamada(el, true);
      if (COM.aberto) { COM.el = null; comAtualizar(); } else abrirCaixa(true);
    }
    function abrirCaixa(sim) {
      if (!sim && document.activeElement === $('cc-texto')) $('cc-texto').blur();   // senão a próxima tecla ainda vai para a caixa escondida
      COM.aberto = sim;
      $('caixa-coment').hidden = !sim;
      document.body.classList.toggle('coment-aberto', sim);
      $('b-coment').classList.toggle('ativo', sim); $('b-coment').setAttribute('aria-pressed', String(sim));
      COM.el = null;
      if (!sim) { posCaixa(); marcaAtual(); }
      if (sim) { comAtualizar(); $('cc-texto').focus({ preventScroll: true }); }
    }
    $('b-coment').addEventListener('mousedown', e => e.preventDefault());   // na edição, não tira o cursor do texto
    $('b-coment').onclick = () => { abrirCaixa(!COM.aberto); $('b-coment').blur(); };
    $('cc-fechar').onclick = () => abrirCaixa(false);
    $('cc-texto').addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') return;   // Ctrl+S continua salvando
      e.stopPropagation();   // as teclas são do texto do comentário, não do editor nem da apresentação
      if (e.key === 'Escape') { e.preventDefault(); abrirCaixa(false); }
    });
    $('cc-apagar').addEventListener('mousedown', e => e.preventDefault());
    $('cc-apagar').onclick = () => { const ta = $('cc-texto'); ta.value = ''; ta.dispatchEvent(new Event('input')); ta.focus({ preventScroll: true }); };
    $('cc-texto').addEventListener('input', () => {
      const a = comAtual(); if (!a || a.el !== COM.el) return;
      const t = $('cc-texto').value.replace(/\s+$/, '');
      if (modoAtual() === 'edicao') { gravarComDoc(a.el, t); sujo(true); }
      else {
        if (t) COM.meus.set(a.el, t); else COM.meus.delete(a.el);
        clearTimeout(COM.tg); COM.tg = setTimeout(persistirMeus, 400);
      }
      $('b-coment').classList.toggle('tem', temComent(a.el, a.ps));
      $('cc-apagar').hidden = !$('cc-texto').value;
      clearTimeout(COM.tr); COM.tr = setTimeout(() => { comMarcas(); if (abaAtiva() === 'comentarios') renderListaCom(); contarNoPainel(); }, 300);
    });
    // na edição, a camada atual muda com o cursor, a âncora selecionada e a ferramenta
    document.addEventListener('selectionchange', () => { if (COM.aberto || modoAtual() === 'edicao') { cancelAnimationFrame(COM.raf); COM.raf = requestAnimationFrame(comAtualizar); } });
    document.addEventListener('click', e => { if (modoAtual() === 'edicao' && !e.target.closest('#caixa-coment')) { cancelAnimationFrame(COM.raf); COM.raf = requestAnimationFrame(comAtualizar); } });
    function comModo() {
      if (!COM_PRONTO) return;
      COM.el = null; titulosPassos(); comAtualizar(); comMarcas();
      if (document.body.classList.contains('sumario-aberto')) comPainelAberto();
    }

    // --- ir até uma camada ---
    function irCamada(el, comCaixa) {
      if (!el || !el.isConnected) return;
      const modo = modoAtual();
      if (modo === 'aula') mostrarK(Math.max(0, indiceDe(el, AULA.passos)));
      if (el !== mainEl()) {
        const alvo = el.closest('.fragment') || el, r = alvo.getBoundingClientRect();
        const topo = document.body.classList.contains('editando') ? 140 : 90;
        const cx = $('caixa-coment'), baixo = innerHeight - (!cx.hidden ? cx.offsetHeight : comCaixa ? 170 : 0) - 8;
        if (comCaixa) {
          // comentário (painel ou marquinha): só rola se a camada não estiver inteira à vista, acima da caixa
          const fora = r.top < topo || r.top > baixo - 40 || (r.bottom > baixo && r.height <= baixo - topo);
          if (fora) window.scrollTo({ top: r.top + window.scrollY - Math.max(topo, innerHeight / 3), behavior: 'smooth' });
        } else {
          // setas/botões de camada: como na apresentação, rola só o necessário para a camada (a camada toda) aparecer
          const p = comPassos().find(q => q.els.includes(el)), rs = (p ? p.els : [alvo]).flatMap(e => [...e.getClientRects()]).filter(q => q.width || q.height);
          const t = rs.length ? Math.min(...rs.map(q => q.top)) : r.top, bo = rs.length ? Math.max(...rs.map(q => q.bottom)) : r.bottom;
          const d = t < topo ? t - topo : bo > baixo ? Math.min(bo - baixo + 16, t - topo) : 0;
          if (d) window.scrollBy({ top: d, behavior: 'smooth' });
        }
        if (modo === 'edicao' && typeof focarCamada === 'function' && el.classList.contains('fragment')) focarCamada(el);
        if (modo === 'leitura') piscarCamada(comPassos().find(p => p.els.includes(el)) || { els: [el] });
      } else window.scrollTo({ top: 0, behavior: 'smooth' });
      if (window.innerWidth < 1500) abrirSumario(false);
      comAtualizar();
    }

    // modo leitura: a camada escolhida (texto, fórmulas e sobreposições) pisca por um momento
    function piscarCamada(p) {
      const els = p.els.filter(e => !e.classList.contains('marca'));
      clearTimeout(piscarCamada.t);
      document.querySelectorAll('.apostila .coment-pisca').forEach(e => e.classList.remove('coment-pisca'));
      els.forEach(e => { void e.offsetWidth; if (temConteudo([e])) e.classList.add('coment-pisca'); });
      PISCA_SOBRE = new Set(sobrePasso(p)); desenharMarcas(); PISCA_SOBRE = null;
      piscarCamada.t = setTimeout(() => document.querySelectorAll('.apostila .coment-pisca').forEach(e => e.classList.remove('coment-pisca')), 1800);
    }

    // --- botões de camada nos três modos ---
    // apresentação: mostram a camada seguinte/anterior; edição: levam o ponto de inserção para a âncora
    // seguinte/anterior; leitura: escolhem a camada seguinte/anterior, que pisca (e recebe o comentário)
    function navCamada(dir) {
      const modo = modoAtual();
      if (modo === 'aula') { if (dir > 0) prox(); else ant(); return; }
      const a = comAtual(), ps = a ? a.ps : comPassos(), n = ps.length, k = a ? a.k : 0;
      if (modo === 'leitura') {
        const nk = Math.max(0, Math.min(n, k + dir)); if (nk === k) return;
        COM.sel = nk ? elDoIndice(nk, ps) : null;
        if (nk) irCamada(COM.sel); else { window.scrollTo({ top: 0, behavior: 'smooth' }); comAtualizar(); }
        return;
      }
      // edição
      let t;
      if (dir > 0) t = k + 1;
      else { const f = CAMADA_SEL && doCodigo(CAMADA_SEL) ? CAMADA_SEL : ED.range && camadaNoCursor(ED.range), noInicio = !!f && k > 0 && ps[k - 1].els.includes(f) && !FERR.tipo; t = noInicio || FERR.tipo ? k - 1 : k; }
      if (t < 1 || t > n) return;
      const cab = ps[t - 1].els[0], anc = cab.querySelector(':scope > .ancora-camada');
      if (FERR.tipo) { FERR.camada = cab; FERR.sel = []; FERR.pendente = null; if (FERR.tipo === 'desenho') DS.bloco = blocoDaFerr(); mostrarFerr(); }
      const sec = cab.closest('section.pagina'); if (sec) sec.focus({ preventScroll: true });
      if (doCodigo(cab)) { if (FERR.tipo) { desenharMarcas(); atualizarBalao(); } else selecionarCodigo(cab); }   // camada do código: sem cursor, fica selecionada
      else { if (anc) cursorDepois(anc); else cursorEm(cab); lerCursor(); desenharMarcas(); }
      const r = cab.getBoundingClientRect();
      if (r.top < 110 || r.bottom > innerHeight - 140) window.scrollTo({ top: r.top + window.scrollY - innerHeight / 3, behavior: 'smooth' });
      comAtualizar();
    }
    ['ant', 'prox'].forEach((id, i) => { $(id).addEventListener('mousedown', e => e.preventDefault()); $(id).onclick = () => navCamada(i ? 1 : -1); });
    // setas: na leitura, ← e → andam pelas camadas; na edição, Alt+← e Alt+→
    document.addEventListener('keydown', ev => {
      if ((ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      const modo = modoAtual(), t = ev.target;
      if (modo === 'leitura' && !ev.altKey) { if (t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return; }
      else if (!(modo === 'edicao' && ev.altKey)) return;
      if (t.closest && t.closest('#caixa-coment, .painel-mini, #editor-eq')) return;
      ev.preventDefault(); ev.stopPropagation();
      navCamada(ev.key === 'ArrowRight' ? 1 : -1);
    }, true);
    // leitura: clicar no conteúdo escolhe a camada dele (as sobreposições não contam); pode piscar (opção do menu)
    const DESTACAR = { sim: true };
    try { DESTACAR.sim = localStorage.getItem('strata-destacar-clique') !== '0'; } catch (e) {}
    const marcarDestacar = () => $('mi-destacar').setAttribute('aria-checked', String(DESTACAR.sim));
    marcarDestacar();
    $('mi-destacar').onclick = () => { DESTACAR.sim = !DESTACAR.sim; marcarDestacar(); try { localStorage.setItem('strata-destacar-clique', DESTACAR.sim ? '1' : '0'); } catch (e) {} };
    document.addEventListener('click', ev => {
      if (modoAtual() !== 'leitura' || ev.button !== 0) return;
      const t = ev.target;
      if (!t.closest || !t.closest('.apostila section.pagina') || t.closest('a, button, input, textarea, select, iframe, video, .marca-coment')) return;
      const sel = getSelection(); if (sel.rangeCount && !sel.isCollapsed) return;   // selecionando texto
      const ps = comPassos();
      let f = null;
      for (let x = t.closest('.apostila .fragment'); x; x = x.parentElement && x.parentElement.closest('.apostila .fragment')) if (ps.some(p => p.els.includes(x))) { f = x; break; }
      const k = f ? indiceDe(f, ps) : 0;
      COM.sel = k > 0 ? elDoIndice(k, ps) : null;
      if (k > 0 && DESTACAR.sim) piscarCamada(ps[k - 1]);
      COM.el = null; comAtualizar();
    });
    function titulosPassos() {
      const modo = modoAtual();
      $('ant').title = modo === 'edicao' ? 'Ir para a âncora anterior' : modo === 'leitura' ? 'Camada anterior (destaca no texto)' : 'Camada anterior (←)';
      $('prox').title = modo === 'edicao' ? 'Ir para a próxima âncora' : modo === 'leitura' ? 'Próxima camada (destaca no texto)' : 'Próxima camada (→)';
    }

    // --- marquinhas na margem das camadas comentadas ---
    function comMarcas() {
      if (!COM_PRONTO) return;
      const caixa = $('marcas-coment'); caixa.innerHTML = '';
      const modo = modoAtual(), ps = comPassos();
      // camadas comentadas, com o lugar da marquinha (altura da 1ª linha da camada)
      const its = [];
      ps.forEach((p, i) => {
        const el = p.els[0];
        if (!temComent(el, ps)) return;
        if (modo === 'aula' && i >= AULA.k) return;   // na apresentação, só nas camadas já mostradas
        const sec = el.closest('section.pagina'); if (!sec) return;
        let r = null;
        for (const e of p.els) { const rs = [...e.getClientRects()].filter(x => x.width || x.height); if (rs.length) { r = rs[0]; break; } }
        if (!r) return;
        its.push({ el, k: i + 1, sec, y: r.top + window.scrollY + Math.min(r.height, 24) / 2 - 8 });
      });
      // camadas comentadas na mesma linha formam um grupo: uma marquinha com o número, e um balão com uma por camada
      const grupos = [];
      its.forEach(it => { const g = grupos[grupos.length - 1]; if (g && g[0].sec === it.sec && Math.abs(g[0].y - it.y) < 10) g.push(it); else grupos.push([it]); });
      const resumo = it => [comDoc(it.el, ps) && 'Documento: ' + comDoc(it.el, ps), COM.meus.get(it.el) && 'Você: ' + COM.meus.get(it.el), ...impDe(it.el).map(x => (x.nome || 'Sem nome') + ': ' + x.texto)].filter(Boolean);
      const alternar = el => { const a = comAtual(); if (COM.aberto && a && a.el === el) abrirCaixa(false); else abrirEm(el); };
      const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"></path></svg>';
      grupos.forEach(g => {
        const rs = g[0].sec.getBoundingClientRect();
        const b = document.createElement('button'); b.type = 'button'; b.className = 'marca-coment';
        b.innerHTML = ICONE + (g.length > 1 ? '<span class="mc-n">' + g.length + '</span>' : '');
        b.style.left = (rs.left + window.scrollX + 6) + 'px';
        b.style.top = g[0].y + 'px';
        b._els = g.map(it => it.el);
        b.addEventListener('mousedown', e => e.preventDefault());
        if (g.length === 1) {
          b.title = 'Camada ' + g[0].k + '\n' + resumo(g[0]).join('\n');
          b.setAttribute('aria-label', 'Comentários da camada ' + g[0].k);
          b.onclick = () => alternar(g[0].el);
        } else {
          b.setAttribute('aria-label', 'Comentários de ' + g.length + ' camadas nesta linha');
          const balao = document.createElement('div'); balao.className = 'balao-coment'; balao.hidden = true;
          g.forEach(it => {
            const o = document.createElement('button'); o.type = 'button';
            const t = resumo(it)[0] || '';
            o.innerHTML = '<b>Camada ' + it.k + '</b> <span>' + escH(t.replace(/\s+/g, ' ')) + '</span>';
            o.title = resumo(it).join('\n');
            o.addEventListener('mousedown', e => e.preventDefault());
            o.onclick = () => { balao.hidden = true; alternar(it.el); };
            balao.append(o);
          });
          balao.style.left = (rs.left + window.scrollX + 28) + 'px';
          balao.style.top = (g[0].y - 4) + 'px';
          let t = 0;
          const mostrar = () => { clearTimeout(t); balao.hidden = false; }, esconder = () => { clearTimeout(t); t = setTimeout(() => { balao.hidden = true; }, 350); };
          [b, balao].forEach(x => { x.addEventListener('mouseenter', mostrar); x.addEventListener('mouseleave', esconder); });
          b.onclick = mostrar;   // o balão fecha ao tirar o mouse
          caixa.append(balao);
        }
        caixa.append(b);
      });
      marcaAtual();
    }
    // enquanto a caixa mostra um comentário, a marquinha dele fica destacada
    function marcaAtual() {
      const a = COM.aberto && comAtual(), el = a && a.k ? a.el : null;
      document.querySelectorAll('#marcas-coment .marca-coment').forEach(b => b.classList.toggle('atual', !!el && b._els.includes(el)));
    }
    const desenharMarcasBase = desenharMarcas;
    desenharMarcas = function (...a) { const r = desenharMarcasBase.apply(this, a); clearTimeout(COM.tm); COM.tm = setTimeout(comMarcas, 60); return r; };
    window.addEventListener('resize', () => { clearTimeout(COM.tm); COM.tm = setTimeout(comMarcas, 120); });

    // --- painel de navegação ---
    function abaAtiva() { const b = document.querySelector('#pn-abas [aria-selected="true"]'); return b ? b.dataset.aba : 'sumario'; }
    function mostrarAba(aba) {
      document.querySelectorAll('#pn-abas [role="tab"]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.aba === aba)));
      document.querySelectorAll('#sumario .pn-aba').forEach(d => { d.hidden = d.dataset.aba !== aba; });
      try { localStorage.setItem('strata-painel-aba', aba); } catch (e) {}
      if (aba === 'comentarios') renderListaCom();
      if (aba === 'paginas') renderPaginas(true);
    }
    document.querySelectorAll('#pn-abas [role="tab"]').forEach(b => { b.onclick = () => mostrarAba(b.dataset.aba); });
    function comPainelAberto() { if (!COM_PRONTO) return; const a = abaAtiva(); if (a === 'comentarios') renderListaCom(); if (a === 'paginas') renderPaginas(true); }
    function comMontouSumario() {
      if (!COM_PRONTO) return;
      contarNoPainel();
      if (!document.body.classList.contains('sumario-aberto')) return;
      if (abaAtiva() === 'comentarios') renderListaCom();
      if (abaAtiva() === 'paginas') renderPaginas(false);
    }
    function comRedesenhar() { comAtualizar(); comMarcas(); contarNoPainel(); if (abaAtiva() === 'comentarios') renderListaCom(); }
    function contarNoPainel() {
      const ps = comPassos(); let n = 0;
      [mainEl(), ...ps.map(p => p.els[0])].forEach(el => { if (temComent(el, ps)) n++; });
      $('pn-n-coment').textContent = n ? ' ' + n : '';
    }
    $('pn-filtro').onchange = () => { COM.filtro = $('pn-filtro').value; renderListaCom(); };
    function renderListaCom() {
      const lista = $('pn-coment'), ps = comPassos(), f = COM.filtro;
      const blocos = [];
      [mainEl(), ...ps.map(p => p.els[0])].forEach((el, k) => {
        const ent = [];
        const d = comDoc(el, ps), m = COM.meus.get(el);
        if (d && (!f || f === 'doc')) ent.push(['doc', 'Documento', d]);
        if (m && (!f || f === 'meu')) ent.push(['meu', 'Você', m]);
        if (!f || f === 'imp') impDe(el).forEach(i => ent.push(['imp', i.nome || 'Sem nome', i.texto]));
        if (!ent.length) return;
        blocos.push('<div class="pn-c" data-k="' + k + '" tabindex="0" role="button"><div class="pn-c-cab"><b>' + escH(rotuloDe(k, ps)) + '</b> <span class="pn-c-desc">' + escH(descDe(k, ps)) + '</span></div>' +
          ent.map(([c, q, t]) => '<div class="pn-c-txt ' + c + '" title="' + escH(t) + '"><b>' + escH(q) + ':</b> ' + escH(t.replace(/\s+/g, ' ')) + '</div>').join('') + '</div>');
      });
      // de outras versões do documento (sem camada certa)
      const velhos = [];
      if (!f || f === 'meu') COM.meusOutras.forEach(x => velhos.push(['meu', 'Você', x]));
      if (!f || f === 'imp') COM.imp.forEach(fi => fi.itens.forEach(x => { if (!x.el && x.texto) velhos.push(['imp', fi.nome || 'Sem nome', x]); }));
      let html = blocos.join('');
      if (velhos.length) html += '<details class="pn-velhos"><summary>De outra versão do documento (' + velhos.length + ')</summary>' +
        velhos.map(([c, q, x]) => '<div class="pn-c velho"><div class="pn-c-cab"><b>' + (x.k ? 'Camada ' + x.k : 'Documento') + (x.pag ? ' · pág. ' + escH(x.pag) : '') + '</b> <span class="pn-c-desc">' + escH(x.desc || '') + '</span></div><div class="pn-c-txt ' + c + '"><b>' + escH(q) + ':</b> ' + escH(x.texto) + '</div></div>').join('') +
        (COM.meusOutras.length ? '<button type="button" class="pn-esquecer" data-o="meus">Apagar os meus de outras versões</button>' : '') + '</details>';
      if (COM.imp.length) html += '<div class="pn-imps"><div class="pn-imps-tit">Importados</div>' + COM.imp.map((fi, i) => '<div class="pn-imp"><span>' + escH(fi.nome || 'Sem nome') + ' · ' + fi.itens.filter(x => x.texto).length + (fi.versao === COM.versao ? '' : ' · outra versão') + '</span><button type="button" class="pn-tirar" data-i="' + i + '" title="Tirar estes comentários importados (o arquivo não muda)" aria-label="Tirar">×</button></div>').join('') + '</div>';
      if (!blocos.length && !velhos.length) html = '<p class="pn-vazio">' + (f ? 'Nenhum comentário deste tipo.' : 'Nenhum comentário. No modo apresentação, o botão de comentário fica ao lado do contador de camadas.') + '</p>' + (COM.imp.length ? html : '');
      lista.innerHTML = html;
      lista.querySelectorAll('.pn-c[data-k]').forEach(d => {
        const ir = () => abrirEm(elDoIndice(+d.dataset.k));
        d.onclick = ir; d.onkeydown = e => { if (e.key === 'Enter') ir(); };
      });
      lista.querySelectorAll('.pn-tirar').forEach(b => { b.onclick = () => { COM.imp.splice(+b.dataset.i, 1); persistirImp(); comRedesenhar(); }; });
      const esq = lista.querySelector('.pn-esquecer');
      if (esq) esq.onclick = () => { const g = lerLS(COM.chave, { versoes: {} }); Object.keys(g.versoes || {}).forEach(v => { if (v !== COM.versao) delete g.versoes[v]; }); gravarLS(COM.chave, g); COM.meusOutras = []; renderListaCom(); };
    }

    // --- páginas (com miniaturas opcionais) ---
    const PG = { n: -1, obs: null };
    try { $('pn-miniaturas').checked = localStorage.getItem('strata-miniaturas') === '1'; } catch (e) {}
    $('pn-miniaturas').onchange = () => { try { localStorage.setItem('strata-miniaturas', $('pn-miniaturas').checked ? '1' : '0'); } catch (e) {} renderPaginas(true); };
    function tituloPagina(sec) {
      const h = sec.querySelector('h1, h2, h3, .subtitulo, p');
      if (!h) return '';
      const c = h.cloneNode(true);
      c.querySelectorAll('mjx-container').forEach(m => m.replaceWith(m.dataset.tex || ''));
      c.querySelectorAll('.marca, .ancora-camada, [data-strata-temp]').forEach(m => m.remove());
      const t = c.textContent.replace(/[\s​]+/g, ' ').trim();
      return t.length > 60 ? t.slice(0, 58).replace(/\s+\S*$/, '') + '…' : t;
    }
    function renderPaginas(forcar) {
      const secs = [...document.querySelectorAll('.apostila section.pagina')];
      if (!forcar && secs.length === PG.n) return;   // enquanto se digita, só refaz se o número de páginas mudar
      PG.n = secs.length;
      const lista = $('pn-paginas'), mini = $('pn-miniaturas').checked;
      if (PG.obs) PG.obs.disconnect();
      lista.innerHTML = '';
      lista.classList.toggle('com-mini', mini);
      secs.forEach((sec, i) => {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = '#'; a.innerHTML = '<span class="pn-num">' + escH(paginaDe(sec.firstElementChild || sec) || i + 1) + '</span><span class="pn-tit">' + escH(tituloPagina(sec)) + '</span>';
        a.onclick = ev => { ev.preventDefault(); irPagina(sec); a.blur(); };
        if (mini) { const m = document.createElement('div'); m.className = 'pn-mini'; m._sec = sec; a.prepend(m); }
        li.append(a); lista.append(li);
      });
      if (mini) {
        PG.obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target._feita) { e.target._feita = true; miniatura(e.target); } }), { root: $('sumario'), rootMargin: '200px' });
        lista.querySelectorAll('.pn-mini').forEach(m => PG.obs.observe(m));
      }
    }
    function irPagina(sec) {
      if (emAula()) mostrarAte(sec, false);   // na apresentação: as camadas de antes da página
      const topo = document.body.classList.contains('editando') ? 110 : 30;
      window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - topo, behavior: 'smooth' });
      if (window.innerWidth < 1500) abrirSumario(false);
    }
    // miniatura = cópia da página reduzida, num shadow DOM (fora do alcance dos seletores do editor)
    function miniatura(host) {
      const sec = host._sec; if (!sec || !sec.isConnected) return;
      const W = sec.offsetWidth || 800, H = sec.offsetHeight || 1100, w = host.clientWidth || 200, s = w / W;
      host.style.height = Math.round(H * s) + 'px';
      const raiz = host.shadowRoot || host.attachShadow({ mode: 'open' });
      raiz.innerHTML = '';
      document.querySelectorAll('head link[rel="stylesheet"], head style').forEach(e => raiz.append(e.cloneNode(true)));
      // as letras das fórmulas (fontCache global) ficam num <svg> do documento, que o shadow DOM não enxerga
      { const fc = document.getElementById('MJX-SVG-global-cache'); if (fc) raiz.append(fc.cloneNode(true)); }
      const st = document.createElement('style');
      st.textContent = ':host{display:block;overflow:hidden;pointer-events:none}' +
        '.mini{transform-origin:0 0;transform:scale(' + s + ');width:' + W + 'px}' +
        '.mini .apostila{padding:0!important;margin:0!important;max-width:none!important}' +
        '.mini section.pagina{margin:0!important;box-shadow:none!important;width:' + W + 'px;max-width:none!important}' +
        (emAula() ? '.mini .fragment:not(.visivel){visibility:hidden}' : '');
      raiz.append(st);
      const d = document.createElement('div'); d.className = 'mini';
      const m = document.createElement('main'); m.className = 'apostila';
      const c = sec.cloneNode(true);
      c.removeAttribute('contenteditable'); c.removeAttribute('id');
      c.querySelectorAll('.ancora-camada, .alca-marca, [contenteditable]').forEach(x => { if (x.matches('[contenteditable]')) x.removeAttribute('contenteditable'); else x.remove(); });
      m.append(c); d.append(m); raiz.append(d);
    }

    // --- enviar (arquivo ou texto) ---
    function itensMeus() {
      const ps = comPassos(), r = [];
      COM.meus.forEach((texto, el) => { const k = indiceDe(el, ps); if (k >= 0 && texto) r.push({ k, pag: paginaDe(k ? el : null), desc: descDe(k, ps), texto }); });
      return r.sort((a, b) => a.k - b.k);
    }
    const nomeDoc = () => (decodeURIComponent(location.pathname.split('/').pop() || '').replace(/\.html?$/i, '') || 'documento');
    function abrirEnviar() {
      const it = itensMeus();
      $('pe-info').textContent = it.length
        ? (it.length === 1 ? '1 comentário seu' : it.length + ' comentários seus') + ' nesta versão do documento. O arquivo abre no navegador; o professor o importa pelo menu ☰.'
        : 'Você ainda não comentou nenhuma camada nesta versão do documento. No modo apresentação, use o botão de comentário ao lado do contador.';
      $('pe-nome').value = COM.nome || '';
      $('pe-baixar').disabled = $('pe-copiar').disabled = !it.length;
      $('painel-enviar').hidden = false;
      (it.length ? $('pe-nome') : $('pe-fechar')).focus();
    }
    const fecharEnviar = () => { $('painel-enviar').hidden = true; };
    function lembrarNome() {
      COM.nome = $('pe-nome').value.trim();
      const g = lerLS(COM.chave, { versoes: {} }); g.nome = COM.nome; gravarLS(COM.chave, g);
    }
    function textoComentarios(it) {
      const t = document.title || nomeDoc();
      return 'Comentários sobre "' + t + '"' + (COM.nome ? ', de ' + COM.nome : '') + '\n\n' +
        it.map(x => (x.k ? 'Camada ' + x.k + (x.pag ? ', pág. ' + x.pag : '') : 'Documento') + (x.k ? ' (' + x.desc + ')' : '') + ':\n' + x.texto).join('\n\n') + '\n';
    }
    function arquivoComentarios(it) {
      const t = document.title || nomeDoc(), quando = new Date();
      const dados = { strata: 'comentarios', versao_formato: 1, documento: t, arquivo: nomeDoc(), versao: COM.versao, nome: COM.nome, data: quando.toISOString(), itens: it };
      const json = JSON.stringify(dados, null, 1).replace(/</g, '\\u003c');
      return '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>Comentários · ' + escH(t) + (COM.nome ? ' · ' + escH(COM.nome) : '') + '</title>\n' +
        '<style>body{font:16px/1.5 system-ui,sans-serif;max-width:46em;margin:2em auto;padding:0 1em;color:#222}h1{font-size:1.35em}.dica{color:#777;font-size:.9em}ol{padding-left:1.4em}li{margin:0 0 1.1em}li i{color:#777}li p{margin:.3em 0 0;white-space:pre-wrap}</style>\n</head>\n<body>\n' +
        '<h1>Comentários sobre “' + escH(t) + '”</h1>\n<p>' + (COM.nome ? 'De <b>' + escH(COM.nome) + '</b>, ' : '') + quando.toLocaleString('pt-BR') + '.</p>\n' +
        '<p class="dica">Para ver estes comentários nas camadas, abra o documento no Strata Studio e use o menu ☰ → Importar comentários…</p>\n<ol>\n' +
        it.map(x => '<li><b>' + (x.k ? 'Camada ' + x.k + (x.pag ? ', pág. ' + escH(x.pag) : '') : 'Documento') + '</b>' + (x.k ? ' <i>(' + escH(x.desc) + ')</i>' : '') + '<p>' + escH(x.texto) + '</p></li>').join('\n') +
        '\n</ol>\n<script type="application/json" id="strata-comentarios">\n' + json + '\n<\/script>\n</body>\n</html>\n';
    }
    $('pe-baixar').onclick = () => {
      lembrarNome(); const it = itensMeus(); if (!it.length) return;
      const slug = x => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '');
      marcarEnviado();
      baixar(arquivoComentarios(it), 'comentarios-' + slug(nomeDoc()) + (COM.nome ? '-' + slug(COM.nome) : '') + '.html');
      fecharEnviar(); avisar('Arquivo de comentários baixado ✓');
    };
    $('pe-copiar').onclick = async () => {
      lembrarNome(); const t = textoComentarios(itensMeus());
      try { await navigator.clipboard.writeText(t); marcarEnviado(); avisar('Comentários copiados ✓'); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('data-strata-temp', ''); ta.style.cssText = 'position:fixed;opacity:0';
        document.body.append(ta); ta.select(); try { document.execCommand('copy'); marcarEnviado(); avisar('Comentários copiados ✓'); } catch (e2) { avisar('Não foi possível copiar'); } ta.remove();
      }
    };
    $('pe-fechar').onclick = fecharEnviar;
    $('pe-nome').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); $('pe-baixar').click(); } else if (e.key === 'Escape') { e.preventDefault(); fecharEnviar(); } });
    [$('mi-enviar'), $('b-enviar-com')].forEach(b => { b.onclick = abrirEnviar; });
    // comentários ainda não enviados: o botão de enviar aparece no canto (como o de salvar)
    const assinaturaMeus = it => JSON.stringify(it.map(x => [x.k, x.texto]));
    function atualizarPendente() {
      const it = itensMeus(), e = lerLS(COM.chave, { versoes: {} }).enviado;
      const pend = it.length > 0 && !(e && e.versao === COM.versao && e.ass === assinaturaMeus(it));
      // o botão fica enquanto houver comentários seus; laranja enquanto houver algo não enviado, apagado depois
      document.body.classList.toggle('com-meus', it.length > 0);
      document.body.classList.toggle('com-pendente', pend);
      $('b-enviar-com').querySelector('.be-n').textContent = pend ? it.length : '';
      $('b-enviar-com').title = pend ? 'Há comentários seus ainda não enviados: clique para enviar ao professor ou autor' : 'Seus comentários já foram enviados (ou copiados). Clique para enviar de novo';
    }
    function marcarEnviado() {
      const g = lerLS(COM.chave, { versoes: {} }); g.enviado = { versao: COM.versao, ass: assinaturaMeus(itensMeus()) }; gravarLS(COM.chave, g);
      atualizarPendente();
    }

    // --- importar ---
    [$('mi-importar'), $('pn-importar')].forEach(b => { b.onclick = () => { $('imp-arquivo').value = ''; $('imp-arquivo').click(); }; });
    $('imp-arquivo').onchange = async () => {
      const arqs = [...$('imp-arquivo').files]; if (!arqs.length) return;
      let n = 0, outra = 0, ruins = 0;
      for (const a of arqs) {
        let d = null;
        try {
          const t = await a.text();
          if (/^\s*\{/.test(t)) d = JSON.parse(t);
          else { const s = new DOMParser().parseFromString(t, 'text/html').getElementById('strata-comentarios'); d = s && JSON.parse(s.textContent); }
        } catch (e) { d = null; }
        if (!d || d.strata !== 'comentarios' || !Array.isArray(d.itens)) { ruins++; continue; }
        const f = { nome: String(d.nome || ''), data: String(d.data || ''), versao: String(d.versao || ''), itens: d.itens.filter(x => x && typeof x.texto === 'string').map(x => ({ k: +x.k || 0, pag: String(x.pag || ''), desc: String(x.desc || ''), texto: x.texto })) };
        const i = COM.imp.findIndex(g => g.nome === f.nome && g.versao === f.versao);   // o mesmo leitor de novo: troca pelo mais novo
        if (i >= 0) { if ((COM.imp[i].data || '') <= f.data) COM.imp[i] = f; } else COM.imp.push(f);
        n += f.itens.length; if (f.versao !== COM.versao) outra++;
      }
      resolverImp(comPassos()); persistirImp();
      abrirSumario(true); mostrarAba('comentarios'); comRedesenhar();
      avisar(n ? n + (n === 1 ? ' comentário importado' : ' comentários importados') + (outra ? ' (' + outra + (outra === 1 ? ' arquivo' : ' arquivos') + ' de outra versão do documento)' : '') : ruins ? 'Arquivo sem comentários do Strata' : 'Nenhum comentário', 4000);
    };

    carregarCom();
    COM_PRONTO = true;
    contarNoPainel(); atualizarPendente();
    (() => { let a = null; try { a = localStorage.getItem('strata-painel-aba'); } catch (e) {} if (a && a !== 'sumario') mostrarAba(a); })();

    if (MODO_AULA) mudarModo('aula', true);
    else if (!LEITOR && (new URLSearchParams(location.search).has('editar') || new URLSearchParams(location.search).has('novo'))) mudarModo('edicao', true);
    else mudarModo('leitura', true);
    // documento importado de um .md: ainda não foi salvo; avisa o que não tinha equivalente no Strata
    if (IMPORTADO) {
      sujo(true);
      const av = IMPORTADO.avisos;
      setTimeout(() => avisar(av.length ? 'Markdown importado. Sem equivalente no Strata: ' + av.join('; ') + '.' : 'Markdown importado: uma camada por parágrafo. Salve para guardar o arquivo.', av.length ? 15000 : 5000), 600);
      if (av.length) console.info('[strata] importar Markdown:\n- ' + av.join('\n- '));
    }

    mathjaxCarregado.then(() => MathJax.startup.promise).then(() => MathJax.typesetPromise()).then(guardarTex).then(montarSumario).then(() => desenharMarcas()).then(() => setTimeout(oferecerRascunho, 300));

    // tutorial guiado: já embutido (arquivo offline) ou carregado de junto do strata.js
    if (Strata.tutorialPedido) {
      if (Strata.tutorial) Strata.tutorial();
      else if (Strata.base) { const s = document.createElement('script'); s.src = Strata.base + 'strata-tutorial.js'; s.setAttribute('data-strata-temp', ''); document.head.appendChild(s); }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
