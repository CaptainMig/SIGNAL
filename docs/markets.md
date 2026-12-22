# Signal Markets

The national study lives at `/markets`. It reads only `/api/data?file=markets`. No additional model calls, browser credentials or scan writes. A separate workflow runs at 10:43 UTC Tuesday through Saturday. Visitors never contact a market provider.

## Data

The pilot contains 20 completed SPY sessions from November 23 to December 21, 2026. Derived ranges, returns and volume come from [SPY historical prices](https://stockanalysis.com/etf/spy/history/). The score source is the [archived ledger at the pilot cutoff](https://github.com/CaptainMig/SIGNAL/tree/3ab1e29af69a5152b766187c1d31ed42d6ddc5da/data). Thirteen sessions have usable scans. The seven missing sessions stay missing. The original pilot never absorbs follow-up observations.

For each market date use the newest scored national run completed in the preceding 24 hours, strictly before 09:30 America/New_York. Completion is the conservative availability time within the pipeline. It does not establish public posting time. Resolve carried rows from their archived runs. Preserve one record per session, including unmatched dates. Never recover old observations from a later rescore. Sensationalism and clickbait include headline-only scoring. Fidelity is restricted to full text and subject to selection effects. Business is the national business subset in pipeline/config.js.

Each pair carries date, run ID, completion time and per-metric sample counts. The SPY range is 100 × (high − low) / open. Return is 100 × (close − open) / open. Volume is rounded to hundredths of a million shares. Negative returns retain their sign except in absolute move. Each trading day has equal weight. The UI reports Pearson r, least-squares fit and the largest absolute leave-one-session-out change. The exploratory analysis does not adjust for prior volatility, common news, shortened sessions, changes in source mix, repeated stories or multiple testing. No inference of causality or profitability.

## Operations

- Run `npm test` and `node scripts/check-locked-terms.js`. Preview with `node scripts/dev-site.js` and open [Markets](http://localhost:4173/markets).
- With no key, the scheduled job keeps the existing study unchanged. For automatic updates, confirm permissions for public derived metrics first, then set the Actions secret `MARKETS_TWELVE_DATA_KEY` using an authorized [Twelve Data](https://support.twelvedata.com/en/articles/9935903-us-stock-market-data) account. Run the Signal Markets workflow on main. The provider adapter requests the most recent 500 daily SPY bars and drops the current Eastern day. Check the first new date against a completed regular session.
- For manual import, use `node scripts/markets.js /path/to/spy.csv` with authorized SPY regular sessions only, header `date,open,high,low,close,volume`, dates YYYY-MM-DD and volume in shares. The source must supply actual exchange dates including holidays omitted. Validate the diff before committing only data/markets.json. Keep raw quotes and credentials outside the repository.
- All prior rows are immutable during refresh. Errors abort before replacement. Missing premarket scans create a gap. A later provider revision or scanner correction requires a separately documented study version. Disable the independent workflow to pause imports.
- Follow-up primary comparison is business sensationalism versus SPY range. Review the first 90 matched follow-up sessions separately. Other selections are exploratory. Before any prediction claim, compare against a past-volatility baseline on untouched dates. Minute-level studies require finer collection times and a separate design.
