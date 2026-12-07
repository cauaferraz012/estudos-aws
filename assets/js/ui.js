/* AWS ACADEMY — UI kit: icons, DOM helpers, toasts, dialogs, charts (SVG), metro map. */
(function (global) {
  'use strict';
  const AWSA = global.AWSA;
  const U = AWSA.util;
  const UI = (AWSA.ui = {});

  /* ----------------------------------------------------------- icon sprite */
  // Authored 24×24 stroke icons, one consistent weight.
  const ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    exam: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v3h6V3"/><path d="M9 11h6M9 15h4"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
    cards: '<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v11"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16l4-5 3 3 5-7"/>',
    notebook: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12 8h4M12 12h4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    glossary: '<path d="M4 4h10l6 6v10H4z"/><path d="M14 4v6h6M8 14h8M8 17h5"/>',
    sources: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    note: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M13.5 6.5l3 3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    flip: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    offline: '<path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>',
    link: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    map: '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h6a4 4 0 0 1 0 8H11a4 4 0 0 0 0 8h6"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M10 17h4"/>',
    fire: '<path d="M12 21c4 0 7-2.7 7-6.5 0-4-3-6-4-9.5-1.5 2-2 3.5-2 5-1.5-1-2.5-3-2.5-5C7 7 5 10.5 5 14.5 5 18.3 8 21 12 21z"/>',
  };
  UI.icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;

  /* ---------------------------------------------------------------- DOM */
  UI.$ = (sel, root = document) => root.querySelector(sel);
  UI.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  UI.on = (root, ev, sel, fn) => root.addEventListener(ev, e => { const t = e.target.closest(sel); if (t && root.contains(t)) fn(e, t); });
  UI.html = (el, markup) => { el.innerHTML = markup; return el; };
  UI.domainTag = (cert, n, opts = {}) => {
    const d = AWSA.domainOf(cert, n); if (!d) return '';
    return `<span class="tag"><span class="dnum ${d.color.includes('amarela') ? 'amarela' : ''}" style="background:${d.color}">${n}</span>${opts.short ? '' : U.esc(d.name)}</span>`;
  };
  UI.diffTag = d => `<span class="tag pill">${U.esc(AWSA.DIFF[d] || '')}</span>`;
  UI.certCode = cert => { const c = AWSA.cert(cert); return `<span class="code" style="background:${c.badge}">${c.short}</span>`; };

  /* -------------------------------------------------------------- toasts */
  UI.toast = (msg, opts = {}) => {
    let host = UI.$('.toasts');
    if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'toast ' + (opts.kind || '');
    t.innerHTML = `${UI.icon(opts.kind === 'bad' ? 'alert' : opts.kind === 'ok' ? 'check' : 'info')}<span>${U.esc(msg)}</span>${opts.action ? `<button type="button">${U.esc(opts.action.label)}</button>` : ''}`;
    if (opts.action) t.querySelector('button').onclick = () => { opts.action.run(); t.remove(); };
    host.appendChild(t);
    setTimeout(() => t.remove(), opts.ms || 3800);
  };

  /* ------------------------------------------------------------- dialogs */
  // Promise-based <dialog>. Returns the value of the clicked button (or null on cancel/Esc).
  UI.dialog = ({ title, body = '', buttons = [{ label: 'OK', value: true, kind: 'primary' }], wide = false, onOpen } = {}) => new Promise(resolve => {
    const d = document.createElement('dialog');
    if (wide) d.classList.add('wide');
    d.innerHTML = `<form method="dialog"><div class="dlg-head"><h2 style="font-size:var(--fs-4)">${U.esc(title)}</h2></div><div class="dlg-body">${body}</div><div class="dlg-foot">${buttons.map((b, i) => `<button class="btn ${b.kind || ''}" value="${i}" ${b.autofocus ? 'autofocus' : ''}>${U.esc(b.label)}</button>`).join('')}</div></form>`;
    document.body.appendChild(d);
    let value = null;
    d.addEventListener('close', () => { const i = d.returnValue; value = i !== '' && buttons[i] ? (typeof buttons[i].value === 'function' ? buttons[i].value(d) : buttons[i].value) : null; d.remove(); resolve(value); });
    d.addEventListener('cancel', () => { d.returnValue = ''; });
    d.showModal();
    if (onOpen) onOpen(d);
  });
  UI.confirm = (title, body, okLabel = 'Confirmar', danger = false) => UI.dialog({ title, body: `<p>${body}</p>`, buttons: [{ label: 'Cancelar', value: false }, { label: okLabel, value: true, kind: danger ? 'danger solid' : 'primary', autofocus: true }] });

  /* --------------------------------------------------------------- charts */
  const tip = { el: null };
  function showTip(e, text) {
    if (!tip.el) { tip.el = document.createElement('div'); tip.el.className = 'chart-tip'; document.body.appendChild(tip.el); }
    tip.el.textContent = text; tip.el.hidden = false;
    const x = Math.min(window.innerWidth - 270, e.clientX + 12), y = e.clientY - 36;
    tip.el.style.left = x + 'px'; tip.el.style.top = y + 'px';
  }
  function hideTip() { if (tip.el) tip.el.hidden = true; }
  UI.bindTips = root => {
    root.addEventListener('pointermove', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(e, t.getAttribute('data-tip')); else hideTip(); });
    root.addEventListener('pointerleave', hideTip);
    root.addEventListener('focusin', e => { const t = e.target.closest('[data-tip]'); if (t) { const r = t.getBoundingClientRect(); showTip({ clientX: r.right, clientY: r.top }, t.getAttribute('data-tip')); } });
    root.addEventListener('focusout', hideTip);
  };
  // Line chart: series = [{ name, color, points: [{x: label, y: 0..100, tip}] }]
  UI.lineChart = ({ series, height = 220, goal = null, yMax = 100, unit = '%', labels = [] }) => {
    const W = 640, H = height, L = 36, R = 12, T = 12, B = 28;
    const n = Math.max(2, labels.length || Math.max(...series.map(s => s.points.length)));
    const xs = i => L + (i * (W - L - R)) / (n - 1);
    const ys = v => T + (1 - v / yMax) * (H - T - B);
    let g = '';
    [0, 25, 50, 75, 100].filter(v => v <= yMax).forEach(v => { g += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${ys(v)}" y2="${ys(v)}"/><text x="${L - 8}" y="${ys(v) + 4}" text-anchor="end">${v}${unit === '%' ? '' : ''}</text>`; });
    if (goal != null) g += `<line class="goal-l" x1="${L}" x2="${W - R}" y1="${ys(goal)}" y2="${ys(goal)}"/><text x="${W - R}" y="${ys(goal) - 6}" text-anchor="end" style="fill:var(--text);font-weight:700">meta ${goal}%</text>`;
    const step = Math.ceil(labels.length / 8) || 1;
    labels.forEach((lb, i) => { if (i % step === 0 || i === labels.length - 1) g += `<text x="${xs(i)}" y="${H - 8}" text-anchor="middle">${U.esc(lb)}</text>`; });
    series.forEach(s => {
      const pts = s.points.map((p, i) => (p == null || p.y == null ? null : [xs(i), ys(p.y), p]));
      let d = '', pen = false;
      pts.forEach(p => { if (!p) { pen = false; return; } d += (pen ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); pen = true; });
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
      pts.forEach(p => { if (p) g += `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="var(--surface)" stroke="${s.color}" stroke-width="3" tabindex="0" data-tip="${U.esc(p[2].tip || s.name + ': ' + p[2].y + unit)}"/>`; });
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(series.map(s => s.name).join(', '))}">${g}</svg>` +
      (series.length > 1 ? `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${U.esc(s.name)}</span>`).join('')}</div>` : '');
  };
  // Horizontal bars with an optional goal marker: rows = [{label, value 0..100, color, tip, sub}]
  UI.bars = (rows, goal = null) => `<div class="bars">${rows.map(r => `<div class="bar-row"><div>${r.label}${r.sub ? `<div class="muted" style="font-size:var(--fs-1)">${r.sub}</div>` : ''}</div><div class="b" data-tip="${U.esc(r.tip || '')}" style="--seg:${r.color || 'var(--text)'}${goal != null ? ';--goal:' + goal + '%' : ''}"><i style="width:${U.clamp(r.value || 0, 0, 100)}%"></i>${goal != null ? '<span class="goal"></span>' : ''}</div><div class="v">${r.value == null ? '—' : r.value + '%'}</div></div>`).join('')}</div>`;
  // Grouped vertical bars: groups = [{label, values:[{v,color,tip}]}]
  UI.groupBars = ({ groups, height = 220, yMax = 100 }) => {
    const W = 640, H = height, L = 36, R = 8, T = 12, B = 36;
    const gw = (W - L - R) / Math.max(1, groups.length);
    const ys = v => T + (1 - v / yMax) * (H - T - B);
    let g = '';
    [0, 50, 100].forEach(v => { g += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${ys(v)}" y2="${ys(v)}"/><text x="${L - 8}" y="${ys(v) + 4}" text-anchor="end">${v}</text>`; });
    groups.forEach((grp, i) => {
      const k = grp.values.length, bw = Math.min(28, (gw - 16) / k);
      const x0 = L + i * gw + (gw - bw * k - 4 * (k - 1)) / 2;
      grp.values.forEach((val, j) => {
        const x = x0 + j * (bw + 4);
        if (val.v == null) { g += `<rect x="${x}" y="${ys(2)}" width="${bw}" height="${ys(0) - ys(2)}" fill="var(--rule)"/>`; return; }
        g += `<rect x="${x}" y="${ys(val.v)}" width="${bw}" height="${ys(0) - ys(val.v)}" fill="${val.color}" rx="2" tabindex="0" data-tip="${U.esc(val.tip || val.v + '%')}"/>`;
      });
      g += `<text x="${L + i * gw + gw / 2}" y="${H - 14}" text-anchor="middle">${U.esc(grp.label)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  };
  // Study calendar heatmap for the last `weeks` weeks.
  UI.heatmap = (days, weeks = 18) => {
    const map = new Map(days.map(d => [d.day, d]));
    const today = U.todayKey();
    const start = U.addDays(today, -(weeks * 7 - 1) - new Date().getDay());
    let cells = '';
    for (let i = 0; i < weeks * 7 + new Date().getDay() + 1; i++) {
      const k = U.addDays(start, i); if (k > today) break;
      const d = map.get(k); const q = d ? d.questions + d.cards : 0; const min = d ? Math.round(d.seconds / 60) : 0;
      const l = !d ? 0 : q >= 60 || min >= 60 ? 4 : q >= 30 || min >= 30 ? 3 : q >= 10 || min >= 10 ? 2 : q > 0 || min > 0 ? 1 : 0;
      const [y, m, dd] = k.split('-');
      cells += `<i data-l="${l}" class="${k === today ? 'today' : ''}" data-tip="${dd}/${m}/${y}: ${q} itens · ${min} min" tabindex="-1"></i>`;
    }
    return `<div class="heat" role="img" aria-label="Calendário de estudos das últimas ${weeks} semanas">${cells}</div>`;
  };

  /* ----------------------------------------------------------- metro map */
  // lines = [{ n, name, pt, color, pct|null, n_attempts, stations:[{task, label, state:'empty'|'half'|'full', tip}] }]
  UI.metro = (cert, lines, opts = {}) => `<div class="metro">${lines.map(l => {
    const d = AWSA.domainOf(cert, l.n);
    const amarela = d.color.includes('amarela');
    const k = l.stations.length;
    return `<div class="metro-line">
      <div class="who"><span class="dnum ${amarela ? 'amarela' : ''}" style="background:${d.color}">${l.n}</span><div><b>${U.esc(d.name)}</b><small>${d.weight}% da prova · ${U.plural(l.attempts, opts.exam ? 'questão' : 'resposta', opts.exam ? 'questões' : 'respostas')}</small></div></div>
      <div class="track" style="background:${d.color}">${l.stations.map((s, i) => `<a class="station is-${s.state}" href="${s.href}" style="left:${k > 1 ? (i * 100) / (k - 1) : 50}%" aria-label="${U.esc(s.task + ' ' + s.label + ': ' + s.tip)}" data-tip="${U.esc(s.task + ' · ' + s.label + ' — ' + s.tip)}"><span class="lbl">${s.task}</span></a>`).join('')}</div>
      <div class="pc">${l.pct == null ? '—' : l.pct + '%'}<small>acertos</small></div>
    </div>`;
  }).join('')}</div>
  ${opts.exam ? '<div class="metro-legend"><span><i></i>fora deste simulado</span><span><i class="half"></i>abaixo de 80%</span><span><i class="full"></i>80% ou mais</span></div>' : '<div class="metro-legend"><span><i></i>não praticado</span><span><i class="half"></i>em progresso</span><span><i class="full"></i>dominado (≥ 80% com 8+ respostas)</span></div>'}`;
  // exam result ({byDomain|byTask: {total, correct}}) in the {n, c} shape metroData reads
  UI.resultBreakdown = r => { const conv = m => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, { n: v.total, c: v.correct }])); return { byDomain: conv(r.byDomain), byTask: conv(r.byTask) }; };
  UI.metroData = (cert, src, exam = false) => {
    const cfg = AWSA.cert(cert);
    const b = src || AWSA.stats.breakdown(cert);
    return cfg.domains.map(d => {
      const x = b.byDomain[d.n];
      return {
        n: d.n, attempts: x ? x.n : 0, pct: x && x.n ? U.pct(x.c, x.n) : null,
        stations: Object.entries(d.tasks).map(([task, label]) => {
          const t = b.byTask[task];
          const acc = t && t.n ? t.c / t.n : 0;
          const state = exam ? (!t || !t.n ? 'empty' : acc >= 0.8 ? 'full' : 'half') : (!t || t.n < 3 ? 'empty' : t.n >= 8 && acc >= 0.8 ? 'full' : 'half');
          return { task, label, state, href: `#/questoes?t=${task}`, tip: t ? `${t.c}/${t.n} acertos (${U.pct(t.c, t.n)}%)` : exam ? 'sem questões neste simulado' : 'ainda sem respostas' };
        }),
      };
    });
  };
})(window);
