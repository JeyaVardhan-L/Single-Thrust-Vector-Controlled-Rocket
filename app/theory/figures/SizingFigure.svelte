<script>
  import { scaleLinear } from 'd3-scale';
  import { max } from 'd3-array';
  import rk1 from '../../../hardware/rk1/parts.json';

  let { step = 0 } = $props();

  const G_ACCEL = 9.81;
  const RHO = 1.2;
  const PROP_AREA = 0.0507; // 10 in prop disc area (m^2)
  const PACK_V = 11.1; // 3S nominal voltage

  // Mass by category from the parts of the CAD (hardware/rk1/parts.json)
  const category = (p) => (p.printed || p.mat === 'carbon' ? 'Structure' : /^(motor|shaft|prop|spinner|escs)/.test(p.id) ? 'Propulsion'
    : /^(battery|bec|strap|wires)/.test(p.id) ? 'Power' : /^(servo|pins|bearings)/.test(p.id) ? 'Gimbal' : 'Avionics');
  const baseMassG = rk1.parts.reduce((sum, p) => sum + p.g, 0);

  const catTotals = new Map();
  for (const p of rk1.parts) catTotals.set(category(p), (catTotals.get(category(p)) || 0) + p.g);
  const baseCategories = Array.from(catTotals.entries())
    .map(([name, massG]) => ({ name, massG }))
    .sort((a, b) => b.massG - a.massG);

  let maxThrustN = $state(19.2);
  let extraMassG = $state(0);
  let capacityMah = $state(2200);
  let fom = $state(0.55);

  const totalMassG = $derived(baseMassG + extraMassG);
  const totalMassKg = $derived(totalMassG / 1000);
  const weightN = $derived(totalMassKg * G_ACCEL);
  const twr = $derived(maxThrustN / Math.max(weightN, 0.01));
  const hoverThrottlePct = $derived(100 * Math.sqrt(1 / Math.max(twr, 0.01)));
  const liftoffAccel = $derived(maxThrustN / Math.max(totalMassKg, 0.01) - G_ACCEL);

  const pIdealW = $derived(Math.pow(weightN, 1.5) / Math.sqrt(2 * RHO * PROP_AREA));
  const pElecW = $derived(pIdealW / Math.max(fom, 0.1));
  const currentA = $derived(pElecW / PACK_V);
  const enduranceMin = $derived((60 * 0.8 * (capacityMah / 1000)) / Math.max(currentA, 0.1));

  const categories = $derived(
    extraMassG > 0
      ? [...baseCategories, { name: 'Payload', massG: extraMassG }]
      : baseCategories
  );

  // D3 horizontal bar scale for mass budget
  const W = 400;
  const barLeft = 82;
  const barRight = 72;
  const barWidthMax = W - barLeft - barRight;
  const rowH = 22;

  const massX = $derived.by(() => {
    const top = Math.max(320, max(categories, (c) => c.massG) || 320);
    return scaleLinear().domain([0, top]).range([0, barWidthMax]);
  });

  // D3 scale for thrust vs weight bar
  const thrustScale = $derived.by(() => {
    const ceiling = Math.max(45, maxThrustN, weightN * 1.2);
    return scaleLinear().domain([0, ceiling]).range([0, W - 28]);
  });
</script>

