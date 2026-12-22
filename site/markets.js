import { pairs, fit, influence } from './market-math.js';
import { esc, fmt } from './ui.js';

const metrics = {sens:'Sensationalism', click:'Clickbait', fidelity:'Full-text fidelity'};
const outcomes = {range:'Trading range', move:'Absolute move', change:'Signed return', volume:'Volume'};
const dayLabel = d => new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const signed = n => fmt.signed(n,3);
const pct = (n,k) => k === 'volume' ? n.toFixed(2)+'M' : n.toFixed(2)+'%';
const field = (name,label,options,value) => `<label><span>${label}</span>
  <select name="${name}">${Object.entries(options).map(([k,v]) =>
    `<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('')}</select></label>`;

function plot(points, model, selected, state, narrow) {
  const w = narrow ? 350 : 740, h = narrow ? 285 : 325;
  const left = narrow ? 47 : 56, right = w-20, bottom = h-40, top = 22;
  function axis(series, start, end) {
    const a=Math.min(...series), b=Math.max(...series);
    const target=(b-a || 1)/4;
    const base=10**Math.floor(Math.log10(target));
    const step=[1,2,2.5,5,10].map(v=>v*base).find(v=>v>=target);
    const lo=Math.floor(a/step)*step, hi=Math.ceil(b/step)*step;
    const bound=hi===lo ? hi+step : hi;
    const ticks=Array.from({length:1+Math.round((bound-lo)/step)}, (_,i) => +(lo+i*step).toFixed(5));
    return { at:t=>start+(end-start)*(t-lo)/(bound-lo), ticks };
  }
  const xs = points.map(p=>p.x);
  const x=axis(xs,left,right), y=axis(points.map(p=>p.y),bottom,top);
  const line = model && (a=>y.at(model.my+model.slope*(a-model.mx)));
  const a=Math.min(...xs), b=Math.max(...xs);
  const unit=state.outcome==='volume'?'M':'%';
  const selectedPoint=points.find(p=>p.date===selected);
  const dots = [...points].sort((p,q)=>Number(p===selectedPoint)-Number(q===selectedPoint));
  return `<svg class="mk-chart" viewBox="0 0 ${w} ${h}" role="group" aria-label="${metrics[state.metric]} compared with SPY ${outcomes[state.outcome]}">
  <defs><clipPath id="mk-clip"><rect x="${left}" y="${top}" width="${right-left}" height="${bottom-top}"/></clipPath></defs>
  ${x.ticks.map(t=>`<path d="M${x.at(t)} ${top}V${bottom}"/><text x="${x.at(t)}" y="${bottom+24}" text-anchor="middle">${t}</text>`).join('')}
  ${y.ticks.map(t=>`<path d="M${left} ${y.at(t)}H${right}"/><text x="${left-10}" y="${y.at(t)+4}" text-anchor="end">${t}${unit}</text>`).join('')}
  ${model?`<path class="mk-fit" clip-path="url(#mk-clip)" d="M${x.at(a)} ${line(a)}L${x.at(b)} ${line(b)}"/>`:''}
  ${selectedPoint?`<path class="mk-guide" d="M${left} ${y.at(selectedPoint.y)}H${x.at(selectedPoint.x)}V${bottom}"/>`:''}
  ${dots.map(p=>`<g transform="translate(${x.at(p.x)} ${y.at(p.y)})" role="button" tabindex="0" data-point="${esc(p.date)}" aria-pressed="${selected===p.date}" aria-label="${dayLabel(p.date)}, score ${p.x.toFixed(2)}, ${pct(p.y,state.outcome)}">
    <title>${dayLabel(p.date)} · ${p.x.toFixed(2)} / ${pct(p.y,state.outcome)}</title>
    <circle r="13" class="mk-target"/><circle r="6" class="mk-dot"/></g>`).join('')}
  </svg>`;
}

export function mountMarkets(root, study) {
  if (study?.symbol !== 'SPY' || !Array.isArray(study.sessions)) throw Error('Invalid market study');
  const state={scope:'business',metric:'sens',outcome:'range',period:'pilot'};
  let selected, excluded;
  const hasForward = study.sessions.some(s=>s.date>study.pilotEnd);
  root.innerHTML=`<section class="mk">
    <div class="mk-heading">
      <div><div class="mk-tag">NATIONAL FEEDS &nbsp;/&nbsp; EXPLORATORY STUDY</div>
      <h1>Headlines &amp; markets</h1>
      <p>How do premarket headline scores relate to the S&amp;P 500 ETF’s next trading session?</p></div>
      <div class="mk-end"><span>SPY &nbsp;·&nbsp; DAILY</span><small id="mk-date"></small></div>
    </div>
    <div class="mk-controls">
      ${field('scope','Coverage',{business:'Business feeds',national:'All national feeds'},state.scope)}
      ${field('metric','Headline score',metrics,state.metric)}
      ${field('outcome','SPY measure',outcomes,state.outcome)}
      ${field('period','Sample',{pilot:'Original pilot',forward:'Follow-up'},state.period)}
    </div>
    <div id="mk-result"></div>
    <details class="mk-notes"><summary>Method &amp; data sources</summary>
    <p>We take the latest scored national scan completed in the 24 hours before 9:30 a.m. New York time. A scan can include earlier headlines. Each dot represents a trading session. A missing score is a gap. Repeated stories, shared events and earlier market moves can affect both measures.</p>
    <p>Business feeds include CNBC, Fortune, Financial Times and The Wall Street Journal via Google News. Scores range from 0 to 10. Sensationalism and clickbait include headline-only scores. Fidelity uses only articles scored against full text, a selected subset. Headline counts apply to the selected metric and may repeat across days.</p>
    <p>Trading range is (high − low) / open. Signed return is (close − open) / open. Absolute move removes the sign. Volume is millions of shares. The line is a least-squares fit. Pearson r is undefined for constant data and hidden below three pairs. We remove each session once to find the most influential date.</p>
    <p>The pilot uses <a href="https://stockanalysis.com/etf/spy/history/">historical SPY data</a> through Dec 21, 2026 and <a href="https://github.com/CaptainMig/SIGNAL/tree/main/data/scans">Signal’s scan archive</a>. Follow-up sessions start after that cutoff. Only completed daily observations are included. Multiple comparisons, partial trading days and small samples limit interpretation. This study cannot establish cause or trading performance.</p>
    </details></section>`;
  const result=root.querySelector('#mk-result');
  const render = () => {
    const sessions=study.sessions.filter(s=>(s.date<=study.pilotEnd)===(state.period==='pilot'));
    const all=pairs(sessions,state.scope,state.metric,state.outcome);
    const points=all.filter(p=>p.date!==excluded);
    const model=fit(points), worst=influence(all);
    const {metric,outcome}=state;
    const p=points.find(t=>t.date===selected) || points.find(t=>t.date===worst?.date) || points.at(-1);
    selected=p?.date;
    root.querySelector('#mk-date').textContent=sessions.length ?
      dayLabel(sessions[0].date)+' – '+dayLabel(sessions.at(-1).date)+', '+sessions.at(-1).date.slice(0,4) : 'After Dec 21, 2026';
    const formatTime=t=>fmt.dateEt(t)+' · '+fmt.et(t);
    const data=[['date','finished_utc','scope','headlines',metric,outcome+(outcome==='volume'?'_millions':'_pct')],
      ...points.map(t=>[t.date,t.finished,state.scope,t.n,t.x,t.y])].map(row=>row.join(',')).join('\n');
    result.innerHTML=`<div class="mk-panel">
      <div class="mk-plot">
        <div class="mk-label"><b>SPY ${outcomes[outcome].toLowerCase()}</b>
        <span>${points.length} paired sessions</span></div>
        <div id="mk-svg"></div>
        ${p?`<div class="mk-caption">${metrics[metric]} score &nbsp;→</div>
        <div class="mk-inspect">
          <strong>${dayLabel(p.date)}</strong>
          <span>${p.n} headlines</span><span>Score <b>${p.x.toFixed(2)}</b></span><span>${outcomes[outcome]} <b>${pct(p.y,outcome)}</b></span>
          <small>Scan finished ${formatTime(p.finished)}</small>
        </div>`:`<p class="mk-empty">${hasForward || state.period==='pilot'?'No matching scores for this selection.':'No follow-up sessions yet. The pilot stays separate.'}</p>`}
      </div>
      <aside class="mk-stats" aria-live="polite">
        <div class="mk-tag">PEARSON CORRELATION</div>
        <div class="mk-number">${signed(model?.r)}</div>
        <p>${!model?'Too few pairs or too little variation to calculate r.':Math.abs(model.r)<0.2?'The two measures show little linear association in this sample.':`Higher ${metrics[metric].toLowerCase()} scores tended to coincide with ${outcome==='range'?(model.r>0?'wider trading ranges':'narrower trading ranges'):(model.r>0?'higher ':'lower ')+({move:'absolute moves',change:'signed returns',volume:'volume'})[outcome]} in this sample.`}</p>
        ${worst?`<div class="mk-sensitive">
          <div class="mk-tag">SENSITIVITY CHECK</div>
          <div class="mk-row"><span>${excluded?'With all sessions':'Without '+dayLabel(worst.date)}</span><strong>${signed(excluded?fit(all)?.r:worst.r)}</strong></div>
          <button type="button" id="mk-exclude">${excluded?'Restore '+dayLabel(excluded):'Exclude '+dayLabel(worst.date)+' · most influential'}</button>
        </div>`:''}
        <div class="mk-caution">${points.length<90?'Small sample · ':''}Association only. No forecast.</div>
      </aside>
    </div>
    <div class="mk-below"><div class="mk-label"><b>Session coverage</b><span>${all.length} matched · ${sessions.length-all.length} gaps${excluded?' · 1 excluded':''}</span></div>
      <div class="mk-strip">${sessions.map(s=>`<button type="button" data-point="${esc(s.date)}" ${!points.some(t=>t.date===s.date)?'disabled':''} aria-label="${dayLabel(s.date)}" aria-pressed="${s.date===selected}" title="${dayLabel(s.date)} · ${s.date===excluded?'Excluded':all.some(t=>t.date===s.date)?'Matched':'No paired score'}"></button>`).join('')}</div>
      <div class="mk-info"><span>Select a dot or session to inspect its scores.</span>${points.length?`<a download="signal-spy-${state.period}.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(data)}">Export pairs ↓</a>`:''}</div>
    </div>`;
    if (p) result.querySelector('#mk-svg').innerHTML=plot(points,model,selected,state,root.clientWidth<640);
    result.querySelector('#mk-exclude')?.addEventListener('click',()=>{
      excluded=excluded?null:worst.date;
      render();
      result.querySelector('#mk-exclude')?.focus({preventScroll:true});
    });
  };
  root.addEventListener('change',e=>{
    if (e.target.tagName!=='SELECT') return;
    state[e.target.name]=e.target.value;
    selected=excluded=null;
    render();
  });
  function choose(e) {
    const dot=e.target.closest('[data-point]');
    if (!dot || dot.disabled) return;
    e.preventDefault();
    selected=dot.dataset.point;
    const area=dot.closest('svg')?'svg':'.mk-strip';
    render();
    result.querySelector(area+' [aria-pressed="true"]')?.focus({preventScroll:true});
  }
  result.addEventListener('click',choose);
  result.addEventListener('keydown',e=>{if (['Enter',' '].includes(e.key)) choose(e);});
  render();
}
