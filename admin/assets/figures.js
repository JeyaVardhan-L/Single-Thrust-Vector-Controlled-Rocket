// One function per figure, keyed by data-fig. Numbers that are results are read from ../results/*.json.
const NS = 'http://www.w3.org/2000/svg';
const figures = {};

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
}
function sv(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
const svg = (w, h, label) => sv('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': label });
const text = (x, y, s, cls = 's-text', anchor = 'start') => sv('text', { x, y, class: cls, 'text-anchor': anchor }, s);
const box = (x, y, w, h, cls = 's-box') => sv('rect', { x, y, width: w, height: h, rx: 3, class: cls });
const line = (x1, y1, x2, y2, cls = 's-line') => sv('line', { x1, y1, x2, y2, class: cls });
const path = (d, cls = 's-line') => sv('path', { d, class: cls });
const arrow = (x1, y1, x2, y2, cls = 's-line') => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = (s) => `${x2 - 8 * Math.cos(a + s)},${y2 - 8 * Math.sin(a + s)}`;
  return sv('g', {}, line(x1, y1, x2, y2, cls), path(`M ${head(0.45)} L ${x2},${y2} L ${head(-0.45)}`, cls));
};
const wideBox = (node) => el('div', { class: 'hscroll' }, node);
const readout = () => el('div', { class: 'readout', 'aria-live': 'polite' });
const say = (out, tag, msg) => { out.replaceChildren(el('span', { class: 'tag' }, tag), msg); };
const button = (label, onclick, attrs = {}) => el('button', { type: 'button', class: 'btn', onclick, ...attrs }, label);

function slider(label, min, max, step, value, oninput) {
  const input = el('input', { type: 'range', min, max, step, value, 'aria-label': label });
  input.addEventListener('input', () => oninput(+input.value));
  return el('label', {}, label, input);
}

// PREV n / N NEXT, with arrow keys.
function stepper(body, n, draw) {
  let i = 0;
  const count = el('span', { class: 'count' });
  const prev = button('\u2190 Prev', () => go(i - 1));
  const next = button('Next \u2192', () => go(i + 1));
  const stage = el('div', { tabindex: '0' });
  const out = readout();
  function go(k) {
    i = Math.max(0, Math.min(n - 1, k));
    count.textContent = `${i + 1} / ${n}`;
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
    draw(i, stage, out);
    out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
  }
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(i + 1);
    if (e.key === 'ArrowLeft') go(i - 1);
  });
  body.append(el('div', { class: 'controls' }, prev, count, next), stage, out);
  go(0);
}

// A row of toggle buttons; calls pick(index) and marks the active one.
function choices(labels, pick, start = 0) {
  const row = el('div', { class: 'controls' });
  const buttons = labels.map((l, i) => button(l, () => set(i), { 'aria-pressed': 'false' }));
  function set(i) {
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    pick(i);
  }
  row.append(...buttons);
  queueMicrotask(() => set(start));
  return row;
}

/* ---------- cover: a gimbal tilts, the rocket gets angular acceleration ---------- */
figures.hero = (body) => {
  const stage = el('div');
  const out = readout();
  const draw = (deg) => {
    const s = svg(900, 380, 'A rocket with a tilting motor underneath');
    const cx = 320;
    s.append(line(60, 350, 640, 350, 's-faint'));
    s.append(box(cx - 26, 50, 52, 190), path(`M ${cx - 26} 50 L ${cx} 18 L ${cx + 26} 50`));
    s.append(line(cx - 26, 232, cx - 95, 348), line(cx + 26, 232, cx + 95, 348));
    s.append(sv('circle', { cx, cy: 150, r: 6, class: 's-fill' }), text(cx + 40, 154, 'centre of mass', 's-text-sm'));
    s.append(sv('circle', { cx, cy: 252, r: 5, class: 's-node' }), text(cx + 40, 256, 'gimbal pivot', 's-text-sm'));
    s.append(line(cx + 8, 150, cx + 8, 252, 's-dash'), text(cx + 16, 204, 'L = 87.8 mm', 's-text-sm'));
    // Exaggerated 4x so a 6.5 degree tilt can be seen.
    const a = (deg * 4 * Math.PI) / 180;
    const g = sv('g', { transform: `rotate(${deg * 4} ${cx} 252)` }, box(cx - 20, 252, 40, 30, 's-box-soft'), line(cx - 46, 290, cx + 46, 290));
    s.append(g);
    const bx = cx - 34 * Math.sin(a), by = 252 + 34 * Math.cos(a);
    s.append(arrow(bx - 62 * Math.sin(a), by + 62 * Math.cos(a), bx, by), text(cx + 58, 320, 'thrust pushes up along this line', 's-text-sm'));
    const alpha = 43.9 * ((deg * Math.PI) / 180);
    s.append(text(690, 90, 'ANGULAR ACCEL.', 's-text-sm'), text(690, 120, `${alpha.toFixed(2)} rad/s\u00b2`, 's-text-blue'));
    s.append(text(690, 170, 'SIDE FORCE', 's-text-sm'), text(690, 200, `${(10.41 * Math.sin((deg * Math.PI) / 180)).toFixed(2)} N`, 's-text-blue'));
    s.append(text(690, 260, 'drawn tilt is 4x', 's-text-sm'));
    stage.replaceChildren(wideBox(s));
    say(out, 'at hover, thrust 10.41 N', deg === 0
      ? 'Motor centred: thrust goes straight through the centre of mass, so nothing turns.'
      : `Gimbal ${deg.toFixed(1)}\u00b0: the thrust misses the centre of mass and the rocket starts to rotate.`);
  };
  body.append(el('div', { class: 'controls' }, slider('gimbal angle', -6.5, 6.5, 0.5, 3, draw)), stage, out);
  draw(3);
};

