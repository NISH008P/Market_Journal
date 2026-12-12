/* DOM helpers, formatters, modal / toast / confirm. */
(function () {
  const NM = (window.NM = window.NM || {});
  NM.pages = NM.pages || {};

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    const props = ['value', 'checked', 'disabled', 'selected', 'readOnly', 'indeterminate'];
    let deferredValue;
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') deferredValue = v;
      else if (props.includes(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    kids.forEach(add);
    if (deferredValue !== undefined) el.value = deferredValue;
    return el;
  }
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

  /* ---------- formatting ---------- */
  const ctx = { currency: 'USD', dateFormat: 'MMM D, YYYY' };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const symbols = { USD: '$', INR: '₹', EUR: '€', GBP: '£', JPY: '¥', AUD: 'A$', CAD: 'C$', CHF: 'CHF ', AED: 'AED ' };
  function money(v, opts) {
    if (v == null || !isFinite(v)) return '—';
    opts = opts || {};
    const sym = symbols[ctx.currency] || ctx.currency + ' ';
    const abs = Math.abs(v);
    const dec = opts.dec != null ? opts.dec : abs >= 1000 ? 0 : 2;
    const loc = ctx.currency === 'INR' ? 'en-IN' : 'en-US';
    const body = abs.toLocaleString(loc, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const sign = v < 0 ? '-' : opts.sign && v > 0 ? '+' : '';
    return sign + sym + body;
  }
  const pct = (v, dec, sign) => (v == null || !isFinite(v) ? '—' : (sign && v > 0 ? '+' : '') + (v * 100).toFixed(dec == null ? 1 : dec) + '%');
  const fnum = (v, dec) => (v == null ? '—' : v === Infinity ? '∞' : Number(v).toFixed(dec == null ? 2 : dec));
  const rfmt = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2) + 'R');
  function fmtDate(s, long) {
    if (!s) return '—';
    const [y, m, d] = s.split('-').map(Number);
    switch (ctx.dateFormat) {
      case 'YYYY-MM-DD': return s;
      case 'DD/MM/YYYY': return String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0') + '/' + y;
      case 'MM/DD/YYYY': return String(m).padStart(2, '0') + '/' + String(d).padStart(2, '0') + '/' + y;
      default: return MONTHS[m - 1] + ' ' + d + ', ' + y;
    }
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const cls = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

  /* ---------- icons ---------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    log: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    analytics: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    psychology: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
    insights: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    news: '<path d="M4 5h13a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2z"/><path d="M19 9h2v8a2 2 0 0 1-2 2M8 9h7M8 13h7M8 16h4"/>',
    rules: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5M4 20h16"/>', download: '<path d="M12 4v12m0 0 5-5m-5 5-5-5M4 20h16"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', menu: '<path d="M4 7h16M4 12h10M4 17h16"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', check: '<path d="m5 12 5 5 9-10"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  };
  function icon(name, size) {
    const s = size || 18;
    const span = document.createElement('span');
    span.className = 'ico';
    span.innerHTML = '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (P[name] || '') + '</svg>';
    return span;
  }

  /* ---------- toast ---------- */
  function toast(msg, type) {
    const root = $('#toast-root');
    const el = h('div', { class: 'toast ' + (type || 'info') }, msg);
    root.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, type === 'error' ? 6000 : 3000);
  }

  /* ---------- modal ---------- */
  const stack = [];
  function modal(opts) {
    const root = $('#modal-root');
    const body = h('div', { class: 'modal-body' });
    const close = () => {
      const i = stack.indexOf(api);
      if (i >= 0) stack.splice(i, 1);
      overlay.remove();
      if (!stack.length) document.body.classList.remove('noscroll');
      if (opts.onClose) opts.onClose();
    };
    const box = h('div', { class: 'modal ' + (opts.size || ''), role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'modal-head' }, h('h3', {}, opts.title || ''), h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: () => api.close() }, icon('x', 16))),
      body);
    const overlay = h('div', { class: 'overlay', onmousedown: (e) => { if (e.target === overlay && !opts.sticky) api.close(); } }, box);
    const api = { el: box, body, close };
    if (opts.content) body.appendChild(opts.content);
    root.appendChild(overlay);
    stack.push(api);
    document.body.classList.add('noscroll');
    return api;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) { const top = stack[stack.length - 1]; if (!top.sticky) top.close(); } });

  function confirmDialog(opts) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (done) return; done = true; m.close(); resolve(v); };
      const content = h('div', {},
        h('p', { class: 'confirm-text' }, opts.message),
        h('div', { class: 'form-actions' },
          h('button', { class: 'btn ghost', onclick: () => finish(false) }, opts.cancelText || 'Cancel'),
          h('button', { class: 'btn ' + (opts.danger ? 'danger' : 'primary'), onclick: () => finish(true) }, opts.confirmText || 'Confirm')));
      const m = modal({ title: opts.title || 'Are you sure?', size: 'sm', content: content, onClose: () => { if (!done) { done = true; resolve(false); } } });
    });
  }

  function emptyState(iconTxt, title, text, actionLabel, onAction) {
    return h('div', { class: 'empty' }, h('div', { class: 'empty-ico' }, iconTxt), h('h4', {}, title), text ? h('p', {}, text) : null,
      actionLabel ? h('button', { class: 'btn primary', onclick: onAction }, actionLabel) : null);
  }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  NM.ui = { h, $, $$, esc, uid, ctx, money, pct, fnum, rfmt, fmtDate, today, cls, icon, toast, modal, confirmDialog, emptyState, download, MONTHS, MONTHS_LONG, DAYS };
})();
