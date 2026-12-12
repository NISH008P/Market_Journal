/* New / Edit / Duplicate trade form. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { h, uid, toast, today, icon, modal } = NM.ui;
  const C = NM.calc;

  const GRADE_STAR = { 1: 'C-', 2: 'C', 3: 'B', 4: 'A', 5: 'A+' };
  const starOf = (g) => C.RATINGS.indexOf(g) + 1;

  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Not an image file'));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1280, k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
      img.src = url;
    });
  }

  function open(opts) {
    opts = opts || {};
    const S = NM.S, acct = NM.store.acct();
    const src = opts.trade || null;
    const editing = !!(src && !opts.duplicate);
    const d = Object.assign({
      asset: '', category: '', direction: 'BUY', date: opts.date || today(), entryTime: '', exitDate: '', exitTime: '', session: acct.defaultSession || 'NY AM',
      entryPrice: '', exitPrice: '', sl: '', tp: '', size: '', multiplier: '', risk: '', plannedRR: '', pnl: '', fees: '', setup: '', rating: '',
      tags: [], mistakes: [], emoBefore: '', emoDuring: '', emoAfter: '', confidence: 5, stress: 5, focus: 5, followedPlan: '', lessons: '', notes: '', shots: [],
    }, src ? JSON.parse(JSON.stringify(src)) : {});
    Object.keys(d).forEach((k) => { if (d[k] == null) d[k] = ''; }); // saved trades store empty optional numbers as null
    if (opts.duplicate) { d.date = today(); d.shots = []; d.exitDate = ''; d.externalId = undefined; d.demo = false; }
    let pnlTouched = editing || (src && d.pnl !== '');
    const errs = {};

    const root = h('div', {});
    const m = modal({ title: editing ? 'Edit Trade' : opts.duplicate ? 'Duplicate Trade' : 'New Trade', content: root, sticky: false });

    const inputs = {};
    function inp(key, attrs) {
      const el = h('input', Object.assign({ value: d[key] == null ? '' : d[key], oninput: (e) => { d[key] = e.target.value; e.target.classList.remove('invalid'); if (errs[key]) { errs[key].textContent = ''; } onChange(key); } }, attrs));
      inputs[key] = el; return el;
    }
    function sel(key, options, extra) {
      const el = h('select', { onchange: (e) => { d[key] = e.target.value; onChange(key); } }, (extra || []).map((o) => h('option', { value: o[0], selected: d[key] === o[0] }, o[1])),
        options.map((o) => h('option', { value: o, selected: d[key] === o }, o)));
      inputs[key] = el; return el;
    }
    function field(label, el, key, hint) {
      const e = h('div', { class: 'error err' }); e.className = 'err'; if (key) errs[key] = e;
      return h('div', { class: 'field' }, h('label', {}, label), el, hint ? h('span', { class: 'hint' }, hint) : null, e);
    }

    function onChange(key) {
      if (key === 'asset') {
        const spec = C.SPECS[String(d.asset).toUpperCase().replace(/[\/\s]/g, '')];
        if (spec) { if (!d.category) { d.category = spec.cat; if (inputs.category) inputs.category.value = spec.cat; } if (spec.mult && !d.multiplier) { d.multiplier = spec.mult; if (inputs.multiplier) inputs.multiplier.value = spec.mult; } }
      }
      if (key === 'pnl') pnlTouched = true;
      if (['entryPrice', 'exitPrice', 'size', 'multiplier', 'direction'].includes(key) && !pnlTouched) calcPnl(true);
      if (['entryPrice', 'sl', 'tp', 'direction'].includes(key) && !d.plannedRRManual) { const rr = C.plannedRR({ entryPrice: d.entryPrice, sl: d.sl, tp: d.tp, direction: d.direction }); if (rr != null && !touchedRR) { d.plannedRR = rr; inputs.plannedRR.value = rr; } }
      if (key === 'plannedRR') touchedRR = true;
    }
    let touchedRR = !!(src && d.plannedRR !== '');

    function calcPnl(silent) {
      const v = C.autoPnl({ entryPrice: d.entryPrice, exitPrice: d.exitPrice, size: d.size, multiplier: d.multiplier, direction: d.direction });
      if (v == null) { if (!silent) toast('Enter entry price, exit price, size and contract multiplier to auto-calculate P&L.', 'error'); return; }
      d.pnl = v; inputs.pnl.value = v; inputs.pnl.classList.remove('invalid'); if (errs.pnl) errs.pnl.textContent = '';
      if (!silent) toast('P&L calculated: ' + v + '. Check it against your broker — contract sizes differ.', 'success');
    }

    /* chips */
    function chipGroup(list, selected, cls, onToggle) {
      const wrap = h('div', { class: 'chips' });
      const draw = () => { wrap.innerHTML = ''; list().forEach((c) => wrap.appendChild(h('button', { type: 'button', class: 'chip ' + (cls || '') + (selected.includes(c) ? ' on' : ''), onclick: () => { const i = selected.indexOf(c); if (i >= 0) selected.splice(i, 1); else selected.push(c); onToggle(); draw(); } }, c))); };
      draw(); wrap.redraw = draw; return wrap;
    }
    function selectedBox(selected, placeholder, cls) {
      const box = h('div', { class: 'tagbox' });
      box.redraw = () => { box.innerHTML = ''; if (!selected.length) box.appendChild(document.createTextNode(placeholder)); selected.forEach((c) => box.appendChild(h('span', { class: 'chip on ' + (cls || '') }, c + ' '))); };
      box.redraw(); return box;
    }
    function customAdder(placeholder, onAdd) {
      const i = h('input', { placeholder: placeholder, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } } });
      const go = () => { const v = i.value.trim(); if (!v) return; onAdd(v); i.value = ''; };
      return h('div', { class: 'row', style: { flexWrap: 'nowrap', marginTop: '10px' } }, i, h('button', { type: 'button', class: 'btn accent', onclick: go }, 'Add'));
    }

    const typeList = () => Array.from(new Set(C.TRADE_TYPES.concat(S.settings.customTags || [], d.tags)));
    const mistakeList = () => Array.from(new Set(C.MISTAKES.concat(S.settings.customMistakes || [], d.mistakes)));
    const tagBox = selectedBox(d.tags, 'Add tags…', 'pur'); let tagChips;
    tagChips = chipGroup(typeList, d.tags, 'pur', () => tagBox.redraw());
    const misBox = selectedBox(d.mistakes, 'None…', 'bad'); let misChips;
    misChips = chipGroup(mistakeList, d.mistakes, 'bad', () => misBox.redraw());

    /* rating */
    const ratingWrap = h('div', { class: 'rating' }); const ratingLbl = h('span', { class: 'muted' }, 'Not rated');
    function drawRating() {
      ratingWrap.innerHTML = '';
      if (S.settings.ratingStyle === 'stars') {
        for (let i = 1; i <= 5; i++) ratingWrap.appendChild(h('button', { type: 'button', class: 'rate-btn star' + (starOf(d.rating) >= i ? ' on' : ''), 'aria-label': i + ' star', onclick: () => { d.rating = d.rating === GRADE_STAR[i] ? '' : GRADE_STAR[i]; drawRating(); } }, '★'));
      } else C.RATINGS.forEach((g) => ratingWrap.appendChild(h('button', { type: 'button', class: 'rate-btn' + (d.rating === g ? ' on' : ''), onclick: () => { d.rating = d.rating === g ? '' : g; drawRating(); } }, g)));
      ratingLbl.textContent = d.rating ? 'Rated ' + d.rating : 'Not rated'; ratingWrap.appendChild(ratingLbl);
    }
    drawRating();

    function slider(key, label) {
      const out = h('b', {}, String(d[key]));
      return h('div', { class: 'field' }, h('label', {}, label), h('div', { class: 'slider' }, h('input', { type: 'range', min: 1, max: 10, value: d[key], oninput: (e) => { d[key] = Number(e.target.value); out.textContent = e.target.value; } }), out));
    }
    const emotionSel = (key) => sel(key, C.EMOTIONS, [['', '— none —']]);

    /* screenshots */
    const shotsWrap = h('div', { class: 'shots' }); const shotKind = h('select', { style: { width: 'auto' } }, ['Entry', 'Exit', 'Analysis'].map((k) => h('option', {}, k)));
    function drawShots() {
      shotsWrap.innerHTML = '';
      d.shots.forEach((s, i) => shotsWrap.appendChild(h('div', { class: 'shot', title: s.kind }, h('img', { src: s.data, alt: s.kind + ' screenshot', onclick: () => modal({ title: s.kind + ' screenshot', size: 'lg', content: h('img', { src: s.data, style: { width: '100%', borderRadius: '8px', marginTop: '10px' } }) }) }), h('button', { type: 'button', 'aria-label': 'Remove', onclick: () => { d.shots.splice(i, 1); drawShots(); } }, '×'))));
      if (!d.shots.length) shotsWrap.appendChild(h('span', { class: 'hint' }, 'No screenshots attached.'));
    }
    drawShots();
    const fileIn = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: async (e) => {
      for (const f of Array.from(e.target.files)) { try { if (d.shots.length >= 6) { toast('Maximum 6 screenshots per trade.', 'error'); break; } d.shots.push({ kind: shotKind.value, data: await resizeImage(f) }); } catch (er) { toast(er.message, 'error'); } }
      e.target.value = ''; drawShots();
    } });

    /* assets datalist */
    const assetSet = Array.from(new Set(Object.keys(C.SPECS).concat(S.trades.map((t) => t.asset).filter(Boolean)))).sort();
    const dl = h('datalist', { id: 'asset-list' }, assetSet.map((a) => h('option', { value: a })));
    const assetIn = inp('asset', { placeholder: 'Type or select…', list: 'asset-list', autocomplete: 'off', autofocus: true });

    const advanced = h('div', { class: 'grid g3' },
      field('Category', sel('category', C.CATEGORIES, [['', '— auto —']]), 'category'),
      field('Entry time', inp('entryTime', { type: 'time' }), 'entryTime'),
      field('Exit date (if different)', inp('exitDate', { type: 'date' }), 'exitDate'),
      field('Exit time', inp('exitTime', { type: 'time' }), 'exitTime'),
      field('Entry price', inp('entryPrice', { type: 'number', step: 'any', placeholder: '0.00' }), 'entryPrice'),
      field('Exit price', inp('exitPrice', { type: 'number', step: 'any', placeholder: '0.00' }), 'exitPrice'),
      field('Stop-loss price', inp('sl', { type: 'number', step: 'any' }), 'sl'),
      field('Take-profit price', inp('tp', { type: 'number', step: 'any' }), 'tp'),
      field('Size (lots / qty)', inp('size', { type: 'number', step: 'any' }), 'size'),
      field('Contract multiplier', inp('multiplier', { type: 'number', step: 'any', placeholder: 'e.g. 100 for XAUUSD' }), 'multiplier', 'Value of a 1.00 price move per 1 lot. Varies by broker.'),
      field('Risk amount (' + acct.currency + ')', inp('risk', { type: 'number', step: 'any', placeholder: 'Planned $ risk' }), 'risk', 'Used for R-multiples.'),
      field('Fees / commission', inp('fees', { type: 'number', step: 'any', placeholder: '0' }), 'fees'),
      field('Setup / strategy', inp('setup', { placeholder: 'e.g. Liquidity sweep + FVG', list: 'setup-list' }), 'setup'));
    const setups = Array.from(new Set(S.trades.map((t) => t.setup).filter(Boolean)));
    const sdl = h('datalist', { id: 'setup-list' }, setups.map((s) => h('option', { value: s })));
    const adv = h('details', { open: !!(src && (d.entryPrice !== '' || d.size !== '' || d.setup)) }, h('summary', { class: 'btn ghost sm', style: { display: 'inline-flex', marginTop: '14px' } }, 'Execution details (prices, size, risk, fees, setup)'), h('div', { style: { marginTop: '14px' } }, advanced,
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { type: 'button', class: 'btn accent sm', onclick: () => calcPnl(false) }, 'Calculate P&L from prices'), h('span', { class: 'hint' }, 'Only when entry, exit, size and multiplier are filled. Otherwise enter P&L manually.'))));

    root.append(dl, sdl,
      h('div', { class: 'sec' }, 'Trade details'),
      h('div', { class: 'grid g3' },
        field('Asset *', assetIn, 'asset'),
        field('Direction', sel('direction', [], [['BUY', 'BUY'], ['SELL', 'SELL']]), 'direction'),
        field('Date *', inp('date', { type: 'date' }), 'date'),
        field('P&L (' + acct.currency + ') *', inp('pnl', { type: 'number', step: 'any', placeholder: 'e.g. 450 or -120' }), 'pnl'),
        field('RR (planned)', inp('plannedRR', { type: 'number', step: 'any', min: 0, placeholder: 'e.g. 2.5' }), 'plannedRR'),
        field('Session', sel('session', C.SESSIONS), 'session')),
      adv,
      h('div', { class: 'sec' }, 'Rating'), ratingWrap,
      h('div', { class: 'sec' }, 'Type'), tagBox, tagChips, customAdder('Custom → Enter', (v) => { if (!d.tags.includes(v)) d.tags.push(v); if (!(S.settings.customTags || []).includes(v) && !C.TRADE_TYPES.includes(v)) NM.store.saveSettings({ customTags: (S.settings.customTags || []).concat(v) }); tagBox.redraw(); tagChips.redraw(); }),
      h('div', { class: 'sec red' }, 'Mistakes'), misBox, misChips, customAdder('Other mistake → Enter', (v) => { if (!d.mistakes.includes(v)) d.mistakes.push(v); if (!(S.settings.customMistakes || []).includes(v) && !C.MISTAKES.includes(v)) NM.store.saveSettings({ customMistakes: (S.settings.customMistakes || []).concat(v) }); misBox.redraw(); misChips.redraw(); }),
      h('div', { class: 'sec' }, 'Psychology'),
      h('div', { class: 'grid g3' }, field('Emotion before', emotionSel('emoBefore')), field('Emotion during', emotionSel('emoDuring')), field('Emotion after', emotionSel('emoAfter'))),
      h('div', { class: 'grid g3', style: { marginTop: '14px' } }, slider('confidence', 'Confidence (1–10)'), slider('stress', 'Stress (1–10)'), slider('focus', 'Focus (1–10)')),
      h('div', { class: 'grid g2', style: { marginTop: '14px' } },
        field('Followed my trading plan?', sel('followedPlan', [], [['', '— not set —'], ['yes', 'Yes'], ['no', 'No']])),
        field('Lessons learned', h('textarea', { rows: 2, placeholder: 'What would you repeat or change?', oninput: (e) => { d.lessons = e.target.value; } }, d.lessons))),
      h('div', { class: 'sec' }, 'Notes & screenshots'),
      field('Trade thesis / notes', h('textarea', { rows: 3, placeholder: 'Why did you take this trade?', oninput: (e) => { d.notes = e.target.value; } }, d.notes)),
      h('div', { class: 'row', style: { margin: '14px 0 8px' } }, shotKind, h('button', { type: 'button', class: 'btn accent sm', onclick: () => fileIn.click() }, icon('upload', 14), ' Add screenshot'), fileIn), shotsWrap);

    const saveBtn = h('button', { class: 'btn primary', onclick: save }, editing ? 'Save changes' : 'Save Trade');
    root.appendChild(h('div', { class: 'form-actions' }, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Cancel'), saveBtn));

    function fail(key, msg) { errs[key] && (errs[key].textContent = msg); inputs[key] && inputs[key].classList.add('invalid'); return key; }
    async function save() {
      Object.values(errs).forEach((e) => { e.textContent = ''; }); Object.values(inputs).forEach((i) => i.classList.remove('invalid'));
      let first = null; const bad = (k, msg) => { const r = fail(k, msg); first = first || r; };
      const n = (k) => (d[k] === '' || d[k] == null ? null : Number(d[k]));
      if (!String(d.asset).trim()) bad('asset', 'Asset is required');
      if (!d.date) bad('date', 'Date is required'); else if (d.date > today() && !opts.allowFuture) { /* allow, but warn only */ }
      if (d.pnl === '' || isNaN(Number(d.pnl))) bad('pnl', 'Enter P&L (a number, negative for a loss)');
      ['entryPrice', 'exitPrice', 'sl', 'tp', 'size', 'multiplier'].forEach((k) => { if (d[k] !== '' && (isNaN(Number(d[k])) || Number(d[k]) <= 0)) bad(k, 'Must be greater than 0'); });
      ['plannedRR', 'risk', 'fees'].forEach((k) => { if (d[k] !== '' && (isNaN(Number(d[k])) || Number(d[k]) < 0)) bad(k, 'Cannot be negative'); });
      if (d.exitDate && d.exitDate < d.date) bad('exitDate', 'Exit date is before trade date');
      if (first) { if (first !== 'asset' && first !== 'date' && first !== 'pnl') adv.open = true; inputs[first].focus(); toast('Please fix the highlighted fields.', 'error'); return; }
      const t = {
        id: editing ? src.id : uid(), accountId: editing ? src.accountId : acct.id, createdAt: editing ? src.createdAt : undefined,
        asset: String(d.asset).trim().toUpperCase().replace(/\s+/g, ''), category: d.category, direction: d.direction, date: d.date, entryTime: d.entryTime, exitDate: d.exitDate, exitTime: d.exitTime,
        session: d.session, entryPrice: n('entryPrice'), exitPrice: n('exitPrice'), sl: n('sl'), tp: n('tp'), size: n('size'), multiplier: n('multiplier'), risk: n('risk'), plannedRR: n('plannedRR'),
        pnl: Number(d.pnl), fees: n('fees') || 0, setup: String(d.setup || '').trim(), rating: d.rating, tags: d.tags.slice(), mistakes: d.mistakes.slice(),
        emoBefore: d.emoBefore, emoDuring: d.emoDuring, emoAfter: d.emoAfter, confidence: d.confidence, stress: d.stress, focus: d.focus, followedPlan: d.followedPlan,
        lessons: d.lessons.trim(), notes: d.notes.trim(), shots: d.shots, demo: editing ? !!src.demo : false, externalId: editing ? src.externalId : undefined,
      };
      if (!t.category) { const sp = C.SPECS[t.asset]; if (sp) t.category = sp.cat; }
      saveBtn.disabled = true;
      try { await NM.store.saveTrade(t); toast(editing ? 'Trade updated' : 'Trade saved', 'success'); m.close(); if (opts.onSaved) opts.onSaved(t); }
      catch (e) { saveBtn.disabled = false; }
    }
    setTimeout(() => assetIn.focus(), 30);
  }

  NM.tradeForm = { open };
})();