/* ---------- project timeline ---------- */
figures.timeline = (body) => {
  const steps = [
    ['Before', '10 Nov to 9 Dec', 'CAD, printable parts, firmware and a website already existed (29 commits).'],
    ['Setup', '23 Dec, night', 'A setup script cloned the repo, installed tools and added the 21-minute commit gate.'],
    ['Phase 1', '23 Dec 01:28 to 02:31', 'MuJoCo simulator of RK-1, 17 physics tests.'],
    ['Phase 2', '23 Dec 02:52 to 04:59', 'Estimator, PID, LQR and a frozen test protocol.'],
    ['Phase 3', '23 Dec 08:37 to 15:30', 'PPO training: three reward versions, six training runs.'],
    ['Phase 4', '23 Dec 15:54 to 17:18', 'Held-out benchmark, stress sweeps, results web page. Pull request #1.'],
    ['Phase 5', '23 Dec 21:57 to 23:49', 'C flight code, safety supervisor, bench plan. Pull request #2.'],
    ['Audit', '24 Dec 00:51 to 09:12', 'Seven faults found and fixed. Pull request #3.'],
    ['Watchdog', '24 Dec 10:38', 'Hardware watchdog, then this guide.'],
  ];
  stepper(body, steps.length, (i, stage, out) => {
    const s = svg(960, 120, 'Timeline of the project');
    s.append(line(40, 55, 920, 55));
    steps.forEach((st, k) => {
      const x = 40 + k * 110;
      s.append(sv('circle', { cx: x, cy: 55, r: k === i ? 9 : 5, class: k <= i ? 's-fill' : 's-node' }));
      s.append(text(x, 90, st[0], k === i ? 's-text-blue' : 's-text-sm', 'middle'));
      s.append(text(x, 30, String(k).padStart(2, '0'), 's-text-sm', 'middle'));
    });
    stage.replaceChildren(wideBox(s));
    say(out, `${steps[i][0]} \u00b7 ${steps[i][1]} 2026`, steps[i][2]);
  });
};

/* ---------- the 21 minute gate ---------- */
figures.gate = (body) => {
  const stage = el('div');
  const out = readout();
  const draw = (m) => {
    const open = m >= 21;
    const s = svg(900, 110, 'The commit gate');
    s.append(box(40, 40, 820, 18, 's-box-mute'), box(40, 40, (820 * Math.min(m, 40)) / 40, 18, 's-box-soft'));
    const gx = 40 + (820 * 21) / 40;
    s.append(line(gx, 22, gx, 76, open ? 's-green' : 's-red'), text(gx, 94, 'minute 21', 's-text-sm', 'middle'));
    s.append(text(40, 26, 'last commit', 's-text-sm'), text(860, 26, open ? 'GATE OPEN' : 'REFUSED', open ? 's-text-blue' : 's-text-red', 'end'));
    stage.replaceChildren(wideBox(s));
    say(out, 'what git commit prints', open ? 'The commit goes through.' : `Commit refused: wait ${(21 - m) * 60} more seconds (21-minute rule).`);
  };
  body.append(el('div', { class: 'controls' }, slider('minutes since last commit', 0, 40, 1, 8, draw)), stage, out);
  draw(8);
};

