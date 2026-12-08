/* AWS ACADEMY — "Meu desempenho" (history, charts, wrong-answer ranking, recommendations) and the error notebook. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;

  AWSA.views.desempenho = {
    render: () => '<div class="page"><div class="skel" style="height:420px"></div></div>',
    async mount({ el, route, cert }) {
      const cfg = AWSA.cert(cert);
      let tab = route.query.tab || 'visao';
      const tabs = { visao: 'Visão geral', historico: 'Histórico de simulados', erros: 'Ranking de erros', mapa: 'Mapa de dificuldades', comparar: 'Comparar certificações' };
      const target = AWSA.prefs.get('target');
      const exams = (await AWSA.exams.list(cert)).filter(e => e.status === 'finished' && e.result);
      const b = AWSA.stats.breakdown(cert);
      const paint = async () => {
        let body = '';
        if (tab === 'visao') {
          const recs = AWSA.stats.recommendations(cert);
          const chron = exams.slice().reverse();
          // weekly accuracy evolution from all attempts
          const weeks = U.groupBy(b.attempts, a => { const d = new Date(a.ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return U.todayKey(d); });
          const wk = Object.keys(weeks).sort().slice(-12);
          body = `<section class="panel" style="margin-bottom:24px" aria-labelledby="pmap-h"><div class="panel-head"><h2 id="pmap-h">Mapa de domínios · ${cert}</h2><span class="muted" style="font-size:var(--fs-1)">todas as suas respostas</span></div><div class="panel-body">${UI.metro(cert, UI.metroData(cert, b))}</div></section>
          <div class="grid cols-2">
            <section class="panel"><div class="panel-head"><h2>Evolução de acertos por semana</h2></div><div class="panel-body">${wk.length ? UI.lineChart({ series: [{ name: 'Acertos', color: cfg.badge, points: wk.map(k => ({ y: U.pct(weeks[k].filter(a => a.correct).length, weeks[k].length), tip: `Semana de ${k.split('-').reverse().join('/')}: ${U.pct(weeks[k].filter(a => a.correct).length, weeks[k].length)}% em ${weeks[k].length} respostas` })) }], labels: wk.map(k => k.slice(8) + '/' + k.slice(5, 7)), goal: target }) : '<p class="muted">Sem respostas ainda.</p>'}</div></section>
            <section class="panel"><div class="panel-head"><h2>Desempenho nos últimos simulados</h2></div><div class="panel-body">${chron.length ? UI.lineChart({ series: [{ name: 'Simulados', color: 'var(--text)', points: chron.slice(-12).map(e => ({ y: e.result.pct, tip: `${U.fmtDate(e.finishedAt)} · ${e.title}: ${e.result.pct}% (${e.result.correct}/${e.result.total})` })) }], labels: chron.slice(-12).map(e => U.fmtDate(e.finishedAt).slice(0, 5)), goal: target }) : '<p class="muted">Finalize um simulado para ver a curva.</p>'}</div></section>
          </div>
          <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Recomendações a partir dos seus resultados</h2></div><div class="panel-body"><div class="recs">${recs.map(r => `<div class="rec"><span class="dot" style="background:${r.kind === 'domain' ? AWSA.domainOf(cert, r.domain).color : 'var(--text)'}"></span><div>${U.esc(r.text)}${r.action ? `<br><a href="${r.action.href}">${U.esc(r.action.label)}</a>` : ''}</div></div>`).join('')}</div></div></section>
          <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Calendário de estudos</h2><span class="muted" style="font-size:var(--fs-1)">${U.plural(AWSA.study.streak(), 'dia seguido', 'dias seguidos')} · ${U.plural(AWSA.study.activeDaysIn(30), 'dia ativo', 'dias ativos')} em 30</span></div><div class="panel-body">${UI.heatmap(AWSA.study.days())}</div></section>`;
        } else if (tab === 'historico') {
          body = exams.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Simulado</th><th class="num">Nota</th><th class="num">Acertos</th><th class="num">Questões</th><th class="num">Tempo</th><th>Por domínio</th><th></th></tr></thead><tbody>${exams.map(e => `<tr class="clickable" data-href="#/resultado/${e.id}"><td>${U.fmtDateTime(e.finishedAt)}</td><td>${U.esc(e.title)}</td><td class="num"><b>${e.result.pct}%</b></td><td class="num">${e.result.correct}</td><td class="num">${e.result.total}</td><td class="num">${U.fmtDuration(e.result.timeUsedMs)}</td><td><span class="row" style="gap:10px">${cfg.domains.filter(d => e.result.byDomain[d.n]).map(d => `<span class="tag" title="${U.esc(d.name)}"><span class="dnum ${d.color.includes('amarela') ? 'amarela' : ''}" style="background:${d.color}">${d.n}</span>${U.pct(e.result.byDomain[d.n].correct, e.result.byDomain[d.n].total)}%</span>`).join('')}</span></td><td><a href="#/revisao/${e.id}">Revisar</a></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Nenhum simulado finalizado em ${cert}</h3><p>Cada simulado finalizado fica aqui com data, nota, tempo e desempenho por domínio, e pode ser reaberto com todas as respostas e explicações.</p><a class="btn primary" href="#/simulados">Fazer um simulado</a></div>`;
        } else if (tab === 'erros') {
          const rank = AWSA.stats.wrongRanking(cert).slice(0, 100);
          body = rank.length ? `<div class="table-wrap"><table><thead><tr><th>Questão</th><th>Assunto</th><th>Dificuldade</th><th class="num">Erros</th><th class="num">Acertos depois</th><th>Última tentativa</th></tr></thead><tbody>${rank.map(x => `<tr class="clickable" data-href="#/questao/${x.qid}"><td style="max-width:420px">${U.esc(x.q.stem.length > 110 ? x.q.stem.slice(0, 107) + '…' : x.q.stem)}</td><td>${UI.domainTag(cert, x.q.domain, { short: true })} ${U.esc(x.q.topic)}</td><td>${AWSA.DIFF[x.q.difficulty]}</td><td class="num"><b>${x.wrong}</b></td><td class="num">${x.fixedAfterWrong}</td><td>${U.fmtDate(x.lastTs)} · <span class="tag ${x.lastCorrect ? 'ok' : 'bad'}">${x.lastCorrect ? 'acertou' : 'errou'}</span></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Nenhum erro registrado</h3><p>As questões que você erra entram neste ranking com a contagem de erros, acertos posteriores e a última tentativa.</p></div>`;
        } else if (tab === 'mapa') {
          const doms = cfg.domains.map(d => { const x = b.byDomain[d.n]; return { label: UI.domainTag(cert, d.n, { short: true }) + ' ' + U.esc(d.name), value: x ? U.pct(x.c, x.n) : null, color: d.color, sub: x ? `${x.c}/${x.n} · peso ${d.weight}%` : 'sem respostas' }; });
          const tasks = cfg.domains.flatMap(d => Object.entries(d.tasks).map(([t, l]) => { const x = b.byTask[t]; return { label: `<b>${t}</b> ${U.esc(l)}`, value: x ? U.pct(x.c, x.n) : null, color: d.color, sub: x ? `${x.c}/${x.n}` : 'sem respostas' }; }));
          const topics = Object.entries(b.byTopic).filter(([, x]) => x.n >= 2).map(([t, x]) => ({ t, x, err: x.n - x.c, acc: x.c / x.n })).sort((a, z) => a.acc - z.acc || z.err - a.err).slice(0, 15);
          // per-domain evolution across exams
          const chron = exams.slice().reverse().slice(-10);
          const avgTime = chron.map(e => ({ y: Math.round(e.result.avgPerQMs / 1000), tip: `${U.fmtDate(e.finishedAt)}: ${Math.round(e.result.avgPerQMs / 1000)} s por questão` }));
          body = `<div class="grid cols-2"><section class="panel"><div class="panel-head"><h2>Aproveitamento por domínio</h2></div><div class="panel-body">${UI.bars(doms, target)}</div></section>
            <section class="panel"><div class="panel-head"><h2>Assuntos com mais erros</h2></div><div class="panel-body">${topics.length ? UI.bars(topics.map(o => ({ label: U.esc(o.t), value: Math.round(o.acc * 100), sub: `${o.err} erro${o.err === 1 ? '' : 's'} em ${o.x.n}`, color: 'var(--bad)' })), target) + `<p style="margin-top:12px"><a href="#/questoes?topic=${encodeURIComponent(topics[0].t)}">Praticar “${U.esc(topics[0].t)}”</a></p>` : '<p class="muted">Aparece com pelo menos 2 respostas por assunto.</p>'}</div></section></div>
            <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Por task statement</h2></div><div class="panel-body">${UI.bars(tasks, target)}</div></section>
            <div class="grid cols-2" style="margin-top:24px">
              <section class="panel"><div class="panel-head"><h2>Evolução por domínio nos simulados</h2></div><div class="panel-body">${chron.length > 1 ? UI.lineChart({ series: cfg.domains.map(d => ({ name: `${d.n} ${d.pt}`, color: d.color, points: chron.map(e => e.result.byDomain[d.n] ? { y: U.pct(e.result.byDomain[d.n].correct, e.result.byDomain[d.n].total), tip: `${U.fmtDate(e.finishedAt)} · domínio ${d.n}: ${U.pct(e.result.byDomain[d.n].correct, e.result.byDomain[d.n].total)}%` } : null) })), labels: chron.map(e => U.fmtDate(e.finishedAt).slice(0, 5)), goal: target }) : '<p class="muted">Precisa de pelo menos dois simulados.</p>'}</div></section>
              <section class="panel"><div class="panel-head"><h2>Tempo médio por questão</h2><span class="muted" style="font-size:var(--fs-1)">ritmo oficial ≈ 83 s</span></div><div class="panel-body">${chron.length ? UI.lineChart({ series: [{ name: 'Segundos por questão', color: 'var(--text)', points: avgTime }], labels: chron.map(e => U.fmtDate(e.finishedAt).slice(0, 5)), yMax: Math.max(120, ...avgTime.map(p => p.y + 10)), unit: ' s', goal: null }) : '<p class="muted">Sem simulados ainda.</p>'}</div></section>
            </div>`;
        } else {
          const rows = [];
          for (const id of AWSA.CERT_IDS) {
            await AWSA.content.ensure(id);
            const bb = AWSA.stats.breakdown(id); const ex = (await AWSA.exams.list(id)).filter(e => e.status === 'finished' && e.result);
            const r = await AWSA.stats.readiness(id);
            rows.push({ id, c: AWSA.cert(id), acc: bb.total ? U.pct(bb.correct, bb.total) : null, n: bb.attempts.filter(a => !a.blank).length, ex: ex.length, best: ex.length ? Math.max(...ex.map(e => e.result.pct)) : null, last: ex[0] ? ex[0].result.pct : null, ready: r.value, time: AWSA.study.totalSeconds(id), cards: AWSA.flash.summary(id) });
          }
          body = `<section class="panel"><div class="panel-head"><h2>Cloud Practitioner x AI Practitioner</h2></div><div class="panel-body">${UI.groupBars({ groups: [{ label: 'Prontidão', values: rows.map(r => ({ v: r.ready, color: r.c.badge, tip: `${r.id}: ${r.ready}%` })) }, { label: 'Acertos', values: rows.map(r => ({ v: r.acc, color: r.c.badge, tip: `${r.id}: ${r.acc == null ? '—' : r.acc + '%'}` })) }, { label: 'Melhor simulado', values: rows.map(r => ({ v: r.best, color: r.c.badge, tip: `${r.id}: ${r.best == null ? '—' : r.best + '%'}` })) }, { label: 'Último simulado', values: rows.map(r => ({ v: r.last, color: r.c.badge, tip: `${r.id}: ${r.last == null ? '—' : r.last + '%'}` })) }, { label: 'Cartões dominados', values: rows.map(r => ({ v: r.cards.total ? U.pct(r.cards.mastered, r.cards.total) : null, color: r.c.badge, tip: `${r.id}: ${r.cards.mastered}/${r.cards.total}` })) }] })}
            <div class="legend">${rows.map(r => `<span><i style="background:${r.c.badge}"></i>${r.id} · ${U.esc(r.c.shortName)}</span>`).join('')}</div></div></section>
            <div class="table-wrap" style="margin-top:24px"><table><thead><tr><th></th>${rows.map(r => `<th>${r.id}</th>`).join('')}</tr></thead><tbody>
              <tr><td>Questões respondidas</td>${rows.map(r => `<td class="num">${U.fmtNum(r.n)}</td>`).join('')}</tr>
              <tr><td>Simulados finalizados</td>${rows.map(r => `<td class="num">${r.ex}</td>`).join('')}</tr>
              <tr><td>Tempo de estudo</td>${rows.map(r => `<td class="num">${U.fmtDuration(r.time * 1000)}</td>`).join('')}</tr>
              <tr><td>Flashcards para hoje</td>${rows.map(r => `<td class="num">${r.cards.due}</td>`).join('')}</tr></tbody></table></div>`;
        }
        el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Meu desempenho · ${cert}</h1><p>Tudo calculado a partir das suas respostas registradas (com a sincronização ligada, inclui as dos outros aparelhos). Respostas em branco contam como erradas, como na prova.</p></div></div>
          <div class="tabs" role="tablist">${Object.entries(tabs).map(([k, l]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div><div class="tabpane">${body}</div></div>`;
      };
      await paint();
      UI.on(el, 'click', '[data-tab]', async (e, btn) => { tab = btn.dataset.tab; history.replaceState(null, '', '#/desempenho?tab=' + tab); await paint(); });
      UI.on(el, 'click', 'tr[data-href]', (e, tr) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; });
    },
  };

  /* ------------------------------------------------------------- notebook */
  AWSA.views.caderno = {
    render({ route, cert }) {
      const c = AWSA.content.get(cert);
      const tab = route.query.tab || 'erros';
      const tabs = { erros: 'Erros em aberto', favoritas: 'Favoritas', revisao: 'Lista de revisão', notas: 'Anotações', reportadas: 'Problemas reportados' };
      const hist = AWSA.history.map(cert);
      let ids = [];
      if (tab === 'erros') ids = Array.from(hist.entries()).filter(([, h]) => h.lastCorrect === false).sort((a, b) => b[1].lastTs - a[1].lastTs).map(([id]) => id);
      if (tab === 'favoritas') ids = AWSA.marks.list('fav', cert).map(m => m.qid);
      if (tab === 'revisao') ids = AWSA.marks.list('review', cert).map(m => m.qid);
      const qs = ids.map(id => c.byId.get(id)).filter(Boolean);
      const notes = AWSA.notes.list(cert);
      const reps = AWSA.marks.list('report', cert);
      const types = (AWSA.render && AWSA.render.REPORT_TYPES) || {};
      const list = tab === 'reportadas'
        ? (reps.length ? `<div class="qlist">${reps.map(m => { const q = c.byId.get(m.qid); return `<a class="qitem" href="#/questao/${m.qid}"><div><p>${U.esc(q ? q.stem : m.qid)}</p><div class="meta"><span class="tag pill">${U.esc(types[m.type] || 'Problema')}</span><span class="tag">${U.fmtDateTime(m.ts)}</span><span class="tag">${U.esc(m.qid)}</span></div>${m.text ? `<p class="muted" style="margin-top:6px">${U.esc(m.text)}</p>` : ''}</div>${UI.icon('right')}</a>`; }).join('')}</div>` : '<div class="empty"><h3>Nenhum problema reportado</h3><p>Se achar uma questão errada ou confusa, toque em “Reportar problema” na correção, no banco de questões ou durante a prova.</p></div>')
        : tab === 'notas'
        ? (notes.length ? `<div class="qlist">${notes.map(n => { const isQ = n.id.startsWith('q:'); const ref = isQ ? c.byId.get(n.ref) : c.conceptById.get(n.ref); return `<a class="qitem" href="${isQ ? '#/questao/' + n.ref : '#/conceitos/' + n.ref}"><div><b style="font-size:var(--fs-2)">${U.esc(ref ? (isQ ? 'Questão: ' + ref.topic : ref.name) : n.ref)}</b><p>${U.esc(n.text)}</p><div class="meta"><span class="tag">${U.fmtDateTime(n.ts)}</span></div></div>${UI.icon('right')}</a>`; }).join('')}</div>` : `<div class="empty"><h3>Nenhuma anotação</h3><p>Anote em qualquer questão (botão “Anotar”) ou na página de um conceito.</p></div>`)
        : (qs.length ? `<div class="qlist">${qs.map(q => { const h = hist.get(q.id); return `<a class="qitem" href="#/questao/${q.id}"><div><p>${U.esc(q.stem)}</p><div class="meta">${UI.domainTag(cert, q.domain, { short: true })}<span class="tag">${U.esc(q.topic)}</span>${UI.diffTag(q.difficulty)}${h ? `<span class="tag ${h.lastCorrect ? 'ok' : 'bad'}">${h.wrong} erro${h.wrong === 1 ? '' : 's'} · ${h.correct} acerto${h.correct === 1 ? '' : 's'}</span>` : ''}</div></div>${UI.icon('right')}</a>`; }).join('')}</div>` : `<div class="empty"><h3>${tab === 'erros' ? 'Nenhum erro em aberto' : tab === 'favoritas' ? 'Nenhuma favorita' : 'Lista de revisão vazia'}</h3><p>${tab === 'erros' ? 'Questões cuja última resposta foi errada aparecem aqui até você acertá-las.' : 'Use os botões “Favoritar” e “Adicionar à revisão” na correção de qualquer questão.'}</p></div>`);
      const src = { erros: 'wrong-open', favoritas: 'favorites', revisao: 'review' }[tab];
      return `<div class="page"><div class="page-head"><div><h1>Caderno de erros · ${cert}</h1><p>Suas questões erradas, favoritas, a lista de revisão e as anotações pessoais, num só lugar.</p></div>${src && qs.length ? `<button class="btn primary" type="button" id="nb-practice" data-src="${src}">${UI.icon('play', 'sm')}Praticar estas ${Math.min(qs.length, 30)}</button>` : ''}</div>
        <div class="tabs" role="tablist">${Object.entries(tabs).map(([k, l]) => `<a role="tab" href="#/caderno?tab=${k}" aria-selected="${k === tab}" style="padding:12px 14px;font-size:var(--fs-2);font-weight:700;text-decoration:none;color:${k === tab ? 'var(--text)' : 'var(--text-3)'};border-bottom:3px solid ${k === tab ? 'var(--text)' : 'transparent'};margin-bottom:-1px">${l}</a>`).join('')}</div>
        <section class="panel">${list}</section></div>`;
    },
    mount({ el, route, cert, app }) {
      const b = UI.$('#nb-practice', el);
      if (!b) return;
      b.addEventListener('click', async () => {
        const c = AWSA.content.get(cert); const hist = AWSA.history.map(cert);
        const tab = route.query.tab || 'erros';
        const ids = tab === 'erros' ? Array.from(hist.entries()).filter(([, h]) => h.lastCorrect === false).map(([id]) => id) : AWSA.marks.list(tab === 'favoritas' ? 'fav' : 'review', cert).map(m => m.qid);
        try {
          const existing = await AWSA.exams.active(cert);
          if (existing && !(await UI.confirm('Há um simulado em andamento', `“${existing.title}” será descartado.`, 'Descartar e iniciar', true))) return;
          if (existing) await AWSA.exams.remove(existing.id);
          const ex = await AWSA.exams.create(cert, 'practice', { ids: ids.filter(id => c.byId.has(id)), count: Math.min(30, ids.length), title: 'Caderno · ' + ({ erros: 'erros em aberto', favoritas: 'favoritas', revisao: 'lista de revisão' }[tab]), balanceDomains: false, unseenBoost: 0, avoidLast: 0, wrongBoost: 3 });
          app.navigate('#/prova/' + ex.id);
        } catch (err) { UI.toast(err.message, { kind: 'bad' }); }
      });
    },
  };
})(window);