<figure class="fig-card">
  <div class="fig-head">
    <span class="mono">Figure 4 · {step === 0 ? 'Mass budget (rocket.json)' : step === 1 ? 'Thrust margin & hover throttle' : 'Hover power & endurance'}</span>
    <span class="mono fig-step">Step {step + 1} / 3</span>
  </div>

  <!-- Mass budget SVG bars -->
  <svg viewBox="0 0 {W} {categories.length * rowH + 24}" class="fig-svg" role="img" aria-label="Mass budget by subsystem in grams from rocket.json">
    <text x="2" y="12" class="svg-mono" fill="var(--muted)">On-board mass · {totalMassG.toFixed(1)} g ({totalMassKg.toFixed(2)} kg)</text>
    {#each categories as cat, idx}
      {@const y = 24 + idx * rowH}
      {@const w = massX(cat.massG)}
      {@const pct = (cat.massG / totalMassG) * 100}
      <text x="2" y={y + 12} class="svg-mono" fill="var(--ink)">{cat.name}</text>
      <rect x={barLeft} y={y + 3} width={barWidthMax} height="10" fill="var(--bone)" stroke="var(--hair)" stroke-width="0.7" />
      <rect
        x={barLeft}
        y={y + 3}
        width={w}
        height="10"
        fill={cat.name === 'Payload' || step === 0 ? 'var(--indigo)' : 'var(--ink)'}
        opacity={step === 0 || cat.name === 'Payload' ? 1 : 0.72}
      />
      <text x={barLeft + barWidthMax + 6} y={y + 12} class="svg-mono" fill="var(--ink)">
        {cat.massG.toFixed(0)}g ({pct.toFixed(0)}%)
      </text>
    {/each}
  </svg>

  <!-- Thrust vs Weight & Power bar -->
  <svg viewBox="0 0 {W} 86" class="fig-svg thrust-svg" role="img" aria-label="Thrust to weight comparison bar">
    <text x="2" y="13" class="svg-mono" fill="var(--muted)">Thrust vs weight · TWR = {twr.toFixed(2)} (hover at {hoverThrottlePct.toFixed(0)}% throttle)</text>
    <rect x="2" y="22" width={W - 28} height="16" fill="var(--bone)" stroke="var(--hair)" stroke-width="1" />
    <!-- Max static thrust bar -->
    <rect x="2" y="22" width={thrustScale(maxThrustN)} height="16" fill="var(--indigo)" opacity="0.22" />
    <!-- Weight bar -->
    <rect x="2" y="22" width={Math.min(W - 28, thrustScale(weightN))} height="16" fill={twr >= 2 ? 'var(--ink)' : 'var(--indigo)'} />
    <!-- TWR = 2x weight target tick -->
    {#if thrustScale(weightN * 2) <= W - 28}
      <line x1={2 + thrustScale(weightN * 2)} y1="18" x2={2 + thrustScale(weightN * 2)} y2="42" stroke="var(--indigo)" stroke-width="1.5" stroke-dasharray="2 2" />
      <text x={2 + thrustScale(weightN * 2)} y="53" text-anchor="middle" class="svg-mono" fill="var(--indigo)">2× W</text>
    {/if}
    <text x="2" y="53" class="svg-mono" fill="var(--ink)">W = {weightN.toFixed(1)} N</text>
    <text x={Math.min(W - 26, Math.max(85, 2 + thrustScale(maxThrustN)))} y="53" text-anchor="end" class="svg-mono" fill="var(--indigo)">T_max = {maxThrustN.toFixed(1)} N</text>

    <!-- Ideal vs electrical hover power bar -->
    {#if true}
    {@const pScale = scaleLinear().domain([0, Math.max(350, pElecW * 1.15)]).range([0, W - 28])}
    <rect x="2" y="64" width={pScale(pElecW)} height="10" fill="var(--bone)" stroke="var(--indigo)" stroke-width="1" />
    <rect x="2" y="64" width={pScale(pIdealW)} height="10" fill="var(--indigo)" />
    <text x="2" y="84" class="svg-mono" fill="var(--muted)">
      P_ideal = {pIdealW.toFixed(0)} W · P_elec = {pElecW.toFixed(0)} W ({currentA.toFixed(1)} A @ 22.2 V)
    </text>
    {/if}
  </svg>

  <div class="fig-metrics">
    <div><span class="mono">TWR</span><b>{twr.toFixed(2)}</b></div>
    <div><span class="mono">Hover thr</span><b>{hoverThrottlePct.toFixed(0)}%</b></div>
    <div><span class="mono">Lift-off a</span><b>{liftoffAccel.toFixed(1)} m/s²</b></div>
    <div><span class="mono">Endurance</span><b>{enduranceMin.toFixed(1)} min</b></div>
  </div>

  <div class="fig-controls">
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Max thrust T</span><output class="mono">{maxThrustN.toFixed(1)} N</output></span>
      <input type="range" min="12" max="45" step="0.5" bind:value={maxThrustN} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Extra payload</span><output class="mono">{extraMassG} g</output></span>
      <input type="range" min="0" max="500" step="10" bind:value={extraMassG} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Battery 3S</span><output class="mono">{capacityMah} mAh</output></span>
      <input type="range" min="800" max="3000" step="50" bind:value={capacityMah} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Coaxial FoM</span><output class="mono">{fom.toFixed(2)}</output></span>
      <input type="range" min="0.4" max="0.75" step="0.01" bind:value={fom} />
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
    margin-bottom: 8px;
  }
  .fig-step {
    color: var(--indigo);
  }
  .fig-svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .thrust-svg {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--hair);
  }
  .svg-mono {
    font-family: var(--mono);
    font-size: 9.5px;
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
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px 14px;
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
      margin-bottom: 4px;
    }
    .fig-svg {
      max-height: 16vh;
    }
    .thrust-svg {
      max-height: 11vh;
      margin-top: 4px;
      padding-top: 4px;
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
  }
</style>