/* ---------- branch, pull request, deploy ---------- */
figures.gitflow = (body) => {
  const steps = [
    ['branch', 'The assistant makes a branch from main:  git switch -c watchdog-and-guide origin/main'],
    ['commit', 'Each finished idea is one commit, at least 21 minutes apart, with tests passing.'],
    ['push', 'git push -u origin <branch>. GitHub runs the CI workflow on every push.'],
    ['pull request', 'A page on GitHub that shows the changes and asks to add them to main.'],
    ['merge', 'The owner presses Merge. Only the owner does this.'],
    ['deploy', 'A push to main starts the Pages workflow, which publishes the website.'],
  ];
  stepper(body, steps.length, (i, stage, out) => {
    const s = svg(960, 170, 'From branch to website');
    s.append(line(30, 45, 930, 45), text(30, 30, 'main', 's-text-sm'));
    s.append(path('M 90 45 C 130 45 130 125 170 125 L 560 125 C 610 125 610 45 660 45', i >= 0 ? 's-line' : 's-faint'));
    s.append(text(170, 150, 'your branch', 's-text-sm'));
    const at = [[150, 112], [260, 125], [380, 125], [500, 125], [660, 45], [840, 45]];
    at.forEach(([x, y], k) => {
      s.append(sv('circle', { cx: x, cy: y, r: k === i ? 10 : 6, class: k <= i ? 's-fill' : 's-node' }));
      s.append(text(x, y > 60 ? y - 20 : y + 30, steps[k][0], k === i ? 's-text-blue' : 's-text-sm', 'middle'));
    });
    stage.replaceChildren(wideBox(s));
    say(out, steps[i][0], steps[i][1]);
  });
};

/* ---------- drawings of the buttons a person presses ---------- */
figures.clicks = (body) => {
  const shots = [
    { bar: 'github.com / your repo', title: 'Yellow banner after a push', btn: 'Compare & pull request', note: 'Press it on the repository front page. Then press Create pull request.' },
    { bar: 'pull request page', title: 'All checks have passed', btn: 'Merge pull request', note: 'Read Files changed first. Then scroll to the bottom and press this.' },
    { bar: 'pull request page', title: 'Merge commit message', btn: 'Confirm merge', note: 'The second press. The changes are now in main.' },
    { bar: 'github.com / login / device', title: 'Enter the code shown in your terminal', btn: 'Continue', note: 'Asked by: gh auth refresh -h github.com -s workflow. Type the code, press Continue, then Authorize.' },
    { bar: 'device authorisation', title: 'GitHub CLI wants to update workflows', btn: 'Authorize github', note: 'This grants the workflow scope, needed to push files in .github/workflows.' },
    { bar: 'Settings / Pages', title: 'Build and deployment, Source', btn: 'GitHub Actions', note: 'Only needed once on a new copy of the repo, so the Pages workflow is allowed to publish.' },
  ];
  stepper(body, shots.length, (i, stage, out) => {
    const d = shots[i];
    const s = svg(900, 260, `Drawing of the button ${d.btn}`);
    s.append(box(120, 20, 660, 220, 's-box-mute'), line(120, 56, 780, 56, 's-faint'));
    [142, 160, 178].forEach((x) => s.append(sv('circle', { cx: x, cy: 38, r: 4, class: 's-node' })));
    s.append(text(450, 43, d.bar, 's-text-sm', 'middle'), text(450, 110, d.title, 's-text', 'middle'));
    s.append(box(320, 150, 260, 44, 's-box-soft'), text(450, 177, d.btn, 's-text-blue', 'middle'));
    s.append(path('M 620 215 L 580 190 M 580 190 l 14 0 M 580 190 l 5 13'), text(626, 222, 'press', 's-text-sm'));
    s.append(text(130, 232, 'DRAWING, NOT A SCREENSHOT', 's-text-sm'));
    stage.replaceChildren(wideBox(s));
    say(out, `click ${i + 1}`, d.note);
  });
};

/* ---------- resume from the wrong folder ---------- */
figures.resume = (body) => {
  const stage = el('div');
  const out = readout();
  const pick = (i) => {
    const s = svg(900, 170, 'Sessions are stored per folder');
    const folders = [['~/Downloads/TVC_Rocket', 'no session saved here'], ['~/tvc-rocket', 'the phase 1 to 5 session']];
    folders.forEach(([name, has], k) => {
      s.append(box(70 + k * 420, 40, 340, 90, k === i ? 's-box-soft' : 's-box'));
      s.append(text(240 + k * 420, 75, name, 's-text', 'middle'), text(240 + k * 420, 105, has, 's-text-sm', 'middle'));
    });
    s.append(text(240 + i * 420, 25, 'claude --continue run here', 's-text-blue', 'middle'));
    stage.replaceChildren(wideBox(s));
    say(out, 'result', i === 0 ? 'Nothing to continue. This is what happened.' : 'The earlier conversation opens. Change folder first, then resume.');
  };
  body.append(choices(['Wrong folder', 'Right folder'], pick), stage, out);
};

