/* Settings & Account, multi-account management, demo data. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, money, fmtDate, icon, toast, confirmDialog, modal, uid } = NM.ui;
  const C = NM.calc;
  const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'AED'];
  const DATE_FORMATS = ['MMM D, YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];

  /* Fictional demo trades: deterministic pseudo-random so every load is identical. */
  function makeDemo() {
    let seed = 42; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const assets = [['XAUUSD', 'Commodities'], ['EURUSD', 'Forex'], ['NAS100', 'Indices'], ['BTCUSD', 'Crypto'], ['GBPUSD', 'Forex']], sessions = ['London', 'NY AM', 'NY AM', 'NY PM', 'Asian'], setups = ['Liquidity sweep', 'Breakout retest', 'Trend pullback'];
    const emos = ['Calm', 'Confident', 'Focused', 'Anxious', 'Frustrated', 'Greedy', 'Bored'], mis = ['FOMO Entry', 'Revenge Trade', 'Early Exit', 'Moved Stop', 'Overtrading'];
    const out = []; let d = C.addDays(NM.ui.today(), -75);
    for (; d <= NM.ui.today(); d = C.addDays(d, 1)) {
      const wd = C.weekday(d); if (wd === 0 || wd === 6) continue; const n = rnd() < 0.7 ? 1 + Math.floor(rnd() * 2) : 0;
      for (let i = 0; i < n; i++) {
        const a = assets[Math.floor(rnd() * assets.length)], win = rnd() < 0.52, risk = 100, rr = [1.5, 2, 2.5, 3][Math.floor(rnd() * 4)], bad = rnd() < 0.28, emo = emos[Math.floor(rnd() * emos.length)];
        const pnl = win ? Math.round(risk * rr * (0.7 + rnd() * 0.5)) : -Math.round(risk * (0.6 + rnd() * 0.45));
        out.push({ id: uid(), asset: a[0], category: a[1], direction: rnd() < 0.5 ? 'BUY' : 'SELL', date: d, entryTime: C.pad(8 + Math.floor(rnd() * 9)) + ':' + C.pad(Math.floor(rnd() * 60)), exitDate: '', exitTime: '', session: sessions[Math.floor(rnd() * sessions.length)],
          entryPrice: null, exitPrice: null, sl: null, tp: null, size: null, multiplier: null, risk: risk, plannedRR: rr, pnl: pnl, fees: 2, setup: setups[Math.floor(rnd() * setups.length)], rating: win ? ['B', 'A', 'A', 'A+'][Math.floor(rnd() * 4)] : ['C-', 'C', 'B'][Math.floor(rnd() * 3)],
          tags: [], mistakes: bad ? [mis[Math.floor(rnd() * mis.length)]] : [], emoBefore: emo, emoDuring: '', emoAfter: '', confidence: 3 + Math.floor(rnd() * 6), stress: 2 + Math.floor(rnd() * 7), focus: 3 + Math.floor(rnd() * 6), followedPlan: bad ? 'no' : 'yes', lessons: '', notes: 'Fictional demo trade', shots: [] });
      }
    }
    return out;
  }

  NM.settingsActions = {
    async loadDemo() {
      if (NM.S.accounts.some((a) => a.demo)) { const a = NM.S.accounts.find((x) => x.demo); await NM.store.switchAccount(a.id); return toast('Demo account is already loaded'); }
      await NM.store.addDemoAccount(makeDemo()); toast('Fictional demo account created — it is a separate account and can be deleted anytime.', 'success'); NM.go('dashboard');
    },
  };

  function section(title, ...kids) { return h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', { style: { color: 'var(--text)', fontSize: '16px', marginBottom: '16px' } }, title), ...kids); }

  NM.pages.settings = function (root) {
    const S = NM.S.settings, a = NM.store.acct(), trades = NM.store.trades();
    const d = { name: S.displayName, aname: a.name, cur: a.currency, bal: a.startBalance, be: a.beCap, risk: a.defaultRisk, ses: a.defaultSession, rs: S.ratingStyle, th: S.theme, df: S.dateFormat, tz: S.timezone };
    const err = h('div', { class: 'err neg', style: { minHeight: '18px' } });
    const num = (k, o) => h('input', Object.assign({ type: 'number', step: 'any', value: d[k], oninput: (e) => { d[k] = e.target.value; } }, o));
    const segBtns = (key, opts) => { const w = h('div', { class: 'grid g2' }); const draw = () => { w.innerHTML = ''; opts.forEach(([v, l]) => w.appendChild(h('button', { type: 'button', class: 'btn' + (d[key] === v ? ' accent' : ' ghost'), style: d[key] === v ? { background: 'var(--green-bg)' } : null, onclick: () => { d[key] = v; draw(); if (key === 'th') { document.documentElement.setAttribute('data-theme', v); } } }, l))); }; draw(); return w; };
    const beIn = num('be', { min: 0 }); const beChips = h('div', { class: 'chips', style: { marginTop: '8px' } }, [0, 10, 20, 35, 50].map((v) => h('button', { type: 'button', class: 'chip', onclick: () => { d.be = v; beIn.value = v; } }, '$' + v)));
    const startChanged = () => Number(d.bal) !== a.startBalance;

    root.appendChild(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Settings & Account'), h('p', {}, 'Active account: ' + a.name))));
    root.appendChild(section('⚙ Account settings',
      h('div', { class: 'grid g2' },
        h('div', { class: 'field' }, h('label', {}, 'Display name'), h('input', { value: d.name, oninput: (e) => { d.name = e.target.value; } })),
        h('div', { class: 'field' }, h('label', {}, 'Account name'), h('input', { value: d.aname, oninput: (e) => { d.aname = e.target.value; } })),
        h('div', { class: 'field' }, h('label', {}, 'Account currency'), h('select', { onchange: (e) => { d.cur = e.target.value; } }, CURRENCIES.map((c) => h('option', { selected: c === d.cur }, c))), h('span', { class: 'hint' }, 'Changes the symbol shown. Recorded amounts are not converted.')),
        h('div', { class: 'field' }, h('label', {}, 'Starting balance'), num('bal', { min: 0 }), h('span', { class: 'hint' }, 'Current balance = starting balance + net P&L of all trades (' + money(NM.acctStats(trades).balance) + ' now). Trades are never altered.')),
        h('div', { class: 'field' }, h('label', {}, 'Breakeven cap'), beIn, beChips, h('span', { class: 'hint' }, 'Trades with net P&L within ± this amount count as breakeven (not win/loss).')),
        h('div', { class: 'field' }, h('label', {}, 'Default risk % per trade'), num('risk', { min: 0, max: 100 })),
        h('div', { class: 'field' }, h('label', {}, 'Default session'), h('select', { onchange: (e) => { d.ses = e.target.value; } }, C.SESSIONS.map((c) => h('option', { selected: c === d.ses }, c)))),
        h('div', { class: 'field' }, h('label', {}, 'Date format'), h('select', { onchange: (e) => { d.df = e.target.value; } }, DATE_FORMATS.map((c) => h('option', { selected: c === d.df }, c)))),
        h('div', { class: 'field' }, h('label', {}, 'Timezone'), h('input', { value: d.tz, list: 'tzs', oninput: (e) => { d.tz = e.target.value; } }), h('datalist', { id: 'tzs' }, (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London']).map((z) => h('option', { value: z }))), h('span', { class: 'hint' }, 'Trade dates are stored as plain calendar dates, so they never shift with timezone.')),
        h('div', { class: 'field' }, h('label', {}, 'Rating style'), segBtns('rs', [['stars', '★ Stars'], ['grade', 'A+ Grades']])),
        h('div', { class: 'field' }, h('label', {}, 'Theme'), segBtns('th', [['dark', 'DARK'], ['light', 'LIGHT']]))),
      err, h('div', { class: 'form-actions' }, h('button', { class: 'btn ghost', onclick: () => NM.refresh() }, 'Cancel'),
        h('button', { class: 'btn primary', onclick: async () => {
          err.textContent = '';
          if (!d.name.trim()) return (err.textContent = 'Display name is required');
          if (!d.aname.trim()) return (err.textContent = 'Account name is required');
          const bal = Number(d.bal), be = Number(d.be), risk = Number(d.risk);
          if (d.bal === '' || isNaN(bal) || bal < 0) return (err.textContent = 'Starting balance must be 0 or more');
          if (d.be === '' || isNaN(be) || be < 0) return (err.textContent = 'Breakeven cap must be 0 or more');
          if (isNaN(risk) || risk < 0 || risk > 100) return (err.textContent = 'Default risk must be between 0 and 100');
          if (startChanged() && trades.length && !(await confirmDialog({ title: 'Change starting balance?', message: 'Your ' + trades.length + ' recorded trades stay exactly as they are. Only the starting balance changes: ' + money(a.startBalance) + ' → ' + money(bal) + '. Balance, return % and drawdown % will be recalculated.', confirmText: 'Change balance' }))) return;
          if (be !== a.beCap && trades.length) { /* informational only */ }
          await NM.store.saveAccount(Object.assign({}, a, { name: d.aname.trim(), currency: d.cur, startBalance: bal, beCap: be, defaultRisk: risk, defaultSession: d.ses }));
          await NM.store.saveSettings({ displayName: d.name.trim(), ratingStyle: d.rs, theme: d.th, dateFormat: d.df, timezone: d.tz || S.timezone });
          toast('Settings saved', 'success');
        } }, 'Save'))));

    // accounts
    root.appendChild(section('🗂 Trading accounts',
      NM.S.accounts.map((x) => { const s = NM.acctStats(NM.store.trades(x.id)); const active = x.id === a.id; return h('div', { class: 'rule' }, h('div', { class: 'txt' }, h('b', {}, x.name), x.demo ? h('span', { class: 'badge demo', style: { marginLeft: '8px' } }, 'DEMO · fictional') : null, active ? h('span', { class: 'badge buy', style: { marginLeft: '8px' } }, 'active') : null, h('div', { class: 'meta' }, x.currency + ' · start ' + money(x.startBalance) + ' · ' + s.n + ' trades · balance ' + money(s.balance))),
        h('div', { class: 'row', style: { gap: '6px' } }, active ? null : h('button', { class: 'btn sm', onclick: () => NM.store.switchAccount(x.id) }, 'Switch'),
          h('button', { class: 'btn sm danger', disabled: NM.S.accounts.length <= 1, title: NM.S.accounts.length <= 1 ? 'Keep at least one account' : '', onclick: async () => { if (await confirmDialog({ title: 'Delete account “' + x.name + '”?', message: 'This permanently deletes the account and its ' + s.n + ' trades. Export a backup first if you might need them.', confirmText: 'Delete account and trades', danger: true })) { await NM.store.deleteAccount(x.id); toast('Account deleted'); } } }, 'Delete'))); }),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn accent', onclick: () => newAccountDialog() }, icon('plus', 14), 'New account'), NM.S.accounts.some((x) => x.demo) ? null : h('button', { class: 'btn ghost', onclick: () => NM.settingsActions.loadDemo() }, 'Load fictional demo account')),
      h('p', { class: 'note' }, 'Each account has its own starting balance, trades and analytics. Demo data lives in its own account, so it can never mix with your real statistics.')));

    // data
    const lastBackup = S.lastBackup ? new Date(S.lastBackup).toLocaleString() : 'never';
    root.appendChild(section('💾 Data, backup & restore',
      h('p', { class: 'muted', style: { marginTop: 0 } }, 'Storage: ', h('b', {}, NM.DB.mode === 'indexeddb' ? 'IndexedDB in this browser' : NM.DB.mode), NM.persisted ? ' (persistent storage granted)' : '', '. Data stays on this device and is not cloud-synced. Last full backup: ', h('b', {}, lastBackup), '.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => NM.io.exportJSON() }, icon('download', 14), 'Download full backup (JSON)'), h('button', { class: 'btn', onclick: () => NM.io.exportCSV(NM.store.trades()) }, icon('download', 14), 'Export active account (CSV)'), h('button', { class: 'btn', onclick: () => NM.io.openRestore() }, icon('upload', 14), 'Restore from backup'), h('button', { class: 'btn', onclick: () => NM.io.openImport() }, icon('upload', 14), 'Import trades (CSV)')),
      h('p', { class: 'note' }, 'Clearing browser site data deletes the journal. Download a backup regularly and keep it somewhere safe (cloud drive, email to yourself).')));

    // security
    const pin = h('input', { type: 'password', placeholder: S.pinHash ? 'New passcode (leave blank to keep)' : 'Choose a passcode', autocomplete: 'new-password' });
    root.appendChild(section('🔒 Passcode lock (optional)', h('p', { class: 'muted', style: { marginTop: 0 } }, 'Makes “Logout” lock the journal and asks for the passcode on every open. This protects against casual access on a shared computer; it does not encrypt data stored in the browser.'),
      h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, pin, h('button', { class: 'btn primary', onclick: async () => { if (pin.value.length < 4) return toast('Use at least 4 characters', 'error'); await NM.store.saveSettings({ pinHash: await NM.hashPin(pin.value) }); toast('Passcode set', 'success'); } }, S.pinHash ? 'Change' : 'Set'), S.pinHash ? h('button', { class: 'btn danger', onclick: async () => { const s = Object.assign({}, NM.S.settings); delete s.pinHash; await NM.DB.put('meta', s); NM.S.settings = s; toast('Passcode removed'); NM.refresh(); } }, 'Remove') : null),
      h('p', { class: 'note' }, 'If you forget the passcode, clear site data for this site (this deletes the journal) — so keep a backup.')));

    root.appendChild(section('⚠ Danger zone', h('p', { class: 'muted', style: { marginTop: 0 } }, 'Delete every trade in the active account (' + trades.length + ').'), h('button', { class: 'btn danger', disabled: !trades.length, onclick: async () => { if (await confirmDialog({ title: 'Delete all trades in “' + a.name + '”?', message: 'This removes ' + trades.length + ' trades permanently. Download a backup first.', confirmText: 'Delete all trades', danger: true })) { await NM.store.deleteTrades(trades.map((t) => t.id)); toast('All trades deleted'); } } }, 'Delete all trades in this account')));
    root.appendChild(h('p', { class: 'note' }, 'Nish Markets · local-first trading journal · v1.0'));
  };

  function newAccountDialog() {
    const n = h('input', { placeholder: 'e.g. Prop firm 50k' }), b = h('input', { type: 'number', value: 10000, min: 0 }), c = h('select', {}, CURRENCIES.map((x) => h('option', { selected: x === NM.store.acct().currency }, x))), err = h('div', { class: 'err neg' });
    const body = h('div', { style: { paddingTop: '14px', display: 'grid', gap: '14px' } }, h('div', { class: 'field' }, h('label', {}, 'Account name'), n, err), h('div', { class: 'grid g2' }, h('div', { class: 'field' }, h('label', {}, 'Starting balance'), b), h('div', { class: 'field' }, h('label', {}, 'Currency'), c)),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Cancel'), h('button', { class: 'btn primary', onclick: async () => { if (!n.value.trim()) return (err.textContent = 'Name is required'); if (b.value === '' || Number(b.value) < 0) return (err.textContent = 'Balance must be 0 or more'); await NM.store.createAccount({ name: n.value.trim(), startBalance: Number(b.value), currency: c.value, beCap: NM.store.acct().beCap }); m.close(); toast('Account created and selected', 'success'); } }, 'Create')));
    const m = modal({ title: 'New trading account', size: 'sm', content: body }); setTimeout(() => n.focus(), 30);
  }
})();
