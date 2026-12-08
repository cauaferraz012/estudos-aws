/* AWS ACADEMY — sincronização entre aparelhos por um arquivo (progresso.json) num repositório PRIVADO do
   GitHub, o "cofre".

   Local-first: o app continua funcionando offline. Com internet, cada aparelho junta os seus dados com os do
   cofre e envia o resultado. Regras da junção (merge):
     - respostas (attempts): união por questão + momento da resposta; nunca se perdem nem se duplicam;
     - dias de estudo: contadores somados por aparelho (AWSA.study.mergeDay);
     - demais registros: vence a versão mais recente (`_u`, carimbado em core.js a cada gravação);
     - exclusões viajam como "tombs" (tabela + chave + momento) e "Apagar dados" como "wipes".

   A chave de acesso fica só no localStorage deste aparelho (awsa:sync). Ela nunca entra em backups e nunca é
   exibida de volta. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA, DB = AWSA.db;
  const CFG_KEY = 'awsa:sync';
  const FILE = 'progresso.json';
  const TOMB_TTL = 180 * 864e5;
  const DEBOUNCE = 8000;        // espera depois da última mudança
  const MIN_GAP = 90000;        // envio automático no máximo a cada 90 s enquanto se estuda
  const POLL = 5 * 60000;       // com o app aberto, procura mudanças do outro aparelho a cada 5 min
  const isSyncKv = k => typeof k === 'string' && k.startsWith('sync:');
  const isLocalKv = k => isSyncKv(k) || k === 'lastBackup'; // this device's own bookkeeping: never travels, never deleted by a sync

  /* ------------------------------------------------------------ config (per device) */
  const cfg = {
    get() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch { return null; } },
    set(v) { try { localStorage.setItem(CFG_KEY, JSON.stringify(v)); } catch { /* private mode */ } },
    clear() { try { localStorage.removeItem(CFG_KEY); } catch { /* ignore */ } },
  };

  /* ------------------------------------------------------------ merge (pure) */
  const keyOf = (s, r) => (s === 'attempts' ? r.qid + '|' + r.ts : s === 'kv' ? r.k : s === 'days' ? r.day : r.id);
  const timeOf = r => r._u || 0;
  const stable = v => (v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}') : JSON.stringify(v));
  const EMPTY = { data: {}, tombs: [], wipes: [] };

  function merge(a, b, now = Date.now()) {
    const tombs = new Map(), wipes = new Map();
    for (const t of [...(a.tombs || []), ...(b.tombs || [])]) {
      if (!t || typeof t.t !== 'number' || now - t.t > TOMB_TTL) continue;
      const k = t.s + '\u0001' + t.k;
      if (!tombs.has(k) || tombs.get(k).t < t.t) tombs.set(k, t);
    }
    for (const w of [...(a.wipes || []), ...(b.wipes || [])]) {
      if (!w || typeof w.t !== 'number') continue;
      const k = w.s + '\u0001' + (w.cert || '');
      if (!wipes.has(k) || wipes.get(k).t < w.t) wipes.set(k, w);
    }
    const W = [...wipes.values()];
    const dead = (s, r) => {
      const t = timeOf(r);
      const tb = tombs.get(s + '\u0001' + keyOf(s, r));
      if (tb && tb.t >= t) return true;
      return W.some(w => (w.s === s || w.s === '*') && (!w.cert || r.cert === w.cert) && w.t > t);
    };
    const data = {};
    for (const s of DB.stores) {
      const m = new Map();
      for (const r of [...((a.data || {})[s] || []), ...((b.data || {})[s] || [])]) {
        if (!r || typeof r !== 'object') continue;
        const k = keyOf(s, r);
        if (k == null || (s === 'kv' && isLocalKv(k))) continue;
        const cur = m.get(k);
        if (!cur) m.set(k, r);
        else if (s === 'days') m.set(k, AWSA.study.mergeDay(cur, r));
        else if (s === 'attempts') { if (timeOf(r) > timeOf(cur)) m.set(k, r); }
        else { const tr = timeOf(r), tc = timeOf(cur); if (tr > tc || (tr === tc && stable(r) > stable(cur))) m.set(k, r); } // ties: deterministic on every device
      }
      data[s] = [...m.values()].filter(r => !dead(s, r));
    }
    const byKey = (x, y) => (x.s + x.k + (x.cert || '') < y.s + y.k + (y.cert || '') ? -1 : 1);
    return { data, tombs: [...tombs.values()].sort(byKey), wipes: W.sort(byKey) };
  }

  // true when two snapshots hold different records (used to skip needless uploads)
  function differs(x, y) {
    if (stable(x.tombs || []) !== stable(y.tombs || []) || stable(x.wipes || []) !== stable(y.wipes || [])) return true;
    for (const s of DB.stores) {
      const a = (x.data || {})[s] || [], b = (y.data || {})[s] || [];
      if (a.length !== b.length) return true;
      const mb = new Map(b.map(r => [keyOf(s, r), r]));
      for (const r of a) {
        const o = mb.get(keyOf(s, r));
        if (!o) return true;
        if (s === 'days' ? stable(o) !== stable(r) : timeOf(o) !== timeOf(r)) return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------------ local side */
  async function localSnapshot() {
    const data = {};
    for (const s of DB.stores) {
      let rows = await DB.all(s);
      if (s === 'kv') rows = rows.filter(r => !isLocalKv(r.k));
      if (s === 'attempts') rows = rows.map(a => { const c = Object.assign({}, a); delete c.id; return c; }); // ids are per device
      data[s] = rows;
    }
    return { data, tombs: await DB.kvGet('sync:tombs', []), wipes: await DB.kvGet('sync:wipes', []) };
  }

  // write the merged result into IndexedDB, touching only what differs; returns how many records changed
  async function applyLocal(merged) {
    let n = 0;
    for (const s of DB.stores) {
      const lmap = new Map();
      for (const r of await DB.all(s)) { if (s === 'kv' && isLocalKv(r.k)) continue; lmap.set(keyOf(s, r), r); }
      const want = new Map(merged.data[s].map(r => [keyOf(s, r), r]));
      const puts = [];
      for (const [k, r] of want) {
        const l = lmap.get(k);
        if (!l) puts.push(Object.assign({}, r));
        else if (s === 'attempts') continue;
        else if (s === 'days' ? stable(Object.assign({}, l)) !== stable(r) : timeOf(l) !== timeOf(r)) puts.push(Object.assign({}, r));
      }
      for (const [k, l] of lmap) if (!want.has(k)) { await DB.delRaw(s, s === 'attempts' ? l.id : k); n++; }
      if (puts.length) { await DB.putRaw(s, puts); n += puts.length; }
    }
    await DB.putRaw('kv', [{ k: 'sync:tombs', v: merged.tombs }, { k: 'sync:wipes', v: merged.wipes }]);
    return n;
  }

  async function afterLocalChange() {
    await AWSA.reload();
    const app = AWSA.app;
    if (!app || !app.route) return;
    const [p0, p1] = app.route.parts;
    const busy = p0 === 'prova' || (p0 === 'flashcards' && p1 === 'estudar');
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (busy || typing) return; // the next navigation renders the fresh data
    const y = global.scrollY;
    await app.render();
    global.scrollTo(0, y);
  }

  /* ------------------------------------------------------------ GitHub (contents API) */
  async function gh(c, method, path, body) {
    try {
      return await fetch((c.api || 'https://api.github.com') + path, {
        method, cache: 'no-store',
        headers: Object.assign({ Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      const e = new Error('Sem conexão com o GitHub.'); e.offline = true; throw e;
    }
  }
  function httpError(res) {
    const msg = {
      401: 'A chave de acesso é inválida ou expirou. Gere outra no GitHub e conecte de novo.',
      403: 'A chave não tem permissão para isso. Ela precisa de “Contents: Read and write” no repositório do cofre.',
      404: 'Repositório não encontrado, ou a chave não tem acesso a ele.',
    }[res.status] || `O GitHub respondeu com erro ${res.status}. Tente de novo em instantes.`;
    const e = new Error(msg); e.status = res.status; return e;
  }
  const b64enc = str => { const by = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(bin); };
  const b64dec = b64 => { const bin = atob(String(b64).replace(/\s/g, '')); const by = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); return new TextDecoder().decode(by); };

  async function pull(c) {
    const res = await gh(c, 'GET', `/repos/${c.repo}/contents/${FILE}`);
    if (res.status === 404) { // no file yet, or no access to the repository: tell them apart
      const r2 = await gh(c, 'GET', `/repos/${c.repo}`);
      if (!r2.ok) throw httpError(r2);
      return { sha: null, snap: null };
    }
    if (!res.ok) throw httpError(res);
    const j = await res.json();
    let text;
    if (j.content && j.encoding === 'base64') text = b64dec(j.content);
    else { // files over 1 MB come without content: read the blob
      const rb = await gh(c, 'GET', `/repos/${c.repo}/git/blobs/${j.sha}`);
      if (!rb.ok) throw httpError(rb);
      text = b64dec((await rb.json()).content);
    }
    let snap;
    try { snap = JSON.parse(text); } catch { throw new Error('O arquivo do cofre está corrompido (não é JSON). Nada foi alterado neste aparelho.'); }
    if (!snap || snap.app !== 'AWS ACADEMY' || snap.kind !== 'sync') throw new Error('O arquivo do cofre não é da AWS ACADEMY. Nada foi alterado neste aparelho.');
    if (snap.schema > 1) throw new Error('O cofre foi gravado por uma versão mais nova do app. Recarregue a página para atualizar.');
    return { sha: j.sha, snap };
  }
  async function push(c, merged, sha) {
    const doc = { app: 'AWS ACADEMY', kind: 'sync', schema: 1, updatedAt: new Date().toISOString(), by: AWSA.deviceId(), data: merged.data, tombs: merged.tombs, wipes: merged.wipes };
    const body = { message: `Sincronização · ${AWSA.deviceId()} · ${doc.updatedAt}`, content: b64enc(JSON.stringify(doc)) };
    if (sha) body.sha = sha;
    const res = await gh(c, 'PUT', `/repos/${c.repo}/contents/${FILE}`, body);
    if (res.status === 409 || res.status === 422) { const e = new Error('conflito'); e.conflict = true; throw e; } // the other device wrote first
    if (!res.ok) throw httpError(res);
    return (await res.json()).content.sha;
  }

  /* ------------------------------------------------------------ engine */
  const S = { status: 'off', last: null, error: null, dirty: false, remoteSha: null, lastRun: 0 };
  const listeners = new Set();
  const emit = () => { const st = Sync.state(); listeners.forEach(fn => { try { fn(st); } catch (e) { console.error(e); } }); };
  let timer = null, due = 0, running = null, again = false, started = false;

  async function run(opts) {
    const c = cfg.get();
    if (!c || !c.token) return;
    if (!navigator.onLine) { S.status = 'offline'; emit(); if (opts.initial) { const e = new Error('Sem internet agora. Conecte-se e tente de novo.'); e.offline = true; throw e; } return; }
    S.status = 'syncing'; emit();
    const wasDirty = S.dirty;
    S.dirty = false; // changes made while this runs set it again
    try {
      for (let attempt = 0; ; attempt++) {
        const { sha, snap: remote } = await pull(c);
        if (!opts.initial && !wasDirty && sha && sha === S.remoteSha) break; // nothing new on either side
        const merged = merge(await localSnapshot(), remote || EMPTY);
        if (await applyLocal(merged)) await afterLocalChange();
        if (!remote || differs(merged, remote)) {
          try { S.remoteSha = await push(c, merged, sha); } catch (e) { if (e.conflict && attempt < 3) continue; throw e; }
        } else S.remoteSha = sha;
        break;
      }
      S.status = 'idle'; S.error = null; S.last = Date.now();
      cfg.set(Object.assign(cfg.get() || c, { last: S.last }));
    } catch (e) {
      if (wasDirty) S.dirty = true;
      if (e.offline) { S.status = 'offline'; S.error = null; }
      else { S.status = 'error'; S.error = e.message || String(e); console.error('[sync]', e); }
      emit();
      if (opts.initial) throw e;
      return;
    } finally { S.lastRun = Date.now(); }
    emit();
  }

  const Sync = (AWSA.sync = {
    connected: () => { const c = cfg.get(); return !!(c && c.token && c.repo); },
    state: () => { const c = cfg.get() || {}; return { status: Sync.connected() ? S.status : 'off', last: S.last || c.last || null, error: S.error, dirty: S.dirty, repo: c.repo || null, expires: c.expires || null, daysLeft: c.expires ? Math.ceil((new Date(c.expires + 'T23:59:59') - Date.now()) / 864e5) : null }; },
    // every sync is a commit of progresso.json in the private repository: list them and restore one
    async versions() {
      const c = cfg.get(); if (!c) return [];
      const r = await gh(c, 'GET', `/repos/${c.repo}/commits?path=${FILE}&per_page=30`);
      if (!r.ok) throw httpError(r);
      return (await r.json()).map(x => ({ sha: x.sha, date: x.commit.committer.date || x.commit.author.date, device: ((x.commit.message || '').match(/· (d[w-]+) ·/) || [])[1] || null }));
    },
    async snapshotAt(sha) {
      const c = cfg.get(); if (!c) throw new Error('Este aparelho não está conectado ao cofre.');
      const r = await gh(c, 'GET', `/repos/${c.repo}/contents/${FILE}?ref=${encodeURIComponent(sha)}`);
      if (!r.ok) throw httpError(r);
      const j = await r.json();
      let text;
      if (j.content && j.encoding === 'base64') text = b64dec(j.content);
      else { const rb = await gh(c, 'GET', `/repos/${c.repo}/git/blobs/${j.sha}`); if (!rb.ok) throw httpError(rb); text = b64dec((await rb.json()).content); }
      const snap = JSON.parse(text);
      if (!snap || snap.app !== 'AWS ACADEMY' || snap.kind !== 'sync') throw new Error('Essa versão do cofre não é válida.');
      return snap;
    },
    // replace everything with that version; the wipe + newer stamps make every device follow on its next sync
    async restore(snap) {
      await DB.clearAll();
      for (const s of DB.stores) {
        const rows = ((snap.data || {})[s] || []).filter(r => r && !(s === 'kv' && isLocalKv(r.k))).map(r => { const x = Object.assign({}, r); if (s === 'attempts') delete x.id; return x; });
        if (rows.length) await DB.putMany(s, rows);
      }
      S.dirty = true;
      await Sync.now();
      await AWSA.reload();
    },
    setExpiry(d) { const c = cfg.get(); if (!c) return; if (d) c.expires = d; else delete c.expires; cfg.set(c); emit(); },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    _merge: merge, _differs: differs, // exposed for tests

    async connect({ repo, token, api, expires }) {
      repo = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Informe o repositório como usuário/nome, por exemplo: seuusuario/estudos-aws-dados.');
      token = String(token || '').trim();
      if (token.length < 20 || /\s/.test(token)) throw new Error('Cole a chave de acesso completa gerada no GitHub (começa com github_pat_).');
      const c = { repo, token };
      if (expires && /^d{4}-d{2}-d{2}$/.test(expires)) c.expires = expires;
      if (api) c.api = api;
      const r = await gh(c, 'GET', `/repos/${repo}`);
      if (!r.ok) throw httpError(r);
      const info = await r.json();
      if (!info.private) throw new Error('Este repositório é público: seu progresso ficaria visível para qualquer pessoa. Use um repositório privado.');
      cfg.set(c);
      S.status = 'idle'; S.error = null; S.remoteSha = null;
      Sync.start();
      try { await Sync.now({ initial: true }); }
      catch (e) { cfg.clear(); S.status = 'off'; emit(); throw e; } // a failed first sync leaves this device disconnected
    },
    disconnect() { cfg.clear(); clearTimeout(timer); timer = null; S.status = 'off'; S.error = null; S.last = null; S.remoteSha = null; S.dirty = false; emit(); },

    // run now (manual button, leaving the page, first connection); a run already going is followed by one more
    now(opts = {}) {
      if (!Sync.connected()) return Promise.resolve();
      clearTimeout(timer); timer = null; due = 0;
      if (running) { again = true; return running; }
      running = run(opts).finally(() => { running = null; if (again) { again = false; Sync.schedule(1000); } });
      return running;
    },
    // automatic run: after `delay`, but never sooner than MIN_GAP after the previous run, and never postponed
    schedule(delay = DEBOUNCE) {
      if (!Sync.connected()) return;
      const when = Math.max(Date.now() + delay, S.lastRun + MIN_GAP);
      if (timer && due <= when) return;
      clearTimeout(timer);
      due = when;
      timer = setTimeout(() => { timer = null; due = 0; Sync.now().catch(() => {}); }, when - Date.now());
    },
    start() {
      if (started) return;
      started = true;
      DB.onChange = () => { if (!Sync.connected()) return; S.dirty = true; Sync.schedule(); };
      addEventListener('online', () => { if (Sync.connected()) Sync.now().catch(() => {}); });
      addEventListener('offline', () => { if (Sync.connected()) { S.status = 'offline'; emit(); } });
      document.addEventListener('visibilitychange', () => {
        if (!Sync.connected()) return;
        if (document.hidden) { if (S.dirty) Sync.now().catch(() => {}); } // leaving: send now
        else if (Date.now() - S.lastRun > 30000) Sync.now().catch(() => {}); // back: bring the other device's changes
      });
      setInterval(() => { if (Sync.connected() && !document.hidden) Sync.now().catch(() => {}); }, POLL);
      if (Sync.connected()) { S.status = 'idle'; Sync.now().catch(() => {}); }
    },
  });
})(window);
