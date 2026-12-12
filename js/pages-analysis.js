/* Analytics, Psychology, Insights, News. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, esc, money, pct, fnum, rfmt, fmtDate, cls, icon, toast, emptyState, MONTHS } = NM.ui;
  const C = NM.calc;
  const MIN = 5; // minimum trades in a group before we call it a pattern
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const needMore = (root, msg) => root.appendChild(emptyState('📊', 'Not enough data yet', msg, '+ New Trade', () => NM.tradeForm.open()));

  function groupTable(title, rows, opts) {
    opts = opts || {};
    rows = rows.slice().sort(opts.sort || ((a, b) => b.net - a.net));
    const body = !rows.length ? h('div', { class: 'empty-sm' }, opts.empty || 'No data for this breakdown.') :
      h('div', { class: 'tbl-wrap', style: { border: 0 } }, h('table', { style: { minWidth: '520px' } },
        h('thead', {}, h('tr', {}, h('th', {}, opts.keyLabel || ''), h('th', { class: 'r' }, 'Trades'), h('th', { class: 'r' }, 'Win %'), h('th', { class: 'r' }, 'Net P&L'), h('th', { class: 'r' }, 'Avg'), h('th', { class: 'r' }, 'PF'), h('th', { class: 'r' }, 'Avg R'))),
        h('tbody', {}, rows.map((r) => h('tr', {}, h('td', {}, h('b', {}, opts.label ? opts.label(r.key) : r.key), r.n < MIN ? h('span', { class: 'muted', title: 'Fewer than ' + MIN + ' trades: not reliable', style: { marginLeft: '6px', fontSize: '11px' } }, 'low sample') : null),
          h('td', { class: 'r mono' }, String(r.n)), h('td', { class: 'r mono' }, pct(r.winRate, 0)), h('td', { class: 'r mono ' + cls(r.net) }, money(r.net, { sign: true })), h('td', { class: 'r mono ' + cls(r.avg) }, money(r.avg, { sign: true })),
          h('td', { class: 'r mono' }, r.pf == null ? '—' : r.pf === Infinity ? '∞' : r.pf.toFixed(2)), h('td', { class: 'r mono' }, r.avgR == null ? '—' : rfmt(r.avgR)))))));
    return h('div', { class: 'card' }, h('h3', {}, title), body);
  }

  /* ---------- Analytics ---------- */
  const an = { f: {} };
  NM.pages.analytics = function (root) {
    const a = NM.store.acct(), all = NM.store.trades(), f = an.f;
    if (!all.length) return needMore(root, 'Analytics are built from your recorded trades. Add some trades or import a CSV.');
    const trades = NM.applyFilters(all, f, a.beCap);
    const st = C.stats(trades, { startBal: a.startBalance, beCap: a.beCap });
    const set = (k) => (v) => { f[k] = v; NM.refresh(); };
    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Analytics'), h('p', {}, trades.length + ' of ' + all.length + ' trades · account: ' + a.name))));
    root.appendChild(h('div', { class: 'filters' },
      NM.filterSelect('All assets', f.asset, NM.uniq(all, 'asset'), set('asset')), NM.filterSelect('All strategies', f.setup, NM.uniq(all, 'setup'), set('setup')), NM.filterSelect('All sessions', f.session, C.SESSIONS, set('session')),
      NM.filterSelect('Any direction', f.direction, [['BUY', 'Long (Buy)'], ['SELL', 'Short (Sell)']], set('direction')), NM.filterSelect('Any rating', f.rating, C.RATINGS, set('rating')),
      h('input', { type: 'date', 'aria-label': 'From', value: f.from || '', onchange: (e) => set('from')(e.target.value) }), h('input', { type: 'date', 'aria-label': 'To', value: f.to || '', onchange: (e) => set('to')(e.target.value) }),
      Object.values(f).some(Boolean) ? h('button', { class: 'btn ghost', onclick: () => { an.f = {}; NM.refresh(); } }, 'Clear') : null));
    if (!trades.length) return root.appendChild(h('div', { class: 'empty' }, h('h4', {}, 'No trades match these filters')));
    const S = NM.stat;
    root.appendChild(h('div', { class: 'stats' },
      S('Win rate', pct(st.winRate, 1), st.wins + 'W / ' + st.losses + 'L / ' + st.be + 'BE'), S('Profit factor', st.profitFactor == null ? '—' : st.profitFactor === Infinity ? '∞' : st.profitFactor.toFixed(2), st.profitFactor == null ? 'no losing trades yet' : ''),
      S('Expectancy', money(st.expectancy, { sign: true }), 'per trade', cls(st.expectancy)), S('Avg R-multiple', st.avgR == null ? 'n/a' : rfmt(st.avgR), st.rCount ? st.rCount + ' trades with risk recorded' : 'enter risk amount on trades'),
      S('Avg win', money(st.avgWin), ''), S('Avg loss', st.avgLoss == null ? '—' : money(-st.avgLoss), ''), S('Max drawdown', st.maxDD == null ? '—' : money(-st.maxDD), pct(st.maxDDPct, 1) + ' of peak', st.maxDD ? 'neg' : ''),
      S('Recovery factor', st.recoveryFactor == null ? 'n/a' : st.recoveryFactor.toFixed(2), st.recoveryFactor == null ? 'needs profit and a drawdown' : 'net ÷ max drawdown'),
      S('Sharpe ratio', st.sharpe == null ? 'n/a' : st.sharpe.toFixed(2), st.sharpe == null ? 'needs ≥10 trading days' : 'annualised, daily returns'),
      S('Longest streaks', (st.longestWin || 0) + 'W / ' + (st.longestLoss || 0) + 'L', 'current: ' + (st.currentStreak ? st.currentStreak.count + ' ' + st.currentStreak.type : '—'))));
    const eq = h('div'); root.appendChild(h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', {}, 'Equity curve (filtered trades)'), eq));
    NM.charts.line(eq, { points: [{ label: 'Start', short: 'Start', y: a.startBalance }].concat(st.equity.map((e, i) => ({ label: '#' + (i + 1) + ' ' + e.t.asset + ' · ' + fmtDate(e.date), short: fmtDate(e.date), y: e.bal }))), fmt: (v) => money(v), baseline: a.startBalance, title: 'Equity curve' });

    const g = (fn) => C.groupBy(trades, fn, a.beCap);
    const hourRows = g((t) => (t.entryTime ? t.entryTime.slice(0, 2) + ':00' : null)), noHour = trades.filter((t) => !t.entryTime).length;
    const emoRows = g((t) => t.emoBefore || null);
    const planRows = g((t) => (t.followedPlan === 'yes' ? 'Followed plan' : t.followedPlan === 'no' ? 'Broke plan' : null));
    const rrPts = trades.filter((t) => C.plannedRR(t) != null && C.actualR(t) != null).map((t) => ({ x: C.plannedRR(t), y: C.actualR(t), label: t.asset + ' · ' + fmtDate(t.date) + ' — planned ' + C.plannedRR(t).toFixed(2) + 'R, actual ' + C.actualR(t).toFixed(2) + 'R' }));
    const sc = h('div');
    root.appendChild(h('div', { class: 'cols c2' },
      groupTable('By asset', g((t) => t.asset), { keyLabel: 'Asset' }), groupTable('By strategy / setup', g((t) => t.setup || null), { keyLabel: 'Setup', empty: 'No setups recorded. Fill the Setup field on trades.' }),
      groupTable('By session', g((t) => t.session), { keyLabel: 'Session' }), groupTable('By direction', g((t) => (t.direction === 'SELL' ? 'Short (Sell)' : 'Long (Buy)')), { keyLabel: 'Direction' }),
      groupTable('By weekday', g((t) => WD[C.weekday(t.date)]), { keyLabel: 'Day', sort: (x, y) => WD.indexOf(x.key) - WD.indexOf(y.key) }),
      groupTable('By entry hour' + (noHour ? ' (' + noHour + ' trades without time excluded)' : ''), hourRows, { keyLabel: 'Hour', sort: (x, y) => (x.key < y.key ? -1 : 1), empty: 'Enter an entry time on trades to see this.' }),
      groupTable('By month', g((t) => t.date.slice(0, 7)), { keyLabel: 'Month', label: (k) => MONTHS[+k.slice(5) - 1] + ' ' + k.slice(0, 4), sort: (x, y) => (x.key < y.key ? -1 : 1) }),
      groupTable('By trade rating', g((t) => t.rating || 'Unrated'), { keyLabel: 'Rating', sort: (x, y) => C.RATINGS.indexOf(y.key) - C.RATINGS.indexOf(x.key) }),
      groupTable('By mistake tag', g((t) => (t.mistakes && t.mistakes.length ? t.mistakes : null)), { keyLabel: 'Mistake', sort: (x, y) => x.net - y.net, empty: 'No mistakes tagged — either great discipline or untracked.' }),
      groupTable('By emotion before the trade', emoRows, { keyLabel: 'Emotion', empty: 'Record the emotion before trades to see this.' }),
      groupTable('Rule-following vs rule-breaking', planRows, { keyLabel: 'Plan', empty: 'Set “Followed my trading plan?” on trades.' }),
      h('div', { class: 'card' }, h('h3', {}, 'Planned vs actual R', h('span', { class: 'muted' }, 'dashed line = plan achieved')), sc, h('p', { class: 'note' }, rrPts.length ? rrPts.length + ' trades with both planned RR and a risk amount.' : ''))));
    NM.charts.scatter(sc, { points: rrPts, diagonal: true, xLabel: 'Planned RR', empty: 'Needs planned RR (or SL+TP) and a risk amount on trades.' });
  };

  /* ---------- Psychology ---------- */
  const DEF_PRE = ['Checked the higher-timeframe bias', 'Setup matches my playbook', 'Stop loss and target defined before entry', 'Risk within my per-trade limit', 'Calm, rested and not chasing a loss', 'No high-impact news in the next 15 minutes'];
  const DEF_POST = ['Followed my entry rules', 'Did not move my stop further away', 'Closed according to plan (not early out of fear)', 'Took screenshots and notes', 'Rated the trade honestly', 'Noted one lesson'];
  const checked = { pre: new Set(), post: new Set() };
  NM.pages.psychology = function (root) {
    const a = NM.store.acct(), trades = NM.store.trades(), S = NM.S.settings;
    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Psychology & Discipline'), h('p', {}, 'Computed only from what you record. Small samples are flagged.'))));
    // checklists
    const list = (key, title, defs) => {
      const items = S[key + 'List'] || defs;
      const card = h('div', { class: 'card' }, h('h3', {}, title, h('button', { class: 'btn sm ghost', onclick: () => { checked[key].clear(); NM.refresh(); } }, 'Reset')),
        items.map((it, i) => h('label', { class: 'row', style: { flexWrap: 'nowrap', padding: '6px 0', cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: checked[key].has(it), onchange: (e) => { e.target.checked ? checked[key].add(it) : checked[key].delete(it); card.querySelector('.cnt').textContent = items.filter((x) => checked[key].has(x)).length + '/' + items.length; } }), h('span', { style: { flex: 1 } }, it),
          h('button', { class: 'icon-btn del', title: 'Remove item', 'aria-label': 'Remove item', onclick: (e) => { e.preventDefault(); NM.store.saveSettings({ [key + 'List']: items.filter((_, j) => j !== i) }); } }, icon('x', 13)))),
        h('div', { class: 'row', style: { flexWrap: 'nowrap', marginTop: '10px' } }, h('input', { placeholder: 'Add checklist item → Enter', onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) NM.store.saveSettings({ [key + 'List']: items.concat(e.target.value.trim()) }); } })),
        h('p', { class: 'note' }, 'Completed: ', h('b', { class: 'cnt' }, items.filter((x) => checked[key].has(x)).length + '/' + items.length), ' (tick-state is for the current session; the list itself is saved).'));
      return card;
    };
    root.appendChild(h('div', { class: 'cols c2' }, list('pre', 'Pre-trade checklist', DEF_PRE), list('post', 'Post-trade checklist', DEF_POST)));
    if (!trades.length) return root.appendChild(emptyState('🧠', 'No trades to analyse yet', 'Log trades with mistakes, emotions and “followed plan” to unlock psychology insights.', '+ New Trade', () => NM.tradeForm.open()));

    const ds = C.disciplineScore(trades), planYes = trades.filter((t) => t.followedPlan === 'yes').length, planNo = trades.filter((t) => t.followedPlan === 'no').length;
    const cnt = (names) => { const l = trades.filter((t) => (t.mistakes || []).some((m) => names.includes(m))); return { n: l.length, cost: l.reduce((s, t) => s + C.netOf(t), 0) }; };
    const cats = [['Revenge trading', cnt(['Revenge Trade'])], ['FOMO / chased entries', cnt(['FOMO Entry', 'Chased Entry'])], ['Overtrading', cnt(['Overtrading'])], ['Early exits', cnt(['Early Exit'])],
      ['Position-sizing errors', cnt(['Sized Too Big', 'Sized Too Low', 'Over Leveraged'])], ['Moved / no stop loss', cnt(['Moved Stop', 'No Stop Loss'])], ['Ignored rules', cnt(['Ignored Rules'])],
      ['Trades outside the plan', (() => { const l = trades.filter((t) => t.followedPlan === 'no'); return { n: l.length, cost: l.reduce((s, t) => s + C.netOf(t), 0) }; })()]];
    root.appendChild(h('div', { class: 'cols c3' },
      h('div', { class: 'card' }, h('h3', {}, 'Discipline score'), h('div', { class: 'score ' + (ds.pct >= 0.8 ? 'pos' : ds.pct >= 0.5 ? 'warn' : 'neg') }, pct(ds.pct, 0)), h('div', { class: 'meter' }, h('i', { style: { width: ds.pct * 100 + '%' } })), h('p', { class: 'muted', style: { margin: 0 } }, ds.clean + '/' + ds.n + ' clean trades (no mistake tags, plan not broken)')),
      h('div', { class: 'card' }, h('h3', {}, 'Plan adherence'), planYes + planNo ? h('div', { class: 'score' }, pct(planYes / (planYes + planNo), 0)) : h('div', { class: 'muted' }, 'n/a'), h('p', { class: 'muted', style: { margin: 0 } }, planYes + planNo ? planYes + ' followed · ' + planNo + ' broke (of ' + (planYes + planNo) + ' trades where you answered)' : 'Answer “Followed my trading plan?” on trades to see this.')),
      h('div', { class: 'card' }, h('h3', {}, 'Total cost of tagged mistakes'), (() => { const l = trades.filter((t) => (t.mistakes || []).length); const c = l.reduce((s, t) => s + C.netOf(t), 0); return h('div', {}, h('div', { class: 'score ' + cls(c) }, l.length ? money(c, { sign: true }) : '—'), h('p', { class: 'muted', style: { margin: 0 } }, l.length ? 'Net result of the ' + l.length + ' trades with at least one mistake tag.' : 'No mistakes tagged yet.')); })())));

    root.appendChild(h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', {}, 'Behaviour tracker'), h('div', { class: 'tbl-wrap', style: { border: 0 } }, h('table', { style: { minWidth: '420px' } }, h('thead', {}, h('tr', {}, h('th', {}, 'Behaviour'), h('th', { class: 'r' }, 'Trades'), h('th', { class: 'r' }, 'Net P&L of those trades'))),
      h('tbody', {}, cats.map(([n, v]) => h('tr', {}, h('td', {}, n), h('td', { class: 'r mono' }, String(v.n)), h('td', { class: 'r mono ' + cls(v.cost) }, v.n ? money(v.cost, { sign: true }) : '—'))))))));

    // Evidence-based answers
    const answers = [];
    const mis = C.groupBy(trades, (t) => (t.mistakes && t.mistakes.length ? t.mistakes : null), a.beCap).sort((x, y) => x.net - y.net);
    answers.push(['Which mistakes cost the most money?', mis.length && mis[0].net < 0 ? mis.slice(0, 3).filter((m) => m.net < 0).map((m) => m.key + ': ' + money(m.net, { sign: true }) + ' over ' + m.n + ' trade' + (m.n > 1 ? 's' : '')).join(' · ') + ' (a trade with several tags counts under each).' : mis.length ? 'No tagged mistake has a net loss so far.' : 'No mistakes tagged yet.']);
    const emo = C.groupBy(trades, (t) => t.emoBefore || null, a.beCap).filter((g) => g.n >= MIN).sort((x, y) => x.avg - y.avg);
    answers.push(['Which emotions correlate with poor results?', emo.length >= 2 ? 'Worst average: ' + emo[0].key + ' (' + money(emo[0].avg, { sign: true }) + '/trade, n=' + emo[0].n + '). Best: ' + emo[emo.length - 1].key + ' (' + money(emo[emo.length - 1].avg, { sign: true }) + '/trade, n=' + emo[emo.length - 1].n + ').' : 'Needs at least 2 emotions with ' + MIN + '+ trades each (emotion before trade).']);
    const y = trades.filter((t) => t.followedPlan === 'yes'), n = trades.filter((t) => t.followedPlan === 'no'), avg = (l) => l.reduce((s, t) => s + C.netOf(t), 0) / l.length;
    answers.push(['Does rule-following improve performance?', y.length >= MIN && n.length >= MIN ? 'Plan followed: ' + money(avg(y), { sign: true }) + '/trade (n=' + y.length + ') vs plan broken: ' + money(avg(n), { sign: true }) + '/trade (n=' + n.length + ').' : 'Needs ' + MIN + '+ trades marked “followed” and ' + MIN + '+ marked “broke” (now ' + y.length + ' / ' + n.length + ').']);
    const sess = C.SESSIONS.map((s) => { const l = trades.filter((t) => t.session === s); const imp = l.filter((t) => (t.mistakes || []).some((m) => C.IMPULSIVE.includes(m))); return { s, n: l.length, imp: imp.length }; }).filter((x) => x.n >= MIN && x.imp > 0).sort((p, q) => q.imp / q.n - p.imp / p.n);
    answers.push(['Which sessions produce the most impulsive trades?', sess.length ? sess.slice(0, 3).map((x) => x.s + ': ' + pct(x.imp / x.n, 0) + ' (' + x.imp + '/' + x.n + ')').join(' · ') + ' — impulsive = revenge, FOMO, chased entry, overtrading tags.' : 'No session with ' + MIN + '+ trades has impulsive tags yet.']);
    const as = C.afterStreak(trades, a.beCap);
    answers.push(['Do I perform worse after a losing streak?', as.afterTwoLoss.n >= 3 && as.other.n >= MIN ? 'After 2+ losses: ' + money(as.afterTwoLoss.avg, { sign: true }) + '/trade (n=' + as.afterTwoLoss.n + ') vs otherwise: ' + money(as.other.avg, { sign: true }) + '/trade (n=' + as.other.n + ').' : 'Not enough trades after consecutive losses (' + as.afterTwoLoss.n + ' so far; need 3+).']);
    root.appendChild(h('div', { class: 'card' }, h('h3', {}, 'What your data says'), answers.map(([q, ans]) => h('div', { style: { padding: '10px 0', borderBottom: '1px solid var(--line)' } }, h('b', {}, q), h('div', { class: 'muted', style: { marginTop: '2px' } }, ans))), h('p', { class: 'note' }, 'These are correlations in your own journal, not proof of cause. Treat groups under ' + MIN + ' trades as anecdotes.')));
  };

  /* ---------- Insights ---------- */
  NM.pages.insights = function (root) {
    const a = NM.store.acct(), trades = NM.store.trades();
    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Insights'), h('p', {}, 'Rule-based patterns from your journal (no AI model is connected). Sample size shown on every card.'))));
    if (trades.length < 10) return root.appendChild(emptyState('💡', 'Insights unlock at 10 trades', 'You have ' + trades.length + ' trade' + (trades.length === 1 ? '' : 's') + '. Patterns from fewer trades are mostly noise, so none are shown yet.', '+ New Trade', () => NM.tradeForm.open()));
    const g = (fn) => C.groupBy(trades, fn, a.beCap).filter((r) => r.n >= MIN);
    const card = (title, big, text, n, tone) => h('div', { class: 'insight' }, h('h4', {}, title), h('div', { class: 'big ' + (tone || '') }, big), h('p', {}, text), h('p', { class: 'note' }, 'Sample: ' + n));
    const unavailable = (title, why) => h('div', { class: 'insight' }, h('h4', {}, title), h('div', { class: 'big muted' }, 'Not enough data'), h('p', {}, why));
    const best = (rows) => rows.slice().sort((x, y) => y.net - x.net)[0];
    const cards = [];
    const asset = g((t) => t.asset); cards.push(asset.length ? (() => { const r = best(asset); return card('Best-performing asset', r.key, money(r.net, { sign: true }) + ' net · ' + pct(r.winRate, 0) + ' win rate', r.n + ' trades', cls(r.net)); })() : unavailable('Best-performing asset', 'Needs an asset with ' + MIN + '+ trades.'));
    const ses = g((t) => t.session); cards.push(ses.length ? (() => { const r = best(ses); return card('Most profitable session', r.key, money(r.net, { sign: true }) + ' net · avg ' + money(r.avg, { sign: true }) + '/trade', r.n + ' trades', cls(r.net)); })() : unavailable('Most profitable session', 'Needs a session with ' + MIN + '+ trades.'));
    const set = g((t) => t.setup || null); cards.push(set.length ? (() => { const r = best(set); return card('Most effective strategy', r.key, 'Expectancy ' + money(r.avg, { sign: true }) + '/trade · PF ' + (r.pf == null ? '—' : r.pf === Infinity ? '∞' : r.pf.toFixed(2)), r.n + ' trades', cls(r.net)); })() : unavailable('Most effective strategy', 'Fill the Setup field and log ' + MIN + '+ trades per setup.'));
    const mis = C.groupBy(trades, (t) => (t.mistakes && t.mistakes.length ? t.mistakes : null), a.beCap).filter((r) => r.n >= 2).sort((x, y) => x.net - y.net);
    cards.push(mis.length && mis[0].net < 0 ? card('Most expensive mistake', mis[0].key, 'Trades with this tag lost ' + money(mis[0].net) + ' in total (avg ' + money(mis[0].avg) + ').', mis[0].n + ' trades', 'neg') : unavailable('Most expensive mistake', 'Needs a mistake tag used on 2+ trades that lost money overall.'));
    const wd = g((t) => WD[C.weekday(t.date)]); cards.push(wd.length ? (() => { const r = best(wd); return card('Best weekday', r.key, money(r.net, { sign: true }) + ' net · ' + pct(r.winRate, 0) + ' win rate', r.n + ' trades', cls(r.net)); })() : unavailable('Best weekday', 'Needs a weekday with ' + MIN + '+ trades.'));
    const as = C.afterStreak(trades, a.beCap);
    cards.push(as.afterWin.n >= MIN ? card('Average P&L after a win', money(as.afterWin.avg, { sign: true }), 'Average result of the trade taken right after a winning trade.', as.afterWin.n + ' trades', cls(as.afterWin.avg)) : unavailable('Average P&L after a win', 'Needs ' + MIN + '+ trades that directly follow a win.'));
    cards.push(as.afterLoss.n >= MIN ? card('Average P&L after a loss', money(as.afterLoss.avg, { sign: true }), 'Average result of the trade taken right after a losing trade.', as.afterLoss.n + ' trades', cls(as.afterLoss.avg)) : unavailable('Average P&L after a loss', 'Needs ' + MIN + '+ trades that directly follow a loss.'));
    const rated = trades.filter((t) => t.rating), hi = rated.filter((t) => C.RATINGS.indexOf(t.rating) >= 3), lo = rated.filter((t) => C.RATINGS.indexOf(t.rating) <= 1), av = (l) => l.reduce((s, t) => s + C.netOf(t), 0) / l.length;
    cards.push(hi.length >= 3 && lo.length >= 3 ? card('Rating vs profitability', 'A / A+: ' + money(av(hi), { sign: true }), 'vs C / C-: ' + money(av(lo), { sign: true }) + ' per trade. ' + (av(hi) > av(lo) ? 'Your self-ratings line up with results.' : 'Your self-ratings do not predict results — consider what you reward.'), hi.length + ' high-rated, ' + lo.length + ' low-rated trades', cls(av(hi) - av(lo))) : unavailable('Rating vs profitability', 'Needs 3+ trades rated A/A+ and 3+ rated C/C-.'));
    const ee = trades.filter((t) => (t.mistakes || []).includes('Early Exit')), noee = trades.filter((t) => !(t.mistakes || []).includes('Early Exit'));
    cards.push(ee.length >= 3 && noee.length >= MIN ? card('Do early exits reduce returns?', money(av(ee), { sign: true }), 'avg on “Early Exit” trades vs ' + money(av(noee), { sign: true }) + ' otherwise. ' + (av(ee) < av(noee) ? 'They average lower, but other factors may differ.' : 'They do not average lower in your data.'), ee.length + ' early exits, ' + noee.length + ' others', cls(av(ee) - av(noee))) : unavailable('Do early exits reduce returns?', 'Needs 3+ trades tagged “Early Exit”.'));
    root.appendChild(h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))' } }, cards));
    root.appendChild(h('p', { class: 'note' }, 'Insights describe patterns in past trades. Correlation is not causation, and groups under ' + MIN + ' trades are hidden.'));
  };

  /* ---------- News ---------- */
  const news = { tab: 'general', cache: {} };
  const LINKS = [['Forex Factory calendar', 'https://www.forexfactory.com/calendar'], ['Investing.com economic calendar', 'https://www.investing.com/economic-calendar/'], ['TradingEconomics calendar', 'https://tradingeconomics.com/calendar'], ['Kitco (gold & metals)', 'https://www.kitco.com/news/'], ['CoinDesk (crypto)', 'https://www.coindesk.com/'], ['Reuters markets', 'https://www.reuters.com/markets/'], ['NSE India', 'https://www.nseindia.com/'], ['Moneycontrol', 'https://www.moneycontrol.com/news/business/markets/']];
  const KW = { gold: /gold|silver|oil|crude|commodit|copper|opec|bullion/i, stocks: /stock|shares|nasdaq|s&p|dow|earnings|equity|equities|nifty|sensex/i };
  NM.pages.news = function (root) {
    const key = NM.S.settings.newsKey;
    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'News'), h('p', {}, 'Headlines come from a real news API only. Nothing here is invented.'))));
    const linkCard = h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', {}, 'Trusted market sources'), h('div', { class: 'chips' }, LINKS.map(([t, u]) => h('a', { class: 'chip', href: u, target: '_blank', rel: 'noopener noreferrer' }, t + ' ↗'))));
    const cal = h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', {}, 'Economic calendar — this week', h('span', { class: 'muted' }, 'source: faireconomy.media (Forex Factory data feed)')), h('div', { class: 'empty-sm' }, 'Loading…'));
    root.appendChild(cal);
    loadCalendar(cal);
    if (!key) {
      root.appendChild(h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', {}, 'Live headlines are not configured'), h('p', { class: 'muted', style: { marginTop: 0 } }, 'To show market, forex, crypto, gold and stock headlines, add a free Finnhub API key (no credit card; finnhub.io → Register → copy the API key). It is stored only in this browser and is not included in backups.'),
        h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, h('input', { id: 'newskey', placeholder: 'Paste Finnhub API key' }), h('button', { class: 'btn primary', onclick: () => { const v = document.getElementById('newskey').value.trim(); if (v) NM.store.saveSettings({ newsKey: v }); } }, 'Save key'))));
      return root.appendChild(linkCard);
    }
    const tabs = [['general', 'Market'], ['forex', 'Forex & Macro'], ['gold', 'Gold & Commodities'], ['crypto', 'Crypto'], ['stocks', 'Stocks']];
    root.appendChild(h('div', { class: 'row', style: { marginBottom: '12px', justifyContent: 'space-between' } }, h('div', { class: 'seg', style: { flexWrap: 'wrap' } }, tabs.map(([k, l]) => h('button', { class: news.tab === k ? 'on' : '', onclick: () => { news.tab = k; NM.refresh(); } }, l))), h('button', { class: 'btn sm ghost', onclick: () => NM.store.saveSettings({ newsKey: '' }) }, 'Remove API key')));
    const box = h('div', { class: 'card' }, h('div', { class: 'empty-sm' }, 'Loading headlines…')); root.appendChild(box); root.appendChild(h('div', { style: { height: '16px' } })); root.appendChild(linkCard);
    const endpoint = news.tab === 'forex' ? 'forex' : news.tab === 'crypto' ? 'crypto' : 'general';
    (async () => {
      try {
        let items = news.cache[endpoint];
        if (!items || Date.now() - items.t > 300000) { const r = await fetch('https://finnhub.io/api/v1/news?category=' + endpoint + '&token=' + encodeURIComponent(key)); if (r.status === 401 || r.status === 403) throw new Error('The API key was rejected'); if (!r.ok) throw new Error('News service returned ' + r.status); items = { t: Date.now(), d: await r.json() }; news.cache[endpoint] = items; }
        let list = items.d; if (KW[news.tab]) list = list.filter((x) => KW[news.tab].test((x.headline || '') + ' ' + (x.summary || '')));
        box.replaceChildren(list.length ? h('div', {}, list.slice(0, 30).map((x) => h('a', { class: 'news-item', href: x.url, target: '_blank', rel: 'noopener noreferrer' }, h('b', {}, x.headline), h('div', { class: 'muted', style: { fontSize: '12.5px', marginTop: '2px' } }, (x.source || '') + ' · ' + new Date(x.datetime * 1000).toLocaleString()), x.summary ? h('div', { class: 'muted', style: { marginTop: '4px', fontSize: '13px' } }, x.summary.slice(0, 220) + (x.summary.length > 220 ? '…' : '')) : null))) : h('div', { class: 'empty-sm' }, 'No matching headlines right now (the “' + news.tab + '” tab filters the general feed by keywords).'));
      } catch (e) { box.replaceChildren(h('div', { class: 'empty-sm' }, 'Could not load headlines: ' + (e.message || e) + '. Check your key and internet connection, or use the source links below.')); }
    })();
  };
  async function loadCalendar(card) {
    try {
      const r = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = (await r.json()).filter((e) => e.impact === 'High' || e.impact === 'Medium').slice(0, 60);
      if (!data.length) throw new Error('no events');
      card.querySelector('.empty-sm').replaceWith(h('div', { class: 'tbl-wrap', style: { border: 0, maxHeight: '360px', overflowY: 'auto' } }, h('table', { style: { minWidth: '560px' } }, h('thead', {}, h('tr', {}, ['When', 'Cur.', 'Event', 'Impact', 'Forecast', 'Previous'].map((x) => h('th', {}, x)))),
        h('tbody', {}, data.map((e) => h('tr', {}, h('td', {}, new Date(e.date).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })), h('td', {}, e.country), h('td', {}, e.title), h('td', {}, h('span', { class: 'badge ' + (e.impact === 'High' ? 'sell' : 'demo') }, e.impact)), h('td', {}, e.forecast || '—'), h('td', {}, e.previous || '—')))))));
    } catch (e) { const el = card.querySelector('.empty-sm'); if (el) el.replaceWith(h('div', { class: 'empty-sm' }, 'The calendar feed could not be loaded here (' + (e.message || e) + '). Open one of the calendars in “Trusted market sources” instead.')); }
  }
})();
