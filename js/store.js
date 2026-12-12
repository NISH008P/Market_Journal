/* Application state, persisted through NM.DB. Every write goes to storage first, then to memory. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { uid, ctx, toast } = NM.ui;

  const S = (NM.S = { settings: null, accounts: [], trades: [], rules: [], ruleLogs: [] });

  function defaultSettings() {
    let tz = 'UTC'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* ignore */ }
    return { id: 'settings', displayName: 'Nish Patel', theme: 'dark', ratingStyle: 'grade', dateFormat: 'MMM D, YYYY', timezone: tz,
      activeAccountId: null, sidebarCollapsed: false, customMistakes: [], customTags: [], newsKey: '', lastBackup: null, welcomed: false };
  }
  function newAccount(over) {
    return Object.assign({ id: uid(), name: 'Main Account', currency: 'USD', startBalance: 5000, beCap: 15, defaultRisk: 1, defaultSession: 'NY AM', demo: false, createdAt: Date.now() }, over || {});
  }

  async function load() {
    const [settings, accounts, trades, rules, ruleLogs] = await Promise.all(['meta', 'accounts', 'trades', 'rules', 'ruleLogs'].map((s) => NM.DB.all(s)));
    S.settings = Object.assign(defaultSettings(), settings.find((m) => m.id === 'settings') || {});
    S.accounts = accounts.sort((a, b) => a.createdAt - b.createdAt);
    S.trades = trades; S.rules = rules.sort((a, b) => a.order - b.order); S.ruleLogs = ruleLogs;
    if (!S.accounts.length) { const a = newAccount(); S.accounts.push(a); await NM.DB.put('accounts', a); }
    if (!S.accounts.find((a) => a.id === S.settings.activeAccountId)) { S.settings.activeAccountId = S.accounts[0].id; }
    await NM.DB.put('meta', S.settings);
    applyContext();
  }

  const acct = () => S.accounts.find((a) => a.id === S.settings.activeAccountId) || S.accounts[0];
  const trades = (accountId) => S.trades.filter((t) => t.accountId === (accountId || acct().id));

  function applyContext() {
    ctx.currency = acct().currency; ctx.dateFormat = S.settings.dateFormat;
    document.documentElement.setAttribute('data-theme', S.settings.theme === 'light' ? 'light' : 'dark');
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = S.settings.theme === 'light' ? '#f6f6f9' : '#09090b';
  }

  async function guard(fn, msg) {
    try { return await fn(); } catch (e) { console.error(e); toast((msg || 'Could not save') + ': ' + (e && e.message ? e.message : e) + '. Your data was not changed.', 'error'); throw e; }
  }
  const refresh = () => { applyContext(); if (NM.refresh) NM.refresh(); };

  async function saveSettings(patch) {
    const next = Object.assign({}, S.settings, patch);
    await guard(() => NM.DB.put('meta', next));
    S.settings = next; refresh();
  }
  async function saveAccount(a) {
    await guard(() => NM.DB.put('accounts', a));
    const i = S.accounts.findIndex((x) => x.id === a.id);
    if (i >= 0) S.accounts[i] = a; else S.accounts.push(a);
    refresh();
  }
  async function createAccount(over) {
    const a = newAccount(Object.assign({ name: 'New Account', startBalance: 0, demo: false }, over));
    await saveAccount(a); await saveSettings({ activeAccountId: a.id }); return a;
  }
  async function deleteAccount(id) {
    if (S.accounts.length <= 1) throw new Error('You need at least one account');
    const ids = S.trades.filter((t) => t.accountId === id).map((t) => t.id);
    await guard(async () => { await NM.DB.delMany('trades', ids); await NM.DB.del('accounts', id); });
    S.trades = S.trades.filter((t) => t.accountId !== id);
    S.accounts = S.accounts.filter((a) => a.id !== id);
    if (S.settings.activeAccountId === id) await saveSettings({ activeAccountId: S.accounts[0].id }); else refresh();
  }
  async function switchAccount(id) { await saveSettings({ activeAccountId: id }); }

  async function saveTrade(t) {
    t.updatedAt = Date.now(); if (!t.createdAt) t.createdAt = t.updatedAt;
    await guard(() => NM.DB.put('trades', t));
    const i = S.trades.findIndex((x) => x.id === t.id);
    if (i >= 0) S.trades[i] = t; else S.trades.push(t);
    refresh(); return t;
  }
  async function saveTrades(list) {
    const now = Date.now(); list.forEach((t, i) => { t.updatedAt = now; if (!t.createdAt) t.createdAt = now + i; });
    await guard(() => NM.DB.putMany('trades', list));
    list.forEach((t) => { const i = S.trades.findIndex((x) => x.id === t.id); if (i >= 0) S.trades[i] = t; else S.trades.push(t); });
    refresh();
  }
  async function deleteTrade(id) {
    await guard(() => NM.DB.del('trades', id));
    S.trades = S.trades.filter((t) => t.id !== id); refresh();
  }
  async function deleteTrades(ids) {
    await guard(() => NM.DB.delMany('trades', ids));
    const set = new Set(ids); S.trades = S.trades.filter((t) => !set.has(t.id)); refresh();
  }

  async function saveRule(r) {
    await guard(() => NM.DB.put('rules', r));
    const i = S.rules.findIndex((x) => x.id === r.id);
    if (i >= 0) S.rules[i] = r; else S.rules.push(r);
    S.rules.sort((a, b) => a.order - b.order); refresh();
  }
  async function saveRules(list) {
    await guard(() => NM.DB.putMany('rules', list));
    list.forEach((r) => { const i = S.rules.findIndex((x) => x.id === r.id); if (i >= 0) S.rules[i] = r; else S.rules.push(r); });
    S.rules.sort((a, b) => a.order - b.order); refresh();
  }
  async function deleteRule(id) {
    const logIds = S.ruleLogs.filter((l) => l.ruleId === id).map((l) => l.id);
    await guard(async () => { await NM.DB.del('rules', id); await NM.DB.delMany('ruleLogs', logIds); });
    S.rules = S.rules.filter((r) => r.id !== id); S.ruleLogs = S.ruleLogs.filter((l) => l.ruleId !== id); refresh();
  }
  async function setRuleLog(date, ruleId, status) {
    const id = date + '|' + ruleId;
    if (!status) {
      await guard(() => NM.DB.del('ruleLogs', id)); S.ruleLogs = S.ruleLogs.filter((l) => l.id !== id);
    } else {
      const l = { id, date, ruleId, status };
      await guard(() => NM.DB.put('ruleLogs', l));
      const i = S.ruleLogs.findIndex((x) => x.id === id); if (i >= 0) S.ruleLogs[i] = l; else S.ruleLogs.push(l);
    }
    refresh();
  }

  /* Full snapshot used by backup / restore */
  function snapshot() {
    const settings = Object.assign({}, S.settings); delete settings.newsKey; // never put API keys into backup files
    return { app: 'nish-markets', version: 1, exportedAt: new Date().toISOString(), settings, accounts: S.accounts, trades: S.trades, rules: S.rules, ruleLogs: S.ruleLogs };
  }
  async function restore(data, mode) {
    // mode: 'replace' wipes everything first; 'merge' keeps existing and overwrites records with the same id
    await guard(async () => {
      if (mode === 'replace') for (const s of ['accounts', 'trades', 'rules', 'ruleLogs']) await NM.DB.clear(s);
      await NM.DB.putMany('accounts', data.accounts || []);
      await NM.DB.putMany('trades', data.trades || []);
      await NM.DB.putMany('rules', data.rules || []);
      await NM.DB.putMany('ruleLogs', data.ruleLogs || []);
      if (data.settings && mode === 'replace') await NM.DB.put('meta', Object.assign({}, S.settings, data.settings, { id: 'settings', newsKey: S.settings.newsKey }));
    }, 'Restore failed');
    await load(); refresh();
  }

  async function addDemoAccount(demoTrades) {
    const a = newAccount({ name: 'Demo (fictional data)', startBalance: 10000, beCap: 10, demo: true });
    demoTrades.forEach((t) => { t.accountId = a.id; t.demo = true; });
    await guard(async () => { await NM.DB.put('accounts', a); await NM.DB.putMany('trades', demoTrades); });
    S.accounts.push(a); S.trades.push(...demoTrades);
    await saveSettings({ activeAccountId: a.id });
  }

  NM.store = { load, acct, trades, applyContext, saveSettings, saveAccount, createAccount, deleteAccount, switchAccount, saveTrade, saveTrades, deleteTrade, deleteTrades,
    saveRule, saveRules, deleteRule, setRuleLog, snapshot, restore, addDemoAccount, newAccount, defaultSettings };
})();
