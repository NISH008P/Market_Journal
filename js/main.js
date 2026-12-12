/* App shell: sidebar, top bar, router, lock screen, bootstrap. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, $, icon, money, pct, fmtDate, today, toast, MONTHS } = NM.ui;
  NM.pages = NM.pages || {};

  const NAV = [
    ['dashboard', 'Dashboard', 'dashboard'], ['tradelog', 'Trade Log', 'log'], ['analytics', 'Analytics', 'analytics'], ['calendar', 'Calendar', 'calendar'],
    ['psychology', 'Psychology', 'psychology'], ['insights', 'Insights', 'insights'], ['news', 'News', 'news'], ['rules', 'Rules', 'rules'],
  ];
  const TITLES = { dashboard: 'Dashboard', tradelog: 'Trade Log', analytics: 'Analytics', calendar: 'Calendar', psychology: 'Psychology', insights: 'Insights', news: 'News', rules: 'Rules', settings: 'Settings & Account' };
  let current = 'dashboard', mobileOpen = false, menuOpen = false;

  const route = () => { const r = (location.hash || '').replace(/^#\/?/, '').split('?')[0]; return TITLES[r] ? r : 'dashboard'; };
  const go = (r) => { if (location.hash === '#/' + r) render(); else location.hash = '#/' + r; };
  NM.go = go;

  function longToday() { const d = new Date(); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(); }

  function sidebar() {
    const S = NM.S, a = NM.store.acct();
    const st = NM.calc.stats(NM.store.trades(), { startBal: a.startBalance, beCap: a.beCap });
    const item = (r, label, ic) => h('button', { class: 'nav-item' + (current === r ? ' active' : ''), title: label, onclick: () => { mobileOpen = false; go(r); } }, icon(ic, 20), h('span', { class: 't' }, label));
    const menu = menuOpen ? h('div', { class: 'menu', onclick: (e) => e.stopPropagation() },
      NM.S.accounts.map((x) => h('button', { class: x.id === a.id ? 'on' : '', onclick: async () => { menuOpen = false; await NM.store.switchAccount(x.id); toast('Switched to ' + x.name); } }, h('span', {}, x.name + (x.demo ? ' (demo)' : '')), x.id === a.id ? icon('check', 14) : null)),
      h('hr'), h('button', { onclick: () => { menuOpen = false; go('settings'); render(); } }, 'Manage accounts…')) : null;
    return h('aside', { class: 'sidebar' },
      h('div', { class: 'brand' }, h('div', { class: 'logo' }, 'NISH', h('small', {}, 'MARKETS'))),
      h('nav', { class: 'nav' }, h('div', { class: 'nav-label' }, 'NAVIGATION'), NAV.map((n) => item(n[0], n[1], n[2])),
        h('div', { class: 'nav-label', style: { marginTop: '22px' } }, 'SETTINGS'), item('settings', 'Settings & Account', 'settings'),
        h('button', { class: 'nav-item logout', onclick: logout }, icon('logout', 20), h('span', { class: 't' }, 'Logout'))),
      h('div', { class: 'acct', onclick: (e) => { e.stopPropagation(); menuOpen = !menuOpen; render(); } }, menu,
        h('div', { class: 'avatar' }, (S.settings.displayName || 'N').trim().charAt(0).toUpperCase()),
        h('div', { class: 'acct-meta' }, h('div', { class: 'acct-name' }, S.settings.displayName),
          h('div', { class: 'acct-bal' }, h('b', { class: st.net >= 0 ? 'pos' : 'neg' }, money(st.balance, { dec: 0 })), ' ', h('span', { class: 'muted' }, '(' + (st.returnPct == null ? '0.00%' : pct(st.returnPct, 2, true)) + ')')),
          h('div', { class: 'acct-sub' }, h('i', { class: 'dot' }), a.name)),
        h('span', { class: 'acct-caret muted' }, icon('up', 14))));
  }

  function topbar() {
    return h('header', { class: 'topbar' },
      h('button', { class: 'burger', 'aria-label': 'Toggle sidebar', onclick: () => { if (window.innerWidth <= 860) mobileOpen = !mobileOpen; else NM.store.saveSettings({ sidebarCollapsed: !NM.S.settings.sidebarCollapsed }); render(); } }, icon('menu', 20)),
      h('div', { class: 'top-title' }, h('h2', {}, TITLES[current]), h('small', {}, longToday())),
      h('div', { class: 'spacer' }), h('div', { class: 'who hide-m' }, NM.S.settings.displayName),
      h('div', { class: 'spacer hide-m' }),
      h('button', { class: 'pill hide-m', onclick: () => NM.io.openImport() }, icon('upload', 16), 'Import', h('span', { class: 'tag-code' }, 'CSV · MT5 · Tradovate')),
      h('button', { class: 'btn', onclick: () => NM.tradeForm.open() }, icon('plus', 16), 'New Trade'));
  }

  function render() {
    if (!NM.S.settings) return;
    current = route();
    const app = $('#app');
    const shell = h('div', { class: 'shell' + (NM.S.settings.sidebarCollapsed ? ' collapsed' : '') + (mobileOpen ? ' open' : '') },
      sidebar(), h('div', { class: 'scrim', onclick: () => { mobileOpen = false; render(); } }),
      h('div', { class: 'main' }, topbar(), h('main', { class: 'page', id: 'page' })));
    const scroll = window.scrollY;
    app.replaceChildren(shell);
    const page = $('#page');
    try { NM.pages[current](page); }
    catch (e) { console.error(e); page.appendChild(h('div', { class: 'empty' }, h('div', { class: 'empty-ico' }, '⚠️'), h('h4', {}, 'This page failed to render'), h('p', {}, String(e && e.message || e)))); }
    window.scrollTo(0, scroll);
    document.title = TITLES[current] + ' — Nish Markets';
  }
  NM.refresh = () => { try { render(); } catch (e) { console.error(e); } };
  document.addEventListener('click', () => { if (menuOpen) { menuOpen = false; render(); } });
  window.addEventListener('hashchange', () => { mobileOpen = false; window.scrollTo(0, 0); render(); });

  /* ---------- lock screen / logout ---------- */
  async function sha(text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nish-markets:' + text)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join(''); }
  NM.hashPin = sha;
  function lockScreen() {
    return new Promise((resolve) => {
      const err = h('div', { class: 'err neg', style: { minHeight: '18px', marginTop: '8px' } });
      const input = h('input', { type: 'password', placeholder: 'Passcode', autofocus: true, onkeydown: (e) => { if (e.key === 'Enter') try_(); } });
      const try_ = async () => { if ((await sha(input.value)) === NM.S.settings.pinHash) { box.remove(); resolve(); } else { err.textContent = 'Incorrect passcode'; input.value = ''; } };
      const box = h('div', { class: 'boot', style: { zIndex: 500 } }, h('div', { class: 'card', style: { width: 'min(360px,90vw)', textAlign: 'center' } },
        h('div', { class: 'logo', style: { display: 'inline-block', marginBottom: '16px' } }, 'NISH', h('small', {}, 'MARKETS')), h('p', { class: 'muted' }, 'Journal locked'), input, err,
        h('button', { class: 'btn primary', style: { width: '100%', marginTop: '10px' }, onclick: try_ }, 'Unlock')));
      document.body.appendChild(box); setTimeout(() => input.focus(), 30);
    });
  }
  async function logout() {
    if (NM.S.settings.pinHash) { await lockScreen(); return; }
    const ok = await NM.ui.confirmDialog({ title: 'Logout', message: 'Nish Markets runs fully on this device, so there is no online account to sign out of. Your data stays saved in this browser. To make Logout lock the journal, set a passcode in Settings & Account.', confirmText: 'Open settings', cancelText: 'Close' });
    if (ok) go('settings');
  }
  NM.lock = lockScreen;

  /* ---------- boot ---------- */
  async function boot() {
    try {
      await NM.DB.init(); await NM.store.load();
      const boot = $('#boot'); const app = $('#app'); app.hidden = false;
      if (NM.S.settings.pinHash) { boot.remove(); await lockScreen(); } else boot.remove();
      render();
      if (NM.DB.mode !== 'indexeddb') toast('Browser storage is limited (' + NM.DB.mode + '). Export backups often.', 'error');
      if (!NM.S.settings.welcomed && !NM.S.trades.length) { NM.S.settings.welcomed = true; NM.DB.put('meta', NM.S.settings); }
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
    } catch (e) {
      console.error(e);
      $('#boot').innerHTML = '<div class="boot-box" style="flex-direction:column;max-width:480px;text-align:center"><b style="color:#ef4444">Could not start Nish Markets</b><span>' + NM.ui.esc(e && e.message || e) + '</span><span class="muted">Your data was not modified. Try reloading, or allow site data in your browser.</span></div>';
    }
  }
  boot();
})();
