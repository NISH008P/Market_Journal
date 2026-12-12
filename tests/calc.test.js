const assert = require('assert');
const C = require('../js/calc.js');
let n = 0, ran = 0; const t = (name, fn) => { fn(); ran++; console.log('ok -', name); };
let seq = 0; const T = (date, pnl, extra) => Object.assign({ id: date + pnl, date, pnl, fees: 0, createdAt: seq++ }, extra);

t('net, win rate, profit factor, expectancy', () => {
  const s = C.stats([T('2026-01-01', 100), T('2026-01-02', -50), T('2026-01-03', 200), T('2026-01-04', -50)], { startBal: 1000, beCap: 0 });
  assert.strictEqual(s.net, 200); assert.strictEqual(s.balance, 1200); assert.strictEqual(s.winRate, 0.5);
  assert.strictEqual(s.profitFactor, 3); assert.strictEqual(s.expectancy, 50); assert.strictEqual(s.returnPct, 0.2);
});
t('fees reduce net', () => { const s = C.stats([T('2026-01-01', 100, { fees: 10 })], { startBal: 0 }); assert.strictEqual(s.net, 90); });
t('max drawdown from peak', () => {
  const s = C.stats([T('2026-01-01', 100), T('2026-01-02', -30), T('2026-01-03', -40), T('2026-01-04', 20)], { startBal: 1000, beCap: 0 });
  assert.strictEqual(s.maxDD, 70); assert.ok(Math.abs(s.maxDDPct - 70 / 1100) < 1e-9);
});
t('breakeven cap classifies small trades as BE', () => {
  const s = C.stats([T('2026-01-01', 10), T('2026-01-02', -15), T('2026-01-03', 16)], { startBal: 0, beCap: 15 });
  assert.strictEqual(s.be, 2); assert.strictEqual(s.wins, 1); assert.strictEqual(s.losses, 0);
});
t('unavailable stats are null, not zero', () => {
  const e = C.stats([], { startBal: 100 }); assert.strictEqual(e.winRate, null); assert.strictEqual(e.profitFactor, null); assert.strictEqual(e.maxDD, null);
  const w = C.stats([T('2026-01-01', 5)], { startBal: 100 }); assert.strictEqual(w.avgLoss, null); assert.strictEqual(w.sharpe, null); assert.strictEqual(w.profitFactor, Infinity);
});
t('streaks', () => {
  const s = C.stats([T('2026-01-01', 5), T('2026-01-02', 5), T('2026-01-03', 5), T('2026-01-04', -5), T('2026-01-05', -5)], { startBal: 0, beCap: 0 });
  assert.strictEqual(s.longestWin, 3); assert.deepStrictEqual(s.currentStreak, { type: 'loss', count: 2 });
});
t('auto P&L: XAUUSD buy 1 lot, 2000 -> 2005 = $500; sell reverses', () => {
  assert.strictEqual(C.autoPnl({ entryPrice: 2000, exitPrice: 2005, size: 1, multiplier: 100, direction: 'BUY' }), 500);
  assert.strictEqual(C.autoPnl({ entryPrice: 2000, exitPrice: 2005, size: 1, multiplier: 100, direction: 'SELL' }), -500);
  assert.strictEqual(C.autoPnl({ entryPrice: 1.1, exitPrice: 1.101, size: 1, direction: 'BUY' }), null, 'no multiplier -> no guess');
});
t('planned RR from SL/TP, rejects wrong-side stops', () => {
  assert.strictEqual(C.plannedRR({ entryPrice: 100, sl: 95, tp: 110, direction: 'BUY' }), 2);
  assert.strictEqual(C.plannedRR({ entryPrice: 100, sl: 105, tp: 90, direction: 'SELL' }), 2);
  assert.strictEqual(C.plannedRR({ entryPrice: 100, sl: 105, tp: 110, direction: 'BUY' }), null);
});
t('actual R needs risk', () => { assert.strictEqual(C.actualR({ pnl: 200, fees: 0, risk: 100 }), 2); assert.strictEqual(C.actualR({ pnl: 200 }), null); });
t('dates: weekday and week start are timezone-proof', () => {
  assert.strictEqual(C.weekday('2026-10-29'), 4); assert.strictEqual(C.weekStart('2026-10-29'), '2026-10-26'); assert.strictEqual(C.addDays('2026-12-31', 1), '2027-01-01');
});
t('groupBy with tag arrays', () => {
  const r = C.groupBy([T('2026-01-01', -10, { mistakes: ['A', 'B'] }), T('2026-01-02', -20, { mistakes: ['A'] })], (x) => x.mistakes, 0);
  assert.strictEqual(r.find((g) => g.key === 'A').net, -30); assert.strictEqual(r.find((g) => g.key === 'B').n, 1);
});
t('afterStreak', () => {
  const a = C.afterStreak([T('2026-01-01', 5), T('2026-01-02', -5), T('2026-01-03', -5), T('2026-01-04', -9)], 0);
  assert.strictEqual(a.afterWin.avg, -5); assert.strictEqual(a.afterLoss.n, 2); assert.strictEqual(a.afterTwoLoss.avg, -9);
});
t('compliance is weighted and ignores N/A', () => {
  const rules = [{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }, { id: 'c', weight: 1 }];
  const logs = [{ date: 'd', ruleId: 'a', status: 'followed' }, { date: 'd', ruleId: 'b', status: 'broken' }, { date: 'd', ruleId: 'c', status: 'na' }];
  assert.strictEqual(C.compliance(rules, logs, ['d']).pct, 0.75); assert.strictEqual(C.compliance(rules, [], ['d']).pct, null);
});
t('discipline score', () => {
  const d = C.disciplineScore([T('2026-01-01', 1, { mistakes: [] }), T('2026-01-02', 1, { mistakes: ['FOMO Entry'] }), T('2026-01-03', 1, { followedPlan: 'no' }), T('2026-01-04', 1)]);
  assert.strictEqual(d.pct, 0.5);
});

