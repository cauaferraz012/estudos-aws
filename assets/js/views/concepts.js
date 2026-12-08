/* AWS ACADEMY — concept library, concept page, service directory, glossary, acronyms, comparisons. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;

  AWSA.views.conceitos = {
    render({ route, cert }) {
      if (route.parts[1]) return '<div class="page"><div class="skel" style="height:420px"></div></div>';
      const cfg = AWSA.cert(cert), c = AWSA.content.get(cert);
      const f = U.norm(route.query.q || '');
      const items = c.concepts.filter(x => !f || U.norm(x.name + ' ' + x.simple + ' ' + (x.services || []).join(' ') + ' ' + (x.tags || []).join(' ')).includes(f));
      const byDom = U.groupBy(items, x => x.domain);
      return `<div class="page">
        <div class="page-head"><div><h1>Conceitos · ${cert}</h1><p>${U.plural(c.concepts.length, 'conceito', 'conceitos')} organizados por domínio do guia oficial. Cada página traz explicação simples e técnica, quando usar e quando não usar, comparação com serviços parecidos, pontos de prova, pegadinhas e as questões e flashcards relacionados.</p></div>
          <form id="cf" class="row" role="search" style="gap:8px"><label class="sr-only" for="cq">Filtrar conceitos</label><input id="cq" type="search" name="q" value="${U.esc(route.query.q || '')}" placeholder="Filtrar conceitos" style="width:260px"><button class="btn dark" type="submit">Filtrar</button></form></div>
        ${c.concepts.length ? '' : `<div class="note warn">${UI.icon('alert')}<div>A biblioteca de conceitos de ${cert} ainda está sendo produzida. Ela é carregada do arquivo <code>data/${cfg.slug}-concepts.js</code>.</div></div>`}
        ${cfg.domains.map(d => {
          const list = (byDom[d.n] || []);
          if (!list.length) return '';
          const groups = U.groupBy(list, x => x.group || d.pt);
          return `<section class="cgroup"><h2>${UI.domainTag(cert, d.n, { short: true })} ${U.esc(d.name)} <span class="muted" style="font-weight:600;text-transform:none;letter-spacing:0">· ${d.weight}% da prova</span></h2>
            ${Object.entries(groups).map(([g, xs]) => `${Object.keys(groups).length > 1 ? `<p class="caps muted" style="margin:12px 0 8px">${U.esc(g)}</p>` : ''}<div class="clist">${xs.map(x => `<a href="#/conceitos/${x.id}"><b>${U.esc(x.name)}</b><span>${U.esc(x.simple)}</span></a>`).join('')}</div>`).join('')}</section>`;
        }).join('')}
        ${f && !items.length ? `<div class="empty"><h3>Nada encontrado para “${U.esc(route.query.q)}”</h3><p>Tente o nome do serviço sem “Amazon”/“AWS”, ou use a <a href="#/busca?q=${encodeURIComponent(route.query.q)}">busca global</a>.</p></div>` : ''}
      </div>`;
    },
    async mount({ el, route, cert, app }) {
      const form = UI.$('#cf', el);
      if (form) { form.addEventListener('submit', e => { e.preventDefault(); app.navigate('#/conceitos?q=' + encodeURIComponent(UI.$('#cq', el).value)); }); return; }
      const c = AWSA.content.get(cert);
      const x = c.conceptById.get(route.parts[1]);
      if (!x) { el.innerHTML = `<div class="page narrow"><div class="empty"><h3>Conceito não encontrado</h3><p>Ele pode pertencer à outra certificação.</p><a class="btn primary" href="#/conceitos">Biblioteca de conceitos</a></div></div>`; return; }
      await AWSA.db.kvSet('last:' + cert, { type: 'concept', id: x.id, ts: Date.now() });
      const qids = c.qByConcept.get(x.id) || [];
      const fcs = (c.fcByConcept.get(x.id) || []).map(id => c.fcById.get(id)).filter(Boolean);
      const hist = AWSA.history.map(cert);
      const answered = qids.filter(id => hist.has(id));
      const correct = answered.filter(id => hist.get(id).lastCorrect).length;
      const note = AWSA.notes.get('c:' + x.id);
      const li = arr => `<ul>${(arr || []).map(s => `<li>${U.esc(s)}</li>`).join('')}</ul>`;
      const sec = [['simples', 'Explicação simples'], ['tecnica', 'Explicação técnica'], ['como', 'Como funciona'], ['para', 'Para que serve'], ['quando', 'Quando utilizar'], ['naoquando', 'Quando NÃO utilizar'], ['exemplos', 'Exemplos práticos'], ['compara', 'Comparação com serviços semelhantes'], ['prova', 'Pontos importantes para a prova'], ['pegadinhas', 'Pegadinhas comuns'], ['questoes', 'Questões relacionadas'], ['flash', 'Flashcards relacionados'], ['nota', 'Minha anotação']];
      el.innerHTML = `<div class="page">
        <div class="page-head"><div><h1>${U.esc(x.name)}</h1><p>${UI.domainTag(cert, x.domain)} · ${U.esc(x.group || '')}${(x.services || []).length ? ' · ' + x.services.map(s => `<a href="#/servico/${encodeURIComponent(s)}">${U.esc(s)}</a>`).join(', ') : ''}</p></div><a class="btn ghost" href="#/conceitos">${UI.icon('left', 'sm')}Biblioteca</a></div>
        <div class="doc"><article>
          <p class="lead" id="simples">${U.esc(x.simple)}</p>
          <section id="tecnica"><h2>Explicação técnica</h2><p>${U.esc(x.technical)}</p></section>
          <section id="como"><h2>Como funciona</h2><p>${U.esc(x.how)}</p></section>
          <section id="para"><h2>Para que serve</h2><p>${U.esc(x.purpose)}</p></section>
          <section id="quando"><h2>Quando utilizar</h2>${li(x.whenUse)}</section>
          <section id="naoquando"><h2>Quando NÃO utilizar</h2>${li(x.whenNot)}</section>
          <section id="exemplos"><h2>Exemplos práticos</h2>${li(x.examples)}</section>
          ${(x.compare || []).length ? `<section id="compara"><h2>Comparação com serviços semelhantes</h2><div class="compare">${x.compare.map(k => `<div><b>${U.esc(k.with)}</b><span>${U.esc(k.diff)}</span></div>`).join('')}</div></section>` : ''}
          <section id="prova"><h2>Pontos importantes para a prova</h2>${li(x.examPoints)}</section>
          <section id="pegadinhas"><h2>Pegadinhas comuns</h2><ul style="list-style:none;padding:0">${(x.traps || []).map(s => `<li class="trap">${U.esc(s)}</li>`).join('')}</ul></section>
          <section id="questoes"><h2>Questões relacionadas</h2>${qids.length ? `<p>${U.plural(qids.length, 'questão do banco trata', 'questões do banco tratam')} deste conceito. Você respondeu ${answered.length}${answered.length ? `, com ${correct} acerto${correct === 1 ? '' : 's'} na última tentativa` : ''}.</p><div class="btn-row" style="margin-top:12px"><button class="btn primary" type="button" id="practice-rel">${UI.icon('play', 'sm')}Praticar ${Math.min(qids.length, 15)} questões</button><a class="btn" href="#/questoes?q=${encodeURIComponent((x.services || [])[0] || x.name)}">Ver no banco</a></div>` : '<p class="muted">Ainda não há questões ligadas a este conceito.</p>'}</section>
          <section id="flash"><h2>Flashcards relacionados</h2>${fcs.length ? `<ul>${fcs.slice(0, 6).map(f => `<li><b>${U.esc(f.front)}</b> — ${U.esc(f.back)}</li>`).join('')}</ul><div class="btn-row" style="margin-top:12px"><a class="btn" href="#/flashcards/estudar?concept=${x.id}">Estudar ${U.plural(fcs.length, 'cartão', 'cartões')}</a></div>` : '<p class="muted">Nenhum flashcard ligado a este conceito ainda.</p>'}</section>
          <section id="nota"><h2>Minha anotação</h2><textarea id="cnote" aria-label="Anotação sobre ${U.esc(x.name)}" placeholder="Escreva com suas palavras o que precisa lembrar.">${U.esc(note ? note.text : '')}</textarea><small class="muted" id="cnote-s">${note ? 'Salva em ' + U.fmtDateTime(note.ts) : 'Salva automaticamente.'}</small></section>
          <section><h2>Referências oficiais</h2><p class="refs">${(x.refs || []).map(r => `<a href="${U.esc(r)}" target="_blank" rel="noopener noreferrer">${U.esc(r.replace(/^https:\/\//, ''))}</a>`).join('<br>')}</p><p class="muted" style="font-size:var(--fs-1);margin-top:6px">Links externos exigem internet.</p></section>
        </article>
        <nav class="toc" aria-label="Nesta página">${sec.map(([id, l]) => `<a href="javascript:void 0" data-to="${id}">${l}</a>`).join('')}</nav></div></div>`;
      UI.on(el, 'click', '[data-to]', (e, a) => { const t = document.getElementById(a.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      const ta = UI.$('#cnote', el);
      ta.addEventListener('input', U.debounce(async () => { const n = await AWSA.notes.set('c:' + x.id, cert, x.id, ta.value); UI.$('#cnote-s', el).textContent = n ? 'Salva em ' + U.fmtDateTime(n.ts) : 'Anotação vazia removida.'; }, 600));
      const pr = UI.$('#practice-rel', el);
      if (pr) pr.addEventListener('click', async () => {
        try {
          const existing = await AWSA.exams.active(cert);
          if (existing && !(await UI.confirm('Há um simulado em andamento', `“${existing.title}” será descartado.`, 'Descartar e iniciar', true))) return;
          if (existing) await AWSA.exams.remove(existing.id);
          const ex = await AWSA.exams.create(cert, 'practice', { ids: qids, count: Math.min(qids.length, 15), title: 'Prática · ' + x.name, balanceDomains: false });
          app.navigate('#/prova/' + ex.id);
        } catch (err) { UI.toast(err.message, { kind: 'bad' }); }
      });
    },
  };

  /* -------------------------------------------------------------- service */
  AWSA.views.servico = {
    render({ route, cert }) {
      const name = decodeURIComponent(route.parts.slice(1).join('/'));
      const c = AWSA.content.get(cert);
      const key = U.norm(name).replace(/^(amazon|aws)\s+/, '');
      const svc = c.services.find(s => U.norm(s.name).replace(/^(amazon|aws)\s+/, '') === key);
      const fcs = AWSA.flash.deck(cert).filter(f => (f.tags || []).some(t => U.norm(t) === U.slug(key)) || U.norm(f.front + ' ' + f.back).includes(key));
      if (!svc && !fcs.length) return `<div class="page narrow"><div class="empty"><h3>${U.esc(name)}</h3><p>Este serviço não aparece no conteúdo de ${cert}.</p><a class="btn" href="#/glossario?tab=servicos">Diretório de serviços</a></div></div>`;
      const concepts = svc ? svc.concepts.map(id => c.conceptById.get(id)).filter(Boolean) : [];
      return `<div class="page narrow"><div class="page-head"><div><h1>${U.esc(svc ? svc.name : name)}</h1><p>Tudo o que o conteúdo de ${cert} traz sobre este serviço.</p></div><a class="btn ghost" href="#/glossario?tab=servicos">Diretório</a></div>
        <dl class="strip"><div><dt>Questões</dt><dd>${svc ? svc.questions.length : 0}</dd></div><div><dt>Conceitos</dt><dd>${concepts.length}</dd></div><div><dt>Flashcards</dt><dd>${fcs.length}</dd></div></dl>
        ${concepts.length ? `<section class="cgroup" style="margin-top:24px"><h2>Conceitos</h2><div class="clist">${concepts.map(x => `<a href="#/conceitos/${x.id}"><b>${U.esc(x.name)}</b><span>${U.esc(x.simple)}</span></a>`).join('')}</div></section>` : ''}
        ${svc && svc.questions.length ? `<div class="btn-row" style="margin-top:24px"><a class="btn primary" href="#/questoes?s=${encodeURIComponent(svc.name)}">Ver ${U.plural(svc.questions.length, 'questão', 'questões')}</a></div>` : ''}
        ${fcs.length ? `<section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Flashcards</h2></div><div class="panel-body"><ul style="margin:0;padding-left:1.2em;display:grid;gap:8px;font-size:var(--fs-2)">${fcs.slice(0, 12).map(f => `<li><b>${U.esc(f.front)}</b> — ${U.esc(f.back)}</li>`).join('')}</ul></div></section>` : ''}
      </div>`;
    },
  };

  /* ------------------------------------------------------------- glossary */
  AWSA.views.glossario = {
    render: () => '<div class="page"><div class="skel" style="height:420px"></div></div>',
    async mount({ el, route, cert, app }) {
      const all = await AWSA.content.ensureGlossary();
      const c = AWSA.content.get(cert);
      let tab = route.query.tab || 'termos', q = route.query.q || '';
      const tabs = { termos: 'Glossário', siglas: 'Siglas', comparacoes: 'Comparações', servicos: 'Serviços' };
      const paint = () => {
        const f = U.norm(q);
        const mine = all.filter(g => g.cert === cert || g.cert === 'both');
        let body = '';
        if (tab === 'termos' || tab === 'siglas') {
          const list = mine.filter(g => (tab === 'siglas') === !!g.acronym).filter(g => !f || U.norm(g.term + ' ' + (g.full || '') + ' ' + g.def).includes(f));
          const byLetter = U.groupBy(list, g => U.norm(g.term)[0].toUpperCase());
          body = list.length ? Object.keys(byLetter).sort().map(L => `<section class="cgroup"><h2>${L}</h2><div class="table-wrap"><table><tbody>${byLetter[L].map(g => `<tr><td style="width:28%"><b>${U.esc(g.term)}</b>${g.full ? `<div class="muted" style="font-size:var(--fs-1)">${U.esc(g.full)}</div>` : ''}</td><td>${U.esc(g.def)}</td></tr>`).join('')}</tbody></table></div></section>`).join('') : `<div class="empty"><h3>${all.length ? 'Nada encontrado' : 'Glossário ainda não carregado'}</h3><p>${all.length ? 'Tente outro termo.' : 'O glossário vem do arquivo data/glossary.js.'}</p></div>`;
        } else if (tab === 'comparacoes') {
          const rows = c.concepts.flatMap(x => (x.compare || []).map(k => ({ a: x.name, id: x.id, b: k.with, diff: k.diff }))).filter(r => !f || U.norm(r.a + ' ' + r.b + ' ' + r.diff).includes(f));
          body = rows.length ? `<div class="table-wrap"><table><thead><tr><th>Serviço ou conceito</th><th>Comparado com</th><th>Diferença e quando escolher</th></tr></thead><tbody>${rows.map(r => `<tr><td><a href="#/conceitos/${r.id}">${U.esc(r.a)}</a></td><td><b>${U.esc(r.b)}</b></td><td>${U.esc(r.diff)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Nenhuma comparação encontrada</h3></div>`;
        } else {
          const rows = c.services.filter(s => !f || U.norm(s.name).includes(f));
          body = `<div class="table-wrap"><table><thead><tr><th>Serviço</th><th class="num">Questões</th><th class="num">Conceitos</th><th></th></tr></thead><tbody>${rows.map(s => `<tr><td><b>${U.esc(s.name)}</b></td><td class="num">${s.questions.length}</td><td class="num">${s.concepts.length}</td><td><a href="#/servico/${encodeURIComponent(s.name)}">Abrir</a></td></tr>`).join('')}</tbody></table></div>`;
        }
        el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Glossário e siglas · ${cert}</h1><p>Termos técnicos, siglas, comparações entre serviços que se confundem e o diretório de serviços citados no conteúdo.</p></div>
          <form id="gf" class="row" role="search" style="gap:8px"><label class="sr-only" for="gq">Filtrar</label><input id="gq" type="search" value="${U.esc(q)}" placeholder="Filtrar" style="width:240px"></form></div>
          <div class="tabs" role="tablist">${Object.entries(tabs).map(([k, l]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div><div class="tabpane">${body}</div></div>`;
        const gq = UI.$('#gq', el);
        gq.addEventListener('input', U.debounce(() => { q = gq.value; const pos = gq.selectionStart; paint(); const n = UI.$('#gq', el); n.focus(); n.setSelectionRange(pos, pos); }, 250));
        UI.$('#gf', el).addEventListener('submit', e => e.preventDefault());
      };
      paint();
      UI.on(el, 'click', '[data-tab]', (e, b) => { tab = b.dataset.tab; history.replaceState(null, '', '#/glossario?tab=' + tab); paint(); });
    },
  };
})(window);
