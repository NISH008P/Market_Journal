/* Trading Rules: daily check-in, history, manage. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, esc, pct, fmtDate, today, icon, toast, confirmDialog, emptyState, uid, modal } = NM.ui;
  const C = NM.calc;
  const st = { tab: 'today', date: null };
  const CATS = ['Risk', 'Entry', 'Exit', 'Psychology', 'Session', 'General'];
  const SUGGESTED = [['Never enter a trade without a stop loss', 'Risk', 5], ['Risk no more than my per-trade limit', 'Risk', 5], ['Wait for full setup confirmation before entering', 'Entry', 3], ['No revenge trading after a loss', 'Psychology', 5], ['Only trade my planned session', 'Session', 2], ['Never move my stop loss further away', 'Exit', 4]];

  async function addRule(text, category, weight) {
    const order = NM.S.rules.reduce((m, r) => Math.max(m, r.order), 0) + 1;
    await NM.store.saveRule({ id: uid(), text: text.trim(), category: category || 'General', weight: Number(weight) || 1, order: order, createdAt: Date.now() });
  }
  function ruleDialog(rule) {
    const t = h('input', { value: rule ? rule.text : '', placeholder: 'e.g. Never risk more than 1% per trade' }); const c = h('select', {}, CATS.map((x) => h('option', { selected: rule && rule.category === x }, x))); const w = h('select', {}, [1, 2, 3, 4, 5].map((x) => h('option', { value: x, selected: (rule ? rule.weight : 1) === x }, x + (x === 1 ? ' (normal)' : x === 5 ? ' (critical)' : ''))));
    const err = h('div', { class: 'err neg' });
    const body = h('div', { style: { paddingTop: '14px', display: 'grid', gap: '14px' } }, h('div', { class: 'field' }, h('label', {}, 'Rule'), t, err), h('div', { class: 'grid g2' }, h('div', { class: 'field' }, h('label', {}, 'Category'), c), h('div', { class: 'field' }, h('label', {}, 'Importance weight'), w)),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Cancel'), h('button', { class: 'btn primary', onclick: async () => { if (!t.value.trim()) { err.textContent = 'Write the rule first'; return; } if (rule) await NM.store.saveRule(Object.assign({}, rule, { text: t.value.trim(), category: c.value, weight: Number(w.value) })); else await addRule(t.value, c.value, w.value); m.close(); toast(rule ? 'Rule updated' : 'Rule added', 'success'); } }, rule ? 'Save' : 'Add rule')));
    const m = modal({ title: rule ? 'Edit rule' : 'Add rule', size: 'sm', content: body }); setTimeout(() => t.focus(), 30);
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') body.querySelector('.btn.primary').click(); });
  }
  async function move(rule, dir) {
    const list = NM.S.rules.slice(); const i = list.findIndex((r) => r.id === rule.id), j = i + dir; if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; list.forEach((r, k) => { r.order = k + 1; }); await NM.store.saveRules(list);
  }

  NM.pages.rules = function (root) {
    const rules = NM.S.rules, logs = NM.S.ruleLogs; const t0 = today(); if (!st.date) st.date = t0;
    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Trading Rules'), h('p', {}, rules.length + ' rule' + (rules.length === 1 ? '' : 's') + ' · ' + fmtDate(st.date))),
      h('div', { class: 'seg' }, [['today', '📋 Today'], ['history', '📆 History'], ['manage', '⚙ Manage']].map(([k, l]) => h('button', { class: st.tab === k ? 'on' : '', onclick: () => { st.tab = k; NM.refresh(); } }, l)))));
    if (!rules.length) {
      root.appendChild(emptyState('📋', 'No rules yet', 'Add your trading rules first, then use this page for your daily check-in.', '+ Add Rules', () => ruleDialog()));
      root.appendChild(h('div', { style: { textAlign: 'center', marginTop: '14px' } }, h('button', { class: 'btn', onclick: async () => { for (const s of SUGGESTED) await addRule(s[0], s[1], s[2]); toast('Suggested rules added — edit or delete them freely', 'success'); } }, 'Add 6 suggested starter rules')));
      return;
    }
    if (st.tab === 'manage') return manage(root, rules);
    if (st.tab === 'history') return history(root, rules, logs);
    today_(root, rules, logs);
  };

  function today_(root, rules, logs) {
    const d = st.date, map = {}; logs.filter((l) => l.date === d).forEach((l) => { map[l.ruleId] = l.status; });
    const comp = C.compliance(rules, logs, [d]), ws = C.weekStart(d), wk = C.compliance(rules, logs, [0, 1, 2, 3, 4, 5, 6].map((i) => C.addDays(ws, i)));
    const S = NM.stat, answered = rules.filter((r) => map[r.id]).length;
    root.appendChild(h('div', { class: 'row', style: { marginBottom: '14px' } }, h('button', { class: 'icon-btn', 'aria-label': 'Previous day', onclick: () => { st.date = C.addDays(d, -1); NM.refresh(); } }, icon('chevL', 16)), h('input', { type: 'date', style: { width: 'auto' }, value: d, max: today(), onchange: (e) => { if (e.target.value) { st.date = e.target.value; NM.refresh(); } } }), h('button', { class: 'icon-btn', 'aria-label': 'Next day', onclick: () => { st.date = C.addDays(d, 1); NM.refresh(); } }, icon('chevR', 16)), h('button', { class: 'btn sm', onclick: () => { st.date = today(); NM.refresh(); } }, 'Today'),
      h('span', { class: 'spacer' }), h('button', { class: 'btn sm', onclick: async () => { for (const r of rules) if (!map[r.id]) await NM.store.setRuleLog(d, r.id, 'followed'); toast('Unanswered rules marked as followed'); } }, 'Mark all remaining followed'), h('button', { class: 'btn sm ghost', onclick: async () => { for (const r of rules) await NM.store.setRuleLog(d, r.id, null); } }, 'Reset day')));
    root.appendChild(h('div', { class: 'stats' }, S('Rules followed', String(comp.followed), 'of ' + rules.length + ' today', comp.followed ? 'pos' : ''), S('Violations', String(comp.broken), '', comp.broken ? 'neg' : ''), S('Daily discipline', comp.pct == null ? 'n/a' : pct(comp.pct, 0), comp.pct == null ? 'answer at least one rule' : 'weighted by importance', comp.pct == null ? '' : comp.pct >= 0.8 ? 'pos' : comp.pct >= 0.5 ? 'warn' : 'neg'), S('Weekly compliance', wk.pct == null ? 'n/a' : pct(wk.pct, 0), 'week of ' + fmtDate(ws))));
    rules.forEach((r) => {
      const btn = (k, cls, label) => h('button', { class: cls + (map[r.id] === k ? ' on' : ''), onclick: () => NM.store.setRuleLog(d, r.id, map[r.id] === k ? null : k) }, label);
      root.appendChild(h('div', { class: 'rule' }, h('div', { class: 'txt' }, h('div', {}, r.text), h('div', { class: 'meta' }, r.category + (r.weight > 1 ? ' · weight ' + r.weight : ''))), h('div', { class: 'tri' }, btn('followed', 'f', '✓ Followed'), btn('broken', 'b', '✗ Broken'), btn('na', 'n', 'N/A'))));
    });
    root.appendChild(h('p', { class: 'note' }, answered + ' of ' + rules.length + ' answered. Not-applicable and unanswered rules are excluded from the percentage.'));
  }

  function history(root, rules, logs) {
    const days = []; for (let i = 29; i >= 0; i--) days.push(C.addDays(today(), -i));
    const rows = days.map((d) => ({ d, c: C.compliance(rules, logs, [d]) })), logged = rows.filter((r) => r.c.pct != null);
    if (!logged.length) return root.appendChild(emptyState('📆', 'No check-ins yet', 'Mark your rules on the Today tab. Compliance history appears here.', 'Go to Today', () => { st.tab = 'today'; NM.refresh(); }));
    const ch = h('div'), avg = logged.reduce((s, r) => s + r.c.pct, 0) / logged.length;
    root.appendChild(h('div', { class: 'stats' }, NM.stat('30-day compliance', pct(avg, 0), logged.length + ' days logged'), NM.stat('Rule violations (30d)', String(rows.reduce((s, r) => s + r.c.broken, 0)), '', 'neg'), NM.stat('Perfect days', String(logged.filter((r) => r.c.pct === 1).length), 'of ' + logged.length + ' logged', 'pos')));
    root.appendChild(h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', {}, 'Daily compliance, last 30 days (%)'), ch));
    NM.charts.bars(ch, { points: logged.map((r) => ({ label: fmtDate(r.d), short: r.d.slice(5), value: Math.round(r.c.pct * 100), extra: r.c.followed + ' followed, ' + r.c.broken + ' broken' })), fmt: (v) => v + '%', title: 'Compliance' });
    const wk = {}; rows.forEach((r) => { const k = C.weekStart(r.d); (wk[k] = wk[k] || []).push(r.d); });
    root.appendChild(h('div', { class: 'card' }, h('h3', {}, 'Weekly compliance'), Object.keys(wk).sort().reverse().map((k) => { const c = C.compliance(rules, logs, [0, 1, 2, 3, 4, 5, 6].map((i) => C.addDays(k, i))); return h('div', { class: 'row', style: { justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--line)' } }, h('span', {}, 'Week of ' + fmtDate(k)), h('span', { class: 'muted' }, c.followed + ' followed · ' + c.broken + ' broken'), h('b', {}, c.pct == null ? 'n/a' : pct(c.pct, 0))); })));
    const viol = {}; logs.forEach((l) => { if (l.status === 'broken') viol[l.ruleId] = (viol[l.ruleId] || 0) + 1; });
    const top = rules.filter((r) => viol[r.id]).sort((a, b) => viol[b.id] - viol[a.id]).slice(0, 5);
    if (top.length) root.appendChild(h('div', { class: 'card', style: { marginTop: '16px' } }, h('h3', {}, 'Most-broken rules (all time)'), top.map((r) => h('div', { class: 'row', style: { justifyContent: 'space-between', padding: '6px 0' } }, h('span', {}, r.text), h('b', { class: 'neg' }, viol[r.id] + '×')))));
  }

  function manage(root, rules) {
    root.appendChild(h('div', { class: 'row', style: { marginBottom: '14px' } }, h('button', { class: 'btn primary', onclick: () => ruleDialog() }, icon('plus', 14), 'Add rule')));
    rules.forEach((r, i) => root.appendChild(h('div', { class: 'rule' }, h('div', { class: 'txt' }, h('div', {}, r.text), h('div', { class: 'meta' }, r.category + ' · weight ' + r.weight)),
      h('div', { class: 'row', style: { gap: '6px', flexWrap: 'nowrap' } }, h('button', { class: 'icon-btn', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: () => move(r, -1) }, icon('up', 15)), h('button', { class: 'icon-btn', title: 'Move down', 'aria-label': 'Move down', disabled: i === rules.length - 1, onclick: () => move(r, 1) }, icon('down', 15)),
        h('button', { class: 'icon-btn', title: 'Edit', 'aria-label': 'Edit rule', onclick: () => ruleDialog(r) }, icon('edit', 15)),
        h('button', { class: 'icon-btn del', title: 'Delete', 'aria-label': 'Delete rule', onclick: async () => { if (await confirmDialog({ title: 'Delete rule?', message: 'Delete “' + r.text + '” and its check-in history?', confirmText: 'Delete', danger: true })) { await NM.store.deleteRule(r.id); toast('Rule deleted'); } } }, icon('trash', 15))))));
  }
})();
