<script>
  import { scaleLinear } from 'd3-scale';
  import { line } from 'd3-shape';
  import { max, min } from 'd3-array';
  import { PRESETS, simulate } from '../../../src/sim/attitude.js';

  let { step = 0 } = $props();

  const DEG = Math.PI / 180;
  const P = PRESETS.rocket;

  let kp = $state(P.pid.kp);
  let ki = $state(P.pid.ki);
  let kd = $state(P.pid.kd);
  let latencyMs = $state(Math.round(P.delay * 1000));

  let lastStep = -1;
  $effect(() => {
    const s = step;
    if (s === lastStep) return;
    lastStep = s;
    if (s === 0) {
      kp = P.pid.kp;
      ki = P.pid.ki;
      kd = P.pid.kd;
      latencyMs = 8;
    } else if (s === 1) {
      kp = 1.2;
      ki = 0;
      kd = 0;
      latencyMs = 8;
    } else if (s === 2) {
      kp = 1.2;
      ki = 0;
      kd = 0.21;
      latencyMs = 8;
    } else if (s === 3) {
      kp = 1.2;
      ki = 0.2;
      kd = 0.21;
      latencyMs = 8;
    } else if (s === 4) {
      kp = 1.2;
      ki = 0.2;
      kd = 0.21;
      latencyMs = 42;
    } else {
      kp = P.pid.kp;
      ki = P.pid.ki;
      kd = P.pid.kd;
      latencyMs = 8;
    }
  });

  function resetBaseline() {
    kp = P.pid.kp;
    ki = P.pid.ki;
    kd = P.pid.kd;
    latencyMs = Math.round(P.delay * 1000);
  }

  const sim = $derived.by(() =>
    simulate({
      ...P,
      duration: 4,
      pid: { kp, ki, kd },
      delay: latencyMs / 1000,
    })
  );

  // Theoretical 2nd-order natural frequency and damping ratio from docs/theory/control-pid.md
  const wn = $derived(Math.sqrt(P.G * kp));
  const zeta = $derived(wn > 1e-6 ? (P.G * kd) / (2 * wn) : 0);

  // SVG chart dimensions
  const W = 440;
  const H1 = 148; // Attitude plot
  const H2 = 118; // Gimbal command vs actual plot
  const pad = { l: 42, r: 12, t: 18, b: 22 };
  const xScale = scaleLinear().domain([0, 4]).range([pad.l, W - pad.r]);
  const xTicks = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];

  const chart1 = $derived.by(() => {
    const degSeries = sim.theta.map((v) => v / DEG);
    const loRaw = min(degSeries) ?? -5;
    const hiRaw = max(degSeries) ?? 5;
    const bound = Math.min(45, Math.max(6, Math.abs(loRaw), Math.abs(hiRaw)));
    const yScale = scaleLinear().domain([-bound, bound]).nice(4).range([H1 - pad.b, pad.t]);
    const pathGen = line()
      .x((_, i) => xScale(sim.t[i]))
      .y((d) => yScale(d));
    return {
      yScale,
      ticks: yScale.ticks(4),
      path: pathGen(degSeries) || '',
    };
  });

  const chart2 = $derived.by(() => {
    const uDeg = sim.u.map((v) => v / DEG);
    const dDeg = sim.delta.map((v) => v / DEG);
    const lim = P.umax / DEG;
    const yScale = scaleLinear().domain([-lim * 1.15, lim * 1.15]).range([H2 - pad.b, pad.t]);
    const pathGen = line()
      .x((_, i) => xScale(sim.t[i]))
      .y((d) => yScale(d));
    return {
      yScale,
      lim,
      ticks: [-lim, 0, lim],
      uPath: pathGen(uDeg) || '',
      dPath: pathGen(dDeg) || '',
    };
  });
</script>

