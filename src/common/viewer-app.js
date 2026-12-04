// Interactive model viewer used by web/rocket.html.
// Features: part list, click-to-inspect, exploded view, x-ray, live gimbal and throttle controls.
import { createStage } from './stage.js';
import { buildRocket } from '../models/rocket.js';
import { GEAR_RATIO } from '../data/spec.js';

const $ = (sel, el = document) => el.querySelector(sel);

export function mountViewer({ stageEl, leftEl, rightEl }) {
  const params = new URLSearchParams(location.search);
  const shot = params.has('shot');
  if (shot) document.body.classList.add('shot');

  const stage = createStage(stageEl, {
    gridSize: 1400,
    preserveDrawingBuffer: shot,
  });
  const m = buildRocket();
  stage.scene.add(m.root);
  stage.onTick((dt, t) => m.update && m.update(dt, t));

  // Frame the whole model in the viewport (any screen shape). Re-frame on resize until the user moves the camera.
  const V1 = stage.THREE.Vector3;
  const homeView = () => stage.fitObject(m.root, [0.9, 0.42, 1.0], 0.84);
  const home = { pos: [0, 0, 0], tgt: [0, 0, 0] };
  const applyHome = () => { const h = homeView(); home.pos = h.pos.toArray(); home.tgt = h.t.toArray(); };
  applyHome();
  stage.setView(home.pos, home.tgt);
  let moved = false;
  stage.controls.addEventListener('start', () => { moved = true; });
  addEventListener('resize', () => { if (!moved) { applyHome(); stage.setView(home.pos, home.tgt); } });

  // ----- left: part list -----
  const list = m.parts.list();
  leftEl.innerHTML = `
    <h3>Parts <span style="font-weight:400;text-transform:none;letter-spacing:0">(click to inspect)</span></h3>
    <ul class="partlist" id="plist"></ul>
    <h3>View</h3>
    <div class="row"><label for="explode">Exploded view</label><output id="explodeO">0%</output></div>
    <div class="row full"><input id="explode" type="range" min="0" max="1" step="0.01" value="0"></div>
    <div class="btn-row">
      <button id="xray">X-ray others</button>
      <button id="spin">Turntable</button>
      <button id="reset">Reset camera</button>
    </div>
    <h3>Quick views</h3>
    <div class="btn-row" id="views"></div>`;
  const ul = $('#plist', leftEl);
  for (const p of list) {
    const li = document.createElement('li');
    li.dataset.id = p.id;
    li.innerHTML = `<input type="checkbox" checked title="show/hide"><span class="dot cat-${p.category}"></span><span>${p.name}</span>`;
    ul.appendChild(li);
  }

  // ----- right: info + controls -----
  rightEl.innerHTML = `
    <h3>Selected part</h3>
    <div class="info" id="info"><h4>Nothing selected</h4><div>Click a part in the list or in the 3D view.</div></div>
    <div id="controls"></div>`;
  const info = $('#info', rightEl);
  const controls = $('#controls', rightEl);

  let selected = null, xray = false, spin = false;
  function select(pid) {
    selected = pid;
    for (const p of list) m.parts.setHighlight(p.id, p.id === pid);
    ul.querySelectorAll('li').forEach((li) => li.classList.toggle('sel', li.dataset.id === pid));
    const p = pid && m.parts.get(pid);
    info.innerHTML = p
      ? `<h4>${p.name}</h4><div>${p.desc}</div><div class="meta">Category: ${p.category}${p.cad ? ` · CAD: <code>${p.cad}</code>` : ''} · id: <code>${p.id}</code></div>`
      : '<h4>Nothing selected</h4><div>Click a part in the list or in the 3D view.</div>';
    applyXray();
    if (pid && !shot) focusPart(pid);
  }
  function applyXray() {
    for (const p of list) m.parts.setGhost(p.id, xray && selected && p.id !== selected);
  }
  ul.addEventListener('click', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    if (e.target.tagName === 'INPUT') { m.parts.setVisible(li.dataset.id, e.target.checked); return; }
    select(selected === li.dataset.id ? null : li.dataset.id);
  });
  const ex = $('#explode', leftEl);
  ex.addEventListener('input', () => { m.parts.setExplode(+ex.value); $('#explodeO', leftEl).textContent = Math.round(ex.value * 100) + '%'; });
  $('#xray', leftEl).addEventListener('click', (e) => { xray = !xray; e.target.classList.toggle('on', xray); applyXray(); });
  $('#spin', leftEl).addEventListener('click', (e) => { spin = !spin; e.target.classList.toggle('on', spin); stage.controls.autoRotate = spin; stage.controls.autoRotateSpeed = 1.6; });
  $('#reset', leftEl).addEventListener('click', () => { moved = false; applyHome(); goal = { t: new V1(...home.tgt), pos: new V1(...home.pos) }; });

  // smooth camera moves: focus a part, or jump to a preset view (the camera is free: pan, orbit below the ground, zoom to cursor)
  let goal = null;
  stage.controls.addEventListener('start', () => { goal = null; });
  stage.onTick(() => {
    if (!goal) return;
    stage.controls.target.lerp(goal.t, 0.14);
    stage.camera.position.lerp(goal.pos, 0.14);
    if (stage.camera.position.distanceTo(goal.pos) < 0.6 && stage.controls.target.distanceTo(goal.t) < 0.6) goal = null;
  });
  function focusPart(pid) {
    const p = m.parts.get(pid); if (!p) return;
    const dir = stage.camera.position.clone().sub(stage.controls.target).normalize();
    const f = stage.fitObject(p.group, dir.toArray(), 0.5);
    goal = { t: f.t, pos: f.pos };
  }
  /** Look at a part (or the whole model) from a direction; the distance comes from the size of what is shown. */
  function viewOf(pid, dirVec, fill = 0.55) {
    const p = m.parts.get(pid);
    const f = stage.fitObject(p ? p.group : m.root, dirVec, fill);
    goal = { t: f.t, pos: f.pos };
  }
  const overview = ['Overview', () => { moved = false; applyHome(); goal = { t: new V1(...home.tgt), pos: new V1(...home.pos) }; }];
  const views = [overview, ['Gimbal', () => viewOf('tvc', [1, 0.5, 1.1])], ['Motors', () => viewOf('motor', [1, 0.35, 1.1])], ['Underside', () => viewOf('motor', [0.9, -0.55, 1])], ['Stack', () => viewOf('pcb-frame', [1, 0.4, 1.1])]];
  const vbox = $('#views', leftEl);
  views.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; vbox.appendChild(b); });

  // click picking
  const ray = new stage.THREE.Raycaster(); const mouse = new stage.THREE.Vector2();
  let downAt = null;
  stage.renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  stage.renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
    const r = stage.renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, stage.camera);
    const hit = ray.intersectObjects(m.root.children, true).find((h) => h.object.visible && h.object.userData.partId);
    select(hit ? hit.object.userData.partId : null);
  });

  // ----- model-specific controls -----
  const slider = (id, label, min, max, step, val, unit = '') =>
    `<div class="row"><label for="${id}">${label}</label><output id="${id}O">${val}${unit}</output></div>
     <div class="row full"><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;

  controls.innerHTML = `
    <h3>Gimbal (live)</h3>
    ${slider('gx', 'Axis 1 (about X)', -7, 7, 0.1, 0, '°')}
    ${slider('gz', 'Axis 2 (about Z)', -7, 7, 0.1, 0, '°')}
    <div class="kv"><span>Gear ratio</span><span>${GEAR_RATIO}:1 (36T / 18T)</span>
      <span>Servo 1 angle</span><span id="s1">0.0°</span>
      <span>Servo 2 angle</span><span id="s2">0.0°</span></div>
    ${slider('thr', 'Throttle (visual)', 0, 1, 0.01, 0)}
    <div class="btn-row"><button id="sweep">Circle sweep</button><button id="zero">Zero</button></div>
    <div class="note">The servo moves ${GEAR_RATIO}× the gimbal angle. Mechanical limit is ±7° per axis. The two props counter-rotate.</div>`;
  let sweep = false, ph = 0;
  const apply = () => {
    const r = m.setGimbal(+$('#gx').value, +$('#gz').value);
    $('#gxO').textContent = (+$('#gx').value).toFixed(1) + '°';
    $('#gzO').textContent = (+$('#gz').value).toFixed(1) + '°';
    $('#s1').textContent = r.servo1Deg.toFixed(1) + '°';
    $('#s2').textContent = r.servo2Deg.toFixed(1) + '°';
    m.setThrottle(+$('#thr').value);
    $('#thrO').textContent = (+$('#thr').value).toFixed(2);
  };
  controls.addEventListener('input', apply);
  $('#sweep').addEventListener('click', (e) => { sweep = !sweep; e.target.classList.toggle('on', sweep); });
  $('#zero').addEventListener('click', () => { $('#gx').value = 0; $('#gz').value = 0; $('#thr').value = 0; apply(); });
  stage.onTick((dt) => {
    if (!sweep) return;
    ph += dt * 1.8;
    $('#gx').value = (6 * Math.cos(ph)).toFixed(2);
    $('#gz').value = (6 * Math.sin(ph)).toFixed(2);
    apply();
  });
  if (params.has('pose')) { $('#gx').value = 4; $('#gz').value = -3; apply(); }
  if (params.has('spin')) { $('#thr').value = 0.5; apply(); }

  if (params.has('explode')) { ex.value = params.get('explode'); ex.dispatchEvent(new Event('input')); }
  if (params.get('select')) select(params.get('select'));
  if (params.has('cam')) { const c = params.get('cam').split(',').map(Number); stage.setView(c.slice(0, 3), c.slice(3, 6)); }
  // signal for screenshot automation
  let frames = 0; stage.onTick(() => { if (++frames === 8) window.__ready = true; });
  return { stage, model: m, select };
}
