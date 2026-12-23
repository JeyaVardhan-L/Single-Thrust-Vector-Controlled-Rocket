// Results page. Reads web/data/results.json (written by `uv run python -m tvcsim.site_data`) and draws every
// chart as plain SVG. No numbers live in this file: everything shown comes from that JSON.
const data = await (await fetch(new URL('data/results.json', import.meta.url))).json();

const CTRL = ['PID', 'LQR', 'PPO'];
const COLOR = { PID: 'var(--s-pid)', LQR: 'var(--s-lqr)', PPO: 'var(--s-ppo)' };
const SCEN_LABEL = {
  nominal: 'Nominal', initial_tilt: 'Initial tilt', push: 'Push', wind: 'Wind',
  sensor_noise: 'Sensor noise', slow_servo: 'Slow servo', mass_error: 'Mass error',
};
const NS = 'http://www.w3.org/2000/svg';
const pct = (x) => (x == null ? '–' : (100 * x).toFixed(1) + ' %');
const fix = (x, d) => (x == null ? '–' : x.toFixed(d));
const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}
function html(tag, text, parent, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}
const lin = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
// Bar with 4px rounded data end, square at the baseline.
function barPath(x, y, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

// ---------- tooltip ----------
const tip = $('tip');
function showTip(evt, head, rows) {
  tip.replaceChildren();
  html('div', head, tip, 'h');
  for (const [color, value, label] of rows) {
    const r = html('div', null, tip, 'r');
    const i = html('i', null, r);
    i.style.background = color;
    html('b', value, r);
    html('span', label, r);
  }
  tip.hidden = false;
  const box = evt.target.getBoundingClientRect ? evt.target.getBoundingClientRect() : null;
  const x = evt.clientX ?? (box ? box.right : 0);
  const y = evt.clientY ?? (box ? box.top : 0);
  const w = tip.offsetWidth;
  tip.style.left = Math.min(innerWidth - w - 8, x + 14) + 'px';
  tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + 'px';
}
const hideTip = () => { tip.hidden = true; };

function legend(node, items) {
  node.replaceChildren();
  for (const [label, color, kind] of items) {
    const s = html('span', null, node);
    const i = html('i', null, s, kind || '');
    if (kind !== 'swatch-band') i.style.background = color;
    s.appendChild(document.createTextNode(label));
  }
}

function yAxis(g, y, x0, x1, ticks, fmt) {
  for (const t of ticks) {
    el('line', { x1: x0, x2: x1, y1: y(t), y2: y(t), stroke: 'var(--grid)' }, g);
    el('text', { x: x0 - 6, y: y(t) + 3, 'text-anchor': 'end' }, g).textContent = fmt(t);
  }
}

const controllersIn = (cells) => CTRL.filter((c) => cells.some((x) => x.controller === c));
const cell = (cells, s, c) => cells.find((x) => x.scenario === s && x.controller === c);

// ---------- the answer ----------
function answer() {
  const box = $('answer');
  box.replaceChildren();
  const cells = data.held_out || [];
  const scen = [...new Set(cells.map((c) => c.scenario))];
  if (!cells.some((c) => c.controller === 'PPO')) {
    html('p', 'PPO has not been run on the held-out seeds yet. PID and LQR results are shown below.', box, 'muted');
    return;
  }
  const better = [], worse = [], tie = [];
  for (const s of scen) {
    const ppo = cell(cells, s, 'PPO');
    const cls = ['PID', 'LQR'].map((c) => cell(cells, s, c)).filter(Boolean);
    const best = cls.reduce((a, b) => (b.success > a.success ? b : a));
    const label = `${SCEN_LABEL[s] || s}: PPO ${pct(ppo.success)} vs ${best.controller} ${pct(best.success)}`;
    if (ppo.ci_lo > Math.max(...cls.map((c) => c.ci_hi))) better.push(label);
    else if (ppo.ci_hi < best.ci_lo) worse.push(label);
    else tie.push(label);
  }
  const grid = html('div', null, box, 'verdicts');
  for (const [title, list] of [['PPO clearly better', better], ['No clear difference', tie], ['PPO clearly worse', worse]]) {
    const v = html('div', null, grid, 'verdict');
    html('b', `${title} (${list.length})`, v);
    if (!list.length) html('span', 'none', v, 'muted');
    for (const l of list) { html('span', l, v); v.appendChild(document.createElement('br')); }
  }
  html('p', '"Clearly" means the 95 % intervals do not overlap: PPO against both classical controllers for "better", '
    + 'against the best one for "worse". This test is conservative, so some real differences land in the middle column.', box, 'muted small');
}

// ---------- headline totals and video outcomes ----------
function totals() {
  const box = $('totals');
  box.replaceChildren();
  const order = (t) => CTRL.indexOf(t.controller);
  for (const t of [...(data.totals || [])].sort((a, b) => order(a) - order(b))) {
    const tile = html('div', null, box, 'tile');
    const k = html('b', t.controller, tile);
    k.style.borderLeft = `4px solid ${COLOR[t.controller]}`;
    k.style.paddingLeft = '8px';
    html('span', pct(t.rate), tile, 'big');
    html('span', `${t.successes} of ${t.n} held-out cases landed (95 %: ${pct(t.ci[0])} to ${pct(t.ci[1])})`, tile, 'muted small');
  }
}

function videoOutcomes() {
  const v = data.video;
  const box = $('video-outcomes');
  if (!v || !box) return;
  const t = html('table', null, box);
  const hr = html('tr', null, html('thead', null, t));
  ['Push', 'Controller', 'Outcome', 'Max tilt'].forEach((h) => html('th', h, hr));
  const tb = html('tbody', null, t);
  for (const f of v.flights) {
    const r = html('tr', null, tb);
    html('td', `${fix(f.push_n, 1)} N`, r);
    html('td', f.controller, r);
    html('td', f.outcome, r);
    html('td', `${fix(f.max_tilt_deg, 1)}°`, r);
  }
}

// ---------- held-out success bars ----------
function successChart() {
  const cells = data.held_out || [];
  const ctrls = controllersIn(cells);
  legend($('legend-success'), ctrls.map((c) => [c, COLOR[c]]));
  const scen = [...new Set(cells.map((c) => c.scenario))];
  const W = 1100, H = 340, m = { l: 44, r: 8, t: 12, b: 40 };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Held-out success rate per scenario and controller' });
  const y = lin(0, 1, H - m.b, m.t);
  yAxis(svg, y, m.l, W - m.r, [0, 0.25, 0.5, 0.75, 1], (t) => (100 * t).toFixed(0) + '%');
  const groupW = (W - m.l - m.r) / scen.length;
  const barW = Math.min(34, (groupW - 24) / ctrls.length - 2);
  scen.forEach((s, i) => {
    const gx = m.l + i * groupW + (groupW - ctrls.length * (barW + 2)) / 2;
    el('text', { x: m.l + (i + 0.5) * groupW, y: H - m.b + 18, 'text-anchor': 'middle', class: 'title' }, svg).textContent = SCEN_LABEL[s] || s;
    ctrls.forEach((c, j) => {
      const d = cell(cells, s, c);
      if (!d) return;
      const x = gx + j * (barW + 2);
      const top = y(d.success);
      const bar = el('path', { d: barPath(x, top, barW, H - m.b - top), fill: COLOR[c] }, svg);
      const cx = x + barW / 2;
      el('line', { x1: cx, x2: cx, y1: y(d.ci_lo), y2: y(d.ci_hi), stroke: 'var(--ink)', 'stroke-width': 1 }, svg);
      for (const v of [d.ci_lo, d.ci_hi]) el('line', { x1: cx - 4, x2: cx + 4, y1: y(v), y2: y(v), stroke: 'var(--ink)' }, svg);
      const hit = el('rect', { x: x - 1, y: m.t, width: barW + 2, height: H - m.b - m.t, class: 'hit', tabindex: 0 }, svg);
      const fails = Object.entries(d.failures || {}).sort((a, b) => b[1] - a[1]);
      const on = (e) => {
        bar.classList.add('mark-on');
        const rows = [[COLOR[c], pct(d.success), `${c}, n = ${d.n}`],
          ['transparent', `${pct(d.ci_lo)} to ${pct(d.ci_hi)}`, '95 % interval']];
        if (fails.length) rows.push(['transparent', String(fails[0][1]), fails[0][0]]);
        showTip(e, SCEN_LABEL[s] || s, rows);
      };
      hit.addEventListener('pointermove', on);
      hit.addEventListener('focus', on);
      for (const ev of ['pointerleave', 'blur']) hit.addEventListener(ev, () => { bar.classList.remove('mark-on'); hideTip(); });
    });
  });
  $('chart-success').replaceChildren(svg);

  const wrap = html('div', null, $('table-success'), 'tablewrap');
  const t = html('table', null, wrap);
  const hr = html('tr', null, html('thead', null, t));
  for (const h of ['Scenario', 'Controller', 'Success [95 % CI]', 'Hold tilt RMS (°)', 'Hold position RMS (m)', 'Landing error (m)', 'Gimbal RMS (°)', 'Saturated', 'Main failure']) html('th', h, hr);
  const tb = html('tbody', null, t);
  for (const s of scen) for (const c of ctrls) {
    const d = cell(cells, s, c);
    if (!d) continue;
    const f = Object.entries(d.failures || {}).sort((a, b) => b[1] - a[1])[0];
    const r = html('tr', null, tb);
    for (const v of [SCEN_LABEL[s] || s, c, `${pct(d.success)} [${pct(d.ci_lo)}, ${pct(d.ci_hi)}]`, fix(d.hold_tilt_rms_deg, 2),
      fix(d.hold_pos_rms, 3), fix(d.landing_error, 3), fix(d.gimbal_rms_deg, 2), pct(d.saturation_frac), f ? `${f[0]} (${f[1]})` : '']) html('td', v, r);
  }
}

// ---------- small-multiple line charts ----------
function lineChart(node, { title, series, xLabel, yMax = 1, band, ref50, yFmt, xFmt, headFmt }) {
  const W = 380, H = 230, m = { l: 40, r: 10, t: 22, b: 34 };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': title });
  const xs = series.flatMap((s) => s.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const x = lin(x0, x1, m.l, W - m.r), y = lin(0, yMax, H - m.b, m.t);
  el('text', { x: m.l, y: 12, class: 'title' }, svg).textContent = title;
  if (band) el('rect', { x: x(band[0]), y: m.t, width: x(band[1]) - x(band[0]), height: H - m.b - m.t, fill: 'var(--s-band)' }, svg);
  yAxis(svg, y, m.l, W - m.r, [0, 0.5, 1].map((f) => f * yMax), yFmt);
  if (ref50) el('line', { x1: m.l, x2: W - m.r, y1: y(0.5), y2: y(0.5), stroke: 'var(--axis)', 'stroke-dasharray': '2 3' }, svg);
  const ticks = [...new Set(series[0].x)];
  const every = Math.ceil(ticks.length / 6);
  ticks.forEach((t, i) => { if (i % every === 0 || i === ticks.length - 1) el('text', { x: x(t), y: H - m.b + 14, 'text-anchor': 'middle' }, svg).textContent = xFmt(t); });
  el('text', { x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle' }, svg).textContent = xLabel;
  for (const s of series) {
    el('path', { d: s.x.map((v, i) => `${i ? 'L' : 'M'}${x(v)},${y(s.y[i])}`).join(''), fill: 'none', stroke: s.color, 'stroke-width': s.width || 2, opacity: s.opacity ?? 1, 'stroke-linejoin': 'round' }, svg);
    if (s.markers) for (let i = 0; i < s.x.length; i++) el('circle', { cx: x(s.x[i]), cy: y(s.y[i]), r: 4, fill: s.color, stroke: 'var(--bone)', 'stroke-width': 2 }, svg);
    if (s.endLabel) {
      const n = s.x.length - 1;
      el('text', { x: x(s.x[n]) - 2, y: y(s.y[n]) - 7, 'text-anchor': 'end', class: 'val' }, svg).textContent = s.endLabel;
    }
  }
  const cross = el('line', { y1: m.t, y2: H - m.b, stroke: 'var(--axis)', visibility: 'hidden' }, svg);
  const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit', tabindex: 0 }, svg);
  const at = (e) => {
    const r = svg.getBoundingClientRect();
    const px = e.clientX != null ? ((e.clientX - r.left) / r.width) * W : x(x1);
    let best = ticks[0];
    for (const t of ticks) if (Math.abs(x(t) - px) < Math.abs(x(best) - px)) best = t;
    cross.setAttribute('x1', x(best)); cross.setAttribute('x2', x(best)); cross.setAttribute('visibility', 'visible');
    const rows = series.map((s) => { const i = s.x.indexOf(best); return i < 0 ? null : [s.color, yFmt(s.y[i]), s.name + (s.extra ? s.extra(i) : '')]; }).filter(Boolean);
    showTip(e, headFmt(best), rows);
  };
  hit.addEventListener('pointermove', at);
  hit.addEventListener('focus', at);
  for (const ev of ['pointerleave', 'blur']) hit.addEventListener(ev, () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
  node.appendChild(svg);
}

const STRESS_LABEL = {
  initial_tilt_deg: ['Initial tilt', 'tilt at release (°)', (v) => v + '°'],
  wind_mps: ['Steady wind', 'wind (m/s), plus 1 m/s gusts', (v) => v + ' m/s'],
  servo_slowdown: ['Slower servo', 'time constant × and rate limit ÷', (v) => '×' + v],
  mass_error_pct: ['Mass error', 'mass error (%)', (v) => (v > 0 ? '+' : '') + v + '%'],
  push_n: ['Push', 'push for 0.1 s at the top (N)', (v) => v + ' N'],
};

function stressCharts() {
  const node = $('chart-stress');
  const st = data.stress;
  if (!st) { html('p', 'Stress sweeps not run yet.', node, 'muted'); return; }
  const ctrls = CTRL.filter((c) => st.some((x) => x.controller === c));
  legend($('legend-stress'), [...ctrls.map((c) => [c, COLOR[c], 'line']), ['benchmark range', '', 'swatch-band']]);
  const sweeps = [...new Set(st.map((x) => x.sweep))];
  const wrap = html('div', null, $('table-stress'), 'tablewrap');
  const t = html('table', null, wrap);
  const hr = html('tr', null, html('thead', null, t));
  for (const h of ['Sweep', 'Benchmark range', ...ctrls.map((c) => c + ' breaks at')]) html('th', h, hr);
  const tb = html('tbody', null, t);
  for (const sw of sweeps) {
    const [title, xl, fmt] = STRESS_LABEL[sw] || [sw, sw, String];
    const cs = ctrls.map((c) => st.find((x) => x.sweep === sw && x.controller === c));
    lineChart(node, {
      title, xLabel: xl, band: cs[0].benchmark_range, ref50: true,
      yFmt: (v) => (100 * v).toFixed(0) + '%', xFmt: fmt, headFmt: (v) => `${title} ${fmt(v)}`,
      series: cs.map((c) => ({
        name: c.controller, color: COLOR[c.controller], markers: true,
        x: c.levels.map((p) => p.level), y: c.levels.map((p) => p.success),
        extra: (i) => ` [${pct(c.levels[i].ci[0])}, ${pct(c.levels[i].ci[1])}]`,
      })),
    });
    const r = html('tr', null, tb);
    html('td', title, r);
    html('td', cs[0].benchmark_range.map(fmt).join(' to '), r);
    for (const c of cs) {
      const b = c.breaks_at;
      const txt = Array.isArray(b) ? b.map((v) => (v == null ? 'none' : fmt(v))).join(' / ') : b == null ? 'does not break in range' : fmt(b);
      html('td', txt, r);
    }
  }
}

function curveCharts() {
  const node = $('chart-curves');
  const cur = data.curves || {};
  const names = { nominal: 'Nominal only, from scratch', dr: 'Domain randomisation, continued from nominal' };
  const sel = data.selected;
  const conds = ['nominal', 'dr'].filter((c) => cur[c]);
  if (!conds.length) { html('p', 'No training runs yet.', node, 'muted'); return; }
  for (const c of conds) {
    const seeds = Object.keys(cur[c]).sort();
    lineChart(node, {
      title: names[c], xLabel: 'environment steps (millions)', yFmt: (v) => (100 * v).toFixed(0) + '%',
      xFmt: (v) => (v / 1e6).toFixed(1), headFmt: (v) => `${(v / 1e6).toFixed(1)} M steps`,
      series: seeds.map((s) => {
        const chosen = sel && sel.condition === c && String(sel.seed) === s;
        return {
          name: `seed ${s}${chosen ? ' (selected)' : ''}`, color: COLOR.PPO, width: chosen ? 2.5 : 1.2, opacity: chosen ? 1 : 0.55,
          x: cur[c][s].step, y: cur[c][s].success, endLabel: `s${s}`,
        };
      }),
    });
  }
  const runs = data.runs || [];
  const tuning = data.tuning || [];
  if (!runs.length) return;
  const wrap = html('div', null, $('runs-table'), 'tablewrap');
  const t = html('table', null, wrap);
  const hr = html('tr', null, html('thead', null, t));
  for (const h of ['Run', 'Steps', 'Wall time', 'Steps / s', 'Landed, last 2000 training episodes', 'Success on tuning seeds (7 × 100)']) html('th', h, hr);
  const tb = html('tbody', null, t);
  for (const r of runs) {
    const name = `PPO-${r.condition}-s${r.seed}`;
    const tc = tuning.filter((x) => x.controller === name);
    const tune = tc.length ? pct(tc.reduce((a, x) => a + x.success * x.n, 0) / tc.reduce((a, x) => a + x.n, 0)) : 'not run';
    const tr = html('tr', null, tb);
    for (const v of [name + (sel && sel.condition === r.condition && sel.seed === r.seed ? ' (selected)' : ''), (r.timesteps / 1e6).toFixed(2) + ' M',
      (r.wall_seconds / 60).toFixed(0) + ' min', r.steps_per_second.toFixed(0), r.final_training_success == null ? '' : pct(r.final_training_success), tune]) html('td', v, tr);
  }
}

function inference() {
  const node = $('inference');
  const inf = data.inference;
  if (!inf) { html('p', 'Not measured yet.', node, 'muted'); return; }
  for (const c of CTRL) {
    const d = inf.controllers[c];
    if (!d) continue;
    const div = html('div', null, node);
    html('span', c, div, 'mono');
    html('b', `${d.median_us} µs`, div);
    const mem = d.peak_alloc_per_call_bytes != null ? ` Peak ${(d.peak_alloc_per_call_bytes / 1024).toFixed(1)} kB allocated per call.` : '';
    html('span', `${d.parameters} stored numbers. ${d.note}.${mem}`, div, 'small');
  }
  if (inf.ppo_torch_predict_us) {
    const div = html('div', null, node);
    html('span', 'PPO through PyTorch', div, 'mono');
    html('b', `${inf.ppo_torch_predict_us} µs`, div);
    html('span', 'The same network through stable-baselines3 predict(). The benchmark uses the NumPy copy.', div, 'small');
  }
}

function failures() {
  const node = $('failures');
  for (const f of data.examples || []) {
    const fig = html('figure', null, node);
    const img = html('img', null, fig);
    img.src = '../' + f.path;
    img.alt = f.caption;
    img.loading = 'lazy';
    html('figcaption', f.caption, fig);
  }
}

function validation() {
  const node = $('validation');
  const v = data.validation;
  if (!v) return;
  const tiles = [
    ['Free fall', `${v.free_fall_max_error_m.toExponential(0)} m`, 'largest height error over 1.5 s'],
    ['Fixed gimbal', `${v.gimbal_rate_max_rel_error.toExponential(0)}`, 'largest relative error in pitch rate over 50 ms'],
    ['Servo step', `${v.servo_small_step_max_error_rad.toExponential(0)} rad`, 'largest error against 1 − exp(−t/τ)'],
    ['1 ms timestep', `${(1e3 * v.default_dt_position_error_m).toFixed(2)} mm`, 'position error after a 1 s manoeuvre, against a 0.25 ms run'],
  ];
  for (const [label, value, note] of tiles) {
    const div = html('div', null, node);
    html('span', label, div, 'mono');
    html('b', value, div);
    html('span', note, div, 'small');
  }
}

function flightCode() {
  const f = data.flight_code;
  const node = $('flight-code');
  if (!f || !node) return;
  const exp = (x) => x.toExponential(1);
  const tiles = [
    ['Gimbal', `${exp(f.worst.gimbal_rad)} rad`, `worst step over ${f.recorded_episodes} episodes; tolerance ${exp(f.tolerance.gimbal_rad)} rad, a ninth of one servo microsecond`],
    ['Thrust', `${exp(f.worst.thrust_n)} N`, `worst step; tolerance ${exp(f.tolerance.thrust_n)} N`],
    ['Closed loop', `${f.same_outcome} / ${f.episodes}`, 'held-out episodes with the same outcome as the Python PID'],
  ];
  if (f.state_bytes) tiles.push(['State', `${f.state_bytes.tvc_ctrl} + ${f.state_bytes.tvc_safety} bytes`, 'controller and supervisor, allocated statically']);
  for (const [label, value, note] of tiles) {
    const div = html('div', null, node);
    html('span', label, div, 'mono');
    html('b', value, div);
    html('span', note, div, 'small');
  }
  const s = f.supervisor;
  $('supervisor-caption').textContent = `Every command of the same ${s.episodes} episodes passed through the C supervisor. ` +
    `It cut the motors in ${s.trips}. ` +
    (s.false_trips.length ? `${s.false_trips.length} of those would have landed without it. ` : 'None of those would have landed without it. ') +
    `Landed: ${s.landed_without} without the supervisor, ${s.landed_with} with it. ` +
    `Cause of each cut: ${Object.entries(s.by_fault).map(([k, n]) => `${k} (${n})`).join(', ') || 'none'}.`;
  const t = html('table', null, $('supervisor-table'));
  const hr = html('tr', null, html('thead', null, t));
  ['Scenario', 'Episodes where the motors were cut'].forEach((x) => html('th', x, hr));
  const tb = html('tbody', null, t);
  for (const [sc, n] of Object.entries(s.by_scenario)) {
    const r = html('tr', null, tb);
    html('td', SCEN_LABEL[sc] || sc, r);
    html('td', String(n), r);
  }
}

validation();
totals();
videoOutcomes();
answer();
successChart();
stressCharts();
curveCharts();
inference();
failures();
flightCode();
$('sources').textContent = 'Sources: ' + Object.values(data.sources).join('; ') + '.';
