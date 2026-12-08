/* AWS ACADEMY — global search, sources & updates, settings, backup/restore, question import. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, U = AWSA.util, UI = AWSA.ui;

  /* ================================================================ search */
  function hl(text, words, max = 220) {
    let t = String(text || '');
    const n = U.norm(t);
    let at = -1;
    for (const w of words) { const i = n.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
    if (t.length > max) { const s = Math.max(0, at - 60); t = (s ? '…' : '') + t.slice(s, s + max) + (s + max < t.length ? '…' : ''); }
    let out = U.esc(t);
    for (const w of words) { if (w.length < 2) continue; const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); out = out.replace(re, '<mark>$1</mark>'); }
    return out;
  }
  function searchCert(cert, q, gloss) {
    const c = AWSA.content.get(cert);
    const words = U.norm(q).split(/\s+/).filter(Boolean);
    const has = s => { const n = U.norm(s); return words.every(w => n.includes(w)); };
    const cfg = AWSA.cert(cert);
    return {
      domains: cfg.domains.filter(d => has(d.name + ' ' + d.pt + ' ' + Object.entries(d.tasks).map(([t, l]) => t + ' ' + l).join(' '))),
      services: c.services.filter(s => has(s.name)),
      concepts: c.concepts.filter(x => has(x.name + ' ' + x.simple + ' ' + (x.services || []).join(' ') + ' ' + (x.tags || []).join(' '))),
      questions: c.questions.filter(x => has(x.stem + ' ' + x.options.join(' ') + ' ' + x.topic + ' ' + (x.services || []).join(' '))),
      flashcards: AWSA.flash.deck(cert).filter(f => has(f.front + ' ' + f.back + ' ' + (f.extra || ''))),
      glossary: gloss.filter(g => (g.cert === cert || g.cert === 'both') && has(g.term + ' ' + (g.full || '') + ' ' + g.def)),
      words,
    };
  }
  AWSA.views.busca = {
    render: () => '<div class="page"><div class="skel" style="height:300px"></div></div>',
    async mount({ el, route, cert, app }) {
      const q = route.query.q || '';
      const gloss = await AWSA.content.ensureGlossary();
      const other = AWSA.CERT_IDS.find(id => id !== cert);
      await AWSA.content.ensure(other);
      const r = q ? searchCert(cert, q, gloss) : null;
      const ro = q ? searchCert(other, q, gloss) : null;
      const total = x => x ? x.domains.length + x.services.length + x.concepts.length + x.questions.length + x.flashcards.length + x.glossary.length : 0;
      const group = (title, icon, items, fn, more) => items.length ? `<section class="search-group"><h2>${UI.icon(icon, 'sm')}${title} <span class="muted" style="font-weight:600">(${items.length})</span></h2><div class="panel"><div class="qlist">${items.slice(0, 15).map(fn).join('')}</div></div>${items.length > 15 && more ? `<p style="margin-top:8px"><a href="${more}">Ver todos os ${items.length}</a></p>` : ''}</section>` : '';
      el.innerHTML = `<div class="page narrow"><div class="page-head"><div><h1>Busca</h1><p>Questões, conceitos, serviços AWS, domínios, flashcards e glossário de ${cert}.</p></div></div>
        <form id="sf" class="row" role="search" style="gap:8px;flex-wrap:nowrap"><label class="sr-only" for="sq">Termo</label><input id="sq" type="search" value="${U.esc(q)}" placeholder="ex.: Guardrails, Spot, menor privilégio" autofocus><button class="btn dark" type="submit">${UI.icon('search', 'sm')}Buscar</button></form>
        ${!q ? '<p class="muted" style="margin-top:16px">Digite um termo. Dica: pressione <kbd>/</kbd> em qualquer tela para buscar.</p>' : !total(r) ? `<div class="empty"><h3>Nada encontrado para “${U.esc(q)}” em ${cert}</h3><p>Tente o nome do serviço sem “Amazon”/“AWS” ou um sinônimo.</p></div>` : ''}
        ${r ? group('Domínios', 'map', r.domains, d => `<a class="qitem" href="#/questoes?d=${d.n}"><div>${UI.domainTag(cert, d.n)}<p class="muted">${hl(Object.entries(d.tasks).map(([t, l]) => t + ' ' + l).join(' · '), r.words)}</p></div>${UI.icon('right')}</a>`) : ''}
        ${r ? group('Serviços AWS', 'layers', r.services, s => `<a class="qitem" href="#/servico/${encodeURIComponent(s.name)}"><div><b>${hl(s.name, r.words)}</b><div class="meta"><span class="tag">${U.plural(s.questions.length, 'questão', 'questões')}</span><span class="tag">${U.plural(s.concepts.length, 'conceito', 'conceitos')}</span></div></div>${UI.icon('right')}</a>`) : ''}
        ${r ? group('Conceitos', 'book', r.concepts, x => `<a class="qitem" href="#/conceitos/${x.id}"><div><b>${hl(x.name, r.words)}</b><p>${hl(x.simple, r.words)}</p></div>${UI.icon('right')}</a>`) : ''}
        ${r ? group('Questões', 'list', r.questions, x => `<a class="qitem" href="#/questao/${x.id}"><div><p>${hl(x.stem, r.words)}</p><div class="meta">${UI.domainTag(cert, x.domain, { short: true })}<span class="tag">${U.esc(x.topic)}</span></div></div>${UI.icon('right')}</a>`, '#/questoes?q=' + encodeURIComponent(q)) : ''}
        ${r ? group('Flashcards', 'cards', r.flashcards, f => `<div class="qitem"><div><b style="font-size:var(--fs-2)">${hl(f.front, r.words)}</b><p>${hl(f.back, r.words)}</p></div></div>`) : ''}
        ${r ? group('Glossário', 'glossary', r.glossary, g => `<a class="qitem" href="#/glossario?tab=${g.acronym ? 'siglas' : 'termos'}"><div><b>${hl(g.term, r.words)}</b>${g.full ? ` <span class="muted">${U.esc(g.full)}</span>` : ''}<p>${hl(g.def, r.words)}</p></div></a>`) : ''}
        ${ro && total(ro) ? `<div class="note" style="margin-top:24px">${UI.icon('info')}<div>Há também <b>${total(ro)} resultados</b> em ${other} (${ro.questions.length} questões, ${ro.concepts.length} conceitos). <button class="btn sm" type="button" id="other">Buscar em ${other}</button></div></div>` : ''}
      </div>`;
      UI.$('#sf', el).addEventListener('submit', e => { e.preventDefault(); app.navigate('#/busca?q=' + encodeURIComponent(UI.$('#sq', el).value.trim())); });
      const ob = UI.$('#other', el); if (ob) ob.addEventListener('click', async () => { await app.setCert(other, true); app.render(); });
    },
  };

  /* ======================================================== sources/updates */
  AWSA.views.fontes = {
    render() {
      const meta = AWSA.content.meta();
      const L = (u, t) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer">${U.esc(t || u.replace(/^https:\/\//, ''))}</a></li>`;
      return `<div class="page narrow"><div class="page-head"><div><h1>Fontes e atualizações</h1><p>De onde vem o conteúdo, quando foi verificado e o que pode ter mudado desde então.</p></div></div>
        <section class="panel"><div class="panel-head"><h2>Versões dos exames consideradas</h2><span class="muted" style="font-size:var(--fs-1)">verificado em 03/12/2026</span></div>
          <div class="table-wrap" style="border:0"><table><thead><tr><th>Exame</th><th>Guia</th><th>Publicado</th><th>Formato</th><th>Domínios</th></tr></thead><tbody>
          ${AWSA.CERT_IDS.map(id => { const c = AWSA.cert(id); return `<tr><td><b>${id}</b><br>${U.esc(c.name)}</td><td>v${c.guideVersion}</td><td>${c.guideDate.split('-').reverse().join('/')}</td><td>${c.questions} questões (${c.scored} pontuadas + ${c.unscored} não pontuadas) · ${c.minutes} min · 100–1.000, mínimo ${c.passing}</td><td>${c.domains.map(d => `${d.n}. ${U.esc(d.name)} (${d.weight}%)`).join('<br>')}</td></tr>`; }).join('')}
          </tbody></table></div></section>
        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Conteúdo desta instalação</h2></div><div class="panel-body">
          <dl class="strip">${AWSA.CERT_IDS.map(id => { const m = (meta.certs || {})[id] || {}; return `<div><dt>${id} · questões</dt><dd>${U.fmtNum(m.questions || 0)}</dd></div><div><dt>${id} · conceitos</dt><dd>${m.concepts || 0}</dd></div><div><dt>${id} · flashcards</dt><dd>${m.flashcards || 0}</dd></div>`; }).join('')}<div><dt>Glossário</dt><dd>${meta.glossary || 0}</dd></div></dl>
          <p class="muted" style="font-size:var(--fs-2);margin-top:12px">Banco gerado em ${meta.builtAt ? U.fmtDateTime(meta.builtAt) : '—'}. Todas as questões são originais, escritas a partir dos objetivos oficiais e validadas automaticamente (estrutura, uma única resposta defensável por formato, justificativa para cada alternativa, referência oficial, detecção de quase-duplicadas). Cada questão traz a data da última validação e o link da documentação usada como referência.</p></div></section>
        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Avisos sobre conteúdo que pode mudar</h2></div><div class="panel-body"><ul style="margin:0;padding-left:1.2em;display:grid;gap:8px;font-size:var(--fs-2)">
          <li>A AWS publica atualizações dos guias cerca de um mês antes de refletirem na prova. Ambos os guias receberam nova versão em 29/10/2026; confira o histórico de revisões antes da sua data de prova.</li>
          <li>O AIF-C01 v1.2 incluiu IA agêntica, Model Context Protocol, context engineering, Amazon Bedrock AgentCore, Strands Agents, Kiro, Amazon Quick e AWS Transform. São serviços e recursos novos que mudam com frequência; o conteúdo cobra apenas o que estava confirmado em páginas oficiais.</li>
          <li>Planos de AWS Support atuais: Basic, Business Support+, Enterprise Support e Unified Operations. Developer e Enterprise On-Ramp não aparecem mais na página oficial de planos.</li>
          <li>AWS Free Tier para contas novas (desde 15/07/2025): créditos de até US$ 200, Free plan por até 6 meses e ofertas Always Free. A FAQ oficial tinha uma inconsistência sobre a validade dos créditos; o conteúdo não cobra esse prazo.</li>
          <li>Nomes recentes adotados: Amazon SageMaker AI, Amazon Quick (antigo QuickSight), AWS Health Dashboard, IAM Identity Center e Amazon WorkSpaces Applications (antigo AppStream 2.0 — mantido com o nome do guia CLF-C02 e nota na explicação). O SageMaker Data Wrangler segue disponível, integrado ao Amazon SageMaker Canvas/Studio em novos ambientes.</li>
          <li><b>Serviços e recursos fechados para novos clientes (verificado em 02–03/12/2026 em docs.aws.amazon.com):</b> nesta plataforma, eles nunca são resposta correta para empresas novas (aparecem apenas como distratores, em cenários explícitos de clientes que já os utilizam ou como conceitos com aviso):
            <ul style="margin:6px 0 0;padding-left:1.2em;display:grid;gap:4px">
              <li><b>Amazon SageMaker Clarify</b> e <b>Amazon SageMaker Model Monitor</b>: sem novos recursos; substitutos indicados são Amazon Bedrock Evaluations (para FMs) e ferramentas open source como SHAP. A captura de dados em endpoints (<i>data capture</i>) continua disponível.</li>
              <li><b>Amazon Augmented AI (A2I)</b> (desde 30/07/2026) e <b>Amazon SageMaker Ground Truth</b>: fechados para novos clientes.</li>
              <li><b>Amazon Bedrock Agents</b> (renomeado <b>Agents Classic</b>, desde 30/07/2026): o caminho indicado pela AWS é o <b>Amazon Bedrock AgentCore</b>.</li>
              <li><b>Amazon Q Business</b> (desde 31/07/2026): o sucessor indicado é o <b>Amazon Quick</b>.</li>
              <li><b>AWS Application Discovery Service</b> e <b>AWS Migration Hub</b> (incluindo Strategy Recommendations, Orchestrator, Journeys e Refactor Spaces, desde 07/11/2025): o substituto é o <b>AWS Transform</b> (fora do escopo do CLF-C02).</li>
              <li><b>Amazon Comprehend</b> (<i>topic modeling</i>, <i>event detection</i> e <i>prompt safety classification</i>) e <b>Amazon Rekognition</b> (<i>Streaming Video Events</i> e moderação de imagens em lote): fechados para novos clientes desde 30/04/2026; os demais recursos de ambos os serviços continuam disponíveis.</li>
            </ul>
          </li>
          <li>Números que mudam (preços, contagens de Regions e AZs, limites de serviço) foram evitados nas questões.</li>
          <li>Versões em italiano e alemão: CLF-C02 descontinuado após 31/12/2026; AIF-C01 após 15/10/2026.</li>
          <li>A conversão entre percentual de acertos e nota escalonada não é pública; a plataforma nunca mostra uma “nota estimada” de 100 a 1.000.</li></ul></div></section>
        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Links oficiais</h2></div><div class="panel-body grid cols-2" style="font-size:var(--fs-2)">
          <div><h3 style="margin-bottom:8px">Certificação</h3><ul style="margin:0;padding-left:1.2em;display:grid;gap:6px">${L('https://aws.amazon.com/certification/', 'AWS Certification')}${L('https://aws.amazon.com/certification/certified-cloud-practitioner/', 'Cloud Practitioner (CLF-C02)')}${L('https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html', 'Guia do exame CLF-C02')}${L('https://aws.amazon.com/certification/certified-ai-practitioner/', 'AI Practitioner (AIF-C01)')}${L('https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html', 'Guia do exame AIF-C01')}${L('https://skillbuilder.aws/', 'AWS Skill Builder')}${L('https://aws.amazon.com/training/', 'AWS Training')}</ul></div>
          <div><h3 style="margin-bottom:8px">Documentação usada na pesquisa</h3><ul style="margin:0;padding-left:1.2em;display:grid;gap:6px">${L('https://aws.amazon.com/premiumsupport/plans/', 'Planos de AWS Support')}${L('https://aws.amazon.com/free/', 'AWS Free Tier')}${L('https://aws.amazon.com/savingsplans/', 'Savings Plans')}${L('https://aws.amazon.com/s3/storage-classes/', 'Classes do Amazon S3')}${L('https://aws.amazon.com/architecture/well-architected/', 'Well-Architected')}${L('https://aws.amazon.com/cloud-adoption-framework/', 'AWS CAF')}${L('https://aws.amazon.com/compliance/shared-responsibility-model/', 'Responsabilidade compartilhada')}${L('https://aws.amazon.com/bedrock/', 'Amazon Bedrock')}${L('https://aws.amazon.com/bedrock/guardrails/', 'Bedrock Guardrails')}${L('https://aws.amazon.com/bedrock/agentcore/', 'Bedrock AgentCore')}${L('https://aws.amazon.com/ai/generative-ai/security/scoping-matrix/', 'Generative AI Security Scoping Matrix')}${L('https://strandsagents.com/', 'Strands Agents')}${L('https://kiro.dev/', 'Kiro')}${L('https://aws.amazon.com/quick/', 'Amazon Quick')}${L('https://aws.amazon.com/transform/', 'AWS Transform')}${L('https://aws.amazon.com/nova/', 'Amazon Nova')}</ul></div></div></section>
        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Como atualizar o conteúdo</h2></div><div class="panel-body" style="font-size:var(--fs-2)"><ol style="margin:0;padding-left:1.2em;display:grid;gap:6px">
          <li>Edite ou acrescente arquivos JSON em <code>data-src/</code> (questões, conceitos, flashcards, glossário), seguindo <code>tools/AUTHORING_SPEC.md</code>.</li>
          <li>Valide: <code>node tools/validate.mjs questions data-src/questions</code>.</li>
          <li>Gere os pacotes: <code>node tools/build.mjs</code>. A interface não precisa ser reconstruída.</li>
          <li>Sem Node.js: em <a href="#/ajustes">Ajustes</a>, importe um arquivo JSON de questões. Ele é validado com as mesmas regras e fica salvo no app (com a sincronização ligada, vai também para os outros aparelhos).</li></ol></div></section>
        <p class="muted" style="font-size:var(--fs-1);margin-top:16px">AWS ACADEMY é uma ferramenta de estudo pessoal, sem afiliação nem endosso da Amazon Web Services. AWS e os nomes de serviços são marcas da Amazon.com, Inc. ou de suas afiliadas.</p>
      </div>`;
    },
  };

  /* ========================================================== backup logic */
  const certOk = c => AWSA.CERT_IDS.includes(c);
  const CHECK = {
    kv: x => typeof x.k === 'string' && x.k.length < 200,
    attempts: x => certOk(x.cert) && typeof x.qid === 'string' && typeof x.ts === 'number' && typeof x.correct === 'boolean',
    exams: x => typeof x.id === 'string' && certOk(x.cert) && Array.isArray(x.qids) && x.qids.every(q => typeof q === 'string') && ['active', 'finished'].includes(x.status) && typeof x.answers === 'object',
    srs: x => typeof x.id === 'string' && certOk(x.cert) && typeof x.ef === 'number',
    cards: x => typeof x.id === 'string' && certOk(x.cert) && typeof x.front === 'string' && typeof x.back === 'string',
    marks: x => typeof x.id === 'string' && ['fav', 'review'].includes(x.kind) && certOk(x.cert) && typeof x.qid === 'string',
    notes: x => typeof x.id === 'string' && typeof x.text === 'string' && x.text.length <= 5000,
    days: x => typeof x.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.day) && typeof x.questions === 'number',
  };
  const Backup = (AWSA.backup = {
    async export() {
      const data = {};
      for (const s of AWSA.db.stores) data[s] = (await AWSA.db.all(s)).filter(x => !(s === 'kv' && typeof x.k === 'string' && x.k.startsWith('sync:')));
      return { app: 'AWS ACADEMY', schema: 1, exportedAt: new Date().toISOString(), contentVersion: (AWSA.content.meta() || {}).version || null, prefs: AWSA.prefs.all(), data };
    },
    validate(obj) {
      const errors = [], report = {};
      if (!obj || typeof obj !== 'object') return { ok: false, errors: ['O arquivo não contém um objeto JSON.'] };
      if (obj.app !== 'AWS ACADEMY') errors.push('O arquivo não é um backup da AWS ACADEMY.');
      if (typeof obj.schema !== 'number' || obj.schema > 1) errors.push('Versão de backup desconhecida ou mais nova que este aplicativo.');
      if (!obj.data || typeof obj.data !== 'object') errors.push('Seção “data” ausente.');
      if (errors.length) return { ok: false, errors };
      const clean = {};
      for (const s of AWSA.db.stores) {
        const arr = obj.data[s] == null ? [] : obj.data[s];
        if (!Array.isArray(arr)) { errors.push(`“${s}” deveria ser uma lista.`); continue; }
        const good = arr.filter(x => x && typeof x === 'object' && CHECK[s](x));
        clean[s] = good;
        report[s] = { total: arr.length, valid: good.length };
      }
      return { ok: !errors.length, errors, report, clean, prefs: obj.prefs && typeof obj.prefs === 'object' ? obj.prefs : null, exportedAt: obj.exportedAt };
    },
    async apply(v, mode) {
      if (mode === 'replace') await AWSA.db.clearAll();
      for (const s of AWSA.db.stores) {
        let items = v.clean[s];
        if (s === 'attempts') {
          if (mode === 'merge') { const have = new Set((await AWSA.db.all('attempts')).map(a => a.qid + '|' + a.ts)); items = items.filter(a => !have.has(a.qid + '|' + a.ts)); }
          items = items.map(a => { const c = Object.assign({}, a); delete c.id; return c; });
          for (const a of items) await AWSA.db.put('attempts', a);
        } else {
          if (s === 'kv') items = items.filter(x => !(typeof x.k === 'string' && x.k.startsWith('sync:')));
          if (mode === 'merge') {
            const key = s === 'kv' ? 'k' : s === 'days' ? 'day' : 'id';
            const have = new Map((await AWSA.db.all(s)).map(x => [x[key], x]));
            if (s === 'days') items = items.map(x => (have.has(x.day) ? AWSA.study.mergeDay(have.get(x.day), x) : x));
            else items = items.filter(x => { const h = have.get(x[key]); return !h || (x._u || 0) >= (h._u || 0); });
          }
          await AWSA.db.putMany(s, items);
        }
      }
      if (v.prefs && mode === 'replace') Object.entries(v.prefs).forEach(([k, val]) => { if (k in AWSA.prefs.defaults) AWSA.prefs.set(k, val); });
    },
  });
  // Browser-side validation for imported questions (same rules as tools/validate.mjs, condensed).
  AWSA.validateImportedQuestion = q => {
    const e = [];
    const cfg = AWSA.cert(q && q.cert);
    if (!q || typeof q !== 'object') return ['item não é um objeto'];
    if (typeof q.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(q.id)) e.push('id inválido');
    if (!cfg) e.push('cert deve ser CLF-C02 ou AIF-C01');
    else { const d = cfg.domains.find(x => x.n === q.domain); if (!d) e.push('domain inválido'); else if (!(q.task in d.tasks)) e.push('task não pertence ao domínio'); }
    if (![1, 2, 3, 4].includes(q.difficulty)) e.push('difficulty 1–4');
    if (typeof q.stem !== 'string' || q.stem.trim().length < 30) e.push('stem curto');
    if (!Array.isArray(q.options) || q.options.some(o => typeof o !== 'string' || !o.trim())) e.push('options inválidas');
    else {
      const n = q.options.length;
      if (!Array.isArray(q.answer) || !q.answer.length || q.answer.some(i => !Number.isInteger(i) || i < 0 || i >= n) || new Set(q.answer).size !== q.answer.length) e.push('answer inválido');
      if (q.type === 'single' && (n !== 4 || (q.answer || []).length !== 1)) e.push('single exige 4 opções e 1 resposta');
      if (q.type === 'multi' && !(n >= 5 && (q.answer || []).length >= 2 && (q.answer || []).length < n)) e.push('multi exige 5+ opções e 2+ respostas');
      if (!['single', 'multi'].includes(q.type)) e.push('type deve ser single ou multi');
      if (!Array.isArray(q.rationales) || q.rationales.length !== n) e.push('rationales deve ter uma justificativa por opção');
      if (new Set(q.options.map(o => U.norm(o))).size !== n) e.push('opções duplicadas');
    }
    if (typeof q.explanation !== 'string' || q.explanation.trim().length < 80) e.push('explanation curta');
    ['topic', 'concept', 'tip', 'objective'].forEach(k => { if (typeof q[k] !== 'string' || !q[k].trim()) e.push(k + ' ausente'); });
    if (!Array.isArray(q.refs) || !q.refs.length || q.refs.some(r => !/^https:\/\//.test(r))) e.push('refs com URL https obrigatórias');
    return e;
  };
  function download(name, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const readFile = file => new Promise((res, rej) => { if (file.size > 50 * 1024 * 1024) return rej(new Error('Arquivo maior que 50 MB.')); const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); });

  /* ============================================================== settings */
  /* ------------------------------------------------------------ device sync panel (assets/js/sync.js) */
  const SYNC_TAG = { idle: ['ok', 'Ligada'], syncing: ['', 'Sincronizando…'], offline: ['warn', 'Sem internet'], error: ['bad', 'Erro'], off: ['', 'Desligada'] };
  function syncInner() {
    const st = AWSA.sync ? AWSA.sync.state() : { status: 'off' };
    const [cls, label] = SYNC_TAG[st.status] || SYNC_TAG.off;
    const head = `<div class="panel-head"><h2 id="sync-h">Sincronização entre aparelhos</h2><span class="tag pill ${cls}">${label}</span></div>`;
    if (!AWSA.sync || st.status === 'off') {
      let lastRepo = ''; try { lastRepo = localStorage.getItem('awsa:sync-repo') || ''; } catch { /* ignore */ }
      return head + `<div class="panel-body stack">
        <p style="font-size:var(--fs-2)">Use o mesmo progresso no PC e no celular. Ele fica num repositório <b>privado</b> do seu GitHub (o cofre) e sincroniza sozinho: ao abrir o app, alguns segundos depois de cada atividade e ao sair. Sem internet, tudo continua funcionando e as mudanças vão quando a conexão voltar.</p>
        <form id="sync-form" class="stack" autocomplete="off">
          <div class="grid cols-2">
            <label class="field"><span>Repositório privado do cofre</span><input type="text" name="repo" value="${U.esc(lastRepo)}" placeholder="seuusuario/estudos-aws-dados" autocapitalize="off" spellcheck="false" required></label>
            <label class="field"><span>A chave vence em</span><input type="date" name="expires" value="${(() => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return U.todayKey(d); })()}"><small>Use a data mostrada pelo GitHub ao criar a chave. O app avisa 30 dias antes.</small></label>
            <label class="field"><span>Chave de acesso (token)</span><input type="password" name="token" placeholder="github_pat_…" autocapitalize="off" spellcheck="false" required></label>
          </div>
          <div class="btn-row"><button class="btn dark" type="submit">Conectar e sincronizar</button></div>
        </form>
        <details class="sync-help"><summary>Como criar a chave de acesso (uma vez por aparelho)</summary><ol>
          <li>Abra <a href="https://github.com/settings/personal-access-tokens/new?name=AWS+ACADEMY+cofre&amp;description=Sincroniza+o+progresso+da+AWS+ACADEMY&amp;contents=write&amp;expires_in=365" target="_blank" rel="noopener">a criação de chave no GitHub</a>. O nome, a validade e a permissão já vêm preenchidos.</li>
          <li>Em <b>Repository access</b>, escolha <b>Only select repositories</b> e marque só o repositório do cofre.</li>
          <li>Confira em <b>Permissions</b> que <b>Contents</b> está como <b>Read and write</b>. Não precisa de mais nada.</li>
          <li>Escolha a validade mais longa disponível, gere a chave e copie (ela começa com <code>github_pat_</code>). O GitHub só mostra a chave uma vez.</li>
          <li>Cole aqui com o nome do repositório e toque em <b>Conectar e sincronizar</b>.</li></ol></details>
        <div class="note">${UI.icon('info')}<div>A chave fica guardada só neste aparelho e nunca entra nos backups. Como ela só acessa o repositório do cofre, ninguém consegue mexer no resto da sua conta com ela. Se ela expirar, o app avisa: gere outra e conecte de novo.</div></div>
      </div>`;
    }
    const when = st.last ? U.fmtDateTime(st.last) : 'ainda não';
    const line = { idle: `Última sincronização: ${when}.`, syncing: 'Sincronizando agora…', offline: `Sem internet: as mudanças deste aparelho vão para o cofre quando a conexão voltar. Última sincronização: ${when}.`, error: U.esc(st.error || 'Falha ao sincronizar.') }[st.status] || '';
    return head + `<div class="panel-body stack">
      <p style="font-size:var(--fs-2)">Conectado ao cofre <b>${U.esc(st.repo || '')}</b>. ${line}</p>
      ${st.daysLeft != null ? (st.daysLeft <= 30 ? `<div class="note warn">${UI.icon('alert')}<div><b>A chave de acesso ${st.daysLeft > 0 ? `vence em ${U.plural(st.daysLeft, 'dia', 'dias')}` : 'venceu'}.</b> Gere outra pelo mesmo link (Como criar a chave de acesso), desconecte este aparelho e conecte de novo com a chave nova.</div></div>` : `<p class="muted" style="font-size:var(--fs-1)">A chave vence em ${U.fmtDate(st.expires + 'T12:00:00')}. O app avisa 30 dias antes.</p>`) : `<label class="field" style="max-width:320px"><span>Quando a sua chave vence?</span><input type="date" id="sync-exp"><small>Veja em GitHub → Settings → Developer settings → Fine-grained tokens. Com a data, o app avisa 30 dias antes.</small></label>`}
      <div class="btn-row"><button class="btn dark" type="button" id="sync-now" ${st.status === 'syncing' ? 'disabled' : ''}>${UI.icon('refresh', 'sm')}Sincronizar agora</button><button class="btn" type="button" id="sync-restore">${UI.icon('refresh', 'sm')}Restaurar versão anterior</button><button class="btn" type="button" id="sync-off">Desconectar este aparelho</button></div>
      <p class="muted" style="font-size:var(--fs-1)">Desconectar não apaga nada: o progresso continua neste aparelho e no cofre. Para reconectar, cole a chave de novo.</p>
    </div>`;
  }

  function installBox() {
    const P = AWSA.platform;
    if (P.standalone) return '<p class="tag ok">Instalado: você está usando o app pelo ícone.</p>';
    if (location.protocol === 'file:') return '';
    if (AWSA.installPrompt) return '<div class="btn-row"><button class="btn dark" type="button" id="install-btn">' + UI.icon('download', 'sm') + 'Instalar o app neste aparelho</button></div>';
    if (P.ios) return '<div class="note">' + UI.icon('info') + '<div><b>Para instalar no iPhone/iPad:</b> no Safari, toque em <b>Compartilhar</b> (o quadrado com a seta) e depois em <b>Adicionar à Tela de Início</b>. Use sempre pelo ícone: o app abre em tela cheia e funciona offline. O app instalado guarda os dados separado do Safari; conecte a sincronização nele.</div></div>';
    if (P.android) return '<div class="note">' + UI.icon('info') + '<div><b>Para instalar no Android:</b> no Chrome, abra o menu ⋮ e toque em <b>Instalar app</b> (ou “Adicionar à tela inicial”).</div></div>';
    return '<div class="note">' + UI.icon('info') + '<div><b>Para instalar no computador:</b> no Chrome ou no Edge, clique no ícone de instalar na barra de endereços.</div></div>';
  }

  AWSA.views.ajustes = {
    async render() {
      const p = AWSA.prefs.all();
      const est = await AWSA.db.estimate();
      const counts = {};
      for (const s of AWSA.db.stores) counts[s] = (await AWSA.db.all(s)).length;
      const extra = {};
      for (const id of AWSA.CERT_IDS) extra[id] = ((await AWSA.db.kvGet('extra:' + id, [])) || []).length;
      const sw = AWSA.swState || 'unsupported';
      const swText = { active: 'Instalável e disponível offline: os arquivos foram guardados pelo service worker.', file: 'Aberto direto do arquivo (file://). Tudo funciona e os dados ficam salvos, mas o navegador não permite instalar como aplicativo nem o service worker. Para instalar como aplicativo e usar offline, abra a versão online: https://cauaferraz012.github.io/estudos-aws/', unsupported: 'Este navegador não suporta service workers; os dados continuam salvos normalmente.', error: 'O service worker não pôde ser registrado.' }[sw];
      return `<div class="page narrow"><div class="page-head"><div><h1>Ajustes e dados</h1><p>Preferências, armazenamento local, backup, importação de questões e modo offline.</p></div></div>
        <form class="panel panel-pad stack-lg" id="prefs"><h2 class="caps">Preferências</h2>
          <div class="grid cols-2">
            <label class="field"><span>Tema</span><select name="theme"><option value="system" ${p.theme === 'system' ? 'selected' : ''}>Seguir o sistema</option><option value="light" ${p.theme === 'light' ? 'selected' : ''}>Claro</option><option value="dark" ${p.theme === 'dark' ? 'selected' : ''}>Escuro</option></select></label>
            <label class="field"><span>Meta de acertos nos simulados</span><input type="number" name="target" min="50" max="100" value="${p.target}"><small>Usada nas barras e relatórios. Não é a nota de aprovação oficial.</small></label>
            <label class="field"><span>Simulado interrompido (página fechada)</span><select name="timerPolicy"><option value="ask" ${p.timerPolicy === 'ask' ? 'selected' : ''}>Perguntar ao retomar</option><option value="real" ${p.timerPolicy === 'real' ? 'selected' : ''}>Sempre descontar (como na prova)</option><option value="pause" ${p.timerPolicy === 'pause' ? 'selected' : ''}>Nunca descontar</option></select></label>
            <label class="field"><span>Meta diária de questões</span><input type="number" name="dailyGoal" min="5" max="300" value="${p.dailyGoal}"></label>
          </div>
          <label class="row" style="gap:8px;font-size:var(--fs-2)"><input type="checkbox" name="reduceMotion" ${p.reduceMotion ? 'checked' : ''}>Reduzir animações</label>
          <div><button class="btn dark" type="submit">Salvar preferências</button></div></form>

        <section class="panel" style="margin-top:24px" aria-labelledby="sync-h" id="sync-panel">${syncInner()}</section>

        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Dados neste navegador</h2><span class="tag ${AWSA.db.mode === 'idb' ? 'ok' : 'bad'}">${AWSA.db.mode === 'idb' ? 'IndexedDB ativo' : 'Somente memória'}</span></div><div class="panel-body stack">
          <dl class="strip"><div><dt>Respostas</dt><dd>${U.fmtNum(counts.attempts)}</dd></div><div><dt>Simulados</dt><dd>${counts.exams}</dd></div><div><dt>Flashcards em estudo</dt><dd>${counts.srs}</dd></div><div><dt>Marcações</dt><dd>${counts.marks}</dd></div><div><dt>Anotações</dt><dd>${counts.notes}</dd></div><div><dt>Dias de estudo</dt><dd>${counts.days}</dd></div></dl>
          ${est ? `<p class="muted" style="font-size:var(--fs-2)">Espaço usado: ${(est.usage / 1048576).toFixed(1).replace('.', ',')} MB de ${(est.quota / 1073741824).toFixed(1).replace('.', ',')} GB disponíveis para este site.</p>` : ''}
          <div class="note">${UI.icon('info')}<div>Sem a sincronização ligada (acima), os dados ficam só neste navegador e neste dispositivo. Abrir o app por outro endereço (por exemplo, o arquivo no PC em vez do site) conta como outro aparelho, com dados separados.</div></div>
          <div class="btn-row"><button class="btn dark" type="button" id="export">${UI.icon('download', 'sm')}Exportar backup (JSON)</button><label class="btn" tabindex="0">${UI.icon('upload', 'sm')}Importar backup<input type="file" id="import" accept="application/json,.json" hidden></label></div></div></section>

        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Expandir o banco de questões</h2></div><div class="panel-body stack">
          <p style="font-size:var(--fs-2)">Importe um arquivo JSON com uma lista de questões no formato de <code>tools/AUTHORING_SPEC.md</code>. Cada questão é validada (estrutura, domínio e task statement do guia, formato de múltipla escolha ou resposta, justificativa por alternativa, referência https) antes de entrar no banco.</p>
          <p class="muted" style="font-size:var(--fs-2)">Importadas: CLF-C02 ${extra['CLF-C02']} · AIF-C01 ${extra['AIF-C01']}</p>
          <div class="btn-row"><label class="btn" tabindex="0">${UI.icon('upload', 'sm')}Importar questões<input type="file" id="import-q" accept="application/json,.json" hidden></label>${extra['CLF-C02'] + extra['AIF-C01'] ? '<button class="btn danger" type="button" id="clear-q">Remover questões importadas</button>' : ''}</div></div></section>

        <section class="panel" style="margin-top:24px"><div class="panel-head"><h2>Modo offline e instalação</h2><span class="tag ${navigator.onLine ? 'ok' : 'warn'}">${navigator.onLine ? 'Online' : 'Offline'}</span></div><div class="panel-body stack" style="font-size:var(--fs-2)">
          <p>${U.esc(swText)}</p>
          <div id="install-box">${installBox()}</div>
          <div class="table-wrap"><table><thead><tr><th>Funciona offline</th><th>Precisa de internet</th></tr></thead><tbody><tr><td>Simulados, cronômetro, correção, banco de questões, conceitos, flashcards, desempenho, plano, busca, backup e importação</td><td>Abrir links da documentação oficial da AWS, baixar atualizações do conteúdo e sincronizar com o cofre (sem internet, as mudanças esperam a conexão voltar)</td></tr></tbody></table></div></div></section>

        <section class="panel" style="margin-top:24px;border-color:var(--bad)"><div class="panel-head"><h2 style="color:var(--bad)">Apagar dados</h2></div><div class="panel-body stack">
          <p style="font-size:var(--fs-2)">Remove respostas, simulados, flashcards, marcações, anotações, plano e preferências deste navegador. Não pode ser desfeito; exporte um backup antes.</p>
          <div class="btn-row"><button class="btn danger" type="button" data-reset="CLF-C02">Apagar só CLF-C02</button><button class="btn danger" type="button" data-reset="AIF-C01">Apagar só AIF-C01</button><button class="btn danger solid" type="button" data-reset="all">Apagar tudo</button></div></div></section>
      </div>`;
    },
    mount({ el, app }) {
      UI.on(el, 'click', '#install-btn', async () => {
        const p = AWSA.installPrompt; if (!p) return;
        p.prompt();
        try { await p.userChoice; } catch { /* closed */ }
        AWSA.installPrompt = null;
        const box = UI.$('#install-box', el); if (box) box.innerHTML = installBox();
      });
      const syncEl = UI.$('#sync-panel', el);
      const repaint = () => { if (document.body.contains(syncEl)) syncEl.innerHTML = syncInner(); };
      if (AWSA.sync) app.onLeave(AWSA.sync.on(() => { const f = syncEl.querySelector('#sync-form'); if (f && f.contains(document.activeElement)) return; repaint(); }));
      syncEl.addEventListener('submit', async e => {
        if (e.target.id !== 'sync-form') return;
        e.preventDefault();
        const fd = new FormData(e.target), btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true; btn.textContent = 'Conectando…';
        try {
          await AWSA.sync.connect({ repo: fd.get('repo'), token: fd.get('token'), expires: fd.get('expires') });
          try { localStorage.setItem('awsa:sync-repo', AWSA.sync.state().repo || ''); } catch { /* ignore */ }
          UI.toast('Aparelho conectado ao cofre e sincronizado.', { kind: 'ok' });
          repaint();
        } catch (err) { btn.disabled = false; btn.textContent = 'Conectar e sincronizar'; UI.toast(err.message || String(err), { kind: 'bad', ms: 9000 }); }
      });
      syncEl.addEventListener('change', e => { if (e.target.id === 'sync-exp' && e.target.value) { AWSA.sync.setExpiry(e.target.value); UI.toast('Validade da chave salva neste aparelho', { kind: 'ok' }); } });
      syncEl.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'sync-now') {
          await AWSA.sync.now().catch(() => {});
          const st = AWSA.sync.state();
          if (st.status === 'error') UI.toast(st.error, { kind: 'bad', ms: 8000 }); else if (st.status === 'offline') UI.toast('Sem internet agora; a sincronização acontece quando a conexão voltar.'); else UI.toast('Sincronizado', { kind: 'ok' });
        } else if (b.id === 'sync-restore') {
          let list;
          try { list = await AWSA.sync.versions(); } catch (err) { UI.toast(err.message, { kind: 'bad', ms: 8000 }); return; }
          if (list.length < 2) { UI.toast('Ainda não há versões anteriores no cofre.'); return; }
          const me = AWSA.deviceId();
          const sha = await UI.dialog({ title: 'Restaurar versão anterior', wide: true,
            body: `<p>Cada sincronização guarda uma versão no cofre. Escolha para qual ponto voltar. Tudo o que foi feito depois dela será desfeito em todos os aparelhos.</p><div class="qlist" style="max-height:46vh;overflow:auto;border:1px solid var(--rule);border-radius:6px">${list.map((v, i) => `<label class="qitem" style="cursor:pointer"><div><b>${U.fmtDateTime(v.date)}</b>${i === 0 ? ' · atual' : ''}<div class="meta"><span class="tag">${v.device ? (v.device === me ? 'este aparelho' : 'outro aparelho') : '—'}</span></div></div><input type="radio" name="ver" value="${v.sha}" ${i === 1 ? 'checked' : ''} ${i === 0 ? 'disabled' : ''}></label>`).join('')}</div>`,
            buttons: [{ label: 'Cancelar', value: null }, { label: 'Ver o que tem nessa versão', value: d => (d.querySelector('input[name="ver"]:checked') || {}).value || null, kind: 'primary' }] });
          if (!sha) return;
          let snap;
          try { snap = await AWSA.sync.snapshotAt(sha); } catch (err) { UI.toast(err.message, { kind: 'bad', ms: 8000 }); return; }
          const n = s => ((snap.data || {})[s] || []).length;
          const ok = await UI.confirm('Restaurar esta versão?', `Versão de ${U.fmtDateTime(snap.updatedAt)}: ${U.plural(n('attempts'), 'resposta', 'respostas')}, ${U.plural(n('exams'), 'simulado', 'simulados')}, ${U.plural(n('notes'), 'anotação', 'anotações')}, ${U.plural(n('srs'), 'flashcard em estudo', 'flashcards em estudo')}. O que existe agora será substituído neste e nos outros aparelhos. As versões continuam guardadas no cofre, então dá para voltar de novo.`, 'Restaurar', true);
          if (!ok) return;
          try { await AWSA.sync.restore(snap); UI.toast('Versão restaurada. Recarregando…', { kind: 'ok' }); setTimeout(() => location.reload(), 900); }
          catch (err) { UI.toast(err.message || String(err), { kind: 'bad', ms: 9000 }); }
        } else if (b.id === 'sync-off') {
          if (await UI.confirm('Desconectar este aparelho?', 'O progresso continua neste aparelho e no cofre; só a sincronização automática para aqui. Para voltar, cole a chave de novo.', 'Desconectar')) { AWSA.sync.disconnect(); repaint(); UI.toast('Aparelho desconectado do cofre.'); }
        }
      });
      UI.$('#prefs', el).addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        AWSA.prefs.set('theme', fd.get('theme'));
        AWSA.prefs.set('target', U.clamp(parseInt(fd.get('target'), 10) || 80, 50, 100));
        AWSA.prefs.set('timerPolicy', fd.get('timerPolicy'));
        AWSA.prefs.set('dailyGoal', U.clamp(parseInt(fd.get('dailyGoal'), 10) || 30, 5, 300));
        AWSA.prefs.set('reduceMotion', !!fd.get('reduceMotion'));
        app.applyTheme();
        UI.toast('Preferências salvas', { kind: 'ok' });
      });
      UI.$$('label.btn', el).forEach(l => l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); l.querySelector('input').click(); } }));
      UI.$('#export', el).addEventListener('click', async () => {
        const data = await Backup.export();
        const name = `aws-academy-backup-${U.todayKey()}.json`, text = JSON.stringify(data);
        // phones: the share sheet saves straight to Files / Drive / WhatsApp; elsewhere a normal download
        let shared = false;
        try {
          const file = new File([text], name, { type: 'application/json' });
          if (AWSA.platform.touch && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Backup da AWS ACADEMY' }); shared = true; }
        } catch (err) { if (err && err.name === 'AbortError') return; }
        if (!shared) download(name, text);
        await AWSA.db.kvSet('lastBackup', Date.now());
        UI.toast('Backup exportado', { kind: 'ok' });
      });
      UI.$('#import', el).addEventListener('change', async e => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file) return;
        let obj;
        try { obj = JSON.parse(await readFile(file)); } catch (err) { UI.toast('Arquivo inválido: ' + (err.message || 'não é JSON'), { kind: 'bad', ms: 7000 }); return; }
        const v = Backup.validate(obj);
        if (!v.ok) { UI.dialog({ title: 'Backup recusado', body: `<ul style="margin:0;padding-left:1.2em">${v.errors.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>`, buttons: [{ label: 'Fechar', value: true, kind: 'primary' }] }); return; }
        const rows = Object.entries(v.report).map(([s, r]) => `<tr><td>${s}</td><td class="num">${r.valid}</td><td class="num">${r.total - r.valid}</td></tr>`).join('');
        const mode = await UI.dialog({ title: 'Importar backup', wide: true, body: `<p>Backup de ${v.exportedAt ? U.fmtDateTime(v.exportedAt) : 'data desconhecida'}. Itens inválidos são ignorados.</p><div class="table-wrap"><table><thead><tr><th>Tipo</th><th class="num">Válidos</th><th class="num">Ignorados</th></tr></thead><tbody>${rows}</tbody></table></div><p><b>Mesclar</b> mantém seus dados e acrescenta os do arquivo. <b>Substituir</b> apaga tudo deste navegador e restaura o backup.</p>`, buttons: [{ label: 'Cancelar', value: null }, { label: 'Mesclar', value: 'merge' }, { label: 'Substituir', value: 'replace', kind: 'danger solid' }] });
        if (!mode) return;
        await Backup.apply(v, mode);
        UI.toast('Backup restaurado. Recarregando…', { kind: 'ok' });
        setTimeout(() => location.reload(), 900);
      });
      UI.$('#import-q', el).addEventListener('change', async e => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file) return;
        let arr;
        try { arr = JSON.parse(await readFile(file)); } catch (err) { UI.toast('Arquivo inválido: não é JSON', { kind: 'bad' }); return; }
        if (!Array.isArray(arr)) { UI.toast('O arquivo deve conter uma lista (array) de questões.', { kind: 'bad', ms: 6000 }); return; }
        const ok = [], bad = [];
        const shippedIds = new Set();
        for (const id of AWSA.CERT_IDS) { await AWSA.content.ensure(id); AWSA.content.get(id).questions.filter(q => !q.imported).forEach(q => shippedIds.add(q.id)); }
        arr.forEach((q, i) => { const errs = AWSA.validateImportedQuestion(q); if (!errs.length && shippedIds.has(q.id)) errs.push('id já existe no banco oficial'); (errs.length ? bad : ok).push({ q, i, errs }); });
        const go = await UI.dialog({ title: 'Importar questões', wide: true, body: `<p><b>${ok.length}</b> válidas e <b>${bad.length}</b> recusadas.</p>${bad.length ? `<div class="table-wrap" style="max-height:260px"><table><thead><tr><th>#</th><th>id</th><th>Problemas</th></tr></thead><tbody>${bad.slice(0, 100).map(b => `<tr><td>${b.i + 1}</td><td>${U.esc((b.q && b.q.id) || '—')}</td><td>${U.esc(b.errs.join('; '))}</td></tr>`).join('')}</tbody></table></div>` : ''}`, buttons: [{ label: 'Cancelar', value: false }, { label: `Importar ${ok.length}`, value: true, kind: 'primary' }] });
        if (!go || !ok.length) return;
        for (const id of AWSA.CERT_IDS) {
          const cur = (await AWSA.db.kvGet('extra:' + id, [])) || [];
          const map = new Map(cur.map(q => [q.id, q]));
          ok.filter(x => x.q.cert === id).forEach(x => map.set(x.q.id, x.q));
          await AWSA.db.kvSet('extra:' + id, Array.from(map.values()));
        }
        UI.toast(`${ok.length} questões importadas. Recarregando…`, { kind: 'ok' });
        setTimeout(() => location.reload(), 900);
      });
      const cq = UI.$('#clear-q', el);
      if (cq) cq.addEventListener('click', async () => { if (await UI.confirm('Remover questões importadas?', 'O banco oficial não é afetado. Respostas já registradas para essas questões continuam no histórico.', 'Remover', true)) { for (const id of AWSA.CERT_IDS) await AWSA.db.kvSet('extra:' + id, []); location.reload(); } });
      UI.on(el, 'click', '[data-reset]', async (e, b) => {
        const which = b.dataset.reset;
        const word = 'APAGAR';
        const typed = await UI.dialog({ title: which === 'all' ? 'Apagar todos os dados?' : `Apagar dados de ${which}?`, body: `<p>Esta ação não pode ser desfeita. Digite <b>${word}</b> para confirmar.</p>${AWSA.sync && AWSA.sync.connected() ? '<p><b>A sincronização está ligada:</b> os mesmos dados também serão apagados no cofre e nos outros aparelhos.</p>' : ''}<input type="text" id="confirm-word" autocomplete="off" aria-label="Digite ${word}">`, buttons: [{ label: 'Cancelar', value: null }, { label: 'Apagar', kind: 'danger solid', value: d => d.querySelector('#confirm-word').value }], onOpen: d => d.querySelector('input').focus() });
        if (typed !== word) { if (typed != null) UI.toast('Confirmação incorreta; nada foi apagado.'); return; }
        if (which === 'all') { await AWSA.db.clearAll(); AWSA.prefs.reset(); }
        else {
          for (const s of ['attempts', 'exams', 'srs', 'cards', 'marks', 'notes']) { const all = await AWSA.db.all(s); for (const x of all) if (x.cert === which) await AWSA.db.del(s, AWSA.db.stores && s === 'attempts' ? x.id : x.id); }
          for (const k of ['last:', 'plan:', 'checklist:', 'extra:']) await AWSA.db.del('kv', k + which);
        }
        UI.toast('Dados apagados. Recarregando…', { kind: 'ok' });
        setTimeout(() => location.reload(), 800);
      });
    },
  };
})(window);
