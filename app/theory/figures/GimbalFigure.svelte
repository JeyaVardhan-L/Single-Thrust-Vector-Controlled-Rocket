<script>
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { untrack } from 'svelte';
  import { ROCKET } from '../../../src/data/spec.js';

  let { step = 0 } = $props();

  const DEG = Math.PI / 180;
  const F_HOVER = 10.4; // N

  let deltaDeg = $state(5.0);
  let pinionTeeth = $state(ROCKET.gear.pinionTeeth); // 18
  let sectorTeeth = $state(ROCKET.gear.sectorTeeth); // 36
  let hornMm = $state(12); // V5 baseline 12 mm
  let leverMm = $state(30); // gimbal ear radius mm
  let offsetMm = $state(15); // thrust-line offset from pivot (mm)

  const reducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const animDelta = new Tween(5.0, { duration: 420, easing: cubicOut });

  let lastStep = -1;
  $effect(() => {
    const s = step;
    if (s === lastStep) return;
    lastStep = s;
    if (s === 0) deltaDeg = 4.5;
    else if (s === 1) deltaDeg = 6.0;
    else if (s === 2) deltaDeg = 6.5;
    else deltaDeg = 6.5;
  });

  $effect(() => {
    const dur = reducedMotion() ? 0 : 320;
    const d = deltaDeg;
    untrack(() => animDelta.set(d, { duration: dur }));
  });

  const dDeg = $derived(animDelta.current);
  const ratio = $derived(sectorTeeth / pinionTeeth);
  const centreDist = $derived((ROCKET.gear.module * (pinionTeeth + sectorTeeth)) / 2);
  const servoGearDeg = $derived(dDeg * ratio);

  // Resolution: 90 deg per 1000 us -> 0.09 deg/us at servo
  const gimbalStepPerUs = $derived(0.09 / ratio);
  const holdingTorque = $derived(F_HOVER * (offsetMm / 1000) * Math.sin(Math.abs(dDeg) * DEG) + 0.02);
  const servoTorqueNm = $derived(holdingTorque / ratio);
  const servoTorqueKgCm = $derived(servoTorqueNm * 10.197);

  // Pushrod kinematics: exact 2D solver analogous to src/common/linkage.js
  // Gimbal pivot at (0,0), lever ear at neutral (0, -leverMm) (straight up from pivot),
  // Servo pivot at (-rodLen, -leverMm + hornMm)? Even cleaner:
  // Ear at neutral is (0, -leverMm). Rod is horizontal at neutral, length rodLen = 40 mm.
  // Servo horn points down from servo pivot at (-40, -(leverMm + hornMm)) so tip at neutral is (-40, -leverMm).
  // When gimbal tilts by dDeg, ear rotates about (0,0) to (leverMm * sin(d), -leverMm * cos(d)).
  // Servo horn rotates by sDeg about servo pivot (-40, -(leverMm + hornMm)) so tip is (-40 + hornMm * sin(s), -(leverMm + hornMm) + hornMm * cos(s)).
  // Wait: horn pointing straight UP or DOWN perpendicular to horizontal rod gives near-linear relation!
  const rodLen = 40;
  const pushrodSolution = $derived.by(() => {
    const dR = dDeg * DEG;
    const ex = leverMm * Math.sin(dR);
    const ey = -leverMm * Math.cos(dR);
    const sx = -rodLen;
    const sy = -leverMm - hornMm;

    const tipPos = (sDeg) => {
      const sR = sDeg * DEG;
      return [sx + hornMm * Math.sin(sR), sy + hornMm * Math.cos(sR)];
    };
    const err = (sDeg) => {
      const [tx, ty] = tipPos(sDeg);
      return Math.hypot(tx - ex, ty - ey) - rodLen;
    };

    let s = (leverMm / hornMm) * dDeg;
    for (let i = 0; i < 24; i++) {
      const e = err(s);
      const deriv = (err(s + 0.01) - e) / 0.01;
      if (Math.abs(deriv) < 1e-6) break;
      s -= e / deriv;
    }
    const [tx, ty] = tipPos(s);
    return {
      servoDeg: s,
      linearRatio: leverMm / hornMm,
      ear: [ex, ey],
      servo: [sx, sy],
      tip: [tx, ty],
      valid: Math.abs(err(s)) < 0.5,
    };
  });

  // Gear drawing helpers (pitch circles + crisp tooth ticks)
  function gearTeethPaths(cx, cy, r, teeth, rotDeg, arcLimitDeg = 180) {
    const stepDeg = 360 / teeth;
    const ticks = [];
    for (let i = 0; i < teeth; i++) {
      const aDeg = i * stepDeg + rotDeg;
      // normalize to [-180, 180]
      let norm = ((aDeg + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(norm) > arcLimitDeg) continue;
      const a = (norm * Math.PI) / 180;
      const rIn = r - 2.2;
      const rOut = r + 2.2;
      ticks.push({
        x1: cx + rIn * Math.cos(a),
        y1: cy + rIn * Math.sin(a),
        x2: cx + rOut * Math.cos(a),
        y2: cy + rOut * Math.sin(a),
      });
    }
    return ticks;
  }

  // Gear view geometry (scaled mm -> px)
  const gScale = 2.4;
  const rSectorPx = $derived((ROCKET.gear.module * sectorTeeth * 0.5) * gScale);
  const rPinionPx = $derived((ROCKET.gear.module * pinionTeeth * 0.5) * gScale);
  const sectorCx = 205;
  const sectorCy = 128;
  const pinionCx = $derived(sectorCx - (rSectorPx + rPinionPx));
  const pinionCy = sectorCy;
  const pinionTicks = $derived(gearTeethPaths(pinionCx, pinionCy, rPinionPx, pinionTeeth, servoGearDeg, 180));
  const sectorTicks = $derived(gearTeethPaths(sectorCx, sectorCy, rSectorPx, sectorTeeth, 180 - dDeg, 32));
</script>

<figure class="fig-card">
  <div class="fig-head">
    <span class="mono">Figure 2 · {step === 0 ? 'Nested two-axis gimbal' : step === 2 ? 'Pushrod horn & lever linkage' : 'Geared reduction & servo load'}</span>
    <span class="mono fig-step">Step {step + 1} / 4</span>
  </div>

  <svg viewBox="0 0 360 250" class="fig-svg" role="img" aria-label="Gimbal kinematics diagram showing two-axis suspension, geared reduction stage, and pushrod horn-lever linkage">
    {#if step === 0}
      <!-- Step 0: Nested two-axis gimbal schematic -->
      <text x="14" y="22" class="svg-mono" fill="var(--muted)">Orthogonal axes through shared pivot (150 mm)</text>
      <!-- Fixed mount -->
      <rect x="76" y="42" width="208" height="166" fill="none" stroke="var(--hair)" stroke-width="1.5" />
      <text x="84" y="57" class="svg-mono" fill="var(--muted)">fixed mount</text>
      <!-- Outer axis bolts (X) -->
      <line x1="62" y1="125" x2="298" y2="125" stroke="var(--ink)" stroke-dasharray="4 3" />
      <circle cx="76" cy="125" r="4" fill="var(--ink)" />
      <circle cx="284" cy="125" r="4" fill="var(--ink)" />
      <text x="290" y="121" class="svg-mono" fill="var(--ink)">axis 1</text>

      <!-- Outer ring tilting with delta -->
      <g transform="translate(180, 125) scale({Math.cos(dDeg * DEG)}, 1)">
        <circle cx="0" cy="0" r="76" fill="var(--paper)" stroke="var(--ink)" stroke-width="2" />
        <text x="-52" y="-58" class="svg-mono" fill="var(--muted)">outer ring</text>

        <!-- Inner axis bolts (Y) -->
        <line x1="0" y1="-84" x2="0" y2="84" stroke="var(--indigo)" stroke-dasharray="4 3" />
        <circle cx="0" cy="-76" r="4" fill="var(--indigo)" />
        <circle cx="0" cy="76" r="4" fill="var(--indigo)" />
        <text x="8" y="-80" class="svg-mono" fill="var(--indigo)">axis 2</text>

        <!-- Inner collar & motor tube -->
        <g transform="scale(1, {Math.cos((dDeg * 0.6) * DEG)})">
          <circle cx="0" cy="0" r="48" fill="none" stroke="var(--indigo)" stroke-width="2" />
          <circle cx="0" cy="0" r="24" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5" />
          <text x="0" y="39" text-anchor="middle" class="svg-mono" fill="var(--indigo)">collar</text>
        </g>
      </g>
      <circle cx="180" cy="125" r="3.5" fill="var(--indigo)" />
      <text x="14" y="234" class="svg-mono" fill="var(--ink)">δ = {dDeg.toFixed(1)}° · cross-axis error ≈ 0.17° at ±7°</text>

    {:else if step === 2}
      <!-- Step 2: Pushrod horn / lever relation -->
      <text x="14" y="22" class="svg-mono" fill="var(--muted)">Pushrod linkage: constant rod length = {rodLen} mm</text>
      {@const scaleP = 1.75}
      {@const ox = 235}
      {@const oy = 198}
      {@const [ex, ey] = pushrodSolution.ear}
      {@const [sx, sy] = pushrodSolution.servo}
      {@const [tx, ty] = pushrodSolution.tip}

      <!-- Gimbal pivot and lever -->
      <line x1={ox} y1={oy - 85} x2={ox} y2={oy + 35} stroke="var(--hair)" stroke-dasharray="3 3" />
      <g transform="translate({ox}, {oy}) rotate({dDeg})">
        <rect x="-12" y="-14" width="24" height="44" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" />
      </g>
      <line x1={ox} y1={oy} x2={ox + ex * scaleP} y2={oy + ey * scaleP} stroke="var(--indigo)" stroke-width="3" />
      <circle cx={ox} cy={oy} r="4.5" fill="var(--ink)" />
      <text x={ox + 10} y={oy + 4} class="svg-mono" fill="var(--muted)">gimbal pivot</text>

      <!-- Servo pivot and horn -->
      <rect x={ox + sx * scaleP - 14} y={oy + sy * scaleP - 14} width="28" height="28" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" />
      <line x1={ox + sx * scaleP} y1={oy + sy * scaleP} x2={ox + tx * scaleP} y2={oy + ty * scaleP} stroke="var(--ink)" stroke-width="3" />
      <circle cx={ox + sx * scaleP} cy={oy + sy * scaleP} r="4" fill="var(--ink)" />
      <text x={ox + sx * scaleP - 6} y={oy + sy * scaleP - 20} text-anchor="middle" class="svg-mono" fill="var(--muted)">servo horn r_h = {hornMm} mm</text>

      <!-- Rigid pushrod -->
      <line x1={ox + tx * scaleP} y1={oy + ty * scaleP} x2={ox + ex * scaleP} y2={oy + ey * scaleP} stroke="var(--indigo)" stroke-width="2" />
      <circle cx={ox + tx * scaleP} cy={oy + ty * scaleP} r="3.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5" />
      <circle cx={ox + ex * scaleP} cy={oy + ey * scaleP} r="3.5" fill="var(--paper)" stroke="var(--indigo)" stroke-width="1.5" />

      <text x={ox + ex * scaleP + 10} y={oy + ey * scaleP + 3} class="svg-mono" fill="var(--indigo)">lever r_l = {leverMm} mm</text>
      <text x="14" y="234" class="svg-mono" fill="var(--ink)">
        Ratio r_l/r_h = {pushrodSolution.linearRatio.toFixed(2)}:1 · servo = {pushrodSolution.servoDeg.toFixed(1)}° for δ = {dDeg.toFixed(1)}°
      </text>

    {:else}
      <!-- Steps 1 & 3: Meshed pinion & sector gear stage (+ offset torque in step 3) -->
      <text x="14" y="22" class="svg-mono" fill="var(--muted)">
        Module 1 mm · centre distance = {centreDist.toFixed(1)} mm · ratio = {ratio.toFixed(2)}:1
      </text>

      <!-- Centreline -->
      <line x1={pinionCx - 35} y1={sectorCy} x2={sectorCx + 55} y2={sectorCy} stroke="var(--hair)" stroke-dasharray="3 3" />

      <!-- Pinion pitch circle + teeth -->
      <circle cx={pinionCx} cy={pinionCy} r={rPinionPx} fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5" />
      {#each pinionTicks as t}
        <line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--ink)" stroke-width="1.6" />
      {/each}
      <!-- Pinion rotation indicator needle -->
      <line
        x1={pinionCx}
        y1={pinionCy}
        x2={pinionCx + (rPinionPx - 4) * Math.cos(servoGearDeg * DEG)}
        y2={pinionCy + (rPinionPx - 4) * Math.sin(servoGearDeg * DEG)}
        stroke="var(--indigo)"
        stroke-width="2"
      />
      <circle cx={pinionCx} cy={pinionCy} r="3.5" fill="var(--ink)" />
      <text x={pinionCx} y={pinionCy + rPinionPx + 20} text-anchor="middle" class="svg-mono" fill="var(--ink)">
        {pinionTeeth}T pinion · {servoGearDeg.toFixed(1)}°
      </text>

      <!-- Sector gear arc (centred at gimbal pivot) -->
      <path
        d="M {sectorCx + rSectorPx * Math.cos((148 - dDeg) * DEG)} {sectorCy + rSectorPx * Math.sin((148 - dDeg) * DEG)}
           A {rSectorPx} {rSectorPx} 0 0 1 {sectorCx + rSectorPx * Math.cos((212 - dDeg) * DEG)} {sectorCy + rSectorPx * Math.sin((212 - dDeg) * DEG)}"
        fill="none"
        stroke="var(--indigo)"
        stroke-width="2"
      />
      {#each sectorTicks as t}
        <line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--indigo)" stroke-width="1.8" />
      {/each}

      <!-- Gimbal lever & motor tube rotating by -dDeg around sectorCx, sectorCy -->
      <g transform="translate({sectorCx}, {sectorCy}) rotate({-dDeg})">
        <line x1="0" y1="0" x2={-rSectorPx} y2="0" stroke="var(--indigo)" stroke-width="1.4" stroke-dasharray="3 2" />
        <rect x="-12" y="-36" width="24" height="72" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.4" />
        {#if step === 3}
          <!-- Thrust line offset d visualization -->
          {@const offPx = offsetMm * 0.9}
          <line x1="0" y1={offPx} x2="54" y2={offPx} stroke="var(--indigo)" stroke-width="1.5" stroke-dasharray="3 2" />
          <circle cx="0" cy={offPx} r="3" fill="var(--indigo)" />
          <text x="18" y={offPx - 5} class="svg-mono" fill="var(--indigo)">d = {offsetMm} mm</text>
        {/if}
      </g>
      <circle cx={sectorCx} cy={sectorCy} r="4.5" fill="var(--indigo)" stroke="var(--paper)" stroke-width="1.5" />
      <text x={sectorCx} y={sectorCy + 54} text-anchor="middle" class="svg-mono" fill="var(--indigo)">
        {sectorTeeth}T sector · δ = {dDeg.toFixed(1)}°
      </text>

      <!-- Centre distance dimension -->
      <line x1={pinionCx} y1="54" x2={sectorCx} y2="54" stroke="var(--muted)" stroke-width="1" />
      <line x1={pinionCx} y1="49" x2={pinionCx} y2="59" stroke="var(--muted)" stroke-width="1" />
      <line x1={sectorCx} y1="49" x2={sectorCx} y2="59" stroke="var(--muted)" stroke-width="1" />
      <text x={(pinionCx + sectorCx) / 2} y="47" text-anchor="middle" class="svg-mono" fill="var(--muted)">{centreDist.toFixed(1)} mm</text>
    {/if}
  </svg>

  <div class="fig-metrics">
    <div><span class="mono">Gear ratio</span><b>{ratio.toFixed(2)} : 1</b></div>
    <div><span class="mono">Servo angle</span><b>{Math.abs(step === 2 ? pushrodSolution.servoDeg : servoGearDeg).toFixed(1)}°</b></div>
    <div><span class="mono">1 µs step</span><b>{gimbalStepPerUs.toFixed(3)}°</b></div>
    <div><span class="mono">Servo torque</span><b>{servoTorqueKgCm.toFixed(2)} kg·cm</b></div>
  </div>

  <div class="fig-controls">
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Gimbal δ</span><output class="mono">{deltaDeg.toFixed(1)}°</output></span>
      <input type="range" min="-7" max="7" step="0.1" bind:value={deltaDeg} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Pinion N_p</span><output class="mono">{pinionTeeth}T</output></span>
      <input type="range" min="12" max="30" step="1" bind:value={pinionTeeth} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Sector N_s</span><output class="mono">{sectorTeeth}T</output></span>
      <input type="range" min="24" max="60" step="1" bind:value={sectorTeeth} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Horn r_h</span><output class="mono">{hornMm} mm</output></span>
      <input type="range" min="8" max="24" step="1" bind:value={hornMm} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Lever r_l</span><output class="mono">{leverMm} mm</output></span>
      <input type="range" min="18" max="54" step="1" bind:value={leverMm} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Offset d</span><output class="mono">{offsetMm} mm</output></span>
      <input type="range" min="0" max="40" step="1" bind:value={offsetMm} />
    </label>
  </div>
</figure>

<style>
  .fig-card {
    margin: 0;
    background: var(--paper);
    border: 1px solid var(--hair);
    padding: 14px;
  }
  .fig-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--hair);
    margin-bottom: 10px;
  }
  .fig-step {
    color: var(--indigo);
  }
  .fig-svg {
    display: block;
    width: 100%;
    height: auto;
    max-height: 40vh;
  }
  .svg-mono {
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.02em;
  }
  .fig-metrics {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    padding: 10px 0;
    border-top: 1px solid var(--hair);
    border-bottom: 1px solid var(--hair);
    margin-top: 8px;
  }
  .fig-metrics div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .fig-metrics b {
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
  }
  .fig-controls {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px 14px;
    margin-top: 10px;
  }
  .ctrl {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .ctrl-top {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    align-items: baseline;
  }
  .ctrl-top output {
    color: var(--indigo);
    font-size: 11px;
  }
  input[type='range'] {
    width: 100%;
    margin: 0;
    accent-color: var(--indigo);
  }
  .mono {
    font-family: var(--mono);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: var(--muted);
  }
  @media (max-width: 640px) {
    .fig-card {
      padding: 10px;
    }
    .fig-head {
      padding-bottom: 6px;
      margin-bottom: 6px;
    }
    .fig-metrics {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      padding: 6px 0;
      gap: 4px;
    }
    .fig-metrics b {
      font-size: 11px;
    }
    .fig-controls {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4px 10px;
      margin-top: 6px;
    }
    .fig-svg {
      max-height: 22vh;
    }
  }
</style>
