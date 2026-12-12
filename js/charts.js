/* Dependency-free SVG charts. They redraw on resize and work offline. */
(function () {
  const NM = (window.NM = window.NM || {});
  const { esc } = NM.ui;
  let tip;
  function tooltip() { if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; document.body.appendChild(tip); } return tip; }
  function showTip(e, html) { const t = tooltip(); t.innerHTML = html; t.style.display = 'block'; const w = t.offsetWidth; let x = e.clientX + 14; if (x + w > window.innerWidth - 8) x = e.clientX - w - 14; t.style.left = x + 'px'; t.style.top = (e.clientY + 14) + 'px'; }
  function hideTip() { if (tip) tip.style.display = 'none'; }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((entries) => entries.forEach((en) => { if (en.target._redraw && Math.abs((en.target._lastW || 0) - en.contentRect.width) > 1) en.target._redraw(); })) : null;
  function mount(el, draw) {
    el._redraw = () => { el._lastW = el.clientWidth; draw(Math.max(el.clientWidth, 120)); };
    el._redraw();
    if (ro) ro.observe(el);
  }
  function niceTicks(min, max, count) {
    if (min === max) { max = min + 1; min = min - 1; }
    const span = max - min, step0 = span / count, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag, step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return ticks;
  }
  const short = (v) => { const a = Math.abs(v); const s = v < 0 ? '-' : ''; return a >= 1e6 ? s + (a / 1e6).toFixed(1) + 'M' : a >= 1e4 ? s + (a / 1e3).toFixed(0) + 'k' : a >= 1e3 ? s + (a / 1e3).toFixed(1) + 'k' : s + (Math.round(a * 100) / 100); };

  function empty(el, msg) { el.innerHTML = '<div class="chart-empty">' + esc(msg || 'No data yet') + '</div>'; el._redraw = null; }

  /* points: [{label, y}] */
  function line(el, o) {
    const pts = o.points || [];
    if (!pts.length) return empty(el, o.empty);
    mount(el, (W) => {
      const H = o.height || 220, L = 52, R = 12, T = 12, B = 24;
      const ys = pts.map((p) => p.y); if (o.baseline != null) ys.push(o.baseline);
      let mn = Math.min(...ys), mx = Math.max(...ys); const pad = (mx - mn) * 0.08 || 1; mn -= pad; mx += pad;
      const ticks = niceTicks(mn, mx, 4); mn = ticks[0]; mx = ticks[ticks.length - 1];
      const x = (i) => L + (pts.length === 1 ? (W - L - R) / 2 : (i / (pts.length - 1)) * (W - L - R));
      const y = (v) => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
      let s = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.title || 'line chart') + '">';
      ticks.forEach((t) => { s += '<line class="c-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text class="c-axis" x="' + (L - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + esc(o.axisFmt ? o.axisFmt(t) : short(t)) + '</text>'; });
      if (o.baseline != null) s += '<line class="c-base" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(o.baseline) + '" y2="' + y(o.baseline) + '"/>';
      const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.y).toFixed(1)).join(' ');
      if (o.area !== false && pts.length > 1) { const by = y(o.baseline != null ? o.baseline : mn); s += '<path class="c-area" d="' + path + ' L' + x(pts.length - 1).toFixed(1) + ' ' + by + ' L' + x(0).toFixed(1) + ' ' + by + ' Z"/>'; }
      s += pts.length > 1 ? '<path class="c-line" d="' + path + '"/>' : '';
      if (pts.length <= 40) pts.forEach((p, i) => { s += '<circle class="c-dot" cx="' + x(i) + '" cy="' + y(p.y) + '" r="2.5"/>'; });
      const nl = Math.min(5, pts.length);
      for (let k = 0; k < nl; k++) { const i = nl === 1 ? 0 : Math.round((k / (nl - 1)) * (pts.length - 1)); s += '<text class="c-axis" x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="' + (k === 0 && nl > 1 ? 'start' : k === nl - 1 && nl > 1 ? 'end' : 'middle') + '">' + esc(pts[i].short || pts[i].label) + '</text>'; }
      s += '<line class="c-cross" id="cx" y1="' + T + '" y2="' + (H - B) + '" style="display:none"/><circle class="c-hot" id="ch" r="4.5" style="display:none"/><rect class="c-hit" x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' + (H - T - B) + '"/></svg>';
      el.innerHTML = s;
      const svg = el.firstChild, cx = svg.querySelector('#cx'), ch = svg.querySelector('#ch');
      svg.querySelector('.c-hit').addEventListener('mousemove', (e) => {
        const r = svg.getBoundingClientRect(), mx2 = e.clientX - r.left;
        let i = pts.length === 1 ? 0 : Math.round(((mx2 - L) / (W - L - R)) * (pts.length - 1)); i = Math.max(0, Math.min(pts.length - 1, i));
        cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i)); cx.style.display = ''; ch.setAttribute('cx', x(i)); ch.setAttribute('cy', y(pts[i].y)); ch.style.display = '';
        showTip(e, '<b>' + esc(pts[i].label) + '</b><br>' + esc(o.fmt ? o.fmt(pts[i].y) : pts[i].y) + (pts[i].extra ? '<br><span class="muted">' + esc(pts[i].extra) + '</span>' : ''));
      });
      svg.querySelector('.c-hit').addEventListener('mouseleave', () => { cx.style.display = 'none'; ch.style.display = 'none'; hideTip(); });
    });
  }

  /* points: [{label, value}] — green above zero, red below. */
  function bars(el, o) {
    const pts = o.points || [];
    if (!pts.length) return empty(el, o.empty);
    mount(el, (W) => {
      const H = o.height || 200, L = 52, R = 8, T = 10, B = 24;
      let mn = Math.min(0, ...pts.map((p) => p.value)), mx = Math.max(0, ...pts.map((p) => p.value));
      const ticks = niceTicks(mn, mx, 4); mn = ticks[0]; mx = ticks[ticks.length - 1];
      const y = (v) => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
      const slot = (W - L - R) / pts.length, bw = Math.max(2, Math.min(36, slot * 0.7));
      let s = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.title || 'bar chart') + '">';
      ticks.forEach((t) => { s += '<line class="c-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text class="c-axis" x="' + (L - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + esc(short(t)) + '</text>'; });
      pts.forEach((p, i) => {
        const cx = L + slot * i + slot / 2, y0 = y(0), y1 = y(p.value), top = Math.min(y0, y1), hgt = Math.max(1, Math.abs(y0 - y1));
        s += '<rect class="' + (p.value >= 0 ? 'c-pos' : 'c-neg') + '" data-i="' + i + '" x="' + (cx - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="2"/>';
      });
      const nl = Math.min(pts.length, Math.max(2, Math.floor((W - L) / 70)));
      for (let k = 0; k < nl; k++) { const i = nl === 1 ? 0 : Math.round((k / (nl - 1)) * (pts.length - 1)); s += '<text class="c-axis" x="' + (L + slot * i + slot / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(pts[i].short || pts[i].label) + '</text>'; }
      s += '</svg>';
      el.innerHTML = s;
      el.querySelectorAll('rect[data-i]').forEach((r) => {
        const p = pts[+r.dataset.i];
        r.addEventListener('mousemove', (e) => showTip(e, '<b>' + esc(p.label) + '</b><br>' + esc(o.fmt ? o.fmt(p.value) : p.value) + (p.extra ? '<br><span class="muted">' + esc(p.extra) + '</span>' : '')));
        r.addEventListener('mouseleave', hideTip);
      });
    });
  }

  /* parts: [{label, value, cls}] */
  function donut(el, o) {
    const parts = (o.parts || []).filter((p) => p.value > 0), total = parts.reduce((a, p) => a + p.value, 0);
    if (!total) return empty(el, o.empty);
    const S = 150, r = 56, c = 2 * Math.PI * r; let off = 0;
    let s = '<div class="donut"><svg width="' + S + '" height="' + S + '" viewBox="0 0 ' + S + ' ' + S + '" role="img" aria-label="' + esc(o.title || 'donut chart') + '"><circle class="d-bg" cx="75" cy="75" r="' + r + '"/>';
    parts.forEach((p) => { const len = (p.value / total) * c; s += '<circle class="d-' + p.cls + '" cx="75" cy="75" r="' + r + '" stroke-dasharray="' + len + ' ' + (c - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 75 75)"/>'; off += len; });
    s += '<text class="d-center" x="75" y="73" text-anchor="middle">' + esc(o.center || '') + '</text><text class="d-sub" x="75" y="92" text-anchor="middle">' + esc(o.sub || '') + '</text></svg><ul class="legend">';
    parts.forEach((p) => { s += '<li><i class="sw d-' + p.cls + '"></i>' + esc(p.label) + ' <b>' + p.value + '</b></li>'; });
    el.innerHTML = s + '</ul></div>';
  }

  /* rows: [{label, value, sub}] horizontal diverging bars */
  function hbars(el, o) {
    const rows = o.rows || [];
    if (!rows.length) return empty(el, o.empty);
    const mx = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
    el.innerHTML = '<div class="hbars">' + rows.map((r) => '<div class="hb-row" title="' + esc(r.title || '') + '"><span class="hb-label">' + esc(r.label) + '</span><span class="hb-track"><i class="' + (r.value >= 0 ? 'c-pos' : 'c-neg') + '" style="width:' + Math.max(2, (Math.abs(r.value) / mx) * 100) + '%"></i></span><span class="hb-val ' + (r.value > 0 ? 'pos' : r.value < 0 ? 'neg' : '') + '">' + esc(o.fmt ? o.fmt(r.value) : r.value) + '</span>' + (r.sub ? '<span class="hb-sub">' + esc(r.sub) + '</span>' : '') + '</div>').join('') + '</div>';
  }

  /* points: [{x, y, label}] */
  function scatter(el, o) {
    const pts = o.points || [];
    if (!pts.length) return empty(el, o.empty);
    mount(el, (W) => {
      const H = o.height || 240, L = 44, R = 12, T = 12, B = 30;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      let xm = Math.max(1, ...xs) * 1.1, yn = Math.min(0, ...ys), yx = Math.max(0, ...ys);
      const yt = niceTicks(yn, yx, 4); yn = yt[0]; yx = yt[yt.length - 1];
      const x = (v) => L + (v / xm) * (W - L - R), y = (v) => T + (1 - (v - yn) / (yx - yn)) * (H - T - B);
      let s = '<svg width="' + W + '" height="' + H + '">';
      yt.forEach((t) => { s += '<line class="c-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text class="c-axis" x="' + (L - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + esc(short(t)) + '</text>'; });
      s += '<line class="c-base" x1="' + x(0) + '" x2="' + x(xm) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
      if (o.diagonal) s += '<line class="c-diag" x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(Math.min(xm, yx)) + '" y2="' + y(Math.min(xm, yx)) + '"/>';
      pts.forEach((p, i) => { s += '<circle data-i="' + i + '" class="' + (p.y >= 0 ? 's-pos' : 's-neg') + '" cx="' + x(p.x) + '" cy="' + y(p.y) + '" r="4"/>'; });
      s += '<text class="c-axis" x="' + (W / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + esc(o.xLabel || '') + '</text></svg>';
      el.innerHTML = s;
      el.querySelectorAll('circle[data-i]').forEach((c) => {
        const p = pts[+c.dataset.i];
        c.addEventListener('mousemove', (e) => showTip(e, esc(p.label || '')));
        c.addEventListener('mouseleave', hideTip);
      });
    });
  }

  NM.charts = { line, bars, donut, hbars, scatter };
})();
