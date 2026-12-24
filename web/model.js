// The 3D viewer of the three builds. Everything shown comes from hardware/<id>/, which is written from the CAD.
import { createStage } from '../src/common/stage.js';
import { solve, tip } from '../src/common/linkage.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BUILDS = [['rk1', 'RK-1'], ['side', 'Side rod'], ['top', 'Top lever']];
const params = new URLSearchParams(location.search);
const id = BUILDS.some(([k]) => k === params.get('m')) ? params.get('m') : 'rk1';
const base = `../hardware/${id}/`;

const info = await (await fetch(base + 'parts.json')).json();
const n = info.numbers, limit = info.gimbal_limit_deg;
document.title = `${info.name} · 3D model`;
$('#badge').textContent = info.name;
$('#guide').href = `doc.html?p=docs/${id}/README.md`;
$('#which').innerHTML = BUILDS.map(([k, label]) => `<a class="btn${k === id ? ' on' : ''}"${k === id ? ' aria-current="page"' : ''} href="model.html?m=${k}">${label}</a>`).join('');

const stage = createStage($('#stage'), { gridSize: 1400, shadows: true, onDemand: true });
const T = stage.THREE;
stage.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); stage.resize();

/** Smooth normals across shallow angles only, so round parts look round and edges stay sharp. */
function creased(pos, angle = 38) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.computeVertexNormals();
  const flat = g.attributes.normal.array, at = new Map(), cos = Math.cos((angle * Math.PI) / 180);
  for (let i = 0; i < pos.length; i += 3) { const k = `${pos[i].toFixed(2)},${pos[i + 1].toFixed(2)},${pos[i + 2].toFixed(2)}`; (at.get(k) || at.set(k, []).get(k)).push(i); }
  const out = new Float32Array(pos.length);
  for (const list of at.values()) for (const i of list) {
    let x = 0, y = 0, z = 0;
    for (const j of list) if (flat[i] * flat[j] + flat[i + 1] * flat[j + 1] + flat[i + 2] * flat[j + 2] >= cos) { x += flat[j]; y += flat[j + 1]; z += flat[j + 2]; }
    const l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l;
  }
  g.setAttribute('normal', new T.BufferAttribute(out, 3));
  return g;
}
const LOOK = {
  print: { roughness: 0.62, metalness: 0.02 }, carbon: { roughness: 0.32, metalness: 0.45 }, anodised: { roughness: 0.36, metalness: 0.7 },
  metal: { roughness: 0.28, metalness: 0.9 }, pcb: { roughness: 0.55, metalness: 0.25 }, prop: { roughness: 0.3, metalness: 0.2 },
  rubber: { roughness: 0.85, metalness: 0 }, wrap: { roughness: 0.5, metalness: 0.05 }, glow: { roughness: 0.4, metalness: 0 },
};
const material = (color, mat) => {
  const m = new T.MeshStandardMaterial({ color, ...(LOOK[mat] || LOOK.print) });
  if (mat === 'glow') { m.emissive.set(color); m.emissiveIntensity = 0.9; }
  return m;
};

let done = 0;
const buffers = await Promise.all(info.parts.map(async (p) => {
  const b = await (await fetch(`${base}view/${p.id}.stl`)).arrayBuffer();
  $('#bar').style.width = (++done / info.parts.length) * 100 + '%'; $('#ltxt').textContent = p.name;
  return b;
}));
const model = new T.Group(); model.rotation.x = -Math.PI / 2; model.position.y = n.pivot_height_mm; stage.scene.add(model);   // files are z-up, pivot at the origin
const ringG = new T.Group(), tubeG = new T.Group(); model.add(ringG); ringG.add(tubeG);
const groups = { fixed: model, ring: ringG, tube: tubeG };
const parts = info.parts.map((p, k) => {
  const dv = new DataView(buffers[k]), tri = dv.getUint32(80, true), pos = new Float32Array(tri * 9);
  for (let t = 0; t < tri; t++) for (let i = 0; i < 9; i++) pos[t * 9 + i] = dv.getFloat32(96 + t * 50 + i * 4, true);
  const mesh = new T.Mesh(creased(pos), material(p.color, p.mat)); mesh.userData.part = p.id;
  mesh.castShadow = p.mat !== 'glow'; mesh.receiveShadow = true;
  const holder = new T.Group(); holder.add(mesh); groups[p.group].add(holder);
  return { ...p, holder, mesh };
});
const byId = Object.fromEntries(parts.map((p) => [p.id, p]));