// importer helpers (io.js needs a window, so stub the minimum)
global.window = { NM: { ui: { h() {}, toast() {}, modal() {}, confirmDialog() {}, download() {}, money() {}, fmtDate() {}, uid: () => Math.random().toString(36), icon() {} }, calc: C, store: { acct: () => ({ defaultSession: 'NY AM' }), trades: () => [] } } };
global.document = {}; global.NM = global.window.NM; require('../js/io.js'); const io = global.window.NM.io;
t('CSV parser: quotes, commas, newlines, BOM, semicolons', () => {
  const r = io.parseCSV('﻿a,b,c\r\n1,"x, ""y""",3\r\n"multi\nline",5,6\r\n'); assert.deepStrictEqual(r[1], ['1', 'x, "y"', '3']); assert.strictEqual(r[2][0], 'multi\nline');
  assert.deepStrictEqual(io.parseCSV('a;b\n1;2')[1], ['1', '2']);
});
t('number + date parsing', () => {
  assert.strictEqual(io.parseNum('$1,234.50'), 1234.5); assert.strictEqual(io.parseNum('(45.2)'), -45.2); assert.ok(isNaN(io.parseNum('abc'))); assert.strictEqual(io.parseNum(''), null);
  assert.deepStrictEqual(io.parseDateTime('2026.03.05 14:07:09'), { date: '2026-03-05', time: '14:07' });
  assert.strictEqual(io.parseDateTime('03/04/2026', 'DMY').date, '2026-04-03'); assert.strictEqual(io.parseDateTime('03/04/2026', 'MDY').date, '2026-03-04');
  assert.strictEqual(io.parseDateTime('2026-02-31'), null);
});
t('MT5 positions preset: duplicate headers, costs become fees', () => {
  const rows = io.parseCSV('Time,Position,Symbol,Type,Volume,Price,S / L,T / P,Time,Price,Commission,Swap,Profit\n2026.03.05 10:00:00,111,XAUUSD,buy,0.1,2000,1990,2020,2026.03.05 11:00:00,2010,-0.7,-0.3,100\n');
  const keys = io.uniqueHeaders(rows[0]); const p = io.detectPreset(keys); assert.strictEqual(p, 'mt5');
  const res = io.buildTrades(rows.slice(1), keys, io.autoMap(keys, p), p, 'MDY', 'acc'); assert.strictEqual(res.errors.length, 0);
  const tr = res.trades[0]; assert.strictEqual(tr.pnl, 100); assert.strictEqual(tr.fees, 1); assert.strictEqual(tr.direction, 'BUY'); assert.strictEqual(tr.entryPrice, 2000); assert.strictEqual(tr.exitPrice, 2010); assert.strictEqual(tr.exitTime, '11:00');
});
t('Tradovate preset: sell-first becomes SELL', () => {
  const rows = io.parseCSV('symbol,qty,buyPrice,sellPrice,pnl,boughtTimestamp,soldTimestamp\nNQZ6,1,100,110,$-200.00,03/05/2026 10:05:00,03/05/2026 09:30:00\n');
  const keys = io.uniqueHeaders(rows[0]); const p = io.detectPreset(keys); assert.strictEqual(p, 'tradovate');
  const res = io.buildTrades(rows.slice(1), keys, io.autoMap(keys, p), p, 'MDY', 'acc'); assert.strictEqual(res.errors.length, 0, JSON.stringify(res.errors));
  assert.strictEqual(res.trades[0].direction, 'SELL'); assert.strictEqual(res.trades[0].pnl, -200); assert.strictEqual(res.trades[0].entryPrice, 110);
});
t('invalid rows reported with line numbers', () => {
  const rows = io.parseCSV('date,symbol,profit\n2026-01-01,EURUSD,10\nnotadate,EURUSD,abc\n2026-01-03,,5\n'); const keys = io.uniqueHeaders(rows[0]);
  const res = io.buildTrades(rows.slice(1), keys, io.autoMap(keys, 'generic'), 'generic', 'MDY', 'a'); assert.strictEqual(res.trades.length, 1); assert.strictEqual(res.errors.length, 2); assert.strictEqual(res.errors[0].line, 3);
});
console.log('\nAll ' + ran + ' tests passed');
