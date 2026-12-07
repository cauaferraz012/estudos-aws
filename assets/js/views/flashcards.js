/* AWS ACADEMY — flashcards with SM-2 spaced repetition. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;
  const ST = { new: 'Novo', learning: 'Aprendendo', review: 'Em revisão', mastered: 'Dominado' };
  const FILTERS = { due: 'Para revisar hoje', new: 'Novos', hard: 'Marcados como difíceis', wrong: 'Errados na última revisão', notmastered: 'Ainda não dominados', review: 'Marcados para revisar', all: 'Todos' };

  function queue(cert, q) {
    const today = U.todayKey();
    let deck = AWSA.flash.deck(cert);
    if (q.d) deck = deck.filter(f => f.domain === Number(q.d));
    if (q.src === 'gen') deck = deck.filter(f => f.generated); else if (q.src === 'base') deck = deck.filter(f => !f.generated);
    if (q.concept) { const c = AWSA.content.get(cert); const ids = new Set(c.fcByConcept.get(q.concept) || []); deck = deck.filter(f => ids.has(f.id)); }
    const s = f => AWSA.srs.get(f.id);
    const f = q.f || 'due';
    if (f === 'due') deck = deck.filter(x => AWSA.srs.isDue(s(x), today));
    else if (f === 'new') deck = deck.filter(x => AWSA.srs.status(s(x)) === 'new').slice(0, 20);
    else if (f === 'hard') deck = deck.filter(x => s(x) && s(x).flags && s(x).flags.hard);
    else if (f === 'review') deck = deck.filter(x => s(x) && s(x).flags && s(x).flags.review);
    else if (f === 'wrong') deck = deck.filter(x => s(x) && s(x).history && s(x).history.length && s(x).history[s(x).history.length - 1].g < 3);
    else if (f === 'notmastered') deck = deck.filter(x => AWSA.srs.status(s(x)) !== 'mastered');
    if (q.shuffle !== '0') deck = U.shuffle(deck); else deck = deck.slice().sort((a, b) => ((s(a) || {}).due || '').localeCompare((s(b) || {}).due || ''));
    return deck.slice(0, f === 'all' || f === 'notmastered' ? 100 : 200);
  }

  AWSA.views.flashcards = {
    render({ route, cert }) {
      if (route.parts[1] === 'estudar') return '<div class="page"><div class="skel" style="height:360px"></div></div>';
      const cfg = AWSA.cert(cert);
      const sum = AWSA.flash.summary(cert);
      const deck = AWSA.flash.deck(cert);
      const gen = deck.filter(f => f.generated).length;
      // memorisation trend: reviews per day (last 14 days) and share graded "bom"/"fácil"
      const days = Array.from({ length: 14 }, (_, i) => U.addDays(U.todayKey(), i - 13));
      const st = AWSA.srs.all(cert);
      const perDay = days.map(d => { const gs = st.flatMap(s => (s.history || []).filter(h => h.d === d)); return { d, n: gs.length, ok: gs.filter(h => h.g >= 4).length }; });
      const byDom = cfg.domains.map(d => { const ds = deck.filter(f => f.domain === d.n); const m = ds.filter(f => AWSA.srs.status(AWSA.srs.get(f.id)) === 'mastered').length; return { d, n: ds.length, m }; });
      const counts = Object.fromEntries(Object.keys(FILTERS).map(k => [k, queue(cert, { f: k, shuffle: '0' }).length]));
      return `<div class="page">
        <div class="page-head"><div><h1>Flashcards · ${cert}</h1><p>Revisão espaçada inspirada no SM-2: cartões que você erra voltam no dia seguinte; os que você domina voltam em intervalos cada vez maiores. ${gen ? `${U.plural(gen, 'cartão foi criado', 'cartões foram criados')} automaticamente a partir de questões que você errou.` : 'Questões que você errar viram cartões automaticamente.'}</p></div>
          <a class="btn primary" href="#/flashcards/estudar?f=${sum.due ? 'due' : 'new'}">${UI.icon('play', 'sm')}${sum.due ? `Revisar ${sum.due} de hoje` : 'Aprender novos'}</a></div>
        <dl class="strip"><div><dt>Revisar hoje</dt><dd>${sum.due}</dd></div><div><dt>Novos</dt><dd>${sum.new}</dd></div><div><dt>Aprendendo</dt><dd>${sum.learning}</dd></div><div><dt>Em revisão</dt><dd>${sum.review}</dd></div><div><dt>Dominados</dt><dd>${sum.mastered} <small>/ ${sum.total}</small></dd></div></dl>
        <div class="grid cols-2" style="margin-top:24px">
          <form class="panel panel-pad stack" id="fcf"><h2 class="caps">Montar sessão</h2>
            <label class="field"><span>Quais cartões</span><select name="f">${Object.entries(FILTERS).map(([k, l]) => `<option value="${k}">${l} (${counts[k]})</option>`).join('')}</select></label>
            <div class="grid cols-2"><label class="field"><span>Domínio</span><select name="d"><option value="">Todos</option>${cfg.domains.map(d => `<option value="${d.n}">${d.n} — ${U.esc(d.pt)}</option>`).join('')}</select></label>
            <label class="field"><span>Origem</span><select name="src"><option value="">Todas</option><option value="base">Cartões da plataforma</option><option value="gen">Criados dos meus erros</option></select></label></div>
            <label class="row" style="gap:8px;font-size:var(--fs-2)"><input type="checkbox" name="shuffle" value="1" checked>Embaralhar</label>
            <div><button class="btn dark" type="submit">Começar sessão</button></div></form>
          <section class="panel"><div class="panel-head"><h2>Evolução da memorização</h2><span class="muted" style="font-size:var(--fs-1)">14 dias</span></div><div class="panel-body">
            ${perDay.some(p => p.n) ? UI.groupBars({ groups: perDay.map(p => ({ label: p.d.slice(8), values: [{ v: p.n ? U.pct(p.ok, p.n) : null, color: 'var(--l-verde)', tip: `${p.d.split('-').reverse().join('/')}: ${p.n} revisões, ${p.ok} bom/fácil` }] })), height: 180 }) + '<p class="muted" style="font-size:var(--fs-1)">Barra = % das revisões do dia avaliadas como “bom” ou “fácil”.</p>' : '<p class="muted" style="font-size:var(--fs-2)">O gráfico aparece depois das primeiras revisões.</p>'}
            ${UI.bars(byDom.filter(o => o.n).map(o => ({ label: UI.domainTag(cert, o.d.n, { short: true }) + ' ' + U.esc(o.d.pt), value: U.pct(o.m, o.n), color: o.d.color, sub: `${o.m} de ${o.n} dominados` })))}
          </div></section>
        </div>
        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Todos os cartões</h2><span class="muted" style="font-size:var(--fs-1)">${U.plural(deck.length, 'cartão', 'cartões')}</span></div>
          ${deck.length ? `<div class="table-wrap" style="border:0;max-height:520px"><table><thead><tr><th>Frente</th><th>Domínio</th><th>Situação</th><th>Próxima revisão</th></tr></thead><tbody>${deck.slice(0, 400).map(f => { const s = AWSA.srs.get(f.id); const stt = AWSA.srs.status(s); return `<tr><td>${U.esc(f.front.length > 120 ? f.front.slice(0, 117) + '…' : f.front)}${f.generated ? ' <span class="tag pill">dos seus erros</span>' : ''}</td><td>${UI.domainTag(cert, f.domain, { short: true })}</td><td>${ST[stt]}${s && s.flags && s.flags.hard ? ' · difícil' : ''}</td><td class="num">${s && s.due ? s.due.split('-').reverse().join('/') : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty"><h3>Sem cartões para ${cert}</h3><p>Os flashcards da plataforma vêm de data/${cfg.slug}-flashcards.js; os gerados dos seus erros aparecem aqui automaticamente.</p></div>`}</section>
      </div>`;
    },
    async mount({ el, route, cert, app }) {
      const form = UI.$('#fcf', el);
      if (form) { form.addEventListener('submit', e => { e.preventDefault(); const fd = new FormData(form); const p = new URLSearchParams({ f: fd.get('f') }); if (fd.get('d')) p.set('d', fd.get('d')); if (fd.get('src')) p.set('src', fd.get('src')); p.set('shuffle', fd.get('shuffle') ? '1' : '0'); app.navigate('#/flashcards/estudar?' + p); }); return; }
      // ---------------- study session
      await AWSA.db.kvSet('last:' + cert, { type: 'flash', ts: Date.now() });
      const q = route.query;
      let list = queue(cert, q);
      let i = 0, flipped = false;
      const done = { n: 0, again: 0, hard: 0, good: 0, easy: 0 };
      const requeued = new Set();
      const paint = () => {
        if (!list.length) { el.innerHTML = `<div class="page narrow"><div class="empty"><h3>Nenhum cartão nesta seleção</h3><p>${q.f === 'due' ? 'Você não tem revisões pendentes hoje. Aprenda cartões novos ou estude os que ainda não domina.' : 'Ajuste os filtros da sessão.'}</p><div class="btn-row"><a class="btn primary" href="#/flashcards/estudar?f=new">Cartões novos</a><a class="btn" href="#/flashcards">Voltar</a></div></div></div>`; return; }
        if (i >= list.length) {
          el.innerHTML = `<div class="page narrow"><div class="page-head"><h1>Sessão concluída</h1></div><dl class="strip"><div><dt>Revisados</dt><dd>${done.n}</dd></div><div><dt>Errei</dt><dd>${done.again}</dd></div><div><dt>Difícil</dt><dd>${done.hard}</dd></div><div><dt>Bom</dt><dd>${done.good}</dd></div><div><dt>Fácil</dt><dd>${done.easy}</dd></div></dl>
            <p class="muted" style="margin-top:16px;font-size:var(--fs-2)">Os intervalos foram recalculados. Restam ${AWSA.flash.dueCount(cert)} cartões para hoje.</p><div class="btn-row" style="margin-top:16px"><a class="btn primary" href="#/flashcards">Voltar aos flashcards</a><a class="btn" href="#/">Painel</a></div></div>`;
          app.updateCounts(); return;
        }
        const f = list[i], s = AWSA.srs.get(f.id), stt = AWSA.srs.status(s);
        const fl = (s && s.flags) || {};
        el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Flashcards · ${U.esc(FILTERS[q.f || 'due'] || 'Sessão')}</h1><p>Cartão ${i + 1} de ${list.length} · ${ST[stt]}${s && s.interval ? ' · intervalo atual ' + U.plural(s.interval, 'dia', 'dias') : ''}</p></div><a class="btn ghost" href="#/flashcards">Encerrar</a></div>
          <div class="qline" aria-hidden="true" style="margin-bottom:24px">${list.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}" style="--seg:var(--l-verde)"></i>`).join('')}</div>
          <div class="fc-stage">
            <div class="fc ${flipped ? 'flipped' : ''}" id="card" role="button" tabindex="0" aria-label="${flipped ? 'Verso do cartão. Avalie sua lembrança.' : 'Frente do cartão. Pressione espaço para virar.'}">
              <div class="fc-inner">
                <div class="fc-face front" aria-hidden="${flipped}"><div class="top">${UI.domainTag(cert, f.domain)}<span class="tag pill">${U.esc(f.topic)}</span></div><p class="txt">${U.esc(f.front)}</p><p class="muted" style="font-size:var(--fs-1)">Toque ou pressione espaço para ver a resposta</p></div>
                <div class="fc-face back" aria-hidden="${!flipped}"><div class="top"><span class="caps muted">Resposta</span>${f.generated ? '<span class="tag pill">criado de uma questão errada</span>' : ''}</div><p class="txt">${U.esc(f.back)}</p>${f.extra ? `<p class="extra">${U.esc(f.extra)}</p>` : ''}${f.source ? `<p class="extra"><a href="#/questao/${f.source}">Abrir a questão original</a></p>` : ''}</div>
              </div></div>
            ${flipped ? `<div class="grades" role="group" aria-label="Avaliação">
              <button class="btn danger" type="button" data-g="0">Errei<small>volta nesta sessão · 1</small></button>
              <button class="btn" type="button" data-g="3">Difícil<small>intervalo curto · 2</small></button>
              <button class="btn dark" type="button" data-g="4">Bom<small>intervalo normal · 3</small></button>
              <button class="btn" type="button" data-g="5">Fácil<small>intervalo longo · 4</small></button></div>` : `<button class="btn dark" type="button" id="flip" style="min-width:240px">${UI.icon('flip', 'sm')}Virar cartão</button>`}
            <div class="fc-tools">
              <button class="btn sm" type="button" data-nav="-1" ${i === 0 ? 'disabled' : ''}>${UI.icon('left', 'sm')}Anterior</button>
              <button class="btn sm ${fl.learned ? 'is-on' : ''}" type="button" data-flag="learned" aria-pressed="${!!fl.learned}">${UI.icon('check', 'sm')}Aprendido</button>
              <button class="btn sm ${fl.hard ? 'is-on' : ''}" type="button" data-flag="hard" aria-pressed="${!!fl.hard}">${UI.icon('alert', 'sm')}Difícil</button>
              <button class="btn sm ${fl.review ? 'is-on' : ''}" type="button" data-flag="review" aria-pressed="${!!fl.review}">${UI.icon('bookmark', 'sm')}Revisar</button>
              <button class="btn sm" type="button" id="shuffle">${UI.icon('shuffle', 'sm')}Embaralhar restantes</button>
              <button class="btn sm" type="button" data-nav="1">Pular${UI.icon('right', 'sm')}</button>
            </div>
          </div></div>`;
      };
      const grade = async g => {
        const f = list[i];
        await AWSA.srs.grade(f.id, cert, g);
        done.n++; done[g === 0 ? 'again' : g === 3 ? 'hard' : g === 4 ? 'good' : 'easy']++;
        AWSA.study.logDay({ cards: 1, cert });
        if (g === 0 && !requeued.has(f.id)) { requeued.add(f.id); list.splice(Math.min(list.length, i + 4), 0, f); }
        i++; flipped = false; paint(); AWSA.haptic(); enterCard('enter-next');
      };
      // paint() rebuilds the card, so start it from the old side and let the CSS transition turn it
      const enterCard = cls => { const c = UI.$('.fc', el); if (c) { c.classList.add(cls); c.addEventListener('animationend', () => c.classList.remove(cls), { once: true }); } };
      paint();
      UI.on(el, 'click', '#card, #flip', () => { flipped = !flipped; paint(); const fc = UI.$('.fc', el); if (fc) { fc.classList.toggle('flipped', !flipped); void fc.offsetWidth; fc.classList.toggle('flipped', flipped); } const c = UI.$('#card', el); if (c) c.focus(); });
      UI.on(el, 'click', '[data-g]', (e, b) => grade(Number(b.dataset.g)));
      UI.on(el, 'click', '[data-nav]', (e, b) => { const step = Number(b.dataset.nav); i = U.clamp(i + step, 0, list.length); flipped = false; paint(); enterCard(step > 0 ? 'enter-next' : 'enter-prev'); });
      UI.on(el, 'click', '#shuffle', () => { list = list.slice(0, i).concat(U.shuffle(list.slice(i))); flipped = false; paint(); UI.toast('Cartões restantes embaralhados'); });
      UI.on(el, 'click', '[data-flag]', async (e, b) => {
        const f = list[i]; const s = AWSA.srs.get(f.id); const cur = !!(s && s.flags && s.flags[b.dataset.flag]);
        await AWSA.srs.setFlag(f.id, cert, b.dataset.flag, !cur);
        UI.toast({ learned: cur ? 'Desmarcado como aprendido' : 'Marcado como aprendido: próximo contato em 3 semanas', hard: cur ? 'Desmarcado como difícil' : 'Marcado como difícil: revisão hoje e intervalos menores', review: cur ? 'Removido da revisão' : 'Marcado para revisar hoje' }[b.dataset.flag], { kind: 'ok' });
        paint();
      });
      AWSA.keyHandler = e => {
        if (i >= list.length) return false;
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!flipped) { flipped = true; paint(); } return true; }
        if (flipped && /^[1-4]$/.test(e.key)) { e.preventDefault(); grade([0, 3, 4, 5][Number(e.key) - 1]); return true; }
        if (e.key === 'ArrowRight') { i = U.clamp(i + 1, 0, list.length); flipped = false; paint(); return true; }
        if (e.key === 'ArrowLeft') { i = U.clamp(i - 1, 0, list.length); flipped = false; paint(); return true; }
        return false;
      };
      app.wake.on();
      app.onLeave(() => { app.wake.off(); AWSA.keyHandler = null; });
    },
  };
})(window);
