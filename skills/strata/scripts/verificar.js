#!/usr/bin/env node
// Verifica um documento do Strata.viz num Chromium sem tela (Playwright) e,
// com --salvar, grava a versão que o próprio editor produz (Ctrl+S).
//
//   node verificar.js documento.html [--salvar saida.html] [--mathjax pasta/es5]
//
// --mathjax: pasta local com o tex-svg.js do MathJax 3.2.2 (npm pack mathjax@3.2.2),
// para quando a rede não alcança o cdn.jsdelivr.net.
// Sai com código 1 se houver algum problema.
const { chromium } = require('playwright');
const path = require('path');

const args = process.argv.slice(2);
const opc = n => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const salvar = opc('--salvar'), mathjax = opc('--mathjax');
const arq = args[0];
if (!arq) { console.error('uso: node verificar.js documento.html [--salvar saida.html] [--mathjax pasta]'); process.exit(2); }
const url = 'file://' + path.resolve(arq);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ acceptDownloads: true, viewport: { width: 1200, height: 900 } });
  const erros = [];
  p.on('pageerror', e => erros.push('erro de script: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
  await p.addInitScript(() => { delete window.showSaveFilePicker; });   // Ctrl+S baixa o arquivo
  if (mathjax) await p.route('https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/**',
    r => r.fulfill({ path: path.join(mathjax, r.request().url().split('/es5/')[1].split('?')[0]) }));

  await p.goto(url + '?aula');
  await p.waitForFunction(() => window.MathJax && MathJax.startup && MathJax.startup.promise, null, { timeout: 20000 });
  await p.evaluate(() => MathJax.startup.promise);
  await p.waitForTimeout(800);

  const r = await p.evaluate(() => {
    const ap = document.querySelector('main.apostila'), q = s => [...ap.querySelectorAll(s)];
    const prob = [];
    if (!ap) return { prob: ['sem <main class="apostila">'] };
    const cont = (document.getElementById('contador') || {}).textContent || '';
    const m = cont.match(/(\d+)\s*\/\s*(\d+)/);
    // marcações: cada nome precisa de um termo (\mk{nome}{...} na fórmula ou data-mk no texto)
    q('span.marca[data-marca]').forEach(s => s.dataset.marca.split(/\s+/).forEach(n => {
      if (!ap.querySelector('svg .mk-' + n + ', [data-mk="' + n + '"]')) prob.push('marcação sem termo: ' + n);
    }));
    q('span.marca').forEach(s => { if (!s.parentElement.closest('.fragment')) prob.push('sobreposição fora de camada: ' + s.outerHTML.slice(0, 90)); });
    q('[data-junto]:not(.fragment)').forEach(e => prob.push('data-junto sem class="fragment" (não vira camada): <' + e.tagName.toLowerCase() + '> ' + e.textContent.trim().slice(0, 50)));
    q('a.ref').forEach(a => { if (/\?\?/.test(a.textContent)) prob.push('referência sem destino: ' + a.getAttribute('href')); });
    q('mjx-merror, mjx-container [data-mjx-error]').forEach(e => prob.push('fórmula com erro: ' + (e.getAttribute('data-mjx-error') || e.textContent).slice(0, 90)));
    q('.caixa').forEach(() => prob.push('div.caixa é legado: use div.ambiente'));
    const ids = {}; q('[id]').forEach(e => { if (ids[e.id]) prob.push('id repetido: ' + e.id); ids[e.id] = 1; });
    // conteúdo que aparece antes da 1ª camada (fora de qualquer .fragment)
    const fora = q('section.pagina > *:not(.fragment):not(.rodape):not(.notas-rodape)')
      .filter(e => !e.querySelector('.fragment') && e.textContent.trim()).map(e => e.textContent.trim().slice(0, 50));
    return { camadas: m ? +m[2] : null, paginas: q('section.pagina').length, prob, fora };
  });

  let sai = 0;
  console.log('páginas:', r.paginas, '· camadas:', r.camadas);
  if (r.fora && r.fora.length) console.log('fora de camada (aparece desde o início):\n  ' + r.fora.join('\n  '));
  const todos = [...new Set([...erros, ...(r.prob || [])])];
  if (todos.length) { sai = 1; console.log('PROBLEMAS:\n  ' + todos.join('\n  ')); } else console.log('sem problemas');

  if (salvar) {
    await p.goto(url + '?editar');
    await p.evaluate(() => MathJax.startup.promise);
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const ap = document.querySelector('main.apostila'); ap.dispatchEvent(new Event('input', { bubbles: true })); });
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), p.keyboard.press('Control+s')]);
    if (d) { await d.saveAs(path.resolve(salvar)); console.log('gravado pelo editor em', salvar); }
    else { sai = 1; console.log('o editor não gravou (Ctrl+S sem download)'); }
  }
  await b.close();
  process.exit(sai);
})();
