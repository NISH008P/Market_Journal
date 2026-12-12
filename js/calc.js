/* Pure calculation engine. No DOM access, so it can be unit-tested in Node. */
(function () {
  const RATINGS = ['C-', 'C', 'B', 'A', 'A+'];
  const SESSIONS = ['Asian', 'London', 'NY AM', 'NY PM', 'Custom'];
  const CATEGORIES = ['Forex', 'Indices', 'Stocks', 'Commodities', 'Crypto'];
  const MISTAKES = ['Overtrading', 'Early Exit', 'No Stop Loss', 'Revenge Trade', 'FOMO Entry', 'Sized Too Big', 'Sized Too Low',
    'Missed Entry', 'Moved Stop', 'Chased Entry', 'Ignored Rules', 'Bad Timing', 'Over Leveraged'];
  const EMOTIONS = ['Calm', 'Confident', 'Focused', 'Excited', 'Neutral', 'Bored', 'Tired', 'Impatient', 'Anxious', 'Fearful', 'Greedy', 'Frustrated', 'Overconfident'];
  const TRADE_TYPES = ['Scalp', 'Day Trade', 'Swing', 'Breakout', 'Reversal', 'Trend', 'Range', 'News'];
  const IMPULSIVE = ['Revenge Trade', 'FOMO Entry', 'Chased Entry', 'Overtrading'];

  /* Typical value of a 1.00 price move for 1 lot/unit, in USD. Broker dependent: user can override per trade. */
  const SPECS = {
    EURUSD: { cat: 'Forex', mult: 100000 }, GBPUSD: { cat: 'Forex', mult: 100000 }, AUDUSD: { cat: 'Forex', mult: 100000 },
    NZDUSD: { cat: 'Forex', mult: 100000 }, XAUUSD: { cat: 'Commodities', mult: 100 }, XAGUSD: { cat: 'Commodities', mult: 5000 },
    USOIL: { cat: 'Commodities', mult: 1000 }, BTCUSD: { cat: 'Crypto', mult: 1 }, ETHUSD: { cat: 'Crypto', mult: 1 },
    US30: { cat: 'Indices', mult: 1 }, NAS100: { cat: 'Indices', mult: 1 }, SPX500: { cat: 'Indices', mult: 1 },
    NIFTY: { cat: 'Indices', mult: 1 }, BANKNIFTY: { cat: 'Indices', mult: 1 },
    USDJPY: { cat: 'Forex' }, USDCAD: { cat: 'Forex' }, USDCHF: { cat: 'Forex' }, EURGBP: { cat: 'Forex' }, EURJPY: { cat: 'Forex' }, GBPJPY: { cat: 'Forex' },
  };

  const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const pad = (n) => String(n).padStart(2, '0');

  function tradeTime(t) { return (t.exitDate || t.entryDate || t.date || '') + 'T' + (t.exitTime || t.entryTime || '00:00'); }
  function cmpTime(a, b) { const x = tradeTime(a), y = tradeTime(b); return x < y ? -1 : x > y ? 1 : (a.createdAt || 0) - (b.createdAt || 0); }
  const netOf = (t) => (num(t.pnl) || 0) - (num(t.fees) || 0);

  function classify(t, beCap) {
    const n = netOf(t);
    const cap = Math.abs(beCap || 0);
    if (Math.abs(n) <= cap) return 'be';
    return n > 0 ? 'win' : 'loss';
  }

  /* Auto P&L: only when price, size and a contract multiplier are all known. */
  function autoPnl(t) {
    const e = num(t.entryPrice), x = num(t.exitPrice), s = num(t.size), m = num(t.multiplier);
    if (e == null || x == null || s == null || m == null) return null;
    const dir = t.direction === 'SELL' ? -1 : 1;
    return round((x - e) * dir * s * m, 2);
  }
  function plannedRR(t) {
    const direct = num(t.plannedRR);
    if (direct != null) return direct;
    const e = num(t.entryPrice), sl = num(t.sl), tp = num(t.tp);
    if (e == null || sl == null || tp == null || e === sl) return null;
    const dir = t.direction === 'SELL' ? -1 : 1;
    const risk = (e - sl) * dir, reward = (tp - e) * dir;
    if (risk <= 0 || reward <= 0) return null;
    return round(reward / risk, 2);
  }
  function actualR(t) { const r = num(t.risk); return r && r > 0 ? netOf(t) / r : null; }
  function round(v, d) { const f = Math.pow(10, d || 2); return Math.round(v * f) / f; }

  /* ---- date helpers: all done on "YYYY-MM-DD" strings in UTC arithmetic so no timezone shifts ---- */
  function parseYMD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
  function ymd(dt) { return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate()); }
  function weekday(s) { return parseYMD(s).getUTCDay(); } // 0 = Sunday
  function weekStart(s) { const d = parseYMD(s); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return ymd(d); }
  function addDays(s, n) { const d = parseYMD(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); }

  /* ---- main statistics. Anything that cannot be computed honestly is null, never 0. ---- */
  function stats(trades, opts) {
    const startBal = (opts && opts.startBal) || 0;
    const beCap = (opts && opts.beCap) || 0;
    const sorted = trades.slice().sort(cmpTime);
    const n = sorted.length;
    const out = { n, startBal, beCap, wins: 0, losses: 0, be: 0, gross: 0, grossLoss: 0, fees: 0, net: 0 };
    const equity = [];
    let bal = startBal, peak = startBal, maxDD = 0, maxDDPct = 0;
    const daily = {}, weekly = {};
    let best = null, worst = null, sumW = 0, sumL = 0;
    const rrs = [], rs = [];
    let curType = null, curCount = 0, longW = 0, longL = 0;

    sorted.forEach((t) => {
      const nt = netOf(t);
      const c = classify(t, beCap);
      out.net += nt; out.fees += num(t.fees) || 0;
      if (c === 'win') { out.wins++; out.gross += nt; sumW += nt; } else if (c === 'loss') { out.losses++; out.grossLoss += -nt; sumL += nt; } else out.be++;
      if (!best || nt > best.net) best = { net: nt, trade: t };
      if (!worst || nt < worst.net) worst = { net: nt, trade: t };
      bal += nt;
      if (bal > peak) peak = bal;
      const dd = peak - bal;
      if (dd > maxDD) { maxDD = dd; maxDDPct = peak > 0 ? dd / peak : 0; }
      equity.push({ t, date: t.date, bal, cum: bal - startBal, net: nt });
      daily[t.date] = (daily[t.date] || 0) + nt;
      const wk = weekStart(t.date); weekly[wk] = (weekly[wk] || 0) + nt;
      const pr = plannedRR(t); if (pr != null) rrs.push(pr);
      const ar = actualR(t); if (ar != null) rs.push(ar);
      const type = c === 'be' ? 'be' : c;
      if (type === curType) curCount++; else { curType = type; curCount = 1; }
      if (type === 'win') longW = Math.max(longW, curCount);
      if (type === 'loss') longL = Math.max(longL, curCount);
    });

    out.equity = equity; out.daily = daily; out.weekly = weekly;
    out.balance = startBal + out.net;
    out.returnPct = startBal > 0 && n ? out.net / startBal : null;
    out.winRate = n ? out.wins / n : null;
    out.avgWin = out.wins ? sumW / out.wins : null;
    out.avgLoss = out.losses ? sumL / out.losses : null;
    out.profitFactor = out.grossLoss > 0 ? out.gross / out.grossLoss : (out.gross > 0 ? Infinity : null);
    out.expectancy = n ? out.net / n : null;
    out.maxDD = n ? maxDD : null; out.maxDDPct = n ? maxDDPct : null;
    out.best = best; out.worst = worst;
    const days = Object.keys(daily), weeks = Object.keys(weekly);
    out.tradingDays = days.length;
    out.avgDaily = days.length ? out.net / days.length : null;
    out.avgWeekly = weeks.length ? out.net / weeks.length : null;
    out.avgPlannedRR = rrs.length ? rrs.reduce((a, b) => a + b, 0) / rrs.length : null;
    out.avgR = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null;
    out.rCount = rs.length;
    out.currentStreak = n ? { type: curType, count: curCount } : null;
    out.longestWin = n ? longW : null; out.longestLoss = n ? longL : null;
    out.recoveryFactor = maxDD > 0 && out.net > 0 ? out.net / maxDD : null;
    // Sharpe: daily returns on trading days only, needs >= 10 trading days
    out.sharpe = null;
    if (days.length >= 10) {
      let b = startBal; const rets = [];
      Object.keys(daily).sort().forEach((d) => { if (b > 0) rets.push(daily[d] / b); b += daily[d]; });
      if (rets.length >= 10) {
        const m = rets.reduce((a, c) => a + c, 0) / rets.length;
        const sd = Math.sqrt(rets.reduce((a, c) => a + (c - m) * (c - m), 0) / (rets.length - 1));
        if (sd > 0) out.sharpe = (m / sd) * Math.sqrt(252);
      }
    }
    return out;
  }

  /* Group trades by key. keyFn may return a string, an array of strings (tags), or null to skip. */
  function groupBy(trades, keyFn, beCap) {
    const map = new Map();
    trades.forEach((t) => {
      let k = keyFn(t);
      if (k == null || k === '') return;
      if (!Array.isArray(k)) k = [k];
      k.forEach((key) => {
        if (key == null || key === '') return;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(t);
      });
    });
    const rows = [];
    map.forEach((list, key) => {
      let net = 0, w = 0, l = 0, gp = 0, gl = 0; const rs = [];
      list.forEach((t) => {
        const nt = netOf(t); net += nt;
        const c = classify(t, beCap);
        if (c === 'win') { w++; gp += nt; } else if (c === 'loss') { l++; gl += -nt; }
        const r = actualR(t); if (r != null) rs.push(r);
      });
      rows.push({ key, n: list.length, net, wins: w, losses: l, winRate: w / list.length, avg: net / list.length,
        pf: gl > 0 ? gp / gl : (gp > 0 ? Infinity : null), avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null, trades: list });
    });
    return rows;
  }

  /* Average net P&L of trades that directly follow a win / loss (same account, time ordered). */
  function afterStreak(trades, beCap) {
    const s = trades.slice().sort(cmpTime);
    const afterWin = [], afterLoss = [], afterTwoLoss = [], other = [];
    for (let i = 1; i < s.length; i++) {
      const prev = classify(s[i - 1], beCap), cur = netOf(s[i]);
      if (prev === 'win') afterWin.push(cur);
      if (prev === 'loss') afterLoss.push(cur);
      if (i >= 2 && prev === 'loss' && classify(s[i - 2], beCap) === 'loss') afterTwoLoss.push(cur);
      else other.push(cur);
    }
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    return { afterWin: { n: afterWin.length, avg: avg(afterWin) }, afterLoss: { n: afterLoss.length, avg: avg(afterLoss) },
      afterTwoLoss: { n: afterTwoLoss.length, avg: avg(afterTwoLoss) }, other: { n: other.length, avg: avg(other) } };
  }

  /* Discipline score: share of trades that are "clean" (no mistake tags and plan not marked broken). */
  function disciplineScore(trades) {
    if (!trades.length) return null;
    const clean = trades.filter((t) => !(t.mistakes && t.mistakes.length) && t.followedPlan !== 'no').length;
    return { n: trades.length, clean, pct: clean / trades.length };
  }

  /* Rule compliance for a set of dates. Weighted; "na" and unanswered are excluded. */
  function compliance(rules, logs, dates) {
    let f = 0, b = 0, ff = 0, bb = 0;
    const ruleMap = {}; rules.forEach((r) => { ruleMap[r.id] = r; });
    const set = new Set(dates);
    logs.forEach((l) => {
      if (!set.has(l.date) || !ruleMap[l.ruleId]) return;
      const w = Number(ruleMap[l.ruleId].weight) || 1;
      if (l.status === 'followed') { f += w; ff++; } else if (l.status === 'broken') { b += w; bb++; }
    });
    return { followed: ff, broken: bb, pct: f + b > 0 ? f / (f + b) : null };
  }

  const api = { RATINGS, SESSIONS, CATEGORIES, MISTAKES, EMOTIONS, TRADE_TYPES, IMPULSIVE, SPECS, num, pad, round, tradeTime, cmpTime, netOf,
    classify, autoPnl, plannedRR, actualR, parseYMD, ymd, weekday, weekStart, addDays, stats, groupBy, afterStreak, disciplineScore, compliance };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { window.NM = window.NM || {}; window.NM.calc = api; }
})();
