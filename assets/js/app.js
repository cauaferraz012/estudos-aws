/* AWS ACADEMY — application shell: router, certification switch, theme, shortcuts, offline status. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA;
  const U = AWSA.util, UI = AWSA.ui;
  AWSA.views = AWSA.views || {};

  const NAV = [
    { href: '#/', icon: 'home', label: 'Painel', key: 'painel' },
    { href: '#/simulados', icon: 'exam', label: 'Simulados', key: 'simulados' },
    { href: '#/questoes', icon: 'list', label: 'Banco de questões', key: 'questoes' },
    { href: '#/conceitos', icon: 'book', label: 'Conceitos', key: 'conceitos' },
    { href: '#/flashcards', icon: 'cards', label: 'Flashcards', key: 'flashcards', count: 'due' },
    { sep: true },
    { href: '#/desempenho', icon: 'chart', label: 'Meu desempenho', key: 'desempenho' },
    { href: '#/caderno', icon: 'notebook', label: 'Caderno de erros', key: 'caderno', count: 'wrong' },
    { href: '#/plano', icon: 'calendar', label: 'Plano de estudos', key: 'plano' },
    { href: '#/glossario', icon: 'glossary', label: 'Glossário e siglas', key: 'glossario' },
    { sep: true },
    { href: '#/fontes', icon: 'sources', label: 'Fontes e atualizações', key: 'fontes' },
    { href: '#/ajustes', icon: 'settings', label: 'Ajustes e dados', key: 'ajustes' },
  ];
  const TABS = [
    { href: '#/', icon: 'home', label: 'Painel', key: 'painel' },
    { href: '#/simulados', icon: 'exam', label: 'Simulados', key: 'simulados' },
    { href: '#/questoes', icon: 'list', label: 'Questões', key: 'questoes' },
    { href: '#/flashcards', icon: 'cards', label: 'Flashcards', key: 'flashcards' },
    { href: '#/mais', icon: 'more', label: 'Mais', key: 'mais' },
  ];

  const App = (AWSA.app = {
    cert: null,
    route: null,
    el: null,
    cleanup: [],
    focus(on) { document.querySelector('.app').classList.toggle('focus', !!on); },
    onLeave(fn) { this.cleanup.push(fn); },
    async setCert(cert, silent) {
      if (!AWSA.CERTS[cert]) cert = 'CLF-C02';
      this.cert = cert; AWSA.prefs.set('cert', cert);
      document.documentElement.dataset.cert = AWSA.cert(cert).slug;
      UI.$$('.line-badge').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cert === cert)));
      await AWSA.content.ensure(cert);
      if (!silent) { this.navDir = 'tab'; this.render(); }
    },
    wake: {
      lock: null, want: false,
      async on() { this.want = true; try { if ('wakeLock' in navigator && !this.lock && document.visibilityState === 'visible') { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => { this.lock = null; }); } } catch { /* denied or unsupported: the screen just follows the system */ } },
      off() { this.want = false; if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } },
    },
    // launch → app: wait for the entrance animation to finish (from first paint), then the launch screen grows a
    // little and fades while the app rises in. On an iPhone home-screen app the launch screen starts complete.
    reveal() {
      const root = document.documentElement, boot = document.getElementById('boot');
      if (!boot) { root.classList.remove('booting'); return; }
      const still = root.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const wait = still ? 0 : Math.max(0, (window.__bootT0 || 0) + 1050 - performance.now());
      setTimeout(() => {
        root.classList.add('boot-reveal');
        requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.remove('booting'); boot.classList.add('out'); }));
        setTimeout(() => { boot.remove(); root.classList.remove('boot-reveal'); }, 750);
      }, wait);
    },
    navigate(h) { if (location.hash === h) this.render(); else location.hash = h; },
    // screens visited inside the app (the back arrow never leaves the app, unlike history.back())
    stack: [],
    // direction of the next screen transition: back (popped), tab (between bottom tabs) or forward (deeper)
    navDir: null,
    isRoot: h => ['#/', '#/simulados', '#/questoes', '#/flashcards', '#/mais'].includes((h || '#/').split('?')[0]),
    trackNav() { const h = location.hash || '#/', s = this.stack; const prev = s[s.length - 1]; if (s.length > 1 && s[s.length - 2] === h) { s.pop(); this.navDir = 'back'; } else if (s[s.length - 1] !== h) { s.push(h); this.navDir = prev && prev.split('?')[0] === h.split('?')[0] ? 'pane' : this.isRoot(h) && this.isRoot(prev) ? 'tab' : 'forward'; } if (this.backNav) { this.navDir = 'back'; this.backNav = false; } if (s.length > 50) s.shift(); },
    back() {
      this.backNav = true; // whatever route the arrow lands on, it is a "back" transition
      if (this.stack.length > 1) { this.stack.pop(); location.hash = this.stack[this.stack.length - 1]; return; }
      const [p0] = this.route ? this.route.parts : [];
      const parent = { prova: '#/simulados', resultado: '#/simulados', revisao: '#/simulados', questao: '#/questoes', servico: '#/conceitos' }[p0];
      this.navigate(parent || (this.route && this.route.parts.length > 1 ? '#/' + p0 : '#/mais'));
    },
    parse() {
      const raw = (location.hash || '#/').slice(1);
      const [path, qs] = raw.split('?');
      const parts = path.split('/').filter(Boolean);
      const query = Object.fromEntries(new URLSearchParams(qs || ''));
      return { parts, query, path: '/' + parts.join('/') };
    },
    async render() {
      this.cleanup.splice(0).forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
      this.focus(false);
      const r = (this.route = this.parse());
      const name = r.parts[0] || 'painel';
      // phones: a back arrow on every screen that is not one of the bottom tabs
      const backBtn = UI.$('#back-btn');
      if (backBtn) backBtn.hidden = ['painel', 'simulados', 'questoes', 'flashcards', 'mais'].includes(name) && r.parts.length < 2;
      const view = AWSA.views[name] || AWSA.views.notfound;
      this.markNav(name);
      const el = this.el;
      el.setAttribute('aria-busy', 'true');
      try {
        await AWSA.content.ensure(this.cert);
        const out = await view.render({ el, route: r, cert: this.cert, app: this });
        if (typeof out === 'string') el.innerHTML = out;
        if (view.mount) await view.mount({ el, route: r, cert: this.cert, app: this });
      } catch (err) {
        console.error(err);
        el.innerHTML = `<div class="page narrow"><div class="note bad">${UI.icon('alert')}<div><b>Algo deu errado ao abrir esta tela.</b><p>${U.esc(err.message || String(err))}</p><p style="margin-top:8px"><a href="#/">Voltar ao painel</a></p></div></div></div>`;
      }
      el.removeAttribute('aria-busy');
      // the new screen enters in the direction of travel (the first render is the launch screen's job)
      const dir = this.navDir || 'fade'; this.navDir = null;
      if (this.rendered && el.firstElementChild) { const s = el.firstElementChild; s.classList.add('enter-' + dir); s.addEventListener('animationend', () => s.classList.remove('enter-' + dir), { once: true }); }
      this.rendered = true;
      if (!r.query.keepScroll) window.scrollTo(0, 0);
      const h1 = el.querySelector('h1');
      document.title = (h1 ? h1.textContent.trim() + ' · ' : '') + 'AWS ACADEMY';
      this.updateCounts();
    },
    markNav(name) {
      const alias = { prova: 'simulados', resultado: 'simulados', revisao: 'simulados', pratica: 'questoes', questao: 'questoes', servico: 'conceitos', busca: '' };
      const key = alias[name] != null ? alias[name] : name;
      UI.$$('.rail a, .tabbar a').forEach(a => a.removeAttribute('aria-current'));
      UI.$$(`.rail a[data-key="${key}"], .tabbar a[data-key="${key}"]`).forEach(a => a.setAttribute('aria-current', 'page'));
      if (['glossario', 'plano', 'fontes', 'ajustes', 'desempenho', 'caderno', 'conceitos', 'mais'].includes(key)) UI.$$('.tabbar a[data-key="mais"]').forEach(a => a.setAttribute('aria-current', 'page'));
    },
    updateCounts() {
      const due = AWSA.flash.dueCount(this.cert);
      const wrong = Array.from(AWSA.history.map(this.cert).values()).filter(h => h.lastCorrect === false).length;
      UI.$$('.rail .count').forEach(c => { const v = c.dataset.count === 'due' ? due : wrong; c.textContent = v; c.hidden = !v; });
    },
    applyTheme() {
      const t = AWSA.prefs.get('theme');
      if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
      document.documentElement.classList.toggle('reduce-motion', !!AWSA.prefs.get('reduceMotion'));
      const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      const btn = UI.$('#theme-btn'); if (btn) { btn.innerHTML = UI.icon(dark ? 'sun' : 'moon'); btn.setAttribute('aria-label', dark ? 'Usar tema claro' : 'Usar tema escuro'); }
      const meta = UI.$('meta[name="theme-color"]'); if (meta) meta.content = dark ? '#050607' : '#16181b';
    },
    toggleTheme() {
      const t = AWSA.prefs.get('theme');
      const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      AWSA.prefs.set('theme', dark ? 'light' : 'dark');
      // a soft crossfade between the themes where the browser supports view transitions
      const calm = document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.startViewTransition && !calm) document.startViewTransition(() => this.applyTheme()); else this.applyTheme();
    },
    shell() {
      const root = document.getElementById('app');
      root.innerHTML = `
      <a class="sr-only" href="#main">Ir para o conteúdo</a>
      <header class="band">
        <button class="band-btn back-btn" id="back-btn" type="button" aria-label="Voltar" hidden>${UI.icon('left')}</button>
        <a class="brand" href="#/" aria-label="AWS ACADEMY — painel">
          <svg class="brand-mark" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#2a2e33"/><g fill="none" stroke-width="56" stroke-linecap="round"><path d="M104 120 L256 256" stroke="#5b9be0"/><path d="M408 120 L256 256" stroke="#ef6a62"/><path d="M104 392 L256 256" stroke="#2fb287"/><path d="M408 392 L256 256" stroke="#f2c200"/></g><circle cx="256" cy="256" r="74" fill="#fff" stroke="#2a2e33" stroke-width="20"/><circle cx="256" cy="256" r="26" fill="#2a2e33"/></svg>
          <span class="wm">AWS ACADEMY</span>
        </a>
        <nav class="lines" aria-label="Certificação">
          ${AWSA.CERT_IDS.map(id => { const c = AWSA.cert(id); return `<button class="line-badge" type="button" data-cert="${id}" aria-pressed="false" title="${U.esc(c.name)} (${id})">${UI.certCode(id)}<span class="long">${U.esc(c.shortName)}</span><span class="short sr-only">${id}</span></button>`; }).join('')}
        </nav>
        <form class="band-search" role="search" action="#" id="search-form">
          ${UI.icon('search', 'sm')}
          <label class="sr-only" for="q">Buscar</label>
          <input id="q" type="search" placeholder="Buscar questões, serviços, conceitos…" autocomplete="off">
          <kbd aria-hidden="true">/</kbd>
        </form>
        <span class="net" id="net" title="Status de conexão" role="link" tabindex="0"><span class="dot"></span><span class="txt">Online</span></span>
        <button class="band-btn" id="search-btn" type="button" aria-label="Buscar" style="display:none">${UI.icon('search')}</button>
        <button class="band-btn" id="theme-btn" type="button" aria-label="Alternar tema"></button>
        <button class="band-btn" id="keys-btn" type="button" aria-label="Atalhos de teclado">${UI.icon('keyboard')}</button>
      </header>
      <nav class="rail" aria-label="Seções">
        ${NAV.map(n => n.sep ? '<div class="sep" role="separator"></div>' : `<a href="${n.href}" data-key="${n.key}">${UI.icon(n.icon)}<span>${n.label}</span>${n.count ? `<span class="count" data-count="${n.count}" hidden></span>` : ''}</a>`).join('')}
        <div class="rail-foot">Conteúdo original baseado nos guias oficiais CLF-C02 v1.3 e AIF-C01 v1.2. Sem afiliação com a AWS.</div>
      </nav>
      <main class="main" id="main" tabindex="-1"></main>
      <nav class="tabbar" aria-label="Navegação principal">
        ${TABS.map(t => `<a href="${t.href}" data-key="${t.key}">${UI.icon(t.icon)}<span>${t.label}</span></a>`).join('')}
      </nav>`;
      root.className = 'app';
      this.el = UI.$('#main');
      UI.$$('.line-badge').forEach(b => b.addEventListener('click', () => this.switchCert(b.dataset.cert)));
      UI.$('#search-form').addEventListener('submit', e => { e.preventDefault(); const q = UI.$('#q').value.trim(); if (q) this.navigate('#/busca?q=' + encodeURIComponent(q)); });
      UI.$('#theme-btn').addEventListener('click', () => this.toggleTheme());
      UI.$('#keys-btn').addEventListener('click', () => this.showKeys());
      // the status in the band opens the sync settings (on phones only its dot is visible)
      const toSync = () => { this.navigate('#/ajustes'); setTimeout(() => { const p = document.getElementById('sync-panel'); if (p) p.scrollIntoView({ block: 'start' }); }, 300); };
      UI.$('#net').addEventListener('click', toSync);
      UI.$('#net').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toSync(); } });
      UI.$('#back-btn').addEventListener('click', () => this.back());
      // in-page tabs repaint their content (sometimes async): while this flag is on, the new .tabpane fades in.
      // Toggle buttons and filter chips give a small pop when their state changes.
      document.addEventListener('click', e => {
        const root = document.documentElement;
        if (e.target.closest('.tabs [role="tab"]')) { root.classList.add('pane-switch'); clearTimeout(this._paneT); this._paneT = setTimeout(() => root.classList.remove('pane-switch'), 600); }
        const t = e.target.closest('button[aria-pressed], .chip'); if (!t) return;
        const key = ['act', 'flag', 'nav'].map(k => t.dataset[k] ? `[data-${k}="${t.dataset[k]}"]` : '').join('');
        requestAnimationFrame(() => requestAnimationFrame(() => { const n = document.contains(t) ? t : key && document.querySelector(key); if (n) { n.classList.remove('picked'); void n.offsetWidth; n.classList.add('picked'); n.addEventListener('animationend', () => n.classList.remove('picked'), { once: true }); } }));
      });
      UI.bindTips(document.body);
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.applyTheme());
      const net = () => {
        const el = UI.$('#net'); const on = navigator.onLine;
        let txt = on ? 'Online' : 'Offline', warn = !on;
        let title = on ? 'Online — tudo funciona; links externos abrem normalmente' : 'Offline — estudo, simulados e dados funcionam; links externos (documentação AWS) não abrem';
        const st = AWSA.sync ? AWSA.sync.state() : { status: 'off' };
        if (st.status === 'syncing') { txt = 'Sincronizando…'; title = 'Enviando e trazendo o progresso do cofre'; }
        else if (st.status === 'idle' && on && st.dirty) { txt = 'Salvando no cofre…'; title = 'Há mudanças deste aparelho que vão para o cofre em instantes'; }
        else if (st.status === 'idle' && on) { txt = 'Sincronizado'; title = 'Progresso sincronizado com o cofre' + (st.last ? ' em ' + U.fmtDateTime(st.last) : ''); }
        else if (st.status === 'offline' || (st.status !== 'off' && !on)) { txt = 'Offline'; warn = true; title = 'Offline — tudo funciona; as mudanças vão para o cofre quando a internet voltar'; }
        else if (st.status === 'error') { txt = 'Erro na sincronização'; warn = true; title = (st.error || 'Falha ao sincronizar') + ' (veja em Ajustes)'; }
        el.classList.toggle('off', warn); el.querySelector('.txt').textContent = txt; el.title = title;
      };
      addEventListener('online', net); addEventListener('offline', net); net();
      if (AWSA.sync) AWSA.sync.on(net);
    },
    async switchCert(cert) {
      if (cert === this.cert) return;
      const r = this.parse();
      const certBound = ['prova', 'resultado', 'revisao', 'pratica', 'questao', 'servico'].includes(r.parts[0]) || (r.parts[0] === 'conceitos' && r.parts[1]);
      await this.setCert(cert, true);
      this.navDir = 'tab';
      if (certBound) this.navigate('#/'); else this.render();
    },
    showKeys() {
      UI.dialog({
        title: 'Atalhos de teclado',
        body: `<div class="kbd-list">
          <kbd>/</kbd><span>Buscar</span><kbd>?</kbd><span>Mostrar atalhos</span>
          <kbd>g</kbd><span>seguido de <kbd>p</kbd> painel · <kbd>s</kbd> simulados · <kbd>q</kbd> questões · <kbd>c</kbd> conceitos · <kbd>f</kbd> flashcards · <kbd>d</kbd> desempenho</span>
          <kbd>t</kbd><span>Alternar tema claro/escuro</span>
          <kbd>1</kbd><span>… <kbd>6</kbd> ou <kbd>A</kbd>… <kbd>F</kbd>: marcar alternativa (na questão)</span>
          <kbd>←</kbd><span><kbd>→</kbd> questão anterior / próxima</span>
          <kbd>M</kbd><span>Marcar questão para revisão</span>
          <kbd>Enter</kbd><span>Confirmar resposta (correção imediata) ou avançar</span>
          <kbd>Espaço</kbd><span>Virar flashcard · <kbd>1</kbd>–<kbd>4</kbd> avaliar (errei, difícil, bom, fácil)</span>
        </div>`,
        buttons: [{ label: 'Fechar', value: true, kind: 'primary' }],
      });
    },
    keys() {
      let g = false, gt;
      document.addEventListener('keydown', e => {
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
        if (document.querySelector('dialog[open]')) return;
        if (g) {
          g = false; clearTimeout(gt);
          const map = { p: '#/', s: '#/simulados', q: '#/questoes', c: '#/conceitos', f: '#/flashcards', d: '#/desempenho', e: '#/caderno', l: '#/glossario' };
          if (map[e.key]) { e.preventDefault(); this.navigate(map[e.key]); }
          return;
        }
        if (e.key === '/') { e.preventDefault(); const q = UI.$('#q'); if (q && q.offsetParent) q.focus(); else this.navigate('#/busca'); return; }
        if (e.key === '?') { e.preventDefault(); this.showKeys(); return; }
        if (AWSA.keyHandler && AWSA.keyHandler(e)) return;
        if (e.key === 'g') { g = true; gt = setTimeout(() => (g = false), 900); return; }
        if (e.key === 't') { this.toggleTheme(); }
      });
    },
    async start() {
      // iOS only shows :active (the press feedback) when the page listens to touches
      document.addEventListener('touchstart', () => {}, { passive: true });
      addEventListener('beforeinstallprompt', e => { e.preventDefault(); AWSA.installPrompt = e; });
      addEventListener('appinstalled', () => { AWSA.installPrompt = null; UI.toast('App instalado. Abra pelo ícone para usar em tela cheia.', { kind: 'ok' }); });
      // app-like: no pinch zoom (iOS Safari ignores user-scalable=no; its gesture events can be cancelled)
      ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
      // desktop: no ctrl+wheel / trackpad pinch / ctrl +/- zoom (ctrl+0 still resets, so nobody gets stuck zoomed)
      addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
      addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_'].includes(e.key)) e.preventDefault(); });
      this.shell();
      this.applyTheme();
      this.keys();
      // let the entrance animation play on a free main thread: the heavy loading (2,000+ questions) starts after it
      if (document.getElementById('boot') && !document.documentElement.classList.contains('reduce-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise(r => setTimeout(r, Math.max(0, (window.__bootT0 || 0) + 1000 - performance.now())));
      try { await AWSA.boot(); }
      catch (e) { console.error(e); UI.toast('O armazenamento local não abriu; os dados desta sessão não serão salvos.', { kind: 'bad', ms: 8000 }); }
      if (AWSA.db.mode !== 'idb') UI.toast('IndexedDB indisponível neste navegador/modo: o progresso fica só na memória. Use exportação de backup.', { kind: 'bad', ms: 9000 });
      AWSA.db.persist();
      await this.setCert(AWSA.prefs.get('cert'), true);
      this.trackNav();
      addEventListener('hashchange', () => { this.trackNav(); this.render(); });
      await this.render();
      this.reveal();
      AWSA.studyTimer.start(this.cert);
      addEventListener('pagehide', () => AWSA.studyTimer.stop());
      document.addEventListener('visibilitychange', () => { if (document.hidden) AWSA.studyTimer.tick(); else if (this.wake.want) this.wake.on(); });
      this.registerSW();
      if (AWSA.sync) AWSA.sync.start();
      try {
        const st = AWSA.sync && AWSA.sync.state();
        if (st && st.status !== 'off' && st.daysLeft != null && st.daysLeft <= 30 && localStorage.getItem('awsa:key-warned') !== U.todayKey()) {
          localStorage.setItem('awsa:key-warned', U.todayKey());
          setTimeout(() => UI.toast(st.daysLeft > 0 ? `A chave do cofre vence em ${U.plural(st.daysLeft, 'dia', 'dias')}. Gere outra para a sincronização não parar.` : 'A chave do cofre venceu: a sincronização parou. Gere outra chave.', { kind: 'bad', ms: 12000, action: { label: 'Ver em Ajustes', fn: () => this.navigate('#/ajustes') } }), 3000);
        }
      } catch { /* private mode */ }
      // iPhone/iPad in Safari (not installed): say once how to install as an app
      try {
        if (AWSA.platform.ios && !AWSA.platform.standalone && !localStorage.getItem('awsa:hint-install')) {
          localStorage.setItem('awsa:hint-install', '1');
          setTimeout(() => UI.toast('Use como aplicativo: no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”.', { ms: 12000, action: { label: 'Como fazer', fn: () => this.navigate('#/ajustes') } }), 2500);
        }
      } catch { /* private mode */ }
    },
    registerSW() {
      if (!('serviceWorker' in navigator) || location.protocol === 'file:') { AWSA.swState = location.protocol === 'file:' ? 'file' : 'unsupported'; return; }
      navigator.serviceWorker.register('sw.js').then(reg => {
        AWSA.swState = 'active';
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) UI.toast('Nova versão do conteúdo disponível.', { action: { label: 'Atualizar', run: () => location.reload() }, ms: 12000 }); });
        });
      }).catch(() => { AWSA.swState = 'error'; });
    },
  });

  AWSA.views.notfound = { render: () => `<div class="page narrow"><div class="empty"><h3>Página não encontrada</h3><p>O endereço não corresponde a nenhuma seção.</p><a class="btn primary" href="#/">Ir para o painel</a></div></div>` };
  AWSA.views.mais = {
    render: () => `<div class="page narrow"><div class="page-head"><h1>Mais seções</h1></div><div class="panel"><div class="qlist">${NAV.filter(n => !n.sep && !['painel', 'simulados', 'questoes', 'flashcards'].includes(n.key)).map(n => `<a class="qitem" href="${n.href}"><div class="row" style="gap:12px">${UI.icon(n.icon)}<b>${n.label}</b></div>${UI.icon('right')}</a>`).join('')}<a class="qitem" href="#/busca"><div class="row" style="gap:12px">${UI.icon('search')}<b>Buscar</b></div>${UI.icon('right')}</a></div></div></div>`,
  };

  document.addEventListener('DOMContentLoaded', () => App.start());
})(window);
