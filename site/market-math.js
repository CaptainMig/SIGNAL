// One observation per session, never per story. Nulls are gaps, including at export.
export function pairs(sessions, scope, metric, outcome) {
  return sessions.flatMap(s => {
    const score = s.scores?.[scope]?.[metric];
    const y = outcome === 'move' ? Math.abs(s.change ?? NaN) : s[outcome];
    if (!score?.n || !Number.isFinite(score.mean) || !Number.isFinite(y)) return [];
    return [{date:s.date, x:score.mean, y, n:score.n, finished:s.scores.finished, scan:s.scores.scan}];
  });
}

export function fit(points) {
  const n = points.length;
  if (n < 3) return null;
  const mx = points.reduce((a,p) => a+p.x,0)/n;
  const my = points.reduce((a,p) => a+p.y,0)/n;
  let xx=0, xy=0, yy=0;
  for (const {x,y} of points) {
    xx += (x-mx)**2;
    yy += (y-my)**2;
    xy += (x-mx)*(y-my);
  }
  if (xx < 1e-14 || yy < 1e-14) return null;
  return { r:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))), slope:xy/xx, mx, my };
}

export function influence(points) {
  const full = fit(points);
  if (!full) return null;
  let worst = null;
  for (const p of points) {
    const reduced = fit(points.filter(a => a !== p));
    if (!reduced) return { date:p.date, r:null };
    const delta = Math.abs(full.r-reduced.r);
    if (!worst || delta > worst.delta) worst = {date:p.date, r:reduced.r, delta};
  }
  return worst;
}