/* ---------- double integrator ---------- */
figures.drift = (body) => {
  let trim = 0.5, t = 1;
  const stage = el('div');
  const out = readout();
  const draw = () => {
    const tilt = (x) => 0.5 * 43.9 * trim * x * x; // degrees, small-angle sketch
    const s = svg(900, 260, 'Tilt over time with a small gimbal error');
    s.append(line(70, 220, 860, 220), line(70, 220, 70, 20), text(860, 240, 'seconds (0 to 2)', 's-text-sm', 'end'), text(78, 26, 'tilt, degrees', 's-text-sm'));
    const X = (x) => 70 + x * 395, Y = (v) => 220 - Math.min(v, 45) * 4.2;
    s.append(line(70, Y(30), 860, Y(30), 's-red'), text(860, Y(30) - 6, '30\u00b0 failure limit', 's-text-red', 'end'));
    let d = '';
    for (let x = 0; x <= 2.001; x += 0.05) d += `${d ? 'L' : 'M'} ${X(x)} ${Y(tilt(x))} `;
    s.append(path(d, 's-dash'), sv('circle', { cx: X(t), cy: Y(tilt(t)), r: 6, class: 's-fill' }));
    stage.replaceChildren(wideBox(s));
    say(out, 'sketch: \u03b8 = \u00bd \u00b7 43.9 \u00b7 trim \u00b7 t\u00b2, not the full simulator',
      `After ${t.toFixed(1)} s the tilt is ${tilt(t).toFixed(1)}\u00b0.` + (trim === 0 ? ' A perfect motor never tips. Real ones are not perfect.' : ''));
  };
  body.append(el('div', { class: 'controls' },
    slider('gimbal trim error (deg)', 0, 1, 0.1, trim, (v) => { trim = v; draw(); }),
    slider('time (s)', 0, 2, 0.1, t, (v) => { t = v; draw(); })), stage, out);
  draw();
};

/* ---------- servo lag ---------- */
figures.servo = (body) => {
  const stage = el('div');
  const out = readout();
  const draw = (ms) => {
    const s = svg(900, 230, 'Step response of a servo with a first-order lag');
    s.append(line(60, 190, 860, 190), line(60, 190, 60, 20), text(860, 212, '0 to 500 ms', 's-text-sm', 'end'));
    s.append(line(60, 40, 860, 40, 's-faint'), text(66, 34, 'command', 's-text-sm'));
    let d = '';
    for (let x = 0; x <= 500; x += 5) d += `${d ? 'L' : 'M'} ${60 + x * 1.6} ${190 - 150 * (1 - Math.exp(-x / ms))} `;
    s.append(path(d), line(60 + ms * 1.6, 190, 60 + ms * 1.6, 95, 's-dash'), text(66 + ms * 1.6, 110, `${ms} ms: 63 %`, 's-text-blue'));
    stage.replaceChildren(wideBox(s));
    const verdict = ms > 153 ? 'Past 153 ms the tuned PID loop is unstable even on paper.' : ms >= 134 ? 'From 134 ms the PID failed in the full simulation.' : 'The tuned PID is still stable here.';
    say(out, 'time constant, 30 ms is assumed for RK-1', verdict);
  };
  body.append(el('div', { class: 'controls' }, slider('servo time constant (ms)', 20, 180, 5, 30, draw)), stage, out);
  draw(30);
};

/* ---------- PID cascade ---------- */
figures.cascade = (body) => {
  const loops = [
    ['position', 'position error', 'wanted acceleration', 'Kp 1.2 by hand, 2.35 after tuning. Slowest loop, about 1.1 rad/s.'],
    ['tilt', 'tilt error', 'wanted turn rate', 'Gain 4 /s by hand. Its set-point is capped at 15\u00b0, which keeps PID upright after big pushes.'],
    ['rate', 'turn-rate error', 'wanted angular acceleration', 'Kp 12 by hand, 48 after tuning. Fastest loop.'],
    ['inversion', 'wanted angular acceleration', 'gimbal angle', 'Not a loop: \u03b4 = \u2212\u03b1 I / (T L). Dividing by thrust is gain scheduling.'],
  ];
  const stage = el('div');
  const out = readout();
  const pick = (i) => {
    const s = svg(960, 130, 'Cascaded control loops');
    loops.forEach((l, k) => {
      const x = 20 + k * 235;
      s.append(box(x, 40, 185, 50, k === i ? 's-box-soft' : 's-box'), text(x + 92, 70, `0${k + 1} ${l[0]}`, k === i ? 's-text-blue' : 's-text', 'middle'));
      if (k < 3) s.append(arrow(x + 185, 65, x + 232, 65));
    });
    stage.replaceChildren(wideBox(s));
    say(out, `in: ${loops[i][1]} \u00b7 out: ${loops[i][2]}`, loops[i][3]);
  };
  body.append(choices(loops.map((l) => l[0]), pick), stage, out);
};

