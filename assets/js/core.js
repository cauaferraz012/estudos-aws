/* AWS ACADEMY — core: namespace, utilities, exam configuration, persistence (IndexedDB). */
(function (global) {
  'use strict';
  const AWSA = (global.AWSA = global.AWSA || {});
  // Created here (first script) so every views/*.js file can register itself before app.js loads.
  AWSA.views = AWSA.views || {};

  /* ------------------------------------------------------------------ utils */
  const U = (AWSA.util = {});
  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.sum = a => a.reduce((s, x) => s + x, 0);
  U.avg = a => (a.length ? U.sum(a) / a.length : 0);
  U.pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);
  U.groupBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] = m[k] || []).push(x); return m; }, {});
  U.norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  U.slug = s => U.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  U.todayKey = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  U.addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return U.todayKey(new Date(y, m - 1, d + n)); };
  U.daysBetween = (a, b) => { const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number); return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 864e5); };
  U.fmtDate = ts => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  U.fmtDateTime = ts => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  U.fmtClock = ms => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0'); };
  U.fmtDuration = ms => { const m = Math.round(ms / 60000); if (m < 1) return Math.round(ms / 1000) + ' s'; if (m < 60) return m + ' min'; return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; };
  U.fmtNum = n => Number(n || 0).toLocaleString('pt-BR');
  U.plural = (n, one, many) => `${U.fmtNum(n)} ${n === 1 ? one : many}`;
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  // Deterministic PRNG (mulberry32) so shuffles can be reproduced from a stored seed.
  U.rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  U.shuffle = (arr, rand = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  U.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  U.sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

  /* ------------------------------------------------------- exam configuration */
  // Official parameters (exam guides CLF-C02 v1.3 and AIF-C01 v1.2, both published 2026-10-29; checked 2026-11-25).
  const CERTS = {
    'CLF-C02': {
      id: 'CLF-C02', slug: 'clf', short: 'CLF', name: 'AWS Certified Cloud Practitioner', shortName: 'Cloud Practitioner',
      guideVersion: '1.3', guideDate: '2026-10-29', questions: 65, scored: 50, unscored: 15, minutes: 90, passing: 700,
      badge: 'var(--cert-clf)',
      domains: [
        { n: 1, name: 'Cloud Concepts', pt: 'Conceitos de nuvem', weight: 24, color: 'var(--l-azul)', tasks: { '1.1': 'Benefícios da AWS Cloud', '1.2': 'Princípios de design (Well-Architected)', '1.3': 'Benefícios e estratégias de migração', '1.4': 'Economia da nuvem' } },
        { n: 2, name: 'Security and Compliance', pt: 'Segurança e conformidade', weight: 30, color: 'var(--l-vermelha)', tasks: { '2.1': 'Modelo de responsabilidade compartilhada', '2.2': 'Segurança, governança e conformidade', '2.3': 'Gerenciamento de acesso', '2.4': 'Componentes e recursos de segurança' } },
        { n: 3, name: 'Cloud Technology and Services', pt: 'Tecnologia e serviços', weight: 34, color: 'var(--l-verde)', tasks: { '3.1': 'Implantação e operação', '3.2': 'Infraestrutura global', '3.3': 'Computação', '3.4': 'Bancos de dados', '3.5': 'Rede', '3.6': 'Armazenamento', '3.7': 'IA/ML e analytics', '3.8': 'Outros serviços' } },
        { n: 4, name: 'Billing, Pricing, and Support', pt: 'Faturamento, preços e suporte', weight: 12, color: 'var(--l-amarela)', tasks: { '4.1': 'Modelos de preço', '4.2': 'Billing, orçamento e custos', '4.3': 'Recursos técnicos e AWS Support' } },
      ],
    },
    'AIF-C01': {
      id: 'AIF-C01', slug: 'aif', short: 'AIF', name: 'AWS Certified AI Practitioner', shortName: 'AI Practitioner',
      guideVersion: '1.2', guideDate: '2026-10-29', questions: 65, scored: 50, unscored: 15, minutes: 90, passing: 700,
      badge: 'var(--cert-aif)',
      domains: [
        { n: 1, name: 'Fundamentals of AI and ML', pt: 'Fundamentos de IA e ML', weight: 20, color: 'var(--l-azul)', tasks: { '1.1': 'Conceitos e terminologia', '1.2': 'Casos de uso de IA', '1.3': 'Ciclo de vida de IA/ML' } },
        { n: 2, name: 'Fundamentals of Generative AI', pt: 'Fundamentos de IA generativa', weight: 24, color: 'var(--l-lilas)', tasks: { '2.1': 'Conceitos de GenAI e IA agêntica', '2.2': 'Capacidades e limitações', '2.3': 'Infraestrutura AWS para GenAI' } },
        { n: 3, name: 'Applications of Foundation Models', pt: 'Aplicações de foundation models', weight: 28, color: 'var(--l-verde)', tasks: { '3.1': 'Design de aplicações com FMs', '3.2': 'Prompt engineering', '3.3': 'Treinamento e fine-tuning', '3.4': 'Avaliação de FMs' } },
        { n: 4, name: 'Guidelines for Responsible AI', pt: 'IA responsável', weight: 14, color: 'var(--l-amarela)', tasks: { '4.1': 'Desenvolvimento responsável', '4.2': 'Transparência e explicabilidade' } },
        { n: 5, name: 'Security, Compliance, and Governance for AI Solutions', pt: 'Segurança, conformidade e governança', weight: 14, color: 'var(--l-vermelha)', tasks: { '5.1': 'Segurança de sistemas de IA', '5.2': 'Governança e conformidade' } },
      ],
    },
  };
  AWSA.CERTS = CERTS;
  AWSA.CERT_IDS = Object.keys(CERTS);
  AWSA.cert = id => CERTS[id];
  AWSA.domainOf = (certId, n) => CERTS[certId].domains.find(d => d.n === Number(n));
  // Per-domain question counts for a given total, by largest remainder (65 → CLF 16/19/22/8, AIF 13/16/18/9/9).
  AWSA.domainQuota = (certId, total) => {
    const ds = CERTS[certId].domains;
    const raw = ds.map(d => (total * d.weight) / 100);
    const base = raw.map(Math.floor);
    let left = total - U.sum(base);
    raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { base[i]++; left--; } });
    const q = {};
    ds.forEach((d, i) => (q[d.n] = base[i]));
    return q;
  };
  AWSA.DIFF = { 1: 'Fácil', 2: 'Intermediário', 3: 'Difícil', 4: 'Muito difícil' };
  AWSA.TYPE = { single: 'Múltipla escolha', multi: 'Múltipla resposta' };
  AWSA.MIN_PER_Q = 90 / 65; // official pace, used to scale timers of shorter exams

  /* ------------------------------------------------------------- persistence */
  const DB_NAME = 'aws-academy';
  const DB_VERSION = 1;
  // Stores and their key paths. Everything is per certification through the `cert` field.
  const STORES = {
    kv: { keyPath: 'k' },                                   // settings and small state
    attempts: { keyPath: 'id', autoIncrement: true, idx: ['cert', 'qid', 'ts'] }, // every answered question
    exams: { keyPath: 'id', idx: ['cert', 'status'] },      // practice exams (in progress and finished)
    srs: { keyPath: 'id', idx: ['cert'] },                  // spaced-repetition state per flashcard
    cards: { keyPath: 'id', idx: ['cert'] },                // flashcards generated from wrong answers
    marks: { keyPath: 'id', idx: ['cert', 'kind'] },        // favorites / review list  (id = kind:qid)
    notes: { keyPath: 'id', idx: ['cert'] },                // personal notes on questions / concepts
    days: { keyPath: 'day' },                               // daily study log
  };
  const mem = {}; // in-memory fallback when IndexedDB is unavailable
  let idb = null, mode = 'idb', openPromise = null;

  function openIDB() {
    if (openPromise) return openPromise;
    openPromise = new Promise(resolve => {
      if (!global.indexedDB) { mode = 'memory'; return resolve(null); }
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { mode = 'memory'; return resolve(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const [name, def] of Object.entries(STORES)) {
          if (db.objectStoreNames.contains(name)) continue;
          const st = db.createObjectStore(name, { keyPath: def.keyPath, autoIncrement: !!def.autoIncrement });
          (def.idx || []).forEach(i => st.createIndex(i, i, { unique: false }));
        }
      };
      req.onsuccess = () => { idb = req.result; idb.onversionchange = () => idb.close(); resolve(idb); };
      req.onerror = () => { mode = 'memory'; resolve(null); };
      req.onblocked = () => { /* another tab holds an older version; wait */ };
    });
    return openPromise;
  }
  const memStore = name => (mem[name] = mem[name] || new Map());
  function tx(name, rw, fn) {
    return openIDB().then(db => {
      if (!db) return fn(null);
      return new Promise((resolve, reject) => {
        const t = db.transaction(name, rw ? 'readwrite' : 'readonly');
        const st = t.objectStore(name);
        let result;
        Promise.resolve(fn(st)).then(r => (result = r));
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('Transação abortada'));
      });
    });
  }
  const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  // ---- change tracking for the device sync (assets/js/sync.js)
  // Every ordinary write stamps `_u` (last-modified time) so two devices can keep the newest version of a record;
  // deletions leave a tombstone and clears leave a wipe marker, so they reach the other device instead of the
  // record coming back. kv keys starting with "sync:" are this device's own sync bookkeeping and never travel.
  const isSyncKv = k => typeof k === 'string' && k.startsWith('sync:');
  const tracked = (store, v) => !(store === 'kv' && v && isSyncKv(v.k));
  const changed = store => { if (DB.onChange) { try { DB.onChange(store); } catch (e) { console.error(e); } } };
  async function addMeta(name, entry) {
    const rec = (await DB.get('kv', 'sync:' + name)) || { k: 'sync:' + name, v: [] };
    rec.v.push(entry);
    if (name === 'tombs') { const min = Date.now() - 180 * 864e5; rec.v = rec.v.filter(t => t.t >= min); }
    await DB.putRaw('kv', [rec]);
  }
  // device identity: random, per browser; used for commit messages and per-device study counters
  AWSA.platform = {
    get ios() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
    get android() { return /Android/i.test(navigator.userAgent); },
    get standalone() { return (global.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; },
    get touch() { return !!(global.matchMedia && matchMedia('(pointer: coarse)').matches); },
  };
  AWSA.haptic = (ms = 10) => { try { if (navigator.vibrate && AWSA.platform.android && !document.documentElement.classList.contains('reduce-motion')) navigator.vibrate(ms); } catch { /* not allowed */ } };
  AWSA.deviceId = (() => { let id = null; return () => { if (id) return id; try { id = localStorage.getItem('awsa:device'); if (!id) { id = 'd' + Math.random().toString(36).slice(2, 10); localStorage.setItem('awsa:device', id); } } catch { id = 'd-mem'; } return id; }; })();

  const DB = (AWSA.db = {
    get mode() { return mode; },
    open: openIDB,
    onChange: null, // set by sync.js
    async get(store, key) {
      if ((await openIDB()) === null) return memStore(store).get(key);
      return tx(store, false, st => reqP(st.get(key)));
    },
    async put(store, value) {
      if (tracked(store, value)) value._u = Date.now();
      let r;
      if ((await openIDB()) === null) { const def = STORES[store]; if (def.autoIncrement && value[def.keyPath] == null) value[def.keyPath] = memStore(store).size + 1; memStore(store).set(value[def.keyPath], value); r = value[def.keyPath]; }
      else r = await tx(store, true, st => reqP(st.put(value)));
      if (tracked(store, value)) changed(store);
      return r;
    },
    async putMany(store, values) {
      if (!values.length) return;
      const now = Date.now();
      values.forEach(v => { if (tracked(store, v)) v._u = now; });
      await DB.putRaw(store, values);
      changed(store);
    },
    // writes exactly what it is given: no `_u` stamp, no change notification (sync and bookkeeping use it)
    async putRaw(store, values) {
      if (!values.length) return;
      if ((await openIDB()) === null) { const def = STORES[store]; values.forEach(v => { if (def.autoIncrement && v[def.keyPath] == null) v[def.keyPath] = memStore(store).size + 1; memStore(store).set(v[def.keyPath], v); }); return; }
      return tx(store, true, st => { values.forEach(v => st.put(v)); });
    },
    async del(store, key) {
      if (store === 'kv' && isSyncKv(key)) return DB.delRaw(store, key);
      // attempts have per-device ids, so their tombstone is the attempt itself (question + moment)
      let tk = key;
      if (store === 'attempts') { const a = await DB.get('attempts', key); tk = a ? a.qid + '|' + a.ts : null; }
      await DB.delRaw(store, key);
      if (tk != null) await addMeta('tombs', { s: store, k: tk, t: Date.now() });
      changed(store);
    },
    async delRaw(store, key) {
      if ((await openIDB()) === null) return memStore(store).delete(key);
      return tx(store, true, st => reqP(st.delete(key)));
    },
    async all(store) {
      if ((await openIDB()) === null) return Array.from(memStore(store).values());
      return tx(store, false, st => reqP(st.getAll()));
    },
    async byIndex(store, index, value) {
      if ((await openIDB()) === null) return Array.from(memStore(store).values()).filter(v => v[index] === value);
      return tx(store, false, st => reqP(st.index(index).getAll(value)));
    },
    async clear(store) {
      const keep = store === 'kv' ? (await DB.all('kv')).filter(r => isSyncKv(r.k)) : [];
      if ((await openIDB()) === null) memStore(store).clear();
      else await tx(store, true, st => reqP(st.clear()));
      if (keep.length) await DB.putRaw('kv', keep);
      await addMeta('wipes', { s: store, t: Date.now() });
      changed(store);
    },
    async clearAll() { for (const s of Object.keys(STORES)) await DB.clear(s); },
    stores: Object.keys(STORES),
    async kvGet(k, dflt) { const r = await DB.get('kv', k); return r ? r.v : dflt; },
    async kvSet(k, v) { return DB.put('kv', { k, v }); },
    async estimate() { try { return navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch { return null; } },
    async persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; } },
  });

  /* ------------------------------------------- preferences (localStorage only) */
  const PREF_KEY = 'awsa:prefs';
  const PREF_DEFAULTS = { theme: 'system', cert: 'CLF-C02', density: 'normal', timerPolicy: 'ask', reduceMotion: false, dailyGoal: 30, target: 80 };
  AWSA.prefs = {
    _v: null,
    load() { try { this._v = Object.assign({}, PREF_DEFAULTS, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch { this._v = Object.assign({}, PREF_DEFAULTS); } return this._v; },
    get(k) { if (!this._v) this.load(); return this._v[k]; },
    set(k, v) { if (!this._v) this.load(); this._v[k] = v; try { localStorage.setItem(PREF_KEY, JSON.stringify(this._v)); } catch { /* private mode: keep in memory */ } },
    all() { if (!this._v) this.load(); return Object.assign({}, this._v); },
    reset() { try { localStorage.removeItem(PREF_KEY); } catch { /* ignore */ } this._v = null; this.load(); },
    defaults: PREF_DEFAULTS,
  };
})(window);
