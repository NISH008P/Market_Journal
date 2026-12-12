/* CSV import (with column mapping), CSV / JSON export, backup restore. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, toast, modal, confirmDialog, download, money, fmtDate, uid, icon } = NM.ui;
  const C = NM.calc;

  /* ---------- CSV parsing / writing ---------- */
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0] || '';
    const cand = [',', ';', '\t', '|']; let delim = ',', best = -1;
    cand.forEach((d) => { const n = first.split(d).length; if (n > best) { best = n; delim = d; } });
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row);
    return rows;
  }
  const csvCell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; /* neutralise spreadsheet formulas */ return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

  const EXPORT_COLS = ['id', 'date', 'asset', 'category', 'direction', 'session', 'entry_time', 'exit_date', 'exit_time', 'entry_price', 'exit_price', 'stop_loss', 'take_profit', 'size', 'multiplier', 'risk', 'planned_rr', 'pnl', 'fees', 'net_pnl', 'setup', 'rating', 'tags', 'mistakes', 'emotion_before', 'emotion_during', 'emotion_after', 'confidence', 'stress', 'focus', 'followed_plan', 'lessons', 'notes'];
  function exportCSV(list) {
    if (!list.length) return toast('Nothing to export', 'error');
    const rows = list.slice().sort(C.cmpTime).map((t) => [t.id, t.date, t.asset, t.category, t.direction, t.session, t.entryTime, t.exitDate, t.exitTime, t.entryPrice, t.exitPrice, t.sl, t.tp, t.size, t.multiplier, t.risk, t.plannedRR, t.pnl, t.fees, C.netOf(t), t.setup, t.rating, (t.tags || []).join('|'), (t.mistakes || []).join('|'), t.emoBefore, t.emoDuring, t.emoAfter, t.confidence, t.stress, t.focus, t.followedPlan, t.lessons, t.notes]);
    download('nish-markets-trades-' + NM.ui.today() + '.csv', '﻿' + [EXPORT_COLS].concat(rows).map((r) => r.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    toast(list.length + ' trades exported', 'success');
  }
  async function exportJSON() {
    const snap = NM.store.snapshot();
    download('nish-markets-backup-' + NM.ui.today() + '.json', JSON.stringify(snap, null, 1), 'application/json');
    await NM.store.saveSettings({ lastBackup: Date.now() });
    toast('Full backup downloaded (' + snap.trades.length + ' trades)', 'success');
  }

  /* ---------- field mapping ---------- */
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9_]/g, '');
  const FIELDS = [
    ['date', 'Date *', ['date', 'tradedate', 'opentime', 'time', 'entrydate', 'opendate', 'boughttimestamp', 'timestamp', 'datetime']],
    ['asset', 'Asset / symbol *', ['asset', 'symbol', 'instrument', 'contract', 'market', 'product', 'ticker', 'pair']],
    ['pnl', 'P&L (gross) *', ['pnl', 'profit', 'pl', 'profitloss', 'realizedpnl', 'netprofit', 'result', 'grosspnl', 'p_l']],
    ['direction', 'Direction', ['direction', 'type', 'side', 'action', 'buysell', 'longshort']],
    ['entryTime', 'Entry time', ['entrytime', 'opentime', 'time', 'boughttimestamp']],
    ['exitDate', 'Exit date/time', ['exitdate', 'closetime', 'time_2', 'exittime', 'soldtimestamp', 'closedate']],
    ['entryPrice', 'Entry price', ['entryprice', 'openprice', 'price', 'buyprice', 'avgentry']],
    ['exitPrice', 'Exit price', ['exitprice', 'closeprice', 'price_2', 'sellprice', 'avgexit']],
    ['size', 'Size / qty', ['size', 'volume', 'qty', 'quantity', 'lots', 'lotsize', 'contracts']],
    ['sl', 'Stop loss', ['sl', 'stoploss', 's_l', 'stop']],
    ['tp', 'Take profit', ['tp', 'takeprofit', 't_p', 'target']],
    ['fees', 'Fees / commission', ['fees', 'fee', 'commission', 'commissions', 'costs']],
    ['swap', 'Swap (added to fees)', ['swap', 'rollover']],
    ['session', 'Session', ['session']], ['setup', 'Setup / strategy', ['setup', 'strategy']], ['rating', 'Rating', ['rating', 'grade']],
    ['mistakes', 'Mistakes (| separated)', ['mistakes']], ['notes', 'Notes', ['notes', 'comment', 'comments', 'note']], ['extId', 'Unique ID (for duplicates)', ['id', 'externalid', 'position', 'ticket', 'deal', 'order', 'orderid']],
  ];
  function uniqueHeaders(hd) { const seen = {}; return hd.map((x) => { const k = norm(x) || 'col'; seen[k] = (seen[k] || 0) + 1; return seen[k] === 1 ? k : k + '_' + seen[k]; }); }

  function detectPreset(keys) {
    const has = (k) => keys.includes(k);
    if (has('boughttimestamp') && has('soldtimestamp')) return 'tradovate';
    if (has('position') && has('profit') && has('time_2')) return 'mt5';
    if (has('net_pnl') && has('planned_rr')) return 'nish';
    return 'generic';
  }
  function autoMap(keys, preset) {
    const map = {}, used = new Set();
    FIELDS.forEach(([f, , aliases]) => {
      if (preset === 'nish') { const m = { date: 'date', asset: 'asset', pnl: 'pnl', direction: 'direction', entryTime: 'entry_time', exitDate: 'exit_date', entryPrice: 'entry_price', exitPrice: 'exit_price', size: 'size', sl: 'stop_loss', tp: 'take_profit', fees: 'fees', session: 'session', setup: 'setup', rating: 'rating', mistakes: 'mistakes', notes: 'notes', extId: 'id' }; if (m[f] && keys.includes(m[f])) map[f] = m[f]; return; }
      for (const a of aliases) { const k = keys.find((x) => x === a && !used.has(x + ':' + f)); if (k && !(f === 'entryTime' && map.date === k)) { map[f] = k; used.add(k + ':' + f); break; } }
    });
    if (preset === 'mt5') { map.date = 'time'; map.entryTime = 'time'; map.exitDate = 'time_2'; map.entryPrice = 'price'; map.exitPrice = 'price_2'; map.direction = 'type'; map.extId = 'position'; map.fees = 'commission'; map.swap = 'swap'; map.pnl = 'profit'; }
    if (preset === 'tradovate') { map.date = 'boughttimestamp'; map.pnl = 'pnl'; map.asset = 'symbol'; map.size = 'qty'; map.fees = null; delete map.entryTime; delete map.exitDate; delete map.entryPrice; delete map.exitPrice; delete map.direction; }
    Object.keys(map).forEach((k) => { if (!map[k]) delete map[k]; });
    return map;
  }

  function parseNum(v) {
    if (v == null) return null; let s = String(v).trim(); if (!s || s === '-') return null;
    let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/[$€£₹,\s]/g, ''); if (/^-?\d+,\d+$/.test(String(v).trim())) s = String(v).trim().replace(',', '.');
    const n = Number(s); if (isNaN(n)) return NaN; return neg ? -n : n;
  }
  function parseDateTime(v, order) {
    if (!v) return null; const s = String(v).trim(); let m;
    const T = (hh, mm) => (hh == null ? '' : C.pad(hh) + ':' + C.pad(mm));
    if ((m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2}))?/))) return ok(+m[1], +m[2], +m[3], m[4] != null ? +m[4] : null, +m[5]);
    if ((m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})(?:[T\s]+(\d{1,2}):(\d{2}))?/))) { const a = +m[1], b = +m[2]; return order === 'DMY' ? ok(+m[3], b, a, m[4] != null ? +m[4] : null, +m[5]) : ok(+m[3], a, b, m[4] != null ? +m[4] : null, +m[5]); }
    return null;
    function ok(y, mo, d, hh, mm) { if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCMonth() !== mo - 1) return null; return { date: y + '-' + C.pad(mo) + '-' + C.pad(d), time: T(hh, mm) }; }
  }
  const parseDir = (v) => { const s = String(v || '').toLowerCase().trim(); if (/^(sell|short|s|-1)/.test(s)) return 'SELL'; if (/^(buy|long|b|1)/.test(s)) return 'BUY'; return null; };

  function buildTrades(rows, keys, map, preset, order, accountId) {
    const get = (r, f) => (map[f] ? r[keys.indexOf(map[f])] : undefined);
    const out = [], errors = [];
    rows.forEach((r, i) => {
      const line = i + 2, errs = [];
      let dt, ex = null, direction = null, ep = null, xp = null, pnl, asset;
      if (preset === 'tradovate') {
        const col = (k) => r[keys.indexOf(k)];
        const b = parseDateTime(col('boughttimestamp'), order), s = parseDateTime(col('soldtimestamp'), order);
        const bT = String(col('boughttimestamp') || ''), sT = String(col('soldtimestamp') || '');
        const buyFirst = bT && sT ? (parseDateTime(bT, order) && parseDateTime(sT, order) ? (b.date + b.time <= s.date + s.time) : true) : true;
        direction = buyFirst ? 'BUY' : 'SELL'; dt = buyFirst ? b : s; ex = buyFirst ? s : b;
        ep = parseNum(col(buyFirst ? 'buyprice' : 'sellprice')); xp = parseNum(col(buyFirst ? 'sellprice' : 'buyprice'));
      } else { dt = parseDateTime(get(r, 'date'), order); direction = parseDir(get(r, 'direction')); ep = parseNum(get(r, 'entryPrice')); xp = parseNum(get(r, 'exitPrice')); const e = parseDateTime(get(r, 'exitDate'), order); ex = e; }
      asset = String(get(r, 'asset') || '').trim().toUpperCase().replace(/\s+/g, '');
      pnl = parseNum(get(r, 'pnl'));
      if (!dt) errs.push('invalid or missing date'); if (!asset) errs.push('missing asset'); if (pnl == null || isNaN(pnl)) errs.push('invalid P&L');
      const size = parseNum(get(r, 'size')), sl = parseNum(get(r, 'sl')), tp = parseNum(get(r, 'tp'));
      [['entry price', ep], ['exit price', xp], ['size', size]].forEach(([n, v]) => { if (v != null && isNaN(v)) errs.push('invalid ' + n); });
      let fees = parseNum(get(r, 'fees')), swap = parseNum(get(r, 'swap')); if (isNaN(fees)) errs.push('invalid fees'); if (isNaN(swap)) errs.push('invalid swap');
      let feeTotal = (fees || 0) + (swap || 0);
      if (preset === 'mt5') feeTotal = -feeTotal; // MT5 lists costs as negatives
      else if (preset === 'generic' && fees != null && fees < 0 && !map.swap) feeTotal = -feeTotal; // negative cost columns
      if (errs.length) { errors.push({ line, msg: errs.join(', ') }); return; }
      let rating = String(get(r, 'rating') || '').trim().toUpperCase().replace('PLUS', '+'); if (!C.RATINGS.includes(rating)) rating = '';
      const session = (() => { const s = String(get(r, 'session') || '').trim(); return C.SESSIONS.find((x) => x.toLowerCase() === s.toLowerCase()) || NM.store.acct().defaultSession || 'Custom'; })();
      const mistakes = String(get(r, 'mistakes') || '').split(/[|;]/).map((x) => x.trim()).filter(Boolean);
      const extRaw = String(get(r, 'extId') || '').trim();
      const spec = C.SPECS[asset];
      const t = { id: uid(), accountId, asset, category: spec ? spec.cat : '', direction: direction || 'BUY', date: dt.date, entryTime: dt.time || '', exitDate: ex && ex.date !== dt.date ? ex.date : '', exitTime: ex ? ex.time || '' : '', session,
        entryPrice: ep, exitPrice: xp, sl, tp, size, multiplier: null, risk: null, plannedRR: null, pnl: pnl, fees: Math.round(feeTotal * 100) / 100, setup: String(get(r, 'setup') || '').trim(), rating, tags: [], mistakes, emoBefore: '', emoDuring: '', emoAfter: '',
        confidence: 5, stress: 5, focus: 5, followedPlan: '', lessons: '', notes: String(get(r, 'notes') || '').trim(), shots: [], imported: true };
      t.extKey = extRaw ? 'id:' + extRaw : ['k', t.asset, t.date, t.entryTime, t.direction, t.size, t.pnl].join('|');
      t._line = line; out.push(t);
    });
    return { trades: out, errors };
  }

  /* ---------- import dialog ---------- */
  function openImport() {
    const acct = NM.store.acct();
    const state = { rows: null, keys: null, headers: null, map: {}, preset: 'generic', order: 'MDY', skipDup: true, fileName: '' };
    const body = h('div', { style: { paddingTop: '14px' } });
    const m = modal({ title: 'Import trades into “' + acct.name + '”', size: 'lg', content: body });
    const fileIn = h('input', { type: 'file', accept: '.csv,.txt,.tsv', hidden: true, onchange: (e) => e.target.files[0] && load(e.target.files[0]) });
    function stepPick(msg) {
      body.replaceChildren(h('div', { class: 'drop', onclick: () => fileIn.click(), ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add('over'); }, ondragleave: (e) => e.currentTarget.classList.remove('over'), ondrop: (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); } },
        h('div', { style: { fontSize: '34px' } }, '📂'), h('b', {}, 'Drop a CSV file here, or click to choose'), h('div', { class: 'muted', style: { marginTop: '6px' } }, 'Supported: Nish Markets CSV, MT5 “Positions” CSV, Tradovate Performance CSV, and any generic CSV (you map the columns).')), fileIn,
        msg ? h('p', { class: 'neg' }, msg) : null,
        h('p', { class: 'note' }, 'MT5: export your history as HTML/XLSX from the terminal, then “Save as CSV” in Excel/Sheets (Positions section) — raw MT5 HTML reports are not read directly. No live broker connection exists; imports are file-based only. Trades are added to the active account; nothing existing is overwritten.'));
    }
    async function load(file) {
      if (file.size > 20 * 1024 * 1024) return stepPick('File is larger than 20 MB.');
      try {
        const rows = parseCSV(await file.text()); if (rows.length < 2) return stepPick('The file has no data rows.');
        if (rows.length > 20001) return stepPick('Too many rows (limit 20,000 per import).');
        state.headers = rows[0]; state.keys = uniqueHeaders(rows[0]); state.rows = rows.slice(1); state.preset = detectPreset(state.keys); state.map = autoMap(state.keys, state.preset); state.fileName = file.name;
        if (state.rows.some((r) => /^\d{1,2}[./-]\d{1,2}[./-]\d{4}/.test(String(r[state.keys.indexOf(state.map.date)] || '')) && +String(r[state.keys.indexOf(state.map.date)]).split(/[./-]/)[0] > 12)) state.order = 'DMY';
        stepMap();
      } catch (e) { stepPick('Could not read the file: ' + e.message); }
    }
    function stepMap() {
      const presetName = { nish: 'Nish Markets CSV', mt5: 'MetaTrader 5 positions CSV', tradovate: 'Tradovate Performance CSV', generic: 'Generic CSV' }[state.preset];
      const sels = FIELDS.map(([f, label]) => { const locked = state.preset === 'tradovate' && ['date', 'direction', 'entryTime', 'exitDate', 'entryPrice', 'exitPrice'].includes(f); return h('div', { class: 'field' }, h('label', {}, label), h('select', { disabled: locked, onchange: (e) => { if (e.target.value) state.map[f] = e.target.value; else delete state.map[f]; } }, h('option', { value: '' }, locked ? '(auto-detected)' : '— not in file —'), state.keys.map((k, i) => h('option', { value: k, selected: state.map[f] === k }, state.headers[i] + (k.includes('_') && /_\d+$/.test(k) ? ' (' + k + ')' : '')))) ); });
      body.replaceChildren(h('p', {}, h('b', {}, state.fileName), ' · ' + state.rows.length + ' data rows · detected: ', h('span', { class: 'badge purple' }, presetName)),
        h('div', { class: 'row', style: { margin: '10px 0' } }, h('label', { class: 'lbl' }, 'Ambiguous dates (e.g. 03/04/2026) are'), h('select', { style: { width: 'auto' }, onchange: (e) => { state.order = e.target.value; } }, [['MDY', 'Month / Day / Year'], ['DMY', 'Day / Month / Year']].map(([v, l]) => h('option', { value: v, selected: state.order === v }, l)))),
        h('div', { class: 'grid g3' }, sels),
        h('div', { class: 'form-actions' }, h('button', { class: 'btn ghost', onclick: () => stepPick() }, '← Choose another file'), h('button', { class: 'btn primary', onclick: () => { if (state.preset !== 'tradovate' && (!state.map.date || !state.map.asset || !state.map.pnl)) return toast('Map Date, Asset and P&L — they are required.', 'error'); stepPreview(); } }, 'Preview →')));
    }
    function stepPreview() {
      const res = buildTrades(state.rows, state.keys, state.map, state.preset, state.order, acct.id);
      const existing = new Set(NM.store.trades().map((t) => t.extKey).filter(Boolean)); NM.store.trades().forEach((t) => { existing.add('k|' + [t.asset, t.date, t.entryTime || '', t.direction, t.size == null ? '' : t.size, t.pnl].join('|')); });
      const seen = new Set(), fresh = [], dups = [];
      res.trades.forEach((t) => { const dupe = existing.has(t.extKey) || seen.has(t.extKey); seen.add(t.extKey); (dupe ? dups : fresh).push(t); });
      const toImport = state.skipDup ? fresh : res.trades;
      const net = toImport.reduce((s, t) => s + C.netOf(t), 0);
      const dupCb = h('input', { type: 'checkbox', checked: state.skipDup, onchange: (e) => { state.skipDup = e.target.checked; stepPreview(); } });
      body.replaceChildren(
        h('div', { class: 'stats' }, NM.stat('Valid rows', String(res.trades.length)), NM.stat('Duplicates', String(dups.length), dups.length ? 'already in journal / repeated in file' : ''), NM.stat('Invalid rows', String(res.errors.length), '', res.errors.length ? 'neg' : ''), NM.stat('Will import', String(toImport.length), 'net ' + money(net, { sign: true }), NM.ui.cls(net))),
        h('label', { class: 'row', style: { marginBottom: '10px', cursor: 'pointer' } }, dupCb, ' Skip duplicate trades'),
        res.errors.length ? h('details', { style: { marginBottom: '12px' }, open: !res.trades.length }, h('summary', { class: 'neg' }, res.errors.length + ' rows will be skipped'), h('ul', { class: 'muted' }, res.errors.slice(0, 15).map((e) => h('li', {}, 'Line ' + e.line + ': ' + e.msg)), res.errors.length > 15 ? h('li', {}, '…and ' + (res.errors.length - 15) + ' more') : null)) : null,
        toImport.length ? h('div', { class: 'tbl-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Asset', 'Dir', 'Size', 'Entry', 'Exit', 'Fees'].map((x) => h('th', {}, x)), h('th', { class: 'r' }, 'P&L'))), h('tbody', {}, toImport.slice(0, 10).map((t) => h('tr', {}, h('td', {}, fmtDate(t.date) + ' ' + t.entryTime), h('td', {}, t.asset), h('td', {}, t.direction), h('td', {}, t.size == null ? '—' : t.size), h('td', {}, t.entryPrice == null ? '—' : t.entryPrice), h('td', {}, t.exitPrice == null ? '—' : t.exitPrice), h('td', {}, t.fees || 0), h('td', { class: 'r ' + NM.ui.cls(t.pnl) }, money(t.pnl, { sign: true }))))))) : h('div', { class: 'empty-sm' }, 'Nothing to import with the current mapping.'),
        toImport.length > 10 ? h('p', { class: 'note' }, 'Showing the first 10 of ' + toImport.length + ' rows.') : null,
        h('div', { class: 'form-actions' }, h('button', { class: 'btn ghost', onclick: stepMap }, '← Adjust mapping'), h('button', { class: 'btn primary', disabled: !toImport.length, onclick: async () => { toImport.forEach((t) => { delete t._line; }); try { await NM.store.saveTrades(toImport); m.close(); toast(toImport.length + ' trades imported into ' + acct.name, 'success'); } catch (e) { /* store shows the error */ } } }, 'Import ' + toImport.length + ' trades')));
    }
    stepPick();
  }

  /* ---------- restore ---------- */
  function openRestore() {
    const body = h('div', { style: { paddingTop: '14px' } }); const m = modal({ title: 'Restore from backup', size: 'md', content: body });
    const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (data.app !== 'nish-markets' || !Array.isArray(data.trades) || !Array.isArray(data.accounts)) throw new Error('This is not a Nish Markets backup file.');
        const bad = data.trades.find((t) => !t || !t.id || !t.accountId || !t.date || typeof t.pnl !== 'number');
        if (bad) throw new Error('The backup contains a damaged trade record.');
        const pick = (mode) => async () => {
          if (mode === 'replace' && !(await confirmDialog({ title: 'Replace all current data?', message: 'Everything currently in this browser will be replaced by the backup. A safety backup of your current data downloads first.', confirmText: 'Replace', danger: true }))) return;
          if (mode === 'replace' && NM.S.trades.length) await exportJSON();
          try { await NM.store.restore(data, mode); m.close(); toast('Backup restored: ' + data.trades.length + ' trades', 'success'); } catch (er) { /* shown */ }
        };
        body.replaceChildren(h('p', {}, 'Backup from ', h('b', {}, data.exportedAt ? new Date(data.exportedAt).toLocaleString() : 'unknown date'), ': ', h('b', {}, data.accounts.length + ' accounts, ' + data.trades.length + ' trades, ' + (data.rules || []).length + ' rules'), '.'),
          h('div', { class: 'grid g2' }, h('button', { class: 'btn primary', onclick: pick('merge') }, 'Merge into current data'), h('button', { class: 'btn danger', onclick: pick('replace') }, 'Replace everything')),
          h('p', { class: 'note' }, 'Merge keeps what you have and adds/updates records with matching IDs. Replace makes the journal identical to the backup.'));
      } catch (er) { toast(er.message || 'Invalid backup file', 'error'); }
    } });
    body.append(h('div', { class: 'drop', onclick: () => fileIn.click() }, h('div', { style: { fontSize: '34px' } }, '♻️'), h('b', {}, 'Choose a Nish Markets backup (.json)')), fileIn);
  }

  NM.io = { parseCSV, buildTrades, parseDateTime, parseNum, exportCSV, exportJSON, openImport, openRestore, detectPreset, autoMap, uniqueHeaders };
})();