/* ---------- Wilson interval ---------- */
figures.wilson = (body) => {
  let n = 200, p = 100;
  const stage = el('div');
  const out = readout();
  const draw = () => {
    const k = Math.round((n * p) / 100), ph = k / n, z = 1.96;
    const d = 1 + (z * z) / n, c = (ph + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n))) / d;
    const lo = Math.max(0, c - h), hi = Math.min(1, c + h), X = (v) => 60 + v * 780;
    const s = svg(900, 110, '95 percent Wilson interval');
    s.append(line(X(0), 60, X(1), 60, 's-faint'), box(X(lo), 48, Math.max(2, X(hi) - X(lo)), 24, 's-box-soft'), sv('circle', { cx: X(ph), cy: 60, r: 6, class: 's-fill' }));
    s.append(text(X(0), 96, '0 %', 's-text-sm'), text(X(1), 96, '100 %', 's-text-sm', 'end'));
    stage.replaceChildren(wideBox(s));
    say(out, `${k} of ${n} flights landed`, `Measured ${(100 * ph).toFixed(1)} %. The true rate is plausibly between ${(100 * lo).toFixed(1)} % and ${(100 * hi).toFixed(1)} %.`);
  };
  body.append(el('div', { class: 'controls' },
    slider('flights', 10, 400, 10, n, (v) => { n = v; draw(); }),
    slider('landed %', 0, 100, 1, p, (v) => { p = v; draw(); })), stage, out);
  draw();
};

/* ---------- reward versions ---------- */
figures.reward = (body) => {
  const v = [
    { name: 'v1, clipped at zero', f: (e) => Math.max(0, 1 - e), res: 'Stayed upright, drifted 6 to 11 m away, no landings. Past 1 m every step was worth zero, so nothing pulled it back.' },
    { name: 'v2, capped costs', f: (e) => 1 - Math.min(e, 2), res: 'Same failure, now 30 to 40 m away. Past the 2 m cap the reward is flat again.' },
    { name: 'v3, stop at 3 m, timeout -5', f: (e) => (e > 3 ? null : 1 - Math.min(e, 2)), res: 'Held position and descended, but landed in only 0.55 % of episodes: hovering until time ran out scored better than a rough landing.' },
    { name: 'final, timeout -20', f: (e) => (e > 3 ? null : 1 - Math.min(e, 2)), res: 'Timeout -20 and crash -75. Now trying to land always beats hovering. This one is used.' },
  ];
  stepper(body, v.length, (i, stage, out) => {
    const s = svg(900, 240, 'Reward per step against distance from the target');
    const X = (e) => 70 + e * 130, Y = (r) => 90 - r * 80;
    s.append(line(70, Y(0), 860, Y(0), 's-faint'), line(70, 20, 70, 200), text(860, Y(0) - 8, 'distance from target, 0 to 6 m', 's-text-sm', 'end'), text(78, 24, 'reward per step (position term only)', 's-text-sm'));
    let d = '', pen = 'M';
    for (let e = 0; e <= 6.001; e += 0.05) {
      const r = v[i].f(e);
      if (r === null) break;
      d += `${pen} ${X(e)} ${Y(r)} `; pen = 'L';
    }
    s.append(path(d));
    if (i >= 2) s.append(line(X(3), 30, X(3), 200, 's-red'), text(X(3) + 8, 190, 'episode ends, crash penalty', 's-text-red'));
    stage.replaceChildren(wideBox(s));
    say(out, v[i].name, v[i].res);
  });
};

/* ---------- results, read from the result files ---------- */
const getJSON = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  // The result files are written by Python, which spells a missing value NaN. JSON has no NaN.
  return JSON.parse((await r.text()).replace(/\bNaN\b/g, 'null'));
};
const CTL = ['PID', 'LQR', 'PPO'];

figures.success = async (body) => {
  const data = await getJSON('../results/test/summary.json');
  const names = data.config.scenarios;
  const stage = el('div');
  const out = readout();
  const pick = (i) => {
    const s = svg(900, 170, `Success rate for ${names[i]}`);
    CTL.forEach((c, k) => {
      const cell = data.cells.find((x) => x.scenario === names[i] && x.controller === c);
      const y = 20 + k * 48, X = (v) => 90 + v * 700;
      s.append(text(40, y + 20, c), box(X(0), y + 4, 700, 24, 's-box-mute'), box(X(0), y + 4, Math.max(1, cell.success * 700), 24, 's-box-soft'));
      s.append(line(X(cell.ci_lo), y + 16, X(cell.ci_hi), y + 16), line(X(cell.ci_lo), y + 9, X(cell.ci_lo), y + 23), line(X(cell.ci_hi), y + 9, X(cell.ci_hi), y + 23));
      s.append(text(806, y + 21, `${(100 * cell.success).toFixed(1)} %`, 's-text-blue'));
    });
    stage.replaceChildren(wideBox(s));
    say(out, 'from results/test/summary.json', `${data.config.episodes_per_cell} held-out flights per bar. The whisker is the 95 % interval.`);
  };
  body.append(choices(names.map((n) => n.replace('_', ' ')), pick, names.indexOf('wind')), stage, out);
};