<figure class="fig-card">
  <div class="fig-head">
    <span class="mono">Figure 3 · Closed-loop step &amp; disturbance response</span>
    <button type="button" class="reset-btn" onclick={resetBaseline}>Reset</button>
  </div>

  <!-- Plot 1: Attitude theta(t) -->
  <svg viewBox="0 0 {W} {H1}" class="fig-svg" role="img" aria-label="Attitude angle over time in degrees">
    <defs>
      <clipPath id="clip-att">
        <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H1 - pad.t - pad.b} />
      </clipPath>
    </defs>

    <text x={pad.l} y="12" class="svg-mono" fill="var(--ink)">Attitude θ (deg) · 4° start, disturbance at 1.5 s</text>

    {#each chart1.ticks as tick}
      {@const y = chart1.yScale(tick)}
      <line x1={pad.l} y1={y} x2={W - pad.r} y2={y} stroke="var(--hair)" stroke-width="0.8" />
      <text x={pad.l - 6} y={y + 3} text-anchor="end" class="svg-mono" fill="var(--muted)">{tick.toFixed(0)}°</text>
    {/each}
    <line x1={pad.l} y1={chart1.yScale(0)} x2={W - pad.r} y2={chart1.yScale(0)} stroke="var(--ink)" stroke-width="1" />

    <line x1={xScale(P.disturb.t0)} y1={pad.t} x2={xScale(P.disturb.t0)} y2={H1 - pad.b} stroke="var(--indigo)" stroke-dasharray="3 3" />
    <text x={xScale(P.disturb.t0) + 4} y={pad.t + 10} class="svg-mono" fill="var(--indigo)">pulse</text>

    <path d={chart1.path} fill="none" stroke="var(--ink)" stroke-width="1.8" clip-path="url(#clip-att)" />

    {#each xTicks as t}
      <text x={xScale(t)} y={H1 - 6} text-anchor="middle" class="svg-mono" fill="var(--muted)">{t % 1 === 0 ? `${t}s` : ''}</text>
    {/each}
  </svg>

  <!-- Plot 2: Gimbal command u(t) vs actual delta(t) -->
  <svg viewBox="0 0 {W} {H2}" class="fig-svg" role="img" aria-label="Gimbal command and actual angle over time in degrees">
    <defs>
      <clipPath id="clip-gim">
        <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H2 - pad.t - pad.b} />
      </clipPath>
    </defs>

    <text x={pad.l} y="12" class="svg-mono" fill="var(--muted)">
      Gimbal δ (deg): <tspan fill="var(--muted)">-- cmd u</tspan> · <tspan fill="var(--indigo)">— actual δ</tspan>
    </text>

    {#each chart2.ticks as tick}
      {@const y = chart2.yScale(tick)}
      <line
        x1={pad.l}
        y1={y}
        x2={W - pad.r}
        y2={y}
        stroke={tick === 0 ? 'var(--ink)' : 'var(--muted)'}
        stroke-dasharray={tick === 0 ? undefined : '3 3'}
        stroke-width={tick === 0 ? 1 : 0.8}
      />
      <text x={pad.l - 6} y={y + 3} text-anchor="end" class="svg-mono" fill="var(--muted)">{tick.toFixed(0)}°</text>
    {/each}

    <path d={chart2.uPath} fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 2" clip-path="url(#clip-gim)" />
    <path d={chart2.dPath} fill="none" stroke="var(--indigo)" stroke-width="1.8" clip-path="url(#clip-gim)" />

    {#each xTicks as t}
      <text x={xScale(t)} y={H2 - 6} text-anchor="middle" class="svg-mono" fill="var(--muted)">{t % 1 === 0 ? `${t}s` : ''}</text>
    {/each}
  </svg>

  <div class="fig-metrics">
    <div><span class="mono">ω_n</span><b>{wn.toFixed(1)} rad/s</b></div>
    <div><span class="mono">Damping ζ</span><b>{zeta.toFixed(2)}</b></div>
    <div><span class="mono">Settle (2%)</span><b>{sim.metrics.stable ? `${sim.metrics.settleTime.toFixed(2)} s` : '—'}</b></div>
    <div><span class="mono">State</span><b class:warn={!sim.metrics.stable}>{sim.diverged ? 'Diverged' : sim.metrics.stable ? `${sim.metrics.overshootPct.toFixed(0)}% ovs` : 'Oscillating'}</b></div>
  </div>

  <div class="fig-controls">
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Kp</span><output class="mono">{kp.toFixed(2)}</output></span>
      <input type="range" min="0" max="3" step="0.05" bind:value={kp} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Ki</span><output class="mono">{ki.toFixed(2)}</output></span>
      <input type="range" min="0" max="1" step="0.02" bind:value={ki} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Kd</span><output class="mono">{kd.toFixed(2)}</output></span>
      <input type="range" min="0" max="0.6" step="0.01" bind:value={kd} />
    </label>
    <label class="ctrl">
      <span class="ctrl-top"><span class="mono">Latency</span><output class="mono">{latencyMs} ms</output></span>
      <input type="range" min="0" max="60" step="1" bind:value={latencyMs} />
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
  .reset-btn {
    background: transparent;
    color: var(--ink);
    border: 1px solid var(--hair);
    padding: 3px 8px;
    font-family: var(--mono);
    font-size: 10px;
    text-transform: uppercase;
    cursor: pointer;
  }
  .reset-btn:hover {
    border-color: var(--indigo);
    color: var(--indigo);
  }
  .fig-svg {
    display: block;
    width: 100%;
    height: auto;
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
    margin-top: 6px;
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
  .fig-metrics b.warn {
    color: var(--indigo);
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
      max-height: 15vh;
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
