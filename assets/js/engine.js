/* AWS ACADEMY — engine: content loading and linking, user history, spaced repetition (SM-2),
   question selection, exam sessions, analytics, readiness and recommendations. No DOM here. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA;
  const U = AWSA.util, DB = AWSA.db;

  /* ================================================================ content */
  const loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { delete loaded[src]; reject(new Error('Não foi possível carregar ' + src)); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  const D = () => global.AWSA_DATA || {};
  const cache = {}; // per cert: { questions, byId, flashcards, concepts, conceptById, services, ... }

  const Content = (AWSA.content = {
    meta: () => D().meta || { certs: {} },
    async ensure(cert) {
      if (cache[cert]) return cache[cert];
      const slug = AWSA.cert(cert).slug;
      await Promise.all([`data/${slug}-questions.js`, `data/${slug}-flashcards.js`, `data/${slug}-concepts.js`].map(loadScript));
      // Imported questions (Ajustes → importar questões) are merged after the shipped bank; shipped ids win.
      const shipped = (D().questions || {})[cert] || [];
      let extra = [];
      try { extra = (await DB.kvGet('extra:' + cert, [])) || []; } catch (e) { extra = []; }
      const ids = new Set(shipped.map(q => q.id));
      const qs = shipped.concat(extra.filter(q => q && !ids.has(q.id)).map(q => Object.assign({ imported: true }, q)));
      const fcs = (D().flashcards || {})[cert] || [];
      const cs = (D().concepts || {})[cert] || [];
      const c = (cache[cert] = { questions: qs, flashcards: fcs, concepts: cs, byId: new Map(qs.map(q => [q.id, q])), fcById: new Map(fcs.map(f => [f.id, f])), conceptById: new Map(cs.map(x => [x.id, x])) });
      buildLinks(cert, c);
      return c;
    },
    async ensureGlossary() { await loadScript('data/glossary.js'); return D().glossary || []; },
    get(cert) { return cache[cert]; },
    question(cert, id) { return cache[cert] && cache[cert].byId.get(id); },
    loadScript,
  });

  // Link concepts ↔ questions ↔ flashcards through services and tags (computed once per cert).
  const SVC_ALIASES = s => U.norm(s).replace(/^(amazon|aws)\s+/, '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
  function tokensOf(text) { return new Set(U.norm(text).split(/[^a-z0-9]+/).filter(t => t.length > 2)); }
  function buildLinks(cert, c) {
    const conceptKeys = c.concepts.map(x => ({
      id: x.id,
      svcs: new Set((x.services || []).map(SVC_ALIASES)),
      tags: new Set((x.tags || []).map(t => U.norm(t))),
      domain: x.domain,
    }));
    c.qByConcept = new Map(); c.fcByConcept = new Map(); c.conceptsByQ = new Map();
    for (const q of c.questions) {
      const qs = (q.services || []).map(SVC_ALIASES);
      const qt = tokensOf(q.topic + ' ' + (q.services || []).join(' '));
      const hits = [];
      for (const k of conceptKeys) {
        let score = 0;
        qs.forEach(s => { if (k.svcs.has(s)) score += 3; });
        k.tags.forEach(t => { if (t.length > 2 && (qt.has(t) || qt.has(t.replace(/-/g, '')))) score += 1; });
        if (score >= 2 || (score >= 1 && k.domain === q.domain)) hits.push([k.id, score]);
      }
      hits.sort((a, b) => b[1] - a[1]);
      const top = hits.slice(0, 3).map(h => h[0]);
      c.conceptsByQ.set(q.id, top);
      top.forEach(cid => { if (!c.qByConcept.has(cid)) c.qByConcept.set(cid, []); c.qByConcept.get(cid).push(q.id); });
    }
    for (const f of c.flashcards) {
      const ft = new Set((f.tags || []).map(t => U.norm(t)));
      const ftok = tokensOf(f.topic);
      for (const k of conceptKeys) {
        let hit = false;
        k.tags.forEach(t => { if (ft.has(t) || ftok.has(t)) hit = true; });
        if (hit) { if (!c.fcByConcept.has(k.id)) c.fcByConcept.set(k.id, []); c.fcByConcept.get(k.id).push(f.id); }
      }
    }
    // Service directory: every AWS service named anywhere in the bank.
    const svc = new Map();
    const add = (name, kind, id) => { const key = SVC_ALIASES(name); if (!key) return; if (!svc.has(key)) svc.set(key, { name, questions: [], concepts: [], flashcards: [] }); svc.get(key)[kind].push(id); };
    c.questions.forEach(q => (q.services || []).forEach(s => add(s, 'questions', q.id)));
    c.concepts.forEach(x => (x.services || []).forEach(s => add(s, 'concepts', x.id)));
    c.services = Array.from(svc.values()).sort((a, b) => b.questions.length - a.questions.length);
  }

  /* ======================================================== user history */
  // history[cert]: Map qid -> { n, correct, wrong, lastTs, lastCorrect, recentWrong }
  const H = (AWSA.history = {
    _byCert: {}, _attempts: {}, _ready: false,
    async load() {
      const all = await DB.all('attempts');
      AWSA.CERT_IDS.forEach(c => { this._byCert[c] = new Map(); this._attempts[c] = []; });
      all.sort((a, b) => a.ts - b.ts).forEach(a => this._apply(a));
      this._ready = true;
    },
    _apply(a) {
      if (!this._byCert[a.cert]) return;
      this._attempts[a.cert].push(a);
      const m = this._byCert[a.cert];
      const h = m.get(a.qid) || { n: 0, correct: 0, wrong: 0, lastTs: 0, lastCorrect: null, firstTs: a.ts, fixedAfterWrong: 0 };
      h.n++;
      if (a.correct) { h.correct++; if (h.lastCorrect === false) h.fixedAfterWrong++; } else h.wrong++;
      h.lastTs = a.ts; h.lastCorrect = !!a.correct;
      m.set(a.qid, h);
    },
    async record(attempts) {
      for (const a of attempts) { a.id = await DB.put('attempts', a); this._apply(a); }
      await Study.logDay({ questions: attempts.length, correct: attempts.filter(a => a.correct).length, cert: attempts[0] && attempts[0].cert });
    },
    of(cert, qid) { return (this._byCert[cert] && this._byCert[cert].get(qid)) || null; },
    map(cert) { return this._byCert[cert] || new Map(); },
    attempts(cert) { return this._attempts[cert] || []; },
  });

  /* ============================================================ study log */
  const Study = (AWSA.study = {
    _days: new Map(),
    async load() { (await DB.all('days')).forEach(d => this._days.set(d.day, d)); },
    async logDay({ seconds = 0, questions = 0, correct = 0, cards = 0, cert = null }) {
      const day = U.todayKey();
      const d = this._days.get(day) || { day, seconds: 0, questions: 0, correct: 0, cards: 0, certs: {} };
      // counters live per device (d.dev[deviceId]) and the totals are their sum, so a PC and a phone that
      // study on the same day add up after a sync instead of one overwriting the other
      d.dev = Study.devOf(d);
      const me = AWSA.deviceId();
      const e = (d.dev[me] = d.dev[me] || { seconds: 0, questions: 0, correct: 0, cards: 0, certs: {} });
      e.seconds += seconds; e.questions += questions; e.correct += correct; e.cards += cards;
      if (cert) { e.certs[cert] = e.certs[cert] || { seconds: 0, questions: 0 }; e.certs[cert].seconds += seconds; e.certs[cert].questions += questions; }
      Study.sumDay(d);
      this._days.set(day, d);
      await DB.put('days', d);
      return d;
    },
    // per-device counters of a day record; records written before this existed become the "legacy" device
    devOf(d) {
      if (d.dev) return d.dev;
      return d.seconds || d.questions || d.cards || d.correct ? { legacy: { seconds: d.seconds || 0, questions: d.questions || 0, correct: d.correct || 0, cards: d.cards || 0, certs: d.certs || {} } } : {};
    },
    sumDay(d) {
      const t = { seconds: 0, questions: 0, correct: 0, cards: 0, certs: {} };
      for (const e of Object.values(d.dev || {})) {
        t.seconds += e.seconds || 0; t.questions += e.questions || 0; t.correct += e.correct || 0; t.cards += e.cards || 0;
        for (const [c, x] of Object.entries(e.certs || {})) { t.certs[c] = t.certs[c] || { seconds: 0, questions: 0 }; t.certs[c].seconds += x.seconds || 0; t.certs[c].questions += x.questions || 0; }
      }
      return Object.assign(d, t);
    },
    // two versions of the same day: a device's own counters only grow, so keep the larger entry per device
    mergeDay(a, b) {
      const da = Study.devOf(a), db = Study.devOf(b), dev = {};
      const size = e => (e.seconds || 0) + (e.questions || 0) + (e.correct || 0) + (e.cards || 0);
      for (const k of new Set([...Object.keys(da), ...Object.keys(db)])) dev[k] = !da[k] ? db[k] : !db[k] ? da[k] : size(db[k]) > size(da[k]) ? db[k] : da[k];
      const out = Study.sumDay({ day: a.day, dev });
      out._u = Math.max(a._u || 0, b._u || 0);
      return out;
    },
    days() { return Array.from(this._days.values()).sort((a, b) => a.day.localeCompare(b.day)); },
    today() { return this._days.get(U.todayKey()) || { day: U.todayKey(), seconds: 0, questions: 0, correct: 0, cards: 0, certs: {} }; },
    active(d) { return d && (d.questions > 0 || d.cards > 0 || d.seconds >= 300); },
    streak() {
      let n = 0, key = U.todayKey();
      if (!this.active(this._days.get(key))) key = U.addDays(key, -1); // today not yet studied: streak still counts yesterday
      while (this.active(this._days.get(key))) { n++; key = U.addDays(key, -1); }
      return n;
    },
    totalSeconds(cert) { let s = 0; this._days.forEach(d => { s += cert ? ((d.certs[cert] || {}).seconds || 0) : d.seconds; }); return s; },
    activeDaysIn(n) { let c = 0; for (let i = 0; i < n; i++) if (this.active(this._days.get(U.addDays(U.todayKey(), -i)))) c++; return c; },
  });
  // Active study-time tracker: counts foreground time in 15 s slices while a study view is open.
  const Timer = (AWSA.studyTimer = {
    _t: null, _last: 0, _cert: null, _acc: 0,
    start(cert) { this._cert = cert; if (this._t) return; this._last = Date.now(); this._t = setInterval(() => this.tick(), 15000); },
    tick() {
      if (document.hidden) { this._last = Date.now(); return; }
      const now = Date.now(); const dt = Math.min(60, Math.round((now - this._last) / 1000)); this._last = now;
      this._acc += dt;
      if (this._acc >= 30) { const s = this._acc; this._acc = 0; Study.logDay({ seconds: s, cert: this._cert }); }
    },
    stop() { if (this._t) { this.tick(); clearInterval(this._t); this._t = null; if (this._acc) { Study.logDay({ seconds: this._acc, cert: this._cert }); this._acc = 0; } } },
  });

  /* ======================================================= spaced repetition */
  const SRS = (AWSA.srs = {
    _state: new Map(),
    async load() { (await DB.all('srs')).forEach(s => this._state.set(s.id, s)); },
    get(id) { return this._state.get(id) || null; },
    status(s) {
      if (!s || !s.reps && !s.lapses && !s.last) return 'new';
      if (s.flags && s.flags.learned) return 'mastered';
      if (s.interval >= 21) return 'mastered';
      if (s.reps >= 2 && s.interval >= 7) return 'review';
      return 'learning';
    },
    isDue(s, today = U.todayKey()) { return !!s && !!s.due && s.due <= today && this.status(s) !== 'new'; },
    // SM-2 with a 4-button scale: 0 = errei, 3 = difícil, 4 = bom, 5 = fácil.
    grade(id, cert, q) {
      const today = U.todayKey();
      const s = Object.assign({ id, cert, ef: 2.5, reps: 0, interval: 0, lapses: 0, due: today, flags: {}, history: [] }, this._state.get(id));
      if (q < 3) { s.reps = 0; s.interval = 1; s.lapses++; }
      else {
        if (s.reps === 0) s.interval = q === 5 ? 3 : 1;
        else if (s.reps === 1) s.interval = q === 3 ? 3 : q === 5 ? 8 : 6;
        else s.interval = Math.max(1, Math.round(s.interval * (q === 3 ? 1.2 : q === 5 ? s.ef * 1.3 : s.ef)));
        s.reps++;
      }
      s.ef = Math.max(1.3, +(s.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(3));
      s.due = U.addDays(today, s.interval);
      s.last = Date.now();
      if (s.flags.learned && q < 4) s.flags.learned = false;
      s.history = (s.history || []).concat({ d: today, g: q }).slice(-30);
      this._state.set(id, s);
      return DB.put('srs', s).then(() => s);
    },
    setFlag(id, cert, flag, value) {
      const today = U.todayKey();
      const s = Object.assign({ id, cert, ef: 2.5, reps: 0, interval: 0, lapses: 0, due: today, flags: {}, history: [] }, this._state.get(id));
      s.flags = Object.assign({}, s.flags, { [flag]: value });
      if (flag === 'learned' && value) { s.interval = Math.max(s.interval, 21); s.reps = Math.max(s.reps, 3); s.due = U.addDays(today, s.interval); s.last = s.last || Date.now(); }
      if (flag === 'hard' && value) { s.ef = Math.max(1.3, s.ef - 0.15); s.due = today; s.last = s.last || Date.now(); }
      if (flag === 'review' && value) { s.due = today; s.last = s.last || Date.now(); }
      this._state.set(id, s);
      return DB.put('srs', s).then(() => s);
    },
    all(cert) { return Array.from(this._state.values()).filter(s => s.cert === cert); },
  });

  /* ============================================ generated cards from mistakes */
  const Cards = (AWSA.cards = {
    _c: new Map(),
    async load() { (await DB.all('cards')).forEach(c => this._c.set(c.id, c)); },
    list(cert) { return Array.from(this._c.values()).filter(c => c.cert === cert); },
    get(id) { return this._c.get(id); },
    // One review card per wrongly answered question: the scenario on the front, the correct answer and the concept on the back.
    async fromWrong(cert, q) {
      const id = 'err-' + q.id;
      if (this._c.has(id)) return this._c.get(id);
      const correct = q.answer.map(i => q.options[i]).join(' · ');
      const card = { id, cert, domain: q.domain, topic: q.topic, front: q.stem, back: correct, extra: q.concept + (q.tip ? ' — ' + q.tip : ''), difficulty: Math.min(3, Math.max(1, q.difficulty - 1)), tags: (q.services || []).map(s => U.slug(s)), source: q.id, generated: true, createdAt: Date.now() };
      this._c.set(id, card);
      await DB.put('cards', card);
      return card;
    },
  });

  /* ============================================================ marks/notes */
  const Marks = (AWSA.marks = {
    _m: new Map(),
    async load() { (await DB.all('marks')).forEach(m => this._m.set(m.id, m)); },
    has(kind, qid) { return this._m.has(kind + ':' + qid); },
    async toggle(kind, cert, qid, on) {
      const id = kind + ':' + qid;
      const want = on == null ? !this._m.has(id) : on;
      if (want) { const m = { id, kind, cert, qid, ts: Date.now() }; this._m.set(id, m); await DB.put('marks', m); }
      else { this._m.delete(id); await DB.del('marks', id); }
      return want;
    },
    list(kind, cert) { return Array.from(this._m.values()).filter(m => m.kind === kind && m.cert === cert).sort((a, b) => b.ts - a.ts); },
    report(qid) { return this._m.get('report:' + qid) || null; },
    async setReport(cert, qid, type, text) {
      const id = 'report:' + qid;
      if (!type) { this._m.delete(id); await DB.del('marks', id); return null; }
      const m = { id, kind: 'report', cert, qid, type, text: String(text || '').slice(0, 2000), ts: Date.now() };
      this._m.set(id, m); await DB.put('marks', m); return m;
    },
  });
  const Notes = (AWSA.notes = {
    _n: new Map(),
    async load() { (await DB.all('notes')).forEach(n => this._n.set(n.id, n)); },
    get(id) { return this._n.get(id); },
    async set(id, cert, ref, text) {
      text = String(text || '').slice(0, 5000);
      if (!text.trim()) { this._n.delete(id); await DB.del('notes', id); return null; }
      const n = { id, cert, ref, text, ts: Date.now() };
      this._n.set(id, n); await DB.put('notes', n); return n;
    },
    list(cert) { return Array.from(this._n.values()).filter(n => n.cert === cert).sort((a, b) => b.ts - a.ts); },
  });

  /* ================================================================ selection */
  // Scores every candidate from the user's history, then draws per-domain quotas with weighted
  // sampling without replacement (Efraimidis–Spirakis keys), never two items of the same similarity
  // cluster, balancing difficulty and question type, and rejecting draws that repeat a previous exam.
  const Selector = (AWSA.selector = {
    stats(cert) {
      const hist = H.map(cert), c = Content.get(cert);
      const topic = {}, domain = {}, task = {};
      H.attempts(cert).slice(-1500).forEach(a => {
        const q = c && c.byId.get(a.qid);
        const keys = [[domain, a.domain], [task, a.task], [topic, q ? q.topic : a.topic]];
        keys.forEach(([m, k]) => { if (k == null) return; m[k] = m[k] || { n: 0, c: 0 }; m[k].n++; if (a.correct) m[k].c++; });
      });
      const acc = (m, k) => { const x = m[k]; return x ? (x.c + 3 * 0.6) / (x.n + 3) : 0.6; }; // shrunk toward 60 %
      return { hist, topic, domain, task, acc };
    },
    score(q, ctx, opts) {
      const h = ctx.hist.get(q.id);
      let w = 1;
      if (!h) w += opts.unseenBoost != null ? opts.unseenBoost : 3;
      else {
        const ageDays = (Date.now() - h.lastTs) / 864e5;
        w *= Math.min(1, 0.15 + ageDays / 14); // recently seen → strongly penalised, recovers over two weeks
        if (h.lastCorrect === false) w += opts.wrongBoost != null ? opts.wrongBoost : 1.2;
        if (ctx.recentExamIds.has(q.id)) w *= 0.15;
      }
      const weakTopic = 1 - ctx.acc(ctx.topic, q.topic), weakTask = 1 - ctx.acc(ctx.task, q.task);
      w *= 1 + 1.2 * weakTopic + 0.8 * weakTask; // weak areas come up more often
      if (opts.targetDifficulty) w *= Math.exp(-0.9 * Math.abs(q.difficulty - opts.targetDifficulty));
      return Math.max(w, 0.0001);
    },
    filterPool(cert, f) {
      const c = Content.get(cert);
      let pool = c.questions;
      if (f.domains && f.domains.length) pool = pool.filter(q => f.domains.includes(q.domain));
      if (f.tasks && f.tasks.length) pool = pool.filter(q => f.tasks.includes(q.task));
      if (f.difficulties && f.difficulties.length) pool = pool.filter(q => f.difficulties.includes(q.difficulty));
      if (f.types && f.types.length) pool = pool.filter(q => f.types.includes(q.type));
      if (f.ids) { const s = new Set(f.ids); pool = pool.filter(q => s.has(q.id)); }
      const hist = H.map(cert);
      switch (f.source) {
        case 'unseen': pool = pool.filter(q => !hist.has(q.id)); break;
        case 'wrong': pool = pool.filter(q => { const h = hist.get(q.id); return h && h.wrong > 0; }); break;
        case 'wrong-open': pool = pool.filter(q => { const h = hist.get(q.id); return h && h.lastCorrect === false; }); break;
        case 'favorites': pool = pool.filter(q => Marks.has('fav', q.id)); break;
        case 'review': pool = pool.filter(q => Marks.has('review', q.id) || (hist.get(q.id) && hist.get(q.id).lastCorrect === false)); break;
        case 'seen': pool = pool.filter(q => hist.has(q.id)); break;
        default: break;
      }
      return pool;
    },
    async recentExamQids(cert, n = 3) {
      const exams = (await DB.byIndex('exams', 'cert', cert)).filter(e => e.status === 'finished').sort((a, b) => b.finishedAt - a.finishedAt).slice(0, n);
      return { ids: new Set(exams.flatMap(e => e.qids)), signatures: new Set((await DB.byIndex('exams', 'cert', cert)).map(e => e.signature).filter(Boolean)) };
    },
    pick(pool, n, ctx, opts, usedClusters, rand) {
      const keyed = pool.map(q => ({ q, k: Math.pow(rand(), 1 / this.score(q, ctx, opts)) })).sort((a, b) => b.k - a.k);
      const out = [];
      const diffWant = opts.diffMix ? Object.fromEntries(Object.entries(opts.diffMix).map(([d, p]) => [d, Math.round(p * n)])) : null;
      const diffHave = {};
      const multiCap = opts.multiShare != null ? Math.max(1, Math.round(opts.multiShare * n)) : Infinity;
      let multi = 0;
      const tryAdd = (x, relax) => {
        if (out.length >= n) return;
        const q = x.q;
        if (q.cluster && usedClusters.has(q.cluster)) return;
        if (!relax && q.type === 'multi' && multi >= multiCap) return;
        if (!relax && diffWant && (diffHave[q.difficulty] || 0) >= (diffWant[q.difficulty] || 0) + 1) return;
        out.push(q); x.used = true;
        if (q.cluster) usedClusters.add(q.cluster);
        if (q.type === 'multi') multi++;
        diffHave[q.difficulty] = (diffHave[q.difficulty] || 0) + 1;
      };
      keyed.forEach(x => tryAdd(x, false));
      if (out.length < n) keyed.filter(x => !x.used).forEach(x => tryAdd(x, true));
      return out;
    },
    // Main entry point. Returns { questions, warnings, exhausted } — warnings explain any relaxation applied.
    async select(cert, spec) {
      await Content.ensure(cert);
      const recent = await this.recentExamQids(cert, spec.avoidLast != null ? spec.avoidLast : 3);
      const ctx = Object.assign(this.stats(cert), { recentExamIds: recent.ids });
      const opts = { unseenBoost: spec.unseenBoost, wrongBoost: spec.wrongBoost, targetDifficulty: spec.targetDifficulty, diffMix: spec.diffMix, multiShare: spec.multiShare };
      const warnings = [];
      let pool = this.filterPool(cert, spec);
      if (!pool.length) return { questions: [], warnings: ['Nenhuma questão corresponde aos filtros escolhidos.'], exhausted: true };
      const unseen = pool.filter(q => !ctx.hist.has(q.id)).length;
      if (spec.source !== 'unseen' && spec.source !== 'wrong' && spec.source !== 'review' && unseen < spec.count) warnings.push(`Restam ${unseen} questões inéditas neste recorte; o simulado completa o total com as que você viu há mais tempo.`);
      let best = null;
      for (let attempt = 0; attempt < 6; attempt++) {
        const rand = U.rng((Date.now() ^ (attempt * 7919)) >>> 0);
        const usedClusters = new Set();
        let chosen = [];
        if (spec.balanceDomains) {
          const quota = AWSA.domainQuota(cert, spec.count);
          const doms = Object.keys(quota).map(Number).filter(d => !spec.domains || !spec.domains.length || spec.domains.includes(d));
          let deficit = 0;
          for (const d of doms) {
            const part = this.pick(pool.filter(q => q.domain === d), quota[d], ctx, opts, usedClusters, rand);
            deficit += quota[d] - part.length;
            chosen = chosen.concat(part);
          }
          if (deficit > 0) {
            const ids = new Set(chosen.map(q => q.id));
            chosen = chosen.concat(this.pick(pool.filter(q => !ids.has(q.id)), deficit, ctx, opts, usedClusters, rand));
            if (attempt === 0) warnings.push('Algum domínio não tinha questões suficientes neste recorte; a distribuição oficial foi aproximada.');
          }
        } else chosen = this.pick(pool, spec.count, ctx, opts, usedClusters, rand);
        const sig = U.hash(chosen.map(q => q.id).sort().join('|'));
        const overlap = chosen.filter(q => recent.ids.has(q.id)).length / Math.max(1, chosen.length);
        if (!recent.signatures.has(sig)) { best = { chosen, sig, overlap }; if (overlap <= 0.34 || attempt >= 3) break; }
        if (!best || overlap < best.overlap) best = { chosen, sig, overlap };
      }
      if (best.chosen.length < spec.count) warnings.push(`Só foi possível montar ${best.chosen.length} de ${spec.count} questões com esses filtros.`);
      // Keep the official domain order out of the exam: shuffle the final sequence.
      const ordered = U.shuffle(best.chosen, U.rng(Date.now() >>> 0));
      return { questions: ordered, signature: best.sig, warnings, exhausted: unseen === 0 };
    },
    // Adaptive next pick: staircase on difficulty, weighted toward the weakest domains.
    async next(cert, exam) {
      await Content.ensure(cert);
      const c = Content.get(cert);
      const ctx = Object.assign(this.stats(cert), { recentExamIds: new Set() });
      const used = new Set(exam.qids);
      const answered = exam.qids.filter(id => exam.locked && exam.locked[id]);
      const lastId = answered[answered.length - 1];
      let level = exam.adaptive.level || 2;
      if (lastId) level = U.clamp(level + (exam.results[lastId] ? 1 : -1), 1, 4);
      exam.adaptive.level = level;
      const usedClusters = new Set(exam.qids.map(id => c.byId.get(id)).filter(q => q && q.cluster).map(q => q.cluster));
      // Domain weights: official weight × weakness.
      const doms = AWSA.cert(cert).domains;
      const dw = doms.map(d => ({ d: d.n, w: d.weight * (0.5 + (1 - ctx.acc(ctx.domain, d.n))) }));
      const tot = U.sum(dw.map(x => x.w));
      let r = Math.random() * tot, dom = dw[0].d;
      for (const x of dw) { if ((r -= x.w) <= 0) { dom = x.d; break; } }
      let pool = c.questions.filter(q => !used.has(q.id) && q.domain === dom && !(q.cluster && usedClusters.has(q.cluster)));
      if (!pool.length) pool = c.questions.filter(q => !used.has(q.id));
      const pick = this.pick(pool, 1, ctx, { targetDifficulty: level, unseenBoost: 2 }, usedClusters, Math.random)[0];
      return pick || null;
    },
  });

  /* ===================================================================== modes */
  const MODES = (AWSA.MODES = {
    full: { title: 'Simulado completo', desc: 'Reproduz a prova: 65 questões, 90 minutos, distribuição oficial por domínio.', count: 65, minutes: 90, balanceDomains: true, diffMix: { 1: 0.2, 2: 0.42, 3: 0.28, 4: 0.1 }, multiShare: 0.18, source: 'all' },
    quick: { title: 'Simulado rápido', desc: '10 questões com tempo proporcional ao da prova, para encaixar no dia.', count: 10, minutes: 14, balanceDomains: true, multiShare: 0.2, source: 'all' },
    domain: { title: 'Simulado por domínio', desc: 'Concentra um domínio (ou task statement) do guia oficial.', count: 20, minutes: 28, balanceDomains: false, source: 'all', needsDomain: true },
    hard: { title: 'Questões difíceis', desc: 'Só itens difíceis e muito difíceis, que exigem distinguir serviços parecidos.', count: 30, minutes: 42, balanceDomains: true, difficulties: [3, 4], source: 'all' },
    unseen: { title: 'Questões inéditas', desc: 'Apenas questões que você nunca respondeu.', count: 30, minutes: 42, balanceDomains: true, source: 'unseen' },
    wrong: { title: 'Questões erradas', desc: 'Refaça o que você já errou, priorizando o que ainda não corrigiu.', count: 20, minutes: 28, balanceDomains: false, source: 'wrong', wrongBoost: 3, unseenBoost: 0 },
    review: { title: 'Simulado de revisão', desc: 'Sua lista de revisão e as questões cuja última resposta foi errada. Permite repetir questões.', count: 20, minutes: 28, balanceDomains: false, source: 'review', unseenBoost: 0, avoidLast: 0 },
    adaptive: { title: 'Simulado adaptativo', desc: 'A dificuldade sobe quando você acerta e desce quando erra; os domínios mais fracos aparecem mais. Correção a cada questão.', count: 30, minutes: null, adaptive: true, feedback: 'immediate', source: 'all' },
    custom: { title: 'Simulado personalizado', desc: 'Você escolhe quantidade, tempo, domínios, dificuldade, tipo e origem das questões.', count: 25, minutes: 35, balanceDomains: true, source: 'all' },
    practice: { title: 'Prática', desc: 'Estudo com correção imediata, sem cronômetro.', count: 20, minutes: null, feedback: 'immediate', source: 'all' },
  });

  /* =================================================================== exams */
  const isCorrect = (q, sel) => Array.isArray(sel) && sel.length > 0 && U.sameSet(sel, q.answer);

  const Exams = (AWSA.exams = {
    async create(cert, modeKey, overrides = {}) {
      await Content.ensure(cert);
      const m = Object.assign({}, MODES[modeKey], overrides);
      const exam = {
        id: U.uid('ex-'), cert, mode: modeKey, title: overrides.title || m.title, createdAt: Date.now(), status: 'active',
        feedback: m.feedback || 'end', qids: [], optOrder: {}, answers: {}, locked: {}, results: {}, flags: [], visited: [], timeOn: {},
        current: 0, settings: { count: m.count, minutes: m.minutes, domains: m.domains || [], tasks: m.tasks || [], difficulties: m.difficulties || [], types: m.types || [], source: m.source || 'all' },
        timer: m.minutes ? { limitMs: m.minutes * 60000, remainingMs: m.minutes * 60000, lastBeat: Date.now(), warned: {} } : null,
        warnings: [],
      };
      if (m.adaptive) {
        exam.adaptive = { level: 2, target: m.count };
        const first = await Selector.next(cert, exam);
        if (!first) throw new Error('Não há questões disponíveis.');
        this._push(exam, first);
      } else {
        const sel = await Selector.select(cert, Object.assign({}, m, { count: m.count }));
        if (!sel.questions.length) throw new Error(sel.warnings[0] || 'Não há questões para esse recorte.');
        sel.questions.forEach(q => this._push(exam, q));
        exam.signature = sel.signature; exam.warnings = sel.warnings; exam.exhausted = sel.exhausted;
        if (exam.timer && sel.questions.length < m.count) { // keep the official pace when fewer items are available
          exam.timer.limitMs = exam.timer.remainingMs = Math.round(sel.questions.length * AWSA.MIN_PER_Q * 60000);
        }
      }
      await DB.put('exams', exam);
      await DB.kvSet('last:' + cert, { type: 'exam', id: exam.id, ts: Date.now() });
      return exam;
    },
    _push(exam, q) {
      exam.qids.push(q.id);
      exam.optOrder[q.id] = U.shuffle(q.options.map((_, i) => i));
    },
    get: id => DB.get('exams', id),
    async list(cert) { return (await DB.byIndex('exams', 'cert', cert)).sort((a, b) => (b.finishedAt || b.createdAt) - (a.finishedAt || a.createdAt)); },
    async active(cert) { return (await this.list(cert)).find(e => e.status === 'active') || null; },
    save: exam => DB.put('exams', exam),
    // Selection holds ORIGINAL option indexes, so scoring never depends on display order.
    setAnswer(exam, qid, sel) { if (exam.locked[qid]) return false; exam.answers[qid] = sel.slice().sort((a, b) => a - b); return true; },
    async confirm(exam, qid) { // immediate-feedback modes: lock, score and record now
      if (exam.locked[qid]) return exam.results[qid];
      const q = Content.question(exam.cert, qid); const sel = exam.answers[qid] || [];
      exam.locked[qid] = true; exam.results[qid] = isCorrect(q, sel);
      await H.record([{ cert: exam.cert, qid, domain: q.domain, task: q.task, topic: q.topic, difficulty: q.difficulty, correct: exam.results[qid], selected: sel, ts: Date.now(), mode: exam.mode, examId: exam.id, timeMs: Math.round(exam.timeOn[qid] || 0) }]);
      if (!exam.results[qid]) await Cards.fromWrong(exam.cert, q);
      if (exam.adaptive && exam.qids.length < exam.adaptive.target && exam.qids.indexOf(qid) === exam.qids.length - 1) {
        const nq = await Selector.next(exam.cert, exam);
        if (nq) this._push(exam, nq);
      }
      await this.save(exam);
      return exam.results[qid];
    },
    toggleFlag(exam, qid) { const i = exam.flags.indexOf(qid); if (i >= 0) exam.flags.splice(i, 1); else exam.flags.push(qid); return i < 0; },
    remaining(exam, now = Date.now()) {
      if (!exam.timer) return null;
      if (exam.timer.paused) return exam.timer.remainingMs;
      return Math.max(0, exam.timer.remainingMs - (now - exam.timer.lastBeat));
    },
    beat(exam, now = Date.now()) { if (!exam.timer) return; exam.timer.remainingMs = this.remaining(exam, now); exam.timer.lastBeat = now; },
    setPaused(exam, paused, now = Date.now()) { if (!exam.timer) return; this.beat(exam, now); exam.timer.paused = !!paused; },
    // After an interruption (tab closed, crash), decide how to treat the gap.
    gapOnResume(exam, now = Date.now()) { return exam.timer ? Math.max(0, now - exam.timer.lastBeat) : 0; },
    resumeTimer(exam, countGap, now = Date.now()) { if (!exam.timer) return; if (countGap) this.beat(exam, now); else exam.timer.lastBeat = now; },
    async finish(exam, reason = 'user') {
      if (exam.status === 'finished') return exam;
      await Content.ensure(exam.cert);
      if (exam.timer) this.beat(exam);
      const now = Date.now();
      const toRecord = [];
      for (const qid of exam.qids) {
        const q = Content.question(exam.cert, qid); if (!q) continue;
        if (!exam.locked[qid]) {
          const sel = exam.answers[qid] || [];
          exam.results[qid] = isCorrect(q, sel);
          if (sel.length) toRecord.push({ cert: exam.cert, qid, domain: q.domain, task: q.task, topic: q.topic, difficulty: q.difficulty, correct: exam.results[qid], selected: sel, ts: now, mode: exam.mode, examId: exam.id, timeMs: Math.round(exam.timeOn[qid] || 0) });
          else toRecord.push({ cert: exam.cert, qid, domain: q.domain, task: q.task, topic: q.topic, difficulty: q.difficulty, correct: false, selected: [], blank: true, ts: now, mode: exam.mode, examId: exam.id, timeMs: Math.round(exam.timeOn[qid] || 0) });
        }
      }
      if (toRecord.length) await H.record(toRecord);
      for (const qid of exam.qids) if (exam.results[qid] === false && (exam.answers[qid] || []).length) await Cards.fromWrong(exam.cert, Content.question(exam.cert, qid));
      exam.status = 'finished'; exam.finishedAt = now; exam.endReason = reason;
      exam.result = this.score(exam);
      await this.save(exam);
      await DB.kvSet('last:' + exam.cert, { type: 'result', id: exam.id, ts: now });
      return exam;
    },
    score(exam) {
      const cert = exam.cert;
      const r = { total: exam.qids.length, correct: 0, wrong: 0, blank: 0, byDomain: {}, byDifficulty: {}, byTask: {}, byType: {} };
      for (const qid of exam.qids) {
        const q = Content.question(cert, qid); if (!q) continue;
        const sel = exam.answers[qid] || [];
        const ok = !!exam.results[qid];
        if (!sel.length) r.blank++; else if (ok) r.correct++; else r.wrong++;
        [[r.byDomain, q.domain], [r.byDifficulty, q.difficulty], [r.byTask, q.task], [r.byType, q.type]].forEach(([m, k]) => { m[k] = m[k] || { total: 0, correct: 0 }; m[k].total++; if (ok) m[k].correct++; });
      }
      r.pct = U.pct(r.correct, r.total);
      r.timeUsedMs = exam.timer ? exam.timer.limitMs - exam.timer.remainingMs : U.sum(Object.values(exam.timeOn));
      r.avgPerQMs = r.total ? r.timeUsedMs / r.total : 0;
      r.limitMs = exam.timer ? exam.timer.limitMs : null;
      return r;
    },
    async remove(id) { await DB.del('exams', id); },
  });

  /* ================================================================ analytics */
  const Stats = (AWSA.stats = {
    // Accuracy per domain/task/topic from all attempts (blank answers count as wrong, like the exam).
    breakdown(cert, sinceTs = 0) {
      const at = H.attempts(cert).filter(a => a.ts >= sinceTs);
      const c = Content.get(cert);
      const mk = () => ({ n: 0, c: 0 });
      const byDomain = {}, byTask = {}, byTopic = {}, byDiff = {};
      at.forEach(a => {
        const topic = (c && c.byId.get(a.qid) && c.byId.get(a.qid).topic) || a.topic || '—';
        [[byDomain, a.domain], [byTask, a.task], [byTopic, topic], [byDiff, a.difficulty]].forEach(([m, k]) => { m[k] = m[k] || mk(); m[k].n++; if (a.correct) m[k].c++; });
      });
      return { attempts: at, byDomain, byTask, byTopic, byDiff, total: at.length, correct: at.filter(a => a.correct).length };
    },
    shrunk(x, prior = 0.5, k = 6) { return x ? (x.c + prior * k) / (x.n + k) : prior; },
    // Readiness 0–100: performance 50 %, coverage 25 %, exam evidence 15 %, consistency 10 %.
    async readiness(cert) {
      const cfg = AWSA.cert(cert);
      const recentFrom = H.attempts(cert).length > 400 ? H.attempts(cert)[H.attempts(cert).length - 400].ts : 0;
      const b = this.breakdown(cert, recentFrom);
      const all = this.breakdown(cert);
      const perf = U.sum(cfg.domains.map(d => (d.weight / 100) * this.shrunk(b.byDomain[d.n], 0.35, 8)));
      const tasks = cfg.domains.flatMap(d => Object.keys(d.tasks));
      const coverage = U.avg(tasks.map(t => Math.min(1, ((all.byTask[t] || {}).n || 0) / 10)));
      const exams = (await Exams.list(cert)).filter(e => e.status === 'finished' && e.result && e.result.total >= 30).slice(0, 3);
      const target = (AWSA.prefs.get('target') || 80) / 100;
      const examScore = exams.length ? Math.min(1, U.avg(exams.map(e => e.result.correct / e.result.total)) / target) * Math.min(1, exams.length / 2) : 0;
      const consistency = Math.min(1, Study.activeDaysIn(14) / 10);
      const value = Math.round(100 * (0.5 * perf + 0.25 * coverage + 0.15 * examScore + 0.1 * consistency));
      return { value: all.total ? value : 0, parts: { perf, coverage, examScore, consistency }, answered: all.total, exams: exams.length };
    },
    // Recommendations derived only from the user's answers; each cites the evidence behind it.
    recommendations(cert) {
      const cfg = AWSA.cert(cert), c = Content.get(cert);
      const b = this.breakdown(cert);
      const out = [];
      if (b.total < 15) {
        out.push({ kind: 'start', text: 'Responda pelo menos 15 questões para o painel identificar seus pontos fracos.', action: { label: 'Fazer simulado rápido', href: `#/simulados/novo/quick` } });
        return out;
      }
      const overall = b.correct / b.total;
      const doms = cfg.domains.map(d => ({ d, x: b.byDomain[d.n], acc: this.shrunk(b.byDomain[d.n], overall, 6) })).filter(o => o.x && o.x.n >= 5).sort((a, z) => a.acc - z.acc);
      const weakDom = doms.find(o => o.acc < overall - 0.05 || o.acc < 0.7);
      if (weakDom) {
        const topics = Object.entries(b.byTopic).map(([t, x]) => ({ t, x, acc: x.c / x.n })).filter(o => o.x.n >= 2 && c && c.questions.some(q => q.topic === o.t && q.domain === weakDom.d.n)).sort((a, z) => a.acc - z.acc).slice(0, 4);
        const rawPct = U.pct(weakDom.x.c, weakDom.x.n), avgPct = Math.round(overall * 100), gap = avgPct - rawPct;
        out.push({ kind: 'domain', domain: weakDom.d.n, text: `Seu desempenho em ${weakDom.d.name} (${rawPct}%) está ${gap > 0 ? gap + ' pontos abaixo da sua média (' + avgPct + '%)' : 'abaixo da meta de 70%'}.${topics.length ? ' Revise: ' + topics.map(o => o.t).join('; ') + '.' : ''}`, action: { label: 'Simulado deste domínio', href: `#/simulados/novo/domain?d=${weakDom.d.n}` } });
      }
      const weakTopics = Object.entries(b.byTopic).map(([t, x]) => ({ t, x, acc: x.c / x.n })).filter(o => o.x.n >= 3 && o.acc < 0.6).sort((a, z) => a.acc - z.acc).slice(0, 3);
      weakTopics.forEach(o => {
        const q = c && c.questions.find(q => q.topic === o.t);
        const concepts = q ? (c.conceptsByQ.get(q.id) || []).map(id => c.conceptById.get(id)).filter(Boolean) : [];
        out.push({ kind: 'topic', text: `Assunto com mais erros: ${o.t} (${o.x.c}/${o.x.n} acertos).`, action: concepts[0] ? { label: 'Estudar ' + concepts[0].name, href: `#/conceitos/${concepts[0].id}` } : { label: 'Praticar este assunto', href: `#/questoes?topic=${encodeURIComponent(o.t)}` } });
      });
      const openWrong = Array.from(H.map(cert).entries()).filter(([, h]) => h.lastCorrect === false).length;
      if (openWrong) out.push({ kind: 'wrong', text: `${U.plural(openWrong, 'questão errada ainda não foi corrigida', 'questões erradas ainda não foram corrigidas')}.`, action: { label: 'Refazer erradas', href: `#/simulados/novo/wrong` } });
      const due = Flash.dueCount(cert);
      if (due) out.push({ kind: 'cards', text: `${U.plural(due, 'flashcard para revisar hoje', 'flashcards para revisar hoje')} (repetição espaçada).`, action: { label: 'Revisar flashcards', href: `#/flashcards/estudar?f=due` } });
      const notCovered = cfg.domains.flatMap(d => Object.keys(d.tasks)).filter(t => !((b.byTask[t] || {}).n >= 3));
      if (notCovered.length) out.push({ kind: 'coverage', text: `Task statements com pouca prática: ${notCovered.slice(0, 5).join(', ')}${notCovered.length > 5 ? '…' : ''}.`, action: { label: 'Praticar ' + notCovered[0], href: `#/simulados/novo/domain?t=${notCovered[0]}` } });
      return out;
    },
    wrongRanking(cert) {
      const c = Content.get(cert);
      return Array.from(H.map(cert).entries()).filter(([, h]) => h.wrong > 0).map(([qid, h]) => ({ qid, q: c && c.byId.get(qid), ...h })).filter(x => x.q).sort((a, b) => b.wrong - a.wrong || b.lastTs - a.lastTs);
    },
  });

  /* ============================================================== flashcards */
  const Flash = (AWSA.flash = {
    deck(cert) { const c = Content.get(cert); return (c ? c.flashcards : []).concat(Cards.list(cert)); },
    dueCount(cert) { const today = U.todayKey(); return this.deck(cert).filter(f => SRS.isDue(SRS.get(f.id), today)).length; },
    summary(cert) {
      const d = this.deck(cert); const today = U.todayKey();
      const s = { total: d.length, new: 0, learning: 0, review: 0, mastered: 0, due: 0 };
      d.forEach(f => { const st = SRS.get(f.id); s[SRS.status(st)]++; if (SRS.isDue(st, today)) s.due++; });
      return s;
    },
  });

  /* ===================================================== spaced review of wrong questions */
  // A question you got wrong comes back today; each correct answer in a row pushes it further (2, 6, 14 days);
  // 4 correct in a row and it leaves the review. A new mistake starts it over. Pure function of the history.
  const REVIEW_STEPS = [0, 2, 6, 14];
  AWSA.review = {
    state(cert, now = Date.now()) {
      const per = new Map();
      for (const a of H.attempts(cert)) {
        const s = per.get(a.qid) || { wrong: false, streak: 0, lastTs: 0 };
        if (a.correct) { if (s.wrong) s.streak++; } else { s.wrong = true; s.streak = 0; }
        s.lastTs = Math.max(s.lastTs, a.ts);
        per.set(a.qid, s);
      }
      const due = [], later = [];
      let graduated = 0;
      for (const [qid, s] of per) {
        if (!s.wrong) continue;
        if (s.streak >= REVIEW_STEPS.length) { graduated++; continue; }
        const at = s.lastTs + REVIEW_STEPS[s.streak] * 864e5;
        (at <= now ? due : later).push({ qid, at, step: s.streak });
      }
      due.sort((a, b) => a.at - b.at); later.sort((a, b) => a.at - b.at);
      return { due: due.map(x => x.qid), next: later.length ? later[0].at : null, waiting: later.length, graduated };
    },
  };

  /* ================================================================ boot */
  AWSA.boot = async function () {
    await DB.open();
    await Promise.all([H.load(), Study.load(), SRS.load(), Cards.load(), Marks.load(), Notes.load()]);
  };
  // re-read every in-memory cache from IndexedDB (after a sync brought records from another device)
  AWSA.reload = async function () {
    Study._days.clear(); SRS._state.clear(); Cards._c.clear(); Marks._m.clear(); Notes._n.clear();
    await Promise.all([H.load(), Study.load(), SRS.load(), Cards.load(), Marks.load(), Notes.load()]);
  };
  AWSA.isCorrect = isCorrect;
})(window);
