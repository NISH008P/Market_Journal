/* Dashboard, Trade Log, Calendar. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, esc, money, pct, fnum, rfmt, fmtDate, today, cls, icon, toast, confirmDialog, emptyState, MONTHS_LONG, MONTHS } = NM.ui;
  const C = NM.calc;

  const acctStats = (trades) => { const a = NM.store.acct(); return C.stats(trades || NM.store.trades(), { startBal: a.startBalance, beCap: a.beCap }); };
  const stat = (k, v, s, c) => h('div', { class: 'stat' }, h('div', { class: 'k' }, k), h('div', { class: 'v ' + (c || '') }, v), s ? h('div', { class: 's' }, s) : null);
  const gradeCls = (g) => 'grade g-' + String(g || '').replace('+', 'plus').replace('-', 'minus');
  const ratingEl = (g) => (g ? (NM.S.settings.ratingStyle === 'stars' ? h('span', { class: 'warn', title: g }, '★'.repeat(C.RATINGS.indexOf(g) + 1)) : h('span', { class: gradeCls(g) }, g)) : h('span', { class: 'muted' }, '—'));
  const dirBadge = (d) => h('span', { class: 'badge ' + (d === 'SELL' ? 'sell' : 'buy') }, d === 'SELL' ? 'SELL' : 'BUY');
  NM.ui.ratingEl = ratingEl;

  /* ---------- shared filtering ---------- */
  NM.applyFilters = function (trades, f, beCap) {
    const q = (f.q || '').toLowerCase().trim();
    return trades.filter((t) => {
      if (f.asset && t.asset !== f.asset) return false;
      if (f.direction && t.direction !== f.direction) return false;
      if (f.session && t.session !== f.session) return false;
      if (f.rating && (f.rating === '__none' ? t.rating : t.rating !== f.rating)) return false;
      if (f.setup && t.setup !== f.setup) return false;
      if (f.category && t.category !== f.category) return false;
      if (f.mistake && !(t.mistakes || []).includes(f.mistake)) return false;
      if (f.from && t.date < f.from) return false;
      if (f.to && t.date > f.to) return false;
      if (f.result && C.classify(t, beCap) !== f.result) return false;
      if (q) { const hay = [t.asset, t.setup, t.notes, t.lessons, t.session, (t.tags || []).join(' '), (t.mistakes || []).join(' ')].join(' ').toLowerCase(); if (!hay.includes(q)) return false; }
      return true;
    });
  };
  const uniq = (trades, k) => Array.from(new Set(trades.map((t) => t[k]).filter(Boolean))).sort();
  NM.uniq = uniq;
  function filterSelect(label, value, options, onchange) {
    return h('select', { 'aria-label': label, onchange: (e) => onchange(e.target.value) }, h('option', { value: '' }, label), options.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return h('option', { value: v, selected: v === value }, l); }));
  }
  NM.filterSelect = filterSelect;

  /* ---------- trade detail ---------- */
  NM.showTrade = function (t) {
    const row = (k, v) => (v === '' || v == null ? null : h('div', { class: 'field' }, h('label', {}, k), h('div', {}, v)));
    const net = C.netOf(t), ar = C.actualR(t);
    const body = h('div', {},
      h('div', { class: 'row', style: { margin: '14px 0' } }, dirBadge(t.direction), h('b', { style: { fontSize: '20px' } }, t.asset), h('span', { class: 'muted' }, fmtDate(t.date)), h('span', { class: 'spacer' }), h('b', { class: 'v ' + cls(net), style: { fontSize: '24px' } }, money(net, { sign: true })), t.demo ? h('span', { class: 'badge demo' }, 'DEMO') : null),
      h('div', { class: 'grid g4' }, row('Session', t.session), row('Category', t.category), row('Rating', t.rating ? ratingEl(t.rating) : ''), row('Planned RR', t.plannedRR != null ? fnum(t.plannedRR) : ''),
        row('Actual R', ar != null ? rfmt(ar) : ''), row('Gross P&L', money(t.pnl)), row('Fees', t.fees ? money(t.fees) : ''), row('Risk', t.risk ? money(t.risk) : ''),
        row('Entry', t.entryPrice), row('Exit', t.exitPrice), row('Stop loss', t.sl), row('Take profit', t.tp), row('Size', t.size), row('Entry time', t.entryTime), row('Exit', (t.exitDate ? fmtDate(t.exitDate) + ' ' : '') + (t.exitTime || '')), row('Setup', t.setup)),
      (t.tags && t.tags.length) ? h('div', { style: { marginTop: '14px' } }, h('div', { class: 'lbl' }, 'Type'), h('div', { class: 'chips', style: { marginTop: '6px' } }, t.tags.map((x) => h('span', { class: 'chip on pur' }, x)))) : null,
      (t.mistakes && t.mistakes.length) ? h('div', { style: { marginTop: '14px' } }, h('div', { class: 'lbl' }, 'Mistakes'), h('div', { class: 'chips', style: { marginTop: '6px' } }, t.mistakes.map((x) => h('span', { class: 'chip on bad' }, x)))) : null,
      h('div', { class: 'grid g4', style: { marginTop: '14px' } }, row('Emotion before', t.emoBefore), row('Emotion during', t.emoDuring), row('Emotion after', t.emoAfter), row('Followed plan', t.followedPlan === 'yes' ? 'Yes' : t.followedPlan === 'no' ? 'No' : ''),
        row('Confidence', t.confidence != null && (t.emoBefore || t.emoAfter || t.lessons) ? t.confidence + '/10' : ''), row('Stress', t.stress != null && (t.emoBefore || t.emoAfter || t.lessons) ? t.stress + '/10' : ''), row('Focus', t.focus != null && (t.emoBefore || t.emoAfter || t.lessons) ? t.focus + '/10' : '')),
      t.notes ? h('div', { style: { marginTop: '14px' } }, h('div', { class: 'lbl' }, 'Notes'), h('p', { style: { whiteSpace: 'pre-wrap' } }, t.notes)) : null,
      t.lessons ? h('div', { style: { marginTop: '6px' } }, h('div', { class: 'lbl' }, 'Lessons'), h('p', { style: { whiteSpace: 'pre-wrap' } }, t.lessons)) : null,
      (t.shots && t.shots.length) ? h('div', { class: 'shots', style: { marginTop: '14px' } }, t.shots.map((s) => h('div', { class: 'shot', title: s.kind }, h('img', { src: s.data, alt: s.kind, onclick: () => NM.ui.modal({ title: s.kind + ' screenshot', size: 'lg', content: h('img', { src: s.data, style: { width: '100%', borderRadius: '8px' } }) }) })))) : null);
    const m = NM.ui.modal({ title: 'Trade details', size: 'lg', content: body });
    body.appendChild(h('div', { class: 'form-actions' }, h('button', { class: 'btn', onclick: () => { m.close(); NM.tradeForm.open({ trade: t }); } }, icon('edit', 14), 'Edit'), h('button', { class: 'btn', onclick: () => { m.close(); NM.tradeForm.open({ trade: t, duplicate: true }); } }, icon('copy', 14), 'Duplicate'), h('button', { class: 'btn danger', onclick: () => { m.close(); NM.deleteTradeFlow(t); } }, icon('trash', 14), 'Delete')));
  };
  NM.deleteTradeFlow = async function (t) {
    if (await confirmDialog({ title: 'Delete trade?', message: 'Delete ' + t.asset + ' on ' + fmtDate(t.date) + ' (' + money(C.netOf(t), { sign: true }) + ')? This cannot be undone. Export a backup first if unsure.', confirmText: 'Delete', danger: true })) { await NM.store.deleteTrade(t.id); toast('Trade deleted', 'success'); }
  };

  /* ---------- trades table (shared by dashboard & calendar) ---------- */
  function miniTable(list) {
    return h('div', { class: 'tbl-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Asset', 'Dir', 'Session', 'Rating'].map((x) => h('th', {}, x)), h('th', { class: 'r' }, 'P&L'))),
      h('tbody', {}, list.map((t) => h('tr', { style: { cursor: 'pointer' }, onclick: () => NM.showTrade(t) }, h('td', {}, fmtDate(t.date)), h('td', {}, h('b', {}, t.asset)), h('td', {}, dirBadge(t.direction)), h('td', {}, t.session), h('td', {}, ratingEl(t.rating)), h('td', { class: 'r mono ' + cls(C.netOf(t)) }, money(C.netOf(t), { sign: true })))))));
  }

  /* ---------- Dashboard ---------- */
  NM.pages.dashboard = function (root) {
    const a = NM.store.acct(), trades = NM.store.trades(), st = acctStats(trades);
    const demo = a.demo;
    if (demo) root.appendChild(h('div', { class: 'banner' }, h('span', {}, '⚠️ You are viewing the fictional demo account. These trades are not yours and are kept separate from your real statistics.'), h('button', { class: 'btn sm', onclick: () => NM.go('settings') }, 'Manage accounts')));
    if (!trades.length) {
      root.appendChild(emptyState('📈', 'No trades yet', 'Log your first trade to see your equity curve, win rate, drawdown and more. Statistics update automatically.', '+ New Trade', () => NM.tradeForm.open()));
      root.appendChild(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, h('button', { class: 'btn', onclick: () => NM.io.openImport() }, icon('upload', 14), 'Import a CSV'), h('button', { class: 'btn', onclick: () => NM.settingsActions.loadDemo() }, 'Load fictional demo data')));
      return;
    }
    const pf = st.profitFactor;
    root.appendChild(h('div', { class: 'stats' },
      stat('Current balance', money(st.balance), 'Start ' + money(st.startBal), cls(st.net)),
      stat('Net P&L', money(st.net, { sign: true }), st.fees ? 'after ' + money(st.fees) + ' fees' : 'net of fees', cls(st.net)),
      stat('Total return', st.returnPct == null ? '—' : pct(st.returnPct, 2, true), st.startBal ? 'on starting balance' : 'set a starting balance', cls(st.net)),
      stat('Total trades', String(st.n), st.wins + 'W · ' + st.losses + 'L · ' + st.be + ' BE'),
      stat('Win rate', pct(st.winRate, 1), st.n < 20 ? 'small sample (' + st.n + ')' : st.n + ' trades'),
      stat('Profit factor', pf == null ? '—' : pf === Infinity ? '∞' : pf.toFixed(2), pf == null ? 'needs a losing trade' : 'gross win ÷ gross loss'),
      stat('Expectancy', money(st.expectancy, { sign: true }), 'per trade', cls(st.expectancy)),
      stat('Avg win / loss', money(st.avgWin) + ' / ' + (st.avgLoss == null ? '—' : money(-st.avgLoss)), st.avgWin && st.avgLoss ? 'ratio ' + Math.abs(st.avgWin / st.avgLoss).toFixed(2) : ''),
      stat('Avg planned RR', st.avgPlannedRR == null ? '—' : st.avgPlannedRR.toFixed(2), 'avg actual R ' + (st.avgR == null ? 'n/a' : rfmt(st.avgR))),
      stat('Max drawdown', st.maxDD == null ? '—' : money(-st.maxDD), st.maxDDPct == null ? '' : pct(st.maxDDPct, 1) + ' from peak', st.maxDD ? 'neg' : ''),
      stat('Best / worst trade', money(st.best.net, { sign: true }), 'worst ' + money(st.worst.net, { sign: true }), cls(st.best.net)),
      stat('Avg daily / weekly', money(st.avgDaily, { sign: true }) + ' / ' + money(st.avgWeekly, { sign: true }), st.tradingDays + ' trading days', cls(st.avgDaily)),
      stat('Current streak', st.currentStreak && st.currentStreak.type !== 'be' ? st.currentStreak.count + ' ' + (st.currentStreak.type === 'win' ? 'wins' : 'losses') : st.currentStreak ? 'Breakeven' : '—', 'best ' + (st.longestWin || 0) + 'W · worst ' + (st.longestLoss || 0) + 'L', st.currentStreak && st.currentStreak.type === 'win' ? 'pos' : st.currentStreak && st.currentStreak.type === 'loss' ? 'neg' : ''),
      stat('Fees & commissions', money(st.fees), st.fees ? '' : 'none recorded')));

    const eq = h('div'), cum = h('div'), dly = h('div'), don = h('div'), ses = h('div');
    const dayKeys = Object.keys(st.daily).sort(); let run = 0;
    const cumPts = dayKeys.map((d) => { run += st.daily[d]; return { label: fmtDate(d), short: d.slice(5), y: run, extra: 'Day ' + money(st.daily[d], { sign: true }) }; });
    root.appendChild(h('div', { class: 'cols c21' },
      h('div', { class: 'card' }, h('h3', {}, 'Equity curve', h('span', { class: 'muted' }, 'balance after each trade')), eq),
      h('div', { class: 'card' }, h('h3', {}, 'Win / loss distribution'), don)));
    NM.charts.line(eq, { points: [{ label: 'Start', short: 'Start', y: st.startBal }].concat(st.equity.map((e, i) => ({ label: '#' + (i + 1) + ' · ' + e.t.asset + ' · ' + fmtDate(e.date), short: fmtDate(e.date), y: e.bal, extra: 'Trade ' + money(e.net, { sign: true }) }))), fmt: (v) => money(v), baseline: st.startBal, height: 260, title: 'Equity curve' });
    NM.charts.donut(don, { parts: [{ label: 'Wins', value: st.wins, cls: 'win' }, { label: 'Losses', value: st.losses, cls: 'loss' }, { label: 'Breakeven', value: st.be, cls: 'be' }], center: pct(st.winRate, 0), sub: 'win rate', title: 'Win loss distribution' });
    root.appendChild(h('div', { class: 'cols c2' }, h('div', { class: 'card' }, h('h3', {}, 'Cumulative P&L (by day)'), cum), h('div', { class: 'card' }, h('h3', {}, 'Daily P&L'), dly)));
    NM.charts.line(cum, { points: cumPts, fmt: (v) => money(v, { sign: true }), baseline: 0, title: 'Cumulative P&L' });
    NM.charts.bars(dly, { points: dayKeys.slice(-60).map((d) => ({ label: fmtDate(d), short: d.slice(5), value: st.daily[d] })), fmt: (v) => money(v, { sign: true }), title: 'Daily P&L' });

    const sg = C.groupBy(trades, (t) => t.session, a.beCap).sort((x, y) => y.net - x.net);
    const ds = C.disciplineScore(trades);
    root.appendChild(h('div', { class: 'cols c2' },
      h('div', { class: 'card' }, h('h3', {}, 'Performance by session'), ses),
      h('div', { class: 'card' }, h('h3', {}, 'Trading discipline score'), h('div', { class: 'score ' + (ds.pct >= 0.8 ? 'pos' : ds.pct >= 0.5 ? 'warn' : 'neg') }, pct(ds.pct, 0)), h('div', { class: 'meter' }, h('i', { style: { width: (ds.pct * 100) + '%' } })),
        h('p', { class: 'muted', style: { margin: 0 } }, ds.clean + ' of ' + ds.n + ' trades had no mistake tags and were not marked as breaking the plan.'),
        h('p', { class: 'note' }, 'Quick check: tag mistakes on each trade to make this score meaningful. ', h('a', { href: '#/psychology' }, 'See Psychology'), '.'))));
    NM.charts.hbars(ses, { rows: sg.map((g) => ({ label: g.key, value: g.net, sub: g.n + ' trades · ' + pct(g.winRate, 0) + ' win' })), fmt: (v) => money(v, { sign: true }) });

    const recent = trades.slice().sort(C.cmpTime).reverse().slice(0, 8);
    root.appendChild(h('div', { class: 'card' }, h('h3', {}, 'Recent trades', h('button', { class: 'btn sm', onclick: () => NM.go('tradelog') }, 'View all')), miniTable(recent)));
  };

  /* ---------- Trade Log ---------- */
  const log = { f: {}, sort: 'date', dir: -1, page: 1, size: 25, sel: new Set() };
  NM.pages.tradelog = function (root) {
    const a = NM.store.acct(), all = NM.store.trades();
    if (!all.length) {
      root.appendChild(emptyState('📒', 'Your trade log is empty', 'Add a trade manually or import a CSV file.', '+ New Trade', () => NM.tradeForm.open()));
      root.appendChild(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '14px' } }, h('button', { class: 'btn', onclick: () => NM.io.openImport() }, icon('upload', 14), 'Import CSV')));
      return;
    }
    const f = log.f;
    const rerender = () => { log.page = 1; NM.refresh(); };
    let list = NM.applyFilters(all, f, a.beCap);
    const keyFns = { date: (t) => C.tradeTime(t), asset: (t) => t.asset, direction: (t) => t.direction, session: (t) => t.session, rating: (t) => C.RATINGS.indexOf(t.rating), rr: (t) => (C.plannedRR(t) == null ? -1 : C.plannedRR(t)), net: (t) => C.netOf(t), setup: (t) => t.setup || '' };
    const kf = keyFns[log.sort] || keyFns.date;
    list.sort((x, y) => { const p = kf(x), q = kf(y); return (p < q ? -1 : p > q ? 1 : 0) * log.dir || C.cmpTime(x, y) * log.dir; });
    const pages = Math.max(1, Math.ceil(list.length / log.size)); if (log.page > pages) log.page = pages;
    const rows = list.slice((log.page - 1) * log.size, log.page * log.size);
    const total = list.reduce((s, t) => s + C.netOf(t), 0);

    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Trade Log'), h('p', {}, list.length + ' of ' + all.length + ' trades · filtered net ', h('b', { class: cls(total) }, money(total, { sign: true })))),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => NM.io.exportCSV(list) }, icon('download', 14), 'Export CSV'), h('button', { class: 'btn', onclick: () => NM.io.openImport() }, icon('upload', 14), 'Import'), h('button', { class: 'btn primary', onclick: () => NM.tradeForm.open() }, icon('plus', 14), 'New Trade'))));
    const search = h('div', { class: 'search' }, icon('search', 16), h('input', { placeholder: 'Search asset, setup, notes, tags…', value: f.q || '', oninput: (e) => { f.q = e.target.value; clearTimeout(log.t); log.t = setTimeout(() => { const pos = e.target.selectionStart; rerender(); const ni = document.querySelector('.search input'); if (ni) { ni.focus(); ni.setSelectionRange(pos, pos); } }, 250); } }));
    const set = (k) => (v) => { f[k] = v; rerender(); };
    root.appendChild(h('div', { class: 'filters' }, search,
      filterSelect('All assets', f.asset, uniq(all, 'asset'), set('asset')), filterSelect('Any direction', f.direction, [['BUY', 'Buy'], ['SELL', 'Sell']], set('direction')),
      filterSelect('All sessions', f.session, C.SESSIONS, set('session')), filterSelect('Any rating', f.rating, C.RATINGS.concat([['__none', 'Unrated']]), set('rating')),
      filterSelect('Any result', f.result, [['win', 'Wins'], ['loss', 'Losses'], ['be', 'Breakeven']], set('result')), filterSelect('All setups', f.setup, uniq(all, 'setup'), set('setup')),
      filterSelect('Any mistake', f.mistake, Array.from(new Set(all.flatMap((t) => t.mistakes || []))).sort(), set('mistake')),
      h('input', { type: 'date', 'aria-label': 'From date', value: f.from || '', onchange: (e) => set('from')(e.target.value) }), h('input', { type: 'date', 'aria-label': 'To date', value: f.to || '', onchange: (e) => set('to')(e.target.value) }),
      Object.values(f).some(Boolean) ? h('button', { class: 'btn ghost', onclick: () => { log.f = {}; rerender(); } }, 'Clear filters') : null));

    if (log.sel.size) root.appendChild(h('div', { class: 'banner purple' }, h('span', {}, log.sel.size + ' selected'), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => NM.io.exportCSV(all.filter((t) => log.sel.has(t.id))) }, 'Export selected'), h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmDialog({ title: 'Delete selected trades?', message: 'Delete ' + log.sel.size + ' trades permanently?', confirmText: 'Delete', danger: true })) { const ids = Array.from(log.sel); log.sel.clear(); await NM.store.deleteTrades(ids); toast(ids.length + ' trades deleted', 'success'); } } }, 'Delete selected'), h('button', { class: 'btn sm ghost', onclick: () => { log.sel.clear(); NM.refresh(); } }, 'Clear'))));

    const th = (label, key, right) => h('th', { class: (key ? 'sortable ' : '') + (right ? 'r' : ''), onclick: key ? () => { if (log.sort === key) log.dir *= -1; else { log.sort = key; log.dir = key === 'asset' || key === 'setup' ? 1 : -1; } NM.refresh(); } : null }, label + (log.sort === key ? (log.dir > 0 ? ' ▲' : ' ▼') : ''));
    const allOn = rows.length && rows.every((t) => log.sel.has(t.id));
    if (!list.length) root.appendChild(h('div', { class: 'empty' }, h('div', { class: 'empty-ico' }, '🔍'), h('h4', {}, 'No trades match these filters'), h('button', { class: 'btn', onclick: () => { log.f = {}; rerender(); } }, 'Clear filters')));
    else root.appendChild(h('div', { class: 'tbl-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, h('input', { type: 'checkbox', 'aria-label': 'Select all on page', checked: !!allOn, onchange: (e) => { rows.forEach((t) => (e.target.checked ? log.sel.add(t.id) : log.sel.delete(t.id))); NM.refresh(); } })),
        th('Date', 'date'), th('Asset', 'asset'), th('Dir', 'direction'), th('Session', 'session'), th('Rating', 'rating'), th('RR', 'rr'), th('Setup', 'setup'), th('Flags'), th('P&L', 'net', true), h('th', { class: 'r' }, ''))),
      h('tbody', {}, rows.map((t) => {
        const rr = C.plannedRR(t); const flags = (t.mistakes || []).length;
        return h('tr', { style: { cursor: 'pointer' }, onclick: (e) => { if (e.target.closest('button,input')) return; NM.showTrade(t); } },
          h('td', {}, h('input', { type: 'checkbox', 'aria-label': 'Select trade', checked: log.sel.has(t.id), onchange: (e) => { e.target.checked ? log.sel.add(t.id) : log.sel.delete(t.id); NM.refresh(); } })),
          h('td', {}, fmtDate(t.date), t.demo ? h('span', { class: 'badge demo', style: { marginLeft: '6px' } }, 'demo') : null), h('td', {}, h('b', {}, t.asset)), h('td', {}, dirBadge(t.direction)), h('td', {}, t.session), h('td', {}, ratingEl(t.rating)),
          h('td', { class: 'mono' }, rr == null ? '—' : rr.toFixed(2)), h('td', { class: 'muted' }, t.setup || '—'),
          h('td', {}, flags ? h('span', { class: 'badge sell', title: t.mistakes.join(', ') }, flags + ' mistake' + (flags > 1 ? 's' : '')) : null, (t.shots || []).length ? h('span', { class: 'muted', title: 'Screenshots' }, ' 🖼') : null),
          h('td', { class: 'r mono ' + cls(C.netOf(t)) }, money(C.netOf(t), { sign: true })),
          h('td', { class: 'r' }, h('div', { class: 'row', style: { justifyContent: 'flex-end', flexWrap: 'nowrap', gap: '6px' } },
            h('button', { class: 'icon-btn', title: 'Edit', 'aria-label': 'Edit trade', onclick: () => NM.tradeForm.open({ trade: t }) }, icon('edit', 15)),
            h('button', { class: 'icon-btn', title: 'Duplicate', 'aria-label': 'Duplicate trade', onclick: () => NM.tradeForm.open({ trade: t, duplicate: true }) }, icon('copy', 15)),
            h('button', { class: 'icon-btn del', title: 'Delete', 'aria-label': 'Delete trade', onclick: () => NM.deleteTradeFlow(t) }, icon('trash', 15)))));
      })))));
    if (list.length) root.appendChild(h('div', { class: 'pager' }, h('span', {}, 'Showing ' + ((log.page - 1) * log.size + 1) + '–' + Math.min(list.length, log.page * log.size) + ' of ' + list.length),
      h('div', { class: 'row' }, h('select', { style: { width: 'auto' }, 'aria-label': 'Rows per page', onchange: (e) => { log.size = Number(e.target.value); log.page = 1; NM.refresh(); } }, [10, 25, 50, 100].map((n) => h('option', { value: n, selected: n === log.size }, n + ' / page'))),
        h('button', { class: 'btn sm', disabled: log.page <= 1, onclick: () => { log.page--; NM.refresh(); } }, '← Prev'), h('span', {}, 'Page ' + log.page + ' / ' + pages), h('button', { class: 'btn sm', disabled: log.page >= pages, onclick: () => { log.page++; NM.refresh(); } }, 'Next →'))));
  };

  /* ---------- Calendar ---------- */
  const cal = { y: null, m: null, view: 'month', sel: null };
  NM.pages.calendar = function (root) {
    const a = NM.store.acct(), trades = NM.store.trades(); const t0 = today();
    if (cal.y == null) { cal.y = +t0.slice(0, 4); cal.m = +t0.slice(5, 7) - 1; }
    if (!cal.sel) cal.sel = t0;
    const byDay = {}; trades.forEach((t) => { (byDay[t.date] = byDay[t.date] || []).push(t); });
    const dayNet = (d) => (byDay[d] || []).reduce((s, t) => s + C.netOf(t), 0);
    const ds = (y, m, d) => y + '-' + C.pad(m + 1) + '-' + C.pad(d);
    const nav = (dm) => { if (cal.view === 'week') { cal.sel = C.addDays(cal.sel, dm * 7); cal.y = +cal.sel.slice(0, 4); cal.m = +cal.sel.slice(5, 7) - 1; } else { cal.m += dm; if (cal.m < 0) { cal.m = 11; cal.y--; } if (cal.m > 11) { cal.m = 0; cal.y++; } cal.sel = null; } NM.refresh(); };
    const first = ds(cal.y, cal.m, 1), last = ds(cal.y, cal.m, new Date(cal.y, cal.m + 1, 0).getDate());
    const monthTrades = trades.filter((t) => t.date >= first && t.date <= last);
    const days = {}; monthTrades.forEach((t) => { days[t.date] = (days[t.date] || 0) + C.netOf(t); });
    let w = 0, l = 0, be = 0; Object.values(days).forEach((v) => { const c = C.classify({ pnl: v }, a.beCap); if (c === 'win') w++; else if (c === 'loss') l++; else be++; });
    const mNet = monthTrades.reduce((s, t) => s + C.netOf(t), 0);

    const yearIn = h('input', { type: 'number', value: cal.y, min: 1990, max: 2100, style: { width: '90px' }, 'aria-label': 'Year', onchange: (e) => { const v = Number(e.target.value); if (v >= 1990 && v <= 2100) { cal.y = v; cal.sel = null; NM.refresh(); } } });
    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, cal.view === 'week' ? 'Week of ' + fmtDate(C.weekStart(cal.sel)) : MONTHS_LONG[cal.m] + ' ' + cal.y), h('p', {}, monthTrades.length + ' trades this month')),
      h('div', { class: 'row' }, h('div', { class: 'seg' }, ['month', 'week'].map((v) => h('button', { class: cal.view === v ? 'on' : '', onclick: () => { cal.view = v; if (!cal.sel) cal.sel = ds(cal.y, cal.m, 1); NM.refresh(); } }, v === 'month' ? 'Month' : 'Week'))),
        h('button', { class: 'icon-btn', 'aria-label': 'Previous', onclick: () => nav(-1) }, icon('chevL', 16)),
        h('select', { style: { width: 'auto' }, 'aria-label': 'Month', onchange: (e) => { cal.m = Number(e.target.value); cal.sel = null; NM.refresh(); } }, MONTHS_LONG.map((n, i) => h('option', { value: i, selected: i === cal.m }, n))), yearIn,
        h('button', { class: 'icon-btn', 'aria-label': 'Next', onclick: () => nav(1) }, icon('chevR', 16)),
        h('button', { class: 'btn', onclick: () => { cal.y = +t0.slice(0, 4); cal.m = +t0.slice(5, 7) - 1; cal.sel = t0; NM.refresh(); } }, 'Today'))));
    root.appendChild(h('div', { class: 'stats' }, stat('Month net P&L', money(mNet, { sign: true }), '', cls(mNet)), stat('Winning days', String(w), '', w ? 'pos' : ''), stat('Losing days', String(l), '', l ? 'neg' : ''), stat('Breakeven days', String(be), 'within ±' + money(a.beCap)), stat('Trades', String(monthTrades.length))));

    const cell = (d, out) => {
      const n = byDay[d] ? dayNet(d) : null, c = n == null ? '' : C.classify({ pnl: n }, a.beCap);
      return h('button', { class: 'day ' + (out ? 'out ' : '') + (c === 'win' ? 'win ' : c === 'loss' ? 'loss ' : '') + (d === cal.sel ? 'sel ' : '') + (d === t0 ? 'today' : ''), onclick: () => { cal.sel = d; NM.refresh(); } },
        h('span', { class: 'dn' }, String(+d.slice(8))), n == null ? null : h('span', { class: 'dp ' + (c === 'win' ? 'pos' : c === 'loss' ? 'neg' : '') }, money(n, { sign: true, dec: Math.abs(n) >= 1000 ? 0 : 2 })), n == null ? null : h('span', { class: 'dt' }, byDay[d].length + ' trade' + (byDay[d].length > 1 ? 's' : '')));
    };
    const grid = h('div', { class: 'cal' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => h('div', { class: 'cal-h' }, x)));
    if (cal.view === 'week') { const ws = C.weekStart(cal.sel); for (let i = 0; i < 7; i++) grid.appendChild(cell(C.addDays(ws, i), false)); }
    else { const start = C.weekStart(first); const endDay = C.addDays(C.weekStart(last), 6); for (let d = start; d <= endDay; d = C.addDays(d, 1)) grid.appendChild(cell(d, d < first || d > last)); }
    root.appendChild(h('div', { class: 'card' }, grid));

    if (cal.view === 'month') {
      const wk = {}; monthTrades.forEach((t) => { const k = C.weekStart(t.date); wk[k] = wk[k] || { n: 0, net: 0 }; wk[k].n++; wk[k].net += C.netOf(t); });
      const ks = Object.keys(wk).sort();
      if (ks.length) root.appendChild(h('div', { class: 'card', style: { marginTop: '16px' } }, h('h3', {}, 'Weekly totals'), h('div', { class: 'chips' }, ks.map((k) => h('span', { class: 'badge ' + (wk[k].net >= 0 ? 'buy' : 'sell') }, 'Wk ' + fmtDate(k).replace(/, \d{4}$/, '') + ': ' + money(wk[k].net, { sign: true }) + ' (' + wk[k].n + ')')))));
    }
    const sel = cal.sel, list = (byDay[sel] || []).slice().sort(C.cmpTime);
    root.appendChild(h('div', { class: 'card', style: { marginTop: '16px' } }, h('h3', {}, sel ? fmtDate(sel) + ' · ' + list.length + ' trade' + (list.length === 1 ? '' : 's') + (list.length ? ' · ' + money(dayNet(sel), { sign: true }) : '') : 'Select a day',
      sel ? h('button', { class: 'btn primary sm', onclick: () => NM.tradeForm.open({ date: sel }) }, icon('plus', 14), 'Add trade on this date') : null),
      list.length ? miniTable(list) : h('div', { class: 'empty-sm' }, sel ? 'No trades on this day.' : 'Click a date to see its trades.')));
  };

  NM.stat = stat; NM.acctStats = acctStats; NM.miniTable = miniTable;
})();
