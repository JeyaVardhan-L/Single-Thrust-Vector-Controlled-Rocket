// Shared chrome for every guide page: top bar, chapter divider, pager, figure numbers and copy buttons.
const CHAPTERS = [
  ['01-start.html', 'Start', 'Where the project started'],
  ['02-setup.html', 'Setup', 'Set up the computer'],
  ['03-github.html', 'Buttons', 'Commits, pull requests, every click'],
  ['04-simulator.html', 'Simulator', 'A rocket made of equations'],
  ['05-controllers.html', 'Control', 'Sensors, PID and LQR'],
  ['06-fair-test.html', 'Test', 'A test that cannot be gamed'],
  ['07-learning.html', 'PPO', 'Training a neural network pilot'],
  ['08-benchmark.html', 'Results', 'Who wins, and where each breaks'],
  ['09-flight-code.html', 'Flight code', 'C code and the safety supervisor'],
  ['10-audit.html', 'Audit', 'Seven faults in code that passed'],
  ['11-watchdog.html', 'Watchdog', 'When the program stops'],
  ['12-rebuild.html', 'Rebuild', 'The whole run, by hand'],
  ['13-bench.html', 'Bench', 'What has not been done'],
  ['14-decisions.html', 'Decisions', 'Every choice and every commit'],
  ['15-revision-b.html', 'Revision B', 'One main vehicle'],
];

const file = location.pathname.split('/').pop() || 'index.html';
const at = CHAPTERS.findIndex((c) => c[0] === file);
const two = (n) => String(n).padStart(2, '0');

const bar = document.createElement('header');
bar.className = 'topbar';
bar.innerHTML = '<div class="row"><a href="index.html">TVC rocket / field guide</a><nav>' +
  `<a href="index.html"${at < 0 ? ' aria-current="page"' : ''}>Contents</a>` +
  '<a href="12-rebuild.html">By hand</a><a href="14-decisions.html">Decisions</a>' +
  '<a href="../web/results.html">Results site</a></nav></div>';
document.body.prepend(bar);
addEventListener('scroll', () => bar.classList.toggle('scrolled', scrollY > 4), { passive: true });

if (at >= 0) {
  const divider = document.createElement('div');
  divider.className = 'divider measure';
  divider.innerHTML = `<span>${two(at + 1)} · ${CHAPTERS[at][1]}</span>`;
  bar.after(divider);

  const prev = CHAPTERS[at - 1];
  const next = CHAPTERS[at + 1];
  const link = (c, label) => `<a href="${c ? c[0] : 'index.html'}">${label}</a>`;
  const pager = document.createElement('nav');
  pager.className = 'pager measure';
  pager.setAttribute('aria-label', 'Chapters');
  pager.innerHTML = link(prev, `\u2190 ${prev ? `${two(at)} · ${prev[1]}` : 'Contents'}`) +
    link(next, `${next ? `${two(at + 2)} · ${next[1]}` : 'Contents'} \u2192`);
  document.querySelector('main').after(pager);
}

const foot = document.createElement('footer');
foot.className = 'measure';
foot.innerHTML = 'Field guide to the <a href="https://github.com/JeyaVardhan-L/Single-Thrust-Vector-Controlled-Rocket">TVC rocket repository</a>. ' +
  'Simulation and desk work only: nothing here has flown.';
document.body.append(foot);

document.querySelectorAll('.fig').forEach((fig, i) => {
  const label = document.createElement('span');
  label.className = 'fig-label';
  label.textContent = `FIG_${two(at + 1)}${i}`;
  fig.prepend(label);
});

// Every command block gets a header with a copy button.
document.querySelectorAll('pre[data-title]').forEach((pre) => {
  const box = document.createElement('div');
  box.className = 'excerpt';
  const head = document.createElement('header');
  head.textContent = pre.dataset.title;
  if (!pre.hasAttribute('data-output')) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = 'Copy';
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(pre.textContent); b.textContent = 'Copied'; }
      catch { b.textContent = 'Select and copy'; }
      setTimeout(() => { b.textContent = 'Copy'; }, 1500);
    });
    head.append(b);
  }
  pre.before(box);
  box.append(head, pre);
});
