// The deck supplies a single feed pack. No scans, extra requests or model calls.
import { esc, fmt, pending, verdictLabel, verdictColor, panelHead } from './ui.js';
import { trailDays, eligibleOutlets, initialToneState, isConsecutive, pointHeadlines, TRAIL_DAYS, OUTLET_MIN_ROWS } from './tonedata.js';

const WATCH_KEY = 'signal.watchlist';
function watchlist() {
  try {
    return new Set(JSON.parse(localStorage.getItem(WATCH_KEY) || '[]'));
  } catch {
    return new Set();
  }
}
function saveWatchlist(set) {
  try {
    localStorage.setItem(WATCH_KEY, JSON.stringify([...set]));
  } catch {
    /* per-device */
  }
}

export function renderToneSection(data) {
  if (!data.daily?.days?.length) {
    return `<div class="panel" style="border:0;padding:0">${panelHead('TONE MAP · SENSATIONALISM × CLICKBAIT')}<div class="note">DAILY TONE SUMMARY ${pending('NEXT RUN')} · the scan job writes daily.json from the next run; the map, scrubber and 30-day tone trail draw from it.</div></div>`;
  }
  return `<div id="tone-map">
<div class="tone-title">
 <div class="group"><h2 class="title">Tone map</h2><button type="button" id="tone-help" aria-label="How to read the tone map" title="How to read"><span data-icon="help"></span></button></div>
 <div class="modes" role="group" aria-label="Map view">
  <button type="button" data-mode="dots" aria-pressed="true"><span data-icon="dots"></span>Bubbles</button>
  <button type="button" data-mode="mean"><span data-icon="trail"></span>Mean trail</button>
  <button type="button" data-mode="outlet" ${eligibleOutlets(data.daily).length ? '' : 'disabled title="No outlet has enough rows in this window"'}><span data-icon="compare"></span>Outlet trails</button>
 </div>
</div>
<div class="tone-layout">
 <section class="map" aria-label="Tone chart">
  <div class="topline">
   <div id="tone-summary" class="lgroup"><h2 id="tone-total"></h2><div class="meta" id="tone-sub"></div></div>
   <div class="key" id="tone-size" aria-label="Bubble sizes for 1, 5 and 15 headlines"><span><i></i>1</span><span><i></i>5</span><span><i></i>15</span><div class="sizeword">headlines</div></div>
   <div id="tone-trailinfo" class="lgroup" hidden>
    <div id="tone-chartKey"><i class="sample" style="--c:#80cfcd"></i>Feed mean</div>
    <select id="tone-outlet" aria-label="Outlet to trace"></select>
    <button type="button" id="tone-star" class="square" aria-label="Favorite outlet"></button>
    <button type="button" id="tone-compare" class="ghost" title="Compare with the feed mean"><i class="sample dash" style="--c:#80cfcd"></i>Mean</button>
   </div>
   <div id="tone-window" class="switch" role="group" aria-label="Trail length" hidden><button type="button" data-len="3">3D</button><button type="button" data-len="7">7D</button><button type="button" data-len="30">30D</button></div>
  </div>
  <div id="tone-focusbar" hidden><div id="tone-detail"></div><button type="button" class="ghost" id="tone-fit" aria-pressed="true" title="Toggle between fitted and full 0–10 axes"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" aria-hidden="true"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/></svg>Fit trail</button></div>
  <div id="tone-field">
   <svg id="tone-plot" role="group" aria-label="Sensationalism across and clickbait up, both from zero to ten"></svg>
   <div id="tone-legend" role="group" aria-label="Highlight bubbles by dominant verdict"></div>
   <div id="tone-empty" hidden></div><div id="tone-tip" hidden></div>
  </div>
 </section>
 <section class="timebar" aria-label="Historical dates">
  <button type="button" id="tone-play"></button>
  <div class="timeline"><button type="button" class="square" id="tone-prev" aria-label="Previous day"><span data-icon="left"></span></button><output id="tone-when" for="tone-scrub"></output><button type="button" class="square" id="tone-next" aria-label="Next day"><span data-icon="right"></span></button></div>
  <div class="range"><div id="tone-rail"><b></b></div><input type="range" min="0" step="1" id="tone-scrub" aria-label="Scan day in Eastern time"><div id="tone-dates"></div></div>
  <button type="button" id="tone-latest">Latest<span data-icon="end"></span></button>
 </section>
 <aside aria-label="Inspector">
  <div id="tone-panelTop">
   <div class="sectionhead"><div class="group"><h2 id="tone-heading">Headlines</h2><span id="tone-count"></span></div>
   <div class="group"><button type="button" id="tone-back" hidden>View trail</button><button type="button" id="tone-search" class="square" aria-label="Search headlines"><span data-icon="search"></span></button><button type="button" id="tone-clear" class="close" aria-label="Clear bubble selection" hidden><span data-icon="close"></span></button></div></div>
   <div id="tone-context"></div>
   <input id="tone-searchbox" type="search" hidden placeholder="Search headlines or outlets" aria-label="Search headlines or outlets">
  </div>
  <div id="tone-labels" hidden><span>Day</span><span title="Sensationalism">Sens.</span><span title="Clickbait">Click.</span><span>Count</span></div>
  <div id="tone-list" tabindex="0"></div>
  <div id="tone-note" hidden></div>
 </aside>
</div>
<footer><span id="tone-hint"></span><span id="tone-stamp"></span></footer>
<dialog id="tone-guide" aria-labelledby="tone-guidehead">
 <div class="sectionhead"><h2 id="tone-guidehead">Reading the tone map</h2><button type="button" id="tone-closeGuide" class="close" aria-label="Close guide"><span data-icon="close"></span></button></div>
 <p><b>Bubbles.</b> Moving right means higher sensationalism. Moving up means more clickbait. Both scores run from 0 to 10. Larger circles contain more headlines at the same pair of scores. A single headline has no number. The color shows the most common verdict at that point.</p>
 <p><b>Inspect a score.</b> Hover or tap a verdict to highlight its bubbles. Select any bubble to see its headline mix and retained titles. Select it again or press Escape to clear. Signal compares headlines to their own articles. It does not establish whether a story is true.</p>
 <p><b>Follow a trail.</b> Choose the feed mean or one outlet. The range ends on the day you select. Fit trail adjusts the axes and crops background bubbles. Turn it off for the fixed 0–10 grid. Older segments fade, the ring marks the last available mean, and a diamond flags a model or prompt change. A jump there may reflect the scorer. Gaps indicate missing scores.</p>
 <p><b>Trace one step.</b> Hover or select a date in the trail list to isolate the move into that day. Select it again to release. In Outlet trails, toggle Mean for a dashed feed comparison. Underlying bubbles always represent the full day for this feed.</p>
 <details><summary>Data and coverage</summary><p id="tone-coverage"></p>
 <p>Daily counts include scored rows. The daily file retains recent titles and limits the IDs listed per bubble. A missing title is never inferred. Small samples can move a daily mean sharply. Outlets need at least ${OUTLET_MIN_ROWS} scored rows across the last ${TRAIL_DAYS} days. Star an outlet to keep it at the top of the picker on this device.</p>
 </details>
</dialog>
</div>`;
}