// horns and pushrods are drawn from the same linkage maths as the CAD
const stick = (r, color) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 16), material(color, 'metal')); m.castShadow = true; model.add(m); return m; };
const ball = () => { const m = new T.Mesh(new T.SphereGeometry(2.8, 20, 12), material(0xd8321e, 'anodised')); model.add(m); return m; };
const put = (m, a, b) => {
  const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), l = d.length();
  m.position.copy(A).addScaledVector(d, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
};
const links = info.links.map(() => ({ horn: stick(2.4, 0x17181b), rod: stick(1.1, 0xb9c0c9), a: ball(), b: ball() }));

let explode = 0;
function setGimbal(ax, ay) {
  const k = Math.PI / 180;
  ringG.rotation.y = ay * k; tubeG.rotation.x = ax * k;
  const deg = info.links.length ? info.links.map((L, i) => {
    const q = solve(L, ax, ay), m = links[i];
    put(m.horn, L.at, tip(L, q.deg)); put(m.rod, q.tip, q.ear); m.a.position.set(...q.tip); m.b.position.set(...q.ear);
    for (const o of [m.horn, m.rod, m.a, m.b]) o.visible = explode < 0.02;
    return q.deg;
  }) : [ay, ax];
  $('#s1').textContent = deg[0].toFixed(1) + '°'; $('#s2').textContent = deg[1].toFixed(1) + '°';
  $('#axO').textContent = ax.toFixed(1) + '°'; $('#ayO').textContent = ay.toFixed(1) + '°';
  stage.invalidate();
}
for (const s of ['#ax', '#ay']) { $(s).min = -limit; $(s).max = limit; }
const apply = () => setGimbal(+$('#ax').value, +$('#ay').value);
$('#ax').oninput = $('#ay').oninput = apply;
let sweep = false, ph = 0, spin = false;
const toggle = (el, on) => { el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); };
$('#sweep').onclick = (e) => { sweep = !sweep; toggle(e.target, sweep); };
$('#spin').onclick = (e) => { spin = !spin; toggle(e.target, spin); };
$('#zero').onclick = () => { $('#ax').value = 0; $('#ay').value = 0; apply(); };
stage.onTick((dt) => {
  if (!sweep && !spin) return;
  stage.invalidate();
  if (spin) for (const p of parts) if (p.spin) p.holder.rotation.z += p.spin * dt * 9;
  if (sweep) { ph += dt * 1.8; $('#ax').value = (limit * 0.94 * Math.cos(ph)).toFixed(1); $('#ay').value = (limit * 0.94 * Math.sin(ph)).toFixed(1); apply(); }
});

const frame = () => { stage.scene.updateMatrixWorld(true); const f = stage.fitObject(model, [1, 0.45, 1.15], document.body.classList.contains('shot') ? 0.92 : 0.84); stage.setView(f.pos.toArray(), f.t.toArray()); };
$('#explode').oninput = (e) => {
  explode = +e.target.value; $('#explodeO').textContent = Math.round(explode * 100) + '%';
  for (const p of parts) p.holder.position.set(...p.explode.map((v) => v * explode));
  apply();
};
$('#explode').onchange = frame;

