# Nish Markets — personal trading journal

A fast, private, offline-capable trading journal. No build step, no server, no accounts, no cost.
Plain HTML + CSS + JavaScript (no frameworks, no CDN), so it works offline once opened.

## Run locally

Browsers block some features (IndexedDB persistence, offline mode) on `file://`, so serve the folder:

```bash
cd nish-markets
python3 -m http.server 8080      # or: npx serve .
# open http://localhost:8080
```

On macOS Python 3 is built in. Use the same address each time: browser storage is tied to the address
(`localhost:8080` and `localhost:3000` are different journals).

## Deploy online for free (pick one)

The app is a static site, so any static host works. Your trades are **not** uploaded: they stay in the browser of whichever device you use.

- **Cloudflare Pages / Netlify Drop (easiest):** drag the `nish-markets` folder onto netlify.com/drop, or create a Cloudflare Pages project with "Upload assets".
- **GitHub Pages:** push the folder to a GitHub repo → Settings → Pages → Deploy from branch → `/ (root)`.
- **Vercel:** `npx vercel` inside the folder (framework "Other", no build command).

HTTPS (provided by all of the above) is required for the offline service worker and for the passcode hashing.

## Where your data lives

In **IndexedDB in your browser**, on that device only. It survives closing the browser and restarting your Mac. It is **not**
synced between devices, and clearing site data deletes it. Use **Settings → Download full backup (JSON)** regularly.
Restore with **Settings → Restore from backup** (Merge or Replace; Replace downloads a safety copy first).

## Features

Dashboard (balance, return, win rate, profit factor, expectancy, drawdown, streaks, equity curve, daily P&L, discipline score) ·
Trade Log (search, 9 filters, sorting, pagination, bulk delete, edit / duplicate / delete) · full New Trade form (C- to A+ or stars, mistakes,
psychology, screenshots, auto P&L) · Calendar (month/week, daily P&L, add trade on a date) · Analytics (20+ breakdowns, filters) ·
Psychology (checklists, behaviour cost, evidence-based answers) · Rules (daily check-in, weighted compliance, history, reorder) ·
Insights (rule-based, sample size on every card) · News (needs free key) · Multiple accounts · CSV / MT5 / Tradovate import ·
CSV + JSON export · optional passcode lock · dark/light theme.

## Notes on accuracy

- **P&L is never guessed.** Auto-calculation needs entry, exit, size *and* a contract multiplier (value of a 1.00 move per lot). Common symbols are
  pre-filled (e.g. XAUUSD = 100) but brokers differ, so check it, or type P&L manually. JPY pairs and others have no default.
- Anything that cannot be computed shows "n/a" / "—", never a fake 0 (e.g. Sharpe needs ≥10 trading days; profit factor needs a loser).
- Trade dates are plain calendar dates, so timezones can never move a trade to another day.
- Demo data is a separate "Demo (fictional data)" account and never mixes with your real statistics.

## Import

CSV only. Auto-detects Nish Markets, MT5 "Positions" CSV and Tradovate Performance CSV; any other CSV can be mapped column by column. Preview shows invalid rows and
duplicates before anything is saved. There is no live broker connection. MT5's HTML/XLSX reports must be saved as CSV first.

## News (optional, free)

The economic calendar loads from a public feed with no key. For headlines, register free at finnhub.io, paste the key on the News page. It is stored only in your browser and excluded from backups.

## Tests

```bash
node tests/calc.test.js      # calculation engine + CSV importer
```

## Limitations

No cloud sync / multi-device, no real-time prices, no live broker APIs, no password reset (there is no online account). The passcode lock stops casual access but does not
encrypt browser storage. Screenshots are stored inside the browser database and make backups larger.
