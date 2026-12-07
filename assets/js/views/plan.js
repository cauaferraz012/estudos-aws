/* AWS ACADEMY — study plan: exam date, daily goal, personalised schedule, exam-day checklist. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;

  const CHECKLIST = [
    ['guia', 'Ler o guia oficial do exame (domínios, task statements e serviços no escopo).'],
    ['agendar', 'Agendar a prova na Pearson VUE (centro de testes ou prova online supervisionada).'],
    ['online', 'Se a prova for online: testar o sistema e preparar um ambiente silencioso, com mesa limpa.'],
    ['documento', 'Separar um documento de identificação válido, conforme as políticas de prova da AWS.'],
    ['politicas', 'Conferir as políticas de reagendamento e cancelamento no portal de certificação.'],
    ['simulados', 'Fazer pelo menos 3 simulados completos de 65 questões em 90 minutos.'],
    ['meta', 'Atingir sua meta de acertos em 2 simulados completos seguidos.'],
    ['estacoes', 'Deixar todas as estações do mapa de domínios pelo menos em “em progresso”.'],
    ['erros', 'Zerar ou quase zerar o caderno de erros em aberto.'],
    ['flash', 'Manter os flashcards do dia em dia na última semana.'],
    ['pegadinhas', 'Revisar as pegadinhas dos conceitos dos domínios mais fracos.'],
    ['ritmo', 'Treinar o ritmo: cerca de 1 min 23 s por questão, com tempo para revisar as marcadas.'],
  ];

  AWSA.views.plano = {
    async render({ cert }) {
      const cfg = AWSA.cert(cert);
      const plan = (await AWSA.db.kvGet('plan:' + cert, {})) || {};
      const checks = (await AWSA.db.kvGet('checklist:' + cert, {})) || {};
      const goal = AWSA.prefs.get('dailyGoal');
      const today = AWSA.study.today();
      const todayQ = (today.certs[cert] || {}).questions || 0;
      const daysLeft = plan.examDate ? U.daysBetween(U.todayKey(), plan.examDate) : null;
      const horizon = daysLeft != null && daysLeft > 0 ? daysLeft : 28;
      const b = AWSA.stats.breakdown(cert);
      const pool = AWSA.content.get(cert).questions;
      const hist = AWSA.history.map(cert);
      // weight each domain by exam weight × weakness, then spread the remaining unseen questions
      const weights = cfg.domains.map(d => { const x = b.byDomain[d.n]; const acc = x && x.n >= 5 ? x.c / x.n : 0.55; return { d, w: d.weight * (1.4 - acc), unseen: pool.filter(q => q.domain === d.n && !hist.has(q.id)).length, acc: x && x.n ? Math.round((x.c / x.n) * 100) : null }; });
      const tw = U.sum(weights.map(x => x.w));
      const perDay = Math.max(goal, Math.ceil(U.sum(weights.map(x => x.unseen)) / Math.max(1, horizon)));
      const ranked = weights.slice().sort((a, z) => z.w / z.d.weight - a.w / a.d.weight);
      const schedule = Array.from({ length: Math.min(14, Math.max(1, horizon)) }, (_, i) => {
        const day = U.addDays(U.todayKey(), i);
        const left = horizon - i;
        const dom = ranked[i % ranked.length].d;
        const full = (left === 3 || (i > 0 && i % 7 === 0)) && left > 0;
        const items = [];
        if (full) items.push('Simulado completo (65 questões · 90 min)');
        items.push(`${Math.round(perDay * (full ? 0.3 : 0.7))} questões do domínio ${dom.n} (${dom.pt})`);
        items.push(`${Math.round(perDay * (full ? 0.2 : 0.3))} questões mistas inéditas`);
        items.push('Flashcards do dia');
        if (left === 1) items.splice(0, items.length, 'Revisão leve: caderno de erros e pegadinhas', 'Flashcards do dia', 'Descanso: nada de simulado completo na véspera');
        return { day, items, dom };
      });
      return `<div class="page">
        <div class="page-head"><div><h1>Plano de estudos · ${cert}</h1><p>Plano gerado a partir da data da prova, da sua meta diária e do desempenho por domínio. Ele se recalcula conforme você responde.</p></div></div>
        <div class="split"><div class="stack-lg">
          <section class="panel"><div class="panel-head"><h2>Próximos ${schedule.length} dias</h2><span class="muted" style="font-size:var(--fs-1)">${perDay} questões/dia para cobrir as inéditas ${daysLeft != null && daysLeft > 0 ? 'até a prova' : 'em 4 semanas'}</span></div>
            <div class="table-wrap" style="border:0"><table><thead><tr><th>Dia</th><th>Foco</th><th>Atividades</th></tr></thead><tbody>${schedule.map((s, i) => `<tr><td class="num" style="white-space:nowrap">${i === 0 ? '<b>Hoje</b>' : s.day.split('-').reverse().slice(0, 2).join('/')}</td><td>${UI.domainTag(cert, s.dom.n, { short: true })}</td><td>${s.items.map(U.esc).join(' · ')}</td></tr>`).join('')}</tbody></table></div></section>
          <section class="panel"><div class="panel-head"><h2>Prioridade por domínio</h2></div><div class="panel-body">${UI.bars(ranked.map(x => ({ label: UI.domainTag(cert, x.d.n, { short: true }) + ' ' + U.esc(x.d.name), value: Math.round((100 * x.w) / tw), color: x.d.color, sub: `peso ${x.d.weight}% · ${x.acc == null ? 'sem dados' : x.acc + '% de acertos'} · ${x.unseen} inéditas`, tip: 'parte do tempo de estudo sugerida' })))}<p class="muted" style="font-size:var(--fs-1);margin-top:8px">Percentual = parte do estudo sugerida (peso oficial × fraqueza).</p></div></section>
          <section class="panel"><div class="panel-head"><h2>Checklist de preparação para a prova</h2><span class="muted" style="font-size:var(--fs-1)">${Object.values(checks).filter(Boolean).length}/${CHECKLIST.length}</span></div><div class="panel-body">${CHECKLIST.map(([k, l]) => `<label class="check ${checks[k] ? 'done' : ''}"><input type="checkbox" data-check="${k}" ${checks[k] ? 'checked' : ''}><span>${U.esc(l)}</span></label>`).join('')}</div></section>
        </div><div class="stack-lg">
          <form class="panel panel-pad stack" id="plan-form"><h2 class="caps">Data da prova e meta</h2>
            <label class="field"><span>Data da prova ${cert}</span><input type="date" name="examDate" value="${U.esc(plan.examDate || '')}" min="${U.todayKey()}"></label>
            ${daysLeft != null ? `<p style="font-size:var(--fs-2)">${daysLeft > 0 ? `<b>${U.plural(daysLeft, 'dia', 'dias')}</b> até a prova.` : daysLeft === 0 ? '<b>A prova é hoje.</b> Boa prova!' : 'A data informada já passou.'}</p>` : ''}
            <label class="field"><span>Meta diária de questões</span><input type="number" name="goal" min="5" max="300" value="${goal}"><small>Vale para as duas certificações.</small></label>
            <button class="btn dark" type="submit">Salvar</button></form>
          <section class="panel panel-pad"><h2 class="caps" style="margin-bottom:12px">Meta de hoje</h2><div class="timer"><b class="num">${todayQ}</b><span class="muted">de ${goal} questões em ${cert}</span></div><div class="parts" style="grid-template-columns:1fr;margin-top:12px"><span><i style="--v:${Math.min(100, U.pct(todayQ, goal))}%"></i></span></div>
            <p class="muted" style="font-size:var(--fs-2);margin-top:12px">${todayQ >= goal ? 'Meta cumprida hoje.' : `Faltam ${goal - todayQ} questões.`} Sequência atual: ${U.plural(AWSA.study.streak(), 'dia', 'dias')}.</p>
            <a class="btn primary" style="margin-top:12px;width:100%" href="#/simulados/novo/quick">Simulado rápido</a></section>
          <section class="panel panel-pad"><h2 class="caps" style="margin-bottom:12px">Calendário</h2>${UI.heatmap(AWSA.study.days(), 12)}</section>
        </div></div></div>`;
    },
    mount({ el, cert, app }) {
      UI.$('#plan-form', el).addEventListener('submit', async e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const plan = (await AWSA.db.kvGet('plan:' + cert, {})) || {};
        plan.examDate = fd.get('examDate') || null;
        await AWSA.db.kvSet('plan:' + cert, plan);
        AWSA.prefs.set('dailyGoal', U.clamp(parseInt(fd.get('goal'), 10) || 30, 5, 300));
        UI.toast('Plano atualizado', { kind: 'ok' });
        app.render();
      });
      UI.on(el, 'change', '[data-check]', async (e, cb) => {
        const checks = (await AWSA.db.kvGet('checklist:' + cert, {})) || {};
        checks[cb.dataset.check] = cb.checked;
        await AWSA.db.kvSet('checklist:' + cert, checks);
        cb.closest('.check').classList.toggle('done', cb.checked);
      });
    },
  };
})(window);
