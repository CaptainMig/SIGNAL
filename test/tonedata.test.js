import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialToneState, isConsecutive, dayGrid, dotRadius, eligibleOutlets, outletTrail, overallTrail, pointHeadlines, trailDays } from '../site/tonedata.js';

function daily() {
  const days = [];
  for (let i = 0; i < 40; i++) {
    const day = `2026-10-${String(15 + i).padStart(2, '0')}`.replace(/2026-10-(3[2-9]|4\d)/, (m, d) => `2026-11-${String(Number(d) - 31).padStart(2, '0')}`);
    days.push({
      day,
      n: 100,
      sens: 2 + (i % 5) / 10,
      click: 2 + (i % 3) / 10,
      rows: 100,
      outlets: { Big: { n: 10, sens: 3, click: 2 }, Small: { n: i % 2, sens: 1, click: 1 } },
      grid: [{ sens: 2, click: 2, n: 3, verdicts: { VERIFIED: 2, CONTEXTUAL: 1 }, dominant: 'VERIFIED', ids: ['a', 'b', 'c'] }],
      models: i < 20 ? ['m1'] : ['m2'],
      promptHashes: ['p'],
      scorerChanged: i === 20,
      titles: i >= 38 ? { a: { t: 'Headline a', o: 'Big', v: 'VERIFIED' } } : undefined,
    });
  }
  return { days };
}

test('trail is the last 30 days with ages and scorer-change markers', () => {
  const d = daily();
  assert.equal(trailDays(d).length, 30);
  const t = overallTrail(d);
  assert.equal(t.length, 30);
  assert.equal(t[0].age, 29);
  assert.equal(t[29].age, 0);
  assert.equal(t.filter((p) => p.scorerChanged).length, 1);
  assert.equal(t.find((p) => p.scorerChanged).models[0], 'm2');
});

test('eligible outlets need at least 20 rows in the window; outlet trails skip days without a centroid', () => {
  const d = daily();
  assert.deepEqual(eligibleOutlets(d), [{ outlet: 'Big', rows: 300 }]);
  assert.equal(eligibleOutlets(d, { minRows: 10 }).length, 2);
  assert.equal(outletTrail(d, 'Big').length, 30);
  assert.equal(outletTrail(d, 'Nope').length, 0);
});

test('day grid, dot radius, and headlines for a tapped point', () => {
  const d = daily();
  const last = d.days[39].day;
  const g = dayGrid(d, last);
  assert.equal(g.grid.length, 1);
  assert.ok(g.titles);
  assert.deepEqual(dayGrid(d, '1999-01-01'), { day: '1999-01-01', grid: [], titles: null, n: 0 });
  assert.ok(dotRadius(1) < dotRadius(4) && dotRadius(4) < dotRadius(100));
  assert.equal(dotRadius(100000), 14);
  const latest = [{ id: 'b', title: 'Headline b', publication: 'Big', final: { verdict: 'CONTEXTUAL' } }];
  const h = pointHeadlines(g.grid[0], g.titles, latest);
  assert.deepEqual(h.items.map((x) => x.id), ['a', 'b']);
  assert.equal(h.items[1].verdict, 'CONTEXTUAL');
  assert.equal(h.unknown, 1, 'id c is neither titled nor in the current view');
  assert.equal(h.more, 0);
  assert.equal(pointHeadlines({ n: 60, ids: ['a'] }, g.titles, []).more, 59);
});

test('favorites preselect an eligible outlet without drawing any trails on load', () => {
  const days = [{ n: 2 }, { n: 1 }, { n: 0 }];
  const eligible = [{ outlet: 'A' }, { outlet: 'B' }];
  const s = initialToneState(days, eligible, new Set(['Other pack', 'B']));
  assert.equal(s.i, 1);
  assert.equal(s.mode, 'dots');
  assert.equal(s.outlet, 'B');
  assert.equal(s.compare, false);
  assert.equal(s.len, 7);
  assert.equal(initialToneState(days, eligible).outlet, 'A');
  assert.equal(initialToneState([{ n: 0 }], []).i, 0);
  assert.equal(initialToneState(days, []).outlet, null);
});

test('steps cross a year boundary but never a missed date or a skipped observation', () => {
  const days = ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-05'].map((day) => ({ day }));
  assert.ok(isConsecutive(days, 0, 1));
  assert.ok(!isConsecutive(days, 0, 2));
  assert.ok(!isConsecutive(days, 2, 3));
});

test('the inspector can reuse the current view index without changing title precedence or counts', () => {
  const cell = { ids: ['a', 'b', 'c'], n: 4 };
  const rows = [{ id: 'a', title: 'Current' }, { id: 'b', title: 'Fallback', publication: 'B' }];
  const index = new Map(rows.map((row) => [row.id, row]));
  const titles = { a: { t: 'Daily', o: 'A', v: null } };
  const result = pointHeadlines(cell, titles, index);
  assert.deepEqual(result, pointHeadlines(cell, titles, rows));
  assert.deepEqual(result.items.map((r) => r.title), ['Daily', 'Fallback']);
  assert.equal(result.unknown, 1);
  assert.equal(result.more, 1);
});

test('tone panel handles a pending feed, an empty day and a pack with eligible outlets', async () => {
  const { renderToneSection } = await import('../site/tone.js');
  assert.match(renderToneSection({}), /NEXT RUN/);
  const empty = renderToneSection({ daily: { days: [{ day: '2027-01-01', n: 0 }] } });
  assert.match(empty, /data-mode="outlet" disabled/);
  const ready = renderToneSection({ daily: daily() });
  assert.match(ready, /data-mode="dots" aria-pressed="true"/);
  assert.doesNotMatch(ready, /data-mode="outlet" disabled/);
  assert.match(ready, /id="tone-scrub"/);
});
