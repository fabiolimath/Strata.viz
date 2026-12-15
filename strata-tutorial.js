/*!
 * Strata.viz — tutorial guiado (10 passos) para quem abre o Strata pela primeira vez
 * https://github.com/fabiolimath/Strata.viz · Licença MIT · (c) 2026 Fabio Lima
 *
 * Carregado pelo strata.js só quando o endereço tem ?tutorial (o botão "Iniciar Tutorial" do
 * site abre exemplos/exemplo3.html?aula&tutorial). Não muda o documento: tudo o que põe na
 * página tem data-strata-temp e só usa os botões da interface, como a pessoa usaria.
 * Serve para qualquer documento com camadas (a camada escolhida no passo 3 é a 4ª, ou a última).
 */
(function () {
  const Strata = window.Strata;
  if (!Strata || Strata.tutorial) return;

  const $ = id => document.getElementById(id);
  const COMENTARIO = 'Não entendi esse ponto';
  const NOME = 'Aluno Fulano';
  const T = { passo: -1, el: null, anel: null, fundo: null, alvo: null, raf: 0, limpar: [], comentado: false };

  // ---------- estilos (a interface do tutorial fica acima de tudo, inclusive dos painéis) ----------
  const CSS = `
#strata-tut-anel { position: fixed; z-index: 2147483000; pointer-events: none; border: 3px solid #ff8000; border-radius: 9px;
  box-shadow: 0 0 0 4px rgba(255,128,0,.25); animation: strata-tut-pulso 1.4s ease-in-out infinite; transition: all .2s; }
@keyframes strata-tut-pulso { 50% { box-shadow: 0 0 0 9px rgba(255,128,0,.08); } }
#strata-tut-fundo { position: fixed; inset: 0; z-index: 2147482999; background: rgba(20,22,28,.35); }
#strata-tut { position: fixed; z-index: 2147483001; width: 340px; max-width: calc(100vw - 24px); box-sizing: border-box;
  background: #fff; color: #222; border: 1px solid #e0e0e0; border-top: 4px solid #ff8000; border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0,0,0,.22); padding: 14px 16px 12px; font: 15px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
#strata-tut.centro { width: 420px; }
#strata-tut .tut-n { font-size: 12px; font-weight: 700; color: #c25e00; letter-spacing: .03em; text-transform: uppercase; margin-bottom: 2px; }
#strata-tut h3 { margin: 0 0 6px; font-size: 17px; line-height: 1.3; }
#strata-tut p { margin: 0 0 8px; }
#strata-tut .tut-dica { font-size: 13px; color: #666; }
#strata-tut .tut-conta { font-weight: 700; color: #c25e00; }
#strata-tut kbd { font: 12px ui-monospace, monospace; border: 1px solid #ccc; border-bottom-width: 2px; border-radius: 4px; padding: 0 4px; background: #f6f6f6; }
#strata-tut .tut-bts { display: flex; gap: 8px; justify-content: flex-end; align-items: center; margin-top: 10px; }
#strata-tut .tut-bts .tut-vao { flex: 1; }
#strata-tut button { font: 600 14px system-ui, sans-serif; border-radius: 6px; padding: 6px 14px; cursor: pointer; border: 1px solid #ccc; background: #f7f7f7; color: #333; }
#strata-tut button.tut-prim { background: #ff8000; border-color: #ff8000; color: #fff; }
#strata-tut button.tut-prim:disabled { opacity: .45; cursor: default; }
#strata-tut button.tut-prim.pronto { animation: strata-tut-pulso 1.4s ease-in-out infinite; }
#strata-tut button:focus-visible { outline: 2px solid #ff8000; outline-offset: 2px; }
html.strata-escuro #strata-tut { background: #24262c; color: #e8e8ea; border-color: #3a3d45; border-top-color: #ff9a3c; }
html.strata-escuro #strata-tut .tut-n, html.strata-escuro #strata-tut .tut-conta { color: #ff9a3c; }
html.strata-escuro #strata-tut .tut-dica { color: #a8abb3; }
html.strata-escuro #strata-tut button { background: #31343b; border-color: #4a4e57; color: #e8e8ea; }
html.strata-escuro #strata-tut button.tut-prim { background: #ff9a3c; border-color: #ff9a3c; color: #1a1c21; }
html.strata-escuro #strata-tut kbd { background: #31343b; border-color: #4a4e57; }
html.strata-escuro #strata-tut-anel { border-color: #ff9a3c; }
@media (prefers-reduced-motion: reduce) { #strata-tut-anel, #strata-tut button.tut-prim.pronto { animation: none; } }
`;

  // ---------- utilidades ----------
  const modo = () => document.body.classList.contains('editando') ? 'edicao' : document.body.classList.contains('aula') ? 'aula' : 'leitura';
  const visivel = el => !!el && el.isConnected && !el.hidden && el.getClientRects().length > 0;
  const kAtual = () => { const m = /^(\d+)\s*\/\s*(\d+)/.exec(($('contador') || {}).textContent || ''); return m ? [+m[1], +m[2]] : [0, 0]; };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  // um clique de verdade no botão da interface (como o da pessoa)
  const clicar = id => { const b = $(id); if (b) b.click(); };
  // escuta, até o fim do passo, um clique num dos botões
  function aoClicar(ids, fn) {
    const h = ev => { const t = ev.target.closest && ev.target.closest(ids.map(i => '#' + i).join(',')); if (t) setTimeout(() => fn(t.id), 0); };
    document.addEventListener('click', h, true);
    T.limpar.push(() => document.removeEventListener('click', h, true));
  }
  function depois(ms, fn) { const t = setTimeout(fn, ms); T.limpar.push(() => clearTimeout(t)); }
  function preencher(el, texto) {
    if (!el) return;
    el.value = texto;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ---------- balão, anel e fundo ----------
  function montar() {
    if (!$('strata-tut-css')) {
      const st = document.createElement('style'); st.id = 'strata-tut-css'; st.setAttribute('data-strata-temp', ''); st.textContent = CSS;
      document.head.appendChild(st);
    }
    T.el = document.createElement('div'); T.el.id = 'strata-tut'; T.el.setAttribute('data-strata-temp', '');
    T.el.setAttribute('role', 'dialog'); T.el.setAttribute('aria-live', 'polite');
    // os cliques no balão não tiram o cursor do texto nem contam como clique no documento
    T.el.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
    T.el.addEventListener('keydown', e => e.stopPropagation());
    T.anel = document.createElement('div'); T.anel.id = 'strata-tut-anel'; T.anel.setAttribute('data-strata-temp', ''); T.anel.hidden = true;
    document.body.append(T.anel, T.el);
    const seguir = () => { posicionar(); T.raf = requestAnimationFrame(seguir); };
    T.raf = requestAnimationFrame(seguir);
  }
  function fundo(sim) {
    if (sim && !T.fundo) { T.fundo = document.createElement('div'); T.fundo.id = 'strata-tut-fundo'; T.fundo.setAttribute('data-strata-temp', ''); document.body.insertBefore(T.fundo, T.el); }
    if (!sim && T.fundo) { T.fundo.remove(); T.fundo = null; }
  }
  // o anel segue o alvo e o balão fica ao lado dele (à esquerda, acima, abaixo ou à direita, onde couber)
  function posicionar() {
    if (!T.el) return;
    const alvo = typeof T.alvo === 'function' ? T.alvo() : T.alvo;
    const W = innerWidth, H = innerHeight, b = T.el.getBoundingClientRect(), m = 12;
    if (!visivel(alvo)) {
      T.anel.hidden = true;
      T.el.classList.add('centro');
      T.el.style.left = Math.max(m, (W - b.width) / 2) + 'px'; T.el.style.top = Math.max(m, (H - b.height) / 2) + 'px';
      return;
    }
    T.el.classList.remove('centro');
    const r = alvo.getBoundingClientRect(), f = 5;
    T.anel.hidden = false;
    Object.assign(T.anel.style, { left: (r.left - f) + 'px', top: (r.top - f) + 'px', width: (r.width + 2 * f) + 'px', height: (r.height + 2 * f) + 'px' });
    const g = 18, opc = [
      [r.left - g - b.width, r.top + r.height / 2 - b.height / 2],    // à esquerda
      [r.left + r.width / 2 - b.width / 2, r.top - g - b.height],     // acima
      [r.left + r.width / 2 - b.width / 2, r.bottom + g],             // abaixo
      [r.right + g, r.top + r.height / 2 - b.height / 2],             // à direita
    ];
    const cabe = ([x, y]) => x >= m && y >= m && x + b.width <= W - m && y + b.height <= H - m;
    let [x, y] = opc.find(cabe) || opc[0];
    x = Math.min(Math.max(m, x), W - m - b.width); y = Math.min(Math.max(m, y), H - m - b.height);
    T.el.style.left = x + 'px'; T.el.style.top = y + 'px';
  }
  function mostrar({ n, titulo, texto, dica, alvo, proximo = 'Próximo', sair = 'Sair', comFundo = false }) {
    T.alvo = alvo || null;
    fundo(comFundo);
    T.el.innerHTML = (n ? '<div class="tut-n">Passo ' + n + ' de 10</div>' : '') + '<h3>' + titulo + '</h3>' + texto +
      (dica ? '<p class="tut-dica">' + dica + '</p>' : '') +
      '<div class="tut-bts">' + (sair ? '<button type="button" class="tut-sair">' + sair + '</button>' : '') + '<span class="tut-vao"></span>' +
      '<button type="button" class="tut-prim tut-prox">' + proximo + '</button></div>';
    posicionar();
    return { prox: T.el.querySelector('.tut-prox'), sair: T.el.querySelector('.tut-sair') };
  }
  function encerrar() {
    T.limpar.forEach(f => f()); T.limpar = [];
    cancelAnimationFrame(T.raf);
    fundo(false);
    if (T.el) T.el.remove(); if (T.anel) T.anel.remove();
    T.el = T.anel = null; T.passo = -1;
    tirarComentario();
  }

  // o comentário de exemplo do passo 5 não fica no navegador de quem fez o tutorial (se não foi mudado):
  // apaga-se pela própria caixa, na camada escolhida, ainda no modo leitura
  function tirarComentario() {
    if (!T.comentado) return;
    T.comentado = false;
    if (modo() !== 'leitura') return;
    const aberta = !$('caixa-coment').hidden;
    if (!aberta) clicar('b-coment');
    const ta = $('cc-texto');
    if (ta && ta.value.trim() === COMENTARIO) preencher(ta, '');
    if (!aberta) clicar('cc-fechar');
  }

  // ---------- os passos ----------
  const PASSOS = [];
  function ir(i) {
    T.limpar.forEach(f => f()); T.limpar = [];
    if (i >= PASSOS.length) return encerrar();
    T.passo = i;
    PASSOS[i]();
  }
  // passo comum: Próximo (e, se for o caso, o clique no botão mostrado) leva ao seguinte
  function passo(opts, { botoes = [], acaoProximo } = {}) {
    const i = T.passo, el = mostrar(opts);
    let foi = false;
    const seguir = (porProximo) => { if (foi || T.passo !== i) return; foi = true; if (porProximo && acaoProximo) acaoProximo(); ir(i + 1); };
    el.prox.onclick = () => seguir(true);
    if (el.sair) el.sair.onclick = encerrar;
    if (botoes.length) aoClicar(botoes, () => seguir(false));
    return el;
  }

  // 1. botões de camada (modo apresentação)
  PASSOS.push(() => {
    if (modo() !== 'aula') clicar('m-aula');
    let vistos = 0, ultimo = kAtual()[0];
    const conta = () => '<span class="tut-conta">' + Math.min(vistos, 3) + ' de 3</span>';
    const el = passo({
      n: 1, titulo: 'Passe as camadas', alvo: () => $('passos'),
      texto: '<p>Este documento está no <b>modo apresentação</b>: o texto aparece aos poucos, em <b>camadas</b>, como uma explicação escrita no quadro, linha por linha.</p>' +
        '<p>Clique pelo menos <b>3 vezes</b> em <b>▶</b> (próxima camada) e veja o texto se revelar. O <b>◀</b> volta uma camada.</p>',
      dica: 'No teclado, <kbd>→</kbd> e <kbd>←</kbd> fazem o mesmo. Camadas vistas: ' + conta(),
    });
    el.prox.disabled = true;
    const obs = new MutationObserver(() => {
      const k = kAtual()[0];
      if (k > ultimo) vistos += k - ultimo;
      ultimo = k;
      const c = T.el && T.el.querySelector('.tut-conta'); if (c) c.outerHTML = conta();
      if (vistos >= 3) { el.prox.disabled = false; el.prox.classList.add('pronto'); }
    });
    obs.observe($('contador'), { childList: true, characterData: true, subtree: true });
    T.limpar.push(() => obs.disconnect());
  });

  // 2. modo leitura
  PASSOS.push(() => passo({
    n: 2, titulo: 'O mesmo documento, para ler', alvo: () => $('m-leitura'),
    texto: '<p>Esta coluna troca de modo sem recarregar a página. O livro aberto é o <b>modo leitura</b>: o documento inteiro como um texto corrido, para estudar no seu ritmo.</p>' +
      '<p>Clique no livro para entrar no modo leitura.</p>',
  }, { botoes: ['m-leitura'], acaoProximo: () => { if (modo() !== 'leitura') clicar('m-leitura'); } }));

  // 3. escolher uma camada no modo leitura (a 4ª é escolhida sozinha, depois de alguns segundos)
  PASSOS.push(() => {
    passo({
      n: 3, titulo: 'Escolha uma camada', alvo: () => $('passos'),
      texto: '<p>No modo leitura tudo fica à vista, mas as camadas continuam lá. Clique em qualquer trecho do texto para <b>escolher a camada</b> dele: ela pisca, e o contador mostra o número dela.</p>' +
        '<p class="tut-auto">Em instantes eu escolho a <b>camada 4</b> para você ver como é…</p>',
      dica: 'As setas <b>◀ ▶</b> aqui embaixo também andam pelas camadas no modo leitura. Experimente escolher outra camada e depois clique em Próximo.',
    });
    depois(2500, async () => {
      const i = T.passo, [k0, n] = kAtual(), alvo = Math.min(4, n);
      if (!n) return;
      const d = alvo - k0;
      for (let j = 0; j < Math.abs(d) && T.passo === i; j++) { clicar(d > 0 ? 'prox' : 'ant'); await espera(140); }
      const a = T.el && T.el.querySelector('.tut-auto');
      if (a && T.passo === i) a.innerHTML = 'Pronto: escolhi a <b>camada ' + alvo + '</b>, que piscou no texto. Agora escolha você uma camada.';
    });
  });

  // 4. botão de comentário
  PASSOS.push(() => passo({
    n: 4, titulo: 'Comente uma camada', alvo: () => $('b-coment'),
    texto: '<p>Cada camada pode receber um <b>comentário</b>: uma dúvida, uma observação, uma correção. Este botão abre o comentário da camada escolhida (fica laranja quando a camada já tem um).</p>' +
      '<p>Clique no balão para abrir o comentário.</p>',
  }, { botoes: ['b-coment'], acaoProximo: () => { if ($('caixa-coment').hidden) clicar('b-coment'); } }));

  // 5. caixa do comentário, já com uma dúvida escrita
  PASSOS.push(() => {
    if ($('caixa-coment').hidden) clicar('b-coment');
    const ta = $('cc-texto');
    if (ta && !ta.value.trim()) { preencher(ta, COMENTARIO); T.comentado = true; }
    passo({
      n: 5, titulo: 'Escreva e feche', alvo: () => $('cc-fechar'),
      texto: '<p>Escrevi uma dúvida de exemplo: <i>“' + COMENTARIO + '”</i>. Você pode mudar o texto à vontade.</p>' +
        '<p>O comentário fica guardado <b>só neste navegador</b>, preso à camada. Feche a caixa no <b>×</b> destacado.</p>',
      dica: 'A tecla <kbd>Esc</kbd> também fecha a caixa.',
    }, { botoes: ['cc-fechar'], acaoProximo: () => { if (!$('caixa-coment').hidden) clicar('cc-fechar'); } });
  });

  // 6. botão de enviar comentários (aparece quando há comentários não enviados)
  PASSOS.push(() => passo({
    n: 6, titulo: 'Envie os comentários', alvo: () => $('b-enviar-com'),
    texto: '<p>Quando há comentários seus ainda não enviados, aparece este <b>botão laranja</b>, com o número deles. É por ele que os comentários chegam ao professor ou ao autor do documento.</p>' +
      '<p>Clique no botão de enviar.</p>',
  }, { botoes: ['b-enviar-com'], acaoProximo: () => { if ($('painel-enviar').hidden) clicar('b-enviar-com'); } }));

  // 7. diálogo de envio, com o nome preenchido
  PASSOS.push(() => {
    if ($('painel-enviar').hidden) clicar('b-enviar-com');
    const nome = $('pe-nome');
    if (nome && !nome.value.trim()) preencher(nome, NOME);
    passo({
      n: 7, titulo: 'Seu nome e a forma de envio', alvo: () => $('painel-enviar'),
      texto: '<p>Preenchi o nome com <i>“' + NOME + '”</i>. Depois é só escolher: <b>Baixar arquivo</b> gera um arquivo pequeno com os comentários, que o professor importa pelo menu ☰ e vê em cada camada; <b>Copiar texto</b> é para colar num e-mail, fórum ou chat.</p>' +
        '<p>Clique em qualquer botão do diálogo.</p>',
      dica: 'Não há servidor: nada sai do seu navegador até você baixar ou copiar.',
    }, { botoes: ['pe-fechar', 'pe-copiar', 'pe-baixar'], acaoProximo: () => { if (!$('painel-enviar').hidden) clicar('pe-fechar'); } });
  });

  // 8. modo edição
  PASSOS.push(() => {
    if (!$('painel-enviar').hidden) clicar('pe-fechar');
    tirarComentario();   // ainda no modo leitura: o comentário de exemplo não fica para trás
    passo({
      n: 8, titulo: 'Agora, escrever', alvo: () => $('m-edicao'),
      texto: '<p>O lápis abre o <b>modo edição</b>: aqui você escreve o documento, com texto e fórmulas em LaTeX, e decide em que ordem cada parte aparece na apresentação.</p>' +
        '<p>Clique no lápis.</p>',
      dica: 'Atalho: <kbd>Ctrl</kbd>+<kbd>\\</kbd> liga e desliga a edição.',
    }, { botoes: ['m-edicao'], acaoProximo: () => { if (modo() !== 'edicao') clicar('m-edicao'); } });
  });

  // 9. o olho (âncoras)
  PASSOS.push(() => {
    if (modo() !== 'edicao') clicar('m-edicao');
    passo({
      n: 9, titulo: 'Onde começa cada camada', alvo: () => $('b-olho'),
      texto: '<p>Na edição, o começo de cada camada é marcado no texto por uma <b>âncora</b>: uma linha fina, que mostra o número da camada quando o cursor passa por ela.</p>' +
        '<p>O <b>olho</b> mostra ou esconde as âncoras, para ver o texto limpo. Clique nele (e de novo, se quiser).</p>',
      dica: 'Atalho: <kbd>Ctrl</kbd>+<kbd>Q</kbd>.',
    }, { botoes: ['b-olho'] });
  });

  // 10. inserir camada; fim, no modo edição
  PASSOS.push(() => {
    if (modo() !== 'edicao') clicar('m-edicao');
    passo({
      n: 10, titulo: 'Crie as suas camadas', alvo: () => $('b-camada'), proximo: 'Concluir', sair: null,
      texto: '<p>Este botão <b>insere uma camada</b> no ponto do cursor: dali em diante, o texto entra num passo novo da apresentação. Clicado sobre uma âncora, ele a remove e junta a camada à anterior.</p>' +
        '<p>Fora as camadas, o Strata é um <b>editor de texto convencional</b>: títulos, listas, negrito, tabelas, imagens e fórmulas, pela barra lá em cima. Bom trabalho!</p>',
      dica: 'Atalho: <kbd>Alt</kbd>+<kbd>C</kbd>. Todas as opções estão no Manual de uso, no site do Strata.',
    });
  });

  // ---------- início: o diálogo que pergunta se a pessoa quer o tutorial ----------
  Strata.tutorial = function () {
    if (T.el || !$('passos')) return;
    montar();
    const el = mostrar({
      titulo: 'Primeira vez no Strata?',
      texto: '<p>Este é um documento de exemplo, aberto no <b>modo apresentação</b>. Quer um tutorial rápido, em 10 passos, para aprender a passar as camadas, comentar e começar a escrever?</p>',
      proximo: 'Ver o tutorial', sair: 'Agora não', comFundo: true,
    });
    el.prox.onclick = () => ir(0);
    el.sair.onclick = encerrar;
    el.prox.focus({ preventScroll: true });
  };
  // carregado depois da interface (pelo strata.js): começa já
  if (Strata.tutorialPedido && $('passos')) Strata.tutorial();
})();
