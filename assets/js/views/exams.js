/* AWS ACADEMY — practice exams: setup, runner (timer, navigation, flags), report, commented correction. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;
  const LETTERS = 'ABCDEF';
  const R = (AWSA.render = AWSA.render || {});

  /* ------------------------------------------------------ shared renderers */
  R.questionMeta = (cert, q, extra = '') => `<div class="qmeta">${UI.domainTag(cert, q.domain)}<span class="tag pill">Task ${U.esc(q.task)}</span>${UI.diffTag(q.difficulty)}<span class="tag pill">${U.esc(AWSA.TYPE[q.type])}</span>${extra}</div>`;
  R.choose = q => q.type === 'multi' ? `<p class="choose">Selecione ${q.answer.length === 2 ? 'duas' : 'três'} alternativas.</p>` : '';
  // Options in display order. `state` = { selected:[orig idx], reveal:boolean }
  R.options = (q, order, state) => {
    const reveal = state.reveal, sel = state.selected || [];
    return `<div class="opts" role="${q.type === 'multi' ? 'group' : 'radiogroup'}" aria-label="Alternativas">${order.map((oi, di) => {
      const picked = sel.includes(oi), correct = q.answer.includes(oi);
      let cls = 'opt' + (q.type === 'multi' ? ' multi' : '');
      let verdict = '';
      if (reveal) {
        if (correct) { cls += ' is-correct'; verdict = picked ? 'Correta · sua resposta' : 'Resposta correta'; }
        else if (picked) { cls += ' is-wrong'; verdict = 'Sua resposta · incorreta'; }
      }
      const why = reveal && q.rationales && q.rationales[oi] ? `<span class="why">${U.esc(q.rationales[oi].replace(/^(In)?correta:\s*/i, ''))}</span>` : '';
      return `<button type="button" class="${cls}" role="${q.type === 'multi' ? 'checkbox' : 'radio'}" aria-checked="${picked}" data-oi="${oi}" ${reveal ? 'disabled' : ''}><span class="key">${LETTERS[di]}</span><span>${U.esc(q.options[oi])}</span>${verdict ? `<span class="verdict">${verdict}</span>` : ''}${why}</button>`;
    }).join('')}</div>`;
  };
  R.explanation = (cert, q) => {
    const c = AWSA.content.get(cert);
    const concepts = (c.conceptsByQ.get(q.id) || []).map(id => c.conceptById.get(id)).filter(Boolean);
    return `<dl class="explain">
      <div><dt>Explicação</dt><dd>${U.esc(q.explanation)}</dd></div>
      ${q.services && q.services.length ? `<div><dt>Serviço AWS relacionado</dt><dd>${q.services.map(s => `<a href="#/servico/${encodeURIComponent(s)}">${U.esc(s)}</a>`).join(' · ')}</dd></div>` : ''}
      <div><dt>Conceito que precisa ser aprendido</dt><dd>${U.esc(q.concept)}</dd></div>
      <div><dt>Como reconhecer questões semelhantes</dt><dd>${U.esc(q.tip)}</dd></div>
      ${concepts.length ? `<div><dt>Estude também</dt><dd>${concepts.map(x => `<a href="#/conceitos/${x.id}">${U.esc(x.name)}</a>`).join(' · ')}</dd></div>` : ''}
      <div><dt>Objetivo de aprendizagem</dt><dd>${U.esc(q.objective)}</dd></div>
      <div class="refs"><dt>Referência oficial</dt><dd>${(q.refs || []).map(r => `<a href="${U.esc(r)}" target="_blank" rel="noopener noreferrer">${U.esc(r.replace(/^https:\/\//, ''))}</a>`).join('<br>')}<br><span class="muted" style="font-size:var(--fs-1)">Validada em ${U.fmtDate(q.validated + 'T12:00:00')} · requer internet para abrir</span></dd></div>
    </dl>`;
  };
  R.REPORT_TYPES = { wrong: 'O gabarito está errado', two: 'Mais de uma alternativa está certa', unclear: 'O enunciado está confuso ou ambíguo', outdated: 'Está desatualizada (serviço ou regra mudou)', explanation: 'A explicação está errada ou incompleta', other: 'Outro problema' };
  R.qActions = (cert, q) => `<div class="btn-row" style="margin-top:16px">
      <button class="btn sm" type="button" data-act="fav" data-q="${q.id}" aria-pressed="${AWSA.marks.has('fav', q.id)}">${UI.icon('star', 'sm')}<span>${AWSA.marks.has('fav', q.id) ? 'Favorita' : 'Favoritar'}</span></button>
      <button class="btn sm" type="button" data-act="review" data-q="${q.id}" aria-pressed="${AWSA.marks.has('review', q.id)}">${UI.icon('bookmark', 'sm')}<span>${AWSA.marks.has('review', q.id) ? 'Na lista de revisão' : 'Adicionar à revisão'}</span></button>
      <button class="btn sm" type="button" data-act="report" data-q="${q.id}" aria-pressed="${!!AWSA.marks.report(q.id)}">${UI.icon('flag', 'sm')}<span>${AWSA.marks.report(q.id) ? 'Problema reportado' : 'Reportar problema'}</span></button>
      <button class="btn sm" type="button" data-act="note" data-q="${q.id}">${UI.icon('note', 'sm')}<span>${AWSA.notes.get('q:' + q.id) ? 'Editar anotação' : 'Anotar'}</span></button>
    </div>${AWSA.notes.get('q:' + q.id) ? `<div class="note" style="margin-top:12px">${UI.icon('note')}<div>${U.esc(AWSA.notes.get('q:' + q.id).text)}</div></div>` : ''}`;
  // Delegated handlers for favorite / review / note buttons rendered by qActions.
  R.bindQActions = (root, cert, rerender) => {
    UI.on(root, 'click', '[data-act]', async (e, b) => {
      const qid = b.dataset.q, act = b.dataset.act;
      if (act === 'fav' || act === 'review') {
        const kind = act === 'fav' ? 'fav' : 'review';
        const on = await AWSA.marks.toggle(kind, cert, qid);
        b.setAttribute('aria-pressed', on);
        b.querySelector('span').textContent = kind === 'fav' ? (on ? 'Favorita' : 'Favoritar') : (on ? 'Na lista de revisão' : 'Adicionar à revisão');
        UI.toast(kind === 'fav' ? (on ? 'Adicionada aos favoritos' : 'Removida dos favoritos') : (on ? 'Adicionada à lista de revisão' : 'Removida da lista de revisão'), { kind: 'ok' });
      } else if (act === 'report') {
        const cur = AWSA.marks.report(qid);
        const TYPES = R.REPORT_TYPES;
        const res = await UI.dialog({ title: 'Reportar problema nesta questão', body: `<p>Use quando achar que a questão está errada ou confusa. O reporte fica no Caderno de erros (aba Problemas reportados) e vai para os outros aparelhos com a sincronização.</p>
          <label class="field"><span>O que há de errado?</span><select id="rep-type">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}" ${cur && cur.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field"><span>Detalhe (opcional)</span><textarea id="rep-text" maxlength="2000" placeholder="Ex.: a alternativa C também está correta porque…">${U.esc(cur ? cur.text : '')}</textarea></label>`,
          buttons: [cur ? { label: 'Remover reporte', value: 'remove', kind: 'danger' } : null, { label: 'Cancelar', value: null }, { label: cur ? 'Salvar' : 'Reportar', value: d => ({ type: d.querySelector('#rep-type').value, text: d.querySelector('#rep-text').value }), kind: 'primary' }].filter(Boolean) });
        if (!res) return;
        if (res === 'remove') { await AWSA.marks.setReport(cert, qid, null); UI.toast('Reporte removido', { kind: 'ok' }); }
        else { await AWSA.marks.setReport(cert, qid, res.type || 'other', res.text || ''); UI.toast('Problema reportado. Obrigado!', { kind: 'ok' }); }
        b.setAttribute('aria-pressed', String(res !== 'remove'));
        const sp = b.querySelector('span'); if (sp) sp.textContent = res === 'remove' ? 'Reportar problema' : 'Problema reportado';
      } else if (act === 'note') {
        const cur = AWSA.notes.get('q:' + qid);
        const text = await UI.dialog({ title: 'Anotação pessoal', body: `<label class="field"><span>Sua anotação sobre esta questão</span><textarea id="note-ta" maxlength="5000">${U.esc(cur ? cur.text : '')}</textarea><small>Fica salva neste aparelho e entra no backup; com a sincronização ligada, vai também para os outros aparelhos.</small></label>`, buttons: [{ label: 'Cancelar', value: null }, { label: 'Salvar', kind: 'primary', value: d => d.querySelector('#note-ta').value }], onOpen: d => d.querySelector('textarea').focus() });
        if (text != null) { await AWSA.notes.set('q:' + qid, cert, qid, text); UI.toast(text.trim() ? 'Anotação salva' : 'Anotação removida', { kind: 'ok' }); if (rerender) rerender(); }
      }
    });
  };

  /* ================================================================ setup */
  const modeParams = (cert, key) => {
    const m = AWSA.MODES[key];
    const n = m.count;
    return `${n} questões · ${m.minutes ? m.minutes + ' min' : 'sem cronômetro'}${m.feedback === 'immediate' ? ' · correção imediata' : ''}`;
  };
  AWSA.views.simulados = {
    async render({ route, cert }) {
      if (route.parts[1] === 'novo') return this.renderNew(route, cert);
      const cfg = AWSA.cert(cert);
      const active = await AWSA.exams.active(cert);
      const pool = AWSA.content.get(cert).questions;
      const hist = AWSA.history.map(cert);
      const unseen = pool.filter(q => !hist.has(q.id)).length;
      const wrongOpen = pool.filter(q => { const h = hist.get(q.id); return h && h.lastCorrect === false; }).length;
      const wrongEver = pool.filter(q => { const h = hist.get(q.id); return h && h.wrong > 0; }).length;
      const reviewN = AWSA.selector.filterPool(cert, { source: 'review' }).length;
      const hard = pool.filter(q => q.difficulty >= 3).length;
      const avail = { full: pool.length, quick: pool.length, domain: pool.length, hard, unseen, wrong: wrongEver, review: reviewN, adaptive: pool.length, custom: pool.length };
      const order = ['full', 'quick', 'domain', 'adaptive', 'unseen', 'hard', 'wrong', 'review', 'custom'];
      const finished = (await AWSA.exams.list(cert)).filter(e => e.status === 'finished').slice(0, 5);
      return `<div class="page">
        <div class="page-head"><div><h1>Simulados · ${U.esc(cfg.shortName)}</h1><p>Parâmetros do guia oficial ${cert} v${cfg.guideVersion}: ${cfg.questions} questões (${cfg.scored} pontuadas e ${cfg.unscored} não pontuadas, sem identificação), ${cfg.minutes} minutos, múltipla escolha e múltipla resposta, nota escalonada de 100 a 1.000 com mínimo de ${cfg.passing}.</p></div></div>
        ${active ? `<div class="note warn" style="margin-bottom:24px">${UI.icon('clock')}<div><b>${U.esc(active.title)} em andamento.</b> Questão ${active.current + 1} de ${active.qids.length}${active.timer ? ' · ' + U.fmtClock(AWSA.exams.remaining(active)) + ' restantes' : ''}. <a href="#/prova/${active.id}">Retomar</a> · <button class="btn sm ghost" type="button" data-discard="${active.id}">Descartar</button></div></div>` : ''}
        ${unseen < 65 ? `<div class="note warn" style="margin-bottom:24px">${UI.icon('alert')}<div>Restam <b>${unseen}</b> questões inéditas no banco ${cert}. Os simulados passam a reutilizar as questões vistas há mais tempo; o simulado de revisão repete questões de propósito.</div></div>` : ''}
        <section class="panel" aria-label="Modos de simulado"><div class="mode-list">${order.map((k, i) => {
          const m = AWSA.MODES[k]; const a = avail[k];
          const disabled = !a;
          return `<div class="mode-row ${i === 0 ? 'lead' : ''}"><div><h3>${U.esc(m.title)}</h3><p>${U.esc(m.desc)}</p></div><div class="params">${modeParams(cert, k)}<br>${U.plural(a, 'questão disponível', 'questões disponíveis')}</div>${disabled ? `<span class="btn" aria-disabled="true" title="Nenhuma questão disponível neste modo ainda">Indisponível</span>` : `<a class="btn ${i === 0 ? 'primary' : ''}" href="#/simulados/novo/${k}">${k === 'custom' || k === 'domain' ? 'Configurar' : 'Iniciar'}</a>`}</div>`;
        }).join('')}</div></section>
        <section class="panel" style="margin-top:24px" aria-labelledby="hist-h"><div class="panel-head"><h2 id="hist-h">Últimos resultados</h2><a class="btn sm ghost" href="#/desempenho?tab=historico">Histórico completo</a></div>
        ${finished.length ? `<div class="table-wrap" style="border:0"><table><thead><tr><th>Data</th><th>Simulado</th><th class="num">Nota</th><th class="num">Acertos</th><th class="num">Tempo</th><th></th></tr></thead><tbody>${finished.map(e => `<tr><td>${U.fmtDateTime(e.finishedAt)}</td><td>${U.esc(e.title)}</td><td class="num"><b>${e.result.pct}%</b></td><td class="num">${e.result.correct}/${e.result.total}</td><td class="num">${U.fmtDuration(e.result.timeUsedMs)}</td><td><a href="#/resultado/${e.id}">Relatório</a></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Nenhum simulado finalizado</h3><p>Os resultados ficam guardados e podem ser revistos a qualquer momento, com todas as respostas e explicações.</p></div>`}</section>
        <p class="muted" style="font-size:var(--fs-1);margin-top:16px">Questões já erradas alguma vez: ${wrongEver} · ainda não corrigidas: ${wrongOpen}. Nenhum simulado repete a mesma combinação de questões de um anterior.</p>
      </div>`;
    },
    renderNew(route, cert) {
      const key = route.parts[2];
      const m = AWSA.MODES[key];
      if (!m) return `<div class="page narrow"><div class="empty"><h3>Modo desconhecido</h3><a class="btn" href="#/simulados">Voltar</a></div></div>`;
      const cfg = AWSA.cert(cert);
      const q = route.query;
      const needsForm = key === 'custom' || key === 'domain';
      const domainOpts = cfg.domains.map(d => `<label class="chip"><input type="checkbox" name="dom" value="${d.n}" ${q.d == d.n ? 'checked' : ''}>${d.n} · ${U.esc(d.pt)}</label>`).join('');
      const taskOpts = cfg.domains.flatMap(d => Object.entries(d.tasks).map(([t, l]) => `<option value="${t}" ${q.t === t ? 'selected' : ''}>${t} — ${U.esc(l)}</option>`)).join('');
      return `<div class="page narrow">
        <div class="page-head"><div><h1>${U.esc(m.title)}</h1><p>${U.esc(m.desc)}</p></div></div>
        <form class="panel panel-pad stack-lg" id="new-exam">
          ${needsForm ? `
          <fieldset class="field"><legend>Domínios</legend><div class="chips">${domainOpts}</div><small>Sem seleção = todos os domínios, na proporção oficial.</small></fieldset>
          <label class="field"><span>Task statement (opcional)</span><select name="task"><option value="">Todos os task statements</option>${taskOpts}</select></label>` : ''}
          ${key === 'custom' ? `
          <div class="grid cols-2">
            <label class="field"><span>Quantidade de questões</span><input type="number" name="count" min="5" max="100" value="${m.count}"></label>
            <label class="field"><span>Tempo</span><select name="timer"><option value="pace">Ritmo oficial (${(90 / 65).toFixed(2).replace('.', ',')} min por questão)</option><option value="none">Sem cronômetro</option><option value="custom">Personalizado</option></select></label>
          </div>
          <label class="field" id="custom-min" hidden><span>Minutos</span><input type="number" name="minutes" min="1" max="240" value="35"></label>
          <fieldset class="field"><legend>Dificuldade</legend><div class="chips">${[1, 2, 3, 4].map(d => `<label class="chip"><input type="checkbox" name="diff" value="${d}">${AWSA.DIFF[d]}</label>`).join('')}</div></fieldset>
          <fieldset class="field"><legend>Tipo</legend><div class="chips"><label class="chip"><input type="checkbox" name="type" value="single">Múltipla escolha</label><label class="chip"><input type="checkbox" name="type" value="multi">Múltipla resposta</label></div></fieldset>
          <label class="field"><span>Origem das questões</span><select name="source"><option value="all">Todo o banco (prioriza inéditas e pontos fracos)</option><option value="unseen">Só inéditas</option><option value="wrong">Já erradas</option><option value="favorites">Favoritas</option><option value="review">Lista de revisão</option><option value="seen">Já respondidas</option></select></label>
          <label class="field"><span>Correção</span><select name="feedback"><option value="end">Ao final (como na prova)</option><option value="immediate">A cada questão</option></select></label>` : ''}
          ${key === 'domain' ? `<label class="field"><span>Quantidade de questões</span><input type="number" name="count" min="5" max="65" value="${m.count}"></label>` : ''}
          <div class="note">${UI.icon('info')}<div>${key === 'full' ? 'Como na prova, todas as questões valem igual, as não respondidas contam como erradas e você pode navegar, marcar e trocar respostas até finalizar. As 15 questões não pontuadas da prova real não são identificáveis; aqui todas contam.' : key === 'adaptive' ? 'A cada resposta confirmada você vê a correção; a próxima questão fica mais difícil se você acertou e mais fácil se errou.' : 'O cronômetro continua salvo mesmo se a página for atualizada ou fechada. Se o simulado ficar parado, você decide se o tempo fora conta ou não.'}</div></div>
          <div class="btn-row"><button class="btn primary" type="submit">${UI.icon('play', 'sm')}Começar</button><a class="btn ghost" href="#/simulados">Cancelar</a></div>
        </form>
      </div>`;
    },
    mount({ el, route, cert, app }) {
      UI.on(el, 'click', '[data-discard]', async (e, b) => {
        if (await UI.confirm('Descartar simulado?', 'As respostas deste simulado em andamento serão apagadas e ele não entrará no histórico.', 'Descartar', true)) { await AWSA.exams.remove(b.dataset.discard); UI.toast('Simulado descartado'); app.render(); }
      });
      const form = UI.$('#new-exam', el);
      if (!form) return;
      const key = route.parts[2];
      const timerSel = form.querySelector('[name="timer"]');
      if (timerSel) timerSel.addEventListener('change', () => { UI.$('#custom-min', el).hidden = timerSel.value !== 'custom'; });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const btn = form.querySelector('[type="submit"]');
        btn.classList.add('busy'); btn.disabled = true;
        const fd = new FormData(form);
        const o = {};
        const doms = fd.getAll('dom').map(Number);
        if (doms.length) o.domains = doms;
        if (fd.get('task')) { o.tasks = [fd.get('task')]; o.domains = [Number(fd.get('task')[0])]; }
        if (route.query.d && !form.querySelector('[name="dom"]')) o.domains = [Number(route.query.d)];
        if (route.query.t && !form.querySelector('[name="task"]')) { o.tasks = [route.query.t]; o.domains = [Number(route.query.t[0])]; }
        if (fd.get('count')) o.count = U.clamp(parseInt(fd.get('count'), 10) || AWSA.MODES[key].count, 5, 100);
        if (key === 'domain') { o.minutes = Math.round((o.count || 20) * AWSA.MIN_PER_Q); o.balanceDomains = !o.domains || o.domains.length > 1; }
        if (key === 'custom') {
          const t = fd.get('timer');
          o.minutes = t === 'none' ? null : t === 'custom' ? U.clamp(parseInt(fd.get('minutes'), 10) || 35, 1, 240) : Math.round(o.count * AWSA.MIN_PER_Q);
          const diffs = fd.getAll('diff').map(Number); if (diffs.length) o.difficulties = diffs;
          const types = fd.getAll('type'); if (types.length) o.types = types;
          o.source = fd.get('source');
          o.feedback = fd.get('feedback');
          o.balanceDomains = !o.tasks && (!o.domains || o.domains.length > 1);
          if (o.source === 'review' || o.source === 'favorites' || o.source === 'wrong' || o.source === 'seen') { o.unseenBoost = 0; o.avoidLast = 0; }
        }
        if ((key === 'domain' || key === 'custom') && o.domains && o.domains.length === 1) o.title = `${AWSA.MODES[key].title} · ${o.tasks ? 'Task ' + o.tasks[0] : 'Domínio ' + o.domains[0]}`;
        try {
          const existing = await AWSA.exams.active(cert);
          if (existing && !(await UI.confirm('Há um simulado em andamento', `“${existing.title}” ainda não foi finalizado. Iniciar outro vai descartá-lo.`, 'Descartar e iniciar', true))) { btn.classList.remove('busy'); btn.disabled = false; return; }
          if (existing) await AWSA.exams.remove(existing.id);
          const ex = await AWSA.exams.create(cert, key, o);
          if (ex.warnings && ex.warnings.length) ex.warnings.forEach(w => UI.toast(w, { ms: 7000 }));
          app.navigate('#/prova/' + ex.id);
        } catch (err) {
          UI.toast(err.message, { kind: 'bad', ms: 7000 });
          btn.classList.remove('busy'); btn.disabled = false;
        }
      });
      // Modes without options start straight away from the setup confirmation.
    },
  };

  /* ================================================================ runner */
  AWSA.views.prova = {
    render: () => '<div class="page"><div class="skel" style="height:420px"></div></div>',
    async mount({ el, route, app }) {
      let exam = await AWSA.exams.get(route.parts[1]);
      if (!exam) { el.innerHTML = `<div class="page narrow"><div class="empty"><h3>Simulado não encontrado</h3><p>Ele pode ter sido descartado ou apagado.</p><a class="btn primary" href="#/simulados">Ir para simulados</a></div></div>`; return; }
      if (exam.status === 'finished') { app.navigate('#/resultado/' + exam.id); return; }
      if (exam.cert !== app.cert) await app.setCert(exam.cert, true);
      const cert = exam.cert;
      await AWSA.content.ensure(cert);
      app.focus(true);
      const immediate = exam.feedback === 'immediate';
      const total = () => exam.adaptive ? exam.adaptive.target : exam.qids.length;
      // ---- interruption handling for the countdown
      if (exam.timer && !exam.timer.paused) {
        const gap = AWSA.exams.gapOnResume(exam);
        if (gap > 120000) {
          const policy = AWSA.prefs.get('timerPolicy');
          let count = policy === 'real';
          if (policy === 'ask') count = await UI.dialog({ title: 'Simulado interrompido', body: `<p>Este simulado ficou parado por <b>${U.fmtDuration(gap)}</b> (página fechada ou navegador interrompido). Restavam ${U.fmtClock(exam.timer.remainingMs)}.</p><p>Na prova real o relógio não para. Como tratar esse intervalo?</p>`, buttons: [{ label: 'Não descontar o intervalo', value: false }, { label: 'Descontar, como na prova', value: true, kind: 'primary' }] });
          AWSA.exams.resumeTimer(exam, !!count);
        } else AWSA.exams.resumeTimer(exam, true);
        await AWSA.exams.save(exam);
      }
      let qStart = performance.now();
      const accTime = () => { const qid = exam.qids[exam.current]; const now = performance.now(); exam.timeOn[qid] = (exam.timeOn[qid] || 0) + (now - qStart); qStart = now; };
      const save = U.debounce(() => { AWSA.exams.beat(exam); AWSA.exams.save(exam); }, 400);
      let finishing = false;

      const paint = () => {
        const qid = exam.qids[exam.current];
        const q = AWSA.content.question(cert, qid);
        if (!q) { el.innerHTML = `<div class="page narrow"><div class="note bad">${UI.icon('alert')}<div>A questão ${U.esc(qid)} não existe mais no banco atual. <button class="btn sm" data-skip>Pular</button></div></div></div>`; return; }
        const sel = exam.answers[qid] || [];
        const locked = !!exam.locked[qid];
        const flagged = exam.flags.includes(qid);
        const n = exam.current + 1;
        const answeredCount = exam.qids.filter(id => (exam.answers[id] || []).length).length;
        const nTotal = total();
        const dense = nTotal > 30;
        const segs = exam.qids.map((id, i) => {
          const qq = AWSA.content.question(cert, id);
          const d = qq && AWSA.domainOf(cert, qq.domain);
          const done = (exam.answers[id] || []).length > 0;
          const isFlag = exam.flags.includes(id);
          const isCur = i === exam.current;
          const isMark = !dense || isCur || isFlag || i === 0 || i === nTotal - 1 || (i + 1) % 5 === 0;
          const cls = [done ? 'done' : '', isCur ? 'cur' : '', isFlag ? 'flag' : '', isMark ? 'stop' : ''].filter(Boolean).join(' ');
          return `<i class="${cls}" style="--seg:${d ? d.color : 'var(--text)'}"></i>`;
        }).join('') + (exam.adaptive ? Array.from({ length: Math.max(0, nTotal - exam.qids.length) }, (_, k) => `<i class="${!dense || (exam.qids.length + k + 1) % 5 === 0 ? 'stop' : ''}"></i>`).join('') : '');
        el.innerHTML = `<div class="exam">
          <div class="exam-top">
            <div class="row"><div class="row" style="gap:12px"><b>${U.esc(exam.title)}</b><span class="muted" style="font-size:var(--fs-2)">${UI.certCode(cert).replace('class="code"', 'class="tag pill cert-pill"')} Questão ${n} de ${nTotal}</span></div>
            <div class="row" style="gap:8px">${exam.timer ? `<b class="clock-mini num ${AWSA.exams.remaining(exam) < 300000 ? 'low' : ''}" id="clock-mini" aria-hidden="true">${U.fmtClock(AWSA.exams.remaining(exam))}</b>` : ''}<span class="muted num" style="font-size:var(--fs-2)" aria-live="polite">${answeredCount} respondidas · ${nTotal - answeredCount} sem resposta · ${exam.flags.length} marcadas</span></div></div>
            <div class="qline qline-exam${dense ? ' is-dense' : ''}" aria-hidden="true">${segs}</div>
          </div>
          <article class="qcard" aria-labelledby="stem">
            ${R.questionMeta(cert, q)}
            <p class="stem" id="stem">${U.esc(q.stem)}</p>
            ${R.choose(q)}
            ${R.options(q, exam.optOrder[qid], { selected: sel, reveal: locked })}
            ${locked ? `<div class="feedback ${exam.results[qid] ? 'ok' : 'bad'}"><h3>${UI.icon(exam.results[qid] ? 'check' : 'x')}${exam.results[qid] ? 'Resposta correta' : sel.length ? 'Resposta incorreta' : 'Sem resposta'}</h3>${R.explanation(cert, q)}${R.qActions(cert, q)}</div>` : ''}
            <div class="qnav">
              <button class="btn" type="button" data-nav="prev" ${exam.current === 0 ? 'disabled' : ''}>${UI.icon('left', 'sm')}Anterior</button>
              <button class="btn ${flagged ? 'is-on' : ''}" type="button" data-nav="flag" aria-pressed="${flagged}">${UI.icon('flag', 'sm')}${flagged ? 'Marcada' : 'Marcar para revisão'}</button>
              ${immediate && !locked ? `<button class="btn primary" type="button" data-nav="confirm" ${sel.length ? '' : 'disabled'}>Confirmar resposta</button>` : exam.current < total() - 1 ? `<button class="btn ${immediate ? 'primary' : 'dark'}" type="button" data-nav="next" ${immediate && exam.current >= exam.qids.length - 1 ? 'disabled' : ''}>Próxima${UI.icon('right', 'sm')}</button>` : `<button class="btn primary" type="button" data-nav="finish">Finalizar</button>`}
            </div>
          </article>
          <aside class="panel panel-pad sheet-panel stack" aria-label="Painel do simulado">
            ${exam.timer ? `<div class="timer ${AWSA.exams.remaining(exam) < 300000 ? 'low' : ''} ${exam.timer.paused ? 'paused' : ''}" role="timer" aria-label="Tempo restante"><span class="caps muted">${exam.timer.paused ? 'Pausado' : 'Tempo restante'}</span><b id="clock">${U.fmtClock(AWSA.exams.remaining(exam))}</b></div>
            <div class="btn-row"><button class="btn sm" type="button" data-nav="pause">${UI.icon(exam.timer.paused ? 'play' : 'pause', 'sm')}${exam.timer.paused ? 'Retomar' : 'Pausar'}</button><span class="muted" style="font-size:var(--fs-1)">Na prova real não há pausa.</span></div>` : `<div class="timer"><span class="caps muted">Sem cronômetro</span><b id="clock" class="num">${U.fmtClock(U.sum(Object.values(exam.timeOn)))}</b></div>`}
            <div><span class="caps muted">Navegação</span></div>
            <div class="sheet">${exam.qids.map((id, i) => { const a = (exam.answers[id] || []).length > 0; const cls = [i === exam.current ? 'cur' : '', exam.locked[id] ? (exam.results[id] ? 'ok' : 'bad') : a ? 'ans' : '', exam.flags.includes(id) ? 'flag' : ''].join(' '); return `<button type="button" class="${cls}" data-go="${i}" aria-label="Questão ${i + 1}${a ? ', respondida' : ', sem resposta'}${exam.flags.includes(id) ? ', marcada' : ''}">${i + 1}</button>`; }).join('')}</div>
            <div class="sheet-legend"><span><i class="a"></i>respondida</span><span><i></i>sem resposta</span><span><i class="f"></i>marcada</span></div>
            <div class="btn-row"><button class="btn sm ghost" type="button" data-act="report" data-q="${qid}" aria-pressed="${!!AWSA.marks.report(qid)}">${UI.icon('flag', 'sm')}<span>${AWSA.marks.report(qid) ? 'Problema reportado' : 'Reportar problema nesta questão'}</span></button></div>
            <div class="btn-row" style="margin-top:8px">${immediate ? '' : `<button class="btn primary" type="button" data-nav="finish">Revisar e finalizar</button>`}${immediate ? `<button class="btn" type="button" data-nav="finish">Encerrar sessão</button>` : ''}<a class="btn ghost" href="#/">Sair e continuar depois</a></div>
          </aside>
        </div>`;
      };
      const enter = (sel, cls) => { const n = el.querySelector(sel); if (n) { n.classList.add(cls); n.addEventListener('animationend', () => n.classList.remove(cls), { once: true }); } };
      const go = i => { if (i < 0 || i >= exam.qids.length) return; const dir = i > exam.current ? 'next' : 'prev'; accTime(); exam.current = i; if (!exam.visited.includes(exam.qids[i])) exam.visited.push(exam.qids[i]); save(); paint(); enter('.qcard', 'enter-' + dir); el.querySelector('.qcard').focus({ preventScroll: true }); window.scrollTo({ top: 0 }); };
      const select = oi => {
        const qid = exam.qids[exam.current]; const q = AWSA.content.question(cert, qid);
        if (exam.locked[qid]) return;
        let sel = (exam.answers[qid] || []).slice();
        if (q.type === 'single') sel = [oi];
        else if (sel.includes(oi)) sel = sel.filter(x => x !== oi);
        else { if (sel.length >= q.answer.length) { UI.toast(`Esta questão pede exatamente ${q.answer.length} alternativas. Desmarque uma antes.`); return; } sel.push(oi); }
        AWSA.exams.setAnswer(exam, qid, sel); save(); paint();
        enter(`.opt[data-oi="${oi}"]`, 'picked'); AWSA.haptic();
      };
      const finish = async (reason = 'user') => {
        if (finishing) return; finishing = true;
        accTime();
        await AWSA.exams.finish(exam, reason);
        app.focus(false);
        app.navigate('#/resultado/' + exam.id);
      };
      const askFinish = async () => {
        const blank = exam.qids.filter(id => !(exam.answers[id] || []).length).length;
        const flagged = exam.flags.length;
        const msg = immediate ? 'A sessão será encerrada e registrada no histórico.' : `${blank ? `<b>${U.plural(blank, 'questão está sem resposta', 'questões estão sem resposta')}</b> e conta${blank === 1 ? '' : 'm'} como errada${blank === 1 ? '' : 's'}. ` : 'Todas as questões foram respondidas. '}${flagged ? `${U.plural(flagged, 'questão continua marcada', 'questões continuam marcadas')} para revisão.` : ''} Depois de finalizar não é possível alterar respostas.`;
        const r = await UI.dialog({ title: immediate ? 'Encerrar sessão?' : 'Finalizar simulado?', body: `<p>${msg}</p>`, buttons: [{ label: 'Voltar ao simulado', value: false }, ...(!immediate && blank ? [{ label: 'Ir para a primeira sem resposta', value: 'blank' }] : []), { label: immediate ? 'Encerrar' : 'Finalizar', value: true, kind: 'primary' }] });
        if (r === 'blank') go(exam.qids.findIndex(id => !(exam.answers[id] || []).length));
        else if (r) finish('user');
      };
      paint();
      UI.on(el, 'click', '.opt', (e, b) => select(Number(b.dataset.oi)));
      UI.on(el, 'click', '[data-go]', (e, b) => go(Number(b.dataset.go)));
      UI.on(el, 'click', '[data-skip]', () => go(exam.current + 1));
      UI.on(el, 'click', '[data-nav]', async (e, b) => {
        const a = b.dataset.nav;
        if (a === 'prev') go(exam.current - 1);
        else if (a === 'next') go(exam.current + 1);
        else if (a === 'flag') { AWSA.exams.toggleFlag(exam, exam.qids[exam.current]); save(); paint(); enter('[data-nav="flag"]', 'picked'); AWSA.haptic(); }
        else if (a === 'finish') askFinish();
        else if (a === 'pause') { AWSA.exams.setPaused(exam, !exam.timer.paused); await AWSA.exams.save(exam); paint(); }
        else if (a === 'confirm') {
          accTime();
          const ok = await AWSA.exams.confirm(exam, exam.qids[exam.current]);
          paint(); enter('.feedback', 'enter-rise'); AWSA.haptic(ok ? 10 : [12, 60, 12]);
          UI.toast(ok ? 'Correta!' : 'Incorreta — veja a explicação', { kind: ok ? 'ok' : 'bad', ms: 2200 });
          if (exam.adaptive && exam.qids.length >= exam.adaptive.target && Object.keys(exam.locked).length >= exam.adaptive.target) UI.toast('Última questão do adaptativo. Encerre para ver o relatório.', { ms: 5000 });
          app.updateCounts();
        }
      });
      R.bindQActions(el, cert, paint);
      // ---- clock
      const tick = () => {
        const c = UI.$('#clock', el);
        if (!exam.timer) { if (c) c.textContent = U.fmtClock(U.sum(Object.values(exam.timeOn)) + (performance.now() - qStart)); return; }
        const rem = AWSA.exams.remaining(exam);
        if (c) c.textContent = U.fmtClock(rem);
        const cm = UI.$('#clock-mini', el); if (cm) { cm.textContent = U.fmtClock(rem); cm.classList.toggle('low', rem < 300000); }
        const t = c && c.closest('.timer'); if (t) t.classList.toggle('low', rem < 300000);
        if (exam.timer.paused) return;
        for (const [ms, label] of [[900000, '15 minutos'], [300000, '5 minutos'], [60000, '1 minuto']]) {
          if (rem <= ms && !exam.timer.warned[ms] && exam.timer.limitMs > ms) { exam.timer.warned[ms] = true; UI.toast(`Restam ${label}.`, { kind: 'bad', ms: 6000 }); save(); }
        }
        if (rem <= 0) { UI.toast('Tempo esgotado. O simulado foi finalizado automaticamente.', { kind: 'bad', ms: 6000 }); finish('time'); }
      };
      const iv = setInterval(tick, 1000);
      const persist = setInterval(() => { AWSA.exams.beat(exam); AWSA.exams.save(exam); }, 5000);
      const onHide = () => { if (document.hidden) { accTime(); AWSA.exams.beat(exam); AWSA.exams.save(exam); } };
      document.addEventListener('visibilitychange', onHide);
      const onUnload = () => { accTime(); AWSA.exams.beat(exam); AWSA.exams.save(exam); };
      addEventListener('pagehide', onUnload);
      AWSA.keyHandler = e => {
        const k = e.key.toLowerCase();
        const q = AWSA.content.question(cert, exam.qids[exam.current]); if (!q) return false;
        const order = exam.optOrder[q.id];
        let idx = -1;
        if (/^[1-6]$/.test(k)) idx = Number(k) - 1; else if (/^[a-f]$/.test(k) && k !== 'm') idx = 'abcdef'.indexOf(k);
        if (idx >= 0 && idx < order.length) { e.preventDefault(); select(order[idx]); return true; }
        if (e.key === 'ArrowRight') { e.preventDefault(); if (!immediate || exam.locked[q.id]) go(exam.current + 1); return true; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(exam.current - 1); return true; }
        if (k === 'm') { e.preventDefault(); AWSA.exams.toggleFlag(exam, q.id); save(); paint(); return true; }
        if (e.key === 'Enter') { const b = UI.$('[data-nav="confirm"]:not([disabled]), [data-nav="next"]:not([disabled])', el); if (b) { e.preventDefault(); b.click(); return true; } }
        return false;
      };
      app.wake.on();
      app.onLeave(() => { app.wake.off(); clearInterval(iv); clearInterval(persist); document.removeEventListener('visibilitychange', onHide); removeEventListener('pagehide', onUnload); AWSA.keyHandler = null; if (exam.status !== 'finished') { accTime(); AWSA.exams.beat(exam); AWSA.exams.save(exam); } app.focus(false); });
    },
  };

  /* ================================================================ report */
  AWSA.views.resultado = {
    render: () => '<div class="page"><div class="skel" style="height:320px"></div></div>',
    async mount({ el, route, app }) {
      const exam = await AWSA.exams.get(route.parts[1]);
      if (!exam || exam.status !== 'finished') { el.innerHTML = `<div class="page narrow"><div class="empty"><h3>Resultado indisponível</h3><a class="btn primary" href="#/simulados">Simulados</a></div></div>`; return; }
      if (exam.cert !== app.cert) await app.setCert(exam.cert, true);
      const cert = exam.cert, cfg = AWSA.cert(cert), r = exam.result;
      const target = AWSA.prefs.get('target');
      const prev = (await AWSA.exams.list(cert)).filter(e => e.status === 'finished' && e.id !== exam.id && e.result && e.finishedAt < exam.finishedAt);
      const last = prev[0], best = prev.length ? Math.max(...prev.map(e => e.result.pct)) : null;
      const delta = last ? r.pct - last.result.pct : null;
      const series = prev.slice(0, 9).reverse().concat([exam]);
      const wrongIds = exam.qids.filter(id => !exam.results[id] && (exam.answers[id] || []).length);
      const blankIds = exam.qids.filter(id => !(exam.answers[id] || []).length);
      // recommendations specific to this exam
      const domRows = cfg.domains.filter(d => r.byDomain[d.n]).map(d => ({ d, x: r.byDomain[d.n], pct: U.pct(r.byDomain[d.n].correct, r.byDomain[d.n].total) }));
      const weak = domRows.filter(o => o.pct < target).sort((a, z) => a.pct - z.pct);
      const c = AWSA.content.get(cert);
      const wrongTopics = U.groupBy(wrongIds.concat(blankIds).map(id => c.byId.get(id)).filter(Boolean), q => q.topic);
      const topTopics = Object.entries(wrongTopics).sort((a, z) => z[1].length - a[1].length).slice(0, 5);
      const conceptIds = Array.from(new Set(topTopics.flatMap(([, qs]) => qs.flatMap(q => c.conceptsByQ.get(q.id) || [])))).slice(0, 6);
      el.innerHTML = `<div class="page">
        <div class="page-head"><div><h1>${U.esc(exam.title)} · resultado</h1><p>${UI.certCode(cert).replace('class="code"', 'class="tag pill cert-pill"')} ${U.esc(cfg.name)} · finalizado em ${U.fmtDateTime(exam.finishedAt)}${exam.endReason === 'time' ? ' · encerrado por tempo esgotado' : ''}</p></div>
          <div class="btn-row"><a class="btn dark" href="#/revisao/${exam.id}">Correção comentada</a>${wrongIds.length + blankIds.length ? `<button class="btn" type="button" id="redo">Refazer erradas (${wrongIds.length + blankIds.length})</button>` : ''}</div></div>
        <section class="panel panel-pad"><div class="score">
          <div><div class="big">${r.pct}<small>%</small></div><div class="muted" style="font-size:var(--fs-2);margin-top:8px">${r.correct} de ${r.total} corretas</div></div>
          <div class="stack">
            <div class="note ${r.pct >= target ? 'ok' : 'warn'}">${UI.icon(r.pct >= target ? 'check' : 'target')}<div><b>${r.pct >= target ? `Acima da sua meta de ${target}%.` : `Abaixo da sua meta de ${target}%.`}</b> ${delta == null ? 'Este é o primeiro simulado registrado nesta certificação.' : `${delta >= 0 ? '+' : ''}${delta} pontos em relação ao anterior (${last.result.pct}%); seu melhor resultado anterior foi ${best}%.`}</div></div>
            <div class="note">${UI.icon('info')}<div>A AWS informa o resultado como nota escalonada de 100 a 1.000 (mínimo ${cfg.passing}), com modelo compensatório, e não publica a fórmula de conversão. Este percentual de acertos <b>não é</b> a nota oficial nem uma conversão dela.</div></div>
          </div></div></section>
        <dl class="strip" style="margin-top:24px">
          <div><dt>Acertos</dt><dd>${r.correct}</dd></div><div><dt>Erros</dt><dd>${r.wrong}</dd></div><div><dt>Sem resposta</dt><dd>${r.blank}</dd></div>
          <div><dt>Tempo usado</dt><dd>${U.fmtDuration(r.timeUsedMs)}${r.limitMs ? ` <small>de ${U.fmtDuration(r.limitMs)}</small>` : ''}</dd></div>
          <div><dt>Média por questão</dt><dd>${U.fmtClock(r.avgPerQMs)}</dd></div><div><dt>Marcadas</dt><dd>${exam.flags.length}</dd></div>
        </dl>
        <section class="panel" style="margin-top:24px" aria-labelledby="rmap-h"><div class="panel-head"><h2 id="rmap-h">Mapa deste simulado</h2><span class="muted" style="font-size:var(--fs-1)">meta ${target}% · ${r.correct}/${r.total} corretas</span></div><div class="panel-body">${UI.metro(cert, UI.metroData(cert, UI.resultBreakdown(r), true), { exam: true })}</div></section>
        <div class="grid cols-2" style="margin-top:24px;align-items:start">
          <section class="panel"><div class="panel-head"><h2>Desempenho por dificuldade</h2></div><div class="panel-body">${UI.bars([1, 2, 3, 4].filter(d => r.byDifficulty[d]).map(d => ({ label: AWSA.DIFF[d], value: U.pct(r.byDifficulty[d].correct, r.byDifficulty[d].total), sub: `${r.byDifficulty[d].correct}/${r.byDifficulty[d].total}` })), target)}
            ${r.byType.multi ? `<p class="muted" style="font-size:var(--fs-2);margin-top:16px">Múltipla resposta: ${r.byType.multi.correct}/${r.byType.multi.total} · múltipla escolha: ${(r.byType.single || { correct: 0 }).correct}/${(r.byType.single || { total: 0 }).total}</p>` : ''}</div></section>
          <section class="panel"><div class="panel-head"><h2>Comparação com simulados anteriores</h2></div><div class="panel-body">${series.length > 1 ? UI.lineChart({ series: [{ name: 'Acertos', color: cfg.badge, points: series.map(e => ({ y: e.result.pct, tip: `${U.fmtDate(e.finishedAt)} · ${e.title}: ${e.result.pct}%` })) }], labels: series.map(e => U.fmtDate(e.finishedAt).slice(0, 5)), goal: target }) : '<p class="muted" style="font-size:var(--fs-2)">O gráfico de evolução aparece a partir do segundo simulado.</p>'}</div></section>
        </div>
        <div style="margin-top:24px">
          <section class="panel"><div class="panel-head"><h2>Próximos assuntos para estudar</h2></div><div class="panel-body">
            ${weak.length ? `<p style="font-size:var(--fs-2)">Domínios abaixo da meta neste simulado: ${weak.map(o => `<b>${U.esc(o.d.name)}</b> (${o.pct}%)`).join(', ')}.</p>` : `<p style="font-size:var(--fs-2)">Nenhum domínio ficou abaixo da meta de ${target}% neste simulado.</p>`}
            ${topTopics.length ? `<ul style="margin:12px 0 0;padding-left:1.2em;font-size:var(--fs-2);display:grid;gap:6px">${topTopics.map(([t, qs]) => `<li>${U.esc(t)} — ${U.plural(qs.length, 'erro', 'erros')}</li>`).join('')}</ul>` : ''}
            ${conceptIds.length ? `<div class="btn-row" style="margin-top:16px">${conceptIds.map(id => `<a class="btn sm" href="#/conceitos/${id}">${U.esc(c.conceptById.get(id).name)}</a>`).join('')}</div>` : ''}
            <div class="btn-row" style="margin-top:16px">${weak[0] ? `<a class="btn sm dark" href="#/simulados/novo/domain?d=${weak[0].d.n}">Simulado do domínio ${weak[0].d.n}</a>` : ''}<a class="btn sm" href="#/flashcards/estudar?f=due">Flashcards do dia</a></div>
          </div></section>
        </div>
        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Correção por questão</h2><div class="btn-row"><a class="btn sm" href="#/revisao/${exam.id}?f=wrong">Erradas (${wrongIds.length})</a><a class="btn sm" href="#/revisao/${exam.id}?f=blank">Sem resposta (${blankIds.length})</a><a class="btn sm" href="#/revisao/${exam.id}?f=flag">Marcadas (${exam.flags.length})</a></div></div>
          <div class="panel-body"><div class="sheet">${exam.qids.map((id, i) => `<a class="${exam.results[id] ? 'ok' : (exam.answers[id] || []).length ? 'bad' : ''}" href="#/revisao/${exam.id}?i=${i}" aria-label="Questão ${i + 1}: ${exam.results[id] ? 'correta' : (exam.answers[id] || []).length ? 'errada' : 'sem resposta'}">${i + 1}</a>`).join('')}</div>
          <div class="sheet-legend"><span><i style="background:var(--ok);border-color:var(--ok)"></i>correta</span><span><i style="background:var(--bad);border-color:var(--bad)"></i>errada</span><span><i></i>sem resposta</span></div></div></section>
      </div>`;
      const redo = UI.$('#redo', el);
      if (redo) redo.addEventListener('click', async () => {
        try {
          const ids = wrongIds.concat(blankIds);
          const existing = await AWSA.exams.active(cert);
          if (existing && !(await UI.confirm('Há um simulado em andamento', `“${existing.title}” será descartado.`, 'Descartar e iniciar', true))) return;
          if (existing) await AWSA.exams.remove(existing.id);
          const ex = await AWSA.exams.create(cert, 'custom', { title: 'Refazer erradas · ' + exam.title, ids, count: ids.length, minutes: Math.round(ids.length * AWSA.MIN_PER_Q), source: 'all', balanceDomains: false, unseenBoost: 0, avoidLast: 0 });
          app.navigate('#/prova/' + ex.id);
        } catch (e) { UI.toast(e.message, { kind: 'bad' }); }
      });
    },
  };

  /* ================================================================ review */
  AWSA.views.revisao = {
    render: () => '<div class="page"><div class="skel" style="height:420px"></div></div>',
    async mount({ el, route, app }) {
      const exam = await AWSA.exams.get(route.parts[1]);
      if (!exam || exam.status !== 'finished') { el.innerHTML = `<div class="page narrow"><div class="empty"><h3>Correção indisponível</h3><a class="btn primary" href="#/simulados">Simulados</a></div></div>`; return; }
      if (exam.cert !== app.cert) await app.setCert(exam.cert, true);
      const cert = exam.cert;
      const filters = { all: 'Todas', wrong: 'Erradas', ok: 'Corretas', blank: 'Sem resposta', flag: 'Marcadas' };
      let f = filters[route.query.f] ? route.query.f : 'all';
      const match = id => f === 'all' ? true : f === 'wrong' ? !exam.results[id] && (exam.answers[id] || []).length > 0 : f === 'ok' ? !!exam.results[id] : f === 'blank' ? !(exam.answers[id] || []).length : exam.flags.includes(id);
      let list = exam.qids.map((id, i) => ({ id, i })).filter(x => match(x.id));
      let pos = 0;
      if (route.query.i != null) { f = 'all'; list = exam.qids.map((id, i) => ({ id, i })); pos = U.clamp(Number(route.query.i) || 0, 0, list.length - 1); }
      const paint = () => {
        const counts = Object.fromEntries(Object.keys(filters).map(k => [k, exam.qids.filter(id => k === 'all' || (k === 'wrong' ? !exam.results[id] && (exam.answers[id] || []).length > 0 : k === 'ok' ? !!exam.results[id] : k === 'blank' ? !(exam.answers[id] || []).length : exam.flags.includes(id))).length]));
        if (!list.length) { el.innerHTML = `<div class="page"><div class="page-head"><h1>Correção comentada</h1><a class="btn" href="#/resultado/${exam.id}">Voltar ao relatório</a></div><div class="tabs" role="tablist">${Object.entries(filters).map(([k, l]) => `<button role="tab" type="button" data-f="${k}" aria-selected="${k === f}">${l} (${counts[k]})</button>`).join('')}</div><div class="empty"><h3>Nenhuma questão neste filtro</h3></div></div>`; return; }
        const { id, i } = list[pos];
        const q = AWSA.content.question(cert, id);
        const sel = exam.answers[id] || [];
        el.innerHTML = `<div class="page">
          <div class="page-head"><div><h1>Correção comentada</h1><p>${U.esc(exam.title)} · ${U.fmtDateTime(exam.finishedAt)}</p></div><a class="btn" href="#/resultado/${exam.id}">Voltar ao relatório</a></div>
          <div class="tabs" role="tablist">${Object.entries(filters).map(([k, l]) => `<button role="tab" type="button" data-f="${k}" aria-selected="${k === f}">${l} (${counts[k]})</button>`).join('')}</div>
          <div class="exam review tabpane">
            <article class="qcard">${q ? `
              <div class="row" style="justify-content:space-between;margin-bottom:12px"><b>Questão ${i + 1} de ${exam.qids.length}</b><span class="tag ${exam.results[id] ? 'ok' : 'bad'}">${UI.icon(exam.results[id] ? 'check' : 'x', 'sm')}${exam.results[id] ? 'Acertou' : sel.length ? 'Errou' : 'Não respondeu'}</span></div>
              ${R.questionMeta(cert, q, exam.flags.includes(id) ? '<span class="tag warn">' + UI.icon('flag', 'sm') + 'marcada</span>' : '')}
              <p class="stem">${U.esc(q.stem)}</p>${R.choose(q)}
              ${R.options(q, exam.optOrder[id], { selected: sel, reveal: true })}
              <div class="feedback ${exam.results[id] ? 'ok' : 'bad'}">${R.explanation(cert, q)}${R.qActions(cert, q)}</div>` : `<p>Esta questão não existe mais no banco atual.</p>`}
              <div class="qnav"><button class="btn" type="button" data-p="-1" ${pos === 0 ? 'disabled' : ''}>${UI.icon('left', 'sm')}Anterior</button><span class="muted num" style="align-self:center;font-size:var(--fs-2)">${pos + 1} / ${list.length}</span><button class="btn dark" type="button" data-p="1" ${pos >= list.length - 1 ? 'disabled' : ''}>Próxima${UI.icon('right', 'sm')}</button></div>
            </article>
            <aside class="panel panel-pad sheet-panel" style="top:calc(var(--band-h) + 24px)"><span class="caps muted">Questões</span><div class="sheet" style="margin-top:12px">${list.map((x, k) => `<button type="button" data-k="${k}" class="${k === pos ? 'cur' : ''} ${exam.results[x.id] ? 'ok' : (exam.answers[x.id] || []).length ? 'bad' : ''} ${exam.flags.includes(x.id) ? 'flag' : ''}" aria-label="Questão ${x.i + 1}">${x.i + 1}</button>`).join('')}</div></aside>
          </div></div>`;
      };
      paint();
      UI.on(el, 'click', '[data-f]', (e, b) => { f = b.dataset.f; list = exam.qids.map((id, i) => ({ id, i })).filter(x => match(x.id)); pos = 0; paint(); });
      UI.on(el, 'click', '[data-p]', (e, b) => { pos = U.clamp(pos + Number(b.dataset.p), 0, list.length - 1); paint(); window.scrollTo({ top: 0 }); });
      UI.on(el, 'click', '[data-k]', (e, b) => { pos = Number(b.dataset.k); paint(); window.scrollTo({ top: 0 }); });
      R.bindQActions(el, cert, paint);
      AWSA.keyHandler = e => { if (e.key === 'ArrowRight') { pos = U.clamp(pos + 1, 0, list.length - 1); paint(); return true; } if (e.key === 'ArrowLeft') { pos = U.clamp(pos - 1, 0, list.length - 1); paint(); return true; } return false; };
      app.onLeave(() => { AWSA.keyHandler = null; });
    },
  };
})(window);