figures.stress = async (body) => {
  const data = await getJSON('../results/stress/summary.json');
  const sweeps = [['wind_mps', 'wind', 'm/s'], ['servo_slowdown', 'servo lag', '\u00d7'], ['push_n', 'push', 'N'], ['initial_tilt_deg', 'start tilt', 'deg'], ['mass_error_pct', 'mass error', '%']];
  const stage = el('div');
  const out = readout();
  const cls = { PID: 's-line', LQR: 's-dash', PPO: 's-red' };
  const pick = (i) => {
    const [key, , unit] = sweeps[i];
    const rows = data.filter((d) => d.sweep === key);
    const all = rows.flatMap((r) => r.levels.map((l) => l.level));
    const lo = Math.min(...all), hi = Math.max(...all);
    const X = (v) => 70 + ((v - lo) / (hi - lo)) * 700, Y = (v) => 200 - v * 170;
    const s = svg(900, 240, 'Success rate as one disturbance grows');
    s.append(line(70, 200, 780, 200), line(70, 200, 70, 25), line(70, Y(0.5), 780, Y(0.5), 's-faint'), text(64, Y(0.5) + 4, '50 %', 's-text-sm', 'end'), text(64, Y(1) + 4, '100 %', 's-text-sm', 'end'));
    rows[0].levels.forEach((l) => s.append(text(X(l.level), 218, String(l.level), 's-text-sm', 'middle')));
    s.append(text(780, 235, unit, 's-text-sm', 'end'));
    rows.forEach((r) => s.append(path(r.levels.map((l, k) => `${k ? 'L' : 'M'} ${X(l.level)} ${Y(l.success)}`).join(' '), cls[r.controller])));
    ['PID', 'LQR', 'PPO'].forEach((c, k) => s.append(line(800, 40 + k * 26, 830, 40 + k * 26, cls[c]), text(838, 44 + k * 26, c)));
    stage.replaceChildren(wideBox(s));
    const breaks = CTL.map((c) => {
      const at = rows.find((r) => r.controller === c).breaks_at;
      if (Array.isArray(at)) return `${c} ${at.every((v) => v === null) ? 'never' : at.join(' and ')}`;
      return `${c} ${at}`;
    }).join(', ');
    say(out, 'first level under 50 %', `${breaks} (${unit}).`);
  };
  body.append(choices(sweeps.map((s) => s[1]), pick), stage, out);
};

/* ---------- flight software pipeline ---------- */
figures.pipeline = (body) => {
  const parts = [
    ['sensors', 'ICM-42688-P gyro and accelerometer, radio receiver.', 'firmware/lib/tvc_hal'],
    ['board glue', 'Rotates sensor axes, turns commands into pulse widths, calibrates at boot.', 'firmware/lib/tvc_c/tvc_board.c'],
    ['controller', 'Estimator, cascaded PID and roll damper. 336 bytes of state, no malloc.', 'firmware/lib/tvc_c/tvc_ctrl.c'],
    ['supervisor', 'Decides whether motors may run at all. Only FLIGHT lets a command through.', 'firmware/lib/tvc_c/tvc_safety.c'],
    ['actuators', 'Two ESCs on pins 2 and 5, two servos on pins 3 and 4.', 'firmware/rk1-c/src/main.cpp'],
  ];
  const stage = el('div');
  const out = readout();
  const pick = (i) => {
    const s = svg(960, 130, 'Data flow on the flight computer');
    parts.forEach((p, k) => {
      const x = 15 + k * 192;
      s.append(box(x, 35, 155, 54, k === i ? 's-box-soft' : 's-box'), text(x + 77, 67, `0${k + 1} ${p[0]}`, k === i ? 's-text-blue' : 's-text', 'middle'));
      if (k < 4) s.append(arrow(x + 155, 62, x + 190, 62));
    });
    s.append(text(480, 115, 'every 10 ms', 's-text-sm', 'middle'));
    stage.replaceChildren(wideBox(s));
    say(out, parts[i][2], parts[i][1]);
  };
  body.append(choices(parts.map((p) => p[0]), pick, 3), stage, out);
};