// ---------------------------------------------------------------- selection and assembly steps
let selected = null, step = -1;
function paintParts() {
  const focus = step >= 0 ? new Set(info.steps[step][2]) : null;
  for (const p of parts) {
    const m = p.mesh.material, ghost = focus && focus.size && !focus.has(p.id);
    m.transparent = !!ghost; m.opacity = ghost ? 0.12 : 1; m.depthWrite = !ghost; m.needsUpdate = true;
    if (p.mat !== 'glow') { m.emissive.setHex(p.id === selected ? 0x3a2a10 : 0); m.emissiveIntensity = 1; }
  }
  stage.invalidate();
}
function select(pid) {
  selected = pid === selected ? null : pid;
  const p = byId[selected];
  $('#info').innerHTML = p
    ? `<h4>${esc(p.name)}</h4><div>${esc(p.desc || (p.printed ? 'Printed part.' : 'Bought part.'))}</div><div class="meta">${p.g ? `${p.g} g${p.from === 'assumed' ? ' (assumed)' : p.from === 'print' ? ' (computed)' : ''}` : ''}</div>`
    : `<h4>${esc(info.tagline)}</h4><div>${esc(info.text)}</div>`;
  document.querySelectorAll('#plist li').forEach((li) => li.classList.toggle('sel', li.dataset.id === selected));
  paintParts();
}
$('#plist').innerHTML = parts.map((p) => `<li data-id="${p.id}"><input type="checkbox" checked aria-label="Show ${esc(p.name)}"><span class="dot" style="background:#${p.color.toString(16).padStart(6, '0')}"></span><button type="button">${esc(p.name)}</button></li>`).join('');
$('#plist').onclick = (e) => {
  const li = e.target.closest('li'); if (!li) return;
  if (e.target.tagName === 'INPUT') { byId[li.dataset.id].holder.visible = e.target.checked; stage.invalidate(); } else select(li.dataset.id);
};
function showStep(i) {
  step = i < 0 || i >= info.steps.length ? -1 : i;
  document.querySelectorAll('#steps li').forEach((li, k) => li.classList.toggle('sel', k === step));
  $('#stepText').textContent = step < 0 ? 'Choose a step to see its parts.' : info.steps[step][1];
  paintParts();
}
$('#steps').innerHTML = info.steps.map(([t], k) => `<li><button type="button" data-k="${k}">${esc(t)}</button></li>`).join('');
$('#steps').onclick = (e) => { const b = e.target.closest('button'); if (b) showStep(+b.dataset.k === step ? -1 : +b.dataset.k); };
$('#prev').onclick = () => showStep(step <= 0 ? -1 : step - 1);
$('#next').onclick = () => showStep(step + 1);

const ray = new T.Raycaster(), mouse = new T.Vector2(); let down = null;
stage.renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
stage.renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
  const r = stage.renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, stage.camera);
  const hit = ray.intersectObjects(model.children, true).find((h) => h.object.userData.part && h.object.parent.visible);
  if (hit) select(hit.object.userData.part);
});

const kv = [['Take-off mass', `${n.mass_kg} kg`], ['Thrust to weight', n.thrust_to_weight], ['Height', `${n.height_mm} mm`], ['Stance', `${n.foot_width_mm} mm`],
  ['Tip-over angle', `${n.tip_over_deg}°`], ['Gimbal', `±${limit}°`], ['Hover time', `about ${Math.round(n.hover_minutes)} min`]];
$('#numbers').innerHTML = kv.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
$('#buy').innerHTML = info.buy.map(([name, qty, note]) => `<li><b>${esc(name)}</b> × ${esc(qty)}<small>${esc(note)}</small></li>`).join('');
$('#files').innerHTML = `<a class="btn" href="${base}${id}-files.zip" download>Print files (zip)</a><a class="btn" href="${base}drawings/assembled.svg">Assembled drawing</a><a class="btn" href="${base}drawings/exploded.svg">Exploded drawing</a>`;
$('#stl').innerHTML = info.printed.map((p) => `<li><span>${p.id}</span><span class="mono">×${p.qty} <a href="${base}print/${p.id}.stl" download>STL</a></span></li>`).join('');

if (params.has('shot')) { document.body.classList.add('shot'); stage.resize(); }
select(null); apply(); frame();
if (params.has('explode')) { $('#explode').value = params.get('explode'); $('#explode').dispatchEvent(new Event('input')); frame(); }
if (params.has('step')) showStep(+params.get('step'));
let moved = false;
stage.controls.addEventListener('start', () => { moved = true; });
addEventListener('resize', () => { if (!moved) frame(); });
if (params.has('cam')) { const c = params.get('cam').split(',').map(Number); stage.setView(c.slice(0, 3), c.slice(3, 6)); moved = true; }
if (params.has('embed')) {                       // the live model on the home page: turns slowly, leaves the wheel to the page
  stage.controls.enableZoom = false; stage.controls.enablePan = false;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    stage.controls.autoRotate = true; stage.controls.autoRotateSpeed = 0.9;
    stage.controls.addEventListener('start', () => { stage.controls.autoRotate = false; });
    stage.onTick(() => { if (stage.controls.autoRotate) stage.invalidate(); });
  }
}
let frames = 0;
stage.onTick(() => { if (++frames === 6) { $('#loader').classList.add('gone'); window.__ready = true; } });