export function wireTone(root, data) {
  const host = root.querySelector('#tone-map');
  if (!host) return;
  const $ = (id) => host.querySelector('#tone-' + id);
  const all = (q) => [...host.querySelectorAll(q)];
  const paths = {
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.7 2.2c-1.2.7-1.2 1-1.2 2M12 16.7v.1"/>',
    dots: '<circle cx="7" cy="15" r="4.5"/><circle cx="15" cy="6" r="3.5"/><circle cx="18" cy="16" r="2.3"/>',
    trail:
      '<path d="m3 17 5-8 7 5 6-10"/><circle cx="3" cy="17" r="1.6"/><circle cx="15" cy="14" r="1.6"/><circle cx="8" cy="9" r="1.6"/><circle cx="21" cy="4" r="1.6"/>',
    compare: '<path d="m2 12 5-7 8 6 7-8M2 21l5-7 8 6 7-8"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    end: '<path d="m5 6 7 6-7 6M18 6v12"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    play: '<path fill="currentColor" stroke="none" d="M6 3.5v17L21 12z"/>',
    pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.7"/><path d="m16 16 5 5"/>',
    pointer: '<path d="M4 3 21 11 14 13 11 20Z" />',
  };
  const icon = (k) =>
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
    paths[k] +
    '</svg>';
  all('[data-icon]').forEach((e) => (e.outerHTML = icon(e.dataset.icon)));

  const days = trailDays(data.daily).map((day) => ({ ...day, grid: day.grid || [], n: day.n || 0 }));
  const last = days.length - 1;
  // Keep the grid stable during playback. Reserve space if any day's scores
  // would fall under the key. On phones the key sits below the plot.
  const keyClearance = days.some((day) => day.grid.some((c) => c.sens >= 8 && c.click >= 3)) ? 170 : 0;
  const { meta } = data;
  const colors = Object.fromEntries(meta.verdicts.display.map((v) => [v, verdictColor(meta, v)]));
  colors.TONE = '#a39e94';
  const label = (v) => {
    if (!v || v === 'TONE') return 'Tone only';
    const name = verdictLabel(meta, v);
    return esc(name[0] + name.slice(1).toLowerCase());
  };
  const latestRows = new Map((data.latest?.rows || []).map((r) => [r.id, r]));
  const plural = (n, word = 'headline') => n.toLocaleString('en-US') + ' ' + word + (n === 1 ? '' : 's');
  const dayLabels = days.map(({ day }) => {
    const dt = new Date(day + 'T12:00Z');
    return [false, true].map((long) =>
      dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: long ? 'numeric' : undefined, timeZone: 'UTC' })
    );
  });
  const date = (i, long = false) => dayLabels[i][Number(long)];
  const fixed = (v) => v.toFixed(1),
    swatch = (v) => '<i class="swatch" style="--c:' + colors[v] + '"></i>';

  const starred = watchlist();
  const eligible = eligibleOutlets(data.daily);
  const state = initialToneState(days, eligible, starred);
  let timer = null;
  const selectedDay = () => days[state.i],
    trail = () => state.mode !== 'dots',
    out = () => state.mode === 'outlet',
    start = () => Math.max(0, state.i - state.len + 1);
  const current = () => (state.cell == null ? null : selectedDay().grid[state.cell]);
  // Resolve only points in the selected pack. Missing scores never become zero.
  const point = (i, mean = false) => {
    const v = out() && !mean ? days[i].outlets?.[state.outlet] : days[i];
    return v && v.n > 0 && v.sens != null && v.click != null ? v : null;
  };
  const series = (mean) => Array.from({ length: state.i - start() + 1 }, (_, k) => start() + k).filter((i) => point(i, mean));
  const mainColor = () => (out() ? '#f2bf69' : '#80cfcd');

  const packLabel = meta.packs?.find((p) => p.key === data.pack)?.label || data.pack || 'Feed';
  $('stamp').textContent = packLabel + ' · ' + date(0, true) + ' – ' + date(last, true) + ' ET';
  $('coverage').textContent =
    days.length +
    ' days with ' +
    days.reduce((s, x) => s + x.n, 0).toLocaleString('en-US') +
    ' scored rows on ' +
    days.filter((x) => x.n).length +
    ' days and ' +
    eligible.length +
    ' eligible outlets. The most recent day may be partial.';
  function populateOutlets() {
    const ordered = [...eligible].sort((a, b) => Number(starred.has(b.outlet)) - Number(starred.has(a.outlet)));
    $('outlet').innerHTML = ordered
      .map(
        ({ outlet, rows }) =>
          '<option title="' +
          rows +
          ' rows in ' +
          TRAIL_DAYS +
          ' days" value="' +
          esc(outlet) +
          '">' +
          (starred.has(outlet) ? '★ ' : '') +
          esc(outlet) +
          '</option>'
      )
      .join('');
    if (state.outlet) $('outlet').value = state.outlet;
    updateStar();
  }
  function updateStar() {
    const on = starred.has(state.outlet),
      star = $('star');
    star.textContent = on ? '★' : '☆';
    star.title = on ? 'Remove from favorites' : 'Keep at top of list';
    star.setAttribute('aria-label', star.title);
    star.setAttribute('aria-pressed', on);
  }
  $('star').onclick = () => {
    if (!state.outlet) return;
    if (starred.has(state.outlet)) starred.delete(state.outlet);
    else starred.add(state.outlet);
    saveWatchlist(starred);
    populateOutlets();
  };
  populateOutlets();
  $('legend').innerHTML =
    '<div class="kicker">Dominant verdict</div>' +
    Object.keys(colors)
      .map(
        (v) =>
          '<button type="button" data-v="' +
          v +
          '" title="Highlight ' +
          label(v).toLowerCase() +
          ' bubbles">' +
          swatch(v) +
          label(v) +
          '</button>'
      )
      .join('');
  $('scrub').max = last;
  $('play').disabled = $('scrub').disabled = last === 0;
  days.forEach((x, i) => {
    $('rail').insertAdjacentHTML('beforeend', '<i class="' + (!x.n ? 'gap' : '') + '" style="left:' + (100 * i) / (last || 1) + '%"></i>');
    if (i === 0 || i === last || (last >= 14 && i % 7 === 0 && last - i >= 5))
      $('dates').insertAdjacentHTML(
        'beforeend',
        '<button type="button" data-day="' + i + '" style="left:' + (100 * i) / (last || 1) + '%">' + date(i) + '</button>'
      );
  });
  function sync() {
    $('tip').hidden = true;
    all('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === state.mode));
    all('[data-len]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.len === state.len));
    $('focusbar').hidden = !trail();
    $('fit').setAttribute('aria-pressed', state.fit);
    $('size').hidden = $('summary').hidden = $('legend').hidden = trail();
    $('trailinfo').hidden = $('window').hidden = !trail();
    $('chartKey').hidden = out();
    $('star').hidden = $('compare').hidden = $('outlet').hidden = !out();
    $('compare').setAttribute('aria-pressed', state.compare);
    $('total').textContent = plural(selectedDay().n);
    $('sub').innerHTML = '<i></i>' + plural(selectedDay().grid.length, 'bubble');
    $('when').textContent = date(state.i, true);
    $('scrub').value = state.i;
    $('scrub').setAttribute('aria-valuetext', date(state.i, true) + ' · ' + plural(selectedDay().n));
    $('rail').firstElementChild.style.width = (100 * state.i) / (last || 1) + '%';
    all('#tone-rail i').forEach((e, i) => e.classList.toggle('passed', i <= state.i));
    $('prev').disabled = state.i === 0;
    $('next').disabled = $('latest').disabled = state.i === last;
    $('hint').innerHTML =
      icon('pointer') +
      (trail()
        ? 'Select a date in the list to isolate one step. Bubbles show all outlets.'
        : 'Select a bubble to inspect headlines. Select a verdict to highlight matching bubbles.');
    updatePlay();
  }
  function geometry() {
    const w = $('plot').clientWidth,
      h = $('plot').clientHeight,
      small = host.clientWidth <= 670;
    const L = small ? 44 : 64,
      R = w - (small ? 18 : 31) - (!small && !trail() ? keyClearance : 0),
      T = small ? 19 : 29,
      B = h - (small ? 47 : 60);
    const pts =
      trail() && state.fit ? [...series().map((i) => point(i)), ...(out() && state.compare ? series(true).map((i) => point(i, true)) : [])] : [];
    const range = (key) => {
      if (!pts.length) return [0, 10];
      const ns = pts.map((v) => v[key]);
      let lo = Math.max(0, Math.floor(Math.min(...ns) - 0.15)),
        hi = Math.min(10, Math.ceil(Math.max(...ns) + 0.15));
      if (hi - lo < 2) {
        lo = Math.max(0, hi - 2);
        hi = Math.min(10, lo + 2);
      }
      return [lo, hi];
    };
    const [xmin, xmax] = range('sens'),
      [ymin, ymax] = range('click');
    const dx = (R - L) / (xmax - xmin),
      dy = (B - T) / (ymax - ymin);
    return { w, h, L, R, T, B, small, dx, dy, xmin, xmax, ymin, ymax, x: (n) => L + dx * (n - xmin), y: (n) => B - dy * (n - ymin) };
  }
  function map() {
    const { w, h, L, R, T, B, small, x, y, dx, dy, xmin, xmax, ymin, ymax } = geometry();
    if (!w || !h) return;
    $('plot').setAttribute('aria-label', 'Sensationalism ' + xmin + ' to ' + xmax + ' across, clickbait ' + ymin + ' to ' + ymax + ' up');
    let grid = '';
    for (let k = xmin; k <= xmax; k += xmax - xmin <= 4 ? 0.5 : 1) {
      const stroke = k === xmin ? '#58564f' : k % 5 === 0 ? '#393833' : '#302f2a';
      grid +=
        '<path stroke="' +
        stroke +
        '" d="M' +
        x(k) +
        ' ' +
        T +
        'V' +
        B +
        '"/><text class="tick" x="' +
        x(k) +
        '" y="' +
        (B + (small ? 24 : 29)) +
        '">' +
        k +
        '</text>';
    }
    for (let k = ymin; k <= ymax; k += ymax - ymin <= 4 ? 0.5 : 1) {
      const stroke = k === ymin ? '#58564f' : k % 5 === 0 ? '#393833' : '#302f2a';
      grid +=
        '<path stroke="' +
        stroke +
        '" d="M' +
        L +
        ' ' +
        y(k) +
        'H' +
        R +
        '"/><text class="tick" x="' +
        (L - (small ? 21 : 30)) +
        '" y="' +
        (y(k) + 4) +
        '">' +
        k +
        '</text>';
    }
    grid +=
      '<text class="tone-axis" x="' +
      (L + R) / 2 +
      '" y="' +
      (h - 9) +
      '">Sensationalism →</text><text class="tone-axis" transform="translate(' +
      (small ? 10 : 15) +
      ' ' +
      (B + T) / 2 +
      ') rotate(-90)">Clickbait →</text>';
    const scale = Math.min(dx, dy);
    const radius = (n) => Math.min(0.46 * scale, small ? 14 : 23, (small ? 3.1 : 3.4) + (small ? 2.9 : 3.65) * Math.sqrt(n));
    all('#tone-size i').forEach((el, i) => {
      el.style.height = el.style.width = 2 * radius([1, 5, 15][i]) + 'px';
    });
    const bubbles = selectedDay()
      .grid.map((c, i) => {
        if (c.sens < xmin || c.sens > xmax || c.click < ymin || c.click > ymax) return '';
        const r = radius(c.n);
        const hit = Math.max(r, Math.min(14, scale * 0.495)),
          selected = state.cell === i;
        const a = plural(c.n) + ', sensationalism ' + c.sens + ', clickbait ' + c.click + ', dominant ' + label(c.dominant);
        const num =
          c.n > 1
            ? '<text text-anchor="middle" dy=".34em" style="font-size:' +
              Math.min(small ? 10 : 13, r * 1.28, (3.0 * r) / (String(c.n).length * 1.25)) +
              'px">' +
              c.n +
              '</text>'
            : '';
        return (
          '<g role="button" tabindex="0" class="bub' +
          (selected ? ' chosen' : '') +
          '" data-idx="' +
          i +
          '" aria-label="' +
          a +
          '" aria-pressed="' +
          selected +
          '" transform="translate(' +
          x(c.sens) +
          ' ' +
          y(c.click) +
          ')"><circle r="' +
          hit +
          '" fill="transparent"/><circle class="ring" r="' +
          (r + 3) +
          '"/><g class="ink"><circle r="' +
          r +
          '" fill="' +
          colors[c.dominant] +
          '" stroke="' +
          colors[c.dominant] +
          '" stroke-width="1.2" fill-opacity=".86"/>' +
          num +
          '</g></g>'
        );
      })
      .join('');
    $('plot').innerHTML =
      '<g text-anchor="middle">' + grid + '</g><g id="tone-bubbles">' + bubbles + '</g><g id="tone-paths" pointer-events="none"></g>';
    $('empty').hidden = !!selectedDay().n || (trail() && !!series().length);
    $('empty').innerHTML = '<b>No scores on ' + date(state.i) + '</b>Use the scrubber to choose another day.';
    shade();
    trace();
  }
  function shade() {
    const v = state.hover || state.filter;
    all('.bub').forEach((b) => {
      const i = +b.dataset.idx;
      const c = selectedDay().grid[i];
      b.querySelector('.ink').style.opacity = state.cell === i ? 1 : trail() ? 0.19 : v && c.dominant !== v ? 0.12 : current() ? 0.43 : 1;
    });
    all('[data-v]').forEach((b) => {
      b.setAttribute('aria-pressed', state.filter === b.dataset.v);
      b.style.opacity = v && v !== b.dataset.v ? 0.48 : 1;
    });
  }
  function tooltip(el) {
    const c = selectedDay().grid[+el.dataset.idx],
      t = $('tip'),
      r = el.getBoundingClientRect(),
      f = $('field').getBoundingClientRect();
    t.innerHTML =
      '<strong>' +
      plural(c.n) +
      '</strong><span class="subtle">Sens. ' +
      c.sens +
      ' &nbsp; Click. ' +
      c.click +
      '</span>' +
      swatch(c.dominant) +
      label(c.dominant) +
      ' dominant';
    t.hidden = false;
    t.style.left = Math.max(0, Math.min(f.width - t.offsetWidth, r.x + r.width / 2 - f.x - t.offsetWidth / 2)) + 'px';
    t.style.top = (r.y - f.y > t.offsetHeight + 8 ? r.y - f.y - t.offsetHeight - 6 : r.bottom - f.y + 6) + 'px';
  }
  // Keep a pinned step while another day is previewed with the pointer.
  function trace() {
    $('focusbar').hidden = !trail();
    if (!trail() || !$('paths')) return;
    const { x, y, small } = geometry(),
      ids = series(),
      focus = state.peek ?? state.pin,
      newest = ids.at(-1),
      active = focus ?? newest;
    const draw = (mean) => {
      const path = series(mean),
        color = mean ? '#80cfcd' : mainColor(),
        radius = small ? 3 : 4;
      const pos = (i) => [x(point(i, mean).sens), y(point(i, mean).click)];
      let line = '',
        dots = '';
      path.forEach((i, k) => {
        const [u, v] = pos(i),
          hi = i === active,
          lit = focus == null || hi,
          fade = 0.24 + 0.76 * (1 - (state.i - i) / state.len);
        const opacity = lit ? (hi ? 1 : fade) : 0.1;
        if (k && isConsecutive(days, path[k - 1], i)) {
          const [a, b] = pos(i - 1),
            angle = Math.atan2(v - b, u - a),
            len = Math.hypot(v - b, u - a);
          const dir =
            len > 23 && (hi || (focus == null && len > 55)) && !mean
              ? '<path transform="translate(' +
                u +
                ' ' +
                v +
                ') rotate(' +
                (angle * 180) / Math.PI +
                ')" d="M-16 -4 L-9 0 -16 4" stroke="' +
                color +
                '" stroke-width="2.2" fill="none"/>'
              : '';
          line +=
            '<g opacity="' +
            opacity +
            '"><path d="M' +
            a +
            ' ' +
            b +
            'L' +
            u +
            ' ' +
            v +
            '" fill="none" stroke="' +
            color +
            '" stroke-width="' +
            (mean ? 1.7 : hi ? 3 : 2) +
            '" ' +
            (mean ? 'stroke-dasharray="4 4"' : '') +
            '/>' +
            dir +
            '</g>';
        }
        const change = days[i].scorerChanged && !mean,
          ring = i === path.at(-1) || hi;
        dots +=
          '<g transform="translate(' +
          u +
          ' ' +
          v +
          ')" opacity="' +
          (focus === i + 1 ? 0.86 : opacity) +
          '" stroke="' +
          color +
          '" stroke-width="1.6">' +
          (ring ? '<circle r="' + (hi ? 9 : 7) + '" fill="#161512" ' + (mean ? 'stroke-dasharray="3 2"' : '') + '/>' : '') +
          (change
            ? '<path d="M0 -6 6 0 0 6 -6 0Z" stroke="#eeeae1" fill="#161512"/>'
            : '<circle r="' +
              (mean ? 2 : radius) +
              '" fill="' +
              (mean ? '#161512' : color) +
              '" stroke="#161512" stroke-width=".6" ' +
              (mean ? 'style="stroke:' + color + ';stroke-width:1.5"' : '') +
              '/>') +
          '</g>';
      });
      return line + dots;
    };
    $('paths').innerHTML = (out() && state.compare ? draw(true) : '') + draw(false);
    all('.step').forEach((b) => {
      const i = +b.dataset.step;
      b.classList.toggle('active', active === i);
      b.classList.toggle('pinned', state.pin === i);
      b.setAttribute('aria-pressed', state.pin === i);
    });
    const el = $('detail');
    el.style.borderColor = mainColor();
    if (active == null) {
      el.textContent = out() ? 'No scores for this outlet in this range.' : 'No scores in this range.';
      return;
    }
    const p = point(active),
      prev = active > start() && isConsecutive(days, active - 1, active) && point(active - 1);
    el.innerHTML =
      '<b>' +
      (prev ? date(active - 1) + ' → ' : '') +
      date(active) +
      (days[active].scorerChanged ? ' ◇' : '') +
      '</b><span>S ' +
      fixed(p.sens) +
      ' · C ' +
      fixed(p.click) +
      ' · n ' +
      p.n +
      '</span>' +
      (out() && state.compare && point(active, true)
        ? '<small>Mean &nbsp; S ' + fixed(days[active].sens) + ' · C ' + fixed(days[active].click) + '</small>'
        : '');
  }
  function showSteps() {
    const ids = series(),
      n = ids.length;
    $('heading').textContent = out() ? state.outlet : 'Daily means';
    $('count').hidden = $('search').hidden = $('clear').hidden = $('back').hidden = $('searchbox').hidden = true;
    $('labels').hidden = false;
    $('context').innerHTML =
      date(start()) +
      ' – ' +
      date(state.i) +
      ' · ' +
      n +
      ' of ' +
      (state.i - start() + 1) +
      ' days scored<br>' +
      (n ? 'Select a day to highlight its step.' : 'Try another date, window or outlet.');
    let rows = '';
    for (let i = state.i; i >= start(); i--) {
      const p = point(i);
      rows +=
        '<button type="button" class="step" data-step="' +
        i +
        '" ' +
        (!p ? 'disabled' : '') +
        ' aria-label="' +
        date(i, true) +
        (p
          ? ', sensationalism ' + p.sens + ', clickbait ' + p.click + ', ' + plural(p.n) + (days[i].scorerChanged ? ', scorer changed' : '')
          : ', no scores') +
        '"><span>' +
        date(i) +
        (p && days[i].scorerChanged ? ' ◇' : '') +
        '</span>' +
        (p
          ? '<span>' + fixed(p.sens) + '</span><span>' + fixed(p.click) + '</span><span>' + p.n + '</span>'
          : '<span>–</span><span>–</span><span>0</span>') +
        '</button>';
    }
    $('list').innerHTML = rows;
    $('list').scrollTop = 0;
    $('note').hidden = false;
    $('note').innerHTML =
      '<span style="color:' +
      mainColor() +
      '">● ' +
      esc(out() ? state.outlet : 'Feed mean') +
      '</span>' +
      (out() && state.compare ? ' &nbsp; <span style="color:var(--accent)">– – Feed mean</span>' : '') +
      '<br>Older steps fade. Gaps break the line. A ring marks the last score.' +
      (ids.some((i) => days[i].scorerChanged) ? '<br>◇ Model or prompt changed.' : '');
  }
  function headlines() {
    const c = current(),
      cells = c ? [c] : selectedDay().grid,
      n = c ? c.n : selectedDay().n;
    const q = $('searchbox').value.trim().toLowerCase();
    const rows = cells.flatMap((g) => pointHeadlines(g, selectedDay().titles, latestRows).items);
    function article(t) {
      const title = esc(t.title);
      const link = latestRows.has(t.id) ? '<a data-link href="/article/' + esc(encodeURIComponent(t.id)) + '">' + title + '</a>' : title;
      const v = t.verdict || 'TONE';
      return (
        '<article><div class="source"><b>' +
        esc(t.outlet) +
        '</b><span class="tag" style="--c:' +
        colors[v] +
        '">' +
        swatch(v) +
        label(v) +
        '</span></div><p>' +
        link +
        '</p></article>'
      );
    }
    const items = rows.filter((t) => (t.outlet + ' ' + t.title).toLowerCase().includes(q));
    $('heading').textContent = 'Headlines';
    $('count').hidden = false;
    $('count').textContent = q ? items.length : n;
    $('search').hidden = !rows.length;
    $('search').setAttribute('aria-pressed', !$('searchbox').hidden);
    $('clear').hidden = !c || trail();
    $('back').hidden = !trail();
    $('labels').hidden = true;
    $('context').innerHTML = c
      ? 'Sensationalism <b>' +
        c.sens +
        '</b> &nbsp;·&nbsp; Clickbait <b>' +
        c.click +
        '</b><div class="badges">' +
        Object.entries(c.verdicts)
          .map(([v, k]) => '<span>' + swatch(v) + label(v) + ' ' + k + '</span>')
          .join('') +
        '</div>'
      : n
        ? 'Select a bubble to narrow the list.'
        : 'No scored headlines on this day.';
    $('note').hidden = n === rows.length || !rows.length;
    $('note').textContent =
      rows.length +
      ' of ' +
      n +
      ' titles linked to ' +
      (c ? 'this bubble.' : 'the grid.') +
      ' The count includes ' +
      (n - rows.length) +
      ' more.';
    const list = $('list');
    list.innerHTML =
      items.map(article).join('') ||
      '<div class="notice">' +
        (!n
          ? 'Move the scrubber to a day with scores.'
          : q
            ? 'No matching titles or outlets.'
            : '<b>Titles unavailable for ' +
              date(state.i) +
              '.</b>The daily file keeps recent titles only. Scores and verdict counts are still available.') +
        '</div>';
    list.scrollTop = 0;
  }
  function resetSelection() {
    state.cell = state.pin = state.peek = state.filter = state.hover = null;
    $('searchbox').value = '';
    $('searchbox').hidden = true;
  }
  function render() {
    sync();
    if (trail() && !current()) showSteps();
    else headlines();
    map();
  }
  function choose(i, keyboard = false) {
    stop();
    state.cell = state.cell === i ? null : i;
    state.hover = state.filter = state.pin = state.peek = null;
    $('searchbox').value = '';
    $('searchbox').hidden = true;
    render();
    if (keyboard) host.querySelector('[data-idx="' + i + '"]')?.focus({ preventScroll: true });
    if (current() && host.clientWidth <= 940) {
      const a = host.querySelector('aside');
      if (a.getBoundingClientRect().top > innerHeight - 230)
        window.scrollBy({ top: a.getBoundingClientRect().top - innerHeight + 260, behavior: 'instant' });
    }
  }
  function go(i, playing = false) {
    if (!playing) stop();
    resetSelection();
    state.i = Math.max(0, Math.min(last, i));
    render();
  }
  function updatePlay() {
    $('play').innerHTML = icon(timer ? 'pause' : 'play');
    $('play').title = timer ? 'Pause playback' : 'Play daily snapshots';
    $('play').setAttribute('aria-label', $('play').title);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    updatePlay();
  }
  $('play').onclick = () => {
    if (timer) {
      stop();
      return;
    }
    if (state.i === last) go(0);
    timer = setInterval(() => {
      if (!host.isConnected || document.hidden || !plot.clientWidth) {
        stop();
        return;
      }
      go(state.i + 1, true);
      if (state.i === last) stop();
    }, 1000);
    updatePlay();
  };
  $('scrub').oninput = (e) => go(+e.target.value);
  $('prev').onclick = () => go(state.i - 1);
  $('next').onclick = () => go(state.i + 1);
  $('latest').onclick = () => go(last);
  all('[data-day]').forEach((b) => (b.onclick = () => go(+b.dataset.day)));
  all('[data-mode]').forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        resetSelection();
        state.mode = b.dataset.mode;
        render();
      })
  );
  all('[data-len]').forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        resetSelection();
        state.len = +b.dataset.len;
        render();
      })
  );
  $('outlet').onchange = (e) => {
    stop();
    resetSelection();
    state.outlet = e.target.value;
    updateStar();
    render();
  };
  $('fit').onclick = () => {
    stop();
    state.fit = !state.fit;
    state.cell = null;
    $('searchbox').value = '';
    render();
  };
  $('compare').onclick = () => {
    stop();
    state.compare = !state.compare;
    state.cell = null;
    $('searchbox').value = '';
    render();
  };
  all('[data-v]').forEach((b) => {
    const v = b.dataset.v;
    b.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') {
        state.hover = v;
        shade();
      }
    };
    b.onpointerleave = () => {
      state.hover = null;
      shade();
    };
    b.onclick = () => {
      stop();
      state.filter = state.filter === v ? null : v;
      state.hover = null;
      shade();
    };
  });
  const plot = $('plot');
  plot.onclick = (e) => {
    const b = e.target.closest('.bub');
    if (b) choose(+b.dataset.idx);
    else if (current()) {
      resetSelection();
      render();
    }
  };
  plot.onkeydown = (e) => {
    if (e.target.closest('.bub') && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      choose(+e.target.closest('.bub').dataset.idx, true);
    }
  };
  plot.onpointerover = (e) => {
    const b = e.target.closest('.bub');
    if (b && e.pointerType === 'mouse') tooltip(b);
  };
  plot.onpointerout = () => {
    $('tip').hidden = true;
  };
  plot.addEventListener('focusin', (e) => {
    const b = e.target.closest('.bub');
    if (b && b.matches(':focus-visible')) tooltip(b);
  });
  plot.addEventListener('focusout', () => {
    $('tip').hidden = true;
  });
  const stepAt = (e) => e.target.closest('.step:not(:disabled)');
  $('list').onpointerover = (e) => {
    if (e.pointerType === 'mouse' && stepAt(e)) {
      state.peek = +stepAt(e).dataset.step;
      trace();
    }
  };
  $('list').onpointerout = (e) => {
    if (stepAt(e) && !stepAt(e).contains(e.relatedTarget)) {
      state.peek = null;
      trace();
    }
  };
  $('list').addEventListener('focusin', (e) => {
    if (stepAt(e) && stepAt(e).matches(':focus-visible')) {
      state.peek = +stepAt(e).dataset.step;
      trace();
    }
  });
  $('list').addEventListener('focusout', () => {
    state.peek = null;
    trace();
  });
  $('list').onclick = (e) => {
    const b = stepAt(e);
    if (!b) return;
    stop();
    const i = +b.dataset.step;
    state.peek = null;
    state.pin = state.pin === i ? null : i;
    trace();
    if (host.clientWidth <= 940 && state.pin != null && $('plot').getBoundingClientRect().top < 0) $('plot').scrollIntoView({ block: 'start' });
  };
  $('search').onclick = () => {
    stop();
    const input = $('searchbox');
    input.hidden = !input.hidden;
    input.value = '';
    headlines();
    if (!input.hidden) input.focus();
  };
  $('searchbox').oninput = headlines;
  $('back').onclick = $('clear').onclick = () => {
    resetSelection();
    render();
  };
  $('help').onclick = () => {
    stop();
    $('guide').showModal();
  };
  $('closeGuide').onclick = () => $('guide').close();
  $('guide').onclick = (e) => {
    if (e.target !== $('guide')) return;
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
  };
  host.onkeydown = (e) => {
    if ($('guide').open) return;
    if (e.key === 'Escape') {
      stop();
      if (!$('searchbox').hidden) {
        $('search').click();
        $('search').focus();
        return;
      }
      resetSelection();
      render();
    } else if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.target.matches('input,select') && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      go(state.i + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  };

  // Observe only this chart. The deck can be collapsed or replaced on a route/pack change.
  const observer = new ResizeObserver(() => {
    if (!host.isConnected) {
      stop();
      observer.disconnect();
      return;
    }
    if (!plot.clientWidth) {
      stop();
      return;
    }
    $('tip').hidden = true;
    map();
  });
  render();
  observer.observe(plot);
}

export { fmt };
