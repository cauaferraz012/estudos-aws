/* AWS ACADEMY — question bank (filters, list, single-question practice). */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui, R = AWSA.render;
  const PAGE = 30;

  function statusOf(cert, qid) {
    const h = AWSA.history.of(cert, qid);
    if (!h) return { k: 'new', label: 'Inédita', icon: '' };
    return h.lastCorrect ? { k: 'ok', label: `Acertou (${h.correct}/${h.n})`, icon: 'check' } : { k: 'bad', label: `Errou (${h.wrong}/${h.n})`, icon: 'x' };
  }
  function applyFilters(cert, f) {
    const c = AWSA.content.get(cert);
    const hist = AWSA.history.map(cert);
    const words = U.norm(f.q || '').split(/\s+/).filter(Boolean);
    return c.questions.filter(q => {
      if (f.d && q.domain !== Number(f.d)) return false;
      if (f.t && q.task !== f.t) return false;
      if (f.diff && q.difficulty !== Number(f.diff)) return false;
      if (f.type && q.type !== f.type) return false;
      if (f.topic && q.topic !== f.topic) return false;
      if (f.s && !(q.services || []).some(s => U.norm(s) === U.norm(f.s))) return false;
      const h = hist.get(q.id);
      if (f.st === 'new' && h) return false;
      if (f.st === 'wrong' && !(h && h.lastCorrect === false)) return false;
      if (f.st === 'ok' && !(h && h.lastCorrect)) return false;
      if (f.st === 'fav' && !AWSA.marks.has('fav', q.id)) return false;
      if (f.st === 'review' && !AWSA.marks.has('review', q.id)) return false;
      if (words.length) { const hay = U.norm(q.stem + ' ' + q.options.join(' ') + ' ' + q.topic + ' ' + (q.services || []).join(' ') + ' ' + q.id); if (!words.every(w => hay.includes(w))) return false; }
      return true;
    });
  }

  AWSA.views.questoes = {
    render({ route, cert }) {
      const cfg = AWSA.cert(cert), f = route.query;
      const meta = AWSA.content.meta().certs[cert] || { questions: 0 };
      const list = applyFilters(cert, f);
      const page = Math.max(0, Number(f.p || 0));
      const slice = list.slice(page * PAGE, page * PAGE + PAGE);
      const tasks = cfg.domains.flatMap(d => Object.entries(d.tasks).map(([t, l]) => `<option value="${t}" ${f.t === t ? 'selected' : ''}>${t} — ${U.esc(l)}</option>`)).join('');
      const qs = o => '#/questoes?' + new URLSearchParams(Object.fromEntries(Object.entries(Object.assign({}, f, o)).filter(([, v]) => v !== '' && v != null))).toString();
      return `<div class="page">
        <div class="page-head"><div><h1>Banco de questões · ${cert}</h1><p>${U.fmtNum(meta.questions)} questões originais, escritas a partir dos objetivos do guia oficial e classificadas por domínio, task statement, serviço, dificuldade e tipo. Pratique com correção imediata ou monte um simulado com o recorte filtrado.</p></div></div>
        <form class="panel panel-pad filters" id="qf" role="search">
          <label class="field"><span>Buscar texto</span><input type="search" name="q" value="${U.esc(f.q || '')}" placeholder="ex.: Savings Plans, RAG, MFA"></label>
          <label class="field"><span>Domínio</span><select name="d"><option value="">Todos</option>${cfg.domains.map(d => `<option value="${d.n}" ${f.d == d.n ? 'selected' : ''}>${d.n} — ${U.esc(d.pt)}</option>`).join('')}</select></label>
          <label class="field"><span>Task statement</span><select name="t"><option value="">Todos</option>${tasks}</select></label>
          <label class="field"><span>Dificuldade</span><select name="diff"><option value="">Todas</option>${[1, 2, 3, 4].map(d => `<option value="${d}" ${f.diff == d ? 'selected' : ''}>${AWSA.DIFF[d]}</option>`).join('')}</select></label>
          <label class="field"><span>Tipo</span><select name="type"><option value="">Todos</option><option value="single" ${f.type === 'single' ? 'selected' : ''}>Múltipla escolha</option><option value="multi" ${f.type === 'multi' ? 'selected' : ''}>Múltipla resposta</option></select></label>
          <label class="field"><span>Situação</span><select name="st"><option value="">Todas</option><option value="new" ${f.st === 'new' ? 'selected' : ''}>Inéditas</option><option value="wrong" ${f.st === 'wrong' ? 'selected' : ''}>Última resposta errada</option><option value="ok" ${f.st === 'ok' ? 'selected' : ''}>Última resposta certa</option><option value="fav" ${f.st === 'fav' ? 'selected' : ''}>Favoritas</option><option value="review" ${f.st === 'review' ? 'selected' : ''}>Lista de revisão</option></select></label>
          ${f.topic ? `<input type="hidden" name="topic" value="${U.esc(f.topic)}">` : ''}${f.s ? `<input type="hidden" name="s" value="${U.esc(f.s)}">` : ''}
          <div class="btn-row"><button class="btn dark" type="submit">${UI.icon('filter', 'sm')}Filtrar</button><a class="btn ghost" href="#/questoes">Limpar</a></div>
        </form>
        ${f.topic || f.s ? `<div class="note" style="margin-top:16px">${UI.icon('filter')}<div>Filtrando por ${f.topic ? `assunto <b>${U.esc(f.topic)}</b>` : ''}${f.s ? `serviço <b>${U.esc(f.s)}</b>` : ''}. <a href="${qs({ topic: '', s: '' })}">Remover</a></div></div>` : ''}
        <div class="row" style="margin:24px 0 12px;justify-content:space-between"><b>${U.plural(list.length, 'questão encontrada', 'questões encontradas')}</b>
          <div class="btn-row">${list.length ? `<label class="sr-only" for="pc">Quantidade</label><select id="pc" style="width:auto"><option value="10">10 questões</option><option value="20" selected>20 questões</option><option value="40">40 questões</option><option value="all">Todas (${list.length})</option></select><button class="btn primary" type="button" id="practice">${UI.icon('play', 'sm')}Praticar com correção imediata</button><button class="btn" type="button" id="as-exam">Simulado cronometrado</button>` : ''}</div></div>
        <section class="panel">${slice.length ? `<div class="qlist">${slice.map(q => { const s = statusOf(cert, q.id); return `<a class="qitem" href="#/questao/${q.id}"><div><p>${U.esc(q.stem)}</p><div class="meta">${UI.domainTag(cert, q.domain, { short: true })}<span class="tag">Task ${q.task}</span><span class="tag">${U.esc(q.topic)}</span>${UI.diffTag(q.difficulty)}${q.type === 'multi' ? '<span class="tag pill">Múltipla resposta</span>' : ''}${AWSA.marks.has('fav', q.id) ? `<span class="tag">${UI.icon('star', 'sm')}favorita</span>` : ''}</div></div><span class="tag ${s.k}">${s.icon ? UI.icon(s.icon, 'sm') : ''}${s.label}</span></a>`; }).join('')}</div>` : `<div class="empty"><h3>Nenhuma questão com esses filtros</h3><p>Remova algum filtro ou busque outro termo.</p></div>`}</section>
        ${list.length > PAGE ? `<div class="row" style="justify-content:center;margin-top:16px">${page > 0 ? `<a class="btn" href="${qs({ p: page - 1 })}">${UI.icon('left', 'sm')}Anteriores</a>` : ''}<span class="muted num">Página ${page + 1} de ${Math.ceil(list.length / PAGE)}</span>${(page + 1) * PAGE < list.length ? `<a class="btn" href="${qs({ p: page + 1 })}">Próximas${UI.icon('right', 'sm')}</a>` : ''}</div>` : ''}
      </div>`;
    },
    mount({ el, route, cert, app }) {
      const form = UI.$('#qf', el);
      form.addEventListener('submit', e => { e.preventDefault(); const p = new URLSearchParams(); new FormData(form).forEach((v, k) => { if (v) p.set(k, v); }); app.navigate('#/questoes?' + p.toString()); });
      UI.$$('select', form).forEach(s => s.addEventListener('change', () => form.requestSubmit()));
      const start = async timed => {
        const all = applyFilters(cert, route.query);
        const pc = UI.$('#pc', el).value;
        const n = pc === 'all' ? all.length : Math.min(all.length, Number(pc));
        try {
          const existing = await AWSA.exams.active(cert);
          if (existing && !(await UI.confirm('Há um simulado em andamento', `“${existing.title}” será descartado para iniciar esta prática.`, 'Descartar e iniciar', true))) return;
          if (existing) await AWSA.exams.remove(existing.id);
          const ex = await AWSA.exams.create(cert, timed ? 'custom' : 'practice', { ids: all.map(q => q.id), count: n, minutes: timed ? Math.round(n * AWSA.MIN_PER_Q) : null, feedback: timed ? 'end' : 'immediate', balanceDomains: false, title: (timed ? 'Simulado do recorte' : 'Prática') + (route.query.t ? ' · Task ' + route.query.t : route.query.d ? ' · Domínio ' + route.query.d : ''), source: 'all' });
          app.navigate('#/prova/' + ex.id);
        } catch (err) { UI.toast(err.message, { kind: 'bad' }); }
      };
      const p = UI.$('#practice', el); if (p) p.addEventListener('click', () => start(false));
      const t = UI.$('#as-exam', el); if (t) t.addEventListener('click', () => start(true));
    },
  };

  /* ------------------------------------------------ single question practice */
  AWSA.views.questao = {
    render: () => '<div class="page narrow"><div class="skel" style="height:360px"></div></div>',
    async mount({ el, route, app }) {
      let cert = app.cert;
      let q = AWSA.content.question(cert, route.parts[1]);
      if (!q) { for (const id of AWSA.CERT_IDS) { await AWSA.content.ensure(id); if (AWSA.content.question(id, route.parts[1])) { cert = id; await app.setCert(id, true); q = AWSA.content.question(id, route.parts[1]); } } }
      if (!q) { el.innerHTML = `<div class="page narrow"><div class="empty"><h3>Questão não encontrada</h3><a class="btn primary" href="#/questoes">Banco de questões</a></div></div>`; return; }
      const order = U.shuffle(q.options.map((_, i) => i));
      let sel = [], revealed = false, t0 = performance.now();
      const h = AWSA.history.of(cert, q.id);
      const paint = () => {
        el.innerHTML = `<div class="page narrow">
          <div class="page-head"><div><h1>Questão ${U.esc(q.id)}</h1><p>${h ? `Respondida ${U.plural(h.n, 'vez', 'vezes')} · ${h.correct} acerto${h.correct === 1 ? '' : 's'} · última em ${U.fmtDate(h.lastTs)}` : 'Você ainda não respondeu esta questão.'}</p></div><a class="btn ghost" href="javascript:history.back()">${UI.icon('left', 'sm')}Voltar</a></div>
          <article class="qcard">${R.questionMeta(cert, q)}<p class="stem">${U.esc(q.stem)}</p>${R.choose(q)}
            ${R.options(q, order, { selected: sel, reveal: revealed })}
            ${revealed ? `<div class="feedback ${AWSA.isCorrect(q, sel) ? 'ok' : 'bad'}"><h3>${UI.icon(AWSA.isCorrect(q, sel) ? 'check' : 'x')}${AWSA.isCorrect(q, sel) ? 'Resposta correta' : 'Resposta incorreta'}</h3>${R.explanation(cert, q)}${R.qActions(cert, q)}</div>` : ''}
            <div class="qnav">${revealed ? `<a class="btn" href="#/questoes">Voltar ao banco</a><button class="btn dark" type="button" id="next-q">Próxima questão parecida${UI.icon('right', 'sm')}</button>` : `<button class="btn ghost sm" type="button" data-act="report" data-q="${q.id}" aria-pressed="${!!AWSA.marks.report(q.id)}">${UI.icon('flag', 'sm')}<span>${AWSA.marks.report(q.id) ? 'Problema reportado' : 'Reportar problema'}</span></button><button class="btn primary" type="button" id="confirm" ${sel.length ? '' : 'disabled'}>Confirmar resposta</button>`}</div>
          </article></div>`;
      };
      paint();
      const confirm = async () => {
        if (!sel.length || revealed) return;
        revealed = true;
        const ok = AWSA.isCorrect(q, sel);
        await AWSA.history.record([{ cert, qid: q.id, domain: q.domain, task: q.task, topic: q.topic, difficulty: q.difficulty, correct: ok, selected: sel.slice().sort(), ts: Date.now(), mode: 'single', timeMs: Math.round(performance.now() - t0) }]);
        if (!ok) await AWSA.cards.fromWrong(cert, q);
        paint(); app.updateCounts();
      };
      UI.on(el, 'click', '.opt', (e, b) => {
        if (revealed) return; const oi = Number(b.dataset.oi);
        if (q.type === 'single') sel = [oi]; else if (sel.includes(oi)) sel = sel.filter(x => x !== oi); else if (sel.length < q.answer.length) sel.push(oi); else { UI.toast(`Selecione exatamente ${q.answer.length} alternativas.`); return; }
        paint();
      });
      UI.on(el, 'click', '#confirm', confirm);
      UI.on(el, 'click', '#next-q', () => {
        const c = AWSA.content.get(cert);
        const pool = c.questions.filter(x => x.id !== q.id && x.task === q.task && !AWSA.history.of(cert, x.id));
        const pick = (pool.length ? pool : c.questions.filter(x => x.id !== q.id && x.domain === q.domain))[Math.floor(Math.random() * Math.max(1, pool.length || 1))];
        if (pick) app.navigate('#/questao/' + pick.id);
      });
      R.bindQActions(el, cert, paint);
      AWSA.keyHandler = e => {
        const k = e.key.toLowerCase(); let idx = -1;
        if (/^[1-6]$/.test(k)) idx = Number(k) - 1; else if (/^[a-f]$/.test(k)) idx = 'abcdef'.indexOf(k);
        if (!revealed && idx >= 0 && idx < order.length) { const b = el.querySelector(`.opt[data-oi="${order[idx]}"]`); if (b) b.click(); return true; }
        if (e.key === 'Enter') { const b = UI.$('#confirm:not([disabled]), #next-q', el); if (b) { b.click(); return true; } }
        return false;
      };
      app.onLeave(() => { AWSA.keyHandler = null; });
    },
  };
})(window);
