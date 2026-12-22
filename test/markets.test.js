import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bar, download, extend, match, opening } from '../scripts/markets.js';
import { fit, influence, pairs } from '../site/market-math.js';
import { packPath } from '../api/_ledger.js';

const input = {date:'2026-12-23',open:'100',high:'102',low:'97',close:'98',volume:'1250000'};
const now = Date.parse('2026-12-24T06:01Z');
test('SPY range and return start at open, volume is millions', () => {
  assert.deepEqual(bar(input), {date:input.date,range:5,change:-2,volume:1.25});
  for (const bad of [{low:99},{high:97},{volume:null},{open:0},{date:'2026-12-26'},{close:'NaN'},{date:'2026-11-31'}])
    assert.throws(() => bar({...input,...bad}));
});
test('New York session cutoff follows DST', () => {
  assert.equal(opening('2026-12-23'),Date.parse('2026-12-23T14:30Z'));
  assert.equal(opening('2027-06-01'),Date.parse('2027-06-01T13:30Z'));
});
test('current ET day and pilot are excluded, later revisions never replace records', () => {
  assert.deepEqual(extend([], [input],Date.parse('2026-12-24T04:58Z')),[]);
  assert.deepEqual(extend([], [{...input,date:'2026-12-21'}],now),[]);
  const once=extend([], [input],now);
  assert.deepEqual(once,[bar(input)]);
  assert.deepEqual(extend(once,[{...input,low:93}],now),once);
  assert.throws(()=>extend([], [input,input],now));
});
test('feed accepts SPY daily only and rejects HTTP, empty or wrong-symbol results', async () => {
  const response = data => async () => ({ok:true,json:async()=>data});
  const good = {meta:{symbol:'SPY',interval:'1day'},values:[input]};
  assert.deepEqual(await download('dummy',response(good)),[input]);
  await assert.rejects(download('dummy',async()=>({ok:false,status:429})));
  for(const bad of [{},{...good,values:[]},{...good,meta:{symbol:'QQQ',interval:'1day'}}])
    await assert.rejects(download('dummy',response(bad)));
});
const record = (id,at,n=1) => ({run_id:id,finished_at:at,rows_scored:n});
const row = (id,source='tone') => ({id, publication:'CNBC',final:{source,sens:2,click:0,fidelity:8}});
const target = record('pre','2026-12-23T14:29:59Z',2);
const run = {id:'pre',finishedAt:target.finished_at,rows:[row('a'),{...row('b'),pack:'regional'}],
  carried:[{id:'c',run:'prior'}]};
const prior = {finishedAt:'2026-12-22T16:20Z',rows:[row('c','fulltext')]};
test('uses latest scored scan strictly before the open, resolves references and isolates national feeds',async()=>{
  const history=[record('at','2026-12-23T14:30Z'),target,record('late','2026-12-23T15:00Z'),
    record('none','2026-12-23T14:29:59.999Z',0),record('early','2026-12-23T10:00Z')];
  const s=await match(input.date,history,async id => ({pre:run,prior})[id]);
  assert.equal(s.scan,'pre');
  assert.deepEqual(s.national,s.business);
  assert.deepEqual(s.business.sens,{n:2,mean:2});
  assert.deepEqual(s.business.fidelity,{n:1,mean:8});
  assert.deepEqual(s.business.click,{n:2,mean:0});
});
test('stale and dry scans are gaps, broken provenance aborts the update',async()=>{
  assert.equal(await match(input.date,[record('old','2026-12-22T14:29Z'),target],async()=>({dryRun:true})),null);
  for (const bad of [{...prior,rows:[]},{...prior,finishedAt:'2026-12-23T19:00Z'}])
    await assert.rejects(match(input.date,[target],async id=>id==='pre'?run:bad));
  await assert.rejects(match(input.date,[target],async()=>({...run,rows:[row('a'),row('a')],carried:[]})));
  assert.equal(packPath('markets','regional'),null);
});
test('paired days are the unit, signed and absolute changes are distinct, missing scores stay missing',()=>{
  const sessions=[{...bar(input),scores:{business:{click:{mean:0,n:22}}}},{...bar(input),scores:null}];
  assert.deepEqual(pairs(sessions,'business','click','move').map(p=>[p.x,p.y]),[[0,2]]);
  assert.equal(pairs(sessions,'business','click','change')[0].y,-2);
  assert.deepEqual(pairs(sessions,'business','fidelity','move'),[]);
});
test('constant or tiny datasets do not display a correlation',()=>{
  assert.equal(fit([{x:0,y:1},{x:1,y:2}]),null);
  assert.equal(fit([1,2,3].map(x=>({x,y:0}))),null);
  assert.equal(fit([1,2,3].map(x=>({x,y:-x}))).r,-1);
});
test('frozen pilot replicates the exploratory results after the market ledger grows',async()=>{
  const data=JSON.parse(await readFile('data/markets.json','utf8'));
  const sessions=data.sessions.filter(s=>s.date<=data.pilotEnd);
  const pts=pairs(sessions,'business','sens','range');
  assert.equal(sessions.length,20);
  assert.equal(pts.length,13);
  assert.equal(fit(pts).r.toFixed(3),'0.677');
  const worst=influence(pts);
  assert.equal(worst.date,'2026-11-25');
  assert.equal(worst.r.toFixed(3),'0.473');
  assert.equal(fit(pairs(sessions,'business','sens','change')).r.toFixed(3),'0.127');
  assert.ok(pts.every(p=>Date.parse(p.finished)<opening(p.date)));
});
