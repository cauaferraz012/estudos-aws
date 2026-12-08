/* AWS ACADEMY — dashboard ("Painel"). */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;

  async function continueBlock(cert) {
    const last = await AWSA.db.kvGet('last:' + cert, null);
    const active = await AWSA.exams.active(cert);
    if (active) {
      const answered = Object.keys(active.answers).filter(k => (active.answers[k] || []).length).length;
      const rem = AWSA.exams.remaining(active);
      return `<section class="continue reversed" aria-label="Continuar de onde parei">
        <h2 class="cont-title">${U.esc(active.title)}</h2>
        <p class="muted">Questão ${active.current + 1} de ${active.adaptive ? active.adaptive.target : active.qids.length} · ${answered} respondida${answered === 1 ? '' : 's'}${rem != null ? ' · ' + U.fmtClock(rem) + ' restantes' + (active.timer.paused ? ' (pausado)' : '') : ''}</p>
        <div class="bar" aria-hidden="true"><i style="width:${U.pct(answered, active.adaptive ? active.adaptive.target : active.qids.length)}%"></i></div>
        <p class="muted" style="font-size:var(--fs-2)">${active.flags.length ? U.plural(active.flags.length, 'questão marcada', 'questões marcadas') + ' para revisão' : 'Nenhuma questão marcada'}</p>
        <div class="btn-row" style="margin-top:16px"><a class="btn primary" href="#/prova/${active.id}">${UI.icon('play', 'sm')}Retomar</a></div>
      </section>`;
    }
    let body = '';
    if (last && last.type === 'result') {
      const ex = await AWSA.exams.get(last.id);
      if (ex && ex.result) body = `<h2 class="cont-title">${U.esc(ex.title)}: ${ex.result.pct}%</h2><p class="muted">Finalizado em ${U.fmtDateTime(ex.finishedAt)}. Revise a correção enquanto as questões estão frescas.</p><div class="btn-row" style="margin-top:16px"><a class="btn primary" href="#/revisao/${ex.id}?f=wrong">Ver questões erradas</a><a class="btn on-dark" href="#/resultado/${ex.id}">Relatório</a></div>`;
    } else if (last && last.type === 'concept') {
      const c = AWSA.content.get(cert).conceptById.get(last.id);
      if (c) body = `<h2 class="cont-title">${U.esc(c.name)}</h2><p class="muted">Você parou na leitura deste conceito.</p><div class="btn-row" style="margin-top:16px"><a class="btn primary" href="#/conceitos/${c.id}">Continuar leitura</a></div>`;
    } else if (last && last.type === 'flash') {
      body = `<h2 class="cont-title">Sessão de flashcards</h2><p class="muted">${U.plural(AWSA.flash.dueCount(cert), 'cartão para hoje', 'cartões para hoje')}.</p><div class="btn-row" style="margin-top:16px"><a class="btn primary" href="#/flashcards/estudar?f=due">Continuar revisão</a></div>`;
    }
    if (!body) body = `<h2 class="cont-title">Comece por um diagnóstico</h2><p class="muted">Um simulado rápido de 10 questões já acende as primeiras estações do mapa e calibra as recomendações.</p><div class="btn-row" style="margin-top:16px"><a class="btn primary" href="#/simulados/novo/quick">${UI.icon('play', 'sm')}Simulado rápido</a><a class="btn on-dark" href="#/simulados/novo/full">Prova completa</a></div>`;
    return `<section class="continue reversed" aria-label="Continuar de onde parei">${body}</section>`;
  }

  AWSA.views.painel = {
    async render({ cert }) {
      const cfg = AWSA.cert(cert);
      const ready = {};
      for (const id of AWSA.CERT_IDS) ready[id] = await AWSA.stats.readiness(id);
      const b = AWSA.stats.breakdown(cert);
      const answered = b.attempts.filter(a => !a.blank).length;
      const exams = (await AWSA.exams.list(cert)).filter(e => e.status === 'finished' && e.result);
      const best = exams.length ? Math.max(...exams.map(e => e.result.pct)) : null;
      const lastEx = exams[0];
      const fs = AWSA.flash.summary(cert);
      const reviewOpen = new Set([...AWSA.marks.list('review', cert).map(m => m.qid), ...Array.from(AWSA.history.map(cert).entries()).filter(([, h]) => h.lastCorrect === false).map(([q]) => q)]).size;
      const recs = AWSA.stats.recommendations(cert);
      const recColor = r => r.kind === 'domain' ? AWSA.domainOf(cert, r.domain).color : 'var(--text)';
      const meta = AWSA.content.meta().certs[cert] || {};
      // exam countdown (date set in the study plan; the plan syncs with the other devices)
      const examDays = {};
      for (const id of AWSA.CERT_IDS) { const p = (await AWSA.db.kvGet('plan:' + id, {})) || {}; examDays[id] = p.examDate ? U.daysBetween(U.todayKey(), p.examDate) : null; }
      const readyCard = id => {
        const r = ready[id], c = AWSA.cert(id);
        const p = r.parts;
        return `<button class="ready-card" type="button" data-cert="${id}" aria-current="${id === cert}" aria-label="Prontidão ${c.shortName}: ${r.value}%. ${id === cert ? 'Ambiente atual' : 'Trocar para este ambiente'}">
          <span class="what"><b>${UI.certCode(id)}${U.esc(c.shortName)} · <span class="nw">${id}</span></b><span class="meta"><span>Prontidão estimada</span><span>${U.plural(r.answered, 'resposta', 'respostas')}</span><span>${U.plural(r.exams, 'simulado longo', 'simulados longos')}</span>${examDays[id] != null && examDays[id] >= 0 ? `<span class="exam-days">${examDays[id] === 0 ? 'prova hoje' : 'prova em ' + U.plural(examDays[id], 'dia', 'dias')}</span>` : ''}</span>
            <span class="parts" aria-hidden="true"><span>Desempenho<i style="--v:${Math.round(p.perf * 100)}%"></i></span><span>Cobertura<i style="--v:${Math.round(p.coverage * 100)}%"></i></span><span>Simulados<i style="--v:${Math.round(p.examScore * 100)}%"></i></span><span>Constância<i style="--v:${Math.round(p.consistency * 100)}%"></i></span></span></span>
          <span class="fig">${r.value}<small>%</small></span>
        </button>`;
      };
      return `<div class="page dash">
        <div class="page-head"><div><h1>Painel</h1><p>Prontidão é um indicador calculado com seus acertos (50%), cobertura dos task statements (25%), simulados longos (15%) e constância nos últimos 14 dias (10%). Não é garantia de aprovação.</p></div></div>
        <div class="ready">${AWSA.CERT_IDS.map(readyCard).join('')}</div>
        <div class="split">
          <div class="stack-lg">
            <section class="panel" aria-labelledby="map-h">
              <div class="panel-head"><h2 id="map-h">Mapa de domínios · ${cert}</h2><a class="btn sm ghost" href="#/desempenho">Detalhes ${UI.icon('right', 'sm')}</a></div>
              <div class="panel-body">${UI.metro(cert, UI.metroData(cert))}</div>
            </section>
            <dl class="strip" aria-label="Números de ${cert}">
              <div><dt>Respondidas</dt><dd>${U.fmtNum(answered)} <small>/ ${U.fmtNum(meta.questions || 0)}</small></dd></div>
              <div><dt>Acertos</dt><dd>${b.total ? U.pct(b.correct, b.total) + '%' : '—'}</dd></div>
              <div><dt>Simulados</dt><dd>${exams.length}</dd></div>
              <div><dt>Melhor</dt><dd>${best == null ? '—' : best + '%'}</dd></div>
              <div><dt>Último</dt><dd>${lastEx ? lastEx.result.pct + '%' : '—'}</dd></div>
              <div><dt>Tempo de estudo</dt><dd>${U.fmtDuration(AWSA.study.totalSeconds(cert) * 1000)}</dd></div>
              <div><dt>Sequência</dt><dd>${AWSA.study.streak()} <small>dia${AWSA.study.streak() === 1 ? '' : 's'}</small></dd></div>
              <div><dt>Para revisar</dt><dd>${reviewOpen} <small>questões</small></dd></div>
              <div><dt>Flashcards hoje</dt><dd>${fs.due} <small>de ${fs.total}</small></dd></div>
            </dl>
          </div>
          <div class="stack-lg">
            ${await continueBlock(cert)}
            ${(() => { const rv = AWSA.review.state(cert), fcDue = AWSA.flash.dueCount(cert), n = Math.min(20, rv.due.length);
              return `<section class="panel" aria-labelledby="rev-h"><div class="panel-head"><h2 id="rev-h">Revisão do dia</h2></div><div class="panel-body stack">
                ${n || fcDue ? `<p style="font-size:var(--fs-2)">${rv.due.length ? `<b>${U.plural(rv.due.length, 'questão errada', 'questões erradas')}</b> para rever hoje` : 'Nenhuma questão para rever hoje'}${fcDue ? ` e <b>${U.plural(fcDue, 'flashcard', 'flashcards')}</b> vencidos` : ''}. Cada acerto seguido afasta a questão (2, 6, 14 dias); 4 acertos seguidos e ela sai da revisão.</p>
                <div class="btn-row">${n ? `<button class="btn primary" type="button" id="rev-start">${UI.icon('play', 'sm')}Rever ${U.plural(n, 'questão', 'questões')}</button>` : ''}${fcDue ? `<a class="btn" href="#/flashcards/estudar?f=due">${UI.icon('cards', 'sm')}Flashcards de hoje</a>` : ''}</div>`
                : `<p style="font-size:var(--fs-2)">Tudo em dia. ${rv.next ? `A próxima questão volta para revisão em ${U.fmtDate(rv.next)}.` : 'Quando você errar uma questão, ela volta aqui para ser revista no tempo certo.'}${rv.graduated ? ` ${U.plural(rv.graduated, 'questão já foi consolidada', 'questões já foram consolidadas')}.` : ''}</p>`}
                ${examDays[cert] == null ? `<p class="muted" style="font-size:var(--fs-1)">Sem data de prova definida. <a href="#/plano">Defina no Plano de estudos</a> para ver a contagem regressiva e a meta diária até lá.</p>` : ''}
              </div></section>`; })()}
            <section class="panel" aria-labelledby="rec-h">
              <div class="panel-head"><h2 id="rec-h">Recomendado agora</h2></div>
              <div class="panel-body"><div class="recs">${recs.map(r => `<div class="rec"><span class="dot" style="background:${recColor(r)}"></span><div>${U.esc(r.text)}${r.action ? `<br><a href="${r.action.href}">${U.esc(r.action.label)}</a>` : ''}</div></div>`).join('')}</div></div>
            </section>
            <section class="panel" aria-labelledby="fc-h">
              <div class="panel-head"><h2 id="fc-h">Flashcards</h2><a class="btn sm ghost" href="#/flashcards">Abrir</a></div>
              <div class="panel-body"><dl class="strip" style="border:0;grid-template-columns:repeat(2,1fr)"><div><dt>Revisar hoje</dt><dd>${fs.due}</dd></div><div><dt>Dominados</dt><dd>${fs.mastered}</dd></div><div><dt>Aprendendo</dt><dd>${fs.learning + fs.review}</dd></div><div><dt>Novos</dt><dd>${fs.new}</dd></div></dl>
              ${fs.due ? `<a class="btn dark" style="width:100%;margin-top:12px" href="#/flashcards/estudar?f=due">Revisar ${fs.due} agora</a>` : `<a class="btn" style="width:100%;margin-top:12px" href="#/flashcards/estudar?f=new">Aprender cartões novos</a>`}</div>
            </section>
          </div>
        </div>
      </div>`;
    },
    mount({ el, app, cert }) {
      const rv = UI.$('#rev-start', el);
      if (rv) rv.addEventListener('click', async () => {
        const ids = AWSA.review.state(cert).due.slice(0, 20);
        try {
          const existing = await AWSA.exams.active(cert);
          if (existing && !(await UI.confirm('Há um simulado em andamento', `“${existing.title}” será descartado.`, 'Descartar e começar', true))) return;
          if (existing) await AWSA.exams.remove(existing.id);
          const ex = await AWSA.exams.create(cert, 'practice', { ids, count: ids.length, title: 'Revisão do dia', balanceDomains: false, unseenBoost: 0, avoidLast: 0, wrongBoost: 3 });
          app.navigate('#/prova/' + ex.id);
        } catch (err) { UI.toast(err.message, { kind: 'bad' }); }
      });
      UI.$$('.ready-card', el).forEach(b => b.addEventListener('click', () => { if (b.dataset.cert !== app.cert) app.switchCert(b.dataset.cert); }));
    },
  };
})(window);
