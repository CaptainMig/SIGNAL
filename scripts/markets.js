// Offline join. No scorer imports, no changes to scans or history.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseCsv } from '../site/csv.js';
import { FEEDS, packOf } from '../pipeline/config.js';

const business = new Set(FEEDS.filter(f => f.pack === 'national' && f.scope === 'business').map(f => f.name));
const eastern = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
});
const hour = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' });
const day = 86400000;
export const pilotEnd = '2026-12-21';

export function opening(date) {
  const noon = Date.parse(date + 'T12:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(noon) ||
      new Date(noon).toISOString().slice(0,10) !== date || [0,6].includes(new Date(noon).getUTCDay())) {
    throw Error('Invalid session date');
  }
  return noon + (9.5 - Number(hour.format(noon))) * 3600000;
}

export function bar(row) {
  const date = row.datetime ?? row.date;
  opening(date);
  const [o,h,l,c,v] = ['open','high','low','close','volume'].map(k => {
    const x = row[k];
    if (!['string','number'].includes(typeof x) || !Number.isFinite(+x) || +x <= 0) throw Error('Missing or invalid OHLCV');
    return +x;
  });
  if (l > Math.min(o,c) || h < Math.max(o,c) || !Number.isSafeInteger(v)) throw Error('Inconsistent OHLCV');
  return { date, range: +(100*(h-l)/o).toFixed(6), change: +(100*(c/o-1)).toFixed(6), volume: +(v/1e6).toFixed(2) };
}

export async function download(key, request = fetch) {
  const url = new URL('https://api.twelvedata.com/time_series');
  url.search = new URLSearchParams({ symbol:'SPY', interval:'1day', outputsize:'500', apikey:key });
  const response = await request(url, { signal:AbortSignal.timeout(20000), redirect:'error' });
  if (!response.ok) throw Error('Market feed HTTP ' + response.status);
  const out = await response.json();
  if (out.meta?.symbol !== 'SPY' || out.meta?.interval !== '1day' || !Array.isArray(out.values) || !out.values.length)
    throw Error('Unexpected SPY feed');
  return out.values;
}

// Preserve the first completed observation. A later revision must be reviewed separately.
export function extend(sessions, rows, now = Date.now()) {
  const today = eastern.format(now);
  const known = new Set(sessions.map(s => s.date));
  const seen = new Set();
  const result = [...sessions];
  for (const row of rows) {
    const date = row.datetime ?? row.date;
    opening(date);
    if (date >= today || date <= pilotEnd) continue;
    if (seen.has(date)) throw Error('Duplicate session');
    seen.add(date);
    if (!known.has(date)) result.push(bar(row));
  }
  return result.sort((a,b) => a.date.localeCompare(b.date));
}

function summarize(rows) {
  const result = {};
  for (const key of ['sens','click','fidelity']) {
    const values = rows.filter(r => key !== 'fidelity' || r.final.source === 'fulltext')
      .map(r => r.final[key]).filter(x => Number.isFinite(x) && x >= 0 && x <= 10);
    if (values.length) result[key] = { n:values.length, mean:values.reduce((s,x) => s+x,0) / values.length };
  }
  return result;
}

export async function match(date, history, read) {
  const open = opening(date);
  const candidates = history.filter(h => {
    const t = Date.parse(h.finished_at);
    return t < open && t >= open - day && h.rows_scored > 0;
  }).sort((a,b) => Date.parse(b.finished_at) - Date.parse(a.finished_at));
  for (const h of candidates) {
    const run = await read(h.run_id);
    if (run.dryRun) continue;
    if (run.finishedAt !== h.finished_at) throw Error('Ambiguous ledger timestamp');
    const rows = [...run.rows];
    const prior = new Map();
    for (const ref of run.carried || []) {
      if (!prior.has(ref.run)) {
        const source = await read(ref.run);
        if (!(Date.parse(source.finishedAt) <= Date.parse(run.finishedAt))) throw Error('Future reference');
        prior.set(ref.run, new Map(source.rows.map(r => [r.id,r])));
      }
      const row = prior.get(ref.run).get(ref.id);
      if (!row) throw Error('Missing carried row');
      rows.push(row);
    }
    const scored = rows.filter(r => packOf(r) === 'national' && r.final && r.final.source !== 'unscored');
    if (scored.length !== h.rows_scored || new Set(scored.map(r => r.id)).size !== scored.length)
      throw Error('Inconsistent national scan ' + h.run_id);
    return { scan:run.id, finished:run.finishedAt, national:summarize(scored),
      business:summarize(scored.filter(r => business.has(r.publication))) };
  }
  return null;
}

async function main() {
  const file = 'data/markets.json';
  const input = JSON.parse(await readFile(file,'utf8'));
  if (input.symbol !== 'SPY') throw Error('Expected SPY');
  const key = process.env.MARKETS_TWELVE_DATA_KEY;
  const csv = process.argv[2];
  const rows = csv ? parseCsv(await readFile(csv,'utf8')) : key ? await download(key) : [];
  if (!key && !csv) console.log('No feed configured. Using archived sessions only.');
  const sessions = extend(input.sessions, rows);
  const history = parseCsv(await readFile('data/history.csv','utf8'));
  const read = async id => {
    if (!/^\d{4}-\d\d-\d\dT\d\d(\.\d+)?$/.test(id)) throw Error('Invalid scan ID');
    const run = JSON.parse(await readFile('data/scans/' + id.replace('T','/') + '.json','utf8'));
    if (run.id !== id) throw Error('Scan ID mismatch');
    return run;
  };
  for (const s of sessions) {
    if (!Object.hasOwn(s, 'scores')) s.scores = await match(s.date, history, read);
  }
  const result = { symbol:'SPY', pilotEnd, sessions };
  await writeFile(file+'.tmp', JSON.stringify(result,null,2)+'\n');
  await rename(file+'.tmp',file);
  console.log(sessions.length, 'sessions,', sessions.filter(s => s.scores).length, 'matched');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error('Market refresh failed. Check SPY feed and ledger integrity.'); process.exitCode = 1; });
}