/* ---------- supervisor simulator (a model of tvc_safety.c, without the 0.5 s hold) ---------- */
figures.supervisor = (body) => {
  const inputs = { arm: false, pin: true, radio: true, launch: false, tipped: false };
  let mode = 'SAFE', seenOff = false, fault = '';
  const stage = el('div');
  const out = readout();
  const labels = { arm: 'Arm switch', pin: 'Pin inserted', radio: 'Radio link', launch: 'Throttle up', tipped: 'Tipped 40\u00b0' };
  const why = () => {
    if (mode !== 'SAFE') return '';
    if (!inputs.arm) return 'Arm switch is off.';
    if (!seenOff) return 'The switch has not been seen off since power-up. Turn it off, then on.';
    if (inputs.pin) return 'The remove-before-flight pin is in.';
    if (inputs.launch) return 'Throttle must be down to arm.';
    if (inputs.tipped) return 'Tilted more than 10\u00b0.';
    return 'A fault is latched: turn the arm switch off.';
  };
  const step = () => {
    if (!inputs.arm) { mode = 'SAFE'; fault = ''; if (inputs.radio) seenOff = true; }
    else {
      if (!inputs.radio) fault = 'link lost';
      if (mode === 'FLIGHT' && inputs.tipped) fault = 'tilt over 35\u00b0';
      if (mode === 'SAFE') { if (seenOff && !inputs.pin && !inputs.launch && !inputs.tipped && !fault) mode = 'ARMED'; }
      else if (mode === 'ARMED') {
        if (inputs.pin) mode = 'SAFE';
        else if (fault) mode = 'ABORT';
        else if (inputs.launch) { if (inputs.tipped) { fault = 'tilt over 35\u00b0'; mode = 'ABORT'; } else mode = 'FLIGHT'; }
      } else if (mode === 'FLIGHT') { if (fault) mode = 'ABORT'; else if (!inputs.launch) mode = 'ARMED'; }
    }
  };
  const draw = () => {
    const s = svg(900, 120, `Mode is ${mode}`);
    ['SAFE', 'ARMED', 'FLIGHT', 'ABORT'].forEach((m, k) => {
      const x = 40 + k * 220;
      s.append(box(x, 35, 160, 50, m === mode ? 's-box-soft' : 's-box-mute'), text(x + 80, 66, m, m === mode ? (m === 'ABORT' ? 's-text-red' : 's-text-blue') : 's-text-sm', 'middle'));
      if (k < 2) s.append(arrow(x + 160, 60, x + 218, 60));
    });
    s.append(text(450, 110, mode === 'FLIGHT' ? 'MOTORS MAY RUN' : 'MOTORS OFF, GIMBAL CENTRED', mode === 'FLIGHT' ? 's-text-blue' : 's-text-sm', 'middle'));
    stage.replaceChildren(wideBox(s));
    say(out, 'try: arm with the pin in, then pull the pin', mode === 'ABORT' ? `ABORT: ${fault}. It stays until the arm switch is off.` : mode === 'SAFE' ? why() : `${mode}.`);
  };
  const row = el('div', { class: 'controls' });
  for (const key of Object.keys(inputs)) {
    const b = button(labels[key], () => { inputs[key] = !inputs[key]; b.setAttribute('aria-pressed', String(inputs[key])); step(); draw(); }, { 'aria-pressed': String(inputs[key]) });
    row.append(b);
  }
  body.append(row, stage, out);
  step(); draw();
};

/* ---------- audit fault 1: unsigned wrap ---------- */
figures.wrap = (body) => {
  let fixed = false, later = 40;
  const stage = el('div');
  const out = readout();
  const draw = () => {
    const now = 1000000, stamp = now + later;
    const age = fixed ? 0 : (later > 0 ? 4294967296 - later : 0);
    const lost = age > 250000;
    const s = svg(900, 130, 'Time stamps in one control period');
    s.append(arrow(60, 60, 840, 60), text(840, 90, 'time', 's-text-sm', 'end'));
    s.append(sv('circle', { cx: 300, cy: 60, r: 7, class: 's-node' }), text(300, 35, 'loop reads "now"', 's-text-sm', 'middle'));
    s.append(sv('circle', { cx: 300 + later * 3, cy: 60, r: 7, class: 's-fill' }), text(300 + later * 3, 105, 'radio frame stamped', 's-text-blue', 'middle'));
    stage.replaceChildren(wideBox(s));
    say(out, fixed ? 'fixed: no frame is stamped later than "now"' : 'age = (uint32)(now \u2212 stamp)',
      fixed ? 'Age 0 \u00b5s. Link is up.' : `now \u2212 stamp = ${now - stamp}, which wraps to ${age.toLocaleString('en-US')} \u00b5s. ${lost ? 'Over the 250 000 \u00b5s limit: "link lost", so it never reached FLIGHT.' : 'Link is up.'}`);
  };
  const toggle = button('Apply the fix', () => { fixed = !fixed; toggle.setAttribute('aria-pressed', String(fixed)); draw(); }, { 'aria-pressed': 'false' });
  body.append(el('div', { class: 'controls' }, toggle, slider('frame arrives after "now", microseconds', 0, 100, 5, later, (v) => { later = v; draw(); })), stage, out);
  draw();
};

/* ---------- audit fault 6: stick axes ---------- */
figures.sticks = (body) => {
  let dir = 0;
  const stage = el('div');
  const out = readout();
  const pick = (fixed) => {
    const s = svg(900, 200, 'Which axis a stick drives');
    s.append(box(120, 50, 130, 130, 's-box-mute'), line(185, 115, 185, 70), sv('circle', { cx: 185, cy: 70, r: 12, class: 's-fill' }), text(185, 40, 'you push FORWARD', 's-text-blue', 'middle'));
    s.append(arrow(280, 115, 480, 115), text(380, 100, fixed ? '{pitch, \u2212roll}' : '{roll, pitch}', 's-text', 'middle'));
    s.append(box(510, 50, 280, 130), text(650, 112, fixed ? 'vehicle leans forward' : 'vehicle leans sideways', fixed ? 's-text-blue' : 's-text-red', 'middle'));
    stage.replaceChildren(wideBox(s));
    say(out, fixed ? 'after 06b0267' : 'before', fixed ? 'Same order as the original firmware/rocket program.' : 'Roll and pitch were swapped. Nothing crashed, no test complained.');
    dir = fixed;
  };
  body.append(choices(['Before', 'After'], (i) => pick(i === 1), dir), stage, out);
};

/* ---------- watchdog ---------- */
figures.watchdog = (body) => {
  const stage = el('div');
  const out = readout();
  const pick = (hang) => {
    const s = svg(900, 180, 'Watchdog feed pulses over time');
    s.append(line(40, 110, 860, 110), text(860, 130, 'time', 's-text-sm', 'end'));
    const ticks = hang ? 8 : 20;
    for (let k = 0; k < ticks; k++) s.append(line(60 + k * 40, 110, 60 + k * 40, 80));
    s.append(text(60, 65, 'feed every 10 ms, after the outputs are written', 's-text-sm'));
    if (hang) {
      const x = 60 + 7 * 40;
      s.append(line(x + 12, 40, x + 12, 140, 's-red'), text(x + 18, 45, 'program stops', 's-text-red'));
      s.append(box(x + 12, 90, 400, 20, 's-box-soft'), text(x + 212, 104, '100 ms with no feed', 's-text-sm', 'middle'));
      s.append(line(x + 412, 60, x + 412, 150, 's-red'), text(x + 412, 170, 'chip resets', 's-text-red', 'middle'));
    }
    stage.replaceChildren(wideBox(s));
    say(out, hang ? 'hung program' : 'healthy program', hang
      ? 'The pins stop sending pulses. After the restart the console says RESTARTED-BY-WATCHDOG and the board stays SAFE. Not yet tried on a real board.'
      : 'The counter is reset again and again, so it never reaches 100 ms.');
  };
  body.append(choices(['Running', 'Hung'], (i) => pick(i === 1)), stage, out);
};

/* ---------- bench stages ---------- */
figures.stages = (body) => {
  const stages = [
    ['electronics only', 'Teensy, IMU, receiver', 'servo power, motors, 6S pack'],
    ['servos only', 'plus the two servos', 'motors, 6S pack'],
    ['restrained, low thrust', 'everything, capped at 5 N', 'nothing; strapped to the stand'],
  ];
  stepper(body, 3, (i, stage, out) => {
    const s = svg(900, 130, 'Three bench test stages');
    stages.forEach((st, k) => {
      const x = 30 + k * 290;
      s.append(box(x, 30, 250, 70, k === i ? 's-box-soft' : 's-box-mute'), text(x + 125, 62, `0${k + 1}`, 's-text-blue', 'middle'), text(x + 125, 84, st[0], 's-text', 'middle'));
      if (k < 2) s.append(arrow(x + 250, 65, x + 288, 65));
    });
    stage.replaceChildren(wideBox(s));
    say(out, `live: ${stages[i][1]}`, `Disconnected: ${stages[i][2]}.`);
  });
};

const drawn = [...document.querySelectorAll('figure[data-fig]')].map((fig) => {
  const body = fig.querySelector('.fig-body');
  const fail = (e) => { console.error(fig.dataset.fig, e); body.textContent = 'This figure failed to load.'; };
  try { return Promise.resolve(figures[fig.dataset.fig](body)).catch(fail); } catch (e) { return fail(e); }
});
// The UI audit (scripts/audit-ui.mjs) waits for this before it reads the page.
Promise.all(drawn).then(() => { window.__ready = true; });
